import { getLocales } from 'expo-localization';

import type { Locale } from '@/src/api/contract';
import { en, type Strings } from '@/src/i18n/en';
import { zh } from '@/src/i18n/zh';
import { getSettings, useSettings } from '@/src/store/settings';

const TABLES: Record<Locale, Strings> = { en, 'zh-Hans': zh };

type Join<K, P> = K extends string ? (P extends string ? `${K}.${P}` : never) : never;
type Paths<T> = T extends string ? never : { [K in keyof T]: T[K] extends string ? K & string : Join<K & string, Paths<T[K]>> }[keyof T];
export type TKey = Paths<Strings>;

export type Vars = Record<string, string | number>;

function lookup(table: unknown, key: string): string | undefined {
  let cur: unknown = table;
  for (const part of key.split('.')) {
    if (!cur || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[part];
  }
  return typeof cur === 'string' ? cur : undefined;
}

export function interpolate(s: string, vars?: Vars): string {
  if (!vars) return s;
  return s.replace(/\{\{(\w+)\}\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** Translate. A key with `_one` beside it is used when `n` is 1. Falls back to English. */
export function translate(locale: Locale, key: TKey, vars?: Vars): string {
  const table = TABLES[locale] ?? en;
  const one = vars && vars.n === 1 ? (lookup(table, `${key}_one`) ?? lookup(en, `${key}_one`)) : undefined;
  return interpolate(one ?? lookup(table, key) ?? lookup(en, key) ?? key, vars);
}

/** The device language, as one of the two we ship (ACT-08). */
export function deviceLocale(): Locale {
  try {
    const l = getLocales()[0];
    if (l?.languageCode === 'zh' && (l.languageScriptCode === 'Hans' || ['CN', 'SG', 'MY'].includes(l.regionCode ?? ''))) return 'zh-Hans';
    if (l?.languageCode === 'zh') return 'zh-Hans';
  } catch {
    /* web without Intl data */
  }
  return 'en';
}

export function currentLocale(): Locale {
  return getSettings().locale ?? deviceLocale();
}

export function t(key: TKey, vars?: Vars): string {
  return translate(currentLocale(), key, vars);
}

/** Hook form: re-renders when the language changes. */
export function useT() {
  const locale = useSettings((s) => s.locale) ?? deviceLocale();
  return { t: (key: TKey, vars?: Vars) => translate(locale, key, vars), locale };
}

export { en };
