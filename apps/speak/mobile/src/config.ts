import Constants from 'expo-constants';
import { Platform } from 'react-native';

type Extra = { apiUrl?: string; revenueCatIosKey?: string; revenueCatAndroidKey?: string; entitlementId?: string };
const extra = (Constants.expoConfig?.extra ?? {}) as Extra;

export const config = {
  appName: Constants.expoConfig?.name ?? 'Pausa',
  version: Constants.expoConfig?.version ?? '1.0.0',
  apiUrl: (process.env.EXPO_PUBLIC_API_URL ?? extra.apiUrl ?? 'http://localhost:8804').replace(/\/$/, ''),
  revenueCatKey: Platform.select({
    ios: process.env.EXPO_PUBLIC_RC_IOS_KEY ?? extra.revenueCatIosKey ?? '',
    android: process.env.EXPO_PUBLIC_RC_ANDROID_KEY ?? extra.revenueCatAndroidKey ?? '',
    default: '',
  }),
  /** RevenueCat entitlement and offerings from the spec (Monetization). */
  entitlementId: process.env.EXPO_PUBLIC_RC_ENTITLEMENT ?? extra.entitlementId ?? 'pro',
  offerings: { main: 'default', exit: 'exit_offer' },
  supportEmail: 'help@pausa.app',
  privacyUrl: 'https://pausa.app/privacy',
  termsUrl: 'https://pausa.app/terms',
  trialDays: 3,
  /** The free first conversation (ACT-05). */
  trialScenarioId: 'pharmacy-cough',
};

/** Sandbox mode: no RevenueCat key in a development build. Purchases are simulated and labelled. */
export const isSandboxPurchases = () => (__DEV__ || Platform.OS === 'web') && !config.revenueCatKey;
