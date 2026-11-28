import { router, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { generateNotes } from '@/src/services/jobs';
import { useSettings } from '@/src/store/settings';
import { space, useTheme } from '@/src/theme';
import { Button, Icon, type IconName, Row, Text } from '@/src/ui';

/** CAP-09: one-time "how your audio is handled" sheet before anything leaves the phone. */
export default function Consent() {
  const { colors } = useTheme();
  const { noteId } = useLocalSearchParams<{ noteId?: string }>();
  const set = useSettings((s) => s.set);
  const rows: [IconName, string][] = [
    ['people', 'Only record when you have permission. Some churches ask that you don’t.'],
    ['lock', 'Your recordings and notes stay on this phone.'],
    ['shield', 'When you generate notes, this recording’s audio is sent securely to be transcribed, then deleted from our servers.'],
    ['book', 'Verses in your notes come from the Bible in the app, never from the AI.'],
  ];
  return (
    <SafeAreaView edges={['bottom']} style={{ flex: 1, backgroundColor: colors.bg, padding: space.xl, gap: space.lg }}>
      <Text variant="title" style={{ marginTop: space.md }}>
        How your audio is handled
      </Text>
      <View style={{ gap: space.lg }}>
        {rows.map(([icon, t]) => (
          <Row key={t} gap={space.md} style={{ alignItems: 'flex-start' }}>
            <Icon name={icon} color={colors.accent} />
            <Text style={{ flex: 1 }}>{t}</Text>
          </Row>
        ))}
      </View>
      <View style={{ flex: 1 }} />
      <Button
        title="Continue"
        onPress={async () => {
          set({ aiConsent: true });
          router.back();
          if (noteId) await generateNotes(noteId);
        }}
      />
      <Button title="Not now" variant="ghost" onPress={() => router.back()} />
    </SafeAreaView>
  );
}
