import Storage from 'expo-sqlite/kv-store';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import type { Area, Level, Speed, UiLanguage, WaitMode } from '@/src/api/contract';

export type TimeInUS = 'notYet' | 'lt1' | 'y1to3' | 'gt3' | 'notUS';
/** The four self-rating cards map to A1, A2, A2+ (A2 with more patience) and B1 (ACT-03). */
export type LevelCard = 'a1' | 'a2' | 'a2p' | 'b1';

export type SettingsState = {
  onboardingDone: boolean;
  /** Interface language (ACT-02, ACC-05). Follows the device until the user picks one. */
  uiLanguage: UiLanguage;
  /** BCP 47 language the learner speaks at home; the lifeline language. */
  nativeLanguage: string;
  region?: string;
  levelCard?: LevelCard;
  level: Level;
  timeInUS?: TimeInUS;
  situations: Area[];
  upcoming?: string;
  dailyMinutes: 3 | 5 | 10;
  /** TALK-09 */
  speed: Speed;
  wait: WaitMode;
  corrections: 'during' | 'recap';
  captions: boolean;
  inputMode: 'handsfree' | 'hold';
  voiceSource: 'server' | 'device';
  lifeline: boolean;
  /** SCEN-04: last character per kind of conversation. */
  characterFor: { free: string; custom: string };
  freeTopic?: string;
  /** ACT-09 */
  reminder: { enabled: boolean; hour: number; minute: number; days: number[] };
  reminderAsked: boolean;
  trialRemind: boolean;
  /** ACT-05: the free first conversation (also checked on the server). */
  trialConversationUsed: boolean;
  firstConversationId?: string;
  firstPhrase?: { en: string; native: string };
  /** ACT-07/08 */
  exitOfferSeen: boolean;
  trialStartedAt?: number;
  /** ACT-11 */
  ratingAskedAt?: number;
  goodSessions: number;
  /** HOME-02 */
  checklistHidden: boolean;
  installedAt: number;
  /** ACC-05 level-up prompt dismissed for this level. */
  levelUpDismissed?: Level;
  /** ACC-04 */
  helpImprove: boolean;
  appearance: 'system' | 'light' | 'dark';
  /** Development-only Pro override for sandbox purchases; ignored in production builds. */
  devPremium: boolean;
  proEndedAt?: number;
  /** The user picked the interface language (otherwise it follows the device). */
  uiChosen: boolean;
  set: (partial: Partial<Omit<SettingsState, 'set' | 'reset'>>) => void;
  reset: () => void;
};

export function levelForCard(card: LevelCard): Level {
  return card === 'a1' ? 'A1' : card === 'a2' || card === 'a2p' ? 'A2' : 'B1';
}

/** A1–A2 partners speak at 0.85x by default; B1 and up at normal speed (ACT-05, TALK-09). */
export function defaultSpeed(level: Level): Speed {
  return level === 'A1' || level === 'A2' ? 0.85 : 1;
}

const defaults: Omit<SettingsState, 'set' | 'reset'> = {
  onboardingDone: false,
  uiLanguage: 'en',
  nativeLanguage: 'es',
  level: 'A2',
  situations: [],
  dailyMinutes: 5,
  speed: 0.85,
  wait: 'normal',
  corrections: 'during',
  captions: true,
  inputMode: 'handsfree',
  voiceSource: 'server',
  lifeline: true,
  characterFor: { free: 'ana', custom: 'ana' },
  reminder: { enabled: false, hour: 19, minute: 30, days: [1, 2, 3, 4, 5, 6, 7] },
  reminderAsked: false,
  trialRemind: true,
  trialConversationUsed: false,
  exitOfferSeen: false,
  goodSessions: 0,
  checklistHidden: false,
  installedAt: Date.now(),
  helpImprove: false,
  appearance: 'system',
  devPremium: false,
  uiChosen: false,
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
      reset: () => set({ ...defaults, installedAt: Date.now() }),
    }),
    {
      name: 'pausa.settings.v1',
      storage: createJSONStorage(() => syncStorage),
      version: 1,
      partialize: ({ set: _s, reset: _r, ...rest }) => rest,
      // Web preview only: SQLite runs in a worker there, so the root layout rehydrates after
      // opening the database. Native reads at import.
      skipHydration: Platform.OS === 'web',
    },
  ),
);

export const getSettings = () => useSettings.getState();
