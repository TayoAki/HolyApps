import { Linking, Platform } from 'react-native';
import Purchases, { LOG_LEVEL, PURCHASES_ERROR_CODE, type PurchasesPackage } from 'react-native-purchases';
import { create } from 'zustand';

import { api } from '@/src/api/client';
import { PRODUCTS, type Plan } from '@/src/api/contract';
import { config, isSandboxPurchases } from '@/src/config';
import { getSession } from '@/src/store/session';

/**
 * RevenueCat (ACT-07, ACC-03, ACC-04). Entitlements `plus` and `pro`; offerings `default`,
 * `out_of_credits` and `credits`. Credits are granted only by the server from RevenueCat
 * webhooks: the app never adds credits itself.
 *
 * Sandbox (debug build, no RevenueCat key): sample prices, and "buying" asks the server to
 * replay the purchase through its webhook path (/v1/dev/purchase). Release builds never do this.
 */
export type StorePlanId = 'plus_monthly' | 'plus_annual' | 'pro_monthly' | 'pro_annual' | 'credits_600';
export type StorePlan = {
  id: StorePlanId;
  tier: 'plus' | 'pro' | 'pack';
  period: 'monthly' | 'annual' | null;
  price: number;
  priceString: string;
  perMonth: string | null;
  trialDays: number;
  productId: string;
  pkg?: PurchasesPackage;
};

type State = { plans: StorePlan[]; loading: boolean; error: string | null };
export const usePlans = create<State>(() => ({ plans: [], loading: false, error: null }));

const fmt = (n: number, currency = 'USD') => {
  try {
    return new Intl.NumberFormat(undefined, { style: 'currency', currency }).format(n);
  } catch {
    return `$${n.toFixed(2)}`;
  }
};

const PRODUCT_OF: Record<StorePlanId, string> = {
  plus_monthly: PRODUCTS.plusMonthly,
  plus_annual: PRODUCTS.plusAnnual,
  pro_monthly: PRODUCTS.proMonthly,
  pro_annual: PRODUCTS.proAnnual,
  credits_600: PRODUCTS.credits600,
};

export const SANDBOX_PLANS: StorePlan[] = [
  { id: 'plus_monthly', tier: 'plus', period: 'monthly', price: 9.99, priceString: '$9.99', perMonth: '$9.99', trialDays: 0, productId: PRODUCTS.plusMonthly },
  { id: 'plus_annual', tier: 'plus', period: 'annual', price: 79.99, priceString: '$79.99', perMonth: '$6.67', trialDays: 7, productId: PRODUCTS.plusAnnual },
  { id: 'pro_monthly', tier: 'pro', period: 'monthly', price: 19.99, priceString: '$19.99', perMonth: '$19.99', trialDays: 0, productId: PRODUCTS.proMonthly },
  { id: 'pro_annual', tier: 'pro', period: 'annual', price: 159.99, priceString: '$159.99', perMonth: '$13.33', trialDays: 0, productId: PRODUCTS.proAnnual },
  { id: 'credits_600', tier: 'pack', period: null, price: 4.99, priceString: '$4.99', perMonth: null, trialDays: 0, productId: PRODUCTS.credits600 },
];

const useStore = () => !isSandboxPurchases() && Platform.OS !== 'web' && !!config.revenueCatKey;
let configured = false;

export async function initPurchases() {
  if (!useStore() || configured) return;
  if (__DEV__) await Purchases.setLogLevel(LOG_LEVEL.WARN);
  Purchases.configure({ apiKey: config.revenueCatKey! });
  configured = true;
}

/** RevenueCat aliases the anonymous id to our user id (ACT-02 build note). */
export async function onSignedIn(userId: string) {
  if (!useStore()) return;
  await initPurchases();
  await Purchases.logIn(userId).catch(() => {});
}

export async function onSignedOut() {
  if (!useStore() || !configured) return;
  await Purchases.logOut().catch(() => {});
}

const TRIAL_UNIT_DAYS: Record<string, number> = { DAY: 1, WEEK: 7, MONTH: 30, YEAR: 365 };

