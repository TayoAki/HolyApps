import { rmSync } from 'node:fs';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { buildDeps } from '../src/deps.js';
import { silentLogger } from '../src/log.js';
import { LlmError } from '../src/llm/client.js';
import type { ApiError, CreateSessionResponse, DrillCheckResponse, EndSessionResponse, HintResponse, PocketCardResponse, Scenario, TurnResponse, UsageResponse } from '../src/contract.js';
import { FakeLlm, FakeTts, form, makeWav, turnOut } from './helpers.js';

const TMP_ROOT = `/tmp/pausa-app-test-${process.pid}`;
const PRO = { 'X-App-User-Id': 'user-pro', 'Content-Type': 'application/json' };
const FREE = { 'X-App-User-Id': 'user-free', 'X-Dev-Entitlement': 'none', 'Content-Type': 'application/json' };
const hdr = (h: Record<string, string>) => Object.fromEntries(Object.entries(h).filter(([k]) => k !== 'Content-Type'));

type Handlers = ConstructorParameters<typeof FakeLlm>[0];

function setup(opts: { turn?: Handlers; text?: Handlers; env?: Record<string, string>; now?: () => number } = {}) {
  const config = loadConfig({ OPENROUTER_API_KEY: 'test', TMP_DIR: TMP_ROOT, ...opts.env });
  const turnLlm = new FakeLlm({ learner_turn: () => turnOut(), drill_transcript: () => ({ heard: 'I need something for a cuff' }), ...opts.turn });
  const textLlm = new FakeLlm({
    hint: () => ({ options: [{ en: 'I need something for a cough.', native: 'Necesito algo para la tos.' }, { en: 'Do you have cough syrup?', native: '¿Tiene jarabe para la tos?' }] }),
    recap: () => ({ summaryNative: 'Pediste medicina para la tos.', wins: ['Pediste ayuda sin miedo.'], fixes: [{ said: 'I have cough', better: 'I have a cough', whyNative: 'Usa "a" antes de cough.', kind: 'grammar' }], facts: ['Has a cough'] }),
    translate: () => ({ translation: 'tos' }),
    custom_scenario: () => ({
      title: 'Broken heater call',
      titleNative: 'Llamada por la calefacción',
      area: 'home',
      setting: "You're calling your landlord. The heater is broken.",
      settingNative: 'Llamas a tu casero. La calefacción no funciona.',
      partnerRole: 'landlord',
      learnerGoal: 'Get the heater fixed this week',
      openingLine: 'Hello, this is Mr. Brown.',
      openingLineNative: 'Hola, habla el señor Brown.',
      complication: "He may say he can't come until next week.",
      complicationNative: 'Puede decir que no puede venir hasta la próxima semana.',
      tasks: [
        { label: 'Say the heater is broken', labelNative: 'Di que la calefacción no funciona' },
        { label: 'Say since when', labelNative: 'Di desde cuándo' },
        { label: 'Ask when he can come', labelNative: 'Pregunta cuándo puede venir' },
      ],
      keyPhrases: [1, 2, 3, 4, 5].map((i) => ({ en: `Phrase ${i}`, native: `Frase ${i}` })),
    }),
    pocket_card: () => ({ title: 'Pharmacy: cough medicine', titleNative: 'Farmacia: medicina para la tos', lines: [1, 2, 3, 4, 5].map((i) => ({ en: `Line ${i}`, native: `Línea ${i}` })) }),
    ...opts.text,
  });
  const tts = new FakeTts();
  const deps = buildDeps(config, silentLogger, { turnLlm, textLlm, tts, ...(opts.now ? { now: opts.now } : {}) });
  const app = createApp(deps);
  cleanups.push(deps.close);
  return { app, deps, turnLlm, textLlm, tts, config };
}

const cleanups: (() => void)[] = [];
afterAll(() => {
  cleanups.forEach((f) => f());
  rmSync(TMP_ROOT, { recursive: true, force: true });
});

