const fs = require('fs');
const path = require('path');

const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'web-dist');
const assetsDir = path.join(rootDir, 'assets');
const htmlPath = path.join(distDir, 'index.html');

// Copy 1024x1024 Kinetic F icon for iOS Home Screen & PWA manifest
fs.copyFileSync(path.join(assetsDir, 'icon.png'), path.join(distDir, 'apple-touch-icon.png'));
fs.copyFileSync(path.join(assetsDir, 'icon.png'), path.join(distDir, 'icon-512.png'));
fs.copyFileSync(path.join(assetsDir, 'favicon.png'), path.join(distDir, 'icon-192.png'));

const manifest = {
  name: 'Fawran',
  short_name: 'Fawran',
  description: 'Instant payments, wallets & payment links',
  start_url: '/',
  scope: '/',
  display: 'standalone',
  orientation: 'portrait',
  background_color: '#070709',
  theme_color: '#070709',
  icons: [
    { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
    { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
  ],
};
fs.writeFileSync(path.join(distDir, 'manifest.json'), JSON.stringify(manifest, null, 2));

let html = fs.readFileSync(htmlPath, 'utf8');
html = html.replace(
  /<meta name="viewport"[^>]*>/,
  '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover" />'
);

const pwaHead = `
    <meta name="apple-mobile-web-app-capable" content="yes" />
    <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
    <meta name="apple-mobile-web-app-title" content="Fawran" />
    <meta name="mobile-web-app-capable" content="yes" />
    <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
    <link rel="manifest" href="/manifest.json" />
    <style id="fawran-pwa">
      html, body {
        background: #070709;
        color: #ffffff;
        overscroll-behavior: none;
        -webkit-tap-highlight-color: transparent;
        -webkit-user-select: none;
        user-select: none;
      }
      input, textarea {
        -webkit-user-select: text;
        user-select: text;
        font-size: 16px;
      }
      body {
        display: flex;
        justify-content: center;
        padding-top: env(safe-area-inset-top);
        padding-bottom: env(safe-area-inset-bottom);
        box-sizing: border-box;
      }
      #root {
        width: 100%;
        max-width: 440px;
        margin: 0 auto;
        position: relative;
        overflow: hidden;
        background: #070709;
      }
      @media (min-width: 500px) and (max-width: 919px) {
        body {
          background: radial-gradient(circle at 30% 10%, rgba(166,34,53,0.22), transparent 55%), #040407;
        }
        #root {
          box-shadow: 0 24px 80px rgba(0, 0, 0, 0.75);
        }
      }
      @media (min-width: 920px) {
        body {
          display: block;
          padding-top: 0;
          padding-bottom: 0;
          background: #070709;
        }
        #root {
          max-width: none;
          width: 100%;
          height: 100vh;
          box-shadow: none;
        }
      }
    </style>
`;

if (!html.includes('id="fawran-pwa"')) {
  html = html.replace('</head>', `${pwaHead}</head>`);
}
fs.writeFileSync(htmlPath, html, 'utf8');
console.log('PWA finalized in', distDir);
