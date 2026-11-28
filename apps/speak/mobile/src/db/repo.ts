import type { SQLiteDatabase } from 'expo-sqlite';

import type { PocketCard, Recap, Scenario, SessionEvent, SessionKind, Turn } from '@/src/api/contract';
import { getDb, invalidate } from '@/src/db/client';
import { isoDate, safeJson, uid } from '@/src/lib/util';
import { newCard, review, type SrsCard } from '@/src/study/srs';

/* ------------------------------------------------------------------ phrases (PRAC-01) */

export type PhraseSource = 'lifeline' | 'hint' | 'conversation' | 'correction' | 'key';
export type Phrase = {
  id: string;
  en: string;
  native: string;
  source: PhraseSource;
  scenarioId: string | null;
  scenarioTitle: string | null;
  conversationId: string | null;
  createdAt: number;
  reviewDueAt: number;
  intervalDays: number;
  reps: number;
};

type PhraseRow = { id: string; en: string; native: string; source: PhraseSource; scenario_id: string | null; scenario_title: string | null; conversation_id: string | null; created_at: number; review_due_at: number; interval_days: number; reps: number };
const toPhrase = (r: PhraseRow): Phrase => ({
  id: r.id,
  en: r.en,
  native: r.native,
  source: r.source,
  scenarioId: r.scenario_id,
  scenarioTitle: r.scenario_title,
  conversationId: r.conversation_id,
  createdAt: r.created_at,
  reviewDueAt: r.review_due_at,
  intervalDays: r.interval_days,
  reps: r.reps,
});

/** Saves a phrase once (by its English text); returns the stored row. */
export async function savePhrase(p: { en: string; native: string; source: PhraseSource; scenarioId?: string; scenarioTitle?: string; conversationId?: string }): Promise<Phrase> {
  const db = await getDb();
  const en = p.en.trim();
  const existing = await db.getFirstAsync<PhraseRow>('SELECT * FROM phrases WHERE lower(en) = lower(?)', en);
  if (existing) {
    if (!existing.native && p.native) await db.runAsync('UPDATE phrases SET native = ? WHERE id = ?', p.native, existing.id);
    return toPhrase({ ...existing, native: existing.native || p.native });
  }
  const now = Date.now();
  const card = newCard(now);
  const row: PhraseRow = { id: uid(), en, native: p.native.trim(), source: p.source, scenario_id: p.scenarioId ?? null, scenario_title: p.scenarioTitle ?? null, conversation_id: p.conversationId ?? null, created_at: now, review_due_at: card.dueAt, interval_days: 0, reps: 0 };
  await db.runAsync(
    'INSERT INTO phrases (id, en, native, source, scenario_id, scenario_title, conversation_id, created_at, review_due_at, interval_days, reps) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
    row.id, row.en, row.native, row.source, row.scenario_id, row.scenario_title, row.conversation_id, row.created_at, row.review_due_at, 0, 0,
  );
  invalidate('phrases');
  return toPhrase(row);
}

export async function listPhrases(db: SQLiteDatabase, search = ''): Promise<Phrase[]> {
  const q = search.trim();
  const rows = q
    ? await db.getAllAsync<PhraseRow>('SELECT * FROM phrases WHERE en LIKE ? OR native LIKE ? ORDER BY created_at DESC', `%${q}%`, `%${q}%`)
    : await db.getAllAsync<PhraseRow>('SELECT * FROM phrases ORDER BY created_at DESC');
  return rows.map(toPhrase);
}

export async function deletePhrase(id: string): Promise<Phrase | null> {
  const db = await getDb();
  const row = await db.getFirstAsync<PhraseRow>('SELECT * FROM phrases WHERE id = ?', id);
  await db.runAsync('DELETE FROM phrases WHERE id = ?', id);
  invalidate('phrases');
  return row ? toPhrase(row) : null;
}

