import { mkdir, rm } from 'node:fs/promises';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import type { z } from 'zod';
import type { Config } from './config.js';
import type { CreateJobResponse } from './contract.js';
import { apiError, HttpError, JobError, MESSAGES, statusForCode } from './errors.js';
import { errInfo, userTag, type Logger } from './log.js';
import {
  ChatRequestSchema,
  CreateAudioJobFieldsSchema,
  CreateLinkJobRequestSchema,
  DevotionalRequestSchema,
  parseMarks,
  StudyRequestSchema,
  TidyNotesRequestSchema,
} from './schemas.js';
import { analyzeNotes } from './analysis/sermon.js';
import { isAcceptedFormat, probe, type FfmpegPaths } from './audio/ffmpeg.js';
import { formatIssues, LlmError, type LlmClient } from './llm/client.js';
import { validateRef } from './bible/validate.js';
import type { EntitlementChecker } from './access/revenuecat.js';
import { EntitlementUnavailableError } from './access/revenuecat.js';
import type { SlidingWindowLimiter } from './access/limits.js';
import type { ChatService } from './chat/service.js';
import type { StudyService } from './study/service.js';
import type { DevotionalService } from './devotional/service.js';
import type { LinkResolvers } from './links/resolvers.js';
import { assertPublicUrl, UnsafeUrlError } from './links/safeFetch.js';
import { jobDir } from './jobs/pipeline.js';
import { newJobId, type JobService } from './jobs/service.js';
import { receiveUpload } from './routes/upload.js';

export type AppDeps = {
  config: Config;
  log: Logger;
  jobs: JobService;
  llm: LlmClient;
  entitlements: EntitlementChecker | null;
  limiter: SlidingWindowLimiter;
  chat: ChatService;
  study: StudyService;
  devotional: DevotionalService;
  links: LinkResolvers;
  ffmpeg: FfmpegPaths;
};

type AppEnv = { Variables: { userId: string } };

const MINUTE = 60_000;

