import { Redirect, Tabs } from 'expo-router';
import { Platform, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { OfflineBanner } from '@/src/components/bits';
import { RunningBar } from '@/src/components/TaskRows';
import { useT } from '@/src/i18n';
import { useSession } from '@/src/store/session';
import { useSettings } from '@/src/store/settings';
import { useTheme } from '@/src/theme';
import { Icon } from '@/src/ui';

/** Four tabs: Home, Files, Repeat, Me. The Running bar sits above the tab bar (RUN-03). */
export default function TabsLayout() {
  const { colors } = useTheme();
  const { t } = useT();
  const token = useSession((s) => s.token);
  const needsYou = useSession((s) => s.me?.needsYou ?? 0);
  const onboarded = useSettings((s) => s.onboardingDone);
  const insets = useSafeAreaInsets();
  if (!token) return <Redirect href="/welcome" />;
  if (!onboarded) return <Redirect href="/onboarding/need" />;
  return (
    <View style={{ flex: 1 }}>
      <OfflineBanner />
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.ink,
          tabBarInactiveTintColor: colors.faint,
          tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.line, ...(Platform.OS === 'web' ? { height: 58, paddingTop: 4, paddingBottom: 6 } : {}) },
          tabBarLabelStyle: { fontSize: 11, lineHeight: 14, fontWeight: '600' },
          tabBarBadgeStyle: { backgroundColor: colors.warn, color: '#fff', fontSize: 10 },
        }}>
        <Tabs.Screen
          name="index"
          options={{ title: t('tabs.home'), tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'homeFill' : 'home'} color={color} size={22} />, tabBarBadge: needsYou || undefined }}
        />
        <Tabs.Screen name="files" options={{ title: t('tabs.files'), tabBarIcon: ({ color, focused }) => <Icon name={focused ? 'folderFill' : 'folder'} color={color} size={22} /> }} />
        <Tabs.Screen name="repeat" options={{ title: t('tabs.repeat'), tabBarIcon: ({ color }) => <Icon name="repeat" color={color} size={22} /> }} />
        <Tabs.Screen name="me" options={{ title: t('tabs.me'), tabBarIcon: ({ color }) => <Icon name="person" color={color} size={22} /> }} />
      </Tabs>
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 0, right: 0, bottom: (Platform.OS === 'ios' ? 49 : Platform.OS === 'web' ? 58 : 56) + insets.bottom }}>
        <RunningBar />
      </View>
    </View>
  );
}
