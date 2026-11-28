import { router } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { defaultDraft, EXAMPLE_PROMPTS, useSettings, type FirstAnswer } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Icon, IconButton, type IconName, Row, Text } from '@/src/ui';

const OPTIONS: { id: FirstAnswer; icon: IconName; title: string; example: string }[] = [
  { id: 'clip', icon: 'video', title: 'A clip from an idea', example: '“my dog as a chef flipping pancakes”' },
  { id: 'animate', icon: 'animate', title: 'Animate a photo', example: '“make my photo move”' },
  { id: 'poster', icon: 'poster', title: 'A poster', example: '“a flyer for Friday’s night market”' },
  { id: 'explore', icon: 'sparkles', title: 'Just exploring', example: 'Show me what it can do' },
];

/** ACT-02: one question; the answer sets the composer's mode and example prompt. */
export default function Question() {
  const { colors } = useTheme();
  const set = useSettings((s) => s.set);

  const choose = (id: FirstAnswer) => {
    const ex = EXAMPLE_PROMPTS[id];
    set({ firstAnswer: id, onboardingDone: true, draft: { ...defaultDraft, mode: ex.mode, prompt: ex.prompt, aspect: ex.aspect } });
    router.replace(id === 'animate' ? '/?animate=1' : '/');
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Row style={{ justifyContent: 'space-between', paddingHorizontal: space.md, height: 52 }}>
        <IconButton name="chevronLeft" label="Back" onPress={() => router.back()} />
        <Text variant="bodyStrong" color={colors.muted} onPress={() => choose('explore')} accessibilityRole="button" style={{ padding: space.sm }}>
          Skip
        </Text>
      </Row>
      <View style={{ paddingHorizontal: space.xl, gap: space.xl, paddingTop: space.lg }}>
        <Text variant="display">What do you want to make first?</Text>
        <View style={{ gap: space.md }}>
          {OPTIONS.map((o) => (
            <Pressable
              key={o.id}
              testID={`answer-${o.id}`}
              accessibilityRole="button"
              accessibilityLabel={`${o.title}. ${o.example}`}
              onPress={() => choose(o.id)}
              style={({ pressed }) => [styles.row, { backgroundColor: colors.surface, borderColor: colors.line, opacity: pressed ? 0.85 : 1 }]}>
              <View style={[styles.icon, { backgroundColor: colors.surface2 }]}>
                <Icon name={o.icon} size={22} />
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="bodyStrong">{o.title}</Text>
                <Text variant="caption">{o.example}</Text>
              </View>
              <Icon name="chevronRight" size={14} color={colors.faint} />
            </Pressable>
          ))}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth },
  icon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
