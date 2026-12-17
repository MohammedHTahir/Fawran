import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  Inject,
  Injectable,
  Module,
  NotFoundException,
  Optional,
  Post,
  Query,
  ServiceUnavailableException,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { IsIn, IsInt, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { createPublicKey, randomUUID } from 'crypto';
import * as jwt from 'jsonwebtoken';
import { Pool } from 'pg';
import { AuthGuard, AuthModule, AuthUser, CurrentUser, normalizePhone } from '../auth/auth';
import { PG_POOL } from '../db/db.module';

export type SupportedOnchainNetwork = 'base-sepolia' | 'base';

export interface OnchainNetworkConfig {
  chain: SupportedOnchainNetwork;
  chainId: number;
  label: string;
  isTestnet: boolean;
  usdcAddress: string;
  usdcDecimals: number;
  rpcUrl: string;
  explorerBaseUrl: string;
  privyAppId: string | null;
  privyConfigured: boolean;
  rampProvider: 'transak' | 'moonpay' | 'bridge' | null;
  rampBaseUrl: string | null;
}

const ERC20_BALANCE_OF_SELECTOR = '0x70a08231';
const ERC20_TRANSFER_SELECTOR = '0xa9059cbb';
const ERC20_TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const EVM_ADDRESS_RE = /^0x[a-fA-F0-9]{40}$/;
const TX_HASH_RE = /^0x[a-fA-F0-9]{64}$/;
const HANDLE_RE = /^[a-z0-9_]{3,24}$/;

export function getOnchainConfig(): OnchainNetworkConfig {
  const rawChain = (process.env.ONCHAIN_NETWORK ?? 'base-sepolia').trim().toLowerCase();
  const isMainnet = rawChain === 'base' || rawChain === 'base-mainnet';
  const chain: SupportedOnchainNetwork = isMainnet ? 'base' : 'base-sepolia';
  const rampRaw = (process.env.ONCHAIN_RAMP_PROVIDER ?? '').trim().toLowerCase();
  const rampProvider = rampRaw === 'transak' || rampRaw === 'moonpay' || rampRaw === 'bridge' ? rampRaw : null;
  const defaultRampUrl = rampProvider === 'transak'
    ? (isMainnet ? 'https://global.transak.com' : 'https://global-stg.transak.com')
    : rampProvider === 'moonpay'
      ? (isMainnet ? 'https://buy.moonpay.com' : 'https://buy-sandbox.moonpay.com')
      : rampProvider === 'bridge'
        ? 'https://api.bridge.xyz'
        : null;
  const privyAppId = (process.env.PRIVY_APP_ID ?? '').trim() || null;
  const privySecret = (process.env.PRIVY_APP_SECRET ?? '').trim() || null;

  return {
    chain,
    chainId: isMainnet ? 8453 : 84532,
    label: isMainnet ? 'Base Mainnet' : 'Base Sepolia Testnet',
    isTestnet: !isMainnet,
    // Official Circle USDC contracts on Base Mainnet & Base Sepolia
    usdcAddress: (process.env.ONCHAIN_USDC_ADDRESS ?? (isMainnet
      ? '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913'
      : '0x036CbD53842c5426634e7929541eC2318f3dCF7e')).toLowerCase(),
    usdcDecimals: 6,
    rpcUrl: (process.env.ONCHAIN_RPC_URL ?? (isMainnet
      ? 'https://mainnet.base.org'
      : 'https://sepolia.base.org')).trim(),
    explorerBaseUrl: isMainnet ? 'https://basescan.org' : 'https://sepolia.basescan.org',
    privyAppId,
    privyConfigured: Boolean(privyAppId && privySecret),
    rampProvider,
    rampBaseUrl: (process.env.ONCHAIN_RAMP_BASE_URL ?? '').trim() || defaultRampUrl,
  };
}

export const ONCHAIN_RPC = 'ONCHAIN_RPC';
export interface OnchainRpcPort {
  call(method: string, params: unknown[]): Promise<any>;
}

export const PRIVY_VERIFIER = 'PRIVY_VERIFIER';
export interface PrivyVerifierPort {
  verifyAndGetEmbeddedWallet(accessToken: string): Promise<{ privyUserId: string; walletAddress: string }>;
}

class JsonRpcClient implements OnchainRpcPort {
  async call(method: string, params: unknown[]): Promise<any> {
    const cfg = getOnchainConfig();
    let res: Response;
    try {
      res = await fetch(cfg.rpcUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
        signal: AbortSignal.timeout(10_000),
      });
    } catch (error) {
      throw new ServiceUnavailableException(
        `Base RPC unavailable: ${error instanceof Error ? error.message : 'network error'}`,
      );
    }
    if (!res.ok) throw new ServiceUnavailableException(`Base RPC HTTP ${res.status}`);
    const payload = (await res.json()) as { result?: any; error?: { message?: string } };
    if (payload.error) {
      throw new ServiceUnavailableException(payload.error.message || 'Base RPC error');
    }
    return payload.result;
  }
}

