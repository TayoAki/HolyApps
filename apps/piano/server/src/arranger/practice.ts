// GENERATED COPY of packages/arranger/src. Edit there and run `node scripts/sync-arranger.mjs`.
import { barBeats } from './chords.js';
import type { Hands, LevelScore, PracticeStep } from './types.js';

/**
 * The notes a player has to play, in order: one step per onset of the chosen hands, with the
 * melody pitch marked (wait mode accepts a chord once the melody and half of the rest are heard).
 * `from`/`to` are 1-based measure numbers, inclusive.
 */
export function practiceSteps(score: LevelScore, hands: Hands, range?: { from: number; to: number }): PracticeStep[] {
  const bar = barBeats(score.timeSig);
  const lo = range ? (range.from - 1) * bar : 0;
  const hi = range ? range.to * bar : score.measures * bar;
  const byStart = new Map<number, { pitches: Map<number, 'right' | 'left'>; melody: number | null; end: number }>();
  const add = (events: LevelScore['rh'], hand: 'right' | 'left') => {
    for (const e of events) {
      if (e.start < lo - 1e-6 || e.start >= hi - 1e-6) continue;
      const k = Math.round(e.start * 10000) / 10000;
      const slot = byStart.get(k) ?? { pitches: new Map(), melody: null, end: 0 };
      for (const p of e.pitches) if (!slot.pitches.has(p)) slot.pitches.set(p, hand);
      if (hand === 'right') slot.melody = Math.max(slot.melody ?? -1, ...e.pitches);
      slot.end = Math.max(slot.end, e.start + e.dur);
      byStart.set(k, slot);
    }
  };
  if (hands !== 'left') add(score.rh, 'right');
  if (hands !== 'right') add(score.lh, 'left');
  const starts = [...byStart.keys()].sort((a, b) => a - b);
  return starts.map((at, index) => {
    const slot = byStart.get(at)!;
    const entries = [...slot.pitches.entries()].sort((a, b) => a[0] - b[0]);
    const next = starts[index + 1];
    const measure = Math.floor(at / bar + 1e-9) + 1;
    return {
      index,
      measure,
      beat: Math.round((at - (measure - 1) * bar) * 10000) / 10000,
      at,
      dur: Math.round(((next ?? slot.end) - at) * 10000) / 10000,
      pitches: entries.map(([p]) => p),
      hands: entries.map(([, h]) => h),
      melody: slot.melody,
    };
  });
}

/** Seconds from the start of a passage to a step at a tempo percentage. */
export function stepTime(step: PracticeStep, first: PracticeStep, bpm: number, tempoPct = 100): number {
  return ((step.at - first.at) * 60) / (bpm * (tempoPct / 100));
}

/** Measures that make up "the first line" for ACT-04 (4 bars, or fewer in a short song). */
export function firstLine(score: LevelScore): { from: number; to: number } {
  return { from: 1, to: Math.min(4, score.measures) };
}
