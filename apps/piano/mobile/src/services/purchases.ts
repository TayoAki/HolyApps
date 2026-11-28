import { Linking, Platform } from 'react-native';
import Purchases, { LOG_LEVEL, PURCHASES_ERROR_CODE, type CustomerInfo, type PurchasesPackage } from 'react-native-purchases';
import { create } from 'zustand';

import { setRevenueCatId } from '@/src/api/client';
import { config, isSandboxPurchases } from '@/src/config';
import { uid } from '@/src/lib/util';
import { getSettings } from '@/src/store/settings';

/** What the paywall needs (ACT-05), independent of RevenueCat so sandbox mode can fill it too. */
export type Plan = {
  id: 'yearly' | 'monthly' | 'one_song';
  title: string;
  price: number;
  priceString: string;
  /** e.g. "$3.33 a month" for the yearly plan. */
  perMonth?: string;
  trialDays: number;
  pkg?: PurchasesPackage;
};

type EntitlementState = {
  ready: boolean;
  plus: boolean;
  expiresAt: number | null;
  willRenew: boolean;
  inTrial: boolean;
  productId: string | null;
  managementUrl: string | null;
  plans: Plan[];
  loadingPlans: boolean;
  plansError: string | null;
};

export const useEntitlement = create<EntitlementState>(() => ({
  ready: false,
  plus: false,
  expiresAt: null,
  willRenew: false,
  inTrial: false,
  productId: null,
  managementUrl: null,
  plans: [],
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
    plus: !!ent,
    expiresAt: ent?.expirationDate ? Date.parse(ent.expirationDate) : null,
    willRenew: !!ent?.willRenew,
    inTrial: ent?.periodType === 'TRIAL',
    productId: ent?.productIdentifier ?? null,
    managementUrl: info.managementURL,
  });
}

const TRIAL_UNIT_DAYS: Record<string, number> = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 };

/* ---------------------------------------------------------- sandbox mode */

export const SANDBOX_PLANS: Plan[] = [
  { id: 'yearly', title: 'Plus yearly', price: 39.99, priceString: '$39.99', perMonth: '$3.33 a month', trialDays: config.trialDays },
  { id: 'monthly', title: 'Plus monthly', price: 7.99, priceString: '$7.99', trialDays: 0 },
  { id: 'one_song', title: 'One song', price: 2.99, priceString: '$2.99', trialDays: 0 },
];

function sandboxSetPlus(on: boolean, trial: boolean, productId: string | null) {
  getSettings().set({ devPremium: on });
  useEntitlement.setState({
    ready: true,
    plus: on,
    inTrial: on && trial,
    willRenew: on,
    productId,
    expiresAt: on ? Date.now() + (trial ? config.trialDays : 365) * 86_400_000 : null,
  });
}

/** Debug builds and the web preview: end sandbox Plus so the paywall can be tested again. */
export function resetSandboxPlus() {
  if (isSandboxPurchases()) sandboxSetPlus(false, false, null);
}

/* ------------------------------------------------------------- public API */

export async function initPurchases() {
  if (isSandboxPurchases()) {
    const on = getSettings().devPremium;
    useEntitlement.setState({ ready: true, plus: on, inTrial: on, productId: on ? 'keyleaf_plus_yearly' : null, expiresAt: on ? Date.now() + 6 * 86_400_000 : null });
    return;
  }
  if (!config.revenueCatKey) {
    // Release build without keys: fail closed; songs already made stay playable.
    useEntitlement.setState({ ready: true, plus: false });
    return;
  }
  if (__DEV__) await Purchases.setLogLevel(LOG_LEVEL.WARN);
  Purchases.configure({ apiKey: config.revenueCatKey });
  Purchases.addCustomerInfoUpdateListener(applyCustomerInfo);
  try {
    const info = await Purchases.getCustomerInfo();
    setRevenueCatId(info.originalAppUserId);
    applyCustomerInfo(info);
  } catch {
    useEntitlement.setState({ ready: true });
  }
}

