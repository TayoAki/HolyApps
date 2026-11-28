import type { PracticeStep } from '@/src/arranger';

import { getAudioContext } from './context';
import type { AudioCtx, GainLike } from './types';

const hz = (p: number) => 440 * 2 ** ((p - 69) / 12);

/**
 * A light piano-like synth: one oscillator per note with a harmonic wave, a fast attack and a
 * pitch-dependent decay. (The Salamander Grand samples, CC-BY 3.0, are the planned upgrade.)
 */
export class PianoSynth {
  private wave: unknown = null;
  private master: GainLike | null = null;

  get ctx(): AudioCtx {
    return getAudioContext();
  }

  private ensure() {
    const ctx = this.ctx;
    if (!this.master) {
      this.master = ctx.createGain();
      this.master.gain.value = 0.32;
      this.master.connect(ctx.destination);
      const imag = new Float32Array([0, 1, 0.42, 0.22, 0.12, 0.07, 0.04, 0.025, 0.015]);
      this.wave = ctx.createPeriodicWave(new Float32Array(imag.length), imag);
    }
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    return ctx;
  }

  now(): number {
    return this.ensure().currentTime;
  }

  note(pitch: number, when: number, dur: number, vel = 0.7) {
    const ctx = this.ensure();
    const osc = ctx.createOscillator();
    osc.setPeriodicWave(this.wave);
    osc.frequency.value = hz(pitch);
    const g = ctx.createGain();
    const peak = 0.35 * vel;
    const tau = 0.9 * Math.sqrt(261.6 / hz(pitch));
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(peak, when + 0.006);
    g.gain.setTargetAtTime(peak * 0.25, when + 0.006, tau);
    const end = when + Math.max(0.08, dur);
    g.gain.setTargetAtTime(0, end, 0.07);
    osc.connect(g);
    g.connect(this.master!);
    osc.start(when);
    osc.stop(end + 0.5);
  }

  click(when: number, accent: boolean) {
    const ctx = this.ensure();
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = accent ? 1760 : 1320;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, when);
    g.gain.linearRampToValueAtTime(accent ? 0.18 : 0.11, when + 0.002);
    g.gain.setTargetAtTime(0, when + 0.004, 0.012);
    osc.connect(g);
    g.connect(this.master!);
    osc.start(when);
    osc.stop(when + 0.08);
  }

  /** One note right now (on-screen keys, "Hear it"). */
  play(pitch: number, dur = 0.7, vel = 0.7) {
    try {
      this.note(pitch, this.now() + 0.01, dur, vel);
    } catch {
      /* audio unavailable: practice still works silently */
    }
  }
}

export const synth = new PianoSynth();

export type PlayOptions = {
  steps: PracticeStep[];
  bpm: number;
  tempoPct: number;
  beatsPerBar: number;
  /** Absolute beats. */
  fromBeat: number;
  toBeat: number;
  metronome: boolean;
  countInBars: number;
  loop: boolean;
  mute?: { right?: boolean; left?: boolean };
};

/**
 * Plays a passage with look-ahead scheduling (100 ms) on the audio clock and reports the
 * current beat, so the cursor, sound and clicks agree (SONG-04, PRAC-01 count-in, PRAC-07).
 */
export class Transport {
  private timer: ReturnType<typeof setInterval> | null = null;
  private t0 = 0;
  private scheduledUntil = 0;
  private opts: PlayOptions | null = null;
  private nextStep = 0;
  private nextClick = 0;
  playing = false;

  constructor(private readonly s: PianoSynth = synth) {}

  private get spb() {
    return 60 / (this.opts!.bpm * (this.opts!.tempoPct / 100));
  }

  /** Current position in absolute beats (negative during the count-in). */
  beat(): number {
    if (!this.opts) return 0;
    const elapsed = (this.s.now() - this.t0) / this.spb;
    const len = this.opts.toBeat - this.opts.fromBeat;
    const countIn = this.opts.countInBars * this.opts.beatsPerBar;
    const b = elapsed - countIn;
    if (b < 0) return this.opts.fromBeat + b;
    return this.opts.fromBeat + (this.opts.loop && len > 0 ? b % len : b);
  }

  start(opts: PlayOptions, onEnd?: () => void) {
    this.stop();
    this.opts = opts;
    this.t0 = this.s.now() + 0.08;
    this.scheduledUntil = 0;
    this.nextStep = 0;
    this.nextClick = -opts.countInBars * opts.beatsPerBar;
    this.playing = true;
    const len = opts.toBeat - opts.fromBeat;
    const steps = opts.steps.filter((st) => st.at >= opts.fromBeat - 1e-6 && st.at < opts.toBeat - 1e-6);
    const countIn = opts.countInBars * opts.beatsPerBar;
    let pass = 0;
    const tick = () => {
      const horizon = this.s.now() + 0.15;
      const spb = this.spb;
      // Clicks (count-in always clicks; afterwards only with the metronome on).
      for (;;) {
        const t = this.t0 + (this.nextClick + countIn) * spb;
        if (t > horizon) break;
        if (this.nextClick < 0 || opts.metronome) {
          const beatInBar = ((Math.round(this.nextClick) % opts.beatsPerBar) + opts.beatsPerBar) % opts.beatsPerBar;
          this.s.click(t, beatInBar === 0);
        }
        this.nextClick++;
        if (!opts.loop && this.nextClick > len) break;
      }
      for (;;) {
        const st = steps[this.nextStep];
        if (!st) {
          if (opts.loop && steps.length) {
            pass++;
            this.nextStep = 0;
            continue;
          }
          break;
        }
        const t = this.t0 + (countIn + pass * len + (st.at - opts.fromBeat)) * spb;
        if (t > horizon) break;
        st.pitches.forEach((p, k) => {
          const hand = st.hands[k];
          if ((hand === 'right' && opts.mute?.right) || (hand === 'left' && opts.mute?.left)) return;
          this.s.note(p, t, st.dur * spb * 0.95, hand === 'right' ? 0.75 : 0.55);
        });
        this.nextStep++;
      }
      const endT = this.t0 + (countIn + len) * spb;
      if (!opts.loop && this.s.now() > endT + 0.3) {
        this.stop();
        onEnd?.();
      }
    };
    tick();
    this.timer = setInterval(tick, 30);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    this.playing = false;
  }
}
