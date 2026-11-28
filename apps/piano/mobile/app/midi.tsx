import { router } from 'expo-router';
import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { MidiConnect } from '@/src/components/MidiConnect';
import { useSettings } from '@/src/store/settings';
import { space, useTheme } from '@/src/theme';
import { Button } from '@/src/ui';

/** PRAC-03 keyboards sheet, opened from the practice input chip or Settings. */
export default function MidiSheet() {
  const { colors } = useTheme();
  const set = useSettings((s) => s.set);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['bottom']}>
      <ScrollView contentContainerStyle={{ padding: space.xl, gap: space.md }}>
        <MidiConnect onConnected={() => router.back()} onUseMic={() => (set({ inputDefault: 'mic' }), router.back())} />
        <Button title="Done" variant="secondary" onPress={() => router.back()} />
      </ScrollView>
    </SafeAreaView>
  );
}
