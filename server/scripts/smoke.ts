/**
 * End-to-end check against a running server (npm run dev, then npm run smoke).
 *
 * 1. GET /health
 * 2. Synthesises a ~70-second test sermon with text-to-speech (OpenAI's speech API; if the
 *    OpenAI key is rejected, OpenRouter's speech endpoint), mentioning a few verses.
 * 3. Uploads it to POST /v1/sermons/jobs and polls until done.
 * 4. Checks every reference against the canon and every timestamp against the transcript.
 * 5. Calls /v1/chat, /v1/study and /v1/devotional once each.
 * The generated audio is deleted at the end. Uses real API credits (a few cents).
 */
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import OpenAI from 'openai';
import { formatRef, validateRef } from '../src/bible/validate.js';
import type { CreateJobResponse, JobStatus, ScriptureRef } from '../src/contract.js';
import { ChatResponseSchema, CreateJobResponseSchema, DevotionalResponseSchema, JobStatusSchema, StudyResponseSchema } from '../src/schemas.js';

if (existsSync('.env')) process.loadEnvFile('.env');

const BASE = process.env.SMOKE_BASE_URL ?? `http://localhost:${process.env.PORT ?? 8787}`;
const HEADERS = { 'X-App-User-Id': process.env.SMOKE_USER_ID ?? 'smoke-test-user' };

const SERMON = `Good morning, church. Please open your Bibles to John chapter three, verse sixteen.
For God so loved the world that he gave his only Son. This morning I want us to sit with one simple idea:
God loved us first. Before we did anything right, before we cleaned up our lives, God moved toward us.
Here is my first point. Love is God's initiative, not our achievement. We do not earn it. We receive it.
My second point comes from Romans eight twenty-eight. Paul says that in all things God works for the good
of those who love him. That does not mean everything that happens is good. It means God is not finished.
Your hard week is not the end of your story.
And third, love received becomes love given. First Corinthians thirteen tells us that love is patient and kind.
So this week, here is your step. Choose one person who is hard to love, and be patient with them once, on purpose.
Let's pray. Father, thank you for loving us first. Help us rest in your love and share it this week. Amen.`;

function step(name: string) {
  console.log(`\n=== ${name}`);
}

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(`Check failed: ${msg}`);
}

async function synthesize(path: string): Promise<string> {
  const attempts: { label: string; client: OpenAI; model: string; voice: string }[] = [];
  if (process.env.OPENAI_API_KEY) {
    attempts.push({ label: 'OpenAI gpt-4o-mini-tts', client: new OpenAI({ apiKey: process.env.OPENAI_API_KEY }), model: 'gpt-4o-mini-tts', voice: 'onyx' });
  }
  if (process.env.OPENROUTER_API_KEY) {
    attempts.push({
      label: 'OpenRouter hexgrad/kokoro-82m',
      client: new OpenAI({ apiKey: process.env.OPENROUTER_API_KEY, baseURL: 'https://openrouter.ai/api/v1' }),
      model: 'hexgrad/kokoro-82m',
      voice: 'am_michael',
    });
  }
  for (const a of attempts) {
    try {
      const res = await a.client.audio.speech.create({ model: a.model, voice: a.voice, input: SERMON.replace(/\n/g, ' '), response_format: 'mp3' });
      writeFileSync(path, Buffer.from(await res.arrayBuffer()));
      return a.label;
    } catch (err) {
      console.log(`  ${a.label} failed: ${err instanceof Error ? err.message.slice(0, 160) : String(err)}`);
    }
  }
  throw new Error('No text-to-speech provider worked');
}

function checkRef(ref: ScriptureRef | undefined, where: string) {
  if (!ref) return;
  assert(validateRef(ref), `${where}: ${JSON.stringify(ref)} is not a valid reference`);
}

