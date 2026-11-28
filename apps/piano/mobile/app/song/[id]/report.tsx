import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { api, friendlyError } from '@/src/api/client';
import type { ReportIssue } from '@/src/api/contract';
import { config } from '@/src/config';
import { useSong } from '@/src/db/songs';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Chip, Row, Text, toast } from '@/src/ui';

const ISSUES: [ReportIssue, string][] = [
  ['wrong_notes', 'Wrong notes'],
  ['wrong_rhythm', 'Wrong rhythm'],
  ['wrong_chords', 'Wrong chords'],
  ['too_hard', 'Too hard for this level'],
  ['too_easy', 'Too easy'],
  ['other', 'Something else'],
];

/** SONG-05 / ACC-04 "Report a problem with this song": the bar and level go to our inbox. */
export default function Report() {
  const { colors } = useTheme();
  const p = useLocalSearchParams<{ id: string; level?: string; measure?: string }>();
  const song = useSong(p.id);
  const [issue, setIssue] = useState<ReportIssue>('wrong_notes');
  const [measure, setMeasure] = useState<number | null>(p.measure ? Number(p.measure) : null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  if (!song) return null;
  const level = (Number(p.level) || song.currentLevel) as 1 | 2 | 3 | 4;
  const send = async () => {
    setBusy(true);
    try {
      if (song.serverId) await api.report(song.serverId, { level, issue, ...(measure ? { measure } : {}), ...(note.trim() ? { note: note.trim() } : {}) });
      else await api.support({ message: `Report on "${song.title}" (${song.source}): ${issue}${measure ? `, bar ${measure}` : ''}. ${note}`.trim(), diagnostics: { appVersion: config.appVersion, device: 'app', plan: 'n/a', songId: song.id, level, ...(measure ? { measure } : {}) } });
      toast('Thanks. We look at every report.');
      router.back();
    } catch (e) {
      toast(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['bottom']}>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.md }}>
        <Text variant="title">Report a problem</Text>
        <Text muted>
          {song.title} · Level {level}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {ISSUES.map(([k, label]) => (
            <Chip key={k} label={label} selected={issue === k} onPress={() => setIssue(k)} />
          ))}
        </View>
        <Row gap={space.sm}>
          <Text>Bar</Text>
          <Button title="−" size="md" variant="secondary" onPress={() => setMeasure((m) => (m && m > 1 ? m - 1 : null))} />
          <Text variant="mono">{measure ?? 'Any'}</Text>
          <Button title="+" size="md" variant="secondary" onPress={() => setMeasure((m) => (m ?? 0) + 1)} />
        </Row>
        <TextInput
          value={note}
          onChangeText={setNote}
          multiline
          placeholder="What sounds wrong? (optional)"
          placeholderTextColor={colors.faint}
          style={{ minHeight: 90, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: space.md, color: colors.ink, backgroundColor: colors.surface, fontSize: 16, textAlignVertical: 'top' }}
        />
        <Button testID="report-send" title="Send report" loading={busy} onPress={send} />
        <Text variant="caption">You can also fix notes yourself: song page → … → Fix notes.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
