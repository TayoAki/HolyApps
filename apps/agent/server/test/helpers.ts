import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import type { AuthResponse } from '../src/contract.js';
import { Store } from '../src/db/store.js';
import { buildDeps, type Overrides } from '../src/deps.js';
import type { ChatRequest, ChatResult, ModelClient, ToolCallMsg } from '../src/llm/client.js';
import { silentLogger } from '../src/log.js';
import { ConsoleMailer } from '../src/auth/service.js';

let callSeq = 0;
/** A tool call as the model would send it. */
export function tc(name: string, args: Record<string, unknown>): ToolCallMsg {
  return { id: `call_${++callSeq}`, type: 'function', function: { name, arguments: JSON.stringify(args) } };
}

export type FakeReply = { content?: string | null; toolCalls?: ToolCallMsg[]; costUsd?: number; annotations?: ChatResult['annotations'] };
export type Handler = (req: ChatRequest, n: number) => FakeReply | Promise<FakeReply>;

/**
 * Model stand-in: answers per call purpose ("plan", "run", "web_search", "vision", …).
 * A "run" handler gets the call number so tests script a whole agent run turn by turn.
 */
export class FakeModel implements ModelClient {
  readonly configured = true;
  readonly calls: ChatRequest[] = [];
  private readonly counts = new Map<string, number>();
  constructor(public handlers: Record<string, Handler>) {}
  async chat(req: ChatRequest): Promise<ChatResult> {
    this.calls.push(req);
    const n = (this.counts.get(req.ctx.purpose) ?? 0) + 1;
    this.counts.set(req.ctx.purpose, n);
    const h = this.handlers[req.ctx.purpose];
    if (!h) throw new Error(`FakeModel has no handler for ${req.ctx.purpose}`);
    if (req.signal?.aborted) throw new Error('aborted');
    const r = await h(req, n);
    return {
      content: r.content ?? null,
      toolCalls: r.toolCalls ?? [],
      annotations: r.annotations ?? [],
      citations: [],
      finishReason: r.toolCalls?.length ? 'tool_calls' : 'stop',
      model: req.models[0] ?? 'fake',
      usage: { inTokens: 1000, outTokens: 200, costUsd: r.costUsd ?? 0.002 },
    };
  }
  count(purpose: string) {
    return this.counts.get(purpose) ?? 0;
  }
}

/** Every hostname resolves to a public address unless it says otherwise. */
export const publicResolve = (async (host: string) => {
  if (/internal|private/.test(host)) return [{ address: '10.0.0.5', family: 4 }];
  return [{ address: '93.184.216.34', family: 4 }];
}) as never;

export function fakeFetch(pages: Record<string, { status?: number; type?: string; body: string; headers?: Record<string, string> }>): typeof fetch {
  return (async (input: string | URL | Request) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    if (url.startsWith('https://exp.host/')) return new Response(JSON.stringify({ data: [{ status: 'ok' }] }), { status: 200, headers: { 'content-type': 'application/json' } });
    const p = pages[url];
    if (!p) return new Response('not found', { status: 404 });
    return new Response(p.body, { status: p.status ?? 200, headers: { 'content-type': p.type ?? 'text/html', ...(p.headers ?? {}) } });
  }) as typeof fetch;
}

const dirs: string[] = [];
export function tempDir(): string {
  const d = mkdtempSync(join(tmpdir(), 'offload-test-'));
  dirs.push(d);
  return d;
}
export function cleanup() {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
}

export function setup(opts: { env?: Record<string, string>; model?: FakeModel; overrides?: Overrides } = {}) {
  const dir = tempDir();
  const config = loadConfig({ OPENROUTER_API_KEY: 'test', DATA_DIR: dir, PUBLIC_BASE_URL: 'http://api.test', RESPECT_ROBOTS: 'false', ...opts.env });
  const model = opts.model ?? new FakeModel({});
  const mailer = new ConsoleMailer(silentLogger, false);
  const deps = buildDeps(config, silentLogger, { model, store: Store.open(':memory:'), fetch: fakeFetch({}), resolve: publicResolve, recordPush: true, mailer, ...opts.overrides });
  const app = createApp(deps);
  return { app, deps, model, config, mailer };
}

export type TestApp = ReturnType<typeof setup>;

/** Signs in with an email code and returns the bearer headers. */
export async function signIn(t: TestApp, email = 'ana@example.com'): Promise<{ headers: Record<string, string>; auth: AuthResponse }> {
  await t.app.request('/v1/auth/email/start', { method: 'POST', body: JSON.stringify({ email }), headers: { 'Content-Type': 'application/json' } });
  const code = [...t.mailer.sent].reverse().find((s) => s.email === email)!.code;
  const res = await t.app.request('/v1/auth/email/verify', { method: 'POST', body: JSON.stringify({ email, code }), headers: { 'Content-Type': 'application/json' } });
  const auth = (await res.json()) as AuthResponse;
  return { headers: { Authorization: `Bearer ${auth.token}`, 'Content-Type': 'application/json' }, auth };
}

export async function json<T = Record<string, unknown>>(res: Response): Promise<T> {
  return (await res.json()) as T;
}

export function post(t: TestApp, path: string, headers: Record<string, string>, body: unknown = {}) {
  return t.app.request(path, { method: 'POST', headers, body: JSON.stringify(body) });
}

/** Waits for the queue to drain (runs finish or pause). */
export async function settle(t: TestApp) {
  for (let i = 0; i < 5; i++) {
    await t.deps.queue.idle();
    await new Promise((r) => setTimeout(r, 5));
  }
}

/** A mono test tone with ffmpeg (voice tests). */
export function makeTone(seconds: number, dir = tempDir(), name = 'tone.m4a', silent = false): string {
  const path = join(dir, name);
  const src = silent ? `anullsrc=r=16000:cl=mono:d=${seconds}` : `sine=frequency=440:duration=${seconds}`;
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'lavfi', '-i', src, ...(silent ? ['-t', String(seconds)] : []), '-ac', '1', '-c:a', 'aac', '-b:a', '32k', path]);
  return path;
}
