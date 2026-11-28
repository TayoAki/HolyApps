import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Level } from '@/src/arranger';
import type { Song } from '@/src/db/songs';
import { formatDate } from '@/src/lib/util';
import { isArranging, retrySong, useUploads } from '@/src/services/jobs';
import { radius, space, useTheme } from '@/src/theme';
import { Badge, Icon, type IconName, IconButton, ProgressBar, Stars, Text } from '@/src/ui';

export const SOURCE_ICON: Record<Song['source'], IconName> = { file: 'file', recording: 'mic', midi: 'piano', musicxml: 'doc', classic: 'tree' };

export const STAGE_LABEL: Record<string, string> = {
  waiting: 'Waiting for connection',
  queued: 'Queued',
  decoding: 'Getting the audio ready',
  listening: 'Listening for notes',
  beat: 'Finding the beat',
  melody: 'Writing the melody',
  chords: 'Adding left-hand chords',
  levels: 'Making 4 levels',
};

export function openSong(s: Song) {
  if (isArranging(s) || s.status === 'failed') router.push({ pathname: '/arranging/[id]', params: { id: s.id } });
  else router.push({ pathname: '/song/[id]', params: { id: s.id } });
}

/** LIB-01 song card: title, artist, level badge, stars, last practised; arranging rows show progress, failed ones Retry. */
export function SongCard({ song, onMore }: { song: Song; onMore?: () => void }) {
  const { colors } = useTheme();
  const upload = useUploads((u) => u.progress[song.id]);
  const arranging = isArranging(song);
  const best = song.best[song.currentLevel as Level];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${song.title}${song.artist ? `, ${song.artist}` : ''}`}
      onPress={() => openSong(song)}
      onLongPress={onMore}
      style={({ pressed }) => [styles.card, { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.85 : 1 }]}>
      <View style={[styles.icon, { backgroundColor: song.source === 'classic' ? colors.successSoft : colors.accentSoft }]}>
        <Icon name={SOURCE_ICON[song.source]} size={18} color={song.source === 'classic' ? colors.success : colors.accent} />
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {song.title}
        </Text>
        {arranging ? (
          <View style={{ gap: 4 }}>
            <Text variant="caption">{upload !== undefined ? `Uploading ${Math.round(upload * 100)}%` : (STAGE_LABEL[song.status] ?? 'Arranging')}</Text>
            <ProgressBar value={upload !== undefined ? upload * 0.1 : song.progress} height={4} />
          </View>
        ) : song.status === 'failed' ? (
          <Text variant="caption" color={colors.danger} numberOfLines={1}>
            {song.errorMessage ?? "We couldn't arrange this one"}
          </Text>
        ) : (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
            <Badge label={`Level ${song.currentLevel}`} tone={song.masteredLevel >= song.currentLevel ? 'success' : 'muted'} />
            {best ? <Stars value={best.stars} size={12} /> : null}
            <Text variant="caption" numberOfLines={1} style={{ flexShrink: 1 }}>
              {song.artist || (song.lastPracticedAt ? `Played ${formatDate(song.lastPracticedAt, { month: 'short', day: 'numeric' })}` : 'New')}
            </Text>
          </View>
        )}
      </View>
      {song.status === 'failed' ? (
        <IconButton name="refresh" label="Retry" onPress={() => void retrySong(song).catch(() => undefined)} color={colors.accent} />
      ) : onMore ? (
        <IconButton name="more" label={`More for ${song.title}`} onPress={onMore} color={colors.muted} />
      ) : (
        <Icon name="chevronRight" size={14} color={colors.faint} />
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
