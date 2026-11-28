import * as Sharing from 'expo-sharing';
import { File, Paths } from 'expo-file-system';
import JSZip from 'jszip';
import { Platform, Switch, View } from 'react-native';

import { api } from '@/src/api/client';
import { buildLevel, toMidi, toMusicXML, type Level } from '@/src/arranger';
import { confirm } from '@/src/components/Sheets';
import { deleteAllData, effectiveModel, listSongs } from '@/src/db/songs';
import { deleteLocalAudio } from '@/src/services/localAudio';
import { useSettings } from '@/src/store/settings';
import { space, useTheme } from '@/src/theme';
import { Button, Card, Icon, Row, Screen, Section, Text, toast, TopBar } from '@/src/ui';
import { downloadBlob } from '@/src/lib/download';

/** ACC-03: plain promises, two toggles, delete everything, export your songs. */
export default function Privacy() {
  const { colors } = useTheme();
  const keep = useSettings((s) => s.keepRecordings);
  const improve = useSettings((s) => s.helpImprove);
  const set = useSettings((s) => s.set);
  const reset = useSettings((s) => s.reset);
  const promises: [Parameters<typeof Icon>[0]['name'], string][] = [
    ['mic', 'Practice audio never leaves your phone.'],
    ['waveform', 'Songs you add are uploaded to arrange them and deleted from our server 24 hours later. The sheet music stays in your library.'],
    ['shield', "We don't track you across apps. No ads, no advertising data."],
  ];
  const exportAll = async () => {
    const zip = new JSZip();
    for (const s of await listSongs({ includeClassics: true })) {
      const model = effectiveModel(s);
      if (!model) continue;
      const safe = s.title.replace(/[^\w\- ]+/g, '').trim() || s.id;
      for (const l of [1, 2, 3, 4] as Level[]) {
        const score = buildLevel(model, l);
        zip.file(`${safe}/Level ${l}.musicxml`, toMusicXML(score, { title: s.title, composer: s.artist || undefined, arranger: `Keyleaf · Level ${l}` }));
        zip.file(`${safe}/Level ${l}.mid`, toMidi(score, { title: s.title }));
      }
    }
    if (Platform.OS === 'web') {
      downloadBlob(await zip.generateAsync({ type: 'blob' }), 'Keyleaf songs.zip');
      return;
    }
    const bytes = await zip.generateAsync({ type: 'uint8array' });
    const f = new File(Paths.cache, 'Keyleaf songs.zip');
    if (f.exists) f.delete();
    f.write(bytes);
    await Sharing.shareAsync(f.uri, { mimeType: 'application/zip' });
  };
  return (
    <Screen edges={['top']}>
      <TopBar title="Data and privacy" />
      <View style={{ gap: space.md }}>
        {promises.map(([icon, text]) => (
          <Row key={text} gap={space.md} style={{ alignItems: 'flex-start' }}>
            <Icon name={icon} size={18} color={colors.accent} />
            <Text style={{ flex: 1 }}>{text}</Text>
          </Row>
        ))}
      </View>
      <Section title="Choices">
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={{ flex: 1 }}>Keep my recordings on this phone</Text>
          <Switch value={keep} onValueChange={(v) => set({ keepRecordings: v })} accessibilityLabel="Keep my recordings on this phone" />
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={{ flex: 1 }}>Help improve arrangements with my fixes (anonymous)</Text>
          <Switch value={improve} onValueChange={(v) => set({ helpImprove: v })} accessibilityLabel="Help improve arrangements" />
        </Row>
      </Section>
      <Section title="Your data">
        <Button title="Export my songs" icon="download" variant="secondary" onPress={() => void exportAll().catch(() => toast("Couldn't export right now."))} />
        <Card>
          <Text variant="bodyStrong">Delete all my data</Text>
          <Text variant="caption">Deletes every song, fix and practice session on this phone, and your songs on our server. Purchases stay with your Apple ID.</Text>
          <Button
            title="Delete all my data"
            variant="danger"
            size="md"
            onPress={() =>
              confirm({
                title: 'Delete everything?',
                message: 'This cannot be undone.',
                confirmLabel: 'Delete all my data',
                onConfirm: async () => {
                  for (const s of await listSongs({ includeClassics: true })) {
                    if (s.serverId) await api.deleteSong(s.serverId).catch(() => undefined);
                    await deleteLocalAudio(s.audioUri);
                  }
                  for (const s of await listSongs({ deleted: true })) await deleteLocalAudio(s.audioUri);
                  await deleteAllData();
                  reset();
                  toast('All your data is deleted.');
                },
              })
            }
          />
        </Card>
      </Section>
      <Text variant="caption" style={{ marginTop: space.lg }}>
        Copyright concerns: write to copyright@keyleaf.app. Keyleaf never publishes arrangements.
      </Text>
    </Screen>
  );
}
