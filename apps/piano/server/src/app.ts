import { mkdir, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import type { z } from 'zod';
import { probe } from './audio/ffmpeg.js';
import { newId, signToken, verifyToken } from './auth/token.js';
import { isDevAccess } from './config.js';
import type {
  AuthResponse,
  CoachTipResponse,
  DeleteSongResponse,
  HealthResponse,
  MeResponse,
  OkResponse,
  SongListResponse,
  SongUnlockResponse,
  SupportResponse,
  TitleCleanResponse,
} from './contract.js';
import type { Deps } from './deps.js';
import { apiError, HttpError, MESSAGES } from './errors.js';
import { formatIssues } from './llm/client.js';
import { errInfo, userTag } from './log.js';
import { pickExtension, receiveUpload } from './routes/upload.js';
import {
  AuthAnonymousSchema,
  CoachTipSchema,
  CreateSongFieldsSchema,
  ReportSchema,
  RevenueCatWebhookSchema,
  SongUnlockSchema,
  SupportSchema,
  TitleCleanSchema,
} from './schemas.js';
import type { UserRow } from './store/db.js';
import { EntitlementUnavailableError } from './access/revenuecat.js';

type AppEnv = { Variables: { user: UserRow } };

const MINUTE = 60_000;
const OPEN_ROUTES = new Set(['/v1/auth/anonymous', '/v1/webhooks/revenuecat']);

export function createApp(deps: Deps): Hono<AppEnv> {
  const { config, log, store } = deps;
  const app = new Hono<AppEnv>();
  const dev = isDevAccess(config);

  app.use(
    '*',
    cors({
      origin: config.corsOrigins.includes('*') ? '*' : config.corsOrigins,
      allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'Authorization', 'X-Client', 'X-Keyleaf-Sandbox-Plus'],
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
      path: c.req.routePath === '/*' ? c.req.path.slice(0, 80) : c.req.routePath,
      status: c.res.status,
      ms: Date.now() - started,
      ...(user ? { uid: userTag(user.id) } : {}),
    });
  });

  app.get('/health', (c) => {
    const body: HealthResponse = { ok: true, version: config.version, audioArrange: deps.audioReady(), backend: deps.transcriber.backend };
    return c.json(body);
  });

  // ---- bearer auth for /v1
  app.use('/v1/*', async (c, next) => {
    if (OPEN_ROUTES.has(c.req.path)) return next();
    const h = c.req.header('authorization') ?? '';
    const m = /^Bearer\s+(.+)$/i.exec(h);
    const userId = m ? verifyToken(m[1]!.trim(), config.auth.secret) : null;
    const user = userId ? await store.getUser(userId) : null;
    if (!user) return apiError(c, 401, 'unauthorized', 'Please sign in again.');
    c.set('user', user);
    await next();
  });

  const limit = (c: Context<AppEnv>, bucket: string, max: number, windowMs: number) => {
    const r = deps.limiter.take(`${bucket}:${c.get('user').id}`, max, windowMs);
    if (!r.ok) throw new HttpError(429, 'rate_limited', 'Too many requests. Please wait a moment and try again.', { 'Retry-After': String(r.retryAfterSec) });
  };

  /** Dev mode only: the app's sandbox Plus (no RevenueCat key configured on this server). */
  const devPlus = (c: Context<AppEnv>) => dev && c.req.header('x-keyleaf-sandbox-plus') === '1';

  const jsonLimit = (max = 64 * 1024) =>
    bodyLimit({ maxSize: max, onError: (c) => apiError(c, 413, 'bad_request', 'The request body is too large.') });

  async function readJson<T extends z.ZodType>(c: Context, schema: T): Promise<z.infer<T>> {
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

  async function ownSong(c: Context<AppEnv>) {
    const song = await store.getSong(c.req.param('id') ?? '');
    if (!song || song.userId !== c.get('user').id || song.deletedAt) throw new HttpError(404, 'not_found', 'No song with that id.');
    return song;
  }

  // ---- POST /v1/auth/anonymous (ACT-01: no account, no email)
  app.post('/v1/auth/anonymous', jsonLimit(), async (c) => {
    const req = await readJson(c, AuthAnonymousSchema);
    const { user } = await store.findOrCreateUser({ id: newId('usr'), deviceId: req.deviceId, ...(req.revenuecatAppUserId ? { revenuecatId: req.revenuecatAppUserId } : {}) });
    const body: AuthResponse = { userId: user.id, token: signToken(user.id, config.auth.secret, config.auth.tokenDays), freeSongAvailable: !user.freeSongId };
    return c.json(body);
  });

  // ---- GET /v1/me (ACC-02)
  app.get('/v1/me', async (c) => {
    const user = (await store.getUser(c.get('user').id))!;
    const body: MeResponse = await deps.access.me(user, devPlus(c));
    c.header('Cache-Control', 'no-store');
    return c.json(body);
  });

  // ---- POST /v1/songs (ADD-02, ADD-03, ADD-04, ADD-05)
  app.post('/v1/songs', async (c) => {
    const user = (await store.getUser(c.get('user').id))!;
    limit(c, 'songs', config.access.songsPerHour, 60 * MINUTE);
    if (deps.songs.queueSize >= config.jobs.maxQueued) throw new HttpError(503, 'busy', 'Lots of songs right now. Try again in a minute.', { 'Retry-After': '60' });
    const dir = join(config.storage.tmpDir, newId('up'));
    await mkdir(dir, { recursive: true });
    try {
      const upload = await receiveUpload(c.req.raw, dir, config.jobs.maxUploadBytes);
      const parsed = CreateSongFieldsSchema.safeParse(upload.fields);
      if (!parsed.success) throw new HttpError(400, 'bad_request', `Invalid form fields:\n${formatIssues(parsed.error, 5)}`);
      const f = parsed.data;
      if (f.personalUseConfirmed !== 'true') throw new HttpError(400, 'bad_request', 'Tick "This is for my own practice" to arrange this song.');
      const ext = pickExtension(upload.filename, upload.mimeType);
      let durationSec = 0;
      let startMs = f.startMs ?? null;
      let endMs = f.endMs ?? null;
      if (f.kind === 'audio' || f.kind === 'recording') {
        if (!deps.audioReady()) throw new HttpError(503, 'audio_disabled', 'Arranging from audio is paused right now. Import MIDI or MusicXML, or play a free classic.');
        const info = await probe(deps.ffmpeg, upload.filePath).catch(() => null);
        if (!info || !info.hasAudio) throw new HttpError(415, 'unsupported', "That file isn't audio we can read. Use MP3, M4A, WAV, AAC, FLAC, AIFF or a video. Songs from music apps are protected; use a file you own, or play it on a speaker and use Listen.");
        durationSec = info.durationSec;
        if (endMs !== null && durationSec > 0) endMs = Math.min(endMs, Math.round(durationSec * 1000));
        const part = endMs !== null ? (endMs - (startMs ?? 0)) / 1000 : durationSec - (startMs ?? 0) / 1000;
        const cap = config.jobs.maxAudioSec >= 60 ? `${Math.round(config.jobs.maxAudioSec / 60)} minutes` : `${Math.round(config.jobs.maxAudioSec)} seconds`;
        if (part > config.jobs.maxAudioSec + 0.5) throw new HttpError(413, 'too_long', `Pick a part up to ${cap}.`);
        if (part < config.jobs.minPartSec - 0.05) throw new HttpError(422, 'too_short', `Pick at least ${config.jobs.minPartSec} seconds.`);
        if (startMs === null && endMs === null) {
          startMs = 0;
          endMs = Math.round(durationSec * 1000);
        }
      } else {
        const head = (await readFile(upload.filePath)).subarray(0, 64);
        const isMidi = head.subarray(0, 4).toString('latin1') === 'MThd';
        const isZip = head[0] === 0x50 && head[1] === 0x4b;
        const isXml = /^\s*(<\?xml|<!DOCTYPE|<score-partwise)/i.test(head.toString('utf8').replace(/^﻿/, ''));
        if (f.kind === 'midi' && !isMidi) throw new HttpError(415, 'unsupported', "We couldn't read this file. Use a .mid or .midi file.");
        if (f.kind === 'musicxml' && !isZip && !isXml) throw new HttpError(415, 'unsupported', "We couldn't read this file. Use .musicxml, .mxl or .xml from MuseScore, Flat or Sibelius.");
        startMs = null;
        endMs = null;
      }
      const title = f.title?.trim() || (upload.filename ?? 'My song').replace(/\.[a-z0-9]{2,8}$/i, '').slice(0, 80);
      const res = await deps.songs.create({
        user,
        kind: f.kind,
        unlock: f.unlock,
        ...(f.unlockToken ? { unlockToken: f.unlockToken } : {}),
        title,
        artist: f.artist?.trim() ?? '',
        startMs,
        endMs,
        durationSec,
        filePath: upload.filePath,
        fileExt: ext || (f.kind === 'midi' ? '.mid' : f.kind === 'musicxml' ? '.musicxml' : '.audio'),
        melodyTrack: f.melodyTrack ?? null,
        part: f.part ?? null,
        pushToken: f.pushToken ?? null,
        devPlus: devPlus(c),
      });
      return c.json(res, 202);
    } finally {
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  });

  // ---- GET /v1/songs (sync list, LIB-01 / ACT-06)
  app.get('/v1/songs', async (c) => {
    const since = c.req.query('since');
    const t = since ? Date.parse(since) : NaN;
    const rows = await store.listSongs(c.get('user').id, Number.isFinite(t) ? t : undefined);
    const body: SongListResponse = { songs: rows.map((s) => ({ songId: s.id, title: s.title, status: s.status, updatedAt: new Date(s.updatedAt).toISOString() })) };
    return c.json(body);
  });

  // ---- GET /v1/songs/:id (ADD-06 progress)
  app.get('/v1/songs/:id', async (c) => {
    const song = await ownSong(c);
    c.header('Cache-Control', 'no-store');
    return c.json(deps.songs.toStatus(song));
  });

  // ---- GET /v1/songs/:id/files/:name (model.json, level-N.musicxml, level-N.mid)
  app.get('/v1/songs/:id/files/:name', async (c) => {
    const song = await ownSong(c);
    const name = c.req.param('name');
    const data = await deps.songs.file(song, name);
    if (!data) throw new HttpError(404, 'not_found', 'No such file.');
    const type = name.endsWith('.json') ? 'application/json' : name.endsWith('.mid') ? 'audio/midi' : 'application/vnd.recordare.musicxml+xml';
    return c.body(new Uint8Array(data), 200, { 'Content-Type': type, 'Cache-Control': 'private, max-age=3600' });
  });

  // ---- DELETE /v1/songs/:id (LIB-04, ACC-03): audio, model and level files
  app.delete('/v1/songs/:id', async (c) => {
    const song = await ownSong(c);
    await deps.songs.remove(song);
    const body: DeleteSongResponse = { deleted: true };
    return c.json(body);
  });

  // ---- POST /v1/songs/:id/retry (ADD-06 "Try again")
  app.post('/v1/songs/:id/retry', async (c) => {
    const song = await ownSong(c);
    limit(c, 'songs', config.access.songsPerHour, 60 * MINUTE);
    const user = (await store.getUser(c.get('user').id))!;
    if (!(await deps.songs.retry(song, user, devPlus(c)))) throw new HttpError(409, 'bad_request', 'This song can’t be tried again. Add it again from the file.');
    return c.json(deps.songs.toStatus((await store.getSong(song.id))!), 202);
  });

  // ---- POST /v1/songs/:id/report (SONG-05, ACC-04)
  app.post('/v1/songs/:id/report', jsonLimit(), async (c) => {
    const song = await ownSong(c);
    const req = await readJson(c, ReportSchema);
    limit(c, 'report', 30, 60 * MINUTE);
    await store.addReport({ id: newId('rpt'), userId: song.userId, songId: song.id, level: req.level, issue: req.issue, measure: req.measure ?? null, note: req.note ?? null }, Date.now());
    log.info('song.report', { songId: song.id, issue: req.issue, level: req.level });
    const body: OkResponse = { ok: true };
    return c.json(body);
  });

  // ---- POST /v1/purchases/song-unlock (ACT-05 one song)
  app.post('/v1/purchases/song-unlock', jsonLimit(), async (c) => {
    const req = await readJson(c, SongUnlockSchema);
    const user = c.get('user');
    limit(c, 'purchase', 20, 60 * MINUTE);
    if (deps.entitlements) {
      if (!user.revenuecatId) throw new HttpError(400, 'bad_request', 'Restore purchases, then try again.');
      let ok: boolean;
      try {
        ok = await deps.entitlements.verifyPurchase(user.revenuecatId, req.transactionId, config.access.oneSongProductId);
      } catch (err) {
        if (err instanceof EntitlementUnavailableError) throw new HttpError(503, 'server_error', "We couldn't check your purchase right now. It's safe; try again shortly.", { 'Retry-After': '30' });
        throw err;
      }
      if (!ok) throw new HttpError(402, 'needs_purchase', "We couldn't find that purchase. Tap Restore and try again.");
    }
    const res = await store.addUnlock({ token: newId('ulk'), userId: user.id, transactionId: req.transactionId, productId: req.productId }, Date.now());
    if (res.userId !== user.id) throw new HttpError(409, 'bad_request', 'This purchase belongs to another account.');
    const body: SongUnlockResponse = { unlockToken: res.token, remainingUnlocks: await store.availableUnlocks(user.id) };
    return c.json(body);
  });

  // ---- POST /v1/coach/tip (PRAC-05)
  app.post('/v1/coach/tip', jsonLimit(), async (c) => {
    const req = await readJson(c, CoachTipSchema);
    limit(c, 'coach', config.access.coachPerMinute, MINUTE);
    const body: CoachTipResponse = await deps.coach.tip(req);
    return c.json(body);
  });

  // ---- POST /v1/titles/clean (ADD-05)
  app.post('/v1/titles/clean', jsonLimit(), async (c) => {
    const req = await readJson(c, TitleCleanSchema);
    limit(c, 'titles', config.access.titlesPerMinute, MINUTE);
    const body: TitleCleanResponse = await deps.titles.clean(req);
    return c.json(body);
  });

  // ---- POST /v1/support (ACC-04)
  app.post('/v1/support', jsonLimit(6 * 1024 * 1024), async (c) => {
    const req = await readJson(c, SupportSchema);
    limit(c, 'support', config.access.supportPerHour, 60 * MINUTE);
    const id = newId('tkt');
    let attachmentKey: string | null = null;
    if (req.attachmentBase64) {
      attachmentKey = `support/${id}/attachment`;
      await deps.blobs.put(attachmentKey, Buffer.from(req.attachmentBase64, 'base64'));
    }
    await store.addTicket({ id, userId: c.get('user').id, message: req.message, email: req.email ?? null, diagnosticsJson: JSON.stringify(req.diagnostics), attachmentKey }, Date.now());
    // Delivery to the support inbox (any transactional email API) is configured with SUPPORT_INBOX; see README.
    log.info('support.ticket', { ticketId: id, hasEmail: !!req.email, hasAttachment: !!attachmentKey, inbox: !!config.supportInbox });
    const body: SupportResponse = { ticketId: id, expectedReplyHours: 4 };
    return c.json(body);
  });

  // ---- POST /v1/webhooks/revenuecat (server only): keeps Plus status fresh between checks
  app.post('/v1/webhooks/revenuecat', jsonLimit(), async (c) => {
    if (!config.access.webhookAuth || c.req.header('authorization') !== config.access.webhookAuth) return apiError(c, 401, 'unauthorized', 'Bad webhook authorization.');
    const req = await readJson(c, RevenueCatWebhookSchema);
    const e = req.event;
    const hasPlus = (e.entitlement_ids ?? []).includes(config.access.entitlementId);
    if (hasPlus) {
      const until = e.type === 'EXPIRATION' ? null : (e.expiration_at_ms ?? null);
      await store.setPlusUntil(e.app_user_id, until);
    }
    log.info('revenuecat.webhook', { type: e.type, uid: userTag(e.app_user_id) });
    const body: OkResponse = { ok: true };
    return c.json(body);
  });

  app.notFound((c) => apiError(c, 404, 'not_found', 'Not found.'));

  app.onError((err, c) => {
    if (err instanceof HttpError) return apiError(c, err.status, err.code, err.message, err.headers);
    log.error('http.unhandled', { path: c.req.path, ...errInfo(err) });
    return apiError(c, 500, 'server_error', MESSAGES.serverError);
  });

  return app;
}
