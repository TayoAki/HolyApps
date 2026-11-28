import type { SQLiteDatabase } from 'expo-sqlite';

import type { FlashcardType, JobStage, ScriptureRef, SermonAnalysis, TranscriptSegment, WeekPlanKind } from '@/src/api/contract';
import { getDb, hasFts5, invalidate, likeSnippet } from '@/src/db/client';
import { isoDate, now, safeJson, uid } from '@/src/lib/util';
import { schedule, type Grade } from '@/src/study/srs';

/* ------------------------------------------------------------------ types */

export type NoteSource = 'recording' | 'file' | 'link' | 'typed' | 'sample';
export type NoteStatus = 'recording' | 'saved' | 'uploading' | 'processing' | 'ready' | 'failed';

export type Note = {
  id: string;
  title: string;
  source: NoteSource;
  source_url: string | null;
  audio_uri: string | null;
  duration_ms: number | null;
  preacher: string | null;
  church: string | null;
  series: string | null;
  folder_id: string | null;
  recorded_at: number;
  status: NoteStatus;
  stage: JobStage | null;
  progress: number | null;
  eta_seconds: number | null;
  job_id: string | null;
  error_code: string | null;
  error: string | null;
  pinned: number;
  title_suggestion: string | null;
  title_edited: number;
  big_idea: string | null;
  context: string | null;
  my_notes: string | null;
  reflection: string | null;
  deleted_at: number | null;
  created_at: number;
  updated_at: number;
};

export type Mark = { id: string; note_id: string; t_ms: number; kind: string; text: string | null; created_at: number };
export type RefRow = ScriptureRef & { id: string; owner_type: string; owner_id: string; position: number; note: string | null; t_ms: number | null; origin: string };
export type Card = {
  id: string;
  note_id: string | null;
  type: FlashcardType;
  front: string;
  back: string;
  ref_book: number | null;
  ref_chapter: number | null;
  ref_vs: number | null;
  ref_ve: number | null;
  source_ms: number | null;
  due_at: number;
  interval_days: number;
  ease: number;
  reps: number;
  lapses: number;
  last_reviewed_at: number | null;
  suspended: number;
  created_at: number;
};
export type QuizRow = { id: string; note_id: string; position: number; question: string; choices: string[]; answer_index: number; explanation: string; source_ms: number | null };
export type WeekDay = {
  note_id: string;
  day: number;
  kind: WeekPlanKind;
  title: string;
  body: string;
  ref: ScriptureRef | null;
  question: string | null;
  completed_at: number | null;
  answer: string | null;
};
export type SectionKind = 'key_points' | 'application' | 'questions' | 'prayer' | 'answers';

const NOTE_COLUMNS = new Set([
  'title', 'source_url', 'audio_uri', 'duration_ms', 'preacher', 'church', 'series', 'folder_id', 'recorded_at', 'status', 'stage',
  'progress', 'eta_seconds', 'job_id', 'error_code', 'error', 'pinned', 'title_suggestion', 'title_edited', 'big_idea', 'context',
  'my_notes', 'reflection', 'deleted_at',
]);

/* ------------------------------------------------------------------ notes */