class LivePrivyVerifier implements PrivyVerifierPort {
  private jwksCache: { appId: string; keys: any[]; expiresAt: number } | null = null;

  private credentials() {
    const appId = (process.env.PRIVY_APP_ID ?? '').trim();
    const appSecret = (process.env.PRIVY_APP_SECRET ?? '').trim();
    if (!appId || !appSecret) {
      throw new ServiceUnavailableException('Privy server credentials are not configured (set PRIVY_APP_ID and PRIVY_APP_SECRET)');
    }
    return { appId, appSecret };
  }

  private async getJwks(appId: string): Promise<any[]> {
    const now = Date.now();
    if (this.jwksCache && this.jwksCache.appId === appId && this.jwksCache.expiresAt > now) {
      return this.jwksCache.keys;
    }
    const res = await fetch(`https://auth.privy.io/api/v1/apps/${encodeURIComponent(appId)}/jwks.json`, {
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new ServiceUnavailableException(`Failed to fetch Privy JWKS (HTTP ${res.status})`);
    const body = (await res.json()) as { keys?: any[] };
    const keys = Array.isArray(body.keys) ? body.keys : [];
    if (!keys.length) throw new ServiceUnavailableException('Privy JWKS returned no signing keys');
    this.jwksCache = { appId, keys, expiresAt: now + 3_600_000 };
    return keys;
  }

  async verifyAndGetEmbeddedWallet(accessToken: string): Promise<{ privyUserId: string; walletAddress: string }> {
    const { appId, appSecret } = this.credentials();
    const decoded = jwt.decode(accessToken, { complete: true }) as { header?: { kid?: string } } | null;
    const kid = decoded?.header?.kid;
    const keys = await this.getJwks(appId);
    const jwk = (kid ? keys.find((k) => k.kid === kid) : null) ?? keys[0];
    if (!jwk) throw new UnauthorizedException('Unable to match Privy signing key');

    let privyUserId: string;
    try {
      const publicKey = createPublicKey({ key: jwk, format: 'jwk' });
      const verified = jwt.verify(accessToken, publicKey, {
        algorithms: ['ES256'],
        issuer: 'privy.io',
        audience: appId,
      });
      if (!verified || typeof verified !== 'object' || typeof verified.sub !== 'string') {
        throw new Error('Malformed claims');
      }
      privyUserId = verified.sub;
    } catch {
      throw new UnauthorizedException('Invalid or expired Privy access token');
    }

    const basic = Buffer.from(`${appId}:${appSecret}`).toString('base64');
    const userRes = await fetch(`https://auth.privy.io/api/v1/users/${encodeURIComponent(privyUserId)}`, {
      headers: {
        Authorization: `Basic ${basic}`,
        'privy-app-id': appId,
      },
      signal: AbortSignal.timeout(10_000),
    });
    if (!userRes.ok) {
      throw new ServiceUnavailableException(`Privy user lookup failed (HTTP ${userRes.status})`);
    }
    const user = (await userRes.json()) as { linked_accounts?: any[] };
    const linked = Array.isArray(user?.linked_accounts) ? user.linked_accounts : [];
    const evmWallets = linked.filter(
      (a: any) => a?.type === 'wallet' && (a?.chain_type === 'ethereum' || !a?.chain_type) && typeof a?.address === 'string' && EVM_ADDRESS_RE.test(a.address),
    );
    const preferred =
      evmWallets.find((w: any) => w.wallet_client_type === 'privy' || w.connector_type === 'embedded') ??
      evmWallets[0];

    if (!preferred?.address) {
      throw new BadRequestException('No embedded EVM wallet found on your Privy account yet — create one in-app and retry');
    }
    return {
      privyUserId,
      walletAddress: String(preferred.address).toLowerCase(),
    };
  }
}

class BindWalletDto {
  @IsString()
  @Matches(EVM_ADDRESS_RE, { message: 'Invalid EVM wallet address (expected 0x followed by 40 hex characters)' })
  walletAddress: string;

  @IsOptional()
  @IsString()
  handle?: string;

  @IsOptional()
  @IsIn(['privy', 'turnkey', 'external'])
  provider?: 'privy' | 'turnkey' | 'external';
}

class PrivySyncDto {
  @IsString()
  @MinLength(16)
  privyAccessToken: string;

  @IsOptional()
  @IsString()
  handle?: string;
}

class PrepareUsdcTransferDto {
  @IsString()
  @MinLength(2)
  recipient: string;

  @IsInt()
  @Min(1)
  @Max(10_000_000)
  amountMinor: number;
}

class RecordTransferDto {
  @IsString()
  @Matches(TX_HASH_RE, { message: 'Invalid transaction hash (expected 0x followed by 64 hex characters)' })
  txHash: string;

  @IsOptional()
  @IsString()
  @MaxLength(140)
  memo?: string;
}

function normalizeHandle(raw?: string): string | null {
  if (!raw || !raw.trim()) return null;
  const cleaned = raw.trim().replace(/^@+/, '').toLowerCase();
  if (!HANDLE_RE.test(cleaned)) {
    throw new BadRequestException('Handle must be 3-24 lowercase letters, digits, or underscores');
  }
  return cleaned;
}

function unpadTopicAddress(topic: string): string {
  const hex = topic.toLowerCase().replace(/^0x/, '');
  return '0x' + hex.slice(-40);
}

function maskPhone(phone: string): string {
  if (phone.length <= 6) return phone;
  return `${phone.slice(0, 4)}••••${phone.slice(-4)}`;
}

/** Convert 6-decimal USDC base units into USD minor units (cents, 2 decimals). */
function usdcBaseUnitsToCents(baseUnits: bigint): number {
  const cents = baseUnits / 10_000n;
  if (cents > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new BadRequestException('Amount exceeds safe display precision');
  }
  return Number(cents);
}

/** Encode ERC-20 transfer(address to, uint256 value) calldata without external dependencies. */
export function encodeErc20Transfer(toAddress: string, baseUnits: bigint): string {
  const cleanTo = toAddress.toLowerCase().replace(/^0x/, '').padStart(64, '0');
  const amountHex = baseUnits.toString(16).padStart(64, '0');
  return `${ERC20_TRANSFER_SELECTOR}${cleanTo}${amountHex}`;
}

@Injectable()
export class OnchainService {
  constructor(
    @Inject(PG_POOL) private readonly pool: Pool,
    @Optional() @Inject(ONCHAIN_RPC) private readonly rpc: OnchainRpcPort = new JsonRpcClient(),
    @Optional() @Inject(PRIVY_VERIFIER) private readonly privy: PrivyVerifierPort = new LivePrivyVerifier(),
  ) {}

  config(): OnchainNetworkConfig {
    return getOnchainConfig();
  }

  async readUsdcBalance(walletAddress: string): Promise<{ baseUnits: string; balanceMinor: number; rpcAvailable: boolean }> {
    const cfg = getOnchainConfig();
    const data = ERC20_BALANCE_OF_SELECTOR + walletAddress.toLowerCase().replace(/^0x/, '').padStart(64, '0');
    try {
      const hex = await this.rpc.call('eth_call', [{ to: cfg.usdcAddress, data }, 'latest']);
      const raw = typeof hex === 'string' && hex.startsWith('0x') && hex.length > 2 ? BigInt(hex) : 0n;
      return {
        baseUnits: raw.toString(),
        balanceMinor: usdcBaseUnitsToCents(raw),
        rpcAvailable: true,
      };
    } catch {
      return { baseUnits: '0', balanceMinor: 0, rpcAvailable: false };
    }
  }

  async getWallet(u: AuthUser) {
    const cfg = getOnchainConfig();
    const row = (await this.pool.query(
      'select user_id, handle, chain, wallet_address, provider, created_at, updated_at from user_onchain_wallets where user_id=$1',
      [u.id],
    )).rows[0];
    if (!row) {
      return { bound: false, config: cfg, wallet: null };
    }
    const bal = await this.readUsdcBalance(row.wallet_address);
    return {
      bound: true,
      config: cfg,
      wallet: {
        walletAddress: row.wallet_address,
        handle: row.handle ? `@${row.handle}` : null,
        chain: row.chain,
        provider: row.provider,
        currency: 'USD',
        token: 'USDC',
        balanceMinor: bal.balanceMinor,
        balanceBaseUnits: bal.baseUnits,
        rpcAvailable: bal.rpcAvailable,
        explorerUrl: `${cfg.explorerBaseUrl}/address/${row.wallet_address}`,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      },
    };
  }

  async bindWallet(u: AuthUser, body: BindWalletDto) {
    const cfg = getOnchainConfig();
    const addr = body.walletAddress.trim().toLowerCase();
    if (!EVM_ADDRESS_RE.test(addr)) {
      throw new BadRequestException('Invalid EVM wallet address');
    }
    const handle = normalizeHandle(body.handle);
    const provider = body.provider ?? 'privy';

    const addrOwner = (await this.pool.query(
      'select user_id from user_onchain_wallets where wallet_address=$1',
      [addr],
    )).rows[0];
    if (addrOwner && addrOwner.user_id !== u.id) {
      throw new ConflictException('Wallet address is already linked to another account');
    }

    if (handle) {
      const handleOwner = (await this.pool.query(
        'select user_id from user_onchain_wallets where handle=$1',
        [handle],
      )).rows[0];
      if (handleOwner && handleOwner.user_id !== u.id) {
        throw new ConflictException('This @handle is already taken');
      }
    }

    const existing = (await this.pool.query(
      'select user_id, handle from user_onchain_wallets where user_id=$1',
      [u.id],
    )).rows[0];

    if (existing) {
      await this.pool.query(
        `update user_onchain_wallets
         set wallet_address=$2, chain=$3, provider=$4, handle=coalesce($5, handle), updated_at=now()
         where user_id=$1`,
        [u.id, addr, cfg.chain, provider, handle],
      );
    } else {
      await this.pool.query(
        `insert into user_onchain_wallets (user_id, handle, chain, wallet_address, provider)
         values ($1,$2,$3,$4,$5)`,
        [u.id, handle, cfg.chain, addr, provider],
      );
    }
    return this.getWallet(u);
  }

  /** Cryptographically verifies a Privy access token and binds the user's real embedded Base wallet. */
  async syncPrivyWallet(u: AuthUser, body: PrivySyncDto) {
    const verified = await this.privy.verifyAndGetEmbeddedWallet(body.privyAccessToken.trim());
    const result = await this.bindWallet(u, {
      walletAddress: verified.walletAddress,
      handle: body.handle,
      provider: 'privy',
    });
    return {
      ...result,
      privyUserId: verified.privyUserId,
    };
  }

  async resolveRecipient(u: AuthUser, rawQuery: string) {
    const q = (rawQuery ?? '').trim();
    if (!q) throw new BadRequestException('Recipient query is required');
    const cfg = getOnchainConfig();

    if (EVM_ADDRESS_RE.test(q)) {
      const addr = q.toLowerCase();
      const row = (await this.pool.query(
        `select w.user_id, w.handle, w.wallet_address, w.chain, u.phone
         from user_onchain_wallets w join users u on u.id = w.user_id
         where w.wallet_address=$1`,
        [addr],
      )).rows[0];
      return {
        found: true,
        isExternal: !row,
        walletAddress: addr,
        handle: row?.handle ? `@${row.handle}` : null,
        phoneMasked: row?.phone ? maskPhone(row.phone) : null,
        chain: row?.chain ?? cfg.chain,
      };
    }

    if (q.startsWith('@') || /^[a-zA-Z][a-zA-Z0-9_]{2,23}$/.test(q)) {
      const handle = normalizeHandle(q);
      const row = (await this.pool.query(
        `select w.user_id, w.handle, w.wallet_address, w.chain, u.phone
         from user_onchain_wallets w join users u on u.id = w.user_id
         where w.handle=$1`,
        [handle],
      )).rows[0];
      if (!row) throw new NotFoundException(`No Fawran user found for @${handle}`);
      return {
        found: true,
        isExternal: false,
        walletAddress: row.wallet_address,
        handle: `@${row.handle}`,
        phoneMasked: maskPhone(row.phone),
        chain: row.chain,
      };
    }

    const marketsToTry = [u.countryCode ?? 'EG', 'EG', 'AE', 'SA', 'GB', 'US'];
    const normalizedCandidates = new Set<string>();
    for (const m of marketsToTry) {
      try {
        normalizedCandidates.add(normalizePhone(q, m));
      } catch {
        // Ignore mismatched country format
      }
    }
    if (!normalizedCandidates.size) {
      throw new BadRequestException('Enter a valid mobile number, @handle, or 0x wallet address');
    }

    for (const phone of normalizedCandidates) {
      const row = (await this.pool.query(
        `select u.id as user_id, u.phone, w.handle, w.wallet_address, w.chain
         from users u left join user_onchain_wallets w on w.user_id = u.id
         where u.phone=$1`,
        [phone],
      )).rows[0];
      if (row) {
        if (!row.wallet_address) {
          throw new NotFoundException('Recipient exists on Fawran but has not activated their non-custodial USD wallet yet');
        }
        return {
          found: true,
          isExternal: false,
          walletAddress: row.wallet_address,
          handle: row.handle ? `@${row.handle}` : null,
          phoneMasked: maskPhone(row.phone),
          chain: row.chain,
        };
      }
    }
    throw new NotFoundException('No Fawran recipient found for this phone number');
  }

  /** Builds unsigned ERC-20 Circle USDC transfer calldata for client-side non-custodial signing. */
  async prepareTransfer(u: AuthUser, body: PrepareUsdcTransferDto) {
    const cfg = getOnchainConfig();
    const target = await this.resolveRecipient(u, body.recipient);
    const mine = (await this.pool.query(
      'select wallet_address from user_onchain_wallets where user_id=$1',
      [u.id],
    )).rows[0];
    if (mine && String(mine.wallet_address).toLowerCase() === target.walletAddress.toLowerCase()) {
      throw new BadRequestException('Cannot send USDC to your own wallet address');
    }
    const baseUnits = BigInt(body.amountMinor) * 10_000n; // 2-decimal cents -> 6-decimal USDC
    const data = encodeErc20Transfer(target.walletAddress, baseUnits);
    return {
      chain: cfg.chain,
      chainId: cfg.chainId,
      token: 'USDC',
      currency: 'USD',
      to: cfg.usdcAddress,
      data,
      value: '0x0',
      recipientAddress: target.walletAddress,
      recipientHandle: target.handle,
      recipientPhoneMasked: target.phoneMasked,
      amountMinor: body.amountMinor,
      amountBaseUnits: baseUnits.toString(),
    };
  }

  async recordVerifiedTransfer(u: AuthUser, body: RecordTransferDto) {
    const cfg = getOnchainConfig();
    const txHash = body.txHash.trim().toLowerCase();
    if (!TX_HASH_RE.test(txHash)) throw new BadRequestException('Invalid transaction hash');

    const mine = (await this.pool.query(
      'select wallet_address from user_onchain_wallets where user_id=$1',
      [u.id],
    )).rows[0];
    if (!mine) {
      throw new BadRequestException('Bind your non-custodial wallet before recording on-chain transfers');
    }

    const existing = (await this.pool.query(
      'select * from onchain_transfers where tx_hash=$1',
      [txHash],
    )).rows[0];
    if (existing) {
      return {
        recorded: true,
        replayed: true,
        transfer: this.formatTransfer(existing, mine.wallet_address, cfg),
      };
    }

    const receipt = await this.rpc.call('eth_getTransactionReceipt', [txHash]);
    if (!receipt) {
      throw new NotFoundException('Transaction is not yet confirmed on-chain; retry in a few seconds');
    }
    if (receipt.status !== '0x1') {
      throw new BadRequestException('On-chain transaction reverted and did not settle');
    }

    const logs: any[] = Array.isArray(receipt.logs) ? receipt.logs : [];
    const usdcLog = logs.find((log) =>
      typeof log?.address === 'string' &&
      log.address.toLowerCase() === cfg.usdcAddress &&
      Array.isArray(log.topics) &&
      log.topics.length >= 3 &&
      String(log.topics[0]).toLowerCase() === ERC20_TRANSFER_TOPIC,
    );
    if (!usdcLog) {
      throw new BadRequestException('Transaction does not contain a verified Circle USDC transfer on this network');
    }

    const fromAddr = unpadTopicAddress(String(usdcLog.topics[1]));
    const toAddr = unpadTopicAddress(String(usdcLog.topics[2]));
    const myAddr = String(mine.wallet_address).toLowerCase();
    if (fromAddr !== myAddr && toAddr !== myAddr) {
      throw new BadRequestException('This transaction does not belong to your bound wallet address');
    }

    const baseUnits = BigInt(String(usdcLog.data || '0x0'));
    if (baseUnits <= 0n) throw new BadRequestException('Transfer amount must be positive');
    const amountMinor = Math.max(1, usdcBaseUnitsToCents(baseUnits));
    const blockNumber = typeof receipt.blockNumber === 'string' ? Number(BigInt(receipt.blockNumber)) : null;

    const fromUser = (await this.pool.query(
      'select user_id from user_onchain_wallets where wallet_address=$1',
      [fromAddr],
    )).rows[0]?.user_id ?? null;
    const toUser = (await this.pool.query(
      'select user_id from user_onchain_wallets where wallet_address=$1',
      [toAddr],
    )).rows[0]?.user_id ?? null;

    const id = randomUUID();
    await this.pool.query(
      `insert into onchain_transfers
       (id, tx_hash, chain, token, from_user_id, to_user_id, from_address, to_address, amount_base_units, amount_minor, currency, memo, status, block_number)
       values ($1,$2,$3,'USDC',$4,$5,$6,$7,$8,$9,'USD',$10,'confirmed',$11)
       on conflict (tx_hash) do nothing`,
      [id, txHash, cfg.chain, fromUser, toUser, fromAddr, toAddr, baseUnits.toString(), amountMinor, body.memo?.trim() || null, blockNumber],
    );

    const saved = (await this.pool.query('select * from onchain_transfers where tx_hash=$1', [txHash])).rows[0];
    return {
      recorded: true,
      replayed: false,
      transfer: this.formatTransfer(saved, myAddr, cfg),
    };
  }

  async listTransfers(u: AuthUser) {
    const cfg = getOnchainConfig();
    const mine = (await this.pool.query(
      'select wallet_address from user_onchain_wallets where user_id=$1',
      [u.id],
    )).rows[0];
    if (!mine) return [];
    const myAddr = String(mine.wallet_address).toLowerCase();
    const rows = (await this.pool.query(
      `select * from onchain_transfers
       where from_address=$1 or to_address=$1
       order by created_at desc limit 50`,
      [myAddr],
    )).rows;
    return rows.map((row) => this.formatTransfer(row, myAddr, cfg));
  }

  private formatTransfer(row: any, myAddr: string, cfg: OnchainNetworkConfig) {
    const outgoing = String(row.from_address).toLowerCase() === myAddr.toLowerCase();
    return {
      id: row.id,
      txHash: row.tx_hash,
      chain: row.chain,
      token: row.token,
      direction: outgoing ? 'outgoing' : 'incoming',
      fromAddress: row.from_address,
      toAddress: row.to_address,
      amountMinor: Number(row.amount_minor),
      amountBaseUnits: String(row.amount_base_units),
      currency: row.currency,
      memo: row.memo ?? null,
      status: row.status,
      blockNumber: row.block_number ? Number(row.block_number) : null,
      explorerUrl: `${cfg.explorerBaseUrl}/tx/${row.tx_hash}`,
      createdAt: row.created_at,
    };
  }
}

@Controller()
export class OnchainController {
  constructor(private readonly onchain: OnchainService) {}

  @Get('onchain/config')
  config() {
    return this.onchain.config();
  }

  @UseGuards(AuthGuard)
  @Get('onchain/wallet')
  wallet(@CurrentUser() u: AuthUser) {
    return this.onchain.getWallet(u);
  }

  @UseGuards(AuthGuard)
  @Post('onchain/wallet/bind')
  bind(@CurrentUser() u: AuthUser, @Body() body: BindWalletDto) {
    return this.onchain.bindWallet(u, body);
  }

  @UseGuards(AuthGuard)
  @Post('onchain/privy/sync')
  privySync(@CurrentUser() u: AuthUser, @Body() body: PrivySyncDto) {
    return this.onchain.syncPrivyWallet(u, body);
  }

  @UseGuards(AuthGuard)
  @Get('directory/resolve')
  resolve(@CurrentUser() u: AuthUser, @Query('q') q: string) {
    return this.onchain.resolveRecipient(u, q);
  }

  @UseGuards(AuthGuard)
  @Post('onchain/transfers/prepare')
  prepare(@CurrentUser() u: AuthUser, @Body() body: PrepareUsdcTransferDto) {
    return this.onchain.prepareTransfer(u, body);
  }

  @UseGuards(AuthGuard)
  @Post('onchain/transfers/record')
  record(@CurrentUser() u: AuthUser, @Body() body: RecordTransferDto) {
    return this.onchain.recordVerifiedTransfer(u, body);
  }

  @UseGuards(AuthGuard)
  @Get('onchain/transfers')
  transfers(@CurrentUser() u: AuthUser) {
    return this.onchain.listTransfers(u);
  }
}

@Module({
  imports: [AuthModule],
  controllers: [OnchainController],
  providers: [
    OnchainService,
    { provide: ONCHAIN_RPC, useClass: JsonRpcClient },
    { provide: PRIVY_VERIFIER, useClass: LivePrivyVerifier },
  ],
  exports: [OnchainService],
})
export class OnchainModule {}