export async function restorePhrase(p: Phrase) {
  const db = await getDb();
  await db.runAsync(
    'INSERT OR IGNORE INTO phrases (id, en, native, source, scenario_id, scenario_title, conversation_id, created_at, review_due_at, interval_days, reps) VALUES (?,?,?,?,?,?,?,?,?,?,?)',
    p.id, p.en, p.native, p.source, p.scenarioId, p.scenarioTitle, p.conversationId, p.createdAt, p.reviewDueAt, p.intervalDays, p.reps,
  );
  invalidate('phrases');
}

export async function updatePhraseNative(id: string, native: string) {
  const db = await getDb();
  await db.runAsync('UPDATE phrases SET native = ? WHERE id = ?', native.trim(), id);
  invalidate('phrases');
}

export async function duePhrases(db: SQLiteDatabase, now = Date.now(), limit = 5): Promise<Phrase[]> {
  const rows = await db.getAllAsync<PhraseRow>('SELECT * FROM phrases WHERE review_due_at <= ? ORDER BY review_due_at ASC, created_at DESC LIMIT ?', now, limit);
  return rows.map(toPhrase);
}

export async function phrasesByIds(db: SQLiteDatabase, ids: string[]): Promise<Phrase[]> {
  if (!ids.length) return [];
  const rows = await db.getAllAsync<PhraseRow>(`SELECT * FROM phrases WHERE id IN (${ids.map(() => '?').join(',')})`, ...ids);
  return ids.map((id) => rows.find((r) => r.id === id)).filter(Boolean).map((r) => toPhrase(r!));
}

export async function reviewPhrase(p: Phrase, result: 'got' | 'again') {
  const db = await getDb();
  const next: SrsCard = review({ reps: p.reps, intervalDays: p.intervalDays, dueAt: p.reviewDueAt }, result, Date.now());
  await db.runAsync('UPDATE phrases SET reps = ?, interval_days = ?, review_due_at = ?, last_reviewed_at = ? WHERE id = ?', next.reps, next.intervalDays, next.dueAt, Date.now(), p.id);
  invalidate('phrases');
}

export async function countPhrasesSince(db: SQLiteDatabase, since: number): Promise<number> {
  return (await db.getFirstAsync<{ n: number }>('SELECT COUNT(*) AS n FROM phrases WHERE created_at >= ?', since))?.n ?? 0;
}

/* ------------------------------------------------------------- conversations (TALK-10) */

export type Conversation = {
  id: string;
  sessionId: string | null;
  kind: SessionKind;
  scenario: Scenario;
  startedAt: number;
  durationSec: number;
  spokenSec: number;
  learnerTurns: number;
  lifelines: number;
  tasksDone: number;
  tasksTotal: number;
  turns: Turn[];
  events: SessionEvent[];
  recap: Recap | null;
  recapStatus: 'pending' | 'done' | 'failed' | 'queued';
  endedBy: string;
  cutMeOff: boolean;
};

type ConvRow = {
  id: string; session_id: string | null; kind: SessionKind; scenario_id: string; scenario_json: string; started_at: number; duration_sec: number; spoken_sec: number;
  learner_turns: number; lifelines: number; tasks_done: number; tasks_total: number; turns_json: string; events_json: string; recap_json: string | null; recap_status: Conversation['recapStatus']; ended_by: string; cut_me_off: number;
};

const toConv = (r: ConvRow): Conversation => ({
  id: r.id,
  sessionId: r.session_id,
  kind: r.kind,
  scenario: safeJson<Scenario>(r.scenario_json, {} as Scenario),
  startedAt: r.started_at,
  durationSec: r.duration_sec,
  spokenSec: r.spoken_sec,
  learnerTurns: r.learner_turns,
  lifelines: r.lifelines,
  tasksDone: r.tasks_done,
  tasksTotal: r.tasks_total,
  turns: safeJson<Turn[]>(r.turns_json, []),
  events: safeJson<SessionEvent[]>(r.events_json, []),
  recap: safeJson<Recap | null>(r.recap_json, null),
  recapStatus: r.recap_status,
  endedBy: r.ended_by,
  cutMeOff: !!r.cut_me_off,
});

