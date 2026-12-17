import React, { createContext, useCallback, useContext, useMemo, useRef } from 'react';
import {
  PrivyProvider,
  useCreateWallet,
  useLoginWithEmail,
  usePrivy,
  useSendTransaction,
  useWallets,
} from '@privy-io/react-auth';
import type { FawranPrivyContextValue, SendPreparedTxInput } from './PrivyBridge';

const PRIVY_APP_ID = (process.env.EXPO_PUBLIC_PRIVY_APP_ID ?? '').trim();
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
  sendEmailCode: async () => {
    throw new Error('Privy App ID is not configured.');
  },
  verifyEmailCode: async () => {
    throw new Error('Privy App ID is not configured.');
  },
  getPrivyAccessToken: async () => null,
  sendPreparedUsdcTx: async () => {
    throw new Error('Privy is not configured.');
  },
  logoutPrivy: async () => {},
};

const FawranPrivyContext = createContext<FawranPrivyContextValue>(fallbackValue);

function InnerPrivyBridge({ children }: { children: React.ReactNode }) {
  const { ready, authenticated, logout, getAccessToken, user } = usePrivy();
  const { wallets } = useWallets();
  const { sendCode, loginWithCode } = useLoginWithEmail();
  const { createWallet } = useCreateWallet();
  const { sendTransaction } = useSendTransaction();

  const walletsRef = useRef(wallets);
  walletsRef.current = wallets;
  const userRef = useRef(user);
  userRef.current = user;

  const embeddedWallet = useMemo(() => {
    return wallets.find((w) => w.walletClientType === 'privy') ?? wallets[0] ?? null;
  }, [wallets]);

  const embeddedAddress = useMemo(() => {
    if (embeddedWallet?.address) return embeddedWallet.address.toLowerCase();
    const userWallet = (user as any)?.wallet?.address;
    return typeof userWallet === 'string' ? userWallet.toLowerCase() : null;
  }, [embeddedWallet, user]);

  const sendEmailCode = useCallback(
    async (email: string) => {
      await sendCode({ email: email.trim().toLowerCase() });
    },
    [sendCode],
  );

  const verifyEmailCode = useCallback(
    async (code: string): Promise<{ accessToken: string; walletAddress: string }> => {
      await loginWithCode({ code: code.trim() });

      // Wait briefly for Privy's embedded wallet to auto-provision (or trigger createWallet if absent)
      let addr =
        walletsRef.current.find((w) => w.walletClientType === 'privy')?.address ||
        (userRef.current as any)?.wallet?.address ||
        '';

      for (let i = 0; i < 12 && !addr; i++) {
        await new Promise((r) => setTimeout(r, 350));
        addr =
          walletsRef.current.find((w) => w.walletClientType === 'privy')?.address ||
          walletsRef.current[0]?.address ||
          (userRef.current as any)?.wallet?.address ||
          '';
      }

      if (!addr) {
        try {
          const created = await createWallet();
          addr = created?.address ?? '';
        } catch {
          // If Privy already created it concurrently, re-read from refs
          addr =
            walletsRef.current.find((w) => w.walletClientType === 'privy')?.address ||
            (userRef.current as any)?.wallet?.address ||
            '';
        }
      }

      const accessToken = await getAccessToken();
      if (!accessToken) {
        throw new Error('Could not retrieve session token after verification. Please try again.');
      }
      return { accessToken, walletAddress: String(addr).toLowerCase() };
    },
    [loginWithCode, createWallet, getAccessToken],
  );

  const getPrivyAccessToken = useCallback(async () => {
    if (!authenticated) return null;
    return getAccessToken();
  }, [authenticated, getAccessToken]);

  const sendPreparedUsdcTx = useCallback(
    async (tx: SendPreparedTxInput): Promise<string> => {
      if (!authenticated) {
        throw new Error('Please sign in again to authorize this transfer.');
      }
      if (embeddedWallet && typeof embeddedWallet.switchChain === 'function') {
        try {
          await embeddedWallet.switchChain(tx.chainId);
        } catch {
          // Already on target chain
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
            showWalletUIs: false,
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
      sendEmailCode,
      verifyEmailCode,
      getPrivyAccessToken,
      sendPreparedUsdcTx,
      logoutPrivy,
    }),
    [ready, authenticated, embeddedAddress, sendEmailCode, verifyEmailCode, getPrivyAccessToken, sendPreparedUsdcTx, logoutPrivy],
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
