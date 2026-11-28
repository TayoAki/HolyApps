import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';

import { OnboardingFrame } from '@/src/components/OnboardingFrame';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Icon, Row, Text } from '@/src/ui';

const HOLD_MS = 1200;

/** ACT-04: a humble intention built from the user's own goals, confirmed with a hold. */
export default function Commit() {
  const { colors } = useTheme();
  const { answers, set } = useSettings();
  const minutes = answers.dailyMinutes ?? 5;
  const items = [
    answers.goals.includes('remember') || !answers.goals.length ? 'Remember Sunday’s message' : null,
    `Spend ${minutes} minutes in the Word each day`,
    answers.goals.includes('study') ? 'Read the passages behind the sermon' : null,
    answers.goals.includes('share') ? 'Share one thing I learned with someone' : null,
    answers.goals.includes('grow') ? 'Bring my worries to God in prayer' : null,
  ].filter(Boolean) as string[];

  const fill = useRef(new Animated.Value(0)).current;
  const [committed, setCommitted] = useState(false);
  const anim = useRef<Animated.CompositeAnimation | null>(null);

  const start = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    anim.current = Animated.timing(fill, { toValue: 1, duration: HOLD_MS, useNativeDriver: false });
    anim.current.start(({ finished }) => {
      if (!finished) return;
      setCommitted(true);
      set({ commitments: Array.from(new Set([...useSettings.getState().commitments, ...items])) });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      setTimeout(() => router.push('/onboarding/rate'), 500);
    });
  };
  const cancel = () => {
    if (committed) return;
    anim.current?.stop();
    Animated.timing(fill, { toValue: 0, duration: 200, useNativeDriver: false }).start();
  };

  return (
    <OnboardingFrame
      progress={12 / 12}
      footer={
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Hold to commit"
          accessibilityHint="Press and hold for about one second"
          onPressIn={start}
          onPressOut={cancel}
          style={[styles.hold, { backgroundColor: colors.surface2 }]}>
          <Animated.View
            style={[styles.holdFill, { backgroundColor: colors.ink, width: fill.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }) }]}
          />
          <Text variant="bodyStrong" color={committed ? colors.bg : colors.ink} style={{ zIndex: 1 }}>
            {committed ? 'Amen' : 'Hold to commit'}
          </Text>
        </Pressable>
      }>
      <Text variant="display">This week I want to…</Text>
      <View style={{ gap: space.md }}>
        {items.map((t) => (
          <Row key={t} gap={space.md}>
            <Icon name="checkCircle" color={colors.accent} />
            <Text style={{ flex: 1 }}>{t}</Text>
          </Row>
        ))}
      </View>
      <Text muted>An intention, not a vow. Kept will help with the reminders.</Text>
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  hold: { height: 56, borderRadius: radius.pill, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  holdFill: { position: 'absolute', left: 0, top: 0, bottom: 0 },
});
