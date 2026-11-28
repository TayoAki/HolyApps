import type { BarStat } from '@/src/api/contract';
import type { PracticeStep } from '@/src/arranger';

export type InputKind = 'mic' | 'midi' | 'touch' | 'tap';

export type EngineEvent =
  | { type: 'hit'; step: number; pitch: number }
  | { type: 'wrong'; step: number; pitch: number }
  | { type: 'step'; step: number }
  | { type: 'loop'; count: number; clean: boolean }
  | { type: 'streak'; count: number }
  | { type: 'done' };

export const HINT_AFTER_MS = 4000;
export const STUCK_AFTER_MS = 8000;

/**
 * Wait mode (PRAC-02): the cursor sits on the expected notes until they are played.
 * - MIDI and on-screen keys: every note of the step must be played; other keys count as wrong.
 * - Microphone: the detector only listens for expected notes, so nothing is ever "wrong"; a chord
 *   passes when the melody note and at least half of the other notes are heard.
 * - Tap to move on: the player taps to advance (no notes are checked).
 * With `loop`, the passage repeats (PRAC-04) and clean passes are counted.
 */
export class WaitEngine {
  private i = 0;
  private heard = new Set<number>();
  private stepStarted = 0;
  private hinted = false;
  private skipped = false;
  private wrongHere = 0;
  private passClean = true;
  private bars = new Map<number, BarStat & { lateSum: number; steps: number }>();
  private streak = 0;
  bestStreak = 0;
  loops = 0;
  cleanPasses = 0;
  hints = 0;
  skips = 0;
  wrongs = 0;
  finished = false;
  readonly startedAt: number;

  constructor(
    readonly steps: PracticeStep[],
    private readonly opts: { input: InputKind; loop?: boolean; now: number },
  ) {
    this.startedAt = opts.now;
    this.stepStarted = opts.now;
    if (!steps.length) this.finished = true;
  }

  get index() {
    return this.i;
  }
  get current(): PracticeStep | null {
    return this.finished ? null : (this.steps[this.i] ?? null);
  }
  /** Pitches of the current step already played. */
  get played(): number[] {
    return [...this.heard];
  }
  get streakCount() {
    return this.streak;
  }

  /** Notes that must be heard before the cursor moves on. */
  required(step: PracticeStep): { all: number[]; need: number } {
    if (this.opts.input !== 'mic') return { all: step.pitches, need: step.pitches.length };
    const others = step.pitches.filter((p) => p !== step.melody);
    const need = (step.melody !== null ? 1 : 0) + Math.ceil(others.length / 2);
    return { all: step.pitches, need: Math.max(1, Math.min(step.pitches.length, need)) };
  }

  private satisfied(step: PracticeStep): boolean {
    const { all, need } = this.required(step);
    if (this.opts.input === 'mic' && step.melody !== null && step.pitches.length > 1 && !this.heard.has(step.melody)) return false;
    return all.filter((p) => this.heard.has(p)).length >= need;
  }

  noteOn(pitch: number, now: number): EngineEvent[] {
    const step = this.current;
    if (!step || this.opts.input === 'tap') return [];
    if (!step.pitches.includes(pitch)) {
      if (this.opts.input === 'mic') return []; // never claim a wrong note from the microphone
      this.wrongHere++;
      this.wrongs++;
      this.streak = 0;
      this.passClean = false;
      return [{ type: 'wrong', step: this.i, pitch }];
    }
    if (this.heard.has(pitch)) return [];
    this.heard.add(pitch);
    const out: EngineEvent[] = [{ type: 'hit', step: this.i, pitch }];
    if (this.satisfied(step)) out.push(...this.advance(now));
    return out;
  }

  /** "Tap to move on": advance without the notes (counted as not hit). */
  skip(now: number): EngineEvent[] {
    if (!this.current) return [];
    if (this.opts.input !== 'tap') {
      this.skipped = true;
      this.skips++;
    }
    return this.advance(now);
  }

