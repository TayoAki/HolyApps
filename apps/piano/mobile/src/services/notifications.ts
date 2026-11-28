import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { getSettings } from '@/src/store/settings';

export function configureNotifications() {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
}

export async function ensureNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    const cur = await Notifications.getPermissionsAsync();
    if (cur.granted) return true;
    const r = await Notifications.requestPermissionsAsync();
    return r.granted;
  } catch {
    return false;
  }
}

/** ACT-05: "Remind me before my trial ends" → a local notification on day 5 of 7. */
export async function scheduleTrialReminder(trialDays: number) {
  if (Platform.OS === 'web' || !(await ensureNotificationPermission())) return;
  await Notifications.scheduleNotificationAsync({
    identifier: 'trial-reminder',
    content: { title: 'Your Keyleaf trial ends in 2 days', body: 'Keep Plus, or cancel in Settings before then. Songs you made stay yours.' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: Math.max(60, (trialDays - 2) * 86_400) },
  });
}

/** PROG-03: weekly practice reminders that name the song and the next bars. */
export async function rescheduleReminders(next?: { title: string; bars: string; songId: string }) {
  if (Platform.OS === 'web') return;
  const { reminder } = getSettings();
  const existing = await Notifications.getAllScheduledNotificationsAsync().catch(() => []);
  for (const n of existing) if (n.identifier.startsWith('practice-')) await Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => undefined);
  if (!reminder.enabled) return;
  if (!(await ensureNotificationPermission())) return;
  for (const weekday of reminder.weekdays) {
    await Notifications.scheduleNotificationAsync({
      identifier: `practice-${weekday}`,
      content: {
        title: next ? `${next.bars} of ${next.title} are waiting` : 'Time to play?',
        body: next ? '10 minutes?' : 'Ten minutes at the piano counts toward your week.',
        data: next ? { url: `/practice/${encodeURIComponent(next.songId)}` } : {},
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday, hour: reminder.hour, minute: reminder.minute },
    });
  }
}
