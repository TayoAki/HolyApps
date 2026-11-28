import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { useCallback, useEffect, useRef, useState } from 'react';
import { create } from 'zustand';

/**
 * User data lives in kept.db (local-first; the server never stores notes).
 * Schema changes: add a new entry to MIGRATIONS. Never edit an old one.
 */
const MIGRATIONS: string[] = [
  /* 1 */ `
  CREATE TABLE notes (
    id TEXT PRIMARY KEY NOT NULL,
    title TEXT NOT NULL,
    source TEXT NOT NULL,
    source_url TEXT,
    audio_uri TEXT,
    duration_ms INTEGER,
    preacher TEXT,
    church TEXT,
    series TEXT,
    folder_id TEXT,
    recorded_at INTEGER NOT NULL,
    status TEXT NOT NULL,
    stage TEXT,
    progress REAL,
    eta_seconds INTEGER,
    job_id TEXT,
    error_code TEXT,
    error TEXT,
    pinned INTEGER NOT NULL DEFAULT 0,
    title_suggestion TEXT,
    title_edited INTEGER NOT NULL DEFAULT 0,
    big_idea TEXT,
    context TEXT,
    my_notes TEXT,
    reflection TEXT,
    deleted_at INTEGER,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX notes_recorded ON notes(recorded_at DESC);
  CREATE TABLE transcript_segments (
    note_id TEXT NOT NULL, idx INTEGER NOT NULL, start_ms INTEGER NOT NULL, end_ms INTEGER NOT NULL, text TEXT NOT NULL,
    PRIMARY KEY (note_id, idx)
  );
  CREATE TABLE marks (
    id TEXT PRIMARY KEY NOT NULL, note_id TEXT NOT NULL, t_ms INTEGER NOT NULL, kind TEXT NOT NULL, text TEXT, created_at INTEGER NOT NULL
  );
  CREATE INDEX marks_note ON marks(note_id, t_ms);
  CREATE TABLE note_sections (
    note_id TEXT NOT NULL, kind TEXT NOT NULL, body TEXT NOT NULL, edited INTEGER NOT NULL DEFAULT 0, updated_at INTEGER NOT NULL,
    PRIMARY KEY (note_id, kind)
  );
  CREATE TABLE scripture_refs (
    id TEXT PRIMARY KEY NOT NULL, owner_type TEXT NOT NULL, owner_id TEXT NOT NULL, position INTEGER NOT NULL DEFAULT 0,
    book INTEGER NOT NULL, chapter INTEGER NOT NULL, verse_start INTEGER NOT NULL, verse_end INTEGER NOT NULL,
    note TEXT, t_ms INTEGER, origin TEXT NOT NULL
  );
  CREATE INDEX refs_owner ON scripture_refs(owner_type, owner_id, position);
  CREATE TABLE cards (
    id TEXT PRIMARY KEY NOT NULL, note_id TEXT, type TEXT NOT NULL, front TEXT NOT NULL, back TEXT NOT NULL,
    ref_book INTEGER, ref_chapter INTEGER, ref_vs INTEGER, ref_ve INTEGER, source_ms INTEGER,
    due_at INTEGER NOT NULL, interval_days REAL NOT NULL DEFAULT 0, ease REAL NOT NULL DEFAULT 2.5,
    reps INTEGER NOT NULL DEFAULT 0, lapses INTEGER NOT NULL DEFAULT 0, last_reviewed_at INTEGER,
    suspended INTEGER NOT NULL DEFAULT 0, created_at INTEGER NOT NULL
  );
  CREATE INDEX cards_due ON cards(due_at);
  CREATE INDEX cards_note ON cards(note_id);
  CREATE TABLE reviews (id TEXT PRIMARY KEY NOT NULL, card_id TEXT NOT NULL, grade TEXT NOT NULL, reviewed_at INTEGER NOT NULL);
  CREATE TABLE quiz_questions (
    id TEXT PRIMARY KEY NOT NULL, note_id TEXT NOT NULL, position INTEGER NOT NULL, question TEXT NOT NULL,
    choices TEXT NOT NULL, answer_index INTEGER NOT NULL, explanation TEXT NOT NULL, source_ms INTEGER
  );
  CREATE TABLE week_plan (
    note_id TEXT NOT NULL, day INTEGER NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL,
    ref_book INTEGER, ref_chapter INTEGER, ref_vs INTEGER, ref_ve INTEGER, question TEXT,
    completed_at INTEGER, answer TEXT,
    PRIMARY KEY (note_id, day)
  );
  CREATE TABLE studies (
    id TEXT PRIMARY KEY NOT NULL, book INTEGER NOT NULL, chapter INTEGER NOT NULL, verse_start INTEGER NOT NULL, verse_end INTEGER NOT NULL,
    title TEXT NOT NULL, body TEXT NOT NULL, reflection TEXT, created_at INTEGER NOT NULL
  );
  CREATE TABLE chats (id TEXT PRIMARY KEY NOT NULL, scope TEXT NOT NULL, scope_id TEXT, title TEXT NOT NULL, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
  CREATE TABLE messages (id TEXT PRIMARY KEY NOT NULL, chat_id TEXT NOT NULL, role TEXT NOT NULL, body TEXT NOT NULL, verses TEXT, follow_ups TEXT, created_at INTEGER NOT NULL);
  CREATE INDEX messages_chat ON messages(chat_id, created_at);
  CREATE TABLE highlights (verse_id INTEGER PRIMARY KEY NOT NULL, color TEXT NOT NULL, note TEXT, created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL);
  CREATE TABLE devotional_days (
    date TEXT PRIMARY KEY NOT NULL, book INTEGER NOT NULL, chapter INTEGER NOT NULL, verse_start INTEGER NOT NULL, verse_end INTEGER NOT NULL,
    teaching_title TEXT, teaching TEXT, prayer TEXT, question TEXT, reflection TEXT, completed_at INTEGER
  );
  CREATE TABLE activity (date TEXT NOT NULL, kind TEXT NOT NULL, count INTEGER NOT NULL DEFAULT 1, PRIMARY KEY (date, kind));
  CREATE TABLE prayers (
    id TEXT PRIMARY KEY NOT NULL, title TEXT NOT NULL, note TEXT, person TEXT, category TEXT,
    prayed_count INTEGER NOT NULL DEFAULT 0, last_prayed_at INTEGER, answered_at INTEGER, answer_note TEXT, created_at INTEGER NOT NULL
  );
  CREATE TABLE folders (id TEXT PRIMARY KEY NOT NULL, name TEXT NOT NULL, created_at INTEGER NOT NULL);
  CREATE TABLE memorized (verse_key TEXT PRIMARY KEY NOT NULL, book INTEGER NOT NULL, chapter INTEGER NOT NULL, verse_start INTEGER NOT NULL, verse_end INTEGER NOT NULL, completed_at INTEGER NOT NULL);
  CREATE VIRTUAL TABLE notes_fts USING fts5(note_id UNINDEXED, kind UNINDEXED, t_ms UNINDEXED, text, tokenize='porter unicode61');
  `,
];

