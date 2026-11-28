import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { z } from 'zod';

export type Provider = 'openrouter' | 'openai';

/** Defaults chosen 2026-11-28 (spec: Flash-Lite for every model call). See README "Models". */
export const DEFAULT_MODELS = {
  llm: { openrouter: 'google/gemini-2.5-flash-lite', openai: 'gpt-5-nano' },
  llmFallback: { openrouter: 'openai/gpt-5-nano', openai: 'gpt-5-nano' },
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
const num = (def: number, min = 0) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v.trim() === '' ? def : Number(v)))
    .pipe(z.number().min(min));
const str = () =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v.trim() === '' ? undefined : v.trim()));

const EnvSchema = z.object({
  PORT: int(8803, 1, 65535),
  HOST: str(),
  LOG_LEVEL: z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v.trim().toLowerCase() : 'info'))
    .pipe(z.enum(['debug', 'info', 'warn', 'error'])),
  APP_VERSION: str(),
  PUBLIC_BASE_URL: str(),

  AUTH_SECRET: str(),
  TOKEN_DAYS: int(365, 1),

  OPENROUTER_API_KEY: str(),
  OPENAI_API_KEY: str(),
  OPENROUTER_BASE_URL: str(),
  OPENAI_BASE_URL: str(),
  LLM_PROVIDER: z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v.trim().toLowerCase() : 'openrouter'))
    .pipe(z.enum(['openrouter', 'openai'])),
  LLM_MODEL: str(),
  LLM_FALLBACK_MODEL: str(),
  LLM_TIMEOUT_SECONDS: int(20, 3, 300),
  AI_DAILY_BUDGET_USD: num(1, 0),

  DATA_DIR: str(),
  TMP_DIR: str(),
  FFMPEG_PATH: str(),

  ENABLE_AUDIO_ARRANGE: bool(true),
  BASIC_PITCH_BACKEND: z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v.trim().toLowerCase() : 'auto'))
    .pipe(z.enum(['auto', 'tensorflow', 'wasm', 'cpu'])),
  BP_ONSET_THRESHOLD: num(0.5, 0),
  BP_FRAME_THRESHOLD: num(0.3, 0),
  BP_MIN_NOTE_FRAMES: int(11, 1),

  JOB_CONCURRENCY: int(2, 1, 16),
  MAX_QUEUED_JOBS: int(50, 1),
  MAX_AUDIO_MINUTES: num(10, 0.1),
  MIN_PART_SECONDS: num(10, 0),
  MAX_UPLOAD_MB: int(100, 1),
  AUDIO_RETENTION_HOURS: num(24, 0.01),

  REVENUECAT_SECRET_KEY: str(),
  REVENUECAT_WEBHOOK_AUTH: str(),
  ENTITLEMENT_ID: z.string().optional().transform((v) => v?.trim() || 'plus'),
  ONE_SONG_PRODUCT_ID: z.string().optional().transform((v) => v?.trim() || 'keyleaf_one_song'),
  PLUS_SONGS_PER_MONTH: int(30, 1),

  SONGS_PER_HOUR: int(20, 1),
  COACH_PER_MINUTE: int(10, 1),
  TITLES_PER_MINUTE: int(20, 1),
  SUPPORT_PER_HOUR: int(10, 1),

  SUPPORT_INBOX: str(),
  CORS_ORIGINS: str(),
  EXPO_ACCESS_TOKEN: str(),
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

/** Fixed development secret: tokens survive restarts locally. Production must set AUTH_SECRET. */
export const DEV_AUTH_SECRET = 'keyleaf-dev-secret-change-me';

export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment: ${issues}`);
  }
  const e = parsed.data;
  const provider = e.LLM_PROVIDER;
  const dataDir = e.DATA_DIR ?? join(process.cwd(), 'data');
  return {
    port: e.PORT,
    host: e.HOST ?? '0.0.0.0',
    logLevel: e.LOG_LEVEL,
    version: e.APP_VERSION ?? process.env.RAILWAY_GIT_COMMIT_SHA?.slice(0, 7) ?? packageVersion(),
    publicBaseUrl: e.PUBLIC_BASE_URL?.replace(/\/$/, '') ?? '',
    auth: { secret: e.AUTH_SECRET ?? DEV_AUTH_SECRET, devSecret: !e.AUTH_SECRET, tokenDays: e.TOKEN_DAYS },
    keys: { openrouter: e.OPENROUTER_API_KEY, openai: e.OPENAI_API_KEY },
    baseUrls: {
      openrouter: e.OPENROUTER_BASE_URL ?? 'https://openrouter.ai/api/v1',
      openai: e.OPENAI_BASE_URL ?? 'https://api.openai.com/v1',
    },
    llm: {
      provider,
      model: e.LLM_MODEL ?? DEFAULT_MODELS.llm[provider],
      fallbackModel: e.LLM_FALLBACK_MODEL ?? DEFAULT_MODELS.llmFallback[provider],
      timeoutMs: e.LLM_TIMEOUT_SECONDS * 1000,
      dailyBudgetUsd: e.AI_DAILY_BUDGET_USD,
    },
    storage: {
      dataDir,
      dbPath: join(dataDir, 'keyleaf.db'),
      blobDir: join(dataDir, 'blobs'),
      tmpDir: join(e.TMP_DIR ?? tmpdir(), 'keyleaf-jobs'),
    },
    ffmpegPath: e.FFMPEG_PATH,
    audio: {
      enabled: e.ENABLE_AUDIO_ARRANGE,
      backend: e.BASIC_PITCH_BACKEND,
      onsetThreshold: e.BP_ONSET_THRESHOLD,
      frameThreshold: e.BP_FRAME_THRESHOLD,
      minNoteFrames: e.BP_MIN_NOTE_FRAMES,
    },
    jobs: {
      concurrency: e.JOB_CONCURRENCY,
      maxQueued: e.MAX_QUEUED_JOBS,
      maxAudioSec: e.MAX_AUDIO_MINUTES * 60,
      minPartSec: e.MIN_PART_SECONDS,
      maxUploadBytes: e.MAX_UPLOAD_MB * 1024 * 1024,
      audioRetentionMs: e.AUDIO_RETENTION_HOURS * 3600_000,
    },
    access: {
      revenueCatSecretKey: e.REVENUECAT_SECRET_KEY,
      webhookAuth: e.REVENUECAT_WEBHOOK_AUTH,
      entitlementId: e.ENTITLEMENT_ID,
      oneSongProductId: e.ONE_SONG_PRODUCT_ID,
      plusSongsPerMonth: e.PLUS_SONGS_PER_MONTH,
      songsPerHour: e.SONGS_PER_HOUR,
      coachPerMinute: e.COACH_PER_MINUTE,
      titlesPerMinute: e.TITLES_PER_MINUTE,
      supportPerHour: e.SUPPORT_PER_HOUR,
    },
    supportInbox: e.SUPPORT_INBOX,
    corsOrigins: e.CORS_ORIGINS ? e.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean) : ['*'],
    expoAccessToken: e.EXPO_ACCESS_TOKEN,
  };
}

/** Dev mode: no RevenueCat key, so purchases and Plus are trusted from the app (sandbox). */
export const isDevAccess = (c: Config) => !c.access.revenueCatSecretKey;
