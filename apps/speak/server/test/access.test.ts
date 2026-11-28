import { describe, expect, it, vi } from 'vitest';
import { SlidingWindowLimiter } from '../src/access/limits.js';
import { UsageLedger } from '../src/access/usage.js';
import { EntitlementChecker, EntitlementUnavailableError, isEntitlementActive } from '../src/access/revenuecat.js';
import { silentLogger } from '../src/log.js';

const NOW = Date.parse('2026-11-28T12:00:00Z');

describe('RevenueCat entitlement', () => {
  it('reads active, expired, lifetime and grace-period entitlements', () => {
    expect(isEntitlementActive(undefined, NOW)).toBe(false);
    expect(isEntitlementActive({ expires_date: null }, NOW)).toBe(true);
    expect(isEntitlementActive({ expires_date: '2026-12-01T00:00:00Z' }, NOW)).toBe(true);
    expect(isEntitlementActive({ expires_date: '2026-11-01T00:00:00Z' }, NOW)).toBe(false);
    expect(isEntitlementActive({ expires_date: '2026-11-01T00:00:00Z', grace_period_expires_date: '2026-11-30T00:00:00Z' }, NOW)).toBe(true);
  });

  const body = (expires: string | null) => JSON.stringify({ subscriber: { entitlements: { premium: { expires_date: expires } } } });

  it('calls the subscribers endpoint with the secret key and caches active users for 10 minutes', async () => {
    let now = NOW;
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(body('2027-01-01T00:00:00Z'), { status: 200 }));
    const checker = new EntitlementChecker({ secretKey: 'sk_test', entitlementId: 'premium', log: silentLogger, fetch: fetchMock, now: () => now });
    expect(await checker.isEntitled('$RCAnonymousID:abc')).toBe(true);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe('https://api.revenuecat.com/v1/subscribers/%24RCAnonymousID%3Aabc');
    expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer sk_test');
    now += 9 * 60_000;
    await checker.isEntitled('$RCAnonymousID:abc');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    now += 2 * 60_000;
    await checker.isEntitled('$RCAnonymousID:abc');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('re-checks inactive users quickly so a new subscriber is not locked out', async () => {
    let now = NOW;
    const responses = [body('2026-01-01T00:00:00Z'), body('2027-01-01T00:00:00Z')];
    const fetchMock = vi.fn<typeof fetch>(async () => new Response(responses.shift()!, { status: 200 }));
    const checker = new EntitlementChecker({ secretKey: 'k', entitlementId: 'premium', log: silentLogger, fetch: fetchMock, now: () => now });
    expect(await checker.isEntitled('u')).toBe(false);
    now += 61_000;
    expect(await checker.isEntitled('u')).toBe(true);
  });

  it('uses a stale answer during an outage, and fails without one', async () => {
    let now = NOW;
    let up = true;
    const fetchMock = vi.fn<typeof fetch>(async () => (up ? new Response(body(null), { status: 200 }) : new Response('down', { status: 503 })));
    const checker = new EntitlementChecker({ secretKey: 'k', entitlementId: 'premium', log: silentLogger, fetch: fetchMock, now: () => now });
    expect(await checker.isEntitled('u')).toBe(true);
    up = false;
    now += 30 * 60_000;
    expect(await checker.isEntitled('u')).toBe(true);
    await expect(checker.isEntitled('someone-else')).rejects.toBeInstanceOf(EntitlementUnavailableError);
  });
});

describe('limits', () => {
  it('sliding window limiter', () => {
    let now = NOW;
    const limiter = new SlidingWindowLimiter(() => now);
    expect(limiter.take('chat:u', 2, 60_000).ok).toBe(true);
    expect(limiter.take('chat:u', 2, 60_000).ok).toBe(true);
    const blocked = limiter.take('chat:u', 2, 60_000);
    expect(blocked).toMatchObject({ ok: false });
    expect(limiter.take('chat:other', 2, 60_000).ok).toBe(true);
    now += 60_001;
    expect(limiter.take('chat:u', 2, 60_000).ok).toBe(true);
    limiter.close();
  });

});

describe('usage ledger', () => {
  it('counts live seconds per UTC day and resets the next day', () => {
    let t = Date.parse('2026-11-28T10:00:00Z');
    const u = new UsageLedger(() => t);
    u.addLive('a', 100);
    u.addLive('a', 50);
    expect(u.liveSec('a')).toBe(150);
    expect(u.liveSec('b')).toBe(0);
    t = Date.parse('2026-11-29T00:00:01Z');
    expect(u.liveSec('a')).toBe(0);
  });

  it('burns the trial only after a learner turn', () => {
    const u = new UsageLedger();
    u.startTrial('a', 's1');
    expect(u.trialUsed('a')).toBe(false);
    u.trialTurn('a', 'other');
    expect(u.trialUsed('a')).toBe(false);
    u.trialTurn('a', 's1');
    expect(u.trialUsed('a')).toBe(true);
    u.deleteUser('a');
    expect(u.trialUsed('a')).toBe(false);
  });
});
