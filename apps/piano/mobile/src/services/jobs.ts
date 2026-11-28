import { AppState } from 'react-native';
import { create } from 'zustand';

import { api, ApiError, friendlyError } from '@/src/api/client';
import type { CreateSongFields, SongKind, SongStatus, UnlockKind } from '@/src/api/contract';
import type { UploadSource } from '@/src/api/upload';
import type { SongModel } from '@/src/arranger';
import { getSong, listSongs, updateSong, type Song } from '@/src/db/songs';
import { audioSource } from '@/src/services/localAudio';
import { getSettings } from '@/src/store/settings';

/** Upload progress lives in memory (no DB write per percent). */
export const useUploads = create<{ progress: Record<string, number>; set: (id: string, f: number | null) => void }>((set) => ({
  progress: {},
  set: (id, f) =>
    set((s) => {
      const next = { ...s.progress };
      if (f === null) delete next[id];
      else next[id] = f;
      return { progress: next };
    }),
}));

const ACTIVE: SongStatus[] = ['queued', 'decoding', 'listening', 'beat', 'melody', 'chords', 'levels'];
export const isArranging = (s: Song) => ACTIVE.includes(s.status as SongStatus) || s.status === 'waiting';

const kindOf = (s: Song): SongKind => (s.source === 'recording' ? 'recording' : s.source === 'midi' ? 'midi' : s.source === 'musicxml' ? 'musicxml' : 'audio');

/** Starts (or restarts) the upload of a song whose file is kept on the device (ADD-06). */
export async function uploadSong(id: string, opts: { source?: UploadSource; unlockToken?: string; melodyTrack?: number; part?: number } = {}) {
  const song = await getSong(id);
  if (!song) return;
  const source = opts.source ?? (await audioSource(song.audioUri, song.fileName ?? 'song.m4a'));
  if (!source) {
    await updateSong(id, { status: 'failed', errorCode: 'internal', errorMessage: 'The file is no longer on this device. Add the song again.' });
    return;
  }
  const fields: CreateSongFields = {
    kind: kindOf(song),
    personalUseConfirmed: 'true',
    unlock: song.unlock as UnlockKind,
    title: song.title,
    ...(song.artist ? { artist: song.artist } : {}),
    ...(song.partStartMs !== null ? { startMs: String(song.partStartMs) } : {}),
    ...(song.partEndMs !== null ? { endMs: String(song.partEndMs) } : {}),
    ...(opts.unlockToken ? { unlockToken: opts.unlockToken } : {}),
    ...(opts.melodyTrack !== undefined ? { melodyTrack: String(opts.melodyTrack) } : {}),
    ...(opts.part !== undefined ? { part: String(opts.part) } : {}),
  };
  const local = song.status === 'local';
  if (!local) await updateSong(id, { status: 'queued', progress: 0, errorCode: null, errorMessage: null });
  useUploads.getState().set(id, 0);
  try {
    const res = await api.createSong(source, fields, (f) => useUploads.getState().set(id, f));
    await updateSong(id, local ? { serverId: res.songId } : { serverId: res.songId, status: res.status, estimateSec: res.estimateSec });
    if (!local) void poll();
  } catch (e) {
    if (e instanceof ApiError && (e.code === ('offline' as never) || e.code === 'timeout')) {
      // ADD-06: waits in "Waiting for connection" and uploads when back online.
      if (!local) await updateSong(id, { status: 'waiting' });
    } else if (!local) {
      await updateSong(id, { status: 'failed', errorCode: e instanceof ApiError ? e.code : 'internal', errorMessage: friendlyError(e) });
    }
    throw e;
  } finally {
    useUploads.getState().set(id, null);
  }
}

let polling = false;

/** Polls every second while any song is arranging and the app is open. */
export async function poll() {
  if (polling) return;
  polling = true;
  try {
    for (;;) {
      if (AppState.currentState === 'background') break;
      const songs = (await listSongs()).filter((s) => s.serverId && ACTIVE.includes(s.status as SongStatus));
      if (!songs.length) break;
      for (const s of songs) await refresh(s).catch(() => undefined);
      await new Promise((r) => setTimeout(r, 1000));
    }
  } finally {
    polling = false;
  }
}

async function refresh(s: Song) {
  const st = await api.song(s.serverId!);
  if (st.status === 'ready' && st.model) {
    const model = JSON.parse(await api.fileText(st.model.url)) as SongModel;
    await updateSong(s.id, {
      status: 'ready',
      progress: 1,
      model,
      meta: st.meta ? { key: st.meta.key, tempoBpm: st.meta.tempoBpm, timeSig: st.meta.timeSig, confidence: st.meta.confidence } : null,
      currentLevel: getSettings().level,
    });
    if (s.unlock === 'free') void api.me().then((me) => getSettings().set({ lastMe: me })).catch(() => undefined);
  } else if (st.status === 'failed') {
    await updateSong(s.id, { status: 'failed', progress: 1, errorCode: st.error?.code ?? 'internal', errorMessage: st.error?.message ?? null });
  } else if (st.status !== s.status || Math.abs(st.progress - s.progress) > 0.01) {
    await updateSong(s.id, { status: st.status, progress: st.progress, estimateSec: st.estimateSec });
  }
}

/** On launch and when the app returns: resume polling and retry uploads waiting for a connection. */
export async function resumeJobs() {
  const songs = await listSongs();
  for (const s of songs) {
    if (s.status === 'waiting') void uploadSong(s.id).catch(() => undefined);
  }
  void poll();
}

export async function retrySong(s: Song) {
  if (s.serverId) {
    try {
      await api.retrySong(s.serverId);
      await updateSong(s.id, { status: 'queued', progress: 0, errorCode: null, errorMessage: null });
      void poll();
      return;
    } catch {
      /* fall back to a fresh upload */
    }
  }
  await uploadSong(s.id);
}
