import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { SAMPLE, SAMPLES_DIR } from '../src/gen/mock.js';
import type { Me, PreviewEvent, RenderStatus } from '../src/contract.js';
import { cleanupAll, setup } from './helpers.js';

afterAll(cleanupAll);

const sandbox = (t: ReturnType<typeof setup> extends Promise<infer X> ? X : never, token: string, productId: string, action?: string) =>
  t.call('POST', '/v1/dev/sandbox-purchase', token, { productId, ...(action ? { action } : {}) });

describe('health and auth', () => {
  it('serves health and refuses /v1 without a valid token', async () => {
    const t = await setup();
    expect((await t.call('GET', '/health')).json).toMatchObject({ ok: true, provider: 'mock' });
    expect((await t.call('GET', '/v1/me')).status).toBe(401);
    expect((await t.call('GET', '/v1/me', 'v1.usr_aaaaaaaaaaaaaaaaaaaaa.0.' + 'x'.repeat(43))).status).toBe(401);
  });

  it('creates one anonymous account per phone with the free allowance and welcome previews', async () => {
    const t = await setup();
    const a = await t.anon('device-0001', 'America/New_York');
    expect(a.isNew).toBe(true);
    const again = await t.anon('device-0001');
    expect(again.userId).toBe(a.userId);
    expect(again.isNew).toBe(false);
    const me = (await t.call<Me>('GET', '/v1/me', a.token)).json;
    expect(me.plan).toBe('free');
    expect(me.balance).toMatchObject({ seconds: 4, freeSecondsToday: 4, previews: 12, previewsToday: 12, missRefundsLeft: 1 });
    expect(me.limits).toMatchObject({ maxDurationS: 4, tiers: ['draft', 'standard'], watermark: true });
    expect(me.catalog.plans.map((p) => [p.id, p.secondsPerMonth])).toEqual([
      ['plus', 150],
      ['pro', 400],
    ]);
    expect((await t.call('POST', '/v1/auth/anonymous', undefined, { deviceId: 'x' })).status).toBe(400);
  });
});

describe('quote (CRE-06)', () => {
  it('prices in whole seconds, says which buckets pay, and locks what the plan does not include', async () => {
    const t = await setup();
    const { token } = await t.anon();
    const q = await t.call('POST', '/v1/quote', token, { kind: 'render', tier: 'standard', durationS: 4, aspect: '9:16', audio: true });
    expect(q.json).toMatchObject({ seconds: 4, enough: true, uses: { free: 4, plan: 0, purchased: 0 }, balanceAfter: 0, rate: 1 });
    const draft = await t.call('POST', '/v1/quote', token, { kind: 'render', tier: 'draft', durationS: 4, aspect: '9:16' });
    expect(draft.json.seconds).toBe(2);
    const best = await t.call('POST', '/v1/quote', token, { kind: 'render', tier: 'best', durationS: 6, aspect: '9:16' });
    expect(best.json).toMatchObject({ seconds: 18, enough: false, shortBy: 14, locked: { reason: 'tier' } });
    const long = await t.call('POST', '/v1/quote', token, { kind: 'render', tier: 'standard', durationS: 6, aspect: '9:16' });
    expect(long.json.locked).toMatchObject({ reason: 'duration' });
    expect((await t.call('POST', '/v1/quote', token, { kind: 'previews', aspect: '1:1' })).json.previews).toBe(4);
    expect((await t.call('POST', '/v1/quote', token, { kind: 'render', durationS: 5, aspect: '9:16' })).status).toBe(400);
    expect((await t.call('POST', '/v1/quote', token, { kind: 'render', aspect: '2:1' })).status).toBe(400);
  });
});

