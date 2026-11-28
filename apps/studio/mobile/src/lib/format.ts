import type { Aspect, Tier } from '@/src/api/contract';

export const plural = (n: number, word: string, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;

export function fmtDay(iso: string | number | undefined): string {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function fmtDateTime(iso: string): string {
  const d = new Date(iso);
  const today = new Date();
  const sameDay = d.toDateString() === today.toDateString();
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return sameDay ? `Today, ${time}` : `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}, ${time}`;
}

/** "5 h", "40 min", "1 min" until an ISO time. */
export function timeUntil(iso: string | undefined, now = Date.now()): string {
  if (!iso) return '';
  const ms = Math.max(0, Date.parse(iso) - now);
  const min = Math.ceil(ms / 60_000);
  if (min >= 90) return `${Math.round(min / 60)} h`;
  if (min >= 60) return '1 h';
  return `${Math.max(1, min)} min`;
}

export const TIER_LABEL: Record<Tier, string> = { draft: 'Draft', standard: 'Standard', best: 'Best' };
export const TIER_DETAIL: Record<Tier, string> = {
  draft: '480p, fastest, half price',
  standard: '720p, 1 second per second',
  best: '720p, slower, 3 seconds per second',
};
export const ASPECT_LABEL: Record<Aspect, string> = { '9:16': 'Story', '4:5': 'Portrait', '1:1': 'Square', '16:9': 'Wide', '3:4': 'Poster' };

export function settingsSummary(o: { tier: Tier; durationS: number; aspect: Aspect }): string {
  return `${TIER_LABEL[o.tier]} · ${o.durationS} s · ${o.aspect}`;
}

export function aspectRatio(a: Aspect): number {
  const [w, h] = a.split(':').map(Number) as [number, number];
  return w / h;
}
