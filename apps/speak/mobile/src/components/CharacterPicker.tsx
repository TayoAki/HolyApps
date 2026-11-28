import { Pressable, StyleSheet, View } from 'react-native';

import { PlayButton, Portrait } from '@/src/components/common';
import { CHARACTERS } from '@/src/content/characters';
import { useT } from '@/src/i18n';
import { radius, space, useTheme } from '@/src/theme';
import { Icon, Text } from '@/src/ui';

/** SCEN-04 Characters: name, one line of personality, accent label and a sample. */
export function CharacterPicker({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { colors } = useTheme();
  const t = useT();
  return (
    <View style={{ gap: space.sm }} accessibilityRole="radiogroup">
      {CHARACTERS.map((c) => {
        const on = c.id === value;
        return (
          <Pressable
            key={c.id}
            accessibilityRole="radio"
            accessibilityState={{ checked: on }}
            onPress={() => onChange(c.id)}
            style={[styles.row, { backgroundColor: on ? colors.accentSoft : colors.surface, borderColor: on ? colors.accent : colors.line }]}>
            <Portrait characterId={c.id} size={44} />
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="bodyStrong">{c.name}</Text>
              <Text variant="caption">{t(`char.${c.id}` as never)}</Text>
              <Text variant="caption" color={colors.accent}>
                {t(`accent.${c.accent}` as never)}
              </Text>
            </View>
            <PlayButton text={`Hi, I'm ${c.name}. Nice to meet you. How are you today?`} characterId={c.id} size={16} slow={false} />
            {on ? <Icon name="checkCircle" size={20} color={colors.accent} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, borderRadius: radius.lg, borderWidth: 1.5, padding: space.md },
});
