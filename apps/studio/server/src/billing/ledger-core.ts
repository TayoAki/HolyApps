import type { Bucket, LedgerKind } from '../contract.js';

/**
 * The ledger is the only record of money (PAY-01 build note: "never store a mutable balance
 * without its entries"). Pure functions here; the database-backed service is ledger.ts.
 *
 * Model: every inflow (grant, purchase, refund, positive adjustment) opens a **lot** with a
 * bucket and an optional expiry. Every charge draws from specific lots and is written as one
 * negative entry per lot it touched, carrying that lot's id and expiry. So:
 *
 *   balance(bucket, t) = Σ entries in that bucket whose expiry is null or later than t
 *
 * A lot can never go below zero, because charges are allocated against what is left in each
 * lot. When a lot expires with something left, a sweep writes an `expire` entry for the rest
 * (same lot, same expiry), so the sum of every entry ever written equals the live balance.
 * Refunds never edit a charge: they open a new lot in the bucket the charge came from.
 */

export type Unit = 'seconds' | 'previews';

/** Spend order (flow-spec Monetization): free today, then plan, then purchased. */
export const BUCKET_ORDER: Bucket[] = ['free', 'plan', 'purchased'];

export type LedgerRow = {
  id: string;
  userId: string;
  at: number;
  kind: LedgerKind;
  bucket: Bucket;
  seconds: number;
  previews: number;
  /** The lot this entry belongs to. An inflow's lotId is its own id. */
  lotId: string;
  /** Copied from the lot: null never expires. */
  expiresAt: number | null;
  /** Unique key that makes the write idempotent. */
  idemKey: string | null;
  /** For refunds: the charge entry being refunded. */
  sourceEntryId: string | null;
  refType: string | null;
  refId: string | null;
  storeTxnId: string | null;
  label: string;
  thumbAssetId: string | null;
};

export type Lot = {
  lotId: string;
  bucket: Bucket;
  kind: LedgerKind;
  createdAt: number;
  expiresAt: number | null;
  /** What is left in the lot right now. */
  seconds: number;
  previews: number;
};

export type BucketTotals = Record<Bucket, { seconds: number; previews: number }>;

export const isLive = (row: { expiresAt: number | null }, now: number) => row.expiresAt === null || row.expiresAt > now;

const amountOf = (row: { seconds: number; previews: number }, unit: Unit) => (unit === 'seconds' ? row.seconds : row.previews);

/** Live lots with what is left in each. Rows of expired lots are ignored. */
export function lotsOf(rows: LedgerRow[], now: number): Lot[] {
  const byLot = new Map<string, Lot>();
  for (const r of rows) {
    if (!isLive(r, now)) continue;
    let lot = byLot.get(r.lotId);
    if (!lot) {
      lot = { lotId: r.lotId, bucket: r.bucket, kind: r.kind, createdAt: r.at, expiresAt: r.expiresAt, seconds: 0, previews: 0 };
      byLot.set(r.lotId, lot);
    }
    if (r.id === r.lotId) {
      lot.kind = r.kind;
      lot.createdAt = r.at;
    }
    lot.seconds += r.seconds;
    lot.previews += r.previews;
  }
  return [...byLot.values()];
}

export function totals(rows: LedgerRow[], now: number): BucketTotals {
  const t: BucketTotals = { free: { seconds: 0, previews: 0 }, plan: { seconds: 0, previews: 0 }, purchased: { seconds: 0, previews: 0 } };
  for (const r of rows) {
    if (!isLive(r, now)) continue;
    t[r.bucket].seconds += r.seconds;
    t[r.bucket].previews += r.previews;
  }
  return t;
}

/** Lots in the order they are spent: bucket order, then soonest expiry, then oldest. */
export function spendOrder(lots: Lot[]): Lot[] {
  const exp = (l: Lot) => (l.expiresAt === null ? Number.POSITIVE_INFINITY : l.expiresAt);
  return [...lots].sort(
    (a, b) =>
      BUCKET_ORDER.indexOf(a.bucket) - BUCKET_ORDER.indexOf(b.bucket) ||
      exp(a) - exp(b) ||
      a.createdAt - b.createdAt ||
      (a.lotId < b.lotId ? -1 : a.lotId > b.lotId ? 1 : 0),
  );
}