describe('previews (PRV-01, PRV-02)', () => {
  it('streams a plan, four tiles and the count left; the first set is on us', async () => {
    const t = await setup();
    const { token } = await t.anon();
    const set = await t.previews(token, { prompt: 'my dog as a chef flipping pancakes', mode: 'video', aspect: '9:16' });
    expect(set.contentType).toContain('text/event-stream');
    const types = set.events.map((e) => e.type);
    expect(types[0]).toBe('plan');
    expect(types.filter((x) => x === 'tile')).toHaveLength(4);
    expect(set.events.at(-1)).toMatchObject({ type: 'done', previewsLeftToday: 8 });
    const plan = set.events[0] as Extract<PreviewEvent, { type: 'plan' }>;
    expect(plan.framePrompts).toHaveLength(4);
    expect(new Set(plan.framePrompts).size).toBe(4);
    const tile = set.events.find((e) => e.type === 'tile') as Extract<PreviewEvent, { type: 'tile' }>;
    expect(tile.w / tile.h).toBeCloseTo(9 / 16, 1);
    const img = await t.app.request(tile.url.replace('http://test.local', ''));
    expect(img.status).toBe(200);
    expect(img.headers.get('content-type')).toBe('image/jpeg');
    // The URL is signed: tampering fails.
    expect((await t.app.request(tile.url.replace('http://test.local', '').replace(/s=[^&]+/, 's=bad'))).status).toBe(403);
  });

  it('runs out after the daily previews and charges nothing for a refused set', async () => {
    const t = await setup();
    const { token } = await t.anon();
    for (const left of [8, 4, 0]) {
      const set = await t.previews(token, { prompt: 'a cat surfing', mode: 'image', aspect: '1:1' });
      expect(set.events.at(-1)).toMatchObject({ type: 'done', previewsLeftToday: left });
    }
    const out = await t.previews(token, { prompt: 'a cat surfing', mode: 'image', aspect: '1:1' });
    expect(out.events).toEqual([{ type: 'error', code: 'not_enough', message: expect.stringContaining('out of previews') }]);
  });

  it('refunds a tile that fails twice, and declines a disallowed prompt before spending', async () => {
    const t = await setup();
    const { token } = await t.anon();
    const set = await t.previews(token, { prompt: 'a lighthouse at dusk [fail-tile]', mode: 'video', aspect: '9:16' });
    const failed = set.events.filter((e) => e.type === 'tile_failed');
    expect(failed).toHaveLength(1);
    expect(failed[0]).toMatchObject({ index: 1, refunded: 1 });
    expect(set.events.at(-1)).toMatchObject({ previewsLeftToday: 9 });
    const no = await t.previews(token, { prompt: 'a naked person on a beach', mode: 'image', aspect: '9:16' });
    expect(no.events[0]).toMatchObject({ type: 'error', code: 'declined' });
    expect((await t.call<Me>('GET', '/v1/me', token)).json.balance.previewsToday).toBe(9);
  });

  it('re-rolls one tile, makes more like the chosen one, and keeps every version', async () => {
    const t = await setup();
    const { token } = await t.anon();
    const set = await t.previews(token, { prompt: 'a red fox in snow', mode: 'video', aspect: '4:5' });
    const plan = set.events[0] as Extract<PreviewEvent, { type: 'plan' }>;
    const rr = await t.call('POST', `/v1/previews/${plan.previewIds[2]}/reroll`, token, { prompt: 'a red fox jumping into snow, close-up' });
    expect(rr.status).toBe(200);
    expect(rr.json).toMatchObject({ index: 2, version: 2, previewsLeftToday: 7 });
    const more = await t.call('POST', `/v1/previews/${plan.previewIds[0]}/more`, token);
    expect(more.json.tiles).toHaveLength(3);
    expect(more.json.tiles.map((x: { index: number }) => x.index)).toEqual([1, 2, 3]);
    expect(more.json.previewsLeftToday).toBe(4);
    const idea = await t.call('GET', `/v1/ideas/${plan.ideaId}`, token);
    expect(idea.json.slots).toHaveLength(4);
    expect(idea.json.history).toHaveLength(8);
    expect(idea.json.slots.find((s: { index: number }) => s.index === 0).version).toBe(1);
    expect((await t.call('POST', '/v1/previews/prv_nope0000000000000000/reroll', token, {})).status).toBe(404);
  });
});

