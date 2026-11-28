/**
 * HOME-03 streak: a day counts with a conversation, a 5-card review or a drill. One free
 * "streak freeze" a week covers a single missed day. Pure functions over yyyy-mm-dd days.
 */
const toDate = (s: string) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
};
const iso = (d: Date) => `${d.getFullYear()}-${`${d.getMonth() + 1}`.padStart(2, '0')}-${`${d.getDate()}`.padStart(2, '0')}`;
const prevDay = (s: string) => {
  const d = toDate(s);
  d.setDate(d.getDate() - 1);
  return iso(d);
};
/** Monday-based week key, so one freeze per calendar week. */
const weekKey = (s: string) => {
  const d = toDate(s);
  const day = (d.getDay() + 6) % 7;
  d.setDate(d.getDate() - day);
  return iso(d);
};

export function currentStreak(activeDays: string[], today: string): { days: number; frozen: string[] } {
  const set = new Set(activeDays);
  const frozen: string[] = [];
  const usedWeeks = new Set<string>();
  // Today not done yet doesn't break the streak.
  let cursor = set.has(today) ? today : prevDay(today);
  let days = 0;
  for (let guard = 0; guard < 3660; guard++) {
    if (set.has(cursor)) {
      days++;
      cursor = prevDay(cursor);
      continue;
    }
    const wk = weekKey(cursor);
    const before = prevDay(cursor);
    if (days > 0 && !usedWeeks.has(wk) && set.has(before)) {
      usedWeeks.add(wk);
      frozen.push(cursor);
      cursor = before;
      continue;
    }
    break;
  }
  return { days, frozen };
}

/** Mon–Sun strip for the week containing `today`. */
export function weekStrip(activeDays: string[], today: string, frozen: string[] = []) {
  const set = new Set(activeDays);
  const fz = new Set(frozen);
  const start = toDate(weekKey(today));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const key = iso(d);
    return { date: key, done: set.has(key), frozen: fz.has(key), isToday: key === today, future: key > today, jsDay: d.getDay() };
  });
}
