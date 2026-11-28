import { SlidingWindowLimiter } from './access/limits.js';
import { AccessService } from './access/plans.js';
import { EntitlementChecker } from './access/revenuecat.js';
import { resolveFfmpeg } from './audio/ffmpeg.js';
import { CoachService } from './coach/tip.js';
import type { Config } from './config.js';
import { SongService } from './jobs/songs.js';
import { AiBudget } from './llm/budget.js';
import { createLlm, type LlmClient } from './llm/client.js';
import type { Logger } from './log.js';
import { TitleService } from './meta/title.js';
import { DiskBlobStore, type BlobStore } from './store/blobs.js';
import { SqliteStore, type Store } from './store/db.js';
import { BasicPitchTranscriber, DisabledTranscriber, type NoteTranscriber } from './transcribe/basicPitch.js';

export type Deps = {
  config: Config;
  log: Logger;
  store: Store;
  blobs: BlobStore;
  llm: LlmClient;
  budget: AiBudget;
  transcriber: NoteTranscriber;
  entitlements: EntitlementChecker | null;
  access: AccessService;
  songs: SongService;
  coach: CoachService;
  titles: TitleService;
  limiter: SlidingWindowLimiter;
  ffmpeg: string;
  /** Whether audio arranging is on and Basic Pitch loaded. */
  audioReady: () => boolean;
  close(): void;
};

export function buildDeps(
  config: Config,
  log: Logger,
  overrides: Partial<{ store: Store; blobs: BlobStore; llm: LlmClient; transcriber: NoteTranscriber; fetch: typeof fetch; now: () => number }> = {},
): Deps {
  const store = overrides.store ?? new SqliteStore(config.storage.dbPath);
  const blobs = overrides.blobs ?? new DiskBlobStore(config.storage.blobDir);
  const llm = overrides.llm ?? createLlm(config, log);
  const budget = new AiBudget(store, config.llm.dailyBudgetUsd, overrides.now);
  const transcriber =
    overrides.transcriber ??
    (config.audio.enabled
      ? new BasicPitchTranscriber({
          backend: config.audio.backend,
          onsetThreshold: config.audio.onsetThreshold,
          frameThreshold: config.audio.frameThreshold,
          minNoteFrames: config.audio.minNoteFrames,
          log,
        })
      : new DisabledTranscriber());
  const entitlements = config.access.revenueCatSecretKey
    ? new EntitlementChecker({ secretKey: config.access.revenueCatSecretKey, entitlementId: config.access.entitlementId, log, ...(overrides.fetch ? { fetch: overrides.fetch } : {}) })
    : null;
  const audioReady = () => config.audio.enabled && transcriber.backend !== null;
  const access = new AccessService(store, entitlements, { plusSongsPerMonth: config.access.plusSongsPerMonth, audioArrange: audioReady, ...(overrides.now ? { now: overrides.now } : {}) });
  const ffmpeg = resolveFfmpeg(config.ffmpegPath);
  const songs = new SongService({ config, store, blobs, transcriber, access, log, ffmpeg, ...(overrides.now ? { now: overrides.now } : {}), ...(overrides.fetch ? { fetch: overrides.fetch } : {}) });
  const limiter = new SlidingWindowLimiter(overrides.now);
  return {
    config,
    log,
    store,
    blobs,
    llm,
    budget,
    transcriber,
    entitlements,
    access,
    songs,
    coach: new CoachService(llm, budget, store, log),
    titles: new TitleService(llm, budget, log),
    limiter,
    ffmpeg,
    audioReady,
    close() {
      limiter.close();
      store.close();
    },
  };
}
