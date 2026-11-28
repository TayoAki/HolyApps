import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import EventSource from 'react-native-sse';

import { api } from '@/src/api/client';
import type { TaskEvent } from '@/src/api/contract';
import { isLive } from '@/src/lib/live';
import { getSession } from '@/src/store/session';
import { useTasks } from '@/src/store/tasks';
import { refreshMe } from '@/src/services/account';

type Ev = 'status' | 'step' | 'log' | 'question' | 'approval' | 'output' | 'cost' | 'done' | 'failed' | 'heartbeat';
const EVENTS: Ev[] = ['status', 'step', 'log', 'question', 'approval', 'output', 'cost', 'done', 'failed', 'heartbeat'];

/**
 * Live steps for an open task screen (RUN-02): Server-Sent Events with Last-Event-ID on
 * reconnect, plus a GET every 5 s while the screen is open in case the network drops events.
 * On done/failed it refetches the full task and the credits.
 */
export function useTaskLive(taskId: string | undefined) {
  const status = useTasks((s) => (taskId ? s.details[taskId]?.status : undefined));
  const live = status ? isLive(status) : false;
  const esRef = useRef<EventSource<Ev> | null>(null);

  useEffect(() => {
    if (!taskId || !live) return;
    let closed = false;
    let retry: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      if (closed) return;
      const token = getSession().token;
      const last = useTasks.getState().lastEventIds[taskId] ?? 0;
      const es = new EventSource<Ev>(`${api.streamUrl(taskId)}?access_token=${encodeURIComponent(token ?? '')}`, {
        headers: { ...api.authHeaders(), ...(last ? { 'Last-Event-ID': String(last) } : {}) },
        pollingInterval: 0,
        timeoutBeforeConnection: 0,
      });
      esRef.current = es;
      const onEvent = (ev: { data: string | null; lastEventId?: string | null }) => {
        if (!ev.data) return;
        try {
          const e = JSON.parse(ev.data) as TaskEvent;
          const id = ev.lastEventId ? Number(ev.lastEventId) : null;
          useTasks.getState().applyLive(taskId, id, e);
          if (e.type === 'done' || e.type === 'failed') {
            void useTasks.getState().loadTask(taskId).catch(() => {});
            void refreshMe();
            void useTasks.getState().refreshList().catch(() => {});
          }
          if (e.type === 'cost') void refreshMe();
        } catch {
          /* a malformed event is skipped */
        }
      };
      for (const name of EVENTS) es.addEventListener(name, onEvent as never);
      const reconnect = () => {
        es.removeAllEventListeners();
        es.close();
        if (closed) return;
        const st = useTasks.getState().details[taskId]?.status;
        if (st && !isLive(st)) return;
        retry = setTimeout(connect, 2000);
      };
      es.addEventListener('error', reconnect);
      es.addEventListener('close', reconnect);
    };
    connect();

    // Fallback poll (and catch-up after the app was in the background).
    const poll = setInterval(() => void useTasks.getState().loadTask(taskId).catch(() => {}), 5000);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void useTasks.getState().loadTask(taskId).catch(() => {});
    });
    return () => {
      closed = true;
      if (retry) clearTimeout(retry);
      clearInterval(poll);
      sub.remove();
      esRef.current?.removeAllEventListeners();
      esRef.current?.close();
    };
  }, [taskId, live]);
}
