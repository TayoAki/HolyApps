import { describe, expect, it } from 'vitest';
import { chordSymbol, inKey, keyFifths, keyLabel, noteName, parseChordSymbol, pitchLabel, spell, triadOf } from '../src/theory.js';
import { detectKey } from '../src/key.js';

describe('spelling', () => {
  it('uses the key signature', () => {
    expect(spell(66, { tonic: 7, mode: 'major' })).toEqual({ step: 'F', alter: 1, octave: 4 }); // F# in G
    expect(spell(70, { tonic: 5, mode: 'major' })).toEqual({ step: 'B', alter: -1, octave: 4 }); // Bb in F
    expect(spell(63, { tonic: 3, mode: 'major' })).toEqual({ step: 'E', alter: -1, octave: 4 }); // Eb in Eb
    expect(spell(60, { tonic: 0, mode: 'major' })).toEqual({ step: 'C', alter: 0, octave: 4 });
  });
  it('spells the raised leading tone of minor keys with the seventh letter', () => {
    expect(spell(68, { tonic: 9, mode: 'minor' })).toEqual({ step: 'G', alter: 1, octave: 4 }); // G# in A minor
    expect(spell(61, { tonic: 2, mode: 'minor' })).toEqual({ step: 'C', alter: 1, octave: 4 }); // C# in D minor (not Db)
  });
  it('spells chromatic notes as sharps in sharp keys and flats in flat keys', () => {
    expect(spell(61, { tonic: 7, mode: 'major' }).step).toBe('C'); // C# in G
    expect(spell(61, { tonic: 5, mode: 'major' })).toMatchObject({ step: 'D', alter: -1 }); // Db in F
  });
  it('keeps the octave of the written letter', () => {
    expect(spell(59, { tonic: 6, mode: 'major' })).toEqual({ step: 'B', alter: 0, octave: 3 });
    expect(pitchLabel(60)).toBe('C4');
    expect(pitchLabel(69)).toBe('A4');
  });
});

describe('names', () => {
  it('writes letters or solfege', () => {
    const c = { tonic: 0, mode: 'major' as const };
    expect(noteName(64, c, 'letters')).toBe('E');
    expect(noteName(67, c, 'solfege')).toBe('Sol');
    expect(noteName(66, { tonic: 7, mode: 'major' }, 'solfege')).toBe('Fa#');
    expect(noteName(64, c, 'off')).toBe('');
  });
  it('names keys and counts fifths', () => {
    expect(keyFifths({ tonic: 2, mode: 'major' })).toBe(2);
    expect(keyFifths({ tonic: 4, mode: 'minor' })).toBe(1);
    expect(keyFifths({ tonic: 10, mode: 'major' })).toBe(-2);
    expect(keyLabel({ tonic: 3, mode: 'major' })).toBe('Eb major');
    expect(keyLabel({ tonic: 6, mode: 'minor' })).toBe('F# minor');
  });
  it('formats and parses chord symbols', () => {
    expect(chordSymbol(9, 'min', { tonic: 0, mode: 'major' })).toBe('Am');
    expect(chordSymbol(10, '7', { tonic: 5, mode: 'major' })).toBe('Bb7');
    expect(parseChordSymbol('F#m')).toEqual({ root: 6, quality: 'min' });
    expect(parseChordSymbol('Bbmaj7')).toEqual({ root: 10, quality: 'maj7' });
    expect(parseChordSymbol('Xm')).toBeNull();
    expect(triadOf('m7')).toBe('min');
    expect(triadOf('sus4')).toBe('maj');
  });
  it('knows which notes are in a key', () => {
    expect(inKey(66, { tonic: 7, mode: 'major' })).toBe(true);
    expect(inKey(65, { tonic: 7, mode: 'major' })).toBe(false);
    expect(inKey(68, { tonic: 9, mode: 'minor' })).toBe(true); // raised 7th
  });
});

describe('key detection (Krumhansl-Kessler)', () => {
  const notes = (ps: number[]) => ps.map((pitch) => ({ pitch, dur: 1 }));
  it('finds C major from a C major melody', () => {
    const k = detectKey(notes([60, 62, 64, 65, 67, 69, 71, 72, 67, 64, 60, 67, 60]));
    expect(k).toMatchObject({ tonic: 0, mode: 'major' });
  });
  it('finds A minor when the melody leans on A and G#', () => {
    const k = detectKey(notes([69, 71, 72, 74, 76, 72, 69, 68, 69, 64, 69, 72, 76, 69, 68, 69]));
    expect(k).toMatchObject({ tonic: 9, mode: 'minor' });
  });
  it('finds G major and E-flat major', () => {
    expect(detectKey(notes([67, 69, 71, 72, 74, 76, 78, 79, 74, 71, 67, 74, 67]))).toMatchObject({ tonic: 7, mode: 'major' });
    expect(detectKey(notes([63, 65, 67, 68, 70, 72, 74, 75, 70, 67, 63, 70, 63]))).toMatchObject({ tonic: 3, mode: 'major' });
  });
});
