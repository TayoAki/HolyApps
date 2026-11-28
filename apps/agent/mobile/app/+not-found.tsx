import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useT } from '@/src/i18n';
import { useTheme } from '@/src/theme';
import { Button, EmptyState } from '@/src/ui';

export default function NotFound() {
  const { colors } = useTheme();
  const { t } = useT();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}>
      <EmptyState icon="question" title={t('task.gone')} actions={<Button title={t('common.back')} onPress={() => router.replace('/')} />} />
    </SafeAreaView>
  );
}