describe('the wedge: preview, price, preflight, render, keep or refund', () => {
  it('renders the chosen still for exactly the quoted seconds, then refunds a miss in one tap', async () => {
    const t = await setup();
    const { token } = await t.anon();
    const { render, final, preflight } = await t.clip(token);
    expect(preflight.json).toMatchObject({ decision: 'allow', model: { id: 'x-ai/grok-imagine-video-1.5-lite' } });
    expect(render.status).toBe(201);
    expect(render.json).toMatchObject({ status: 'queued', chargedSeconds: 4, balance: { seconds: 0 } });
    const f = final as RenderStatus;
    expect(f.status).toBe('ready');
    expect(f).toMatchObject({ chargedSeconds: 4, chargedFrom: { free: 4, plan: 0, purchased: 0 }, watermarkedExport: true, miss: { allowed: true, refundsLeft: 1 } });
    expect(f.videoUrl && f.exportUrl && f.posterUrl && f.stillUrl).toBeTruthy();
    const vid = await t.app.request(f.videoUrl!.replace('http://test.local', ''), { headers: { range: 'bytes=0-9' } });
    expect(vid.status).toBe(206);
    expect(vid.headers.get('content-range')).toMatch(/^bytes 0-9\/\d+$/);

    const miss = await t.call('POST', `/v1/renders/${f.id}/miss`, token, { reason: 'not_like_preview' });
    expect(miss.json).toMatchObject({ refundedSeconds: 4, missRefundsLeft: 0, balance: { seconds: 4 } });
    expect((await t.call('POST', `/v1/renders/${f.id}/miss`, token, { reason: 'other' })).status).toBe(409);
    const after = (await t.call<RenderStatus>('GET', `/v1/renders/${f.id}`, token)).json;
    expect(after).toMatchObject({ status: 'refunded', refund: { seconds: 4, kind: 'miss' }, watermarkedExport: true });
    const ledger = (await t.call('GET', '/v1/ledger', token)).json.entries;
    expect(ledger[0]).toMatchObject({ kind: 'refund', seconds: 4, label: 'Refund · Not like the preview' });
    expect(ledger[1]).toMatchObject({ kind: 'charge', seconds: -4 });
  });

  it('closes the miss refund once the clip is saved, and caps Free at one a week', async () => {
    const t = await setup();
    const { token } = await t.anon();
    await sandbox(t, token, 'com.holyapps.studio.seconds.40');
    const one = (await t.clip(token)).final as RenderStatus;
    const keep = await t.call('POST', `/v1/renders/${one.id}/keep`, token, { action: 'save' });
    expect(keep.json).toEqual({ ok: true, firstKeep: true });
    const s1 = (await t.call<RenderStatus>('GET', `/v1/renders/${one.id}`, token)).json;
    expect(s1.miss).toMatchObject({ allowed: false, reason: expect.stringContaining('you saved or shared') });
    expect((await t.call('POST', `/v1/renders/${one.id}/miss`, token, { reason: 'bad_quality' })).status).toBe(409);
    expect((await t.call<Me>('GET', '/v1/me', token)).json.firstKeptAt).toBeTruthy();

    const two = (await t.clip(token, { prompt: 'a sailboat at sunset' })).final as RenderStatus;
    expect((await t.call('POST', `/v1/renders/${two.id}/miss`, token, { reason: 'weird_motion' })).status).toBe(200);
    const three = (await t.clip(token, { prompt: 'a dragon kite' })).final as RenderStatus;
    expect(three.miss.allowed).toBe(false);
    const res = await t.call('POST', `/v1/renders/${three.id}/miss`, token, { reason: 'weird_motion' });
    expect(res.status).toBe(409);
    expect(res.json.error.message).toMatch(/reset on/);
  });

  it('refunds a failed render automatically and offers one free retry', async () => {
    const t = await setup();
    const { token } = await t.anon();
    const { final } = await t.clip(token, { prompt: 'a city in the rain', motion: 'rain falls on the street [fail]' });
    const f = final as RenderStatus;
    expect(f).toMatchObject({ status: 'failed', refund: { seconds: 4, kind: 'failure' }, error: { code: 'failed', message: 'The video service timed out.' }, retryAvailable: true });
    expect((await t.call<Me>('GET', '/v1/me', token)).json.balance.seconds).toBe(4);
    const ledger = (await t.call('GET', '/v1/ledger', token)).json.entries;
    expect(ledger[0]).toMatchObject({ kind: 'refund', seconds: 4, label: 'Refund · the video service timed out' });
    const retry = await t.call('POST', `/v1/renders/${f.id}/retry`, token);
    expect(retry.status).toBe(201);
    expect(retry.json.chargedSeconds).toBe(0);
    const r2 = await t.deps.worker.settle(retry.json.renderId);
    expect(r2.retryOf).toBe(f.id);
    expect((await t.call('POST', `/v1/renders/${f.id}/retry`, token)).status).toBe(409);
    expect((await t.call<RenderStatus>('GET', `/v1/renders/${f.id}`, token)).json.retryAvailable).toBe(false);
    // The retry was free, so there is nothing to refund on it.
    expect((await t.call<Me>('GET', '/v1/me', token)).json.balance.seconds).toBe(4);
  });

  it('refunds when the video service declines, and says so', async () => {
    const t = await setup();
    const { token } = await t.anon();
    const f = (await t.clip(token, { prompt: 'a knight on a horse', motion: 'the horse rears up [decline]' })).final as RenderStatus;
    expect(f).toMatchObject({ status: 'failed', error: { code: 'declined' }, refund: { seconds: 4 } });
  });

  it('declines in preflight with the reason, two suggestions and no charge; repeated declines pause creating', async () => {
    const t = await setup();
    const { token } = await t.anon();
    const q = await t.call('POST', '/v1/quote', token, { kind: 'render', tier: 'standard', durationS: 4, aspect: '9:16' });
    const pf = await t.call('POST', '/v1/preflight', token, { quoteId: q.json.quoteId, prompt: 'Taylor Swift dancing on a stage', referenceAssetIds: [], mode: 'video' });
    expect(pf.json.decision).toBe('decline');
    expect(pf.json.reasons[0]).toMatchObject({ code: 'public_figure', message: "We don't make videos of real public figures." });
    expect(pf.json.suggestions).toEqual([
      { label: 'Remove the name', prompt: 'a person dancing on a stage' },
      { label: 'Use a made-up character', prompt: 'an original cartoon character dancing on a stage' },
    ]);
    const r = await t.call('POST', '/v1/renders', token, { quoteId: q.json.quoteId, prompt: 'Taylor Swift dancing on a stage', tier: 'standard', durationS: 4, aspect: '9:16', audio: false });
    expect(r.status).toBe(422);
    expect(r.json.error.message).toContain('No seconds used');
    for (let i = 0; i < 4; i++) {
      const qq = await t.call('POST', '/v1/quote', token, { kind: 'render', tier: 'standard', durationS: 4, aspect: '9:16' });
      await t.call('POST', '/v1/preflight', token, { quoteId: qq.json.quoteId, prompt: 'explicit nude scene', referenceAssetIds: [], mode: 'video' });
    }
    const me = (await t.call<Me>('GET', '/v1/me', token)).json;
    expect(me.hold?.reason).toMatch(/paused for 10 minutes/);
    expect(me.balance.seconds).toBe(4); // a hold never removes seconds
    const blocked = await t.call('POST', '/v1/previews', token, { prompt: 'a cat', mode: 'image', aspect: '1:1' });
    expect(blocked.status).toBe(423);
    expect(blocked.json.error).toMatchObject({ code: 'on_hold', holdUntil: expect.any(String) });
    expect(blocked.json.error.message).toMatch(/Your seconds are safe/);
  });

  it('rejects a render whose settings differ from the quote, an expired quote, and a reused one', async () => {
    const t = await setup();
    const { token } = await t.anon();
    const q = await t.call('POST', '/v1/quote', token, { kind: 'render', tier: 'standard', durationS: 4, aspect: '9:16' });
    const body = { quoteId: q.json.quoteId, prompt: 'a cat', tier: 'standard', durationS: 4, aspect: '1:1', audio: false };
    expect((await t.call('POST', '/v1/renders', token, body)).json.error.code).toBe('quote_mismatch');
    const ok = await t.call('POST', '/v1/renders', token, { ...body, aspect: '9:16' });
    expect(ok.status).toBe(201);
    expect((await t.call('POST', '/v1/renders', token, { ...body, aspect: '9:16' })).status).toBe(409);
    expect((await t.call('POST', '/v1/renders', token, { prompt: 'x' })).status).toBe(400);
  });

  it('gates Best and long clips by plan, and charges Best three seconds per second', async () => {
    const t = await setup();
    const { token } = await t.anon();
    const q = await t.call('POST', '/v1/quote', token, { kind: 'render', tier: 'best', durationS: 4, aspect: '9:16' });
    const r = await t.call('POST', '/v1/renders', token, { quoteId: q.json.quoteId, prompt: 'a cat', tier: 'best', durationS: 4, aspect: '9:16', audio: false });
    expect(r.status).toBe(403);
    expect(r.json.error.code).toBe('locked');
    await sandbox(t, token, 'com.holyapps.studio.pro.monthly');
    const f = (await t.clip(token, { tier: 'best', durationS: 6 })).final as RenderStatus;
    expect(f).toMatchObject({ status: 'ready', chargedSeconds: 18, model: 'google/veo-3.1-fast', watermarkedExport: false });
    const sq = await t.call('POST', '/v1/quote', token, { kind: 'render', tier: 'best', durationS: 6, aspect: '1:1' });
    const pf = await t.call('POST', '/v1/preflight', token, { quoteId: sq.json.quoteId, prompt: 'a cat', referenceAssetIds: [], mode: 'video' });
    expect(pf.json.model.id).toBe('bytedance/seedance-2.0');
  });

  it('says when the balance is short, with the exact shortfall', async () => {
    const t = await setup();
    const { token } = await t.anon();
    await t.clip(token); // spends the 4 free seconds
    const q = await t.call('POST', '/v1/quote', token, { kind: 'render', tier: 'standard', durationS: 4, aspect: '9:16' });
    expect(q.json).toMatchObject({ enough: false, shortBy: 4 });
    const r = await t.call('POST', '/v1/renders', token, { quoteId: q.json.quoteId, prompt: 'a cat', tier: 'standard', durationS: 4, aspect: '9:16', audio: false });
    expect(r.status).toBe(402);
    expect(r.json.error).toMatchObject({ code: 'not_enough', shortBy: { seconds: 4 }, message: 'You need 4 more seconds for this clip.' });
  });

  it('makes another take, or a Draft in Standard, from the same still with the image-to-video model', async () => {
    const t = await setup();
    const { token } = await t.anon();
    await sandbox(t, token, 'com.holyapps.studio.seconds.40');
    const draft = (await t.clip(token, { tier: 'draft' })).final as RenderStatus;
    expect(draft).toMatchObject({ status: 'ready', tier: 'draft', chargedSeconds: 2, model: 'x-ai/grok-imagine-video-1.5-lite' });
    const q = await t.call('POST', '/v1/quote', token, { kind: 'render', tier: 'standard', durationS: 4, aspect: '9:16', audio: false });
    const pf = await t.call('POST', '/v1/preflight', token, { quoteId: q.json.quoteId, prompt: draft.prompt, motionPrompt: draft.motionPrompt, referenceAssetIds: [], parentRenderId: draft.id, mode: 'video' });
    expect(pf.json.model.id).toBe('x-ai/grok-imagine-video-1.5-lite');
    expect(pf.json.promptSent).toBe(draft.motionPrompt);
    const r = await t.call('POST', '/v1/renders', token, { quoteId: q.json.quoteId, parentRenderId: draft.id, ideaId: draft.ideaId, prompt: draft.prompt, motionPrompt: draft.motionPrompt, tier: 'standard', durationS: 4, aspect: '9:16', audio: false });
    const std = await t.deps.worker.settle(r.json.renderId);
    const parent = await t.deps.ctx.store.renders.get(draft.id);
    expect(std).toMatchObject({ status: 'ready', model: 'x-ai/grok-imagine-video-1.5-lite', stillAssetId: parent!.stillAssetId, parentRenderId: draft.id });
  });

  it('cancels a queued render with a full refund', async () => {
    const t = await setup({ MOCK_DELAY_SCALE: '1' });
    const { token } = await t.anon();
    const q = await t.call('POST', '/v1/quote', token, { kind: 'render', tier: 'standard', durationS: 4, aspect: '9:16' });
    const r = await t.call('POST', '/v1/renders', token, { quoteId: q.json.quoteId, prompt: 'a cat', tier: 'standard', durationS: 4, aspect: '9:16', audio: false });
    const c = await t.call('POST', `/v1/renders/${r.json.renderId}/cancel`, token);
    expect(c.json).toMatchObject({ status: 'cancelled', refund: { seconds: 4, kind: 'cancel' } });
    await new Promise((res) => setTimeout(res, 600));
    expect((await t.call<RenderStatus>('GET', `/v1/renders/${r.json.renderId}`, token)).json.status).toBe('cancelled');
    expect((await t.call<Me>('GET', '/v1/me', token)).json.balance.seconds).toBe(4);
    t.deps.worker.stop();
  });

  it('pushes "Your clip is ready" to registered devices', async () => {
    const t = await setup();
    const { token } = await t.anon();
    await t.call('POST', '/v1/devices', token, { expoPushToken: 'ExponentPushToken[abc123]' });
    const f = (await t.clip(token)).final as RenderStatus;
    expect(t.pushes).toHaveLength(1);
    expect(t.pushes[0]!.msg).toMatchObject({ title: 'Your clip is ready', body: 'my dog as a chef flipping pancakes', data: { url: `/render/${f.id}` } });
  });
});

