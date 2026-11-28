import { router } from 'expo-router';

import { useT } from '@/src/i18n';
import { Button, EmptyState, Screen } from '@/src/ui';

export default function NotFound() {
  const t = useT();
  return (
    <Screen>
      <EmptyState icon="question" title="404" actions={<Button title={t('common.continue')} onPress={() => router.replace('/')} />} />
    </Screen>
  );
}
