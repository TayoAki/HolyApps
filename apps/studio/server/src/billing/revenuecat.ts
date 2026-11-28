import { z } from 'zod';
import type { PlanId } from '../contract.js';
import { safeEqual } from '../lib/sign.js';
import { addMonthsUtc, monthIndex } from '../lib/time.js';
import type { Logger } from '../log.js';
import type { Repos, Store, UserRow } from '../store/types.js';
import { PLAN_RANK, PLAN_RULES, PRODUCTS } from './catalog.js';
import { lotsOf } from './ledger-core.js';
import { planPeriodKey, type Ledger } from './ledger.js';

/**
 * RevenueCat webhooks (PAY-02, PAY-03, ACT-04). The server is the source of truth for
 * balances: plans and packs are granted here, idempotently by event id and by transaction id.
 * RevenueCat sends the Authorization header value configured on the webhook in its dashboard.
 */

export const RcEventSchema = z.object({
  id: z.string().min(1).max(200),
  type: z.string().min(1).max(64),
  app_user_id: z.string().max(200).optional(),
  original_app_user_id: z.string().max(200).optional(),
  aliases: z.array(z.string().max(200)).max(50).optional(),
  product_id: z.string().max(200).optional(),
  new_product_id: z.string().max(200).nullish(),
  entitlement_ids: z.array(z.string()).nullish(),
  period_type: z.string().nullish(),
  purchased_at_ms: z.number().nullish(),
  expiration_at_ms: z.number().nullish(),
  event_timestamp_ms: z.number().nullish(),
  environment: z.string().nullish(),
  store: z.string().nullish(),
  transaction_id: z.string().nullish(),
  original_transaction_id: z.string().nullish(),
  cancel_reason: z.string().nullish(),
  transferred_from: z.array(z.string()).nullish(),
  transferred_to: z.array(z.string()).nullish(),
});
export const RcWebhookSchema = z.object({ api_version: z.string().optional(), event: RcEventSchema });
export type RcEvent = z.infer<typeof RcEventSchema>;
export type RcWebhook = z.infer<typeof RcWebhookSchema>;

/** Checks the Authorization header against the configured secret (with or without "Bearer "). */
export function verifyRevenueCatAuth(header: string | undefined, expected: string | undefined): boolean {
  if (!expected || !header) return false;
  const given = header.trim();
  return safeEqual(given, expected) || safeEqual(given, `Bearer ${expected}`);
}

export type RcResult = { status: 'processed' | 'duplicate' | 'ignored'; reason?: string; userId?: string };

const STORE_MAP: Record<string, UserRow['store']> = { APP_STORE: 'app_store', MAC_APP_STORE: 'app_store', PLAY_STORE: 'play_store', SANDBOX: 'sandbox' };

export class RevenueCatHandler {
  constructor(
    private readonly deps: { store: Store; ledger: Ledger; log: Logger; now: () => number },
  ) {}

  async handle(body: RcWebhook): Promise<RcResult> {
    const e = body.event;
    const now = this.deps.now();
    return this.deps.store.tx(async (tx) => {
      if (!(await tx.webhooks.markSeen(`rc:${e.id}`, 'revenuecat', e.type, now))) return { status: 'duplicate' as const };
      if (e.type === 'TEST') return { status: 'ignored' as const, reason: 'test event' };
      if (e.type === 'TRANSFER') return this.transfer(tx, e, now);
      const user = await this.findUser(tx, [e.app_user_id, e.original_app_user_id, ...(e.aliases ?? [])]);
      if (!user) {
        this.deps.log.warn('rc.unknown_user', { type: e.type });
        return { status: 'ignored' as const, reason: 'unknown user' };
      }
      const product = e.product_id ? PRODUCTS[e.product_id] : undefined;
      const result = await this.apply(tx, user, e, product, now);
      this.deps.log.info('rc.event', { type: e.type, status: result.status, product: e.product_id ?? null });
      return { ...result, userId: user.id };
    });
  }

