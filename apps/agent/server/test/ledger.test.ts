import { describe, expect, it } from 'vitest';
import { Ledger, InsufficientCreditsError } from '../src/credits/ledger.js';
import { ceilingFor, creditsForUsd, estimate, baseCredits } from '../src/credits/estimate.js';
import { Store, type UserRow } from '../src/db/store.js';

function user(store: Store, id = 'usr_1', patch: Partial<UserRow> = {}): UserRow {
  const now = Date.now();
  const row: UserRow = {
    id, email: null, email_verified: 0, apple_sub: null, google_sub: null, has_email_login: 1, name: null, locale: 'en', timezone: 'UTC',
    work_type: null, work_role: null, plan: 'free', plan_product: null, plan_period: null, plan_expires_at: null, plan_will_renew: 0, plan_in_trial: 0,
    renews_at: null, first_task_done: 0, referral_code: `R${id}`, referred_by: null, pref_mode: 'auto', pref_auto_delete_days: null, pref_output_language: 'auto',
    created_at: now, updated_at: now, ...patch,
  };
  store.insertUser(row);
  return row;
}

const run = (id: string, userId = 'usr_1', free = 0) => ({ id, user_id: userId, task_id: `tsk_${id}`, free });

describe('ledger', () => {
  it('grants 150 starter credits once per account', () => {
    const store = Store.open(':memory:');
    const l = new Ledger(store);
    user(store);
    expect(l.grantStarter('usr_1')).toBe(true);
    expect(l.grantStarter('usr_1')).toBe(false);
    expect(l.balance('usr_1')).toBe(150);
    expect(l.buckets('usr_1').starter).toBe(150);
  });

  it('holds the high estimate on queue, charges actual on done and releases the rest', () => {
    const store = Store.open(':memory:');
    const l = new Ledger(store);
    user(store);
    l.grantStarter('usr_1');
    expect(l.hold(run('r1'), 45, 'Brief')).toBe(45);
    expect(l.balance('usr_1')).toBe(105);
    expect(l.held('usr_1')).toBe(45);
    expect(l.heldForRun('r1')).toBe(45);
    expect(l.settle(run('r1'), 31, 'Brief')).toBe(31);
    expect(l.balance('usr_1')).toBe(119);
    expect(l.held('usr_1')).toBe(0);
    expect(l.chargedForRun('r1')).toBe(31);
  });

  it('refuses a hold the balance cannot cover', () => {
    const store = Store.open(':memory:');
    const l = new Ledger(store);
    user(store);
    l.grantStarter('usr_1');
    expect(() => l.hold(run('r1'), 151, 'Big')).toThrow(InsufficientCreditsError);
    l.hold(run('r2'), 100, 'A');
    expect(() => l.hold(run('r3'), 60, 'B')).toThrow(InsufficientCreditsError);
    expect(l.balance('usr_1')).toBe(50);
  });

  it('settle is idempotent per run', () => {
    const store = Store.open(':memory:');
    const l = new Ledger(store);
    user(store);
    l.grantStarter('usr_1');
    l.hold(run('r1'), 20, 'X');
    l.settle(run('r1'), 12, 'X');
    l.settle(run('r1'), 12, 'X');
    l.settle(run('r1'), 99, 'X');
    expect(l.balance('usr_1')).toBe(138);
  });

  it('charges monthly credits first, then starter, referral and packs', () => {
    const store = Store.open(':memory:');
    const l = new Ledger(store);
    user(store);
    l.grant('usr_1', { amount: 10, bucket: 'monthly', kind: 'grant', title: 'Plus', idem: 'g1' });
    l.grant('usr_1', { amount: 600, bucket: 'packs', kind: 'pack', title: 'Pack', idem: 'p1' });
    l.grantStarter('usr_1');
    l.hold(run('r1'), 200, 'Deck');
    l.settle(run('r1'), 170, 'Deck');
    expect(l.buckets('usr_1')).toEqual({ monthly: 0, starter: 0, referral: 0, packs: 590 });
  });

  it('never charges more than the buckets hold', () => {
    const store = Store.open(':memory:');
    const l = new Ledger(store);
    user(store);
    l.grantStarter('usr_1');
    l.hold(run('r1'), 140, 'X');
    expect(l.settle(run('r1'), 400, 'X')).toBe(150);
    expect(l.balance('usr_1')).toBe(0);
  });

  it('a free first task holds nothing and leaves a +0 row', () => {
    const store = Store.open(':memory:');
    const l = new Ledger(store);
    user(store);
    l.grantStarter('usr_1');
    expect(l.hold(run('r1', 'usr_1', 1), 30, 'Free')).toBe(0);
    expect(l.settle(run('r1', 'usr_1', 1), 70, 'Free: Expenses')).toBe(0);
    expect(l.balance('usr_1')).toBe(150);
    const rows = store.ledgerForRun('r1');
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ kind: 'charge', delta: 0, title: 'Free: Expenses' });
  });

  it('refunds a failed run back to the buckets it came from, once', () => {
    const store = Store.open(':memory:');
    const l = new Ledger(store);
    user(store);
    l.grant('usr_1', { amount: 20, bucket: 'monthly', kind: 'grant', title: 'Plus', idem: 'g1' });
    l.grant('usr_1', { amount: 600, bucket: 'packs', kind: 'pack', title: 'Pack', idem: 'p1' });
    l.hold(run('r1'), 50, 'Brief');
    l.settle(run('r1'), 40, 'Brief');
    expect(l.buckets('usr_1')).toMatchObject({ monthly: 0, packs: 580 });
    expect(l.refund(run('r1'), 'all', 'Refund: Brief')).toBe(40);
    expect(l.buckets('usr_1')).toMatchObject({ monthly: 20, packs: 600 });
    expect(l.refund(run('r1'), 'all', 'Refund: Brief')).toBe(0);
    expect(l.balance('usr_1')).toBe(620);
    expect(l.refundedForRun('r1')).toBe(40);
  });

  it('refunds the share of a missing output (partial success)', () => {
    const store = Store.open(':memory:');
    const l = new Ledger(store);
    user(store);
    l.grantStarter('usr_1');
    l.hold(run('r1'), 30, 'X');
    l.settle(run('r1'), 20, 'X');
    expect(l.refund(run('r1'), 10, 'Partial refund: X')).toBe(10);
    expect(l.balance('usr_1')).toBe(140);
    expect(l.refund(run('r1'), 50, 'again')).toBe(10);
    expect(l.balance('usr_1')).toBe(150);
  });

  it('expires the monthly remainder', () => {
    const store = Store.open(':memory:');
    const l = new Ledger(store);
    user(store);
    l.grant('usr_1', { amount: 1500, bucket: 'monthly', kind: 'grant', title: 'Plus', idem: 'g1' });
    l.grant('usr_1', { amount: 600, bucket: 'packs', kind: 'pack', title: 'Pack', idem: 'p1' });
    l.hold(run('r1'), 300, 'X');
    l.settle(run('r1'), 290, 'X');
    expect(l.expireMonthly('usr_1', 'reset', 'e1')).toBe(1210);
    expect(l.expireMonthly('usr_1', 'reset', 'e1')).toBe(0);
    expect(l.buckets('usr_1')).toMatchObject({ monthly: 0, packs: 600 });
  });

  it('summarises credits with a low-balance flag at 15%', () => {
    const store = Store.open(':memory:');
    const l = new Ledger(store);
    const u = user(store, 'usr_1', { plan: 'plus' });
    l.grant('usr_1', { amount: 1500, bucket: 'monthly', kind: 'grant', title: 'Plus', idem: 'g1' });
    expect(l.summary(u)).toMatchObject({ balance: 1500, monthlyGrant: 1500, low: false, firstTaskFree: true });
    l.hold(run('r1'), 1280, 'X');
    expect(l.summary(u)).toMatchObject({ balance: 220, held: 1280, low: true });
  });
});

