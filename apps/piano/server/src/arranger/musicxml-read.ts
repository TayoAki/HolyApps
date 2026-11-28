// GENERATED COPY of packages/arranger/src. Edit there and run `node scripts/sync-arranger.mjs`.
import { XMLParser } from 'fast-xml-parser';
import JSZip from 'jszip';
import { ArrangeError, buildModel } from './analyze.js';
import { barBeats } from './chords.js';
import { pc } from './theory.js';
import type { KeySig, Mode, SongModel, TimeSig } from './types.js';

type XNode = Record<string, unknown>;

const tagOf = (n: XNode) => Object.keys(n).find((k) => k !== ':@') ?? '';
const kids = (n: XNode): XNode[] => (Array.isArray(n[tagOf(n)]) ? (n[tagOf(n)] as XNode[]) : []);
const attr = (n: XNode, name: string) => (n[':@'] as Record<string, string> | undefined)?.[`@_${name}`];
const textOf = (n: XNode | undefined): string => {
  if (!n) return '';
  const t = kids(n).find((k) => '#text' in k);
  return t ? String(t['#text']) : '';
};
const child = (n: XNode, name: string) => kids(n).find((k) => tagOf(k) === name);
const childrenNamed = (n: XNode, name: string) => kids(n).filter((k) => tagOf(k) === name);
const num = (s: string, d = 0) => {
  const v = Number(s);
  return Number.isFinite(v) ? v : d;
};

const STEP_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const FIFTHS_MAJOR = [0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5]; // index = fifths (0..11 wrapping)

export function keyFromFifths(fifths: number, mode: Mode): KeySig {
  const major = FIFTHS_MAJOR[((fifths % 12) + 12) % 12]!;
  return mode === 'minor' ? { tonic: pc(major - 3), mode } : { tonic: major, mode };
}

