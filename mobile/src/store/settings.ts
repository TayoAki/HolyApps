import Storage from 'expo-sqlite/kv-store';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

export type ChurchFrequency = 'weekly' | 'few_month' | 'occasionally' | 'online';
export type NoteHabit = 'paper' | 'notes_app' | 'margins' | 'listen';
export type Goal = 'remember' | 'grow' | 'study' | 'share';
export type Familiarity = 'new' | 'some' | 'well';

export type Answers = {
  churchFrequency?: ChurchFrequency;
  noteHabit?: NoteHabit;
  goals: Goal[];
  familiarity?: Familiarity;
  /** A denomination name, 'other', or 'prefer_not'. Kept on the device. */
  tradition?: string;
  dailyMinutes?: 2 | 5 | 10;
};

export type Reminders = {
  sunday: boolean;
  daily: boolean;
  cards: boolean;
  midweek: boolean;
  /** 1 = Sunday … 7 = Saturday (expo-notifications weekday numbering). */
  midweekDay: number;
};

export type SettingsState = {
  onboardingDone: boolean;
  answers: Answers;
  /** Only when true is the user's tradition sent to the AI to tune answers. */
  shareTraditionWithAI: boolean;
  translation: 'KJV';
  serviceDay: number;
  serviceHour: number;
  serviceMinute: number;
  remindMinutesBefore: number;
  dailyHour: number;
  dailyMinute: number;
  reminders: Reminders;
  /** First-time "how your audio is handled" sheet accepted (CAP-09). */
  aiConsent: boolean;
  askBeforeSendingAudio: boolean;
  appearance: 'system' | 'light' | 'dark';
  reader: { fontScale: number; lineHeight: number; theme: 'paper' | 'sepia' | 'night'; dyslexiaFont: boolean };
  lastReader: { book: number; chapter: number };
  exitOfferSeen: boolean;
  ratingPrompts: number;
  lastRatingPromptAt?: number;
  checklist: { firstNote: boolean; firstReview: boolean; reminderSet: boolean };
  commitments: string[];
  defaultChurch?: string;
  lastPreacher?: string;
  lastSeries?: string;
  /** Development-only premium override; ignored in production builds. */
  devPremium: boolean;
  set: (partial: Partial<Omit<SettingsState, 'set' | 'reset'>>) => void;
  reset: () => void;
};

const defaults: Omit<SettingsState, 'set' | 'reset'> = {
  onboardingDone: false,
  answers: { goals: [] },
  shareTraditionWithAI: false,
  translation: 'KJV',
  serviceDay: 1,
  serviceHour: 10,
  serviceMinute: 30,
  remindMinutesBefore: 15,
  dailyHour: 7,
  dailyMinute: 30,
  reminders: { sunday: true, daily: true, cards: true, midweek: true, midweekDay: 4 },
  aiConsent: false,
  askBeforeSendingAudio: false,
  appearance: 'system',
  reader: { fontScale: 1, lineHeight: 1.6, theme: 'paper', dyslexiaFont: false },
  lastReader: { book: 43, chapter: 1 },
  exitOfferSeen: false,
  ratingPrompts: 0,
  checklist: { firstNote: false, firstReview: false, reminderSet: false },
  commitments: [],
  devPremium: false,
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
      name: 'kept.settings.v1',
      storage: createJSONStorage(() => syncStorage),
      version: 1,
      partialize: ({ set: _s, reset: _r, ...rest }) => rest,
      // Web preview only: SQLite runs in a worker there and can't be read synchronously until it
      // has loaded, so the root layout rehydrates after opening the database. Native reads at import.
      skipHydration: Platform.OS === 'web',
    },
  ),
);

export const getSettings = () => useSettings.getState();
