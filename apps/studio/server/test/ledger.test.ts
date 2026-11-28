import { describe, expect, it } from 'vitest';
import { renderSeconds, lockedReason } from '../src/billing/catalog.js';
import { allocate, lifetimeSum, lotsOf, refundParts, totals, type LedgerRow } from '../src/billing/ledger-core.js';
import { NotEnoughError } from '../src/billing/ledger.js';
import { localDay, nextLocalMidnight, addMonthsUtc, monthIndex } from '../src/lib/time.js';
import { DAY, HOUR, harness } from './ledger-helpers.js';

const T0 = Date.parse('2026-11-28T12:00:00Z');
const PLUS_M = 'com.holyapps.studio.plus.monthly';
const PLUS_Y = 'com.holyapps.studio.plus.annual';
const PRO_M = 'com.holyapps.studio.pro.monthly';

describe('pricing', () => {
  it('prices renders in whole seconds: Draft half (rounded up), Standard 1:1, Best 3:1', () => {
    expect(renderSeconds('draft', 4)).toBe(2);
    expect(renderSeconds('draft', 6)).toBe(3);
    expect(renderSeconds('standard', 6)).toBe(6);
    expect(renderSeconds('best', 6)).toBe(18);
    expect(() => renderSeconds('standard', 2.5)).toThrow();
  });
  it('locks Best on Free and Plus, and clips over 4 s on Free', () => {
    expect(lockedReason('free', 'best', 4)?.reason).toBe('tier');
    expect(lockedReason('plus', 'best', 4)?.reason).toBe('tier');
    expect(lockedReason('pro', 'best', 10)).toBeNull();
    expect(lockedReason('free', 'standard', 6)?.reason).toBe('duration');
    expect(lockedReason('plus', 'standard', 10)).toBeNull();
  });
});

describe('time zones', () => {
  it('finds the local day and next local midnight, across DST', () => {
    const t = Date.parse('2026-11-28T07:30:00Z'); // 23:30 on Nov 27 in Los Angeles
    expect(localDay(t, 'America/Los_Angeles')).toBe('2026-11-27');
    expect(new Date(nextLocalMidnight(t, 'America/Los_Angeles')).toISOString()).toBe('2026-11-28T08:00:00.000Z');
    // US DST ends 2026-11-01 at 02:00: the day before midnight is PDT (UTC-7), after is PST.
    expect(new Date(nextLocalMidnight(Date.parse('2026-10-31T20:00:00Z'), 'America/Los_Angeles')).toISOString()).toBe('2026-11-01T07:00:00.000Z');
    expect(new Date(nextLocalMidnight(Date.parse('2026-11-01T12:00:00Z'), 'America/Los_Angeles')).toISOString()).toBe('2026-11-02T08:00:00.000Z');
    expect(localDay(t, 'Not/AZone')).toBe('2026-11-28'); // invalid zones fall back to UTC
  });
  it('adds months with clamping and counts periods', () => {
    const jan31 = Date.parse('2026-01-31T10:00:00Z');
    expect(new Date(addMonthsUtc(jan31, 1)).toISOString()).toBe('2026-02-28T10:00:00.000Z');
    expect(monthIndex(jan31, Date.parse('2026-02-28T09:59:59Z'))).toBe(0);
    expect(monthIndex(jan31, Date.parse('2026-02-28T10:00:00Z'))).toBe(1);
    expect(monthIndex(jan31, Date.parse('2027-01-31T10:00:00Z'))).toBe(12);
  });
});

