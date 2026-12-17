import { Body, ConflictException, Controller, Get, HttpException, Inject, Injectable, Module,
  NotFoundException, Param, Post, Req, Res, UseGuards, BadRequestException } from '@nestjs/common';
import { IsIn, IsInt, IsOptional, IsString, Max, Min } from 'class-validator';
import { randomBytes, randomUUID } from 'crypto';
import { ForbiddenException } from '@nestjs/common';
import { Pool } from 'pg';
import { AuthGuard, AuthModule, AuthUser, CurrentUser } from '../auth/auth';
import { PG_POOL, systemProviderAccount } from '../db/db.module';
import { LEDGER_PORT, LedgerPort } from '../ledger/ledger.port';
import { PAYMENT_PROVIDER, PaymentProvider, PayMethod, ProviderModule } from '../provider/provider';
import { getMarketByCurrency } from '../markets/market-registry';
import { getOnchainConfig } from '../onchain/onchain.module';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function resolvePublicBaseUrl(req?: any): string {
  const configured = (process.env.PUBLIC_CHECKOUT_URL ?? process.env.PUBLIC_BASE_URL ?? '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  const host = req?.headers?.host;
  if (typeof host === 'string' && /^[a-zA-Z0-9.:-]+$/.test(host)) {
    const proto = req?.protocol === 'https' ? 'https' : 'http';
    return `${proto}://${host}`;
  }
  return `http://127.0.0.1:${process.env.PORT ?? 3000}`;
}

function formatMinor(minor: number): string {
  const abs = Math.abs(minor);
  return `${Math.floor(abs / 100).toLocaleString('en-US')}.${String(abs % 100).padStart(2, '0')}`;
}

class CreateLinkDto {
  @IsInt() @Min(1) @Max(5_000_000) amount: number;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() currency?: string;
}
class PayDto { @IsIn(['instapay', 'card', 'wallet']) method: PayMethod; }

@Injectable()
export class LinksService {
  private readonly inFlightLinks = new Set<string>();

  constructor(@Inject(PG_POOL) private pool: Pool, @Inject(LEDGER_PORT) private ledger: LedgerPort,
    @Inject(PAYMENT_PROVIDER) private provider: PaymentProvider) {}

  async create(u: AuthUser, b: CreateLinkDto, baseUrl?: string) {
    const currency = (b.currency ?? u.defaultCurrency ?? 'EGP').trim().toUpperCase();
    if (!getMarketByCurrency(currency)) throw new BadRequestException('Unsupported payment-link currency');
    const account = currency === (u.defaultCurrency ?? 'EGP')
      ? { id: u.accountId }
      : (await this.pool.query('select id from accounts where owner_id=$1 and currency=$2', [u.id, currency])).rows[0];
    if (!account) throw new NotFoundException(`Create a ${currency} wallet before creating a payment link`);
    const code = randomBytes(8).toString('base64url');
    await this.pool.query(
      'insert into payment_links (id, code, merchant_account, amount, description, currency) values ($1,$2,$3,$4,$5,$6)',
      [randomUUID(), code, account.id, b.amount, b.description ?? null, currency]);
    const checkoutPath = `/pay/${code}`;
    const url = `${(baseUrl || resolvePublicBaseUrl()).replace(/\/+$/, '')}${checkoutPath}`;
    return { code, checkoutPath, url, amount: b.amount, currency, description: b.description ?? null, status: 'open', testOnly: true };
  }

  /** Public: what a payer sees. Never exposes the merchant's internal account id. */
  async get(code: string) {
    const r = await this.pool.query(
      `select l.code,l.amount,l.description,l.status,l.currency,m.display_name as merchant_name,
              w.wallet_address as onchain_wallet_address,w.handle as onchain_handle,w.chain as onchain_chain
       from payment_links l
       left join merchants m on m.id=l.merchant_id
       left join accounts a on a.id=l.merchant_account
       left join user_onchain_wallets w on w.user_id=a.owner_id
       where l.code=$1`,
      [code],
    );
    if (!r.rows[0]) throw new NotFoundException();
    const { onchain_wallet_address, onchain_handle, onchain_chain, ...base } = r.rows[0];
    return {
      ...base,
      amount: Number(base.amount),
      ...(onchain_wallet_address ? { onchain_wallet_address, onchain_handle, onchain_chain } : {}),
    };
  }

  /** Public: payer without an app/account pays via the provider; funds land in the merchant's wallet. */
  async pay(code: string, method: PayMethod) {
    const metadata = await this.pool.query(
      `select l.id,l.currency,l.merchant_id,m.status as merchant_status,m.kyb_status,ma.settlement_status
       from payment_links l left join merchants m on m.id=l.merchant_id
       left join merchant_accounts ma on ma.ledger_account_id=l.merchant_account where l.code=$1`, [code]);
    if (!metadata.rows[0]) throw new NotFoundException();
    if (metadata.rows[0].merchant_id &&
        (metadata.rows[0].merchant_status !== 'active' || metadata.rows[0].kyb_status !== 'approved')) {
      throw new ForbiddenException('Merchant KYB approval is required before checkout');
    }
    if (metadata.rows[0].merchant_id && metadata.rows[0].settlement_status !== 'active') {
      throw new ConflictException('Merchant settlement is blocked pending licensed partner and market approvals');
    }
    if (this.inFlightLinks.has(code)) {
      throw new ConflictException('Payment link is currently being processed');
    }
    this.inFlightLinks.add(code);
    try {
      // Claim the link atomically so two payers can't both pay it.
      const claim = await this.pool.query(
        `update payment_links set status='processing' where code=$1 and status='open' returning id, merchant_account, amount, currency`, [code]);
      let link = claim.rows[0];
      if (!link) {
        // A previous request may have charged the PSP but timed out before the
        // ledger post completed. Re-enter only the processing state with the same
        // stable provider/ledger references; the PSP adapter must deduplicate them.
        const existing = await this.pool.query(
          `select id, merchant_account, amount, currency, status from payment_links where code=$1`, [code]);
        if (!existing.rows[0]) throw new NotFoundException();
        if (existing.rows[0].status !== 'processing') {
          throw new ConflictException(`Link is ${existing.rows[0].status}`);
        }
        link = existing.rows[0];
      }
      const amount = Number(link.amount);
      const ch = await this.provider.charge({ amount, currency: link.currency, method, reference: `link:${link.id}` });
      if (!ch.ok) {
        await this.pool.query(`update payment_links set status='open' where id=$1 and status='processing' and paid_txn is null`, [link.id]);
        throw new HttpException('Payment declined', 402);
      }
      // If this fails after a successful charge the link stays 'processing' for manual/automated reconciliation.
      const t = await this.ledger.transfer({ from: systemProviderAccount(link.currency), to: link.merchant_account, amount,
        currency: link.currency, idemKey: `link:${link.id}`, kind: 'link_payment', memo: ch.providerRef });
      await this.pool.query(`update payment_links set status='paid', paid_txn=$2 where id=$1 and status='processing'`, [link.id, t.txnId]);
      return { status: 'paid', txnId: t.txnId, currency: link.currency, testOnly: true, realMoney: false };
    } finally {
      this.inFlightLinks.delete(code);
    }
  }
}

@Controller('links')
export class LinksController {
  constructor(private svc: LinksService) {}
  @Post() @UseGuards(AuthGuard) create(@CurrentUser() u: AuthUser, @Body() b: CreateLinkDto, @Req() req: any) {
    return this.svc.create(u, b, resolvePublicBaseUrl(req));
  }
  @Get(':code') get(@Param('code') c: string) { return this.svc.get(c); }
  @Post(':code/pay') pay(@Param('code') c: string, @Body() b: PayDto) { return this.svc.pay(c, b.method); }
}

/** Public hosted web checkout page for Fawran payment links (/pay/:code). */
@Controller('pay')
export class PayPageController {
  constructor(private svc: LinksService) {}

  @Get(':code')
  async checkoutPage(@Param('code') code: string, @Res() res: any) {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'",
    );
    let link: any = null;
    try {
      link = await this.svc.get(code);
    } catch {
      res.status(404).send(`<!doctype html><html lang="en"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title>Link Not Found • Fawran</title>
<style>body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 30% 10%,#5c1322,#08090d 55%);color:#f7f8fa;font-family:-apple-system,BlinkMacSystemFont,Segoe UI,Roboto,sans-serif;padding:24px}.card{max-width:400px;width:100%;background:rgba(255,255,255,.055);border:1px solid rgba(255,255,255,.12);border-radius:28px;padding:32px;text-align:center}h1{margin:0 0 8px;font-size:22px}p{margin:0;color:#8e93a4;font-size:14px;line-height:1.5}</style>
</head><body><div class="card"><h1>Payment Link Not Found</h1><p>This Fawran payment link does not exist or has expired.</p></div></body></html>`);
      return;
    }

    const safeCode = escapeHtml(String(link.code));
    const safeCurrency = escapeHtml(String(link.currency || 'EGP'));
    const safeAmount = escapeHtml(formatMinor(Number(link.amount)));
    const safeMerchant = escapeHtml(String(link.merchant_name || (link.onchain_handle ? `@${link.onchain_handle}` : 'Fawran Personal')));
    const safeDesc = escapeHtml(String(link.description || 'Instant payment link'));
    const isOpen = link.status === 'open';
    const statusLabel = escapeHtml(String(link.status).toUpperCase());
    const onchainAddr = typeof link.onchain_wallet_address === 'string' ? link.onchain_wallet_address : null;
    const onchainCfg = getOnchainConfig();
    const safeOnchainAddr = onchainAddr ? escapeHtml(onchainAddr) : '';
    const shortOnchainAddr = onchainAddr ? escapeHtml(`${onchainAddr.slice(0, 8)}...${onchainAddr.slice(-6)}`) : '';
    const rampCheckoutUrl = onchainAddr && onchainCfg.rampProvider && onchainCfg.rampBaseUrl
      ? escapeHtml(
        `${onchainCfg.rampBaseUrl}?cryptoCurrencyCode=USDC&network=base&walletAddress=${encodeURIComponent(onchainAddr)}&fiatCurrency=USD&fiatAmount=${encodeURIComponent((Number(link.amount) / 100).toFixed(2))}`,
      )
      : '';

    const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
  <title>Pay ${safeAmount} ${safeCurrency} • Fawran</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center;
      padding: 20px; color: #f7f8fa;
      background:
        radial-gradient(600px 420px at 25% 5%, rgba(166,34,53,.55), transparent 65%),
        radial-gradient(500px 400px at 90% 30%, rgba(31,45,73,.42), transparent 65%),
        #08090d;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    }
    .card {
      width: 100%; max-width: 420px; background: rgba(18, 19, 26, 0.9);
      border: 1px solid rgba(255,255,255,0.12); border-radius: 30px; padding: 26px 22px;
      box-shadow: 0 24px 60px rgba(0,0,0,0.55); backdrop-filter: blur(20px);
    }
    .brand { display: flex; align-items: center; justify-content: space-between; margin-bottom: 24px; }
    .brand-left { display: flex; align-items: center; gap: 10px; }
    .logo {
      width: 34px; height: 34px; border-radius: 12px; display: grid; place-items: center;
      background: rgba(184,41,61,0.28); border: 1px solid rgba(255,255,255,0.18); font-weight: 900; font-size: 17px;
    }
    .badge {
      font-size: 11px; font-weight: 700; letter-spacing: .6px; padding: 5px 11px; border-radius: 999px;
      background: ${isOpen ? 'rgba(52,211,153,0.15)' : 'rgba(255,255,255,0.1)'};
      color: ${isOpen ? '#34d399' : '#8e93a4'}; border: 1px solid rgba(255,255,255,0.1);
    }
    .amount-block { text-align: center; padding: 12px 0 22px; border-bottom: 1px solid rgba(255,255,255,0.08); }
    .recipient { color: #8e93a4; font-size: 13px; margin-bottom: 6px; }
    .amount { font-size: 40px; font-weight: 700; letter-spacing: -1px; margin: 0; }
    .amount span { font-size: 18px; color: rgba(255,255,255,0.5); font-weight: 500; }
    .desc { color: #b8bcc8; font-size: 14px; margin-top: 8px; }
    .methods { display: grid; gap: 10px; margin: 20px 0; }
    .method {
      display: flex; align-items: center; justify-content: space-between; padding: 14px 16px;
      border-radius: 18px; background: rgba(255,255,255,0.05); border: 1px solid rgba(255,255,255,0.1);
      cursor: pointer; transition: all .15s;
    }
    .method.active { background: rgba(255,255,255,0.12); border-color: #ffffff; }
    .method strong { font-size: 15px; }
    .method small { display: block; color: #8e93a4; font-size: 12px; margin-top: 2px; }
    .radio { width: 18px; height: 18px; border-radius: 9px; border: 2px solid #8e93a4; }
    .method.active .radio { border-color: #ffffff; background: #ffffff; }
    .btn {
      width: 100%; height: 54px; border: 0; border-radius: 27px; background: #ffffff; color: #08090d;
      font-size: 15.5px; font-weight: 700; cursor: pointer;
    }
    .btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .msg {
      margin-top: 14px; padding: 12px 14px; border-radius: 14px; font-size: 13px; display: none; text-align: center;
    }
    .msg.ok { display: block; background: rgba(52,211,153,0.16); color: #34d399; border: 1px solid rgba(52,211,153,0.35); }
    .msg.err { display: block; background: rgba(248,113,113,0.16); color: #fca5a5; border: 1px solid rgba(248,113,113,0.35); }
    .foot { text-align: center; color: rgba(255,255,255,0.42); font-size: 11px; margin-top: 18px; line-height: 1.5; }
  </style>
</head>
<body>
  <div class="card">
    <div class="brand">
      <div class="brand-left"><div class="logo"><svg width="20" height="20" viewBox="0 0 100 100" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M 26 49 C 34 30 40 21 52 21 L 78 21 C 74 30 69 36 59 36 L 47 36 C 39 36 33 41 28 49 Z" fill="#FFFFFF"/><path d="M 23 79 L 33 56 C 38 46 44 43 53 43 L 70 43 C 66 52 61 58 51 58 L 47 58 C 42 58 40 61 37 67 C 34 73 31 79 23 79 Z" fill="#FFFFFF"/><path d="M 33 56 L 23 79 C 31 79 34 73 37 67" stroke="#FF3B4E" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg></div><strong>Fawran</strong></div>
      <div class="badge" id="statusBadge">${statusLabel}</div>
    </div>
    <div class="amount-block">
      <div class="recipient">Pay to ${safeMerchant}</div>
      <p class="amount">${safeAmount} <span>${safeCurrency}</span></p>
      <div class="desc">${safeDesc}</div>
    </div>
    <div id="payArea" style="${isOpen ? '' : 'display:none'}">
      <div class="methods">
        <div class="method active" data-method="instapay"><div><strong>InstaPay</strong><small>Instant bank & IPA transfer (test)</small></div><div class="radio"></div></div>
        <div class="method" data-method="card"><div><strong>Bank Card / Meeza</strong><small>Visa, Mastercard & Meeza (test)</small></div><div class="radio"></div></div>
        <div class="method" data-method="wallet"><div><strong>Mobile Wallet</strong><small>Vodafone, Orange, Etisalat Cash (test)</small></div><div class="radio"></div></div>
      </div>
      <button class="btn" id="payBtn">Pay ${safeAmount} ${safeCurrency}</button>
      ${onchainAddr ? `<div style="margin-top:16px;padding:14px 16px;border-radius:18px;background:rgba(52,211,153,0.08);border:1px solid rgba(52,211,153,0.28);">
        <div style="font-size:12px;font-weight:700;color:#6ee7b7;letter-spacing:.4px;margin-bottom:6px;">GLOBAL NON-CUSTODIAL USDC (${escapeHtml(onchainCfg.label.toUpperCase())})</div>
        <div style="font-size:12px;color:#b8bcc8;word-break:break-all;margin-bottom:10px;">Direct to recipient: <code style="color:#fff">${shortOnchainAddr}</code></div>
        <button type="button" id="copyAddrBtn" data-addr="${safeOnchainAddr}" style="width:100%;padding:11px;border-radius:999px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:#fff;font-size:13px;font-weight:600;cursor:pointer;">Copy Base USDC Address</button>
        ${rampCheckoutUrl ? `<a href="${rampCheckoutUrl}" target="_blank" rel="noopener noreferrer" style="display:block;text-align:center;margin-top:8px;padding:11px;border-radius:999px;background:rgba(225,50,75,0.22);border:1px solid rgba(255,95,118,0.45);color:#fff;font-size:13px;font-weight:600;text-decoration:none;">Pay with Apple Pay / Card (via ${escapeHtml(onchainCfg.rampProvider || 'Ramp')})</a>` : ''}
      </div>` : ''}
    </div>
    <div id="feedback" class="msg ${isOpen ? '' : 'ok'}">${isOpen ? '' : 'This payment link has already been ' + escapeHtml(String(link.status)) + '.'}</div>
    <div class="foot">Prototype checkout — simulated payment rails, no real funds charged.<br/>Ref: ${safeCode}</div>
  </div>
  <script>
    let selected = 'instapay';
    document.querySelectorAll('.method').forEach((el) => {
      el.addEventListener('click', () => {
        document.querySelectorAll('.method').forEach((m) => m.classList.remove('active'));
        el.classList.add('active');
        selected = el.getAttribute('data-method');
      });
    });
    const copyAddrBtn = document.getElementById('copyAddrBtn');
    if (copyAddrBtn) {
      copyAddrBtn.addEventListener('click', () => {
        const addr = copyAddrBtn.getAttribute('data-addr') || '';
        if (navigator.clipboard && addr) {
          navigator.clipboard.writeText(addr).then(() => {
            copyAddrBtn.textContent = 'Copied Base USDC Address ✓';
            setTimeout(() => { copyAddrBtn.textContent = 'Copy Base USDC Address'; }, 2000);
          });
        }
      });
    }
    const btn = document.getElementById('payBtn');
    const fb = document.getElementById('feedback');
    const badge = document.getElementById('statusBadge');
    const area = document.getElementById('payArea');
    if (btn) {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        btn.textContent = 'Processing...';
        fb.className = 'msg';
        try {
          const r = await fetch('/links/${encodeURIComponent(String(link.code))}/pay', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ method: selected })
          });
          const data = await r.json().catch(() => ({}));
          if (!r.ok) {
            fb.className = 'msg err';
            fb.textContent = data.message || 'Payment could not be completed.';
            btn.disabled = false;
            btn.textContent = 'Pay ${safeAmount} ${safeCurrency}';
            return;
          }
          area.style.display = 'none';
          badge.textContent = 'PAID';
          fb.className = 'msg ok';
          fb.textContent = 'Payment successful! Funds credited to wallet. Ref: ' + (data.txnId || '');
        } catch {
          fb.className = 'msg err';
          fb.textContent = 'Network error. Please try again.';
          btn.disabled = false;
          btn.textContent = 'Pay ${safeAmount} ${safeCurrency}';
        }
      });
    }
  </script>
</body>
</html>`;
    res.status(200).send(html);
  }
}

@Module({ imports: [AuthModule, ProviderModule], controllers: [LinksController, PayPageController], providers: [LinksService] })
export class LinksModule {}
