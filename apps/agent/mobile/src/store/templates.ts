import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';

import { api } from '@/src/api/client';
import type { Locale, Template } from '@/src/api/contract';

/** Server-side templates (ASK-05, ACT-06), cached for instant Home starters. */
type State = { items: Template[]; key: string | null; load: (locale: Locale, workType: string | null) => Promise<void> };

const KEY = 'offload.cache.templates';

export const useTemplates = create<State>((set, get) => ({
  items: [],
  key: null,
  async load(locale, workType) {
    const key = `${locale}:${workType ?? ''}`;
    if (!get().items.length) {
      try {
        const raw = await Storage.getItem(KEY);
        if (raw) {
          const cached = JSON.parse(raw) as { key: string; items: Template[] };
          if (cached.key === key) set(cached);
        }
      } catch {
        /* no cache */
      }
    }
    try {
      const { items } = await api.templates(locale, workType);
      set({ items, key });
      Storage.setItem(KEY, JSON.stringify({ key, items })).catch(() => {});
    } catch {
      /* keep what we have */
    }
  },
}));
