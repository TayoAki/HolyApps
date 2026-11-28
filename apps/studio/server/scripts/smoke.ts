/**
 * End-to-end check against a running server (any provider). With GEN_PROVIDER=openrouter it
 * makes real, paid calls: about $0.30 for the default steps (4 FLUX.3 Klein previews, one
 * Seedream poster, one 4 s Draft clip and one 4 s Standard clip on Grok Imagine 1.5 Lite,
 * plus a few GPT-6 Luna calls). Start the server with a low OPENROUTER_DAILY_USD_CAP.
 *
 *   SMOKE_BASE_URL=http://localhost:8802 SMOKE_STEPS=previews,help,poster,draft,standard SMOKE_SAVE_DIR=./out npm run smoke
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const BASE = process.env.SMOKE_BASE_URL ?? 'http://localhost:8802';
const STEPS = new Set((process.env.SMOKE_STEPS ?? 'previews,help,poster,draft,standard').split(','));
const SAVE = process.env.SMOKE_SAVE_DIR;
if (SAVE) mkdirSync(SAVE, { recursive: true });

let token = '';
async function call<T = any>(method: string, path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${JSON.stringify(json)}`);
  return json as T;
}
async function save(url: string, name: string) {
  if (!SAVE) return;
  const res = await fetch(url);
  writeFileSync(join(SAVE, name), Buffer.from(await res.arrayBuffer()));
}
const t0 = Date.now();
const log = (...a: unknown[]) => console.log(`[${((Date.now() - t0) / 1000).toFixed(1)}s]`, ...a);

async function render(previewId: string, ideaId: string, prompt: string, motionPrompt: string, tier: 'draft' | 'standard', name: string) {
  const q = await call('POST', '/v1/quote', { kind: 'render', tier, durationS: 4, aspect: '9:16', audio: false });
  log(`quote ${tier}: ${q.seconds} s, uses`, q.uses, 'enough', q.enough);
  const pf = await call('POST', '/v1/preflight', { quoteId: q.quoteId, prompt, motionPrompt, referenceAssetIds: [], previewId, mode: 'video' });
  log('preflight', pf.decision, pf.model.id, JSON.stringify(pf.promptSent));
  const r = await call('POST', '/v1/renders', { quoteId: q.quoteId, ideaId, previewId, prompt, motionPrompt, tier, durationS: 4, aspect: '9:16', audio: false });
  log('render', r.renderId, 'charged', r.chargedSeconds);
  for (;;) {
    await new Promise((res) => setTimeout(res, 5000));
    const s = await call('GET', `/v1/renders/${r.renderId}`);
    log(`  ${s.status} ${s.stage ?? ''} ${Math.round((s.progress ?? 0) * 100)}% eta ${s.etaS ?? '-'}`);
    if (['ready', 'failed', 'refunded', 'cancelled'].includes(s.status)) {
      if (s.status === 'ready') {
        await save(s.videoUrl, `${name}.mp4`);
        await save(s.exportUrl, `${name}-export.mp4`);
      } else log('  error', s.error, 'refund', s.refund);
      return s;
    }
  }
}

async function main() {
  log('health', await call('GET', '/health'));
  const auth = await call('POST', '/v1/auth/anonymous', { deviceId: `smoke-${Date.now()}`, tz: 'America/Los_Angeles' });
  token = auth.token;
  const prompt = 'A golden retriever in a tiny chef hat flips a pancake in a sunny kitchen, playful, warm light';
  let previewId = '';
  let ideaId = '';
  let motion = '';

  if (STEPS.has('previews')) {
    const res = await fetch(`${BASE}/v1/previews`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ prompt, mode: 'video', aspect: '9:16' }) });
    const text = await res.text();
    const events = text.split('\n').filter((l) => l.startsWith('data: ')).map((l) => JSON.parse(l.slice(6)));
    for (const e of events) {
      if (e.type === 'plan') log('plan', e.framePrompts.map((p: string) => p.slice(0, 70)));
      else if (e.type === 'tile') {
        log('tile', e.index, `${e.w}x${e.h}`);
        await save(e.url, `preview-${e.index}.jpg`);
      } else log(e.type, JSON.stringify(e).slice(0, 200));
    }
    const plan = events.find((e) => e.type === 'plan');
    const tile = events.find((e) => e.type === 'tile');
    if (plan && tile) {
      previewId = tile.previewId;
      ideaId = plan.ideaId;
      motion = plan.motionPrompts[tile.index];
      if (SAVE) writeFileSync(join(SAVE, 'plan.json'), JSON.stringify(plan, null, 2));
    }
  }
  if (STEPS.has('help')) log('prompt help', (await call('POST', '/v1/prompt/help', { prompt: 'dog chef pancakes', mode: 'video' })).options);
  if (STEPS.has('poster')) {
    const img = await call('POST', '/v1/images', { prompt: 'A bold flyer for a neighborhood bake sale, headline text reads "BAKE SALE" and smaller text "Sat 10am - Oak Park", pastel colors, flat illustration', aspect: '3:4', mode: 'poster', hd: true });
    log('poster', `${img.w}x${img.h}`, 'charged', img.chargedPreviews, 'previews');
    await save(img.url, 'poster.jpg');
  }
  if (STEPS.has('draft') && previewId) await render(previewId, ideaId, prompt, motion, 'draft', 'draft');
  if (STEPS.has('standard') && previewId) {
    await call('POST', '/v1/dev/sandbox-purchase', { productId: 'com.holyapps.studio.seconds.40' }).catch((e) => log('sandbox purchase unavailable', String(e)));
    await render(previewId, ideaId, prompt, motion, 'standard', 'standard');
  }
  const ledger = await call('GET', '/v1/ledger');
  log('ledger', ledger.entries.map((e: any) => `${e.kind} ${e.seconds}s ${e.previews}p ${e.label}`));
  const me = await call('GET', '/v1/me');
  log('balance', me.balance);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