let dbPromise: Promise<SQLiteDatabase> | null = null;

/* ------------------------------------------------------- full-text search */

let fts5: boolean | null = null;

/**
 * FTS5 ships in the iOS and Android builds (expo-sqlite `enableFTS`). The web preview's
 * WebAssembly SQLite lacks it; there FTS tables become plain tables searched with LIKE.
 */
export async function probeFts5(db: SQLiteDatabase): Promise<boolean> {
  if (fts5 === null) {
    try {
      await db.execAsync('CREATE VIRTUAL TABLE temp.fts5_probe USING fts5(x); DROP TABLE temp.fts5_probe;');
      fts5 = true;
    } catch (e) {
      // Only a missing module means "no FTS5"; anything else should surface in the migration.
      fts5 = !/no such module/i.test(String(e));
    }
  }
  return fts5;
}

export const hasFts5 = () => fts5 !== false;

/** Plain-table stand-in for each FTS5 table in a migration: same columns, no options. */
function withoutFts5(sql: string): string {
  return sql.replace(/CREATE VIRTUAL TABLE (\w+) USING fts5\(([\s\S]*?)\);/g, (_m, name: string, cols: string) => {
    const columns = cols
      .split(',')
      .map((c) => c.trim())
      .filter((c) => c && !c.includes('='))
      .map((c) => c.replace(/\s+UNINDEXED$/i, ''));
    return `CREATE TABLE ${name} (${columns.join(', ')});`;
  });
}

/** Snippet with \u0001…\u0002 around matches, like FTS5's snippet(), for the LIKE fallback. */
export function likeSnippet(text: string, words: string[], radius = 70): string {
  const lower = text.toLowerCase();
  const first = Math.min(...words.map((w) => lower.indexOf(w)).filter((i) => i >= 0), Number.MAX_SAFE_INTEGER);
  const at = first === Number.MAX_SAFE_INTEGER ? 0 : first;
  const start = Math.max(0, at - radius);
  const end = Math.min(text.length, at + radius);
  let out = text.slice(start, end);
  for (const w of words) {
    if (!w) continue;
    out = out.replace(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi'), (m) => `\u0001${m}\u0002`);
  }
  return `${start > 0 ? '…' : ''}${out}${end < text.length ? '…' : ''}`;
}

/* ------------------------------------------------------------ migrations */

async function openAndMigrate(): Promise<SQLiteDatabase> {
  const db = await openDatabaseAsync('kept.db');
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  const fts = await probeFts5(db);
  const row = await db.getFirstAsync<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  if (current > MIGRATIONS.length) throw new Error('Database schema is newer than this app supports');
  if (current < MIGRATIONS.length) {
    await db.withTransactionAsync(async () => {
      for (let v = current; v < MIGRATIONS.length; v++) {
        await db.execAsync(fts ? MIGRATIONS[v] : withoutFts5(MIGRATIONS[v]));
      }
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

/* ------------------------------------------------------ change tracking */

type Topic = 'notes' | 'cards' | 'bible' | 'today' | 'chats' | 'prayers' | 'studies';

const useVersions = create<{ v: Record<Topic, number>; bump: (...t: Topic[]) => void }>((set) => ({
  v: { notes: 0, cards: 0, bible: 0, today: 0, chats: 0, prayers: 0, studies: 0 },
  bump: (...topics) =>
    set((s) => {
      const v = { ...s.v };
      for (const t of topics) v[t] += 1;
      return { v };
    }),
}));

/** Call after writes so screens that read those topics refresh. */
export const invalidate = (...topics: Topic[]) => useVersions.getState().bump(...topics);

/**
 * Minimal reactive query: re-runs when deps change or any listed topic is invalidated.
 * Keeps the previous data while reloading so screens don't flash.
 */
export function useQuery<T>(
  fn: (db: SQLiteDatabase) => Promise<T>,
  deps: unknown[],
  topics: Topic[] = ['notes'],
): { data: T | undefined; loading: boolean; error: Error | null; reload: () => void } {
  const versionKey = useVersions((s) => topics.map((t) => s.v[t]).join('.'));
  const [state, setState] = useState<{ data: T | undefined; loading: boolean; error: Error | null }>({
    data: undefined,
    loading: true,
    error: null,
  });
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
