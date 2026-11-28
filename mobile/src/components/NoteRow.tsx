import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Note } from '@/src/db/repo';
import { formatDate, formatDuration } from '@/src/lib/util';
import { radius, space, useTheme } from '@/src/theme';
import { Badge, Icon, ProgressBar, Text } from '@/src/ui';

const STAGE_LABEL: Record<string, string> = {
  queued: 'Waiting to start',
  fetching: 'Fetching audio',
  preparing: 'Preparing audio',
  transcribing: 'Transcribing',
  finding_scripture: 'Finding Scripture',
  writing_notes: 'Writing notes',
  making_cards: 'Making flashcards',
};

export const stageLabel = (stage: string | null) => (stage ? (STAGE_LABEL[stage] ?? 'Working') : 'Working');

export function NoteRow({ note, onLongPress }: { note: Note; onLongPress?: () => void }) {
  const { colors } = useTheme();
  const meta = [note.preacher, formatDate(note.recorded_at), note.duration_ms ? formatDuration(note.duration_ms) : null].filter(Boolean).join(' · ');
  const busy = note.status === 'uploading' || note.status === 'processing';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${note.title}. ${meta}`}
      onPress={() => router.push({ pathname: '/note/[id]', params: { id: note.id } })}
      onLongPress={onLongPress}
      delayLongPress={300}
      style={({ pressed }) => [styles.row, { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.85 : 1 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.sm }}>
        <View style={{ flex: 1, gap: 3 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            {note.pinned ? <Icon name="pin" size={12} color={colors.gold} /> : null}
            <Text variant="heading" numberOfLines={2} style={{ flex: 1 }}>
              {note.title}
            </Text>
          </View>
          <Text variant="caption">{meta}</Text>
        </View>
        {note.status === 'failed' ? <Badge label="Needs retry" tone="record" /> : null}
        {note.status === 'saved' ? <Badge label={note.error === 'recovered' ? 'Recovered' : 'Audio only'} tone="muted" /> : null}
        {note.status === 'recording' ? <Badge label="Recording" tone="record" /> : null}
        {note.source === 'sample' ? <Badge label="Sample" tone="gold" /> : null}
      </View>
      {busy ? (
        <View style={{ gap: 6 }}>
          <Text variant="caption" color={colors.accent}>
            {note.status === 'uploading' ? 'Uploading' : stageLabel(note.stage)}…
          </Text>
          <ProgressBar value={note.progress ?? 0.05} />
        </View>
      ) : note.big_idea ? (
        <Text muted numberOfLines={2}>
          {note.big_idea}
        </Text>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.sm },
});
