import { readFileSync, rmSync } from 'node:fs';
import { afterAll, describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { buildDeps } from '../src/deps.js';
import { silentLogger } from '../src/log.js';
import { JobStatusSchema } from '../src/schemas.js';
import type { ChatResponse, CreateJobResponse, DevotionalResponse, JobStatus } from '../src/contract.js';
import { cardsDraft, cleanupTones, FakeLlm, FakeTranscriber, makeTone, notesDraft } from './helpers.js';

const USER = { 'X-App-User-Id': 'user-1' };
const TMP_ROOT = `/tmp/kept-app-test-${process.pid}`;

function setup(env: Record<string, string> = {}, opts: { llm?: FakeLlm; transcriber?: FakeTranscriber; fetch?: typeof fetch } = {}) {
  const config = loadConfig({ OPENROUTER_API_KEY: 'test', OPENAI_API_KEY: 'test', TMP_DIR: TMP_ROOT, ...env });
  const llm =
    opts.llm ??
    new FakeLlm({
      sermon_notes: () => notesDraft,
      sermon_cards: () => cardsDraft,
      chat_reply: () => ({
        reply: 'Philippians 4:6-7 invites us to pray about everything. See also Hezekiah 3:5.',
        references: ['Philippians 4:6-7', 'Hezekiah 3:5'],
        followUps: ['How do I pray when I feel anxious?', 'What is the peace of God?', 'More?', 'Too many'],
        crisis: false,
      }),
      passage_study: () => ({
        title: 'Loved by God',
        context: 'Jesus speaks with Nicodemus at night.',
        meaning: 'God gives his Son out of love.',
        keyWords: [{ word: 'loved', note: 'Self-giving love.' }],
        crossReferences: [
          { ref: 'Romans 5:8', note: 'Love shown while we were sinners.' },
          { ref: 'John 3:16', note: 'The passage itself.' },
          { ref: 'Hezekiah 1:1', note: 'Invalid.' },
        ],
        application: 'Rest in being loved.',
        reflectionQuestions: ['What does loved mean?', 'Who do you know?', 'How will you respond?'],
        prayer: 'Thank you, Father.',
      }),
      devotional: () => ({
        ref: 'Lamentations 3:22-23',
        teachingTitle: 'New Every Morning',
        teaching: 'word '.repeat(180).trim(),
        prayer: 'Lord, thank you for your mercy today.',
        reflectionQuestion: 'Where do you need fresh mercy?',
      }),
    });
  const transcriber =
    opts.transcriber ??
    new FakeTranscriber(() => ({
      text: 'x',
      segments: [
        { startMs: 0, endMs: 20_000, text: 'Good morning church. Turn with me to John chapter three verse sixteen, for God so loved the world.' },
        { startMs: 20_000, endMs: 40_000, text: 'Paul writes in Romans 8:28 that God works in all things for the good of those who love him.' },
        { startMs: 40_000, endMs: 60_000, text: 'Love is patient and kind, and that is what we will practice this week together as a church family. Amen.' },
      ],
    }));
  const deps = buildDeps(config, silentLogger, { llm, transcriber, ...(opts.fetch ? { fetch: opts.fetch } : {}) });
  const app = createApp(deps);
  return { app, deps, llm, transcriber, config };
}

const cleanups: (() => void)[] = [];
afterAll(() => {
  cleanups.forEach((f) => f());
  cleanupTones();
  rmSync(TMP_ROOT, { recursive: true, force: true });
});

async function poll(app: ReturnType<typeof setup>['app'], id: string, headers = USER): Promise<JobStatus> {
  for (let i = 0; i < 200; i++) {
    const res = await app.request(`/v1/sermons/jobs/${id}`, { headers });
    const status = (await res.json()) as JobStatus;
    if (status.stage === 'done' || status.stage === 'failed') return status;
    await new Promise((r) => setTimeout(r, 50));
  }
  throw new Error('job did not finish');
}

function multipart(file: string, fields: Record<string, string>): FormData {
  const form = new FormData();
  for (const [k, v] of Object.entries(fields)) form.set(k, v);
  form.set('file', new Blob([readFileSync(file)], { type: 'audio/mp4' }), 'sermon.m4a');
  return form;
}

describe('basics', () => {
  it('GET /health', async () => {
    const { app, deps } = setup();
    cleanups.push(deps.close);
    const res = await app.request('/health');
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, version: expect.any(String) });
  });

  it('requires X-App-User-Id on /v1 and answers CORS preflight', async () => {
    const { app, deps } = setup();
    cleanups.push(deps.close);
    const res = await app.request('/v1/chat', { method: 'POST', body: '{}' });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: { code: 'bad_request', message: expect.any(String) } });
    const pre = await app.request('/v1/chat', { method: 'OPTIONS', headers: { Origin: 'http://localhost:8081', 'Access-Control-Request-Method': 'POST' } });
    expect(pre.status).toBe(204);
    expect(pre.headers.get('access-control-allow-headers')).toContain('X-App-User-Id');
  });

  it('returns not_subscribed when RevenueCat says the entitlement is inactive', async () => {
    const rc = vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ subscriber: { entitlements: {} } }), { status: 200 }));
    const { app, deps } = setup({ REVENUECAT_SECRET_KEY: 'sk_test' }, { fetch: rc });
    cleanups.push(deps.close);
    const res = await app.request('/v1/devotional', { method: 'POST', headers: { ...USER, 'Content-Type': 'application/json' }, body: JSON.stringify({ date: '2026-11-29', translation: 'KJV' }) });
    expect(res.status).toBe(403);
    expect(((await res.json()) as { error: { code: string } }).error.code).toBe('not_subscribed');
  });

  it('404s unknown routes and unknown jobs', async () => {
    const { app, deps } = setup();
    cleanups.push(deps.close);
    expect((await app.request('/nope')).status).toBe(404);
    const res = await app.request('/v1/sermons/jobs/does-not-exist', { headers: USER });
    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ error: { code: 'not_found' } });
  });
});

