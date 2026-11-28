import { StyleSheet, View } from 'react-native';

import { useQuery } from '@/src/db/client';
import { activityDates, countMemorized, dailyActiveDates, totals } from '@/src/db/repo';
import { addDays, isoDate, startOfChurchWeek } from '@/src/lib/util';
import { dayStreak, MILESTONES_DAYS, MILESTONES_WEEKS, sundayStreak } from '@/src/study/streaks';
import { radius, space, useTheme } from '@/src/theme';
import { Card, Icon, Row, Screen, Section, Text, TopBar } from '@/src/ui';

/** DAY-03 progress: day + Sunday streaks side by side (Open), 12-week dots (Happier), badges. */
export default function Progress() {
  const { colors } = useTheme();
  const { data } = useQuery(
    async () => {
      const [active, captures, reviews, t, memorized] = await Promise.all([dailyActiveDates(), activityDates('capture'), activityDates('review'), totals(), countMemorized()]);
      return { active, day: dayStreak(active), sundays: sundayStreak(captures, reviews), captures: new Set(captures), t, memorized };
    },
    [],
    ['today', 'notes', 'cards'],
  );
  if (!data) return null;
  const start = addDays(startOfChurchWeek(), -11 * 7);
  const weeks = Array.from({ length: 12 }, (_, w) => Array.from({ length: 7 }, (_, d) => isoDate(addDays(start, w * 7 + d))));
  const today = isoDate();
  return (
    <Screen padded={false}>
      <TopBar title="Progress" />
      <View style={{ paddingHorizontal: space.xl }}>
        <Row gap={space.sm}>
          <Card style={{ flex: 1 }}>
            <Icon name="flame" color={colors.gold} />
            <Text variant="display">{data.day}</Text>
            <Text variant="caption">day streak</Text>
          </Card>
          <Card style={{ flex: 1 }}>
            <Icon name="calendar" color={colors.accent} />
            <Text variant="display">{data.sundays}</Text>
            <Text variant="caption">Sunday streak</Text>
          </Card>
        </Row>
        <Text variant="caption" style={{ marginTop: space.sm }}>
          One missed day a week won’t break your day streak. A Sunday counts when you capture a sermon and review it that week.
        </Text>

        <Section title="Last 12 weeks">
          <View style={{ gap: 5 }}>
            {weeks.map((w) => (
              <Row key={w[0]} gap={5}>
                {w.map((d, i) => (
                  <View
                    key={d}
                    accessibilityLabel={`${d}${data.active.has(d) ? ', active' : ''}`}
                    style={[styles.dot, { backgroundColor: d > today ? 'transparent' : data.active.has(d) ? (i === 0 ? colors.accent : colors.ink) : colors.surface2, borderColor: data.captures.has(d) ? colors.gold : 'transparent' }]}
                  />
                ))}
              </Row>
            ))}
          </View>
          <Text variant="caption">Each row is a week, Sunday first. Gold outline: a sermon captured.</Text>
        </Section>

        <Section title="Totals">
          <Card>
            {(
              [
                ['Sermons kept', data.t.sermons],
                ['Minutes of preaching', data.t.minutes],
                ['Cards reviewed', data.t.reviews],
                ['Cards mastered', data.t.mastered],
                ['Devotionals completed', data.t.devotionals],
                ['Verses memorised', data.memorized],
              ] as const
            ).map(([label, n]) => (
              <Row key={label} style={{ justifyContent: 'space-between', paddingVertical: 4 }}>
                <Text>{label}</Text>
                <Text variant="bodyStrong">{n}</Text>
              </Row>
            ))}
          </Card>
        </Section>

        <Section title="Milestones">
          <Row gap={space.sm} style={{ flexWrap: 'wrap' }}>
            {MILESTONES_DAYS.map((m) => (
              <Milestone key={`d${m}`} label={`${m} days`} reached={data.day >= m} />
            ))}
            {MILESTONES_WEEKS.map((m) => (
              <Milestone key={`w${m}`} label={`${m} Sunday${m > 1 ? 's' : ''}`} reached={data.sundays >= m} />
            ))}
          </Row>
        </Section>
      </View>
    </Screen>
  );
}

function Milestone({ label, reached }: { label: string; reached: boolean }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.badge, { backgroundColor: reached ? colors.goldSoft : colors.surface2 }]}>
      <Icon name={reached ? 'star' : 'lock'} size={14} color={reached ? colors.gold : colors.faint} />
      <Text variant="caption" color={reached ? colors.ink : colors.faint} style={{ fontWeight: '600' }}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  dot: { flex: 1, aspectRatio: 1, borderRadius: 6, borderWidth: 2 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: radius.pill },
});
