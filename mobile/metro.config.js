// Learn more: https://docs.expo.dev/guides/customizing-metro
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);
// The bundled Bible ships as a SQLite file (assets/bible/kjv.db).
if (!config.resolver.assetExts.includes('db')) config.resolver.assetExts.push('db');

module.exports = config;