export type Part = { lotId: string; bucket: Bucket; expiresAt: number | null; amount: number };

/**
 * Splits `amount` across lots in spend order. Returns the parts, or how much is missing.
 * `amount` must be a whole number; zero needs no parts.
 */
export function allocate(lots: Lot[], unit: Unit, amount: number): { ok: true; parts: Part[] } | { ok: false; short: number; available: number } {
  if (!Number.isInteger(amount) || amount < 0) throw new Error(`Invalid amount ${amount}`);
  const parts: Part[] = [];
  let left = amount;
  for (const lot of spendOrder(lots)) {
    if (left === 0) break;
    const have = amountOf(lot, unit);
    if (have <= 0) continue;
    const take = Math.min(have, left);
    parts.push({ lotId: lot.lotId, bucket: lot.bucket, expiresAt: lot.expiresAt, amount: take });
    left -= take;
  }
  if (left > 0) return { ok: false, short: left, available: amount - left };
  return { ok: true, parts };
}

/** Summary of how a charge would split by bucket, in the quote's unit. */
export function splitByBucket(parts: Part[]): Record<Bucket, number> {
  const s: Record<Bucket, number> = { free: 0, plan: 0, purchased: 0 };
  for (const p of parts) s[p.bucket] += p.amount;
  return s;
}

/**
 * Where a refund goes back to. Refunds return to the buckets the charge came from in
 * reverse spend order (bought first, then plan, then free), so a partial refund gives back
 * the most valuable seconds first. Never more than what is still unrefunded on each part.
 */
export function refundParts(
  charges: LedgerRow[],
  alreadyRefunded: Map<string, number>,
  unit: Unit,
  amount: number,
): { sourceEntryId: string; bucket: Bucket; expiresAt: number | null; amount: number }[] {
  const order = [...charges]
    .filter((c) => amountOf(c, unit) < 0)
    .sort((a, b) => BUCKET_ORDER.indexOf(b.bucket) - BUCKET_ORDER.indexOf(a.bucket) || b.at - a.at);
  const out: { sourceEntryId: string; bucket: Bucket; expiresAt: number | null; amount: number }[] = [];
  let left = amount;
  for (const c of order) {
    if (left <= 0) break;
    const refundable = -amountOf(c, unit) - (alreadyRefunded.get(c.id) ?? 0);
    if (refundable <= 0) continue;
    const give = Math.min(refundable, left);
    out.push({ sourceEntryId: c.id, bucket: c.bucket, expiresAt: c.expiresAt, amount: give });
    left -= give;
  }
  return out;
}

/**
 * Expiry of refunded seconds. Bought seconds never expire. Free and plan seconds keep their
 * lot's expiry, but stay usable for at least `minValidityMs` after the refund, so a render
 * charged just before midnight or renewal still gives its seconds back in full.
 */
export function refundExpiry(chargeExpiresAt: number | null, now: number, minValidityMs: number): number | null {
  if (chargeExpiresAt === null) return null;
  return Math.max(chargeExpiresAt, now + minValidityMs);
}

/** Lots that have expired with something left: each needs one `expire` entry to zero it. */
export function lotsToSweep(rows: LedgerRow[], now: number): { lotId: string; bucket: Bucket; expiresAt: number; seconds: number; previews: number }[] {
  const sums = new Map<string, { bucket: Bucket; expiresAt: number; seconds: number; previews: number }>();
  for (const r of rows) {
    if (r.expiresAt === null || r.expiresAt > now) continue;
    const s = sums.get(r.lotId) ?? { bucket: r.bucket, expiresAt: r.expiresAt, seconds: 0, previews: 0 };
    s.seconds += r.seconds;
    s.previews += r.previews;
    sums.set(r.lotId, s);
  }
  return [...sums.entries()].filter(([, s]) => s.seconds !== 0 || s.previews !== 0).map(([lotId, s]) => ({ lotId, ...s }));
}

/** Sum of every entry ever written, ignoring expiry (the audit total). */
export function lifetimeSum(rows: LedgerRow[]): { seconds: number; previews: number } {
  return rows.reduce((a, r) => ({ seconds: a.seconds + r.seconds, previews: a.previews + r.previews }), { seconds: 0, previews: 0 });
}
