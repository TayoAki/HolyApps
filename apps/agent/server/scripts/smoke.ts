/**
 * Live smoke test (real OpenRouter calls, real money: about $0.15 a run).
 *
 *   OPENROUTER_API_KEY=... npm run smoke [-- <out-dir>]
 *
 * Runs five starter tasks on Fast and Auto through the real HTTP app (in process, fresh temp
 * database), answers any question with its default, then opens every delivered file (XLSX via
 * ExcelJS, PDF via pdf.js, DOCX via mammoth) and prints plan latency, credits and dollars per task.
 * Never runs Best, decks or image generation. A spend cap (SMOKE_USD_CAP, default 0.40) applies
 * on top of OPENROUTER_DAILY_USD_CAP, so a runaway loop stops early.
 */
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config.js';
import type { AuthResponse, FileResponse, PlanResponse, Task, TaskResponse } from '../src/contract.js';
import { PRODUCTS } from '../src/contract.js';
import { ConsoleMailer } from '../src/auth/service.js';
import { buildDeps } from '../src/deps.js';
import { createLogger } from '../src/log.js';
import { docxText, pdfPlainText, xlsxTables } from '../src/agent/readers.js';

type Case = { name: string; mode: 'fast' | 'auto'; templateId?: string; useSample?: boolean; prompt: string };

const CASES: Case[] = [
  { name: 'receipts', mode: 'auto', templateId: 'expense-sheet', useSample: true, prompt: '' },
  { name: 'clean-csv', mode: 'fast', templateId: 'clean-csv', useSample: true, prompt: '' },
  { name: 'pipeline', mode: 'fast', templateId: 'pipeline-summary', useSample: true, prompt: '' },
  { name: 'market-brief', mode: 'auto', templateId: 'market-brief', prompt: 'Write a 2-page market brief with sources on: US home espresso machines' },
  { name: 'proposal', mode: 'fast', prompt: 'Write a one-page proposal (Word) for a 3-month social media retainer for a local bakery: scope, timeline, price $1,500 a month, next steps.' },
];

const out = process.argv[2] ?? mkdtempSync(join(tmpdir(), 'offload-smoke-out-'));
mkdirSync(out, { recursive: true });
const dataDir = mkdtempSync(join(tmpdir(), 'offload-smoke-'));
const env: Record<string, string | undefined> = { ...process.env, DATA_DIR: dataDir, PUBLIC_BASE_URL: 'http://smoke.local', DEMO_MODEL: 'false', OPENROUTER_DAILY_USD_CAP: process.env.SMOKE_USD_CAP ?? '0.40' };
env.OPENROUTER_API_KEY ||= 'sk-or-proxy-injected';
const config = loadConfig(env);
const log = createLogger((process.env.LOG_LEVEL as 'info' | 'warn' | undefined) ?? 'warn');
const mailer = new ConsoleMailer(log, false);
const deps = buildDeps(config, log, { mailer });
const app = createApp(deps);

const call = async <T>(method: string, path: string, headers: Record<string, string>, body?: unknown): Promise<T> => {
  const res = await app.request(path, { method, headers, ...(body !== undefined ? { body: JSON.stringify(body) } : {}) });
  const data = (await res.json()) as T & { error?: { message?: string } };
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${data.error?.message ?? ''}`);
  return data;
};

async function signIn(): Promise<Record<string, string>> {
  const email = 'smoke@example.com';
  const h = { 'Content-Type': 'application/json' };
  await call('POST', '/v1/auth/email/start', h, { email });
  const code = mailer.sent.at(-1)!.code;
  const auth = await call<AuthResponse>('POST', '/v1/auth/email/verify', h, { email, code });
  const headers = { ...h, Authorization: `Bearer ${auth.token}` };
  // Pro (10 tasks at once) through the sandbox purchase path, so the five run side by side.
  await call('POST', '/v1/dev/purchase', headers, { productId: PRODUCTS.proMonthly });
  return headers;
}

async function openFile(headers: Record<string, string>, id: string, name: string): Promise<string> {
  const f = await call<FileResponse>('GET', `/v1/files/${id}`, headers);
  const res = await app.request(new URL(f.url).pathname + new URL(f.url).search);
  if (!res.ok) throw new Error(`download ${name} → ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  writeFileSync(join(out, name), buf);
  for (const [i, page] of f.pages.slice(0, 2).entries()) {
    const p = await app.request(new URL(page).pathname + new URL(page).search);
    if (p.ok) writeFileSync(join(out, `${name}.page${i + 1}.png`), Buffer.from(await p.arrayBuffer()));
  }
  const kind = f.file.kind;
  if (kind === 'xlsx') {
    const tables = await xlsxTables(buf);
    return `xlsx ${tables.map((t) => `${t.name}: ${t.rows.length} rows × ${t.columns.length} cols`).join('; ')}`;
  }
  if (kind === 'pdf') {
    const t = await pdfPlainText(buf);
    return `pdf ${t.pages} page(s), ${t.text.length} chars`;
  }
  if (kind === 'docx') return `docx ${(await docxText(buf)).length} chars, ${f.pages.length} page image(s)`;
  return `${kind} ${buf.length} bytes`;
}

