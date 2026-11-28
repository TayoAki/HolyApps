import { afterAll, describe, expect, it } from 'vitest';
import type { MeResponse } from '../src/contract.js';
import { PRODUCTS } from '../src/contract.js';
import { nextRenewal, planForProduct } from '../src/credits/revenuecat.js';
import { cleanup, json, post, setup, signIn } from './helpers.js';

afterAll(cleanup);

const SECRET = 'whsec_test';
const hook = (t: ReturnType<typeof setup>, event: Record<string, unknown>, secret = SECRET) =>
  t.app.request('/v1/webhooks/revenuecat', { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: secret }, body: JSON.stringify({ api_version: '1.0', event }) });

const me = async (t: ReturnType<typeof setup>, headers: Record<string, string>) => json<MeResponse>(await t.app.request('/v1/me', { headers }));

describe('RevenueCat webhooks', () => {
  it('maps products to plans', () => {
    expect(planForProduct(PRODUCTS.plusAnnual)).toEqual({ plan: 'plus', period: 'annual' });
    expect(planForProduct(PRODUCTS.proMonthly)).toEqual({ plan: 'pro', period: 'monthly' });
    expect(planForProduct('com.other.thing')).toBeNull();
  });

  it('annual plans still renew credits monthly', () => {
    const from = Date.UTC(2026, 10, 28);
    expect(nextRenewal(from, Date.UTC(2027, 10, 28), 'annual')).toBe(Date.UTC(2026, 11, 28));
    expect(nextRenewal(from, Date.UTC(2026, 11, 28), 'monthly')).toBe(Date.UTC(2026, 11, 28));
  });

  it('needs the shared secret', async () => {
    const t = setup({ env: { REVENUECAT_WEBHOOK_SECRET: SECRET } });
    expect((await hook(t, { id: 'e1', type: 'TEST', app_user_id: 'x' }, 'wrong')).status).toBe(401);
    expect((await hook(t, { nope: 1 })).status).toBe(400);
  });

  it('grants Plus credits once even when RevenueCat retries the event', async () => {
    const t = setup({ env: { REVENUECAT_WEBHOOK_SECRET: SECRET } });
    const { headers, auth } = await signIn(t);
    const ev = { id: 'evt_1', type: 'INITIAL_PURCHASE', app_user_id: auth.user.id, product_id: PRODUCTS.plusMonthly, period_type: 'NORMAL', purchased_at_ms: Date.now(), expiration_at_ms: Date.now() + 30 * 86_400_000 };
    expect(await json(await hook(t, ev))).toEqual({ ok: true, status: 'processed' });
    expect(await json(await hook(t, ev))).toEqual({ ok: true, status: 'duplicate' });
    const m = await me(t, headers);
    expect(m.plan).toBe('plus');
    expect(m.credits.buckets.monthly).toBe(1500);
    expect(m.credits.balance).toBe(1650);
    expect(m.limits.parallelTasks).toBe(3);
    expect(m.subscription).toMatchObject({ plan: 'plus', period: 'monthly', willRenew: true, inTrial: false });
  });

  it('a yearly trial grants 300 trial credits; conversion resets to 1,500', async () => {
    const t = setup({ env: { REVENUECAT_WEBHOOK_SECRET: SECRET } });
    const { headers, auth } = await signIn(t);
    await hook(t, { id: 'e1', type: 'INITIAL_PURCHASE', app_user_id: auth.user.id, product_id: PRODUCTS.plusAnnual, period_type: 'TRIAL', expiration_at_ms: Date.now() + 7 * 86_400_000 });
    let m = await me(t, headers);
    expect(m.credits.buckets.monthly).toBe(300);
    expect(m.subscription.inTrial).toBe(true);
    expect(m.credits.monthlyGrant).toBe(300);
    await hook(t, { id: 'e2', type: 'RENEWAL', app_user_id: auth.user.id, product_id: PRODUCTS.plusAnnual, period_type: 'NORMAL', expiration_at_ms: Date.now() + 365 * 86_400_000 });
    m = await me(t, headers);
    expect(m.credits.buckets.monthly).toBe(1500);
    expect(m.subscription.inTrial).toBe(false);
  });

  it('renewal expires the unused monthly remainder but never packs', async () => {
    const t = setup({ env: { REVENUECAT_WEBHOOK_SECRET: SECRET } });
    const { headers, auth } = await signIn(t);
    const uid = auth.user.id;
    await hook(t, { id: 'a', type: 'INITIAL_PURCHASE', app_user_id: uid, product_id: PRODUCTS.proMonthly });
    await hook(t, { id: 'b', type: 'NON_RENEWING_PURCHASE', app_user_id: uid, product_id: PRODUCTS.credits600 });
    await hook(t, { id: 'b', type: 'NON_RENEWING_PURCHASE', app_user_id: uid, product_id: PRODUCTS.credits600 });
    let m = await me(t, headers);
    expect(m.credits.buckets).toMatchObject({ monthly: 4000, packs: 600, starter: 150 });
    await hook(t, { id: 'c', type: 'RENEWAL', app_user_id: uid, product_id: PRODUCTS.proMonthly });
    m = await me(t, headers);
    expect(m.credits.buckets).toMatchObject({ monthly: 4000, packs: 600 });
    const ledger = await json<{ items: { reason: string; delta: number }[] }>(await t.app.request('/v1/credits/ledger', { headers }));
    expect(ledger.items.filter((i) => i.reason === 'expire')).toEqual([expect.objectContaining({ delta: -4000 })]);
    expect(ledger.items.filter((i) => i.reason === 'pack')).toHaveLength(1);
  });

  it('cancellation keeps the plan until it expires; expiry goes back to Free and pauses schedules', async () => {
    const t = setup({ env: { REVENUECAT_WEBHOOK_SECRET: SECRET } });
    const { headers, auth } = await signIn(t);
    const uid = auth.user.id;
    await hook(t, { id: 'a', type: 'INITIAL_PURCHASE', app_user_id: uid, product_id: PRODUCTS.plusMonthly });
    t.deps.store.insertTask({ id: 'tsk_x', user_id: uid, title: 'Weekly', prompt: 'p', mode: 'auto', template_id: null, status: 'done', favourite: 0, archived: 0, schedule_id: null, current_run_id: null, headline: null, follow_ups_json: '[]', rating: null, rating_comment: null, replace_pref: null, output_language: 'en', created_at: Date.now(), updated_at: Date.now(), started_at: null, finished_at: null, last_event_at: null });
    t.deps.store.insertSchedule({ id: 'sch_x', user_id: uid, task_id: 'tsk_x', title: 'Weekly', rule_json: JSON.stringify({ freq: 'weekly', byDay: ['MO'], time: '08:30', tz: 'UTC' }), paused: 0, paused_reason: null, next_run_at: Date.now() + 1000, created_at: Date.now() });
    await hook(t, { id: 'b', type: 'CANCELLATION', app_user_id: uid, product_id: PRODUCTS.plusMonthly });
    let m = await me(t, headers);
    expect(m.plan).toBe('plus');
    expect(m.subscription.willRenew).toBe(false);
    await hook(t, { id: 'c', type: 'EXPIRATION', app_user_id: uid, product_id: PRODUCTS.plusMonthly });
    m = await me(t, headers);
    expect(m.plan).toBe('free');
    expect(m.credits.buckets.monthly).toBe(0);
    expect(m.credits.buckets.starter).toBe(150);
    expect(t.deps.store.getSchedule('sch_x')).toMatchObject({ paused: 1, paused_reason: 'plan' });
    // Resubscribing brings paused-by-plan schedules back
    await hook(t, { id: 'd', type: 'INITIAL_PURCHASE', app_user_id: uid, product_id: PRODUCTS.plusMonthly });
    expect(t.deps.store.getSchedule('sch_x')).toMatchObject({ paused: 0 });
  });

  it('finds users through RevenueCat aliases and ignores unknown users and products', async () => {
    const t = setup({ env: { REVENUECAT_WEBHOOK_SECRET: SECRET } });
    const { headers, auth } = await signIn(t);
    expect(await json(await hook(t, { id: 'x1', type: 'INITIAL_PURCHASE', app_user_id: '$RCAnonymousID:abc', product_id: PRODUCTS.plusMonthly }))).toMatchObject({ status: 'ignored' });
    expect(await json(await hook(t, { id: 'x2', type: 'INITIAL_PURCHASE', app_user_id: auth.user.id, product_id: 'com.other' }))).toMatchObject({ status: 'ignored' });
    await hook(t, { id: 'x3', type: 'INITIAL_PURCHASE', app_user_id: '$RCAnonymousID:abc', aliases: [auth.user.id], product_id: PRODUCTS.plusMonthly });
    expect((await me(t, headers)).plan).toBe('plus');
  });

  it('sandbox purchases (debug builds) run through the same webhook path', async () => {
    const t = setup();
    const { headers } = await signIn(t);
    const r = await json<{ granted: number; me: MeResponse }>(await post(t, '/v1/dev/purchase', headers, { productId: PRODUCTS.plusAnnual, trial: true }));
    expect(r.granted).toBe(300);
    expect(r.me.plan).toBe('plus');
    const pack = await json<{ granted: number }>(await post(t, '/v1/dev/purchase', headers, { productId: PRODUCTS.credits600 }));
    expect(pack.granted).toBe(600);
  });

  it('sandbox purchases are off in production and when webhooks are configured', async () => {
    const t = setup({ env: { REVENUECAT_WEBHOOK_SECRET: SECRET } });
    const { headers } = await signIn(t);
    expect((await post(t, '/v1/dev/purchase', headers, { productId: PRODUCTS.plusMonthly })).status).toBe(404);
  });
});
