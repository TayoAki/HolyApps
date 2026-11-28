import type { Estimate, FileKind, Locale, Mode, PlanResponse, ScheduleRule } from '@/src/api/contract';
import { translate, type TKey } from '@/src/i18n';

const nf = (locale: Locale) => new Intl.NumberFormat(locale === 'zh-Hans' ? 'zh-CN' : 'en-US');

export function credits(n: number, locale: Locale = 'en'): string {
  return nf(locale).format(Math.round(n));
}

export function bytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(n < 10 * 1024 ? 1 : 0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

/** "0:42", "12:05", "1:02:09" (the running timer). */
export function clock(ms: number): string {
  const s = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = `${s % 60}`.padStart(2, '0');
  return h ? `${h}:${`${m}`.padStart(2, '0')}:${sec}` : `${m}:${sec}`;
}

/** "1 min 12 s", "45 s", "3 min". */
export function duration(ms: number, locale: Locale = 'en'): string {
  const s = Math.max(1, Math.round(ms / 1000));
  if (s < 60) return translate(locale, 'common.sec', { n: s });
  const m = Math.floor(s / 60);
  const r = s % 60;
  return r ? translate(locale, 'common.minSec', { m, s: r }) : translate(locale, 'common.minutes', { n: m });
}

export function relative(iso: string | null, locale: Locale = 'en', now = Date.now()): string {
  if (!iso) return '';
  const t = Date.parse(iso);
  const diff = now - t;
  if (diff < 60_000) return translate(locale, 'common.justNow');
  if (diff < 3600_000) return translate(locale, 'common.minAgo', { n: Math.floor(diff / 60_000) });
  const d = new Date(t);
  const today = new Date(now);
  if (d.toDateString() === today.toDateString()) return translate(locale, 'common.hAgo', { n: Math.floor(diff / 3600_000) });
  const y = new Date(now - 86_400_000);
  if (d.toDateString() === y.toDateString()) return translate(locale, 'common.yesterday');
  return shortDate(iso, locale);
}

export function shortDate(iso: string, locale: Locale = 'en'): string {
  try {
    return new Intl.DateTimeFormat(locale === 'zh-Hans' ? 'zh-CN' : 'en-US', { day: 'numeric', month: 'short' }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function dayKey(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function time(iso: string, locale: Locale = 'en'): string {
  try {
    return new Intl.DateTimeFormat(locale === 'zh-Hans' ? 'zh-CN' : 'en-US', { hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
  } catch {
    return iso.slice(11, 16);
  }
}

export function estimateText(e: Estimate, locale: Locale = 'en'): string {
  return translate(locale, 'plan.estimate', { low: credits(e.creditsLow, locale), high: credits(e.creditsHigh, locale), min: e.minutes });
}

export function extOf(name: string): string {
  return /\.([a-z0-9]+)$/i.exec(name)?.[1]?.toLowerCase() ?? '';
}

export const FILE_LABEL: Record<FileKind, string> = { pdf: 'PDF', docx: 'DOCX', xlsx: 'XLSX', pptx: 'PPTX', md: 'MD', csv: 'CSV', image: 'IMG', txt: 'TXT', upload: 'FILE' };

/** What the Start button says and does (RUN-01): pure so its edge cases are unit-tested. */
export type StartState =
  | { kind: 'start' }
  | { kind: 'needs_credits'; needed: number; have: number }
  | { kind: 'queue'; running: number; limit: number }
  | { kind: 'refused' }
  | { kind: 'answer_first' };

export function startState(p: Pick<PlanResponse, 'free' | 'canAfford' | 'estimate' | 'balance' | 'parallel' | 'refusal' | 'clarify'>, answers: Record<string, string>): StartState {
  if (p.refusal) return { kind: 'refused' };
  if (!p.free && !p.canAfford) return { kind: 'needs_credits', needed: p.estimate.creditsHigh, have: Math.max(0, p.balance) };
  if ((p.clarify ?? []).some((c) => !answers[c.id])) return { kind: 'answer_first' };
  if (p.parallel.running >= p.parallel.limit) return { kind: 'queue', running: p.parallel.running, limit: p.parallel.limit };
  return { kind: 'start' };
}

const DAY_ORDER = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU'] as const;

/** "Every Mon, Thu at 08:30" (AUTO-01), in the app language. */
export function ruleText(rule: ScheduleRule, locale: Locale = 'en'): string {
  if (rule.freq === 'daily') return translate(locale, 'repeat.everyDay', { time: rule.time });
  if (rule.freq === 'monthly') return translate(locale, 'repeat.everyMonth', { d: rule.byDay?.[0] ?? '1', time: rule.time });
  const days = [...(rule.byDay ?? ['MO'])].sort((a, b) => DAY_ORDER.indexOf(a as never) - DAY_ORDER.indexOf(b as never));
  return translate(locale, 'repeat.every', { days: days.map((d) => translate(locale, `repeat.days.${d}` as TKey)).join(translate(locale, 'repeat.and')), time: rule.time });
}

/** Credits a month for a schedule at the midpoint estimate. */
export function perMonth(rule: ScheduleRule, perRun: number): number {
  const runs = rule.freq === 'daily' ? 30 : rule.freq === 'weekly' ? 4.3 * Math.max(1, rule.byDay?.length ?? 1) : 1;
  return Math.round(perRun * runs);
}

export const MODE_COST: Record<Mode, TKey> = { auto: 'mode.costAuto', fast: 'mode.costFast', best: 'mode.costBest' };

/** The sensible filename for sharing (OUT-06), matching the server's: "Expenses-Nov-2026.xlsx". */
export function shareName(name: string, createdAt: string): string {
  const ext = extOf(name);
  const base = ext ? name.slice(0, -(ext.length + 1)) : name;
  const d = new Date(createdAt);
  const stamp = `${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getUTCMonth()]}-${d.getUTCFullYear()}`;
  const slug = base.replace(/\s+/g, '-');
  return `${slug.includes(stamp) ? slug : `${slug}-${stamp}`}${ext ? `.${ext}` : ''}`;
}
