import { FREE_TASK_CAP, type Estimate, type Mode, type StepKind } from '../contract.js';

/**
 * Deterministic credit estimate (RUN-01): a table of credits per step kind and input size,
 * times the mode factor. The planner only says what each step does and how much of it
 * (searches, pages, thousands of words); the numbers come from here, so they are testable.
 * Calibrate weekly against `llm_calls` (actual cost per task).
 */
export const CREDITS_PER_UNIT = {
  search: 3, // per search
  readPage: 2, // per web page
  readFilePage: 1, // per page (or photo) of the user's files
  analyze: 4, // per analysis step
  writePer1000Words: 8,
  render: 2, // per file rendered
  ask: 0,
} as const;

const SECONDS_PER_UNIT = { search: 8, readPage: 6, readFilePage: 3, analyze: 10, writePer1000Words: 18, render: 4, ask: 0 } as const;

export const MODE_FACTOR: Record<Mode, number> = { fast: 0.5, auto: 1, best: 2 };
const MODE_TIME: Record<Mode, number> = { fast: 0.7, auto: 1, best: 1.4 };

export type EstimableStep = { kind: StepKind; count: number; source?: 'web' | 'file' | null };

function unitKey(s: EstimableStep): keyof typeof CREDITS_PER_UNIT {
  switch (s.kind) {
    case 'search':
      return 'search';
    case 'read':
      return s.source === 'file' ? 'readFilePage' : 'readPage';
    case 'analyze':
      return 'analyze';
    case 'write':
      return 'writePer1000Words';
    case 'render':
      return 'render';
    case 'ask':
      return 'ask';
  }
}

/** Raw credits at Auto before the range is applied. */
export function baseCredits(steps: EstimableStep[]): number {
  return steps.reduce((sum, s) => {
    const key = unitKey(s);
    const count = key === 'writePer1000Words' ? Math.max(0.25, s.count) : Math.max(1, Math.round(s.count));
    return sum + CREDITS_PER_UNIT[key] * count;
  }, 0);
}

export function estimate(steps: EstimableStep[], mode: Mode): Estimate {
  const base = baseCredits(steps) * MODE_FACTOR[mode];
  const creditsLow = Math.max(1, Math.round(base * 0.8));
  const creditsHigh = Math.max(creditsLow + 1, Math.ceil(base * 1.25));
  const seconds = steps.reduce((sum, s) => {
    const key = unitKey(s);
    const count = key === 'writePer1000Words' ? Math.max(0.25, s.count) : Math.max(1, Math.round(s.count));
    return sum + SECONDS_PER_UNIT[key] * count;
  }, 6);
  return { creditsLow, creditsHigh, minutes: Math.max(1, Math.ceil((seconds * MODE_TIME[mode]) / 60)) };
}

/** The budget guard's ceiling: the high estimate × 1.2, or the free-task cap. */
export function ceilingFor(est: Estimate, free: boolean): number {
  return free ? FREE_TASK_CAP : Math.ceil(est.creditsHigh * 1.2);
}

export function creditsForUsd(usd: number, usdPerCredit: number): number {
  if (usd <= 0) return 0;
  return Math.ceil(usd / usdPerCredit - 1e-9);
}
