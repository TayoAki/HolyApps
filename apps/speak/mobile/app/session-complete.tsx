import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { WeekStrip } from '@/src/components/common';
import { useQuery } from '@/src/db/client';
import { activity, countPhrasesSince } from '@/src/db/repo';
import { useT } from '@/src/i18n';
import { isoDate, startOfDay } from '@/src/lib/util';
import { currentStreak, weekStrip } from '@/src/study/streaks';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Icon, Screen, Text } from '@/src/ui';

/** HOME-03 Session complete & streak: the streak, this week's strip, one number. No XP. */
export default function SessionComplete() {
  const { colors } = useTheme();
  const t = useT();
  const { data } = useQuery(
    async (db) => {
      const monday = startOfDay();
      monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
      return { act: await activity(db), week: await countPhrasesSince(db, monday.getTime()) };
    },
    [],
    ['activity', 'phrases'],
  );
  const days = (data?.act ?? []).filter((a) => a.conversations > 0 || a.reviews > 0).map((a) => a.day);
  const today = isoDate();
  const streak = currentStreak(days, today);
  return (
    <Screen edges={['top', 'bottom']} scroll={false}>
      <View style={{ flex: 1, justifyContent: 'center', gap: space.xl }}>
        <View style={[styles.flame, { backgroundColor: colors.goldSoft }]}>
          <Icon name="flame" size={44} color={colors.gold} />
        </View>
        <Text variant="hero" center>
          {Math.max(1, streak.days) === 1 ? t('done.streakOne') : t('done.streak', { n: streak.days })}
        </Text>
        <WeekStrip days={weekStrip(days, today, streak.frozen)} />
        <Text center style={{ fontSize: 18 }}>
          {(data?.week ?? 0) === 1 ? t('done.phrasesWeekOne') : t('done.phrasesWeek', { n: data?.week ?? 0 })}
        </Text>
        <Text variant="caption" center>
          {t('done.freeze')}
        </Text>
      </View>
      <Button title={t('common.continue')} onPress={() => router.replace('/')} style={{ marginBottom: space.lg }} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  flame: { width: 96, height: 96, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', alignSelf: 'center' },
});
