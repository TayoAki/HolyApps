import Constants from 'expo-constants';
import { Platform } from 'react-native';

type Extra = { apiUrl?: string; revenueCatIosKey?: string; revenueCatAndroidKey?: string; googleWebClientId?: string; googleIosClientId?: string };
const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

export const config = {
  appName: Constants.expoConfig?.name ?? 'Offload',
  version: Constants.expoConfig?.version ?? '1.0.0',
  apiUrl: (process.env.EXPO_PUBLIC_API_URL ?? extra.apiUrl ?? 'http://localhost:8801').replace(/\/$/, ''),
  revenueCatKey: Platform.select({
    ios: process.env.EXPO_PUBLIC_RC_IOS_KEY ?? extra.revenueCatIosKey ?? '',
    android: process.env.EXPO_PUBLIC_RC_ANDROID_KEY ?? extra.revenueCatAndroidKey ?? '',
    default: '',
  }),
  googleWebClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? extra.googleWebClientId ?? '',
  googleIosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? extra.googleIosClientId ?? '',
  /** RevenueCat entitlements (Pro unlocks everything in Plus) and offerings, from the spec. */
  entitlements: { plus: 'plus', pro: 'pro' } as const,
  offerings: { default: 'default', outOfCredits: 'out_of_credits', credits: 'credits' } as const,
  supportEmail: 'support@offload.app',
  privacyUrl: 'https://offload.app/privacy',
  termsUrl: 'https://offload.app/terms',
  trialDays: 7,
  maxFiles: 10,
  maxFileBytes: 25 * 1024 * 1024,
  maxVoiceSec: 120,
};

/** Sandbox mode: no RevenueCat key in a development build. Purchases are simulated through the server's dev webhook path. */
export const isSandboxPurchases = () => __DEV__ && !config.revenueCatKey;
