import type { ScriptureRef } from '../contract.js';
import { getBook, verseCount } from './canon.js';

/**
 * Returns the reference unchanged when it exists in the canon (book 1-66, chapter and
 * verses within KJV counts, verseEnd >= verseStart), otherwise null. Every reference the
 * server returns must pass through here.
 */
export function validateRef(ref: ScriptureRef): ScriptureRef | null {
  const { book, chapter, verseStart, verseEnd } = ref;
  if (![book, chapter, verseStart, verseEnd].every(Number.isInteger)) return null;
  const max = verseCount(book, chapter);
  if (max === undefined) return null;
  if (verseStart < 1 || verseStart > max) return null;
  if (verseEnd < verseStart || verseEnd > max) return null;
  return { book, chapter, verseStart, verseEnd };
}

export function isValidRef(ref: ScriptureRef): boolean {
  return validateRef(ref) !== null;
}

/** The whole chapter as a reference (verse 1 to the last verse), or null if it doesn't exist. */
export function wholeChapter(book: number, chapter: number): ScriptureRef | null {
  const max = verseCount(book, chapter);
  return max === undefined ? null : { book, chapter, verseStart: 1, verseEnd: max };
}

export function isWholeChapter(ref: ScriptureRef): boolean {
  return ref.verseStart === 1 && ref.verseEnd === verseCount(ref.book, ref.chapter);
}

/** "John 3:16", "Romans 8:28-30", "Psalm 23" (whole chapter), "Jude 1:24". */
export function formatRef(ref: ScriptureRef): string {
  const book = getBook(ref.book);
  if (!book) return `${ref.book} ${ref.chapter}:${ref.verseStart}`;
  const name = ref.book === 19 ? 'Psalm' : book.name;
  if (isWholeChapter(ref) && book.chapters > 1) return `${name} ${ref.chapter}`;
  const verses = ref.verseEnd > ref.verseStart ? `${ref.verseStart}-${ref.verseEnd}` : `${ref.verseStart}`;
  return `${name} ${ref.chapter}:${verses}`;
}

export function refKey(ref: ScriptureRef): string {
  return `${ref.book}.${ref.chapter}.${ref.verseStart}-${ref.verseEnd}`;
}

export function refsOverlap(a: ScriptureRef, b: ScriptureRef): boolean {
  return a.book === b.book && a.chapter === b.chapter && a.verseStart <= b.verseEnd && b.verseStart <= a.verseEnd;
}

/** Removes exact duplicates, keeping the first occurrence. */
export function dedupeRefs(refs: ScriptureRef[]): ScriptureRef[] {
  const seen = new Set<string>();
  const out: ScriptureRef[] = [];
  for (const r of refs) {
    const k = refKey(r);
    if (!seen.has(k)) {
      seen.add(k);
      out.push(r);
    }
  }
  return out;
}
