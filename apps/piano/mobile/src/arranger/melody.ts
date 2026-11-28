// GENERATED COPY of packages/arranger/src. Edit there and run `node scripts/sync-arranger.mjs`.
type Note = { id: string; start: number; dur: number; pitch: number; vel: number };
export type MelodyNote = { start: number; dur: number; pitch: number; vel: number; src: string };

export type MelodyOptions = {
  /** Onsets closer than this many beats form one cluster. */
  clusterBeats?: number;
  /** Lowest pitch considered for the melody. */
  floor?: number;
  /** Penalty per semitone of leap beyond a tone. */
  leapPenalty?: number;
};

function percentile(values: number[], p: number): number {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  return s[Math.min(s.length - 1, Math.max(0, Math.round((s.length - 1) * p)))]!;
}

/**
 * Melody line: at each onset cluster take candidate notes above a moving split, then choose
 * one (or none) per cluster with dynamic programming that rewards salience (loudness x length),
 * prefers the top note, penalises big leaps and likely harmonics (a louder note an octave or
 * a twelfth below). The result is monophonic.
 */
export function extractMelody(notes: Note[], opts: MelodyOptions = {}): MelodyNote[] {
  const clusterBeats = opts.clusterBeats ?? 0.12;
  const floor = opts.floor ?? 53;
  const leap = opts.leapPenalty ?? 0.06;
  const sorted = [...notes].filter((n) => n.dur > 0).sort((a, b) => a.start - b.start || b.pitch - a.pitch);
  if (!sorted.length) return [];

  // Onset clusters.
  const clusters: Note[][] = [];
  for (const n of sorted) {
    const c = clusters[clusters.length - 1];
    if (c && n.start - c[0]!.start <= clusterBeats) c.push(n);
    else clusters.push([n]);
  }

  // Moving split: the top of the texture in a window of +-4 beats.
  const starts = clusters.map((c) => c[0]!.start);
  const cands: { note: Note | null; sal: number }[][] = clusters.map((c, k) => {
    const t = starts[k]!;
    // Short blips (spurious notes) don't move the split; sustained notes do.
    const window: number[] = [];
    const blips: number[] = [];
    const take = (n: Note) => (n.dur >= 0.3 ? window : blips).push(n.pitch);
    for (let j = k; j >= 0 && t - starts[j]! <= 4; j--) clusters[j]!.forEach(take);
    for (let j = k + 1; j < clusters.length && starts[j]! - t <= 4; j++) clusters[j]!.forEach(take);
    const top = percentile(window.length ? window : blips, 0.9);
    const split = Math.max(floor, top - 16);
    const maxVel = Math.max(...c.map((n) => n.vel));
    const highest = Math.max(...c.map((n) => n.pitch));
    const list: { note: Note | null; sal: number }[] = [];
    for (const n of c) {
      if (n.pitch < split) continue;
      let sal = Math.log(1 + 4 * n.vel * Math.min(2, Math.max(0.25, n.dur)));
      if (n.pitch === highest) sal += 0.25;
      if (n.vel < maxVel * 0.35) sal -= 0.3;
      const harmonicOf = c.some((m) => m !== n && (n.pitch - m.pitch === 12 || n.pitch - m.pitch === 19) && m.vel >= n.vel);
      if (harmonicOf) sal -= 0.9;
      list.push({ note: n, sal });
    }
    list.push({ note: null, sal: list.length ? 0.05 : 0.2 });
    return list;
  });

  // DP over clusters. "None" keeps the previous pitch for leap costs.
  type Cell = { score: number; prev: number; pitch: number | null };
  const table: Cell[][] = [];
  cands.forEach((list, k) => {
    const row: Cell[] = list.map((c) => {
      if (k === 0) return { score: c.sal, prev: -1, pitch: c.note?.pitch ?? null };
      let best = -Infinity;
      let bestJ = 0;
      let bestPitch: number | null = null;
      table[k - 1]!.forEach((p, j) => {
        let cost = 0;
        const from = p.pitch;
        const to = c.note?.pitch ?? from;
        if (from !== null && to !== null) {
          const d = Math.abs(to - from);
          cost = Math.max(0, d - 2) * leap + (d > 12 ? 0.6 : 0);
        }
        const v = p.score + c.sal - cost;
        if (v > best) {
          best = v;
          bestJ = j;
          bestPitch = c.note?.pitch ?? from;
        }
      });
      return { score: best, prev: bestJ, pitch: bestPitch };
    });
    table.push(row);
  });
  const lastRow = table[table.length - 1]!;
  let j = 0;
  lastRow.forEach((c, i) => {
    if (c.score > lastRow[j]!.score) j = i;
  });
  const chosen: Note[] = [];
  for (let k = table.length - 1; k >= 0; k--) {
    const note = cands[k]![j]!.note;
    if (note) chosen.push(note);
    j = table[k]![j]!.prev;
  }
  chosen.reverse();

  // Monophonic: each note ends by the next onset.
  const out: MelodyNote[] = [];
  chosen.forEach((n, i) => {
    const next = chosen[i + 1];
    const end = next ? Math.min(n.start + n.dur, next.start) : n.start + n.dur;
    out.push({ start: n.start, dur: Math.max(0.05, end - n.start), pitch: n.pitch, vel: n.vel, src: n.id });
  });
  // Merge re-triggered short notes (same pitch, back to back, first shorter than a 16th).
  const merged: MelodyNote[] = [];
  for (const n of out) {
    const last = merged[merged.length - 1];
    if (last && last.pitch === n.pitch && last.dur < 0.25 && n.start - (last.start + last.dur) < 0.1) {
      last.dur = n.start + n.dur - last.start;
      continue;
    }
    merged.push({ ...n });
  }
  return merged;
}
