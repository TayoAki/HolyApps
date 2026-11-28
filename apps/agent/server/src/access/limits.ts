/** Per-user rate limits kept in memory (per server instance). Swap for Redis when running several instances. */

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