/** "Bb" + "minor" → key signature. */
export function parseKeyName(name: string, scale: string): KeySig {
  const m = /^([A-G])([#b]?)/.exec(name.trim());
  const tonic = m ? pc(STEP_PC[m[1]!]! + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0)) : 0;
  return { tonic, mode: /min/i.test(scale) ? 'minor' : 'major' };
}

export type XmlNote = { start: number; dur: number; pitch: number; staff: number; voice: number };
export type ParsedScore = {
  title?: string;
  composer?: string;
  parts: { id: string; name: string; notes: XmlNote[]; pickup: number }[];
  timeSig: TimeSig;
  key?: KeySig;
  bpm: number;
  /** Beats of the pickup before the first full bar, 0 if none. */
  pickup: number;
};

const parser = new XMLParser({ preserveOrder: true, ignoreAttributes: false, attributeNamePrefix: '@_', parseTagValue: false, trimValues: true });

/** Reads MusicXML (partwise): parts, notes in beats (ties merged), time and key signatures, tempo. */
export function readMusicXML(xml: string): ParsedScore {
  let doc: XNode[];
  try {
    doc = parser.parse(xml) as XNode[];
  } catch {
    throw new ArrangeError('bad_file', "We couldn't read this file.");
  }
  const root = doc.find((n) => tagOf(n) === 'score-partwise');
  if (!root) {
    if (doc.some((n) => tagOf(n) === 'score-timewise')) throw new ArrangeError('bad_file', 'This MusicXML layout (timewise) is not supported. Export it as partwise MusicXML.');
    throw new ArrangeError('bad_file', "We couldn't read this file.");
  }
  const names = new Map<string, string>();
  const partList = child(root, 'part-list');
  for (const sp of partList ? childrenNamed(partList, 'score-part') : []) names.set(attr(sp, 'id') ?? '', textOf(child(sp, 'part-name')));
  const work = child(root, 'work');
  const title = textOf(work ? child(work, 'work-title') : undefined) || textOf(child(root, 'movement-title')) || undefined;
  const ident = child(root, 'identification');
  const composer = ident ? textOf(childrenNamed(ident, 'creator').find((c) => attr(c, 'type') === 'composer')) || undefined : undefined;

  let timeSig: TimeSig = { beats: 4, beatType: 4 };
  let key: KeySig | undefined;
  let bpm = 0;
  let pickup = 0;
  const parts: ParsedScore['parts'] = [];

  childrenNamed(root, 'part').forEach((part, partIndex) => {
    const id = attr(part, 'id') ?? `P${partIndex + 1}`;
    let divisions = 1;
    let measureStart = 0;
    const notes: XmlNote[] = [];
    const openTies = new Map<string, XmlNote>();
    let partPickup = 0;
    childrenNamed(part, 'measure').forEach((measure, mi) => {
      let pos = 0;
      let maxPos = 0;
      let lastStart = 0;
      let barLen = barBeats(timeSig);
      for (const el of kids(measure)) {
        const t = tagOf(el);
        if (t === 'attributes') {
          const d = child(el, 'divisions');
          if (d) divisions = num(textOf(d), 1) || 1;
          const time = child(el, 'time');
          if (time && partIndex === 0 && mi === 0) {
            timeSig = { beats: num(textOf(child(time, 'beats')), 4), beatType: num(textOf(child(time, 'beat-type')), 4) };
            barLen = barBeats(timeSig);
          }
          const k = child(el, 'key');
          if (k && !key) key = keyFromFifths(num(textOf(child(k, 'fifths'))), textOf(child(k, 'mode')) === 'minor' ? 'minor' : 'major');
        } else if (t === 'backup') {
          pos -= num(textOf(child(el, 'duration')));
        } else if (t === 'forward') {
          pos += num(textOf(child(el, 'duration')));
          maxPos = Math.max(maxPos, pos);
        } else if (t === 'sound' || t === 'direction') {
          const sound = t === 'sound' ? el : child(el, 'sound');
          const tempo = sound ? attr(sound, 'tempo') : undefined;
          if (tempo && !bpm) bpm = num(tempo);
        } else if (t === 'note') {
          if (child(el, 'grace') || child(el, 'cue')) continue;
          const dur = num(textOf(child(el, 'duration')));
          const isChord = !!child(el, 'chord');
          const start = isChord ? lastStart : pos;
          if (!isChord) {
            lastStart = pos;
            pos += dur;
            maxPos = Math.max(maxPos, pos);
          }
          const pitchEl = child(el, 'pitch');
          if (!pitchEl || child(el, 'rest')) continue;
          const step = textOf(child(pitchEl, 'step'));
          const alter = num(textOf(child(pitchEl, 'alter')));
          const octave = num(textOf(child(pitchEl, 'octave')), 4);
          const pitch = (octave + 1) * 12 + (STEP_PC[step] ?? 0) + Math.round(alter);
          const staff = num(textOf(child(el, 'staff')), 1);
          const voice = num(textOf(child(el, 'voice')), 1);
          const ties = childrenNamed(el, 'tie').map((x) => attr(x, 'type'));
          const startBeat = measureStart + start / divisions;
          const durBeat = dur / divisions;
          const tieKey = `${pitch}:${staff}`;
          if (ties.includes('stop') && openTies.has(tieKey)) {
            const open = openTies.get(tieKey)!;
            open.dur = startBeat + durBeat - open.start;
            if (!ties.includes('start')) openTies.delete(tieKey);
            continue;
          }
          const note: XmlNote = { start: startBeat, dur: durBeat, pitch, staff, voice };
          notes.push(note);
          if (ties.includes('start')) openTies.set(tieKey, note);
        }
      }
      const len = maxPos / divisions;
      if (mi === 0 && (attr(measure, 'implicit') === 'yes' || (len > 0 && len < barLen - 1e-6))) partPickup = len;
      measureStart += mi === 0 && partPickup > 0 ? partPickup : Math.max(len, barLen);
    });
    if (partIndex === 0) pickup = partPickup;
    parts.push({ id, name: names.get(id) || `Part ${partIndex + 1}`, notes, pickup: partPickup });
  });
  if (!parts.some((p) => p.notes.length)) throw new ArrangeError('bad_file', "We couldn't find any notes in this file.");
  return { ...(title ? { title } : {}), ...(composer ? { composer } : {}), parts, timeSig, ...(key ? { key } : {}), bpm: bpm || 100, pickup };
}

/** Unzips a compressed .mxl and returns the MusicXML text of its root file. */
export async function readMxl(bytes: Uint8Array | ArrayBuffer): Promise<string> {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(bytes);
  } catch {
    throw new ArrangeError('bad_file', "We couldn't read this file.");
  }
  let rootPath: string | undefined;
  const container = zip.file('META-INF/container.xml');
  if (container) {
    const m = /full-path="([^"]+)"/.exec(await container.async('string'));
    rootPath = m?.[1];
  }
  rootPath ??= Object.keys(zip.files).find((f) => /\.(musicxml|xml)$/i.test(f) && !f.startsWith('META-INF'));
  const file = rootPath ? zip.file(rootPath) : null;
  if (!file) throw new ArrangeError('bad_file', "We couldn't find the score inside this .mxl file.");
  return file.async('string');
}

/** Index of the part to arrange: the first piano part, else the first part with notes (ADD-04). */
export function suggestPart(p: ParsedScore): number {
  const piano = p.parts.findIndex((x) => /piano|klavier|pno/i.test(x.name) && x.notes.length);
  if (piano >= 0) return piano;
  return Math.max(0, p.parts.findIndex((x) => x.notes.length));
}

/** Song model from a parsed score. The melody is the top line of the upper staff. */
export function modelFromMusicXML(p: ParsedScore, opts: { part?: number } = {}): SongModel {
  const part = p.parts[opts.part ?? suggestPart(p)];
  if (!part || !part.notes.length) throw new ArrangeError('bad_file', "We couldn't find any notes in this part.");
  const bar = barBeats(p.timeSig);
  // A pickup is placed at the end of bar 1, after rests, so bar lines stay on the grid.
  const shift = part.pickup > 0 ? bar - part.pickup : 0;
  const notes = part.notes.map((n, i) => ({ id: `x${i}`, start: n.start + shift, dur: n.dur, pitch: n.pitch, vel: 0.7 }));
  const upper = notes.filter((_, i) => part.notes[i]!.staff === 1);
  const byStart = new Map<number, (typeof notes)[number]>();
  for (const n of upper.length ? upper : notes) {
    const k = Math.round(n.start * 1000) / 1000;
    const prev = byStart.get(k);
    if (!prev || n.pitch > prev.pitch) byStart.set(k, n);
  }
  const melody = [...byStart.values()].sort((a, b) => a.start - b.start);
  return buildModel({ source: 'musicxml', notes, melody, timeSig: p.timeSig, bpm: p.bpm, ...(p.key ? { key: p.key } : {}) });
}
