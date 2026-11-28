import Storage from 'expo-sqlite/kv-store';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import type { Locale, Mode, WorkType } from '@/src/api/contract';

export type SettingsState = {
  /** null = follow the device (ACT-08). */
  locale: Locale | null;
  appearance: 'system' | 'light' | 'dark';
  onboardingDone: boolean;
  workType: WorkType | null;
  /** ACT-05 priming shown once, at the first Start. */
  notifyPrimed: boolean;
  /** ACT-07: the soft paywall shows the first time a delivered file is closed. */
  paywallAfterFirstFile: boolean;
  mode: Mode;
  /** Composer draft survives an app kill (ASK-01). */
  draft: string;
  lastEmail: string;
  set: (partial: Partial<Omit<SettingsState, 'set' | 'reset'>>) => void;
  reset: () => void;
};

const defaults: Omit<SettingsState, 'set' | 'reset'> = {
  locale: null,
  appearance: 'system',
  onboardingDone: false,
  workType: null,
  notifyPrimed: false,
  paywallAfterFirstFile: false,
  mode: 'auto',
  draft: '',
  lastEmail: '',
};

/** Synchronous storage so settings are ready on the first render (no hydration flash). */
const syncStorage: StateStorage = {
  getItem: (k) => Storage.getItemSync(k),
  setItem: (k, v) => Storage.setItemSync(k, v),
  removeItem: (k) => {
    Storage.removeItemSync(k);
  },
};

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      ...defaults,
      set: (partial) => set(partial),
      reset: () => set({ ...defaults }),
    }),
    {
      name: 'offload.settings.v1',
      storage: createJSONStorage(() => syncStorage),
      version: 1,
      partialize: ({ set: _s, reset: _r, ...rest }) => rest,
      // Web: SQLite runs in a worker and can't be read synchronously until it loads, so the
      // root layout rehydrates after opening the database. Native reads at import.
      skipHydration: Platform.OS === 'web',
    },
  ),
);

export const getSettings = () => useSettings.getState();
