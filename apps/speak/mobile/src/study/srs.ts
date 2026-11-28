/**
 * PRAC-02 spacing: phrases come back after 1, 3, 7 and 14 days; "Again" resets.
 * Pure functions, unit-tested.
 */
export const STEPS_DAYS = [1, 3, 7, 14] as const;
const DAY = 86_400_000;

export type SrsCard = { reps: number; intervalDays: number; dueAt: number };

export function newCard(now: number): SrsCard {
  // A phrase saved today comes back tomorrow ("yesterday's phrases").
  return { reps: 0, intervalDays: 0, dueAt: startOfNextDay(now) };
}

export function review(card: SrsCard, result: 'got' | 'again', now: number): SrsCard {
  if (result === 'again') return { reps: 0, intervalDays: 0, dueAt: now + 10 * 60_000 };
  const step = STEPS_DAYS[Math.min(card.reps, STEPS_DAYS.length - 1)]!;
  const interval = card.reps >= STEPS_DAYS.length ? Math.round(card.intervalDays * 2) || 28 : step;
  return { reps: card.reps + 1, intervalDays: interval, dueAt: startOfDay(now + interval * DAY) };
}

export function isDue(card: Pick<SrsCard, 'dueAt'>, now: number): boolean {
  return card.dueAt <= now;
}

function startOfDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

function startOfNextDay(ts: number): number {
  return startOfDay(ts + DAY);
}
