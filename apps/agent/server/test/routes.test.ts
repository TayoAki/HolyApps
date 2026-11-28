import { readFileSync } from 'node:fs';
import JSZip from 'jszip';
import { afterAll, describe, expect, it } from 'vitest';
import type { FileListResponse, FileResponse, MeResponse, PlanResponse, ReferralResponse, Schedule, ScheduleDetailResponse, Task, UploadResponse } from '../src/contract.js';
import { PRODUCTS } from '../src/contract.js';
import { nextRun } from '../src/scheduler/rule.js';
import { cleanup, FakeModel, json, makeTone, post, settle, setup, signIn, tc, type TestApp } from './helpers.js';
import { plainDoc, sampleDeck, sampleWorkbook, tinyPng } from './fixtures.js';

afterAll(cleanup);

function upload(t: TestApp, headers: Record<string, string>, name: string, data: Buffer | string, field = 'file', path = '/v1/uploads') {
  const fd = new FormData();
  fd.append(field, new Blob([typeof data === 'string' ? Buffer.from(data) : data]), name);
  const { 'Content-Type': _ct, ...rest } = headers;
  return t.app.request(path, { method: 'POST', headers: rest, body: fd });
}

const plan = { content: JSON.stringify({ title: 'Weekly sales', steps: [{ title: 'Read the sheet', kind: 'read', count: 1, source: 'file' }, { title: 'Total by stage', kind: 'analyze', count: 1, source: null }, { title: 'Build files', kind: 'render', count: 2, source: null }], outputs: [{ kind: 'xlsx', name: 'Pipeline' }, { kind: 'pptx', name: 'Deck' }], clarify: [], language: 'en', refusal: null }) };

async function doneTask(t: TestApp, headers: Record<string, string>) {
  const p = await json<PlanResponse>(await post(t, '/v1/tasks/plan', headers, { prompt: 'Weekly sales summary', mode: 'auto', locale: 'en' }));
  const { task } = await json<{ task: Task }>(await post(t, '/v1/tasks', headers, { draftId: p.draftId }));
  await settle(t);
  return task.id;
}

function agentModel() {
  return new FakeModel({
    plan: () => plan,
    run: (_r, n) => {
      if (n % 3 === 1) return { toolCalls: [tc('make_chart', { chartId: 'c1', chart: { title: 'By stage', kind: 'bar', labels: ['A', 'B'], series: [{ name: 'x', values: [1, 2] }] } }), tc('make_xlsx', { name: 'Pipeline.xlsx', workbook: sampleWorkbook })] };
      if (n % 3 === 2) return { toolCalls: [tc('make_pptx', { name: 'Deck.pptx', deck: sampleDeck })] };
      return { toolCalls: [tc('finish', { headline: 'Pipeline ready', followUps: [] })] };
    },
    voice: (req) => {
      const part = (req.messages[1]!.content as { type: string; input_audio?: { format: string; data: string } }[])[0]!;
      expect(part.type).toBe('input_audio');
      expect(part.input_audio!.format).toBe('mp3');
      return { content: req.models[0] === 'google/gemini-2.5-flash-lite' ? 'Make a 10 slide deck about our Q4 numbers' : '' };
    },
  });
}