async function runCase(headers: Record<string, string>, c: Case) {
  const t0 = Date.now();
  const plan = await call<PlanResponse>('POST', '/v1/tasks/plan', headers, { prompt: c.prompt, mode: c.mode, ...(c.templateId ? { templateId: c.templateId } : {}), ...(c.useSample ? { useSample: true } : {}), locale: 'en' });
  const planMs = Date.now() - t0;
  if (plan.refusal) return { c, planMs, status: 'refused', detail: plan.refusal.reason };
  const answers = Object.fromEntries((plan.clarify ?? []).map((q) => [q.id, q.options[0] ?? '']));
  let { task } = await call<TaskResponse>('POST', '/v1/tasks', headers, { draftId: plan.draftId, answers });
  const started = Date.now();
  const deadline = started + 8 * 60_000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 1500));
    task = (await call<TaskResponse>('GET', `/v1/tasks/${task.id}`, headers)).task;
    if (task.status === 'needs_you') {
      const q = task.questions.find((x) => !x.answer && !x.answeredBy);
      if (q) await call('POST', `/v1/tasks/${task.id}/answer`, headers, { questionId: q.id, answer: q.default ?? q.options[0] ?? null, skip: !q.default && !q.options[0] });
      const a = task.approvals.find((x) => !x.decision);
      if (a) await call('POST', `/v1/tasks/${task.id}/approve`, headers, { approvalId: a.id, decision: 'approve' });
    }
    if (task.status === 'done' || task.status === 'failed' || task.status === 'canceled') break;
  }
  const files: string[] = [];
  for (const f of task.outputs) files.push(`${f.name}: ${await openFile(headers, f.id, f.name).catch((e: Error) => `OPEN FAILED ${e.message}`)}`);
  const usd = deps.store.sql.get<{ t: number }>('SELECT COALESCE(SUM(cost_usd), 0) AS t FROM llm_calls WHERE task_id = ?', task.id)!.t;
  const models = deps.store.sql.all<{ model: string; purpose: string; n: number }>('SELECT model, purpose, COUNT(*) AS n FROM llm_calls WHERE task_id = ? GROUP BY model, purpose', task.id);
  return { c, planMs, status: task.status, task, runS: Math.round((Date.now() - started) / 1000), usd, models, files };
}

const headers = await signIn();
const results = await Promise.all(CASES.map((c) => runCase(headers, c).catch((e: Error) => ({ c, planMs: 0, status: 'error', detail: e.message }))));
let total = 0;
let ok = 0;
for (const r of results) {
  console.log(`\n■ ${r.c.name} (${r.c.mode}) — ${r.status}, plan ${r.planMs} ms`);
  if ('task' in r && r.task) {
    const t: Task = r.task;
    total += r.usd;
    if (t.status === 'done' && r.files.length && !r.files.some((f) => f.includes('FAILED'))) ok++;
    console.log(`  "${t.title}" · ${r.runS}s · estimate ${t.estimate.creditsLow}–${t.estimate.creditsHigh} · charged ${t.cost.charged} (refunded ${t.cost.refunded}) · $${r.usd.toFixed(4)}`);
    console.log(`  headline: ${t.headline ?? '—'}${t.failure ? ` · failure: ${t.failure.reason} ${t.failure.message}` : ''}${t.partial ? ' · partial' : ''}`);
    console.log(`  sources: ${t.sources.length} · models: ${r.models.map((m) => `${m.purpose}=${m.model}×${m.n}`).join(', ')}`);
    for (const f of r.files) console.log(`  ↳ ${f}`);
  } else if ('detail' in r) console.log(`  ${r.detail}`);
}
const planUsd = deps.store.sql.get<{ t: number }>("SELECT COALESCE(SUM(cost_usd), 0) AS t FROM llm_calls WHERE purpose = 'plan'")!.t;
const all = deps.store.sql.get<{ t: number }>('SELECT COALESCE(SUM(cost_usd), 0) AS t FROM llm_calls')!.t;
console.log(`\n${ok}/${CASES.length} delivered files that open · tasks $${total.toFixed(4)} · planning $${planUsd.toFixed(4)} · all calls $${all.toFixed(4)}`);
console.log(`files: ${out}`);
await deps.close();
process.exit(ok === CASES.length ? 0 : 1);
