import { PLAN_LIMITS, STARTER_CREDITS, TRIAL_CREDITS, type CreditBuckets, type Credits, type Plan } from '../contract.js';
import type { LedgerRow, RunRow, Store, UserRow } from '../db/store.js';

/**
 * Credits are money. Every movement is an append-only `credit_ledger` row:
 *
 *  grant / pack / referral  +n into a bucket (monthly, packs, starter, referral)
 *  hold                     −high estimate when a run is queued (no bucket: a reservation)
 *  release                  +whatever the run still holds, when it ends
 *  charge                   −actual use, taken from buckets in order monthly → starter → referral → packs
 *  refund                   +what a failed run was charged, back to the buckets it came from
 *  expire                   −the monthly bucket's remainder at renewal or expiry
 *
 * Spendable balance = Σ buckets − Σ active holds. Every rule is in this file and unit-tested.
 */
export const SPEND_ORDER: (keyof CreditBuckets)[] = ['monthly', 'starter', 'referral', 'packs'];

export class InsufficientCreditsError extends Error {
  constructor(
    readonly needed: number,
    readonly balance: number,
  ) {
    super(`Needs ${needed} credits, has ${balance}`);
  }
}

type Allocation = Partial<Record<keyof CreditBuckets, number>>;

export class Ledger {
  constructor(
    private readonly store: Store,
    private readonly now: () => number = Date.now,
  ) {}

  buckets(userId: string): CreditBuckets {
    const out: CreditBuckets = { monthly: 0, packs: 0, starter: 0, referral: 0 };
    for (const r of this.store.bucketSums(userId)) {
      if (r.bucket in out) out[r.bucket as keyof CreditBuckets] = Math.max(0, Number(r.total));
    }
    return out;
  }

  held(userId: string): number {
    return Math.max(0, this.store.heldTotal(userId));
  }

  /** Spendable now. */
  balance(userId: string): number {
    const b = this.buckets(userId);
    return b.monthly + b.packs + b.starter + b.referral - this.held(userId);
  }

  summary(user: UserRow): Credits {
    const buckets = this.buckets(user.id);
    const held = this.held(user.id);
    const balance = buckets.monthly + buckets.packs + buckets.starter + buckets.referral - held;
    const plan = user.plan as Plan;
    const monthlyGrant = user.plan_in_trial ? TRIAL_CREDITS : PLAN_LIMITS[plan].monthlyCredits;
    const base = monthlyGrant || STARTER_CREDITS;
    return {
      balance,
      held,
      buckets,
      monthlyGrant,
      renewsAt: user.renews_at ? new Date(user.renews_at).toISOString() : null,
      starterLeft: buckets.starter,
      firstTaskFree: !user.first_task_done && !this.store.hasActiveFreeRun(user.id),
      freeTaskCap: 100,
      low: balance <= Math.floor(base * 0.15),
    };
  }

  private add(row: Omit<LedgerRow, 'id' | 'at' | 'meta_json' | 'idem_key'> & { meta?: unknown; idem: string | null }): boolean {
    const { meta, idem, ...rest } = row;
    return this.store.insertLedger({ ...rest, at: this.now(), meta_json: meta === undefined ? null : JSON.stringify(meta), idem_key: idem });
  }

  /** A credit into a bucket. Idempotent per `idem`. */
  grant(userId: string, opts: { amount: number; bucket: keyof CreditBuckets; kind: 'grant' | 'pack' | 'referral'; title: string; idem: string; taskId?: string | null }): boolean {
    if (opts.amount <= 0) return false;
    return this.add({ user_id: userId, delta: Math.round(opts.amount), kind: opts.kind, bucket: opts.bucket, task_id: opts.taskId ?? null, run_id: null, title: opts.title, idem: opts.idem });
  }

  /** Starter credits, once per account. */
  grantStarter(userId: string): boolean {
    return this.grant(userId, { amount: STARTER_CREDITS, bucket: 'starter', kind: 'grant', title: 'Starter credits', idem: `starter:${userId}` });
  }

  /** Removes whatever is left in the monthly bucket (renewal or expiry). */
  expireMonthly(userId: string, title: string, idem: string): number {
    const left = this.buckets(userId).monthly;
    if (left <= 0) return 0;
    return this.add({ user_id: userId, delta: -left, kind: 'expire', bucket: 'monthly', task_id: null, run_id: null, title, idem }) ? left : 0;
  }

