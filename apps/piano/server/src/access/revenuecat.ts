import { errInfo, userTag, type Logger } from '../log.js';

type Entitlement = { expires_date?: string | null; grace_period_expires_date?: string | null };
type NonSubscription = { id?: string; store_transaction_id?: string; purchase_date?: string };
type SubscriberResponse = { subscriber?: { entitlements?: Record<string, Entitlement>; non_subscriptions?: Record<string, NonSubscription[]> } };

export class EntitlementUnavailableError extends Error {}

/** Whether an entitlement from RevenueCat's v1 subscriber payload is active at `now`. */
export function isEntitlementActive(ent: Entitlement | undefined, now: number): boolean {
  if (!ent) return false;
  if (ent.expires_date === null || ent.expires_date === undefined) return true; // lifetime
  const expires = Date.parse(ent.expires_date);
  if (Number.isFinite(expires) && expires > now) return true;
  const grace = ent.grace_period_expires_date ? Date.parse(ent.grace_period_expires_date) : NaN;
  return Number.isFinite(grace) && grace > now;
}

/**
 * Checks a RevenueCat entitlement with GET /v1/subscribers/{app_user_id}.
 * Active results are cached for 10 minutes. Inactive results are cached only briefly, so a
 * user who has just subscribed is not locked out. If RevenueCat is unreachable, a recent
 * cached answer is used; with none, the check fails (callers answer 503).
 */
export class EntitlementChecker {
  private readonly cache = new Map<string, { active: boolean; at: number }>();
  private readonly inflight = new Map<string, Promise<boolean>>();

  constructor(
    private readonly opts: {
      secretKey: string;
      entitlementId: string;
      log: Logger;
      fetch?: typeof fetch;
      activeTtlMs?: number;
      inactiveTtlMs?: number;
      staleMs?: number;
      now?: () => number;
      baseUrl?: string;
    },
  ) {}

  private get now() {
    return (this.opts.now ?? Date.now)();
  }

  async isEntitled(appUserId: string): Promise<boolean> {
    const cached = this.cache.get(appUserId);
    if (cached) {
      const ttl = cached.active ? (this.opts.activeTtlMs ?? 10 * 60_000) : (this.opts.inactiveTtlMs ?? 60_000);
      if (this.now - cached.at < ttl) return cached.active;
    }
    let p = this.inflight.get(appUserId);
    if (!p) {
      p = this.fetchActive(appUserId).finally(() => this.inflight.delete(appUserId));
      this.inflight.set(appUserId, p);
    }
    try {
      const active = await p;
      this.cache.set(appUserId, { active, at: this.now });
      if (this.cache.size > 50_000) this.cache.delete(this.cache.keys().next().value!);
      return active;
    } catch (err) {
      if (cached && this.now - cached.at < (this.opts.staleMs ?? 24 * 3600_000)) {
        this.opts.log.warn('revenuecat.stale_cache_used', { uid: userTag(appUserId), ...errInfo(err) });
        return cached.active;
      }
      throw new EntitlementUnavailableError('Subscription check unavailable');
    }
  }

  /**
   * Verifies a consumable purchase (one song): the transaction must be in the subscriber's
   * non_subscriptions for the product. Throws EntitlementUnavailableError if RevenueCat can't be reached.
   */
  async verifyPurchase(appUserId: string, transactionId: string, productId: string): Promise<boolean> {
    let body: SubscriberResponse;
    try {
      body = await this.fetchSubscriber(appUserId);
    } catch {
      throw new EntitlementUnavailableError('Purchase check unavailable');
    }
    const list = body.subscriber?.non_subscriptions?.[productId] ?? [];
    return list.some((t) => t.id === transactionId || t.store_transaction_id === transactionId);
  }

  private async fetchSubscriber(appUserId: string): Promise<SubscriberResponse> {
    const base = this.opts.baseUrl ?? 'https://api.revenuecat.com/v1';
    const res = await (this.opts.fetch ?? fetch)(`${base}/subscribers/${encodeURIComponent(appUserId)}`, {
      headers: { Authorization: `Bearer ${this.opts.secretKey}`, Accept: 'application/json' },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) {
      this.opts.log.warn('revenuecat.http_error', { uid: userTag(appUserId), status: res.status });
      throw new Error(`RevenueCat HTTP ${res.status}`);
    }
    return (await res.json()) as SubscriberResponse;
  }

  private async fetchActive(appUserId: string): Promise<boolean> {
    const body = await this.fetchSubscriber(appUserId);
    return isEntitlementActive(body.subscriber?.entitlements?.[this.opts.entitlementId], this.now);
  }

}
