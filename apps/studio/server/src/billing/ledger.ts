import type { Balance, Bucket, BucketSplit, LedgerKind } from '../contract.js';
import { newId } from '../lib/ids.js';
import { addMonthsUtc, iso, localDay, monthIndex, nextLocalMidnight } from '../lib/time.js';
import type { Repos, UserRow } from '../store/types.js';
import { PLAN_RULES } from './catalog.js';
import {
  allocate,
  lotsOf,
  lotsToSweep,
  refundExpiry,
  refundParts,
  splitByBucket,
  totals,
  type LedgerRow,
  type Part,
  type Unit,
} from './ledger-core.js';

export class NotEnoughError extends Error {
  constructor(
    readonly unit: Unit,
    readonly short: number,
    readonly available: number,
  ) {
    super(`Not enough ${unit}: short by ${short}`);
    this.name = 'NotEnoughError';
  }
}

export type LedgerOptions = {
  allowance: { freeSecondsPerDay: number; freePreviewsPerDay: number; welcomePreviews: number };
  refundMinValidityMs: number;
};

export type ChargeSpec = {
  userId: string;
  unit: Unit;
  amount: number;
  /** Unique per charge: a replay with the same key charges nothing more. */
  groupKey: string;
  refType: string;
  refId: string;
  label: string;
  thumbAssetId?: string | null;
  now: number;
};

export type RefundSpec = {
  userId: string;
  refType: string;
  refId: string;
  unit: Unit;
  /** Defaults to everything not yet refunded for this ref. */
  amount?: number;
  /** Unique per refund: a replay refunds nothing more. */
  idemKey: string;
  label: string;
  now: number;
};

const PLAN_NAMES = { free: 'Free', plus: 'Plus', pro: 'Pro' } as const;

/**
 * The seconds and previews ledger (PAY-01, PAY-04, GEN-03, RES-03). Every method takes the
 * transaction's repos: callers wrap money moves in `store.tx` so a check and its write are
 * one atomic step. See ledger-core.ts for the model.
 */
export class Ledger {
  constructor(private readonly opts: LedgerOptions) {}

  /** Writes what is due (today's free grant, this month's plan grant) and sweeps expired lots. Idempotent. */
  async settle(tx: Repos, user: UserRow, now: number): Promise<void> {
    await this.ensureFreeGrant(tx, user, now);
    await this.ensurePlanGrant(tx, user, now);
    await this.sweep(tx, user.id, now);
  }

  /** PAY-04: a free allowance every local day, no claim button. One user per device per day. */
  async ensureFreeGrant(tx: Repos, user: UserRow, now: number): Promise<boolean> {
    const { freeSecondsPerDay, freePreviewsPerDay } = this.opts.allowance;
    if (freeSecondsPerDay <= 0 && freePreviewsPerDay <= 0) return false;
    const day = localDay(now, user.tz);
    const key = `free:${user.id}:${day}`;
    if (await tx.ledger.byIdem(key)) return false;
    if (user.deviceId) {
      const holder = await tx.devices.claimFreeDay(user.deviceId, day, user.id);
      if (holder !== user.id) return false; // another account on this phone already took today's
    }
    await this.insertLot(tx, {
      userId: user.id,
      kind: 'free_grant',
      bucket: 'free',
      seconds: freeSecondsPerDay,
      previews: freePreviewsPerDay,
      expiresAt: nextLocalMidnight(now, user.tz),
      idemKey: key,
      label: 'Free today',
      now,
    });
    return true;
  }

