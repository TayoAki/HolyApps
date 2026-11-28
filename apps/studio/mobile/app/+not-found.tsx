import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useTheme } from '@/src/theme';
import { Button, EmptyState } from '@/src/ui';

export default function NotFound() {
  const { colors } = useTheme();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center', padding: 20 }}>
      <EmptyState icon="question" title="Nothing here" body="That page moved or never existed." actions={<Button title="Back to Create" onPress={() => router.replace('/')} />} />
    </SafeAreaView>
  );
}
