import { useEffect, useState } from 'react';

import type { SongStatus, UnlockKind } from '@/src/api/contract';
import { applyEdits, classicById, classicModel, type Edit, type Level, type SongModel } from '@/src/arranger';
import { bump, getDb, useDbVersion } from '@/src/db/client';
import { safeJson, uid } from '@/src/lib/util';

export type SongSource = 'file' | 'recording' | 'midi' | 'musicxml' | 'classic';
/** "local" = arranged on the device (MIDI, MusicXML, classics); "waiting" = waiting for a connection to upload. */
export type LocalStatus = SongStatus | 'local' | 'waiting';

export type LevelBest = { stars: number; score: number; sections?: Record<string, number> };

export type Song = {
  id: string;
  serverId: string | null;
  source: SongSource;
  classicId: string | null;
  title: string;
  artist: string;
  durationMs: number | null;
  partStartMs: number | null;
  partEndMs: number | null;
  status: LocalStatus;
  progress: number;
  estimateSec: number | null;
  errorCode: string | null;
  errorMessage: string | null;
  unlock: UnlockKind | 'classic';
  currentLevel: Level;
  transpose: number | null;
  audioUri: string | null;
  fileName: string | null;
  model: SongModel | null;
  edits: Edit[];
  best: Partial<Record<Level, LevelBest>>;
  masteredLevel: number;
  loop: { level: Level; from: number; to: number } | null;
  meta: { key?: string; tempoBpm?: number; timeSig?: string; confidence?: number } | null;
  createdAt: number;
  updatedAt: number;
  lastPracticedAt: number | null;
  deletedAt: number | null;
};

type Row = Record<string, unknown>;

function toSong(r: Row): Song {
  return {
    id: String(r.id),
    serverId: (r.server_id as string) ?? null,
    source: r.source as SongSource,
    classicId: (r.classic_id as string) ?? null,
    title: String(r.title),
    artist: String(r.artist ?? ''),
    durationMs: (r.duration_ms as number) ?? null,
    partStartMs: (r.part_start_ms as number) ?? null,
    partEndMs: (r.part_end_ms as number) ?? null,
    status: r.status as LocalStatus,
    progress: Number(r.progress ?? 0),
    estimateSec: (r.estimate_sec as number) ?? null,
    errorCode: (r.error_code as string) ?? null,
    errorMessage: (r.error_message as string) ?? null,
    unlock: r.unlock as Song['unlock'],
    currentLevel: (Number(r.current_level) || 1) as Level,
    transpose: r.transpose === null || r.transpose === undefined ? null : Number(r.transpose),
    audioUri: (r.audio_uri as string) ?? null,
    fileName: (r.file_name as string) ?? null,
    model: safeJson<SongModel | null>(r.model_json as string, null),
    edits: safeJson<Edit[]>(r.edits_json as string, []),
    best: safeJson(r.best_json as string, {}),
    masteredLevel: Number(r.mastered_level ?? 0),
    loop: safeJson(r.loop_json as string, null),
    meta: safeJson(r.meta_json as string, null),
    createdAt: Number(r.created_at),
    updatedAt: Number(r.updated_at),
    lastPracticedAt: (r.last_practiced_at as number) ?? null,
    deletedAt: (r.deleted_at as number) ?? null,
  };
}

const COLS: Record<string, string> = {
  serverId: 'server_id', source: 'source', classicId: 'classic_id', title: 'title', artist: 'artist', durationMs: 'duration_ms',
  partStartMs: 'part_start_ms', partEndMs: 'part_end_ms', status: 'status', progress: 'progress', estimateSec: 'estimate_sec',
  errorCode: 'error_code', errorMessage: 'error_message', unlock: 'unlock', currentLevel: 'current_level', transpose: 'transpose',
  audioUri: 'audio_uri', fileName: 'file_name', masteredLevel: 'mastered_level', lastPracticedAt: 'last_practiced_at', deletedAt: 'deleted_at',
};
const JSON_COLS: Record<string, string> = { model: 'model_json', edits: 'edits_json', best: 'best_json', loop: 'loop_json', meta: 'meta_json' };

export type NewSong = Pick<Song, 'source' | 'title' | 'artist' | 'status' | 'unlock'> & Partial<Omit<Song, 'id' | 'createdAt' | 'updatedAt'>> & { id?: string };

