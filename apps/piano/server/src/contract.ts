/**
 * Keyleaf API contract. This file is copied exactly to server/src/contract.ts; change both.
 * Auth: every /v1 route except POST /v1/auth/anonymous and the RevenueCat webhook takes
 * "Authorization: Bearer <token>". Errors are always ApiError.
 */

export type ErrorCode =
  | 'bad_request'
  | 'unauthorized'
  | 'not_found'
  | 'quota_exceeded'
  | 'needs_purchase'
  | 'not_subscribed'
  | 'too_long'
  | 'too_short'
  | 'unsupported'
  | 'rate_limited'
  | 'audio_disabled'
  | 'busy'
  | 'server_error';

export type ApiError = { error: { code: ErrorCode; message: string } };

export type HealthResponse = { ok: true; version: string; audioArrange: boolean; backend: string | null };

/* --------------------------------------------------------------- auth */

export type AuthAnonymousRequest = { deviceId: string; revenuecatAppUserId?: string };
export type AuthResponse = { userId: string; token: string; freeSongAvailable: boolean };

/* -------------------------------------------------------------- songs */

export type SongKind = 'audio' | 'recording' | 'midi' | 'musicxml';
export type UnlockKind = 'free' | 'plus' | 'purchase';
export type SongStatus = 'queued' | 'decoding' | 'listening' | 'beat' | 'melody' | 'chords' | 'levels' | 'ready' | 'failed';
export type SongFailure = 'no_music' | 'too_noisy' | 'bad_file' | 'internal';

/** Multipart fields of POST /v1/songs (the file part is named "file"). All values are strings. */
export type CreateSongFields = {
  kind: SongKind;
  startMs?: string;
  endMs?: string;
  title?: string;
  artist?: string;
  /** Must be "true": the user ticked "This is for my own practice" (ADD-05). */
  personalUseConfirmed: 'true';
  unlock: UnlockKind;
  /** From POST /v1/purchases/song-unlock, when unlock = "purchase". */
  unlockToken?: string;
  /** MIDI: index of the melody track. MusicXML: index of the part. */
  melodyTrack?: string;
  part?: string;
  pushToken?: string;
};

export type CreateSongResponse = { songId: string; status: SongStatus; estimateSec: number };

export type SongMeta = {
  title: string;
  artist: string;
  durationSec: number;
  tempoBpm: number;
  timeSig: string;
  key: string;
  confidence: number;
  sourceKind: SongKind;
};

export type LevelFile = { level: 1 | 2 | 3 | 4; musicxmlUrl: string; midiUrl: string; difficulty: number; measures: number };

export type SongStatusResponse = {
  songId: string;
  status: SongStatus;
  progress: number;
  estimateSec: number;
  /** Position in the queue when queued (1 = next). */
  queuePosition?: number;
  error?: { code: SongFailure; message: string };
  meta?: SongMeta;
  /** Canonical song model (JSON), relative to the API base URL. */
  model?: { url: string };
  levels?: LevelFile[];
  unlock: UnlockKind;
  /** When the uploaded audio is (or was) deleted from the server, ISO 8601. */
  audioDeleteAt?: string;
  /** A failed song never uses the free song or a purchase. */
  consumedUnlock: boolean;
  createdAt: string;
  updatedAt: string;
};

export type SongListResponse = { songs: { songId: string; title: string; status: SongStatus; updatedAt: string }[] };

export type DeleteSongResponse = { deleted: true };

export type ReportIssue = 'wrong_notes' | 'wrong_rhythm' | 'wrong_chords' | 'too_hard' | 'too_easy' | 'other';
export type ReportRequest = { level: 1 | 2 | 3 | 4; issue: ReportIssue; measure?: number; note?: string };
export type OkResponse = { ok: true };

/* ---------------------------------------------------------- purchases */

export type SongUnlockRequest = { transactionId: string; productId: 'keyleaf_one_song' };
export type SongUnlockResponse = { unlockToken: string; remainingUnlocks: number };

export type MeResponse = {
  plan: 'free' | 'plus';
  freeSongAvailable: boolean;
  freeSongUsedOn?: { songId: string; title: string };
  monthlySongs: { used: number; limit: number; resetsAt: string };
  unlocksAvailable: number;
  audioArrange: boolean;
};

/* -------------------------------------------------------------- coach */

export type CoachNext = 'loop' | 'slower' | 'level_up' | 'next_section' | 'other_hand';
export type BarStat = { measure: number; expected: number; hit: number; waitsOver2s: number; wrong: number; meanLateMs: number };
export type CoachTipRequest = {
  songId: string;
  level: 1 | 2 | 3 | 4;
  mode: 'wait' | 'play';
  input: 'mic' | 'midi' | 'touch' | 'tap';
  hands: 'right' | 'left' | 'both';
  tempoPct: number;
  minutes: number;
  bars: BarStat[];
};
export type CoachTipResponse = { tip: string; focus: { from: number; to: number }; next: CoachNext; source: 'model' | 'template' };

/* -------------------------------------------------------------- titles */

export type TitleCleanRequest = { fileName: string; tags?: { title?: string; artist?: string } };
export type TitleCleanResponse = { title: string; artist: string; source: 'tags' | 'rules' | 'model' };

/* ------------------------------------------------------------- support */

export type SupportRequest = {
  message: string;
  email?: string;
  diagnostics: { appVersion: string; device: string; plan: string; songId?: string; input?: string; level?: number; measure?: number };
  attachmentBase64?: string;
};
export type SupportResponse = { ticketId: string; expectedReplyHours: number };
