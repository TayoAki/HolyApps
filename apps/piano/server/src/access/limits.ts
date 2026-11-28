/** Per-user limits kept in memory (per server instance). Swap for Redis when running several instances. */

export type TakeResult = { ok: true } | { ok: false; retryAfterSec: number };

export class SlidingWindowLimiter {
  private readonly hits = new Map<string, number[]>();
  private readonly timer: NodeJS.Timeout;

  constructor(private readonly now: () => number = Date.now) {
    this.timer = setInterval(() => this.sweep(), 5 * 60_000);
    this.timer.unref();
  }

  take(key: string, limit: number, windowMs: number): TakeResult {
    const now = this.now();
    const list = (this.hits.get(key) ?? []).filter((t) => now - t < windowMs);
    if (list.length >= limit) {
      this.hits.set(key, list);
      return { ok: false, retryAfterSec: Math.max(1, Math.ceil((list[0]! + windowMs - now) / 1000)) };
    }
    list.push(now);
    this.hits.set(key, list);
    return { ok: true };
  }

  private sweep(): void {
    const now = this.now();
    for (const [k, list] of this.hits) {
      // The longest window in use is one hour.
      if (!list.length || now - list.at(-1)! > 3600_000) this.hits.delete(k);
    }
  }

  close(): void {
    clearInterval(this.timer);
  }
}

/** Audio seconds per user over a rolling window (default 7 days), reserved per job. */
export class AudioUsageLedger {
  private readonly byUser = new Map<string, Map<string, { seconds: number; at: number }>>();

  constructor(
    private readonly windowMs = 7 * 24 * 3600_000,
    private readonly now: () => number = Date.now,
  ) {}

  usedSec(userId: string): number {
    const entries = this.byUser.get(userId);
    if (!entries) return 0;
    const now = this.now();
    let total = 0;
    for (const [jobId, e] of entries) {
      if (now - e.at > this.windowMs) entries.delete(jobId);
      else total += e.seconds;
    }
    return total;
  }

  /** Reserves seconds for a job if the user stays within `capSec`. Re-reserving a job replaces it. */
  reserve(userId: string, jobId: string, seconds: number, capSec: number): boolean {
    const entries = this.byUser.get(userId) ?? new Map();
    const existing = entries.get(jobId)?.seconds ?? 0;
    if (this.usedSec(userId) - existing + seconds > capSec) return false;
    entries.set(jobId, { seconds, at: this.now() });
    this.byUser.set(userId, entries);
    return true;
  }

  release(userId: string, jobId: string): void {
    this.byUser.get(userId)?.delete(jobId);
  }

  has(userId: string, jobId: string): boolean {
    return this.byUser.get(userId)?.has(jobId) ?? false;
  }
}
