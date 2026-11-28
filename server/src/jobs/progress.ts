import type { JobStage, JobStatus } from '../contract.js';
import type { JobRecord } from './store.js';

const WORK_STAGES = ['fetching', 'preparing', 'transcribing', 'finding_scripture', 'writing_notes', 'making_cards'] as const;
type WorkStage = (typeof WORK_STAGES)[number];

/** Share of the whole job each stage represents (uploads skip "fetching"). */
const WEIGHTS: Record<WorkStage, number> = {
  fetching: 0.1,
  preparing: 0.07,
  transcribing: 0.43,
  finding_scripture: 0.02,
  writing_notes: 0.2,
  making_cards: 0.18,
};

export type EstimatorSettings = { chunkSec: number; parallel: number; concurrency: number };

/**
 * Progress and time-remaining estimates. Expected stage durations start from sensible
 * defaults and adapt (exponential moving average) to what this server actually measures.
 */
export class Estimator {
  private stats = {
    fetchSec: 20,
    prepSecPerAudioSec: 1 / 120,
    transcribeSecPerAudioSec: 0.06,
    // Measured with Claude Sonnet 5.5 on a short sermon: ~7 s and ~17 s; longer sermons take longer.
    notesSec: 20,
    cardsSec: 30,
  };
  private readonly floor = new Map<string, number>();

  constructor(private readonly settings: EstimatorSettings) {}

  observe(key: keyof Estimator['stats'], value: number): void {
    if (!Number.isFinite(value) || value <= 0) return;
    this.stats[key] = this.stats[key] * 0.7 + value * 0.3;
  }

  private stagesFor(job: JobRecord): WorkStage[] {
    return job.kind === 'link' ? [...WORK_STAGES] : WORK_STAGES.filter((s) => s !== 'fetching');
  }

  /** Expected seconds for a stage of this job. */
  expectedSec(stage: WorkStage, job: JobRecord): number {
    const audio = job.audioSec ?? job.input.probedSec;
    switch (stage) {
      case 'fetching':
        return this.stats.fetchSec;
      case 'preparing':
        return 2 + (audio ?? 2700) * this.stats.prepSecPerAudioSec;
      case 'transcribing': {
        if (!audio) return 90;
        const chunks = Math.max(1, Math.ceil(audio / this.settings.chunkSec));
        const rounds = Math.ceil(chunks / this.settings.parallel);
        const perChunk = Math.min(audio, this.settings.chunkSec) * this.stats.transcribeSecPerAudioSec;
        return 3 + rounds * perChunk;
      }
      case 'finding_scripture':
        return 1;
      case 'writing_notes':
        return this.stats.notesSec;
      case 'making_cards':
        return this.stats.cardsSec;
    }
  }

  totalSec(job: JobRecord): number {
    return this.stagesFor(job).reduce((sum, s) => sum + this.expectedSec(s, job), 0);
  }

  /** `queueAhead` is the number of jobs waiting before this one, or null when it is not waiting. */
  status(job: JobRecord, now: number, queueAhead: number | null): JobStatus {
    const base: JobStatus = { id: job.id, stage: job.stage, progress: 0 };
    if (job.transcript) base.transcript = job.transcript;
    if (job.durationMs !== undefined) base.durationMs = job.durationMs;

    if (job.stage === 'done') {
      this.floor.delete(job.id);
      return { ...base, progress: 1, ...(job.result ? { result: job.result } : {}) };
    }
    if (job.stage === 'failed') {
      this.floor.delete(job.id);
      return { ...base, progress: round(job.failedAtProgress ?? 0), ...(job.error ? { error: job.error } : {}) };
    }

    const stages = this.stagesFor(job);
    const totalWeight = stages.reduce((s, st) => s + WEIGHTS[st], 0);
    if (job.stage === 'queued') {
      // Waiting means every slot is busy: on average the running jobs are half done.
      const wait = queueAhead === null ? 0 : (queueAhead / this.settings.concurrency + 0.5) * this.totalSec(job);
      return { ...base, progress: 0, etaSeconds: Math.round(wait + this.totalSec(job)) };
    }

    const current = job.stage as WorkStage;
    const idx = stages.indexOf(current);
    const elapsed = Math.max(0, (now - job.stageStartedAt) / 1000);
    const expected = this.expectedSec(current, job);
    let fraction = Math.min(0.95, elapsed / expected);
    if (current === 'transcribing' && job.chunksTotal) {
      fraction = Math.max(fraction, (job.chunksDone ?? 0) / job.chunksTotal);
    } else if (job.stageFraction !== undefined) {
      fraction = Math.max(fraction * 0.5, job.stageFraction);
    }
    fraction = Math.min(0.97, fraction);

    const done = stages.slice(0, Math.max(0, idx)).reduce((s, st) => s + WEIGHTS[st], 0);
    let progress = (done + WEIGHTS[current] * fraction) / totalWeight;
    progress = Math.max(progress, this.floor.get(job.id) ?? 0);
    this.floor.set(job.id, progress);

    const remainingCurrent = Math.max(1, expected * (1 - fraction));
    const later = stages.slice(idx + 1).reduce((s, st) => s + this.expectedSec(st, job), 0);
    return { ...base, progress: round(Math.min(0.99, progress)), etaSeconds: Math.round(remainingCurrent + later) };
  }

  /** Progress value recorded when a job fails. */
  progressNow(job: JobRecord, now: number): number {
    return this.status(job, now, null).progress;
  }

  /** Drops per-job state once a job has finished. */
  forget(jobId: string): void {
    this.floor.delete(jobId);
  }
}

const round = (n: number) => Math.round(n * 1000) / 1000;

export function isTerminal(stage: JobStage): boolean {
  return stage === 'done' || stage === 'failed';
}