  /** 0 = nothing, 1 = show the hint (after 4 s), 2 = "Not hearing it?" (after 8 s). */
  hintLevel(now: number): 0 | 1 | 2 {
    if (!this.current || this.opts.input === 'tap') return 0;
    const waited = now - this.stepStarted;
    const level = waited >= STUCK_AFTER_MS ? 2 : waited >= HINT_AFTER_MS ? 1 : 0;
    if (level > 0 && !this.hinted) {
      this.hinted = true;
      this.hints++;
      this.passClean = false;
      this.streak = 0;
    }
    return level;
  }

  private advance(now: number): EngineEvent[] {
    const step = this.current!;
    const wait = now - this.stepStarted;
    const bar = this.bars.get(step.measure) ?? { measure: step.measure, expected: 0, hit: 0, waitsOver2s: 0, wrong: 0, meanLateMs: 0, lateSum: 0, steps: 0 };
    bar.expected += step.pitches.length;
    bar.hit += this.opts.input === 'tap' ? step.pitches.length : step.pitches.filter((p) => this.heard.has(p)).length;
    if (wait > 2000 && this.opts.input !== 'tap') bar.waitsOver2s++;
    bar.wrong += this.wrongHere;
    bar.lateSum += wait;
    bar.steps++;
    bar.meanLateMs = Math.round(bar.lateSum / bar.steps);
    this.bars.set(step.measure, bar);
    const out: EngineEvent[] = [];
    const clean = !this.hinted && !this.skipped && this.wrongHere === 0;
    if (clean) {
      this.streak++;
      this.bestStreak = Math.max(this.bestStreak, this.streak);
      if (this.streak >= 8 && this.streak % 8 === 0) out.push({ type: 'streak', count: this.streak });
    } else this.streak = 0;
    if (this.skipped) this.passClean = false;
    this.heard = new Set();
    this.hinted = false;
    this.skipped = false;
    this.wrongHere = 0;
    this.stepStarted = now;
    this.i++;
    if (this.i >= this.steps.length) {
      if (this.opts.loop) {
        this.loops++;
        if (this.passClean) this.cleanPasses++;
        out.push({ type: 'loop', count: this.loops, clean: this.passClean });
        this.passClean = true;
        this.i = 0;
        out.push({ type: 'step', step: 0 });
      } else {
        this.finished = true;
        out.push({ type: 'done' });
      }
    } else out.push({ type: 'step', step: this.i });
    return out;
  }

  /** Stop now (Stop button, or end of a loop session). */
  stop() {
    this.finished = true;
  }

  stats(): BarStat[] {
    return [...this.bars.values()].sort((a, b) => a.measure - b.measure).map(({ lateSum: _l, steps: _s, ...b }) => b);
  }

  summary(now: number) {
    const bars = this.stats();
    const expected = bars.reduce((s, b) => s + b.expected, 0);
    const hit = bars.reduce((s, b) => s + b.hit, 0);
    const accuracy = expected ? hit / expected : 0;
    return {
      expected,
      hit,
      accuracy,
      stars: starsFor(accuracy, this.hints + this.skips + this.wrongs),
      seconds: (now - this.startedAt) / 1000,
      hints: this.hints,
      skips: this.skips,
      wrong: this.wrongs,
      bestStreak: this.bestStreak,
      loops: this.loops,
      cleanPasses: this.cleanPasses,
      bars,
    };
  }
}

export function starsFor(accuracy: number, slips: number): number {
  if (accuracy >= 0.95 && slips === 0) return 3;
  if (accuracy >= 0.8) return 2;
  return 1;
}

/** Stars per 4-bar section from bar stats (PROG-04: a level is mastered when every section has 2+). */
export function sectionStars(bars: BarStat[], size = 4): Record<string, number> {
  const out: Record<string, number> = {};
  const groups = new Map<number, BarStat[]>();
  for (const b of bars) {
    const k = Math.floor((b.measure - 1) / size);
    groups.set(k, [...(groups.get(k) ?? []), b]);
  }
  for (const [k, list] of groups) {
    const exp = list.reduce((s, b) => s + b.expected, 0);
    const hit = list.reduce((s, b) => s + b.hit, 0);
    const slips = list.reduce((s, b) => s + b.waitsOver2s + b.wrong, 0);
    out[`${k * size + 1}-${k * size + size}`] = starsFor(exp ? hit / exp : 0, slips > 1 ? slips : 0);
  }
  return out;
}

