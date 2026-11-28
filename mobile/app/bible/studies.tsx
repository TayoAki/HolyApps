import { router } from 'expo-router';

import { formatRef } from '@/src/bible/reference';
import { confirm } from '@/src/components/Sheets';
import { useQuery } from '@/src/db/client';
import { deleteStudy, listStudies } from '@/src/db/repo';
import { formatDate } from '@/src/lib/util';
import { Button, EmptyState, ListRow, Screen, TopBar } from '@/src/ui';
import { View } from 'react-native';
import { space } from '@/src/theme';

export default function Studies() {
  const { data } = useQuery(() => listStudies(), [], ['studies']);
  return (
    <Screen padded={false}>
      <TopBar title="Saved studies" />
      <View style={{ paddingHorizontal: space.xl }}>
        {data && !data.length ? (
          <EmptyState icon="sparkles" title="No saved studies" body="Scan a page or select verses in the Bible tab, then tap Study." actions={<Button title="Scan a passage" onPress={() => router.push('/bible/scan')} />} />
        ) : null}
        {(data ?? []).map((s) => (
          <ListRow
            key={s.id}
            icon="sparkles"
            title={s.title}
            subtitle={`${formatRef(s.ref)} · ${formatDate(s.created_at)}`}
            onPress={() => router.push({ pathname: '/bible/study', params: { id: s.id } })}
            right={<Button title="Delete" variant="ghost" size="md" onPress={() => confirm({ title: 'Delete this study?', confirmLabel: 'Delete', onConfirm: () => deleteStudy(s.id) })} />}
          />
        ))}
      </View>
    </Screen>
  );
}
