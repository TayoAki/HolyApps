import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { synth } from '@/src/audio/synth';
import { useDraft } from '@/src/store/draft';
import { radius, space, useTheme } from '@/src/theme';
import { Button, EmptyState, Icon, IconButton, Row, Text } from '@/src/ui';

/** ADD-04: "Which track has the melody?" (MIDI) or which part (MusicXML). Drums are hidden. */
export default function Tracks() {
  const { colors } = useTheme();
  const draft = useDraft((s) => s.draft);
  const patch = useDraft((s) => s.patch);
  if (!draft || (!draft.midi && !draft.score)) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
        <EmptyState icon="piano" title="Pick a MIDI or MusicXML file first" actions={<Button title="Add a song" onPress={() => router.replace('/add')} />} />
      </SafeAreaView>
    );
  }
  const items = draft.midi
    ? draft.midi.tracks
        .filter((t) => !t.isDrum && t.noteCount > 0)
        .map((t) => ({ index: t.index, name: t.name, detail: `${t.instrument} · ${t.noteCount} notes`, preview: () => preview(draft.midi!.midi.tracks[t.index]!.notes.map((n) => ({ t: n.time, d: n.duration, p: n.midi }))) }))
    : draft.score!.parts
        .map((p, index) => ({ index, name: p.name, detail: `${p.notes.length} notes`, notes: p.notes }))
        .filter((p) => p.notes.length)
        .map((p) => ({ index: p.index, name: p.name, detail: p.detail, preview: () => preview(p.notes.map((n) => ({ t: (n.start * 60) / draft.score!.bpm, d: (n.dur * 60) / draft.score!.bpm, p: n.pitch }))) }));
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Row style={{ paddingHorizontal: space.md, height: 48 }}>
        <IconButton name="chevronLeft" label="Back" onPress={() => router.back()} />
        <View style={{ flex: 1 }} />
      </Row>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.md }}>
        <Text variant="title">{draft.midi ? 'Which track has the melody?' : 'Which part should we arrange?'}</Text>
        <Text muted>{draft.midi ? 'We picked the busiest track in the treble. Tap play to check.' : 'The first piano part is picked for you.'}</Text>
        {items.map((it) => {
          const selected = it.index === draft.track;
          return (
            <Pressable
              key={it.index}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => patch({ track: it.index })}
              style={[styles.row, { backgroundColor: colors.surface, borderColor: selected ? colors.accent : colors.line, borderWidth: selected ? 2 : StyleSheet.hairlineWidth }]}>
              <Icon name={selected ? 'checkCircle' : 'circle'} size={22} color={selected ? colors.accent : colors.faint} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{it.name}</Text>
                <Text variant="caption">{it.detail}</Text>
              </View>
              <IconButton name="play" label={`Play ${it.name}`} onPress={it.preview} filled />
            </Pressable>
          );
        })}
      </ScrollView>
      <View style={{ paddingHorizontal: space.xl, paddingBottom: space.sm }}>
        <Button title="Continue" onPress={() => router.push('/add/part')} />
      </View>
    </SafeAreaView>
  );
}

function preview(notes: { t: number; d: number; p: number }[]) {
  const first = notes.length ? Math.min(...notes.map((n) => n.t)) : 0;
  const t0 = synth.now() + 0.05;
  for (const n of notes) if (n.t - first < 8) synth.note(n.p, t0 + n.t - first, Math.min(1.5, n.d));
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.lg },
});
