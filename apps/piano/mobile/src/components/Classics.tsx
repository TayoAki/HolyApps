import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { CLASSICS, type ClassicPiece } from '@/src/arranger';
import { ensureClassic } from '@/src/db/songs';
import { useEntitlement } from '@/src/services/purchases';
import type { Genre } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Icon, Text } from '@/src/ui';

export const THEME_LABEL: Record<ClassicPiece['theme'], string> = { holiday: 'Holiday', first: 'First pieces', famous: 'Famous classics' };

/** Holiday pieces first in December, then the chosen genres (LIB-02, PROG-01). */
export function orderedClassics(genres: Genre[] = [], now = new Date()): ClassicPiece[] {
  const december = now.getMonth() === 11 || (now.getMonth() === 10 && now.getDate() >= 20);
  const score = (c: ClassicPiece) => (december && c.theme === 'holiday' ? 10 : 0) + (c.genres.some((g) => genres.includes(g as Genre)) ? 3 : 0) + (c.theme === 'first' ? 1 : 0);
  return [...CLASSICS].sort((a, b) => score(b) - score(a));
}

export async function openClassic(id: string, opts: { first?: boolean } = {}) {
  const song = await ensureClassic(id);
  if (opts.first) router.push({ pathname: '/practice/[id]', params: { id: song.id, first: '1', level: '1' } });
  else router.push({ pathname: '/song/[id]', params: { id: song.id } });
}

export function ClassicTile({ piece, onPress, wide }: { piece: ClassicPiece; onPress: () => void; wide?: boolean }) {
  const { colors } = useTheme();
  const plus = useEntitlement((s) => s.plus);
  const tint = piece.theme === 'holiday' ? colors.accentSoft : piece.theme === 'famous' ? colors.infoSoft : colors.successSoft;
  const ink = piece.theme === 'holiday' ? colors.accent : piece.theme === 'famous' ? colors.info : colors.success;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${piece.title}, ${piece.composer}`}
      onPress={onPress}
      testID={`classic-${piece.id}`}
      style={({ pressed }) => [styles.tile, wide ? { flex: 1 } : { width: 150 }, { backgroundColor: tint, opacity: pressed ? 0.85 : 1 }]}>
      <Icon name={piece.theme === 'holiday' ? 'gift' : 'note'} size={18} color={ink} />
      <Text variant="bodyStrong" numberOfLines={2} style={{ minHeight: 44 }}>
        {piece.title}
      </Text>
      <Text variant="caption" numberOfLines={1}>
        {piece.composer}
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Text variant="caption" color={ink} style={{ fontWeight: '600' }}>
          Public domain
        </Text>
        {!plus ? (
          <Text variant="caption" style={{ marginLeft: 'auto' }}>
            1 2 <Icon name="lock" size={10} color={colors.muted} />
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

export function ClassicsRail({ genres }: { genres: Genre[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm, paddingRight: space.xl }}>
      {orderedClassics(genres).map((c) => (
        <ClassicTile key={c.id} piece={c} onPress={() => void openClassic(c.id)} />
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tile: { borderRadius: radius.lg, padding: space.md, gap: 4 },
});