const sessionBody = (over: Record<string, unknown> = {}) => ({
  kind: 'scenario',
  scenarioId: 'pharmacy-cough',
  characterId: 'ana',
  nativeLanguage: 'es',
  uiLanguage: 'es',
  level: 'A1',
  speed: 0.85,
  mode: 'live',
  lifeline: true,
  ...over,
});

async function start(app: ReturnType<typeof setup>['app'], headers: Record<string, string> = PRO, over: Record<string, unknown> = {}) {
  const res = await app.request('/v1/sessions', { method: 'POST', headers, body: JSON.stringify(sessionBody(over)) });
  return { res, body: (await res.json()) as CreateSessionResponse & ApiError };
}

const turn = (app: ReturnType<typeof setup>['app'], id: string, fields: Record<string, string>, audio?: Buffer, headers: Record<string, string> = PRO) =>
  app.request(`/v1/sessions/${id}/turns`, { method: 'POST', headers: hdr(headers), body: form(fields, audio) });

describe('basics', () => {
  it('serves health and requires X-App-User-Id on /v1', async () => {
    const { app } = setup();
    expect(await (await app.request('/health')).json()).toMatchObject({ ok: true });
    const res = await app.request('/v1/usage');
    expect(res.status).toBe(401);
  });

  it('lists the bundled catalogue: 40 scenarios, 3 tasks each, Spanish and Portuguese', async () => {
    const { app } = setup();
    const res = await app.request('/v1/scenarios', { headers: PRO });
    const body = (await res.json()) as { version: number; scenarios: { id: string; tasks: unknown[]; i18n: { title: { es: string; 'pt-BR': string } } }[] };
    expect(body.scenarios).toHaveLength(40);
    expect(new Set(body.scenarios.map((s) => s.id)).size).toBe(40);
    for (const s of body.scenarios) {
      expect(s.tasks).toHaveLength(3);
      expect(s.i18n.title.es.length).toBeGreaterThan(0);
      expect(s.i18n.title['pt-BR'].length).toBeGreaterThan(0);
    }
    const none = await app.request(`/v1/scenarios?since=${body.version}`, { headers: PRO });
    expect(((await none.json()) as { scenarios: unknown[] }).scenarios).toHaveLength(0);
  });
});

describe('POST /v1/sessions', () => {
  it('starts a scenario with the localised brief and the opening line audio', async () => {
    const { app, tts } = setup();
    const { res, body } = await start(app);
    expect(res.status).toBe(201);
    expect(body.sessionId).toMatch(/^ses_/);
    expect(body.scenario.titleNative).toBe('En la farmacia');
    expect(body.opening.text).toBe('Hi there, what can I help you with today?');
    expect(body.opening.audioUrl).toMatch(/\/audio\/[a-f0-9]{32}\.wav$/);
    expect(body.limits.maxSessionSec).toBe(720);
    const audio = await app.request(new URL(body.opening.audioUrl!).pathname);
    expect(audio.status).toBe(200);
    expect(audio.headers.get('content-type')).toBe('audio/wav');
    expect(tts.calls[0]).toMatchObject({ voice: 'coral', pace: 'slow' });
  });

  it('standard mode has no server voice', async () => {
    const { app } = setup();
    const { body } = await start(app, PRO, { mode: 'standard' });
    expect(body.opening.audioUrl).toBeNull();
  });

  it('rejects invalid requests', async () => {
    const { app } = setup();
    const { res, body } = await start(app, PRO, { level: 'C9' });
    expect(res.status).toBe(400);
    expect(body.error.code).toBe('bad_request');
    const custom = await start(app, PRO, { kind: 'custom', scenarioId: undefined });
    expect(custom.res.status).toBe(400);
    const missing = await start(app, PRO, { scenarioId: 'nope' });
    expect(missing.res.status).toBe(404);
  });

  it('needs Pro for scenarios but gives everyone one free trial conversation (ACT-05)', async () => {
    const { app } = setup();
    const gated = await start(app, FREE);
    expect(gated.res.status).toBe(402);
    expect(gated.body.error.code).toBe('entitlement_required');
    expect(gated.body.error.message).toMatch(/prueba gratis/);

    const trial = await start(app, FREE, { kind: 'trial' });
    expect(trial.res.status).toBe(201);
    expect(trial.body.limits.maxSessionSec).toBe(180);
    // A failed start doesn't burn the trial...
    expect((await start(app, FREE, { kind: 'trial' })).res.status).toBe(201);
    const again = await start(app, FREE, { kind: 'trial' });
    await turn(app, again.body.sessionId, {}, makeWav(1.2), FREE);
    // ...a conversation does.
    const used = await start(app, FREE, { kind: 'trial' });
    expect(used.res.status).toBe(403);
    expect(used.body.error.code).toBe('trial_used');
  });

  it('returns 429 daily_live_limit with a standard-voice fallback after 30 live minutes', async () => {
    const { app, deps } = setup({ env: { DAILY_LIVE_MINUTES: '1' } });
    deps.usage.addLive('user-pro', 61);
    const { res, body } = await start(app);
    expect(res.status).toBe(429);
    expect(body.error).toMatchObject({ code: 'daily_live_limit', fallback: 'standard' });
    const standard = await start(app, PRO, { mode: 'standard' });
    expect(standard.res.status).toBe(201);
  });
});

