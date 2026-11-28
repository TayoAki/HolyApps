/**
 * Deterministic Bible reference parser for transcripts, typed notes and model output.
 *
 * Recognises written and spoken forms, for example:
 *   "John 3:16", "Rom. 8:28-30", "Romans 8.28", "Ps 23", "1Cor 13:4-7", "II Kings 2:11",
 *   "John chapter three verse sixteen", "First Corinthians thirteen", "Romans eight twenty-eight",
 *   "John 3, verses 16 and 17", "Jude 24", "Romans 8:28; 12:1-2".
 *
 * Every reference it returns has been validated against canonical chapter/verse counts.
 */
import type { ScriptureRef } from '../contract.js';
import { BOOKS, getBook, type CanonBook } from './canon.js';
import { readNumber, type NumberRead } from './numbers.js';
import { validateRef, wholeChapter } from './validate.js';

export type FoundRef = {
  ref: ScriptureRef;
  /** Character offsets of the matched text, book name through the last number. */
  start: number;
  end: number;
  text: string;
  /**
   * "low" for bare chapter-only mentions of books whose names are also everyday words or
   * names ("Mark 4", "Acts 2"). Callers treat those as hints, not facts.
   */
  confidence: 'high' | 'low';
};

export type ParseOptions = {
  /**
   * The whole input is expected to be a reference (model output such as "romans 8:28").
   * Relaxes the casing and ambiguity rules meant for free text.
   */
  lenient?: boolean;
};

// ---------------------------------------------------------------------------------------
// Alias table, built from canon.json.

type AliasTarget = { book: CanonBook; ordinal: number | null };

// Order matters: "1st Samuel" must not split as "1" + "st Samuel".
const ORDINAL_PREFIX = /^(?:([123])(?:st|nd|rd)\s+|([123])\s*|(I{1,3})\s+|(First|Second|Third)\s+)(.+)$/i;
const ORDINAL_WORDS: Record<string, number> = { first: 1, second: 2, third: 3, i: 1, ii: 2, iii: 3 };

function splitOrdinal(s: string): { ordinal: number | null; base: string } {
  const m = ORDINAL_PREFIX.exec(s.trim());
  if (!m) return { ordinal: null, base: s.trim() };
  const ord = m[1] ?? m[2] ?? m[3] ?? m[4] ?? '';
  const n = /^\d$/.test(ord) ? Number(ord) : ORDINAL_WORDS[ord.toLowerCase()];
  return { ordinal: n ?? null, base: m[5]!.trim() };
}

const normAlias = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();

/** Names that are not abbreviations, so a following "." ends a sentence rather than an abbreviation. */
const FULL_NAMES = new Set<string>(['psalm', 'song', 'revelations', 'canticles', 'qoheleth', 'apocalypse', 'song of songs']);

const ALIASES = new Map<string, AliasTarget[]>();
const ABBREVIATION_ALIASES = new Set<string>();

for (const book of BOOKS) {
  const { ordinal, base } = splitOrdinal(book.name);
  const add = (alias: string, isAbbrev: boolean) => {
    const key = normAlias(alias);
    const list = ALIASES.get(key) ?? [];
    if (!list.some((t) => t.book.id === book.id)) list.push({ book, ordinal });
    ALIASES.set(key, list);
    if (isAbbrev && !FULL_NAMES.has(key)) ABBREVIATION_ALIASES.add(key);
  };
  add(base, false);
  for (const abbr of book.abbreviations) {
    const split = splitOrdinal(abbr);
    if (ordinal !== null && split.ordinal !== ordinal) {
      throw new Error(`Abbreviation "${abbr}" does not match the ordinal of ${book.name}`);
    }
    add(ordinal !== null ? split.base : abbr, true);
  }
}
// Never treat a full book name as an abbreviation, even when another book abbreviates to it.
for (const book of BOOKS) ABBREVIATION_ALIASES.delete(normAlias(splitOrdinal(book.name).base));

