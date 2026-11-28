import { mkdir, rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { cors } from 'hono/cors';
import type { z } from 'zod';
import type { Config } from './config.js';
import type {
  CreateSessionResponse,
  DrillCheckResponse,
  EndSessionResponse,
  HintResponse,
  PocketCardResponse,
  PhraseAudioResponse,
  ScenariosResponse,
  TurnResponse,
  UiLanguage,
  UsageResponse,
} from './contract.js';
import { apiError, HttpError } from './errors.js';
import { errInfo, userTag, type Logger } from './log.js';
import {
  CreateSessionSchema,
  CustomScenarioSchema,
  CutMeOffSchema,
  DrillFieldsSchema,
  EndSessionSchema,
  FeedbackSchema,
  PhraseAudioSchema,
  PocketCardSchema,
  TranslateSchema,
  TurnFieldsSchema,
} from './schemas.js';
import { formatIssues, LlmError, type LlmClient } from './llm/client.js';
import { EntitlementUnavailableError, type EntitlementChecker } from './access/revenuecat.js';
import type { SlidingWindowLimiter } from './access/limits.js';
import type { UsageLedger } from './access/usage.js';
import { decodeToPcm, voicedSeconds } from './audio/pcm.js';
import { receiveUpload } from './routes/upload.js';
import { catalogue, CATALOGUE_VERSION } from './content/catalogue.js';
import { characterById, VOICES } from './content/characters.js';
import { cutMeOff, newSession, runTurn, type Session, type SessionStore } from './talk/sessions.js';
import { buildRecap, customScenario, hintFor, keyPhraseHints, pocketCard, translate } from './talk/text.js';
import { msg, uiFromHeader } from './talk/messages.js';
import { checkDrill, transcribe } from './drills/check.js';
import { paceFor, type PhraseAudio } from './tts/tts.js';

export type AppDeps = {
  config: Config;
  log: Logger;
  /** Audio in, JSON out (one call per learner turn, drill transcripts). */
  turnLlm: LlmClient;
  /** Text-only structured tasks. */
  textLlm: LlmClient;
  audio: PhraseAudio;
  sessions: SessionStore;
  usage: UsageLedger;
  entitlements: EntitlementChecker | null;
  limiter: SlidingWindowLimiter;
  feedback: { add(entry: Record<string, unknown>): void };
  now?: () => number;
};

type AppEnv = { Variables: { userId: string; ui: UiLanguage; pro: boolean } };

const MINUTE = 60_000;

export function createApp(deps: AppDeps): Hono<AppEnv> {
  const { config, log } = deps;
  const now = deps.now ?? Date.now;
  const app = new Hono<AppEnv>();

  app.use(
    '*',
    cors({
      origin: config.corsOrigins.includes('*') ? '*' : config.corsOrigins,
      allowMethods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
      allowHeaders: ['Content-Type', 'X-App-User-Id', 'X-Client', 'X-Ui-Language', 'X-Dev-Entitlement'],
      maxAge: 600,
    }),
  );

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

  // Phrase and reply audio. Public on purpose: ids are HMACs, and <audio> elements can't send headers.
  app.get('/audio/:file', async (c) => {
    const id = c.req.param('file').replace(/\.wav$/, '');
    if (!/^[a-f0-9]{32}$/.test(id)) return apiError(c, 404, 'not_found', 'Not found.');
    const r = await deps.audio.get(id);
    if (!r) return apiError(c, 404, 'not_found', 'Not found.');
    return c.body(new Uint8Array(r.wav), 200, { 'Content-Type': 'audio/wav', 'Cache-Control': 'public, max-age=604800, immutable', 'X-Duration-Ms': String(r.durationMs) });
  });

  // ---- identity and entitlement for /v1
  app.use('/v1/*', async (c, next) => {
    const ui = uiFromHeader(c.req.header('x-ui-language'));
    c.set('ui', ui);
    const userId = c.req.header('x-app-user-id')?.trim();
    if (!userId || userId.length > 200 || /[\u0000-\u001f\u007f]/.test(userId)) {
      return apiError(c, 401, 'bad_request', 'Missing or invalid X-App-User-Id header.');
    }
    c.set('userId', userId);
    let pro: boolean;
    if (deps.entitlements) {
      try {
        pro = await deps.entitlements.isEntitled(userId);
      } catch (err) {
        if (err instanceof EntitlementUnavailableError) return apiError(c, 503, 'server_error', msg(ui, 'checkUnavailable'), { 'Retry-After': '30' });
        throw err;
      }
    } else {
      // Dev mode (no RevenueCat key): debug builds say whether their sandbox purchase is active.
      pro = c.req.header('x-dev-entitlement') !== 'none';
    }
    c.set('pro', pro);
    await next();
  });

  const limit = (c: Context<AppEnv>, bucket: string, max: number, windowMs: number) => {
    const r = deps.limiter.take(`${bucket}:${c.get('userId')}`, max, windowMs);
    if (!r.ok) throw new HttpError(429, 'rate_limited', msg(c.get('ui'), 'rateLimited'), { 'Retry-After': String(r.retryAfterSec) });
  };
  const requirePro = (c: Context<AppEnv>) => {
    if (!c.get('pro')) throw new HttpError(402, 'entitlement_required', msg(c.get('ui'), 'entitlement'));
  };

  const jsonLimit = bodyLimit({ maxSize: 1024 * 1024, onError: (c) => apiError(c, 413, 'bad_request', 'The request body is too large.') });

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

  const baseUrl = (c: Context) => {
    if (config.publicBaseUrl) return config.publicBaseUrl;
    const u = new URL(c.req.url);
    const proto = c.req.header('x-forwarded-proto')?.split(',')[0]?.trim() || u.protocol.replace(':', '');
    const host = c.req.header('x-forwarded-host') ?? c.req.header('host') ?? u.host;
    return `${proto}://${host}`;
  };
  const audioUrl = (c: Context, s: Pick<Session, 'mode' | 'character' | 'speed'>, text: string): string | null => {
    if (s.mode !== 'live' || !deps.audio.enabled || !config.ttsEnabled || !text.trim()) return null;
    const id = deps.audio.request(text, s.character.voice, paceFor(s.speed * s.character.pace));
    return `${baseUrl(c)}/audio/${id}.wav`;
  };

  const getSession = (c: Context<AppEnv>): Session => {
    const s = deps.sessions.get(c.req.param('id') ?? '', c.get('userId'));
    if (!s) throw new HttpError(404, 'not_found', msg(c.get('ui'), 'notFound'));
    if (s.kind !== 'trial' && !c.get('pro')) throw new HttpError(402, 'entitlement_required', msg(c.get('ui'), 'entitlement'));
    return s;
  };

  /** Multipart audio → 16 kHz PCM; the file is deleted as soon as it is decoded (audio is never kept). */
  async function receiveAudio(c: Context<AppEnv>, optional: boolean) {
    const dir = join(config.audio.tmpDir, randomUUID());
    await mkdir(dir, { recursive: true });
    try {
      const up = await receiveUpload(c.req.raw, dir, config.audio.maxUploadBytes, { fileField: 'audio', optional });
      let pcm: Buffer | undefined;
      if (up.filePath) {
        pcm = await decodeToPcm(config.audio.ffmpeg, up.filePath, config.audio.maxTurnSec).catch((err: unknown) => {
          log.warn('audio.decode_failed', errInfo(err));
          throw new HttpError(422, 'audio_unreadable', msg(c.get('ui'), 'audioUnreadable'));
        });
      }
      return { pcm, fields: up.fields };
    } finally {
      await rm(dir, { recursive: true, force: true }).catch(() => undefined);
    }
  }

  // ---- POST /v1/sessions (TALK-01, ACT-05)
  app.post('/v1/sessions', jsonLimit, async (c) => {
    const req = await readJson(c, CreateSessionSchema);
    const userId = c.get('userId');
    c.set('ui', req.uiLanguage);
    if (req.kind === 'trial') {
      if (deps.usage.trialUsed(userId)) throw new HttpError(403, 'trial_used', msg(req.uiLanguage, 'trialUsed'));
    } else requirePro(c);
    limit(c, 'sessions', config.access.sessionsPerHour, 60 * MINUTE);
    const remaining = Math.max(0, config.access.dailyLiveSec - deps.usage.liveSec(userId));
    if (req.kind !== 'trial' && req.mode === 'live' && remaining <= 0) {
      throw new HttpError(429, 'daily_live_limit', msg(req.uiLanguage, 'dailyLimit'), {}, 'standard');
    }
    const maxSec = req.kind === 'trial' ? config.access.trialSessionSec : config.access.maxSessionSec;
    const s = newSession(req, userId, maxSec, now());
    deps.sessions.put(s);
    if (req.kind === 'trial') deps.usage.startTrial(userId, s.id);
    const openingText = req.resume?.length ? ([...req.resume].reverse().find((t) => t.role === 'partner')?.text ?? s.scenario.openingLine) : s.scenario.openingLine;
    const body: CreateSessionResponse = {
      sessionId: s.id,
      mode: s.mode,
      scenario: s.scenario,
      opening: { text: openingText, textNative: req.resume?.length ? '' : s.scenario.openingLineNative, audioUrl: audioUrl(c, s, openingText) },
      voice: { id: s.character.voice, speed: s.speed },
      limits: { maxSessionSec: maxSec, remainingTodaySec: req.kind === 'trial' ? maxSec : remaining },
    };
    log.info('session.start', { sid: s.id.slice(-8), uid: userTag(userId), kind: s.kind, mode: s.mode, scenario: s.scenario.custom ? 'custom' : s.scenario.id, level: s.level, native: s.nativeLanguage });
    return c.json(body, 201);
  });

  // ---- POST /v1/sessions/:id/turns (TALK-02, TALK-03, TALK-05, TALK-07)
  app.post('/v1/sessions/:id/turns', async (c) => {
    const s = getSession(c);
    c.set('ui', s.uiLanguage);
    limit(c, 'turns', config.access.turnsPerMinute, MINUTE);
    if (s.mode === 'live' && s.kind !== 'trial' && deps.usage.liveSec(s.userId) >= config.access.dailyLiveSec) {
      throw new HttpError(429, 'daily_live_limit', msg(s.uiLanguage, 'dailyLimit'), {}, 'standard');
    }
    const { pcm, fields } = await receiveAudio(c, true);
    const f = TurnFieldsSchema.safeParse(fields);
    if (!f.success) throw new HttpError(400, 'bad_request', `Invalid form fields:\n${formatIssues(f.error, 5)}`);
    if (!pcm && !f.data.text) throw new HttpError(400, 'bad_request', 'Send audio or text.');

    // Under 0.15 s of voice with nothing waiting: not a turn (the mic picked up a click or a breath).
    if (pcm && !s.pending && voicedSeconds(pcm, 16_000, 500) < 0.15 && !f.data.force) {
      const body: TurnResponse = { turnIndex: s.learnerTurns, complete: true, heardSpeech: false, learner: { text: '', lang: 'en', langs: [] } };
      return c.json(body);
    }

    const t = now();
    if (s.mode === 'live' && s.kind !== 'trial') deps.usage.addLive(s.userId, Math.min(60, (t - s.lastActivityAt) / 1000));
    const res = await runTurn(
      s,
      {
        ...(pcm ? { pcm } : {}),
        ...(f.data.text ? { text: f.data.text } : {}),
        ...(f.data.typedLang ? { typedLang: f.data.typedLang } : {}),
        force: f.data.force === '1',
        lifelineRequested: f.data.lifelineRequested === '1',
        fix: f.data.fix === '1',
        ...(f.data.elapsedSec ? { elapsedSec: Number(f.data.elapsedSec) } : {}),
      },
      deps.turnLlm,
      log,
      t,
      Math.min(config.llmTimeoutMs, 14_000),
    );
    if (res.complete && res.heardSpeech && s.kind === 'trial') deps.usage.trialTurn(s.userId, s.id);
    if (res.reply) res.reply.audioUrl = audioUrl(c, s, res.reply.text);
    return c.json(res);
  });

  // ---- POST /v1/sessions/:id/hint (TALK-04)
  app.post('/v1/sessions/:id/hint', async (c) => {
    const s = getSession(c);
    limit(c, 'ai', config.access.aiPerMinute, MINUTE);
    let options = keyPhraseHints(s);
    try {
      options = await hintFor(deps.textLlm, s, 4000);
    } catch (err) {
      log.warn('hint.fallback', errInfo(err));
    }
    s.hints.push(...options);
    const body: HintResponse = { options };
    return c.json(body);
  });

  // ---- POST /v1/sessions/:id/cut-me-off (TALK-02)
  app.post('/v1/sessions/:id/cut-me-off', jsonLimit, async (c) => {
    const s = getSession(c);
    await readJson(c, CutMeOffSchema);
    cutMeOff(s);
    deps.feedback.add({ kind: 'cut_me_off', sessionId: s.id, at: now() });
    return c.body(null, 204);
  });

  // ---- POST /v1/sessions/:id/end (TALK-10)
  app.post('/v1/sessions/:id/end', jsonLimit, async (c) => {
    const s = deps.sessions.get(c.req.param('id'), c.get('userId'));
    if (!s) throw new HttpError(404, 'not_found', msg(c.get('ui'), 'notFound'));
    const req = await readJson(c, EndSessionSchema);
    limit(c, 'ai', config.access.aiPerMinute, MINUTE);
    s.ended = true;
    s.pending = null;
    const recap = await buildRecap(deps.textLlm, s, req, 20_000);
    log.info('session.end', { sid: s.id.slice(-8), endedBy: req.endedBy, sec: Math.round(req.durationSec), learnerTurns: recap.learnerTurns, lifelines: recap.lifelinesUsed, firstCompleted: s.kind === 'trial' && recap.learnerTurns >= 4 });
    const body: EndSessionResponse = { recap };
    return c.json(body);
  });

  // ---- GET /v1/scenarios (SCEN-01)
  app.get('/v1/scenarios', (c) => {
    const since = Number(c.req.query('since') ?? 0);
    const body: ScenariosResponse = { version: CATALOGUE_VERSION, scenarios: since >= CATALOGUE_VERSION ? [] : catalogue() };
    return c.json(body);
  });

  // ---- POST /v1/scenarios/custom (SCEN-03)
  app.post('/v1/scenarios/custom', jsonLimit, async (c) => {
    const req = await readJson(c, CustomScenarioSchema);
    c.set('ui', req.uiLanguage);
    requirePro(c);
    limit(c, 'ai', config.access.aiPerMinute, MINUTE);
    const scenario = await customScenario(deps.textLlm, req, characterById(req.characterId), 25_000);
    return c.json({ scenario });
  });

  // ---- POST /v1/audio/phrase (PRAC-01, SCEN-02, SCEN-07)
  app.post('/v1/audio/phrase', jsonLimit, async (c) => {
    const req = await readJson(c, PhraseAudioSchema);
    if (!VOICES.has(req.voice)) throw new HttpError(400, 'bad_request', 'Unknown voice.');
    limit(c, 'audio', config.access.audioPerMinute, MINUTE);
    if (!deps.audio.enabled || !config.ttsEnabled) throw new HttpError(503, 'model_unavailable', msg(c.get('ui'), 'modelUnavailable'));
    try {
      const r = await deps.audio.ensure(req.text, req.voice, paceFor(req.speed));
      const body: PhraseAudioResponse = { url: `${baseUrl(c)}/audio/${r.id}.wav`, durationMs: r.durationMs };
      return c.json(body);
    } catch {
      throw new HttpError(502, 'model_unavailable', msg(c.get('ui'), 'modelUnavailable'));
    }
  });

  // ---- POST /v1/drills/check (PRAC-02, PRAC-03)
  app.post('/v1/drills/check', async (c) => {
    requirePro(c);
    limit(c, 'ai', config.access.aiPerMinute, MINUTE);
    const { pcm, fields } = await receiveAudio(c, false);
    const f = DrillFieldsSchema.safeParse(fields);
    if (!f.success) throw new HttpError(400, 'bad_request', `Invalid form fields:\n${formatIssues(f.error, 5)}`);
    const ui = f.data.uiLanguage ?? c.get('ui');
    const heard = pcm && voicedSeconds(pcm, 16_000, 500) >= 0.15 ? await transcribe(deps.turnLlm, pcm, 12_000) : '';
    const body: DrillCheckResponse = checkDrill(f.data.targetText, heard, ui);
    return c.json(body);
  });

  // ---- POST /v1/pocket-cards (SCEN-07)
  app.post('/v1/pocket-cards', jsonLimit, async (c) => {
    const req = await readJson(c, PocketCardSchema);
    c.set('ui', req.uiLanguage);
    requirePro(c);
    limit(c, 'ai', config.access.aiPerMinute, MINUTE);
    const draft = await pocketCard(deps.textLlm, req.scenario, req.phrases, req.uiLanguage, 20_000);
    const voice = characterById(req.scenario.characterId).voice;
    const body: PocketCardResponse = {
      card: {
        title: draft.title,
        titleNative: req.uiLanguage === 'en' ? '' : draft.titleNative,
        lines: draft.lines.slice(0, 5).map((l) => ({
          en: l.en,
          native: req.uiLanguage === 'en' ? '' : l.native,
          audioUrl: deps.audio.enabled && config.ttsEnabled ? `${baseUrl(c)}/audio/${deps.audio.request(l.en, voice, 'slow')}.wav` : null,
        })),
      },
    };
    return c.json(body);
  });

  // ---- POST /v1/translate (TALK-06)
  const translations = new Map<string, string>();
  app.post('/v1/translate', jsonLimit, async (c) => {
    const req = await readJson(c, TranslateSchema);
    limit(c, 'ai', config.access.aiPerMinute * 2, MINUTE);
    const key = `${req.kind}|${req.to}|${req.text.toLowerCase()}|${req.kind === 'word' ? (req.context ?? '') : ''}`;
    let translation = translations.get(key);
    if (!translation) {
      translation = await translate(deps.textLlm, req.text, req.kind, req.to, req.context, 10_000);
      translations.set(key, translation);
      if (translations.size > 5000) translations.delete(translations.keys().next().value!);
    }
    return c.json({ translation });
  });

  // ---- GET /v1/usage (ACC-03)
  app.get('/v1/usage', (c) => {
    const userId = c.get('userId');
    const body: UsageResponse = {
      todayLiveSec: Math.round(deps.usage.liveSec(userId)),
      dailyLiveLimitSec: config.access.dailyLiveSec,
      trialConversationUsed: deps.usage.trialUsed(userId),
      pro: c.get('pro'),
    };
    c.header('Cache-Control', 'no-store');
    return c.json(body);
  });

  // ---- POST /v1/feedback (ACC-06, TALK-05)
  app.post('/v1/feedback', jsonLimit, async (c) => {
    const req = await readJson(c, FeedbackSchema);
    limit(c, 'feedback', 30, MINUTE);
    deps.feedback.add({ ...req, uid: userTag(c.get('userId')), at: now() });
    log.info('feedback', { kind: req.kind, rating: req.rating ?? null, hasNote: !!req.note });
    return c.body(null, 204);
  });

  // ---- DELETE /v1/me (ACC-04)
  app.delete('/v1/me', (c) => {
    const userId = c.get('userId');
    const n = deps.sessions.deleteUser(userId);
    deps.usage.deleteUser(userId);
    log.info('me.deleted', { uid: userTag(userId), sessions: n });
    return c.body(null, 204);
  });

  app.notFound((c) => apiError(c, 404, 'not_found', 'Not found.'));

  app.onError((err, c) => {
    const ui = (c.get('ui') as UiLanguage | undefined) ?? 'en';
    if (err instanceof HttpError) return apiError(c, err.status, err.code, err.message, err.headers, err.fallback);
    if (err instanceof LlmError) {
      log.warn('ai.failed', { path: c.req.path, code: err.code, ...errInfo(err.cause ?? err) });
      return apiError(c, err.code === 'not_configured' ? 503 : 502, 'model_unavailable', msg(ui, 'modelUnavailable'));
    }
    log.error('http.unhandled', { path: c.req.path, ...errInfo(err) });
    return apiError(c, 500, 'server_error', msg(ui, 'serverError'));
  });

  return app;
}
