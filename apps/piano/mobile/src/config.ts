import Constants from 'expo-constants';
import { Platform } from 'react-native';

type Extra = { apiUrl?: string; revenueCatIosKey?: string; revenueCatAndroidKey?: string; entitlementId?: string };
const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

export const config = {
  appName: Constants.expoConfig?.name ?? 'Keyleaf',
  appVersion: Constants.expoConfig?.version ?? '1.0.0',
  apiUrl: (process.env.EXPO_PUBLIC_API_URL ?? extra.apiUrl ?? 'http://localhost:8803').replace(/\/$/, ''),
  revenueCatKey: Platform.select({
    ios: process.env.EXPO_PUBLIC_RC_IOS_KEY ?? extra.revenueCatIosKey ?? '',
    android: process.env.EXPO_PUBLIC_RC_ANDROID_KEY ?? extra.revenueCatAndroidKey ?? '',
    default: '',
  }),
  /** RevenueCat entitlement and offerings from the spec (ACT-05). */
  entitlementId: process.env.EXPO_PUBLIC_RC_ENTITLEMENT ?? extra.entitlementId ?? 'plus',
  offeringDefault: 'default',
  offeringSongUnlock: 'song_unlock',
  oneSongProductId: 'keyleaf_one_song',
  supportEmail: 'support@keyleaf.app',
  dmcaEmail: 'copyright@keyleaf.app',
  privacyUrl: 'https://keyleaf.app/privacy',
  termsUrl: 'https://keyleaf.app/terms',
  trialDays: 7,
  plusSongsPerMonth: 30,
};

/** Sandbox mode: no RevenueCat key in a development build (and the web preview). Purchases are simulated and labelled. */
export const isSandboxPurchases = () => (__DEV__ && !config.revenueCatKey) || Platform.OS === 'web';
