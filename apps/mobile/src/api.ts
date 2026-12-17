import * as SecureStore from './storage';
import { Copy } from './i18n';

export type MarketCode = 'AE' | 'EG' | 'SA' | 'GB' | 'US';
export type Tx = { id: string; kind: string; amount: number; currency?: string; createdAt: string; memo?: string | null };
export type WalletSummary = { accountId: string; currency: string; balance: number; unit: string; createdAt: string };
export type RewardSummary = {
  unit: 'POINTS';
  pointsBalance: number;
  lifetimeEarnedPoints: number;
  tier: string;
  referralCode: string;
  history: Array<{ id: string; kind: string; points: number; reference?: string | null; createdAt: string; expiresAt?: string | null }>;
};
export type MerchantSummary = { id: string; display_name: string; country_code: string; currency: string; kyb_status: string; status: string; role: string };
export type MerchantDetails = {
  merchantId: string; legalName: string; displayName: string; countryCode: string; currency: string;
  kybStatus: string; status: string; role: string; paymentsEnabled: boolean;
  accounts: Array<{ currency: string; balance: number; settlementStatus: string }>;
};
export type MerchantMember = { userId: string; phone: string; role: 'owner' | 'admin' | 'manager' | 'viewer'; createdAt: string };
export type MerchantInvitation = { invitationId: string; invitedUserId: string; phone: string; role: 'admin' | 'manager' | 'viewer'; status: string; expiresAt: string; createdAt: string };
export type MerchantStore = { storeId: string; name: string; countryCode: string; address: string | null; status: 'draft' | 'active' | 'suspended'; createdAt: string };
export type MerchantAnalytics = {
  merchantId: string;
  period: { from: string; to: string; basis: string };
  totals: { linkCount: number; paidCount: number; openCount: number; inactiveCount: number };
  currencies: Array<{ currency: string; linkCount: number; paidCount: number; paidVolumeMinor: string; openCount: number; inactiveCount: number; conversionBps: number }>;
  note: string;
};
export type MyMerchantInvitation = { invitationId: string; merchantId: string; merchantName: string; countryCode: string; role: string; status: string; expiresAt: string; createdAt: string; invitedByPhone: string };
export type AuthSession = { id: string; created_at: string; last_used_at: string | null; expires_at: string; is_current: boolean };
export type WalletPaymentRequest = {
  id: string; amount: number; currency: string; note: string | null; status: string;
  direction: 'incoming' | 'outgoing'; counterparty_phone: string; expires_at: string; ledger_txn_id: string | null;
};
export type ReceiveCode = { code: string; deepLink: string; purpose: string };
export type OnchainConfig = {
  chain: 'base-sepolia' | 'base';
  chainId: number;
  label: string;
  isTestnet: boolean;
  usdcAddress: string;
  usdcDecimals: number;
  rpcUrl: string;
  explorerBaseUrl: string;
  privyAppId: string | null;
  rampProvider: 'transak' | 'moonpay' | 'bridge' | null;
  rampBaseUrl: string | null;
};
export type OnchainWallet = {
  walletAddress: string;
  handle: string | null;
  email?: string | null;
  chain: 'base-sepolia' | 'base';
  provider: 'privy' | 'turnkey' | 'external';
  currency: 'USD';
  token: 'USDC';
  balanceMinor: number;
  balanceBaseUnits: string;
  rpcAvailable: boolean;
  explorerUrl: string;
  createdAt: string;
  updatedAt: string;
};
export type OnchainWalletResponse = { bound: boolean; config: OnchainConfig; rates?: Record<string, number>; wallet: OnchainWallet | null };
export type DirectoryContact = { handle: string | null; label: string; identifier: string; walletAddress: string };
export type PreparedUsdcTx = {
  chain: string;
  chainId: number;
  to: string;
  data: string;
  recipientAddress: string;
  recipientHandle: string | null;
  amountMinor: number;
};
export type OnchainTransfer = {
  id: string;
  txHash: string;
  chain: string;
  token: string;
  direction: 'incoming' | 'outgoing';
  fromAddress: string;
  toAddress: string;
  counterpartyLabel?: string;
  amountMinor: number;
  amountBaseUnits: string;
  currency: string;
  memo: string | null;
  status: string;
  blockNumber: number | null;
  explorerUrl: string;
  createdAt: string;
};
export type ResolvedRecipient = {
  found: boolean;
  isExternal: boolean;
  walletAddress: string;
  handle: string | null;
  phoneMasked: string | null;
  chain: string;
};
export type ApiError = Error & { status: number };

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://10.0.2.2:3000').replace(/\/$/, '');

