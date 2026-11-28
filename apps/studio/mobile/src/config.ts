import Constants from 'expo-constants';
import { Platform } from 'react-native';

type Extra = {
  apiUrl?: string;
  revenueCatIosKey?: string;
  revenueCatAndroidKey?: string;
  googleIosClientId?: string;
  googleAndroidClientId?: string;
  googleWebClientId?: string;
};
const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

export const config = {
  appName: Constants.expoConfig?.name ?? 'Proofreel',
  apiUrl: (process.env.EXPO_PUBLIC_API_URL ?? extra.apiUrl ?? 'http://localhost:8802').replace(/\/$/, ''),
  revenueCatKey: Platform.select({
    ios: process.env.EXPO_PUBLIC_RC_IOS_KEY ?? extra.revenueCatIosKey ?? '',
    android: process.env.EXPO_PUBLIC_RC_ANDROID_KEY ?? extra.revenueCatAndroidKey ?? '',
    default: '',
  }),
  /** RevenueCat entitlements and offerings (flow-spec Monetization). */
  entitlements: { plus: 'plus', pro: 'pro' } as const,
  offerings: { plans: 'default', topup: 'topup' } as const,
  google: {
    iosClientId: process.env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID ?? extra.googleIosClientId ?? '',
    androidClientId: process.env.EXPO_PUBLIC_GOOGLE_ANDROID_CLIENT_ID ?? extra.googleAndroidClientId ?? '',
    webClientId: process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ?? extra.googleWebClientId ?? '',
  },
  supportEmail: 'support@proofreel.app',
  privacyUrl: 'https://proofreel.app/privacy',
  termsUrl: 'https://proofreel.app/terms',
  photoRulesVersion: '2026-11-28',
};

/**
 * Sandbox mode: a debug build with no RevenueCat key, or the web preview. Prices are samples,
 * and "buying" asks the server's sandbox endpoint to grant the plan or pack through the same
 * path as the RevenueCat webhook. Release builds on a phone never do this.
 */
export const isSandboxPurchases = () => Platform.OS === 'web' || (__DEV__ && !config.revenueCatKey);
