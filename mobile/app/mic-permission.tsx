import { requestRecordingPermissionsAsync } from 'expo-audio';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { AppState, Linking, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { micPermission } from '@/src/services/recorder';
import { space, useTheme } from '@/src/theme';
import { Button, EmptyState, Icon, Row, Text } from '@/src/ui';

/** ACT-06 priming at first Record tap, and CAP-10 recovery when access was denied. */
export default function MicPermission() {
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ denied?: string }>();
  const [denied, setDenied] = useState(params.denied === '1');

  // Coming back from Settings: check again and go straight to recording.
  useEffect(() => {
    const sub = AppState.addEventListener('change', async (s) => {
      if (s === 'active' && (await micPermission()) === 'granted') {
        router.replace({ pathname: '/record', params: { autostart: '1' } });
      }
    });
    return () => sub.remove();
  }, []);

  if (denied) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, padding: space.xl }}>
        <EmptyState
          icon="mic"
          title="Microphone access is off"
          body="To record sermons, turn it on: Settings › Kept › Microphone. Then come back and you’ll be recording."
          actions={
            <>
              <Button title="Open Settings" onPress={() => Linking.openSettings()} />
              <Button title="Import a recording instead" variant="secondary" onPress={() => router.replace('/add')} />
              <Button title="Close" variant="ghost" onPress={() => router.back()} />
            </>
          }
        />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg, padding: space.xl, gap: space.xl }}>
      <View style={{ flex: 1, justifyContent: 'center', gap: space.xl }}>
        <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: colors.recordSoft, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="mic" size={32} color={colors.record} />
        </View>
        <Text variant="display">Allow the microphone to record sermons</Text>
        <View style={{ gap: space.md }}>
          <Row gap={space.md}>
            <Icon name="waveform" color={colors.accent} />
            <Text style={{ flex: 1 }}>The mic is on only while you record.</Text>
          </Row>
          <Row gap={space.md}>
            <Icon name="lock" color={colors.accent} />
            <Text style={{ flex: 1 }}>Audio stays on your phone until you choose to generate notes.</Text>
          </Row>
        </View>
      </View>
      <Button
        title="Allow microphone"
        onPress={async () => {
          const r = await requestRecordingPermissionsAsync();
          if (r.granted) router.replace({ pathname: '/record', params: { autostart: '1' } });
          else setDenied(true);
        }}
      />
      <Button title="Not now" variant="ghost" onPress={() => router.back()} />
    </SafeAreaView>
  );
}
