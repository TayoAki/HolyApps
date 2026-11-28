import type { AppDeps } from './app.js';
import type { Config } from './config.js';
import type { Logger } from './log.js';
import { AudioUsageLedger, SlidingWindowLimiter } from './access/limits.js';
import { EntitlementChecker } from './access/revenuecat.js';
import { ChatService } from './chat/service.js';
import { DevotionalService } from './devotional/service.js';
import { JobPipeline } from './jobs/pipeline.js';
import { Estimator } from './jobs/progress.js';
import { JobQueue } from './jobs/queue.js';
import { JobService } from './jobs/service.js';
import { InMemoryJobStore, type JobStore } from './jobs/store.js';
import { LinkResolvers } from './links/resolvers.js';
import { createLlm, type LlmClient } from './llm/client.js';
import { StudyService } from './study/service.js';
import { createTranscriber, type Transcriber } from './transcribe/transcriber.js';

export type BuiltDeps = AppDeps & { store: JobStore; transcriber: Transcriber; close: () => void };

/** Wires the real implementations. Tests build AppDeps with fakes instead. */
export function buildDeps(config: Config, log: Logger, overrides: { llm?: LlmClient; transcriber?: Transcriber; fetch?: typeof fetch } = {}): BuiltDeps {
  const llm = overrides.llm ?? createLlm(config, log);
  const transcriber = overrides.transcriber ?? createTranscriber(config);
  const fetchImpl = overrides.fetch ?? fetch;
  const store = new InMemoryJobStore(config.jobs.ttlMs);
  const estimator = new Estimator({ chunkSec: config.transcribe.chunkSec, parallel: config.transcribe.parallel, concurrency: config.jobs.concurrency });
  const usage = new AudioUsageLedger();
  const links = LinkResolvers.create({ allowYouTube: config.links.allowYouTube, ytDlpPath: config.links.ytDlpPath, timeoutMs: config.links.fetchTimeoutMs });
  const pipeline = new JobPipeline({ config, store, estimator, transcriber, llm, links, usage, log, fetch: fetchImpl });
  const queue = new JobQueue(config.jobs.concurrency, (id) => pipeline.run(id), log);
  const jobs = new JobService({ config, store, queue, estimator, usage, log });
  const limiter = new SlidingWindowLimiter();
  const entitlements = config.access.revenueCatSecretKey
    ? new EntitlementChecker({ secretKey: config.access.revenueCatSecretKey, entitlementId: config.access.entitlementId, log, fetch: fetchImpl })
    : null;

  return {
    config,
    log,
    jobs,
    llm,
    entitlements,
    limiter,
    chat: new ChatService(llm, log),
    study: new StudyService(llm),
    devotional: new DevotionalService(llm),
    links,
    ffmpeg: config.ffmpeg,
    store,
    transcriber,
    close: () => {
      store.close();
      limiter.close();
    },
  };
}
