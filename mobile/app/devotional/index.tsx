import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Animated, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { passageText } from '@/src/bible/db';
import { formatRef } from '@/src/bible/reference';
import { completeDevotional, dailyActiveDates, getDevotional, type Devotional } from '@/src/db/repo';
import { plural } from '@/src/lib/util';
import { getOrCreateToday } from '@/src/services/devotional';
import { dayStreak, nextMilestone } from '@/src/study/streaks';
import { fonts, radius, space, useTheme } from '@/src/theme';
import { Button, Icon, IconButton, ProgressBar, Row, Text } from '@/src/ui';

const STEPS = ['Verse', 'Teaching', 'Prayer'] as const;

/** DAY-02: Verse → Teaching → Prayer → Amen. DAY-03: the completion moment with the streak. */
export default function DevotionalSession() {
  const { colors } = useTheme();
  const { date } = useLocalSearchParams<{ date?: string }>();
  const [devo, setDevo] = useState<Devotional | null>(null);
  const [verse, setVerse] = useState('');
  const [step, setStep] = useState(0);
  const [reflection, setReflection] = useState('');
  const [done, setDone] = useState<{ streak: number; next: number | null } | null>(null);
  const scale = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    (date ? getDevotional(date) : getOrCreateToday()).then(async (d) => {
      if (!d) return;
      setDevo(d);
      setReflection(d.reflection ?? '');
      setVerse(await passageText(d.ref));
    });
  }, [date]);

  const amen = async () => {
    if (!devo) return;
    if (!devo.completed_at) await completeDevotional(devo.date, reflection || null);
    const streak = dayStreak(await dailyActiveDates());
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    setDone({ streak, next: nextMilestone(streak) });
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, friction: 5 }).start();
  };

  if (!devo) return <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} />;

  if (done) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, padding: space.xl, gap: space.lg }}>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', gap: space.lg }}>
          <Animated.View style={[styles.flame, { backgroundColor: colors.goldSoft, transform: [{ scale }] }]}>
            <Icon name="flame" size={48} color={colors.gold} />
          </Animated.View>
          <Text variant="display" center>
            {plural(done.streak, 'day')} in a row
          </Text>
          {done.next ? <Text muted center>Next milestone in {plural(done.next - done.streak, 'day')}.</Text> : null}
        </View>
        <Button title="Share today’s verse" variant="secondary" icon="share" onPress={() => router.push({ pathname: '/bible/card', params: { book: String(devo.ref.book), chapter: String(devo.ref.chapter), vs: String(devo.ref.verseStart), ve: String(devo.ref.verseEnd) } })} />
        <Button title="Done" onPress={() => router.back()} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'bottom']}>
      <Row style={{ paddingHorizontal: space.md }}>
        <IconButton name="close" label="Close" onPress={() => router.back()} />
        <View style={{ flex: 1 }}>
          <ProgressBar value={(step + 1) / 3} />
        </View>
        <Text variant="caption" style={{ width: 70, textAlign: 'center' }}>
          {STEPS[step]}
        </Text>
      </Row>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.lg, flexGrow: 1 }}>
        {step === 0 ? (
          <View style={{ flex: 1, justifyContent: 'center', gap: space.lg }}>
            <Text variant="label" color={colors.gold}>
              {formatRef(devo.ref)} · KJV
            </Text>
            <Text style={{ fontFamily: fonts.scripture, fontSize: 26, lineHeight: 40, color: colors.ink }}>{verse}</Text>
          </View>
        ) : step === 1 ? (
          <>
            <Text variant="display">{devo.teaching_title}</Text>
            <Text style={{ fontSize: 18, lineHeight: 29 }}>{devo.teaching}</Text>
            {devo.question ? (
              <View style={{ gap: space.sm }}>
                <Text variant="bodyStrong">{devo.question}</Text>
                <TextInput value={reflection} onChangeText={setReflection} placeholder="Optional: write a line" placeholderTextColor={colors.faint} multiline style={[styles.input, { color: colors.ink, borderColor: colors.line, backgroundColor: colors.surface }]} />
              </View>
            ) : null}
          </>
        ) : (
          <View style={{ flex: 1, justifyContent: 'center', gap: space.lg }}>
            <Icon name="hands" size={32} color={colors.accent} />
            <Text style={{ fontFamily: fonts.scripture, fontSize: 21, lineHeight: 34, color: colors.ink }}>{devo.prayer}</Text>
            <Text variant="caption" color={colors.accent} onPress={() => { router.back(); router.push('/prayer'); }}>
              Add your own requests to your prayer list
            </Text>
          </View>
        )}
      </ScrollView>
      <View style={{ padding: space.xl }}>
        {step < 2 ? <Button title={step === 0 ? 'Next: Teaching' : 'Next: Prayer'} onPress={() => setStep(step + 1)} /> : <Button title="Amen" onPress={amen} />}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flame: { width: 120, height: 120, borderRadius: 60, alignItems: 'center', justifyContent: 'center' },
  input: { borderWidth: StyleSheet.hairlineWidth, borderRadius: radius.md, padding: space.md, fontSize: 16, minHeight: 80, textAlignVertical: 'top' },
});
