/** Time-zone math for the free daily allowance (PAY-04: it refreshes at the user's local midnight). */

const dtfCache = new Map<string, Intl.DateTimeFormat>();

function dtf(tz: string): Intl.DateTimeFormat {
  let f = dtfCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    dtfCache.set(tz, f);
  }
  return f;
}

export function isValidTz(tz: string | undefined | null): tz is string {
  if (!tz || tz.length > 64) return false;
  try {
    dtf(tz);
    return true;
  } catch {
    return false;
  }
}

export function safeTz(tz: string | undefined | null): string {
  return isValidTz(tz) ? tz : 'UTC';
}

function localParts(t: number, tz: string) {
  const parts: Record<string, string> = {};
  for (const p of dtf(tz).formatToParts(new Date(t))) parts[p.type] = p.value;
  return { y: Number(parts.year), m: Number(parts.month), d: Number(parts.day), h: Number(parts.hour), min: Number(parts.minute), s: Number(parts.second) };
}

/** Offset of `tz` from UTC at instant `t`, in ms (local = utc + offset). */
export function tzOffsetMs(t: number, tz: string): number {
  const p = localParts(t, tz);
  const asUtc = Date.UTC(p.y, p.m - 1, p.d, p.h, p.min, p.s);
  return asUtc - Math.floor(t / 1000) * 1000;
}

/** The user's calendar day at `t`, as YYYY-MM-DD. */
export function localDay(t: number, tz: string): string {
  const p = localParts(t, safeTz(tz));
  return `${p.y}-${String(p.m).padStart(2, '0')}-${String(p.d).padStart(2, '0')}`;
}

/** The first instant of the user's next calendar day (handles DST changes). */
export function nextLocalMidnight(t: number, tz: string): number {
  const zone = safeTz(tz);
  const p = localParts(t, zone);
  const target = Date.UTC(p.y, p.m - 1, p.d + 1); // local midnight, written as if it were UTC
  let guess = target - tzOffsetMs(t, zone);
  for (let i = 0; i < 3; i++) guess = target - tzOffsetMs(guess, zone);
  return guess;
}

/** Adds calendar months in UTC, clamping the day (Jan 31 + 1 month = Feb 28/29). */
export function addMonthsUtc(t: number, n: number): number {
  const d = new Date(t);
  const y = d.getUTCFullYear();
  const m = d.getUTCMonth() + n;
  const targetY = y + Math.floor(m / 12);
  const targetM = ((m % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(targetY, targetM + 1, 0)).getUTCDate();
  const day = Math.min(d.getUTCDate(), lastDay);
  return Date.UTC(targetY, targetM, day, d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds(), d.getUTCMilliseconds());
}

/** Index of the monthly period containing `t` for a plan anchored at `anchor` (0 = first month). */
export function monthIndex(anchor: number, t: number): number {
  if (t < anchor) return 0;
  const a = new Date(anchor);
  const b = new Date(t);
  let k = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + (b.getUTCMonth() - a.getUTCMonth());
  while (k > 0 && addMonthsUtc(anchor, k) > t) k--;
  while (addMonthsUtc(anchor, k + 1) <= t) k++;
  return k;
}

export const iso = (t: number) => new Date(t).toISOString();
export const HOUR = 3600_000;
export const DAY = 24 * HOUR;
