import { Literata_400Regular } from '@expo-google-fonts/literata/400Regular';
import { Literata_400Regular_Italic } from '@expo-google-fonts/literata/400Regular_Italic';
import { Literata_600SemiBold } from '@expo-google-fonts/literata/600SemiBold';
import { useFonts } from 'expo-font';
import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { AppState, Platform, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { RecordingPill } from '@/src/components/RecordingPill';
import { ActionSheetHost, PromptHost } from '@/src/components/Sheets';
import { getBible } from '@/src/bible/db';
import { getDb } from '@/src/db/client';
import { purgeOldDeleted } from '@/src/db/repo';
import { resumeJobs } from '@/src/services/jobs';
import { configureNotifications, rescheduleReminders } from '@/src/services/notifications';
import { initPurchases } from '@/src/services/purchases';
import { useSettings } from '@/src/store/settings';
import { RecorderProvider, recoverOrphanedRecordings } from '@/src/services/recorder';
import { useTheme } from '@/src/theme';
import { toast, ToastHost } from '@/src/ui';
import { formatDuration } from '@/src/lib/util';

export { ErrorBoundary } from 'expo-router';

SplashScreen.preventAutoHideAsync().catch(() => {});
configureNotifications();

export default function RootLayout() {
  const [fontsLoaded] = useFonts({ Literata_400Regular, Literata_400Regular_Italic, Literata_600SemiBold });
  const [dbReady, setDbReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        await getDb();
        if (Platform.OS === 'web') await useSettings.persist.rehydrate();
        getBible().catch(() => {}); // warm the Bible database in the background
        await initPurchases();
      } finally {
        setDbReady(true);
      }
      const recovered = await recoverOrphanedRecordings().catch(() => []);
      if (recovered.length) {
        toast(`We recovered a ${formatDuration(recovered[0].durationMs)} recording.`, {
          label: 'Open',
          onPress: () => router.push({ pathname: '/note/[id]', params: { id: recovered[0].noteId } }),
        });
      }
      resumeJobs().catch(() => {});
      purgeOldDeleted().catch(() => {});
      rescheduleReminders().catch(() => {});
    })();
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') resumeJobs().catch(() => {});
    });
    const tap = Notifications.addNotificationResponseReceivedListener((r) => {
      const url = (r.notification.request.content.data as { url?: string; jobId?: string } | undefined)?.url;
      if (url) router.push(url as never);
    });
    return () => {
      sub.remove();
      tap.remove();
    };
  }, []);

  useEffect(() => {
    if (fontsLoaded && dbReady) SplashScreen.hideAsync().catch(() => {});
  }, [fontsLoaded, dbReady]);

  if (!fontsLoaded || !dbReady) return null;

  return (
    <SafeAreaProvider>
      <RecorderProvider>
        <RootStack />
      </RecorderProvider>
    </SafeAreaProvider>
  );
}

function RootStack() {
  const { colors, scheme } = useTheme();
  const navTheme = scheme === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider
      value={{
        ...navTheme,
        colors: { ...navTheme.colors, background: colors.bg, card: colors.bg, text: colors.ink, border: colors.line, primary: colors.accent },
      }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      <View style={{ flex: 1, backgroundColor: colors.bg }}>
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="onboarding" options={{ gestureEnabled: false, animation: 'fade' }} />
          <Stack.Screen name="record" options={{ presentation: 'fullScreenModal', gestureEnabled: false }} />
          <Stack.Screen name="add" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.55, 0.9], sheetGrabberVisible: true }} />
          <Stack.Screen name="paywall" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="consent" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.7], sheetGrabberVisible: true }} />
          <Stack.Screen name="mic-permission" options={{ presentation: 'modal' }} />
          <Stack.Screen name="note/[id]/details" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.75, 1], sheetGrabberVisible: true }} />
          <Stack.Screen name="note/[id]/share" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.7, 1], sheetGrabberVisible: true }} />
          <Stack.Screen name="note/[id]/cards" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="note/[id]/quiz" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="review" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="devotional/index" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="memorize" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="bible/scan" options={{ presentation: 'fullScreenModal' }} />
          <Stack.Screen name="bible/card" options={{ presentation: 'modal' }} />
          <Stack.Screen name="verse" options={{ presentation: 'formSheet', sheetAllowedDetents: [0.5, 0.9], sheetGrabberVisible: true }} />
        </Stack>
        <RecordingPill />
        <ToastHost />
        <ActionSheetHost />
        <PromptHost />
      </View>
    </ThemeProvider>
  );
}
