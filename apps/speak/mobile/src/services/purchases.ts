import { Linking, Platform } from 'react-native';
import Purchases, { LOG_LEVEL, PURCHASES_ERROR_CODE, type CustomerInfo, type PurchasesPackage } from 'react-native-purchases';
import { create } from 'zustand';

import { setApiUserId, setDevEntitlementSource } from '@/src/api/client';
import { config, isSandboxPurchases } from '@/src/config';
import { getSettings } from '@/src/store/settings';

/**
 * ACT-07 / ACC-02 purchases through RevenueCat: entitlement `pro`, offering `default`
 * ($rc_weekly pausa_pro_weekly_999, $rc_annual pausa_pro_yearly_6999, both with a 3-day trial)
 * and `exit_offer` ($rc_annual -> pausa_pro_yearly_intro_3999). In a debug build with no key,
 * sandbox mode shows sample prices and "buying" grants Pro on this device only.
 */

/** What the paywall needs, independent of RevenueCat so sandbox mode can fill it too. */
export type Plan = {
  id: 'weekly' | 'annual';
  title: string;
  price: number;
  priceString: string;
  /** Per-week equivalent for comparison, e.g. "$1.35". */
  perWeek: string;
  currency: string;
  trialDays: number;
  pkg?: PurchasesPackage;
};

type EntitlementState = {
  ready: boolean;
  premium: boolean;
  /** Ends-at timestamp for the current period or trial. */
  expiresAt: number | null;
  /** ACC-03: when a past Pro ended (expired state), if it did. */
  endedAt: number | null;
  willRenew: boolean;
  inTrial: boolean;
  managementUrl: string | null;
  plans: Plan[];
  exitPlan: Plan | null;
  loadingPlans: boolean;
  plansError: string | null;
};

export const useEntitlement = create<EntitlementState>(() => ({
  ready: false,
  premium: false,
  expiresAt: null,
  endedAt: null,
  willRenew: false,
  inTrial: false,
  managementUrl: null,
  plans: [],
  exitPlan: null,
  loadingPlans: false,
  plansError: null,
}));

const fmt = (n: number, currency = 'USD') => {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(n);
  } catch {
    return `$${n.toFixed(2)}`;
  }
};

function applyCustomerInfo(info: CustomerInfo) {
  const ent = info.entitlements.active[config.entitlementId];
  useEntitlement.setState({
    ready: true,
    premium: !!ent || (__DEV__ && getSettings().devPremium),
    expiresAt: ent?.expirationDate ? Date.parse(ent.expirationDate) : null,
    endedAt: !ent && info.entitlements.all[config.entitlementId]?.expirationDate ? Date.parse(info.entitlements.all[config.entitlementId]!.expirationDate!) : null,
    willRenew: !!ent?.willRenew,
    inTrial: ent?.periodType === 'TRIAL',
    managementUrl: info.managementURL,
  });
}

const TRIAL_UNIT_DAYS: Record<string, number> = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 };

/* ---------------------------------------------------------- sandbox mode */

const SANDBOX_PLANS: Plan[] = [
  { id: 'weekly', title: 'Weekly', price: 9.99, priceString: '$9.99', perWeek: '$9.99', currency: 'USD', trialDays: config.trialDays },
  { id: 'annual', title: 'Yearly', price: 69.99, priceString: '$69.99', perWeek: '$1.35', currency: 'USD', trialDays: config.trialDays },
];
const SANDBOX_EXIT: Plan = { id: 'annual', title: 'Yearly', price: 39.99, priceString: '$39.99', perWeek: '$0.77', currency: 'USD', trialDays: 0 };

function sandboxSetPremium(on: boolean, trial: boolean) {
  const wasOn = getSettings().devPremium;
  getSettings().set({ devPremium: on, ...(on && trial ? { trialStartedAt: Date.now() } : {}), proEndedAt: !on && wasOn ? Date.now() : on ? undefined : getSettings().proEndedAt });
  useEntitlement.setState({
    ready: true,
    premium: on,
    endedAt: on ? null : (getSettings().proEndedAt ?? null),
    inTrial: on && trial,
    willRenew: on,
    expiresAt: on ? Date.now() + (trial ? config.trialDays : 7) * 86_400_000 : null,
  });
}

/** Debug builds only: end sandbox premium so the paywall can be tested again. */
export function resetSandboxPremium() {
  if (isSandboxPurchases()) sandboxSetPremium(false, false);
}

/* ------------------------------------------------------------- public API */

setDevEntitlementSource(() => useEntitlement.getState().premium);

