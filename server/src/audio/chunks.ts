/**
 * Plans how to split normalised audio into chunks for the transcription API.
 *
 * Chunks overlap by `overlapSec` around each boundary, and each boundary is moved to the
 * middle of a nearby silence when one exists, so words are rarely cut. The merge step
 * (merge.ts) de-duplicates the overlap.
 */

export type Silence = { start: number; end: number };
export type ChunkPlan = { index: number; startSec: number; endSec: number };

export type PlanOptions = {
  chunkSec: number;
  overlapSec: number;
  silences?: Silence[];
  /** How far from the ideal boundary to look for a silence. */
  searchSec?: number;
  /** Never leave a final chunk shorter than this; extend the previous chunk instead. */
  minTailSec?: number;
};

export function planChunks(durationSec: number, opts: PlanOptions): ChunkPlan[] {
  const { chunkSec, overlapSec } = opts;
  const searchSec = opts.searchSec ?? Math.min(30, chunkSec / 4);
  const minTailSec = opts.minTailSec ?? Math.min(60, chunkSec / 4);
  const silences = (opts.silences ?? []).filter((s) => s.end > s.start).sort((a, b) => a.start - b.start);
  if (!(durationSec > 0)) return [];
  if (chunkSec <= 0 || durationSec <= chunkSec + minTailSec) {
    return [{ index: 0, startSec: 0, endSec: durationSec }];
  }

  const half = overlapSec / 2;
  const boundaries: number[] = [];
  let cursor = 0;
  while (durationSec - cursor > chunkSec + minTailSec) {
    const ideal = cursor + chunkSec;
    let best = ideal;
    let bestDist = Infinity;
    for (const s of silences) {
      const mid = (s.start + s.end) / 2;
      const dist = Math.abs(mid - ideal);
      if (dist <= searchSec && dist < bestDist && mid > cursor + chunkSec / 2) {
        best = mid;
        bestDist = dist;
      }
    }
    boundaries.push(best);
    cursor = best;
  }

  const chunks: ChunkPlan[] = [];
  let start = 0;
  boundaries.forEach((b, i) => {
    chunks.push({ index: i, startSec: round3(Math.max(0, start)), endSec: round3(Math.min(durationSec, b + half)) });
    start = b - half;
  });
  chunks.push({ index: boundaries.length, startSec: round3(Math.max(0, start)), endSec: round3(durationSec) });
  return chunks;
}

const round3 = (n: number) => Math.round(n * 1000) / 1000;

/** Parses ffmpeg `silencedetect` output from stderr. */
export function parseSilences(stderr: string): Silence[] {
  const out: Silence[] = [];
  let pendingStart: number | null = null;
  for (const line of stderr.split('\n')) {
    const s = /silence_start:\s*(-?[\d.]+)/.exec(line);
    if (s) {
      pendingStart = Math.max(0, Number(s[1]));
      continue;
    }
    const e = /silence_end:\s*([\d.]+)/.exec(line);
    if (e && pendingStart !== null) {
      out.push({ start: pendingStart, end: Number(e[1]) });
      pendingStart = null;
    }
  }
  return out;
}