describe('ledger core', () => {
  const lot = (id: string, bucket: LedgerRow['bucket'], seconds: number, expiresAt: number | null, at = 0): LedgerRow => ({
    id,
    userId: 'u',
    at,
    kind: 'free_grant',
    bucket,
    seconds,
    previews: 0,
    lotId: id,
    expiresAt,
    idemKey: null,
    sourceEntryId: null,
    refType: null,
    refId: null,
    storeTxnId: null,
    label: '',
    thumbAssetId: null,
  });

  it('spends free, then plan, then purchased; soonest expiry first within a bucket', () => {
    const rows = [lot('p1', 'purchased', 10, null, 1), lot('pl', 'plan', 5, 5000, 2), lot('f', 'free', 4, 3000, 3), lot('pl2', 'plan', 5, 4000, 4)];
    const a = allocate(lotsOf(rows, 0), 'seconds', 16);
    expect(a.ok && a.parts.map((p) => [p.lotId, p.amount])).toEqual([
      ['f', 4],
      ['pl2', 5],
      ['pl', 5],
      ['p1', 2],
    ]);
  });

  it('reports the shortfall and never allocates past what is there', () => {
    const rows = [lot('f', 'free', 4, 3000)];
    expect(allocate(lotsOf(rows, 0), 'seconds', 6)).toEqual({ ok: false, short: 2, available: 4 });
    expect(allocate(lotsOf(rows, 5000), 'seconds', 1)).toEqual({ ok: false, short: 1, available: 0 }); // expired
    expect(() => allocate([], 'seconds', 1.5)).toThrow();
  });

  it('refunds in reverse spend order, never more than was charged', () => {
    const charge = (id: string, bucket: LedgerRow['bucket'], seconds: number): LedgerRow => ({ ...lot(id, bucket, seconds, null), kind: 'charge', lotId: 'x' });
    const charges = [charge('c1', 'free', -4), charge('c2', 'plan', -2)];
    expect(refundParts(charges, new Map(), 'seconds', 3).map((p) => [p.sourceEntryId, p.amount])).toEqual([
      ['c2', 2],
      ['c1', 1],
    ]);
    expect(refundParts(charges, new Map([['c2', 2]]), 'seconds', 10).map((p) => [p.sourceEntryId, p.amount])).toEqual([['c1', 4]]);
  });
});

describe('free daily allowance (PAY-04)', () => {
  it('grants 4 s and 8 previews once per local day, expiring at local midnight, with no claim', async () => {
    const h = harness({ now: Date.parse('2026-11-28T07:30:00Z') });
    await h.addUser('u1', { tz: 'America/Los_Angeles' });
    const b = await h.bal('u1');
    expect(b.freeSecondsToday).toBe(4);
    expect(b.previewsToday).toBe(8);
    expect(b.resetsAt).toBe('2026-11-28T08:00:00.000Z');
    await h.settle('u1');
    expect((await h.bal('u1')).freeSecondsToday).toBe(4); // not granted twice
    await h.charge('u1', 'seconds', 3, 'r1');
    expect((await h.bal('u1')).freeSecondsToday).toBe(1);
    h.clock.now = Date.parse('2026-11-28T08:00:00Z'); // local midnight
    const next = await h.bal('u1');
    expect(next.freeSecondsToday).toBe(4); // unused 1 s did not roll over
    const rows = await h.store.ledger.all('u1');
    const expired = rows.filter((r) => r.kind === 'expire');
    expect(expired).toHaveLength(1);
    expect(expired[0]!.seconds).toBe(-1);
    expect(expired[0]!.previews).toBe(-8);
  });

  it('gives one free allowance per phone per day, even across accounts', async () => {
    const h = harness();
    await h.addUser('a', { deviceId: 'dev1' });
    await h.addUser('b', { deviceId: 'dev1' });
    expect((await h.bal('a')).freeSecondsToday).toBe(4);
    expect((await h.bal('b')).freeSecondsToday).toBe(0);
    h.clock.now += DAY;
    // A new day: whichever account on the phone asks first gets that day's allowance.
    expect((await h.bal('b')).freeSecondsToday).toBe(4);
    expect((await h.bal('a')).freeSecondsToday).toBe(0);
  });

  it('gives the welcome previews once per user and per phone', async () => {
    const h = harness();
    const a = await h.addUser('a', { deviceId: 'dev1' });
    const b = await h.addUser('b', { deviceId: 'dev1' });
    expect(await h.store.tx((tx) => h.ledger.grantWelcome(tx, a, h.clock.now))).toBe(true);
    expect(await h.store.tx((tx) => h.ledger.grantWelcome(tx, a, h.clock.now))).toBe(false);
    expect(await h.store.tx((tx) => h.ledger.grantWelcome(tx, b, h.clock.now))).toBe(false);
    expect((await h.bal('a')).previewsToday).toBe(12);
  });
});