export async function initPurchases() {
  if (isSandboxPurchases() || Platform.OS === 'web') {
    const s = getSettings();
    useEntitlement.setState({
      ready: true,
      premium: s.devPremium,
      inTrial: s.devPremium && !!s.trialStartedAt && Date.now() - s.trialStartedAt < config.trialDays * 86_400_000,
      expiresAt: s.devPremium && s.trialStartedAt ? s.trialStartedAt + config.trialDays * 86_400_000 : null,
      willRenew: s.devPremium,
      endedAt: s.devPremium ? null : (s.proEndedAt ?? null),
    });
    return;
  }
  if (!config.revenueCatKey) {
    // Production build without keys: fail closed but let the app run so users can read their notes.
    useEntitlement.setState({ ready: true, premium: false });
    return;
  }
  if (__DEV__) await Purchases.setLogLevel(LOG_LEVEL.WARN);
  Purchases.configure({ apiKey: config.revenueCatKey });
  Purchases.addCustomerInfoUpdateListener(applyCustomerInfo);
  try {
    const info = await Purchases.getCustomerInfo();
    setApiUserId(info.originalAppUserId);
    applyCustomerInfo(info);
  } catch {
    useEntitlement.setState({ ready: true });
  }
}

export async function loadPlans() {
  if (isSandboxPurchases() || Platform.OS === 'web') {
    useEntitlement.setState({ plans: SANDBOX_PLANS, exitPlan: SANDBOX_EXIT, loadingPlans: false, plansError: null });
    return;
  }
  useEntitlement.setState({ loadingPlans: true, plansError: null });
  try {
    const offerings = await Purchases.getOfferings();
    const current = offerings.current;
    const toPlan = (pkg: PurchasesPackage | null, id: Plan['id']): Plan | null => {
      if (!pkg) return null;
      const p = pkg.product;
      const weeks = id === 'annual' ? 52 : 1;
      return {
        id,
        title: id === 'annual' ? 'Yearly' : 'Weekly',
        price: p.price,
        priceString: p.priceString,
        perWeek: fmt(p.price / weeks, p.currencyCode),
        currency: p.currencyCode,
        trialDays: p.introPrice?.price === 0 ? Math.max(1, p.introPrice.periodNumberOfUnits * (TRIAL_UNIT_DAYS[p.introPrice.periodUnit] ?? 1)) : 0,
        pkg,
      };
    };
    const plans = [toPlan(current?.weekly ?? null, 'weekly'), toPlan(current?.annual ?? null, 'annual')].filter(Boolean) as Plan[];
    // Optional second offering "exit_offer" with a discounted annual (introductory price).
    const exit = offerings.all[config.offerings.exit]?.annual ?? null;
    useEntitlement.setState({ plans, exitPlan: toPlan(exit, 'annual'), loadingPlans: false, plansError: plans.length ? null : 'No plans available right now.' });
  } catch (e) {
    useEntitlement.setState({ loadingPlans: false, plansError: (e as Error).message || 'Could not load prices.' });
  }
}

export type PurchaseResult = 'purchased' | 'cancelled' | 'failed';

export async function purchase(plan: Plan): Promise<{ result: PurchaseResult; message?: string }> {
  if (!plan.pkg) {
    if (isSandboxPurchases() || Platform.OS === 'web') {
      sandboxSetPremium(true, plan.trialDays > 0);
      return { result: 'purchased' };
    }
    return { result: 'failed', message: 'This plan is not available.' };
  }
  try {
    const { customerInfo } = await Purchases.purchasePackage(plan.pkg);
    applyCustomerInfo(customerInfo);
    return { result: customerInfo.entitlements.active[config.entitlementId] ? 'purchased' : 'failed' };
  } catch (e) {
    const err = e as { code?: string; userCancelled?: boolean; message?: string };
    if (err.userCancelled || err.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return { result: 'cancelled' };
    return { result: 'failed', message: err.message ?? 'The purchase did not go through.' };
  }
}

export async function restore(): Promise<'restored' | 'none' | 'failed'> {
  if (isSandboxPurchases() || Platform.OS === 'web') {
    return getSettings().devPremium ? 'restored' : 'none';
  }
  try {
    const info = await Purchases.restorePurchases();
    applyCustomerInfo(info);
    return info.entitlements.active[config.entitlementId] ? 'restored' : 'none';
  } catch {
    return 'failed';
  }
}

export async function openManageSubscription() {
  const url = useEntitlement.getState().managementUrl;
  if (url) return Linking.openURL(url);
  return Linking.openURL(Platform.OS === 'ios' ? 'https://apps.apple.com/account/subscriptions' : 'https://play.google.com/store/account/subscriptions');
}

/** Sandbox helper for testing expired states. */
export function sandboxCancel() {
  if (isSandboxPurchases()) sandboxSetPremium(false, false);
}
