// GENERATED COPY of packages/arranger/src. Edit there and run `node scripts/sync-arranger.mjs`.
import { barBeats } from './chords.js';
import { keyAlters, keyFifths, noteName, spell, type Step } from './theory.js';
import type { ChordQuality, ChordSymbol, LevelScore, ScoreEvent } from './types.js';

export const DIVISIONS = 4; // per quarter note: a 16th is one division

export type MusicXmlMeta = {
  title?: string;
  composer?: string;
  /** Shown as the arranger credit, e.g. "Keyleaf · Level 1". */
  arranger?: string;
  rights?: string;
  /** ISO date for <encoding-date>; omitted when not given so output stays deterministic. */
  date?: string;
};

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const NOTE_TYPES: [number, string, number][] = [
  [16, 'whole', 0],
  [12, 'half', 1],
  [8, 'half', 0],
  [6, 'quarter', 1],
  [4, 'quarter', 0],
  [3, 'eighth', 1],
  [2, 'eighth', 0],
  [1, '16th', 0],
];

/** Splits a note of `len` divisions into written values (largest first). */
export function splitNoteDivisions(len: number): number[] {
  const out: number[] = [];
  let rest = len;
  while (rest > 0) {
    const d = NOTE_TYPES.find(([v]) => v <= rest)![0];
    out.push(d);
    rest -= d;
  }
  return out;
}

/** Splits a rest so each piece starts on a beat or ends on one, as engravers do. */
export function splitRestDivisions(pos: number, len: number, beatDiv: number, barDiv: number): number[] {
  const out: number[] = [];
  let p = pos;
  let rest = len;
  while (rest > 0) {
    let d: number;
    const toBeat = beatDiv - (p % beatDiv);
    if (toBeat !== beatDiv) d = Math.min(rest, toBeat);
    else if (p % (beatDiv * 2) === 0 && rest >= beatDiv * 2 && barDiv % (beatDiv * 2) === 0 && (p + beatDiv * 2 <= barDiv)) d = beatDiv * 2;
    else d = Math.min(rest, beatDiv);
    // A rest that isn't a single written value is split further.
    for (const piece of splitNoteDivisions(d)) out.push(piece);
    p += d;
    rest -= d;
  }
  return out;
}

const KIND: Record<ChordQuality, [string, string]> = {
  maj: ['major', ''],
  min: ['minor', 'm'],
  '7': ['dominant', '7'],
  maj7: ['major-seventh', 'maj7'],
  m7: ['minor-seventh', 'm7'],
  sus4: ['suspended-fourth', 'sus4'],
  dim: ['diminished', 'dim'],
};

const ACCIDENTAL: Record<number, string> = { [-2]: 'flat-flat', [-1]: 'flat', 0: 'natural', 1: 'sharp', 2: 'double-sharp' };

type Seg = { start: number; end: number; ev: ScoreEvent; tieIn: boolean; tieOut: boolean };

