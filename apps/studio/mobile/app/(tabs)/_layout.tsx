import { Redirect, Tabs } from 'expo-router';
import { Platform } from 'react-native';

import { useSession } from '@/src/store/session';
import { useSettings } from '@/src/store/settings';
import { useTheme } from '@/src/theme';
import { Icon } from '@/src/ui';

/** Four tabs; Create is home because the product is the tool, not a feed (flow-spec "Tabs"). */
export default function TabsLayout() {
  const { colors } = useTheme();
  const onboardingDone = useSettings((s) => s.onboardingDone);
  const running = useSession((s) => Object.keys(s.running).length);
  if (!onboardingDone) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.faint,
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.line, ...(Platform.OS === 'web' ? { height: 66, paddingBottom: 8, paddingTop: 4 } : {}) },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600', lineHeight: 16, paddingBottom: 3 },
      }}>
      <Tabs.Screen name="index" options={{ title: 'Create', tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'createTabFill' : 'createTab'} color={color} size={22} /> }} />
      <Tabs.Screen name="ideas" options={{ title: 'Ideas', tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'bulbFill' : 'bulb'} color={color} size={22} /> }} />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Library',
          tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'stackFill' : 'stack'} color={color} size={22} />,
          ...(running ? { tabBarBadge: running, tabBarBadgeStyle: { backgroundColor: colors.accent, color: colors.onAccent, fontSize: 10 } } : {}),
        }}
      />
      <Tabs.Screen name="me" options={{ title: 'Me', tabBarIcon: ({ color }) => <Icon name="person" color={color} size={22} /> }} />
    </Tabs>
  );
}