export function createApp(deps: AppDeps): Hono<AppEnv> {
  const { config, log } = deps;
  const app = new Hono<AppEnv>();

  app.use(
    '*',
    cors({
      origin: config.corsOrigins.includes('*') ? '*' : config.corsOrigins,
      allowMethods: ['GET', 'POST', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'X-App-User-Id', 'X-Client'],
      maxAge: 600,
    }),
  );

  // Request log: route, status and timing only, never bodies.
  app.use('*', async (c, next) => {
    const started = Date.now();
    await next();
    const uid = c.get('userId');
    log.info('http', {
      method: c.req.method,
      path: c.req.routePath === '/*' ? c.req.path.slice(0, 80) : c.req.routePath,
      status: c.res.status,
      ms: Date.now() - started,
      ...(uid ? { uid: userTag(uid) } : {}),
    });
  });

  app.get('/health', (c) => c.json({ ok: true as const, version: config.version }));

  // ---- access control for /v1
  app.use('/v1/*', async (c, next) => {
    const userId = c.req.header('x-app-user-id')?.trim();
    if (!userId || userId.length > 200 || /[\u0000-\u001f\u007f]/.test(userId)) {
      return apiError(c, 401, 'bad_request', 'Missing or invalid X-App-User-Id header.');
    }
    if (deps.entitlements) {
      try {
        if (!(await deps.entitlements.isEntitled(userId))) {
          return apiError(c, 403, 'not_subscribed', 'This feature needs an active Kept subscription.');
        }
      } catch (err) {
        if (err instanceof EntitlementUnavailableError) {
          return apiError(c, 503, 'server_error', "We couldn't check your subscription right now. Please try again shortly.", { 'Retry-After': '30' });
        }
        throw err;
      }
    }
    c.set('userId', userId);
    await next();
  });

  const limit = (c: Context<AppEnv>, bucket: string, max: number, windowMs: number) => {
    const r = deps.limiter.take(`${bucket}:${c.get('userId')}`, max, windowMs);
    if (!r.ok) {
      throw new HttpError(429, 'rate_limited', 'Too many requests. Please wait a moment and try again.', { 'Retry-After': String(r.retryAfterSec) });
    }
  };

  const jsonLimit = bodyLimit({
    maxSize: 2 * 1024 * 1024,
    onError: (c) => apiError(c, 413, 'bad_request', 'The request body is too large.'),
  });

  async function readJson<T extends z.ZodType>(c: Context<AppEnv>, schema: T): Promise<z.infer<T>> {
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      throw new HttpError(400, 'bad_request', 'The request body must be JSON.');
    }
    const parsed = schema.safeParse(body);
    if (!parsed.success) throw new HttpError(400, 'bad_request', `Invalid request:\n${formatIssues(parsed.error, 5)}`);
    return parsed.data;
  }

  // ---- POST /v1/sermons/jobs (multipart upload)
  app.post('/v1/sermons/jobs', async (c) => {
    const userId = c.get('userId');
    limit(c, 'jobs', config.access.jobsPerHour, 60 * MINUTE);
    await deps.jobs.assertCapacity();
    const jobId = newJobId();
    const dir = jobDir(config.jobs.tmpDir, jobId);
    await mkdir(dir, { recursive: true });
    let keep = false;
    try {
      const upload = await receiveUpload(c.req.raw, dir, config.jobs.maxUploadBytes);
      const fields = CreateAudioJobFieldsSchema.safeParse(upload.fields);
      if (!fields.success) throw new HttpError(400, 'bad_request', `Invalid form fields:\n${formatIssues(fields.error, 5)}`);
      const info = await probe(deps.ffmpeg, upload.filePath).catch(() => null);
      if (!info || !info.hasAudio || !isAcceptedFormat(info.formatName)) {
        throw new HttpError(400, 'bad_request', "That file isn't a supported audio file. Use M4A, MP3, WAV, AAC, MP4, WebM or OGG.");
      }
      if (info.durationSec > config.jobs.maxAudioSec) {
        throw new HttpError(413, 'too_long', `This recording is longer than ${Math.round(config.jobs.maxAudioSec / 60)} minutes. Trim it to the sermon and try again.`);
      }
      if (info.durationSec > 0 && info.durationSec < config.jobs.minAudioSec) {
        throw new HttpError(422, 'too_short', `This recording is shorter than ${config.jobs.minAudioSec} seconds. Record a little more of the message and try again.`);
      }
      const f = fields.data;
      const status = await deps.jobs.create(userId, jobId, 'upload', {
        translation: f.translation,
        language: f.language ?? 'en',
        marks: parseMarks(f.marks),
        filePath: upload.filePath,
        ...(info.durationSec > 0 ? { probedSec: info.durationSec } : {}),
        ...(f.title ? { title: f.title } : {}),
        ...(f.preacher ? { preacher: f.preacher } : {}),
        ...(f.pushToken ? { pushToken: f.pushToken } : {}),
        ...(f.noteTitle ? { noteTitle: f.noteTitle } : {}),
      });
      keep = true;
      const body: CreateJobResponse = { jobId, status };
      return c.json(body, 202);
    } finally {
      if (!keep) await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  });

  // ---- POST /v1/sermons/jobs/link
  app.post('/v1/sermons/jobs/link', jsonLimit, async (c) => {
    const userId = c.get('userId');
    const req = await readJson(c, CreateLinkJobRequestSchema);
    const url = deps.links.precheck(req.url);
    try {
      await assertPublicUrl(url);
    } catch (err) {
      if (err instanceof UnsafeUrlError) throw new HttpError(422, 'unsupported_link', err.message);
      throw err;
    }
    if (req.startMs !== undefined && req.endMs !== undefined && req.endMs - req.startMs < config.jobs.minAudioSec * 1000) {
      throw new HttpError(422, 'too_short', `The selected part is shorter than ${config.jobs.minAudioSec} seconds.`);
    }
    if (req.startMs !== undefined && req.endMs !== undefined && req.endMs - req.startMs > config.jobs.maxAudioSec * 1000) {
      throw new HttpError(413, 'too_long', `The selected part is longer than ${Math.round(config.jobs.maxAudioSec / 60)} minutes.`);
    }
    limit(c, 'jobs', config.access.jobsPerHour, 60 * MINUTE);
    const jobId = newJobId();
    const status = await deps.jobs.create(userId, jobId, 'link', {
      url: url.toString(),
      translation: req.translation,
      language: req.language ?? 'en',
      marks: [],
      ...(req.startMs !== undefined ? { trimStartMs: req.startMs } : {}),
      ...(req.endMs !== undefined ? { trimEndMs: req.endMs } : {}),
      ...(req.pushToken ? { pushToken: req.pushToken } : {}),
      ...(req.noteTitle ? { noteTitle: req.noteTitle } : {}),
    });
    const body: CreateJobResponse = { jobId, status };
    return c.json(body, 202);
  });

  // ---- GET /v1/sermons/jobs/:id
  app.get('/v1/sermons/jobs/:id', async (c) => {
    const status = await deps.jobs.status(c.get('userId'), c.req.param('id'));
    if (!status) return apiError(c, 404, 'not_found', 'No job with that id.');
    c.header('Cache-Control', 'no-store');
    return c.json(status);
  });

  // ---- POST /v1/notes/tidy
  app.post('/v1/notes/tidy', jsonLimit, async (c) => {
    const req = await readJson(c, TidyNotesRequestSchema);
    limit(c, 'ai', config.access.aiPerMinute, MINUTE);
    const result = await analyzeNotes(deps.llm, {
      source: { kind: 'notes', text: req.text },
      translation: req.translation,
      language: req.language ?? 'en',
      marks: [],
    });
    return c.json({ result });
  });

  // ---- POST /v1/study
  app.post('/v1/study', jsonLimit, async (c) => {
    const req = await readJson(c, StudyRequestSchema);
    const ref = validateRef(req.ref);
    if (!ref) throw new HttpError(400, 'bad_request', 'That Bible reference does not exist.');
    limit(c, 'ai', config.access.aiPerMinute, MINUTE);
    return c.json(await deps.study.study({ ...req, ref }));
  });

  // ---- POST /v1/chat
  app.post('/v1/chat', jsonLimit, async (c) => {
    const req = await readJson(c, ChatRequestSchema);
    limit(c, 'chat', config.access.chatPerMinute, MINUTE);
    return c.json(await deps.chat.reply(req));
  });

  // ---- POST /v1/devotional
  app.post('/v1/devotional', jsonLimit, async (c) => {
    const req = await readJson(c, DevotionalRequestSchema);
    limit(c, 'ai', config.access.aiPerMinute, MINUTE);
    return c.json(await deps.devotional.get(req));
  });

  app.notFound((c) => apiError(c, 404, 'not_found', 'Not found.'));

  app.onError((err, c) => {
    if (err instanceof HttpError) return apiError(c, err.status, err.code, err.message, err.headers);
    if (err instanceof JobError) return apiError(c, statusForCode(err.code), err.code, err.message);
    if (err instanceof LlmError) {
      log.warn('ai.failed', { path: c.req.path, code: err.code, ...errInfo(err.cause ?? err) });
      if (err.code === 'not_configured') return apiError(c, 503, 'server_error', 'AI features are not configured on this server.');
      const code = c.req.path === '/v1/notes/tidy' ? 'analysis_failed' : 'server_error';
      return apiError(c, 502, code, c.req.path === '/v1/notes/tidy' ? MESSAGES.analysisFailed : "We couldn't get an answer right now. Please try again.");
    }
    log.error('http.unhandled', { path: c.req.path, ...errInfo(err) });
    return apiError(c, 500, 'server_error', MESSAGES.serverError);
  });

  return app;
}
