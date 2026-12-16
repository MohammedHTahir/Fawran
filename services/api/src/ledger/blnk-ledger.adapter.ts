import {
  BadRequestException, HttpException, Injectable, ServiceUnavailableException,
} from '@nestjs/common';
import { createHash, randomUUID } from 'crypto';
import { Pool } from 'pg';
import { Inject } from '@nestjs/common';
import { PG_POOL, SYSTEM_PROVIDER_ACCOUNT, systemProviderAccount } from '../db/db.module';
import { LedgerPort } from './ledger.port';
import { TransferInput } from './ledger.types';
import { getMarketByCurrency } from '../markets/market-registry';

const TERMINAL_SUCCESS = new Set(['APPLIED']);
const PENDING = new Set(['QUEUED', 'INFLIGHT']);
type Json = Record<string, any>;

@Injectable()
export class BlnkLedgerAdapter implements LedgerPort {
  private readonly baseUrl: string;
  private readonly apiKey?: string;

  constructor(@Inject(PG_POOL) private readonly pool: Pool) {
    this.baseUrl = (process.env.BLNK_BASE_URL ?? 'http://127.0.0.1:5001').replace(/\/+$/, '');
    this.apiKey = process.env.BLNK_API_KEY;
  }

  private config(currency: string) {
    const suffix = currency.toUpperCase();
    const ledgerId = process.env[`BLNK_LEDGER_ID_${suffix}`] ??
      (suffix === 'EGP' ? process.env.BLNK_LEDGER_ID : undefined);
    const systemBalanceId = process.env[`BLNK_SYSTEM_BALANCE_ID_${suffix}`] ??
      (suffix === 'EGP' ? process.env.BLNK_SYSTEM_BALANCE_ID : undefined);
    if (!ledgerId) throw new ServiceUnavailableException(`Blnk ledger is not configured for ${suffix}; set BLNK_LEDGER_ID_${suffix}`);
    if (!systemBalanceId) throw new ServiceUnavailableException(`Blnk system balance is not configured for ${suffix}; set BLNK_SYSTEM_BALANCE_ID_${suffix}`);
    if (!getMarketByCurrency(suffix)) throw new ServiceUnavailableException(`Currency ${suffix} is not supported by the market catalog`);
    if (process.env.NODE_ENV === 'production') {
      if (!this.apiKey) throw new ServiceUnavailableException('BLNK_API_KEY is required when Blnk is used in production');
      if (!this.baseUrl.startsWith('https://')) throw new ServiceUnavailableException('Blnk must use HTTPS in production');
      if (process.env.BLNK_SECURE_MODE !== 'true') {
        throw new ServiceUnavailableException('BLNK_SECURE_MODE=true is required before using Blnk in production');
      }
    }
    return { ledgerId, systemBalanceId, precision: 10 ** getMarketByCurrency(suffix)!.currencyMinorUnit };
  }

