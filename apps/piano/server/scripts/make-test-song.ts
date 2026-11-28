/**
 * Writes the synthetic test songs used for the end-to-end check and the Basic Pitch spike:
 *   ode-to-joy.mid          source MIDI (melody + chords tracks)
 *   ode-to-joy-piano.wav    additive piano rendering, 30 s at 128 BPM
 *   ode-to-joy-band.wav     same with a pad, drums and noise
 * Usage: npm run make:test-song -- <out dir>
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { bandMix, odeToJoyNotes, renderPiano, wavBytes } from '../test/synth.js';

const out = process.argv[2] ?? 'test-songs';
mkdirSync(out, { recursive: true });
const BPM = 128;
const { melody, accomp, pad, beats } = odeToJoyNotes(BPM);
const seconds = (beats * 60) / BPM + 1;

const { Midi } = createRequire(import.meta.url)('@tonejs/midi') as typeof import('@tonejs/midi');
const midi = new Midi();
midi.header.setTempo(BPM);
midi.header.timeSignatures.push({ ticks: 0, timeSignature: [4, 4] });
midi.header.name = 'Ode to Joy';
const rh = midi.addTrack();
rh.name = 'Melody';
for (const n of melody) rh.addNote({ midi: n.midi, time: n.time, duration: n.duration, velocity: n.velocity });
const lh = midi.addTrack();
lh.name = 'Chords';
for (const n of accomp) lh.addNote({ midi: n.midi, time: n.time, duration: n.duration, velocity: n.velocity });
writeFileSync(join(out, 'ode-to-joy.mid'), Buffer.from(midi.toArray()));

const piano = renderPiano([...melody, ...accomp], seconds);
writeFileSync(join(out, 'ode-to-joy-piano.wav'), wavBytes(piano));
writeFileSync(join(out, 'ode-to-joy-band.wav'), wavBytes(bandMix(piano, pad, beats, 60 / BPM)));
console.log(`wrote ${out}/ode-to-joy.mid, -piano.wav, -band.wav (${seconds.toFixed(1)} s, ${melody.length + accomp.length} notes)`);
