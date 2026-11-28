import { router } from 'expo-router';
import { View } from 'react-native';

import { OnboardingFrame } from '@/src/components/OnboardingFrame';
import { useSettings, type Genre } from '@/src/store/settings';
import { space } from '@/src/theme';
import { Button, Chip, Text } from '@/src/ui';

const GENRES: [Genre, string][] = [
  ['anime', 'Anime'],
  ['games', 'Video game music'],
  ['kpop', 'K-pop'],
  ['pop', 'Pop'],
  ['film', 'Film & TV'],
  ['classical', 'Classical'],
  ['holiday', 'Holiday'],
  ['worship', 'Worship'],
  ['jazz', 'Jazz'],
];

/** ACT-02 question 3: up to three genres; they order the free classics and Home. */
export default function Genres() {
  const genres = useSettings((s) => s.genres);
  const set = useSettings((s) => s.set);
  const toggle = (g: Genre) => set({ genres: genres.includes(g) ? genres.filter((x) => x !== g) : genres.length >= 3 ? genres : [...genres, g] });
  return (
    <OnboardingFrame
      progress={0.82}
      footer={
        <>
          <Button testID="genres-continue" title={genres.length ? 'Continue' : 'Choose up to 3'} disabled={!genres.length} onPress={() => router.push('/onboarding/first-song')} />
          <Button title="Skip" variant="ghost" onPress={() => router.push('/onboarding/first-song')} />
        </>
      }>
      <Text variant="title">What do you want to play?</Text>
      <Text muted>Choose up to 3.</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
        {GENRES.map(([g, label]) => (
          <Chip key={g} label={label} selected={genres.includes(g)} onPress={() => toggle(g)} />
        ))}
      </View>
    </OnboardingFrame>
  );
}