export async function createNote(input: {
  source: NoteSource;
  title: string;
  status: NoteStatus;
  audioUri?: string | null;
  sourceUrl?: string | null;
  recordedAt?: number;
  preacher?: string | null;
  church?: string | null;
  series?: string | null;
  durationMs?: number | null;
  myNotes?: string | null;
}): Promise<string> {
  const db = await getDb();
  const id = uid();
  const t = now();
  await db.runAsync(
    `INSERT INTO notes (id, title, source, source_url, audio_uri, duration_ms, preacher, church, series, recorded_at, status, my_notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    id, input.title, input.source, input.sourceUrl ?? null, input.audioUri ?? null, input.durationMs ?? null, input.preacher ?? null,
    input.church ?? null, input.series ?? null, input.recordedAt ?? t, input.status, input.myNotes ?? null, t, t,
  );
  invalidate('notes', 'today');
  return id;
}

export async function updateNote(id: string, patch: Partial<Omit<Note, 'id' | 'source' | 'created_at' | 'updated_at'>>) {
  const keys = Object.keys(patch).filter((k) => NOTE_COLUMNS.has(k));
  if (!keys.length) return;
  const db = await getDb();
  const values = keys.map((k) => (patch as Record<string, unknown>)[k] as string | number | null);
  await db.runAsync(`UPDATE notes SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = ? WHERE id = ?`, ...values, now(), id);
  invalidate('notes', 'today');
}

export const getNote = async (id: string) => (await getDb()).getFirstAsync<Note>('SELECT * FROM notes WHERE id = ?', id);

export async function listNotes(opts: { folderId?: string | null; deleted?: boolean } = {}): Promise<Note[]> {
  const db = await getDb();
  const where = [opts.deleted ? 'deleted_at IS NOT NULL' : 'deleted_at IS NULL'];
  const params: (string | number)[] = [];
  if (opts.folderId) {
    where.push('folder_id = ?');
    params.push(opts.folderId);
  }
  return db.getAllAsync<Note>(`SELECT * FROM notes WHERE ${where.join(' AND ')} ORDER BY pinned DESC, recorded_at DESC`, ...params);
}

export async function softDeleteNote(id: string) {
  await updateNote(id, { deleted_at: now() });
  invalidate('cards');
}

export async function restoreNote(id: string) {
  await updateNote(id, { deleted_at: null });
  invalidate('cards');
}

/** Permanently removes a note and everything generated from it. */
export async function purgeNote(id: string) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    for (const sql of [
      'DELETE FROM transcript_segments WHERE note_id = ?',
      'DELETE FROM marks WHERE note_id = ?',
      'DELETE FROM note_sections WHERE note_id = ?',
      "DELETE FROM scripture_refs WHERE owner_type = 'note' AND owner_id = ?",
      'DELETE FROM reviews WHERE card_id IN (SELECT id FROM cards WHERE note_id = ?)',
      'DELETE FROM cards WHERE note_id = ?',
      'DELETE FROM quiz_questions WHERE note_id = ?',
      'DELETE FROM week_plan WHERE note_id = ?',
      'DELETE FROM notes_fts WHERE note_id = ?',
      'DELETE FROM notes WHERE id = ?',
    ]) {
      await db.runAsync(sql, id);
    }
  });
  invalidate('notes', 'cards', 'today');
}

export async function purgeOldDeleted(days = 30) {
  const db = await getDb();
  const rows = await db.getAllAsync<{ id: string }>('SELECT id FROM notes WHERE deleted_at IS NOT NULL AND deleted_at < ?', now() - days * 86_400_000);
  for (const r of rows) await purgeNote(r.id);
}

/* ------------------------------------------------------------- transcript */

export async function saveTranscript(noteId: string, segments: TranscriptSegment[]) {
  const db = await getDb();
  await db.withTransactionAsync(async () => {
    await db.runAsync('DELETE FROM transcript_segments WHERE note_id = ?', noteId);
    await db.runAsync("DELETE FROM notes_fts WHERE note_id = ? AND kind = 'transcript'", noteId);
    const ins = await db.prepareAsync('INSERT INTO transcript_segments (note_id, idx, start_ms, end_ms, text) VALUES (?, ?, ?, ?, ?)');
    const fts = await db.prepareAsync("INSERT INTO notes_fts (note_id, kind, t_ms, text) VALUES (?, 'transcript', ?, ?)");
    try {
      for (let i = 0; i < segments.length; i++) {
        const s = segments[i];
        await ins.executeAsync(noteId, i, Math.round(s.startMs), Math.round(s.endMs), s.text.trim());
        await fts.executeAsync(noteId, Math.round(s.startMs), s.text.trim());
      }
    } finally {
      await ins.finalizeAsync();
      await fts.finalizeAsync();
    }
  });
  invalidate('notes');
}

export const getTranscript = async (noteId: string) =>
  (await getDb()).getAllAsync<{ idx: number; start_ms: number; end_ms: number; text: string }>(
    'SELECT idx, start_ms, end_ms, text FROM transcript_segments WHERE note_id = ? ORDER BY idx',
    noteId,
  );

/* ------------------------------------------------------------------ marks */

export async function addMark(noteId: string, tMs: number, kind: string, text?: string | null) {
  const db = await getDb();
  const id = uid();
  await db.runAsync('INSERT INTO marks (id, note_id, t_ms, kind, text, created_at) VALUES (?, ?, ?, ?, ?, ?)', id, noteId, Math.round(tMs), kind, text ?? null, now());
  invalidate('notes');
  return id;
}

export const listMarks = async (noteId: string) =>
  (await getDb()).getAllAsync<Mark>('SELECT * FROM marks WHERE note_id = ? ORDER BY t_ms', noteId);

export async function updateMark(id: string, patch: { kind?: string; text?: string | null }) {
  const db = await getDb();
  if (patch.kind !== undefined) await db.runAsync('UPDATE marks SET kind = ? WHERE id = ?', patch.kind, id);
  if (patch.text !== undefined) await db.runAsync('UPDATE marks SET text = ? WHERE id = ?', patch.text, id);
  invalidate('notes');
}

export async function deleteMark(id: string) {
  await (await getDb()).runAsync('DELETE FROM marks WHERE id = ?', id);
  invalidate('notes');
}

/* --------------------------------------------------------------- sections */

export async function getSections(noteId: string) {
  const rows = await (await getDb()).getAllAsync<{ kind: SectionKind; body: string; edited: number }>(
    'SELECT kind, body, edited FROM note_sections WHERE note_id = ?',
    noteId,
  );
  const by = Object.fromEntries(rows.map((r) => [r.kind, r])) as Partial<Record<SectionKind, { body: string; edited: number }>>;
  return {
    keyPoints: safeJson<{ text: string; startMs?: number }[]>(by.key_points?.body, []),
    application: safeJson<string[]>(by.application?.body, []),
    questions: safeJson<string[]>(by.questions?.body, []),
    prayer: by.prayer?.body ?? '',
    answers: safeJson<Record<string, string>>(by.answers?.body, {}),
    edited: Object.fromEntries(rows.map((r) => [r.kind, !!r.edited])) as Partial<Record<SectionKind, boolean>>,
  };
}

export async function setSection(noteId: string, kind: SectionKind, body: unknown, edited = true) {
  const db = await getDb();
  const text = typeof body === 'string' ? body : JSON.stringify(body);
  await db.runAsync(
    `INSERT INTO note_sections (note_id, kind, body, edited, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(note_id, kind) DO UPDATE SET body = excluded.body, edited = excluded.edited, updated_at = excluded.updated_at`,
    noteId, kind, text, edited ? 1 : 0, now(),
  );
  invalidate('notes');
}

/* ------------------------------------------------------------- scripture */

export async function getRefs(ownerType: 'note' | 'study', ownerId: string): Promise<RefRow[]> {
  return (await getDb()).getAllAsync<RefRow>(
    `SELECT id, owner_type, owner_id, position, book, chapter, verse_start AS verseStart, verse_end AS verseEnd, note, t_ms, origin
       FROM scripture_refs WHERE owner_type = ? AND owner_id = ? ORDER BY position, t_ms`,
    ownerType, ownerId,
  );
}

export async function addRef(ownerType: 'note' | 'study', ownerId: string, ref: ScriptureRef, extra: { note?: string | null; tMs?: number | null; origin?: string; position?: number } = {}) {
  const db = await getDb();
  const pos = extra.position ?? ((await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM scripture_refs WHERE owner_type = ? AND owner_id = ?', ownerType, ownerId))?.n ?? 0);
  await db.runAsync(
    `INSERT INTO scripture_refs (id, owner_type, owner_id, position, book, chapter, verse_start, verse_end, note, t_ms, origin) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    uid(), ownerType, ownerId, pos, ref.book, ref.chapter, ref.verseStart, ref.verseEnd, extra.note ?? null, extra.tMs ?? null, extra.origin ?? 'user',
  );
  invalidate('notes');
}

export async function replaceRef(id: string, ref: ScriptureRef) {
  await (await getDb()).runAsync(
    "UPDATE scripture_refs SET book = ?, chapter = ?, verse_start = ?, verse_end = ?, origin = 'user' WHERE id = ?",
    ref.book, ref.chapter, ref.verseStart, ref.verseEnd, id,
  );
  invalidate('notes');
}

export async function deleteRef(id: string) {
  await (await getDb()).runAsync('DELETE FROM scripture_refs WHERE id = ?', id);
  invalidate('notes');
}

/* ------------------------------------------------------------ AI results */

/** Writes a finished analysis. User-edited sections and a user-edited title are kept. */
export async function saveAnalysis(noteId: string, a: SermonAnalysis, opts: { recordedAt: number }) {
  const db = await getDb();
  const note = await getNote(noteId);
  const t = now();
  await db.withTransactionAsync(async () => {
    const edited = new Set(
      (await db.getAllAsync<{ kind: string }>('SELECT kind FROM note_sections WHERE note_id = ? AND edited = 1', noteId)).map((r) => r.kind),
    );
    const put = async (kind: SectionKind, body: unknown) => {
      if (edited.has(kind)) return;
      await db.runAsync(
        `INSERT INTO note_sections (note_id, kind, body, edited, updated_at) VALUES (?, ?, ?, 0, ?)
         ON CONFLICT(note_id, kind) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at`,
        noteId, kind, typeof body === 'string' ? body : JSON.stringify(body), t,
      );
    };
    await put('key_points', a.keyPoints);
    await put('application', a.application);
    await put('questions', a.questions);
    await put('prayer', a.prayer);

    await db.runAsync("DELETE FROM scripture_refs WHERE owner_type = 'note' AND owner_id = ? AND origin != 'user'", noteId);
    let pos = 0;
    for (const s of a.scripture) {
      await db.runAsync(
        `INSERT INTO scripture_refs (id, owner_type, owner_id, position, book, chapter, verse_start, verse_end, note, t_ms, origin) VALUES (?, 'note', ?, ?, ?, ?, ?, ?, ?, ?, 'ai')`,
        uid(), noteId, pos++, s.ref.book, s.ref.chapter, s.ref.verseStart, s.ref.verseEnd, s.note ?? null, s.startMs ?? null,
      );
    }

    // Cards: replace generated, never-reviewed cards; keep anything the user studied or made.
    await db.runAsync('DELETE FROM cards WHERE note_id = ? AND reps = 0 AND lapses = 0 AND last_reviewed_at IS NULL', noteId);
    for (const c of a.flashcards) {
      await db.runAsync(
        `INSERT INTO cards (id, note_id, type, front, back, ref_book, ref_chapter, ref_vs, ref_ve, source_ms, due_at, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        uid(), noteId, c.type, c.front, c.back, c.ref?.book ?? null, c.ref?.chapter ?? null, c.ref?.verseStart ?? null, c.ref?.verseEnd ?? null,
        c.sourceStartMs ?? null, t, t,
      );
    }

    await db.runAsync('DELETE FROM quiz_questions WHERE note_id = ?', noteId);
    let qp = 0;
    for (const q of a.quiz) {
      await db.runAsync(
        'INSERT INTO quiz_questions (id, note_id, position, question, choices, answer_index, explanation, source_ms) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        uid(), noteId, qp++, q.question, JSON.stringify(q.choices), q.answerIndex, q.explanation, q.sourceStartMs ?? null,
      );
    }

    await db.runAsync('DELETE FROM week_plan WHERE note_id = ? AND completed_at IS NULL', noteId);
    for (const d of a.weekPlan) {
      await db.runAsync(
        `INSERT OR IGNORE INTO week_plan (note_id, day, kind, title, body, ref_book, ref_chapter, ref_vs, ref_ve, question) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        noteId, d.day, d.kind, d.title, d.body, d.ref?.book ?? null, d.ref?.chapter ?? null, d.ref?.verseStart ?? null, d.ref?.verseEnd ?? null, d.question ?? null,
      );
    }

    await db.runAsync("DELETE FROM notes_fts WHERE note_id = ? AND kind != 'transcript'", noteId);
    const fts = async (kind: string, text: string, tMs: number | null = null) =>
      text && db.runAsync('INSERT INTO notes_fts (note_id, kind, t_ms, text) VALUES (?, ?, ?, ?)', noteId, kind, tMs, text);
    const title = note?.title_edited ? note.title : a.title || note?.title || 'Sermon';
    await fts('title', `${title} ${note?.preacher ?? ''} ${note?.church ?? ''} ${note?.series ?? ''}`);
    await fts('summary', a.bigIdea);
    for (const k of a.keyPoints) await fts('point', k.text, k.startMs ?? null);
    if (note?.my_notes) await fts('my_notes', note.my_notes);

    await db.runAsync(
      `UPDATE notes SET status = 'ready', stage = 'done', progress = 1, eta_seconds = NULL, error = NULL, error_code = NULL,
         big_idea = ?, context = ?, title_suggestion = ?, title = CASE WHEN title_edited = 1 THEN title ELSE ? END, updated_at = ? WHERE id = ?`,
      a.bigIdea, a.context, a.title, title, t, noteId,
    );
  });
  await logActivity('capture', isoDate(opts.recordedAt));
  invalidate('notes', 'cards', 'today');
}

/* ------------------------------------------------------------------ cards */

export async function cardsForNote(noteId: string) {
  return (await getDb()).getAllAsync<Card>('SELECT * FROM cards WHERE note_id = ? AND suspended = 0 ORDER BY created_at', noteId);
}

export async function dueCards(limit = 20, at = now()) {
  return (await getDb()).getAllAsync<Card>(
    `SELECT c.* FROM cards c LEFT JOIN notes n ON n.id = c.note_id
      WHERE c.suspended = 0 AND c.due_at <= ? AND (n.id IS NULL OR n.deleted_at IS NULL)
      ORDER BY c.reps = 0, c.due_at LIMIT ?`,
    at, limit,
  );
}

export async function countDue(at = now()) {
  const r = await (await getDb()).getFirstAsync<{ n: number }>(
    `SELECT count(*) AS n FROM cards c LEFT JOIN notes n ON n.id = c.note_id
      WHERE c.suspended = 0 AND c.due_at <= ? AND (n.id IS NULL OR n.deleted_at IS NULL)`,
    at,
  );
  return r?.n ?? 0;
}

export async function nextDueAt() {
  const r = await (await getDb()).getFirstAsync<{ t: number | null }>('SELECT min(due_at) AS t FROM cards WHERE suspended = 0');
  return r?.t ?? null;
}

export async function gradeCard(card: Card, grade: Grade) {
  const db = await getDb();
  const next = schedule({ intervalDays: card.interval_days, ease: card.ease, reps: card.reps, lapses: card.lapses, dueAt: card.due_at }, grade);
  const t = now();
  await db.runAsync(
    'UPDATE cards SET interval_days = ?, ease = ?, reps = ?, lapses = ?, due_at = ?, last_reviewed_at = ? WHERE id = ?',
    next.intervalDays, next.ease, next.reps, next.lapses, next.dueAt, t, card.id,
  );
  await db.runAsync('INSERT INTO reviews (id, card_id, grade, reviewed_at) VALUES (?, ?, ?, ?)', uid(), card.id, grade, t);
  invalidate('cards');
}

/** Undo the last grade (restores the previous scheduling state). */
export async function restoreCard(card: Card) {
  const db = await getDb();
  await db.runAsync(
    'UPDATE cards SET interval_days = ?, ease = ?, reps = ?, lapses = ?, due_at = ?, last_reviewed_at = ? WHERE id = ?',
    card.interval_days, card.ease, card.reps, card.lapses, card.due_at, card.last_reviewed_at, card.id,
  );
  await db.runAsync('DELETE FROM reviews WHERE id = (SELECT id FROM reviews WHERE card_id = ? ORDER BY reviewed_at DESC LIMIT 1)', card.id);
  invalidate('cards');
}

export async function addCard(input: { noteId: string | null; type: FlashcardType; front: string; back: string; ref?: ScriptureRef | null; sourceMs?: number | null }) {
  const t = now();
  await (await getDb()).runAsync(
    `INSERT INTO cards (id, note_id, type, front, back, ref_book, ref_chapter, ref_vs, ref_ve, source_ms, due_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    uid(), input.noteId, input.type, input.front, input.back, input.ref?.book ?? null, input.ref?.chapter ?? null, input.ref?.verseStart ?? null,
    input.ref?.verseEnd ?? null, input.sourceMs ?? null, t, t,
  );
  invalidate('cards', 'today');
}

export async function updateCard(id: string, patch: { front?: string; back?: string; suspended?: number }) {
  const db = await getDb();
  for (const [k, v] of Object.entries(patch)) await db.runAsync(`UPDATE cards SET ${k} = ? WHERE id = ?`, v as string | number, id);
  invalidate('cards');
}

export const cardRef = (c: Card): ScriptureRef | null =>
  c.ref_book && c.ref_chapter ? { book: c.ref_book, chapter: c.ref_chapter, verseStart: c.ref_vs ?? 0, verseEnd: c.ref_ve ?? c.ref_vs ?? 0 } : null;

export async function reviewStats() {
  const db = await getDb();
  const total = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM reviews');
  const mastered = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM cards WHERE interval_days >= 21');
  return { reviews: total?.n ?? 0, mastered: mastered?.n ?? 0 };
}

/* ------------------------------------------------------------- quiz, week */

export async function listQuiz(noteId: string): Promise<QuizRow[]> {
  const rows = await (await getDb()).getAllAsync<Omit<QuizRow, 'choices'> & { choices: string }>(
    'SELECT * FROM quiz_questions WHERE note_id = ? ORDER BY position',
    noteId,
  );
  return rows.map((r) => ({ ...r, choices: safeJson<string[]>(r.choices, []) }));
}

type WeekRow = Omit<WeekDay, 'ref'> & { ref_book: number | null; ref_chapter: number | null; ref_vs: number | null; ref_ve: number | null };
const toWeekDay = (r: WeekRow): WeekDay => ({
  note_id: r.note_id,
  day: r.day,
  kind: r.kind,
  title: r.title,
  body: r.body,
  question: r.question,
  completed_at: r.completed_at,
  answer: r.answer,
  ref: r.ref_book && r.ref_chapter ? { book: r.ref_book, chapter: r.ref_chapter, verseStart: r.ref_vs ?? 0, verseEnd: r.ref_ve ?? r.ref_vs ?? 0 } : null,
});

export async function listWeekPlan(noteId: string): Promise<WeekDay[]> {
  const rows = await (await getDb()).getAllAsync<WeekRow>('SELECT * FROM week_plan WHERE note_id = ? ORDER BY day', noteId);
  return rows.map(toWeekDay);
}

export async function completeWeekDay(noteId: string, day: number, answer?: string | null) {
  await (await getDb()).runAsync('UPDATE week_plan SET completed_at = ?, answer = ? WHERE note_id = ? AND day = ?', now(), answer ?? null, noteId, day);
  await logActivity('week_step');
  invalidate('today', 'notes');
}

/**
 * Today's Sermon Week step: the most recent ready sermon from the last 7 days with a plan.
 * Day index = days since the sermon (Mon after a Sunday sermon = 1). Missed days roll forward:
 * we show the first unfinished step up to today's index.
 */
export async function currentWeekStep(today = new Date()): Promise<{ note: Note; step: WeekDay; dayIndex: number; plan: WeekDay[] } | null> {
  const db = await getDb();
  const since = today.getTime() - 7 * 86_400_000;
  const note = await db.getFirstAsync<Note>(
    `SELECT n.* FROM notes n WHERE n.status = 'ready' AND n.deleted_at IS NULL AND n.recorded_at >= ?
       AND EXISTS (SELECT 1 FROM week_plan w WHERE w.note_id = n.id) ORDER BY n.recorded_at DESC LIMIT 1`,
    since,
  );
  if (!note) return null;
  const plan = await listWeekPlan(note.id);
  const start = new Date(note.recorded_at);
  start.setHours(0, 0, 0, 0);
  const t = new Date(today);
  t.setHours(0, 0, 0, 0);
  const dayIndex = Math.round((t.getTime() - start.getTime()) / 86_400_000);
  if (dayIndex < 1) return null;
  const step = plan.find((d) => !d.completed_at && d.day <= Math.min(6, dayIndex)) ?? plan.find((d) => d.day === Math.min(6, dayIndex));
  return step ? { note, step, dayIndex, plan } : null;
}

/* ------------------------------------------------------------ studies */

export type Study = { id: string; ref: ScriptureRef; title: string; body: string; reflection: string | null; created_at: number };

export async function saveStudy(ref: ScriptureRef, title: string, body: unknown, reflection?: string | null) {
  const id = uid();
  await (await getDb()).runAsync(
    'INSERT INTO studies (id, book, chapter, verse_start, verse_end, title, body, reflection, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    id, ref.book, ref.chapter, ref.verseStart, ref.verseEnd, title, JSON.stringify(body), reflection ?? null, now(),
  );
  invalidate('studies');
  return id;
}

export async function updateStudyReflection(id: string, reflection: string) {
  await (await getDb()).runAsync('UPDATE studies SET reflection = ? WHERE id = ?', reflection, id);
  invalidate('studies');
}

type StudyRow = { id: string; book: number; chapter: number; verse_start: number; verse_end: number; title: string; body: string; reflection: string | null; created_at: number };
const toStudy = (r: StudyRow): Study => ({ id: r.id, ref: { book: r.book, chapter: r.chapter, verseStart: r.verse_start, verseEnd: r.verse_end }, title: r.title, body: r.body, reflection: r.reflection, created_at: r.created_at });

export async function getStudy(id: string) {
  const r = await (await getDb()).getFirstAsync<StudyRow>('SELECT * FROM studies WHERE id = ?', id);
  return r ? toStudy(r) : null;
}

export async function listStudies() {
  return (await (await getDb()).getAllAsync<StudyRow>('SELECT * FROM studies ORDER BY created_at DESC')).map(toStudy);
}

export async function deleteStudy(id: string) {
  await (await getDb()).runAsync('DELETE FROM studies WHERE id = ?', id);
  invalidate('studies');
}

/* ------------------------------------------------------------------ chats */

export type Chat = { id: string; scope: 'general' | 'note' | 'passage'; scope_id: string | null; title: string; created_at: number; updated_at: number };
export type Message = { id: string; chat_id: string; role: 'user' | 'assistant'; body: string; verses: ScriptureRef[]; followUps: string[]; created_at: number };

export async function createChat(scope: Chat['scope'], scopeId: string | null, title: string) {
  const id = uid();
  const t = now();
  await (await getDb()).runAsync('INSERT INTO chats (id, scope, scope_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', id, scope, scopeId, title, t, t);
  invalidate('chats');
  return id;
}

export async function listChats(scope?: Chat['scope'], scopeId?: string | null) {
  const db = await getDb();
  if (scope) return db.getAllAsync<Chat>('SELECT * FROM chats WHERE scope = ? AND (scope_id IS ? OR scope_id = ?) ORDER BY updated_at DESC', scope, scopeId ?? null, scopeId ?? null);
  return db.getAllAsync<Chat>('SELECT * FROM chats ORDER BY updated_at DESC');
}

export async function getMessages(chatId: string): Promise<Message[]> {
  const rows = await (await getDb()).getAllAsync<{ id: string; chat_id: string; role: 'user' | 'assistant'; body: string; verses: string | null; follow_ups: string | null; created_at: number }>(
    'SELECT * FROM messages WHERE chat_id = ? ORDER BY created_at',
    chatId,
  );
  return rows.map((r) => ({ ...r, verses: safeJson<ScriptureRef[]>(r.verses, []), followUps: safeJson<string[]>(r.follow_ups, []) }));
}

export async function addMessage(chatId: string, role: 'user' | 'assistant', body: string, verses: ScriptureRef[] = [], followUps: string[] = []) {
  const db = await getDb();
  const t = now();
  await db.runAsync('INSERT INTO messages (id, chat_id, role, body, verses, follow_ups, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)', uid(), chatId, role, body, JSON.stringify(verses), JSON.stringify(followUps), t);
  await db.runAsync('UPDATE chats SET updated_at = ? WHERE id = ?', t, chatId);
  invalidate('chats');
}

export async function deleteChat(id: string) {
  const db = await getDb();
  await db.runAsync('DELETE FROM messages WHERE chat_id = ?', id);
  await db.runAsync('DELETE FROM chats WHERE id = ?', id);
  invalidate('chats');
}

/* ------------------------------------------------------------- highlights */

export type Highlight = { verse_id: number; color: string; note: string | null; created_at: number; updated_at: number };

export async function setHighlight(verseIds: number[], color: string) {
  const db = await getDb();
  const t = now();
  for (const v of verseIds) {
    await db.runAsync(
      `INSERT INTO highlights (verse_id, color, note, created_at, updated_at) VALUES (?, ?, NULL, ?, ?)
       ON CONFLICT(verse_id) DO UPDATE SET color = excluded.color, updated_at = excluded.updated_at`,
      v, color, t, t,
    );
  }
  invalidate('bible');
}

export async function setHighlightNote(verseId: number, note: string | null, color = 'promise') {
  const t = now();
  await (await getDb()).runAsync(
    `INSERT INTO highlights (verse_id, color, note, created_at, updated_at) VALUES (?, ?, ?, ?, ?)
     ON CONFLICT(verse_id) DO UPDATE SET note = excluded.note, updated_at = excluded.updated_at`,
    verseId, color, note, t, t,
  );
  invalidate('bible');
}

export async function removeHighlights(verseIds: number[]) {
  const db = await getDb();
  for (const v of verseIds) await db.runAsync('DELETE FROM highlights WHERE verse_id = ?', v);
  invalidate('bible');
}

export async function highlightsForChapter(book: number, chapter: number) {
  const base = book * 1_000_000 + chapter * 1_000;
  return (await getDb()).getAllAsync<Highlight>('SELECT * FROM highlights WHERE verse_id BETWEEN ? AND ?', base, base + 999);
}

export async function listHighlights(opts: { color?: string; book?: number; order?: 'bible' | 'recent' } = {}) {
  const where: string[] = [];
  const params: (string | number)[] = [];
  if (opts.color) {
    where.push('color = ?');
    params.push(opts.color);
  }
  if (opts.book) {
    where.push('verse_id BETWEEN ? AND ?');
    params.push(opts.book * 1_000_000, opts.book * 1_000_000 + 999_999);
  }
  return (await getDb()).getAllAsync<Highlight>(
    `SELECT * FROM highlights ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY ${opts.order === 'recent' ? 'updated_at DESC' : 'verse_id'}`,
    ...params,
  );
}

/* ------------------------------------------------------------ devotional */

export type Devotional = {
  date: string;
  ref: ScriptureRef;
  teaching_title: string | null;
  teaching: string | null;
  prayer: string | null;
  question: string | null;
  reflection: string | null;
  completed_at: number | null;
};

type DevRow = Omit<Devotional, 'ref'> & { book: number; chapter: number; verse_start: number; verse_end: number };

export async function getDevotional(date: string): Promise<Devotional | null> {
  const r = await (await getDb()).getFirstAsync<DevRow>('SELECT * FROM devotional_days WHERE date = ?', date);
  return r ? { ...r, ref: { book: r.book, chapter: r.chapter, verseStart: r.verse_start, verseEnd: r.verse_end } } : null;
}

export async function listDevotionals(limit = 60): Promise<Devotional[]> {
  const rows = await (await getDb()).getAllAsync<DevRow>('SELECT * FROM devotional_days ORDER BY date DESC LIMIT ?', limit);
  return rows.map((r) => ({ ...r, ref: { book: r.book, chapter: r.chapter, verseStart: r.verse_start, verseEnd: r.verse_end } }));
}

export async function saveDevotional(d: Omit<Devotional, 'reflection' | 'completed_at'>) {
  await (await getDb()).runAsync(
    `INSERT INTO devotional_days (date, book, chapter, verse_start, verse_end, teaching_title, teaching, prayer, question) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(date) DO UPDATE SET book = excluded.book, chapter = excluded.chapter, verse_start = excluded.verse_start, verse_end = excluded.verse_end,
       teaching_title = excluded.teaching_title, teaching = excluded.teaching, prayer = excluded.prayer, question = excluded.question
     WHERE devotional_days.completed_at IS NULL`,
    d.date, d.ref.book, d.ref.chapter, d.ref.verseStart, d.ref.verseEnd, d.teaching_title, d.teaching, d.prayer, d.question,
  );
  invalidate('today');
}

export async function completeDevotional(date: string, reflection?: string | null) {
  await (await getDb()).runAsync('UPDATE devotional_days SET completed_at = ?, reflection = ? WHERE date = ?', now(), reflection ?? null, date);
  await logActivity('devotional', date);
  invalidate('today');
}

/* ----------------------------------------------------------- activity */

export type ActivityKind = 'devotional' | 'review' | 'capture' | 'week_step' | 'quiz' | 'memorize';

export async function logActivity(kind: ActivityKind, date = isoDate()) {
  await (await getDb()).runAsync(
    'INSERT INTO activity (date, kind, count) VALUES (?, ?, 1) ON CONFLICT(date, kind) DO UPDATE SET count = count + 1',
    date, kind,
  );
  invalidate('today');
}

/** Dates (yyyy-mm-dd) with any daily step done: devotional, week step or review. */
export async function dailyActiveDates(): Promise<Set<string>> {
  const rows = await (await getDb()).getAllAsync<{ date: string }>(
    "SELECT DISTINCT date FROM activity WHERE kind IN ('devotional', 'week_step', 'review', 'quiz', 'memorize')",
  );
  return new Set(rows.map((r) => r.date));
}

export async function activityDates(kind: ActivityKind): Promise<string[]> {
  return (await (await getDb()).getAllAsync<{ date: string }>('SELECT date FROM activity WHERE kind = ? ORDER BY date', kind)).map((r) => r.date);
}

/* ---------------------------------------------------------------- prayers */

export type Prayer = { id: string; title: string; note: string | null; person: string | null; category: string | null; prayed_count: number; last_prayed_at: number | null; answered_at: number | null; answer_note: string | null; created_at: number };

export const listPrayers = async () => (await getDb()).getAllAsync<Prayer>('SELECT * FROM prayers ORDER BY answered_at IS NOT NULL, created_at DESC');

export async function addPrayer(title: string, extra: { note?: string; person?: string; category?: string } = {}) {
  await (await getDb()).runAsync('INSERT INTO prayers (id, title, note, person, category, created_at) VALUES (?, ?, ?, ?, ?, ?)', uid(), title, extra.note ?? null, extra.person ?? null, extra.category ?? null, now());
  invalidate('prayers');
}

export async function prayFor(id: string) {
  await (await getDb()).runAsync('UPDATE prayers SET prayed_count = prayed_count + 1, last_prayed_at = ? WHERE id = ?', now(), id);
  invalidate('prayers');
}

export async function markAnswered(id: string, note: string | null) {
  await (await getDb()).runAsync('UPDATE prayers SET answered_at = ?, answer_note = ? WHERE id = ?', now(), note, id);
  invalidate('prayers');
}

export async function deletePrayer(id: string) {
  await (await getDb()).runAsync('DELETE FROM prayers WHERE id = ?', id);
  invalidate('prayers');
}

/* ---------------------------------------------------------------- folders */

export type Folder = { id: string; name: string; created_at: number; count?: number };

export const listFolders = async () =>
  (await getDb()).getAllAsync<Folder>(
    'SELECT f.*, (SELECT count(*) FROM notes n WHERE n.folder_id = f.id AND n.deleted_at IS NULL) AS count FROM folders f ORDER BY name COLLATE NOCASE',
  );

export async function createFolder(name: string) {
  const id = uid();
  await (await getDb()).runAsync('INSERT INTO folders (id, name, created_at) VALUES (?, ?, ?)', id, name.trim(), now());
  invalidate('notes');
  return id;
}

export async function renameFolder(id: string, name: string) {
  await (await getDb()).runAsync('UPDATE folders SET name = ? WHERE id = ?', name.trim(), id);
  invalidate('notes');
}

export async function deleteFolder(id: string) {
  const db = await getDb();
  await db.runAsync('UPDATE notes SET folder_id = NULL WHERE folder_id = ?', id);
  await db.runAsync('DELETE FROM folders WHERE id = ?', id);
  invalidate('notes');
}

/* ------------------------------------------------------------- memorized */

export async function markMemorized(ref: ScriptureRef) {
  await (await getDb()).runAsync(
    'INSERT OR REPLACE INTO memorized (verse_key, book, chapter, verse_start, verse_end, completed_at) VALUES (?, ?, ?, ?, ?, ?)',
    `${ref.book}.${ref.chapter}.${ref.verseStart}-${ref.verseEnd}`, ref.book, ref.chapter, ref.verseStart, ref.verseEnd, now(),
  );
  await logActivity('memorize');
}

export const countMemorized = async () => (await (await getDb()).getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM memorized'))?.n ?? 0;

/* ----------------------------------------------------------------- search */

export type NoteHit = { note: Note; hits: { kind: string; t_ms: number | null; snippet: string }[] };

export async function searchNotes(query: string, opts: { kinds?: string[]; preacher?: string } = {}): Promise<NoteHit[]> {
  const words = query.toLowerCase().replace(/[^a-z0-9\s']/g, ' ').split(/\s+/).filter((w) => w.length > 1);
  if (!words.length) return [];
  const match = words.map((w) => `"${w.replace(/'/g, '')}"*`).join(' AND ');
  const db = await getDb();
  const kindFilter = opts.kinds?.length ? `AND kind IN (${opts.kinds.map(() => '?').join(',')})` : '';
  type Row = { note_id: string; kind: string; t_ms: number | null; snippet: string };
  const rows: Row[] = hasFts5()
    ? await db.getAllAsync<Row>(
        `SELECT note_id, kind, t_ms, snippet(notes_fts, 3, '\u0001', '\u0002', '…', 12) AS snippet
           FROM notes_fts WHERE notes_fts MATCH ? ${kindFilter} ORDER BY rank LIMIT 300`,
        match, ...(opts.kinds ?? []),
      )
    : (
        await db.getAllAsync<Omit<Row, 'snippet'> & { text: string }>(
          `SELECT note_id, kind, t_ms, text FROM notes_fts WHERE ${words.map(() => 'text LIKE ?').join(' AND ')} ${kindFilter} LIMIT 300`,
          ...words.map((w) => `%${w}%`), ...(opts.kinds ?? []),
        )
      ).map((r) => ({ note_id: r.note_id, kind: r.kind, t_ms: r.t_ms, snippet: likeSnippet(r.text, words) }));
  const byNote = new Map<string, NoteHit['hits']>();
  for (const r of rows) {
    const list = byNote.get(r.note_id) ?? [];
    if (list.length < 3) list.push({ kind: r.kind, t_ms: r.t_ms, snippet: r.snippet });
    byNote.set(r.note_id, list);
  }
  const out: NoteHit[] = [];
  for (const [id, hits] of byNote) {
    const note = await getNote(id);
    if (!note || note.deleted_at) continue;
    if (opts.preacher && note.preacher !== opts.preacher) continue;
    out.push({ note, hits });
  }
  return out.sort((a, b) => b.note.recorded_at - a.note.recorded_at);
}

export async function distinctValues(column: 'preacher' | 'church' | 'series'): Promise<string[]> {
  const rows = await (await getDb()).getAllAsync<{ v: string }>(
    `SELECT DISTINCT ${column} AS v FROM notes WHERE ${column} IS NOT NULL AND ${column} != '' AND deleted_at IS NULL ORDER BY v COLLATE NOCASE`,
  );
  return rows.map((r) => r.v);
}

/** Rebuild the FTS rows for a note's metadata after details change. */
export async function reindexNoteMeta(noteId: string) {
  const db = await getDb();
  const note = await getNote(noteId);
  if (!note) return;
  await db.runAsync("DELETE FROM notes_fts WHERE note_id = ? AND kind IN ('title', 'my_notes')", noteId);
  await db.runAsync("INSERT INTO notes_fts (note_id, kind, t_ms, text) VALUES (?, 'title', NULL, ?)", noteId, `${note.title} ${note.preacher ?? ''} ${note.church ?? ''} ${note.series ?? ''}`);
  if (note.my_notes) await db.runAsync("INSERT INTO notes_fts (note_id, kind, t_ms, text) VALUES (?, 'my_notes', NULL, ?)", noteId, note.my_notes);
}

/* ------------------------------------------------------------------ stats */

export async function totals() {
  const db = await getDb();
  const sermons = await db.getFirstAsync<{ n: number; ms: number | null }>("SELECT count(*) AS n, sum(duration_ms) AS ms FROM notes WHERE deleted_at IS NULL AND status = 'ready'");
  const { reviews, mastered } = await reviewStats();
  const devotionals = await db.getFirstAsync<{ n: number }>('SELECT count(*) AS n FROM devotional_days WHERE completed_at IS NOT NULL');
  return { sermons: sermons?.n ?? 0, minutes: Math.round((sermons?.ms ?? 0) / 60000), reviews, mastered, devotionals: devotionals?.n ?? 0 };
}

export async function wipeAllUserData(db?: SQLiteDatabase) {
  const d = db ?? (await getDb());
  await d.withTransactionAsync(async () => {
    for (const t of ['notes', 'transcript_segments', 'marks', 'note_sections', 'scripture_refs', 'cards', 'reviews', 'quiz_questions', 'week_plan', 'studies', 'chats', 'messages', 'highlights', 'devotional_days', 'activity', 'prayers', 'folders', 'memorized', 'notes_fts']) {
      await d.execAsync(`DELETE FROM ${t}`);
    }
  });
  invalidate('notes', 'cards', 'bible', 'today', 'chats', 'prayers', 'studies');
}
