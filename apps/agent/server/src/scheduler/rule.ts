import type { ScheduleRule } from '../contract.js';

const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];

/** Offset (ms) of `tz` from UTC at instant `t`, via Intl (no timezone library). */
export function tzOffset(t: number, tz: string): number {
  const dtf = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const parts = Object.fromEntries(dtf.formatToParts(new Date(t)).map((p) => [p.type, p.value]));
  const asUtc = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second));
  return asUtc - Math.floor(t / 1000) * 1000;
}

/** The UTC instant for a wall-clock time in `tz` (two passes handle DST edges). */
export function zonedToUtc(y: number, m: number, d: number, h: number, mi: number, tz: string): number {
  const guess = Date.UTC(y, m, d, h, mi);
  let t = guess - tzOffset(guess, tz);
  t = guess - tzOffset(t, tz);
  return t;
}

/** Wall-clock date parts of instant `t` in `tz`. */
export function zonedParts(t: number, tz: string) {
  const local = t + tzOffset(t, tz);
  const d = new Date(local);
  return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), dow: d.getUTCDay() };
}

export function validTz(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function parseTime(time: string): { h: number; m: number } | null {
  const m = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(time.trim());
  return m ? { h: Number(m[1]), m: Number(m[2]) } : null;
}

/**
 * Next run strictly after `after` (AUTO-01). Weekly uses byDay ("MO", "TH"); monthly uses
 * byDay as days of the month ("1", "15"), defaulting to `fallbackDay`.
 */
export function nextRun(rule: ScheduleRule, after: number, fallbackDay = 1): number | null {
  const time = parseTime(rule.time);
  if (!time || !validTz(rule.tz)) return null;
  const start = zonedParts(after, rule.tz);
  for (let i = 0; i < 400; i++) {
    const day = new Date(Date.UTC(start.y, start.m, start.d + i));
    const y = day.getUTCFullYear();
    const m = day.getUTCMonth();
    const d = day.getUTCDate();
    const dow = day.getUTCDay();
    let ok = false;
    if (rule.freq === 'daily') ok = true;
    else if (rule.freq === 'weekly') ok = (rule.byDay?.length ? rule.byDay : ['MO']).map((x) => x.toUpperCase()).includes(DAYS[dow]!);
    else {
      const days = (rule.byDay?.length ? rule.byDay : [String(fallbackDay)]).map(Number).filter((n) => n >= 1 && n <= 31);
      const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
      ok = days.some((n) => Math.min(n, lastDay) === d);
    }
    if (!ok) continue;
    const t = zonedToUtc(y, m, d, time.h, time.m, rule.tz);
    if (t > after) return t;
  }
  return null;
}
