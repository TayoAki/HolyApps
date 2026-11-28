import { View } from 'react-native';

import { Text } from '@/src/ui';

type MiniNote = { pitch: number; beat: number; dur: number; name?: string };

const STEP = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6]; // pitch class → letter index (sharps as the lower letter)
const diatonic = (p: number) => Math.floor(p / 12) * 7 + STEP[p % 12]!;

/**
 * A one-bar notation sample drawn with plain views, for the level cards (ACT-02) where four
 * full score renderers would be too heavy. Real notes from the same arranger levels.
 */
export function MiniStaff({ treble, bass = [], width = 140, gap = 7, names = false, ink = '#1D1B22' }: { treble: MiniNote[]; bass?: MiniNote[]; width?: number; gap?: number; names?: boolean; ink?: string }) {
  const staffH = gap * 4;
  const top = gap * 2;
  const bassTop = top + staffH + gap * 3.2;
  const height = (bass.length ? bassTop + staffH : top + staffH) + gap * (names ? 3.2 : 1.6);
  const left = 8;
  const usable = width - left - 6;
  const x = (beat: number) => left + 6 + (beat / 4) * usable;
  const lines = (y0: number) => [0, 1, 2, 3, 4].map((i) => <View key={`${y0}-${i}`} style={{ position: 'absolute', left, right: 0, top: y0 + i * gap, height: 1, backgroundColor: ink, opacity: 0.55 }} />);
  const note = (n: MiniNote, y0: number, bottomRef: number) => {
    const d = diatonic(n.pitch) - diatonic(bottomRef);
    const y = y0 + staffH - (d * gap) / 2;
    const hollow = n.dur >= 2;
    const cx = x(n.beat);
    const ledger: number[] = [];
    if (d <= -2) for (let k = -2; k >= d; k -= 2) ledger.push(y0 + staffH - (k * gap) / 2);
    if (d >= 10) for (let k = 10; k <= d; k += 2) ledger.push(y0 + staffH - (k * gap) / 2);
    const stemUp = d < 4;
    return (
      <View key={`${n.pitch}-${n.beat}-${y0}`} style={{ position: 'absolute', left: 0, top: 0 }}>
        {ledger.map((ly) => (
          <View key={ly} style={{ position: 'absolute', left: cx - gap * 0.9, top: ly, width: gap * 1.8, height: 1, backgroundColor: ink }} />
        ))}
        <View style={{ position: 'absolute', left: cx - gap * 0.62, top: y - gap * 0.45, width: gap * 1.24, height: gap * 0.9, borderRadius: gap, borderWidth: hollow ? 1.4 : 0, borderColor: ink, backgroundColor: hollow ? 'transparent' : ink, transform: [{ rotate: '-18deg' }] }} />
        {n.dur < 4 ? <View style={{ position: 'absolute', left: stemUp ? cx + gap * 0.52 : cx - gap * 0.6, top: stemUp ? y - gap * 3.2 : y, width: 1.2, height: gap * 3.2, backgroundColor: ink }} /> : null}
        {names && n.name ? (
          <Text style={{ position: 'absolute', left: cx - 10, width: 20, top: (bass.length ? bassTop + staffH : top + staffH) + gap * 0.9, textAlign: 'center', fontSize: 10, lineHeight: 12, color: ink }}>{n.name}</Text>
        ) : null}
      </View>
    );
  };
  return (
    <View style={{ width, height }} accessible={false}>
      {lines(top)}
      {bass.length ? lines(bassTop) : null}
      <View style={{ position: 'absolute', left, top, width: 1, height: bass.length ? bassTop + staffH - top : staffH, backgroundColor: ink, opacity: 0.55 }} />
      <View style={{ position: 'absolute', right: 0, top, width: 1, height: bass.length ? bassTop + staffH - top : staffH, backgroundColor: ink, opacity: 0.55 }} />
      {treble.map((n) => note(n, top, 64))}
      {bass.map((n) => note(n, bassTop, 43))}
    </View>
  );
}

/** The four sample bars for the level cards (ACT-02): the start of Ode to Joy at each level. */
export const LEVEL_SAMPLES: Record<1 | 2 | 3 | 4, { treble: MiniNote[]; bass: MiniNote[] }> = {
  1: { treble: [{ pitch: 64, beat: 0, dur: 1, name: 'E' }, { pitch: 64, beat: 1, dur: 1, name: 'E' }, { pitch: 65, beat: 2, dur: 1, name: 'F' }, { pitch: 67, beat: 3, dur: 1, name: 'G' }], bass: [] },
  2: { treble: [{ pitch: 64, beat: 0, dur: 1, name: 'E' }, { pitch: 64, beat: 1, dur: 1, name: 'E' }, { pitch: 65, beat: 2, dur: 1, name: 'F' }, { pitch: 67, beat: 3, dur: 1, name: 'G' }], bass: [{ pitch: 48, beat: 0, dur: 4 }] },
  3: {
    treble: [{ pitch: 64, beat: 0, dur: 1 }, { pitch: 64, beat: 1, dur: 1 }, { pitch: 65, beat: 2, dur: 1 }, { pitch: 67, beat: 3, dur: 1 }],
    bass: [{ pitch: 48, beat: 0, dur: 2 }, { pitch: 52, beat: 0, dur: 2 }, { pitch: 55, beat: 0, dur: 2 }, { pitch: 47, beat: 2, dur: 2 }, { pitch: 50, beat: 2, dur: 2 }, { pitch: 55, beat: 2, dur: 2 }],
  },
  4: {
    treble: [{ pitch: 64, beat: 0, dur: 1 }, { pitch: 67, beat: 0, dur: 1 }, { pitch: 64, beat: 1, dur: 0.5 }, { pitch: 72, beat: 1.5, dur: 0.5 }, { pitch: 65, beat: 2, dur: 1 }, { pitch: 69, beat: 2, dur: 1 }, { pitch: 67, beat: 3, dur: 1 }, { pitch: 71, beat: 3, dur: 1 }],
    bass: [{ pitch: 36, beat: 0, dur: 1 }, { pitch: 43, beat: 0.5, dur: 0.5 }, { pitch: 48, beat: 1, dur: 1 }, { pitch: 43, beat: 2, dur: 1 }, { pitch: 47, beat: 2.5, dur: 0.5 }, { pitch: 50, beat: 3, dur: 1 }],
  },
};
