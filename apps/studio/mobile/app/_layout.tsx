import { SpaceGrotesk_500Medium } from '@expo-google-fonts/space-grotesk/500Medium';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk/700Bold';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { openDatabaseAsync } from 'expo-sqlite';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Me } from '@/src/api/contract';
import { RenderWatcher } from '@/src/components/RenderWatcher';
import { ActionSheetHost, PromptHost } from '@/src/components/Sheets';
import { cache } from '@/src/lib/storage';
import { configureNotifications } from '@/src/services/notifications';
import { initPurchases } from '@/src/services/purchases';
import { bootSession, reconcileRunning, refreshMe, useSession } from '@/src/store/session';
import { useSettings } from '@/src/store/settings';
import { useTheme } from '@/src/theme';
import { ToastHost } from '@/src/ui';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync().catch(() => {});
configureNotifications();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ SpaceGrotesk_500Medium, SpaceGrotesk_700Bold });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        if (Platform.OS === 'web') {
          // The web build's SQLite runs in a worker: open it before reading settings.
          await openDatabaseAsync('proofreel.db');
          await useSettings.persist.rehydrate();
          if (!useSession.getState().me) useSession.setState({ me: cache.get<Me>('me') });
        }
      } finally {
        setReady(true);
      }
      await bootSession();
      await initPurchases(useSession.getState().me?.userId ?? null);
    })();
  }, []);

  useEffect(() => {
    // CRE-06: refresh the plan and balance whenever the app comes back to the foreground.
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') {
        void refreshMe();
        void reconcileRunning();
      }
    });
    // GEN-02: tapping the push opens the result.
    const tap = Notifications.addNotificationResponseReceivedListener((r) => {
      const url = (r.notification.request.content.data as { url?: string } | undefined)?.url;
      if (url) router.push(url as never);
    });
    return () => {
      sub.remove();
      tap.remove();
    };
  }, []);

  useEffect(() => {
    if (fontsLoaded && ready) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded, ready]);

  if (!fontsLoaded || !ready) return null;

  return (
    <SafeAreaProvider>
      <RootStack />
    </SafeAreaProvider>
  );
}

function RootStack() {
  const { colors, scheme } = useTheme();
  const navTheme = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const sheet = { presentation: 'formSheet' as const, sheetGrabberVisible: true };
  return (
    <ThemeProvider value={{ ...navTheme, colors: { ...navTheme.colors, background: colors.bg, card: colors.bg, text: colors.ink, border: colors.line, primary: colors.accent } }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: 'fade' }} />
          <Stack.Screen name="previews/[ideaId]" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="render/[id]" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="image/[id]" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="edit/[id]" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
          <Stack.Screen name="paywall" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="topup" options={{ ...sheet, sheetAllowedDetents: [0.8, 1] }} />
          <Stack.Screen name="signin" options={{ ...sheet, sheetAllowedDetents: [0.75, 1] }} />
          <Stack.Screen name="photo-rules" options={{ ...sheet, sheetAllowedDetents: [0.7] }} />
          <Stack.Screen name="settings-sheet" options={{ ...sheet, sheetAllowedDetents: [0.85, 1] }} />
          <Stack.Screen name="inspiration/[id]" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="template/[id]" options={{ presentation: 'fullScreenModal' }} />
        </Stack>
        <RenderWatcher />
        <ToastHost />
        <ActionSheetHost />
        <PromptHost />
      </View>
    </ThemeProvider>
  );
}
