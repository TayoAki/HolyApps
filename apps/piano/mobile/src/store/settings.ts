import Storage from 'expo-sqlite/kv-store';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import type { MeResponse } from '@/src/api/contract';
import type { Level, NoteNames } from '@/src/arranger';

export type Instrument = 'midi' | 'digital' | 'acoustic' | 'none';
export type InputKind = 'mic' | 'midi' | 'touch' | 'tap';
export type Genre = 'anime' | 'games' | 'kpop' | 'pop' | 'film' | 'classical' | 'holiday' | 'worship' | 'jazz';

export type SoundCheck = { noiseFloorDb: number; tuningCents: number; passedAt: number | null; lastResult: 'pass' | 'fail' };

export type SettingsState = {
  onboardingDone: boolean;
  /** Default level for new songs (ACT-02); every song still shows all four. */
  level: Level;
  noteNames: NoteNames;
  instrument: Instrument | null;
  genres: Genre[];
  inputDefault: InputKind;
  micAsked: boolean;
  midiSourceName: string | null;
  soundCheck: SoundCheck | null;
  /** Detector sensitivity, 0.5 (strict) to 2 (lenient). */
  sensitivity: number;
  latencyMs: number;
  fingering: boolean;
  chordSymbols: boolean;
  keepOriginalKey: boolean;
  appearance: 'system' | 'light' | 'dark';
  keepRecordings: boolean;
  helpImprove: boolean;
  weeklyGoalDays: number | null;
  reminder: { enabled: boolean; hour: number; minute: number; weekdays: number[] };
  deviceId: string | null;
  auth: { token: string; userId: string } | null;
  /** ACT-04: the first line of the first song has been played. */
  firstLineDone: boolean;
  firstPaywallShown: boolean;
  trialReminder: boolean;
  threeStarSessions: number;
  ratingAsked: boolean;
  pedalTipShown: boolean;
  lastMe: MeResponse | null;
  /** Development-only Plus override (sandbox purchases); ignored in production builds. */
  devPremium: boolean;
  set: (partial: Partial<Omit<SettingsState, 'set' | 'reset'>>) => void;
  reset: () => void;
};

/** Do Re Mi by default where it is taught that way (ACT-02, editable). */
export function defaultNoteNames(locale: string | null | undefined): NoteNames {
  const lang = (locale ?? 'en').slice(0, 2).toLowerCase();
  return ['fr', 'it', 'es', 'pt', 'ja', 'ko'].includes(lang) ? 'solfege' : 'letters';
}

const defaults: Omit<SettingsState, 'set' | 'reset'> = {
  onboardingDone: false,
  level: 1,
  noteNames: 'letters',
  instrument: null,
  genres: [],
  inputDefault: Platform.OS === 'web' ? 'touch' : 'mic',
  micAsked: false,
  midiSourceName: null,
  soundCheck: null,
  sensitivity: 1,
  latencyMs: 0,
  fingering: true,
  chordSymbols: true,
  keepOriginalKey: false,
  appearance: 'system',
  keepRecordings: true,
  helpImprove: true,
  weeklyGoalDays: null,
  reminder: { enabled: false, hour: 18, minute: 30, weekdays: [2, 4, 6] },
  deviceId: null,
  auth: null,
  firstLineDone: false,
  firstPaywallShown: false,
  trialReminder: true,
  threeStarSessions: 0,
  ratingAsked: false,
  pedalTipShown: false,
  lastMe: null,
  devPremium: false,
};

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
      name: 'keyleaf.settings.v1',
      storage: createJSONStorage(() => syncStorage),
      version: 1,
      partialize: ({ set: _s, reset: _r, ...rest }) => rest,
      // Web: SQLite runs in a worker and can't be read synchronously until it loads, so the root
      // layout rehydrates after opening the database. Native reads at import.
      skipHydration: Platform.OS === 'web',
    },
  ),
);

export const getSettings = () => useSettings.getState();
