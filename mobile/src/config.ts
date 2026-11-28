import Constants from 'expo-constants';
import { Platform } from 'react-native';

type Extra = { apiUrl?: string; revenueCatIosKey?: string; revenueCatAndroidKey?: string; entitlementId?: string };
const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

export const config = {
  appName: Constants.expoConfig?.name ?? 'Kept',
  apiUrl: (process.env.EXPO_PUBLIC_API_URL ?? extra.apiUrl ?? 'http://localhost:8787').replace(/\/$/, ''),
  revenueCatKey: Platform.select({
    ios: process.env.EXPO_PUBLIC_RC_IOS_KEY ?? extra.revenueCatIosKey ?? '',
    android: process.env.EXPO_PUBLIC_RC_ANDROID_KEY ?? extra.revenueCatAndroidKey ?? '',
    default: '',
  }),
  entitlementId: process.env.EXPO_PUBLIC_RC_ENTITLEMENT ?? extra.entitlementId ?? 'premium',
  translation: 'KJV' as const,
  supportEmail: 'support@kept.app',
  privacyUrl: 'https://kept.app/privacy',
  termsUrl: 'https://kept.app/terms',
  /** Free trial length for the weekly plan, used for the paywall timeline and the Day 2 reminder. */
  trialDays: 3,
};

/** Sandbox mode: no RevenueCat key in a development build. Purchases are simulated and labelled. */
export const isSandboxPurchases = () => __DEV__ && !config.revenueCatKey;
