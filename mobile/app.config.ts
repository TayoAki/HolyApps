import type { ExpoConfig } from 'expo/config';

// Working name. Change APP_NAME and the identifiers in one place before release.
const APP_NAME = 'Kept';
const IOS_BUNDLE_ID = process.env.IOS_BUNDLE_ID ?? 'com.holyapps.kept';
const ANDROID_PACKAGE = process.env.ANDROID_PACKAGE ?? 'com.holyapps.kept';

const MIC_COPY =
  'Kept uses the microphone only while you record a sermon. Recordings stay on your phone until you choose to generate notes.';
const CAMERA_COPY = 'Kept uses the camera to scan a Bible passage. The photo is read on your phone and never uploaded.';
const PHOTOS_COPY = 'Kept reads a photo of a Bible page you pick, on your phone, to find the passage.';

const config: ExpoConfig = {
  name: APP_NAME,
  slug: 'kept',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'kept',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: IOS_BUNDLE_ID,
    supportsTablet: true,
    infoPlist: {
      // Background audio keeps a sermon recording alive with the screen locked.
      UIBackgroundModes: ['audio'],
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: ANDROID_PACKAGE,
    adaptiveIcon: {
      backgroundColor: '#E3EEE7',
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
    [
      'expo-splash-screen',
      { image: './assets/images/splash-icon.png', resizeMode: 'contain', backgroundColor: '#F7F6F2', dark: { backgroundColor: '#0F1211' } },
    ],
    ['expo-audio', { microphonePermission: MIC_COPY, enableBackgroundRecording: true, enableBackgroundPlayback: true }],
    ['expo-sqlite', { enableFTS: true }],
    ['expo-camera', { cameraPermission: CAMERA_COPY, microphonePermission: MIC_COPY, recordAudioAndroid: true, barcodeScannerEnabled: false }],
    ['expo-image-picker', { photosPermission: PHOTOS_COPY, cameraPermission: CAMERA_COPY, microphonePermission: false }],
    ['expo-notifications', { color: '#2C6A4E' }],
  ],
  experiments: { typedRoutes: false },
  extra: {
    // Read at runtime through src/config.ts. EXPO_PUBLIC_* vars are inlined at build time too.
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8787',
    revenueCatIosKey: process.env.EXPO_PUBLIC_RC_IOS_KEY ?? '',
    revenueCatAndroidKey: process.env.EXPO_PUBLIC_RC_ANDROID_KEY ?? '',
    entitlementId: process.env.EXPO_PUBLIC_RC_ENTITLEMENT ?? 'premium',
  },
};

export default config;
