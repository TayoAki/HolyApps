import type { JobErrorCode, JobStage, SermonAnalysis, TranscriptSegment } from '../contract.js';
import type { Mark } from '../schemas.js';

export type JobKind = 'upload' | 'link';

export type JobInput = {
  translation: string;
  language: string;
  title?: string;
  preacher?: string;
  marks: Mark[];
  /** Upload jobs: the saved file inside the job's temp dir (deleted after transcription). */
  filePath?: string;
  /** Upload jobs: duration from the upload-time probe, when known. */
  probedSec?: number;
  /** Link jobs. */
  url?: string;
  trimStartMs?: number;
  trimEndMs?: number;
  pushToken?: string;
  noteTitle?: string;
};

/** Everything the server keeps about a job. Plain data, so a Redis/Postgres store can hold it. */
export type JobRecord = {
  id: string;
  userId: string;
  kind: JobKind;
  createdAt: number;
  updatedAt: number;
  stage: JobStage;
  stageStartedAt: number;
  /** Measured progress within the current stage (0..1), when the stage can measure it. */
  stageFraction?: number;
  audioSec?: number;
  chunksTotal?: number;
  chunksDone?: number;
  /** Progress when the job failed, so a failed job keeps showing how far it got. */
  failedAtProgress?: number;
  error?: { code: JobErrorCode; message: string };
  transcript?: TranscriptSegment[];
  durationMs?: number;
  result?: SermonAnalysis;
  input: JobInput;
};

/** Storage for jobs. Swap the in-memory version for Redis or Postgres without touching callers. */
export interface JobStore {
  create(job: JobRecord): Promise<void>;
  get(id: string): Promise<JobRecord | undefined>;
  /** Shallow-merges the patch and bumps updatedAt. Returns the updated record. */
  update(id: string, patch: Partial<Omit<JobRecord, 'id' | 'userId' | 'kind' | 'createdAt'>>): Promise<JobRecord | undefined>;
  delete(id: string): Promise<void>;
  /** Number of jobs not yet done or failed. */
  countActive(): Promise<number>;
  close(): void;
}

export class InMemoryJobStore implements JobStore {
  private readonly jobs = new Map<string, JobRecord>();
  private readonly timer: NodeJS.Timeout;

  constructor(
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
    sweepEveryMs = 10 * 60_000,
  ) {
    this.timer = setInterval(() => this.sweep(), sweepEveryMs);
    this.timer.unref();
  }

  async create(job: JobRecord): Promise<void> {
    this.jobs.set(job.id, { ...job });
  }

  async get(id: string): Promise<JobRecord | undefined> {
    const job = this.jobs.get(id);
    if (job && this.expired(job)) {
      this.jobs.delete(id);
      return undefined;
    }
    return job ? { ...job } : undefined;
  }

  async update(id: string, patch: Partial<JobRecord>): Promise<JobRecord | undefined> {
    const job = this.jobs.get(id);
    if (!job) return undefined;
    Object.assign(job, patch, { updatedAt: this.now() });
    return { ...job };
  }

  async delete(id: string): Promise<void> {
    this.jobs.delete(id);
  }

  async countActive(): Promise<number> {
    let n = 0;
    for (const j of this.jobs.values()) if (j.stage !== 'done' && j.stage !== 'failed') n++;
    return n;
  }

  /** Jobs expire TTL after their last update, so a long-running job is never dropped mid-flight. */
  private expired(job: JobRecord): boolean {
    return this.now() - job.updatedAt > this.ttlMs;
  }

  sweep(): number {
    let removed = 0;
    for (const [id, job] of this.jobs) {
      if (this.expired(job)) {
        this.jobs.delete(id);
        removed++;
      }
    }
    return removed;
  }

  close(): void {
    clearInterval(this.timer);
  }
}
