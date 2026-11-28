import * as Device from 'expo-device';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform, TextInput, View } from 'react-native';

import { api, friendlyError } from '@/src/api/client';
import { config } from '@/src/config';
import { useEntitlement } from '@/src/services/purchases';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Card, Divider, ListRow, Screen, Section, Text, toast, TopBar } from '@/src/ui';

const FAQ: [string, string][] = [
  ['The song sounds wrong', 'Open the song, tap … then Fix notes and tap any note to change it. Piano covers and solo recordings arrange best; MIDI files are exact. Report a problem on the song page and we look at that bar.'],
  ["Keyleaf doesn't hear my piano", 'Run the sound check from Me. Put the phone on the music stand, lift the sustain pedal between notes, and quiet the room. You can always tap to move on or use the on-screen keys.'],
  ['Connect a keyboard', 'Plug in a USB cable (with the right adapter), or turn on Bluetooth MIDI on the keyboard and pair it from Me → Connect a keyboard.'],
  ['Purchases and refunds', 'Each song is one purchase of $2.99, yours to keep. Plus is $39.99 a year with a 7-day trial, or $7.99 a month, up to 30 new songs a month. Refunds go through Apple: Me → Plan and purchases → Request a refund.'],
  ['How it works', 'Add a song from a file, by listening to it play, or as MIDI or MusicXML. In about a minute Keyleaf writes it at four levels: the melody with note names, then a left hand, chords, and the full version.'],
];

/** ACC-04: reply promise, FAQs, and a message form with diagnostics attached. */
export default function Help() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ songId?: string; level?: string; measure?: string }>();
  const plus = useEntitlement((s) => s.plus);
  const input = useSettings((s) => s.inputDefault);
  const [open, setOpen] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<string | null>(null);
  const diagnostics = {
    appVersion: config.appVersion,
    device: Platform.OS === 'web' ? 'web' : `${Device.modelName ?? Platform.OS}`,
    plan: plus ? 'plus' : 'free',
    input,
    ...(params.songId ? { songId: params.songId } : {}),
    ...(params.level ? { level: Number(params.level) } : {}),
    ...(params.measure ? { measure: Number(params.measure) } : {}),
  };
  const send = async () => {
    setBusy(true);
    try {
      const r = await api.support({ message: message.trim(), ...(email.trim() ? { email: email.trim() } : {}), diagnostics });
      setSent(r.ticketId);
      setMessage('');
    } catch (e) {
      toast(friendlyError(e));
    } finally {
      setBusy(false);
    }
  };
  return (
    <Screen edges={['top']}>
      <TopBar title="Help and support" />
      <Card tone="success">
        <Text variant="bodyStrong">We usually reply within a few hours, 7 days a week.</Text>
        <Text variant="caption">Real people answer. Your app version, device and plan are attached so you don't have to explain them.</Text>
      </Card>
      <Section title="Common questions">
        {FAQ.map(([q, a], i) => (
          <View key={q}>
            {i > 0 ? <Divider /> : null}
            <ListRow title={q} chevron={false} onPress={() => setOpen(open === q ? null : q)} />
            {open === q ? <Text variant="caption" style={{ paddingBottom: space.md }}>{a}</Text> : null}
          </View>
        ))}
      </Section>
      <Section title="Message us">
        {sent ? (
          <Card tone="accent">
            <Text variant="bodyStrong">Thanks, we have it.</Text>
            <Text variant="caption">Ticket {sent}. Expect a reply within about 4 hours{email ? ` at ${email}` : ''}.</Text>
          </Card>
        ) : (
          <>
            <TextInput
              testID="support-message"
              value={message}
              onChangeText={setMessage}
              multiline
              placeholder="What happened? Which song and bar?"
              placeholderTextColor={colors.faint}
              style={{ minHeight: 110, borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: space.md, color: colors.ink, backgroundColor: colors.surface, fontSize: 16, textAlignVertical: 'top' }}
            />
            <TextInput
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              placeholder="Email for the reply (optional)"
              placeholderTextColor={colors.faint}
              style={{ borderWidth: 1, borderColor: colors.line, borderRadius: radius.md, padding: space.md, color: colors.ink, backgroundColor: colors.surface, fontSize: 16 }}
            />
            <Text variant="caption">Attached: {Object.entries(diagnostics).map(([k, v]) => `${k} ${v}`).join(' · ')}</Text>
            <Button testID="support-send" title="Send" icon="send" loading={busy} disabled={message.trim().length < 3} onPress={send} />
          </>
        )}
      </Section>
    </Screen>
  );
}
