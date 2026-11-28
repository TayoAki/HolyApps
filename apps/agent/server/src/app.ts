import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { streamSSE } from 'hono/streaming';
import type { z } from 'zod';
import type { Config } from './config.js';
import type {
  CancelResponse,
  DeckJson,
  FileListResponse,
  LedgerItem,
  LedgerResponse,
  LinkResponse,
  ReferralResponse,
  TaskEvent,
  TaskListResponse,
  TemplateListResponse,
  UploadResponse,
  VoiceResponse,
} from './contract.js';
import { PRODUCTS } from './contract.js';
import type { Ledger } from './credits/ledger.js';
import { RevenueCatEventSchema, type RevenueCatWebhooks } from './credits/revenuecat.js';
import type { Store, UserRow } from './db/store.js';
import { apiError, HttpError, MESSAGES } from './errors.js';
import type { FileService } from './files.js';
import { asLocale } from './i18n.js';
import { formatIssues, LlmError, type ModelClient } from './llm/client.js';
import { errInfo, userTag, type Logger } from './log.js';
import type { MeService } from './me.js';
import type { PushService } from './push/expo.js';
import type { Renderer } from './render/index.js';
import { DeckSchema } from './render/schemas.js';
import type { ScheduleService } from './scheduler/service.js';
import * as S from './schemas.js';
import { verifyBlobQuery, type BlobStore, type UrlSigner } from './storage/blob.js';
import type { TemplateCatalog } from './templates/catalog.js';
import { transcribe } from './voice/transcribe.js';
import type { SlidingWindowLimiter } from './access/limits.js';
import type { AuthService } from './auth/service.js';
import type { EventBus } from './agent/events.js';
import type { TaskService } from './agent/tasks.js';
import { userView, type Views } from './views.js';

export type AppDeps = {
  config: Config;
  log: Logger;
  store: Store;
  blobs: BlobStore;
  signer: UrlSigner;
  files: FileService;
  ledger: Ledger;
  auth: AuthService;
  me: MeService;
  tasks: TaskService;
  schedules: ScheduleService;
  templates: TemplateCatalog;
  webhooks: RevenueCatWebhooks;
  bus: EventBus;
  views: Views;
  push: PushService;
  limiter: SlidingWindowLimiter;
  model: ModelClient;
  renderer: Renderer;
  now?: () => number;
};

type AppEnv = { Variables: { user: UserRow; token: string } };

const MINUTE = 60_000;
const TERMINAL = new Set(['done', 'failed', 'canceled']);

