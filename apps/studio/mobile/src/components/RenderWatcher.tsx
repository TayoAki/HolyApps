import { router, usePathname } from 'expo-router';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

import { api } from '@/src/api/client';
import { refreshMe, untrackRender, useSession } from '@/src/store/session';
import { toast } from '@/src/ui';

/**
 * GEN-01 / GEN-02: while the app is open, polls running renders every 3 s. When one finishes
 * and the user is somewhere else, a toast with **View** opens the result. Failures say the
 * seconds came back. The server keeps going if the app closes; launch reconciles.
 */
export function RenderWatcher() {
  const running = useSession((s) => s.running);
  const path = usePathname();
  const pathRef = useRef(path);
  pathRef.current = path;
  const ids = Object.keys(running);

  useEffect(() => {
    if (!ids.length) return;
    let stop = false;
    const tick = async () => {
      if (AppState.currentState !== 'active') return;
      for (const id of ids) {
        try {
          const s = await api.renderStatus(id);
          if (stop) return;
          if (['ready', 'failed', 'refunded', 'cancelled'].includes(s.status)) {
            untrackRender(id);
            void refreshMe();
            if (pathRef.current === `/render/${id}`) continue;
            if (s.status === 'ready') toast('Your clip is ready', { label: 'View', onPress: () => router.push(`/render/${id}`) });
            else if (s.status === 'failed') toast(`A clip didn't come out. ${s.refund?.seconds ?? 0} seconds returned.`, { label: 'View', onPress: () => router.push(`/render/${id}`) });
          }
        } catch {
          // offline or gone: try again next tick
        }
      }
    };
    const t = setInterval(tick, 3000);
    void tick();
    return () => {
      stop = true;
      clearInterval(t);
    };
  }, [ids.join(',')]);

  return null;
}
