/// <reference types="jest" />
import { continueTurn, createVad, shiftTimers, TURN_CONFIG, vadConfigFor, vadStep, type VadOutput, type VadState } from '@/src/talk/vad';

const QUIET = -62;
const SPEECH = -24;
/** Real speech: syllables with short dips between words. */
const TALKING = [-22, -26, -30, -24, -44, -23, -28, -33, -25, -47];

/** Feeds a level for `ms` at 100 ms ticks; returns every output. */
function feed(state: { s: VadState; t: number }, db: number | number[], ms: number, cfg = vadConfigFor('A1')) {
  const outs: VadOutput[] = [];
  for (let i = 0; i < ms / 100; i++) {
    state.t += 100;
    const r = vadStep(state.s, Array.isArray(db) ? db[i % db.length]! : db, state.t, cfg);
    state.s = r.state;
    outs.push(r.out);
  }
  return outs;
}

const events = (outs: VadOutput[]) => outs.map((o) => o.event).filter((e) => e !== 'none');

describe('patient VAD (TALK-02)', () => {
  it('uses 2.2 s for A1/A2 and 1.4 s for B1+, stretched by Wait for me', () => {
    expect(vadConfigFor('A1').endSilenceMs).toBe(2200);
    expect(vadConfigFor('A2').endSilenceMs).toBe(2200);
    expect(vadConfigFor('B1').endSilenceMs).toBe(1400);
    expect(vadConfigFor('A2', 'longest').endSilenceMs).toBe(Math.round(2200 * TURN_CONFIG.waitFactor.longest));
    expect(vadConfigFor('A2', 'normal', 1.4).endSilenceMs).toBe(3080);
    expect(vadConfigFor('B1').lifelineChipMs).toBe(10000);
    expect(vadConfigFor('A1').lifelineChipMs).toBe(6000);
  });

  it('does not end the turn on a mid-sentence pause shorter than the wait', () => {
    const st = { s: createVad(0), t: 0 };
    feed(st, QUIET, 500);
    const a = feed(st, SPEECH, 900); // "I need..."
    expect(events(a)).toEqual(['speech_start']);
    const pause = feed(st, QUIET, 2000); // "um..." silence, under 2.2 s
    expect(events(pause)).toEqual([]);
    expect(pause.at(-1)!.phase).toBe('pausing');
    expect(pause.at(-1)!.takeYourTime).toBe(true);
    feed(st, SPEECH, 800); // "...algo para la tos"
    const end = feed(st, QUIET, 2300);
    expect(events(end)).toEqual(['turn_end']);
  });

  it('ends a B1 turn sooner', () => {
    const st = { s: createVad(0), t: 0 };
    const cfg = vadConfigFor('B1');
    feed(st, SPEECH, 800, cfg);
    const outs = feed(st, QUIET, 1500, cfg);
    expect(events(outs)).toEqual(['turn_end']);
  });

  it('ignores blips under 0.2 s and never treats them as speech', () => {
    const st = { s: createVad(0), t: 0 };
    feed(st, QUIET, 300);
    feed(st, SPEECH, 200); // 120 ms onset + 80 ms = under minSpeech
    const outs = feed(st, QUIET, 2500);
    expect(events(outs)).toEqual(['ignored_blip']);
    expect(st.s.everSpoke).toBe(false);
    expect(outs.at(-1)!.phase).toBe('waiting');
  });

  it('fills the ring, then shows the lifeline chip at 6 s and offers help at 15 s', () => {
    const st = { s: createVad(0), t: 0 };
    feed(st, TALKING, 1000);
    const end = feed(st, QUIET, 2300);
    expect(events(end)).toEqual(['turn_end']);
    // The chunk went to the server, which said "not finished": keep listening, keep the timer.
    st.s = continueTurn(st.s, st.t);
    const at3 = feed(st, QUIET, 800);
    expect(at3.at(-1)!.ringProgress).toBeCloseTo(3000 / 6000, 1);
    expect(at3.at(-1)!.showLifelineChip).toBe(false);
    const at6 = feed(st, QUIET, 3000);
    expect(at6.at(-1)!.showLifelineChip).toBe(true);
    expect(at6.at(-1)!.ringProgress).toBe(1);
    const at15 = feed(st, QUIET, 9100);
    expect(at15.filter((o) => o.offerHelp)).toHaveLength(1);
    // Silence alone never ends a chunk that has no speech in it.
    expect(events(at15)).toEqual([]);
  });

  it('shows the chip at 9 s when the learner never started', () => {
    const st = { s: createVad(0), t: 0 };
    const outs = feed(st, QUIET, 9000);
    expect(outs.at(-1)!.showLifelineChip).toBe(true);
    expect(outs.at(-1)!.ringProgress).toBe(0);
    expect(outs.at(-1)!.takeYourTime).toBe(false);
  });

  it('adapts to background noise: steady hum is not speech, voice above it is', () => {
    const st = { s: createVad(0), t: 0 };
    feed(st, QUIET, 1500);
    const fan = feed(st, -44, 8000);
    expect(st.s.noiseFloorDb).toBeCloseTo(-44, 0);
    // The fan may look like a voice for its first second (the server then hears no speech),
    // but once learned it never ends a turn again.
    expect(events(fan).filter((e) => e === 'turn_end').length).toBeLessThanOrEqual(1);
    expect(events(fan.slice(40))).toEqual([]);
    expect(fan.at(-1)!.thresholdDb).toBeCloseTo(-34, 0);
    const talk = feed(st, -20, 600);
    expect(talk.some((o) => o.phase === 'speaking')).toBe(true);
  });

  it('flags voice with no pauses for 10 s (TV, a crowd), but not a learner who pauses', () => {
    const tv = { s: createVad(0), t: 0 };
    feed(tv, QUIET, 500);
    expect(feed(tv, TALKING, 10_500).at(-1)!.noisy).toBe(true);
    const learner = { s: createVad(0), t: 0 };
    const outs: VadOutput[] = [];
    for (let i = 0; i < 6; i++) {
      outs.push(...feed(learner, TALKING, 2000));
      outs.push(...feed(learner, QUIET, 900));
    }
    expect(outs.some((o) => o.noisy)).toBe(false);
  });

  it('keeps one turn across word gaps, and sends a very long chunk before it gets too big', () => {
    const st = { s: createVad(0), t: 0 };
    feed(st, QUIET, 500);
    const outs = feed(st, TALKING, 56_000);
    expect(events(outs)).toEqual(['speech_start', 'chunk_full']);
  });

  it('shiftTimers pauses the silence clock during a replay', () => {
    const st = { s: createVad(0), t: 0 };
    feed(st, SPEECH, 1000);
    feed(st, QUIET, 1000);
    st.s = shiftTimers(st.s, 5000);
    st.t += 5000;
    const outs = feed(st, QUIET, 1000);
    expect(events(outs)).toEqual([]);
    expect(outs.at(-1)!.silenceMs).toBeLessThan(2200);
  });

  it('handles missing readings as silence', () => {
    const r = vadStep(createVad(0), undefined, 100, vadConfigFor('A2'));
    expect(r.out.phase).toBe('waiting');
    expect(r.out.level).toBe(0);
  });
});
