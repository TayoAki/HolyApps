import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { requestMic } from '@/src/audio/mic';
import { OnboardingFrame } from '@/src/components/OnboardingFrame';
import { useSettings } from '@/src/store/settings';
import { space, useTheme } from '@/src/theme';
import { Button, Icon, Row, Text } from '@/src/ui';

/** ACT-03 mic path: priming before the system prompt, then the sound check offer. */
export default function MicPriming() {
  const { colors } = useTheme();
  const set = useSettings((s) => s.set);
  const [asked, setAsked] = useState<null | 'granted' | 'denied'>(null);
  const rows: [Parameters<typeof Icon>[0]['name'], string][] = [
    ['mic', 'Listens only while you practise or record a song'],
    ['shield', 'Practice audio stays on your phone'],
  ];
  return (
    <OnboardingFrame
      progress={0.62}
      footer={
        asked === null ? (
          <>
            <Button
              testID="mic-continue"
              title="Continue"
              onPress={async () => {
                const r = await requestMic();
                set({ micAsked: true, inputDefault: r === 'granted' ? 'mic' : 'tap' });
                setAsked(r === 'granted' ? 'granted' : 'denied');
              }}
            />
            <Button title="Not now" variant="ghost" onPress={() => (set({ inputDefault: 'touch' }), router.push('/onboarding/genres'))} />
          </>
        ) : (
          <>
            {asked === 'granted' ? <Button title="Do the 20-second sound check" onPress={() => router.push({ pathname: '/sound-check', params: { next: '/onboarding/genres' } })} /> : null}
            <Button testID="mic-later" title={asked === 'granted' ? 'Later' : 'Continue'} variant={asked === 'granted' ? 'ghost' : 'primary'} onPress={() => router.push('/onboarding/genres')} />
          </>
        )
      }>
      <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: colors.accentSoft, alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="ear" size={30} color={colors.accent} />
      </View>
      <Text variant="title">Let Keyleaf hear your piano</Text>
      {rows.map(([icon, text]) => (
        <Row key={text} gap={space.md}>
          <Icon name={icon} size={18} color={colors.accent} />
          <Text style={{ flex: 1 }}>{text}</Text>
        </Row>
      ))}
      {asked === 'granted' ? <Text color={colors.success}>Thanks. A quick sound check helps Keyleaf hear your room. It runs before your first mic practice anyway.</Text> : null}
      {asked === 'denied' ? <Text color={colors.muted}>No problem. Practice will use tap-to-move-on and the on-screen keys. You can allow the microphone in Settings any time.</Text> : null}
    </OnboardingFrame>
  );
}