describe('uploads (ASK-02)', () => {
  it('accepts images, PDFs and Office files, and says what to do with others', async () => {
    const t = setup();
    const { headers } = await signIn(t);
    const png = await json<UploadResponse>(await upload(t, headers, 'receipt.png', tinyPng));
    expect(png).toMatchObject({ name: 'receipt.png', kind: 'image', mime: 'image/png', size: tinyPng.length, pages: 1 });
    expect(png.previewUrl).toContain('/blob/');
    const csv = await json<UploadResponse>(await upload(t, headers, 'deals.csv', 'a,b\n1,2\n'));
    expect(csv.kind).toBe('csv');
    const pages = await upload(t, headers, 'notes.pages', Buffer.from('PK\u0003\u0004 not really'));
    expect(pages.status).toBe(415);
    expect(await json(pages)).toEqual({ error: { code: 'unsupported_file', message: "Can't read .pages files yet. Export to PDF and try again." } });
    expect((await upload(t, headers, 'x.exe', Buffer.from('MZ....'))).status).toBe(415);
    const nofile = await t.app.request('/v1/uploads', { method: 'POST', headers: { Authorization: headers.Authorization! }, body: new FormData() });
    expect(nofile.status).toBe(400);
    expect((await upload(t, {}, 'receipt.png', tinyPng)).status).toBe(401);
  });

  it('refuses files over the size limit', async () => {
    const t = setup({ env: { MAX_UPLOAD_MB: '1' } });
    const { headers } = await signIn(t);
    const res = await upload(t, headers, 'big.png', Buffer.concat([tinyPng, Buffer.alloc(1_700_000)]));
    expect(res.status).toBe(413);
  });

  it("can't attach someone else's file to a task", async () => {
    const t = setup({ model: new FakeModel({ plan: () => plan }) });
    const a = await signIn(t, 'a@example.com');
    const b = await signIn(t, 'b@example.com');
    const f = await json<UploadResponse>(await upload(t, a.headers, 'r.png', tinyPng));
    expect((await post(t, '/v1/tasks/plan', b.headers, { prompt: 'x', fileIds: [f.fileId], mode: 'auto', locale: 'en' })).status).toBe(400);
  });
});

describe('voice (ASK-03)', () => {
  it('transcribes a recording through the audio model', async () => {
    const t = setup({ model: agentModel() });
    const { headers } = await signIn(t);
    const res = await upload(t, headers, 'task.m4a', readFileSync(makeTone(2)), 'audio', '/v1/voice');
    expect(await json(res)).toEqual({ text: 'Make a 10 slide deck about our Q4 numbers' });
  });
  it('says so when it hears nothing', async () => {
    const t = setup({ model: new FakeModel({ voice: () => ({ content: '' }) }) });
    const { headers } = await signIn(t);
    const res = await upload(t, headers, 'task.m4a', readFileSync(makeTone(2, undefined, 'quiet.m4a', true)), 'audio', '/v1/voice');
    expect(res.status).toBe(422);
    expect(await json(res)).toEqual({ error: { code: 'no_speech', message: "Didn't catch that. Try again or type it." } });
  });
  it('refuses clips over 2 minutes and non-audio', async () => {
    const t = setup({ model: agentModel(), env: { MAX_VOICE_SECONDS: '5' } });
    const { headers } = await signIn(t);
    expect((await upload(t, headers, 'long.m4a', readFileSync(makeTone(9)), 'audio', '/v1/voice')).status).toBe(413);
    expect((await upload(t, headers, 'x.m4a', Buffer.from('not audio at all'), 'audio', '/v1/voice')).status).toBe(400);
  });
});