  /** PAY-04 first-day bonus: the first idea's previews don't count against the daily ones. Once per device. */
  async grantWelcome(tx: Repos, user: UserRow, now: number): Promise<boolean> {
    const n = this.opts.allowance.welcomePreviews;
    if (n <= 0) return false;
    const key = `welcome:${user.id}`;
    if (await tx.ledger.byIdem(key)) return false;
    if (user.deviceId) {
      const holder = await tx.devices.claimFreeDay(user.deviceId, 'welcome', user.id);
      if (holder !== user.id) return false;
    }
    await this.insertLot(tx, {
      userId: user.id,
      kind: 'free_grant',
      bucket: 'free',
      seconds: 0,
      previews: n,
      expiresAt: nextLocalMidnight(now, user.tz),
      idemKey: key,
      label: 'Welcome: your first previews are on us',
      now,
    });
    return true;
  }

  /**
   * Plan seconds for the current month of the subscription. Monthly plans get one grant per
   * renewal; yearly plans get one per month of the year. The lot expires when the month (or
   * the subscription) ends, so unused plan seconds reset at renewal.
   */
  async ensurePlanGrant(tx: Repos, user: UserRow, now: number): Promise<boolean> {
    if (user.plan === 'free' || user.planAnchorAt === null || user.planExpiresAt === null) return false;
    if (now >= user.planExpiresAt || now < user.planAnchorAt) return false;
    const k = monthIndex(user.planAnchorAt, now);
    const key = planPeriodKey(user.id, user.planAnchorAt, k);
    if (await tx.ledger.byIdem(key)) return false;
    const rules = PLAN_RULES[user.plan];
    const end = Math.min(addMonthsUtc(user.planAnchorAt, k + 1), user.planExpiresAt);
    await this.insertLot(tx, {
      userId: user.id,
      kind: 'plan_grant',
      bucket: 'plan',
      seconds: rules.secondsPerMonth,
      previews: rules.previewsPerMonth,
      expiresAt: end,
      idemKey: key,
      label: `${PLAN_NAMES[user.plan]} · ${k === 0 ? 'new period' : 'monthly seconds'}`,
      storeTxnId: user.rcOriginalTxn,
      now,
    });
    return true;
  }

  /** Writes one `expire` entry for each lot that ran out with something left. */
  async sweep(tx: Repos, userId: string, now: number): Promise<number> {
    const rows = await tx.ledger.unswept(userId, now);
    let n = 0;
    for (const lot of lotsToSweep(rows, now)) {
      const key = `expire:${lot.lotId}`;
      if (await tx.ledger.byIdem(key)) continue;
      await tx.ledger.insert(
        row({
          userId,
          at: lot.expiresAt,
          kind: 'expire',
          bucket: lot.bucket,
          seconds: -lot.seconds,
          previews: -lot.previews,
          lotId: lot.lotId,
          expiresAt: lot.expiresAt,
          idemKey: key,
          label: lot.bucket === 'free' ? 'Free allowance ended for the day' : lot.bucket === 'plan' ? 'Plan seconds reset at renewal' : 'Expired',
        }),
      );
      n++;
    }
    return n;
  }

  /**
   * Ends live lots early (a plan that expired before its period, an upgrade, a store refund).
   * The `expire` entry zeroes what is left now; the lot's expiry is unchanged.
   */
  async terminateLots(tx: Repos, userId: string, now: number, filter: (r: LedgerRow) => boolean, label: string): Promise<{ seconds: number; previews: number }> {
    const rows = await tx.ledger.live(userId, now);
    const inflowIds = new Set(rows.filter((r) => r.id === r.lotId && filter(r)).map((r) => r.lotId));
    let seconds = 0;
    let previews = 0;
    for (const lot of lotsOf(rows, now)) {
      if (!inflowIds.has(lot.lotId) || (lot.seconds === 0 && lot.previews === 0)) continue;
      const key = `expire:${lot.lotId}`;
      if (await tx.ledger.byIdem(key)) continue;
      await tx.ledger.insert(
        row({ userId, at: now, kind: 'expire', bucket: lot.bucket, seconds: -lot.seconds, previews: -lot.previews, lotId: lot.lotId, expiresAt: lot.expiresAt, idemKey: key, label }),
      );
      seconds += lot.seconds;
      previews += lot.previews;
    }
    return { seconds, previews };
  }