function contentDisposition(kind: 'inline' | 'attachment', filename: string) {
  const ascii = filename.replace(/[^\x20-\x7e]/g, '_').replace(/["\\]/g, '');
  return `${kind}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

export function createApp(d: AppDeps): Hono<AppEnv> {
  const { config, log, store } = d;
  const app = new Hono<AppEnv>();

  app.use(
    '*',
    cors({
      origin: config.corsOrigins.includes('*') ? '*' : config.corsOrigins,
      allowMethods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization', 'Last-Event-ID', 'X-Client', 'Cache-Control', 'X-Requested-With', 'Accept'],
      exposeHeaders: ['Retry-After'],
      maxAge: 600,
    }),
  );

  // Request log: route, status and timing only, never bodies.
  app.use('*', async (c, next) => {
    const started = Date.now();
    await next();
    const user = c.get('user');
    log.info('http', {
      method: c.req.method,
      path: c.req.routePath === '/*' ? c.req.path.slice(0, 60) : c.req.routePath,
      status: c.res.status,
      ms: Date.now() - started,
      ...(user ? { uid: userTag(user.id) } : {}),
    });
  });

  const limit = (c: Context<AppEnv>, bucket: string, max: number, windowMs: number) => {
    const r = d.limiter.take(`${bucket}:${c.get('user')?.id ?? c.req.header('x-forwarded-for') ?? 'anon'}`, max, windowMs);
    if (!r.ok) throw new HttpError(429, 'rate_limited', 'Too many requests. Wait a moment and try again.', { 'Retry-After': String(r.retryAfterSec) });
  };

  const jsonLimit = bodyLimit({ maxSize: 2 * 1024 * 1024, onError: (c) => apiError(c, 413, 'too_large', 'The request is too large.') });

  async function readJson<T extends z.ZodType>(c: Context, schema: T): Promise<z.infer<T>> {
    let body: unknown;
    try {
      const text = await c.req.text();
      body = text ? JSON.parse(text) : {};
    } catch {
      throw new HttpError(400, 'bad_request', 'The request body must be JSON.');
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) throw new HttpError(400, 'bad_request', `Invalid request:\n${formatIssues(parsed.error, 5)}`);
    return parsed.data;
  }

  /* ------------------------------------------------------------ public */

  app.get('/health', (c) => c.json({ ok: true as const, version: config.version }));

  // Signed, expiring file URLs (LocalDiskBlobStore). S3 would hand out presigned URLs instead.
  app.get('/blob/*', async (c) => {
    const key = decodeURIComponent(c.req.path.slice('/blob/'.length));
    const v = verifyBlobQuery(d.signer, key, new URL(c.req.url).searchParams, (d.now ?? Date.now)());
    if (!v.ok) return apiError(c, v.reason === 'expired' ? 410 : 403, 'forbidden', v.reason === 'expired' ? 'This link has expired.' : 'This link is not valid.');
    let data: Buffer;
    try {
      data = await d.blobs.get(key);
    } catch {
      return apiError(c, 404, 'not_found', MESSAGES.notFound);
    }
    c.header('Content-Type', v.mime);
    c.header('Cache-Control', 'private, max-age=600');
    c.header('X-Robots-Tag', 'noindex');
    c.header('Cross-Origin-Resource-Policy', 'cross-origin');
    if (v.filename) c.header('Content-Disposition', contentDisposition(v.download ? 'attachment' : 'inline', v.filename));
    return c.body(new Uint8Array(data));
  });

  // OUT-06 "Share a link instead": read-only, revocable, not indexed.
  app.get('/s/:token', async (c) => {
    const f = store.fileByLinkToken(c.req.param('token'));
    if (!f) return c.text('This link was turned off or never existed.', 404);
    const data = await d.files.read(f).catch(() => null);
    if (!data) return c.text('This file is no longer available.', 404);
    c.header('Content-Type', f.mime);
    c.header('X-Robots-Tag', 'noindex, nofollow');
    c.header('Cache-Control', 'private, max-age=60');
    c.header('Content-Disposition', contentDisposition(f.kind === 'pdf' || f.kind === 'image' ? 'inline' : 'attachment', f.name));
    return c.body(new Uint8Array(data));
  });

  app.post('/v1/auth/email/start', jsonLimit, async (c) => {
    const req = await readJson(c, S.EmailStartSchema);
    limit(c, 'email-ip', 20, 60 * MINUTE);
    return c.json(await d.auth.emailStart(req.email, asLocale(req.locale)));
  });
  app.post('/v1/auth/email/verify', jsonLimit, async (c) => {
    const req = await readJson(c, S.EmailVerifySchema);
    limit(c, 'verify-ip', 30, 10 * MINUTE);
    return c.json(await d.auth.emailVerify(req.email, req.code, asLocale(req.locale), req.referralCode));
  });
  app.post('/v1/auth/apple', jsonLimit, async (c) => {
    const req = await readJson(c, S.AppleAuthSchema);
    return c.json(await d.auth.apple(req.identityToken, req.nonce, req.fullName, asLocale(req.locale)));
  });
  app.post('/v1/auth/google', jsonLimit, async (c) => {
    const req = await readJson(c, S.GoogleAuthSchema);
    return c.json(await d.auth.google(req.idToken, asLocale(req.locale)));
  });

  app.post('/v1/webhooks/revenuecat', jsonLimit, async (c) => {
    const secret = config.billing.revenueCatWebhookSecret;
    if (!secret) return apiError(c, 503, 'server_error', 'Webhooks are not configured.');
    const auth = c.req.header('authorization') ?? '';
    if (auth !== secret && auth !== `Bearer ${secret}`) return apiError(c, 401, 'unauthorized', 'Bad webhook secret.');
    const parsed = RevenueCatEventSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return apiError(c, 400, 'bad_request', 'Not a RevenueCat event.');
    const r = d.webhooks.handle(parsed.data.event);
    return c.json({ ok: true, status: r.status });
  });

  /* ------------------------------------------------------ authenticated */

  app.use('/v1/*', async (c, next) => {
    const header = c.req.header('authorization');
    // EventSource on the web can't set headers, so the stream also takes ?access_token=.
    const token = header?.startsWith('Bearer ') ? header.slice(7).trim() : c.req.path.endsWith('/stream') ? c.req.query('access_token') : undefined;
    const user = d.auth.authenticate(token);
    if (!user || !token) return apiError(c, 401, 'unauthorized', MESSAGES.unauthorized);
    c.set('user', user);
    c.set('token', token);
    await next();
  });

  app.post('/v1/auth/signout', (c) => {
    d.auth.signOut(c.get('token'));
    return c.json({ ok: true });
  });

  /* ---- me (ACC-01, ACC-05) */
  app.get('/v1/me', (c) => c.json(d.me.me(c.get('user'))));
  app.patch('/v1/me', jsonLimit, async (c) => {
    const req = await readJson(c, S.PatchMeSchema);
    return c.json({ user: userView(d.me.patch(c.get('user'), req)) });
  });
  app.delete('/v1/me', jsonLimit, async (c) => {
    await readJson(c, S.DeleteMeSchema);
    await d.me.deleteAccount(c.get('user'));
    return c.json({ deleted: true as const });
  });
  app.post('/v1/me/delete-data', jsonLimit, async (c) => {
    await readJson(c, S.DeleteMeSchema);
    await d.me.deleteData(c.get('user'));
    return c.json({ deleted: true as const });
  });
  app.get('/v1/me/export', async (c) => {
    limit(c, 'export', 3, 60 * MINUTE);
    return c.json({ url: await d.me.export(c.get('user')) });
  });

  /* ---- uploads and voice (ASK-02, ASK-03) */
  const uploadLimit = bodyLimit({ maxSize: config.uploads.maxBytes + 512 * 1024, onError: (c) => apiError(c, 413, 'too_large', `Files can be up to ${Math.round(config.uploads.maxBytes / 1024 / 1024)} MB.`) });
  app.post('/v1/uploads', uploadLimit, async (c) => {
    limit(c, 'uploads', config.limits.uploadsPerHour, 60 * MINUTE);
    const body = await c.req.parseBody().catch(() => null);
    const file = body?.file;
    if (!(file instanceof File)) throw new HttpError(400, 'bad_request', 'Attach a file in the "file" field.');
    if (file.size > config.uploads.maxBytes) throw new HttpError(413, 'too_large', `Files can be up to ${Math.round(config.uploads.maxBytes / 1024 / 1024)} MB.`);
    const row = await d.files.saveUpload(c.get('user').id, file.name || 'upload', Buffer.from(await file.arrayBuffer()));
    const res: UploadResponse = { fileId: row.id, name: row.name, mime: row.mime, size: row.size, kind: row.kind as UploadResponse['kind'], previewUrl: d.files.previewUrl(row), ...(row.pages ? { pages: row.pages } : {}) };
    return c.json(res);
  });
  app.post('/v1/voice', bodyLimit({ maxSize: 12 * 1024 * 1024, onError: (c) => apiError(c, 413, 'too_large', 'That recording is too long. Keep it under 2 minutes.') }), async (c) => {
    limit(c, 'voice', config.limits.voicePerHour, 60 * MINUTE);
    const body = await c.req.parseBody().catch(() => null);
    const audio = body?.audio;
    if (!(audio instanceof File)) throw new HttpError(400, 'bad_request', 'Attach the recording in the "audio" field.');
    const user = c.get('user');
    const text = await transcribe(d.model, config, Buffer.from(await audio.arrayBuffer()), asLocale(user.locale), user.id);
    const res: VoiceResponse = { text };
    return c.json(res);
  });

  /* ---- plan and start (RUN-01) */
  app.post('/v1/tasks/plan', jsonLimit, async (c) => {
    const req = await readJson(c, S.PlanRequestSchema);
    limit(c, 'plan', config.limits.planPerMinute, MINUTE);
    return c.json(await d.tasks.plan(c.get('user'), req));
  });
  app.post('/v1/tasks', jsonLimit, async (c) => {
    const req = await readJson(c, S.StartTaskSchema);
    limit(c, 'tasks', config.limits.tasksPerHour, 60 * MINUTE);
    return c.json({ task: await d.tasks.start(c.get('user'), req) });
  });

  /* ---- task list (TASK-01) */
  app.get('/v1/tasks', (c) => {
    const user = c.get('user');
    const statusQ = c.req.query('status');
    const filter = c.req.query('filter');
    const before = Number(c.req.query('cursor') ?? '') || undefined;
    const statuses = statusQ ? statusQ.split(',').map((s) => s.trim()).filter(Boolean) : undefined;
    const rows = store.listTasks(user.id, {
      ...(statuses ? { statuses } : {}),
      ...(filter === 'favourites' ? { favourite: true } : {}),
      ...(filter === 'scheduled' ? { scheduled: true } : {}),
      ...(filter === 'failed' ? { statuses: ['failed', 'canceled'] } : {}),
      ...(filter === 'archived' ? { archived: true } : {}),
      ...(c.req.query('q') ? { q: c.req.query('q')!.slice(0, 100) } : {}),
      ...(before ? { before } : {}),
      limit: 30,
    });
    const res: TaskListResponse = { items: rows.map((t) => d.views.summary(t)), nextCursor: rows.length === 30 ? String(rows.at(-1)!.updated_at) : null };
    return c.json(res);
  });

  app.get('/v1/tasks/:id', (c) => {
    c.header('Cache-Control', 'no-store');
    return c.json({ task: d.tasks.view(c.get('user'), c.req.param('id')) });
  });
  app.patch('/v1/tasks/:id', jsonLimit, async (c) => c.json({ task: d.tasks.patch(c.get('user'), c.req.param('id'), await readJson(c, S.PatchTaskSchema)) }));
  app.delete('/v1/tasks/:id', async (c) => {
    await d.tasks.remove(c.get('user'), c.req.param('id'));
    return c.json({ deleted: true });
  });

  /* ---- live steps (RUN-02): SSE with Last-Event-ID replay and a 10 s heartbeat */
  app.get('/v1/tasks/:id/stream', (c) => {
    const user = c.get('user');
    const taskId = c.req.param('id');
    const task = store.getTask(taskId);
    if (!task || task.user_id !== user.id) return apiError(c, 404, 'not_found', MESSAGES.notFound);
    const lastId = Number(c.req.header('last-event-id') ?? c.req.query('lastEventId') ?? 0) || 0;
    c.header('X-Accel-Buffering', 'no');
    return streamSSE(c, async (stream) => {
      const queued: { id: number; event: TaskEvent }[] = [];
      let wake: (() => void) | null = null;
      const unsub = d.bus.subscribe(taskId, (id, event) => {
        queued.push({ id, event });
        wake?.();
      });
      let closed = false;
      stream.onAbort(() => {
        closed = true;
        unsub();
        wake?.();
      });
      let sent = lastId;
      const write = async (id: number, e: TaskEvent) => {
        await stream.writeSSE({ ...(id ? { id: String(id) } : {}), event: e.type, data: JSON.stringify(e) });
      };
      for (const r of d.bus.replay(taskId, lastId)) {
        await write(r.id, r.event);
        sent = Math.max(sent, r.id);
      }
      const heartbeat = setInterval(() => {
        queued.push({ id: 0, event: { type: 'heartbeat' } });
        wake?.();
      }, 10_000);
      const flush = async () => {
        while (queued.length) {
          const { id, event } = queued.shift()!;
          if (id && id <= sent) continue;
          await write(id, event);
          if (id) sent = id;
        }
      };
      // A finished task's stream ends after the replay; a live one ends after its terminal event.
      const finished = () => {
        const t = store.getTask(taskId);
        return !t || TERMINAL.has(t.status);
      };
      try {
        await flush();
        while (!closed && !finished()) {
          if (!queued.length) await new Promise<void>((r) => (wake = r));
          wake = null;
          await flush();
        }
        await flush();
      } finally {
        clearInterval(heartbeat);
        unsub();
      }
    });
  });

  /* ---- needs you (RUN-05, RUN-06), stop (RUN-07), retry (RUN-08), follow-ups (RUN-09) */
  app.post('/v1/tasks/:id/answer', jsonLimit, async (c) => c.json({ task: d.tasks.answer(c.get('user'), c.req.param('id'), await readJson(c, S.AnswerSchema)) }));
  app.post('/v1/tasks/:id/approve', jsonLimit, async (c) => c.json({ task: d.tasks.approve(c.get('user'), c.req.param('id'), await readJson(c, S.ApproveSchema)) }));
  app.post('/v1/tasks/:id/cancel', jsonLimit, async (c) => {
    const req = await readJson(c, S.CancelSchema);
    const res: CancelResponse = d.tasks.cancel(c.get('user'), c.req.param('id'), req.mode);
    return c.json(res);
  });
  app.post('/v1/tasks/:id/retry', jsonLimit, (c) => c.json({ task: d.tasks.retry(c.get('user'), c.req.param('id')) }));
  app.post('/v1/tasks/:id/followup', jsonLimit, async (c) => {
    const req = await readJson(c, S.FollowupSchema);
    limit(c, 'plan', config.limits.planPerMinute, MINUTE);
    const plan = await d.tasks.followup(c.get('user'), c.req.param('id'), req);
    return c.json({ ...plan, draftId: plan.draftId, estimate: plan.estimate });
  });
  app.post('/v1/tasks/:id/runs', jsonLimit, async (c) => {
    const req = await readJson(c, S.RunSchema);
    limit(c, 'tasks', config.limits.tasksPerHour, 60 * MINUTE);
    return c.json({ task: await d.tasks.startRun(c.get('user'), c.req.param('id'), req.draftId) });
  });
  app.post('/v1/tasks/:id/rate', jsonLimit, async (c) => {
    const req = await readJson(c, S.RateSchema);
    d.tasks.rate(c.get('user'), c.req.param('id'), req.stars, req.comment);
    return c.json({ ok: true });
  });
  app.post('/v1/tasks/:id/note', jsonLimit, async (c) => c.json({ task: d.tasks.note(c.get('user'), c.req.param('id'), (await readJson(c, S.NoteSchema)).text) }));
  app.post('/v1/tasks/:id/schedule', jsonLimit, async (c) => {
    const req = await readJson(c, S.ScheduleSchema);
    return c.json({ schedule: d.schedules.create(c.get('user'), c.req.param('id'), req.rule) });
  });

  /* ---- files (OUT-02 to OUT-06, TASK-02) */
  const ownFile = (c: Context<AppEnv>) => {
    const f = store.getFile(c.req.param('id') ?? '');
    if (!f || f.user_id !== c.get('user').id) throw new HttpError(404, 'not_found', MESSAGES.notFound);
    return f;
  };
  app.get('/v1/files', (c) => {
    const user = c.get('user');
    const kind = c.req.query('kind');
    const kinds = !kind || kind === 'all' ? undefined : kind === 'slides' ? ['pptx'] : kind === 'images' ? ['image'] : kind === 'excel' ? ['xlsx', 'csv'] : kind === 'word' ? ['docx'] : kind === 'uploads' ? undefined : [kind];
    const before = Number(c.req.query('cursor') ?? '') || undefined;
    const rows = store.listFiles(user.id, {
      ...(kinds ? { kinds } : {}),
      ...(kind === 'uploads' ? { origin: 'upload' } : {}),
      ...(c.req.query('q') ? { q: c.req.query('q')!.slice(0, 100) } : {}),
      ...(before ? { before } : {}),
      sort: c.req.query('sort') === 'name' ? 'name' : 'recent',
      limit: 50,
    });
    const titles = new Map<string, string>();
    const res: FileListResponse = {
      items: rows.map((f) => {
        if (f.task_id && !titles.has(f.task_id)) titles.set(f.task_id, store.getTask(f.task_id)?.title ?? '');
        return d.files.ref(f, f.task_id ? (titles.get(f.task_id) ?? null) : null);
      }),
      nextCursor: rows.length === 50 && c.req.query('sort') !== 'name' ? String(rows.at(-1)!.created_at) : null,
    };
    return c.json(res);
  });
  app.get('/v1/files/:id', async (c) => {
    const f = ownFile(c);
    const task = f.task_id ? store.getTask(f.task_id) : null;
    // Version history: files in this task with the same base name, older runs included.
    const versions = f.task_id && f.origin === 'output' ? store.filesForTask(f.task_id).filter((x) => x.origin === 'output' && x.kind === f.kind && (x.name === f.name || x.id === f.supersedes_id || x.supersedes_id === f.id)) : [f];
    c.header('Cache-Control', 'no-store');
    return c.json(await d.files.view(f, task?.title ?? null, versions));
  });
  app.post('/v1/files/:id/link', (c) => {
    const res: LinkResponse = { url: d.files.createLink(ownFile(c)) };
    return c.json(res);
  });
  app.delete('/v1/files/:id/link', (c) => {
    d.files.revokeLink(ownFile(c));
    return c.json({ ok: true });
  });
  app.delete('/v1/files/:id', async (c) => {
    await d.files.delete(ownFile(c));
    return c.json({ deleted: true });
  });
  // OUT-04 "Change theme": re-render the deck with another house theme, no new research.
  app.post('/v1/files/:id/theme', jsonLimit, async (c) => {
    const f = ownFile(c);
    if (f.kind !== 'pptx') throw new HttpError(400, 'bad_request', 'Only decks have themes.');
    const { theme } = await readJson(c, S.ThemeSchema);
    const deck = await d.files.readData<DeckJson>(f);
    if (!deck) throw new HttpError(409, 'conflict', "This deck can't be re-themed.");
    const parsed = DeckSchema.parse({ ...deck, theme });
    const charts = new Map<string, { png: Buffer; width: number; height: number }>();
    for (const x of store.filesForTask(f.task_id ?? '').filter((x) => x.kind === 'image' && x.origin === 'output')) {
      const meta = (await d.files.readData<{ width: number; height: number }>(x)) ?? { width: 592, height: 360 };
      charts.set(x.name.replace(/\.png$/, ''), { png: await d.files.read(x), ...meta });
    }
    const rendered = await d.renderer.deck(parsed, charts);
    await d.files.replaceRendering(f, rendered);
    const task = f.task_id ? store.getTask(f.task_id) : null;
    return c.json(await d.files.view(store.getFile(f.id)!, task?.title ?? null, [f]));
  });

  /* ---- schedules (AUTO-01, AUTO-02) */
  app.get('/v1/schedules', (c) => c.json({ items: d.schedules.list(c.get('user')) }));
  app.get('/v1/schedules/:id', (c) => c.json(d.schedules.detail(c.get('user'), c.req.param('id'))));
  app.patch('/v1/schedules/:id', jsonLimit, async (c) => c.json({ schedule: d.schedules.patch(c.get('user'), c.req.param('id'), await readJson(c, S.PatchScheduleSchema)) }));
  app.delete('/v1/schedules/:id', (c) => {
    d.schedules.remove(c.get('user'), c.req.param('id'));
    return c.json({ deleted: true });
  });
  app.post('/v1/schedules/:id/run', async (c) => c.json(await d.schedules.runNow(c.get('user'), c.req.param('id'))));

  /* ---- templates (ASK-05, ACT-06) */
  app.get('/v1/templates', (c) => {
    const user = c.get('user');
    const wt = (c.req.query('workType') as Parameters<TemplateCatalog['list']>[1]) ?? (user.work_type as Parameters<TemplateCatalog['list']>[1]) ?? null;
    const res: TemplateListResponse = { items: d.templates.list(asLocale(c.req.query('locale') ?? user.locale), wt) };
    return c.json(res);
  });

  /* ---- credits ledger (ACC-02): holds and releases fold into one row per task */
  app.get('/v1/credits/ledger', (c) => {
    const user = c.get('user');
    const before = Number(c.req.query('cursor') ?? '') || undefined;
    const rows = store.ledgerForUser(user.id, before, 200);
    const items: LedgerItem[] = [];
    const seenCharge = new Set<string>();
    for (const r of rows) {
      if (r.kind === 'release') continue;
      if (r.kind === 'hold') {
        // Only holds still active (the run hasn't settled) show, as "held".
        if (r.run_id && d.ledger.heldForRun(r.run_id) > 0) items.push({ id: r.id, at: new Date(r.at).toISOString(), delta: r.delta, reason: 'hold', taskId: r.task_id, title: r.title, bucket: null });
        continue;
      }
      if (r.kind === 'charge') {
        const key = r.run_id ?? r.id;
        if (seenCharge.has(key)) continue;
        seenCharge.add(key);
        const total = rows.filter((x) => x.kind === 'charge' && (x.run_id ?? x.id) === key).reduce((s, x) => s + x.delta, 0);
        items.push({ id: r.id, at: new Date(r.at).toISOString(), delta: total, reason: 'task', taskId: r.task_id, title: r.title, bucket: null });
        continue;
      }
      items.push({ id: r.id, at: new Date(r.at).toISOString(), delta: r.delta, reason: r.kind as LedgerItem['reason'], taskId: r.task_id, title: r.title, bucket: (r.bucket as LedgerItem['bucket']) ?? null });
    }
    const res: LedgerResponse = { items, nextCursor: rows.length === 200 ? String(rows.at(-1)!.at) : null };
    return c.json(res);
  });

  /* ---- push (ACT-05, RUN-04) */
  app.post('/v1/push/register', jsonLimit, async (c) => {
    const req = await readJson(c, S.PushRegisterSchema);
    store.upsertPushToken({ expo_token: req.expoPushToken, user_id: c.get('user').id, live_activity_token: req.liveActivityPushToken ?? null, platform: req.platform });
    return c.json({ ok: true });
  });

  /* ---- referrals (GRO-01) */
  app.get('/v1/referrals', (c) => {
    const res: ReferralResponse = d.me.referrals(c.get('user'));
    return c.json(res);
  });
  app.post('/v1/referrals/redeem', jsonLimit, async (c) => c.json(d.me.redeem(c.get('user'), (await readJson(c, S.RedeemSchema)).code)));

  /* ---- sandbox purchases: debug builds without RevenueCat keys go through the webhook path */
  app.post('/v1/dev/purchase', jsonLimit, async (c) => {
    if (!config.billing.allowDevPurchases) return apiError(c, 404, 'not_found', 'Not found.');
    const req = await readJson(c, S.DevPurchaseSchema);
    const user = c.get('user');
    const isPack = req.productId === PRODUCTS.credits600;
    const now = Date.now();
    const annual = req.productId.endsWith('.annual');
    const r = d.webhooks.handle({
      id: `dev_${user.id}_${now}_${Math.random().toString(36).slice(2, 8)}`,
      type: req.event ?? (isPack ? 'NON_RENEWING_PURCHASE' : 'INITIAL_PURCHASE'),
      app_user_id: user.id,
      product_id: req.productId,
      period_type: req.trial ? 'TRIAL' : 'NORMAL',
      purchased_at_ms: now,
      expiration_at_ms: isPack ? null : now + (req.trial ? 7 : annual ? 365 : 30) * 86_400_000,
      environment: 'SANDBOX',
    });
    return c.json({ ok: true, status: r.status, granted: r.granted, me: d.me.me(store.getUser(user.id)!) });
  });

  app.notFound((c) => apiError(c, 404, 'not_found', 'Not found.'));

  app.onError((err, c) => {
    if (err instanceof HttpError) return apiError(c, err.status, err.code, err.message, err.headers);
    if (err instanceof LlmError) {
      log.warn('ai.failed', { path: c.req.path, code: err.code, ...errInfo(err.cause ?? err) });
      if (err.code === 'busy') return apiError(c, 503, 'service_busy', MESSAGES.busy, { 'Retry-After': '600' });
      if (err.code === 'not_configured') return apiError(c, 503, 'server_error', 'AI is not configured on this server.');
      return apiError(c, 502, 'model_error', "We couldn't plan that right now. Try again in a moment.");
    }
    log.error('http.unhandled', { path: c.req.path, ...errInfo(err) });
    return apiError(c, 500, 'server_error', MESSAGES.serverError);
  });

  return app;
}
