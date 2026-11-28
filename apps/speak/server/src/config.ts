import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { z } from 'zod';

export type Provider = 'openrouter' | 'openai';

/**
 * Model ids, checked against OpenRouter's model list on 2026-11-28. Every one can be
 * overridden by an env var. See README "Models and cost".
 */
export const DEFAULT_MODELS = {
  /** Audio in, JSON out: one call per learner turn. */
  turn: 'google/gemini-3.1-flash-lite',
  turnFallback: 'google/gemini-3.5-flash-lite',
  /** Text-only structured tasks: recap, hints, translations, pocket cards, custom scenarios. */
  text: 'openai/gpt-6-luna',
  textFallback: 'anthropic/claude-haiku-5.5',
  /** Partner voice and phrase audio (text in, audio out, streamed pcm16). */
  tts: 'openai/gpt-audio-mini',
  /** One-off catalogue authoring (scripts/gen-catalogue.ts). */
  author: 'anthropic/claude-sonnet-5.5',
} as const;

const bool = (def: boolean) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v === '' ? def : /^(1|true|yes|on)$/i.test(v.trim())));
const int = (def: number, min = 0, max = Number.MAX_SAFE_INTEGER) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v.trim() === '' ? def : Number(v)))
    .pipe(z.number().int().min(min).max(max));
const str = () =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v.trim() === '' ? undefined : v.trim()));
const provider = (def: Provider) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v.trim() === '' ? def : v.trim().toLowerCase()))
    .pipe(z.enum(['openrouter', 'openai']));

const EnvSchema = z.object({
  PORT: int(8804, 1, 65535),
  HOST: str(),
  LOG_LEVEL: z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v.trim().toLowerCase() : 'info'))
    .pipe(z.enum(['debug', 'info', 'warn', 'error'])),
  APP_VERSION: str(),
  PUBLIC_BASE_URL: str(),

  OPENROUTER_API_KEY: str(),
  OPENAI_API_KEY: str(),
  OPENROUTER_BASE_URL: str(),
  OPENAI_BASE_URL: str(),
  AI_PROVIDER: provider('openrouter'),

  TURN_MODEL: str(),
  TURN_FALLBACK_MODEL: str(),
  TEXT_MODEL: str(),
  TEXT_FALLBACK_MODEL: str(),
  TTS_MODEL: str(),
  TTS_ENABLED: bool(true),
  AUTHOR_MODEL: str(),
  LLM_TIMEOUT_SECONDS: int(30, 5, 300),

  /** Signs phrase-audio ids so they can't be guessed. Random per process when unset. */
  AUDIO_SECRET: str(),
  AUDIO_CACHE_MB: int(150, 1, 4096),
  MAX_TURN_AUDIO_SECONDS: int(60, 5, 300),
  MAX_UPLOAD_MB: int(8, 1, 100),
  TMP_DIR: str(),
  FFMPEG_PATH: str(),

  REVENUECAT_SECRET_KEY: str(),
  ENTITLEMENT_ID: z.string().optional().transform((v) => v?.trim() || 'pro'),
  DAILY_LIVE_MINUTES: int(30, 1, 24 * 60),
  TRIAL_SESSION_SECONDS: int(180, 30, 3600),
  MAX_SESSION_MINUTES: int(12, 1, 120),
  TURNS_PER_MINUTE: int(30, 1),
  AI_REQUESTS_PER_MINUTE: int(20, 1),
  AUDIO_REQUESTS_PER_MINUTE: int(40, 1),
  SESSIONS_PER_HOUR: int(30, 1),
  SESSION_TTL_HOURS: int(24, 1, 24 * 60),

  CORS_ORIGINS: str(),
});

export type Config = ReturnType<typeof loadConfig>;

function packageVersion(): string {
  try {
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version?: string };
    return pkg.version ?? '0.0.0';
  } catch {
    return '0.0.0';
  }
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment: ${issues}`);
  }
  const e = parsed.data;
  return {
    port: e.PORT,
    host: e.HOST ?? '0.0.0.0',
    logLevel: e.LOG_LEVEL,
    version: e.APP_VERSION ?? process.env.RAILWAY_GIT_COMMIT_SHA?.slice(0, 7) ?? packageVersion(),
    /** Base for absolute audio URLs; when unset, URLs are built from the request's host. */
    publicBaseUrl: e.PUBLIC_BASE_URL?.replace(/\/$/, ''),
    provider: e.AI_PROVIDER,
    keys: { openrouter: e.OPENROUTER_API_KEY, openai: e.OPENAI_API_KEY },
    baseUrls: {
      openrouter: e.OPENROUTER_BASE_URL ?? 'https://openrouter.ai/api/v1',
      openai: e.OPENAI_BASE_URL ?? 'https://api.openai.com/v1',
    },
    models: {
      turn: e.TURN_MODEL ?? DEFAULT_MODELS.turn,
      turnFallback: e.TURN_FALLBACK_MODEL ?? DEFAULT_MODELS.turnFallback,
      text: e.TEXT_MODEL ?? DEFAULT_MODELS.text,
      textFallback: e.TEXT_FALLBACK_MODEL ?? DEFAULT_MODELS.textFallback,
      tts: e.TTS_MODEL ?? DEFAULT_MODELS.tts,
      author: e.AUTHOR_MODEL ?? DEFAULT_MODELS.author,
    },
    ttsEnabled: e.TTS_ENABLED,
    llmTimeoutMs: e.LLM_TIMEOUT_SECONDS * 1000,
    audio: {
      secret: e.AUDIO_SECRET,
      cacheBytes: e.AUDIO_CACHE_MB * 1024 * 1024,
      maxTurnSec: e.MAX_TURN_AUDIO_SECONDS,
      maxUploadBytes: e.MAX_UPLOAD_MB * 1024 * 1024,
      tmpDir: join(e.TMP_DIR ?? tmpdir(), 'pausa-audio'),
      ffmpeg: e.FFMPEG_PATH ?? 'ffmpeg',
    },
    access: {
      revenueCatSecretKey: e.REVENUECAT_SECRET_KEY,
      entitlementId: e.ENTITLEMENT_ID,
      dailyLiveSec: e.DAILY_LIVE_MINUTES * 60,
      trialSessionSec: e.TRIAL_SESSION_SECONDS,
      maxSessionSec: e.MAX_SESSION_MINUTES * 60,
      turnsPerMinute: e.TURNS_PER_MINUTE,
      aiPerMinute: e.AI_REQUESTS_PER_MINUTE,
      audioPerMinute: e.AUDIO_REQUESTS_PER_MINUTE,
      sessionsPerHour: e.SESSIONS_PER_HOUR,
    },
    sessionTtlMs: e.SESSION_TTL_HOURS * 3600_000,
    corsOrigins: e.CORS_ORIGINS ? e.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean) : ['*'],
  };
}
