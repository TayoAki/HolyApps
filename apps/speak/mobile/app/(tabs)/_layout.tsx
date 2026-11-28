import { Redirect, Tabs } from 'expo-router';
import { Platform } from 'react-native';

import { useT } from '@/src/i18n';
import { useSettings } from '@/src/store/settings';
import { useTheme } from '@/src/theme';
import { Icon } from '@/src/ui';

/** Four tabs (App map): Today, Talk, Phrases, Me. The conversation is a modal over any tab. */
export default function TabsLayout() {
  const { colors } = useTheme();
  const t = useT();
  const onboardingDone = useSettings((s) => s.onboardingDone);
  if (!onboardingDone) return <Redirect href="/onboarding" />;
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.ink,
        tabBarInactiveTintColor: colors.faint,
        tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.line, ...(Platform.OS === 'web' ? { height: 64 } : {}) },
        tabBarItemStyle: Platform.OS === 'web' ? { paddingBottom: 6, paddingTop: 4 } : undefined,
        tabBarLabelStyle: { fontSize: 11, lineHeight: 14, fontWeight: '600' },
      }}>
      <Tabs.Screen name="index" options={{ title: t('tabs.today'), tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'homeFill' : 'home'} color={color} size={22} /> }} />
      <Tabs.Screen name="talk" options={{ title: t('tabs.talk'), tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'talkFill' : 'talk'} color={color} size={22} /> }} />
      <Tabs.Screen name="phrases" options={{ title: t('tabs.phrases'), tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'phrasesFill' : 'phrases'} color={color} size={22} /> }} />
      <Tabs.Screen name="me" options={{ title: t('tabs.me'), tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'personFill' : 'person'} color={color} size={22} /> }} />
    </Tabs>
  );
}