export async function saveConversation(c: Conversation) {
  const db = await getDb();
  await db.runAsync(
    `INSERT OR REPLACE INTO conversations (id, session_id, kind, scenario_id, scenario_json, started_at, duration_sec, spoken_sec, learner_turns, lifelines, tasks_done, tasks_total, turns_json, events_json, recap_json, recap_status, ended_by, cut_me_off)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    c.id, c.sessionId, c.kind, c.scenario.id, JSON.stringify(c.scenario), c.startedAt, c.durationSec, c.spokenSec, c.learnerTurns, c.lifelines, c.tasksDone, c.tasksTotal,
    JSON.stringify(c.turns), JSON.stringify(c.events), c.recap ? JSON.stringify(c.recap) : null, c.recapStatus, c.endedBy, c.cutMeOff ? 1 : 0,
  );
  invalidate('conversations');
}

export async function setRecap(id: string, recap: Recap | null, status: Conversation['recapStatus']) {
  const db = await getDb();
  await db.runAsync('UPDATE conversations SET recap_json = ?, recap_status = ?, tasks_done = COALESCE(?, tasks_done) WHERE id = ?', recap ? JSON.stringify(recap) : null, status, recap ? recap.tasks.filter((t) => t.done).length : null, id);
  invalidate('conversations');
}

export async function getConversation(db: SQLiteDatabase, id: string): Promise<Conversation | null> {
  const r = await db.getFirstAsync<ConvRow>('SELECT * FROM conversations WHERE id = ?', id);
  return r ? toConv(r) : null;
}

export async function listConversations(db: SQLiteDatabase, limit = 200): Promise<Conversation[]> {
  return (await db.getAllAsync<ConvRow>('SELECT * FROM conversations ORDER BY started_at DESC LIMIT ?', limit)).map(toConv);
}

export async function queuedRecaps(db: SQLiteDatabase): Promise<Conversation[]> {
  return (await db.getAllAsync<ConvRow>("SELECT * FROM conversations WHERE recap_status IN ('queued','pending') AND session_id IS NOT NULL ORDER BY started_at DESC LIMIT 5")).map(toConv);
}

export async function deleteConversation(id: string) {
  const db = await getDb();
  await db.runAsync('DELETE FROM conversations WHERE id = ?', id);
  invalidate('conversations');
}

export async function deleteAllConversations() {
  const db = await getDb();
  await db.runAsync('DELETE FROM conversations');
  invalidate('conversations');
}

/* ------------------------------------------------------------------ activity (HOME-03/04) */

export async function markActivity(kind: 'conversation' | 'review', spokenSec = 0) {
  const db = await getDb();
  const day = isoDate();
  await db.runAsync(
    `INSERT INTO activity (day, conversations, reviews, spoken_sec) VALUES (?, ?, ?, ?)
     ON CONFLICT(day) DO UPDATE SET conversations = conversations + excluded.conversations, reviews = reviews + excluded.reviews, spoken_sec = spoken_sec + excluded.spoken_sec`,
    day, kind === 'conversation' ? 1 : 0, kind === 'review' ? 1 : 0, spokenSec,
  );
  invalidate('activity');
}

export async function activity(db: SQLiteDatabase): Promise<{ day: string; conversations: number; reviews: number; spokenSec: number }[]> {
  const rows = await db.getAllAsync<{ day: string; conversations: number; reviews: number; spoken_sec: number }>('SELECT * FROM activity ORDER BY day DESC LIMIT 400');
  return rows.map((r) => ({ day: r.day, conversations: r.conversations, reviews: r.reviews, spokenSec: r.spoken_sec }));
}

/* ------------------------------------------------------------------ pocket cards (SCEN-07) */

export type StoredPocketCard = PocketCard & { id: string; scenarioId: string | null; createdAt: number };

export async function savePocketCard(card: PocketCard, scenarioId: string | null): Promise<string> {
  const db = await getDb();
  const id = uid();
  await db.runAsync('INSERT INTO pocket_cards (id, title, title_native, lines_json, scenario_id, created_at) VALUES (?,?,?,?,?,?)', id, card.title, card.titleNative, JSON.stringify(card.lines), scenarioId, Date.now());
  invalidate('cards');
  return id;
}

type CardRow = { id: string; title: string; title_native: string; lines_json: string; scenario_id: string | null; created_at: number };
const toCard = (r: CardRow): StoredPocketCard => ({ id: r.id, title: r.title, titleNative: r.title_native, lines: safeJson(r.lines_json, []), scenarioId: r.scenario_id, createdAt: r.created_at });

export async function listPocketCards(db: SQLiteDatabase): Promise<StoredPocketCard[]> {
  return (await db.getAllAsync<CardRow>('SELECT * FROM pocket_cards ORDER BY created_at DESC')).map(toCard);
}

export async function getPocketCard(db: SQLiteDatabase, id: string): Promise<StoredPocketCard | null> {
  const r = await db.getFirstAsync<CardRow>('SELECT * FROM pocket_cards WHERE id = ?', id);
  return r ? toCard(r) : null;
}

export async function deletePocketCard(id: string) {
  const db = await getDb();
  await db.runAsync('DELETE FROM pocket_cards WHERE id = ?', id);
  invalidate('cards');
}

/* ------------------------------------------------------------- custom situations (SCEN-03) */

export async function saveCustomScenario(s: Scenario) {
  const db = await getDb();
  await db.runAsync('INSERT OR REPLACE INTO custom_scenarios (id, scenario_json, when_date, created_at) VALUES (?,?,?,?)', s.id, JSON.stringify(s), s.when ?? null, Date.now());
  invalidate('custom');
}

export async function listCustomScenarios(db: SQLiteDatabase): Promise<Scenario[]> {
  const rows = await db.getAllAsync<{ scenario_json: string }>('SELECT scenario_json FROM custom_scenarios ORDER BY created_at DESC');
  return rows.map((r) => safeJson<Scenario | null>(r.scenario_json, null)).filter((s): s is Scenario => !!s);
}

export async function getCustomScenario(db: SQLiteDatabase, id: string): Promise<Scenario | null> {
  const r = await db.getFirstAsync<{ scenario_json: string }>('SELECT scenario_json FROM custom_scenarios WHERE id = ?', id);
  return r ? safeJson<Scenario | null>(r.scenario_json, null) : null;
}

export async function deleteCustomScenario(id: string) {
  const db = await getDb();
  await db.runAsync('DELETE FROM custom_scenarios WHERE id = ?', id);
  invalidate('custom');
}

/* ------------------------------------------------------------------ free-talk memory (SCEN-05) */

export async function saveFacts(facts: string[]) {
  if (!facts.length) return;
  const db = await getDb();
  for (const f of facts) await db.runAsync('INSERT INTO facts (id, text, created_at) VALUES (?,?,?)', uid(), f, Date.now());
  await db.runAsync('DELETE FROM facts WHERE id NOT IN (SELECT id FROM facts ORDER BY created_at DESC LIMIT 5)');
}

export async function recentFacts(): Promise<string[]> {
  const db = await getDb();
  return (await db.getAllAsync<{ text: string }>('SELECT text FROM facts ORDER BY created_at DESC LIMIT 3')).map((r) => r.text);
}

/* ------------------------------------------------------------------ privacy (ACC-04) */

export async function exportAll(): Promise<string> {
  const db = await getDb();
  const [phrases, conversations, cards, custom] = await Promise.all([
    listPhrases(db),
    listConversations(db, 10_000),
    listPocketCards(db),
    listCustomScenarios(db),
  ]);
  return JSON.stringify({ exportedAt: new Date().toISOString(), phrases, conversations, pocketCards: cards, customScenarios: custom }, null, 2);
}

export async function wipeAll() {
  const db = await getDb();
  await db.execAsync('DELETE FROM phrases; DELETE FROM conversations; DELETE FROM pocket_cards; DELETE FROM custom_scenarios; DELETE FROM activity; DELETE FROM facts;');
  invalidate('phrases', 'conversations', 'cards', 'custom', 'activity');
}
