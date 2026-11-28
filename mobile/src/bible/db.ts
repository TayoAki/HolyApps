import { importDatabaseFromAssetAsync, openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { bookById } from '@/src/bible/books';
import { findReferences, formatRef, type ScriptureRef, verseId } from '@/src/bible/reference';
import { hasFts5, likeSnippet, probeFts5 } from '@/src/db/client';

/** Bump when assets/bible/kjv.db changes so devices pick up the new file. */
const BIBLE_DB = 'kjv-v1.db';

let biblePromise: Promise<SQLiteDatabase> | null = null;

export function getBible(): Promise<SQLiteDatabase> {
  if (!biblePromise) {
    biblePromise = (async () => {
      await importDatabaseFromAssetAsync(BIBLE_DB, { assetId: require('@/assets/bible/kjv.db') });
      const db = await openDatabaseAsync(BIBLE_DB);
      await probeFts5(db);
      return db;
    })().catch((e) => {
      biblePromise = null;
      throw e;
    });
  }
  return biblePromise;
}

export type Verse = { id: number; book: number; chapter: number; verse: number; text: string };

export async function getChapter(book: number, chapter: number): Promise<Verse[]> {
  const db = await getBible();
  return db.getAllAsync<Verse>('SELECT id, book, chapter, verse, text FROM verses WHERE book = ? AND chapter = ? ORDER BY verse', book, chapter);
}

export async function verseCount(book: number, chapter: number): Promise<number> {
  const db = await getBible();
  const r = await db.getFirstAsync<{ n: number }>('SELECT max(verse) AS n FROM verses WHERE book = ? AND chapter = ?', book, chapter);
  return r?.n ?? 0;
}

/** Verses for a reference. Chapter-only refs (verseStart = 0) return the whole chapter. */
export async function getPassage(ref: ScriptureRef): Promise<Verse[]> {
  if (!ref.verseStart) return getChapter(ref.book, ref.chapter);
  const db = await getBible();
  return db.getAllAsync<Verse>(
    'SELECT id, book, chapter, verse, text FROM verses WHERE id BETWEEN ? AND ? ORDER BY id',
    verseId(ref.book, ref.chapter, ref.verseStart),
    verseId(ref.book, ref.chapter, ref.verseEnd || ref.verseStart),
  );
}

export async function passageText(ref: ScriptureRef, withNumbers = false): Promise<string> {
  const verses = await getPassage(ref);
  return verses.map((v) => (withNumbers ? `${v.verse} ${v.text}` : v.text)).join(' ');
}

/** Checks the reference exists in the bundled text; clamps an over-long range. */
export async function validateRef(ref: ScriptureRef): Promise<ScriptureRef | null> {
  try {
    bookById(ref.book);
  } catch {
    return null;
  }
  const n = await verseCount(ref.book, ref.chapter);
  if (!n) return null;
  if (!ref.verseStart) return ref;
  if (ref.verseStart > n) return null;
  return { ...ref, verseEnd: Math.min(Math.max(ref.verseEnd, ref.verseStart), n) };
}

export type SearchHit = Verse & { snippet: string };

/** Full-text search (porter-stemmed). Accepts plain words; quotes become a phrase search. */
export async function searchBible(query: string, opts: { limit?: number; testament?: 'OT' | 'NT'; book?: number } = {}): Promise<SearchHit[]> {
  const db = await getBible();
  const fts = hasFts5();
  const q = fts ? toFtsQuery(query) : '';
  const terms = fts ? [] : likeTerms(query);
  if (fts ? !q : !terms.length) return [];
  const where: string[] = fts ? ['verses_fts MATCH ?'] : terms.map(() => 'v.text LIKE ?');
  const params: (string | number)[] = fts ? [q] : terms.map((t) => `%${t}%`);
  if (opts.book) {
    where.push('v.book = ?');
    params.push(opts.book);
  } else if (opts.testament) {
    where.push(opts.testament === 'OT' ? 'v.book <= 39' : 'v.book >= 40');
  }
  params.push(opts.limit ?? 200);
  if (!fts) {
    const rows = await db.getAllAsync<Verse>(`SELECT v.id, v.book, v.chapter, v.verse, v.text FROM verses v WHERE ${where.join(' AND ')} ORDER BY v.id LIMIT ?`, ...params);
    return rows.map((r) => ({ ...r, snippet: likeSnippet(r.text, terms) }));
  }
  return db.getAllAsync<SearchHit>(
    `SELECT v.id, v.book, v.chapter, v.verse, v.text, snippet(verses_fts, 0, '\u0001', '\u0002', '…', 14) AS snippet
       FROM verses_fts JOIN verses v ON v.id = verses_fts.rowid
      WHERE ${where.join(' AND ')}
      ORDER BY v.id LIMIT ?`,
    ...params,
  );
}

/** Words, or one quoted phrase, for the LIKE fallback where FTS5 is missing. */
function likeTerms(input: string): string[] {
  const phrase = input.match(/^"(.+)"$/);
  if (phrase) return [phrase[1].replace(/["%_]/g, '').toLowerCase()].filter(Boolean);
  return input
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);
}

function toFtsQuery(input: string): string {
  const phrase = input.match(/^"(.+)"$/);
  if (phrase) return `"${phrase[1].replace(/"/g, '')}"`;
  const words = input
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 1);
  return words.map((w) => `"${w.replace(/'/g, '')}"*`).join(' AND ');
}

export type PassageCandidate = { ref: ScriptureRef; confidence: number; preview: string };

/**
 * Identify the passage on a scanned Bible page (BIB-04).
 * 1) An explicit reference in the OCR text wins ("JOHN 3" header + verse numbers, or "John 3:16").
 * 2) Otherwise match runs of words against the text with FTS phrase queries and vote.
 */
export async function identifyPassage(ocrLines: string[]): Promise<PassageCandidate[]> {
  const text = ocrLines.join(' ');
  const explicit = findReferences(text);
  const db = await getBible();
  const votes = new Map<number, number>();
  const words = text
    .replace(/\d+/g, ' ')
    .replace(/[^A-Za-z'\s]/g, ' ')
    .split(/\s+/)
    .map((w) => w.toLowerCase().replace(/'/g, ''))
    .filter((w) => w.length > 2);
  const phrases: string[] = [];
  for (let i = 0; i + 4 <= words.length && phrases.length < 16; i += 3) phrases.push(words.slice(i, i + 4).join(' '));
  for (const p of phrases) {
    const rows = hasFts5()
      ? await db.getAllAsync<{ id: number }>('SELECT rowid AS id FROM verses_fts WHERE verses_fts MATCH ? LIMIT 20', `"${p}"`)
      : await db.getAllAsync<{ id: number }>('SELECT id FROM verses WHERE text LIKE ? LIMIT 20', `%${p}%`);
    for (const r of rows) votes.set(r.id, (votes.get(r.id) ?? 0) + 1);
  }
  const ranked = [...votes.entries()].sort((a, b) => b[1] - a[1]);
  const candidates: PassageCandidate[] = [];
  const seenChapters = new Set<string>();
  for (const [id, score] of ranked) {
    const book = Math.floor(id / 1_000_000);
    const chapter = Math.floor((id % 1_000_000) / 1_000);
    const key = `${book}.${chapter}`;
    if (seenChapters.has(key)) continue;
    seenChapters.add(key);
    const inChapter = ranked.filter(([vid]) => Math.floor(vid / 1_000) === Math.floor(id / 1_000)).map(([vid]) => vid % 1_000);
    const ref = { book, chapter, verseStart: Math.min(...inChapter), verseEnd: Math.max(...inChapter) };
    const total = inChapter.reduce((s, v) => s + (votes.get(book * 1_000_000 + chapter * 1_000 + v) ?? 0), 0);
    candidates.push({ ref, confidence: Math.min(1, total / Math.max(1, phrases.length)), preview: formatRef(ref) });
    if (candidates.length >= 3) break;
    void score;
  }
  if (explicit.length) {
    const e = explicit[0].ref;
    const ref = e.verseStart ? e : candidates.find((c) => c.ref.book === e.book && c.ref.chapter === e.chapter)?.ref ?? { ...e, verseStart: 1, verseEnd: 1 };
    return [{ ref, confidence: 0.95, preview: formatRef(ref) }, ...candidates.filter((c) => c.ref.book !== ref.book || c.ref.chapter !== ref.chapter)].slice(0, 3);
  }
  return candidates;
}

/** Curated, widely loved verses for the offline verse of the day. */
const DAILY: [number, number, number, number][] = [
  [43, 3, 16, 16], [19, 23, 1, 3], [45, 8, 28, 28], [50, 4, 6, 7], [23, 41, 10, 10], [20, 3, 5, 6], [24, 29, 11, 11],
  [40, 11, 28, 30], [58, 11, 1, 1], [19, 46, 1, 1], [6, 1, 9, 9], [46, 13, 4, 7], [62, 4, 18, 18], [43, 14, 27, 27],
  [19, 119, 105, 105], [50, 4, 13, 13], [23, 40, 31, 31], [45, 12, 2, 2], [49, 2, 8, 9], [48, 5, 22, 23], [59, 1, 5, 5],
  [60, 5, 7, 7], [19, 34, 18, 18], [25, 3, 22, 23], [40, 6, 33, 34], [43, 15, 5, 5], [55, 1, 7, 7], [58, 12, 1, 2],
  [19, 37, 4, 5], [33, 6, 8, 8], [5, 31, 8, 8], [19, 27, 1, 1], [45, 15, 13, 13], [47, 5, 17, 17], [51, 3, 23, 24],
  [62, 1, 9, 9], [19, 91, 1, 2], [20, 16, 3, 3], [36, 3, 17, 17], [43, 8, 12, 12], [40, 5, 14, 16], [42, 6, 31, 31],
  [44, 1, 8, 8], [45, 5, 8, 8], [47, 12, 9, 9], [48, 2, 20, 20], [49, 4, 32, 32], [50, 1, 6, 6], [51, 3, 12, 14],
  [52, 5, 16, 18], [54, 4, 12, 12], [58, 4, 16, 16], [59, 4, 8, 8], [60, 3, 15, 15], [61, 1, 3, 3], [66, 21, 4, 4],
  [19, 139, 14, 14], [19, 51, 10, 10], [23, 26, 3, 3], [24, 33, 3, 3], [27, 2, 22, 22], [28, 6, 6, 6], [32, 2, 9, 9],
];

export function dailyVerseRef(date = new Date()): ScriptureRef {
  const start = new Date(date.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((date.getTime() - start.getTime()) / 86_400_000);
  const [book, chapter, verseStart, verseEnd] = DAILY[dayOfYear % DAILY.length];
  return { book, chapter, verseStart, verseEnd };
}