  /** Charges exactly `amount`, in spend order, or throws NotEnoughError having written nothing. */
  async charge(tx: Repos, spec: ChargeSpec): Promise<Part[]> {
    const existing = await tx.ledger.byIdem(`${spec.groupKey}#0`);
    if (existing) {
      const rows = await tx.ledger.byRef(spec.userId, spec.refType, spec.refId);
      return rows
        .filter((r) => r.kind === 'charge' && r.idemKey?.startsWith(`${spec.groupKey}#`))
        .map((r) => ({ lotId: r.lotId, bucket: r.bucket, expiresAt: r.expiresAt, amount: -(spec.unit === 'seconds' ? r.seconds : r.previews) }));
    }
    if (spec.amount === 0) return [];
    const live = await tx.ledger.live(spec.userId, spec.now);
    const alloc = allocate(lotsOf(live, spec.now), spec.unit, spec.amount);
    if (!alloc.ok) throw new NotEnoughError(spec.unit, alloc.short, alloc.available);
    for (const [i, p] of alloc.parts.entries()) {
      await tx.ledger.insert(
        row({
          userId: spec.userId,
          at: spec.now,
          kind: 'charge',
          bucket: p.bucket,
          seconds: spec.unit === 'seconds' ? -p.amount : 0,
          previews: spec.unit === 'previews' ? -p.amount : 0,
          lotId: p.lotId,
          expiresAt: p.expiresAt,
          idemKey: `${spec.groupKey}#${i}`,
          refType: spec.refType,
          refId: spec.refId,
          label: spec.label,
          thumbAssetId: spec.thumbAssetId ?? null,
        }),
      );
    }
    return alloc.parts;
  }

  /** Gives back what a ref was charged (all of it by default). Returns the amount refunded now. */
  async refund(tx: Repos, spec: RefundSpec): Promise<number> {
    if (await tx.ledger.byIdem(`${spec.idemKey}#0`)) return 0;
    const group = await tx.ledger.byRef(spec.userId, spec.refType, spec.refId);
    const charges = group.filter((r) => r.kind === 'charge');
    if (!charges.length) return 0;
    const prior = await tx.ledger.bySources(charges.map((c) => c.id));
    const already = new Map<string, number>();
    for (const r of prior) {
      if (r.kind !== 'refund' || !r.sourceEntryId) continue;
      already.set(r.sourceEntryId, (already.get(r.sourceEntryId) ?? 0) + (spec.unit === 'seconds' ? r.seconds : r.previews));
    }
    const charged = charges.reduce((a, c) => a - (spec.unit === 'seconds' ? c.seconds : c.previews), 0);
    const refunded = [...already.values()].reduce((a, b) => a + b, 0);
    const want = Math.min(spec.amount ?? Number.POSITIVE_INFINITY, charged - refunded);
    if (want <= 0) return 0;
    const parts = refundParts(charges, already, spec.unit, want);
    let total = 0;
    for (const [i, p] of parts.entries()) {
      const id = newId('le', spec.now);
      await tx.ledger.insert({
        id,
        userId: spec.userId,
        at: spec.now,
        kind: 'refund',
        bucket: p.bucket,
        seconds: spec.unit === 'seconds' ? p.amount : 0,
        previews: spec.unit === 'previews' ? p.amount : 0,
        lotId: id,
        expiresAt: refundExpiry(p.expiresAt, spec.now, this.opts.refundMinValidityMs),
        idemKey: `${spec.idemKey}#${i}`,
        sourceEntryId: p.sourceEntryId,
        refType: spec.refType,
        refId: spec.refId,
        storeTxnId: null,
        label: spec.label,
        thumbAssetId: charges[0]?.thumbAssetId ?? null,
      });
      total += p.amount;
    }
    return total;
  }

