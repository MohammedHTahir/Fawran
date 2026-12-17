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
  loginAndSync: () => Promise<void>;
  getPrivyAccessToken: () => Promise<string | null>;
  sendPreparedUsdcTx: (tx: SendPreparedTxInput) => Promise<string>;
  logoutPrivy: () => Promise<void>;
}

const defaultValue: FawranPrivyContextValue = {
  available: false,
  ready: true,
  authenticated: false,
  embeddedAddress: null,
  loginAndSync: async () => {
    throw new Error('Privy embedded wallet modal is active on the Web/PWA build; native Expo SDK integration comes in the next native dev build.');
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