describe('estimate', () => {
  it('uses the credits-per-step table', () => {
    expect(baseCredits([{ kind: 'search', count: 2 }, { kind: 'read', count: 3, source: 'web' }, { kind: 'analyze', count: 1 }, { kind: 'write', count: 1 }, { kind: 'render', count: 1 }])).toBe(6 + 6 + 4 + 8 + 2);
    expect(baseCredits([{ kind: 'read', count: 3, source: 'file' }])).toBe(3);
    expect(baseCredits([{ kind: 'ask', count: 0 }])).toBe(0);
  });

  it('gives a deterministic range per mode', () => {
    const steps = [{ kind: 'read' as const, count: 3, source: 'file' as const }, { kind: 'analyze' as const, count: 1 }, { kind: 'render' as const, count: 1 }, { kind: 'write' as const, count: 0.4 }];
    const auto = estimate(steps, 'auto');
    expect(auto).toEqual(estimate(steps, 'auto'));
    expect(auto.creditsLow).toBeLessThan(auto.creditsHigh);
    const fast = estimate(steps, 'fast');
    const best = estimate(steps, 'best');
    expect(fast.creditsHigh).toBeLessThan(auto.creditsHigh);
    expect(best.creditsHigh).toBeGreaterThan(auto.creditsHigh);
    expect(auto.minutes).toBeGreaterThanOrEqual(1);
  });

  it('sets the budget ceiling at high × 1.2, or the free cap', () => {
    expect(ceilingFor({ creditsLow: 8, creditsHigh: 12, minutes: 1 }, false)).toBe(15);
    expect(ceilingFor({ creditsLow: 8, creditsHigh: 12, minutes: 1 }, true)).toBe(100);
  });

  it('converts model cost to credits at $0.002 each, rounding up', () => {
    expect(creditsForUsd(0, 0.002)).toBe(0);
    expect(creditsForUsd(0.002, 0.002)).toBe(1);
    expect(creditsForUsd(0.0021, 0.002)).toBe(2);
    expect(creditsForUsd(0.1, 0.002)).toBe(50);
  });
});
