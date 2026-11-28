import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import type { Level } from '@/src/arranger';
import { LEVEL_SAMPLES, MiniStaff } from '@/src/components/MiniStaff';
import { OnboardingFrame } from '@/src/components/OnboardingFrame';
import { synth } from '@/src/audio/synth';
import { LEVEL_NAMES } from '@/src/lib/useLevel';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, IconButton, Segmented, Text } from '@/src/ui';

const REPLY: Record<Level, string> = {
  1: "Level 1: we'll write the melody with note names.",
  2: 'Level 2: the melody plus one left-hand note per bar.',
  3: 'Level 3: melody over left-hand chords, in the original key.',
  4: 'Level 4: both hands, closest to the recording.',
};

function playSample(l: Level) {
  const s = LEVEL_SAMPLES[l];
  const t0 = synth.now() + 0.05;
  for (const n of [...s.treble, ...s.bass]) synth.note(n.pitch, t0 + n.beat * 0.5, n.dur * 0.5);
}

/** ACT-02 question 1: four cards with a bar of real notation each. Note names toggle. */
export default function LevelQuestion() {
  const { colors } = useTheme();
  const level = useSettings((s) => s.level);
  const noteNames = useSettings((s) => s.noteNames);
  const set = useSettings((s) => s.set);
  const picked = useSettings((s) => s.onboardingDone || s.level !== 1 || s.instrument !== null);
  return (
    <OnboardingFrame
      progress={0.25}
      footer={
        <>
          <Button testID="level-continue" title="Continue" onPress={() => router.push('/onboarding/instrument')} />
          <Button title="I'm not sure" variant="ghost" onPress={() => (set({ level: 1 }), router.push('/onboarding/instrument'))} />
        </>
      }>
      <Text variant="caption">Three quick questions so your first song fits you.</Text>
      <Text variant="title">Which of these could you play today?</Text>
      <View style={styles.grid}>
        {([1, 2, 3, 4] as Level[]).map((l) => {
          const selected = level === l;
          return (
            <Pressable
              key={l}
              testID={`level-card-${l}`}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => set({ level: l })}
              style={[styles.card, { backgroundColor: colors.paper, borderColor: selected ? colors.accent : colors.line, borderWidth: selected ? 2 : 1 }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text variant="bodyStrong" color="#1D1B22">
                  {l} · {LEVEL_NAMES[l]}
                </Text>
                <IconButton name="speaker" label={`Hear level ${l}`} size={16} color="#625D69" onPress={() => playSample(l)} />
              </View>
              <MiniStaff treble={LEVEL_SAMPLES[l].treble} bass={LEVEL_SAMPLES[l].bass} names={l <= 2 && noteNames !== 'off'} width={136} gap={6} />
            </Pressable>
          );
        })}
      </View>
      {picked ? <Text color={colors.accent} testID="level-reply">{REPLY[level]}</Text> : null}
      <View style={{ gap: space.sm }}>
        <Text variant="label">Note names</Text>
        <Segmented
          options={[
            { value: 'letters', label: 'C D E' },
            { value: 'solfege', label: 'Do Re Mi' },
          ]}
          value={noteNames === 'solfege' ? 'solfege' : 'letters'}
          onChange={(v) => set({ noteNames: v })}
        />
      </View>
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  card: { width: '48.5%', borderRadius: radius.lg, padding: space.sm, gap: 2, overflow: 'hidden' },
});
