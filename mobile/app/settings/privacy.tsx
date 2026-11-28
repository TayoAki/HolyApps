import { router } from 'expo-router';
import { Directory, Paths } from 'expo-file-system';
import { View } from 'react-native';

import { confirm } from '@/src/components/Sheets';
import { wipeAllUserData } from '@/src/db/repo';
import { exportEverything } from '@/src/services/export';
import { useSettings } from '@/src/store/settings';
import { space, useTheme } from '@/src/theme';
import { Card, Icon, type IconName, ListRow, Row, Screen, Section, Text, TopBar, toast } from '@/src/ui';

/** ACC-04 + CAP-09: plain explanation of what leaves the phone, export, delete. */
export default function Privacy() {
  const { colors } = useTheme();
  const reset = useSettings((s) => s.reset);
  const facts: [IconName, string, string][] = [
    ['lock', 'Stays on this phone', 'Recordings, notes, transcripts, highlights, prayers, reflections and your quiz answers.'],
    ['shield', 'Sent only when you ask', 'A recording’s audio when you generate notes (deleted from our servers after transcription), a passage when you study it, and your question when you use Ask.'],
    ['book', 'Never written by AI', 'Verse text always comes from the Bible in the app.'],
    ['people', 'Never sold or shared', 'We don’t use your content for ads.'],
  ];
  return (
    <Screen padded={false}>
      <TopBar title="Privacy & data" />
      <View style={{ paddingHorizontal: space.xl, gap: space.md }}>
        <Card>
          {facts.map(([icon, title, body]) => (
            <Row key={title} gap={space.md} style={{ alignItems: 'flex-start', paddingVertical: 4 }}>
              <Icon name={icon} color={colors.accent} />
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong">{title}</Text>
                <Text muted>{body}</Text>
              </View>
            </Row>
          ))}
        </Card>
        <Section title="Your data">
          <ListRow icon="download" title="Export everything" subtitle="All sermons as one Markdown file" onPress={async () => { const n = await exportEverything(); if (!n) toast('Nothing to export yet.'); }} />
        </Section>
        <Section title="Danger zone">
          <ListRow
            icon="trash"
            title="Delete all my data"
            subtitle="Every note, recording, card and setting on this phone"
            destructive
            onPress={() =>
              confirm({
                title: 'Delete everything?',
                message: 'This removes every sermon, recording, card, highlight and prayer from this phone. It can’t be undone. Your subscription is not cancelled.',
                confirmLabel: 'Delete everything',
                onConfirm: async () => {
                  await wipeAllUserData();
                  try {
                    const dir = new Directory(Paths.document, 'recordings');
                    if (dir.exists) dir.delete();
                    for (const f of Paths.document.list()) if (f.name.startsWith('sermon-')) f.delete();
                  } catch {
                    // ignore
                  }
                  reset();
                  router.replace('/onboarding');
                },
              })
            }
          />
        </Section>
      </View>
    </Screen>
  );
}
