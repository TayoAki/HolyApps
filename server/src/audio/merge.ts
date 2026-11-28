import type { TranscriptSegment } from '../contract.js';

/** One transcribed chunk. Segment times are relative to the chunk's own start. */
export type ChunkTranscript = {
  /** Where the chunk sits in the full audio, in ms. */
  startMs: number;
  endMs: number;
  segments: RawSegment[];
};

export type RawSegment = {
  startMs: number;
  endMs: number;
  text: string;
  /** Whisper verbose_json quality signals, when the provider returns them. */
  noSpeechProb?: number;
  avgLogprob?: number;
  compressionRatio?: number;
};

/**
 * Merges chunk transcripts into one timeline.
 *
 * Consecutive chunks overlap. Each overlap has a cut point at its middle: a segment belongs to
 * the chunk in which its midpoint falls on the right side of the cut. Words that appear on
 * both sides of a junction (the overlap transcribed twice) are removed from the start of the
 * later segment, and times are kept monotonic.
 */
export function mergeChunkTranscripts(chunks: ChunkTranscript[]): TranscriptSegment[] {
  const sorted = [...chunks].sort((a, b) => a.startMs - b.startMs);
  const out: TranscriptSegment[] = [];

  sorted.forEach((chunk, i) => {
    const prev = sorted[i - 1];
    const next = sorted[i + 1];
    const lo = prev ? (chunk.startMs + Math.min(prev.endMs, chunk.endMs)) / 2 : -Infinity;
    const hi = next ? (next.startMs + Math.min(chunk.endMs, next.endMs)) / 2 : Infinity;

    const owned = chunk.segments
      .map((s) => ({
        startMs: clamp(chunk.startMs + s.startMs, chunk.startMs, chunk.endMs),
        endMs: clamp(chunk.startMs + s.endMs, chunk.startMs, chunk.endMs),
        text: s.text.trim(),
      }))
      .filter((s) => s.text.length > 0)
      .filter((s) => {
        const mid = (s.startMs + Math.max(s.startMs, s.endMs)) / 2;
        return mid >= lo && mid < hi;
      });

    const last = out.at(-1);
    const first = owned[0];
    if (last && first && prev) {
      const fixed = dedupeJunction(last.text, first.text);
      last.text = fixed.prev;
      first.text = fixed.next;
      if (!last.text) out.pop();
      if (!first.text) owned.shift();
    }
    out.push(...owned);
  });

  // Monotonic, non-overlapping, integer milliseconds.
  const result: TranscriptSegment[] = [];
  for (const s of out) {
    const prevEnd = result.at(-1)?.endMs ?? 0;
    const startMs = Math.round(Math.max(s.startMs, prevEnd));
    const endMs = Math.round(Math.max(s.endMs, startMs));
    result.push({ startMs, endMs, text: s.text });
  }
  return result;
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

const normWord = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}']/gu, '');

function similar(a: string, b: string): boolean {
  if (a === b) return true;
  // A word cut at a chunk boundary ("wor" / "world").
  if (a.length >= 3 && b.length >= 3 && (a.startsWith(b) || b.startsWith(a))) return true;
  return a.length >= 5 && b.length >= 5 && editDistanceAtMostOne(a, b);
}

function editDistanceAtMostOne(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else {
      i++;
      j++;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

type Tokens = { raw: string[]; norm: string[]; idx: number[] };

function tokenize(text: string, take: 'head' | 'tail', maxWords: number): Tokens {
  const raw = text.split(/\s+/).filter(Boolean);
  const pairs = raw.map((w, i) => ({ n: normWord(w), i })).filter((p) => p.n);
  const kept = take === 'head' ? pairs.slice(0, maxWords) : pairs.slice(-maxWords);
  return { raw, norm: kept.map((p) => p.n), idx: kept.map((p) => p.i) };
}

/**
 * Removes the words transcribed twice at a junction between two chunks: the end of `prev`
 * repeated at the start of `next`. Long overlaps tolerate a misheard word or two; short ones
 * must match exactly. A word cut off by the boundary is handled on either side: a fragment
 * ending `prev` ("lo" before "loved") is dropped from `prev`, and a fragment starting `next`
 * ("orld" after "world") is dropped from `next`.
 */
export function dedupeJunction(prev: string, next: string, maxWords = 30): { prev: string; next: string } {
  const p = tokenize(prev, 'tail', maxWords);
  const n = tokenize(next, 'head', maxWords);
  const P = p.norm.length;

  for (let len = Math.min(P, n.norm.length); len >= 1; len--) {
    let matches = 0;
    let prevEndsWithFragment = false;
    for (let k = 0; k < len; k++) {
      const a = p.norm[P - len + k]!;
      const b = n.norm[k]!;
      if (a === b) matches++;
      else if (k === len - 1 && a.length >= (len === 1 ? 3 : 2) && b.startsWith(a)) {
        // The last word before the boundary was cut off: keep the full word from `next`.
        matches++;
        prevEndsWithFragment = true;
      } else if (similar(a, b) || (k === 0 && b.length >= 2 && a.endsWith(b))) matches++;
    }
    const ok = len >= 4 ? matches / len >= 0.75 : len >= 2 ? matches === len : matches === 1 && (n.norm[0]!.length >= 4 || prevEndsWithFragment);
    if (!ok) continue;
    if (prevEndsWithFragment) {
      const prevCut = p.idx[P - 1]!;
      const nextCut = len >= 2 ? n.idx[len - 2]! + 1 : 0;
      return { prev: p.raw.slice(0, prevCut).join(' ').trim(), next: n.raw.slice(nextCut).join(' ').trim() };
    }
    return { prev: prev.trim(), next: n.raw.slice(n.idx[len - 1]! + 1).join(' ').trim() };
  }
  return { prev: prev.trim(), next: next.trim() };
}

/** The `next` half of dedupeJunction. */
export function removeRepeatedPrefix(prev: string, next: string, maxWords = 30): string {
  return dedupeJunction(prev, next, maxWords).next;
}

/**
 * Drops segments Whisper most likely hallucinated: silence (high no-speech probability with
 * low confidence), repetition loops (high compression ratio) and immediate long repeats.
 */
export function filterHallucinations(segments: RawSegment[]): RawSegment[] {
  const out: RawSegment[] = [];
  for (const s of segments) {
    const text = s.text.trim();
    if (!text || !/[\p{L}\p{N}]/u.test(text)) continue;
    if ((s.noSpeechProb ?? 0) > 0.6 && (s.avgLogprob ?? 0) < -1) continue;
    if ((s.compressionRatio ?? 0) > 2.4) continue;
    const prev = out.at(-1);
    if (prev && text.length > 20 && normSentence(prev.text) === normSentence(text)) continue;
    out.push({ ...s, text });
  }
  return out;
}

const normSentence = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function countWords(segments: { text: string }[]): number {
  return segments.reduce((n, s) => n + (s.text.match(/[\p{L}\p{N}]+/gu)?.length ?? 0), 0);
}
