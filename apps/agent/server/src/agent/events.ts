import type { TaskEvent } from '../contract.js';
import type { Store } from '../db/store.js';

export type Listener = (id: number, event: TaskEvent) => void;

/**
 * Task events: persisted in `task_events` (so a client reconnecting with Last-Event-ID replays
 * what it missed) and fanned out to live SSE listeners in this process.
 * With several API instances, publish through Postgres LISTEN/NOTIFY or Redis pub/sub instead.
 */
export class EventBus {
  private readonly listeners = new Map<string, Set<Listener>>();

  constructor(private readonly store: Store) {}

  publish(taskId: string, event: TaskEvent): number {
    const id = event.type === 'heartbeat' ? 0 : this.store.insertEvent(taskId, event.type, event);
    for (const l of this.listeners.get(taskId) ?? []) {
      try {
        l(id, event);
      } catch {
        /* a broken listener must not break the run */
      }
    }
    return id;
  }

  subscribe(taskId: string, fn: Listener): () => void {
    const set = this.listeners.get(taskId) ?? new Set();
    set.add(fn);
    this.listeners.set(taskId, set);
    return () => {
      set.delete(fn);
      if (!set.size) this.listeners.delete(taskId);
    };
  }

  replay(taskId: string, afterId: number): { id: number; event: TaskEvent }[] {
    return this.store.eventsSince(taskId, afterId).map((r) => ({ id: r.id, event: JSON.parse(r.data_json) as TaskEvent }));
  }
}
