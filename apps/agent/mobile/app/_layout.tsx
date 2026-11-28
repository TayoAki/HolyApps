import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import Storage from 'expo-sqlite/kv-store';
import { useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ActionSheetHost, PromptHost } from '@/src/components/Sheets';
import { refreshMe } from '@/src/services/account';
import { actionFor, configureNotifications, performAction, registerPushToken, type PushData } from '@/src/services/notifications';
import { initPurchases, loadPlans } from '@/src/services/purchases';
import { useSession } from '@/src/store/session';
import { useSettings } from '@/src/store/settings';
import { useTasks } from '@/src/store/tasks';
import { useTheme } from '@/src/theme';
import { ToastHost } from '@/src/ui';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync().catch(() => {});
configureNotifications();

export default function RootLayout() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        if (Platform.OS === 'web') {
          // Web: SQLite (and so the persisted stores) loads asynchronously.
          await Storage.getItem('offload.boot').catch(() => null);
          await useSettings.persist.rehydrate();
          await useSession.persist.rehydrate();
        }
        await useTasks.getState().hydrate();
        await initPurchases();
      } finally {
        setReady(true);
      }
      // ACT-01 build note: prefetch the plans so the paywall renders instantly.
      void loadPlans();
      if (useSession.getState().token) {
        void refreshMe();
        void registerPushToken();
        void useTasks.getState().refreshList().catch(() => {});
      }
    })();
  }, []);

  useEffect(() => {
    // Refresh on focus and on any push (TASK-01).
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && useSession.getState().token) {
        void refreshMe();
        void useTasks.getState().refreshList().catch(() => {});
      }
    });
    if (Platform.OS === 'web') return () => sub.remove();
    const received = Notifications.addNotificationReceivedListener(() => {
      void useTasks.getState().refreshList().catch(() => {});
      void refreshMe();
    });
    const tap = Notifications.addNotificationResponseReceivedListener((r) => {
      const data = r.notification.request.content.data as PushData | undefined;
      void performAction(actionFor(data, r.actionIdentifier), (url) => router.push(url as never));
    });
    return () => {
      sub.remove();
      received.remove();
      tap.remove();
    };
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync().catch(() => {});
  }, [ready]);

  if (!ready) return null;

  return (
    <SafeAreaProvider>
      <RootStack />
    </SafeAreaProvider>
  );
}

function RootStack() {
  const { colors, scheme } = useTheme();
  const navTheme = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const sheet = { presentation: 'formSheet' as const, sheetGrabberVisible: true, sheetAllowedDetents: [0.92] };
  return (
    <ThemeProvider value={{ ...navTheme, colors: { ...navTheme.colors, background: colors.bg, card: colors.bg, text: colors.ink, border: colors.line, primary: colors.accent } }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="index" options={{ animation: 'none' }} />
          <Stack.Screen name="welcome" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
          <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
          <Stack.Screen name="plan" options={{ presentation: 'modal' }} />
          <Stack.Screen name="notify" options={{ presentation: 'modal', gestureEnabled: false }} />
          <Stack.Screen name="paywall" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="credits" options={sheet} />
          <Stack.Screen name="templates" options={{ presentation: 'modal' }} />
          <Stack.Screen name="share/[id]" options={sheet} />
          <Stack.Screen name="repeat/[taskId]" options={sheet} />
          <Stack.Screen name="delete-account" options={sheet} />
        </Stack>
        <ToastHost />
        <ActionSheetHost />
        <PromptHost />
      </View>
    </ThemeProvider>
  );
}
