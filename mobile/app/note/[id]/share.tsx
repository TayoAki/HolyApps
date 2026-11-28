import * as Clipboard from 'expo-clipboard';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Share, View } from 'react-native';

import { useQuery } from '@/src/db/client';
import { getNote } from '@/src/db/repo';
import { DEFAULT_PARTS, type ExportParts, noteMarkdown, sharePdf, shareMarkdown } from '@/src/services/export';
import { space, useTheme } from '@/src/theme';
import { Button, Icon, type IconName, Row, Segmented, Text, toast } from '@/src/ui';

const PART_LABELS: [keyof ExportParts, string][] = [
  ['summary', 'Summary, key points and prayer'],
  ['scripture', 'Scripture with verse text'],
  ['questions', 'Reflection questions and answers'],
  ['mine', 'My notes and marks'],
  ['transcript', 'Full transcript'],
];

/** NOTE-06: choose what to include, then send or export (Craft's tabs, Beside's round buttons). */
export default function ShareSheet() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const [tab, setTab] = useState<'send' | 'export'>('send');
  const [parts, setParts] = useState<ExportParts>(DEFAULT_PARTS);
  const [busy, setBusy] = useState<string | null>(null);
  const { data: note } = useQuery(() => getNote(id), [id]);
  if (!note) return null;

  const run = async (key: string, fn: () => Promise<unknown>) => {
    setBusy(key);
    try {
      await fn();
    } catch {
      toast('That didn’t work. Please try again.');
    } finally {
      setBusy(null);
    }
  };

  const Round = ({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) => (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ alignItems: 'center', gap: 6, flex: 1 }}>
      <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name={icon} size={22} />
      </View>
      <Text variant="caption" center>
        {label}
      </Text>
    </Pressable>
  );

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ padding: space.xl, gap: space.lg }}>
      <Text variant="title">Share “{note.title}”</Text>
      <Segmented
        options={[
          { value: 'send', label: 'Send' },
          { value: 'export', label: 'Export' },
        ]}
        value={tab}
        onChange={setTab}
      />
      <View style={{ gap: space.sm }}>
        <Text variant="label">Include</Text>
        {PART_LABELS.map(([k, label]) => (
          <Pressable key={k} accessibilityRole="checkbox" accessibilityState={{ checked: parts[k] }} onPress={() => setParts({ ...parts, [k]: !parts[k] })} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: 6 }}>
            <Icon name={parts[k] ? 'checkCircle' : 'info'} color={parts[k] ? colors.accent : colors.faint} />
            <Text>{label}</Text>
          </Pressable>
        ))}
      </View>
      {tab === 'send' ? (
        <Row>
          <Round icon="doc" label="Copy text" onPress={() => run('copy', async () => { await Clipboard.setStringAsync(await noteMarkdown(id, parts)); toast('Copied'); })} />
          <Round icon="share" label="Share text" onPress={() => run('share', async () => Share.share({ message: await noteMarkdown(id, parts), title: note.title }))} />
          <Round icon="photo" label="Share as image" onPress={() => router.push({ pathname: '/bible/card', params: { quote: note.big_idea ?? note.title, attribution: note.title } })} />
        </Row>
      ) : (
        <View style={{ gap: space.sm }}>
          <Button title="Export PDF" icon="download" loading={busy === 'pdf'} onPress={() => run('pdf', () => sharePdf(id, parts))} />
          <Button title="Export Markdown" variant="secondary" loading={busy === 'md'} onPress={() => run('md', () => shareMarkdown(id, parts))} />
          <Text variant="caption">Audio stays on your phone and is not included.</Text>
        </View>
      )}
    </ScrollView>
  );
}
