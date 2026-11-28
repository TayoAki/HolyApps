import { Linking, Platform } from 'react-native';
import Purchases, { LOG_LEVEL, PURCHASES_ERROR_CODE, type PurchasesPackage } from 'react-native-purchases';
import { create } from 'zustand';

import { api } from '@/src/api/client';
import type { Me } from '@/src/api/contract';
import { config, isSandboxPurchases } from '@/src/config';
import { refreshMe, useSession } from '@/src/store/session';

/**
 * RevenueCat (ACT-04, PAY-02, PAY-03). The server is the source of truth for balances: it
 * grants plans and packs from RevenueCat webhooks, so after a purchase we wait for /v1/me to
 * show it before saying "You have 150 seconds".
 *
 * Sandbox mode (debug build with no RevenueCat key, or the web preview): sample prices, and
 * "buying" calls the server's sandbox endpoint, which runs the same grant code as the webhook.
 */

export type PlanOption = {
  id: 'plus_monthly' | 'plus_annual' | 'pro_monthly';
  plan: 'plus' | 'pro';
  productId: string;
  period: 'month' | 'year';
  price: number;
  priceString: string;
  pkg?: PurchasesPackage;
};
export type PackOption = { productId: string; seconds: number; price: number; priceString: string; pkg?: PurchasesPackage };

type State = { ready: boolean; plans: PlanOption[]; packs: PackOption[]; loading: boolean; error: string | null };
export const useStore = create<State>(() => ({ ready: false, plans: [], packs: [], loading: false, error: null }));

const SANDBOX_PLANS: PlanOption[] = [
  { id: 'plus_monthly', plan: 'plus', productId: 'com.holyapps.studio.plus.monthly', period: 'month', price: 14.99, priceString: '$14.99' },
  { id: 'plus_annual', plan: 'plus', productId: 'com.holyapps.studio.plus.annual', period: 'year', price: 99.99, priceString: '$99.99' },
  { id: 'pro_monthly', plan: 'pro', productId: 'com.holyapps.studio.pro.monthly', period: 'month', price: 34.99, priceString: '$34.99' },
];
const SANDBOX_PACKS: PackOption[] = [
  { productId: 'com.holyapps.studio.seconds.40', seconds: 40, price: 4.99, priceString: '$4.99' },
  { productId: 'com.holyapps.studio.seconds.120', seconds: 120, price: 12.99, priceString: '$12.99' },
  { productId: 'com.holyapps.studio.seconds.300', seconds: 300, price: 29.99, priceString: '$29.99' },
];

let configured = false;

export async function initPurchases(userId: string | null) {
  if (isSandboxPurchases() || !config.revenueCatKey) {
    useStore.setState({ ready: true });
    return;
  }
  try {
    if (!configured) {
      if (__DEV__) await Purchases.setLogLevel(LOG_LEVEL.WARN);
      // The RevenueCat app user id is our user id (anonymous first, then the signed-in account).
      Purchases.configure({ apiKey: config.revenueCatKey, ...(userId ? { appUserID: userId } : {}) });
      configured = true;
    } else if (userId) {
      await Purchases.logIn(userId);
    }
  } finally {
    useStore.setState({ ready: true });
  }
}

export async function loadOfferings() {
  if (isSandboxPurchases() || !config.revenueCatKey) {
    useStore.setState({ plans: SANDBOX_PLANS, packs: SANDBOX_PACKS, loading: false, error: null });
    return;
  }
  useStore.setState({ loading: true, error: null });
  try {
    const offerings = await Purchases.getOfferings();
    const plansOffering = offerings.all[config.offerings.plans] ?? offerings.current;
    const plans: PlanOption[] = [];
    const add = (pkg: PurchasesPackage | null | undefined, id: PlanOption['id'], plan: PlanOption['plan'], period: PlanOption['period']) => {
      if (pkg) plans.push({ id, plan, period, productId: pkg.product.identifier, price: pkg.product.price, priceString: pkg.product.priceString, pkg });
    };
    add(plansOffering?.monthly, 'plus_monthly', 'plus', 'month');
    add(plansOffering?.annual, 'plus_annual', 'plus', 'year');
    add(plansOffering?.availablePackages.find((p) => p.identifier === 'pro_monthly'), 'pro_monthly', 'pro', 'month');
    const topup = offerings.all[config.offerings.topup];
    const packs: PackOption[] = (topup?.availablePackages ?? [])
      .map((pkg) => ({ productId: pkg.product.identifier, seconds: Number(pkg.product.identifier.split('.').pop()) || 0, price: pkg.product.price, priceString: pkg.product.priceString, pkg }))
      .sort((a, b) => a.seconds - b.seconds);
    useStore.setState({ plans, packs, loading: false, error: plans.length ? null : 'No plans available right now.' });
  } catch (e) {
    useStore.setState({ loading: false, error: (e as Error).message || 'Could not load prices.' });
  }
}

