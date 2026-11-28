import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { SongKind, SongStatus, UnlockKind } from '../contract.js';

/**
 * Persistence behind one interface. SqliteStore (node:sqlite) runs locally and on a single
 * Railway instance with a volume; a PostgresStore implementing the same methods (same tables,
 * see schema below) is what to add for several instances. Every method is async so either fits.
 */

export type UserRow = { id: string; deviceId: string; revenuecatId: string | null; freeSongId: string | null; plusUntil: number | null; createdAt: number };

export type SongRow = {
  id: string;
  userId: string;
  kind: SongKind;
  title: string;
  artist: string;
  status: SongStatus;
  progress: number;
  errorCode: string | null;
  errorMessage: string | null;
  unlock: UnlockKind;
  unlockToken: string | null;
  consumed: boolean;
  startMs: number | null;
  endMs: number | null;
  durationSec: number | null;
  audioKey: string | null;
  audioHash: string | null;
  audioDeleteAt: number | null;
  metaJson: string | null;
  levelsJson: string | null;
  modelKey: string | null;
  estimateSec: number;
  melodyTrack: number | null;
  part: number | null;
  pushToken: string | null;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
};

export type NewSong = Pick<SongRow, 'id' | 'userId' | 'kind' | 'title' | 'artist' | 'unlock' | 'unlockToken' | 'startMs' | 'endMs' | 'audioKey' | 'estimateSec' | 'melodyTrack' | 'part' | 'pushToken'>;

export interface Store {
  findOrCreateUser(input: { id: string; deviceId: string; revenuecatId?: string }): Promise<{ user: UserRow; created: boolean }>;
  getUser(id: string): Promise<UserRow | null>;
  setFreeSong(userId: string, songId: string): Promise<boolean>;
  setPlusUntil(revenuecatId: string, until: number | null): Promise<void>;

  createSong(s: NewSong, now: number): Promise<SongRow>;
  getSong(id: string): Promise<SongRow | null>;
  updateSong(id: string, patch: Partial<Omit<SongRow, 'id' | 'userId' | 'createdAt'>>, now: number): Promise<void>;
  listSongs(userId: string, since?: number): Promise<SongRow[]>;
  activeFreeSong(userId: string): Promise<SongRow | null>;
  countPlusSongsSince(userId: string, since: number): Promise<number>;
  songsWithExpiredAudio(now: number): Promise<SongRow[]>;
  unfinishedSongs(): Promise<SongRow[]>;

  addUnlock(u: { token: string; userId: string; transactionId: string; productId: string }, now: number): Promise<{ token: string; created: boolean; userId: string }>;
  availableUnlocks(userId: string): Promise<number>;
  reserveUnlock(token: string, userId: string, songId: string): Promise<boolean>;
  releaseUnlock(songId: string): Promise<void>;

  addReport(r: { id: string; userId: string; songId: string; level: number; issue: string; measure: number | null; note: string | null }, now: number): Promise<void>;
  addTicket(t: { id: string; userId: string; message: string; email: string | null; diagnosticsJson: string; attachmentKey: string | null }, now: number): Promise<void>;
  countTickets(userId: string): Promise<number>;

  addSpend(day: string, feature: string, usd: number): Promise<void>;
  spendOn(day: string): Promise<number>;
  getCoachCache(hash: string): Promise<string | null>;
  putCoachCache(hash: string, json: string, now: number): Promise<void>;

