import { router } from 'expo-router';

import { MidiConnect } from '@/src/components/MidiConnect';
import { OnboardingFrame } from '@/src/components/OnboardingFrame';
import { Button } from '@/src/ui';

/** ACT-03 cable path: the MIDI connect sheet (PRAC-03) inside onboarding. */
export default function OnboardingMidi() {
  return (
    <OnboardingFrame progress={0.62} footer={<Button title="Continue" onPress={() => router.push('/onboarding/genres')} />}>
      <MidiConnect onConnected={() => router.push('/onboarding/genres')} onUseMic={() => router.push('/onboarding/mic')} />
    </OnboardingFrame>
  );
}
