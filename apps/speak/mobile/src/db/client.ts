import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { create } from 'zustand';

/**
 * User data lives in pausa.db on the phone: phrases, conversations (transcripts and recaps),
 * pocket cards, custom situations, activity days. The server never stores audio.
 * Schema changes: add a new entry to MIGRATIONS. Never edit an old one.
 */
const MIGRATIONS: string[] = [
  /* 1 */ `
  CREATE TABLE phrases (
    id TEXT PRIMARY KEY NOT NULL,
    en TEXT NOT NULL,
    native TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL,
    scenario_id TEXT,
    scenario_title TEXT,
    conversation_id TEXT,
    created_at INTEGER NOT NULL,
    review_due_at INTEGER NOT NULL,
    interval_days REAL NOT NULL DEFAULT 0,
    reps INTEGER NOT NULL DEFAULT 0,
    last_reviewed_at INTEGER
  );
  CREATE UNIQUE INDEX phrases_en ON phrases(lower(en));
  CREATE INDEX phrases_due ON phrases(review_due_at);
  CREATE TABLE conversations (
    id TEXT PRIMARY KEY NOT NULL,
    session_id TEXT,
    kind TEXT NOT NULL,
    scenario_id TEXT NOT NULL,
    scenario_json TEXT NOT NULL,
    started_at INTEGER NOT NULL,
    duration_sec REAL NOT NULL DEFAULT 0,
    spoken_sec REAL NOT NULL DEFAULT 0,
    learner_turns INTEGER NOT NULL DEFAULT 0,
    lifelines INTEGER NOT NULL DEFAULT 0,
    tasks_done INTEGER NOT NULL DEFAULT 0,
    tasks_total INTEGER NOT NULL DEFAULT 0,
    turns_json TEXT NOT NULL DEFAULT '[]',
    events_json TEXT NOT NULL DEFAULT '[]',
    recap_json TEXT,
    recap_status TEXT NOT NULL DEFAULT 'pending',
    ended_by TEXT NOT NULL DEFAULT 'user',
    cut_me_off INTEGER NOT NULL DEFAULT 0
  );
  CREATE INDEX conversations_started ON conversations(started_at DESC);
  CREATE TABLE pocket_cards (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    title_native TEXT NOT NULL DEFAULT '',
    lines_json TEXT NOT NULL,
    scenario_id TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE custom_scenarios (
    id TEXT PRIMARY KEY NOT NULL,
    scenario_json TEXT NOT NULL,
    when_date TEXT,
    created_at INTEGER NOT NULL
  );
  CREATE TABLE activity (
    day TEXT PRIMARY KEY NOT NULL,
    conversations INTEGER NOT NULL DEFAULT 0,
    reviews INTEGER NOT NULL DEFAULT 0,
    spoken_sec REAL NOT NULL DEFAULT 0
  );
  CREATE TABLE facts (id TEXT PRIMARY KEY NOT NULL, text TEXT NOT NULL, created_at INTEGER NOT NULL);
  `,
];

let dbPromise: Promise<SQLiteDatabase> | null = null;

async function openAndMigrate(): Promise<SQLiteDatabase> {
  const db = await openDatabaseAsync('pausa.db');
  await db.execAsync('PRAGMA journal_mode = WAL;');
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  if (current > MIGRATIONS.length) throw new Error('Database schema is newer than this app supports');
  if (current < MIGRATIONS.length) {
    await db.withTransactionAsync(async () => {
      for (let v = current; v < MIGRATIONS.length; v++) await db.execAsync(MIGRATIONS[v]!);
      await db.execAsync(`PRAGMA user_version = ${MIGRATIONS.length}`);
    });
  }
  return db;
}

export function getDb(): Promise<SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = openAndMigrate().catch((e) => {
      dbPromise = null;
      throw e;
    });
  }
  return dbPromise;
}

export type Topic = 'phrases' | 'conversations' | 'cards' | 'custom' | 'activity';

const useVersions = create<{ v: Record<Topic, number>; bump: (...t: Topic[]) => void }>((set) => ({
  v: { phrases: 0, conversations: 0, cards: 0, custom: 0, activity: 0 },
  bump: (...topics) =>
    set((s) => {
      const v = { ...s.v };
      for (const t of topics) v[t] += 1;
      return { v };
    }),
}));

/** Call after writes so screens that read those topics refresh. */
export const invalidate = (...topics: Topic[]) => useVersions.getState().bump(...topics);

/** Minimal reactive query: re-runs when deps change or a listed topic is invalidated. */
export function useQuery<T>(fn: (db: SQLiteDatabase) => Promise<T>, deps: unknown[], topics: Topic[]): { data: T | undefined; loading: boolean; error: Error | null; reload: () => void } {
  const versionKey = useVersions((s) => topics.map((t) => s.v[t]).join('.'));
  const [state, setState] = useState<{ data: T | undefined; loading: boolean; error: Error | null }>({ data: undefined, loading: true, error: null });
  const [tick, setTick] = useState(0);
  const fnRef = useRef(fn);
  fnRef.current = fn;
  useEffect(() => {
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    getDb()
      .then((db) => fnRef.current(db))
      .then((data) => alive && setState({ data, loading: false, error: null }))
      .catch((error: Error) => alive && setState((s) => ({ ...s, loading: false, error })));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versionKey, tick, ...deps]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { ...state, reload };
}
