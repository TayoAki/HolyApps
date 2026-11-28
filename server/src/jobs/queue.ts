import { errInfo, type Logger } from '../log.js';

/** FIFO queue that runs at most `concurrency` jobs at once in this process. */
export class JobQueue {
  private readonly pending: string[] = [];
  private readonly running = new Set<string>();

  constructor(
    private readonly concurrency: number,
    private readonly runner: (jobId: string) => Promise<void>,
    private readonly log: Logger,
  ) {}

  enqueue(jobId: string): void {
    this.pending.push(jobId);
    this.pump();
  }

  /** Jobs waiting ahead of this one, or null when it is not waiting (already started or unknown). */
  ahead(jobId: string): number | null {
    const i = this.pending.indexOf(jobId);
    return i < 0 ? null : i;
  }

  get waiting(): number {
    return this.pending.length;
  }

  get active(): number {
    return this.running.size;
  }

  get slots(): number {
    return this.concurrency;
  }

  private pump(): void {
    while (this.running.size < this.concurrency && this.pending.length > 0) {
      const id = this.pending.shift()!;
      this.running.add(id);
      this.runner(id)
        .catch((err) => this.log.error('job.runner_crashed', { jobId: id, ...errInfo(err) }))
        .finally(() => {
          this.running.delete(id);
          this.pump();
        });
    }
  }
}

/** Runs `fn` over items with at most `limit` in flight; results keep input order. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T, index: number) => Promise<R>): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  let failed = false;
  const worker = async () => {
    while (!failed && next < items.length) {
      const i = next++;
      try {
        results[i] = await fn(items[i]!, i);
      } catch (err) {
        failed = true;
        throw err;
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}
