import type { ExpoConfig } from 'expo/config';

// Working name. Store name to test: "Pausa: English that waits".
const APP_NAME = 'Pausa';
const IOS_BUNDLE_ID = process.env.IOS_BUNDLE_ID ?? 'com.holyapps.speak';
const ANDROID_PACKAGE = process.env.ANDROID_PACKAGE ?? 'com.holyapps.speak';

// ACT-04 purpose string.
const MIC_COPY = 'Pausa uses the microphone so you can practise speaking English. It listens only while you are in a conversation.';

const config: ExpoConfig = {
  name: APP_NAME,
  slug: 'pausa',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'pausa',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: IOS_BUNDLE_ID,
    supportsTablet: false,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      CFBundleLocalizations: ['en', 'es', 'pt-BR'],
    },
  },
  android: {
    package: ANDROID_PACKAGE,
    adaptiveIcon: {
      backgroundColor: '#1E6A72',
      foregroundImage: './assets/images/android-icon-foreground.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: { bundler: 'metro', output: 'single', favicon: './assets/images/favicon.png' },
  locales: { es: './assets/locales/es.json', 'pt-BR': './assets/locales/pt-BR.json' },
  plugins: [
    'expo-router',
    'expo-asset',
    'expo-localization',
    [
      'expo-splash-screen',
      { image: './assets/images/splash-icon.png', resizeMode: 'contain', backgroundColor: '#F6F4EF', dark: { backgroundColor: '#0F1215' } },
    ],
    ['expo-audio', { microphonePermission: MIC_COPY, enableBackgroundRecording: false, enableBackgroundPlayback: false }],
    'expo-sqlite',
    ['expo-notifications', { color: '#1E6A72' }],
  ],
  experiments: { typedRoutes: false },
  extra: {
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8804',
    revenueCatIosKey: process.env.EXPO_PUBLIC_RC_IOS_KEY ?? '',
    revenueCatAndroidKey: process.env.EXPO_PUBLIC_RC_ANDROID_KEY ?? '',
    entitlementId: process.env.EXPO_PUBLIC_RC_ENTITLEMENT ?? 'pro',
  },
};

export default config;