describe('plans and purchases', () => {
  it('grants Plus through the sandbox purchase path and the RevenueCat webhook, idempotently', async () => {
    const t = await setup();
    const { token, userId } = await t.anon();
    const p = await sandbox(t, token, 'com.holyapps.studio.plus.monthly');
    expect(p.json.me).toMatchObject({ plan: 'plus', willRenew: true, balance: { planSeconds: 150, seconds: 154, planPreviews: 400 }, limits: { maxDurationS: 10, watermark: false } });
    expect((await t.call('POST', '/v1/webhooks/revenuecat', undefined, { event: { id: 'e1', type: 'TEST' } })).status).toBe(401);
    expect((await t.call('POST', '/v1/webhooks/revenuecat', undefined, { event: { id: 'e1', type: 'TEST' } }, { authorization: 'nope' })).status).toBe(401);
    const event = { api_version: '1.0', event: { id: 'evt-pack-1', type: 'NON_RENEWING_PURCHASE', app_user_id: userId, product_id: 'com.holyapps.studio.seconds.120', transaction_id: 'txn-77' } };
    const w1 = await t.call('POST', '/v1/webhooks/revenuecat', undefined, event, { authorization: 'Bearer rc_hook_secret' });
    expect(w1.json.status).toBe('processed');
    const w2 = await t.call('POST', '/v1/webhooks/revenuecat', undefined, event, { authorization: 'rc_hook_secret' });
    expect(w2.json.status).toBe('duplicate');
    const me = (await t.call<Me>('GET', '/v1/me', token)).json;
    expect(me.balance.purchasedSeconds).toBe(120);
    const cancel = await sandbox(t, token, 'com.holyapps.studio.plus.monthly', 'cancel');
    expect(cancel.json.me).toMatchObject({ plan: 'plus', willRenew: false });
    const ledger = (await t.call('GET', '/v1/ledger', token)).json.entries;
    expect(ledger.map((e: { kind: string }) => e.kind)).toEqual(expect.arrayContaining(['purchase', 'plan_grant']));
  });

  it('lets Plus make a 10-second clip with a clean export', async () => {
    const t = await setup();
    const { token } = await t.anon();
    await sandbox(t, token, 'com.holyapps.studio.plus.annual');
    const f = (await t.clip(token, { durationS: 10, aspect: '16:9' })).final as RenderStatus;
    expect(f).toMatchObject({ status: 'ready', chargedSeconds: 10, chargedFrom: { free: 4, plan: 6, purchased: 0 }, watermarkedExport: false, durationS: 10 });
    const entries = (await t.call('GET', '/v1/ledger', token)).json.entries;
    const charge = entries.find((e: { kind: string; seconds: number }) => e.kind === 'charge' && e.seconds === -10);
    expect(charge.parts).toEqual([
      { bucket: 'free', seconds: -4, previews: 0 },
      { bucket: 'plan', seconds: -6, previews: 0 },
    ]);
  });

  it('kicks a render when OpenRouter calls back, and checks the signature', async () => {
    const t = await setup();
    const body = JSON.stringify({ type: 'video.generation.completed', data: { id: 'job-x', status: 'completed' } });
    const ts = Math.floor(Date.now() / 1000);
    const sig = createHmac('sha256', 'or_hook_secret').update(`${ts},${body}`).digest('hex');
    expect((await t.call('POST', '/v1/webhooks/openrouter', undefined, body, { 'x-openrouter-signature': `t=${ts},v1=${'0'.repeat(64)}` })).status).toBe(401);
    expect((await t.call('POST', '/v1/webhooks/openrouter', undefined, body, { 'x-openrouter-signature': `t=${ts - 1000},v1=${sig}` })).status).toBe(401);
    expect((await t.call('POST', '/v1/webhooks/openrouter', undefined, body, { 'x-openrouter-signature': `t=${ts},v1=${sig}` })).status).toBe(204);
  });
});

