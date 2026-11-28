import { router } from 'expo-router';

import { formatRef } from '@/src/bible/reference';
import { useQuery } from '@/src/db/client';
import { listDevotionals } from '@/src/db/repo';
import { formatDate, parseIsoDate } from '@/src/lib/util';
import { View } from 'react-native';

import { space } from '@/src/theme';
import { Badge, EmptyState, ListRow, Screen, TopBar } from '@/src/ui';

/** DAY-06: go back to previous days (a HolyNote reviewer asked for exactly this). */
export default function DevotionalArchive() {
  const { data } = useQuery(() => listDevotionals(90), [], ['today']);
  return (
    <Screen padded={false} edges={['top']}>
      <TopBar title="Past devotionals" />
      {data && !data.length ? <EmptyState icon="calendar" title="No devotionals yet" body="Your daily verse, teaching and prayer will be kept here." /> : null}
      <View style={{ paddingHorizontal: space.xl }}>
      {(data ?? []).map((d) => (
        <ListRow
          key={d.date}
          title={d.teaching_title ?? formatRef(d.ref)}
          subtitle={`${formatDate(parseIsoDate(d.date).getTime(), { weekday: 'short', month: 'short', day: 'numeric' })} · ${formatRef(d.ref)}`}
          right={d.completed_at ? <Badge label="Amen" /> : undefined}
          onPress={() => router.push({ pathname: '/devotional', params: { date: d.date } })}
        />
      ))}
      </View>
    </Screen>
  );
}
