import { readFileSync } from 'node:fs';
import { XMLParser } from 'fast-xml-parser';
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { buildModel } from '../src/analyze.js';
import { barBeats } from '../src/chords.js';
import { CLASSICS, classicModel } from '../src/classics.js';
import { buildLevels } from '../src/levels.js';
import { modelFromMidi, readMidi, suggestMelodyTrack, toMidi } from '../src/midi.js';
import { splitNoteDivisions, splitRestDivisions, toMusicXML } from '../src/musicxml.js';
import { modelFromMusicXML, readMusicXML, readMxl, suggestPart } from '../src/musicxml-read.js';
import type { LevelScore } from '../src/types.js';
import { odeToJoy } from './helpers.js';

const parser = new XMLParser({ ignoreAttributes: false, attributeNamePrefix: '@_', isArray: (name) => ['measure', 'note', 'harmony', 'lyric', 'backup'].includes(name) });

function odeLevels() {
  const ref = odeToJoy().map((n, i) => ({ id: `r${i}`, ...n }));
  const model = buildModel({ source: 'midi', notes: ref, melody: ref.filter((n) => n.hand === 'rh'), timeSig: { beats: 4, beatType: 4 }, bpm: 120 });
  return buildLevels(model);
}

/** Checks a MusicXML document's structure: every staff of every bar adds up to the bar length. */
function checkStructure(xml: string, score: LevelScore) {
  const doc = parser.parse(xml);
  const sp = doc['score-partwise'];
  expect(sp['@_version']).toBe('4.0');
  const measures = sp.part.measure as Record<string, unknown>[];
  expect(measures).toHaveLength(score.measures);
  const attrs = measures[0]!.attributes as { divisions: number; staves: number; key: { fifths: number }; clef: unknown[] };
  expect(attrs.divisions).toBe(4);
  expect(attrs.staves).toBe(2);
  expect(attrs.clef).toHaveLength(2);
  const barDiv = barBeats(score.timeSig) * 4;
  for (const m of measures) {
    const notes = (m.note as Record<string, unknown>[]) ?? [];
    const sum: Record<number, number> = { 1: 0, 2: 0 };
    for (const n of notes) if (!('chord' in n)) sum[Number(n.staff)]! += Number(n.duration);
    expect(sum[1]).toBe(barDiv);
    expect(sum[2]).toBe(barDiv);
    expect((m.backup as unknown[]).length).toBe(1);
  }
  return measures;
}

/** Score events as comparable tuples. */
const tuples = (events: LevelScore['rh']) => events.flatMap((e) => e.pitches.map((p) => [e.start, e.dur, p])).sort((a, b) => a[0]! - b[0]! || a[2]! - b[2]!);

