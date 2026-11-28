import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { config } from '@/src/config';
import { tr } from '@/src/i18n';
import { getSettings } from '@/src/store/settings';
import { firstFive } from '@/src/content/catalogue';

/** ACT-09 and the trial reminder (ACT-07). Local schedules only; no push server. */
const IDS = { trial: 'pausa.trial', upcoming: 'pausa.upcoming' } as const;
const dailyId = (weekday: number) => `pausa.daily.${weekday}`;

export function configureNotifications() {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: false, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync('reminders', { name: 'Reminders', importance: Notifications.AndroidImportance.DEFAULT }).catch(() => {});
  }
}

export async function notificationPermission(): Promise<'granted' | 'denied' | 'undetermined'> {
  if (Platform.OS === 'web') return 'denied';
  const s = await Notifications.getPermissionsAsync();
  if (s.granted) return 'granted';
  return s.canAskAgain ? 'undetermined' : 'denied';
}

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const s = await Notifications.requestPermissionsAsync();
  return s.granted;
}

/** Reminder copy rotates through the user's situations, in their language (ACT-09). */
export function reminderBody(i: number): string {
  const s = getSettings();
  const five = firstFive(s.uiLanguage, s.situations, s.level);
  const sc = five[i % Math.max(1, five.length)];
  const name = sc ? sc.titleNative || sc.title : tr('area.health');
  return tr('rem.notifBody', { n: s.dailyMinutes, situation: name.charAt(0).toLowerCase() + name.slice(1) });
}

export async function rescheduleReminders() {
  if ((await notificationPermission()) !== 'granted') return;
  const s = getSettings();
  for (let d = 1; d <= 7; d++) await Notifications.cancelScheduledNotificationAsync(dailyId(d)).catch(() => {});
  const channelId = Platform.OS === 'android' ? 'reminders' : undefined;
  if (s.reminder.enabled) {
    let i = 0;
    for (const weekday of s.reminder.days) {
      await Notifications.scheduleNotificationAsync({
        identifier: dailyId(weekday),
        content: { title: tr('rem.notifTitle'), body: reminderBody(i++), data: { url: '/' } },
        trigger: { type: Notifications.SchedulableTriggerInputTypes.WEEKLY, weekday, hour: s.reminder.hour, minute: s.reminder.minute, channelId },
      });
    }
  }
}

/** 24 hours before the trial ends, in the user's language (ACT-07, Learna's "I was not notified"). */
export async function scheduleTrialReminder(trialStart = Date.now()) {
  if (!getSettings().trialRemind || (await notificationPermission()) !== 'granted') return;
  const when = new Date(trialStart + (config.trialDays - 1) * 86_400_000);
  if (when.getTime() <= Date.now()) return;
  await Notifications.cancelScheduledNotificationAsync(IDS.trial).catch(() => {});
  await Notifications.scheduleNotificationAsync({
    identifier: IDS.trial,
    content: { title: tr('rem.trialTitle'), body: tr('rem.trialBody'), data: { url: '/settings/subscription' } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when },
  });
}

export async function cancelTrialReminder() {
  if (Platform.OS === 'web') return;
  await Notifications.cancelScheduledNotificationAsync(IDS.trial).catch(() => {});
}

/** SCEN-03: the evening before a prepared situation's date, at 7:30 pm. */
export async function scheduleUpcoming(title: string, dateIso: string, scenarioId: string) {
  if ((await notificationPermission()) !== 'granted') return;
  const [y, m, d] = dateIso.split('-').map(Number);
  const when = new Date(y!, (m ?? 1) - 1, (d ?? 1) - 1, 19, 30);
  if (when.getTime() <= Date.now()) return;
  await Notifications.scheduleNotificationAsync({
    identifier: `${IDS.upcoming}.${scenarioId}`,
    content: { title: tr('rem.notifTitle'), body: tr('rem.upcomingBody', { what: title }), data: { url: `/scenario/${scenarioId}` } },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: when },
  });
}
