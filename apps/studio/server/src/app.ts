import { createReadStream, existsSync, statSync } from 'node:fs';
import { join, normalize, sep } from 'node:path';
import { Readable } from 'node:stream';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import { streamSSE } from 'hono/streaming';
import type { z } from 'zod';
import { PRODUCTS } from './billing/catalog.js';
import { RcWebhookSchema, verifyRevenueCatAuth } from './billing/revenuecat.js';
import type { LibraryFilter, PreviewEvent, SandboxPurchaseRequest } from './contract.js';
import type { Deps } from './deps.js';
import { apiError, HttpError, MESSAGES } from './errors.js';
import { LlmError } from './gen/llm.js';
import { SAMPLES_DIR } from './gen/mock.js';
import { ProviderError, SpendCapError } from './gen/types.js';
import { verifyOpenRouterSignature, type OpenRouterVideoEvent } from './gen/webhook.js';
import { newId } from './lib/ids.js';
import { addMonthsUtc } from './lib/time.js';
import { errInfo, userTag } from './log.js';
import {
  AnonymousAuthSchema,
  AppleAuthSchema,
  ConsentSchema,
  DeviceSchema,
  EditSchema,
  EmailStartSchema,
  EmailVerifySchema,
  FeedbackSchema,
  GoogleAuthSchema,
  ImageSchema,
  KeepSchema,
  LibraryPatchSchema,
  MissSchema,
  PreflightSchema,
  PreviewsSchema,
  PromptHelpSchema,
  QuoteSchema,
  RenderSchema,
  ReportSchema,
  RerollSchema,
  SandboxPurchaseSchema,
  SupportSchema,
  UpdateMeSchema,
  UploadSchema,
} from './schemas.js';
import { formatIssues } from './gen/llm.js';
import { assertNotOnHold } from './services/quotes.js';
import { PHOTO_RULES_VERSION } from './services/users.js';
import type { UserRow } from './store/types.js';

type AppEnv = { Variables: { user: UserRow } };

