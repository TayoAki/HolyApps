import { Pressable, StyleSheet, View } from 'react-native';

import type { Level } from '@/src/arranger';
import { LEVEL_CAPTIONS, LEVEL_NAMES } from '@/src/lib/useLevel';
import { radius, space, useTheme } from '@/src/theme';
import { Icon, Text } from '@/src/ui';

/** SONG-03: four named level chips with a caption of what changes. */
export function LevelChips({
  value,
  onChange,
  locked = [],
  caption = true,
  compact = false,
  simpleLeftHand = false,
}: {
  value: Level;
  onChange: (l: Level) => void;
  locked?: Level[];
  caption?: boolean;
  compact?: boolean;
  simpleLeftHand?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: space.sm }}>
      <View style={styles.row} accessibilityRole="tablist">
        {([1, 2, 3, 4] as Level[]).map((l) => {
          const active = l === value;
          const lock = locked.includes(l);
          return (
            <Pressable
              key={l}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`Level ${l}, ${LEVEL_NAMES[l]}${lock ? ', Plus' : ''}`}
              testID={`level-${l}`}
              onPress={() => onChange(l)}
              style={({ pressed }) => [
                styles.chip,
                compact && { paddingVertical: 6 },
                { backgroundColor: active ? colors.ink : colors.surface, borderColor: active ? colors.ink : colors.line, opacity: pressed ? 0.8 : 1 },
              ]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Text variant="bodyStrong" color={active ? colors.bg : colors.ink} style={{ fontSize: compact ? 14 : 16 }}>
                  {l}
                </Text>
                {lock ? <Icon name="lock" size={11} color={active ? colors.bg : colors.muted} /> : null}
              </View>
              {!compact ? (
                <Text variant="caption" color={active ? colors.bg : colors.muted} numberOfLines={1} style={{ fontSize: 11, lineHeight: 14 }}>
                  {LEVEL_NAMES[l]}
                </Text>
              ) : null}
            </Pressable>
          );
        })}
      </View>
      {caption ? (
        <Text variant="caption" testID="level-caption">
          {simpleLeftHand && (value === 2 || value === 3) ? 'Simple left hand added' : LEVEL_CAPTIONS[value]}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: 6 },
  chip: { flex: 1, alignItems: 'center', borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, paddingVertical: 8, paddingHorizontal: 4, gap: 1 },
});