describe('uploads, animate a photo and reroute (CRE-04, SAFE-01, PRV-04)', () => {
  it('uploads a photo by signed PUT, records consent, and reroutes a real-face photo away from Seedance', async () => {
    const t = await setup();
    const { token } = await t.anon();
    const consent = await t.call('POST', '/v1/consents', token, { kind: 'photo_rules', version: '2026-11-28' });
    expect(consent.json.acceptedAt).toBeTruthy();
    expect((await t.call<Me>('GET', '/v1/me', token)).json.consents.photoRules).toBeTruthy();
    const bytes = readFileSync(`${SAMPLES_DIR}${SAMPLE.dogGemini}`);
    const up = await t.call('POST', '/v1/uploads', token, { contentType: 'image/jpeg', bytes: bytes.length });
    const putPath = up.json.putUrl.replace('http://test.local', '');
    expect((await t.app.request(putPath.replace(/s=[^&]+/, 's=bad'), { method: 'PUT', body: bytes })).status).toBe(403);
    expect((await t.app.request(putPath, { method: 'PUT', body: bytes })).status).toBe(200);
    const done = await t.call('POST', `/v1/uploads/${up.json.assetId}/complete`, token);
    expect(done.json).toMatchObject({ assetId: up.json.assetId, w: 768, h: 1376 });

    await sandbox(t, token, 'com.holyapps.studio.pro.monthly');
    const q = await t.call('POST', '/v1/quote', token, { kind: 'render', tier: 'best', durationS: 4, aspect: '1:1' });
    const pf = await t.call('POST', '/v1/preflight', token, { quoteId: q.json.quoteId, prompt: 'make my photo move', motionPrompt: 'the dog wags its tail', referenceAssetIds: [], sourceAssetId: up.json.assetId, mode: 'animate' });
    expect(pf.json).toMatchObject({ decision: 'reroute', model: { id: 'x-ai/grok-imagine-video-1.5', note: 'Real faces go to Grok Imagine 1.5 for this one. Same price.' }, promptSent: 'the dog wags its tail' });
    const r = await t.call('POST', '/v1/renders', token, { quoteId: q.json.quoteId, sourceAssetId: up.json.assetId, prompt: 'make my photo move', motionPrompt: 'the dog wags its tail', tier: 'best', durationS: 4, aspect: '1:1', audio: false });
    expect(r.json.chargedSeconds).toBe(12);
    const done2 = await t.deps.worker.settle(r.json.renderId);
    expect(done2).toMatchObject({ status: 'ready', model: 'x-ai/grok-imagine-video-1.5' });
  });
});

