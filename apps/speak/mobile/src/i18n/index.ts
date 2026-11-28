import { getLocales } from 'expo-localization';
import { useCallback } from 'react';

import type { UiLanguage } from '@/src/api/contract';
import { getSettings, useSettings } from '@/src/store/settings';
import { en, type StringKey } from './en';
import { format } from './format';
import { es } from './es';
import { ptBR } from './pt-BR';

export type { StringKey };
export const STRINGS: Record<UiLanguage, Record<StringKey, string>> = { en, es, 'pt-BR': ptBR };

/** Interface language from the device: Spanish, Portuguese or English (ACT-01). */
export function deviceUiLanguage(): UiLanguage {
  try {
    const l = getLocales()[0];
    const code = (l?.languageCode ?? 'en').toLowerCase();
    if (code === 'es') return 'es';
    if (code === 'pt') return 'pt-BR';
  } catch {
    /* web without Intl data */
  }
  return 'en';
}

/** The device's language as a lifeline suggestion (ACT-02). */
export function deviceNativeLanguage(): string {
  try {
    const l = getLocales()[0];
    const code = (l?.languageCode ?? '').toLowerCase();
    if (code === 'pt') return 'pt-BR';
    return code || 'es';
  } catch {
    return 'es';
  }
}

export { format };

export function translate(lang: UiLanguage, key: StringKey, vars?: Record<string, string | number>): string {
  return format(STRINGS[lang][key] ?? en[key] ?? key, vars);
}

/** Non-reactive lookup (services, notifications). */
export function tr(key: StringKey, vars?: Record<string, string | number>): string {
  return translate(getSettings().uiLanguage, key, vars);
}

/** Reactive lookup for screens: re-renders when the interface language changes. */
export function useT() {
  const lang = useSettings((s) => s.uiLanguage);
  return useCallback((key: StringKey, vars?: Record<string, string | number>) => translate(lang, key, vars), [lang]);
}

export function locale(lang: UiLanguage): string {
  return lang === 'es' ? 'es-419' : lang === 'pt-BR' ? 'pt-BR' : 'en-US';
}
