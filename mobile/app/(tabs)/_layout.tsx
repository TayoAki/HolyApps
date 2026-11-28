import { Redirect, Tabs } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { startRecordingFlow } from '@/src/lib/gates';
import { formatClock } from '@/src/lib/util';
import { useRecording } from '@/src/services/recorder';
import { useSettings } from '@/src/store/settings';
import { useTheme } from '@/src/theme';
import { Icon, Text } from '@/src/ui';

function RecordTabButton() {
  const { colors } = useTheme();
  const status = useRecording((s) => s.status);
  const elapsed = useRecording((s) => s.elapsedMs);
  const live = status !== 'idle';
  return (
    <View style={styles.recordWrap}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={live ? `Recording, ${formatClock(elapsed)}. Open recorder` : 'Record a sermon'}
        onPress={() => startRecordingFlow()}
        style={({ pressed }) => [styles.recordButton, { backgroundColor: live ? colors.record : colors.ink, opacity: pressed ? 0.85 : 1 }]}>
        {live ? (
          <Text variant="mono" color="#fff" style={{ fontWeight: '700', fontSize: 12 }}>
            {formatClock(elapsed)}
          </Text>
        ) : (
          <Icon name="mic" size={24} color={colors.bg} />
        )}
      </Pressable>
    </View>
  );
}

export default function TabsLayout() {
  const { colors } = useTheme();
  const onboardingDone = useSettings((s) => s.onboardingDone);
  if (!onboardingDone) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.faint,
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.line },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}>
      <Tabs.Screen
        name="index"
        options={{ title: 'Today', tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'homeFill' : 'home'} color={color} size={22} /> }}
      />
      <Tabs.Screen name="notes" options={{ title: 'Notes', tabBarIcon: ({ color }) => <Icon name="notes" color={color} size={22} /> }} />
      <Tabs.Screen
        name="record"
        options={{ title: 'Record', tabBarButton: () => <RecordTabButton /> }}
        listeners={{
          tabPress: (e) => {
            e.preventDefault();
            startRecordingFlow();
          },
        }}
      />
      <Tabs.Screen
        name="bible"
        options={{ title: 'Bible', tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'bookFill' : 'book'} color={color} size={22} /> }}
      />
      <Tabs.Screen name="me" options={{ title: 'Me', tabBarIcon: ({ color }) => <Icon name="person" color={color} size={22} /> }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  recordWrap: { flex: 1, alignItems: 'center', justifyContent: 'flex-start' },
  recordButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    marginTop: -18,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
});