describe('MusicXML 4.0 output', () => {
  const levels = odeLevels();
  it('writes valid bars for all four levels', () => {
    for (const l of levels) checkStructure(toMusicXML(l, { title: 'Ode to Joy' }), l);
  });
  it('writes note names as lyrics and fingering at Level 1', () => {
    const xml = toMusicXML(levels[0]!);
    const measures = checkStructure(xml, levels[0]!);
    const first = (measures[0]!.note as Record<string, unknown>[])[0]!;
    expect((first.lyric as { text: string }[])[0]!.text).toBe('E');
    expect(xml).toContain('<fingering');
    expect(xml).not.toContain('<harmony');
  });
  it('writes chord symbols at Level 2', () => {
    const xml = toMusicXML(levels[1]!);
    const measures = checkStructure(xml, levels[1]!);
    const h = (measures[0]!.harmony as { root: { 'root-step': string }; kind: { '#text': string } }[])[0]!;
    expect(h.root['root-step']).toBe('C');
    expect(h.kind['#text']).toBe('major');
  });
  it('reads back the same notes it wrote (round trip)', () => {
    for (const l of levels) {
      const back = readMusicXML(toMusicXML(l));
      const notes = back.parts[0]!.notes;
      const rh = notes.filter((n) => n.staff === 1).map((n) => [n.start, n.dur, n.pitch]).sort((a, b) => a[0]! - b[0]! || a[2]! - b[2]!);
      const lh = notes.filter((n) => n.staff === 2).map((n) => [n.start, n.dur, n.pitch]).sort((a, b) => a[0]! - b[0]! || a[2]! - b[2]!);
      expect(rh).toEqual(tuples(l.rh));
      expect(lh).toEqual(tuples(l.lh));
      expect(back.timeSig).toEqual(l.timeSig);
      expect(back.key).toEqual(l.key);
      expect(back.bpm).toBe(Math.round(l.bpm));
    }
  });
  it('ties notes across bar lines and writes accidentals', () => {
    const ref = [
      { id: 'a', start: 3, dur: 2, pitch: 66, vel: 0.7 },
      { id: 'b', start: 5, dur: 1, pitch: 66, vel: 0.7 },
      { id: 'c', start: 6, dur: 1, pitch: 65, vel: 0.7 },
    ];
    const model = buildModel({ source: 'midi', notes: ref, melody: ref, timeSig: { beats: 4, beatType: 4 }, bpm: 100, key: { tonic: 0, mode: 'major' } });
    const l3 = buildLevels(model)[2]!;
    const xml = toMusicXML(l3);
    expect(xml).toContain('<tie type="start"/>');
    expect(xml).toContain('<accidental>sharp</accidental>');
    expect(xml).toContain('<accidental>natural</accidental>');
    const back = readMusicXML(xml).parts[0]!.notes.filter((n) => n.staff === 1);
    expect(back.map((n) => [n.start, n.dur, n.pitch])).toEqual([
      [3, 2, 66],
      [5, 1, 66],
      [6, 1, 65],
    ]);
  });
  it('splits durations into written values', () => {
    expect(splitNoteDivisions(5)).toEqual([4, 1]);
    expect(splitNoteDivisions(14)).toEqual([12, 2]);
    expect(splitRestDivisions(2, 6, 4, 16)).toEqual([2, 4]);
    expect(splitRestDivisions(0, 16, 4, 16)).toEqual([8, 8]);
  });
  it('escapes titles', () => {
    expect(toMusicXML(levels[0]!, { title: 'Rock & <Roll>' })).toContain('Rock &amp; &lt;Roll&gt;');
  });
});