export type PurchaseResult = { result: 'purchased' | 'pending' | 'cancelled' | 'failed'; message?: string; me?: Me | null };

/** Polls the server until the purchase shows up (the webhook can take a few seconds). */
async function waitForServer(check: (me: Me) => boolean, timeoutMs = 25_000): Promise<Me | null> {
  const started = Date.now();
  while (Date.now() - started < timeoutMs) {
    const me = await refreshMe();
    if (me && check(me)) return me;
    await new Promise((r) => setTimeout(r, 1500));
  }
  return null;
}

async function buy(productId: string, pkg: PurchasesPackage | undefined, confirmed: (me: Me) => boolean): Promise<PurchaseResult> {
  if (isSandboxPurchases()) {
    try {
      const res = await api.sandboxPurchase({ productId });
      useSession.setState({ me: res.me });
      return { result: 'purchased', me: res.me };
    } catch (e) {
      return { result: 'failed', message: (e as Error).message };
    }
  }
  if (!pkg) return { result: 'failed', message: 'This option is not available right now.' };
  try {
    await Purchases.purchasePackage(pkg);
  } catch (e) {
    const err = e as { code?: string; userCancelled?: boolean; message?: string };
    if (err.userCancelled || err.code === PURCHASES_ERROR_CODE.PURCHASE_CANCELLED_ERROR) return { result: 'cancelled' };
    if (err.code === PURCHASES_ERROR_CODE.PAYMENT_PENDING_ERROR) return { result: 'pending', message: 'Your purchase is waiting for approval. We will add it as soon as it goes through.' };
    return { result: 'failed', message: err.message ?? 'The purchase did not go through. You were not charged.' };
  }
  const me = await waitForServer(confirmed);
  return me ? { result: 'purchased', me } : { result: 'pending', message: 'Paid. We are still confirming with the store; your seconds will appear in a moment.' };
}

export function purchasePlan(p: PlanOption) {
  return buy(p.productId, p.pkg, (me) => me.plan === p.plan);
}

export function purchasePack(p: PackOption) {
  const before = useSession.getState().me?.balance.purchasedSeconds ?? 0;
  return buy(p.productId, p.pkg, (me) => me.balance.purchasedSeconds >= before + p.seconds);
}

export async function restore(): Promise<'restored' | 'none' | 'failed'> {
  if (!isSandboxPurchases()) {
    try {
      await Purchases.restorePurchases();
    } catch {
      return 'failed';
    }
  }
  const me = await refreshMe();
  return me && me.plan !== 'free' ? 'restored' : 'none';
}

/** PAY-03: straight to the store's subscription sheet. Returns 'sandbox' when there is none. */
export async function manageSubscription(): Promise<'opened' | 'sandbox'> {
  if (isSandboxPurchases()) return 'sandbox';
  try {
    if (Platform.OS === 'ios') {
      await Purchases.showManageSubscriptions();
      return 'opened';
    }
  } catch {
    // fall through to the store page
  }
  await Linking.openURL(Platform.OS === 'ios' ? 'https://apps.apple.com/account/subscriptions' : 'https://play.google.com/store/account/subscriptions');
  return 'opened';
}

/** Sandbox only: cancel, renew or expire the plan to test those states. */
export async function sandboxPlanAction(action: 'cancel' | 'renew' | 'expire' | 'billing_issue') {
  const me = useSession.getState().me;
  if (!me?.productId) return;
  const res = await api.sandboxPurchase({ productId: me.productId, action });
  useSession.setState({ me: res.me });
}
