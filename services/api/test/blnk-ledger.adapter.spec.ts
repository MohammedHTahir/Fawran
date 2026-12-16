import { INestApplication } from '@nestjs/common';
import { BlnkLedgerAdapter } from '../src/ledger/blnk-ledger.adapter';
import { makeApp } from './helpers';

describe('BlnkLedgerAdapter', () => {
  let app: INestApplication;
  let pool: any;
  let adapter: BlnkLedgerAdapter;
  const originalFetch = global.fetch;
  const originalEnv = {
    BLNK_BASE_URL: process.env.BLNK_BASE_URL,
    BLNK_LEDGER_ID: process.env.BLNK_LEDGER_ID,
    BLNK_SYSTEM_BALANCE_ID: process.env.BLNK_SYSTEM_BALANCE_ID,
    BLNK_LEDGER_ID_AED: process.env.BLNK_LEDGER_ID_AED,
    BLNK_SYSTEM_BALANCE_ID_AED: process.env.BLNK_SYSTEM_BALANCE_ID_AED,
  };
  const remoteBalances = new Map<string, number>();
  const balanceIds = new Map<string, string>();
  const balanceMeta = new Map<string, {ledger_id:string;currency:string}>();
  const remoteMeta = new Map<string, {ledger_id:string;currency:string}>();
  const txns = new Map<string, any>();
  let nextBalance = 0;

  const json = (body: any, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { 'content-type': 'application/json' },
  });

  beforeAll(async () => {
    process.env.BLNK_BASE_URL = 'http://blnk.test';
    process.env.BLNK_LEDGER_ID = 'ldg_test';
    process.env.BLNK_SYSTEM_BALANCE_ID = 'bln_system';
    process.env.BLNK_LEDGER_ID_AED = 'ldg_aed';
    process.env.BLNK_SYSTEM_BALANCE_ID_AED = 'bln_system_aed';
    ({ app, pool } = await makeApp());
    adapter = new BlnkLedgerAdapter(pool);
    remoteBalances.set('bln_system', 1_000_000);
    remoteMeta.set('bln_system', { ledger_id:'ldg_test', currency:'EGP' });
    remoteBalances.set('bln_system_aed', 500_000);
    remoteMeta.set('bln_system_aed', { ledger_id:'ldg_aed', currency:'AED' });
    global.fetch = jest.fn(async (input: any, init?: RequestInit) => {
      const url = String(input);
      const method = init?.method ?? 'GET';
      if (url.endsWith('/balances/filter')) return json({ data: [] });
      if (url.endsWith('/balances') && method === 'POST') {
        const id = `bln_user_${++nextBalance}`;
        const payload = JSON.parse(String(init?.body));
        balanceIds.set(payload.meta_data.fawran_account_id, id);
        remoteBalances.set(id, 0);
        balanceMeta.set(id, { ledger_id:payload.ledger_id, currency:payload.currency });
        return json({ balance_id: id }, 201);
      }
      if (url.includes('/balances/') && method === 'GET') {
        const id = decodeURIComponent(url.split('/').pop()!);
        if (!remoteBalances.has(id)) return json({ error: 'not found' }, 404);
        const meta = balanceMeta.get(id) ?? remoteMeta.get(id) ?? { ledger_id:'ldg_test', currency:'EGP' };
        return json({ balance: remoteBalances.get(id), ...meta });
      }
      if (url.includes('/transactions/reference/')) {
        const ref = decodeURIComponent(url.split('/').pop()!);
        return txns.has(ref) ? json(txns.get(ref)) : json({ error_detail: { code: 'TXN_NOT_FOUND' } }, 404);
      }
      if (url.endsWith('/transactions') && method === 'POST') {
        const payload = JSON.parse(String(init?.body));
        if (txns.has(payload.reference)) return json({ error_detail: { code: 'TXN_DUPLICATE_REFERENCE' } }, 400);
        const amount = payload.precise_amount;
        if (!payload.allow_overdraft && (remoteBalances.get(payload.source) ?? 0) < amount) {
          return json({ error_detail: { code: 'TXN_INSUFFICIENT_FUNDS' } }, 400);
        }
        remoteBalances.set(payload.source, (remoteBalances.get(payload.source) ?? 0) - amount);
        remoteBalances.set(payload.destination, (remoteBalances.get(payload.destination) ?? 0) + amount);
        const txn = { transaction_id: 'txn_test_1', reference: payload.reference, status: 'APPLIED', precise_amount: amount };
        txns.set(payload.reference, txn);
        return json(txn, 201);
      }
      if (url.endsWith('/transactions/filter')) return json({ data: [] });
      return json({ error: 'unexpected test request', url, method }, 500);
    }) as any;
  });

  afterAll(async () => {
    global.fetch = originalFetch;
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await app.close();
  });

  it('creates a durable Fawran-to-Blnk balance mapping and reads integer piasters', async () => {
    const accountId = 'acct_blnk_test_1';
    await pool.query('insert into accounts (id, kind) values ($1, $2)', [accountId, 'user']);
    expect(await adapter.balance(accountId)).toBe(0);
    expect(balanceIds.get(accountId)).toBe('bln_user_1');
    const mapping = await pool.query('select blnk_balance_id from ledger_account_mappings where local_account_id=$1', [accountId]);
    expect(mapping.rows[0].blnk_balance_id).toBe('bln_user_1');
  });

  it('creates AED balances only in the separately configured AED ledger', async () => {
    const accountId = await adapter.createAccount(null, 'user', 'AED');
    expect(await adapter.balance(accountId)).toBe(0);
    const mapping = await pool.query(
      'select blnk_balance_id, ledger_id, currency from ledger_account_mappings where local_account_id=$1',
      [accountId],
    );
    expect(mapping.rows[0].ledger_id).toBe('ldg_aed');
    expect(mapping.rows[0].currency).toBe('AED');
  });

  it('fails closed for accounts with legacy PostgreSQL ledger activity', async () => {
    const accountId = 'acct_legacy_test';
    await pool.query('insert into accounts (id, kind) values ($1, $2)', [accountId, 'user']);
    await pool.query('insert into ledger_transactions (id, idem_key, kind) values ($1,$2,$3)',
      ['legacy-txn-1', 'legacy-idem-1', 'topup']);
    await pool.query('insert into ledger_entries (id, txn_id, account_id, amount) values ($1,$2,$3,$4)',
      ['legacy-entry-1', 'legacy-txn-1', accountId, 500]);
    await expect(adapter.balance(accountId)).rejects.toThrow(/PostgreSQL ledger history/);
    const mapping = await pool.query('select 1 from ledger_account_mappings where local_account_id=$1', [accountId]);
    expect(mapping.rows).toHaveLength(0);
  });

  it('posts EGP piasters with precision 100 and replays the same idempotency key once', async () => {
    const from = 'sys:provider';
    const to = 'acct_blnk_test_1';
    const first = await adapter.transfer({ from, to, amount: 250, idemKey: 'adapter-test-transfer-01', kind: 'topup' });
    const replay = await adapter.transfer({ from, to, amount: 250, idemKey: 'adapter-test-transfer-01', kind: 'topup' });
    expect(first.txnId).toBe('txn_test_1');
    expect(first.replayed).toBe(false);
    expect(replay).toEqual({ txnId: 'txn_test_1', replayed: true });
    expect(await adapter.balance(to)).toBe(250);
    const post = (global.fetch as jest.Mock).mock.calls.find(([url, init]) =>
      String(url).endsWith('/transactions') && init?.method === 'POST');
    const body = JSON.parse(String(post[1].body));
    expect(body.precise_amount).toBe(250);
    expect(body.precision).toBe(100);
    expect(body.skip_queue).toBe(true);
  });

  it('reconciles pending operations by reference without posting another transaction', async () => {
    const key = 'adapter-pending-reconcile';
    const reference = `fawran_${require('crypto').createHash('sha256').update(key).digest('hex')}`;
    await pool.query(
      `insert into ledger_operations (idempotency_key, request_fingerprint, blnk_reference, status)
       values ($1,$2,$3,'pending')`, [key, 'fingerprint', reference]);
    txns.set(reference, { transaction_id: 'txn_reconciled', reference, status: 'APPLIED', precise_amount: 250 });
    const before = (global.fetch as jest.Mock).mock.calls.length;
    const summary = await adapter.reconcilePending();
    const after = (global.fetch as jest.Mock).mock.calls.length;
    expect(summary.applied).toBe(1);
    expect(after - before).toBe(1);
    const saved = await pool.query('select status, blnk_transaction_id from ledger_operations where idempotency_key=$1', [key]);
    expect(saved.rows[0]).toEqual({ status: 'applied', blnk_transaction_id: 'txn_reconciled' });
  });

  it('rejects changed-payload reuse of an idempotency key', async () => {
    await expect(adapter.transfer({
      from: 'sys:provider', to: 'acct_blnk_test_1', amount: 251,
      idemKey: 'adapter-test-transfer-01', kind: 'topup',
    })).rejects.toThrow(/different request/);
  });

  it('maps non-EGP system provider accounts and allows overdraft only for system accounts', async () => {
    const aedUser = await adapter.createAccount(null, 'user', 'AED');
    remoteBalances.set('bln_system_aed', 0);
    const funded = await adapter.transfer({
      from: 'sys:provider:AED', to: aedUser, amount: 500, currency: 'AED',
      idemKey: 'adapter-aed-system-overdraft-01', kind: 'link_payment',
    });
    expect(funded.replayed).toBe(false);
    expect(await adapter.balance(aedUser)).toBe(500);
    const mapping = await pool.query(
      'select blnk_balance_id, ledger_id from ledger_account_mappings where local_account_id=$1',
      ['sys:provider:AED'],
    );
    expect(mapping.rows[0]).toEqual({ blnk_balance_id: 'bln_system_aed', ledger_id: 'ldg_aed' });

    const aedUser2 = await adapter.createAccount(null, 'user', 'AED');
    await expect(adapter.transfer({
      from: aedUser, to: aedUser2, amount: 999, currency: 'AED',
      idemKey: 'adapter-aed-user-overdraft-01', kind: 'p2p',
    })).rejects.toThrow(/Insufficient funds/);
  });

  it('propagates reconciled Blnk transactions to upstream processing records', async () => {
    const linkId = 'link-reconcile-1';
    const key = `link:${linkId}`;
    const reference = `fawran_${require('crypto').createHash('sha256').update(key).digest('hex')}`;
    await pool.query(
      `insert into payment_links (id, code, merchant_account, amount, status, currency)
       values ($1, 'rec0de1', 'acct_blnk_test_1', 300, 'processing', 'EGP')`,
      [linkId],
    );
    await pool.query(
      `insert into ledger_operations (idempotency_key, request_fingerprint, blnk_reference, status)
       values ($1, 'fp-link', $2, 'pending')`,
      [key, reference],
    );
    txns.set(reference, { transaction_id: 'txn_link_reconciled', reference, status: 'APPLIED', precise_amount: 300 });
    const summary = await adapter.reconcilePending();
    expect(summary.applied).toBeGreaterThanOrEqual(1);
    const updatedLink = await pool.query('select status, paid_txn from payment_links where id=$1', [linkId]);
    expect(updatedLink.rows[0]).toEqual({ status: 'paid', paid_txn: 'txn_link_reconciled' });
  });

  it('fails explicitly instead of silently dropping history entries when detail fetch fails', async () => {
    const baseFetch = global.fetch;
    global.fetch = jest.fn(async (input: any, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith('/transactions/filter')) {
        return json({ data: [{ transaction_id: 'txn_missing_detail', source: 'bln_system', destination: 'bln_user_1', status: 'APPLIED' }] });
      }
      if (url.includes('/transactions/txn_missing_detail')) {
        return json({ error: 'downstream failure' }, 500);
      }
      return (baseFetch as any)(input, init);
    }) as any;
    try {
      await expect(adapter.history('acct_blnk_test_1')).rejects.toThrow(/Unable to load authoritative Blnk transaction details/);
    } finally {
      global.fetch = baseFetch;
    }
  });
});
