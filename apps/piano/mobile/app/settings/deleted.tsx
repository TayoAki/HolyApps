import { View } from 'react-native';

import { api } from '@/src/api/client';
import { confirm } from '@/src/components/Sheets';
import { deleteForever, restoreSong, useSongs } from '@/src/db/songs';
import { formatDate } from '@/src/lib/util';
import { deleteLocalAudio } from '@/src/services/localAudio';
import { space } from '@/src/theme';
import { Button, Card, EmptyState, Row, Screen, Text, toast, TopBar } from '@/src/ui';

/** LIB-04: deleted songs stay here for 30 days. */
export default function RecentlyDeleted() {
  const songs = useSongs({ deleted: true, includeClassics: true });
  return (
    <Screen edges={['top']}>
      <TopBar title="Recently deleted" />
      {songs && !songs.length ? <EmptyState icon="trash" title="Nothing here" body="Deleted songs stay here for 30 days, then they're gone." /> : null}
      <View style={{ gap: space.sm }}>
        {(songs ?? []).map((s) => (
          <Card key={s.id}>
            <Text variant="bodyStrong">{s.title}</Text>
            <Text variant="caption">Deleted {formatDate(s.deletedAt!, { month: 'short', day: 'numeric' })} · gone after {formatDate(s.deletedAt! + 30 * 86_400_000, { month: 'short', day: 'numeric' })}</Text>
            <Row gap={space.sm}>
              <Button title="Restore" size="md" style={{ flex: 1 }} onPress={() => void restoreSong(s.id).then(() => toast('Song restored.'))} />
              <Button
                title="Delete now"
                size="md"
                variant="secondary"
                style={{ flex: 1 }}
                onPress={() =>
                  confirm({
                    title: 'Delete forever?',
                    message: 'Its sheet music, fixes and progress are removed.',
                    confirmLabel: 'Delete forever',
                    onConfirm: async () => {
                      if (s.serverId) await api.deleteSong(s.serverId).catch(() => undefined);
                      await deleteLocalAudio(s.audioUri);
                      await deleteForever(s.id);
                    },
                  })
                }
              />
            </Row>
          </Card>
        ))}
      </View>
    </Screen>
  );
}
