import type { ExpoConfig } from 'expo/config';

// Working name. Change APP_NAME and the identifiers in one place before release.
const APP_NAME = 'Keyleaf';
const IOS_BUNDLE_ID = process.env.IOS_BUNDLE_ID ?? 'com.holyapps.piano';
const ANDROID_PACKAGE = process.env.ANDROID_PACKAGE ?? 'com.holyapps.piano';

// ACT-03 permission copy.
const MIC_COPY = 'Keyleaf listens to your piano while you practise and to songs you choose to record.';
const BLUETOOTH_COPY = 'Keyleaf connects to Bluetooth MIDI keyboards so it can hear exactly which keys you play.';

const config: ExpoConfig = {
  name: APP_NAME,
  slug: 'keyleaf',
  version: '1.0.0',
  orientation: 'portrait',
  icon: './assets/images/icon.png',
  scheme: 'keyleaf',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: IOS_BUNDLE_ID,
    supportsTablet: true,
    infoPlist: {
      NSMicrophoneUsageDescription: MIC_COPY,
      NSBluetoothAlwaysUsageDescription: BLUETOOTH_COPY,
      // The practice screen rotates to landscape (PRAC-01); everything else is portrait.
      UISupportedInterfaceOrientations: ['UIInterfaceOrientationPortrait', 'UIInterfaceOrientationLandscapeLeft', 'UIInterfaceOrientationLandscapeRight'],
      ITSAppUsesNonExemptEncryption: false,
    },
  },
  android: {
    package: ANDROID_PACKAGE,
    adaptiveIcon: {
      backgroundColor: '#F7E3D8',
      foregroundImage: './assets/images/android-icon-foreground.png',
      backgroundImage: './assets/images/android-icon-background.png',
      monochromeImage: './assets/images/android-icon-monochrome.png',
    },
    permissions: ['RECORD_AUDIO', 'BLUETOOTH_CONNECT'],
    predictiveBackGestureEnabled: false,
  },
  web: { bundler: 'metro', output: 'single', favicon: './assets/images/favicon.png' },
  plugins: [
    'expo-router',
    'expo-asset',
    'expo-localization',
    'expo-web-browser',
    ['expo-screen-orientation', { initialOrientation: 'DEFAULT' }],
    [
      'expo-splash-screen',
      { image: './assets/images/splash-icon.png', resizeMode: 'contain', backgroundColor: '#F6F3EE', dark: { backgroundColor: '#131116' } },
    ],
    ['expo-audio', { microphonePermission: MIC_COPY }],
    ['react-native-audio-api', { iosBackgroundMode: false, androidForegroundService: false, androidPermissions: ['android.permission.RECORD_AUDIO'] }],
    'expo-sqlite',
    ['expo-notifications', { color: '#B4441A' }],
  ],
  experiments: { typedRoutes: false },
  extra: {
    // Read at runtime through src/config.ts. EXPO_PUBLIC_* vars are inlined at build time too.
    apiUrl: process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:8803',
    revenueCatIosKey: process.env.EXPO_PUBLIC_RC_IOS_KEY ?? '',
    revenueCatAndroidKey: process.env.EXPO_PUBLIC_RC_ANDROID_KEY ?? '',
    entitlementId: process.env.EXPO_PUBLIC_RC_ENTITLEMENT ?? 'plus',
  },
};

export default config;
