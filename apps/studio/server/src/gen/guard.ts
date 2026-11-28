import type { ComposerMode } from '../contract.js';
import { newId } from '../lib/ids.js';
import type { Logger } from '../log.js';
import type { Store } from '../store/types.js';
import { estimateImageUsd, estimateVideoUsd, LLM_CALL_USD } from './routes.js';
import { SpendCapError, type ClassifyInput, type ImageGenRequest, type MediaGen, type PlanInput, type VideoSubmit } from './types.js';

const utcDay = (t: number) => new Date(t).toISOString().slice(0, 10);

/**
 * OPENROUTER_DAILY_USD_CAP: refuses new provider work once today's spend (UTC) plus the call's
 * estimate would pass the cap, and logs `usage.cost` per call. Video jobs reserve their
 * estimate at submit and are settled to the real cost when they finish. Persisted in the
 * store, so a restart doesn't reset it.
 */
export class SpendGuard {
  private readonly pendingVideo = new Map<string, string>();

  constructor(
    private readonly opts: { store: Store; capUsd: number; log: Logger; now: () => number; enabled: boolean },
  ) {}

  async spentToday(): Promise<number> {
    return this.opts.store.providerCalls.sumForDay(utcDay(this.opts.now()));
  }

  async check(estimateUsd: number): Promise<void> {
    if (!this.opts.enabled) return;
    const spent = await this.spentToday();
    if (spent + estimateUsd > this.opts.capUsd) {
      this.opts.log.warn('spend.cap_reached', { spent: Number(spent.toFixed(4)), estimate: estimateUsd, cap: this.opts.capUsd });
      throw new SpendCapError();
    }
  }

  async record(kind: string, model: string, costUsd: number, estimated: boolean, refId: string | null = null): Promise<string> {
    const id = newId('call');
    const at = this.opts.now();
    await this.opts.store.providerCalls.insert({ id, at, day: utcDay(at), kind, model, costUsd, estimated, refId });
    this.opts.log.info('spend.call', { kind, model, cost: Number(costUsd.toFixed(5)), estimated });
    return id;
  }

  async reserveVideo(jobId: string, model: string, estimateUsd: number) {
    const id = await this.record('video', model, estimateUsd, true, jobId);
    this.pendingVideo.set(jobId, id);
  }

  async settleVideo(jobId: string, costUsd: number | undefined) {
    const id = this.pendingVideo.get(jobId);
    if (!id || costUsd === undefined) return;
    this.pendingVideo.delete(jobId);
    await this.opts.store.providerCalls.update(id, { costUsd, estimated: false });
    this.opts.log.info('spend.video_settled', { cost: Number(costUsd.toFixed(5)) });
  }
}

/** Wraps a provider so every paid call goes through the guard. */
export class GuardedGen implements MediaGen {
  readonly name: MediaGen['name'];

  constructor(
    private readonly inner: MediaGen,
    private readonly guard: SpendGuard,
  ) {
    this.name = inner.name;
  }

  private free() {
    return this.inner.name === 'mock';
  }

  async plan(input: PlanInput) {
    await this.guard.check(this.free() ? 0 : LLM_CALL_USD);
    const out = await this.inner.plan(input);
    if (!this.free()) await this.guard.record('plan', 'llm', LLM_CALL_USD, true);
    return out;
  }

  async promptHelp(prompt: string, mode: ComposerMode) {
    await this.guard.check(this.free() ? 0 : LLM_CALL_USD);
    const out = await this.inner.promptHelp(prompt, mode);
    if (!this.free()) await this.guard.record('prompt_help', 'llm', LLM_CALL_USD, true);
    return out;
  }

  async classify(input: ClassifyInput) {
    await this.guard.check(this.free() ? 0 : LLM_CALL_USD);
    const out = await this.inner.classify(input);
    if (!this.free()) await this.guard.record('preflight', 'llm', LLM_CALL_USD, true);
    return out;
  }

  async image(req: ImageGenRequest) {
    await this.guard.check(this.free() ? 0 : estimateImageUsd(req.model));
    const out = await this.inner.image(req);
    if (!this.free() || out.costUsd > 0) await this.guard.record(`image_${req.purpose}`, out.model, out.costUsd || estimateImageUsd(out.model), !out.costUsd);
    return out;
  }

  async submitVideo(req: VideoSubmit) {
    const est = this.free() ? 0 : estimateVideoUsd(req.model, req.resolution, req.durationS, !!req.firstFrame);
    await this.guard.check(est);
    const out = await this.inner.submitVideo(req);
    if (est > 0) await this.guard.reserveVideo(out.jobId, req.model, est);
    return out;
  }

  async pollVideo(jobId: string) {
    const p = await this.inner.pollVideo(jobId);
    if (p.status === 'completed' || p.status === 'failed') await this.guard.settleVideo(jobId, p.costUsd ?? (p.status === 'failed' ? 0 : undefined));
    return p;
  }

  downloadVideo(jobId: string, outPath: string) {
    return this.inner.downloadVideo(jobId, outPath);
  }
}
