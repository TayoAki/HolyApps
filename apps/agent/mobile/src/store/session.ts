import Storage from 'expo-sqlite/kv-store';
import { Platform } from 'react-native';
import { create } from 'zustand';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';

import type { MeResponse, User } from '@/src/api/contract';

/**
 * The signed-in session: our own bearer token (30 days, refreshed on use by the server) and
 * the last /v1/me, kept for offline reading.
 */
type SessionState = {
  token: string | null;
  user: User | null;
  me: MeResponse | null;
  meAt: number | null;
  offline: boolean;
  signIn: (token: string, user: User) => void;
  setMe: (me: MeResponse) => void;
  setOffline: (v: boolean) => void;
  signOut: () => void;
};

const syncStorage: StateStorage = {
  getItem: (k) => Storage.getItemSync(k),
  setItem: (k, v) => Storage.setItemSync(k, v),
  removeItem: (k) => {
    Storage.removeItemSync(k);
  },
};

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      me: null,
      meAt: null,
      offline: false,
      signIn: (token, user) => set({ token, user }),
      setMe: (me) => set({ me, user: me.user, meAt: Date.now() }),
      setOffline: (offline) => set({ offline }),
      signOut: () => set({ token: null, user: null, me: null, meAt: null }),
    }),
    {
      name: 'offload.session.v1',
      storage: createJSONStorage(() => syncStorage),
      partialize: ({ token, user, me, meAt }) => ({ token, user, me, meAt }),
      skipHydration: Platform.OS === 'web',
    },
  ),
);

export const getSession = () => useSession.getState();
