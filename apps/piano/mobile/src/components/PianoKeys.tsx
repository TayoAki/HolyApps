import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { noteName } from '@/src/arranger';
import { pitchToKeyLabel } from '@/src/practice/keymap';
import { useTheme } from '@/src/theme';
import { Text } from '@/src/ui';

const BLACK = new Set([1, 3, 6, 8, 10]);
// React Native Web delays onPressIn by 50 ms unless told not to; keys must answer at once.
const NO_DELAY = { delayPressIn: 0, unstable_pressDelay: 0 } as object;
const C_MAJOR = { tonic: 0, mode: 'major' as const };

/**
 * On-screen keys (PRAC-02 "On-screen keys", PRAC-06 hints, SONG-08 style colours): a keyboard
 * strip from `low` to `high`. Expected keys glow blue, hits green, a wrong key red.
 */
export function PianoKeys({
  low,
  high,
  onPress,
  expected = [],
  hit = [],
  wrong = null,
  hint = null,
  height = 150,
  octaveShift = 0,
  showKeys = Platform.OS === 'web',
  labels = 'letters',
}: {
  low: number;
  high: number;
  onPress?: (pitch: number) => void;
  expected?: number[];
  hit?: number[];
  wrong?: number | null;
  hint?: number | null;
  height?: number;
  octaveShift?: number;
  showKeys?: boolean;
  labels?: 'letters' | 'solfege' | 'off';
}) {
  const { colors } = useTheme();
  const whites: number[] = [];
  for (let p = low; p <= high; p++) if (!BLACK.has(p % 12)) whites.push(p);
  const w = 100 / whites.length;
  const fill = (p: number, white: boolean) => {
    if (wrong === p) return colors.danger;
    if (hit.includes(p)) return colors.success;
    if (expected.includes(p) || hint === p) return colors.info;
    return white ? colors.keyWhite : colors.keyBlack;
  };
  return (
    <View style={[styles.wrap, { height, backgroundColor: colors.keyBlack }]} accessibilityLabel="On-screen piano keys">
      {whites.map((p, i) => {
        const active = wrong === p || hit.includes(p) || expected.includes(p) || hint === p;
        const k = showKeys ? pitchToKeyLabel(p, octaveShift) : null;
        return (
          <Pressable
            key={p}
            testID={`key-${p}`}
            accessibilityRole="button"
            accessibilityLabel={noteName(p, C_MAJOR, 'letters') + Math.floor(p / 12 - 1)}
            {...NO_DELAY}
            onPressIn={() => onPress?.(p)}
            style={[styles.white, { left: `${i * w}%`, width: `${w}%`, backgroundColor: fill(p, true), borderColor: colors.keyLine }]}>
            <View style={styles.whiteLabel}>
              {k ? (
                <Text variant="caption" color={active ? '#fff' : colors.faint} style={{ fontSize: 10, lineHeight: 12 }}>
                  {k}
                </Text>
              ) : null}
              {labels !== 'off' ? (
                <Text variant="caption" color={active ? '#fff' : '#6B6672'} style={{ fontSize: 12, fontWeight: '600' }}>
                  {noteName(p, C_MAJOR, labels)}
                </Text>
              ) : null}
            </View>
          </Pressable>
        );
      })}
      {whites.map((p, i) => {
        const b = p + 1;
        if (!BLACK.has(b % 12) || b > high) return null;
        const k = showKeys ? pitchToKeyLabel(b, octaveShift) : null;
        return (
          <Pressable
            key={b}
            testID={`key-${b}`}
            accessibilityRole="button"
            accessibilityLabel={noteName(b, C_MAJOR, 'letters')}
            {...NO_DELAY}
            onPressIn={() => onPress?.(b)}
            style={[styles.black, { left: `${(i + 1) * w - w * 0.32}%`, width: `${w * 0.64}%`, height: height * 0.6, backgroundColor: fill(b, false) }]}>
            {k ? (
              <Text variant="caption" color="#BBB" style={{ fontSize: 9, textAlign: 'center', marginTop: 'auto', marginBottom: 4 }}>
                {k}
              </Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

/** Keyboard range that covers the passage, at least two octaves from a C. */
export function keyRange(pitches: number[]): { low: number; high: number } {
  if (!pitches.length) return { low: 60, high: 83 };
  let lo = Math.min(...pitches);
  let hi = Math.max(...pitches);
  lo = lo - (lo % 12);
  hi = Math.max(hi, lo + 23);
  hi = hi + (11 - (hi % 12));
  if (hi - lo > 47) hi = lo + 47;
  return { low: lo, high: hi };
}

const styles = StyleSheet.create({
  wrap: { position: 'relative', width: '100%', borderRadius: 10, overflow: 'hidden' },
  white: { position: 'absolute', top: 0, bottom: 0, borderWidth: StyleSheet.hairlineWidth, borderBottomLeftRadius: 6, borderBottomRightRadius: 6 },
  whiteLabel: { position: 'absolute', bottom: 6, left: 0, right: 0, alignItems: 'center', gap: 1 },
  black: { position: 'absolute', top: 0, borderBottomLeftRadius: 4, borderBottomRightRadius: 4, zIndex: 2 },
});
