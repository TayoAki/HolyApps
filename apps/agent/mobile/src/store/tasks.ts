import Storage from 'expo-sqlite/kv-store';
import { create } from 'zustand';

import { api } from '@/src/api/client';
import type { Task, TaskEvent, TaskSummary } from '@/src/api/contract';
import { applyEvent } from '@/src/lib/live';

/**
 * Tasks as last synced: the Home list and each task screen, cached in SQLite (expo-sqlite
 * kv-store) so they render offline (TASK-01, RUN-02). The server is the one source of truth.
 */
type TasksState = {
  list: TaskSummary[];
  listAt: number | null;
  listLoaded: boolean;
  details: Record<string, Task>;
  lastEventIds: Record<string, number>;
  refreshList: () => Promise<void>;
  loadTask: (id: string) => Promise<Task | null>;
  setTask: (task: Task) => void;
  applyLive: (id: string, eventId: number | null, e: TaskEvent) => void;
  remove: (id: string) => void;
  hydrate: () => Promise<void>;
  clear: () => void;
};

const LIST_KEY = 'offload.cache.tasks';
const taskKey = (id: string) => `offload.cache.task.${id}`;

const save = (key: string, value: unknown) => {
  Storage.setItem(key, JSON.stringify(value)).catch(() => {});
};

export const useTasks = create<TasksState>((set, get) => ({
  list: [],
  listAt: null,
  listLoaded: false,
  details: {},
  lastEventIds: {},

  async hydrate() {
    try {
      const raw = await Storage.getItem(LIST_KEY);
      if (raw && !get().listLoaded) {
        const { list, at } = JSON.parse(raw) as { list: TaskSummary[]; at: number };
        set({ list, listAt: at });
      }
    } catch {
      /* no cache yet */
    }
  },

  async refreshList() {
    const res = await api.tasks();
    const at = Date.now();
    set({ list: res.items, listAt: at, listLoaded: true });
    save(LIST_KEY, { list: res.items, at });
  },

  async loadTask(id) {
    try {
      const { task } = await api.task(id);
      get().setTask(task);
      return task;
    } catch (e) {
      const cached = get().details[id];
      if (cached) return cached;
      try {
        const raw = await Storage.getItem(taskKey(id));
        if (raw) {
          const task = JSON.parse(raw) as Task;
          set((s) => ({ details: { ...s.details, [id]: task } }));
          return task;
        }
      } catch {
        /* nothing cached */
      }
      throw e;
    }
  },

  setTask(task) {
    set((s) => ({ details: { ...s.details, [task.id]: task }, list: s.list.map((x) => (x.id === task.id ? { ...x, status: task.status, headline: task.headline, favourite: task.favourite, title: task.title } : x)) }));
    save(taskKey(task.id), task);
  },

  applyLive(id, eventId, e) {
    const cur = get().details[id];
    if (!cur) return;
    if (eventId && eventId <= (get().lastEventIds[id] ?? 0)) return;
    const next = applyEvent(cur, e);
    set((s) => ({
      details: { ...s.details, [id]: next },
      lastEventIds: eventId ? { ...s.lastEventIds, [id]: eventId } : s.lastEventIds,
      list: s.list.map((x) => (x.id === id ? { ...x, status: next.status } : x)),
    }));
    if (e.type !== 'heartbeat') save(taskKey(id), next);
  },

  remove(id) {
    set((s) => {
      const { [id]: _gone, ...details } = s.details;
      return { details, list: s.list.filter((x) => x.id !== id) };
    });
    Storage.removeItem(taskKey(id)).catch(() => {});
  },

  clear() {
    set({ list: [], listAt: null, listLoaded: false, details: {}, lastEventIds: {} });
    Storage.removeItem(LIST_KEY).catch(() => {});
  },
}));
