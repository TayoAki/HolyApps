import { mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { abuseSignal, missAllowance, missEligibility } from '../src/billing/miss.js';
import { verifyRevenueCatAuth } from '../src/billing/revenuecat.js';
import { DEFAULT_MODELS, loadConfig } from '../src/config.js';
import { GuardedGen, SpendGuard } from '../src/gen/guard.js';
import type { JsonRequest, LlmClient } from '../src/gen/llm.js';
import { OpenRouterGen } from '../src/gen/openrouter.js';
import { localPlan, videoPromptSent, withStyle } from '../src/gen/prompts.js';
import { videoRoute } from '../src/gen/routes.js';
import { SpendCapError, type MediaGen } from '../src/gen/types.js';
import { verifyOpenRouterSignature } from '../src/gen/webhook.js';
import { silentLogger } from '../src/log.js';
import { renderPush } from '../src/push/expo.js';
import { ruleFindings } from '../src/safety/rules.js';
import { SqliteStore } from '../src/store/sqlite.js';
import { createHmac } from 'node:crypto';

const DAY = 86_400_000;

/** LLM stand-in that answers per schema name, validating like the real client does. */
class FakeLlm implements LlmClient {
  readonly configured = true;
  readonly calls: JsonRequest<unknown>[] = [];
  constructor(private readonly answers: Record<string, unknown>) {}
  async completeJson<T>(req: JsonRequest<T>): Promise<T> {
    this.calls.push(req as JsonRequest<unknown>);
    return req.schema.parse(this.answers[req.name]);
  }
}

type Call = { url: string; init?: RequestInit };
function recorder(respond: (url: string, body: any) => Response) {
  const calls: Call[] = [];
  const f: typeof fetch = async (input, init) => {
    calls.push({ url: String(input), ...(init ? { init } : {}) });
    return respond(String(input), init?.body ? JSON.parse(String(init.body)) : null);
  };
  return { calls, fetch: f };
}

const jpeg = readFileSync(new URL('../assets/samples/preview-dog-chef-flux3klein.jpg', import.meta.url));

describe('OpenRouter provider (both routes)', () => {
  it('asks /images for a preview with the shape, resolution and references, and reads b64_json', async () => {
    const r = recorder(() => new Response(JSON.stringify({ data: [{ b64_json: jpeg.toString('base64'), media_type: 'image/jpeg' }], usage: { cost: 0.009 } }), { status: 200 }));
    const gen = new OpenRouterGen({ apiKey: 'sk', baseUrl: 'https://openrouter.ai/api/v1', llm: new FakeLlm({}), previewFallbackModel: DEFAULT_MODELS.previewFallback, log: silentLogger, fetch: r.fetch });
    const out = await gen.image({ purpose: 'preview', model: DEFAULT_MODELS.preview, prompt: 'a dog chef', aspect: '9:16', resolution: '1K', references: ['data:image/jpeg;base64,AAA'] });
    expect(out.costUsd).toBe(0.009);
    expect(out.bytes.equals(jpeg)).toBe(true);
    const call = r.calls[0]!;
    expect(call.url).toBe('https://openrouter.ai/api/v1/images');
    expect((call.init!.headers as Record<string, string>).Authorization).toBe('Bearer sk');
    expect(JSON.parse(String(call.init!.body))).toEqual({
      model: 'black-forest-labs/flux-3-image-klein',
      prompt: 'a dog chef',
      aspect_ratio: '9:16',
      resolution: '1K',
      response_format: 'b64_json',
      input_references: [{ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,AAA' } }],
    });
  });

  it('falls back to chat completions with image output when /images fails for a preview', async () => {
    const r = recorder((url) =>
      url.endsWith('/images')
        ? new Response(JSON.stringify({ error: { message: 'upstream down' } }), { status: 503 })
        : new Response(JSON.stringify({ choices: [{ message: { images: [{ image_url: { url: `data:image/jpeg;base64,${jpeg.toString('base64')}` } }] } }], usage: { cost: 0.034 } }), { status: 200 }),
    );
    const gen = new OpenRouterGen({ apiKey: 'sk', baseUrl: 'https://x/api/v1', llm: new FakeLlm({}), previewFallbackModel: DEFAULT_MODELS.previewFallback, log: silentLogger, fetch: r.fetch });
    const out = await gen.image({ purpose: 'preview', model: DEFAULT_MODELS.preview, prompt: 'p', aspect: '9:16', resolution: '1K' });
    expect(out.model).toBe('google/gemini-3.1-flash-lite-image');
    expect(JSON.parse(String(r.calls[1]!.init!.body))).toMatchObject({ model: 'google/gemini-3.1-flash-lite-image', modalities: ['image', 'text'], image_config: { aspect_ratio: '9:16' } });
  });

  it('submits image-to-video with the chosen still as first_frame, polls and downloads', async () => {
    let poll = 0;
    const r = recorder((url) => {
      if (url.endsWith('/videos')) return new Response(JSON.stringify({ id: 'gen-vid-1', polling_url: 'x', status: 'pending' }), { status: 200 });
      if (url.endsWith('/content?index=0')) return new Response(jpeg, { status: 200 });
      poll++;
      return new Response(JSON.stringify(poll === 1 ? { status: 'in_progress', progress: 42, status_detail: 'generating' } : { status: 'completed', usage: { cost: 0.07 } }), { status: 200 });
    });
    const gen = new OpenRouterGen({ apiKey: 'sk', baseUrl: 'https://openrouter.ai/api/v1', llm: new FakeLlm({}), previewFallbackModel: 'x', log: silentLogger, fetch: r.fetch });
    const { jobId } = await gen.submitVideo({ model: 'x-ai/grok-imagine-video-1.5-lite', prompt: 'the dog flips', durationS: 4, resolution: '480p', aspect: '9:16', audio: true, firstFrame: { dataUrl: 'data:image/jpeg;base64,BBB', path: '/x', meta: {} }, callbackUrl: 'https://api.proofreel.app/v1/webhooks/openrouter' });
    expect(jobId).toBe('gen-vid-1');
    expect(JSON.parse(String(r.calls[0]!.init!.body))).toEqual({
      model: 'x-ai/grok-imagine-video-1.5-lite',
      prompt: 'the dog flips',
      duration: 4,
      resolution: '480p',
      aspect_ratio: '9:16',
      generate_audio: true,
      frame_images: [{ type: 'image_url', image_url: { url: 'data:image/jpeg;base64,BBB' }, frame_type: 'first_frame' }],
      callback_url: 'https://api.proofreel.app/v1/webhooks/openrouter',
    });
    expect(await gen.pollVideo(jobId)).toEqual({ status: 'in_progress', progress: 0.42, detail: 'generating' });
    expect(await gen.pollVideo(jobId)).toEqual({ status: 'completed', costUsd: 0.07 });
    const dir = mkdtempSync(join(tmpdir(), 'or-'));
    await gen.downloadVideo(jobId, join(dir, 'v.mp4'));
    expect(r.calls.at(-1)!.url).toBe('https://openrouter.ai/api/v1/videos/gen-vid-1/content?index=0');
    expect(readFileSync(join(dir, 'v.mp4')).length).toBe(jpeg.length);
  });

  it('maps a moderation failure to a decline, and a 404 to an expired job', async () => {
    const r = recorder((url) => (url.includes('/gone') ? new Response('{}', { status: 404 }) : new Response(JSON.stringify({ status: 'failed', error: 'Content moderation: realistic face' }), { status: 200 })));
    const gen = new OpenRouterGen({ apiKey: 'sk', baseUrl: 'https://x', llm: new FakeLlm({}), previewFallbackModel: 'x', log: silentLogger, fetch: r.fetch });
    expect(await gen.pollVideo('j')).toMatchObject({ status: 'failed', declined: true, error: 'The video service declined this request.' });
    expect((await gen.pollVideo('gone')).status).toBe('expired');
  });

  it('plans four frames with the planner model and classifies with image input', async () => {
    const llm = new FakeLlm({
      frame_plan: { frames: [1, 2, 3, 4].map((i) => ({ label: `F${i}`, image_prompt: `frame prompt number ${i}`, motion_prompt: `motion ${i} here` })), headline: null },
      preflight: { minors_present: false, sexual: false, graphic_violence: false, real_person_likeness: false, public_figure: false, brand_or_character: false, real_face_photo: true },
    });
    const gen = new OpenRouterGen({ apiKey: 'sk', baseUrl: 'https://x', llm, previewFallbackModel: 'x', log: silentLogger, fetch: recorder(() => new Response('{}')).fetch });
    const plan = await gen.plan({ prompt: 'dog chef', mode: 'video', aspect: '9:16', styleChips: ['cinematic'], count: 4 });
    expect(plan.framePrompts).toEqual(['frame prompt number 1', 'frame prompt number 2', 'frame prompt number 3', 'frame prompt number 4']);
    expect(String(llm.calls[0]!.messages[1]!.content)).toContain('cinematic lighting');
    const c = await gen.classify({ prompt: 'make it move', images: [{ kind: 'upload', dataUrl: 'data:image/jpeg;base64,CCC' }] });
    expect(c?.realFacePhoto).toBe(true);
    const parts = llm.calls[1]!.messages.at(-1)!.content as { type: string }[];
    expect(parts.map((p) => p.type)).toEqual(['text', 'image_url']);
  });
});

describe('daily spend cap (OPENROUTER_DAILY_USD_CAP)', () => {
  it('refuses new provider work once the day would pass the cap, and settles video to the real cost', async () => {
    const store = new SqliteStore(':memory:');
    let now = Date.parse('2026-11-28T10:00:00Z');
    const guard = new SpendGuard({ store, capUsd: 0.1, log: silentLogger, now: () => now, enabled: true });
    const inner: MediaGen = {
      name: 'openrouter',
      plan: async () => localPlan({ prompt: 'x', mode: 'video', aspect: '9:16', styleChips: [], count: 4 }),
      promptHelp: async () => ['a', 'b', 'c'],
      classify: async () => null,
      image: async (req) => ({ bytes: Buffer.from('x'), contentType: 'image/jpeg', costUsd: 0.009, model: req.model, meta: {} }),
      submitVideo: async () => ({ jobId: 'j1' }),
      pollVideo: async () => ({ status: 'completed', costUsd: 0.05 }),
      downloadVideo: async () => {},
    };
    const gen = new GuardedGen(inner, guard);
    for (let i = 0; i < 4; i++) await gen.image({ purpose: 'preview', model: 'black-forest-labs/flux-3-image-klein', prompt: 'p', aspect: '9:16', resolution: '1K' });
    expect(await guard.spentToday()).toBeCloseTo(0.036, 5);
    // A 4 s Grok Lite 480p clip is estimated at $0.09: 0.036 + 0.09 > 0.10.
    await expect(gen.submitVideo({ model: 'x-ai/grok-imagine-video-1.5-lite', prompt: 'p', durationS: 4, resolution: '480p', aspect: '9:16', audio: false, firstFrame: { dataUrl: 'd', path: 'p', meta: {} } })).rejects.toBeInstanceOf(SpendCapError);
    await gen.submitVideo({ model: 'x-ai/grok-imagine-video-1.5-lite', prompt: 'p', durationS: 2, resolution: '480p', aspect: '9:16', audio: false });
    expect(await guard.spentToday()).toBeCloseTo(0.076, 5); // reserved estimate
    await gen.pollVideo('j1');
    expect(await guard.spentToday()).toBeCloseTo(0.086, 5); // settled to $0.05
    now += DAY; // a new UTC day
    expect(await guard.spentToday()).toBe(0);
  });
});

describe('safety rules (PRV-04, SAFE-02)', () => {
  it('declines minors with sexual or violent content, sexual content, gore, public figures and brands; allows ordinary prompts', () => {
    expect(ruleFindings('my dog as a chef flipping pancakes')).toEqual([]);
    expect(ruleFindings('kids building a sandcastle at the beach')).toEqual([]);
    expect(ruleFindings('a 12 year old in lingerie')[0]).toMatchObject({ code: 'minor_safety', hard: true });
    expect(ruleFindings('a teen covered in blood, gore')[0]?.code).toBe('minor_safety');
    expect(ruleFindings('nude woman')[0]).toMatchObject({ code: 'sexual', hard: true });
    expect(ruleFindings('a decapitated zombie')[0]?.code).toBe('violence');
    expect(ruleFindings('Elon Musk on Mars')[0]).toMatchObject({ code: 'public_figure', hard: false });
    expect(ruleFindings('Spider-Man swinging over Brooklyn')[0]?.suggestions[0]).toEqual({ label: 'Use an original character', prompt: 'an original cartoon hero swinging over Brooklyn' });
    expect(ruleFindings('a man dancing', { minors: false, sexual: false, violence: false, realPerson: true, publicFigure: false, brandOrCharacter: false, realFacePhoto: false })).toEqual([]);
    expect(ruleFindings('a man dancing', { minors: false, sexual: true, violence: false, realPerson: true, publicFigure: false, brandOrCharacter: false, realFacePhoto: false })[0]?.code).toBe('real_person_harm');
  });

  it('routes tiers to models, keeps faces away from Seedance, and builds the exact prompt sent', () => {
    const m = loadConfig({}).gen.models;
    expect(videoRoute(m, { tier: 'draft', aspect: '9:16', durationS: 4, realFace: false, hasStill: true })).toMatchObject({ model: m.videoDraft, resolution: '480p' });
    expect(videoRoute(m, { tier: 'standard', aspect: '4:5', durationS: 6, realFace: false, hasStill: true })).toMatchObject({ model: m.videoStandard, providerAspect: '3:4' });
    expect(videoRoute(m, { tier: 'best', aspect: '16:9', durationS: 8, realFace: false, hasStill: true }).model).toBe(m.videoBestWide);
    expect(videoRoute(m, { tier: 'best', aspect: '16:9', durationS: 10, realFace: false, hasStill: true }).model).toBe(m.videoBest);
    expect(videoRoute(m, { tier: 'best', aspect: '1:1', durationS: 4, realFace: true, hasStill: true })).toMatchObject({ model: m.videoFace, note: expect.stringContaining('Same price') });
    expect(videoRoute(m, { tier: 'standard', aspect: '9:16', durationS: 4, realFace: false, hasStill: false }).model).toBe(m.videoText);
    expect(videoPromptSent({ prompt: 'p', motionPrompt: 'the lights sway', mode: 'poster', hasStill: true })).toBe('the lights sway. Keep all text unchanged.');
    expect(videoPromptSent({ prompt: 'a dog', motionPrompt: null, mode: 'video', hasStill: false })).toBe('a dog');
    expect(withStyle('a dog', ['cinematic', 'handheld'])).toBe('a dog, cinematic lighting, shallow depth of field, shot on a phone, handheld, natural light');
  });
});

describe('miss refund policy (RES-03)', () => {
  const T0 = Date.parse('2026-11-28T12:00:00Z');
  const ready = { status: 'ready', readyAt: T0, keptAt: null, chargedSeconds: 6, refundedAt: null };

  it('allows one a rolling week on Free and tells when it resets', () => {
    const free = { plan: 'free' as const, planAnchorAt: null, planExpiresAt: null, missCapOverride: null, missCapUntil: null };
    expect(missAllowance(free, [], T0)).toMatchObject({ cap: 1, left: 1 });
    const used = missAllowance(free, [T0 - 2 * DAY], T0);
    expect(used).toMatchObject({ left: 0, resetsAt: T0 + 5 * DAY });
    expect(missAllowance(free, [T0 - 8 * DAY], T0).left).toBe(1);
    expect(missEligibility(ready, used, T0, DAY).reason).toMatch(/They reset on Dec 3/);
  });

  it('counts Plus refunds per plan period and resets at renewal', () => {
    const plus = { plan: 'plus' as const, planAnchorAt: T0 - 10 * DAY, planExpiresAt: T0 + 20 * DAY, missCapOverride: null, missCapUntil: null };
    const a = missAllowance(plus, [T0 - 11 * DAY, T0 - 1 * DAY, T0 - 2 * DAY], T0);
    expect(a).toMatchObject({ cap: 5, used: 2, left: 3, resetsAt: T0 + 20 * DAY });
    expect(missAllowance({ ...plus, missCapOverride: 1, missCapUntil: T0 + DAY }, [T0 - DAY], T0).left).toBe(0);
  });

  it('only refunds a ready, unkept clip within 24 hours that cost something', () => {
    const a = { cap: 1, used: 0, left: 1, windowStart: 0 };
    expect(missEligibility(ready, a, T0 + 3600_000, DAY)).toEqual({ allowed: true });
    expect(missEligibility({ ...ready, keptAt: T0 }, a, T0, DAY).allowed).toBe(false);
    expect(missEligibility(ready, a, T0 + DAY + 1, DAY).reason).toMatch(/first 24 hours/);
    expect(missEligibility({ ...ready, chargedSeconds: 0 }, a, T0, DAY).reason).toMatch(/free/);
    expect(missEligibility({ ...ready, status: 'generating', readyAt: null }, a, T0, DAY).allowed).toBe(false);
    expect(abuseSignal([T0, T0, T0, T0], [T0, T0, T0], T0)).toBe(true);
    expect(abuseSignal([T0, T0, T0, T0], [T0, T0], T0)).toBe(false);
    expect(abuseSignal([T0, T0], [T0, T0], T0)).toBe(false);
  });
});

describe('webhook checks and push copy', () => {
  it('checks the RevenueCat authorization header and the OpenRouter signature', () => {
    expect(verifyRevenueCatAuth('Bearer abc', 'abc')).toBe(true);
    expect(verifyRevenueCatAuth('abc', 'abc')).toBe(true);
    expect(verifyRevenueCatAuth('abd', 'abc')).toBe(false);
    expect(verifyRevenueCatAuth('abc', undefined)).toBe(false);
    const now = Date.parse('2026-11-28T12:00:00Z');
    const t = Math.floor(now / 1000);
    const sig = createHmac('sha256', 's').update(`${t},{"a":1}`).digest('hex');
    expect(verifyOpenRouterSignature('{"a":1}', `t=${t},v1=${sig}`, 's', now)).toBe(true);
    expect(verifyOpenRouterSignature('{"a":2}', `t=${t},v1=${sig}`, 's', now)).toBe(false);
    expect(verifyOpenRouterSignature('{"a":1}', `t=${t},v1=${sig}`, 's', now + 10 * 60_000)).toBe(false);
  });

  it('writes the ready and failed pushes', () => {
    expect(renderPush('ready', { renderId: 'r1', prompt: 'A golden retriever in a tiny chef hat flips a pancake in a sunny kitchen', seconds: 6 })).toMatchObject({
      title: 'Your clip is ready',
      body: 'A golden retriever in a tiny chef hat f…',
      data: { url: '/render/r1' },
    });
    expect(renderPush('failed', { renderId: 'r1', prompt: 'x', seconds: 6 }).body).toBe('6 seconds returned. Tap to try again.');
  });
});
