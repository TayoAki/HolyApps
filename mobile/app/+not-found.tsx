import { router } from 'expo-router';

import { Button, EmptyState, Screen } from '@/src/ui';

export default function NotFound() {
  return (
    <Screen>
      <EmptyState
        icon="question"
        title="This page doesn't exist"
        body="The link may be old, or the note may have been deleted."
        actions={<Button title="Go to Today" onPress={() => router.replace('/')} />}
      />
    </Screen>
  );
}