const MINUTE = 60_000;
const CONTENT_TYPES: Record<string, string> = { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', mp4: 'video/mp4', json: 'application/json' };

export function createApp(deps: Deps): Hono<AppEnv> {
  const { ctx } = deps;
  const { config, log } = ctx;
  const app = new Hono<AppEnv>();

  app.use(
    '*',
    cors({
      origin: config.corsOrigins.includes('*') ? '*' : config.corsOrigins,
      allowMethods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization', 'X-Client', 'Range'],
      exposeHeaders: ['Content-Range', 'Accept-Ranges', 'Content-Length', 'Retry-After'],
      maxAge: 600,
    }),
  );

  // Request log: route, status and timing only, never bodies.
  app.use('*', async (c, next) => {
    const started = Date.now();
    await next();
    const user = c.get('user');
    if (c.req.path.startsWith('/media/') || c.req.path.startsWith('/static/')) return;
    log.info('http', {
      method: c.req.method,
      path: c.req.routePath === '/*' ? c.req.path.slice(0, 80) : c.req.routePath,
      status: c.res.status,
      ms: Date.now() - started,
      ...(user ? { uid: userTag(user.id) } : {}),
    });
  });

  app.get('/health', (c) => c.json({ ok: true as const, version: config.version, provider: ctx.gen.name }));

  async function readJson<T extends z.ZodType>(c: Context<AppEnv>, schema: T): Promise<z.infer<T>> {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      throw new HttpError(400, 'bad_request', 'The request body must be JSON.');
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const friendly = first && !/^(Invalid|Expected|Too)/.test(first.message) ? first.message : `Invalid request:\n${formatIssues(parsed.error, 5)}`;
      throw new HttpError(400, 'bad_request', friendly);
    }
    return parsed.data;
  }

  const limit = (c: Context<AppEnv>, bucket: string, max: number, windowMs: number) => {
    const r = deps.limiter.take(`${bucket}:${c.get('user').id}`, max, windowMs);
    if (!r.ok) throw new HttpError(429, 'rate_limited', 'Too many requests. Wait a moment and try again.', {}, { 'Retry-After': String(r.retryAfterSec) });
  };

  const jsonLimit = bodyLimit({ maxSize: 2 * 1024 * 1024, onError: (c) => apiError(c, 413, 'bad_request', 'The request is too large.') });
  const bigJson = bodyLimit({ maxSize: 13 * 1024 * 1024, onError: (c) => apiError(c, 413, 'bad_request', 'The request is too large.') });

  /* ------------------------------------------------------------ media */

  /** Signed media with Range support (video players need it). */
  app.get('/media/:assetId', async (c) => {
    const id = c.req.param('assetId');
    if (!ctx.urls.verify('get', id, c.req.query('e'), c.req.query('s'))) return apiError(c, 403, 'forbidden', 'This link has expired.');
    const asset = await ctx.store.assets.get(id);
    if (!asset?.storageKey || asset.deletedAt) return apiError(c, 404, 'not_found', 'Not found.');
    const path = await ctx.media.localPath(asset.storageKey);
    return sendFile(c, path, asset.contentType, 'private, max-age=3600');
  });

  /** Our curated examples (INS-01), public. */
  app.get('/static/samples/*', async (c) => {
    const rel = c.req.path.replace(/^\/static\/samples\//, '');
    const p = normalize(join(SAMPLES_DIR, rel));
    if (!p.startsWith(normalize(SAMPLES_DIR)) || !existsSync(p) || rel.includes(`..${sep}`)) return apiError(c, 404, 'not_found', 'Not found.');
    return sendFile(c, p, CONTENT_TYPES[p.split('.').pop() ?? ''] ?? 'application/octet-stream', 'public, max-age=86400');
  });

  /** The "presigned" PUT for uploads on the disk store (S3 would take this PUT directly). */
  app.put('/v1/uploads/:assetId/data', bodyLimit({ maxSize: 31 * 1024 * 1024, onError: (c) => apiError(c, 413, 'bad_request', 'That photo is too large.') }), async (c) => {
    const id = c.req.param('assetId');
    if (!ctx.urls.verify('put', id, c.req.query('e'), c.req.query('s'))) return apiError(c, 403, 'forbidden', 'This upload link has expired. Add the photo again.');
    await deps.assets.receiveUpload(id, Buffer.from(await c.req.arrayBuffer()));
    return c.body(null, 200);
  });

  /* --------------------------------------------------------- webhooks */

  app.post('/v1/webhooks/revenuecat', jsonLimit, async (c) => {
    if (!verifyRevenueCatAuth(c.req.header('authorization'), config.revenueCat.webhookAuth)) return apiError(c, 401, 'unauthorized', 'Bad webhook authorization.');
    const parsed = RcWebhookSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return apiError(c, 400, 'bad_request', 'Not a RevenueCat event.');
    const result = await deps.rc.handle(parsed.data);
    return c.json(result);
  });

  app.post('/v1/webhooks/openrouter', jsonLimit, async (c) => {
    const raw = await c.req.text();
    if (!verifyOpenRouterSignature(raw, c.req.header('x-openrouter-signature'), config.gen.openrouter.webhookSecret, ctx.now())) {
      return apiError(c, 401, 'unauthorized', 'Bad signature.');
    }
    let evt: OpenRouterVideoEvent | null = null;
    try {
      evt = JSON.parse(raw) as OpenRouterVideoEvent;
    } catch {
      /* fall through */
    }
    if (!evt?.data?.id) return apiError(c, 400, 'bad_request', 'Not a video event.');
    const key = c.req.header('x-openrouter-idempotency-key') ?? `${evt.data.id}:${evt.type}`;
    if (!(await ctx.store.webhooks.markSeen(`or:${key}`, 'openrouter', evt.type, ctx.now()))) return c.body(null, 204);
    await deps.renders.onProviderEvent(evt.data.id);
    return c.body(null, 204);
  });

  /* ------------------------------------------------------------- auth */

  app.post('/v1/auth/anonymous', jsonLimit, async (c) => c.json(await deps.users.anonymous(await readJson(c, AnonymousAuthSchema))));
  app.post('/v1/auth/apple', jsonLimit, async (c) => {
    const req = await readJson(c, AppleAuthSchema);
    return c.json(await deps.users.apple(req.identityToken, req.anonymousToken));
  });
  app.post('/v1/auth/google', jsonLimit, async (c) => {
    const req = await readJson(c, GoogleAuthSchema);
    return c.json(await deps.users.google(req.idToken, req.anonymousToken));
  });
  app.post('/v1/auth/email/start', jsonLimit, async (c) => {
    const req = await readJson(c, EmailStartSchema);
    const r = deps.limiter.take(`email:${req.email.toLowerCase()}`, 5, 15 * MINUTE);
    if (!r.ok) throw new HttpError(429, 'rate_limited', 'Too many codes asked for. Try again in a few minutes.', {}, { 'Retry-After': String(r.retryAfterSec) });
    return c.json(await deps.users.emailStart(req.email));
  });
  app.post('/v1/auth/email/verify', jsonLimit, async (c) => {
    const req = await readJson(c, EmailVerifySchema);
    return c.json(await deps.users.emailVerify(req.email, req.code, req.anonymousToken));
  });

  /* ---------------------------------------------------- authenticated */

  app.use('/v1/*', async (c, next) => {
    const user = await deps.users.authenticate(c.req.header('authorization'));
    if (!user) return apiError(c, 401, 'unauthorized', MESSAGES.unauthorized);
    c.set('user', user);
    await next();
  });

  app.get('/v1/me', async (c) => {
    c.header('Cache-Control', 'no-store');
    return c.json(await deps.users.me(c.get('user').id));
  });
  app.patch('/v1/me', jsonLimit, async (c) => {
    await deps.users.updateMe(c.get('user').id, await readJson(c, UpdateMeSchema));
    return c.json(await deps.users.me(c.get('user').id));
  });

  app.post('/v1/uploads', jsonLimit, async (c) => {
    const req = await readJson(c, UploadSchema);
    limit(c, 'uploads', 30, 10 * MINUTE);
    return c.json(await deps.assets.createUpload(c.get('user').id, req.contentType, req.bytes));
  });
  app.post('/v1/uploads/:assetId/complete', async (c) => c.json(await deps.assets.completeUpload(c.get('user').id, c.req.param('assetId'))));

  app.post('/v1/quote', jsonLimit, async (c) => {
    const req = await readJson(c, QuoteSchema);
    limit(c, 'quote', 120, MINUTE);
    return c.json(await deps.quotes.quote(c.get('user').id, req));
  });
  app.post('/v1/preflight', jsonLimit, async (c) => {
    const req = await readJson(c, PreflightSchema);
    limit(c, 'ai', config.limits.aiPerMinute, MINUTE);
    return c.json(await deps.quotes.preflight(c.get('user'), req));
  });

  /** PRV-01: streams the plan, then each tile as it lands, then the count left. */
  app.post('/v1/previews', jsonLimit, async (c) => {
    const req = await readJson(c, PreviewsSchema);
    limit(c, 'previews', config.limits.previewSetsPerMinute, MINUTE);
    const user = c.get('user');
    assertNotOnHold(user, ctx.now()); // a hold is a normal JSON error with its reason, before the stream opens
    c.header('Cache-Control', 'no-store');
    c.header('X-Accel-Buffering', 'no');
    return streamSSE(c, async (stream) => {
      let open = true;
      stream.onAbort(() => {
        open = false;
      });
      let chain: Promise<unknown> = Promise.resolve();
      const emit = (e: PreviewEvent) => {
        chain = chain.then(() => (open ? stream.writeSSE({ event: e.type, data: JSON.stringify(e) }).catch(() => (open = false)) : undefined));
      };
      try {
        await deps.previews.startSet(user, req, emit);
      } catch (err) {
        log.error('previews.failed', errInfo(err));
        emit({ type: 'error', code: 'server_error', message: 'Previews are slow right now. Nothing was used. Try again.' });
      }
      await chain;
    });
  });
  app.post('/v1/previews/:id/reroll', jsonLimit, async (c) => {
    const req = await readJson(c, RerollSchema);
    limit(c, 'reroll', 30, MINUTE);
    return c.json(await deps.previews.reroll(c.get('user'), c.req.param('id'), req.prompt));
  });
  app.post('/v1/previews/:id/more', async (c) => {
    limit(c, 'reroll', 30, MINUTE);
    return c.json(await deps.previews.moreLikeThis(c.get('user'), c.req.param('id')));
  });
  app.get('/v1/ideas/:id', async (c) => c.json(await deps.library.idea(c.get('user'), c.req.param('id'))));

  app.post('/v1/renders', jsonLimit, async (c) => {
    const req = await readJson(c, RenderSchema);
    limit(c, 'renders', config.limits.rendersPerHour, 60 * MINUTE);
    if (req.templateId && !deps.inspiration.template(req.templateId)) throw new HttpError(404, 'not_found', 'That template is gone.');
    return c.json(await deps.renders.create(c.get('user'), req), 201);
  });
  app.get('/v1/renders/:id', async (c) => {
    c.header('Cache-Control', 'no-store');
    return c.json(await deps.renders.status(c.get('user'), c.req.param('id')));
  });
  app.post('/v1/renders/:id/keep', jsonLimit, async (c) => {
    const req = await readJson(c, KeepSchema);
    return c.json(await deps.renders.keep(c.get('user'), c.req.param('id'), req.action));
  });
  app.post('/v1/renders/:id/miss', jsonLimit, async (c) => {
    const req = await readJson(c, MissSchema);
    return c.json(await deps.renders.miss(c.get('user'), c.req.param('id'), req.reason, req.note));
  });
  app.post('/v1/renders/:id/retry', async (c) => c.json(await deps.renders.retry(c.get('user'), c.req.param('id')), 201));
  app.post('/v1/renders/:id/cancel', async (c) => c.json(await deps.renders.cancel(c.get('user'), c.req.param('id'))));
  app.post('/v1/renders/:id/feedback', jsonLimit, async (c) => {
    await deps.renders.feedback(c.get('user'), c.req.param('id'), await readJson(c, FeedbackSchema));
    return c.json({ ok: true });
  });

  app.post('/v1/images', jsonLimit, async (c) => {
    const req = await readJson(c, ImageSchema);
    limit(c, 'images', 30, 10 * MINUTE);
    return c.json(await deps.images.create(c.get('user'), req), 201);
  });
  app.post('/v1/edits', bigJson, async (c) => {
    const req = await readJson(c, EditSchema);
    limit(c, 'images', 30, 10 * MINUTE);
    return c.json(await deps.images.edit(c.get('user'), req), 201);
  });
  app.post('/v1/prompt/help', jsonLimit, async (c) => {
    const req = await readJson(c, PromptHelpSchema);
    limit(c, 'help', config.limits.promptHelpPerDay, 24 * 60 * MINUTE);
    return c.json({ options: await ctx.gen.promptHelp(req.prompt, req.mode) });
  });

  app.get('/v1/library', async (c) => {
    const filter = (c.req.query('filter') ?? 'all') as LibraryFilter;
    if (!['all', 'video', 'image', 'poster', 'favorite', 'deleted'].includes(filter)) throw new HttpError(400, 'bad_request', 'Unknown filter.');
    const q = c.req.query('q');
    const cursor = c.req.query('cursor');
    return c.json(await deps.library.list(c.get('user'), { filter, ...(q ? { q } : {}), ...(cursor ? { cursor } : {}) }));
  });
  app.delete('/v1/library', async (c) => c.json(await deps.library.deleteAll(c.get('user'))));
  app.get('/v1/library/:id', async (c) => c.json(await deps.library.detail(c.get('user'), c.req.param('id'))));
  app.patch('/v1/library/:id', jsonLimit, async (c) => {
    const req = await readJson(c, LibraryPatchSchema);
    await deps.library.patch(c.get('user'), c.req.param('id'), req.favorite);
    return c.json({ ok: true });
  });
  app.delete('/v1/library/:id', async (c) => {
    await deps.library.remove(c.get('user'), c.req.param('id'));
    return c.json({ ok: true });
  });
  app.post('/v1/library/:id/restore', async (c) => {
    await deps.library.restore(c.get('user'), c.req.param('id'));
    return c.json({ ok: true });
  });

  app.get('/v1/ledger', async (c) => {
    c.header('Cache-Control', 'no-store');
    return c.json(await deps.library.ledger(c.get('user'), c.req.query('cursor'), c.req.query('all') === '1'));
  });

  /** Debug builds only: a sandbox purchase runs through the same grant path as the RevenueCat webhook. */
  app.post('/v1/dev/sandbox-purchase', jsonLimit, async (c) => {
    if (!config.revenueCat.allowSandbox) return apiError(c, 404, 'not_found', 'Not found.');
    const req = (await readJson(c, SandboxPurchaseSchema)) as SandboxPurchaseRequest;
    const product = PRODUCTS[req.productId];
    if (!product) throw new HttpError(400, 'bad_request', 'Unknown product.');
    const user = c.get('user');
    const now = ctx.now();
    const action = req.action ?? 'purchase';
    const type =
      product.kind === 'pack'
        ? 'NON_RENEWING_PURCHASE'
        : action === 'cancel'
          ? 'CANCELLATION'
          : action === 'expire'
            ? 'EXPIRATION'
            : action === 'renew'
              ? 'RENEWAL'
              : action === 'billing_issue'
                ? 'BILLING_ISSUE'
                : user.plan !== 'free' && user.plan !== product.plan
                  ? 'PRODUCT_CHANGE'
                  : 'INITIAL_PURCHASE';
    const months = product.kind === 'plan' && product.period === 'year' ? 12 : 1;
    const start = type === 'RENEWAL' && user.planExpiresAt ? user.planExpiresAt : now;
    const result = await deps.rc.handle({
      api_version: '1.0',
      event: {
        id: newId('sbx', now),
        type,
        app_user_id: user.id,
        product_id: type === 'PRODUCT_CHANGE' ? (user.productId ?? req.productId) : req.productId,
        ...(type === 'PRODUCT_CHANGE' ? { new_product_id: req.productId } : {}),
        purchased_at_ms: start,
        expiration_at_ms: action === 'expire' ? now : addMonthsUtc(start, months),
        environment: 'SANDBOX',
        store: 'SANDBOX',
        transaction_id: newId('txn', now),
        original_transaction_id: user.rcOriginalTxn ?? newId('otxn', now),
        ...(action === 'cancel' ? { cancel_reason: 'UNSUBSCRIBE' } : {}),
      },
    });
    return c.json({ result, me: await deps.users.me(user.id) });
  });

  app.get('/v1/inspiration', (c) => c.json({ items: deps.inspiration.list(c.req.query('tag')) }));
  app.get('/v1/templates', (c) => c.json({ items: deps.inspiration.templates() }));

  app.post('/v1/consents', jsonLimit, async (c) => {
    const req = await readJson(c, ConsentSchema);
    return c.json(await deps.users.consent(c.get('user').id, req.version || PHOTO_RULES_VERSION));
  });
  app.post('/v1/reports', jsonLimit, async (c) => {
    const req = await readJson(c, ReportSchema);
    const user = c.get('user');
    const now = ctx.now();
    await ctx.store.reports.insert({ id: newId('rpt', now), userId: user.id, assetId: req.assetId, reason: req.reason, note: req.note ?? null, status: 'open', createdAt: now });
    // RES-04: minor or sexual reports hide the item from the library pending review.
    if (req.reason === 'minor' || req.reason === 'sexual') {
      if (req.assetId.startsWith('rnd_')) {
        const r = await ctx.store.renders.get(req.assetId);
        if (r?.userId === user.id) await ctx.store.renders.update(r.id, { deletedAt: now });
      } else {
        const a = await ctx.store.assets.get(req.assetId);
        if (a?.userId === user.id) await ctx.store.assets.update(a.id, { deletedAt: now });
      }
    }
    log.warn('report.received', { reason: req.reason });
    return c.json({ ok: true }, 201);
  });
  app.post('/v1/devices', jsonLimit, async (c) => {
    const req = await readJson(c, DeviceSchema);
    await deps.users.registerDevice(c.get('user'), req.expoPushToken);
    return c.json({ ok: true });
  });
  app.post('/v1/support', jsonLimit, async (c) => {
    const req = await readJson(c, SupportSchema);
    limit(c, 'support', 5, 60 * MINUTE);
    const now = ctx.now();
    await ctx.store.support.insert({ id: newId('sup', now), userId: c.get('user').id, message: req.message, email: req.email ?? null, lastRenderId: req.lastRenderId ?? null, createdAt: now });
    log.info('support.received', { uid: userTag(c.get('user').id) });
    return c.json({ ok: true, replyWithinHours: 48 }, 201);
  });
  app.get('/v1/account/export', async (c) => c.json(await deps.library.exportAccount(c.get('user'))));
  app.post('/v1/account/delete', async (c) => c.json(await deps.library.deleteAccount(c.get('user'))));

  app.notFound((c) => apiError(c, 404, 'not_found', 'Not found.'));

  app.onError((err, c) => {
    if (err instanceof HttpError) return apiError(c, err.status, err.code, err.message, err.extra, err.headers);
    if (err instanceof SpendCapError) return apiError(c, 503, 'spend_cap', MESSAGES.spendCap);
    if (err instanceof ProviderError || err instanceof LlmError) {
      log.warn('provider.failed', { path: c.req.path, ...errInfo(err) });
      return apiError(c, 502, 'provider_down', "That didn't work right now. Nothing was charged. Try again.");
    }
    log.error('http.unhandled', { path: c.req.path, ...errInfo(err) });
    return apiError(c, 500, 'server_error', MESSAGES.serverError);
  });

  return app;
}

function sendFile(c: Context, path: string, contentType: string, cache: string) {
  const size = statSync(path).size;
  const range = c.req.header('range');
  c.header('Accept-Ranges', 'bytes');
  c.header('Content-Type', contentType);
  c.header('Cache-Control', cache);
  const m = range ? /^bytes=(\d*)-(\d*)$/.exec(range) : null;
  if (m && (m[1] || m[2])) {
    let start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
    let end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
    if (start >= size || start > end) {
      c.header('Content-Range', `bytes */${size}`);
      return c.body(null, 416);
    }
    start = Math.max(0, start);
    end = Math.max(start, end);
    c.header('Content-Range', `bytes ${start}-${end}/${size}`);
    c.header('Content-Length', String(end - start + 1));
    return c.body(Readable.toWeb(createReadStream(path, { start, end })) as ReadableStream, 206);
  }
  c.header('Content-Length', String(size));
  return c.body(Readable.toWeb(createReadStream(path)) as ReadableStream, 200);
}
