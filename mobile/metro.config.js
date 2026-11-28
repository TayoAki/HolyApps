// Learn more: https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// The bundled Bible ships as a SQLite file (assets/bible/kjv.db).
if (!config.resolver.assetExts.includes('db')) config.resolver.assetExts.push('db');

// Web preview only (`npx expo start --web`): expo-sqlite runs as WebAssembly there and
// needs cross-origin isolation for its synchronous API. No effect on iOS or Android.
if (!config.resolver.assetExts.includes('wasm')) config.resolver.assetExts.push('wasm');
config.server.enhanceMiddleware = (middleware) => (req, res, next) => {
  res.setHeader('Cross-Origin-Embedder-Policy', 'credentialless');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  middleware(req, res, next);
};

module.exports = config;
