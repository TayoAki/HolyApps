import type { ExpoConfig } from 'expo/config';

// Working name. "Offload AI" exists on the App Store (Shopping): rename before submission.
const APP_NAME = 'Offload';
const IOS_BUNDLE_ID = process.env.IOS_BUNDLE_ID ?? 'com.holyapps.agent';
const ANDROID_PACKAGE = process.env.ANDROID_PACKAGE ?? 'com.holyapps.agent';

const PHOTOS_COPY = 'Offload uses the photos you pick, such as receipts or screenshots, only for the task you hand off.';
const CAMERA_COPY = 'Offload uses the camera to photograph receipts and documents for a task.';
const MIC_COPY = 'Offload uses the microphone while you speak a task. The recording is turned into text and not kept.';

const config: ExpoConfig = {
  name: APP_NAME,
  slug: 'offload',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'offload',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: IOS_BUNDLE_ID,
    supportsTablet: true,
    usesAppleSignIn: true,
    infoPlist: {
      ITSAppUsesNonExemptEncryption: false,
      NSSupportsLiveActivities: true,
    },
  },
  android: {
    package: ANDROID_PACKAGE,
    adaptiveIcon: {
      backgroundColor: '#ECECFE',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: { bundler: 'metro', output: 'single', favicon: './assets/images/favicon.png' },
  plugins: [
    'expo-router',
    'expo-asset',
    'expo-localization',
    'expo-apple-authentication',
    [
      'expo-splash-screen',
      { image: './assets/images/splash-icon.png', resizeMode: 'contain', backgroundColor: '#F6F5F1', dark: { backgroundColor: '#0E0F12' } },
    ],
    ['expo-audio', { microphonePermission: MIC_COPY }],
    'expo-sqlite',
    ['expo-image-picker', { photosPermission: PHOTOS_COPY, cameraPermission: CAMERA_COPY, microphonePermission: false }],
    ['expo-notifications', { color: '#4B4BF0' }],
    // Needs the iOS URL scheme from your Google OAuth iOS client (EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME).
    ...(process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME ? [['@react-native-google-signin/google-signin', { iosUrlScheme: process.env.EXPO_PUBLIC_GOOGLE_IOS_URL_SCHEME }] as [string, unknown]] : []),
  ],
  experiments: { typedRoutes: false },
  extra: {
    // Read at runtime through src/config.ts. EXPO_PUBLIC_* vars are inlined at build time too.
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8801',
    revenueCatIosKey: process.env.EXPO_PUBLIC_RC_IOS_KEY ?? '',
    revenueCatAndroidKey: process.env.EXPO_PUBLIC_RC_ANDROID_KEY ?? '',
    googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '',
    googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '',
  },
};

export default config;
