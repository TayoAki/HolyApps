import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { config } from '@/src/config';
import { getSettings } from '@/src/store/settings';

const IDS = {
  sunday: 'kept.sunday',
  daily: 'kept.daily',
  midweek: 'kept.midweek',
  trial: 'kept.trial',
} as const;

export function configureNotifications() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync('reminders', {
      name: 'Reminders',
      importance: Notifications.AndroidImportance.DEFAULT,
    }).catch(() => {});
  }
}

export async function notificationPermission(): Promise<'granted' | 'denied' | 'undetermined'> {
  const s = await Notifications.getPermissionsAsync();
  if (s.granted) return 'granted';
  return s.canAskAgain ? 'undetermined' : 'denied';
}

export async function requestNotificationPermission(): Promise<boolean> {
  const s = await Notifications.requestPermissionsAsync();
  return s.granted;
}

function minusMinutes(day: number, hour: number, minute: number, before: number) {
  let total = hour * 60 + minute - before;
  let d = day;
  if (total < 0) {
    total += 24 * 60;
    d = d === 1 ? 7 : d - 1;
  }
  return { weekday: d, hour: Math.floor(total / 60), minute: total % 60 };
}

/** Cancels and re-creates every scheduled reminder from current settings. Safe to call often. */
export async function rescheduleReminders() {
  if ((await notificationPermission()) !== 'granted') return;
  const s = getSettings();
  for (const id of [IDS.sunday, IDS.daily, IDS.midweek]) {
    await Notifications.cancelScheduledNotificationAsync(id).catch(() => {});
  }
  const channelId = Platform.OS === 'android' ? 'reminders' : undefined;
  if (s.reminders.sunday) {
    const t = minusMinutes(s.serviceDay, s.serviceHour, s.serviceMinute, s.remindMinutesBefore);
    await Notifications.scheduleNotificationAsync({
      identifier: IDS.sunday,
      content: { title: "Ready to capture today's sermon?", body: 'Open Kept and tap Record before the message begins.', data: { url: '/record' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: t.weekday, hour: t.hour, minute: t.minute, channelId },
    });
  }
  if (s.reminders.daily || s.reminders.cards) {
    await Notifications.scheduleNotificationAsync({
      identifier: IDS.daily,
      content: {
        title: 'Your daily step is ready',
        body: s.reminders.cards ? "Today's verse, a short teaching, and your review cards. About 3 minutes." : 'A verse, a short teaching and a prayer. About 3 minutes.',
        data: { url: '/' },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DAILY, hour: s.dailyHour, minute: s.dailyMinute, channelId },
    });
  }
  if (s.reminders.midweek) {
    await Notifications.scheduleNotificationAsync({
      identifier: IDS.midweek,
      content: { title: 'Midweek recap', body: "Take two minutes with Sunday's big idea.", data: { url: '/' } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday: s.reminders.midweekDay, hour: 19, minute: 0, channelId },
    });
  }
}

/** Day-2 reminder that the weekly plan's free trial ends tomorrow (ACT-07). */
export async function scheduleTrialReminder(trialStart = Date.now()) {
  if ((await notificationPermission()) !== 'granted') return;
  const when = new Date(trialStart + (config.trialDays - 1) * 86_400_000);
  if (when.getTime() <= Date.now()) return;
  await Notifications.cancelScheduledNotificationAsync(IDS.trial).catch(() => {});
  await Notifications.scheduleNotificationAsync({
    identifier: IDS.trial,
    content: { title: 'Your free trial ends tomorrow', body: 'Nothing to do if you want to keep going. You can cancel anytime in Settings.' },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when },
  });
}

export async function notifyNow(title: string, body: string, data?: Record<string, string>) {
  if ((await notificationPermission()) !== 'granted') return;
  await Notifications.scheduleNotificationAsync({ content: { title, body, data }, trigger: null });
}

/** Expo push token for "notes ready" pushes. Needs an EAS project id; returns null without one. */
export async function getPushToken(): Promise<string | null> {
  try {
    const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId || (await notificationPermission()) !== 'granted') return null;
    const token = await Notifications.getExpoPushTokenAsync({ projectId });
    return token.data;
  } catch {
    return null;
  }
}
