import { Ledger } from '../src/billing/ledger.js';
import { RevenueCatHandler, type RcEvent } from '../src/billing/revenuecat.js';
import { silentLogger } from '../src/log.js';
import { SqliteStore } from '../src/store/sqlite.js';
import type { UserRow } from '../src/store/types.js';

export const ALLOWANCE = { freeSecondsPerDay: 4, freePreviewsPerDay: 8, welcomePreviews: 4 };
export const HOUR = 3600_000;
export const DAY = 24 * HOUR;

export function newUser(id: string, over: Partial<UserRow> = {}): UserRow {
  return {
    id,
    createdAt: 0,
    deviceId: null,
    tz: 'UTC',
    appleSub: null,
    googleSub: null,
    email: null,
    identityProvider: null,
    plan: 'free',
    productId: null,
    store: null,
    planAnchorAt: null,
    planExpiresAt: null,
    willRenew: false,
    billingIssueAt: null,
    rcOriginalTxn: null,
    holdUntil: null,
    holdReason: null,
    missCapOverride: null,
    missCapNote: null,
    missCapUntil: null,
    improveModel: false,
    firstKeptAt: null,
    mergedInto: null,
    deletedAt: null,
    deleteScheduledFor: null,
    photoRulesAt: null,
    photoRulesVersion: null,
    tokenVersion: 0,
    ...over,
  };
}

/** An in-memory store, a ledger and a clock you can move. */
export function harness(opts: { now?: number; refundMinValidityMs?: number; allowance?: typeof ALLOWANCE } = {}) {
  const store = new SqliteStore(':memory:');
  const ledger = new Ledger({ allowance: opts.allowance ?? ALLOWANCE, refundMinValidityMs: opts.refundMinValidityMs ?? 24 * HOUR });
  const clock = { now: opts.now ?? Date.parse('2026-11-28T12:00:00Z') };
  const rc = new RevenueCatHandler({ store, ledger, log: silentLogger, now: () => clock.now });
  const h = {
    store,
    ledger,
    clock,
    rc,
    async addUser(id: string, over: Partial<UserRow> = {}) {
      const u = newUser(id, { createdAt: clock.now, ...over });
      await store.users.insert(u);
      return u;
    },
    async user(id: string) {
      const u = await store.users.get(id);
      if (!u) throw new Error(`no user ${id}`);
      return u;
    },
    async settle(id: string) {
      const u = await h.user(id);
      await store.tx((tx) => ledger.settle(tx, u, clock.now));
    },
    /** Settles, then returns the balance by bucket. */
    async bal(id: string) {
      await h.settle(id);
      const u = await h.user(id);
      const live = await store.ledger.live(id, clock.now);
      return ledger.balance(live, u, clock.now, { left: 0, cap: 0 });
    },
    charge(id: string, unit: 'seconds' | 'previews', amount: number, ref: string) {
      return store.tx(async (tx) => {
        await ledger.settle(tx, (await tx.users.get(id))!, clock.now);
        return ledger.charge(tx, { userId: id, unit, amount, groupKey: `charge:${ref}`, refType: 'test', refId: ref, label: ref, now: clock.now });
      });
    },
    refund(id: string, unit: 'seconds' | 'previews', ref: string, idem: string, amount?: number) {
      return store.tx((tx) =>
        ledger.refund(tx, { userId: id, refType: 'test', refId: ref, unit, idemKey: idem, label: 'Refund', now: clock.now, ...(amount !== undefined ? { amount } : {}) }),
      );
    },
    rcEvent(e: Partial<RcEvent> & { type: string }) {
      return rc.handle({ api_version: '1.0', event: { id: `evt_${Math.random().toString(36).slice(2)}`, ...e } as RcEvent });
    },
  };
  return h;
}
