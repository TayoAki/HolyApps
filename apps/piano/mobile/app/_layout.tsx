import { Fraunces_400Regular } from '@expo-google-fonts/fraunces/400Regular';
import { Fraunces_600SemiBold } from '@expo-google-fonts/fraunces/600SemiBold';
import { useFonts } from 'expo-font';
import * as Localization from 'expo-localization';
import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ensureAuth } from '@/src/api/client';
import { ActionSheetHost, PromptHost } from '@/src/components/Sheets';
import { getDb } from '@/src/db/client';
import { purgeDeleted } from '@/src/db/songs';
import { refreshMe } from '@/src/lib/access';
import { resumeJobs } from '@/src/services/jobs';
import { deleteLocalAudio } from '@/src/services/localAudio';
import { configureNotifications } from '@/src/services/notifications';
import { initPurchases } from '@/src/services/purchases';
import { defaultNoteNames, getSettings, useSettings } from '@/src/store/settings';
import { useTheme } from '@/src/theme';
import { ToastHost } from '@/src/ui';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync().catch(() => {});
configureNotifications();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Fraunces_400Regular, Fraunces_600SemiBold });
  const [dbReady, setDbReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        await getDb();
        if (Platform.OS === 'web') await useSettings.persist.rehydrate();
        const s = getSettings();
        if (!s.onboardingDone && !s.deviceId) s.set({ noteNames: defaultNoteNames(Localization.getLocales()[0]?.languageCode) });
        await initPurchases();
      } finally {
        setDbReady(true);
      }
      // ACT-01: the anonymous account is made in the background; offline is fine.
      ensureAuth()
        .then(() => refreshMe())
        .catch(() => undefined);
      resumeJobs().catch(() => {});
      purgeDeleted()
        .then((gone) => gone.forEach((s) => void deleteLocalAudio(s.audioUri)))
        .catch(() => {});
    })();
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (st) => {
      if (st === 'active') resumeJobs().catch(() => {});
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
    if (fontsLoaded && dbReady) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded, dbReady]);

  if (!fontsLoaded || !dbReady) return null;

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
          <Stack.Screen name="add/index" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.62, 0.9], sheetGrabberVisible: true }} />
          <Stack.Screen name="add/listen" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
          <Stack.Screen name="arranging/[id]" options={{ gestureEnabled: true }} />
          <Stack.Screen name="practice/[id]" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
          <Stack.Screen name="paywall" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="sound-check" options={{ presentation: 'modal' }} />
          <Stack.Screen name="midi" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.7, 0.95], sheetGrabberVisible: true }} />
          <Stack.Screen name="song/[id]/export" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.75, 0.95], sheetGrabberVisible: true }} />
          <Stack.Screen name="song/[id]/report" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.8, 1], sheetGrabberVisible: true }} />
        </Stack>
        <ToastHost />
        <ActionSheetHost />
        <PromptHost />
      </View>
    </ThemeProvider>
  );
}
