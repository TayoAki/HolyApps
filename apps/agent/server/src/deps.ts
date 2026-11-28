import type { lookup } from 'node:dns/promises';
import type { JWTVerifyGetKey } from 'jose';
import type { AppDeps } from './app.js';
import type { Config } from './config.js';
import { PLAN_LIMITS } from './contract.js';
import { Ledger } from './credits/ledger.js';
import { RevenueCatWebhooks } from './credits/revenuecat.js';
import { Store } from './db/store.js';
import { FileService } from './files.js';
import { DemoModel } from './llm/demo.js';
import { GuardedModelClient, OpenAICompatibleClient, SpendGuard, type ModelClient } from './llm/client.js';
import type { Logger } from './log.js';
import { MeService } from './me.js';
import { PushService } from './push/expo.js';
import { InProcessQueue } from './queue/queue.js';
import { Renderer } from './render/index.js';
import { ScheduleService } from './scheduler/service.js';
import { LocalDiskBlobStore, UrlSigner, type BlobStore } from './storage/blob.js';
import { TemplateCatalog } from './templates/catalog.js';
import { SlidingWindowLimiter } from './access/limits.js';
import { AppleVerifier, GoogleVerifier } from './auth/oidc.js';
import { AuthService, ConsoleMailer, type Mailer } from './auth/service.js';
import { EventBus } from './agent/events.js';
import { Planner } from './agent/planner.js';
import { AgentRuntime } from './agent/runtime.js';
import { planFor, TaskService } from './agent/tasks.js';
import { Views } from './views.js';

export type BuiltDeps = AppDeps & { queue: InProcessQueue; runtime: AgentRuntime; guard: SpendGuard; mailer: Mailer; close: () => Promise<void> };

export type Overrides = {
  model?: ModelClient;
  fetch?: typeof fetch;
  resolve?: typeof lookup;
  now?: () => number;
  appleKeys?: JWTVerifyGetKey;
  googleKeys?: JWTVerifyGetKey;
  mailer?: Mailer;
  recordPush?: boolean;
  store?: Store;
  blobs?: BlobStore;
};

/** Wires the real implementations. Tests pass fakes through `overrides`. */
export function buildDeps(config: Config, log: Logger, o: Overrides = {}): BuiltDeps {
  const store = o.store ?? Store.open(config.dbPath);
  const signer = new UrlSigner(config.signingSecret);
  const blobs = o.blobs ?? new LocalDiskBlobStore(config.blobDir, config.publicBaseUrl, signer, o.now);
  const ledger = new Ledger(store, o.now);
  const guard = new SpendGuard(store, config.llm.dailyUsdCap, o.now);
  const inner = o.model ?? (config.demoModel ? new DemoModel() : null) ?? new OpenAICompatibleClient({ apiKey: config.llm.apiKey, baseUrl: config.llm.baseUrl, timeoutMs: config.llm.timeoutMs, provider: config.llm.provider }, log);
  const model = new GuardedModelClient(inner, guard, log);
  const files = new FileService({ store, blobs, log, publicBaseUrl: config.publicBaseUrl });
  const renderer = new Renderer(config.fonts);
  const views = new Views({ store, files, ledger, usdPerCredit: config.credits.usdPerCredit });
  const bus = new EventBus(store);
  const push = new PushService({ store, log, accessToken: config.expoAccessToken, ...(o.fetch ? { fetch: o.fetch } : {}), ...(o.recordPush ? { record: true } : {}) });
  const templates = new TemplateCatalog(config.fonts);
  const planner = new Planner({ config, model });
  const runtime = new AgentRuntime({ config, store, files, renderer, model, ledger, bus, push, views, log, fetch: o.fetch ?? fetch, ...(o.resolve ? { resolve: o.resolve } : {}), ...(o.now ? { now: o.now } : {}) });
  const queue = new InProcessQueue({
    store,
    concurrency: config.agent.concurrency,
    worker: (runId, signal) => runtime.run(runId, signal),
    limitFor: (userId) => {
      const u = store.getUser(userId);
      return u ? PLAN_LIMITS[planFor(u)].parallelTasks : 1;
    },
    log,
  });
  const tasks = new TaskService({ config, store, files, ledger, planner, templates, queue, bus, views, runtime, guard, log, ...(o.now ? { now: o.now } : {}) });
  const mailer = o.mailer ?? new ConsoleMailer(log, config.auth.emailDevLog);
  const auth = new AuthService({
    config,
    store,
    ledger,
    log,
    mailer,
    apple: new AppleVerifier(config.auth.appleAudiences, o.appleKeys, o.now),
    google: new GoogleVerifier(config.auth.googleClientIds, o.googleKeys, o.now),
    ...(o.now ? { now: o.now } : {}),
  });
  const me = new MeService({ store, ledger, files, blobs, views, tasks, auth, publicBaseUrl: config.publicBaseUrl });
  const schedules = new ScheduleService({ store, ledger, queue, bus, views, push, files, tasks, log, ...(o.now ? { now: o.now } : {}) });
  const webhooks = new RevenueCatWebhooks({ store, ledger, log, ...(o.now ? { now: o.now } : {}) });
  const limiter = new SlidingWindowLimiter(o.now);

  return {
    config,
    log,
    store,
    blobs,
    signer,
    files,
    ledger,
    auth,
    me,
    tasks,
    schedules,
    templates,
    webhooks,
    bus,
    views,
    push,
    limiter,
    model,
    renderer,
    ...(o.now ? { now: o.now } : {}),
    queue,
    runtime,
    guard,
    mailer,
    close: async () => {
      await queue.stop();
      limiter.close();
      store.close();
    },
  };
}
