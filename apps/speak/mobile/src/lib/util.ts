import * as Crypto from 'expo-crypto';

import type { UiLanguage } from '@/src/api/contract';
import { locale } from '@/src/i18n';

export const uid = () => Crypto.randomUUID();

/** yyyy-mm-dd in the device's local time zone. */
export function isoDate(d: Date | number = new Date()): string {
  const x = typeof d === 'number' ? new Date(d) : d;
  return `${x.getFullYear()}-${`${x.getMonth() + 1}`.padStart(2, '0')}-${`${x.getDate()}`.padStart(2, '0')}`;
}

export function parseIsoDate(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y!, (m ?? 1) - 1, d ?? 1);
}

export function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}

export function startOfDay(d: Date | number = new Date()): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function daysBetween(a: Date | number, b: Date | number): number {
  return Math.round((startOfDay(b).getTime() - startOfDay(a).getTime()) / 86_400_000);
}

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(total / 60)}:${`${total % 60}`.padStart(2, '0')}`;
}

/** "1 min 20 s" / "45 s" */
export function formatSpoken(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  if (!m) return `${s} s`;
  return s % 60 ? `${m} min ${s % 60} s` : `${m} min`;
}

export function formatDate(ts: number, ui: UiLanguage, opts: Intl.DateTimeFormatOptions = { weekday: 'short', month: 'short', day: 'numeric' }) {
  try {
    return new Date(ts).toLocaleDateString(locale(ui), opts);
  } catch {
    return new Date(ts).toDateString();
  }
}

export function formatTime(hour: number, minute: number, ui: UiLanguage): string {
  try {
    return new Date(2026, 0, 1, hour, minute).toLocaleTimeString(locale(ui), { hour: 'numeric', minute: '2-digit' });
  } catch {
    return `${hour}:${`${minute}`.padStart(2, '0')}`;
  }
}

/** Short weekday names Mon..Sun in the interface language, with expo-notifications numbering (1 = Sunday). */
export function weekdayChips(ui: UiLanguage): { weekday: number; label: string }[] {
  const out: { weekday: number; label: string }[] = [];
  for (let i = 1; i <= 7; i++) {
    const d = new Date(2026, 10, 22 + i); // Mon 23 Nov 2026 … Sun 29 Nov
    let label: string;
    try {
      label = d.toLocaleDateString(locale(ui), { weekday: 'short' }).replace('.', '');
    } catch {
      label = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i - 1]!;
    }
    out.push({ weekday: d.getDay() + 1, label: label.charAt(0).toUpperCase() + label.slice(1, 3) });
  }
  return out;
}

export function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, n));
}

export function safeJson<T>(s: string | null | undefined, fallback: T): T {
  if (!s) return fallback;
  try {
    return JSON.parse(s) as T;
  } catch {
    return fallback;
  }
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((p) => p[0] ?? '')
    .join('')
    .slice(0, 2)
    .toUpperCase();

/** One-letter weekday names, Sunday first (JS getDay order). */
export function narrowDays(ui: UiLanguage): string[] {
  return Array.from({ length: 7 }, (_, i) => {
    try {
      return new Date(2026, 10, 22 + i).toLocaleDateString(locale(ui), { weekday: 'narrow' }).toUpperCase();
    } catch {
      return 'SMTWTFS'[i]!;
    }
  });
}
