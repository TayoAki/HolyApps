import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { z } from 'zod';

/** Model ids chosen on 2026-11-28 from OpenRouter's /api/v1/{models,images/models,videos/models}; see README "Models". */
export const DEFAULT_MODELS = {
  planner: 'openai/gpt-6-luna',
  plannerFallback: 'anthropic/claude-haiku-5.5',
  preview: 'black-forest-labs/flux-3-image-klein',
  /** Chat-completions image model, used only if /api/v1/images fails for previews. */
  previewFallback: 'google/gemini-3.1-flash-lite-image',
  poster: 'bytedance-seed/seedream-5-0-flash',
  hd: 'bytedance-seed/seedream-5-5',
  edit: 'openai/gpt-image-2.6-flare',
  videoDraft: 'x-ai/grok-imagine-video-1.5-lite',
  videoStandard: 'x-ai/grok-imagine-video-1.5-lite',
  /** Best for 9:16 and 16:9. */
  videoBestWide: 'google/veo-3.1-fast',
  /** Best for the other shapes (Seedance keeps characters consistent; no realistic faces). */
  videoBest: 'bytedance/seedance-2.0',
  /** Where a real-face photo goes instead of Seedance (same price to the user). */
  videoFace: 'x-ai/grok-imagine-video-1.5',
  /** Text-to-video when the user skips previews. */
  videoText: 'bytedance/seedance-2.0-mini',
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
const list = () =>
  z
    .string()
    .optional()
    .transform((v) => (v ? v.split(',').map((s) => s.trim()).filter(Boolean) : []));

const EnvSchema = z.object({
  NODE_ENV: str(),
  PORT: int(8802, 1, 65535),
  HOST: str(),
  LOG_LEVEL: z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v.trim().toLowerCase() : 'info'))
    .pipe(z.enum(['debug', 'info', 'warn', 'error'])),
  APP_VERSION: str(),
  DATA_DIR: str(),
  PUBLIC_BASE_URL: str(),
  AUTH_SECRET: str(),
  MEDIA_URL_TTL_HOURS: num(24, 0.1),

  GEN_PROVIDER: z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v.trim().toLowerCase() : 'mock'))
    .pipe(z.enum(['mock', 'openrouter'])),
  OPENROUTER_API_KEY: str(),
  OPENROUTER_BASE_URL: str(),
  OPENROUTER_DAILY_USD_CAP: num(2, 0),
  OPENROUTER_WEBHOOK_SECRET: str(),
  CALLBACK_BASE_URL: str(),
  LLM_TIMEOUT_SECONDS: int(60, 5, 600),

  MODEL_PLANNER: str(),
  MODEL_PLANNER_FALLBACK: str(),
  MODEL_PREVIEW: str(),
  MODEL_PREVIEW_FALLBACK: str(),
  MODEL_POSTER: str(),
  MODEL_HD: str(),
  MODEL_EDIT: str(),
  MODEL_VIDEO_DRAFT: str(),
  MODEL_VIDEO_STANDARD: str(),
  MODEL_VIDEO_BEST_WIDE: str(),
  MODEL_VIDEO_BEST: str(),
  MODEL_VIDEO_FACE: str(),
  MODEL_VIDEO_TEXT: str(),
  PREVIEW_RESOLUTION: z.string().optional().transform((v) => v?.trim() || '1K'),
  HD_RESOLUTION: z.string().optional().transform((v) => v?.trim() || '2K'),

  MOCK_DELAY_SCALE: num(1, 0),
  MOCK_FAIL_RATE: num(0, 0),

  FREE_SECONDS_PER_DAY: int(4, 0, 600),
  FREE_PREVIEWS_PER_DAY: int(8, 0, 1000),
  WELCOME_PREVIEWS: int(4, 0, 100),
  QUOTE_TTL_MINUTES: int(15, 1, 1440),
  RENDER_TIMEOUT_MINUTES: int(10, 1, 120),
  REFUND_MIN_VALIDITY_HOURS: int(24, 0, 24 * 30),
  MISS_WINDOW_HOURS: int(24, 1, 24 * 30),
  WORKER_CONCURRENCY: int(3, 1, 32),
  POLL_INTERVAL_SECONDS: num(15, 0),

  PREVIEW_SETS_PER_MINUTE: int(6, 1),
  RENDERS_PER_HOUR: int(30, 1),
  PROMPT_HELP_PER_DAY: int(20, 1),
  AI_REQUESTS_PER_MINUTE: int(30, 1),
  DECLINES_BEFORE_COOLDOWN: int(5, 1),
  COOLDOWN_MINUTES: int(10, 1),

  REVENUECAT_WEBHOOK_AUTH: str(),
  ALLOW_SANDBOX_PURCHASES: str(),
  APPLE_AUDIENCES: list(),
  GOOGLE_CLIENT_IDS: list(),
  EMAIL_DELIVERY: z.string().optional().transform((v) => v?.trim() || 'console'),
  EMAIL_DEV_ECHO: str(),

  CORS_ORIGINS: str(),
  EXPO_ACCESS_TOKEN: str(),
  FFMPEG_PATH: str(),
  FFPROBE_PATH: str(),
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
  const production = e.NODE_ENV === 'production';
  const dev = (v: string | undefined) => (v === undefined ? !production : /^(1|true|yes|on)$/i.test(v));
  const dataDir = resolve(e.DATA_DIR ?? './data');

  return {
    production,
    port: e.PORT,
    host: e.HOST ?? '0.0.0.0',
    logLevel: e.LOG_LEVEL,
    version: e.APP_VERSION ?? process.env.RAILWAY_GIT_COMMIT_SHA?.slice(0, 7) ?? packageVersion(),
    dataDir,
    dbPath: resolve(dataDir, 'proofreel.db'),
    mediaDir: resolve(dataDir, 'media'),
    publicBaseUrl: (e.PUBLIC_BASE_URL ?? `http://localhost:${e.PORT}`).replace(/\/$/, ''),
    authSecret: e.AUTH_SECRET,
    mediaUrlTtlMs: e.MEDIA_URL_TTL_HOURS * 3600_000,
    gen: {
      provider: e.GEN_PROVIDER,
      openrouter: {
        apiKey: e.OPENROUTER_API_KEY,
        baseUrl: (e.OPENROUTER_BASE_URL ?? 'https://openrouter.ai/api/v1').replace(/\/$/, ''),
        dailyUsdCap: e.OPENROUTER_DAILY_USD_CAP,
        webhookSecret: e.OPENROUTER_WEBHOOK_SECRET,
        callbackBaseUrl: e.CALLBACK_BASE_URL?.replace(/\/$/, ''),
        llmTimeoutMs: e.LLM_TIMEOUT_SECONDS * 1000,
      },
      models: {
        planner: e.MODEL_PLANNER ?? DEFAULT_MODELS.planner,
        plannerFallback: e.MODEL_PLANNER_FALLBACK ?? DEFAULT_MODELS.plannerFallback,
        preview: e.MODEL_PREVIEW ?? DEFAULT_MODELS.preview,
        previewFallback: e.MODEL_PREVIEW_FALLBACK ?? DEFAULT_MODELS.previewFallback,
        poster: e.MODEL_POSTER ?? DEFAULT_MODELS.poster,
        hd: e.MODEL_HD ?? DEFAULT_MODELS.hd,
        edit: e.MODEL_EDIT ?? DEFAULT_MODELS.edit,
        videoDraft: e.MODEL_VIDEO_DRAFT ?? DEFAULT_MODELS.videoDraft,
        videoStandard: e.MODEL_VIDEO_STANDARD ?? DEFAULT_MODELS.videoStandard,
        videoBestWide: e.MODEL_VIDEO_BEST_WIDE ?? DEFAULT_MODELS.videoBestWide,
        videoBest: e.MODEL_VIDEO_BEST ?? DEFAULT_MODELS.videoBest,
        videoFace: e.MODEL_VIDEO_FACE ?? DEFAULT_MODELS.videoFace,
        videoText: e.MODEL_VIDEO_TEXT ?? DEFAULT_MODELS.videoText,
      },
      previewResolution: e.PREVIEW_RESOLUTION,
      hdResolution: e.HD_RESOLUTION,
      mock: { delayScale: e.MOCK_DELAY_SCALE, failRate: e.MOCK_FAIL_RATE },
    },
    allowance: {
      freeSecondsPerDay: e.FREE_SECONDS_PER_DAY,
      freePreviewsPerDay: e.FREE_PREVIEWS_PER_DAY,
      welcomePreviews: e.WELCOME_PREVIEWS,
    },
    quoteTtlMs: e.QUOTE_TTL_MINUTES * 60_000,
    renderTimeoutMs: e.RENDER_TIMEOUT_MINUTES * 60_000,
    refundMinValidityMs: e.REFUND_MIN_VALIDITY_HOURS * 3600_000,
    missWindowMs: e.MISS_WINDOW_HOURS * 3600_000,
    worker: { concurrency: e.WORKER_CONCURRENCY, pollIntervalMs: e.POLL_INTERVAL_SECONDS * 1000 },
    limits: {
      previewSetsPerMinute: e.PREVIEW_SETS_PER_MINUTE,
      rendersPerHour: e.RENDERS_PER_HOUR,
      promptHelpPerDay: e.PROMPT_HELP_PER_DAY,
      aiPerMinute: e.AI_REQUESTS_PER_MINUTE,
      declinesBeforeCooldown: e.DECLINES_BEFORE_COOLDOWN,
      cooldownMs: e.COOLDOWN_MINUTES * 60_000,
    },
    revenueCat: { webhookAuth: e.REVENUECAT_WEBHOOK_AUTH, allowSandbox: dev(e.ALLOW_SANDBOX_PURCHASES) },
    auth: {
      appleAudiences: e.APPLE_AUDIENCES.length ? e.APPLE_AUDIENCES : ['com.holyapps.studio'],
      googleClientIds: e.GOOGLE_CLIENT_IDS,
      emailDelivery: e.EMAIL_DELIVERY,
      emailDevEcho: dev(e.EMAIL_DEV_ECHO),
    },
    corsOrigins: e.CORS_ORIGINS ? e.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean) : ['*'],
    expoAccessToken: e.EXPO_ACCESS_TOKEN,
    ffmpeg: { ffmpeg: e.FFMPEG_PATH ?? 'ffmpeg', ffprobe: e.FFPROBE_PATH ?? 'ffprobe' },
  };
}
