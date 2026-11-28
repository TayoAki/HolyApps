import type { AppDeps } from './app.js';
import type { Config } from './config.js';
import type { Logger } from './log.js';
import { SlidingWindowLimiter } from './access/limits.js';
import { EntitlementChecker } from './access/revenuecat.js';
import { UsageLedger } from './access/usage.js';
import { createLlm, openAiClient, type LlmClient } from './llm/client.js';
import { SessionStore } from './talk/sessions.js';
import { GptAudioTts, PhraseAudio, type Tts } from './tts/tts.js';

export type BuiltDeps = AppDeps & { close: () => void };

/** Feedback reports, kept in memory for the weekly tuning report (cut_me_off, bad_correction). */
export class FeedbackLog {
  readonly entries: Record<string, unknown>[] = [];
  add(e: Record<string, unknown>) {
    this.entries.push(e);
    if (this.entries.length > 10_000) this.entries.shift();
  }
}

/** Wires the real implementations. Tests pass fakes for the models and the voice. */
export function buildDeps(config: Config, log: Logger, overrides: { turnLlm?: LlmClient; textLlm?: LlmClient; tts?: Tts; fetch?: typeof fetch; now?: () => number } = {}): BuiltDeps {
  const key = config.keys[config.provider];
  const client = key ? openAiClient(key, config.baseUrls[config.provider], config.llmTimeoutMs) : null;
  const turnLlm = overrides.turnLlm ?? createLlm({ client, provider: config.provider, models: [config.models.turn, config.models.turnFallback], log, purpose: 'turn' });
  const textLlm = overrides.textLlm ?? createLlm({ client, provider: config.provider, models: [config.models.text, config.models.textFallback], log, purpose: 'text' });
  const tts = overrides.tts ?? new GptAudioTts(client, config.models.tts, log);
  const audio = new PhraseAudio(tts, config.audio.cacheBytes, log, config.audio.secret);
  const sessions = new SessionStore(config.sessionTtlMs, overrides.now);
  const limiter = new SlidingWindowLimiter(overrides.now);
  const entitlements = config.access.revenueCatSecretKey
    ? new EntitlementChecker({ secretKey: config.access.revenueCatSecretKey, entitlementId: config.access.entitlementId, log, ...(overrides.fetch ? { fetch: overrides.fetch } : {}) })
    : null;
  return {
    config,
    log,
    turnLlm,
    textLlm,
    audio,
    sessions,
    usage: new UsageLedger(overrides.now),
    entitlements,
    limiter,
    feedback: new FeedbackLog(),
    ...(overrides.now ? { now: overrides.now } : {}),
    close: () => {
      sessions.close();
      limiter.close();
    },
  };
}
