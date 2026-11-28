import { addDays, isoDate, parseIsoDate, startOfChurchWeek } from '@/src/lib/util';

/**
 * Day streak: consecutive days with a completed daily step (devotional, Sermon Week step,
 * or a finished review). Today not done yet doesn't break the streak until the day ends.
 * One grace day per rolling 7 days keeps a long streak alive (Numo's "pause & preserve").
 */
export function dayStreak(activeDates: Set<string>, today = new Date(), graceDays = 1): number {
  let streak = 0;
  let graceLeft = graceDays;
  let cursor = activeDates.has(isoDate(today)) ? today : addDays(today, -1);
  // Walk back until we hit a gap we can't cover.
  for (let i = 0; i < 3650; i++) {
    const key = isoDate(cursor);
    if (activeDates.has(key)) {
      streak++;
    } else if (graceLeft > 0 && streak > 0 && activeDates.has(isoDate(addDays(cursor, -1)))) {
      graceLeft--; // skip one missed day, don't count it
    } else {
      break;
    }
    cursor = addDays(cursor, -1);
    // Refill grace each full week walked.
    if ((streak + 1) % 7 === 0) graceLeft = graceDays;
  }
  return streak;
}

/**
 * Sunday streak: consecutive church weeks (Sun–Sat) with a captured or imported sermon
 * AND at least one review. The current week counts once it qualifies, and doesn't break
 * the streak before it ends.
 */
export function sundayStreak(captureDates: string[], reviewDates: string[], today = new Date()): number {
  const weekKey = (iso: string) => isoDate(startOfChurchWeek(parseIsoDate(iso)));
  const captured = new Set(captureDates.map(weekKey));
  const reviewed = new Set(reviewDates.map(weekKey));
  const qualifies = (w: string) => captured.has(w) && reviewed.has(w);
  let week = startOfChurchWeek(today);
  let streak = 0;
  if (!qualifies(isoDate(week))) week = addDays(week, -7);
  while (qualifies(isoDate(week))) {
    streak++;
    week = addDays(week, -7);
  }
  return streak;
}

/** Sun..Sat booleans for the week strip on Today. */
export function weekStrip(activeDates: Set<string>, today = new Date()): { date: string; jsDay: number; done: boolean; isToday: boolean; future: boolean }[] {
  const start = startOfChurchWeek(today);
  const todayKey = isoDate(today);
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(start, i);
    const key = isoDate(d);
    return { date: key, jsDay: d.getDay(), done: activeDates.has(key), isToday: key === todayKey, future: key > todayKey };
  });
}

export const MILESTONES_DAYS = [3, 7, 14, 30, 60, 100, 365];
export const MILESTONES_WEEKS = [1, 4, 12, 26, 52];

export function nextMilestone(streak: number, list = MILESTONES_DAYS): number | null {
  return list.find((m) => m > streak) ?? null;
}
