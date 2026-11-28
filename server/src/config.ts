import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { z } from 'zod';

export type Provider = 'openrouter' | 'openai';

/** Defaults chosen in Nov 2026; see README "Models". */
export const DEFAULT_MODELS = {
  llm: { openrouter: 'anthropic/claude-sonnet-5.5', openai: 'gpt-6.2-sol' },
  llmFallback: { openrouter: 'openai/gpt-6.2-sol', openai: 'gpt-6.2-sol' },
  transcribe: { openai: 'whisper-1', openrouter: 'openai/whisper-large-v3' },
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
const provider = (def: Provider) =>
  z
    .string()
    .optional()
    .transform((v) => (v === undefined || v.trim() === '' ? def : v.trim().toLowerCase()))
    .pipe(z.enum(['openrouter', 'openai']));

const EnvSchema = z.object({
  PORT: int(8787, 1, 65535),
  HOST: str(),
  LOG_LEVEL: z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v.trim().toLowerCase() : 'info'))
    .pipe(z.enum(['debug', 'info', 'warn', 'error'])),
  APP_VERSION: str(),

  OPENROUTER_API_KEY: str(),
  OPENAI_API_KEY: str(),
  OPENROUTER_BASE_URL: str(),
  OPENAI_BASE_URL: str(),

  LLM_PROVIDER: provider('openrouter'),
  LLM_MODEL: str(),
  LLM_FALLBACK: bool(true),
  LLM_FALLBACK_PROVIDER: str(),
  LLM_FALLBACK_MODEL: str(),
  LLM_TIMEOUT_SECONDS: int(120, 5, 900),

  TRANSCRIBE_PROVIDER: provider('openai'),
  TRANSCRIBE_MODEL: str(),
  TRANSCRIBE_CHUNK_SECONDS: int(600, 30, 3600),
  TRANSCRIBE_OVERLAP_SECONDS: num(2, 0),
  TRANSCRIBE_PARALLEL: int(3, 1, 16),
  AUDIO_BITRATE_KBPS: int(32, 16, 128),

  JOB_CONCURRENCY: int(2, 1, 64),
  JOB_TTL_HOURS: num(24, 0.01),
  MAX_QUEUED_JOBS: int(100, 1),
  MAX_AUDIO_MINUTES: int(180, 1),
  MIN_AUDIO_SECONDS: int(60, 0),
  MAX_UPLOAD_MB: int(300, 1),
  TMP_DIR: str(),
  FFMPEG_PATH: str(),
  FFPROBE_PATH: str(),

  ALLOW_YOUTUBE: bool(false),
  YTDLP_PATH: str(),
  LINK_FETCH_TIMEOUT_SECONDS: int(900, 10),

  REVENUECAT_SECRET_KEY: str(),
  ENTITLEMENT_ID: z.string().optional().transform((v) => v?.trim() || 'premium'),
  MAX_AUDIO_HOURS_PER_WEEK: num(10, 0),
  CHAT_REQUESTS_PER_MINUTE: int(12, 1),
  AI_REQUESTS_PER_MINUTE: int(20, 1),
  JOBS_PER_HOUR: int(20, 1),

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

export function loadConfig(env: NodeJS.ProcessEnv = process.env) {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment: ${issues}`);
  }
  const e = parsed.data;
  const llmProvider = e.LLM_PROVIDER;
  const fallbackProvider: Provider | null = e.LLM_FALLBACK
    ? ((e.LLM_FALLBACK_PROVIDER as Provider | undefined) ?? (llmProvider === 'openrouter' ? 'openai' : null))
    : null;

  return {
    port: e.PORT,
    host: e.HOST ?? '0.0.0.0',
    logLevel: e.LOG_LEVEL,
    version: e.APP_VERSION ?? process.env.RAILWAY_GIT_COMMIT_SHA?.slice(0, 7) ?? packageVersion(),
    keys: { openrouter: e.OPENROUTER_API_KEY, openai: e.OPENAI_API_KEY },
    baseUrls: {
      openrouter: e.OPENROUTER_BASE_URL ?? 'https://openrouter.ai/api/v1',
      openai: e.OPENAI_BASE_URL ?? 'https://api.openai.com/v1',
    },
    llm: {
      provider: llmProvider,
      model: e.LLM_MODEL ?? DEFAULT_MODELS.llm[llmProvider],
      fallback:
        fallbackProvider && fallbackProvider !== llmProvider
          ? { provider: fallbackProvider, model: e.LLM_FALLBACK_MODEL ?? DEFAULT_MODELS.llmFallback[fallbackProvider] }
          : null,
      timeoutMs: e.LLM_TIMEOUT_SECONDS * 1000,
    },
    transcribe: {
      provider: e.TRANSCRIBE_PROVIDER,
      model: e.TRANSCRIBE_MODEL ?? DEFAULT_MODELS.transcribe[e.TRANSCRIBE_PROVIDER],
      chunkSec: e.TRANSCRIBE_CHUNK_SECONDS,
      overlapSec: e.TRANSCRIBE_OVERLAP_SECONDS,
      parallel: e.TRANSCRIBE_PARALLEL,
      bitrateKbps: e.AUDIO_BITRATE_KBPS,
      /** The transcription endpoint accepts files up to 25 MB; stay under it with a margin. */
      maxChunkBytes: 24 * 1024 * 1024,
    },
    jobs: {
      concurrency: e.JOB_CONCURRENCY,
      ttlMs: e.JOB_TTL_HOURS * 3600_000,
      maxQueued: e.MAX_QUEUED_JOBS,
      maxAudioSec: e.MAX_AUDIO_MINUTES * 60,
      minAudioSec: e.MIN_AUDIO_SECONDS,
      maxUploadBytes: e.MAX_UPLOAD_MB * 1024 * 1024,
      // Always a dedicated subdirectory: it is wiped at startup and shutdown.
      tmpDir: join(e.TMP_DIR ?? tmpdir(), 'kept-jobs'),
    },
    ffmpeg: { ffmpeg: e.FFMPEG_PATH ?? 'ffmpeg', ffprobe: e.FFPROBE_PATH ?? 'ffprobe' },
    links: {
      allowYouTube: e.ALLOW_YOUTUBE,
      ytDlpPath: e.YTDLP_PATH ?? 'yt-dlp',
      fetchTimeoutMs: e.LINK_FETCH_TIMEOUT_SECONDS * 1000,
    },
    access: {
      revenueCatSecretKey: e.REVENUECAT_SECRET_KEY,
      entitlementId: e.ENTITLEMENT_ID,
      maxAudioSecPerWeek: e.MAX_AUDIO_HOURS_PER_WEEK * 3600,
      chatPerMinute: e.CHAT_REQUESTS_PER_MINUTE,
      aiPerMinute: e.AI_REQUESTS_PER_MINUTE,
      jobsPerHour: e.JOBS_PER_HOUR,
    },
    corsOrigins: e.CORS_ORIGINS ? e.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean) : ['*'],
    expoAccessToken: e.EXPO_ACCESS_TOKEN,
  };
}
