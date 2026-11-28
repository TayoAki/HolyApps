import { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';

import { connectMidi, listMidiSources, MIDI_UNAVAILABLE_REASON, midiSupported, onMidiSourcesChanged, type MidiSource } from '@/src/audio/midi';
import { useSettings } from '@/src/store/settings';
import { space, useTheme } from '@/src/theme';
import { Button, Card, Icon, Row, Text } from '@/src/ui';

/**
 * PRAC-03 / ACT-03: plug in or pair a keyboard, a live "Searching…" list, found keyboards as
 * cards with Connect, the time it can take, and a "not showing up" escape.
 */
export function MidiConnect({ onConnected, onUseMic }: { onConnected?: (name: string) => void; onUseMic?: () => void }) {
  const { colors } = useTheme();
  const set = useSettings((s) => s.set);
  const current = useSettings((s) => s.midiSourceName);
  const [sources, setSources] = useState<MidiSource[] | null>(null);
  const [help, setHelp] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const supported = midiSupported();

  useEffect(() => {
    if (!supported) return;
    let live = true;
    const refresh = () =>
      listMidiSources()
        .then((s) => live && setSources(s))
        .catch((e: Error) => live && (setError(e.message), setSources([])));
    void refresh();
    const t = setInterval(refresh, 3000);
    const off = onMidiSourcesChanged((s) => live && setSources(s));
    return () => {
      live = false;
      clearInterval(t);
      off();
    };
  }, [supported]);

  return (
    <View style={{ gap: space.md }}>
      <Text variant="title">Connect your keyboard</Text>
      <Text muted>Plug in your USB cable, or turn on Bluetooth MIDI on the keyboard.</Text>
      {!supported ? (
        <Card tone="gold">
          <Text variant="bodyStrong">Keyboards aren't available here</Text>
          <Text variant="caption">{MIDI_UNAVAILABLE_REASON}</Text>
        </Card>
      ) : sources === null || sources.length === 0 ? (
        <Card>
          <Row gap={space.md}>
            <ActivityIndicator color={colors.accent} />
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">Searching…</Text>
              <Text variant="caption">Can take up to 20 seconds.</Text>
            </View>
          </Row>
        </Card>
      ) : (
        sources.map((s) => (
          <Card key={s.id}>
            <Row gap={space.md}>
              <Icon name="piano" size={22} color={colors.accent} />
              <View style={{ flex: 1 }}>
                <Text variant="bodyStrong">{s.name}</Text>
                <Text variant="caption">{current === s.name ? 'Connected' : s.manufacturer || 'MIDI keyboard'}</Text>
              </View>
              <Button
                title={current === s.name ? 'Connected' : 'Connect'}
                size="md"
                variant={current === s.name ? 'secondary' : 'primary'}
                onPress={async () => {
                  try {
                    const off = await connectMidi(s.id, () => undefined);
                    off();
                    set({ midiSourceName: s.name, inputDefault: 'midi' });
                    onConnected?.(s.name);
                  } catch (e) {
                    setError((e as Error).message);
                  }
                }}
              />
            </Row>
          </Card>
        ))
      )}
      {error ? <Text color={colors.danger}>{error}</Text> : null}
      <Text variant="caption" color={colors.accent} onPress={() => setHelp(!help)}>
        My keyboard isn't showing up
      </Text>
      {help ? (
        <Card>
          <Text variant="caption">• Use a USB cable with the right adapter for your phone or tablet (USB-C or Lightning).</Text>
          <Text variant="caption">• Bluetooth keyboards: turn on Bluetooth MIDI on the keyboard, then tap "Pair a Bluetooth keyboard" in the app.</Text>
          <Text variant="caption">• Turn the keyboard off and on again, then wait 20 seconds.</Text>
          {onUseMic ? <Button title="Use the microphone instead" variant="secondary" size="md" onPress={onUseMic} /> : null}
        </Card>
      ) : null}
    </View>
  );
}
