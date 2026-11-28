import { router } from 'expo-router';
import { View } from 'react-native';

import { startOfWeek, usePracticeStats } from '@/src/db/sessions';
import { useSongs } from '@/src/db/songs';
import { isoDate } from '@/src/lib/util';
import { useSettings } from '@/src/store/settings';
import { radius, space, useTheme } from '@/src/theme';
import { Button, Card, Icon, Row, Screen, Section, Text } from '@/src/ui';

const DAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** PROG-02: weekly goal ring, weekday checks, a month calendar, minutes, levels completed. */
export default function Progress() {
  const { colors } = useTheme();
  const goal = useSettings((s) => s.weeklyGoalDays);
  const stats = usePracticeStats(goal);
  const songs = useSongs({ includeClassics: true });
  const week = startOfWeek();
  const done = stats?.goalDaysThisWeek.length ?? 0;
  const target = goal ?? 3;
  const pct = Math.min(1, done / target);
  const levelsDone = (songs ?? []).reduce((s, x) => s + x.masteredLevel, 0);
  // Month calendar: 5 weeks ending this week.
  const first = new Date(week.getTime() - 28 * 86_400_000);
  const cells = Array.from({ length: 35 }, (_, i) => new Date(first.getTime() + i * 86_400_000));
  return (
    <Screen>
      <Text variant="display" style={{ paddingTop: space.lg }}>
        Progress
      </Text>
      <Card style={{ marginTop: space.lg, alignItems: 'center' }}>
        <View style={{ width: 132, height: 132, borderRadius: 66, borderWidth: 12, borderColor: colors.surface2, alignItems: 'center', justifyContent: 'center' }}>
          <View style={{ position: 'absolute', top: -12, left: -12, width: 132, height: 132, borderRadius: 66, borderWidth: 12, borderColor: colors.accent, opacity: pct ? 1 : 0, borderRightColor: pct < 0.5 ? 'transparent' : colors.accent, borderBottomColor: pct < 0.75 ? 'transparent' : colors.accent, borderLeftColor: pct < 1 ? 'transparent' : colors.accent, transform: [{ rotate: '45deg' }] }} />
          <Text variant="big" style={{ fontSize: 34, lineHeight: 40 }}>
            {done}/{target}
          </Text>
          <Text variant="caption">days this week</Text>
        </View>
        <Row gap={space.sm} style={{ marginTop: space.md }}>
          {DAYS.map((d, i) => {
            const day = isoDate(new Date(week.getTime() + i * 86_400_000));
            const mins = stats?.days[day] ?? 0;
            return (
              <View key={i} style={{ alignItems: 'center', gap: 4 }}>
                <View style={{ width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: mins >= 10 ? colors.accent : mins > 0 ? colors.accentSoft : colors.surface2 }}>
                  {mins >= 10 ? <Icon name="check" size={14} color={colors.onAccent} /> : null}
                </View>
                <Text variant="caption">{d}</Text>
              </View>
            );
          })}
        </Row>
        <Text variant="caption" center style={{ marginTop: space.sm }}>
          {stats?.weekStreak ? `${stats.weekStreak} ${stats.weekStreak === 1 ? 'week' : 'weeks'} in a row · ` : ''}10 minutes counts as a day.
        </Text>
        {!goal ? <Button title="Set a weekly goal" size="md" variant="secondary" onPress={() => router.push('/settings/goal')} /> : null}
      </Card>
      <Row gap={space.sm} style={{ marginTop: space.md }}>
        <Card style={{ flex: 1 }}>
          <Text variant="label">This week</Text>
          <Text variant="title">{Math.round(stats?.minutesThisWeek ?? 0)} min</Text>
        </Card>
        <Card style={{ flex: 1 }}>
          <Text variant="label">Levels done</Text>
          <Text variant="title">{levelsDone}</Text>
        </Card>
        <Card style={{ flex: 1 }}>
          <Text variant="label">Sessions</Text>
          <Text variant="title">{stats?.sessions ?? 0}</Text>
        </Card>
      </Row>
      <Section title="Last five weeks">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {cells.map((d) => {
            const mins = stats?.days[isoDate(d)] ?? 0;
            const future = d.getTime() > Date.now();
            return <View key={d.toISOString()} accessibilityLabel={`${isoDate(d)}: ${Math.round(mins)} minutes`} style={{ width: '12.4%', aspectRatio: 1, borderRadius: radius.sm, backgroundColor: future ? 'transparent' : mins >= 10 ? colors.accent : mins > 0 ? colors.accentSoft : colors.surface2 }} />;
          })}
        </View>
      </Section>
      <Section title="Reminders">
        <Button title="Weekly goal and reminders" variant="secondary" icon="bell" onPress={() => router.push('/settings/goal')} />
      </Section>
    </Screen>
  );
}