describe('files (OUT-02 to OUT-06, TASK-02)', () => {
  it('lists, views, shares by link, revokes, re-themes and deletes', async () => {
    const t = setup({ model: agentModel() });
    const { headers } = await signIn(t);
    const taskId = await doneTask(t, headers);
    const all = await json<FileListResponse>(await t.app.request('/v1/files', { headers }));
    expect(all.items.map((f) => f.kind).sort()).toEqual(['image', 'pptx', 'xlsx']);
    expect(all.items.find((f) => f.kind === 'xlsx')!.taskTitle).toBe('Weekly sales');
    expect((await json<FileListResponse>(await t.app.request('/v1/files?kind=slides', { headers }))).items).toHaveLength(1);
    expect((await json<FileListResponse>(await t.app.request('/v1/files?kind=excel', { headers }))).items).toHaveLength(1);
    expect((await json<FileListResponse>(await t.app.request('/v1/files?q=deck', { headers }))).items).toHaveLength(1);
    expect((await json<FileListResponse>(await t.app.request('/v1/files?kind=uploads', { headers }))).items).toHaveLength(0);

    const deck = all.items.find((f) => f.kind === 'pptx')!;
    const view = await json<FileResponse>(await t.app.request(`/v1/files/${deck.id}`, { headers }));
    expect(view.deck!.slides).toHaveLength(sampleDeck.slides.length);
    expect(view.pages).toHaveLength(sampleDeck.slides.length);
    expect(view.pdfUrl).toContain('.pdf');

    // OUT-04 change theme without re-running
    const themed = await json<FileResponse>(await post(t, `/v1/files/${deck.id}/theme`, headers, { theme: 'slate' }));
    expect(themed.deck!.theme).toBe('slate');
    expect((await post(t, `/v1/files/${all.items.find((f) => f.kind === 'xlsx')!.id}/theme`, headers, { theme: 'slate' })).status).toBe(400);

    // OUT-06 share a link instead: public, noindex, revocable
    const { url } = await json<{ url: string }>(await post(t, `/v1/files/${deck.id}/link`, headers));
    expect(url).toMatch(/^http:\/\/api\.test\/s\//);
    const pub = await t.app.request(url.replace('http://api.test', ''));
    expect(pub.status).toBe(200);
    expect(pub.headers.get('x-robots-tag')).toContain('noindex');
    expect((await json<FileListResponse>(await t.app.request('/v1/files?kind=slides', { headers }))).items[0]!.linkActive).toBe(true);
    await t.app.request(`/v1/files/${deck.id}/link`, { method: 'DELETE', headers });
    expect((await t.app.request(url.replace('http://api.test', ''))).status).toBe(404);

    // Signed URLs: tampered or expired links fail
    const good = view.url.replace('http://api.test', '');
    expect((await t.app.request(good)).status).toBe(200);
    expect((await t.app.request(good.replace(/sig=[^&]+/, 'sig=abc'))).status).toBe(403);
    expect((await t.app.request(good.replace(/exp=\d+/, 'exp=1000'))).status).toBe(403);

    // Someone else can't see it
    const other = await signIn(t, 'z@example.com');
    expect((await t.app.request(`/v1/files/${deck.id}`, { headers: other.headers })).status).toBe(404);

    expect((await t.app.request(`/v1/files/${deck.id}`, { method: 'DELETE', headers })).status).toBe(200);
    expect((await t.app.request(`/v1/files/${deck.id}`, { headers })).status).toBe(404);
    expect(taskId).toBeTruthy();
  });

  it('expired signed links say so', async () => {
    let now = Date.now();
    const t = setup({ model: agentModel(), overrides: { now: () => now } });
    const { headers } = await signIn(t);
    await doneTask(t, headers);
    const f = (await json<FileListResponse>(await t.app.request('/v1/files?kind=excel', { headers }))).items[0]!;
    const view = await json<FileResponse>(await t.app.request(`/v1/files/${f.id}`, { headers }));
    now += 16 * 60_000;
    const res = await t.app.request(view.url.replace('http://api.test', ''));
    expect(res.status).toBe(410);
    expect(await json(res)).toEqual({ error: { code: 'forbidden', message: 'This link has expired.' } });
  });
});

describe('schedules (AUTO-01, AUTO-02)', () => {
  it('Free can’t repeat tasks', async () => {
    const t = setup({ model: agentModel() });
    const { headers } = await signIn(t);
    const id = await doneTask(t, headers);
    const res = await post(t, `/v1/tasks/${id}/schedule`, headers, { rule: { freq: 'weekly', byDay: ['MO'], time: '08:30', tz: 'Asia/Singapore' } });
    expect(res.status).toBe(402);
    expect((await json<{ error: { code: string } }>(res)).error.code).toBe('plan_required');
  });

  it('Plus repeats a finished task on its rule, runs it on time and skips when credits are short', async () => {
    let now = Date.UTC(2026, 10, 30, 0, 0); // Monday 08:00 Singapore
    const t = setup({ model: agentModel(), overrides: { now: () => now } });
    const { headers, auth } = await signIn(t);
    await post(t, '/v1/dev/purchase', headers, { productId: PRODUCTS.plusMonthly });
    const id = await doneTask(t, headers);
    expect((await post(t, `/v1/tasks/${id}/schedule`, headers, { rule: { freq: 'weekly', byDay: ['MO'], time: '25:00', tz: 'Asia/Singapore' } })).status).toBe(400);
    expect((await post(t, `/v1/tasks/${id}/schedule`, headers, { rule: { freq: 'weekly', byDay: ['MO'], time: '08:30', tz: 'Mars/Base' } })).status).toBe(400);
    const { schedule } = await json<{ schedule: Schedule }>(await post(t, `/v1/tasks/${id}/schedule`, headers, { rule: { freq: 'weekly', byDay: ['MO'], time: '08:30', tz: 'Asia/Singapore' } }));
    expect(schedule.nextRunAt).toBe('2026-11-30T00:30:00.000Z');
    expect(schedule.estimatePerRun.creditsHigh).toBeGreaterThan(0);
    const list = await json<{ items: Schedule[] }>(await t.app.request('/v1/schedules', { headers }));
    expect(list.items).toHaveLength(1);

    now = Date.UTC(2026, 10, 30, 0, 31);
    await t.deps.schedules.tick();
    await settle(t);
    const detail = await json<ScheduleDetailResponse>(await t.app.request(`/v1/schedules/${schedule.id}`, { headers }));
    expect(detail.runs).toHaveLength(1);
    expect(detail.runs[0]!.status).toBe('done');
    expect(detail.schedule.nextRunAt).toBe('2026-12-07T00:30:00.000Z');
    expect(detail.schedule.lastRun!.status).toBe('done');

    // Pause, resume
    expect((await json<{ schedule: Schedule }>(await t.app.request(`/v1/schedules/${schedule.id}`, { method: 'PATCH', headers, body: JSON.stringify({ paused: true }) }))).schedule).toMatchObject({ paused: true, nextRunAt: null });
    await t.app.request(`/v1/schedules/${schedule.id}`, { method: 'PATCH', headers, body: JSON.stringify({ paused: false }) });

    // Not enough credits: the run is skipped and the user is told
    const bal = t.deps.ledger.balance(auth.user.id);
    t.deps.ledger.hold({ id: 'run_block', user_id: auth.user.id, task_id: 'x', free: 0 }, bal, 'block');
    now = Date.UTC(2026, 11, 7, 0, 31);
    await t.deps.schedules.tick();
    expect(t.deps.push.sent.at(-1)!.message.title).toBe('Skipped “Weekly sales”: not enough credits');
    // Run now
    t.deps.ledger.settle({ id: 'run_block', user_id: auth.user.id, task_id: 'x', free: 0 }, 0, 'unblock');
    expect((await json<{ taskId: string }>(await post(t, `/v1/schedules/${schedule.id}/run`, headers))).taskId).toBeTruthy();
    await settle(t);
    expect((await t.app.request(`/v1/schedules/${schedule.id}`, { method: 'DELETE', headers })).status).toBe(200);
    expect((await json<{ items: Schedule[] }>(await t.app.request('/v1/schedules', { headers }))).items).toHaveLength(0);
  });

  it('computes next runs across time zones, weekdays and month ends', () => {
    const after = Date.UTC(2026, 10, 28, 12, 0); // Sat 28 Nov 12:00 UTC
    expect(new Date(nextRun({ freq: 'daily', time: '08:30', tz: 'America/New_York' }, after)!).toISOString()).toBe('2026-11-28T13:30:00.000Z');
    expect(new Date(nextRun({ freq: 'weekly', byDay: ['MO', 'TH'], time: '09:00', tz: 'Europe/London' }, after)!).toISOString()).toBe('2026-11-30T09:00:00.000Z');
    expect(new Date(nextRun({ freq: 'monthly', byDay: ['31'], time: '07:00', tz: 'UTC' }, after)!).toISOString()).toBe('2026-11-30T07:00:00.000Z');
    // DST: London moves to BST on 29 Mar 2027
    expect(new Date(nextRun({ freq: 'daily', time: '09:00', tz: 'Europe/London' }, Date.UTC(2027, 2, 29, 0, 0))!).toISOString()).toBe('2027-03-29T08:00:00.000Z');
    expect(nextRun({ freq: 'daily', time: 'noon', tz: 'UTC' }, after)).toBeNull();
  });
});

describe('templates (ASK-05)', () => {
  it('ranks starters by work type and has about 24 in both languages', async () => {
    const t = setup();
    const { headers } = await signIn(t);
    const slides = await json<{ items: { id: string; outputs: string[]; typicalCredits: number }[] }>(await t.app.request('/v1/templates?workType=slides', { headers }));
    expect(slides.items.length).toBeGreaterThanOrEqual(24);
    expect(slides.items[0]!.id).toBe('slides-from-pdf');
    expect(slides.items.every((x) => x.typicalCredits > 0 && x.outputs.length > 0)).toBe(true);
    const zh = await json<{ items: { title: string }[] }>(await t.app.request('/v1/templates?locale=zh-Hans', { headers }));
    expect(zh.items.some((x) => x.title === '用收据生成报销表')).toBe(true);
  });
});

describe('me (ACC-01, ACC-04, ACC-05)', () => {
  it('updates preferences with validation and gating', async () => {
    const t = setup();
    const { headers } = await signIn(t);
    const patch = (body: unknown) => t.app.request('/v1/me', { method: 'PATCH', headers, body: JSON.stringify(body) });
    expect((await patch({ workType: 'research', locale: 'zh-Hans', timezone: 'Asia/Singapore', prefs: { autoDeleteDays: 30 } })).status).toBe(200);
    expect((await patch({ timezone: 'Nowhere/City' })).status).toBe(400);
    expect((await patch({ workType: 'astronaut' })).status).toBe(400);
    expect((await patch({ prefs: { mode: 'best' } })).status).toBe(402);
    const me = await json<MeResponse>(await t.app.request('/v1/me', { headers }));
    expect(me).toMatchObject({ locale: 'zh-Hans', user: { workType: 'research', timezone: 'Asia/Singapore' }, prefs: { autoDeleteDays: 30, mode: 'auto' }, limits: { parallelTasks: 1, schedules: 0, modes: ['auto', 'fast'] } });
  });

  it('exports a ZIP of tasks and files', async () => {
    const t = setup({ model: agentModel() });
    const { headers } = await signIn(t);
    await doneTask(t, headers);
    const { url } = await json<{ url: string }>(await t.app.request('/v1/me/export', { headers }));
    const zip = await JSZip.loadAsync(Buffer.from(await (await t.app.request(url.replace('http://api.test', ''))).arrayBuffer()));
    expect(Object.keys(zip.files)).toEqual(expect.arrayContaining(['account.json', 'tasks.json', 'files/Pipeline.xlsx', 'files/Deck.pptx']));
    const tasks = JSON.parse(await zip.file('tasks.json')!.async('string')) as Task[];
    expect(tasks[0]!.title).toBe('Weekly sales');
  });

  it('deletes all tasks and files, then the account (type DELETE)', async () => {
    const t = setup({ model: agentModel() });
    const { headers } = await signIn(t);
    await doneTask(t, headers);
    expect((await post(t, '/v1/me/delete-data', headers, { confirm: 'delete' })).status).toBe(400);
    expect((await post(t, '/v1/me/delete-data', headers, { confirm: 'DELETE' })).status).toBe(200);
    expect((await json<FileListResponse>(await t.app.request('/v1/files', { headers }))).items).toHaveLength(0);
    expect((await json<{ items: unknown[] }>(await t.app.request('/v1/tasks', { headers }))).items).toHaveLength(0);
    expect((await json<MeResponse>(await t.app.request('/v1/me', { headers }))).credits.starterLeft).toBe(150);
    expect((await t.app.request('/v1/me', { method: 'DELETE', headers, body: JSON.stringify({}) })).status).toBe(400);
    expect(await json(await t.app.request('/v1/me', { method: 'DELETE', headers, body: JSON.stringify({ confirm: 'DELETE' }) }))).toEqual({ deleted: true });
    expect((await t.app.request('/v1/me', { headers })).status).toBe(401);
  });

  it('registers push tokens', async () => {
    const t = setup();
    const { headers, auth } = await signIn(t);
    expect((await post(t, '/v1/push/register', headers, { expoPushToken: 'ExponentPushToken[abc123]', platform: 'ios' })).status).toBe(200);
    expect((await post(t, '/v1/push/register', headers, { expoPushToken: 'x', platform: 'ios' })).status).toBe(400);
    expect(t.deps.store.pushTokens(auth.user.id)).toHaveLength(1);
  });
});

describe('referrals (GRO-01)', () => {
  it('gives both sides 200 credits after the friend’s first finished task', async () => {
    const t = setup({ model: agentModel() });
    const a = await signIn(t, 'host@example.com');
    const ref = await json<ReferralResponse>(await t.app.request('/v1/referrals', { headers: a.headers }));
    expect(ref).toMatchObject({ invited: 0, earned: 0, reward: 200, monthlyCap: 10 });
    expect(ref.link).toContain(ref.code);
    const b = await signIn(t, 'friend@example.com');
    expect(await json(await post(t, '/v1/referrals/redeem', b.headers, { code: 'NOPE123' }))).toMatchObject({ credited: false });
    expect(await json(await post(t, '/v1/referrals/redeem', a.headers, { code: ref.code }))).toMatchObject({ credited: false });
    expect(await json(await post(t, '/v1/referrals/redeem', b.headers, { code: ref.code }))).toMatchObject({ credited: true });
    expect(await json(await post(t, '/v1/referrals/redeem', b.headers, { code: ref.code }))).toMatchObject({ credited: false });
    expect((await json<MeResponse>(await t.app.request('/v1/me', { headers: b.headers }))).credits.buckets.referral).toBe(0);
    await doneTask(t, b.headers);
    expect((await json<MeResponse>(await t.app.request('/v1/me', { headers: b.headers }))).credits.buckets.referral).toBe(200);
    expect((await json<MeResponse>(await t.app.request('/v1/me', { headers: a.headers }))).credits.buckets.referral).toBe(200);
    expect(await json(await t.app.request('/v1/referrals', { headers: a.headers }))).toMatchObject({ invited: 1, earned: 200, pending: 0 });
  });
});

describe('errors', () => {
  it('answers unknown routes and bad JSON in the contract shape', async () => {
    const t = setup();
    const { headers } = await signIn(t);
    expect(await json(await t.app.request('/v1/nope', { headers }))).toEqual({ error: { code: 'not_found', message: 'Not found.' } });
    const bad = await t.app.request('/v1/tasks/plan', { method: 'POST', headers, body: '{nope' });
    expect(await json(bad)).toEqual({ error: { code: 'bad_request', message: 'The request body must be JSON.' } });
    expect(await json(await t.app.request('/health'))).toMatchObject({ ok: true });
  });

  it('a plain doc renders (sanity for the agent fixtures)', () => {
    expect(plainDoc.sections.flatMap((s) => s.blocks).some((b) => b.type === 'chart')).toBe(false);
  });
});