describe('POST /v1/sessions/:id/turns', () => {
  it('the wedge: an unfinished chunk waits, the next chunk is joined, the lifeline comes back, then it is said back', async () => {
    const outputs = [
      turnOut({ learner: { text: 'I need um', langs: ['en'] }, complete: false, reply: '', replyNative: '' }),
      turnOut({
        learner: { text: 'I need um algo para la tos', langs: ['en', 'es'] },
        lifeline: { nativeText: 'algo para la tos', englishText: 'something for a cough' },
        reply: 'Try: I need something for a cough.',
        replyNative: 'Intenta: I need something for a cough.',
        tasksDone: ['t1', 'zz'],
      }),
      turnOut({ learner: { text: 'I need something for a cough', langs: ['en'] }, lifelineSaidBack: true, reply: 'Sure. Is it a dry cough, or are you coughing stuff up?' }),
    ];
    const { app, turnLlm } = setup({ turn: { learner_turn: () => outputs.shift() } });
    const { body: s } = await start(app);

    const r1 = (await (await turn(app, s.sessionId, { elapsedSec: '8' }, makeWav(1.5))).json()) as TurnResponse;
    expect(r1).toMatchObject({ complete: false, heardSpeech: true, learner: { text: 'I need um' } });
    expect(r1.reply).toBeUndefined();

    const r2 = (await (await turn(app, s.sessionId, { elapsedSec: '14' }, makeWav(1.5))).json()) as TurnResponse;
    expect(r2.complete).toBe(true);
    expect(r2.learner).toMatchObject({ text: 'I need um algo para la tos', lang: 'en+es' });
    expect(r2.lifeline).toEqual({ nativeText: 'algo para la tos', englishText: 'something for a cough', saidBack: false });
    expect(r2.taskDone).toEqual(['t1']);
    expect(r2.reply?.text).toBe('Try: I need something for a cough.');
    expect(r2.reply?.audioUrl).toMatch(/\/audio\//);

    // The second call heard both chunks joined, and was told it continues "I need um".
    const second = turnLlm.calls[1]!;
    const parts = second.messages.at(-1)!.content as { type: string; text?: string; input_audio?: { data: string } }[];
    expect(parts[0]!.text).toContain('CONTINUATION');
    expect(parts[0]!.text).toContain('I need um');
    const wavBytes = Buffer.from(parts[1]!.input_audio!.data, 'base64').length;
    expect(wavBytes).toBeGreaterThan(16_000 * 2 * 3); // 1.5 s + gap + 1.5 s

    const r3 = (await (await turn(app, s.sessionId, {}, makeWav(1.5))).json()) as TurnResponse;
    expect(r3.lifelineSaidBack).toBe(true);
    const third = turnLlm.calls[2]!;
    expect((third.messages.at(-1)!.content as { text?: string }[])[0]!.text).toContain('Pending lifeline: the learner was asked to say "I need something for a cough."');
  });

  it('I\'m done forces the turn to complete and tells the model so', async () => {
    const { app, turnLlm } = setup({ turn: { learner_turn: () => turnOut({ complete: false }) } });
    const { body: s } = await start(app);
    const r = (await (await turn(app, s.sessionId, { force: '1' }, makeWav(1))).json()) as TurnResponse;
    expect(r.complete).toBe(true);
    expect(r.reply?.text).toBeTruthy();
    expect(JSON.stringify(turnLlm.calls[0]!.messages.at(-1))).toContain('FINAL');
  });

  it('ignores clicks and breaths without calling the model', async () => {
    const { app, turnLlm } = setup();
    const { body: s } = await start(app);
    const r = (await (await turn(app, s.sessionId, {}, makeWav(0.05, 1))).json()) as TurnResponse;
    expect(r).toMatchObject({ heardSpeech: false, complete: true });
    expect(turnLlm.calls).toHaveLength(0);
  });

  it('typed turns (TALK-07) and typed fixes (TALK-06)', async () => {
    const { app, turnLlm } = setup();
    const { body: s } = await start(app);
    const typed = (await (await turn(app, s.sessionId, { text: 'I need cough medicine', typedLang: 'en' })).json()) as TurnResponse;
    expect(typed.learner.text).toBe('I need cough medicine');
    expect(JSON.stringify(turnLlm.calls[0]!.messages.at(-1))).toContain('[Typed]');
    const fixed = (await (await turn(app, s.sessionId, { text: 'I need some cough medicine', fix: '1' })).json()) as TurnResponse;
    expect(fixed.turnIndex).toBe(0);
    // The misheard line was replaced, not appended.
    const history = turnLlm.calls[1]!.messages.filter((m) => m.role === 'user' && typeof m.content === 'string' && !m.content.startsWith('[Turn'));
    expect(history.map((m) => m.content)).toEqual(['I need some cough medicine']);
  });

  it('shows at most one correction every two learner turns and holds the rest for the recap (TALK-05)', async () => {
    const corr = { said: 'I has cough', better: 'I have a cough', whyNative: 'Con "I" se usa "have".', kind: 'grammar' as const };
    const { app } = setup({ turn: { learner_turn: () => turnOut({ correction: corr }) } });
    const { body: s } = await start(app);
    const shown: boolean[] = [];
    for (let i = 0; i < 4; i++) shown.push(!!((await (await turn(app, s.sessionId, { text: 'I has cough' })).json()) as TurnResponse).correction);
    expect(shown).toEqual([true, false, true, false]);
  });

  it('validates input, ownership and gating', async () => {
    const { app } = setup();
    const { body: s } = await start(app);
    expect((await turn(app, s.sessionId, {})).status).toBe(400);
    expect((await turn(app, s.sessionId, { force: 'yes', text: 'hi' })).status).toBe(400);
    expect((await turn(app, s.sessionId, { text: 'hi' }, undefined, { 'X-App-User-Id': 'someone-else' })).status).toBe(404);
    const bad = await app.request(`/v1/sessions/${s.sessionId}/turns`, { method: 'POST', headers: hdr(PRO), body: form({}, Buffer.from('not audio at all')) });
    expect(bad.status).toBe(422);
    expect(((await bad.json()) as ApiError).error.code).toBe('audio_unreadable');
    // A Pro session stops working when Pro ends.
    expect((await turn(app, s.sessionId, { text: 'hi' }, undefined, { 'X-App-User-Id': 'user-pro', 'X-Dev-Entitlement': 'none' })).status).toBe(402);
  });

  it('closes the free conversation at the time limit', async () => {
    let t = Date.parse('2026-11-28T12:00:00Z');
    const { app, turnLlm } = setup({ now: () => t });
    const { body: s } = await start(app, FREE, { kind: 'trial' });
    t += 170_000;
    const r = (await (await turn(app, s.sessionId, { text: 'Thank you' }, undefined, FREE)).json()) as TurnResponse;
    expect(r.end).toBe('time');
    expect(JSON.stringify(turnLlm.calls[0]!.messages.at(-1))).toContain('TIME IS UP');
    t += 120_000;
    expect((await turn(app, s.sessionId, { text: 'Bye' }, undefined, FREE)).status).toBe(409);
  });

  it('returns model_unavailable when the model fails', async () => {
    const { app } = setup({ turn: { learner_turn: () => { throw new LlmError('provider_error', 'down'); } } });
    const { body: s } = await start(app);
    const res = await turn(app, s.sessionId, { text: 'hi' });
    expect(res.status).toBe(502);
    expect(((await res.json()) as ApiError).error.code).toBe('model_unavailable');
  });
});

describe('hints, cut-me-off and the recap', () => {
  it('gives hints, and falls back to key phrases when the model fails (TALK-04)', async () => {
    const { app } = setup();
    const { body: s } = await start(app);
    const r = (await (await app.request(`/v1/sessions/${s.sessionId}/hint`, { method: 'POST', headers: PRO })).json()) as HintResponse;
    expect(r.options[0]!.en).toBe('I need something for a cough.');
    const failing = setup({ text: { hint: () => { throw new Error('slow'); } } });
    const s2 = (await start(failing.app)).body;
    const f = (await (await failing.app.request(`/v1/sessions/${s2.sessionId}/hint`, { method: 'POST', headers: PRO })).json()) as HintResponse;
    expect(f.options[0]!.en).toBe('I need something for a cough.');
    expect(f.options[0]!.native).toBe('Necesito algo para la tos.');
  });

  it('"You cut me off" drops the partner reply and continues the learner turn', async () => {
    const { app, turnLlm } = setup();
    const { body: s } = await start(app);
    await turn(app, s.sessionId, { text: 'I want to buy' });
    const res = await app.request(`/v1/sessions/${s.sessionId}/cut-me-off`, { method: 'POST', headers: PRO, body: JSON.stringify({ turnIndex: 0 }) });
    expect(res.status).toBe(204);
    await turn(app, s.sessionId, {}, makeWav(1));
    const last = JSON.stringify(turnLlm.calls[1]!.messages.at(-1));
    expect(last).toContain('CONTINUATION');
    expect(last).toContain('I want to buy');
  });

  it('builds the recap with tasks, lifeline phrases and fixes (TALK-10)', async () => {
    const outputs = [
      turnOut({ learner: { text: 'algo para la tos', langs: ['es'] }, lifeline: { nativeText: 'algo para la tos', englishText: 'something for a cough' }, reply: 'Try: I need something for a cough.', tasksDone: ['t1'] }),
      turnOut({ learner: { text: 'I need something for a cough', langs: ['en'] }, lifelineSaidBack: true }),
    ];
    const { app } = setup({ turn: { learner_turn: () => outputs.shift() } });
    const { body: s } = await start(app);
    await turn(app, s.sessionId, { text: 'algo para la tos', typedLang: 'es' });
    await turn(app, s.sessionId, { text: 'I need something for a cough' });
    const res = await app.request(`/v1/sessions/${s.sessionId}/end`, {
      method: 'POST',
      headers: PRO,
      body: JSON.stringify({ durationSec: 95, endedBy: 'user', spokenSec: 40, turns: [], events: [] }),
    });
    expect(res.status).toBe(200);
    const { recap } = (await res.json()) as EndSessionResponse;
    expect(recap.tasks.map((t) => t.done)).toEqual([true, false, false]);
    expect(recap.phrases[0]).toEqual({ en: 'something for a cough', native: 'algo para la tos', source: 'lifeline' });
    expect(recap.fixes).toHaveLength(1);
    expect(recap.learnerTurns).toBe(2);
    expect(recap.lifelinesUsed).toBe(1);
    expect(recap.facts).toEqual([]); // only free talk keeps facts
    // Ended sessions take no more turns.
    expect((await turn(app, s.sessionId, { text: 'hi' })).status).toBe(409);
  });

  it('skips the model for very short sessions', async () => {
    const { app, textLlm } = setup();
    const { body: s } = await start(app);
    const res = await app.request(`/v1/sessions/${s.sessionId}/end`, { method: 'POST', headers: PRO, body: JSON.stringify({ durationSec: 5, endedBy: 'user', spokenSec: 0, turns: [], events: [] }) });
    const { recap } = (await res.json()) as EndSessionResponse;
    expect(recap.fixes).toEqual([]);
    expect(textLlm.names()).not.toContain('recap');
    const bad = await app.request(`/v1/sessions/${s.sessionId}/end`, { method: 'POST', headers: PRO, body: JSON.stringify({ endedBy: 'nobody' }) });
    expect(bad.status).toBe(400);
  });
});

describe('content routes', () => {
  it('custom scenarios need Pro and come back localised (SCEN-03)', async () => {
    const { app } = setup();
    const req = { description: 'Llamar a mi casero por la calefacción', nativeLanguage: 'es', uiLanguage: 'es', level: 'A2' };
    expect((await app.request('/v1/scenarios/custom', { method: 'POST', headers: FREE, body: JSON.stringify(req) })).status).toBe(402);
    const res = await app.request('/v1/scenarios/custom', { method: 'POST', headers: PRO, body: JSON.stringify(req) });
    expect(res.status).toBe(200);
    const { scenario } = (await res.json()) as { scenario: Scenario };
    expect(scenario).toMatchObject({ custom: true, titleNative: 'Llamada por la calefacción', partnerName: 'Ana' });
    expect(scenario.tasks.map((t) => t.id)).toEqual(['t1', 't2', 't3']);
    expect((await app.request('/v1/scenarios/custom', { method: 'POST', headers: PRO, body: JSON.stringify({ description: '' }) })).status).toBe(400);
    // The custom scenario runs as a session.
    const started = await start(app, PRO, { kind: 'custom', scenarioId: undefined, scenario, characterId: 'tom' });
    expect(started.res.status).toBe(201);
    expect(started.body.scenario.partnerName).toBe('Tom');
  });

  it('phrase audio is generated once and served by id (PRAC-01)', async () => {
    const { app, tts } = setup();
    const body = JSON.stringify({ text: 'I need something for a cough.', voice: 'coral', speed: 0.85 });
    const a = (await (await app.request('/v1/audio/phrase', { method: 'POST', headers: FREE, body })).json()) as { url: string; durationMs: number };
    const b = (await (await app.request('/v1/audio/phrase', { method: 'POST', headers: FREE, body })).json()) as { url: string };
    expect(a.url).toBe(b.url);
    expect(a.durationMs).toBe(1000);
    expect(tts.calls).toHaveLength(1);
    expect((await app.request(new URL(a.url).pathname)).status).toBe(200);
    expect((await app.request('/audio/0123456789abcdef0123456789abcdef.wav')).status).toBe(404);
    expect((await app.request('/v1/audio/phrase', { method: 'POST', headers: FREE, body: JSON.stringify({ text: 'x', voice: 'robot', speed: 1 }) })).status).toBe(400);
  });

  it('drill check needs Pro and marks words heard or not (PRAC-03)', async () => {
    const { app } = setup();
    const send = (headers: Record<string, string>) =>
      app.request('/v1/drills/check', { method: 'POST', headers: hdr(headers), body: form({ targetText: 'I need something for a cough.', uiLanguage: 'es' }, makeWav(1.5)) });
    expect((await send(FREE)).status).toBe(402);
    const r = (await (await send(PRO)).json()) as DrillCheckResponse;
    expect(r.heard).toBe('I need something for a cuff');
    expect(r.label).toBe('almost');
    expect(r.words.find((w) => w.text === 'cough.')?.status).toBe('different');
    const noAudio = await app.request('/v1/drills/check', { method: 'POST', headers: hdr(PRO), body: form({ targetText: 'Hi' }) });
    expect(noAudio.status).toBe(400);
  });

  it('pocket cards need Pro and carry audio for each line (SCEN-07)', async () => {
    const { app } = setup();
    const scen = (await start(app)).body.scenario;
    const req = { scenario: scen, phrases: [{ en: 'I need something for a cough.', native: 'Necesito algo para la tos.' }], uiLanguage: 'es', nativeLanguage: 'es' };
    expect((await app.request('/v1/pocket-cards', { method: 'POST', headers: FREE, body: JSON.stringify(req) })).status).toBe(402);
    const r = (await (await app.request('/v1/pocket-cards', { method: 'POST', headers: PRO, body: JSON.stringify(req) })).json()) as PocketCardResponse;
    expect(r.card.lines).toHaveLength(5);
    expect(r.card.lines[0]!.audioUrl).toMatch(/\/audio\//);
  });

  it('translates words and caches them (TALK-06)', async () => {
    const { app, textLlm } = setup();
    const body = JSON.stringify({ text: 'cough', kind: 'word', to: 'es', context: 'Is it a dry cough?' });
    for (let i = 0; i < 2; i++) expect(await (await app.request('/v1/translate', { method: 'POST', headers: PRO, body })).json()).toEqual({ translation: 'tos' });
    expect(textLlm.names().filter((n) => n === 'translate')).toHaveLength(1);
    expect((await app.request('/v1/translate', { method: 'POST', headers: PRO, body: JSON.stringify({ text: '', kind: 'word', to: 'es' }) })).status).toBe(400);
  });

  it('usage, feedback and delete-me (ACC-03, ACC-06, ACC-04)', async () => {
    const { app, deps } = setup();
    deps.usage.addLive('user-pro', 125);
    const u = (await (await app.request('/v1/usage', { headers: PRO })).json()) as UsageResponse;
    expect(u).toEqual({ todayLiveSec: 125, dailyLiveLimitSec: 1800, trialConversationUsed: false, pro: true });
    expect(((await (await app.request('/v1/usage', { headers: FREE })).json()) as UsageResponse).pro).toBe(false);
    expect((await app.request('/v1/feedback', { method: 'POST', headers: PRO, body: JSON.stringify({ kind: 'cut_me_off', sessionId: 's' }) })).status).toBe(204);
    expect((await app.request('/v1/feedback', { method: 'POST', headers: PRO, body: JSON.stringify({ kind: 'nope' }) })).status).toBe(400);
    const { body: s } = await start(app);
    expect((await app.request('/v1/me', { method: 'DELETE', headers: PRO })).status).toBe(204);
    expect((await turn(app, s.sessionId, { text: 'hi' })).status).toBe(404);
    expect(((await (await app.request('/v1/usage', { headers: PRO })).json()) as UsageResponse).todayLiveSec).toBe(0);
  });

  it('rate-limits turns', async () => {
    const { app } = setup({ env: { TURNS_PER_MINUTE: '2' } });
    const { body: s } = await start(app);
    await turn(app, s.sessionId, { text: 'a' });
    await turn(app, s.sessionId, { text: 'b' });
    const res = await turn(app, s.sessionId, { text: 'c' });
    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBeTruthy();
  });
});
