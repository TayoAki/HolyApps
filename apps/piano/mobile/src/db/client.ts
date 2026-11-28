import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';
import { create } from 'zustand';

/**
 * Local-first data (spec "Data model"): songs with their song model and fixes, practice
 * sessions and loops live in keyleaf.db. Schema changes: append to MIGRATIONS, never edit one.
 */
const MIGRATIONS: string[] = [
  /* 1 */ `
  CREATE TABLE songs (
    id TEXT PRIMARY KEY NOT NULL,
    server_id TEXT,
    source TEXT NOT NULL,
    classic_id TEXT,
    title TEXT NOT NULL,
    artist TEXT NOT NULL DEFAULT '',
    duration_ms INTEGER,
    part_start_ms INTEGER,
    part_end_ms INTEGER,
    status TEXT NOT NULL,
    progress REAL NOT NULL DEFAULT 0,
    estimate_sec INTEGER,
    error_code TEXT,
    error_message TEXT,
    unlock TEXT NOT NULL,
    current_level INTEGER NOT NULL DEFAULT 1,
    transpose INTEGER,
    audio_uri TEXT,
    file_name TEXT,
    model_json TEXT,
    edits_json TEXT NOT NULL DEFAULT '[]',
    best_json TEXT NOT NULL DEFAULT '{}',
    mastered_level INTEGER NOT NULL DEFAULT 0,
    loop_json TEXT,
    meta_json TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    last_practiced_at INTEGER,
    deleted_at INTEGER
  );
  CREATE INDEX songs_updated ON songs(updated_at DESC);
  CREATE TABLE sessions (
    id TEXT PRIMARY KEY NOT NULL,
    song_id TEXT NOT NULL,
    level INTEGER NOT NULL,
    mode TEXT NOT NULL,
    input TEXT NOT NULL,
    hands TEXT NOT NULL,
    tempo_pct INTEGER NOT NULL,
    from_measure INTEGER NOT NULL,
    to_measure INTEGER NOT NULL,
    started_at INTEGER NOT NULL,
    seconds REAL NOT NULL,
    stars INTEGER NOT NULL,
    accuracy REAL NOT NULL,
    notes_expected INTEGER NOT NULL,
    notes_hit INTEGER NOT NULL,
    bars_json TEXT NOT NULL,
    tip TEXT
  );
  CREATE INDEX sessions_song ON sessions(song_id, started_at DESC);
  CREATE INDEX sessions_time ON sessions(started_at);
  `,
];

let dbPromise: Promise<SQLiteDatabase> | null = null;

async function openAndMigrate(): Promise<SQLiteDatabase> {
  const db = await openDatabaseAsync('keyleaf.db');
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

/** Bumped after every write so screens re-read. */
export const useDbVersion = create<{ v: number; bump: () => void }>((set) => ({ v: 0, bump: () => set((s) => ({ v: s.v + 1 })) }));
export const bump = () => useDbVersion.getState().bump();
