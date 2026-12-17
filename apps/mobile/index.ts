import React from 'react';
import { registerRootComponent } from 'expo';
import App from './App';
import { FawranPrivyProvider } from './src/privy/PrivyBridge';

function Root() {
  return React.createElement(FawranPrivyProvider, null, React.createElement(App, null));
}

registerRootComponent(Root);
