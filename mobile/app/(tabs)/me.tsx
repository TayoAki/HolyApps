import { router } from 'expo-router';
import { View } from 'react-native';

import { useQuery } from '@/src/db/client';
import { activityDates, countMemorized, dailyActiveDates, totals } from '@/src/db/repo';
import { formatDate } from '@/src/lib/util';
import { useEntitlement } from '@/src/services/purchases';
import { dayStreak, sundayStreak } from '@/src/study/streaks';
import { space, useTheme } from '@/src/theme';
import { Badge, Card, Divider, Icon, ListRow, Row, Screen, Section, Text } from '@/src/ui';

export default function Me() {
  const { colors } = useTheme();
  const ent = useEntitlement();
  const { data } = useQuery(
    async () => {
      const [active, captures, reviews, t, memorized] = await Promise.all([dailyActiveDates(), activityDates('capture'), activityDates('review'), totals(), countMemorized()]);
      return { day: dayStreak(active), sundays: sundayStreak(captures, reviews), totals: t, memorized };
    },
    [],
    ['notes', 'cards', 'today'],
  );

  return (
    <Screen>
      <Text variant="display" style={{ marginTop: space.md }}>
        Me
      </Text>

      <Row gap={space.sm} style={{ marginTop: space.xl }}>
        <Card style={{ flex: 1 }} onPress={() => router.push('/progress')} accessibilityLabel="Day streak, open progress">
          <Icon name="flame" color={colors.gold} />
          <Text variant="display">{data?.day ?? 0}</Text>
          <Text variant="caption">day streak</Text>
        </Card>
        <Card style={{ flex: 1 }} onPress={() => router.push('/progress')} accessibilityLabel="Sunday streak, open progress">
          <Icon name="calendar" color={colors.accent} />
          <Text variant="display">{data?.sundays ?? 0}</Text>
          <Text variant="caption">Sundays in a row</Text>
        </Card>
      </Row>

      <Card style={{ marginTop: space.sm }}>
        <Row style={{ justifyContent: 'space-around' }}>
          <Stat n={data?.totals.sermons ?? 0} label={data?.totals.sermons === 1 ? 'sermon' : 'sermons'} />
          <Stat n={data?.totals.minutes ?? 0} label={data?.totals.minutes === 1 ? 'minute' : 'minutes'} />
          <Stat n={data?.totals.reviews ?? 0} label="cards reviewed" />
          <Stat n={data?.memorized ?? 0} label="verses known" />
        </Row>
      </Card>

      <Section title="Your faith life">
        <ListRow icon="chart" title="Progress & milestones" onPress={() => router.push('/progress')} />
        <ListRow icon="hands" title="Prayer list" subtitle="Requests, prayers and answers" onPress={() => router.push('/prayer')} />
        <ListRow icon="highlighter" title="My verses" subtitle="Highlights and verse notes" onPress={() => router.push('/bible/highlights')} />
        <ListRow icon="sparkles" title="Saved studies" onPress={() => router.push('/bible/studies')} />
        <ListRow icon="chat" title="Ask conversations" onPress={() => router.push('/ask')} />
        <ListRow icon="calendar" title="Past devotionals" onPress={() => router.push('/devotional/archive')} />
      </Section>

      <Section title="Account">
        <ListRow
          icon="star"
          title="Subscription"
          subtitle={ent.premium ? (ent.inTrial ? `Free trial · ends ${ent.expiresAt ? formatDate(ent.expiresAt) : 'soon'}` : 'Premium · active') : 'Not subscribed'}
          right={ent.premium ? <Badge label={ent.inTrial ? 'Trial' : 'Premium'} /> : <Badge label="Renew" tone="gold" />}
          onPress={() => router.push('/settings/subscription')}
        />
        <ListRow icon="bell" title="Reminders" onPress={() => router.push('/settings/reminders')} />
        <ListRow icon="gift" title="Give a friend a free week" onPress={() => router.push('/settings/gift')} />
        <Divider />
        <ListRow icon="gear" title="Settings" onPress={() => router.push('/settings')} />
      </Section>
    </Screen>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <View style={{ alignItems: 'center', gap: 2, flex: 1 }}>
      <Text variant="title">{n}</Text>
      <Text variant="caption" center>
        {label}
      </Text>
    </View>
  );
}
