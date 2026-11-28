import { router } from 'expo-router';

import { Button, EmptyState, Screen } from '@/src/ui';

export default function NotFound() {
  return (
    <Screen>
      <EmptyState icon="note" title="This page isn't here" body="It may have moved, or the song was deleted." actions={<Button title="Go home" onPress={() => router.replace('/')} />} />
    </Screen>
  );
}
