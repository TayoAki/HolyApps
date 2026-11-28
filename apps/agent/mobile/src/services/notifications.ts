import Constants from 'expo-constants';
import * as Notifications from 'expo-notifications';
import { Linking, Platform } from 'react-native';

import { api } from '@/src/api/client';

/**
 * Task notifications (ACT-05, RUN-04, RUN-05, RUN-06). The server sends Expo pushes; the app
 * registers its token, and two categories so a question or approval can be answered from the
 * lock screen: "question" (A, B, C) and "approval" (Approve needs Face ID, Deny).
 */
export const CATEGORY = { question: 'question', approval: 'approval' } as const;

export function configureNotifications() {
  if (Platform.OS === 'web') return;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    Notifications.setNotificationChannelAsync('tasks', { name: 'Tasks', importance: Notifications.AndroidImportance.HIGH }).catch(() => {});
  }
  Notifications.setNotificationCategoryAsync(CATEGORY.question, [
    { identifier: 'opt0', buttonTitle: 'A', options: { opensAppToForeground: false } },
    { identifier: 'opt1', buttonTitle: 'B', options: { opensAppToForeground: false } },
    { identifier: 'opt2', buttonTitle: 'C', options: { opensAppToForeground: false } },
  ]).catch(() => {});
  Notifications.setNotificationCategoryAsync(CATEGORY.approval, [
    { identifier: 'approve', buttonTitle: 'Approve', options: { opensAppToForeground: false, isAuthenticationRequired: true } },
    { identifier: 'deny', buttonTitle: 'Deny', options: { opensAppToForeground: false, isDestructive: true } },
  ]).catch(() => {});
}

export type PushData = { url?: string; taskId?: string; kind?: string; questionId?: string; approvalId?: string; options?: string[] };

export type PushAction =
  | { type: 'answer'; taskId: string; questionId: string; answer: string }
  | { type: 'approve'; taskId: string; approvalId: string; decision: 'approve' | 'deny' }
  | { type: 'open'; url: string }
  | { type: 'none' };

/** What a tap on a notification (or one of its buttons) should do. Pure, unit-tested. */
export function actionFor(data: PushData | undefined, actionId: string): PushAction {
  if (!data) return { type: 'none' };
  const m = /^opt([0-2])$/.exec(actionId);
  if (m && data.taskId && data.questionId) {
    const answer = data.options?.[Number(m[1])];
    if (answer) return { type: 'answer', taskId: data.taskId, questionId: data.questionId, answer };
  }
  if ((actionId === 'approve' || actionId === 'deny') && data.taskId && data.approvalId) return { type: 'approve', taskId: data.taskId, approvalId: data.approvalId, decision: actionId };
  if (data.url) return { type: 'open', url: data.url };
  if (data.taskId) return { type: 'open', url: `/task/${data.taskId}` };
  return { type: 'none' };
}

export async function performAction(a: PushAction, open: (url: string) => void) {
  switch (a.type) {
    case 'answer':
      await api.answer(a.taskId, { questionId: a.questionId, answer: a.answer }).catch(() => {});
      return;
    case 'approve':
      await api.approve(a.taskId, { approvalId: a.approvalId, decision: a.decision }).catch(() => {});
      return;
    case 'open':
      open(a.url);
      return;
  }
}

export async function notificationPermission(): Promise<'granted' | 'denied' | 'undetermined' | 'unsupported'> {
  if (Platform.OS === 'web') return 'unsupported';
  const s = await Notifications.getPermissionsAsync();
  if (s.granted) return 'granted';
  return s.canAskAgain ? 'undetermined' : 'denied';
}

/** Asks for banners on the lock screen (not provisional), then registers the push token. */
export async function requestAndRegister(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  const s = await Notifications.requestPermissionsAsync({ ios: { allowAlert: true, allowBadge: true, allowSound: true } });
  if (!s.granted) return false;
  await registerPushToken();
  return true;
}

export async function registerPushToken(): Promise<void> {
  if (Platform.OS === 'web') return;
  try {
    if ((await notificationPermission()) !== 'granted') return;
    const projectId = (Constants.expoConfig?.extra as { eas?: { projectId?: string } } | undefined)?.eas?.projectId ?? Constants.easConfig?.projectId;
    if (!projectId) return; // needs `eas init`; the app still polls while open
    const token = (await Notifications.getExpoPushTokenAsync({ projectId })).data;
    await api.registerPush({ expoPushToken: token, platform: Platform.OS === 'ios' ? 'ios' : 'android' });
  } catch {
    /* push is best effort */
  }
}

export function openSystemSettings() {
  Linking.openSettings().catch(() => {});
}