  /** Opens a lot (a purchase, a grant, a transfer in). False if the idempotency key was already used. */
  async grant(tx: Repos, g: Omit<LotSpec, 'now'> & { now: number }): Promise<boolean> {
    if (await tx.ledger.byIdem(g.idemKey)) return false;
    await this.insertLot(tx, g);
    return true;
  }

  async liveRows(tx: Repos, userId: string, now: number) {
    return tx.ledger.live(userId, now);
  }

  /** How a charge of `amount` would split right now, without writing anything. */
  preview(live: LedgerRow[], unit: Unit, amount: number, now: number): { enough: boolean; short: number; uses: BucketSplit; after: number } {
    const lots = lotsOf(live, now);
    const have = lots.reduce((a, l) => a + (unit === 'seconds' ? l.seconds : l.previews), 0);
    const alloc = allocate(lots, unit, amount);
    if (!alloc.ok) return { enough: false, short: alloc.short, uses: { free: 0, plan: 0, purchased: 0 }, after: have };
    return { enough: true, short: 0, uses: splitByBucket(alloc.parts), after: have - amount };
  }

  balance(live: LedgerRow[], user: UserRow, now: number, miss: { left: number; cap: number; resetsAt?: number }): Balance {
    const t = totals(live, now);
    const planLive = user.plan !== 'free' && user.planAnchorAt !== null && user.planExpiresAt !== null && now < user.planExpiresAt;
    const planResetsAt = planLive ? Math.min(addMonthsUtc(user.planAnchorAt!, monthIndex(user.planAnchorAt!, now) + 1), user.planExpiresAt!) : undefined;
    return {
      seconds: t.free.seconds + t.plan.seconds + t.purchased.seconds,
      freeSecondsToday: t.free.seconds,
      planSeconds: t.plan.seconds,
      purchasedSeconds: t.purchased.seconds,
      previews: t.free.previews + t.plan.previews + t.purchased.previews,
      previewsToday: t.free.previews,
      planPreviews: t.plan.previews + t.purchased.previews,
      missRefundsLeft: miss.left,
      missRefundsCap: miss.cap,
      resetsAt: iso(nextLocalMidnight(now, user.tz)),
      ...(planResetsAt ? { planResetsAt: iso(planResetsAt) } : {}),
      ...(miss.resetsAt ? { missResetsAt: iso(miss.resetsAt) } : {}),
    };
  }

  private async insertLot(tx: Repos, l: LotSpec): Promise<string> {
    const id = newId('le', l.now);
    await tx.ledger.insert({
      id,
      userId: l.userId,
      at: l.now,
      kind: l.kind,
      bucket: l.bucket,
      seconds: l.seconds,
      previews: l.previews,
      lotId: id,
      expiresAt: l.expiresAt,
      idemKey: l.idemKey,
      sourceEntryId: null,
      refType: l.refType ?? null,
      refId: l.refId ?? null,
      storeTxnId: l.storeTxnId ?? null,
      label: l.label,
      thumbAssetId: null,
    });
    return id;
  }
}

export type LotSpec = {
  userId: string;
  kind: LedgerKind;
  bucket: Bucket;
  seconds: number;
  previews: number;
  expiresAt: number | null;
  idemKey: string;
  label: string;
  storeTxnId?: string | null;
  refType?: string | null;
  refId?: string | null;
  now: number;
};

export function planPeriodKey(userId: string, anchor: number, k: number): string {
  return `plan:${userId}:${anchor}:${k}`;
}

function row(r: Omit<LedgerRow, 'id' | 'sourceEntryId' | 'refType' | 'refId' | 'storeTxnId' | 'thumbAssetId'> & Partial<Pick<LedgerRow, 'refType' | 'refId' | 'thumbAssetId'>>): LedgerRow {
  return {
    ...r,
    id: newId('le', r.at),
    sourceEntryId: null,
    storeTxnId: null,
    refType: r.refType ?? null,
    refId: r.refId ?? null,
    thumbAssetId: r.thumbAssetId ?? null,
  };
}