describe('spending and refunds', () => {
  it('charges exactly the amount across buckets in order, and writes nothing when short', async () => {
    const h = harness();
    await h.addUser('u');
    await h.rcEvent({ type: 'NON_RENEWING_PURCHASE', app_user_id: 'u', product_id: 'com.holyapps.studio.seconds.40', transaction_id: 't1' });
    await h.rcEvent({ type: 'INITIAL_PURCHASE', app_user_id: 'u', product_id: PLUS_M, purchased_at_ms: T0, expiration_at_ms: addMonthsUtc(T0, 1), transaction_id: 's1', original_transaction_id: 's1' });
    expect((await h.bal('u')).seconds).toBe(4 + 150 + 40);
    const parts = await h.charge('u', 'seconds', 160, 'big');
    expect(parts.map((p) => [p.bucket, p.amount])).toEqual([
      ['free', 4],
      ['plan', 150],
      ['purchased', 6],
    ]);
    const b = await h.bal('u');
    expect([b.freeSecondsToday, b.planSeconds, b.purchasedSeconds]).toEqual([0, 0, 34]);
    const before = (await h.store.ledger.all('u')).length;
    await expect(h.charge('u', 'seconds', 35, 'too-much')).rejects.toBeInstanceOf(NotEnoughError);
    expect((await h.store.ledger.all('u')).length).toBe(before);
    // Replaying the same charge key charges nothing more.
    await h.charge('u', 'seconds', 160, 'big');
    expect((await h.bal('u')).seconds).toBe(34);
  });

  it('refunds a failed render in full, to the buckets it came from, once', async () => {
    const h = harness();
    await h.addUser('u');
    await h.rcEvent({ type: 'NON_RENEWING_PURCHASE', app_user_id: 'u', product_id: 'com.holyapps.studio.seconds.40', transaction_id: 't1' });
    await h.charge('u', 'seconds', 6, 'r1'); // 4 free + 2 purchased
    expect(await h.refund('u', 'seconds', 'r1', 'refund:r1')).toBe(6);
    expect(await h.refund('u', 'seconds', 'r1', 'refund:r1')).toBe(0); // idempotent
    expect(await h.refund('u', 'seconds', 'r1', 'refund:r1-again')).toBe(0); // can't exceed the charge
    const b = await h.bal('u');
    expect([b.freeSecondsToday, b.purchasedSeconds]).toEqual([4, 40]);
    const refunds = (await h.store.ledger.all('u')).filter((r) => r.kind === 'refund');
    expect(refunds.map((r) => [r.bucket, r.seconds]).sort()).toEqual([
      ['free', 4],
      ['purchased', 2],
    ]);
    expect(refunds.find((r) => r.bucket === 'purchased')!.expiresAt).toBeNull();
  });

  it('keeps refunded free seconds usable for 24 h even when the day ends first', async () => {
    const h = harness({ now: Date.parse('2026-11-28T23:58:00Z') });
    await h.addUser('u');
    await h.charge('u', 'seconds', 4, 'late');
    h.clock.now = Date.parse('2026-11-29T00:05:00Z');
    expect(await h.refund('u', 'seconds', 'late', 'refund:late')).toBe(4);
    const b = await h.bal('u');
    expect(b.freeSecondsToday).toBe(8); // today's 4 plus the 4 that came back
    h.clock.now = Date.parse('2026-11-30T00:05:00Z');
    expect((await h.bal('u')).freeSecondsToday).toBe(4);
  });

  it('refunds failed preview tiles one at a time', async () => {
    const h = harness();
    await h.addUser('u');
    await h.charge('u', 'previews', 4, 'set1');
    expect((await h.bal('u')).previewsToday).toBe(4);
    expect(await h.refund('u', 'previews', 'set1', 'refund:tile2', 1)).toBe(1);
    expect(await h.refund('u', 'previews', 'set1', 'refund:tile2', 1)).toBe(0);
    expect(await h.refund('u', 'previews', 'set1', 'refund:tile3', 1)).toBe(1);
    expect((await h.bal('u')).previewsToday).toBe(6);
  });

  it('keeps the books balanced: the sum of every entry ever written equals the live balance', async () => {
    const h = harness();
    await h.addUser('u', { tz: 'Europe/Berlin' });
    await h.rcEvent({ type: 'INITIAL_PURCHASE', app_user_id: 'u', product_id: PLUS_Y, purchased_at_ms: T0, expiration_at_ms: addMonthsUtc(T0, 12), transaction_id: 'y1' });
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31), seed / 2 ** 31);
    let n = 0;
    for (let step = 0; step < 120; step++) {
      h.clock.now += Math.floor(rnd() * 20 * HOUR);
      const r = rnd();
      if (r < 0.15) await h.rcEvent({ type: 'NON_RENEWING_PURCHASE', app_user_id: 'u', product_id: 'com.holyapps.studio.seconds.40', transaction_id: `p${step}` });
      else if (r < 0.7) {
        const ref = `r${n++}`;
        try {
          await h.charge('u', rnd() < 0.5 ? 'seconds' : 'previews', 1 + Math.floor(rnd() * 12), ref);
          if (rnd() < 0.3) await h.refund('u', 'seconds', ref, `refund:${ref}`);
          if (rnd() < 0.3) await h.refund('u', 'previews', ref, `refundp:${ref}`, 1);
        } catch (e) {
          expect(e).toBeInstanceOf(NotEnoughError);
        }
      }
      await h.settle('u');
      const all = await h.store.ledger.all('u');
      const live = totals(all, h.clock.now);
      const sum = lifetimeSum(all);
      expect(sum.seconds).toBe(live.free.seconds + live.plan.seconds + live.purchased.seconds);
      expect(sum.previews).toBe(live.free.previews + live.plan.previews + live.purchased.previews);
      for (const l of lotsOf(all, h.clock.now)) {
        expect(l.seconds).toBeGreaterThanOrEqual(0);
        expect(l.previews).toBeGreaterThanOrEqual(0);
      }
      for (const r of all) expect(Number.isInteger(r.seconds) && Number.isInteger(r.previews)).toBe(true);
    }
  });
});

