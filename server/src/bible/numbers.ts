/**
 * Reads English number words ("three", "twenty-eight", "one hundred and nineteen") from a
 * position in a string. Used by the reference parser for spoken references such as
 * "John chapter three verse sixteen". Adjacent numbers stay separate: "eight twenty-eight"
 * reads as 8 then 28, and "one hundred nineteen one hundred five" as 119 then 105.
 */

const UNITS: Record<string, number> = {
  zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9,
};
const TEENS: Record<string, number> = {
  ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16,
  seventeen: 17, eighteen: 18, nineteen: 19,
};
const TENS: Record<string, number> = {
  twenty: 20, thirty: 30, forty: 40, fourty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
};

export function isNumberWord(word: string): boolean {
  const w = word.toLowerCase();
  return w in UNITS || w in TEENS || w in TENS || w === 'hundred';
}

export type NumberRead = { value: number; end: number; kind: 'digits' | 'words' };

const WORD_AT = /[A-Za-z]+/y;
const DIGITS_AT = /\d+/y;

function wordAt(text: string, pos: number): string | null {
  WORD_AT.lastIndex = pos;
  const m = WORD_AT.exec(text);
  return m ? m[0] : null;
}

type State = 'start' | 'unit' | 'teen' | 'ten' | 'hundred' | 'hundredAnd' | 'done';

/** Reads number words starting exactly at `pos`. Returns null when there is no number word there. */
export function readNumberWords(text: string, pos: number): NumberRead | null {
  let value = 0;
  let state: State = 'start';
  let end = pos;
  let cursor = pos;

  for (;;) {
    const raw = wordAt(text, cursor);
    if (!raw) break;
    const w = raw.toLowerCase();
    const after = cursor + raw.length;
    let next: State | null = null;

    if (w === 'a' && state === 'start') {
      // "a hundred and three"
      const gap = skipNumberGap(text, after, 'start');
      if (gap !== null && wordAt(text, gap)?.toLowerCase() === 'hundred') {
        value = 1;
        state = 'unit';
        cursor = gap;
        continue;
      }
      break;
    } else if (w in UNITS) {
      const u = UNITS[w]!;
      if (state === 'start') { value = u; next = 'unit'; }
      else if (state === 'ten' || state === 'hundred' || state === 'hundredAnd') { value += u; next = 'done'; }
    } else if (w in TEENS) {
      const t = TEENS[w]!;
      if (state === 'start') { value = t; next = 'teen'; }
      else if (state === 'hundred' || state === 'hundredAnd') { value += t; next = 'done'; }
    } else if (w in TENS) {
      const t = TENS[w]!;
      if (state === 'start') { value = t; next = 'ten'; }
      else if (state === 'hundred' || state === 'hundredAnd') { value += t; next = 'ten'; }
    } else if (w === 'hundred') {
      if (state === 'unit' && value >= 1 && value <= 9) { value *= 100; next = 'hundred'; }
      else if (state === 'start') { value = 100; next = 'hundred'; }
    } else if (w === 'and' && state === 'hundred') {
      // Only part of the number when another number word follows: "one hundred and five".
      const gap = skipNumberGap(text, after, 'hundredAnd');
      const peek = gap === null ? null : wordAt(text, gap);
      if (peek && (peek.toLowerCase() in UNITS || peek.toLowerCase() in TEENS || peek.toLowerCase() in TENS)) {
        state = 'hundredAnd';
        cursor = gap!;
        continue;
      }
    }

    if (next === null) break;
    state = next;
    end = after;
    if (state === 'done') break;
    const gap = skipNumberGap(text, after, state);
    if (gap === null) break;
    cursor = gap;
  }

  return state === 'start' ? null : { value, end, kind: 'words' };
}

/**
 * Whitespace (or a single hyphen after a tens word, as in "twenty-eight") may sit between
 * the words of one number. Punctuation such as "," or ":" ends the number.
 */
function skipNumberGap(text: string, pos: number, state: State): number | null {
  let p = pos;
  if (state === 'ten' && text[p] === '-') return p + 1;
  let sawSpace = false;
  while (p < text.length && (text[p] === ' ' || text[p] === '\t' || text[p] === '\n')) {
    p++;
    sawSpace = true;
  }
  return sawSpace ? p : null;
}

/** Reads digits or number words at `pos` (no leading whitespace). */
export function readNumber(text: string, pos: number, maxDigits = 6): NumberRead | null {
  DIGITS_AT.lastIndex = pos;
  const d = DIGITS_AT.exec(text);
  if (d) {
    if (d[0].length > maxDigits) return null;
    // "3rd", "16th" are ordinals, not references.
    if (/^(st|nd|rd|th)\b/i.test(text.slice(pos + d[0].length, pos + d[0].length + 3))) return null;
    return { value: Number(d[0]), end: pos + d[0].length, kind: 'digits' };
  }
  return readNumberWords(text, pos);
}
