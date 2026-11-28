import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import { buildDeps, type Deps } from '../src/deps.js';
import type { JsonRequest, LlmClient } from '../src/llm/client.js';
import { silentLogger } from '../src/log.js';
import type { NoteEvent } from '../src/arranger/index.js';
import type { NoteTranscriber } from '../src/transcribe/basicPitch.js';
import { odeToJoyNotes, renderPiano, wavBytes } from './synth.js';

type Handler = (req: JsonRequest<unknown>) => unknown;

/** LLM stand-in: answers per schema name, validating like the real client does. */
export class FakeLlm implements LlmClient {
  readonly configured = true;
  readonly calls: string[] = [];
  constructor(private readonly handlers: Record<string, Handler>) {}
  async completeJson<T>(req: JsonRequest<T>): Promise<T> {
    this.calls.push(req.name);
    const h = this.handlers[req.name];
    if (!h) throw new Error(`FakeLlm has no handler for ${req.name}`);
    const value = req.schema.parse(await h(req as JsonRequest<unknown>));
    req.onUsage?.({ model: 'google/gemini-2.5-flash-lite', inTokens: 400, outTokens: 40 });
    return value;
  }
}

/** Basic Pitch stand-in: returns Ode to Joy's notes (or whatever `respond` gives) for any audio. */
export class FakeTranscriber implements NoteTranscriber {
  backend: string | null = 'fake';
  calls = 0;
  constructor(private readonly respond: (samples: Float32Array) => NoteEvent[] = () => odeEvents()) {}
  async init() {
    return this.backend;
  }
  async transcribe(samples: Float32Array, onProgress?: (f: number) => void) {
    this.calls++;
    onProgress?.(0.5);
    onProgress?.(1);
    return this.respond(samples);
  }
}

export function odeEvents(bpm = 128): NoteEvent[] {
  const { melody, accomp } = odeToJoyNotes(bpm);
  return [...melody, ...accomp].map((n) => ({ t0: n.time, t1: n.time + n.duration, pitch: n.midi, amp: n.velocity })).sort((a, b) => a.t0 - b.t0);
}

let wavCache: Buffer | null = null;
/** A short synthetic piano WAV (first 12 s of Ode to Joy). */
export function testWav(seconds = 12): Buffer {
  if (wavCache && seconds === 12) return wavCache;
  const { melody, accomp } = odeToJoyNotes(128);
  const notes = [...melody, ...accomp].filter((n) => n.time < seconds - 0.5);
  const buf = wavBytes(renderPiano(notes, seconds, 22050), 22050);
  if (seconds === 12) wavCache = buf;
  return buf;
}

export function silentWav(seconds: number): Buffer {
  return wavBytes(new Float32Array(Math.round(seconds * 22050)), 22050);
}

const dirs: string[] = [];

export function setup(env: Record<string, string> = {}, opts: { llm?: LlmClient; transcriber?: NoteTranscriber; fetch?: typeof fetch; now?: () => number } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'keyleaf-test-'));
  dirs.push(dir);
  const config = loadConfig({ OPENROUTER_API_KEY: 'test', DATA_DIR: dir, TMP_DIR: dir, LOG_LEVEL: 'error', ...env });
  const llm =
    opts.llm ??
    new FakeLlm({
      coach_tip: () => ({ tip: 'Bars 2 to 3 slowed you down most. Loop them at 60% twice.', focus: { from: 2, to: 3 }, next: 'loop' }),
      song_title: () => ({ title: 'Gurenge', artist: 'LiSA' }),
    });
  const transcriber = opts.transcriber ?? new FakeTranscriber();
  const deps: Deps = buildDeps(config, silentLogger, { llm, transcriber, ...(opts.fetch ? { fetch: opts.fetch } : {}), ...(opts.now ? { now: opts.now } : {}) });
  const app = createApp(deps);
  return { app, deps, config, dir };
}

export function cleanup() {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
}

type App = ReturnType<typeof setup>['app'];

export async function login(app: App, deviceId = 'device-0001') {
  const res = await app.request('/v1/auth/anonymous', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ deviceId }) });
  const body = (await res.json()) as { token: string; userId: string; freeSongAvailable: boolean };
  return { ...body, headers: { Authorization: `Bearer ${body.token}` } };
}

export function songForm(fields: Record<string, string>, file: Buffer | null, name = 'Ode to Joy (piano cover).wav', type = 'audio/wav') {
  const fd = new FormData();
  for (const [k, v] of Object.entries(fields)) fd.append(k, v);
  if (file) fd.append('file', new Blob([new Uint8Array(file)], { type }), name);
  return fd;
}

export async function waitFor(app: App, songId: string, headers: Record<string, string>, until = (s: string) => s === 'ready' || s === 'failed', timeoutMs = 15_000) {
  const end = Date.now() + timeoutMs;
  for (;;) {
    const res = await app.request(`/v1/songs/${songId}`, { headers });
    const body = (await res.json()) as { status: string } & Record<string, unknown>;
    if (until(body.status)) return body;
    if (Date.now() > end) throw new Error(`song ${songId} still ${body.status}`);
    await new Promise((r) => setTimeout(r, 30));
  }
}
