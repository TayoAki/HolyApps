import { describe, expect, it, vi } from 'vitest';
import { EXPO_PUSH_URL, isExpoPushToken, jobPushMessage, sendJobPush } from '../src/push/expo.js';
import { createLogger } from '../src/log.js';

const TOKEN = 'ExponentPushToken[xxxxxxxxxxxxxxxxxxxxxx]';

function capture() {
  const lines: string[] = [];
  return { log: createLogger('debug', (l) => lines.push(l)), lines };
}

const okFetch = () =>
  vi.fn<typeof fetch>(async () => new Response(JSON.stringify({ data: { status: 'ok', id: 'ticket-1' } }), { status: 200 }));

describe('Expo push for finished jobs', () => {
  it('sends the "ready" message with the job id', async () => {
    const fetchMock = okFetch();
    const { log } = capture();
    const ok = await sendJobPush({ token: TOKEN, jobId: 'job-1', outcome: 'done', noteTitle: 'Grace That Holds', log, fetch: fetchMock });
    expect(ok).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0]!;
    expect(url).toBe(EXPO_PUSH_URL);
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({
      to: TOKEN,
      title: 'Your notes are ready',
      body: '"Grace That Holds" is ready to review.',
      data: { jobId: 'job-1' },
    });
    expect((init?.headers as Record<string, string>).Authorization).toBeUndefined();
  });

  it('sends the failure message and the access token when configured', async () => {
    const fetchMock = okFetch();
    const { log } = capture();
    await sendJobPush({ token: TOKEN, jobId: 'job-2', outcome: 'failed', accessToken: 'expo-secret', log, fetch: fetchMock });
    const init = fetchMock.mock.calls[0]![1]!;
    expect(JSON.parse(String(init.body))).toMatchObject({
      title: "We couldn't finish your notes",
      body: 'Open the app to try again. Your recording is safe.',
      data: { jobId: 'job-2' },
    });
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer expo-secret');
  });

  it('never throws and never logs the token when the push fails', async () => {
    const { log, lines } = capture();
    const network = vi.fn<typeof fetch>(async () => {
      throw new TypeError('fetch failed');
    });
    await expect(sendJobPush({ token: TOKEN, jobId: 'j', outcome: 'done', log, fetch: network })).resolves.toBe(false);

    const rejected = vi.fn<typeof fetch>(
      async () => new Response(JSON.stringify({ data: { status: 'error', message: `"${TOKEN}" is not registered`, details: { error: 'DeviceNotRegistered' } } }), { status: 200 }),
    );
    await expect(sendJobPush({ token: TOKEN, jobId: 'j', outcome: 'done', log, fetch: rejected })).resolves.toBe(false);

    const http500 = vi.fn<typeof fetch>(async () => new Response('oops', { status: 500 }));
    await expect(sendJobPush({ token: TOKEN, jobId: 'j', outcome: 'done', log, fetch: http500 })).resolves.toBe(false);

    expect(lines.join('\n')).not.toContain('ExponentPushToken');
    expect(lines.join('\n')).toContain('DeviceNotRegistered');
  });

  it('skips invalid tokens without calling Expo', async () => {
    const fetchMock = okFetch();
    const { log } = capture();
    expect(await sendJobPush({ token: 'not-a-token', jobId: 'j', outcome: 'done', log, fetch: fetchMock })).toBe(false);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('recognises Expo token formats and has a fallback body', () => {
    expect(isExpoPushToken(TOKEN)).toBe(true);
    expect(isExpoPushToken('ExpoPushToken[abc123]')).toBe(true);
    expect(isExpoPushToken('ExponentPushToken[]')).toBe(false);
    expect(jobPushMessage('done').body).toBe('Your sermon notes are ready to review.');
  });
});
