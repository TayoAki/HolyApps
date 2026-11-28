import { router } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { stageLabel } from '@/src/components/NoteRow';
import type { Note } from '@/src/db/repo';
import { handleGenerateBlock } from '@/src/lib/gates';
import { formatDuration } from '@/src/lib/util';
import { generateNotes, retryNote } from '@/src/services/jobs';
import { useSettings } from '@/src/store/settings';
import { space, useTheme } from '@/src/theme';
import { Button, Card, Icon, ProgressBar, Row, Text } from '@/src/ui';

const STAGES = ['uploading', 'transcribing', 'finding_scripture', 'writing_notes', 'making_cards'] as const;

/** CAP-07: named steps with checkmarks, an estimate, and "you can lock your phone". */
export function ProcessingCard({ note }: { note: Note }) {
  const { colors } = useTheme();
  const current = note.status === 'uploading' ? 'uploading' : note.stage === 'fetching' || note.stage === 'preparing' || note.stage === 'queued' ? 'uploading' : note.stage;
  const idx = Math.max(0, STAGES.indexOf((current ?? 'uploading') as (typeof STAGES)[number]));
  const eta = note.eta_seconds ? `About ${Math.max(1, Math.round(note.eta_seconds / 60))} min left` : note.duration_ms ? `About ${Math.max(2, Math.round(note.duration_ms / 60000 / 12))} min for a ${formatDuration(note.duration_ms)} sermon` : 'Usually a few minutes';
  return (
    <Card>
      <Row style={{ justifyContent: 'space-between' }}>
        <Text variant="heading">Making your notes</Text>
        <Text variant="caption">{eta}</Text>
      </Row>
      <ProgressBar value={note.progress ?? 0.05} />
      <View style={{ gap: space.sm, marginTop: space.xs }}>
        {STAGES.map((s, i) => (
          <Row key={s} gap={space.md}>
            {i < idx ? <Icon name="checkCircle" size={18} color={colors.accent} /> : i === idx ? <ActivityIndicator size="small" /> : <Icon name="info" size={18} color={colors.faint} />}
            <Text color={i <= idx ? colors.ink : colors.faint}>{s === 'uploading' ? (note.source === 'link' ? 'Fetching audio' : 'Uploading') : stageLabel(s)}</Text>
          </Row>
        ))}
      </View>
      <Text variant="caption" style={{ marginTop: space.xs }}>
        You can lock your phone or leave the app. We’ll notify you when it’s ready.
      </Text>
    </Card>
  );
}

export function NotGeneratedCard({ note }: { note: Note }) {
  const { colors } = useTheme();
  const consent = useSettings((s) => s.aiConsent);
  const offline = note.error === 'queued_offline';
  return (
    <Card tone="accent">
      <Text variant="heading">{note.error === 'recovered' ? 'We recovered this recording' : 'Audio saved on your phone'}</Text>
      <Text muted>
        {offline ? 'You were offline. We’ll generate notes when you’re back online, or try now.' : 'Generate a transcript, summary, every verse and review cards. Usually a few minutes.'}
      </Text>
      <Button
        title="Generate notes"
        icon="sparkles"
        onPress={async () => {
          if (!consent) router.push({ pathname: '/consent', params: { noteId: note.id } });
          else handleGenerateBlock(await generateNotes(note.id), note.id);
        }}
      />
      {note.error === 'recovered' ? <Text variant="caption" color={colors.muted}>The last few seconds before the app closed may be missing.</Text> : null}
    </Card>
  );
}

export function FailedCard({ note }: { note: Note }) {
  const { colors } = useTheme();
  return (
    <Card style={{ borderColor: colors.record }}>
      <Row gap={space.sm}>
        <Icon name="info" color={colors.record} />
        <Text variant="heading">We couldn’t finish these notes</Text>
      </Row>
      <Text muted>{note.error || 'Something went wrong.'} Your recording is safe on this phone.</Text>
      {note.error_code !== 'no_speech' && note.error_code !== 'too_short' && note.error_code !== 'no_audio' ? (
        <Button title="Try again" icon="refresh" onPress={async () => handleGenerateBlock(await retryNote(note.id), note.id)} />
      ) : null}
    </Card>
  );
}
