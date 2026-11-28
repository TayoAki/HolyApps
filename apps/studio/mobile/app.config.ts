import type { ExpoConfig } from 'expo/config';

// Working name. Change APP_NAME and the identifiers in one place before release.
const APP_NAME = 'Proofreel';
const IOS_BUNDLE_ID = process.env.IOS_BUNDLE_ID ?? 'com.holyapps.studio';
const ANDROID_PACKAGE = process.env.ANDROID_PACKAGE ?? 'com.holyapps.studio';

const PHOTOS_COPY = 'Proofreel uses the photos you pick as a starting frame or a reference. Only the photos you choose are uploaded.';
const SAVE_COPY = 'Proofreel saves the clips and images you choose to your photo library.';

const config: ExpoConfig = {
  name: APP_NAME,
  slug: 'proofreel',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'proofreel',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: IOS_BUNDLE_ID,
    supportsTablet: false,
    usesAppleSignIn: true,
    infoPlist: { ITSAppUsesNonExemptEncryption: false },
  },
  android: {
    package: ANDROID_PACKAGE,
    adaptiveIcon: {
      backgroundColor: '#17140F',
      foregroundImage: './assets/images/android-icon-foreground.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    predictiveBackGestureEnabled: false,
  },
  web: { bundler: 'metro', output: 'single', favicon: './assets/images/favicon.png' },
  plugins: [
    'expo-router',
    'expo-asset',
    'expo-localization',
    'expo-secure-store',
    'expo-apple-authentication',
    [
      'expo-splash-screen',
      { image: './assets/images/splash-icon.png', resizeMode: 'contain', backgroundColor: '#F6F4F0', dark: { backgroundColor: '#0D0C0B' } },
    ],
    'expo-sqlite',
    ['expo-image-picker', { photosPermission: PHOTOS_COPY, cameraPermission: false, microphonePermission: false }],
    ['expo-media-library', { photosPermission: PHOTOS_COPY, savePhotosPermission: SAVE_COPY, isAccessMediaLocationEnabled: false }],
    ['expo-video', { supportsBackgroundPlayback: false, supportsPictureInPicture: false }],
    ['expo-notifications', { color: '#E8502F' }],
  ],
  experiments: { typedRoutes: false },
  extra: {
    // Read at runtime through src/config.ts. EXPO_PUBLIC_* vars are inlined at build time too.
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8802',
    revenueCatIosKey: process.env.EXPO_PUBLIC_RC_IOS_KEY ?? '',
    revenueCatAndroidKey: process.env.EXPO_PUBLIC_RC_ANDROID_KEY ?? '',
    googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? '',
    googleAndroidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ?? '',
    googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? '',
  },
};

export default config;
