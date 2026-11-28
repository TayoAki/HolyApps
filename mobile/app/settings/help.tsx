import Constants from 'expo-constants';
import Storage from 'expo-sqlite/kv-store';
import { useState } from 'react';
import { Linking, Pressable, View } from 'react-native';

import { config } from '@/src/config';
import { space, useTheme } from '@/src/theme';
import { Button, Divider, Icon, Screen, Text, TopBar } from '@/src/ui';

const FAQ: [string, string][] = [
  ['How do I get the best recording?', 'Sit where you can hear clearly and keep the phone face up, uncovered. Kept keeps recording with the screen locked. If a call comes in, the recording pauses and you can resume it.'],
  ['Can I record if my church livestreams?', 'Yes. Use Paste a link with the podcast episode or audio link from your church. Livestreams often include worship, so use the trim fields to start at the sermon.'],
  ['I already recorded with Voice Memos', 'Use Import audio, or share the memo to Kept from the Voice Memos app.'],
  ['How accurate are the notes?', 'Transcripts are usually very close. AI summaries can miss nuance, so every section can be edited, and any verse can be fixed from its sheet. Verse text always comes from the Bible in the app.'],
  ['How do I scan a passage?', 'Open the Bible tab and tap the camera, or tap + › Scan or study a passage. Kept reads the page on your phone, shows what it found, and lets you correct it before studying.'],
  ['What happens if my subscription ends?', 'You can still read every note, card and verse. Recording, importing, generating notes, studies and Ask need an active subscription.'],
  ['How do I cancel?', 'Go to Settings › Subscription › Manage subscription. Apple handles cancellation; you keep access until the end of the period.'],
  ['Is my data private?', 'Your notes stay on this phone. Audio, passages and questions are sent to our AI service only when you use an AI feature, and audio is deleted after transcription. See Settings › Privacy & data.'],
];

export default function Help() {
  const { colors } = useTheme();
  const [open, setOpen] = useState<number | null>(0);
  const supportId = (Storage.getItemSync('kept.anonId') ?? '').slice(-8);
  const email = () =>
    Linking.openURL(`mailto:${config.supportEmail}?subject=${encodeURIComponent('Kept support')}&body=${encodeURIComponent(`\n\n—\nVersion ${Constants.expoConfig?.version} · Support ID ${supportId}`)}`).catch(() => {});
  return (
    <Screen padded={false}>
      <TopBar title="Help & FAQ" />
      <View style={{ paddingHorizontal: space.xl }}>
        {FAQ.map(([q, a], i) => (
          <View key={q}>
            <Pressable accessibilityRole="button" accessibilityState={{ expanded: open === i }} onPress={() => setOpen(open === i ? null : i)} style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: space.md, gap: space.md }}>
              <Text variant="bodyStrong" style={{ flex: 1 }}>
                {q}
              </Text>
              <Icon name="chevronDown" size={14} color={colors.faint} style={{ transform: [{ rotate: open === i ? '180deg' : '0deg' }] }} />
            </Pressable>
            {open === i ? <Text muted style={{ paddingBottom: space.md }}>{a}</Text> : null}
            <Divider />
          </View>
        ))}
        <View style={{ gap: space.sm, marginTop: space.xl }}>
          <Text variant="heading">Still stuck?</Text>
          <Text muted>Email us at {config.supportEmail}. Include your support ID: {supportId || '—'}.</Text>
          <Button title="Email support" variant="secondary" icon="send" onPress={email} />
        </View>
      </View>
    </Screen>
  );
}