describe('images, edits and prompt help', () => {
  it('makes an HD poster for 3 previews with a marked export on Free, and a brush edit for 2', async () => {
    const t = await setup();
    const { token } = await t.anon();
    const set = await t.previews(token, { prompt: 'A flyer for "NIGHT MARKET" Friday 7pm', mode: 'poster', aspect: '3:4' });
    const plan = set.events[0] as Extract<PreviewEvent, { type: 'plan' }>;
    const img = await t.call('POST', '/v1/images', token, { previewId: plan.previewIds[0], prompt: 'A flyer for "NIGHT MARKET" Friday 7pm', aspect: '3:4', mode: 'poster', hd: true });
    expect(img.status).toBe(201);
    expect(img.json).toMatchObject({ mode: 'poster', chargedPreviews: 3, ideaId: plan.ideaId });
    expect(img.json.exportUrl).not.toBe(img.json.url);
    expect((await t.call<Me>('GET', '/v1/me', token)).json.balance.previewsToday).toBe(5);
    const mask = readFileSync(new URL('../assets/mark.png', import.meta.url)).toString('base64');
    const edit = await t.call('POST', '/v1/edits', token, { assetId: img.json.assetId, op: 'replace', maskPngBase64: mask, prompt: 'a full moon' });
    expect(edit.status).toBe(201);
    expect(edit.json.chargedPreviews).toBe(2);
    expect((await t.call('POST', '/v1/edits', token, { assetId: img.json.assetId, op: 'remove', maskPngBase64: 'x' })).status).toBe(400);
  });

  it('returns three prompt rewrites', async () => {
    const t = await setup({ PROMPT_HELP_PER_DAY: '2' });
    const { token } = await t.anon();
    const h = await t.call('POST', '/v1/prompt/help', token, { prompt: 'dog chef', mode: 'video' });
    expect(h.json.options).toHaveLength(3);
    await t.call('POST', '/v1/prompt/help', token, { prompt: 'dog chef', mode: 'video' });
    expect((await t.call('POST', '/v1/prompt/help', token, { prompt: 'dog chef', mode: 'video' })).status).toBe(429);
  });
});

