import { Directory, File, Paths } from 'expo-file-system';
import { AppState } from 'react-native';

import { api, ApiError, friendlyError } from '@/src/api/client';
import type { JobStatus, SermonAnalysis } from '@/src/api/contract';
import { passageText, validateRef } from '@/src/bible/db';
import { formatRef } from '@/src/bible/reference';
import { createNote, getNote, listMarks, listNotes, saveAnalysis, saveTranscript, updateNote } from '@/src/db/repo';
import { getPushToken } from '@/src/services/notifications';
import { useEntitlement } from '@/src/services/purchases';
import { getSettings } from '@/src/store/settings';
import { toast } from '@/src/ui';

export type GenerateBlock = 'needs_consent' | 'needs_premium' | 'no_audio';

const pollers = new Set<string>();

function recordingsDir() {
  const dir = new Directory(Paths.document, 'recordings');
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

/** Checks entitlement and the one-time AI consent before any audio leaves the phone. */
export function canGenerate(): GenerateBlock | null {
  if (!useEntitlement.getState().premium) return 'needs_premium';
  if (!getSettings().aiConsent) return 'needs_consent';
  return null;
}

/** Upload a saved recording or imported file and start processing (CAP-07). */
export async function generateNotes(noteId: string): Promise<GenerateBlock | null> {
  const block = canGenerate();
  if (block) return block;
  const note = await getNote(noteId);
  if (!note?.audio_uri) return 'no_audio';
  await updateNote(noteId, { status: 'uploading', stage: 'queued', progress: 0, error: null, error_code: null });
  try {
    const marks = await listMarks(noteId);
    const pushToken = await getPushToken();
    const res = await api.createAudioJob(
      note.audio_uri,
      {
        translation: getSettings().translation,
        title: note.title_edited ? note.title : undefined,
        preacher: note.preacher ?? undefined,
        marks: marks.length ? JSON.stringify(marks.map((m) => ({ tMs: m.t_ms, kind: m.kind, text: m.text ?? undefined }))) : undefined,
        pushToken: pushToken ?? undefined,
        noteTitle: note.title,
      },
      (f) => updateNote(noteId, { progress: Math.min(0.15, f * 0.15) }),
    );
    await updateNote(noteId, { status: 'processing', job_id: res.jobId, stage: res.status.stage, progress: Math.max(0.15, res.status.progress) });
    pollJob(noteId, res.jobId);
  } catch (e) {
    const offline = e instanceof ApiError && (e.code === 'offline' || e.code === 'timeout');
    await updateNote(noteId, {
      status: offline ? 'saved' : 'failed',
      error_code: e instanceof ApiError ? e.code : 'server_error',
      error: offline ? 'queued_offline' : friendlyError(e, { recording: true }),
    });
    if (offline) toast("You're offline. Notes will generate when you're back online.");
  }
  return null;
}

/** Copy a picked audio/video file into the app's storage and create a note for it (CAP-06). */
export async function importAudioFile(uri: string, name: string, durationMs?: number | null): Promise<string> {
  const src = new File(uri);
  const ext = (name.split('.').pop() || 'm4a').toLowerCase();
  const dest = new File(recordingsDir(), `import-${Date.now()}.${ext}`);
  await src.copy(dest);
  const title = name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || 'Imported sermon';
  return createNote({ source: 'file', title, status: 'saved', audioUri: dest.uri, durationMs: durationMs ?? null, church: getSettings().defaultChurch ?? null });
}

/** Paste-a-link import (CAP-05). */
export async function importLink(url: string, trim?: { startMs?: number; endMs?: number }): Promise<{ noteId?: string; block?: GenerateBlock; error?: string }> {
  const block = canGenerate();
  if (block) return { block };
  const noteId = await createNote({ source: 'link', title: 'Imported sermon', status: 'processing', sourceUrl: url, church: getSettings().defaultChurch ?? null });
  try {
    const pushToken = await getPushToken();
    const res = await api.createLinkJob({ url, ...trim, translation: getSettings().translation, pushToken: pushToken ?? undefined, noteTitle: 'Your sermon' });
    await updateNote(noteId, { job_id: res.jobId, stage: res.status.stage, progress: res.status.progress });
    pollJob(noteId, res.jobId);
    return { noteId };
  } catch (e) {
    const { purgeNote } = await import('@/src/db/repo');
    await purgeNote(noteId);
    return { error: friendlyError(e) };
  }
}

/** Typed notes → structured note via AI (CAP-11). */
export async function tidyTypedNote(noteId: string): Promise<GenerateBlock | null> {
  const block = canGenerate();
  if (block) return block;
  const note = await getNote(noteId);
  if (!note?.my_notes?.trim()) return null;
  await updateNote(noteId, { status: 'processing', stage: 'writing_notes', progress: 0.5 });
  try {
    const { result } = await api.tidyNotes({ text: note.my_notes, translation: getSettings().translation });
    await persistResult(noteId, result, note.recorded_at);
  } catch (e) {
    await updateNote(noteId, { status: 'failed', error: friendlyError(e), error_code: e instanceof ApiError ? e.code : 'server_error' });
  }
  return null;
}

async function cleanAnalysis(a: SermonAnalysis): Promise<SermonAnalysis> {
  // Defence in depth: the server validates references, but the app's Bible is the source of truth.
  const scripture = [];
  for (const s of a.scripture) {
    const ref = await validateRef(s.ref);
    if (ref) scripture.push({ ...s, ref });
  }
  const flashcards = [];
  for (const c of a.flashcards) {
    if (c.type === 'scripture' && c.ref) {
      const ref = await validateRef(c.ref);
      if (!ref) continue;
      // Card backs show the real verse text from the bundled Bible, never model text.
      const text = await passageText(ref);
      flashcards.push({ ...c, ref, front: c.front || formatRef(ref), back: text });
    } else {
      flashcards.push(c);
    }
  }
  const weekPlan = [];
  for (const d of a.weekPlan) weekPlan.push({ ...d, ref: d.ref ? ((await validateRef(d.ref)) ?? undefined) : undefined });
  return { ...a, scripture, flashcards, weekPlan };
}

async function persistResult(noteId: string, result: SermonAnalysis, recordedAt: number) {
  const cleaned = await cleanAnalysis(result);
  await saveAnalysis(noteId, cleaned, { recordedAt });
  getSettings().set({ checklist: { ...getSettings().checklist, firstNote: true } });
}

function applyStatus(noteId: string, s: JobStatus) {
  return updateNote(noteId, {
    stage: s.stage,
    progress: Math.max(0.15, s.progress),
    eta_seconds: s.etaSeconds ?? null,
    duration_ms: s.durationMs ?? undefined,
  });
}

export function pollJob(noteId: string, jobId: string) {
  if (pollers.has(noteId)) return;
  pollers.add(noteId);
  let delay = 2500;
  let savedTranscript = false;
  const tick = async () => {
    if (AppState.currentState !== 'active') {
      // Resume when the app comes back (see resumeJobs).
      pollers.delete(noteId);
      return;
    }
    try {
      const s = await api.jobStatus(jobId);
      await applyStatus(noteId, s);
      if (s.transcript && !savedTranscript) {
        await saveTranscript(noteId, s.transcript);
        savedTranscript = true;
      }
      if (s.stage === 'done' && s.result) {
        const note = await getNote(noteId);
        await persistResult(noteId, s.result, note?.recorded_at ?? Date.now());
        pollers.delete(noteId);
        toast(`Notes ready: ${s.result.title}`);
        return;
      }
      if (s.stage === 'failed') {
        await updateNote(noteId, { status: 'failed', error_code: s.error?.code ?? 'server_error', error: s.error?.message ?? 'Processing failed.' });
        pollers.delete(noteId);
        return;
      }
      delay = Math.min(10_000, delay * 1.25);
    } catch (e) {
      if (e instanceof ApiError && e.code === 'not_found') {
        // Server restarted or the job expired: re-upload from the copy on the phone.
        pollers.delete(noteId);
        await updateNote(noteId, { status: 'saved', job_id: null, error: 'retry' });
        generateNotes(noteId).catch(() => {});
        return;
      }
      delay = Math.min(30_000, delay * 2);
    }
    setTimeout(tick, delay);
  };
  setTimeout(tick, 1200);
}

/** On launch and when the app returns to the foreground. */
export async function resumeJobs() {
  const notes = await listNotes();
  for (const n of notes) {
    if (n.status === 'processing' && n.job_id) pollJob(n.id, n.job_id);
    else if (n.status === 'uploading') generateNotes(n.id).catch(() => {});
    else if (n.status === 'saved' && n.error === 'queued_offline') generateNotes(n.id).catch(() => {});
  }
}

export async function retryNote(noteId: string) {
  const note = await getNote(noteId);
  if (!note) return null;
  if (note.source === 'typed') return tidyTypedNote(noteId);
  if (note.source === 'link' && note.source_url && !note.audio_uri) {
    const { purgeNote } = await import('@/src/db/repo');
    const r = await importLink(note.source_url);
    if (r.noteId) await purgeNote(noteId);
    return r.block ?? null;
  }
  return generateNotes(noteId);
}

/** Saves the bundled sample sermon so new users see a finished note instantly (ACT-09). */
export async function createSampleNote(): Promise<string> {
  const existing = (await listNotes()).find((n) => n.source === 'sample');
  if (existing) return existing.id;
  const { SAMPLE } = await import('@/src/data/sample');
  const recordedAt = Date.now() - 2 * 86_400_000;
  const id = await createNote({
    source: 'sample',
    title: SAMPLE.analysis.title,
    status: 'processing',
    recordedAt,
    preacher: SAMPLE.preacher,
    church: SAMPLE.church,
    durationMs: SAMPLE.durationMs,
  });
  await saveTranscript(id, SAMPLE.transcript);
  await persistResult(id, SAMPLE.analysis, recordedAt);
  return id;
}
