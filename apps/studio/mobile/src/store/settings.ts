import Storage from 'expo-sqlite/kv-store';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import type { Aspect, ComposerMode, DurationS, RefRole, StyleChip, Tier } from '@/src/api/contract';

export type FirstAnswer = 'clip' | 'animate' | 'poster' | 'explore';
export type DraftRef = { assetId: string; url: string; role: RefRole };

/** The composer's draft: saved on every change, restored after a crash (CRE-02). */
export type Draft = {
  mode: ComposerMode;
  prompt: string;
  styleChips: StyleChip[];
  tier: Tier;
  durationS: DurationS;
  aspect: Aspect;
  audio: boolean;
  references: DraftRef[];
  /** "Animate a photo": the user's photo is the first frame. */
  source?: DraftRef;
  templateId?: string;
};

export const EXAMPLE_PROMPTS: Record<FirstAnswer, { mode: ComposerMode; prompt: string; aspect: Aspect }> = {
  clip: { mode: 'video', prompt: 'My dog as a chef flipping pancakes in a sunny kitchen', aspect: '9:16' },
  animate: { mode: 'animate', prompt: 'Make my photo move: a gentle breeze, a slow push-in', aspect: '9:16' },
  poster: { mode: 'poster', prompt: 'A flyer for Friday\'s night market, headline "NIGHT MARKET", smaller text "Fri 7pm · Elm St", warm string lights', aspect: '3:4' },
  explore: { mode: 'video', prompt: 'A tiny astronaut cat floating through a candy-colored galaxy', aspect: '9:16' },
};

export const defaultDraft: Draft = {
  mode: 'video',
  prompt: '',
  styleChips: [],
  tier: 'standard',
  durationS: 4,
  aspect: '9:16',
  audio: true,
  references: [],
};

export type SettingsState = {
  onboardingDone: boolean;
  firstAnswer?: FirstAnswer;
  appearance: 'system' | 'light' | 'dark';
  draft: Draft;
  /** ACT-06: the notification sheet was shown at the first render. */
  notifyAsked: boolean;
  notifyEnabled: boolean;
  tiktokTipShown: boolean;
  firstKeepPaywallShown: boolean;
  signInAsked: boolean;
  /** Ideas started and their chosen still, for the Create tab's "Continue" row. */
  recentIdeas: { ideaId: string; prompt: string; thumbUrl?: string; mode: ComposerMode }[];
  set: (partial: Partial<Omit<SettingsState, 'set' | 'reset' | 'setDraft'>>) => void;
  setDraft: (partial: Partial<Draft>) => void;
  reset: () => void;
};

const defaults: Omit<SettingsState, 'set' | 'reset' | 'setDraft'> = {
  onboardingDone: false,
  appearance: 'system',
  draft: defaultDraft,
  notifyAsked: false,
  notifyEnabled: false,
  tiktokTipShown: false,
  firstKeepPaywallShown: false,
  signInAsked: false,
  recentIdeas: [],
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
      setDraft: (partial) => set((s) => ({ draft: { ...s.draft, ...partial } })),
      reset: () => set({ ...defaults }),
    }),
    {
      name: 'proofreel.settings.v1',
      storage: createJSONStorage(() => syncStorage),
      version: 1,
      partialize: ({ set: _s, reset: _r, setDraft: _d, ...rest }) => rest,
      // Web preview only: SQLite runs in a worker there and can't be read synchronously until it
      // has loaded, so the root layout rehydrates after opening the database. Native reads at import.
      skipHydration: Platform.OS === 'web',
    },
  ),
);

export const getSettings = () => useSettings.getState();
