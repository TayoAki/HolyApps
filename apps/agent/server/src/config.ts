import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { z } from 'zod';
import type { Mode } from './contract.js';

export type Provider = 'openrouter' | 'openai';

/**
 * Model ids, read from OpenRouter's model list on 2026-11-28 (see README "Models").
 * Every one can be overridden with an env var; nothing else in the code names a model.
 */
export const DEFAULT_MODELS = {
  plan: 'openai/gpt-6.1-terra',
  auto: 'openai/gpt-6.1-terra',
  fast: 'openai/gpt-6-luna',
  best: 'anthropic/claude-sonnet-5.5',
  bestFallback: 'openai/gpt-6.2-sol',
  pageCompress: 'deepseek/deepseek-v4.1-flash',
  fileCompress: 'openai/gpt-6-luna',
  search: 'perplexity/sonar',
  vision: 'openai/gpt-6-luna',
  visionRetry: 'openai/gpt-6.1-terra',
  voice: 'google/gemini-2.5-flash-lite',
  voiceFallback: 'mistralai/voxtral-small-24b-2507',
} as const;

/** USD per million tokens (input, output) and per request, used only when a response has no cost. */
export const MODEL_PRICES: Record<string, { in: number; out: number; request?: number }> = {
  'openai/gpt-6.1-terra': { in: 1, out: 5 },
  'openai/gpt-6-luna': { in: 0.1, out: 0.5 },
  'anthropic/claude-sonnet-5.5': { in: 2, out: 10 },
  'openai/gpt-6.2-sol': { in: 2, out: 10 },
  'deepseek/deepseek-v4.1-flash': { in: 0.051, out: 0.567 },
  'perplexity/sonar': { in: 1, out: 1, request: 0.005 },
  'google/gemini-2.5-flash-lite': { in: 0.1, out: 0.4 },
  'mistralai/voxtral-small-24b-2507': { in: 0.1, out: 0.3 },
};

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
  PORT: int(8801, 1, 65535),
  HOST: str(),
  LOG_LEVEL: z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v.trim().toLowerCase() : 'info'))
    .pipe(z.enum(['debug', 'info', 'warn', 'error'])),
  APP_VERSION: str(),
  PUBLIC_BASE_URL: str(),
  DATA_DIR: str(),
  SIGNING_SECRET: str(),

  OPENROUTER_API_KEY: str(),
  OPENROUTER_BASE_URL: str(),
  OPENAI_API_KEY: str(),
  OPENAI_BASE_URL: str(),
  LLM_PROVIDER: z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v.trim().toLowerCase() : 'openrouter'))
    .pipe(z.enum(['openrouter', 'openai'])),
  LLM_TIMEOUT_SECONDS: int(120, 5, 900),
  PLAN_REASONING_EFFORT: z
    .string()
    .optional()
    .transform((v) => (v?.trim() ? v.trim().toLowerCase() : 'none'))
    .pipe(z.enum(['none', 'low', 'medium', 'high'])),

  MODEL_PLAN: str(),
  MODEL_AUTO: str(),
  MODEL_FAST: str(),
  MODEL_BEST: str(),
  MODEL_BEST_FALLBACK: str(),
  MODEL_PAGE_COMPRESS: str(),
  MODEL_FILE_COMPRESS: str(),
  MODEL_SEARCH: str(),
  MODEL_VISION: str(),
  MODEL_VISION_RETRY: str(),
  MODEL_VOICE: str(),
  MODEL_VOICE_FALLBACK: str(),

  OPENROUTER_DAILY_USD_CAP: num(3, 0),
  USD_PER_CREDIT: num(0.002, 0.00001),
  WORKER_CONCURRENCY: int(4, 1, 64),
  TASK_MAX_MINUTES: int(15, 1, 240),
  TASK_MAX_TURNS: int(24, 2, 200),
  QUESTION_DEFAULT_MINUTES: int(30, 1, 1440),
  MAX_UPLOAD_MB: int(25, 1, 200),
  MAX_VOICE_SECONDS: int(120, 5, 600),
  PAGE_MAX_KB: int(200, 10, 5000),
  FETCH_TIMEOUT_SECONDS: int(20, 2, 120),
  RESPECT_ROBOTS: bool(true),

  SESSION_DAYS: int(30, 1, 365),
  EMAIL_CODES_PER_HOUR: int(5, 1, 100),
  EMAIL_DEV_LOG: bool(true),
  APPLE_AUDIENCES: list(),
  GOOGLE_CLIENT_IDS: list(),

  REVENUECAT_WEBHOOK_SECRET: str(),
  ALLOW_DEV_PURCHASES: bool(false),
  PLAN_REQUESTS_PER_MINUTE: int(20, 1),
  TASKS_PER_HOUR: int(30, 1),
  UPLOADS_PER_HOUR: int(120, 1),
  VOICE_PER_HOUR: int(60, 1),

  FONT_DIR: str(),
  CJK_FONT: str(),
  CORS_ORIGINS: str(),
  EXPO_ACCESS_TOKEN: str(),
  SCHEDULER_INTERVAL_SECONDS: int(60, 1, 3600),
  DEMO_MODEL: bool(false),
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
  const port = e.PORT;
  const dataDir = e.DATA_DIR ?? join(process.cwd(), 'data');
  const fontDir = e.FONT_DIR ?? '/usr/share/fonts/opentype/inter';
  const models: Record<keyof typeof DEFAULT_MODELS, string> = {
    plan: e.MODEL_PLAN ?? DEFAULT_MODELS.plan,
    auto: e.MODEL_AUTO ?? DEFAULT_MODELS.auto,
    fast: e.MODEL_FAST ?? DEFAULT_MODELS.fast,
    best: e.MODEL_BEST ?? DEFAULT_MODELS.best,
    bestFallback: e.MODEL_BEST_FALLBACK ?? DEFAULT_MODELS.bestFallback,
    pageCompress: e.MODEL_PAGE_COMPRESS ?? DEFAULT_MODELS.pageCompress,
    fileCompress: e.MODEL_FILE_COMPRESS ?? DEFAULT_MODELS.fileCompress,
    search: e.MODEL_SEARCH ?? DEFAULT_MODELS.search,
    vision: e.MODEL_VISION ?? DEFAULT_MODELS.vision,
    visionRetry: e.MODEL_VISION_RETRY ?? DEFAULT_MODELS.visionRetry,
    voice: e.MODEL_VOICE ?? DEFAULT_MODELS.voice,
    voiceFallback: e.MODEL_VOICE_FALLBACK ?? DEFAULT_MODELS.voiceFallback,
  };
  const modeModels: Record<Mode, string[]> = {
    auto: [models.auto],
    fast: [models.fast],
    best: [models.best, models.bestFallback],
  };

  return {
    production,
    port,
    host: e.HOST ?? '0.0.0.0',
    logLevel: e.LOG_LEVEL,
    version: e.APP_VERSION ?? process.env.RAILWAY_GIT_COMMIT_SHA?.slice(0, 7) ?? packageVersion(),
    publicBaseUrl: (e.PUBLIC_BASE_URL ?? `http://localhost:${port}`).replace(/\/$/, ''),
    dataDir,
    dbPath: join(dataDir, 'offload.db'),
    blobDir: join(dataDir, 'blobs'),
    tmpDir: join(dataDir, 'tmp'),
    // A fixed dev secret keeps signed URLs valid across restarts locally; production must set it.
    signingSecret: e.SIGNING_SECRET ?? (production ? '' : 'dev-only-signing-secret-change-me'),
    llm: {
      provider: e.LLM_PROVIDER as Provider,
      apiKey: e.LLM_PROVIDER === 'openai' ? e.OPENAI_API_KEY : e.OPENROUTER_API_KEY,
      baseUrl: e.LLM_PROVIDER === 'openai' ? (e.OPENAI_BASE_URL ?? 'https://api.openai.com/v1') : (e.OPENROUTER_BASE_URL ?? 'https://openrouter.ai/api/v1'),
      timeoutMs: e.LLM_TIMEOUT_SECONDS * 1000,
      models,
      modeModels,
      dailyUsdCap: e.OPENROUTER_DAILY_USD_CAP,
      planReasoningEffort: e.PLAN_REASONING_EFFORT,
    },
    credits: { usdPerCredit: e.USD_PER_CREDIT },
    agent: {
      concurrency: e.WORKER_CONCURRENCY,
      maxMs: e.TASK_MAX_MINUTES * 60_000,
      maxTurns: e.TASK_MAX_TURNS,
      questionDefaultMs: e.QUESTION_DEFAULT_MINUTES * 60_000,
      pageMaxBytes: e.PAGE_MAX_KB * 1024,
      fetchTimeoutMs: e.FETCH_TIMEOUT_SECONDS * 1000,
      respectRobots: e.RESPECT_ROBOTS,
    },
    uploads: { maxBytes: e.MAX_UPLOAD_MB * 1024 * 1024, maxVoiceSec: e.MAX_VOICE_SECONDS },
    auth: {
      sessionMs: e.SESSION_DAYS * 86_400_000,
      emailCodesPerHour: e.EMAIL_CODES_PER_HOUR,
      // Codes go to the log only outside production (no mail provider is wired up here).
      emailDevLog: e.EMAIL_DEV_LOG && !production,
      appleAudiences: e.APPLE_AUDIENCES.length ? e.APPLE_AUDIENCES : ['com.holyapps.agent', 'host.exp.Exponent'],
      googleClientIds: e.GOOGLE_CLIENT_IDS,
    },
    billing: {
      revenueCatWebhookSecret: e.REVENUECAT_WEBHOOK_SECRET,
      allowDevPurchases: e.ALLOW_DEV_PURCHASES || (!production && !e.REVENUECAT_WEBHOOK_SECRET),
    },
    limits: {
      planPerMinute: e.PLAN_REQUESTS_PER_MINUTE,
      tasksPerHour: e.TASKS_PER_HOUR,
      uploadsPerHour: e.UPLOADS_PER_HOUR,
      voicePerHour: e.VOICE_PER_HOUR,
    },
    fonts: {
      regular: join(fontDir, 'Inter-Regular.otf'),
      medium: join(fontDir, 'Inter-Medium.otf'),
      semibold: join(fontDir, 'Inter-SemiBold.otf'),
      bold: join(fontDir, 'Inter-Bold.otf'),
      italic: join(fontDir, 'Inter-Italic.otf'),
      cjk: e.CJK_FONT ?? '/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc',
    },
    corsOrigins: e.CORS_ORIGINS ? e.CORS_ORIGINS.split(',').map((s) => s.trim()).filter(Boolean) : ['*'],
    expoAccessToken: e.EXPO_ACCESS_TOKEN,
    schedulerIntervalMs: e.SCHEDULER_INTERVAL_SECONDS * 1000,
    /** Development only: a scripted offline model (src/llm/demo.ts). Ignored in production. */
    demoModel: e.DEMO_MODEL && !production,
  };
}
