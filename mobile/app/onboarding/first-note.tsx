import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { OnboardingFrame, OptionCard } from '@/src/components/OnboardingFrame';
import { dayName, formatTime } from '@/src/lib/util';
import { createSampleNote } from '@/src/services/jobs';
import { useSettings } from '@/src/store/settings';
import { space } from '@/src/theme';
import { Text, toast } from '@/src/ui';

/**
 * ACT-09: the trial converts when people see a finished note, so the first session ends with one.
 * Weekday installs get a link import or the sample; Sunday users can record right away.
 */
export default function FirstNote() {
  const s = useSettings();
  const [busy, setBusy] = useState(false);
  const finish = () => s.set({ onboardingDone: true });
  const isServiceDay = new Date().getDay() === s.serviceDay - 1;

  return (
    <OnboardingFrame back={false}>
      <View style={{ gap: space.sm }}>
        <Text variant="display">Let’s make your first sermon note</Text>
        <Text muted>Pick whichever is easiest right now.</Text>
      </View>
      <View style={{ gap: space.sm }}>
        <OptionCard
          icon="link"
          label="Paste last Sunday’s sermon"
          detail="A podcast episode or audio link from your church"
          onPress={() => {
            finish();
            router.replace('/');
            router.push('/import-link');
          }}
        />
        <OptionCard
          icon="waveform"
          label="Import a recording"
          detail="From Voice Memos, Files or another app"
          onPress={() => {
            finish();
            router.replace('/');
            router.push('/add');
          }}
        />
        <OptionCard
          icon="mic"
          label={isServiceDay ? 'Record today’s sermon' : `Record on ${dayName(s.serviceDay)}`}
          detail={isServiceDay ? 'Tap Record when the message starts' : `We’ll remind you before your ${formatTime(s.serviceHour, s.serviceMinute)} service`}
          onPress={() => {
            finish();
            router.replace('/');
            if (isServiceDay) router.push('/record');
            else toast(`We’ll remind you ${dayName(s.serviceDay)} before church.`);
          }}
        />
        <OptionCard
          icon="sparkles"
          label="Try a sample sermon"
          detail="See a finished note, cards and a six-day plan now"
          onPress={async () => {
            if (busy) return;
            setBusy(true);
            const id = await createSampleNote();
            finish();
            router.replace('/');
            router.push({ pathname: '/note/[id]', params: { id } });
          }}
        />
      </View>
    </OnboardingFrame>
  );
}