/** Offering "default" (Plus first) or "song_unlock" (one song first) when opened from a song. */
export async function loadPlans(offering: 'default' | 'song_unlock' = 'default') {
  if (isSandboxPurchases()) {
    useEntitlement.setState({ plans: SANDBOX_PLANS, loadingPlans: false, plansError: null });
    return;
  }
  useEntitlement.setState({ loadingPlans: true, plansError: null });
  try {
    const offerings = await Purchases.getOfferings();
    const o = offerings.all[offering === 'song_unlock' ? config.offeringSongUnlock : config.offeringDefault] ?? offerings.current;
    const toPlan = (pkg: PurchasesPackage | null | undefined, id: Plan['id']): Plan | null => {
      if (!pkg) return null;
      const p = pkg.product;
      return {
        id,
        title: id === 'yearly' ? 'Plus yearly' : id === 'monthly' ? 'Plus monthly' : 'One song',
        price: p.price,
        priceString: p.priceString,
        ...(id === 'yearly' ? { perMonth: `${fmt(p.price / 12, p.currencyCode)} a month` } : {}),
        trialDays: p.introPrice?.price === 0 ? Math.max(1, p.introPrice.periodNumberOfUnits * (TRIAL_UNIT_DAYS[p.introPrice.periodUnit] ?? 1)) : 0,
        pkg,
      };
    };
    const oneSong = o?.availablePackages.find((p) => p.identifier === 'one_song' || p.product.identifier === config.oneSongProductId);
    const plans = [toPlan(o?.annual, 'yearly'), toPlan(o?.monthly, 'monthly'), toPlan(oneSong, 'one_song')].filter(Boolean) as Plan[];
    useEntitlement.setState({ plans, loadingPlans: false, plansError: plans.length ? null : 'No plans available right now.' });
  } catch (e) {
    useEntitlement.setState({ loadingPlans: false, plansError: (e as Error).message || 'Could not load prices.' });
  }
}

export type PurchaseResult = { result: 'purchased' | 'cancelled' | 'pending' | 'failed'; message?: string; transactionId?: string };

export async function purchase(plan: Plan): Promise<PurchaseResult> {
  if (isSandboxPurchases() && !plan.pkg) {
    if (plan.id === 'one_song') return { result: 'purchased', transactionId: `sandbox_${uid()}` };
    sandboxSetPlus(true, plan.trialDays > 0, plan.id === 'yearly' ? 'keyleaf_plus_yearly' : 'keyleaf_plus_monthly');
    return { result: 'purchased' };
  }
  if (!plan.pkg) return { result: 'failed', message: 'This plan is not available.' };
  try {
    const { customerInfo, transaction } = await Purchases.purchasePackage(plan.pkg);
    applyCustomerInfo(customerInfo);
    if (plan.id === 'one_song') return { result: 'purchased', ...(transaction?.transactionIdentifier ? { transactionId: transaction.transactionIdentifier } : {}) };
    return { result: customerInfo.entitlements.active[config.entitlementId] ? 'purchased' : 'failed' };
  } catch (e) {
    const err = e as { code?: string; userCancelled?: boolean; message?: string };
    if (err.userCancelled || err.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return { result: 'cancelled' };
    if (err.code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) return { result: 'pending', message: 'Waiting for approval.' };
    return { result: 'failed', message: err.message ?? 'The purchase did not go through.' };
  }
}

export async function restore(): Promise<'restored' | 'none' | 'failed'> {
  if (isSandboxPurchases()) return getSettings().devPremium ? 'restored' : 'none';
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

export async function requestRefund() {
  if (Platform.OS === 'ios' && !isSandboxPurchases()) {
    try {
      await Purchases.beginRefundRequestForActiveEntitlement();
      return;
    } catch {
      /* fall through to the web page */
    }
  }
  return Linking.openURL('https://reportaproblem.apple.com');
}