export async function loadPlans(offering: 'default' | 'out_of_credits' | 'credits' = 'default') {
  if (!useStore()) {
    usePlans.setState({ plans: SANDBOX_PLANS, loading: false, error: null });
    return;
  }
  usePlans.setState({ loading: true, error: null });
  try {
    const offerings = await Purchases.getOfferings();
    const o = offerings.all[offering] ?? offerings.current;
    const plans: StorePlan[] = [];
    for (const pkg of o?.availablePackages ?? []) {
      const id = (Object.keys(PRODUCT_OF) as StorePlanId[]).find((k) => PRODUCT_OF[k] === pkg.product.identifier || pkg.identifier === k);
      if (!id) continue;
      const p = pkg.product;
      const base = SANDBOX_PLANS.find((x) => x.id === id)!;
      plans.push({
        ...base,
        price: p.price,
        priceString: p.priceString,
        perMonth: base.period === 'annual' ? fmt(p.price / 12, p.currencyCode) : base.period === 'monthly' ? p.priceString : null,
        trialDays: p.introPrice?.price === 0 ? Math.max(1, p.introPrice.periodNumberOfUnits * (TRIAL_UNIT_DAYS[p.introPrice.periodUnit] ?? 1)) : 0,
        pkg,
      });
    }
    usePlans.setState({ plans, loading: false, error: plans.length ? null : 'empty' });
  } catch (e) {
    usePlans.setState({ loading: false, error: (e as Error).message || 'failed' });
  }
}

export type PurchaseResult = { result: 'purchased' | 'cancelled' | 'failed'; plan?: Plan; granted?: number };

/** Waits for the RevenueCat webhook to reach our server (credits are granted there). */
async function waitForServer(check: (plan: Plan, balance: number) => boolean) {
  for (let i = 0; i < 12; i++) {
    const me = await api.me().catch(() => null);
    if (me) {
      getSession().setMe(me);
      if (check(me.plan, me.credits.balance)) return me;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
  return null;
}

export async function purchase(plan: StorePlan): Promise<PurchaseResult> {
  if (!useStore()) {
    if (!__DEV__ && Platform.OS !== 'web') return { result: 'failed' };
    try {
      const r = await api.devPurchase({ productId: plan.productId, trial: plan.trialDays > 0 });
      getSession().setMe(r.me);
      return { result: 'purchased', plan: r.me.plan, granted: r.granted };
    } catch {
      return { result: 'failed' };
    }
  }
  if (!plan.pkg) return { result: 'failed' };
  const before = getSession().me;
  try {
    await Purchases.purchasePackage(plan.pkg);
  } catch (e) {
    const err = e as { code?: string; userCancelled?: boolean };
    if (err.userCancelled || err.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return { result: 'cancelled' };
    return { result: 'failed' };
  }
  const me = await waitForServer((p, bal) => (plan.tier === 'pack' ? bal > (before?.credits.balance ?? 0) : p !== 'free'));
  return { result: 'purchased', plan: me?.plan ?? (plan.tier === 'pack' ? before?.plan : plan.tier) ?? 'free', granted: me ? me.credits.balance - (before?.credits.balance ?? 0) : 0 };
}

export async function restore(): Promise<'restored' | 'none' | 'failed'> {
  if (!useStore()) {
    const me = await api.me().catch(() => null);
    if (me) getSession().setMe(me);
    return me && me.plan !== 'free' ? 'restored' : 'none';
  }
  try {
    const info = await Purchases.restorePurchases();
    const active = !!(info.entitlements.active[config.entitlements.pro] || info.entitlements.active[config.entitlements.plus]);
    if (active) await waitForServer((p) => p !== 'free');
    return active ? 'restored' : 'none';
  } catch {
    return 'failed';
  }
}

/** Sandbox helpers for testing ACC-04 states (debug builds only). */
export async function sandboxEvent(event: 'CANCELLATION' | 'EXPIRATION') {
  if (useStore()) return;
  const productId = getSession().me?.subscription.productId ?? PRODUCTS.plusMonthly;
  const r = await api.devPurchase({ productId, event });
  getSession().setMe(r.me);
}

export async function openManageSubscription() {
  if (useStore()) {
    const info = await Purchases.getCustomerInfo().catch(() => null);
    if (info?.managementURL) return Linking.openURL(info.managementURL);
  }
  return Linking.openURL(Platform.OS === 'android' ? 'https://play.google.com/store/account/subscriptions' : 'https://apps.apple.com/account/subscriptions');
}
