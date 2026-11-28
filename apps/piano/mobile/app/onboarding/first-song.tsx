import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { pickAudioFile } from '@/src/lib/pickers';
import { classicById } from '@/src/arranger';
import { ClassicTile, openClassic } from '@/src/components/Classics';
import { OnboardingFrame } from '@/src/components/OnboardingFrame';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Icon, type IconName, Text } from '@/src/ui';

const FIRST_CLASSICS = ['jingle-bells', 'silent-night', 'fur-elise', 'ode-to-joy', 'canon-in-d', 'minuet-in-g'];

function BigRow({ icon, title, body, onPress, testID }: { icon: IconName; title: string; body: string; onPress: () => void; testID: string }) {
  const { colors } = useTheme();
  return (
    <Pressable testID={testID} accessibilityRole="button" onPress={onPress} style={({ pressed }) => [styles.row, { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.85 : 1 }]}>
      <View style={[styles.icon, { backgroundColor: colors.accentSoft }]}>
        <Icon name={icon} size={22} color={colors.accent} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text variant="heading">{title}</Text>
        <Text variant="caption">{body}</Text>
      </View>
      <Icon name="chevronRight" size={14} color={colors.faint} />
    </Pressable>
  );
}

/** ACT-04: "Add a song you love" right after the questions. The first song is free. */
export default function FirstSong() {
  const set = useSettings((s) => s.set);
  const [classics, setClassics] = useState(false);
  const done = () => set({ onboardingDone: true });
  return (
    <OnboardingFrame progress={1}>
      <Text variant="display">Add a song you love</Text>
      <Text muted>Your first song is free. All four levels, yours to keep.</Text>
      {!classics ? (
        <View style={{ gap: space.md }}>
          <BigRow testID="first-file" icon="file" title="Choose a file" body="MP3, M4A, WAV or a video from Files, AirDrop or Voice Memos" onPress={() => (done(), void pickAudioFile())} />
          <BigRow testID="first-listen" icon="ear" title="Listen to it playing" body="Hold your phone near a speaker for 15 to 60 seconds" onPress={() => (done(), router.push('/add/listen'))} />
          <BigRow testID="first-classic" icon="gift" title="Try a free classic" body="Holiday carols and famous pieces, ready now" onPress={() => setClassics(true)} />
          <Text variant="caption" center onPress={() => (done(), router.replace('/'))}>
            Look around first
          </Text>
        </View>
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {FIRST_CLASSICS.map((id) => {
            const piece = classicById(id)!;
            return (
              <View key={id} style={{ width: '48.5%' }}>
                <ClassicTile
                  piece={piece}
                  wide
                  onPress={() => {
                    done();
                    router.replace('/');
                    void openClassic(id, { first: true });
                  }}
                />
              </View>
            );
          })}
        </View>
      )}
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
  icon: { width: 46, height: 46, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
