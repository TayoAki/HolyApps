import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { analyzeEvents } from '../src/arranger/index.js';
import { decodeForTranscription, probe, resolveFfmpeg, rms } from '../src/audio/ffmpeg.js';
import { signToken, verifyToken } from '../src/auth/token.js';
import { templateTip, weakestBars } from '../src/coach/tip.js';
import { costUsd } from '../src/llm/budget.js';
import { silentLogger } from '../src/log.js';
import { cleanTitleRules } from '../src/meta/title.js';
import { BasicPitchTranscriber } from '../src/transcribe/basicPitch.js';
import { testWav } from './helpers.js';

describe('tokens', () => {
  it('round-trips and rejects tampering and expiry', () => {
    const t = signToken('usr_1', 's3cret', 1, 1_000_000);
    expect(verifyToken(t, 's3cret', 1_000_000)).toBe('usr_1');
    expect(verifyToken(t, 'other', 1_000_000)).toBeNull();
    expect(verifyToken(t.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A')), 's3cret', 1_000_000)).toBeNull();
    expect(verifyToken(t, 's3cret', 1_000_000 + 2 * 86_400_000)).toBeNull();
    expect(verifyToken('nope', 's3cret')).toBeNull();
  });
});

describe('title rules', () => {
  it.each([
    ['01 - Gurenge (TV size) [piano].mp3', 'Gurenge', ''],
    ['LiSA - Gurenge.m4a', 'Gurenge', 'LiSA'],
    ['Kenshi Yonezu - KICK BACK (Official Video).wav', 'KICK BACK', 'Kenshi Yonezu'],
    ['my_song_piano_cover.mp3', 'my song', ''],
    ['Voice Memo 3.m4a', 'Voice Memo 3', ''],
  ])('%s', (file, title, artist) => {
    const r = cleanTitleRules(file);
    expect(r.title).toBe(title);
    expect(r.artist).toBe(artist);
  });
});

describe('coach template', () => {
  const bars = [
    { measure: 1, expected: 4, hit: 4, waitsOver2s: 0, wrong: 0, meanLateMs: 50 },
    { measure: 2, expected: 4, hit: 4, waitsOver2s: 0, wrong: 0, meanLateMs: 50 },
  ];
  it('finds the weakest run of bars', () => {
    expect(weakestBars([...bars, { measure: 3, expected: 4, hit: 1, waitsOver2s: 3, wrong: 0, meanLateMs: 1200 }])).toEqual({ from: 3, to: 3 });
    expect(weakestBars(bars)).toBeNull();
  });
  it('suggests a faster tempo after a clean run, and a level up at full speed', () => {
    const base = { songId: 's', level: 1 as const, mode: 'wait' as const, input: 'mic' as const, hands: 'right' as const, minutes: 2 };
    expect(templateTip({ ...base, tempoPct: 70, bars }).tip).toBe('Clean run: 8 of 8 notes heard. Try it again at 80%.');
    expect(templateTip({ ...base, tempoPct: 100, bars }).next).toBe('level_up');
  });
});

describe('budget prices', () => {
  it('costs a coach tip at about a hundredth of a cent', () => {
    expect(costUsd('google/gemini-2.5-flash-lite', 500, 60)).toBeCloseTo(0.000074, 6);
  });
});

describe('ffmpeg', () => {
  it('probes and decodes a WAV to 22.05 kHz mono with a trim', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'kl-ff-'));
    const p = join(dir, 'a.wav');
    writeFileSync(p, testWav());
    const ff = resolveFfmpeg();
    const info = await probe(ff, p);
    expect(info.hasAudio).toBe(true);
    expect(info.durationSec).toBeCloseTo(12, 0);
    const s = await decodeForTranscription(ff, p, 2000, 7000);
    expect(s.length).toBeGreaterThan(22050 * 4.9);
    expect(s.length).toBeLessThan(22050 * 5.1);
    expect(rms(s)).toBeGreaterThan(0.01);
    expect((await probe(ff, join(dir, 'missing.wav'))).hasAudio).toBe(false);
  });
});

/** The real model on real (synthesised) audio; skipped when no tfjs backend loads. */
describe('Basic Pitch (real model)', () => {
  it('hears Ode to Joy in a synthesised piano clip', async () => {
    const t = new BasicPitchTranscriber({ backend: 'auto', onsetThreshold: 0.5, frameThreshold: 0.3, minNoteFrames: 11, log: silentLogger });
    const backend = await t.init();
    if (!backend) return;
    const dir = mkdtempSync(join(tmpdir(), 'kl-bp-'));
    const p = join(dir, 'a.wav');
    writeFileSync(p, testWav());
    const samples = await decodeForTranscription(resolveFfmpeg(), p);
    let last = 0;
    const events = await t.transcribe(samples, (f) => (last = f));
    expect(last).toBe(1);
    expect(events.length).toBeGreaterThan(40);
    const model = analyzeEvents(events);
    expect(Math.abs(model.bpm - 128)).toBeLessThan(3);
    expect(model.melody.slice(0, 4).map((n) => n.pitch)).toEqual([76, 76, 77, 79]);
  }, 120_000);
});
