import type { ScriptureRef } from '@/src/api/contract';
import { ALIAS_INDEX, BOOKS, bookById } from '@/src/bible/books';

export type { ScriptureRef };

/** Chapter-only references use verseStart = 0 and verseEnd = 0. */
export type LooseRef = ScriptureRef;

const ORDINALS: [RegExp, string][] = [
  [/\b(first|1st|i)\s+(?=[a-z])/g, '1 '],
  [/\b(second|2nd|ii)\s+(?=[a-z])/g, '2 '],
  [/\b(third|3rd|iii)\s+(?=[a-z])/g, '3 '],
];

/** Lowercase, strip punctuation that isn't a separator, normalise ordinals and dashes. */
export function normalize(input: string): string {
  let s = input
    .toLowerCase()
    .replace(/[–—‒]/g, '-')
    .replace(/\./g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  for (const [re, rep] of ORDINALS) s = s.replace(re, rep);
  // "1john" → "1 john"
  s = s.replace(/\b([123])([a-z])/g, '$1 $2');
  return s;
}

function matchBookAtStart(s: string): { id: number; rest: string } | null {
  for (const [alias, id] of ALIAS_INDEX) {
    if (s === alias || s.startsWith(`${alias} `) || (s.startsWith(alias) && /^\d/.test(s.slice(alias.length)))) {
      return { id, rest: s.slice(alias.length).trim() };
    }
  }
  return null;
}

/**
 * Parse a single typed reference: "John 3:16", "jn 3 16", "1 cor 13:4-7", "ps 23",
 * "romans 8.28", "first john 1 9", "Genesis 1". Returns null when it isn't one.
 * Verse numbers are not checked against the text here; use validateRef for that.
 */
export function parseReference(input: string): LooseRef | null {
  const s = normalize(input);
  const m = matchBookAtStart(s);
  if (!m) return null;
  const book = bookById(m.id);
  const rest = m.rest.replace(/\bchapter\b/g, ' ').replace(/\bverses?\b/g, ':').replace(/\s*:\s*/g, ':').trim();
  if (!rest) return book.chapters === 1 ? { book: book.id, chapter: 1, verseStart: 0, verseEnd: 0 } : null;
  const r = rest.match(/^(\d{1,3})(?:[:\s](\d{1,3})(?:\s*-\s*(\d{1,3}))?)?\s*$/);
  if (!r) {
    // Single-chapter books allow "Jude 3" to mean verse 3.
    return null;
  }
  let chapter = Number(r[1]);
  let verseStart = r[2] ? Number(r[2]) : 0;
  let verseEnd = r[3] ? Number(r[3]) : verseStart;
  if (book.chapters === 1 && !r[2]) {
    verseStart = chapter;
    verseEnd = chapter;
    chapter = 1;
  }
  if (chapter < 1 || chapter > book.chapters) return null;
  if (verseEnd < verseStart) verseEnd = verseStart;
  return { book: book.id, chapter, verseStart, verseEnd };
}

/**
 * Find references inside free text ("as Paul says in Romans 8:28, and John 3:16-18…").
 * Returns refs with the character span they came from.
 */
export function findReferences(text: string): { ref: LooseRef; index: number; length: number; raw: string }[] {
  const out: { ref: LooseRef; index: number; length: number; raw: string }[] = [];
  const re =
    /\b((?:[123]|i{1,3}|first|second|third)\s*)?([A-Za-z]{2,}(?:\s+of\s+(?:Solomon|Songs))?)\.?\s+(\d{1,3})(?:\s*[:.]\s*(\d{1,3})(?:\s*[-–]\s*(\d{1,3}))?)?/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const raw = m[0];
    const ref = parseReference(raw);
    // Require a verse for references found in prose to avoid "John 3 times" false positives,
    // except for Psalms where chapter-only mentions are common.
    if (ref && (ref.verseStart > 0 || ref.book === 19)) out.push({ ref, index: m.index, length: raw.length, raw });
  }
  return out;
}

export function refKey(r: ScriptureRef): string {
  return `${r.book}.${r.chapter}.${r.verseStart}-${r.verseEnd}`;
}

export function verseId(book: number, chapter: number, verse: number): number {
  return book * 1_000_000 + chapter * 1_000 + verse;
}

export function splitVerseId(id: number): { book: number; chapter: number; verse: number } {
  return { book: Math.floor(id / 1_000_000), chapter: Math.floor((id % 1_000_000) / 1_000), verse: id % 1_000 };
}

export function formatRef(r: ScriptureRef, opts: { short?: boolean } = {}): string {
  const b = bookById(r.book);
  let name = opts.short ? b.short : b.name;
  if (b.id === 19 && !opts.short) name = 'Psalm';
  if (!r.verseStart) return b.chapters === 1 ? b.name : `${name} ${r.chapter}`;
  const chapterPart = b.chapters === 1 ? '' : `${r.chapter}:`;
  const verses = r.verseEnd > r.verseStart ? `${r.verseStart}–${r.verseEnd}` : `${r.verseStart}`;
  return `${name} ${chapterPart}${verses}`;
}

export function sameRef(a: ScriptureRef, b: ScriptureRef) {
  return a.book === b.book && a.chapter === b.chapter && a.verseStart === b.verseStart && a.verseEnd === b.verseEnd;
}

export function isValidBookChapter(book: number, chapter: number): boolean {
  const b = BOOKS[book - 1];
  return !!b && chapter >= 1 && chapter <= b.chapters;
}
