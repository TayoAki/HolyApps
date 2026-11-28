/**
 * Spaced repetition with two buttons ("Review again" / "Got it"), adapted from SM-2.
 * New cards: Got it → due tomorrow, then 3 days, then interval × ease.
 * Again: back to learning (due in 10 minutes), ease drops, lapse counted.
 */
export type CardState = { intervalDays: number; ease: number; reps: number; lapses: number; dueAt: number };
export type Grade = 'again' | 'good';

const DAY = 86_400_000;
const MIN_EASE = 1.3;
const MAX_INTERVAL = 365;

export function schedule(card: CardState, grade: Grade, now = Date.now()): CardState {
  if (grade === 'again') {
    return {
      intervalDays: 0,
      ease: Math.max(MIN_EASE, card.ease - 0.2),
      reps: 0,
      lapses: card.lapses + 1,
      dueAt: now + 10 * 60_000,
    };
  }
  const reps = card.reps + 1;
  let interval: number;
  if (reps === 1) interval = 1;
  else if (reps === 2) interval = 3;
  else interval = Math.min(MAX_INTERVAL, Math.round(Math.max(1, card.intervalDays) * card.ease));
  const ease = Math.min(3.0, card.ease + 0.05);
  // Due at the start of the target day (so "due today" means any time today).
  const due = new Date(now + interval * DAY);
  due.setHours(4, 0, 0, 0);
  return { intervalDays: interval, ease, reps, lapses: card.lapses, dueAt: due.getTime() };
}

export function isDue(card: Pick<CardState, 'dueAt'>, now = Date.now()) {
  return card.dueAt <= now;
}

/** Buckets for the deck page: Not studied / Still learning / Mastered (Quizlet's model). */
export function bucket(card: Pick<CardState, 'reps' | 'intervalDays'>): 'new' | 'learning' | 'mastered' {
  if (card.reps === 0 && card.intervalDays === 0) return 'new';
  return card.intervalDays >= 21 ? 'mastered' : 'learning';
}
