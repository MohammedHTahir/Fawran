import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { OnchainRpcPort, OnchainService, PrivyVerifierPort, encodeErc20Transfer, getOnchainConfig } from '../src/onchain/onchain.module';
import { makeApp } from './helpers';

const ADDR_A = '0x1111111111111111111111111111111111111111';
const ADDR_B = '0x2222222222222222222222222222222222222222';
const TX_HASH = '0x' + 'ab'.repeat(32);
const TRANSFER_TOPIC = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';

function padTopic(addr: string) {
  return '0x' + addr.replace(/^0x/, '').padStart(64, '0');
}

describe('Path 1 Non-Custodial Base USDC & Directory API', () => {
  let app: INestApplication;
  let tokenA: string;
  let tokenB: string;

  const mockRpc: OnchainRpcPort = {
    async call(method: string, params: unknown[]) {
      if (method === 'eth_call') {
        // 125.50 USDC = 125_500_000 base units (6 decimals) = 0x77b0160
        return '0x' + (125_500_000n).toString(16).padStart(64, '0');
      }
      if (method === 'eth_getTransactionReceipt' && params[0] === TX_HASH) {
        const cfg = getOnchainConfig();
        return {
          status: '0x1',
          blockNumber: '0x100',
          logs: [
            {
              address: cfg.usdcAddress,
              topics: [TRANSFER_TOPIC, padTopic(ADDR_A), padTopic(ADDR_B)],
              // 25.00 USDC = 25_000_000 base units
              data: '0x' + (25_000_000n).toString(16).padStart(64, '0'),
            },
          ],
        };
      }
      return null;
    },
  };

  async function login(phone: string) {
    await request(app.getHttpServer()).post('/auth/otp').send({ phone, countryCode: 'EG' }).expect(201);
    const res = await request(app.getHttpServer())
      .post('/auth/verify')
      .send({ phone, countryCode: 'EG', code: '000000' })
      .expect(201);
    return res.body.token as string;
  }

  const mockPrivy: PrivyVerifierPort = {
    async verifyAndGetEmbeddedWallet(accessToken: string) {
      if (accessToken === 'valid-privy-jwt-token-user-c') {
        return {
          privyUserId: 'did:privy:test-user-c',
          walletAddress: '0x3333333333333333333333333333333333333333',
          email: 'mona@fawran.app',
          phone: null,
        };
      }
      if (accessToken === 'valid-privy-jwt-unified-jack') {
        return {
          privyUserId: 'did:privy:unified-jack',
          walletAddress: '0x4444444444444444444444444444444444444444',
          email: 'lloydjack276@gmail.com',
          phone: null,
        };
      }
      throw new Error('bad token');
    },
  };

  beforeAll(async () => {
    const built = await makeApp();
    app = built.app;
    // Inject deterministic RPC & Privy stubs into OnchainService
    const svc = app.get(OnchainService);
    (svc as any).rpc = mockRpc;
    (svc as any).privy = mockPrivy;
    tokenA = await login('01055551111');
    tokenB = await login('01055552222');
  }, 20_000);

  afterAll(async () => {
    if (app) await app.close();
  });

  it('returns Base Sepolia USDC network config', async () => {
    const res = await request(app.getHttpServer()).get('/onchain/config').expect(200);
    expect(res.body.chain).toBe('base-sepolia');
    expect(res.body.chainId).toBe(84532);
    expect(res.body.usdcDecimals).toBe(6);
    expect(res.body.usdcAddress).toMatch(/^0x[a-f0-9]{40}$/);
  });

  it('binds non-custodial wallets & @handles and prevents hijacking', async () => {
    const bindA = await request(app.getHttpServer())
      .post('/onchain/wallet/bind')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ walletAddress: ADDR_A, handle: '@ahmed_cairo', provider: 'privy' })
      .expect(201);
    expect(bindA.body.bound).toBe(true);
    expect(bindA.body.wallet.handle).toBe('@ahmed_cairo');
    expect(bindA.body.wallet.balanceMinor).toBe(12550); // $125.50

    // User B cannot steal User A's address or handle
    await request(app.getHttpServer())
      .post('/onchain/wallet/bind')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ walletAddress: ADDR_A })
      .expect(409);
    await request(app.getHttpServer())
      .post('/onchain/wallet/bind')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ walletAddress: ADDR_B, handle: 'ahmed_cairo' })
      .expect(409);

    // User B binds cleanly
    await request(app.getHttpServer())
      .post('/onchain/wallet/bind')
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ walletAddress: ADDR_B, handle: '@sara_dxb', provider: 'privy' })
      .expect(201);
  });

  it('resolves recipients by @handle, Egyptian phone, or 0x address', async () => {
    const byHandle = await request(app.getHttpServer())
      .get('/directory/resolve?q=@sara_dxb')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(byHandle.body.walletAddress).toBe(ADDR_B);

    const byPhone = await request(app.getHttpServer())
      .get('/directory/resolve?q=01055552222')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(byPhone.body.walletAddress).toBe(ADDR_B);
    expect(byPhone.body.handle).toBe('@sara_dxb');
  });

  it('verifies and records a real Circle USDC transfer receipt idempotently', async () => {
    const rec = await request(app.getHttpServer())
      .post('/onchain/transfers/record')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ txHash: TX_HASH, memo: 'Invoice #104' })
      .expect(201);
    expect(rec.body.recorded).toBe(true);
    expect(rec.body.replayed).toBe(false);
    expect(rec.body.transfer.amountMinor).toBe(2500); // $25.00
    expect(rec.body.transfer.direction).toBe('outgoing');

    // Replay is idempotent
    const replay = await request(app.getHttpServer())
      .post('/onchain/transfers/record')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ txHash: TX_HASH })
      .expect(201);
    expect(replay.body.replayed).toBe(true);

    // Recipient sees it as incoming in transfer history
    const listB = await request(app.getHttpServer())
      .get('/onchain/transfers')
      .set('Authorization', `Bearer ${tokenB}`)
      .expect(200);
    expect(listB.body).toHaveLength(1);
    expect(listB.body[0].direction).toBe('incoming');
    expect(listB.body[0].amountMinor).toBe(2500);
  });

  it('exposes non-custodial Base USDC payment details on hosted checkout /pay/:code', async () => {
    const link = await request(app.getHttpServer())
      .post('/links')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ amount: 5000, description: 'Global USD design fee' })
      .expect(201);

    const page = await request(app.getHttpServer())
      .get(link.body.checkoutPath)
      .expect(200);
    expect(page.text).toContain('GLOBAL NON-CUSTODIAL USDC');
    expect(page.text).toContain(ADDR_A);
    expect(page.text).toContain('@ahmed_cairo');
  });

  it('syncs a Privy embedded wallet via verified JWT and prepares Base USDC transfer calldata', async () => {
    const tokenC = await login('01055553333');
    const syncRes = await request(app.getHttpServer())
      .post('/onchain/privy/sync')
      .set('Authorization', `Bearer ${tokenC}`)
      .send({ privyAccessToken: 'valid-privy-jwt-token-user-c', handle: '@mona_global' })
      .expect(201);
    expect(syncRes.body.bound).toBe(true);
    expect(syncRes.body.privyUserId).toBe('did:privy:test-user-c');
    expect(syncRes.body.wallet.walletAddress).toBe('0x3333333333333333333333333333333333333333');
    expect(syncRes.body.wallet.handle).toBe('@mona_global');

    // Prepare $12.50 USDC transfer from User A to @mona_global
    const prep = await request(app.getHttpServer())
      .post('/onchain/transfers/prepare')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ recipient: '@mona_global', amountMinor: 1250 })
      .expect(201);
    expect(prep.body.chainId).toBe(84532);
    expect(prep.body.to).toBe(getOnchainConfig().usdcAddress);
    expect(prep.body.amountBaseUnits).toBe('12500000');
    expect(prep.body.data).toBe(encodeErc20Transfer('0x3333333333333333333333333333333333333333', 12_500_000n));

    // Cannot prepare transfer to self
    await request(app.getHttpServer())
      .post('/onchain/transfers/prepare')
      .set('Authorization', `Bearer ${tokenC}`)
      .send({ recipient: '@mona_global', amountMinor: 100 })
      .expect(400);
  });

  it('performs unified single login via POST /auth/privy and resolves by email + contacts', async () => {
    const loginRes = await request(app.getHttpServer())
      .post('/auth/privy')
      .send({ privyAccessToken: 'valid-privy-jwt-unified-jack' })
      .expect(201);

    expect(loginRes.body.token).toBeTruthy();
    expect(loginRes.body.defaultCurrency).toBe('USD');
    expect(loginRes.body.handle).toBe('@lloydjack276');
    expect(loginRes.body.email).toBe('lloydjack276@gmail.com');
    expect(loginRes.body.walletAddress).toBe('0x4444444444444444444444444444444444444444');

    // Another user can resolve Jack by email directly
    const byEmail = await request(app.getHttpServer())
      .get('/directory/resolve?q=lloydjack276@gmail.com')
      .set('Authorization', `Bearer ${tokenA}`)
      .expect(200);
    expect(byEmail.body.walletAddress).toBe('0x4444444444444444444444444444444444444444');
    expect(byEmail.body.handle).toBe('@lloydjack276');

    // Directory contacts returns other active Fawran accounts
    const contacts = await request(app.getHttpServer())
      .get('/directory/contacts')
      .set('Authorization', `Bearer ${loginRes.body.token}`)
      .expect(200);
    expect(Array.isArray(contacts.body)).toBe(true);
    expect(contacts.body.some((c: any) => c.handle === '@ahmed_cairo')).toBe(true);
  });
});