describe('plans and packs from RevenueCat', () => {
  it('grants plan seconds on purchase, resets them on renewal, and ignores replays', async () => {
    const h = harness({ now: T0 });
    await h.addUser('u');
    const end1 = addMonthsUtc(T0, 1);
    const evt = { type: 'INITIAL_PURCHASE', app_user_id: 'u', product_id: PLUS_M, purchased_at_ms: T0, expiration_at_ms: end1, transaction_id: 's1', original_transaction_id: 's1' };
    expect((await h.rc.handle({ event: { id: 'e1', ...evt } })).status).toBe('processed');
    expect((await h.rc.handle({ event: { id: 'e1', ...evt } })).status).toBe('duplicate');
    let b = await h.bal('u');
    expect([b.planSeconds, b.planPreviews]).toEqual([150, 400]);
    expect(b.planResetsAt).toBe(new Date(end1).toISOString());
    await h.charge('u', 'seconds', 50, 'r1'); // 4 free + 46 plan
    h.clock.now = end1 + 1000;
    await h.rcEvent({ type: 'RENEWAL', app_user_id: 'u', product_id: PLUS_M, purchased_at_ms: end1, expiration_at_ms: addMonthsUtc(end1, 1), transaction_id: 's2', original_transaction_id: 's1' });
    b = await h.bal('u');
    expect(b.planSeconds).toBe(150); // the 104 left did not carry over
    // The same renewal delivered again under a new event id grants nothing more.
    await h.rcEvent({ type: 'RENEWAL', app_user_id: 'u', product_id: PLUS_M, purchased_at_ms: end1, expiration_at_ms: addMonthsUtc(end1, 1), transaction_id: 's2', original_transaction_id: 's1' });
    expect((await h.bal('u')).planSeconds).toBe(150);
    const grants = (await h.store.ledger.all('u')).filter((r) => r.kind === 'plan_grant');
    expect(grants).toHaveLength(2);
  });

  it('gives yearly Plus 150 seconds each month of the year', async () => {
    const h = harness({ now: T0 });
    await h.addUser('u');
    await h.rcEvent({ type: 'INITIAL_PURCHASE', app_user_id: 'u', product_id: PLUS_Y, purchased_at_ms: T0, expiration_at_ms: addMonthsUtc(T0, 12), transaction_id: 'y1' });
    await h.charge('u', 'seconds', 104, 'r'); // 4 free + 100 plan
    expect((await h.bal('u')).planSeconds).toBe(50);
    h.clock.now = addMonthsUtc(T0, 1) + 5;
    expect((await h.bal('u')).planSeconds).toBe(150);
    h.clock.now = addMonthsUtc(T0, 2) + 5;
    expect((await h.bal('u')).planSeconds).toBe(150);
    expect((await h.store.ledger.all('u')).filter((r) => r.kind === 'plan_grant')).toHaveLength(3);
  });

  it('credits packs once per store transaction; bought seconds never expire', async () => {
    const h = harness();
    await h.addUser('u');
    await h.rcEvent({ type: 'NON_RENEWING_PURCHASE', app_user_id: 'u', product_id: 'com.holyapps.studio.seconds.120', transaction_id: 'tx9' });
    await h.rcEvent({ type: 'NON_RENEWING_PURCHASE', app_user_id: 'u', product_id: 'com.holyapps.studio.seconds.120', transaction_id: 'tx9' });
    expect((await h.bal('u')).purchasedSeconds).toBe(120);
    h.clock.now += 400 * DAY;
    expect((await h.bal('u')).purchasedSeconds).toBe(120);
  });

  it('keeps a cancelled plan until it ends, then returns to Free', async () => {
    const h = harness({ now: T0 });
    await h.addUser('u');
    const end = addMonthsUtc(T0, 1);
    await h.rcEvent({ type: 'INITIAL_PURCHASE', app_user_id: 'u', product_id: PLUS_M, purchased_at_ms: T0, expiration_at_ms: end, transaction_id: 's1' });
    await h.rcEvent({ type: 'CANCELLATION', app_user_id: 'u', product_id: PLUS_M, cancel_reason: 'UNSUBSCRIBE', expiration_at_ms: end });
    let u = await h.user('u');
    expect([u.plan, u.willRenew]).toEqual(['plus', false]);
    expect((await h.bal('u')).planSeconds).toBe(150);
    h.clock.now = end + 1;
    await h.rcEvent({ type: 'EXPIRATION', app_user_id: 'u', product_id: PLUS_M, expiration_at_ms: end });
    u = await h.user('u');
    expect(u.plan).toBe('free');
    expect((await h.bal('u')).planSeconds).toBe(0);
  });

  it('ends plan seconds at once when the store refunds the plan, and takes back only what is left of a refunded pack', async () => {
    const h = harness({ now: T0 });
    await h.addUser('u');
    await h.rcEvent({ type: 'INITIAL_PURCHASE', app_user_id: 'u', product_id: PLUS_M, purchased_at_ms: T0, expiration_at_ms: addMonthsUtc(T0, 1), transaction_id: 's1' });
    await h.rcEvent({ type: 'NON_RENEWING_PURCHASE', app_user_id: 'u', product_id: 'com.holyapps.studio.seconds.40', transaction_id: 'pk' });
    await h.charge('u', 'seconds', 4 + 150 + 30, 'spend');
    await h.rcEvent({ type: 'CANCELLATION', app_user_id: 'u', product_id: 'com.holyapps.studio.seconds.40', transaction_id: 'pk', cancel_reason: 'CUSTOMER_SUPPORT' });
    expect((await h.bal('u')).purchasedSeconds).toBe(0);
    await h.rcEvent({ type: 'CANCELLATION', app_user_id: 'u', product_id: PLUS_M, cancel_reason: 'CUSTOMER_SUPPORT', expiration_at_ms: h.clock.now });
    expect((await h.user('u')).plan).toBe('free');
    const all = await h.store.ledger.all('u');
    const live = totals(all, h.clock.now);
    expect(lifetimeSum(all).seconds).toBe(live.free.seconds + live.plan.seconds + live.purchased.seconds);
  });

  it('upgrades Plus to Pro at once; downgrades wait for renewal', async () => {
    const h = harness({ now: T0 });
    await h.addUser('u');
    await h.rcEvent({ type: 'INITIAL_PURCHASE', app_user_id: 'u', product_id: PLUS_M, purchased_at_ms: T0, expiration_at_ms: addMonthsUtc(T0, 1), transaction_id: 's1' });
    h.clock.now += 3 * DAY;
    await h.rcEvent({ type: 'PRODUCT_CHANGE', app_user_id: 'u', product_id: PLUS_M, new_product_id: PRO_M, expiration_at_ms: addMonthsUtc(h.clock.now, 1) });
    const b = await h.bal('u');
    expect((await h.user('u')).plan).toBe('pro');
    expect(b.planSeconds).toBe(400);
    const r = await h.rcEvent({ type: 'PRODUCT_CHANGE', app_user_id: 'u', product_id: PRO_M, new_product_id: PLUS_M });
    expect(r.status).toBe('ignored');
    expect((await h.user('u')).plan).toBe('pro');
  });

  it('flags billing issues and ignores unknown users and test events', async () => {
    const h = harness();
    await h.addUser('u');
    await h.rcEvent({ type: 'BILLING_ISSUE', app_user_id: 'u', product_id: PLUS_M });
    expect((await h.user('u')).billingIssueAt).not.toBeNull();
    expect((await h.rcEvent({ type: 'NON_RENEWING_PURCHASE', app_user_id: 'ghost', product_id: 'com.holyapps.studio.seconds.40' })).status).toBe('ignored');
    expect((await h.rcEvent({ type: 'TEST', app_user_id: 'u' })).status).toBe('ignored');
  });

  it('moves a plan and what is left of it when RevenueCat transfers purchases', async () => {
    const h = harness({ now: T0 });
    await h.addUser('anon');
    await h.addUser('real');
    await h.rcEvent({ type: 'INITIAL_PURCHASE', app_user_id: 'anon', product_id: PLUS_M, purchased_at_ms: T0, expiration_at_ms: addMonthsUtc(T0, 1), transaction_id: 's1' });
    await h.charge('anon', 'seconds', 24, 'r'); // 4 free + 20 plan
    await h.rcEvent({ type: 'TRANSFER', transferred_from: ['anon'], transferred_to: ['real'] });
    expect((await h.user('real')).plan).toBe('plus');
    expect((await h.bal('real')).planSeconds).toBe(130);
    expect((await h.bal('anon')).planSeconds).toBe(0);
    expect((await h.user('anon')).plan).toBe('free');
  });
});
