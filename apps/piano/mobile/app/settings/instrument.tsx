import { router } from 'expo-router';
import { Switch, View } from 'react-native';

import { useSettings, type InputKind } from '@/src/store/settings';
import { space } from '@/src/theme';
import { Button, Chip, Divider, ListRow, Row, Screen, Section, Segmented, Text, TopBar } from '@/src/ui';

/** ACC-05: input, sound check, sensitivity, latency, tuning; note names, fingering, chord symbols, original key. */
export default function InstrumentSettings() {
  const s = useSettings();
  const inputs: [InputKind, string][] = [
    ['mic', 'Microphone'],
    ['midi', 'MIDI keyboard'],
    ['touch', 'On-screen keys'],
    ['tap', 'Tap to move on'],
  ];
  return (
    <Screen edges={['top']}>
      <TopBar title="Instrument and notation" />
      <Section title="Practise with">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {inputs.map(([k, label]) => (
            <Chip key={k} label={label} selected={s.inputDefault === k} onPress={() => s.set({ inputDefault: k })} />
          ))}
        </View>
        <ListRow icon="mic" title="Sound check" subtitle={s.soundCheck ? (s.soundCheck.lastResult === 'pass' ? 'Passed' : 'Needs another try') : 'Not done yet'} onPress={() => router.push('/sound-check')} />
        <Divider />
        <ListRow icon="cable" title="Keyboard" subtitle={s.midiSourceName ?? 'None connected'} onPress={() => router.push('/midi')} />
        <Row style={{ justifyContent: 'space-between', marginTop: space.sm }}>
          <Text>Mic sensitivity</Text>
          <Row gap={space.sm}>
            <Button title="−" size="md" variant="secondary" onPress={() => s.set({ sensitivity: Math.max(0.5, s.sensitivity - 0.25) })} />
            <Text variant="mono">{s.sensitivity.toFixed(2)}×</Text>
            <Button title="+" size="md" variant="secondary" onPress={() => s.set({ sensitivity: Math.min(2, s.sensitivity + 0.25) })} />
          </Row>
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text>Latency (play along)</Text>
          <Row gap={space.sm}>
            <Button title="−" size="md" variant="secondary" onPress={() => s.set({ latencyMs: Math.max(0, s.latencyMs - 10) })} />
            <Text variant="mono">{s.latencyMs} ms</Text>
            <Button title="+" size="md" variant="secondary" onPress={() => s.set({ latencyMs: Math.min(400, s.latencyMs + 10) })} />
          </Row>
        </Row>
        {s.soundCheck?.tuningCents ? <Text variant="caption">Piano tuning offset: {s.soundCheck.tuningCents} cents (from the sound check)</Text> : null}
      </Section>
      <Section title="Notation">
        <Text variant="caption">Note names under notes (Levels 1 and 2)</Text>
        <Segmented
          options={[
            { value: 'letters', label: 'C D E' },
            { value: 'solfege', label: 'Do Re Mi' },
            { value: 'off', label: 'Off' },
          ]}
          value={s.noteNames}
          onChange={(v) => s.set({ noteNames: v })}
        />
        <Row style={{ justifyContent: 'space-between' }}>
          <Text>Fingering numbers</Text>
          <Switch value={s.fingering} onValueChange={(v) => s.set({ fingering: v })} accessibilityLabel="Fingering numbers" />
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text>Chord symbols</Text>
          <Switch value={s.chordSymbols} onValueChange={(v) => s.set({ chordSymbols: v })} accessibilityLabel="Chord symbols" />
        </Row>
        <Row style={{ justifyContent: 'space-between' }}>
          <Text style={{ flex: 1 }}>Keep the original key at Levels 1 and 2</Text>
          <Switch value={s.keepOriginalKey} onValueChange={(v) => s.set({ keepOriginalKey: v })} accessibilityLabel="Keep original key" />
        </Row>
      </Section>
    </Screen>
  );
}