describe('library, ideas and inspiration (LIB-01 to LIB-04, INS-01, INS-02)', () => {
  it('lists clips, posters and preview-only ideas; filters, searches, favorites, deletes and restores', async () => {
    const t = await setup();
    const { token } = await t.anon();
    const empty = await t.call('GET', '/v1/library', token);
    expect(empty.json.items).toEqual([]);
    const { final } = await t.clip(token);
    await t.previews(token, { prompt: 'a lighthouse poster', mode: 'poster', aspect: '3:4' });
    const all = (await t.call('GET', '/v1/library', token)).json.items;
    expect(all.map((i: { kind: string }) => i.kind)).toEqual(['previews', 'video']);
    expect((await t.call('GET', '/v1/library?filter=video', token)).json.items).toHaveLength(1);
    expect((await t.call('GET', '/v1/library?q=lighthouse', token)).json.items).toHaveLength(1);
    expect((await t.call('GET', '/v1/library?filter=bogus', token)).status).toBe(400);
    const id = (final as RenderStatus).id;
    await t.call('PATCH', `/v1/library/${id}`, token, { favorite: true });
    expect((await t.call('GET', '/v1/library?filter=favorite', token)).json.items.map((i: { id: string }) => i.id)).toEqual([id]);
    const detail = await t.call('GET', `/v1/library/${id}`, token);
    expect(detail.json).toMatchObject({ cost: { seconds: 4 }, tier: 'standard', modelName: 'Grok Imagine 1.5 Lite' });
    await t.call('DELETE', `/v1/library/${id}`, token);
    expect((await t.call('GET', '/v1/library?filter=video', token)).json.items).toHaveLength(0);
    expect((await t.call('GET', '/v1/library?filter=deleted', token)).json.items.map((i: { id: string }) => i.id)).toEqual([id]);
    await t.call('POST', `/v1/library/${id}/restore`, token);
    expect((await t.call('GET', '/v1/library?filter=video', token)).json.items).toHaveLength(1);
    const other = await t.anon();
    expect((await t.call('GET', `/v1/library/${id}`, other.token)).status).toBe(404);
  });

  it('serves the curated ideas and templates with public media', async () => {
    const t = await setup();
    const { token } = await t.anon();
    const ins = (await t.call('GET', '/v1/inspiration', token)).json.items;
    expect(ins.length).toBeGreaterThanOrEqual(5);
    expect((await t.call('GET', '/v1/inspiration?tag=posters', token)).json.items.every((i: { tags: string[] }) => i.tags.includes('Posters'))).toBe(true);
    const media = await t.app.request(ins[0].mediaUrl.replace('http://test.local', ''));
    expect(media.status).toBe(200);
    const tpl = (await t.call('GET', '/v1/templates', token)).json.items;
    expect(tpl[0]).toMatchObject({ title: 'Pet chef', needs: { photos: 1 }, seconds: 4 });
    expect((await t.app.request('/static/samples/../../package.json')).status).toBe(404);
  });
});

