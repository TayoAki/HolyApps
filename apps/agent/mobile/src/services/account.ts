import { api } from '@/src/api/client';
import type { AuthResponse } from '@/src/api/contract';
import { currentLocale } from '@/src/i18n';
import { onSignedIn, onSignedOut } from '@/src/services/purchases';
import { getSession } from '@/src/store/session';
import { getSettings } from '@/src/store/settings';
import { useTasks } from '@/src/store/tasks';

let inflight: Promise<void> | null = null;

/** GET /v1/me into the session (credits pill, plan, limits). Never throws. */
export function refreshMe(): Promise<void> {
  if (!getSession().token) return Promise.resolve();
  inflight ??= api
    .me()
    .then((me) => {
      getSession().setMe(me);
      // The server is the source of truth for the work type and language once set.
      const s = getSettings();
      if (me.user.workType && !s.workType) s.set({ workType: me.user.workType });
    })
    .catch(() => {})
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

export async function completeSignIn(res: AuthResponse) {
  getSession().signIn(res.token, res.user);
  const s = getSettings();
  // A returning user skips onboarding; a new one answers ACT-03.
  if (!res.isNew && res.user.workType) s.set({ onboardingDone: true, workType: res.user.workType });
  await Promise.all([refreshMe(), onSignedIn(res.user.id)]);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
  api.patchMe({ locale: currentLocale(), ...(tz ? { timezone: tz } : {}) }).catch(() => {});
  return res;
}

export async function signOut() {
  await api.signOut().catch(() => {});
  getSession().signOut();
  useTasks.getState().clear();
  await onSignedOut();
}