describe('AI endpoints', () => {
  const post = (app: ReturnType<typeof setup>['app'], path: string, body: unknown) =>
    app.request(path, { method: 'POST', headers: { ...USER, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  it('chat validates references and trims follow-ups', async () => {
    const { app, deps } = setup();
    cleanups.push(deps.close);
    const res = await post(app, '/v1/chat', { messages: [{ role: 'user', content: 'I feel anxious' }], context: { kind: 'general' }, translation: 'KJV' });
    expect(res.status).toBe(200);
    const body = (await res.json()) as ChatResponse;
    expect(body.verses).toEqual([{ book: 50, chapter: 4, verseStart: 6, verseEnd: 7 }]);
    expect(body.followUps).toHaveLength(3);
    expect(body.safety).toBeUndefined();
  });

  it('chat answers crisis language with resources even when the model is down', async () => {
    const llm = new FakeLlm({
      chat_reply: () => {
        throw new Error('provider down');
      },
    });
    const { app, deps } = setup({}, { llm });
    cleanups.push(deps.close);
    const res = await post(app, '/v1/chat', { messages: [{ role: 'user', content: "I don't want to live anymore" }], context: { kind: 'general' }, translation: 'KJV' });
    expect(res.status).toBe(200);
    const body = (await res.json()) as ChatResponse;
    expect(body.safety).toBe(true);
    expect(body.reply).toContain('988');
    expect(body.followUps).toEqual([]);
  });

  it('chat adds resources when the model flags a crisis the keywords missed', async () => {
    const llm = new FakeLlm({ chat_reply: () => ({ reply: "I'm so sorry. You matter.", references: [], followUps: ['x'], crisis: true }) });
    const { app, deps } = setup({}, { llm });
    cleanups.push(deps.close);
    const body = (await (await post(app, '/v1/chat', { messages: [{ role: 'user', content: 'everything is dark lately' }], context: { kind: 'general' }, translation: 'KJV' })).json()) as ChatResponse;
    expect(body.safety).toBe(true);
    expect(body.reply).toContain('988');
  });

  it('study rejects references that do not exist and validates cross-references', async () => {
    const { app, deps } = setup();
    cleanups.push(deps.close);
    const bad = await post(app, '/v1/study', { ref: { book: 43, chapter: 3, verseStart: 40, verseEnd: 41 }, passageText: 'x', translation: 'KJV' });
    expect(bad.status).toBe(400);
    const ok = await post(app, '/v1/study', { ref: { book: 43, chapter: 3, verseStart: 16, verseEnd: 16 }, passageText: 'For God so loved the world…', translation: 'KJV' });
    expect(ok.status).toBe(200);
    const body = (await ok.json()) as { crossReferences: { ref: unknown }[]; format: string };
    expect(body.format).toBe('sections');
    expect(body.crossReferences.map((c) => c.ref)).toEqual([{ book: 45, chapter: 5, verseStart: 8, verseEnd: 8 }]);
  });

  it('devotional is cached per date, translation, language and theme', async () => {
    const { app, deps, llm } = setup();
    cleanups.push(deps.close);
    const a = (await (await post(app, '/v1/devotional', { date: '2026-11-29', translation: 'KJV' })).json()) as DevotionalResponse;
    const b = (await (await post(app, '/v1/devotional', { date: '2026-11-29', translation: 'kjv', language: 'en' })).json()) as DevotionalResponse;
    expect(a).toEqual(b);
    expect(a.ref).toEqual({ book: 25, chapter: 3, verseStart: 22, verseEnd: 23 });
    expect(llm.calls.filter((c) => c === 'devotional')).toHaveLength(1);
    await post(app, '/v1/devotional', { date: '2026-11-29', translation: 'KJV', sermonTheme: 'Grace' });
    expect(llm.calls.filter((c) => c === 'devotional')).toHaveLength(2);
  });

  it('tidy turns typed notes into a SermonAnalysis', async () => {
    const { app, deps } = setup();
    cleanups.push(deps.close);
    const res = await post(app, '/v1/notes/tidy', { text: 'Pastor on John 3:16. God loved first. Rom 8:28.', translation: 'KJV' });
    expect(res.status).toBe(200);
    const { result } = (await res.json()) as { result: { scripture: unknown[]; keyPoints: { startMs?: number }[] } };
    expect(result.scripture.length).toBeGreaterThan(0);
    expect(result.keyPoints.every((k) => k.startMs === undefined)).toBe(true);
  });
});

describe('sermon jobs', () => {
  it('rejects YouTube links by default', async () => {
    const { app, deps } = setup();
    cleanups.push(deps.close);
    const res = await app.request('/v1/sermons/jobs/link', {
      method: 'POST',
      headers: { ...USER, 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', translation: 'KJV' }),
    });
    expect(res.status).toBe(422);
    expect(await res.json()).toMatchObject({ error: { code: 'unsupported_link' } });
  });

  it('rejects uploads that are not multipart, too short, or not audio', async () => {
    const { app, deps } = setup();
    cleanups.push(deps.close);
    expect((await app.request('/v1/sermons/jobs', { method: 'POST', headers: USER, body: 'x' })).status).toBe(400);
    const short = await app.request('/v1/sermons/jobs', { method: 'POST', headers: USER, body: multipart(makeTone(3), { translation: 'KJV' }) });
    expect(short.status).toBe(422);
    expect(await short.json()).toMatchObject({ error: { code: 'too_short' } });
    const form = new FormData();
    form.set('translation', 'KJV');
    form.set('file', new Blob([Buffer.from('definitely not audio')], { type: 'audio/mpeg' }), 'x.mp3');
    expect((await app.request('/v1/sermons/jobs', { method: 'POST', headers: USER, body: form })).status).toBe(400);
  });

  it('runs an upload through every stage, keeps it private to its owner and deletes the audio', async () => {
    const { app, deps, transcriber, config } = setup();
    cleanups.push(deps.close);
    const res = await app.request('/v1/sermons/jobs', {
      method: 'POST',
      headers: USER,
      body: multipart(makeTone(75), { translation: 'KJV', title: 'Loved First', marks: JSON.stringify([{ tMs: 21_000, kind: 'point', text: 'all things' }]) }),
    });
    expect(res.status).toBe(202);
    const created = (await res.json()) as CreateJobResponse;
    expect(created.status.stage).toBe('queued');
    expect(JobStatusSchema.safeParse(created.status).success).toBe(true);

    // Someone else cannot read it.
    expect((await app.request(`/v1/sermons/jobs/${created.jobId}`, { headers: { 'X-App-User-Id': 'user-2' } })).status).toBe(404);

    const done = await poll(app, created.jobId);
    expect(done.stage).toBe('done');
    expect(JobStatusSchema.safeParse(done).success).toBe(true);
    expect(done.progress).toBe(1);
    expect(done.durationMs).toBeGreaterThan(74_000);
    expect(done.transcript?.length).toBe(3);
    expect(done.result?.scripture.map((s) => s.ref.book)).toEqual([43, 45]);
    expect(transcriber.files).toHaveLength(1);
    // Privacy: the job's audio directory is gone.
    const { existsSync } = await import('node:fs');
    expect(existsSync(`${config.jobs.tmpDir}/${created.jobId}`)).toBe(false);
  });

  it('fails with no_speech but keeps going for other jobs', async () => {
    const transcriber = new FakeTranscriber(() => ({ text: '', segments: [] }));
    const { app, deps } = setup({}, { transcriber });
    cleanups.push(deps.close);
    const res = await app.request('/v1/sermons/jobs', { method: 'POST', headers: USER, body: multipart(makeTone(65), { translation: 'KJV' }) });
    const { jobId } = (await res.json()) as CreateJobResponse;
    const failed = await poll(app, jobId);
    expect(failed.stage).toBe('failed');
    expect(failed.error?.code).toBe('no_speech');
    expect(failed.transcript).toBeUndefined();
  });

  it('keeps the transcript when analysis fails', async () => {
    const llm = new FakeLlm({
      sermon_notes: () => {
        throw new Error('model down');
      },
    });
    const { app, deps } = setup({}, { llm });
    cleanups.push(deps.close);
    const res = await app.request('/v1/sermons/jobs', { method: 'POST', headers: USER, body: multipart(makeTone(65), { translation: 'KJV' }) });
    const { jobId } = (await res.json()) as CreateJobResponse;
    const failed = await poll(app, jobId);
    expect(failed.stage).toBe('failed');
    expect(failed.error?.code).toBe('analysis_failed');
    expect(failed.transcript?.length).toBe(3);
    expect(failed.durationMs).toBeGreaterThan(60_000);
  });

  it('enforces the weekly audio cap', async () => {
    const { app, deps } = setup({ MAX_AUDIO_HOURS_PER_WEEK: '0.02' }); // 72 seconds
    cleanups.push(deps.close);
    const res = await app.request('/v1/sermons/jobs', { method: 'POST', headers: USER, body: multipart(makeTone(75), { translation: 'KJV' }) });
    expect(res.status).toBe(429);
    expect(await res.json()).toMatchObject({ error: { code: 'rate_limited' } });
  });
});
