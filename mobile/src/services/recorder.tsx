import {
  type AudioRecorder,
  getRecordingPermissionsAsync,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
} from 'expo-audio';
import { File, Paths } from 'expo-file-system';
import * as Haptics from 'expo-haptics';
import { type ReactNode, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { create } from 'zustand';

import { addMark, createNote, getNote, listNotes, updateNote } from '@/src/db/repo';
import { formatDate } from '@/src/lib/util';
import { notifyNow } from '@/src/services/notifications';
import { getSettings } from '@/src/store/settings';

/**
 * Sermon preset: mono AAC in an ADTS stream (.aac). Unlike .m4a, an ADTS file stays readable
 * up to the last frame if the app is killed mid-sermon, which makes crash recovery possible.
 * ~64 kbps ≈ 29 MB per hour.
 */
export const SERMON_OPTIONS: RecordingOptions = {
  extension: '.aac',
  sampleRate: 44100,
  numberOfChannels: 1,
  bitRate: 64000,
  isMeteringEnabled: true,
  directory: 'document',
  android: { extension: '.aac', outputFormat: 'aac_adts', audioEncoder: 'aac', sampleRate: 44100 },
  ios: { outputFormat: 'aac ', audioQuality: 96, linearPCMBitDepth: 16, linearPCMIsBigEndian: false, linearPCMIsFloat: false },
  web: { mimeType: 'audio/webm', bitsPerSecond: 64000 },
};

const BYTES_PER_MS = 64000 / 8 / 1000;
const MIN_FREE_BYTES = 200 * 1024 * 1024;

export type RecorderStatus = 'idle' | 'starting' | 'recording' | 'paused' | 'stopping';

type RecState = {
  status: RecorderStatus;
  noteId: string | null;
  elapsedMs: number;
  /** dBFS, roughly -160 (silence) to 0. */
  level: number;
  quietSince: number | null;
  interrupted: boolean;
  markCount: number;
  lastMark: { tMs: number; at: number } | null;
};

export const useRecording = create<RecState>(() => ({
  status: 'idle',
  noteId: null,
  elapsedMs: 0,
  level: -160,
  quietSince: null,
  interrupted: false,
  markCount: 0,
  lastMark: null,
}));

export type StartResult = { ok: true; noteId: string } | { ok: false; reason: 'permission' | 'storage' | 'busy' | 'error'; message: string };

type Actions = {
  start: () => Promise<StartResult>;
  pause: () => void;
  resume: () => void;
  stop: () => Promise<string | null>;
  discard: () => Promise<void>;
  mark: (kind?: string, text?: string | null) => Promise<void>;
};

const actionsRef: { current: Actions | null } = { current: null };

/** Use from anywhere (screens, notification handlers). */
export const recorder = {
  start: () => actionsRef.current?.start() ?? Promise.resolve<StartResult>({ ok: false, reason: 'error', message: 'Recorder not ready' }),
  pause: () => actionsRef.current?.pause(),
  resume: () => actionsRef.current?.resume(),
  stop: () => actionsRef.current?.stop() ?? Promise.resolve(null),
  discard: () => actionsRef.current?.discard() ?? Promise.resolve(),
  mark: (kind?: string, text?: string | null) => actionsRef.current?.mark(kind, text) ?? Promise.resolve(),
  currentMs: () => useRecording.getState().elapsedMs,
};

export async function micPermission(): Promise<'granted' | 'denied' | 'undetermined'> {
  const p = await getRecordingPermissionsAsync();
  if (p.granted) return 'granted';
  return p.canAskAgain ? 'undetermined' : 'denied';
}

export const defaultSermonTitle = (ts = Date.now()) => `Sermon · ${formatDate(ts)}`;

async function enterRecordingMode() {
  await setAudioModeAsync({
    allowsRecording: true,
    playsInSilentMode: true,
    shouldPlayInBackground: true,
    allowsBackgroundRecording: true,
    interruptionMode: 'doNotMix',
    shouldRouteThroughEarpiece: false,
  });
}

async function leaveRecordingMode() {
  await setAudioModeAsync({ allowsRecording: false, allowsBackgroundRecording: false, playsInSilentMode: true, shouldPlayInBackground: true, interruptionMode: 'mixWithOthers' }).catch(() => {});
}

export function RecorderProvider({ children }: { children: ReactNode }) {
  const rec: AudioRecorder = useAudioRecorder(SERMON_OPTIONS);
  const state = useAudioRecorderState(rec, 250);
  const wantRecording = useRef(false);

  // Mirror native state into the store at ~4 Hz.
  useEffect(() => {
    const s = useRecording.getState();
    if (s.status === 'idle') return;
    const level = state.metering ?? -160;
    const quiet = level < -50;
    useRecording.setState({
      elapsedMs: state.durationMillis,
      level,
      quietSince: quiet ? (s.quietSince ?? Date.now()) : null,
    });
    // The system stopped us (phone call, Siri, another app took the mic).
    if (wantRecording.current && s.status === 'recording' && !state.isRecording && state.durationMillis > 0) {
      wantRecording.current = false;
      useRecording.setState({ status: 'paused', interrupted: true });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
      if (AppState.currentState !== 'active') {
        notifyNow('Recording paused', 'Something interrupted your recording. Tap to resume. What you recorded so far is safe.', { url: '/record' }).catch(() => {});
      }
    }
  }, [state.durationMillis, state.metering, state.isRecording]);

  useEffect(() => {
    actionsRef.current = {
      async start() {
        const cur = useRecording.getState();
        if (cur.status !== 'idle') return { ok: false, reason: 'busy', message: 'A recording is already running.' };
        let perm = await micPermission();
        if (perm === 'undetermined') perm = (await requestRecordingPermissionsAsync()).granted ? 'granted' : 'denied';
        if (perm !== 'granted') return { ok: false, reason: 'permission', message: 'Microphone access is off.' };
        try {
          if (Paths.availableDiskSpace < MIN_FREE_BYTES) {
            return { ok: false, reason: 'storage', message: 'Your phone is almost out of space. Free up at least 200 MB to record a full sermon.' };
          }
        } catch {
          // ignore when unavailable
        }
        useRecording.setState({ status: 'starting', elapsedMs: 0, interrupted: false, markCount: 0, lastMark: null, quietSince: null });
        try {
          const s = getSettings();
          const startedAt = Date.now();
          const noteId = await createNote({
            source: 'recording',
            title: defaultSermonTitle(startedAt),
            status: 'recording',
            recordedAt: startedAt,
            church: s.defaultChurch ?? null,
            preacher: s.lastPreacher ?? null,
            series: s.lastSeries ?? null,
          });
          await enterRecordingMode();
          await rec.prepareToRecordAsync({ ...SERMON_OPTIONS, fileName: `sermon-${noteId}` });
          await updateNote(noteId, { audio_uri: rec.uri });
          rec.record();
          wantRecording.current = true;
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
          useRecording.setState({ status: 'recording', noteId });
          return { ok: true, noteId };
        } catch (e) {
          useRecording.setState({ status: 'idle', noteId: null });
          await leaveRecordingMode();
          return { ok: false, reason: 'error', message: (e as Error).message || 'Could not start recording.' };
        }
      },
      pause() {
        if (useRecording.getState().status !== 'recording') return;
        wantRecording.current = false;
        rec.pause();
        Haptics.selectionAsync().catch(() => {});
        useRecording.setState({ status: 'paused' });
      },
      resume() {
        if (useRecording.getState().status !== 'paused') return;
        enterRecordingMode()
          .then(() => {
            rec.record();
            wantRecording.current = true;
            Haptics.selectionAsync().catch(() => {});
            useRecording.setState({ status: 'recording', interrupted: false });
          })
          .catch(() => {});
      },
      async stop() {
        const { noteId, status, elapsedMs } = useRecording.getState();
        if (!noteId || status === 'idle' || status === 'stopping') return null;
        useRecording.setState({ status: 'stopping' });
        wantRecording.current = false;
        try {
          await rec.stop();
        } catch {
          // Already stopped by the system; the file is still there.
        }
        await updateNote(noteId, { status: 'saved', audio_uri: rec.uri ?? undefined, duration_ms: elapsedMs });
        await leaveRecordingMode();
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        useRecording.setState({ status: 'idle', noteId: null, elapsedMs: 0, interrupted: false });
        return noteId;
      },
      async discard() {
        const { noteId } = useRecording.getState();
        wantRecording.current = false;
        try {
          await rec.stop();
        } catch {
          // ignore
        }
        if (noteId) {
          const n = await getNote(noteId);
          if (n?.audio_uri) {
            try {
              new File(n.audio_uri).delete();
            } catch {
              // ignore
            }
          }
          const { purgeNote } = await import('@/src/db/repo');
          await purgeNote(noteId);
        }
        await leaveRecordingMode();
        useRecording.setState({ status: 'idle', noteId: null, elapsedMs: 0 });
      },
      async mark(kind = 'moment', text = null) {
        const { noteId, elapsedMs, status } = useRecording.getState();
        if (!noteId || status === 'idle') return;
        await addMark(noteId, elapsedMs, kind, text);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        useRecording.setState((s) => ({ markCount: s.markCount + 1, lastMark: { tMs: elapsedMs, at: Date.now() } }));
      },
    };
    return () => {
      actionsRef.current = null;
    };
  }, [rec]);

  return <>{children}</>;
}

/**
 * Crash recovery (CAP-03): notes still marked "recording" when the app launches were
 * interrupted by a crash or force-quit. Keep any audio we have and mark them saved.
 */
export async function recoverOrphanedRecordings(): Promise<{ noteId: string; durationMs: number }[]> {
  if (useRecording.getState().status !== 'idle') return [];
  const notes = await listNotes();
  const recovered: { noteId: string; durationMs: number }[] = [];
  for (const n of notes.filter((x) => x.status === 'recording')) {
    let size = 0;
    try {
      if (n.audio_uri) {
        const f = new File(n.audio_uri);
        size = f.exists ? (f.size ?? 0) : 0;
      }
    } catch {
      size = 0;
    }
    if (size > 16_000) {
      const durationMs = Math.round(size / BYTES_PER_MS);
      await updateNote(n.id, { status: 'saved', duration_ms: durationMs, error: 'recovered' });
      recovered.push({ noteId: n.id, durationMs });
    } else {
      await updateNote(n.id, { status: 'failed', error_code: 'no_audio', error: 'The recording was interrupted before any audio was saved.' });
    }
  }
  return recovered;
}
