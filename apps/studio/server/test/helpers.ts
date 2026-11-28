import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import type { AuthResponse, PreviewEvent } from '../src/contract.js';
import { buildDeps, type Overrides } from '../src/deps.js';
import { silentLogger } from '../src/log.js';
import type { PushMessage } from '../src/push/expo.js';

const dirs: string[] = [];

export type TestApp = Awaited<ReturnType<typeof setup>>;

/** A full server on a temp directory with the mock provider at zero delay. */
export async function setup(env: Record<string, string> = {}, o: Overrides = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'proofreel-test-'));
  dirs.push(dir);
  const config = loadConfig({
    DATA_DIR: dir,
    MOCK_DELAY_SCALE: '0',
    REVENUECAT_WEBHOOK_AUTH: 'rc_hook_secret',
    OPENROUTER_WEBHOOK_SECRET: 'or_hook_secret',
    AUTH_SECRET: 'test-secret',
    PUBLIC_BASE_URL: 'http://test.local',
    ...env,
  });
  const pushes: { token: string; msg: PushMessage }[] = [];
  const deps = await buildDeps(config, silentLogger, {
    push: async (token, msg) => {
      pushes.push({ token, msg });
      return true;
    },
    ...o,
  });
  await deps.worker.start();
  const app = createApp(deps);

  async function call<T = any>(method: string, path: string, token?: string, body?: unknown, headers: Record<string, string> = {}) {
    const res = await app.request(path, {
      method,
      headers: { ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...(token ? { authorization: `Bearer ${token}` } : {}), ...headers },
      ...(body !== undefined ? { body: typeof body === 'string' ? body : JSON.stringify(body) } : {}),
    });
    const text = await res.text();
    let json: any = null;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = text;
    }
    return { status: res.status, json: json as T, headers: res.headers };
  }

  async function anon(deviceId = `dev-${Math.random().toString(36).slice(2, 12)}`, tz = 'UTC') {
    const r = await call<AuthResponse>('POST', '/v1/auth/anonymous', undefined, { deviceId, tz });
    if (r.status !== 200) throw new Error(`auth failed ${r.status}`);
    return r.json;
  }

  async function previews(token: string, body: Record<string, unknown>) {
    const res = await app.request('/v1/previews', { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
    const text = await res.text();
    const events = text
      .split('\n')
      .filter((l) => l.startsWith('data: '))
      .map((l) => JSON.parse(l.slice(6)) as PreviewEvent);
    return { status: res.status, events, contentType: res.headers.get('content-type') };
  }

  /** Previews, then quote, preflight and render from tile `pick`. Waits until the render is done. */
  async function clip(token: string, opts: { prompt?: string; tier?: string; durationS?: number; aspect?: string; pick?: number; motion?: string } = {}) {
    const prompt = opts.prompt ?? 'my dog as a chef flipping pancakes';
    const aspect = opts.aspect ?? '9:16';
    const set = await previews(token, { prompt, mode: 'video', aspect });
    const plan = set.events.find((e) => e.type === 'plan') as Extract<PreviewEvent, { type: 'plan' }> | undefined;
    if (!plan) throw new Error(`no plan: ${JSON.stringify(set.events)}`);
    const tiles = set.events.filter((e) => e.type === 'tile') as Extract<PreviewEvent, { type: 'tile' }>[];
    const tile = tiles.find((t) => t.index === (opts.pick ?? 0)) ?? tiles[0]!;
    const q = await call('POST', '/v1/quote', token, { kind: 'render', tier: opts.tier ?? 'standard', durationS: opts.durationS ?? 4, aspect, audio: false });
    const pf = await call('POST', '/v1/preflight', token, { quoteId: q.json.quoteId, prompt, motionPrompt: opts.motion ?? plan.motionPrompts[tile.index], referenceAssetIds: [], previewId: tile.previewId, mode: 'video' });
    const r = await call('POST', '/v1/renders', token, {
      quoteId: q.json.quoteId,
      ideaId: plan.ideaId,
      previewId: tile.previewId,
      prompt,
      motionPrompt: opts.motion ?? plan.motionPrompts[tile.index],
      tier: opts.tier ?? 'standard',
      durationS: opts.durationS ?? 4,
      aspect,
      audio: false,
    });
    let final = null;
    if (r.status === 201) {
      await deps.worker.settle(r.json.renderId);
      final = (await call('GET', `/v1/renders/${r.json.renderId}`, token)).json;
    }
    return { set, plan, tile, quote: q, preflight: pf, render: r, final };
  }

  return { app, deps, config, dir, call, anon, previews, clip, pushes };
}

export function cleanupAll() {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
}
