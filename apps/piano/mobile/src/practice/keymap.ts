/**
 * Computer keyboard as a piano for the web preview (and iPad keyboards): the usual DAW layout.
 * A S D F G H J K L ; ' are white keys from C; W E T Y U O P are the black keys. Z and X move
 * an octave down or up.
 */
const MAP: Record<string, number> = {
  a: 0, w: 1, s: 2, e: 3, d: 4, f: 5, t: 6, g: 7, y: 8, h: 9, u: 10, j: 11,
  k: 12, o: 13, l: 14, p: 15, ';': 16, "'": 17,
};

export function keyToPitch(key: string, octaveShift: number): number | null {
  const k = key.toLowerCase();
  const off = MAP[k];
  return off === undefined ? null : 60 + 12 * octaveShift + off;
}

/** The computer key that plays a pitch at the current octave (shown on the on-screen keys). */
export function pitchToKeyLabel(pitch: number, octaveShift: number): string | null {
  const off = pitch - (60 + 12 * octaveShift);
  const entry = Object.entries(MAP).find(([, v]) => v === off);
  return entry ? entry[0].toUpperCase() : null;
}