/** The weakest run of bars (up to 4) for "Loop bars 9–12 slowly" (PRAC-05). */
export function weakestRun(bars: BarStat[]): { from: number; to: number } | null {
  const cost = (b: BarStat) => (b.expected ? (b.expected - b.hit) / b.expected : 0) * 2 + b.waitsOver2s * 0.7 + b.wrong * 0.5 + Math.min(1, Math.max(0, b.meanLateMs - 250) / 600);
  const s = [...bars].sort((a, b) => a.measure - b.measure);
  let best: { from: number; to: number; c: number } | null = null;
  for (let i = 0; i < s.length; i++) {
    let c = 0;
    for (let j = i; j < Math.min(s.length, i + 4); j++) {
      c += cost(s[j]!);
      const v = c / Math.sqrt(j - i + 1);
      if (!best || v > best.c) best = { from: s[i]!.measure, to: s[j]!.measure, c: v };
    }
  }
  return best && best.c > 0.15 ? { from: best.from, to: best.to } : null;
}

/**
 * Play-through (PRAC-07): the cursor moves at tempo. With MIDI or the on-screen keys each note is
 * on time (within 80 ms), close (within 150 ms) or missed, and wrong keys are marked. With the
 * microphone only expected-note onsets are checked ("heard on time"), never wrong notes.
 */
export class PlayAlongScorer {
  private hits = new Map<string, 'on_time' | 'close'>();
  wrong = 0;
  constructor(
    readonly steps: PracticeStep[],
    private readonly opts: { input: InputKind; bpm: number; tempoPct: number; latencyMs?: number },
  ) {}

  private get msPerBeat() {
    return 60_000 / (this.opts.bpm * (this.opts.tempoPct / 100));
  }

  /** `beat` is the transport position when the note was played. */
  noteOn(pitch: number, beat: number): { result: 'on_time' | 'close' | 'wrong' | 'ignored'; step?: number } {
    const lat = (this.opts.latencyMs ?? 0) / this.msPerBeat;
    const b = beat - lat;
    let best: PracticeStep | null = null;
    let bestD = Infinity;
    for (const s of this.steps) {
      const d = Math.abs(s.at - b) * this.msPerBeat;
      if (d < bestD && s.pitches.includes(pitch) && !this.hits.has(`${s.index}:${pitch}`)) {
        bestD = d;
        best = s;
      }
    }
    if (best && bestD <= 150) {
      const r = bestD <= 80 ? 'on_time' : 'close';
      this.hits.set(`${best.index}:${pitch}`, r);
      return { result: r, step: best.index };
    }
    if (this.opts.input === 'mic') return { result: 'ignored' };
    this.wrong++;
    return { result: 'wrong' };
  }

  summary(seconds: number) {
    let expected = 0;
    let onTime = 0;
    let close = 0;
    const bars = new Map<number, BarStat>();
    for (const s of this.steps) {
      const bar = bars.get(s.measure) ?? { measure: s.measure, expected: 0, hit: 0, waitsOver2s: 0, wrong: 0, meanLateMs: 0 };
      for (const p of s.pitches) {
        expected++;
        bar.expected++;
        const h = this.hits.get(`${s.index}:${p}`);
        if (h) bar.hit++;
        if (h === 'on_time') onTime++;
        if (h === 'close') close++;
      }
      bars.set(s.measure, bar);
    }
    const hit = onTime + close;
    const score = expected ? Math.round(((onTime + close * 0.6) / expected) * 100 - Math.min(20, this.wrong * 2)) : 0;
    const accuracy = expected ? hit / expected : 0;
    return { expected, hit, onTime, close, wrong: this.wrong, score: Math.max(0, score), accuracy, stars: score >= 90 ? 3 : score >= 70 ? 2 : 1, seconds, bars: [...bars.values()] };
  }
}
