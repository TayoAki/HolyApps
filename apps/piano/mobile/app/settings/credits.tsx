import { View } from 'react-native';

import { CLASSICS_MANIFEST } from '@/src/arranger';
import { space } from '@/src/theme';
import { Card, Screen, Section, Text, TopBar } from '@/src/ui';

/** Credits: open-source pieces Keyleaf is built on, and the free classics' licence manifest. */
export default function Credits() {
  return (
    <Screen edges={['top']}>
      <TopBar title="Credits and licences" />
      <Section title="Open source">
        <Card>
          <Text variant="bodyStrong">OpenSheetMusicDisplay 3.0.0</Text>
          <Text variant="caption">Renders the sheet music. BSD-3-Clause, © PhonicScore.</Text>
          <Text variant="bodyStrong">Basic Pitch (Spotify)</Text>
          <Text variant="caption">Hears the notes in audio, on our server. Apache-2.0, © Spotify AB.</Text>
          <Text variant="bodyStrong">TensorFlow.js, @tonejs/midi, fast-xml-parser, JSZip</Text>
          <Text variant="caption">Apache-2.0, MIT, MIT and MIT/GPLv3 dual licence.</Text>
          <Text variant="bodyStrong">Piano sound</Text>
          <Text variant="caption">A small synthesised piano. The Salamander Grand Piano samples (CC-BY 3.0, Alexander Holm) are planned.</Text>
        </Card>
      </Section>
      <Section title="Free classics">
        <View style={{ gap: space.sm }}>
          {CLASSICS_MANIFEST.map((c) => (
            <Card key={c.id}>
              <Text variant="bodyStrong">
                {c.title} · {c.composer} ({c.year})
              </Text>
              <Text variant="caption">{c.licence}</Text>
              <Text variant="caption">{c.source}</Text>
            </Card>
          ))}
        </View>
      </Section>
    </Screen>
  );
}