  private async request(path: string, init: RequestInit = {}): Promise<Json> {
    if (process.env.NODE_ENV === 'production') {
      if (!this.apiKey || !this.baseUrl.startsWith('https://') || process.env.BLNK_SECURE_MODE !== 'true') {
        throw new ServiceUnavailableException('Blnk production transport is not securely configured');
      }
    }
    const headers = new Headers(init.headers);
    headers.set('content-type', 'application/json');
    if (this.apiKey) headers.set('X-blnk-key', this.apiKey);
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        ...init, headers, signal: init.signal ?? AbortSignal.timeout(10_000),
      });
    } catch (error) {
      throw new ServiceUnavailableException(`Blnk request failed: ${error instanceof Error ? error.message : 'network error'}`);
    }
    const raw = await response.text();
    let body: Json = {};
    try {
      const parsed = raw ? JSON.parse(raw) : {};
      body = parsed && typeof parsed === 'object' ? parsed : {};
    } catch { body = { message: raw }; }
    if (!response.ok) {
      const code = body.error_detail?.code ?? body.code;
      const message = body.error_detail?.message ?? body.error ?? body.message ?? `Blnk HTTP ${response.status}`;
      const error = new Error(String(message)) as Error & { status?: number; code?: string };
      error.status = response.status; error.code = code;
      throw error;
    }
    return body;
  }

  private rows(response: Json): any[] {
    if (Array.isArray(response)) return response;
    return response?.data ?? response?.value ?? [];
  }

  private async resolveBalance(localAccountId: string): Promise<string> {
    const local = await this.pool.query('select id, owner_id, kind, currency from accounts where id=$1', [localAccountId]);
    if (!local.rows[0]) throw new BadRequestException('Unknown account');
    const currency = String(local.rows[0].currency);
    const cfg = this.config(currency);
    const known = await this.pool.query(
      'select blnk_balance_id, ledger_id, currency from ledger_account_mappings where local_account_id=$1', [localAccountId]);
    if (known.rows[0]) {
      if (known.rows[0].currency !== currency || known.rows[0].ledger_id !== cfg.ledgerId) {
        throw new ServiceUnavailableException('Existing Blnk mapping does not match the account currency ledger');
      }
      return known.rows[0].blnk_balance_id as string;
    }

    if (localAccountId === SYSTEM_PROVIDER_ACCOUNT || localAccountId === systemProviderAccount(currency)) {
      const remote = await this.request(`/balances/${encodeURIComponent(cfg.systemBalanceId)}`);
      if (remote.ledger_id !== cfg.ledgerId || remote.currency !== currency) {
        throw new ServiceUnavailableException(`Configured Blnk system balance must belong to the ${currency} ledger and use ${currency}`);
      }
      await this.pool.query(
        `insert into ledger_account_mappings (local_account_id, blnk_balance_id, ledger_id, currency)
         values ($1,$2,$3,$4) on conflict (local_account_id) do nothing`,
        [localAccountId, cfg.systemBalanceId, cfg.ledgerId, currency]);
      const saved = await this.pool.query(
        'select blnk_balance_id from ledger_account_mappings where local_account_id=$1', [localAccountId]);
      if (!saved.rows[0]) throw new ServiceUnavailableException('Unable to map the configured Blnk system balance');
      return saved.rows[0].blnk_balance_id as string;
    }

    // Serialize balance creation per Fawran account. The local account row is the
    // durable lock; if a process dies after Blnk creates the balance, the mapping
    // is written in this same DB transaction before another request can create one.
    const client = await this.pool.connect();
    try {
      await client.query('begin');
      const account = await client.query(
        'select id, owner_id, kind, currency from accounts where id=$1 for update', [localAccountId]);
      if (!account.rows[0]) throw new BadRequestException('Unknown account');
      if (account.rows[0].currency !== currency) throw new ServiceUnavailableException('Account currency changed during Blnk balance provisioning');
      const legacyActivity = await client.query(
        'select id from ledger_entries where account_id=$1 limit 1', [localAccountId]);
      if (legacyActivity.rows.length > 0) {
        throw new ServiceUnavailableException(
          'This account has PostgreSQL ledger history; migrate and reconcile it before enabling Blnk for this wallet',
        );
      }
      const again = await client.query(
        'select blnk_balance_id from ledger_account_mappings where local_account_id=$1', [localAccountId]);
      if (again.rows[0]) {
        await client.query('commit');
        return again.rows[0].blnk_balance_id as string;
      }
      const recovered = await this.request('/balances/filter', {
        method: 'POST',
        body: JSON.stringify({ filters: [{ field: 'meta_data.fawran_account_id', operator: 'eq', value: localAccountId }], limit: 1 }),
      });
      const recoveredRows = this.rows(recovered);
      const recoveredId = recoveredRows[0]?.balance_id ?? recoveredRows[0]?.id;
      const created = recoveredId ? { balance_id: recoveredId } : await this.request('/balances', {
        method: 'POST',
        body: JSON.stringify({
          ledger_id: cfg.ledgerId, currency,
          meta_data: { fawran_account_id: localAccountId, fawran_owner_id: account.rows[0].owner_id ?? '' },
        }),
      });
      const remoteId = created.balance_id ?? created.id;
      if (typeof remoteId !== 'string' || !remoteId) throw new ServiceUnavailableException('Blnk balance response omitted balance_id');
      const remoteBalance = await this.request(`/balances/${encodeURIComponent(remoteId)}`);
      if (remoteBalance.ledger_id !== cfg.ledgerId || remoteBalance.currency !== currency) {
        throw new ServiceUnavailableException(`Created or recovered Blnk balance is not in the configured ${currency} ledger`);
      }
      await client.query(
        `insert into ledger_account_mappings (local_account_id, blnk_balance_id, ledger_id, currency)
         values ($1,$2,$3,$4)`,
        [localAccountId, remoteId, cfg.ledgerId, currency]);
      await client.query('commit');
      return remoteId;
    } catch (error) {
      await client.query('rollback').catch(() => undefined);
      throw error;
    } finally { client.release(); }
  }

  async createAccount(ownerId: string | null, kind = 'user', currency = 'EGP'): Promise<string> {
    this.config(currency);
    const id = randomUUID();
    await this.pool.query('insert into accounts (id, owner_id, kind, currency) values ($1,$2,$3,$4)', [id, ownerId, kind, currency]);
    await this.resolveBalance(id);
    return id;
  }

  async balance(accountId: string): Promise<number> {
    const remoteId = await this.resolveBalance(accountId);
    const body = await this.request(`/balances/${encodeURIComponent(remoteId)}`);
    const value = body.balance;
    if (!Number.isSafeInteger(value)) throw new ServiceUnavailableException('Blnk returned a non-integer minor-unit balance');
    return value;
  }

  private reference(key: string): string {
    return `fawran_${createHash('sha256').update(key).digest('hex')}`;
  }

  private fingerprint(t: TransferInput, currency: string): string {
    return createHash('sha256').update(JSON.stringify({
      from: t.from, to: t.to, amount: t.amount, currency, kind: t.kind, memo: t.memo ?? null,
    })).digest('hex');
  }

  private async findByReference(reference: string): Promise<Json | null> {
    try {
      const result = await this.request(`/transactions/reference/${encodeURIComponent(reference)}`);
      return result.data ?? result;
    } catch (error: any) {
      if (error?.status === 404 || error?.code === 'TXN_NOT_FOUND') return null;
      throw error;
    }
  }

  private async persistOperation(key: string, fingerprint: string, reference: string) {
    const client = await this.pool.connect();
    try {
      await client.query('begin');
      await client.query(
        `insert into ledger_operations (idempotency_key, request_fingerprint, blnk_reference, status)
         values ($1,$2,$3,'processing') on conflict (idempotency_key) do nothing`,
        [key, fingerprint, reference]);
      const result = await client.query(
        'select request_fingerprint, blnk_reference, status, blnk_transaction_id from ledger_operations where idempotency_key=$1 for update',
        [key]);
      const op = result.rows[0];
      if (!op || op.request_fingerprint !== fingerprint || op.blnk_reference !== reference) {
        throw new BadRequestException('Idempotency key was already used for a different request');
      }
      await client.query('commit');
      return op;
    } catch (error) {
      await client.query('rollback').catch(() => undefined);
      throw error;
    } finally { client.release(); }
  }

  private async markOperation(key: string, status: string, txnId?: string, message?: string) {
    await this.pool.query(
      `update ledger_operations set status=$2, blnk_transaction_id=coalesce($3,blnk_transaction_id),
       last_error=$4, updated_at=now() where idempotency_key=$1`,
      [key, status, txnId ?? null, message ?? null]);
  }

  async transfer(t: TransferInput): Promise<{ txnId: string; replayed: boolean }> {
    if (!Number.isSafeInteger(t.amount) || t.amount <= 0) throw new BadRequestException('Amount must be a positive integer currency minor units');
    if (t.from === t.to) throw new BadRequestException('Cannot transfer to the same account');
    if (!t.idemKey || t.idemKey.length > 512) throw new BadRequestException('Invalid idempotency key');
    const accounts = await this.pool.query('select id, kind, currency from accounts where id=$1 or id=$2', [t.from, t.to]);
    if (accounts.rows.length !== 2 || accounts.rows[0].currency !== accounts.rows[1].currency) {
      throw new BadRequestException('Blnk transfers require two accounts with the same currency');
    }
    const fromAccount = accounts.rows.find((row: any) => row.id === t.from);
    const allowOverdraft = fromAccount?.kind === 'system';
    const currency = String(accounts.rows[0].currency);
    if (t.currency && t.currency !== currency) throw new BadRequestException('Transfer currency does not match account currency');
    const cfg = this.config(currency);
    const from = await this.resolveBalance(t.from);
    const to = await this.resolveBalance(t.to);
    const fingerprint = this.fingerprint(t, currency);
    const reference = this.reference(t.idemKey);
    const op = await this.persistOperation(t.idemKey, fingerprint, reference);
    if (op.status === 'applied' && op.blnk_transaction_id) {
      return { txnId: op.blnk_transaction_id, replayed: true };
    }

    // Always resolve by the original stable reference before retrying. A previous
    // request may have reached Blnk even if the API process timed out.
    let result = await this.findByReference(reference);
    let replayed = Boolean(result || op.status === 'applied');
    if (!result) {
      try {
        result = await this.request('/transactions', {
          method: 'POST',
          body: JSON.stringify({
            precise_amount: t.amount, precision: cfg.precision, currency,
            source: from, destination: to, reference, description: t.memo ?? t.kind,
            skip_queue: true, allow_overdraft: allowOverdraft,
            meta_data: { fawran_kind: t.kind },
          }),
        });
        result = result.data ?? result;
      } catch (error: any) {
        if (error?.code === 'TXN_INSUFFICIENT_FUNDS') {
          await this.markOperation(t.idemKey, 'failed', undefined, 'Insufficient funds');
          throw new HttpException('Insufficient funds', 422);
        }
        if (error?.code === 'TXN_DUPLICATE_REFERENCE' || error?.status === 409) {
          result = await this.findByReference(reference);
          if (!result) {
            await this.markOperation(t.idemKey, 'unknown', undefined, 'Duplicate reference reported but lookup returned no transaction');
            throw new ServiceUnavailableException('Blnk reported a duplicate reference but the original transaction could not be resolved');
          }
          replayed = true;
        } else {
          await this.markOperation(t.idemKey, 'unknown', undefined, String(error?.message ?? error));
          throw error;
        }
      }
    }

    if (!result) {
      await this.markOperation(t.idemKey, 'unknown', undefined, 'Blnk transaction could not be resolved');
      throw new ServiceUnavailableException('Blnk transaction outcome is unknown; retry with the same idempotency key');
    }
    const status = String(result.status ?? '').toUpperCase();
    const txnId = result.transaction_id ?? result.id;
    if (status === 'APPLIED' && typeof txnId === 'string') {
      await this.markOperation(t.idemKey, 'applied', txnId);
      return { txnId, replayed };
    }
    if (PENDING.has(status)) {
      await this.markOperation(t.idemKey, 'pending', typeof txnId === 'string' ? txnId : undefined);
      throw new ServiceUnavailableException('Transfer is pending in Blnk; retry with the same idempotency key to reconcile it');
    }
    if (status === 'REJECTED' || status === 'VOID') {
      await this.markOperation(t.idemKey, 'failed', typeof txnId === 'string' ? txnId : undefined, status);
      throw new HttpException(`Blnk rejected the transfer: ${status}`, 422);
    }
    await this.markOperation(t.idemKey, 'unknown', typeof txnId === 'string' ? txnId : undefined, `Unexpected Blnk status: ${status || 'missing'}`);
    throw new ServiceUnavailableException('Blnk returned an unrecognized transaction state; reconciliation is required');
  }

  /** Reconcile uncertain operations without ever submitting a second movement. */
  async reconcilePending(limit = 100) {
    const safeLimit = Math.max(1, Math.min(500, Math.trunc(limit)));
    const rows = await this.pool.query(
      `select idempotency_key, blnk_reference from ledger_operations
       where status in ('processing','pending','unknown')
       order by updated_at asc limit $1`, [safeLimit]);
    const summary = { checked: 0, applied: 0, failed: 0, pending: 0, unknown: 0 };
    for (const row of rows.rows) {
      summary.checked++;
      try {
        const transaction = await this.findByReference(row.blnk_reference);
        const status = String(transaction?.status ?? '').toUpperCase();
        const txnId = transaction?.transaction_id ?? transaction?.id;
        if (status === 'APPLIED' && typeof txnId === 'string') {
          await this.markOperation(row.idempotency_key, 'applied', txnId);
          await this.reconcileUpstream(row.idempotency_key, 'applied', txnId);
          summary.applied++;
        } else if (status === 'REJECTED' || status === 'VOID') {
          await this.markOperation(row.idempotency_key, 'failed', typeof txnId === 'string' ? txnId : undefined, status);
          await this.reconcileUpstream(row.idempotency_key, 'failed');
          summary.failed++;
        } else if (PENDING.has(status)) {
          await this.markOperation(row.idempotency_key, 'pending', typeof txnId === 'string' ? txnId : undefined);
          summary.pending++;
        } else {
          await this.markOperation(row.idempotency_key, 'unknown', undefined, 'No terminal Blnk transaction found');
          summary.unknown++;
        }
      } catch (error) {
        await this.markOperation(row.idempotency_key, 'unknown', undefined,
          error instanceof Error ? error.message : 'Reconciliation request failed');
        summary.unknown++;
      }
    }
    return summary;
  }

  /** Propagate terminal Blnk reconciliation results to upstream records left in 'processing'. */
  private async reconcileUpstream(idempotencyKey: string, status: 'applied' | 'failed', txnId?: string) {
    if (status === 'applied' && txnId) {
      await this.pool.query(
        `update payment_attempts set status='succeeded', ledger_txn_id=coalesce(ledger_txn_id,$2), updated_at=now()
         where idempotency_key=$1 and status='processing'`,
        [idempotencyKey, txnId],
      );
      if (idempotencyKey.startsWith('link:')) {
        const linkId = idempotencyKey.slice('link:'.length);
        await this.pool.query(
          `update payment_links set status='paid', paid_txn=coalesce(paid_txn,$2)
           where id=$1 and status='processing'`,
          [linkId, txnId],
        );
      } else if (idempotencyKey.startsWith('p2p-request:')) {
        const requestId = idempotencyKey.slice('p2p-request:'.length);
        await this.pool.query(
          `update wallet_payment_requests set status='accepted', ledger_txn_id=coalesce(ledger_txn_id,$2), updated_at=now()
           where id=$1 and status='processing'`,
          [requestId, txnId],
        );
      }
      return;
    }
    // For P2P requests (no external PSP charge), a definitive ledger rejection safely returns the request to pending.
    // Top-ups and payment links stay in 'processing' when a PSP charge succeeded but ledger posting was rejected.
    if (status === 'failed' && idempotencyKey.startsWith('p2p-request:')) {
      const requestId = idempotencyKey.slice('p2p-request:'.length);
      await this.pool.query(
        `update wallet_payment_requests set status='pending', updated_at=now()
         where id=$1 and status='processing' and ledger_txn_id is null`,
        [requestId],
      );
    }
  }

  async history(accountId: string, limit = 50) {
    const account = await this.pool.query('select currency from accounts where id=$1', [accountId]);
    if (!account.rows[0]) throw new BadRequestException('Unknown account');
    const currency = String(account.rows[0].currency);
    const remoteId = await this.resolveBalance(accountId);
    const pageSize = Math.max(1, Math.min(100, Math.trunc(limit)));
    const [debits, credits] = await Promise.all([
      this.request('/transactions/filter', { method: 'POST', body: JSON.stringify({
        filters: [{ field: 'source', operator: 'eq', value: remoteId }],
        sort_by: 'created_at', sort_order: 'desc', limit: pageSize,
      }) }),
      this.request('/transactions/filter', { method: 'POST', body: JSON.stringify({
        filters: [{ field: 'destination', operator: 'eq', value: remoteId }],
        sort_by: 'created_at', sort_order: 'desc', limit: pageSize,
      }) }),
    ]);
    const deduped = new Map<string, any>();
    for (const row of [...this.rows(debits), ...this.rows(credits)]) {
      const id = row.transaction_id ?? row.id;
      if (id && !deduped.has(id)) deduped.set(id, row);
    }
    const candidates = [...deduped.entries()];
    const resolved: Array<{ id: string; row: any; detail: any }> = [];
    const batchSize = 5;
    for (let i = 0; i < candidates.length; i += batchSize) {
      const batch = candidates.slice(i, i + batchSize);
      const batchResults = await Promise.all(batch.map(async ([id, row]) => {
        if (Number.isSafeInteger(row.precise_amount)) return { id, row, detail: row };
        // Some filter responses omit precise_amount. Never reconstruct piasters from
        // the floating display amount and never silently drop rows on fetch failure.
        try {
          const fetched = await this.request(`/transactions/${encodeURIComponent(id)}`);
          return { id, row, detail: fetched.data ?? fetched };
        } catch (error) {
          throw new ServiceUnavailableException(
            `Unable to load authoritative Blnk transaction details for ${id}: ${error instanceof Error ? error.message : 'fetch failed'}`,
          );
        }
      }));
      resolved.push(...batchResults);
    }
    const items: Array<{ id: string; kind: string; memo: string | null; createdAt: Date | string; amount: number; currency: string }> = [];
    for (const { id, row, detail } of resolved) {
      if (detail.status !== 'APPLIED' || !Number.isSafeInteger(detail.precise_amount)) continue;
      const precise = detail.precise_amount;
      const source = detail.source ?? row.source;
      items.push({
        id,
        kind: detail.meta_data?.fawran_kind ?? row.meta_data?.fawran_kind ?? detail.description ?? row.description ?? 'transfer',
        memo: detail.description ?? row.description ?? null,
        createdAt: detail.created_at ?? row.created_at,
        amount: source === remoteId ? -precise : precise,
        currency,
      });
    }
    return items.sort((a, b) =>
      new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, pageSize);
  }
}
