import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { buildLevel, keyLabel, pc, type Level } from '@/src/arranger';
import { effectiveModel, updateSong, useSong } from '@/src/db/songs';
import { useSettings } from '@/src/store/settings';
import { space } from '@/src/theme';
import { Button, Chip, Row, Screen, Section, Segmented, Text, TopBar } from '@/src/ui';

const NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

/** SONG-06: key picker (with "Easiest key"), note names and fingering. Re-arranges on the device; fixes are kept. */
export default function KeyPicker() {
  const p = useLocalSearchParams<{ id: string; level?: string }>();
  const song = useSong(p.id);
  const noteNames = useSettings((s) => s.noteNames);
  const fingering = useSettings((s) => s.fingering);
  const set = useSettings((s) => s.set);
  if (!song) return null;
  const model = effectiveModel(song);
  if (!model) return null;
  const level = (Number(p.level) || song.currentLevel) as Level;
  const shown = buildLevel(model, level, song.transpose !== null ? { transpose: song.transpose } : {}).key;
  const choose = (tonic: number) => {
    let t = pc(tonic - model.key.tonic);
    if (t > 6) t -= 12;
    void updateSong(song.id, { transpose: t });
  };
  return (
    <Screen edges={['top']}>
      <TopBar title="Key and note names" />
      <Text muted>
        Original key: {keyLabel(model.key)}. Showing {keyLabel(shown)} at Level {level}.
      </Text>
      <Section title="Key">
        <Button title="Easiest key" variant={song.transpose === null ? 'primary' : 'secondary'} size="md" onPress={() => void updateSong(song.id, { transpose: null })} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {NAMES.map((n, i) => (
            <Chip key={n} label={`${n}${model.key.mode === 'minor' ? 'm' : ''}`} selected={song.transpose !== null && shown.tonic === i} onPress={() => choose(i)} />
          ))}
        </View>
      </Section>
      <Section title="Note names">
        <Segmented
          options={[
            { value: 'letters', label: 'C D E' },
            { value: 'solfege', label: 'Do Re Mi' },
            { value: 'off', label: 'Off' },
          ]}
          value={noteNames}
          onChange={(v) => set({ noteNames: v })}
        />
      </Section>
      <Section title="Fingering">
        <Row gap={space.sm}>
          <Chip label="On" selected={fingering} onPress={() => set({ fingering: true })} />
          <Chip label="Off" selected={!fingering} onPress={() => set({ fingering: false })} />
        </Row>
      </Section>
      <Button title="Done" style={{ marginTop: space.xl }} onPress={() => router.back()} />
    </Screen>
  );
}