let accessTokenCache: string | null = null;
let onAuthExpiredHandler: (() => void) | null = null;
let refreshInFlight: Promise<string | null> | null = null;

export const setAccessTokenCache = (token: string | null) => {
  accessTokenCache = token;
};

export const setOnAuthExpired = (handler: (() => void) | null) => {
  onAuthExpiredHandler = handler;
};

async function refreshAccessToken(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = (async () => {
      const refreshToken = await SecureStore.getItemAsync('fawran.refreshToken');
      if (!refreshToken) {
        accessTokenCache = null;
        await SecureStore.deleteItemAsync('fawran.token');
        onAuthExpiredHandler?.();
        return null;
      }
      let response: Response;
      try {
        response = await fetch(API_URL + '/auth/refresh', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refreshToken }),
          signal: AbortSignal.timeout(12_000),
        });
      } catch {
        const e = new Error('network') as ApiError;
        e.status = 0;
        throw e;
      }
      if (!response.ok) {
        accessTokenCache = null;
        await Promise.all([
          SecureStore.deleteItemAsync('fawran.token'),
          SecureStore.deleteItemAsync('fawran.refreshToken'),
        ]);
        onAuthExpiredHandler?.();
        return null;
      }
      const session = (await response.json()) as { token: string; refreshToken: string };
      accessTokenCache = session.token;
      await Promise.all([
        SecureStore.setItemAsync('fawran.token', session.token),
        SecureStore.setItemAsync('fawran.refreshToken', session.refreshToken),
      ]);
      return session.token;
    })().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

export async function api<T>(path: string, token?: string | null, method = 'GET', body?: unknown, idem?: string): Promise<T> {
  const send = async (authToken: string | null) => {
    try {
      return await fetch(API_URL + path, {
        method,
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { Authorization: 'Bearer ' + authToken } : {}),
          ...(idem ? { 'Idempotency-Key': idem } : {}),
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
    } catch {
      const e = new Error('network') as ApiError;
      e.status = 0;
      throw e;
    }
  };
  const activeToken = accessTokenCache ?? token ?? null;
  let r = await send(activeToken);
  if (r.status === 401 && activeToken && path !== '/auth/refresh') {
    const refreshedToken = await refreshAccessToken();
    if (refreshedToken) r = await send(refreshedToken);
  }
  const data = await r.json().catch(() => null);
  if (!r.ok) {
    const e = new Error(data?.message || 'Request failed') as ApiError;
    e.status = r.status;
    throw e;
  }
  return data as T;
}

export const errorText = (e: unknown, w: Copy) => {
  const err = e as ApiError;
  const s = err?.status;
  const message = String(err?.message || '');
  if (s === 0) return w.network;
  if (s === 401) return w.session;
  if (s === 404) return w.missing;
  if (s === 402) return w.paymentDeclined;
  if (s === 422 || message.toLowerCase().includes('insufficient funds')) return w.funds;
  if (s === 429) return w.rateLimit;
  if (s === 503) return w.serviceUnavailable;
  if (message.toLowerCase().includes('invalid mobile number') || message.toLowerCase().includes('invalid egyptian mobile')) return w.invalidPhone;
  if (message.toLowerCase().includes('amount')) return w.invalidAmount;
  if (s === 400) return w.invalidRequest;
  return w.generic;
};
