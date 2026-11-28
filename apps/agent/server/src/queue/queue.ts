import type { Store } from '../db/store.js';
import { errInfo, type Logger } from '../log.js';

/**
 * The job queue behind a small interface. InProcessQueue runs task runs in this process with a
 * global concurrency and the user's plan limit, and survives a restart by re-reading queued
 * and running runs from the store (`start`); a run resumes from its checkpoint.
 *
 * Postgres + pg-boss: `enqueue` becomes `boss.send('task-run', { runId }, { singletonKey: runId })`,
 * `start` becomes `boss.work('task-run', { batchSize: 1 }, ({ data }) => worker(data.runId))`
 * with pg-boss retrying a crashed job from the same checkpoint; `abort` publishes a cancel
 * (NOTIFY) the worker listens for. The per-user limit stays a check at pick time.
 */
export interface JobQueue {
  enqueue(runId: string): void;
  abort(runId: string): void;
  isActive(runId: string): boolean;
  start(): Promise<void>;
  stop(): Promise<void>;
  /** Resolves when nothing is running or waiting (tests). */
  idle(): Promise<void>;
}

export type Worker = (runId: string, signal: AbortSignal) => Promise<unknown>;

export class InProcessQueue implements JobQueue {
  private readonly pending: string[] = [];
  private readonly active = new Map<string, { controller: AbortController; userId: string; promise: Promise<void> }>();
  private stopped = false;
  private waiters: (() => void)[] = [];

  constructor(
    private readonly deps: { store: Store; concurrency: number; worker: Worker; limitFor: (userId: string) => number; log: Logger },
  ) {}

  enqueue(runId: string) {
    if (this.stopped || this.active.has(runId) || this.pending.includes(runId)) return;
    this.pending.push(runId);
    this.tick();
  }

  abort(runId: string) {
    const i = this.pending.indexOf(runId);
    if (i >= 0) this.pending.splice(i, 1);
    this.active.get(runId)?.controller.abort();
    this.notifyIdle();
  }

  isActive(runId: string) {
    return this.active.has(runId);
  }

  private runningFor(userId: string) {
    let n = 0;
    for (const a of this.active.values()) if (a.userId === userId) n++;
    return n;
  }

  private tick() {
    if (this.stopped) return;
    for (let i = 0; i < this.pending.length && this.active.size < this.deps.concurrency; ) {
      const runId = this.pending[i]!;
      const run = this.deps.store.getRun(runId);
      if (!run || !['queued', 'running'].includes(run.status)) {
        this.pending.splice(i, 1);
        continue;
      }
      if (this.runningFor(run.user_id) >= this.deps.limitFor(run.user_id)) {
        i++;
        continue;
      }
      this.pending.splice(i, 1);
      const controller = new AbortController();
      const promise = this.deps
        .worker(runId, controller.signal)
        .then(() => undefined)
        .catch((err) => this.deps.log.error('queue.worker_failed', { run: runId, ...errInfo(err) }))
        .finally(() => {
          this.active.delete(runId);
          this.tick();
          this.notifyIdle();
        });
      this.active.set(runId, { controller, userId: run.user_id, promise });
    }
    this.notifyIdle();
  }

  private notifyIdle() {
    if (this.active.size === 0 && this.pending.length === 0) for (const w of this.waiters.splice(0)) w();
  }

  async start() {
    this.stopped = false;
    const runs = this.deps.store.runsByStatus(['queued', 'running']);
    if (runs.length) this.deps.log.info('queue.resume', { runs: runs.length });
    for (const r of runs) this.enqueue(r.id);
  }

  async stop() {
    this.stopped = true;
    this.pending.length = 0;
    const running = [...this.active.values()];
    // Leave runs as "running": the next start resumes them from their checkpoint.
    for (const a of running) a.controller.abort();
    await Promise.allSettled(running.map((a) => a.promise));
  }

  idle(): Promise<void> {
    if (this.active.size === 0 && this.pending.length === 0) return Promise.resolve();
    return new Promise((resolve) => this.waiters.push(resolve));
  }
}
