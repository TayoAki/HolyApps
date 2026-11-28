import type { Store } from '../store/db.js';

/** OpenRouter list prices on 2026-11-28, USD per million tokens [input, output]. */
const PRICES: Record<string, [number, number]> = {
  'google/gemini-2.5-flash-lite': [0.1, 0.4],
  'openai/gpt-5-nano': [0.05, 0.4],
  'gpt-5-nano': [0.05, 0.4],
};

export function costUsd(model: string, inTokens: number, outTokens: number): number {
  const [i, o] = PRICES[model] ?? [0.5, 2];
  return (inTokens * i + outTokens * o) / 1e6;
}

const today = (now = Date.now()) => new Date(now).toISOString().slice(0, 10);

/**
 * Daily spend guard for model calls (spec: "turns off model calls past a cap"). Over the cap,
 * callers use their rule-based fallback instead.
 */
export class AiBudget {
  constructor(
    private readonly store: Store,
    private readonly dailyUsd: number,
    private readonly now: () => number = Date.now,
  ) {}

  async allows(): Promise<boolean> {
    if (this.dailyUsd <= 0) return false;
    return (await this.store.spendOn(today(this.now()))) < this.dailyUsd;
  }

  async record(feature: string, model: string, inTokens: number, outTokens: number): Promise<number> {
    const usd = costUsd(model, inTokens, outTokens);
    await this.store.addSpend(today(this.now()), feature, usd);
    return usd;
  }
}