  private async apply(tx: Repos, user: UserRow, e: RcEvent, product: (typeof PRODUCTS)[string] | undefined, now: number): Promise<RcResult> {
    const ledger = this.deps.ledger;
    const store = (e.store && STORE_MAP[e.store]) || user.store || 'app_store';

    switch (e.type) {
      case 'NON_RENEWING_PURCHASE': {
        if (!product || product.kind !== 'pack') return { status: 'ignored', reason: 'not a seconds pack' };
        const txn = e.transaction_id ?? e.id;
        const written = await ledger.grant(tx, {
          userId: user.id,
          kind: 'purchase',
          bucket: 'purchased',
          seconds: product.seconds,
          previews: 0,
          expiresAt: null,
          idemKey: `rc:txn:${txn}`,
          storeTxnId: txn,
          label: `Pack · ${product.seconds} seconds`,
          refType: 'store',
          refId: e.product_id ?? null,
          now,
        });
        return { status: written ? 'processed' : 'duplicate' };
      }

      case 'INITIAL_PURCHASE':
      case 'RENEWAL':
      case 'UNCANCELLATION':
      case 'SUBSCRIPTION_EXTENDED': {
        if (!product || product.kind !== 'plan') return { status: 'ignored', reason: 'not a plan product' };
        if (e.type === 'UNCANCELLATION' && user.plan === product.plan) {
          await tx.users.update(user.id, { willRenew: true });
          return { status: 'processed' };
        }
        const expires = e.expiration_at_ms ?? null;
        if (expires === null || expires <= now) return { status: 'ignored', reason: 'already expired' };
        const changed = user.plan !== product.plan;
        const start = e.type === 'SUBSCRIPTION_EXTENDED' && !changed && user.planAnchorAt ? user.planAnchorAt : (e.purchased_at_ms ?? now);
        // A new store period resets plan seconds; a different plan ends the old one's seconds.
        if (user.plan !== 'free' && (changed || start !== user.planAnchorAt)) {
          await ledger.terminateLots(
            tx,
            user.id,
            now,
            (r) => r.kind === 'plan_grant',
            changed ? `${planName(user.plan)} ended: switched to ${planName(product.plan)}` : `${planName(user.plan)} seconds reset at renewal`,
          );
        }
        const patch: Partial<UserRow> = {
          plan: product.plan,
          productId: e.product_id ?? null,
          store,
          planAnchorAt: start,
          planExpiresAt: expires,
          willRenew: true,
          billingIssueAt: null,
          rcOriginalTxn: e.original_transaction_id ?? e.transaction_id ?? user.rcOriginalTxn,
        };
        await tx.users.update(user.id, patch);
        await ledger.settle(tx, { ...user, ...patch }, now);
        return { status: 'processed' };
      }

      case 'PRODUCT_CHANGE': {
        const next = e.new_product_id ? PRODUCTS[e.new_product_id] : undefined;
        if (!next || next.kind !== 'plan') return { status: 'ignored', reason: 'not a plan product' };
        // Downgrades take effect at the next renewal (which arrives as RENEWAL with the new product).
        if (PLAN_RANK[next.plan] <= PLAN_RANK[user.plan]) return { status: 'ignored', reason: 'takes effect at renewal' };
        if (user.plan !== 'free') {
          await ledger.terminateLots(tx, user.id, now, (r) => r.kind === 'plan_grant', `${planName(user.plan)} ended: upgraded to ${planName(next.plan)}`);
        }
        const expires = e.expiration_at_ms && e.expiration_at_ms > now ? e.expiration_at_ms : (user.planExpiresAt ?? addMonthsUtc(now, 1));
        const patch: Partial<UserRow> = { plan: next.plan, productId: e.new_product_id ?? null, store, planAnchorAt: now, planExpiresAt: expires, willRenew: true };
        await tx.users.update(user.id, patch);
        await ledger.settle(tx, { ...user, ...patch }, now);
        return { status: 'processed' };
      }

      case 'CANCELLATION': {
        // A store refund (CUSTOMER_SUPPORT) of a pack takes back what is left of it.
        if (product?.kind === 'pack' && e.cancel_reason === 'CUSTOMER_SUPPORT') {
          const txn = e.transaction_id ?? '';
          const back = await ledger.terminateLots(tx, user.id, now, (r) => r.storeTxnId === txn && r.kind === 'purchase', 'Pack refunded by the store');
          return { status: back.seconds || back.previews ? 'processed' : 'ignored' };
        }
        if (product?.kind !== 'plan' || product.plan !== user.plan) return { status: 'ignored', reason: 'not the current plan' };
        const refundedNow = e.cancel_reason === 'CUSTOMER_SUPPORT' && (e.expiration_at_ms ?? now) <= now;
        if (refundedNow) return this.endPlan(tx, user, now, `${planName(user.plan)} refunded by the store`);
        await tx.users.update(user.id, { willRenew: false });
        return { status: 'processed' };
      }

      case 'EXPIRATION': {
        if (product?.kind !== 'plan' || product.plan !== user.plan) return { status: 'ignored', reason: 'not the current plan' };
        return this.endPlan(tx, user, now, `${planName(user.plan)} ended`);
      }

      case 'BILLING_ISSUE': {
        await tx.users.update(user.id, { billingIssueAt: now });
        return { status: 'processed' };
      }

      default:
        return { status: 'ignored', reason: `unhandled ${e.type}` };
    }
  }

