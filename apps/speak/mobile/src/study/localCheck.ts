import type { DrillCheckResponse, DrillWord } from '@/src/api/contract';

/** Typed answers (no audio): the same word check as the server, done on the phone. */
export function normalize(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/[^a-z0-9' ]+/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

export function diffLocal(target: string, heard: string): DrillCheckResponse {
  const h = new Set(normalize(heard));
  const words: DrillWord[] = target
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => ({ text: w, status: normalize(w).every((x) => h.has(x)) ? 'ok' : 'missed' }));
  const ok = words.filter((w) => w.status === 'ok').length;
  const match = words.length ? ok / words.length : 0;
  return { heard, words, match, label: match >= 0.9 ? 'clear' : match >= 0.6 ? 'almost' : 'try_again' };
}
