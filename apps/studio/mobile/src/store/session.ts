import * as Crypto from 'expo-crypto';
import { create } from 'zustand';

import { ApiError, api, bindAuth } from '@/src/api/client';
import type { AuthResponse, Balance, Me } from '@/src/api/contract';
import { cache, secure } from '@/src/lib/storage';

const TOKEN_KEY = 'proofreel.token';
const DEVICE_KEY = 'proofreel.deviceId';

type SessionState = {
  booted: boolean;
  token: string | null;
  me: Me | null;
  /** True when the last server call could not connect; the UI shows cached data greyed. */
  offline: boolean;
  /** Renders still running, for the Create tab pill and the "ready" toast (GEN-01, GEN-02). */
  running: Record<string, { prompt: string; startedAt: number }>;
};

export const useSession = create<SessionState>(() => ({ booted: false, token: null, me: cache.get<Me>('me'), offline: false, running: {} }));

let booting: Promise<void> | null = null;
let reauthing = false;

bindAuth(
  () => useSession.getState().token,
  () => {
    // The token stopped working (signed out elsewhere, account deleted): start a fresh session.
    if (reauthing) return;
    reauthing = true;
    void (async () => {
      await secure.remove(TOKEN_KEY);
      useSession.setState({ token: null });
      booting = null;
      await bootSession().catch(() => {});
      reauthing = false;
    })();
  },
  // Any request tells us whether the server is reachable; buttons then read "You're offline".
  (online) => {
    if (useSession.getState().offline === online) useSession.setState({ offline: !online });
  },
);

export async function deviceId(): Promise<string> {
  let id = await secure.get(DEVICE_KEY);
  if (!id) {
    id = `dev-${Crypto.randomUUID()}`;
    await secure.set(DEVICE_KEY, id);
  }
  return id;
}

const tz = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return 'UTC';
  }
};

/** ACT-01: an anonymous account is created in the background on first launch. */
export function bootSession(): Promise<void> {
  if (!booting) {
    booting = (async () => {
      let token = await secure.get(TOKEN_KEY);
      if (!token) {
        try {
          const res = await api.anonymous({ deviceId: await deviceId(), tz: tz() });
          token = res.token;
          await secure.set(TOKEN_KEY, token);
        } catch (e) {
          useSession.setState({ booted: true, offline: e instanceof ApiError && (e.code === 'offline' || e.code === 'timeout') });
          booting = null;
          return;
        }
      }
      useSession.setState({ token });
      await refreshMe();
      useSession.setState({ booted: true });
      void reconcileRunning();
    })();
  }
  return booting;
}

export async function refreshMe(): Promise<Me | null> {
  try {
    const me = await api.me();
    cache.set('me', me);
    useSession.setState({ me, offline: false });
    return me;
  } catch (e) {
    if (e instanceof ApiError && (e.code === 'offline' || e.code === 'timeout')) useSession.setState({ offline: true });
    return useSession.getState().me;
  }
}

/** Updates the balance from a response that carries one (render, miss) without a round trip. */
export function applyBalance(balance: Balance) {
  const me = useSession.getState().me;
  if (me) {
    const next = { ...me, balance };
    cache.set('me', next);
    useSession.setState({ me: next });
  }
}

/** ACT-05: after Apple, Google or email sign-in (the server merged or upgraded the account). */
export async function applyAuth(res: AuthResponse): Promise<Me | null> {
  await secure.set(TOKEN_KEY, res.token);
  useSession.setState({ token: res.token });
  cache.clear(['library', 'ledger']);
  const me = await refreshMe();
  void reconcileRunning();
  return me;
}

/** Sign out: clips stay on the server; this phone gets a fresh anonymous state. */
export async function signOut(): Promise<void> {
  await secure.remove(TOKEN_KEY);
  cache.clear(['me', 'library', 'ledger']);
  useSession.setState({ token: null, me: null, running: {} });
  booting = null;
  await bootSession();
}

export function trackRender(id: string, prompt: string) {
  useSession.setState((s) => ({ running: { ...s.running, [id]: { prompt, startedAt: Date.now() } } }));
}

export function untrackRender(id: string) {
  useSession.setState((s) => {
    const { [id]: _gone, ...rest } = s.running;
    return { running: rest };
  });
}

/** On launch and on foreground: anything still rendering on the server is tracked again. */
export async function reconcileRunning() {
  try {
    const page = await api.library({ filter: 'video' });
    const running: SessionState['running'] = {};
    for (const it of page.items) if (it.status === 'rendering') running[it.id] = { prompt: it.prompt, startedAt: Date.parse(it.createdAt) };
    useSession.setState({ running });
  } catch {
    // keep what we have
  }
}

export const getAnonymousToken = () => (useSession.getState().me?.signedIn ? undefined : (useSession.getState().token ?? undefined));
