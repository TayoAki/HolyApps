import { errInfo, type Logger } from '../log.js';

export const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

const TOKEN_RE = /^Expo(?:nent)?PushToken\[[^\]\s]{1,256}\]$/;

export function isExpoPushToken(token: string): boolean {
  return TOKEN_RE.test(token.trim());
}

export type PushMessage = { title: string; body: string; data: Record<string, string>; imageUrl?: string };

/** GEN-02: the push carries the result: title, the start of the prompt, and a deep link. */
export function renderPush(outcome: 'ready' | 'failed', o: { renderId: string; prompt: string; seconds: number; posterUrl?: string }): PushMessage {
  const p = o.prompt.replace(/\s+/g, ' ').trim();
  const snippet = p.length > 40 ? `${p.slice(0, 39)}…` : p;
  if (outcome === 'ready') {
    return { title: 'Your clip is ready', body: snippet, data: { url: `/render/${o.renderId}`, renderId: o.renderId }, ...(o.posterUrl ? { imageUrl: o.posterUrl } : {}) };
  }
  return {
    title: "We couldn't make your clip",
    body: o.seconds > 0 ? `${o.seconds} seconds returned. Tap to try again.` : 'Tap to try again. Nothing was charged.',
    data: { url: `/render/${o.renderId}`, renderId: o.renderId },
  };
}

export type PushSender = (token: string, msg: PushMessage) => Promise<boolean>;

/**
 * Sends one push through the Expo Push API. Never throws: a push failure must not affect the
 * render. Logs never include the token or the message text.
 */
export function expoPushSender(opts: { accessToken?: string; log: Logger; fetch?: typeof fetch }): PushSender {
  return async (token, msg) => {
    try {
      if (!isExpoPushToken(token)) return false;
      const headers: Record<string, string> = { 'Content-Type': 'application/json', Accept: 'application/json' };
      if (opts.accessToken) headers.Authorization = `Bearer ${opts.accessToken}`;
      const res = await (opts.fetch ?? fetch)(EXPO_PUSH_URL, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          to: token.trim(),
          title: msg.title,
          body: msg.body,
          data: msg.data,
          sound: 'default',
          ...(msg.imageUrl ? { richContent: { image: msg.imageUrl }, mutableContent: true } : {}),
        }),
        signal: AbortSignal.timeout(10_000),
      });
      if (!res.ok) {
        opts.log.warn('push.http_error', { status: res.status });
        return false;
      }
      const json = (await res.json().catch(() => null)) as { data?: unknown } | null;
      const ticket = (Array.isArray(json?.data) ? json?.data[0] : json?.data) as { status?: string } | undefined;
      return ticket?.status === 'ok';
    } catch (err) {
      opts.log.warn('push.failed', errInfo(err));
      return false;
    }
  };
}
