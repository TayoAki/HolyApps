import type { Store } from '../db/store.js';
import { errInfo, type Logger } from '../log.js';

export const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

const TOKEN_RE = /^Expo(?:nent)?PushToken\[[^\]\s]{1,256}\]$/;

export function isExpoPushToken(token: string): boolean {
  return TOKEN_RE.test(token.trim());
}

export type PushMessage = {
  title: string;
  body: string;
  /** `url` is an app route the notification opens; `taskId` threads notifications per task. */
  data: { url: string; taskId?: string; kind: 'done' | 'failed' | 'question' | 'approval' | 'schedule'; questionId?: string; approvalId?: string; options?: string[] };
  /** Registered on the device: "question" (A/B/C + Open) and "approval" (Approve needs Face ID, Deny). */
  categoryId?: 'question' | 'approval';
};

/**
 * Task pushes through the Expo push service (RUN-04). Never throws: a push failure must not
 * affect the task. Logs never include tokens or message text. Tokens Expo reports as
 * DeviceNotRegistered are removed.
 */
export class PushService {
  readonly sent: { userId: string; message: PushMessage }[] = [];

  constructor(
    private readonly deps: { store: Store; log: Logger; accessToken?: string | undefined; fetch?: typeof fetch; record?: boolean },
  ) {}

  async send(userId: string, message: PushMessage): Promise<number> {
    const { store, log } = this.deps;
    if (this.deps.record) this.sent.push({ userId, message });
    const tokens = store.pushTokens(userId).filter((t) => isExpoPushToken(t.expo_token));
    if (!tokens.length) return 0;
    const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
    if (this.deps.accessToken) headers.Authorization = `Bearer ${this.deps.accessToken}`;
    const payload = tokens.map((t) => ({
      to: t.expo_token,
      title: message.title,
      body: message.body,
      data: message.data,
      sound: 'default',
      priority: 'high',
      ...(message.categoryId ? { categoryId: message.categoryId } : {}),
      ...(message.data.taskId ? { threadId: message.data.taskId } : {}),
      ...(t.platform === 'android' ? { channelId: 'tasks' } : {}),
    }));
    try {
      const res = await (this.deps.fetch ?? fetch)(EXPO_PUSH_URL, { method: 'POST', headers, body: JSON.stringify(payload), signal: AbortSignal.timeout(10_000) });
      if (!res.ok) {
        log.warn('push.http_error', { status: res.status, kind: message.data.kind });
        return 0;
      }
      const json = (await res.json().catch(() => null)) as { data?: { status?: string; details?: { error?: string } }[] } | null;
      let ok = 0;
      (json?.data ?? []).forEach((ticket, i) => {
        if (ticket?.status === 'ok') ok++;
        else if (ticket?.details?.error === 'DeviceNotRegistered' && tokens[i]) store.deletePushToken(tokens[i]!.expo_token);
      });
      log.info('push.sent', { kind: message.data.kind, ok, tokens: tokens.length });
      return ok;
    } catch (err) {
      log.warn('push.failed', { kind: message.data.kind, ...errInfo(err) });
      return 0;
    }
  }
}