/** Aliases that are everyday English words; in lowercase they need an explicit verse ("acts 2:38"). */
const WORDLIKE = new Set([
  'job', 'acts', 'act', 'mark', 'mar', 'numbers', 'num', 'judges', 'kings', 'song', 'proverbs', 'pro',
  'lamentations', 'lam', 'revelation', 'revelations', 'rev', 'romans', 'hebrews', 'jon', 'jud', 'phil',
  'col', 'gal', 'dan', 'tim', 'sam', 'pet', 'rom', 'gen', 'ex', 'exo', 'is', 'am', 'es',
]);
/** Book names that are also people's names; "Mark one thing" must not become Mark 1. */
const PERSON_NAMES = new Set([
  'john', 'mark', 'luke', 'matthew', 'james', 'jude', 'ruth', 'daniel', 'joel', 'amos', 'titus', 'esther',
  'jonah', 'micah', 'ezra', 'hosea', 'nahum', 'job', 'obadiah', 'zechariah', 'malachi', 'haggai', 'samuel',
  'timothy', 'peter', 'joshua', 'isaiah', 'jeremiah', 'ezekiel', 'nehemiah', 'phil', 'dan', 'sam', 'tim', 'pete',
]);

function escapeRe(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
}

const NAME_ALTERNATION = [...ALIASES.keys()]
  .sort((a, b) => b.length - a.length)
  .map(escapeRe)
  .join('|');

