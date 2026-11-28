import { z } from 'zod';
import { PACK_CREDITS, PLAN_LIMITS, PRODUCTS, TRIAL_CREDITS, type Plan } from '../contract.js';
import type { Store, UserRow } from '../db/store.js';
import type { Logger } from '../log.js';
import type { Ledger } from './ledger.js';

/**
 * RevenueCat webhooks (server to server, `Authorization: <shared secret>`). The server is the
 * only place credits are granted: the app never adds credits locally.
 *
 * INITIAL_PURCHASE  plan on; monthly credits (or 300 trial credits on a yearly trial)
 * RENEWAL           monthly remainder expires; a fresh monthly grant
 * PRODUCT_CHANGE    switch plan now; monthly remainder expires; new plan's grant
 * NON_RENEWING_PURCHASE  credits_600 pack (never expires)
 * CANCELLATION      plan stays until expiry; will_renew off
 * UNCANCELLATION    will_renew back on
 * EXPIRATION        back to Free; monthly remainder expires; schedules pause
 *
 * Idempotent twice over: event ids are recorded in `webhook_events`, and every ledger row
 * carries an idempotency key derived from the event id.
 */
export const RevenueCatEventSchema = z.object({
  api_version: z.string().optional(),
  event: z
    .object({
      id: z.string().min(1),
      type: z.string().min(1),
      app_user_id: z.string().min(1),
      original_app_user_id: z.string().optional().nullable(),
      aliases: z.array(z.string()).optional().nullable(),
      product_id: z.string().optional().nullable(),
      new_product_id: z.string().optional().nullable(),
      period_type: z.string().optional().nullable(),
      purchased_at_ms: z.number().optional().nullable(),
      expiration_at_ms: z.number().optional().nullable(),
      event_timestamp_ms: z.number().optional().nullable(),
      store: z.string().optional().nullable(),
      environment: z.string().optional().nullable(),
    })
    .passthrough(),
});

export type RevenueCatEvent = z.infer<typeof RevenueCatEventSchema>['event'];

export function planForProduct(productId: string | null | undefined): { plan: Plan; period: 'monthly' | 'annual' } | null {
  switch (productId) {
    case PRODUCTS.plusMonthly:
      return { plan: 'plus', period: 'monthly' };
    case PRODUCTS.plusAnnual:
      return { plan: 'plus', period: 'annual' };
    case PRODUCTS.proMonthly:
      return { plan: 'pro', period: 'monthly' };
    case PRODUCTS.proAnnual:
      return { plan: 'pro', period: 'annual' };
    default:
      return null;
  }
}

const PLAN_NAME: Record<Plan, string> = { free: 'Free', plus: 'Plus', pro: 'Pro' };

/** Next monthly credit date: annual plans still grant monthly. */
export function nextRenewal(from: number, expiresAt: number | null, period: 'monthly' | 'annual' | null): number | null {
  if (!expiresAt) return null;
  if (period !== 'annual') return expiresAt;
  const d = new Date(from);
  d.setUTCMonth(d.getUTCMonth() + 1);
  return Math.min(d.getTime(), expiresAt);
}

export type WebhookResult = { status: 'processed' | 'duplicate' | 'ignored'; userId: string | null; granted: number };

export class RevenueCatWebhooks {
  constructor(
    private readonly deps: { store: Store; ledger: Ledger; log: Logger; onPlanEnded?: (userId: string) => void; now?: () => number },
  ) {}

  private findUser(e: RevenueCatEvent): UserRow | undefined {
    const ids = [e.app_user_id, e.original_app_user_id, ...(e.aliases ?? [])].filter((x): x is string => !!x);
    for (const id of ids) {
      const u = this.deps.store.getUser(id);
      if (u) return u;
    }
    return undefined;
  }

  handle(e: RevenueCatEvent): WebhookResult {
    const { store, ledger, log } = this.deps;
    const now = this.deps.now?.() ?? Date.now();
    const user = this.findUser(e);
    return store.tx(() => {
      if (!store.recordWebhook(e.id, e.type, user?.id ?? null)) return { status: 'duplicate', userId: user?.id ?? null, granted: 0 } as WebhookResult;
      if (!user) {
        log.warn('revenuecat.unknown_user', { type: e.type });
        return { status: 'ignored', userId: null, granted: 0 } as WebhookResult;
      }
      const idem = `rc:${e.id}`;
      let granted = 0;
      switch (e.type) {
        case 'INITIAL_PURCHASE':
        case 'RENEWAL':
        case 'PRODUCT_CHANGE':
        case 'UNCANCELLATION': {
          const productId = e.type === 'PRODUCT_CHANGE' ? (e.new_product_id ?? e.product_id) : e.product_id;
          const p = planForProduct(productId);
          if (!p) {
            log.warn('revenuecat.unknown_product', { type: e.type, product: productId ?? null });
            return { status: 'ignored', userId: user.id, granted: 0 } as WebhookResult;
          }
          const trial = e.period_type === 'TRIAL';
          const expires = e.expiration_at_ms ?? null;
          store.updateUser(user.id, {
            plan: p.plan,
            plan_product: productId ?? null,
            plan_period: p.period,
            plan_expires_at: expires,
            plan_will_renew: 1,
            plan_in_trial: trial ? 1 : 0,
            renews_at: nextRenewal(e.purchased_at_ms ?? now, expires, p.period),
          });
          if (e.type === 'UNCANCELLATION') break;
          ledger.expireMonthly(user.id, 'Monthly credits reset', `${idem}:expire`);
          const amount = trial ? TRIAL_CREDITS : PLAN_LIMITS[p.plan].monthlyCredits;
          const title = trial ? `${PLAN_NAME[p.plan]} trial credits` : `${PLAN_NAME[p.plan]} monthly credits`;
          if (ledger.grant(user.id, { amount, bucket: 'monthly', kind: 'grant', title, idem: `${idem}:grant` })) granted = amount;
          // Schedules paused because the plan ended come back with a plan.
          for (const s of store.schedulesForUser(user.id)) if (s.paused && s.paused_reason === 'plan') store.updateSchedule(s.id, { paused: 0, paused_reason: null });
          break;
        }
        case 'NON_RENEWING_PURCHASE': {
          if (e.product_id !== PRODUCTS.credits600) {
            log.warn('revenuecat.unknown_product', { type: e.type, product: e.product_id ?? null });
            return { status: 'ignored', userId: user.id, granted: 0 } as WebhookResult;
          }
          if (ledger.grant(user.id, { amount: PACK_CREDITS, bucket: 'packs', kind: 'pack', title: '600 credits pack', idem: `${idem}:pack` })) granted = PACK_CREDITS;
          break;
        }
        case 'CANCELLATION':
          store.updateUser(user.id, { plan_will_renew: 0 });
          break;
        case 'EXPIRATION': {
          ledger.expireMonthly(user.id, `${PLAN_NAME[user.plan as Plan] ?? 'Plan'} ended`, `${idem}:expire`);
          store.updateUser(user.id, { plan: 'free', plan_product: null, plan_period: null, plan_will_renew: 0, plan_in_trial: 0, renews_at: null });
          for (const s of store.schedulesForUser(user.id)) if (!s.paused) store.updateSchedule(s.id, { paused: 1, paused_reason: 'plan' });
          this.deps.onPlanEnded?.(user.id);
          break;
        }
        default:
          return { status: 'ignored', userId: user.id, granted: 0 } as WebhookResult;
      }
      log.info('revenuecat.processed', { type: e.type, granted });
      return { status: 'processed', userId: user.id, granted } as WebhookResult;
    });
  }
}