async function postJson(path: string, body: unknown) {
  const res = await fetch(`${BASE}${path}`, { method: 'POST', headers: { ...HEADERS, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const json = (await res.json()) as unknown;
  assert(res.ok, `${path} answered ${res.status}: ${JSON.stringify(json)}`);
  return json;
}

async function main() {
  step('GET /health');
  const health = await (await fetch(`${BASE}/health`)).json();
  console.log(' ', JSON.stringify(health));

  const dir = mkdtempSync(join(tmpdir(), 'kept-smoke-'));
  const audio = join(dir, 'test-sermon.mp3');
  try {
    step('Text-to-speech test sermon');
    const via = await synthesize(audio);
    console.log(`  ${via}: ${Math.round(statSync(audio).size / 1024)} KB`);

    step('POST /v1/sermons/jobs');
    const form = new FormData();
    form.set('translation', 'KJV');
    form.set('language', 'en');
    form.set('title', 'Loved First');
    form.set('preacher', 'Test Pastor');
    form.set('marks', JSON.stringify([{ tMs: 30_000, kind: 'point', text: 'love is God’s initiative' }]));
    form.set('file', new Blob([readFileSync(audio)], { type: 'audio/mpeg' }), 'test-sermon.mp3');
    const started = Date.now();
    const res = await fetch(`${BASE}/v1/sermons/jobs`, { method: 'POST', headers: HEADERS, body: form });
    const created = (await res.json()) as CreateJobResponse;
    assert(res.status === 202, `upload answered ${res.status}: ${JSON.stringify(created)}`);
    CreateJobResponseSchema.parse(created);
    console.log(`  jobId ${created.jobId}, stage ${created.status.stage}, eta ${created.status.etaSeconds}s`);

    let status: JobStatus = created.status;
    let lastStage = '';
    while (status.stage !== 'done' && status.stage !== 'failed') {
      await new Promise((r) => setTimeout(r, 1500));
      status = JobStatusSchema.parse(await (await fetch(`${BASE}/v1/sermons/jobs/${created.jobId}`, { headers: HEADERS })).json());
      if (status.stage !== lastStage) {
        console.log(`  ${((Date.now() - started) / 1000).toFixed(1)}s  ${status.stage.padEnd(18)} progress ${status.progress.toFixed(2)}  eta ${status.etaSeconds ?? '-'}s`);
        lastStage = status.stage;
      }
    }
    assert(status.stage === 'done', `job failed: ${JSON.stringify(status.error)}`);
    const result = status.result!;
    const transcript = status.transcript!;
    console.log(`  done in ${((Date.now() - started) / 1000).toFixed(1)}s, ${transcript.length} segments, ${(status.durationMs! / 1000).toFixed(1)}s of audio`);

    step('Checks');
    // Timestamps: monotonic, inside the audio, and every startMs is a segment start.
    let prevEnd = 0;
    for (const s of transcript) {
      assert(s.startMs >= prevEnd && s.endMs >= s.startMs && s.endMs <= status.durationMs! + 1000, `segment times ${s.startMs}-${s.endMs}`);
      prevEnd = s.endMs;
    }
    const starts = new Set(transcript.map((s) => s.startMs));
    const timed = [
      ...result.keyPoints.map((k) => k.startMs),
      ...result.scripture.map((s) => s.startMs),
      ...result.flashcards.map((f) => f.sourceStartMs),
      ...result.quiz.map((q) => q.sourceStartMs),
    ].filter((t): t is number => t !== undefined);
    for (const t of timed) assert(starts.has(t), `timestamp ${t} is not a transcript segment start`);
    assert(result.keyPoints.every((k) => k.startMs !== undefined), 'every key point has a timestamp');
    // References: all valid; the ones we spoke are present.
    result.scripture.forEach((s, i) => checkRef(s.ref, `scripture[${i}]`));
    result.flashcards.forEach((f, i) => checkRef(f.ref, `flashcards[${i}]`));
    result.weekPlan.forEach((w, i) => checkRef(w.ref, `weekPlan[${i}]`));
    const cited = result.scripture.map((s) => formatRef(s.ref));
    for (const want of ['John 3:16', 'Romans 8:28']) assert(cited.some((c) => c.startsWith(want)), `${want} was detected (got ${cited.join(', ')})`);
    assert(result.flashcards.length >= 3, 'has flashcards');
    assert(result.flashcards.filter((f) => f.type === 'scripture').every((f) => f.back === ''), 'scripture cards carry no verse text');
    assert(result.quiz.length >= 1 && result.weekPlan.length === 6, 'quiz and 6-day plan');
    console.log(`  ${timed.length} timestamps match segment starts; references: ${cited.join(', ')}`);
    console.log(`  ${result.flashcards.length} flashcards (${[...new Set(result.flashcards.map((f) => f.type))].join(', ')}), ${result.quiz.length} quiz questions, ${result.weekPlan.length} plan days`);
    if (process.env.SMOKE_SAVE) writeFileSync(process.env.SMOKE_SAVE, JSON.stringify(status, null, 2));

    step('POST /v1/chat');
    const chat = ChatResponseSchema.parse(
      await postJson('/v1/chat', {
        messages: [{ role: 'user', content: 'What did the pastor mean by "God is not finished"?' }],
        context: { kind: 'sermon', title: result.title, summary: result.bigIdea, transcript: transcript.map((s) => s.text).join(' ') },
        translation: 'KJV',
      }),
    );
    chat.verses.forEach((v, i) => checkRef(v, `chat.verses[${i}]`));
    console.log(`  ${chat.reply.slice(0, 160).replace(/\s+/g, ' ')}…`);
    console.log(`  verses: ${chat.verses.map(formatRef).join(', ') || '(none)'}; followUps: ${chat.followUps.length}`);

    step('POST /v1/study');
    const study = StudyResponseSchema.parse(
      await postJson('/v1/study', {
        ref: { book: 45, chapter: 8, verseStart: 28, verseEnd: 28 },
        passageText:
          'And we know that all things work together for good to them that love God, to them who are the called according to his purpose.',
        translation: 'KJV',
      }),
    );
    study.crossReferences.forEach((c, i) => checkRef(c.ref, `study.crossReferences[${i}]`));
    console.log(`  "${study.title}"; cross-references: ${study.crossReferences.map((c) => formatRef(c.ref)).join(', ')}`);

    step('POST /v1/devotional');
    const devo = DevotionalResponseSchema.parse(await postJson('/v1/devotional', { date: '2026-11-29', translation: 'KJV', sermonTheme: result.bigIdea }));
    checkRef(devo.ref, 'devotional.ref');
    console.log(`  ${formatRef(devo.ref)}: "${devo.teachingTitle}" (${devo.teaching.split(/\s+/).length} words)`);

    console.log('\nAll checks passed.');
  } finally {
    rmSync(dir, { recursive: true, force: true });
    console.log(`(deleted ${dir})`);
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