const BOOK_RE = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(?:(?<ord>[123](?:st|nd|rd)?|iii|ii|i|first|second|third)\s*)?(?<name>${NAME_ALTERNATION})(?<dot>\.)?(?![\p{L}])`,
  'giud',
);

/** A numbered book name right after a number: in "Romans 12 1 Corinthians 13" the "1" is not a verse. */
const NUMBERED_BOOK_AHEAD = new RegExp(
  String.raw`^[ \t]*(?:${[...ALIASES.entries()]
    .filter(([, targets]) => targets.some((t) => t.ordinal !== null))
    .map(([alias]) => alias)
    .sort((a, b) => b.length - a.length)
    .map(escapeRe)
    .join('|')})(?![\p{L}])`,
  'iu',
);

// ---------------------------------------------------------------------------------------
// Tail grammar (everything after the book name).

const sticky = (src: string, flags = '') => new RegExp(src, `y${flags}`);
const LEAD = sticky(String.raw`[ \t]*(?:,[ \t]*)?`);
const CHAPTER_KW = sticky(String.raw`(?:chapters?|chap|ch)\.?[ \t]*`, 'i');
const COLON = sticky(String.raw`[ \t]*:[ \t]*`);
const DOT_VERSE = sticky(String.raw`\.(?=\d)`);
const VERSE_KW = sticky(String.raw`[ \t]*(?:,[ \t]*)?(?:and[ \t]+)?(?:verses|verse|vv\.?|vs\.?|v\.?)[ \t]*`, 'i');
const COMMA = sticky(String.raw`[ \t]*,[ \t]*`);
const SPACE = sticky(String.raw`[ \t]+`);
const RANGE = sticky(String.raw`[ \t]*(?:-|–|—|through|thru|to|until)[ \t]*`, 'i');
const AND = sticky(String.raw`[ \t]*(?:and|&)[ \t]*`, 'i');
const LIST_SEP = sticky(String.raw`[ \t]*(?:;|,|and|&)[ \t]*`, 'i');

function at(re: RegExp, text: string, pos: number): number {
  re.lastIndex = pos;
  const m = re.exec(text);
  return m ? pos + m[0].length : -1;
}

type Extra = { chapter: number; verseStart: number; verseEnd: number; end: number };

type Tail = {
  chapter: NumberRead;
  verseStart?: number;
  verseEnd?: number;
  /** Set when a range runs into the next chapter ("John 3:16-4:2"). */
  endChapter?: number;
  /** Offset after the chapter number, used when the verse part turns out invalid. */
  chapterEnd: number;
  end: number;
  hasVerseMarker: boolean;
  hasChapterKw: boolean;
  bare: boolean;
  wordsOnly: boolean;
  extras: Extra[];
};

function readRange(text: string, pos: number, verse: number): { verseEnd: number; endChapter?: number; end: number } | null {
  const q = at(RANGE, text, pos);
  if (q >= 0) {
    const n3 = readNumber(text, q);
    if (n3) {
      const c = at(COLON, text, n3.end);
      const n4 = c >= 0 ? readNumber(text, c) : null;
      if (n4) return { verseEnd: n4.value, endChapter: n3.value, end: n4.end };
      if (n3.value >= verse) return { verseEnd: n3.value, end: n3.end };
    }
  }
  const a = at(AND, text, pos);
  if (a >= 0) {
    const n3 = readNumber(text, a);
    if (n3 && n3.value === verse + 1 && at(COLON, text, n3.end) < 0) return { verseEnd: n3.value, end: n3.end };
  }
  return null;
}

function parseTail(text: string, pos: number, book: CanonBook): Tail | null {
  let p = at(LEAD, text, pos);
  if (p < 0) p = pos;
  let hasChapterKw = false;
  const ck = at(CHAPTER_KW, text, p);
  if (ck >= 0 && readNumber(text, ck)) {
    p = ck;
    hasChapterKw = true;
  }
  const n1 = readNumber(text, p);
  if (!n1) return null;

  const tail: Tail = {
    chapter: n1,
    chapterEnd: n1.end,
    end: n1.end,
    hasVerseMarker: false,
    hasChapterKw,
    bare: false,
    wordsOnly: n1.kind === 'words',
    extras: [],
  };

  let n2: NumberRead | null = null;
  let q: number;
  if ((q = at(COLON, text, n1.end)) >= 0 && (n2 = readNumber(text, q))) {
    tail.hasVerseMarker = true;
  } else if (n1.kind === 'digits' && (q = at(DOT_VERSE, text, n1.end)) >= 0 && (n2 = readNumber(text, q)) && n2.kind === 'digits') {
    tail.hasVerseMarker = true; // "Romans 8.28"
  } else if ((q = at(VERSE_KW, text, n1.end)) >= 0 && (n2 = readNumber(text, q))) {
    tail.hasVerseMarker = true;
  } else if (
    (q = at(COMMA, text, n1.end)) >= 0 &&
    (n2 = readNumber(text, q)) &&
    n2.kind === 'digits' &&
    n2.value > book.chapters
  ) {
    // "Romans 8, 28": 28 cannot be a chapter of Romans, so it is a verse.
    tail.hasVerseMarker = true;
  } else if (
    (q = at(SPACE, text, n1.end)) >= 0 &&
    (n2 = readNumber(text, q)) &&
    n2.kind === n1.kind &&
    at(COLON, text, n2.end) < 0 &&
    !(n2.kind === 'digits' && n2.value <= 3 && NUMBERED_BOOK_AHEAD.test(text.slice(n2.end, n2.end + 20)))
  ) {
    tail.bare = true; // "John 3 16", "John three sixteen"
  } else {
    n2 = null;
  }

  if (n2) {
    tail.verseStart = n2.value;
    tail.verseEnd = n2.value;
    tail.end = n2.end;
    tail.wordsOnly = tail.wordsOnly && n2.kind === 'words';
    const range = readRange(text, n2.end, n2.value);
    if (range) {
      tail.verseEnd = range.verseEnd;
      if (range.endChapter !== undefined) tail.endChapter = range.endChapter;
      tail.end = range.end;
    }
    // Lists in the same book: "Romans 8:28; 12:1-2", "John 3:16, 18".
    let cursor = tail.end;
    for (let i = 0; i < 8; i++) {
      const s = at(LIST_SEP, text, cursor);
      if (s < 0) break;
      const nA = readNumber(text, s);
      if (!nA) break;
      const c = at(COLON, text, nA.end);
      const nB = c >= 0 ? readNumber(text, c) : null;
      if (nB) {
        const r = readRange(text, nB.end, nB.value);
        tail.extras.push({ chapter: nA.value, verseStart: nB.value, verseEnd: r?.verseEnd ?? nB.value, end: r?.end ?? nB.end });
        cursor = r?.end ?? nB.end;
        continue;
      }
      const sepText = text.slice(cursor, s);
      const prev = tail.extras.at(-1) ?? { chapter: n1.value, verseEnd: tail.verseEnd! };
      if (!sepText.includes(';') && nA.kind === 'digits' && nA.value > prev.verseEnd) {
        const r = readRange(text, nA.end, nA.value);
        tail.extras.push({ chapter: prev.chapter, verseStart: nA.value, verseEnd: r?.verseEnd ?? nA.value, end: r?.end ?? nA.end });
        cursor = r?.end ?? nA.end;
        continue;
      }
      break;
    }
  } else {
    // Chapter range ("Genesis 1-3", "chapters 1 through 3"): keep the first chapter.
    const r = at(RANGE, text, n1.end);
    const n3 = r >= 0 ? readNumber(text, r) : null;
    if (n3 && n3.value > n1.value && n3.kind === n1.kind) tail.end = n3.end;
  }
  return tail;
}

// ---------------------------------------------------------------------------------------

function splitDigits(book: CanonBook, digits: string): ScriptureRef | null {
  // "John 316" (from "John three sixteen") → John 3:16 when exactly one split is valid.
  const candidates: ScriptureRef[] = [];
  for (let i = 1; i < digits.length; i++) {
    if (digits[i] === '0') continue;
    const r = validateRef({ book: book.id, chapter: Number(digits.slice(0, i)), verseStart: Number(digits.slice(i)), verseEnd: Number(digits.slice(i)) });
    if (r) candidates.push(r);
  }
  return candidates.length === 1 ? candidates[0]! : null;
}

function buildRef(book: CanonBook, chapter: number, verseStart?: number, verseEnd?: number, endChapter?: number): ScriptureRef | null {
  if (verseStart === undefined) return wholeChapter(book.id, chapter);
  let end = verseEnd ?? verseStart;
  if (endChapter !== undefined && endChapter > chapter) {
    // Contract refs stay within one chapter; clip "John 3:16-4:2" to John 3:16-36.
    end = book.verses[chapter - 1] ?? end;
  } else if (endChapter !== undefined && endChapter < chapter) {
    return null;
  }
  return validateRef({ book: book.id, chapter, verseStart, verseEnd: end });
}

export function findReferences(text: string, opts: ParseOptions = {}): FoundRef[] {
  const out: FoundRef[] = [];
  const lenient = opts.lenient === true;
  BOOK_RE.lastIndex = 0;
  let m: RegExpExecArray | null;

  while ((m = BOOK_RE.exec(text))) {
    const groups = m.groups!;
    const indices = m.indices!.groups!;
    const nameText = groups.name!;
    const alias = normAlias(nameText);
    const targets = ALIASES.get(alias);
    const nameStart = indices.name![0];
    const nameEnd = indices.name![1];
    if (!targets) continue;

    let ordinal: number | null = null;
    const ordText = groups.ord;
    if (ordText) {
      const isRoman = /^i+$/i.test(ordText);
      if (!isRoman || ordText === ordText.toUpperCase()) {
        ordinal = /^\d/.test(ordText) ? Number(ordText[0]) : ORDINAL_WORDS[ordText.toLowerCase()] ?? null;
      }
    }
    let target = targets.find((t) => t.ordinal === ordinal);
    let start = m.index;
    if (!target && ordinal !== null) {
      // The number belonged to the previous sentence ("verse 1 Romans 8"), not to this book.
      target = targets.find((t) => t.ordinal === null);
      ordinal = null;
      start = nameStart;
    } else if (ordinal === null) {
      start = nameStart;
    }
    if (!target) continue; // e.g. "Corinthians 13" with no 1 or 2
    const { book } = target;

    const isAbbrev = ABBREVIATION_ALIASES.has(alias);
    const afterName = groups.dot && isAbbrev ? nameEnd + 1 : nameEnd;
    const tail = parseTail(text, afterName, book);
    if (!tail) {
      BOOK_RE.lastIndex = nameEnd;
      continue;
    }

    const capitalized = /^\p{Lu}/u.test(nameText);
    const short = alias.replace(/\s/g, '').length <= 2;
    const explicitVerse = tail.hasVerseMarker;
    if (!lenient) {
      if (short && (!capitalized || (!explicitVerse && alias !== 'ps'))) {
        BOOK_RE.lastIndex = nameEnd;
        continue;
      }
      if (ordinal === null && WORDLIKE.has(alias) && !capitalized && !explicitVerse) {
        BOOK_RE.lastIndex = nameEnd;
        continue;
      }
      if (ordinal === null && PERSON_NAMES.has(alias) && tail.wordsOnly && !explicitVerse && !tail.hasChapterKw && !tail.bare) {
        BOOK_RE.lastIndex = nameEnd;
        continue; // "Mark one thing", "James two"
      }
    }

    let ref: ScriptureRef | null = null;
    let end = tail.end;
    let usedVerse = tail.verseStart !== undefined;
    const chapter = tail.chapter.value;
    if (tail.verseStart === undefined && book.chapters === 1 && chapter > 1) {
      ref = buildRef(book, 1, chapter, chapter); // "Jude 24" → Jude 1:24
      usedVerse = true;
    } else if (tail.verseStart === undefined && tail.chapter.kind === 'digits' && chapter > book.chapters && chapter >= 100 && book.chapters < 100) {
      // "John 316" → John 3:16. Never "Romans 17" → 1:7, and never in Psalms, where 3-digit chapters are real.
      ref = splitDigits(book, String(chapter));
      usedVerse = ref !== null;
    } else {
      ref = buildRef(book, chapter, tail.verseStart, tail.verseEnd, tail.endChapter);
      if (!ref && tail.bare) {
        // "Psalm 23 50 times": the second number was not a verse.
        ref = wholeChapter(book.id, chapter);
        end = tail.chapterEnd;
        usedVerse = false;
      }
    }
    if (!ref) {
      BOOK_RE.lastIndex = Math.max(nameEnd, tail.chapterEnd);
      continue;
    }

    // Chapter-only mentions of names like "Mark 4" or "Acts 2" are plausible but unproven.
    const ambiguousName =
      ordinal === null && (WORDLIKE.has(alias) || PERSON_NAMES.has(alias) || alias.length <= 3) && alias !== 'ps' && alias !== 'psa';
    const confidence: FoundRef['confidence'] =
      ambiguousName && !explicitVerse && !tail.hasChapterKw && !usedVerse ? 'low' : 'high';
    out.push({ ref, start, end, text: text.slice(start, end), confidence });

    if (end === tail.end) {
      for (const x of tail.extras) {
        const extra = buildRef(book, x.chapter, x.verseStart, x.verseEnd);
        if (extra) out.push({ ref: extra, start, end: x.end, text: text.slice(start, x.end), confidence: 'high' });
        end = x.end;
      }
    }
    BOOK_RE.lastIndex = end;
  }
  return out;
}

/** Parses a string that should be exactly one reference, such as model output "Romans 8:28-30". */
export function parseRefString(input: string): ScriptureRef | null {
  const s = input.trim();
  if (!s || s.length > 80) return null;
  const found = findReferences(s, { lenient: true });
  const first = found[0];
  if (!first) return null;
  // Allow light decoration ("(Romans 8:28)", "Romans 8:28 KJV") but not a reference buried in prose.
  if (first.start > 3) return null;
  return first.ref;
}

/** All distinct references in free text (chat replies, notes), in order of first mention. */
export function extractRefs(text: string, opts: ParseOptions = {}): ScriptureRef[] {
  const seen = new Set<string>();
  const out: ScriptureRef[] = [];
  for (const f of findReferences(text, opts)) {
    const k = `${f.ref.book}.${f.ref.chapter}.${f.ref.verseStart}-${f.ref.verseEnd}`;
    if (!seen.has(k)) {
      seen.add(k);
      out.push(f.ref);
    }
  }
  return out;
}

export function bookName(id: number): string | undefined {
  return getBook(id)?.name;
}
