/**
 * MIDI keyboards (PRAC-03). iOS/Android need the `keyleaf-midi` Expo module (CoreMIDI and
 * Bluetooth MIDI pairing; plan in README), which isn't in this build, so this native stub reports
 * "not available" and practice uses the microphone or on-screen keys. The web build uses Web MIDI.
 */
export type MidiSource = { id: string; name: string; manufacturer: string };
export type MidiNote = { pitch: number; velocity: number; on: boolean };

export function midiSupported(): boolean {
  return false;
}
export async function listMidiSources(): Promise<MidiSource[]> {
  return [];
}
export async function connectMidi(_id: string, _onNote: (n: MidiNote) => void): Promise<() => void> {
  throw new Error('MIDI needs the Keyleaf iPhone or Android app');
}
export function onMidiSourcesChanged(_cb: (s: MidiSource[]) => void): () => void {
  return () => undefined;
}
export const MIDI_UNAVAILABLE_REASON = 'Keyboards connect in the iPhone and Android app (needs the CoreMIDI module in a development build).';