export async function createSong(s: NewSong): Promise<Song> {
  const db = await getDb();
  const id = s.id ?? uid();
  const now = Date.now();
  await db.runAsync(
    `INSERT INTO songs (id, source, title, artist, status, unlock, created_at, updated_at, current_level) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id, s.source, s.title, s.artist, s.status, s.unlock, now, now, s.currentLevel ?? 1,
  );
  const { id: _i, source: _s, title: _t, artist: _a, status: _st, unlock: _u, ...rest } = s;
  if (Object.keys(rest).length) await updateSong(id, rest, false);
  bump();
  return (await getSong(id))!;
}

export async function updateSong(id: string, patch: Partial<Omit<Song, 'id' | 'createdAt'>>, notify = true): Promise<void> {
  const db = await getDb();
  const sets: string[] = [];
  const vals: (string | number | null)[] = [];
  for (const [k, v] of Object.entries(patch)) {
    if (COLS[k]) {
      sets.push(`${COLS[k]} = ?`);
      vals.push(v === undefined ? null : (v as string | number | null));
    } else if (JSON_COLS[k]) {
      sets.push(`${JSON_COLS[k]} = ?`);
      vals.push(v === null || v === undefined ? null : JSON.stringify(v));
    }
  }
  if (!sets.length) return;
  sets.push('updated_at = ?');
  vals.push(Date.now());
  await db.runAsync(`UPDATE songs SET ${sets.join(', ')} WHERE id = ?`, ...vals, id);
  if (notify) bump();
}

export async function getSong(id: string): Promise<Song | null> {
  const db = await getDb();
  const r = await db.getFirstAsync<Row>('SELECT * FROM songs WHERE id = ?', id);
  return r ? toSong(r) : null;
}

export async function listSongs(opts: { includeClassics?: boolean; deleted?: boolean } = {}): Promise<Song[]> {
  const db = await getDb();
  const rows = await db.getAllAsync<Row>(
    `SELECT * FROM songs WHERE ${opts.deleted ? 'deleted_at IS NOT NULL' : 'deleted_at IS NULL'} ${opts.includeClassics ? '' : "AND source != 'classic'"} ORDER BY COALESCE(last_practiced_at, created_at) DESC`,
  );
  return rows.map(toSong);
}

/** LIB-04: deleted songs stay in "Recently deleted" for 30 days. */
export async function softDelete(id: string) {
  await updateSong(id, { deletedAt: Date.now() });
}
export async function restoreSong(id: string) {
  await updateSong(id, { deletedAt: null });
}
export async function purgeDeleted(olderThanMs = 30 * 86_400_000): Promise<Song[]> {
  const db = await getDb();
  const rows = (await db.getAllAsync<Row>('SELECT * FROM songs WHERE deleted_at IS NOT NULL AND deleted_at < ?', Date.now() - olderThanMs)).map(toSong);
  for (const s of rows) await db.runAsync('DELETE FROM songs WHERE id = ?', s.id);
  if (rows.length) bump();
  return rows;
}
export async function deleteForever(id: string) {
  const db = await getDb();
  await db.runAsync('DELETE FROM songs WHERE id = ?', id);
  await db.runAsync('DELETE FROM sessions WHERE song_id = ?', id);
  bump();
}
export async function deleteAllData() {
  const db = await getDb();
  await db.execAsync('DELETE FROM songs; DELETE FROM sessions;');
  bump();
}

/** A bundled classic as a song row (created the first time it's opened, so progress can be kept). */
export async function ensureClassic(classicId: string): Promise<Song> {
  const id = `classic:${classicId}`;
  const existing = await getSong(id);
  if (existing) {
    if (existing.deletedAt) await restoreSong(id);
    return existing;
  }
  const piece = classicById(classicId);
  if (!piece) throw new Error(`Unknown classic ${classicId}`);
  const model = classicModel(piece);
  return createSong({
    id,
    source: 'classic',
    classicId,
    title: piece.title,
    artist: piece.composer,
    status: 'local',
    unlock: 'classic',
    model,
    meta: { tempoBpm: piece.bpm, timeSig: `${piece.timeSig.beats}/${piece.timeSig.beatType}`, confidence: 1 },
  });
}

/** The song model with the user's fixes applied (SONG-05). */
export function effectiveModel(song: Song): SongModel | null {
  if (!song.model) return null;
  return song.edits.length ? applyEdits(song.model, song.edits) : song.model;
}

export function useSongs(opts: { includeClassics?: boolean; deleted?: boolean } = {}): Song[] | null {
  const v = useDbVersion((s) => s.v);
  const [songs, setSongs] = useState<Song[] | null>(null);
  const key = `${!!opts.includeClassics}:${!!opts.deleted}`;
  useEffect(() => {
    let live = true;
    listSongs(opts).then((s) => live && setSongs(s)).catch(() => live && setSongs([]));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v, key]);
  return songs;
}

export function useSong(id: string | undefined): Song | null | undefined {
  const v = useDbVersion((s) => s.v);
  const [song, setSong] = useState<Song | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    if (!id) {
      setSong(null);
      return;
    }
    getSong(id).then((s) => live && setSong(s)).catch(() => live && setSong(null));
    return () => {
      live = false;
    };
  }, [id, v]);
  return song;
}