  private async endPlan(tx: Repos, user: UserRow, now: number, label: string): Promise<RcResult> {
    await this.deps.ledger.terminateLots(tx, user.id, now, (r) => r.kind === 'plan_grant', label);
    await tx.users.update(user.id, { plan: 'free', productId: null, planAnchorAt: null, planExpiresAt: null, willRenew: false, billingIssueAt: null });
    return { status: 'processed' };
  }

  /** RevenueCat moved the purchases from one app user id to another. */
  private async transfer(tx: Repos, e: RcEvent, now: number): Promise<RcResult> {
    const from = await this.findUser(tx, e.transferred_from ?? []);
    const to = await this.findUser(tx, e.transferred_to ?? []);
    if (!from || !to || from.id === to.id) return { status: 'ignored', reason: 'transfer users not found' };
    await transferPlan(tx, this.deps.ledger, from, to, now);
    return { status: 'processed', userId: to.id };
  }

  private async findUser(tx: Repos, ids: (string | undefined | null)[]): Promise<UserRow | null> {
    for (const id of ids) {
      if (!id) continue;
      let u = await tx.users.get(id);
      for (let hops = 0; u?.mergedInto && hops < 5; hops++) u = await tx.users.get(u.mergedInto);
      if (u && !u.deletedAt) return u;
    }
    return null;
  }
}

/**
 * Moves an active plan, with what is left of this period's plan seconds, from one account to
 * another (RevenueCat TRANSFER, and ACT-05 when an anonymous account that bought a plan signs
 * in to an existing account). The receiving account's current period is marked as granted
 * with the transferred amount, so it is never granted twice.
 */
export async function transferPlan(tx: Repos, ledger: Ledger, from: UserRow, to: UserRow, now: number): Promise<{ seconds: number }> {
  if (from.plan === 'free' || !from.planAnchorAt || !from.planExpiresAt || from.planExpiresAt <= now) return { seconds: 0 };
  if (PLAN_RANK[to.plan] > PLAN_RANK[from.plan] && to.planExpiresAt && to.planExpiresAt > now) return { seconds: 0 };
  const live = await tx.ledger.live(from.id, now);
  const left = lotsOf(live, now).filter((l) => l.bucket === 'plan');
  const seconds = left.reduce((a, l) => a + l.seconds, 0);
  const previews = left.reduce((a, l) => a + l.previews, 0);
  const expiresAt = left.reduce<number | null>((a, l) => (l.expiresAt !== null && (a === null || l.expiresAt > a) ? l.expiresAt : a), null);
  await ledger.terminateLots(tx, from.id, now, (r) => r.bucket === 'plan', 'Moved to your signed-in account');
  const patch: Partial<UserRow> = {
    plan: from.plan,
    productId: from.productId,
    store: from.store,
    planAnchorAt: from.planAnchorAt,
    planExpiresAt: from.planExpiresAt,
    willRenew: from.willRenew,
    billingIssueAt: from.billingIssueAt,
    rcOriginalTxn: from.rcOriginalTxn,
  };
  await tx.users.update(to.id, patch);
  await tx.users.update(from.id, { plan: 'free', productId: null, planAnchorAt: null, planExpiresAt: null, willRenew: false });
  const k = monthIndex(from.planAnchorAt, now);
  await ledger.grant(tx, {
    userId: to.id,
    kind: 'plan_grant',
    bucket: 'plan',
    seconds,
    previews,
    expiresAt: expiresAt ?? Math.min(addMonthsUtc(from.planAnchorAt, k + 1), from.planExpiresAt),
    idemKey: planPeriodKey(to.id, from.planAnchorAt, k),
    label: `${planName(from.plan)} · moved from this phone`,
    storeTxnId: from.rcOriginalTxn,
    now,
  });
  return { seconds };
}

function planName(p: PlanId): string {
  return p === 'plus' ? 'Plus' : p === 'pro' ? 'Pro' : 'Free';
}

export { PLAN_RULES };
