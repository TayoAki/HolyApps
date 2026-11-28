import { Fraunces_400Regular } from '@expo-google-fonts/fraunces/400Regular';
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ActionSheetHost, PromptHost } from '@/src/components/Sheets';
import { getDb } from '@/src/db/client';
import { queuedRecaps } from '@/src/db/repo';
import { deviceNativeLanguage, deviceUiLanguage } from '@/src/i18n';
import { configureNotifications, rescheduleReminders } from '@/src/services/notifications';
import { initPurchases } from '@/src/services/purchases';
import { refreshUsage } from '@/src/services/usage';
import { useSettings } from '@/src/store/settings';
import { finishRecap } from '@/src/talk/engine';
import { useTheme } from '@/src/theme';
import { ToastHost } from '@/src/ui';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync().catch(() => {});
configureNotifications();

/** TALK-10: recaps that couldn't be made offline are finished when the app opens again. */
async function retryQueuedRecaps() {
  const db = await getDb();
  for (const c of await queuedRecaps(db)) await finishRecap(c);
}

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Fraunces_400Regular, Fraunces_600SemiBold });
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        await getDb();
        if (Platform.OS === 'web') await useSettings.persist.rehydrate();
        const s = useSettings.getState();
        // ACT-01: the interface follows the device until the learner picks a language.
        if (!s.uiChosen && !s.onboardingDone) {
          const ui = deviceUiLanguage();
          s.set({ uiLanguage: ui, nativeLanguage: ui === 'en' ? deviceNativeLanguage() : ui });
        }
        await initPurchases();
      } finally {
        setReady(true);
      }
      retryQueuedRecaps().catch(() => {});
      rescheduleReminders().catch(() => {});
      refreshUsage().catch(() => {});
    })();
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') {
        retryQueuedRecaps().catch(() => {});
        refreshUsage().catch(() => {});
      }
    });
    const tap = Platform.OS === 'web' ? null : Notifications.addNotificationResponseReceivedListener((r) => {
      const url = (r.notification.request.content.data as { url?: string } | undefined)?.url;
      if (url) router.push(url as never);
    });
    return () => {
      sub.remove();
      tap?.remove();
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
  return (
    <ThemeProvider value={{ ...navTheme, colors: { ...navTheme.colors, background: colors.bg, card: colors.bg, text: colors.ink, border: colors.line, primary: colors.accent } }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: 'fade' }} />
          <Stack.Screen name="conversation" options={{ presentation: 'fullScreenModal', gestureEnabled: false, animation: 'fade' }} />
          <Stack.Screen name="recap/[id]" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
          <Stack.Screen name="scenario/[id]" options={{ presentation: 'modal' }} />
          <Stack.Screen name="paywall" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="review" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="drill" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="pocket/show" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
          <Stack.Screen name="session-complete" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        </Stack>
        <ToastHost />
        <ActionSheetHost />
        <PromptHost />
      </View>
    </ThemeProvider>
  );
}
