/** Web MIDI (Chrome, Edge): USB keyboards work in the browser preview too. */
export type MidiSource = { id: string; name: string; manufacturer: string };
export type MidiNote = { pitch: number; velocity: number; on: boolean };

type MidiInput = { id: string; name?: string | null; manufacturer?: string | null; onmidimessage: ((e: { data: Uint8Array }) => void) | null };
type MidiAccess = { inputs: Map<string, MidiInput>; onstatechange: (() => void) | null };

let access: Promise<MidiAccess> | null = null;
function getAccess(): Promise<MidiAccess> {
  const nav = navigator as unknown as { requestMIDIAccess?: () => Promise<MidiAccess> };
  if (!nav.requestMIDIAccess) return Promise.reject(new Error('This browser has no Web MIDI'));
  access ??= nav.requestMIDIAccess();
  return access;
}

export function midiSupported(): boolean {
  return typeof navigator !== 'undefined' && 'requestMIDIAccess' in navigator;
}

export async function listMidiSources(): Promise<MidiSource[]> {
  const a = await getAccess();
  return [...a.inputs.values()].map((i) => ({ id: i.id, name: i.name || 'MIDI keyboard', manufacturer: i.manufacturer || '' }));
}

export async function connectMidi(id: string, onNote: (n: MidiNote) => void): Promise<() => void> {
  const a = await getAccess();
  const input = a.inputs.get(id);
  if (!input) throw new Error('Keyboard disconnected');
  input.onmidimessage = (e) => {
    const [status = 0, pitch = 0, vel = 0] = e.data;
    const kind = status & 0xf0;
    if (kind === 0x90 && vel > 0) onNote({ pitch, velocity: vel / 127, on: true });
    else if (kind === 0x80 || (kind === 0x90 && vel === 0)) onNote({ pitch, velocity: 0, on: false });
  };
  return () => {
    input.onmidimessage = null;
  };
}

export function onMidiSourcesChanged(cb: (s: MidiSource[]) => void): () => void {
  let live = true;
  getAccess()
    .then((a) => {
      a.onstatechange = () => {
        if (live) void listMidiSources().then(cb);
      };
    })
    .catch(() => undefined);
  return () => {
    live = false;
  };
}
export const MIDI_UNAVAILABLE_REASON = 'This browser has no Web MIDI. Try Chrome or Edge, or use the on-screen keys.';
