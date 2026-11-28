import { router } from 'expo-router';
import { Platform } from 'react-native';

import { OnboardingFrame, OptionCard } from '@/src/components/OnboardingFrame';
import { useSettings, type Instrument } from '@/src/store/settings';
import { Button, Text } from '@/src/ui';

/** ACT-03 step 1: "What do you play on?" A cable goes to MIDI; no cable goes to the mic. */
export default function InstrumentQuestion() {
  const instrument = useSettings((s) => s.instrument);
  const set = useSettings((s) => s.set);
  const pick = (i: Instrument) => {
    set({ instrument: i, inputDefault: i === 'midi' ? 'midi' : i === 'none' ? 'touch' : Platform.OS === 'web' ? 'touch' : 'mic' });
    if (i === 'midi') router.push('/onboarding/midi');
    else if (i === 'none') router.push('/onboarding/genres');
    else router.push('/onboarding/mic');
  };
  return (
    <OnboardingFrame progress={0.5} footer={<Button title="Skip" variant="ghost" onPress={() => router.push('/onboarding/genres')} />}>
      <Text variant="title">What do you play on?</Text>
      <OptionCard icon="cable" label="Keyboard or digital piano with a USB or Bluetooth connection" detail="Keyleaf hears exactly which keys you play" selected={instrument === 'midi'} onPress={() => pick('midi')} />
      <OptionCard icon="piano" label="Digital piano, no cable" detail="Keyleaf listens through the microphone" selected={instrument === 'digital'} onPress={() => pick('digital')} />
      <OptionCard icon="note" label="Acoustic piano" detail="Keyleaf listens through the microphone" selected={instrument === 'acoustic'} onPress={() => pick('acoustic')} />
      <Text variant="caption" onPress={() => pick('none')} testID="no-piano">
        No piano right now? You can still add songs, listen and use the on-screen keys.
      </Text>
    </OnboardingFrame>
  );
}