/** Renders a level as MusicXML 4.0: one piano part, two staves, 4 divisions per quarter. */
export function toMusicXML(score: LevelScore, meta: MusicXmlMeta = {}): string {
  const bar = barBeats(score.timeSig);
  const barDiv = Math.round(bar * DIVISIONS);
  const beatDiv = Math.round((4 / score.timeSig.beatType) * DIVISIONS);
  const key = score.key;
  const fifths = keyFifths(key);
  const out: string[] = [];
  out.push('<?xml version="1.0" encoding="UTF-8" standalone="no"?>');
  out.push('<!DOCTYPE score-partwise PUBLIC "-//Recordare//DTD MusicXML 4.0 Partwise//EN" "http://www.musicxml.org/dtds/partwise.dtd">');
  out.push('<score-partwise version="4.0">');
  if (meta.title) out.push(`  <work><work-title>${esc(meta.title)}</work-title></work>`);
  out.push('  <identification>');
  if (meta.composer) out.push(`    <creator type="composer">${esc(meta.composer)}</creator>`);
  if (meta.arranger) out.push(`    <creator type="arranger">${esc(meta.arranger)}</creator>`);
  if (meta.rights) out.push(`    <rights>${esc(meta.rights)}</rights>`);
  out.push(`    <encoding><software>Keyleaf arranger</software>${meta.date ? `<encoding-date>${esc(meta.date)}</encoding-date>` : ''}</encoding>`);
  out.push('  </identification>');
  out.push('  <part-list><score-part id="P1"><part-name>Piano</part-name></score-part></part-list>');
  out.push('  <part id="P1">');

  const lyricsOn = score.noteNames !== 'off';
  const toDiv = (beats: number) => Math.round(beats * DIVISIONS);

  const segmentsFor = (events: ScoreEvent[], m: number): Seg[] => {
    const ms = m * bar;
    const me = ms + bar;
    const segs: Seg[] = [];
    for (const ev of events) {
      const s = ev.start;
      const e = ev.start + ev.dur;
      if (e <= ms + 1e-6 || s >= me - 1e-6) continue;
      segs.push({ start: Math.max(s, ms), end: Math.min(e, me), ev, tieIn: s < ms - 1e-6, tieOut: e > me + 1e-6 });
    }
    return segs.sort((a, b) => a.start - b.start);
  };

  for (let m = 0; m < score.measures; m++) {
    out.push(`    <measure number="${m + 1}">`);
    if (m === 0) {
      out.push('      <attributes>');
      out.push(`        <divisions>${DIVISIONS}</divisions>`);
      out.push(`        <key><fifths>${fifths}</fifths><mode>${key.mode}</mode></key>`);
      out.push(`        <time><beats>${score.timeSig.beats}</beats><beat-type>${score.timeSig.beatType}</beat-type></time>`);
      out.push('        <staves>2</staves>');
      out.push('        <clef number="1"><sign>G</sign><line>2</line></clef>');
      out.push('        <clef number="2"><sign>F</sign><line>4</line></clef>');
      out.push('      </attributes>');
      out.push('      <direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit>' +
        `<per-minute>${Math.round(score.bpm)}</per-minute></metronome></direction-type><staff>1</staff><sound tempo="${Math.round(score.bpm)}"/></direction>`);
    }
    for (const staff of [1, 2] as const) {
      if (staff === 2) out.push(`      <backup><duration>${barDiv}</duration></backup>`);
      const events = staff === 1 ? score.rh : score.lh;
      const segs = segmentsFor(events, m);
      const chords = staff === 1 ? score.chords.filter((c) => c.start >= m * bar - 1e-6 && c.start < (m + 1) * bar - 1e-6) : [];
      let pending = [...chords];
      const alterState = new Map<string, number>();
      const sig = keyAlters(fifths);
      let pos = 0; // divisions from the bar line

      const harmonyBefore = (from: number, to: number) => {
        const here = pending.filter((c) => toDiv(c.start - m * bar) >= from && toDiv(c.start - m * bar) < to);
        pending = pending.filter((c) => !here.includes(c));
        for (const c of here) out.push(harmonyXml(c, toDiv(c.start - m * bar) - from, key));
      };

      if (!segs.length) {
        harmonyBefore(0, barDiv);
        out.push(`      <note><rest measure="yes"/><duration>${barDiv}</duration><voice>${staff}</voice><staff>${staff}</staff></note>`);
        continue;
      }
      for (const seg of segs) {
        const s = toDiv(seg.start - m * bar);
        const e = toDiv(seg.end - m * bar);
        if (e <= pos) continue;
        const from = Math.max(s, pos);
        if (from > pos) {
          for (const d of splitRestDivisions(pos, from - pos, beatDiv, barDiv)) {
            harmonyBefore(pos, pos + d);
            out.push(restXml(d, staff));
            pos += d;
          }
        }
        const pieces = splitNoteDivisions(e - pos);
        pieces.forEach((d, pi) => {
          harmonyBefore(pos, pos + d);
          const first = pi === 0 && !seg.tieIn && from === s;
          const tieStop = pi > 0 || seg.tieIn;
          const tieStart = pi < pieces.length - 1 || seg.tieOut;
          seg.ev.pitches.forEach((p, k) => {
            const sp = spell(p, key);
            const id = `${sp.step}${sp.octave}`;
            const current = alterState.has(id) ? alterState.get(id)! : sig[sp.step as Step];
            let acc: string | null = null;
            if (current !== sp.alter && !tieStop) {
              acc = ACCIDENTAL[sp.alter] ?? null;
              alterState.set(id, sp.alter);
            } else if (tieStop && current !== sp.alter) {
              alterState.set(id, sp.alter);
            }
            const [, type, dots] = NOTE_TYPES.find(([v]) => v === d)!;
            const parts: string[] = ['      <note>'];
            if (k > 0) parts.push('<chord/>');
            parts.push(`<pitch><step>${sp.step}</step>${sp.alter ? `<alter>${sp.alter}</alter>` : ''}<octave>${sp.octave}</octave></pitch>`);
            parts.push(`<duration>${d}</duration>`);
            if (tieStop) parts.push('<tie type="stop"/>');
            if (tieStart) parts.push('<tie type="start"/>');
            parts.push(`<voice>${staff}</voice><type>${type}</type>${'<dot/>'.repeat(dots)}`);
            if (acc) parts.push(`<accidental>${acc}</accidental>`);
            parts.push(`<staff>${staff}</staff>`);
            const notations: string[] = [];
            if (tieStop) notations.push('<tied type="stop"/>');
            if (tieStart) notations.push('<tied type="start"/>');
            const finger = seg.ev.fingers?.[k];
            if (first && score.fingering && finger) notations.push(`<technical><fingering placement="${staff === 1 ? 'above' : 'below'}">${finger}</fingering></technical>`);
            if (notations.length) parts.push(`<notations>${notations.join('')}</notations>`);
            if (first && lyricsOn && seg.ev.pitches.length === 1 && score.level <= 2) {
              parts.push(`<lyric number="1" placement="below"><syllabic>single</syllabic><text>${esc(noteName(p, key, score.noteNames))}</text></lyric>`);
            }
            parts.push('</note>');
            out.push(parts.join(''));
          });
          pos += d;
        });
      }
      if (pos < barDiv) {
        for (const d of splitRestDivisions(pos, barDiv - pos, beatDiv, barDiv)) {
          harmonyBefore(pos, pos + d);
          out.push(restXml(d, staff));
          pos += d;
        }
      }
      // Chord symbols after the last onset (rare): attach with an offset from the end.
      for (const c of pending) out.push(harmonyXml(c, 0, key));
      pending = [];
    }
    if (m === score.measures - 1) out.push('      <barline location="right"><bar-style>light-heavy</bar-style></barline>');
    out.push('    </measure>');
  }
  out.push('  </part>');
  out.push('</score-partwise>');
  return out.join('\n') + '\n';
}

function restXml(d: number, staff: number): string {
  const [, type, dots] = NOTE_TYPES.find(([v]) => v === d)!;
  return `      <note><rest/><duration>${d}</duration><voice>${staff}</voice><type>${type}</type>${'<dot/>'.repeat(dots)}<staff>${staff}</staff></note>`;
}

function harmonyXml(c: ChordSymbol, offset: number, key: LevelScore['key']): string {
  const sp = spell(c.root + 60, key);
  const [kind, text] = KIND[c.quality];
  return (
    `      <harmony print-frame="no"><root><root-step>${sp.step}</root-step>${sp.alter ? `<root-alter>${sp.alter}</root-alter>` : ''}</root>` +
    `<kind text="${text}">${kind}</kind>${offset ? `<offset>${offset}</offset>` : ''}<staff>1</staff></harmony>`
  );
}
