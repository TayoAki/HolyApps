import { createWriteStream } from 'node:fs';
import { lookup } from 'node:dns/promises';
import { BlockList, isIP } from 'node:net';
import { Readable, Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import type { ReadableStream as WebReadableStream } from 'node:stream/web';
import { JobError } from '../errors.js';

/**
 * Fetching user-supplied URLs safely: only public http(s) hosts (no localhost, private,
 * link-local or metadata addresses, checked again on every redirect), bounded sizes and time.
 */

const blocked = new BlockList();
for (const [net, prefix] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16],
  ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.0.2.0', 24], ['192.88.99.0', 24], ['192.168.0.0', 16],
  ['198.18.0.0', 15], ['198.51.100.0', 24], ['203.0.113.0', 24], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) blocked.addSubnet(net, prefix, 'ipv4');
for (const [net, prefix] of [
  ['::', 128], ['::1', 128], ['fc00::', 7], ['fe80::', 10], ['ff00::', 8], ['64:ff9b::', 96], ['100::', 64], ['2001:db8::', 32],
] as const) blocked.addSubnet(net, prefix, 'ipv6');

export function isPublicAddress(address: string): boolean {
  const family = isIP(address);
  if (family === 4) return !blocked.check(address, 'ipv4');
  if (family === 6) {
    const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address);
    if (mapped) return !blocked.check(mapped[1]!, 'ipv4');
    return !blocked.check(address, 'ipv6');
  }
  return false;
}

const UNSAFE_HOST = /(^|\.)(localhost|local|internal|localdomain|home\.arpa)$/i;

export class UnsafeUrlError extends Error {}

/** Throws UnsafeUrlError unless the URL is http(s) on a host that resolves only to public addresses. */
export async function assertPublicUrl(url: URL, resolve: typeof lookup = lookup): Promise<void> {
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new UnsafeUrlError('Only http and https links are supported.');
  if (url.username || url.password) throw new UnsafeUrlError('Links with a username or password are not supported.');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (!host || UNSAFE_HOST.test(host)) throw new UnsafeUrlError('That address is not on the public internet.');
  if (isIP(host)) {
    if (!isPublicAddress(host)) throw new UnsafeUrlError('That address is not on the public internet.');
    return;
  }
  let addresses: { address: string }[];
  try {
    addresses = await resolve(host, { all: true, verbatim: true });
  } catch {
    throw new UnsafeUrlError("We couldn't find that website. Check the link and try again.");
  }
  if (!addresses.length || addresses.some((a) => !isPublicAddress(a.address))) {
    throw new UnsafeUrlError('That address is not on the public internet.');
  }
}

export type FetchLike = typeof fetch;

export type SafeFetchOptions = {
  fetch: FetchLike;
  signal?: AbortSignal;
  maxRedirects?: number;
  headers?: Record<string, string>;
  resolve?: typeof lookup;
};

const DEFAULT_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (compatible; KeptImporter/1.0; podcast and audio import)',
  Accept: '*/*',
};

/** GET with manual redirects, re-checking every hop. Returns the final response and URL. */
export async function safeGet(url: URL, opts: SafeFetchOptions): Promise<{ res: Response; url: URL }> {
  let current = url;
  for (let hop = 0; hop <= (opts.maxRedirects ?? 6); hop++) {
    try {
      await assertPublicUrl(current, opts.resolve);
    } catch (err) {
      throw new JobError('fetch_failed', err instanceof Error ? err.message : "We couldn't open that link.", err);
    }
    let res: Response;
    try {
      res = await opts.fetch(current, {
        redirect: 'manual',
        headers: { ...DEFAULT_HEADERS, ...opts.headers },
        ...(opts.signal ? { signal: opts.signal } : {}),
      });
    } catch (err) {
      throw new JobError('fetch_failed', "We couldn't download from that link. Check that it opens in a browser and try again.", err);
    }
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      await res.body?.cancel().catch(() => undefined);
      if (!location) throw new JobError('fetch_failed', 'That link redirected nowhere.');
      current = new URL(location, current);
      continue;
    }
    if (!res.ok) {
      await res.body?.cancel().catch(() => undefined);
      const hint = res.status === 401 || res.status === 403 ? ' It may be private or need a login.' : res.status === 404 ? ' The page was not found.' : '';
      throw new JobError('fetch_failed', `That link returned an error (HTTP ${res.status}).${hint}`);
    }
    return { res, url: current };
  }
  throw new JobError('fetch_failed', 'That link redirected too many times.');
}

export async function readText(res: Response, maxBytes: number): Promise<string> {
  if (!res.body) return '';
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > maxBytes) {
      await reader.cancel().catch(() => undefined);
      throw new JobError('fetch_failed', 'That feed is too large to read.');
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/** Streams a response body to a file, enforcing a byte limit and reporting progress. */
export async function downloadToFile(
  res: Response,
  path: string,
  opts: { maxBytes: number; onProgress?: (fraction: number) => void; signal?: AbortSignal },
): Promise<number> {
  if (!res.body) throw new JobError('fetch_failed', 'That link returned no data.');
  const total = Number(res.headers.get('content-length') ?? NaN);
  const tooBig = () => new JobError('too_long', `That file is larger than ${Math.round(opts.maxBytes / 1024 / 1024)} MB. Try a shorter recording or trim it first.`);
  if (Number.isFinite(total) && total > opts.maxBytes) {
    await res.body.cancel().catch(() => undefined);
    throw tooBig();
  }
  let received = 0;
  let lastReport = 0;
  const counter = new Transform({
    transform(chunk: Buffer, _enc, cb) {
      received += chunk.length;
      if (received > opts.maxBytes) return cb(tooBig());
      if (opts.onProgress && Number.isFinite(total) && total > 0 && Date.now() - lastReport > 500) {
        lastReport = Date.now();
        opts.onProgress(Math.min(1, received / total));
      }
      cb(null, chunk);
    },
  });
  try {
    await pipeline(
      Readable.fromWeb(res.body as unknown as WebReadableStream<Uint8Array>),
      counter,
      createWriteStream(path),
      ...(opts.signal ? [{ signal: opts.signal }] : []),
    );
  } catch (err) {
    if (err instanceof JobError) throw err;
    throw new JobError('fetch_failed', 'The download stopped before it finished. Please try again.', err);
  }
  if (received === 0) throw new JobError('fetch_failed', 'That link returned an empty file.');
  return received;
}
