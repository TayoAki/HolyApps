import { randomBytes } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { SlidingWindowLimiter } from './access/limits.js';
import { APPLE, GOOGLE, JwksCache } from './auth/jwt.js';
import { Tokens } from './auth/tokens.js';
import { Ledger } from './billing/ledger.js';
import { RevenueCatHandler } from './billing/revenuecat.js';
import { Inspiration } from './catalog/inspiration.js';
import type { Config } from './config.js';
import { GuardedGen, SpendGuard } from './gen/guard.js';
import { createLlm } from './gen/llm.js';
import { MockGen } from './gen/mock.js';
import { OpenRouterGen } from './gen/openrouter.js';
import type { MediaGen } from './gen/types.js';
import type { Logger } from './log.js';
import { Ffmpeg } from './media/ffmpeg.js';
import { LocalDiskMedia, MediaUrls } from './media/storage.js';
import { expoPushSender, type PushSender } from './push/expo.js';
import { AssetService } from './services/assets.js';
import type { Ctx } from './services/ctx.js';
import { ImageService } from './services/images.js';
import { LibraryService } from './services/library.js';
import { PreviewService } from './services/previews.js';
import { QuoteService } from './services/quotes.js';
import { RenderService, RenderWorker } from './services/renders.js';
import { UserService } from './services/users.js';
import { SqliteStore } from './store/sqlite.js';
import type { Store } from './store/types.js';

export type Deps = {
  ctx: Ctx;
  users: UserService;
  quotes: QuoteService;
  previews: PreviewService;
  renders: RenderService;
  worker: RenderWorker;
  images: ImageService;
  library: LibraryService;
  assets: AssetService;
  rc: RevenueCatHandler;
  inspiration: Inspiration;
  limiter: SlidingWindowLimiter;
  close: () => void;
};

export type Overrides = { gen?: MediaGen; fetch?: typeof fetch; now?: () => number; push?: PushSender; store?: Store };

/** Wires the real implementations. Swap the Store or MediaStore here for Postgres and S3. */
export async function buildDeps(config: Config, log: Logger, o: Overrides = {}): Promise<Deps> {
  const now = o.now ?? Date.now;
  const store = o.store ?? new SqliteStore(config.dbPath);
  mkdirSync(config.mediaDir, { recursive: true });
  const tmpDir = join(config.dataDir, 'tmp');
  mkdirSync(tmpDir, { recursive: true });

  let secret = config.authSecret;
  if (!secret) {
    secret = (await store.meta.get('auth_secret')) ?? randomBytes(32).toString('base64url');
    await store.meta.set('auth_secret', secret);
    if (config.production) log.warn('startup.auth_secret_generated', { note: 'Set AUTH_SECRET; a generated one lives in the database.' });
  }

  const ffmpeg = new Ffmpeg(config.ffmpeg);
  const guard = new SpendGuard({ store, capUsd: config.gen.openrouter.dailyUsdCap, log, now, enabled: true });
  let inner: MediaGen;
  if (o.gen) inner = o.gen;
  else if (config.gen.provider === 'openrouter') {
    if (!config.gen.openrouter.apiKey) throw new Error('GEN_PROVIDER=openrouter needs OPENROUTER_API_KEY');
    const llm = createLlm(
      { apiKey: config.gen.openrouter.apiKey, baseUrl: config.gen.openrouter.baseUrl, model: config.gen.models.planner, fallbackModel: config.gen.models.plannerFallback, timeoutMs: config.gen.openrouter.llmTimeoutMs },
      log,
    );
    inner = new OpenRouterGen({ apiKey: config.gen.openrouter.apiKey, baseUrl: config.gen.openrouter.baseUrl, llm, previewFallbackModel: config.gen.models.previewFallback, log, ...(o.fetch ? { fetch: o.fetch } : {}) });
  } else {
    inner = new MockGen({ ffmpeg, cacheDir: join(tmpDir, 'mock'), delayScale: config.gen.mock.delayScale, failRate: config.gen.mock.failRate, now });
  }
  const gen = new GuardedGen(inner, guard);

  const ctx: Ctx = {
    config,
    store,
    ledger: new Ledger({ allowance: config.allowance, refundMinValidityMs: config.refundMinValidityMs }),
    gen,
    guard,
    media: new LocalDiskMedia(config.mediaDir),
    urls: new MediaUrls(secret, config.publicBaseUrl, config.mediaUrlTtlMs, now),
    ffmpeg,
    tokens: new Tokens(secret),
    jwks: {
      apple: new JwksCache(APPLE.jwksUrl, { ...(o.fetch ? { fetch: o.fetch } : {}), now }),
      google: new JwksCache(GOOGLE.jwksUrl, { ...(o.fetch ? { fetch: o.fetch } : {}), now }),
    },
    push: o.push ?? expoPushSender({ ...(config.expoAccessToken ? { accessToken: config.expoAccessToken } : {}), log, ...(o.fetch ? { fetch: o.fetch } : {}) }),
    log,
    now,
    tmpDir,
  };

  const assets = new AssetService(ctx);
  const users = new UserService(ctx);
  const quotes = new QuoteService(ctx, users);
  const previews = new PreviewService(ctx, assets);
  const renders = new RenderService(ctx, assets, users);
  const worker = new RenderWorker(ctx, renders, assets, users);
  renders.attach(worker);
  const images = new ImageService(ctx, assets);
  const library = new LibraryService(ctx, assets, previews, renders, images);
  const rc = new RevenueCatHandler({ store, ledger: ctx.ledger, log, now });
  const limiter = new SlidingWindowLimiter(now);

  return {
    ctx,
    users,
    quotes,
    previews,
    renders,
    worker,
    images,
    library,
    assets,
    rc,
    inspiration: new Inspiration(config.publicBaseUrl),
    limiter,
    close: () => {
      worker.stop();
      limiter.close();
      store.close();
    },
  };
}