  close(): void;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY, device_id TEXT NOT NULL UNIQUE, revenuecat_id TEXT, free_song_id TEXT,
  plus_until INTEGER, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS users_rc ON users(revenuecat_id);
CREATE TABLE IF NOT EXISTS songs (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, artist TEXT NOT NULL,
  status TEXT NOT NULL, progress REAL NOT NULL DEFAULT 0, error_code TEXT, error_message TEXT,
  unlock TEXT NOT NULL, unlock_token TEXT, consumed INTEGER NOT NULL DEFAULT 0,
  start_ms INTEGER, end_ms INTEGER, duration_sec REAL, audio_key TEXT, audio_hash TEXT, audio_delete_at INTEGER,
  meta_json TEXT, levels_json TEXT, model_key TEXT, estimate_sec REAL NOT NULL DEFAULT 30,
  melody_track INTEGER, part INTEGER, push_token TEXT,
  created_at INTEGER NOT NULL, updated_at INTEGER NOT NULL, deleted_at INTEGER
);
CREATE INDEX IF NOT EXISTS songs_user ON songs(user_id, updated_at);
CREATE TABLE IF NOT EXISTS unlocks (
  token TEXT PRIMARY KEY, user_id TEXT NOT NULL, transaction_id TEXT NOT NULL UNIQUE, product_id TEXT NOT NULL,
  song_id TEXT, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS reports (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, song_id TEXT NOT NULL, level INTEGER NOT NULL, issue TEXT NOT NULL,
  measure INTEGER, note TEXT, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS tickets (
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, message TEXT NOT NULL, email TEXT, diagnostics_json TEXT NOT NULL,
  attachment_key TEXT, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS model_spend (day TEXT NOT NULL, feature TEXT NOT NULL, usd REAL NOT NULL, calls INTEGER NOT NULL, PRIMARY KEY (day, feature));
CREATE TABLE IF NOT EXISTS coach_cache (hash TEXT PRIMARY KEY, json TEXT NOT NULL, created_at INTEGER NOT NULL);
`;

type Raw = Record<string, unknown>;
const toUser = (r: Raw): UserRow => ({
  id: String(r.id),
  deviceId: String(r.device_id),
  revenuecatId: (r.revenuecat_id as string | null) ?? null,
  freeSongId: (r.free_song_id as string | null) ?? null,
  plusUntil: (r.plus_until as number | null) ?? null,
  createdAt: Number(r.created_at),
});

const SONG_COLS: [keyof SongRow, string][] = [
  ['id', 'id'], ['userId', 'user_id'], ['kind', 'kind'], ['title', 'title'], ['artist', 'artist'], ['status', 'status'],
  ['progress', 'progress'], ['errorCode', 'error_code'], ['errorMessage', 'error_message'], ['unlock', 'unlock'],
  ['unlockToken', 'unlock_token'], ['consumed', 'consumed'], ['startMs', 'start_ms'], ['endMs', 'end_ms'],
  ['durationSec', 'duration_sec'], ['audioKey', 'audio_key'], ['audioHash', 'audio_hash'], ['audioDeleteAt', 'audio_delete_at'],
  ['metaJson', 'meta_json'], ['levelsJson', 'levels_json'], ['modelKey', 'model_key'], ['estimateSec', 'estimate_sec'],
  ['melodyTrack', 'melody_track'], ['part', 'part'], ['pushToken', 'push_token'], ['createdAt', 'created_at'],
  ['updatedAt', 'updated_at'], ['deletedAt', 'deleted_at'],
];
const toSong = (r: Raw): SongRow => {
  const o: Record<string, unknown> = {};
  for (const [k, col] of SONG_COLS) o[k] = r[col] ?? null;
  o.consumed = !!r.consumed;
  o.progress = Number(r.progress ?? 0);
  o.estimateSec = Number(r.estimate_sec ?? 0);
  return o as SongRow;
};
const colOf = new Map(SONG_COLS);

export class SqliteStore implements Store {
  private readonly db: DatabaseSync;

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 3000;');
    this.db.exec(SCHEMA);
  }

  async findOrCreateUser(input: { id: string; deviceId: string; revenuecatId?: string }) {
    // The same RevenueCat app user (or device) gets the same Keyleaf user, so reinstalling
    // doesn't mint a new free song.
    const byRc = input.revenuecatId ? (this.db.prepare('SELECT * FROM users WHERE revenuecat_id = ?').get(input.revenuecatId) as Raw | undefined) : undefined;
    const existing = byRc ?? (this.db.prepare('SELECT * FROM users WHERE device_id = ?').get(input.deviceId) as Raw | undefined);
    if (existing) {
      if (input.revenuecatId && !existing.revenuecat_id) this.db.prepare('UPDATE users SET revenuecat_id = ? WHERE id = ?').run(input.revenuecatId, String(existing.id));
      return { user: toUser({ ...existing, revenuecat_id: existing.revenuecat_id ?? input.revenuecatId ?? null }), created: false };
    }
    const now = Date.now();
    this.db.prepare('INSERT INTO users (id, device_id, revenuecat_id, created_at) VALUES (?, ?, ?, ?)').run(input.id, input.deviceId, input.revenuecatId ?? null, now);
    return { user: { id: input.id, deviceId: input.deviceId, revenuecatId: input.revenuecatId ?? null, freeSongId: null, plusUntil: null, createdAt: now }, created: true };
  }

  async getUser(id: string) {
    const r = this.db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Raw | undefined;
    return r ? toUser(r) : null;
  }

  async setFreeSong(userId: string, songId: string) {
    const res = this.db.prepare('UPDATE users SET free_song_id = ? WHERE id = ? AND free_song_id IS NULL').run(songId, userId);
    return Number(res.changes) > 0;
  }

  async setPlusUntil(revenuecatId: string, until: number | null) {
    this.db.prepare('UPDATE users SET plus_until = ? WHERE revenuecat_id = ?').run(until, revenuecatId);
  }

  async createSong(s: NewSong, now: number) {
    this.db
      .prepare(
        `INSERT INTO songs (id, user_id, kind, title, artist, status, progress, unlock, unlock_token, start_ms, end_ms, audio_key,
          estimate_sec, melody_track, part, push_token, created_at, updated_at) VALUES (?, ?, ?, ?, ?, 'queued', 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(s.id, s.userId, s.kind, s.title, s.artist, s.unlock, s.unlockToken, s.startMs, s.endMs, s.audioKey, s.estimateSec, s.melodyTrack, s.part, s.pushToken, now, now);
    return (await this.getSong(s.id))!;
  }

  async getSong(id: string) {
    const r = this.db.prepare('SELECT * FROM songs WHERE id = ?').get(id) as Raw | undefined;
    return r ? toSong(r) : null;
  }

  async updateSong(id: string, patch: Partial<Omit<SongRow, 'id' | 'userId' | 'createdAt'>>, now: number) {
    const sets: string[] = [];
    const vals: (string | number | null)[] = [];
    for (const [k, v] of Object.entries(patch)) {
      const col = colOf.get(k as keyof SongRow);
      if (!col) continue;
      sets.push(`${col} = ?`);
      vals.push(typeof v === 'boolean' ? (v ? 1 : 0) : (v as string | number | null));
    }
    sets.push('updated_at = ?');
    vals.push(now);
    this.db.prepare(`UPDATE songs SET ${sets.join(', ')} WHERE id = ?`).run(...vals, id);
  }

  async listSongs(userId: string, since?: number) {
    const rows = since !== undefined
      ? this.db.prepare('SELECT * FROM songs WHERE user_id = ? AND updated_at > ? ORDER BY updated_at DESC').all(userId, since)
      : this.db.prepare('SELECT * FROM songs WHERE user_id = ? AND deleted_at IS NULL ORDER BY updated_at DESC').all(userId);
    return (rows as Raw[]).map(toSong);
  }

  async activeFreeSong(userId: string) {
    const r = this.db
      .prepare("SELECT * FROM songs WHERE user_id = ? AND unlock = 'free' AND status NOT IN ('failed') AND deleted_at IS NULL ORDER BY created_at LIMIT 1")
      .get(userId) as Raw | undefined;
    return r ? toSong(r) : null;
  }

  async countPlusSongsSince(userId: string, since: number) {
    const r = this.db.prepare("SELECT COUNT(*) AS n FROM songs WHERE user_id = ? AND unlock = 'plus' AND status != 'failed' AND created_at >= ?").get(userId, since) as Raw;
    return Number(r.n);
  }

  async songsWithExpiredAudio(now: number) {
    return (this.db.prepare('SELECT * FROM songs WHERE audio_key IS NOT NULL AND audio_delete_at IS NOT NULL AND audio_delete_at <= ?').all(now) as Raw[]).map(toSong);
  }

  async unfinishedSongs() {
    return (this.db.prepare("SELECT * FROM songs WHERE status NOT IN ('ready', 'failed') AND deleted_at IS NULL ORDER BY created_at").all() as Raw[]).map(toSong);
  }

  async addUnlock(u: { token: string; userId: string; transactionId: string; productId: string }, now: number) {
    const existing = this.db.prepare('SELECT token, user_id FROM unlocks WHERE transaction_id = ?').get(u.transactionId) as Raw | undefined;
    if (existing) return { token: String(existing.token), created: false, userId: String(existing.user_id) };
    this.db.prepare('INSERT INTO unlocks (token, user_id, transaction_id, product_id, created_at) VALUES (?, ?, ?, ?, ?)').run(u.token, u.userId, u.transactionId, u.productId, now);
    return { token: u.token, created: true, userId: u.userId };
  }

  async availableUnlocks(userId: string) {
    const r = this.db.prepare('SELECT COUNT(*) AS n FROM unlocks WHERE user_id = ? AND song_id IS NULL').get(userId) as Raw;
    return Number(r.n);
  }

  async reserveUnlock(token: string, userId: string, songId: string) {
    const res = this.db.prepare('UPDATE unlocks SET song_id = ? WHERE token = ? AND user_id = ? AND song_id IS NULL').run(songId, token, userId);
    return Number(res.changes) > 0;
  }

  async releaseUnlock(songId: string) {
    this.db.prepare('UPDATE unlocks SET song_id = NULL WHERE song_id = ?').run(songId);
  }

  async addReport(r: { id: string; userId: string; songId: string; level: number; issue: string; measure: number | null; note: string | null }, now: number) {
    this.db.prepare('INSERT INTO reports (id, user_id, song_id, level, issue, measure, note, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(r.id, r.userId, r.songId, r.level, r.issue, r.measure, r.note, now);
  }

  async addTicket(t: { id: string; userId: string; message: string; email: string | null; diagnosticsJson: string; attachmentKey: string | null }, now: number) {
    this.db.prepare('INSERT INTO tickets (id, user_id, message, email, diagnostics_json, attachment_key, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(t.id, t.userId, t.message, t.email, t.diagnosticsJson, t.attachmentKey, now);
  }

  async countTickets(userId: string) {
    return Number((this.db.prepare('SELECT COUNT(*) AS n FROM tickets WHERE user_id = ?').get(userId) as Raw).n);
  }

  async addSpend(day: string, feature: string, usd: number) {
    this.db
      .prepare('INSERT INTO model_spend (day, feature, usd, calls) VALUES (?, ?, ?, 1) ON CONFLICT(day, feature) DO UPDATE SET usd = usd + excluded.usd, calls = calls + 1')
      .run(day, feature, usd);
  }

  async spendOn(day: string) {
    return Number((this.db.prepare('SELECT COALESCE(SUM(usd), 0) AS s FROM model_spend WHERE day = ?').get(day) as Raw).s);
  }

  async getCoachCache(hash: string) {
    const r = this.db.prepare('SELECT json FROM coach_cache WHERE hash = ?').get(hash) as Raw | undefined;
    return r ? String(r.json) : null;
  }

  async putCoachCache(hash: string, json: string, now: number) {
    this.db.prepare('INSERT OR REPLACE INTO coach_cache (hash, json, created_at) VALUES (?, ?, ?)').run(hash, json, now);
  }

  close() {
    this.db.close();
  }
}