  /**
   * Holds the high estimate for a queued run. Throws InsufficientCreditsError when the
   * spendable balance can't cover it. Free first tasks hold nothing.
   */
  hold(run: Pick<RunRow, 'id' | 'user_id' | 'task_id' | 'free'>, amount: number, title: string, suffix = ''): number {
    if (run.free || amount <= 0) return 0;
    return this.store.tx(() => {
      const balance = this.balance(run.user_id);
      if (balance < amount) throw new InsufficientCreditsError(amount, balance);
      const ok = this.add({ user_id: run.user_id, delta: -amount, kind: 'hold', bucket: null, task_id: run.task_id, run_id: run.id, title, idem: `hold:${run.id}${suffix}` });
      return ok ? amount : 0;
    });
  }

  /** Credits a run still holds (holds minus releases). */
  heldForRun(runId: string): number {
    let held = 0;
    for (const r of this.store.ledgerForRun(runId)) if (r.kind === 'hold' || r.kind === 'release') held -= r.delta;
    return Math.max(0, held);
  }

  chargedForRun(runId: string): number {
    let charged = 0;
    for (const r of this.store.ledgerForRun(runId)) if (r.kind === 'charge') charged -= r.delta;
    return charged;
  }

  refundedForRun(runId: string): number {
    let refunded = 0;
    for (const r of this.store.ledgerForRun(runId)) if (r.kind === 'refund') refunded += r.delta;
    return refunded;
  }

  /**
   * Ends a run's money: releases the hold and charges `actual` credits (capped at what the
   * user's buckets hold, so a balance never goes negative). Idempotent per run.
   * Returns what was charged.
   */
  settle(run: Pick<RunRow, 'id' | 'user_id' | 'task_id' | 'free'>, actual: number, title: string): number {
    return this.store.tx(() => {
      const rows = this.store.ledgerForRun(run.id);
      if (rows.some((r) => r.kind === 'release' || r.kind === 'charge')) return this.chargedForRun(run.id);
      const held = this.heldForRun(run.id);
      if (held > 0) this.add({ user_id: run.user_id, delta: held, kind: 'release', bucket: null, task_id: run.task_id, run_id: run.id, title, idem: `release:${run.id}` });
      if (run.free) {
        // A visible "+0" row so the ledger shows the free first task.
        this.add({ user_id: run.user_id, delta: 0, kind: 'charge', bucket: 'starter', task_id: run.task_id, run_id: run.id, title, meta: { free: true }, idem: `charge:${run.id}:free` });
        return 0;
      }
      const amount = Math.max(0, Math.round(actual));
      const buckets = this.buckets(run.user_id);
      let left = amount;
      const alloc: Allocation = {};
      for (const b of SPEND_ORDER) {
        const take = Math.min(left, buckets[b]);
        if (take > 0) alloc[b] = take;
        left -= take;
        if (left === 0) break;
      }
      const charged = amount - left;
      if (charged === 0) {
        this.add({ user_id: run.user_id, delta: 0, kind: 'charge', bucket: null, task_id: run.task_id, run_id: run.id, title, meta: { alloc }, idem: `charge:${run.id}:none` });
      }
      for (const [bucket, take] of Object.entries(alloc)) {
        this.add({ user_id: run.user_id, delta: -take!, kind: 'charge', bucket, task_id: run.task_id, run_id: run.id, title, meta: { alloc }, idem: `charge:${run.id}:${bucket}` });
      }
      return charged;
    });
  }

  /**
   * Refunds up to `amount` of what the run was charged, back to the buckets it came from
   * (packs first, since those never expire). Idempotent per run: a second refund only
   * refunds what is still unrefunded.
   */
  refund(run: Pick<RunRow, 'id' | 'user_id' | 'task_id'>, amount: number | 'all', title: string): number {
    return this.store.tx(() => {
      const rows = this.store.ledgerForRun(run.id);
      const charged: Allocation = {};
      for (const r of rows) {
        if (!r.bucket) continue;
        const b = r.bucket as keyof CreditBuckets;
        if (r.kind === 'charge') charged[b] = (charged[b] ?? 0) - r.delta;
        if (r.kind === 'refund') charged[b] = (charged[b] ?? 0) - r.delta;
      }
      const refundable = Object.values(charged).reduce((s, v) => s + Math.max(0, v ?? 0), 0);
      let left = Math.min(refundable, amount === 'all' ? refundable : Math.max(0, Math.round(amount)));
      const total = left;
      const n = rows.filter((r) => r.kind === 'refund').length;
      for (const b of [...SPEND_ORDER].reverse()) {
        const can = Math.max(0, charged[b] ?? 0);
        const give = Math.min(can, left);
        if (give > 0) this.add({ user_id: run.user_id, delta: give, kind: 'refund', bucket: b, task_id: run.task_id, run_id: run.id, title, idem: `refund:${run.id}:${n}:${b}` });
        left -= give;
        if (left === 0) break;
      }
      return total;
    });
  }
}
