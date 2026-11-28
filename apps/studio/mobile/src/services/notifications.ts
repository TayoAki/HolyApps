import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { api } from '@/src/api/client';

/** ACT-06 and GEN-02: one push when a render finishes. Web shows an "in the app" note instead. */

export const pushSupported = () => Platform.OS !== 'web';

export function configureNotifications() {
  if (!pushSupported()) return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

export async function enablePush(): Promise<'granted' | 'denied' | 'unsupported'> {
  if (!pushSupported()) return 'unsupported';
  const current = await Notifications.getPermissionsAsync();
  const status = current.granted ? current : await Notifications.requestPermissionsAsync();
  if (!status.granted) return 'denied';
  try {
    const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId;
    // Needs an EAS project id (run `eas init`); without it the app still reconciles renders on launch.
    const token = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
    await api.registerDevice(token.data);
  } catch {
    // no push token: the Library tab badge and the in-app toast still tell the user
  }
  return 'granted';
}
