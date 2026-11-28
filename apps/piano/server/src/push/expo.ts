import { errInfo, type Logger } from '../log.js';

export const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';

export type JobPushOutcome = 'done' | 'failed';

const TOKEN_RE = /^Expo(?:nent)?PushToken\[[^\]\s]{1,256}\]$/;

export function isExpoPushToken(token: string): boolean {
  return TOKEN_RE.test(token.trim());
}

export function jobPushMessage(outcome: JobPushOutcome, noteTitle?: string): { title: string; body: string } {
  const name = noteTitle?.trim();
  if (outcome === 'done') return { title: 'Your song is ready', body: name ? `"${name}" is ready at your level. Play the first line?` : 'Your sheet music is ready.' };
  return { title: "We couldn't arrange your song", body: "Open Keyleaf to try another part. This didn't use your free song." };
}

/**
 * Sends one push through the Expo Push API when a job finishes. Never throws: a push
 * failure must not affect the job. Logs never include the token or the message text.
 */
export async function sendJobPush(opts: {
  token: string;
  jobId: string;
  outcome: JobPushOutcome;
  noteTitle?: string;
  accessToken?: string;
  log: Logger;
  fetch?: typeof fetch;
  timeoutMs?: number;
}): Promise<boolean> {
  const { log, jobId } = opts;
  try {
    if (!isExpoPushToken(opts.token)) {
      log.warn('push.invalid_token', { jobId });
      return false;
    }
    const { title, body } = jobPushMessage(opts.outcome, opts.noteTitle);
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
    if (opts.accessToken) headers.Authorization = `Bearer ${opts.accessToken}`;
    const res = await (opts.fetch ?? fetch)(EXPO_PUSH_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify({ to: opts.token.trim(), title, body, data: { songId: jobId, url: `/song/${jobId}` } }),
      signal: AbortSignal.timeout(opts.timeoutMs ?? 10_000),
    });
    if (!res.ok) {
      log.warn('push.http_error', { jobId, status: res.status });
      return false;
    }
    const json = (await res.json().catch(() => null)) as { data?: unknown } | null;
    const ticket = (Array.isArray(json?.data) ? json?.data[0] : json?.data) as { status?: string; details?: { error?: string } } | undefined;
    if (ticket?.status !== 'ok') {
      log.warn('push.rejected', { jobId, reason: ticket?.details?.error ?? 'unknown' });
      return false;
    }
    log.info('push.sent', { jobId, outcome: opts.outcome });
    return true;
  } catch (err) {
    log.warn('push.failed', { jobId, ...errInfo(err) });
    return false;
  }
}
