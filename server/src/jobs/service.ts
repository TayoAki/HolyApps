import { randomUUID } from 'node:crypto';
import type { JobStatus } from '../contract.js';
import type { Config } from '../config.js';
import { HttpError, JobError, statusForCode } from '../errors.js';
import { userTag, type Logger } from '../log.js';
import type { AudioUsageLedger } from '../access/limits.js';
import { weeklyCapMessage } from './pipeline.js';
import type { Estimator } from './progress.js';
import type { JobQueue } from './queue.js';
import type { JobInput, JobKind, JobRecord, JobStore } from './store.js';

export const newJobId = () => randomUUID();

export class JobService {
  constructor(
    private readonly d: {
      config: Config;
      store: JobStore;
      queue: JobQueue;
      estimator: Estimator;
      usage: AudioUsageLedger;
      log: Logger;
    },
  ) {}

  /** Rejects new work when too many jobs are already waiting. */
  async assertCapacity(): Promise<void> {
    if ((await this.d.store.countActive()) >= this.d.config.jobs.maxQueued) {
      throw new HttpError(503, 'server_error', "We're processing a lot of sermons right now. Please try again in a few minutes.", { 'Retry-After': '120' });
    }
  }

  async create(userId: string, jobId: string, kind: JobKind, input: JobInput): Promise<JobStatus> {
    await this.assertCapacity();
    if (input.probedSec && input.probedSec > 0) {
      const ok = this.d.usage.reserve(userId, jobId, input.probedSec, this.d.config.access.maxAudioSecPerWeek);
      if (!ok) {
        throw new HttpError(statusForCode('rate_limited'), 'rate_limited', weeklyCapMessage(this.d.config.access.maxAudioSecPerWeek));
      }
    }
    const now = Date.now();
    const record: JobRecord = {
      id: jobId,
      userId,
      kind,
      createdAt: now,
      updatedAt: now,
      stage: 'queued',
      stageStartedAt: now,
      input,
      ...(input.probedSec ? { audioSec: input.probedSec } : {}),
    };
    await this.d.store.create(record);
    this.d.queue.enqueue(jobId);
    this.d.log.info('job.created', { jobId, uid: userTag(userId), kind, audioSec: input.probedSec ? Math.round(input.probedSec) : undefined });
    return this.d.estimator.status(record, now, this.d.queue.ahead(jobId));
  }

  /** The job's status, or null when it does not exist or belongs to someone else. */
  async status(userId: string, jobId: string): Promise<JobStatus | null> {
    const job = await this.d.store.get(jobId);
    if (!job || job.userId !== userId) return null;
    return this.d.estimator.status(job, Date.now(), this.d.queue.ahead(jobId));
  }
}

export function jobErrorToHttp(err: JobError): HttpError {
  return new HttpError(statusForCode(err.code), err.code, err.message);
}