describe('MusicXML import', () => {
  it('imports our own output as a song model with the same melody', () => {
    const l3 = odeLevels()[2]!;
    const parsed = readMusicXML(toMusicXML(l3, { title: 'Ode' }));
    expect(parsed.title).toBe('Ode');
    const model = modelFromMusicXML(parsed);
    expect(model.melody.map((m) => [m.start, m.pitch])).toEqual(l3.rh.map((e) => [e.start, e.pitches[0]]));
    expect(model.key).toEqual({ tonic: 0, mode: 'major' });
  });
  it('reads compressed .mxl files', async () => {
    const zip = new JSZip();
    zip.file('META-INF/container.xml', '<container><rootfiles><rootfile full-path="score.musicxml"/></rootfiles></container>');
    zip.file('score.musicxml', toMusicXML(odeLevels()[0]!));
    const bytes = await zip.generateAsync({ type: 'uint8array' });
    const xml = await readMxl(bytes);
    expect(readMusicXML(xml).parts[0]!.notes.length).toBeGreaterThan(50);
  });
  it('handles pickups, backup, chords and several parts', () => {
    const xml = `<?xml version="1.0"?><score-partwise version="4.0"><part-list>
      <score-part id="P1"><part-name>Flute</part-name></score-part><score-part id="P2"><part-name>Piano</part-name></score-part></part-list>
      <part id="P1"><measure number="1"><attributes><divisions>2</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>
        <note><pitch><step>A</step><octave>5</octave></pitch><duration>8</duration></note></measure></part>
      <part id="P2"><measure number="0" implicit="yes"><attributes><divisions>2</divisions><key><fifths>1</fifths></key></attributes>
        <note><pitch><step>D</step><octave>5</octave></pitch><duration>2</duration><staff>1</staff></note></measure>
        <measure number="1"><note><pitch><step>G</step><octave>5</octave></pitch><duration>4</duration><staff>1</staff></note>
        <note><chord/><pitch><step>B</step><octave>4</octave></pitch><duration>4</duration><staff>1</staff></note>
        <note><rest/><duration>4</duration><staff>1</staff></note>
        <backup><duration>8</duration></backup>
        <note><pitch><step>G</step><octave>2</octave></pitch><duration>8</duration><staff>2</staff></note></measure></part></score-partwise>`;
    const p = readMusicXML(xml);
    expect(p.parts.map((x) => x.name)).toEqual(['Flute', 'Piano']);
    expect(suggestPart(p)).toBe(1);
    expect(p.key).toEqual({ tonic: 7, mode: 'major' });
    const piano = p.parts[1]!.notes;
    expect(piano.map((n) => [n.start, n.pitch])).toEqual([
      [0, 74],
      [1, 79],
      [1, 71],
      [1, 43],
    ]);
    const model = modelFromMusicXML(p);
    // The one-beat pickup moves to the end of bar 1.
    expect(model.melody[0]).toMatchObject({ start: 3, pitch: 74 });
    expect(model.melody[1]).toMatchObject({ start: 4, pitch: 79 });
  });
  it('rejects files that are not MusicXML', () => {
    expect(() => readMusicXML('<html><body>hi</body></html>')).toThrow(/couldn't read/);
  });
});

describe('MIDI', () => {
  it('writes a level and reads back the same notes', () => {
    for (const l of odeLevels()) {
      const back = readMidi(toMidi(l, { title: 'Ode' }));
      expect(back.bpm).toBeCloseTo(l.bpm, 3);
      expect(back.timeSig).toEqual(l.timeSig);
      const ppq = back.midi.header.ppq;
      const got = (i: number) =>
        back.midi.tracks[i]!.notes.map((n) => [Math.round((n.ticks / ppq) * 1000) / 1000, Math.round((n.durationTicks / ppq) * 1000) / 1000, n.midi]).sort((a, b) => a[0]! - b[0]! || a[2]! - b[2]!);
      expect(got(0)).toEqual(tuples(l.rh));
      expect(got(1)).toEqual(tuples(l.lh));
    }
  });
  it('imports a two-track MIDI file: melody track, key, tempo and chords', () => {
    const bytes = readFileSync(new URL('./fixtures/ode-to-joy.mid', import.meta.url));
    const p = readMidi(bytes);
    expect(p.tracks.map((t) => t.name)).toEqual(['Melody', 'Chords']);
    expect(suggestMelodyTrack(p)).toBe(0);
    expect(p.bpm).toBeCloseTo(128, 3);
    const model = modelFromMidi(p);
    expect(model.melody).toHaveLength(62);
    expect(model.melody.slice(0, 4).map((m) => m.pitch)).toEqual([76, 76, 77, 79]);
    expect(model.key).toEqual({ tonic: 0, mode: 'major' });
    expect(model.measures).toBe(16);
    expect(model.chords[0]).toMatchObject({ root: 0, quality: 'maj' });
    expect(model.beatTimes[4]).toBeCloseTo((4 * 60) / 128, 3);
    expect(model.confidence).toBe(1);
  });
  it('rejects broken files', () => {
    expect(() => readMidi(new Uint8Array([1, 2, 3, 4]))).toThrow(/couldn't read/);
  });
});

describe('free classics', () => {
  it('every classic makes four levels that round-trip through MusicXML and MIDI', () => {
    for (const c of CLASSICS) {
      const model = classicModel(c);
      expect(model.melody.length).toBeGreaterThan(10);
      for (const l of buildLevels(model)) {
        const xml = toMusicXML(l, { title: c.title, composer: c.composer });
        checkStructure(xml, l);
        const back = readMusicXML(xml).parts[0]!.notes.filter((n) => n.staff === 1).map((n) => [n.start, n.dur, n.pitch]);
        expect(back.sort((a, b) => a[0]! - b[0]! || a[2]! - b[2]!)).toEqual(tuples(l.rh));
        expect(readMidi(toMidi(l)).midi.tracks[0]!.notes.length).toBe(l.rh.reduce((s, e) => s + e.pitches.length, 0));
      }
    }
  });
});
