import React, { createContext, useContext } from 'react';

export interface SendPreparedTxInput {
  to: string;
  data: string;
  chainId: number;
}

export interface FawranPrivyContextValue {
  available: boolean;
  ready: boolean;
  authenticated: boolean;
  embeddedAddress: string | null;
  sendEmailCode: (email: string) => Promise<void>;
  verifyEmailCode: (code: string) => Promise<{ accessToken: string; walletAddress: string }>;
  getPrivyAccessToken: () => Promise<string | null>;
  sendPreparedUsdcTx: (tx: SendPreparedTxInput) => Promise<string>;
  logoutPrivy: () => Promise<void>;
}

const defaultValue: FawranPrivyContextValue = {
  available: false,
  ready: true,
  authenticated: false,
  embeddedAddress: null,
  sendEmailCode: async () => {
    throw new Error('Headless Privy Email OTP is active on Web/PWA.');
  },
  verifyEmailCode: async () => {
    throw new Error('Headless Privy Email OTP is active on Web/PWA.');
  },
  getPrivyAccessToken: async () => null,
  sendPreparedUsdcTx: async () => {
    throw new Error('In-app Privy signing is currently active on Web/PWA.');
  },
  logoutPrivy: async () => {},
};

const FawranPrivyContext = createContext<FawranPrivyContextValue>(defaultValue);

export function FawranPrivyProvider({ children }: { children: React.ReactNode }) {
  return <FawranPrivyContext.Provider value={defaultValue}>{children}</FawranPrivyContext.Provider>;
}

export function useFawranPrivy(): FawranPrivyContextValue {
  return useContext(FawranPrivyContext);
}
