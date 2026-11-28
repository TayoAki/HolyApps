import { Redirect, router, Tabs } from 'expo-router';
import { Platform, Pressable, StyleSheet, View } from 'react-native';

import { useSettings } from '@/src/store/settings';
import { useTheme } from '@/src/theme';
import { Icon } from '@/src/ui';

/** Five tabs with Add in the centre (spec "Tabs and app map"). */
function AddTabButton() {
  const { colors } = useTheme();
  return (
    <View style={styles.addWrap}>
      <Pressable
        testID="tab-add"
        accessibilityRole="button"
        accessibilityLabel="Add a song"
        onPress={() => router.push('/add')}
        style={({ pressed }) => [styles.addButton, { backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1 }]}>
        <Icon name="plus" size={26} color={colors.onAccent} />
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
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.line, ...(Platform.OS === 'web' ? { height: 62, paddingBottom: 8 } : {}) },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'homeFill' : 'home'} color={color} size={22} /> }} />
      <Tabs.Screen name="songs" options={{ title: 'Songs', tabBarIcon: ({ color }) => <Icon name="songs" color={color} size={22} /> }} />
      <Tabs.Screen
        name="new"
        options={{ title: 'Add', tabBarButton: () => <AddTabButton /> }}
        listeners={{
          tabPress: (e) => {
            e.preventDefault();
            router.push('/add');
          },
        }}
      />
      <Tabs.Screen name="progress" options={{ title: 'Progress', tabBarIcon: ({ color }) => <Icon name="progress" color={color} size={22} /> }} />
      <Tabs.Screen name="me" options={{ title: 'Me', tabBarIcon: ({ color }) => <Icon name="person" color={color} size={22} /> }} />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  addWrap: { flex: 1, alignItems: 'center', justifyContent: 'flex-start' },
  addButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginTop: -14,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 5,
  },
});