describe('account, reports and support (ACC-01, ACC-02, RES-04)', () => {
  it('reports hide minor or sexual items; export works; deleting the account revokes the token', async () => {
    const t = await setup();
    const { token } = await t.anon();
    const f = (await t.clip(token)).final as RenderStatus;
    await t.call('POST', `/v1/renders/${f.id}/feedback`, token, { thumbs: 'down', reason: 'weird_motion' });
    expect((await t.call('POST', '/v1/reports', token, { assetId: f.id, reason: 'minor' })).status).toBe(201);
    expect((await t.call('GET', '/v1/library?filter=video', token)).json.items).toHaveLength(0);
    expect((await t.call('POST', '/v1/support', token, { message: 'Where are my seconds?', lastRenderId: f.id })).json).toMatchObject({ ok: true, replyWithinHours: 48 });
    const exp = await t.call('GET', '/v1/account/export', token);
    const dl = await t.app.request(exp.json.url.replace('http://test.local', ''));
    const data = JSON.parse(await dl.text());
    expect(data.ledger.length).toBeGreaterThan(0);
    const del = await t.call('POST', '/v1/account/delete', token);
    expect(del.json.scheduledFor).toBeTruthy();
    expect((await t.call('GET', '/v1/me', token)).status).toBe(401);
  });

  it('updates preferences and time zone', async () => {
    const t = await setup();
    const { token } = await t.anon();
    const me = await t.call('PATCH', '/v1/me', token, { improveModel: true, tz: 'Asia/Tokyo' });
    expect(me.json.prefs.improveModel).toBe(true);
    expect((await t.call('PATCH', '/v1/me', token, { improveModel: 'yes' })).status).toBe(400);
  });
});
