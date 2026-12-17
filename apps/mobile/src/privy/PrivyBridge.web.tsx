import React, { createContext, useCallback, useContext, useMemo } from 'react';
import { PrivyProvider, usePrivy, useSendTransaction, useWallets } from '@privy-io/react-auth';
import type { FawranPrivyContextValue, SendPreparedTxInput } from './PrivyBridge';

const PRIVY_APP_ID = (process.env.EXPO_PUBLIC_PRIVY_APP_ID ?? '').trim();
// Only pass an explicit Web Client ID on browser builds (never a Mobile/Native Client ID,
// which forces nativeAppID checks and sets allowed_domains to ["disallowed"]).
const PRIVY_WEB_CLIENT_ID = (process.env.EXPO_PUBLIC_PRIVY_WEB_CLIENT_ID ?? '').trim() || undefined;

const BASE_SEPOLIA_CHAIN = {
  id: 84532,
  name: 'Base Sepolia',
  network: 'base-sepolia',
  nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 },
  rpcUrls: {
    default: { http: ['https://sepolia.base.org'] },
    public: { http: ['https://sepolia.base.org'] },
  },
  blockExplorers: {
    default: { name: 'Basescan', url: 'https://sepolia.basescan.org' },
  },
  testnet: true,
} as const;

const fallbackValue: FawranPrivyContextValue = {
  available: false,
  ready: true,
  authenticated: false,
  embeddedAddress: null,
  loginAndSync: async () => {
    throw new Error('Set EXPO_PUBLIC_PRIVY_APP_ID in apps/mobile/.env.local to enable Privy embedded wallets.');
  },
  getPrivyAccessToken: async () => null,
  sendPreparedUsdcTx: async () => {
    throw new Error('Privy is not configured.');
  },
  logoutPrivy: async () => {},
};

const FawranPrivyContext = createContext<FawranPrivyContextValue>(fallbackValue);

function InnerPrivyBridge({ children }: { children: React.ReactNode }) {
  const { ready, authenticated, login, logout, getAccessToken, user } = usePrivy();
  const { wallets } = useWallets();
  const { sendTransaction } = useSendTransaction();

  const embeddedWallet = useMemo(() => {
    return (
      wallets.find((w) => w.walletClientType === 'privy') ??
      wallets[0] ??
      null
    );
  }, [wallets]);

  const embeddedAddress = useMemo(() => {
    if (embeddedWallet?.address) return embeddedWallet.address.toLowerCase();
    const userWallet = (user as any)?.wallet?.address;
    return typeof userWallet === 'string' ? userWallet.toLowerCase() : null;
  }, [embeddedWallet, user]);

  const loginAndSync = useCallback(async () => {
    login();
  }, [login]);

  const getPrivyAccessToken = useCallback(async () => {
    if (!authenticated) return null;
    return getAccessToken();
  }, [authenticated, getAccessToken]);

  const sendPreparedUsdcTx = useCallback(
    async (tx: SendPreparedTxInput): Promise<string> => {
      if (!authenticated) {
        throw new Error('Connect your Privy embedded wallet first');
      }
      if (embeddedWallet && typeof embeddedWallet.switchChain === 'function') {
        try {
          await embeddedWallet.switchChain(tx.chainId);
        } catch {
          // Proceed even if already on target chain
        }
      }
      const res = await sendTransaction(
        {
          to: tx.to,
          data: tx.data,
          chainId: tx.chainId,
        },
        {
          uiOptions: {
            showWalletUIs: true,
          },
        },
      );
      return res.hash;
    },
    [authenticated, embeddedWallet, sendTransaction],
  );

  const logoutPrivy = useCallback(async () => {
    if (authenticated) await logout();
  }, [authenticated, logout]);

  const value = useMemo<FawranPrivyContextValue>(
    () => ({
      available: true,
      ready,
      authenticated,
      embeddedAddress,
      loginAndSync,
      getPrivyAccessToken,
      sendPreparedUsdcTx,
      logoutPrivy,
    }),
    [ready, authenticated, embeddedAddress, loginAndSync, getPrivyAccessToken, sendPreparedUsdcTx, logoutPrivy],
  );

  return <FawranPrivyContext.Provider value={value}>{children}</FawranPrivyContext.Provider>;
}

export function FawranPrivyProvider({ children }: { children: React.ReactNode }) {
  if (!PRIVY_APP_ID) {
    return <FawranPrivyContext.Provider value={fallbackValue}>{children}</FawranPrivyContext.Provider>;
  }
  return (
    <PrivyProvider
      appId={PRIVY_APP_ID}
      clientId={PRIVY_WEB_CLIENT_ID}
      config={{
        appearance: {
          theme: 'dark',
          accentColor: '#E1324B',
          showWalletLoginFirst: false,
        },
        embeddedWallets: {
          ethereum: {
            createOnLogin: 'users-without-wallets',
          },
        },
        defaultChain: BASE_SEPOLIA_CHAIN as any,
        supportedChains: [BASE_SEPOLIA_CHAIN as any],
      }}
    >
      <InnerPrivyBridge>{children}</InnerPrivyBridge>
    </PrivyProvider>
  );
}

export function useFawranPrivy(): FawranPrivyContextValue {
  return useContext(FawranPrivyContext);
}
