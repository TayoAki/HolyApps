import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, View } from 'react-native';

import { OnboardingFrame } from '@/src/components/OnboardingFrame';
import { dayName, formatTime } from '@/src/lib/util';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Icon, type IconName, Row, Text } from '@/src/ui';

/** ACT-03: timed checks built from the answers (no fake percentage), one Yes/No, then the plan. */
export default function Setup() {
  const { colors } = useTheme();
  const s = useSettings();
  const minutes = s.answers.dailyMinutes ?? 5;
  const remind = (() => {
    const t = (s.serviceHour * 60 + s.serviceMinute - s.remindMinutesBefore + 1440) % 1440;
    return formatTime(Math.floor(t / 60), t % 60);
  })();
  const checks = [
    `${dayName(s.serviceDay)} ${remind} reminder`,
    'King James Version verse links',
    'Summary and flashcards after each sermon',
    `A ${minutes}-minute daily step from your sermon`,
  ];
  const [done, setDone] = useState(0);
  const [question, setQuestion] = useState(false);
  const [plan, setPlan] = useState(false);

  useEffect(() => {
    if (plan || question) return;
    if (done === 2 && !s.commitments.includes('verses')) {
      setQuestion(true);
      return;
    }
    if (done >= checks.length) {
      const t = setTimeout(() => setPlan(true), 600);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setDone((d) => d + 1), 900);
    return () => clearTimeout(t);
  }, [done, question, plan, checks.length, s.commitments]);

  if (!plan) {
    return (
      <OnboardingFrame progress={11 / 12} back={false}>
        <View style={{ flex: 1, justifyContent: 'center', gap: space.xl }}>
          <Text variant="display">Setting up your sermon notebook</Text>
          <View style={{ gap: space.lg }}>
            {checks.map((c, i) => (
              <Row key={c} gap={space.md}>
                {i < done ? <Icon name="checkCircle" color={colors.accent} /> : i === done ? <ActivityIndicator /> : <Icon name="info" color={colors.faint} />}
                <Text color={i <= done ? colors.ink : colors.faint}>{c}</Text>
              </Row>
            ))}
          </View>
        </View>
        <Modal visible={question} transparent animationType="fade">
          <View style={[styles.qWrap, { backgroundColor: colors.overlay }]}>
            <View style={[styles.q, { backgroundColor: colors.surface }]}>
              <Text variant="title">Do you want to remember the verses your pastor reads?</Text>
              <Button
                title="Yes"
                onPress={() => {
                  s.set({ commitments: [...s.commitments, 'verses'] });
                  setQuestion(false);
                  setDone(3);
                }}
              />
              <Button
                title="Not really"
                variant="ghost"
                onPress={() => {
                  setQuestion(false);
                  setDone(3);
                }}
              />
            </View>
          </View>
        </Modal>
      </OnboardingFrame>
    );
  }

  const rows: [IconName, string, string][] = [
    ['bell', `${dayName(s.serviceDay)}s at ${remind}`, 'A reminder to tap Record before the message'],
    ['notes', 'After each sermon', 'Big idea, key points, every verse and 6–10 flashcards'],
    ['calendar', 'Monday to Saturday', `A ${minutes}-minute step built from Sunday’s sermon`],
    ['flame', 'Your streak', 'Counts every day you show up, with a grace day each week'],
  ];
  return (
    <OnboardingFrame progress={11 / 12} back={false} footer={<Button title="I’m ready" onPress={() => router.push('/onboarding/commit')} />}>
      <Text variant="display">Your sermon plan</Text>
      <View style={{ gap: space.lg }}>
        {rows.map(([icon, title, body]) => (
          <Row key={title} gap={space.lg} style={{ alignItems: 'flex-start' }}>
            <View style={[styles.icon, { backgroundColor: colors.accentSoft }]}>
              <Icon name={icon} size={18} color={colors.accent} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="heading">{title}</Text>
              <Text muted>{body}</Text>
            </View>
          </Row>
        ))}
      </View>
    </OnboardingFrame>
  );
}

const styles = StyleSheet.create({
  qWrap: { flex: 1, justifyContent: 'center', padding: space.xl },
  q: { borderRadius: radius.xl, padding: space.xl, gap: space.md },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
});
