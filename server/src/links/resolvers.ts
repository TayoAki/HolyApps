import { spawn } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { JobError } from '../errors.js';
import type { Logger } from '../log.js';
import { looksLikeFeed, parseFeedEpisodes } from './feed.js';
import { downloadToFile, readText, safeGet, type FetchLike } from './safeFetch.js';

export type FetchedMedia = { path: string; sourceUrl: string; title?: string };

export type ResolveContext = {
  /** Job temp directory; the media is written inside it. */
  dir: string;
  maxBytes: number;
  maxDurationSec: number;
  signal?: AbortSignal;
  onProgress?: (fraction: number) => void;
  fetch: FetchLike;
  log: Logger;
};

/**
 * Turns a pasted link into a local media file. Resolvers are tried in order; the first whose
 * `matches` returns true handles the link. Add new sources (a church platform, a sermon
 * archive) by adding a resolver.
 */
export interface LinkResolver {
  readonly name: string;
  matches(url: URL): boolean;
  /** Fast, offline rejection for links we know we cannot import. Throws JobError. */
  precheck?(url: URL): void;
  fetchMedia(url: URL, ctx: ResolveContext): Promise<FetchedMedia>;
}

const unsupported = (message: string) => new JobError('unsupported_link', message);

const SUGGESTION = "Paste your church's podcast or RSS feed link, or a direct audio link (MP3/M4A), or upload the audio file instead.";

// ---------------------------------------------------------------------------------------
// Direct media and podcast feeds

const MEDIA_EXT = /\.(mp3|m4a|mp4|aac|wav|ogg|oga|opus|webm|mov|m4v)$/i;

function mediaKind(res: Response, url: URL): 'media' | 'feed' | 'html' | 'unknown' {
  const type = (res.headers.get('content-type') ?? '').split(';')[0]!.trim().toLowerCase();
  if (type.startsWith('audio/') || type.startsWith('video/') || type === 'application/ogg') return 'media';
  if (/(rss|atom)\+xml|^application\/xml$|^text\/xml$/.test(type)) return 'feed';
  if ((type === '' || type === 'application/octet-stream' || type === 'binary/octet-stream') && MEDIA_EXT.test(url.pathname)) return 'media';
  if (type === 'text/html' || type === 'application/xhtml+xml') return 'html';
  return 'unknown';
}

function extensionFor(url: URL): string {
  const m = MEDIA_EXT.exec(url.pathname);
  return m ? `.${m[1]!.toLowerCase()}` : '';
}

async function downloadMedia(res: Response, url: URL, ctx: ResolveContext, title?: string): Promise<FetchedMedia> {
  const path = join(ctx.dir, `source${extensionFor(url)}`);
  await downloadToFile(res, path, {
    maxBytes: ctx.maxBytes,
    ...(ctx.onProgress ? { onProgress: ctx.onProgress } : {}),
    ...(ctx.signal ? { signal: ctx.signal } : {}),
  });
  return { path, sourceUrl: url.toString(), ...(title ? { title } : {}) };
}

export class HttpMediaResolver implements LinkResolver {
  readonly name = 'http';
  matches(): boolean {
    return true;
  }

  async fetchMedia(url: URL, ctx: ResolveContext): Promise<FetchedMedia> {
    const { res, url: finalUrl } = await safeGet(url, { fetch: ctx.fetch, ...(ctx.signal ? { signal: ctx.signal } : {}) });
    const kind = mediaKind(res, finalUrl);
    if (kind === 'media') return downloadMedia(res, finalUrl, ctx);
    if (kind === 'html' && !/rss|feed|\.xml$/i.test(finalUrl.pathname)) {
      await res.body?.cancel().catch(() => undefined);
      throw unsupported(`That link opens a web page, not an audio file. ${SUGGESTION}`);
    }
    // A feed, or something that might be one.
    const body = await readText(res, 15 * 1024 * 1024);
    if (!looksLikeFeed(body)) throw unsupported(`We couldn't find audio at that link. ${SUGGESTION}`);
    return this.fromFeedXml(body, finalUrl, ctx);
  }

  async fromFeedXml(xml: string, feedUrl: URL, ctx: ResolveContext): Promise<FetchedMedia> {
    const newest = parseFeedEpisodes(xml)[0];
    if (!newest) throw unsupported('That podcast feed has no audio episodes.');
    ctx.log.info('link.feed_episode', { host: feedUrl.hostname });
    return this.fetchEpisode(new URL(newest.url, feedUrl), ctx, newest.title);
  }

  async fetchEpisode(url: URL, ctx: ResolveContext, title?: string): Promise<FetchedMedia> {
    const { res, url: finalUrl } = await safeGet(url, { fetch: ctx.fetch, ...(ctx.signal ? { signal: ctx.signal } : {}) });
    if (mediaKind(res, finalUrl) !== 'media') {
      await res.body?.cancel().catch(() => undefined);
      throw unsupported("That episode's audio link doesn't lead to an audio file.");
    }
    return downloadMedia(res, finalUrl, ctx, title);
  }
}

// ---------------------------------------------------------------------------------------
// Apple Podcasts: the public iTunes lookup API gives each episode's audio URL.

type ItunesResult = { wrapperType?: string; kind?: string; trackId?: number; episodeUrl?: string; trackName?: string; releaseDate?: string; feedUrl?: string };

export class ApplePodcastsResolver implements LinkResolver {
  readonly name = 'apple_podcasts';
  constructor(private readonly http: HttpMediaResolver) {}

  matches(url: URL): boolean {
    return url.hostname === 'podcasts.apple.com' || url.hostname === 'itunes.apple.com';
  }

  async fetchMedia(url: URL, ctx: ResolveContext): Promise<FetchedMedia> {
    const showId = /\/id(\d+)/.exec(url.pathname)?.[1];
    const episodeId = url.searchParams.get('i');
    if (!showId) throw unsupported(`That Apple Podcasts link doesn't point to a show or episode. ${SUGGESTION}`);
    const lookup = new URL('https://itunes.apple.com/lookup');
    lookup.searchParams.set('id', showId);
    lookup.searchParams.set('entity', 'podcastEpisode');
    lookup.searchParams.set('limit', '200');
    const { res } = await safeGet(lookup, { fetch: ctx.fetch, ...(ctx.signal ? { signal: ctx.signal } : {}) });
    let data: { results?: ItunesResult[] };
    try {
      data = JSON.parse(await readText(res, 5 * 1024 * 1024)) as typeof data;
    } catch {
      throw new JobError('fetch_failed', "Apple Podcasts didn't answer as expected. Please try again.");
    }
    const results = data.results ?? [];
    const episodes = results.filter((r) => r.wrapperType === 'podcastEpisode' && r.episodeUrl);
    const episode = episodeId
      ? episodes.find((e) => String(e.trackId) === episodeId)
      : [...episodes].sort((a, b) => Date.parse(b.releaseDate ?? '') - Date.parse(a.releaseDate ?? ''))[0];
    if (episode?.episodeUrl) return this.http.fetchEpisode(new URL(episode.episodeUrl), ctx, episode.trackName);
    const feedUrl = results.find((r) => r.feedUrl)?.feedUrl;
    if (!episodeId && feedUrl) return this.http.fetchMedia(new URL(feedUrl), ctx);
    throw unsupported(`We couldn't find that episode's audio on Apple Podcasts. ${SUGGESTION}`);
  }
}

// ---------------------------------------------------------------------------------------
// YouTube: off by default (downloading conflicts with YouTube's Terms of Service).

const YOUTUBE_HOSTS = new Set(['youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtu.be', 'youtube-nocookie.com', 'www.youtube-nocookie.com']);

export const YOUTUBE_MESSAGE =
  "YouTube links can't be imported. If your church shares its sermons as a podcast, paste the podcast or RSS feed link, or upload the sermon audio file instead.";

export class YouTubeResolver implements LinkResolver {
  readonly name = 'youtube';
  private available: Promise<boolean> | null = null;

  constructor(
    private readonly enabled: boolean,
    private readonly ytDlpPath: string,
    private readonly timeoutMs: number,
  ) {}

  matches(url: URL): boolean {
    return YOUTUBE_HOSTS.has(url.hostname.toLowerCase());
  }

  precheck(): void {
    if (!this.enabled) throw unsupported(YOUTUBE_MESSAGE);
  }

  private isAvailable(): Promise<boolean> {
    this.available ??= new Promise((resolve) => {
      const child = spawn(this.ytDlpPath, ['--version'], { stdio: 'ignore' });
      child.on('error', () => resolve(false));
      child.on('close', (code) => resolve(code === 0));
    });
    return this.available;
  }

  async fetchMedia(url: URL, ctx: ResolveContext): Promise<FetchedMedia> {
    this.precheck();
    if (!(await this.isAvailable())) throw unsupported(`YouTube import is not available on this server. ${SUGGESTION}`);
    const maxMb = Math.floor(ctx.maxBytes / 1024 / 1024);
    const args = [
      '--no-playlist', '--no-progress', '--no-warnings', '--quiet',
      '-f', 'bestaudio/best',
      '--max-filesize', `${maxMb}M`,
      '--match-filter', `!is_live & duration < ${Math.ceil(ctx.maxDurationSec)}`,
      '-o', join(ctx.dir, 'source.%(ext)s'),
      '--', url.toString(),
    ];
    await new Promise<void>((resolve, reject) => {
      const child = spawn(this.ytDlpPath, args, { stdio: ['ignore', 'ignore', 'pipe'] });
      let stderr = '';
      child.stderr.on('data', (d: Buffer) => {
        stderr = (stderr + d.toString()).slice(-2000);
      });
      const timer = setTimeout(() => child.kill('SIGKILL'), this.timeoutMs);
      ctx.signal?.addEventListener('abort', () => child.kill('SIGKILL'), { once: true });
      child.on('error', (err) => {
        clearTimeout(timer);
        reject(new JobError('fetch_failed', "We couldn't download that video.", err));
      });
      child.on('close', (code) => {
        clearTimeout(timer);
        if (code === 0) resolve();
        else reject(new JobError('fetch_failed', /private|members|sign in/i.test(stderr) ? 'That video is private or needs a login.' : "We couldn't download that video.", new Error(stderr)));
      });
    });
    const file = (await readdir(ctx.dir)).find((f) => f.startsWith('source.'));
    if (!file) throw new JobError('fetch_failed', 'That video is live, too long or too large to import.');
    return { path: join(ctx.dir, file), sourceUrl: url.toString() };
  }
}

// ---------------------------------------------------------------------------------------
// Platforms whose audio we cannot import.

const BLOCKED_PLATFORMS: { hosts: RegExp; message: string }[] = [
  { hosts: /(^|\.)spotify\.com$/i, message: `Spotify episodes can't be imported. ${SUGGESTION}` },
  { hosts: /(^|\.)(facebook\.com|fb\.watch|instagram\.com)$/i, message: `Facebook and Instagram videos can't be imported. ${SUGGESTION}` },
  { hosts: /(^|\.)(tiktok\.com|vimeo\.com|twitch\.tv|x\.com|twitter\.com|rumble\.com)$/i, message: `Videos from that site can't be imported. ${SUGGESTION}` },
];

export class BlockedPlatformResolver implements LinkResolver {
  readonly name = 'blocked_platform';
  matches(url: URL): boolean {
    return BLOCKED_PLATFORMS.some((p) => p.hosts.test(url.hostname));
  }
  precheck(url: URL): void {
    const p = BLOCKED_PLATFORMS.find((x) => x.hosts.test(url.hostname));
    throw unsupported(p?.message ?? `That link can't be imported. ${SUGGESTION}`);
  }
  async fetchMedia(url: URL): Promise<FetchedMedia> {
    this.precheck(url);
    throw unsupported(SUGGESTION);
  }
}

// ---------------------------------------------------------------------------------------

export class LinkResolvers {
  constructor(private readonly resolvers: LinkResolver[]) {}

  static create(opts: { allowYouTube: boolean; ytDlpPath: string; timeoutMs: number }): LinkResolvers {
    const http = new HttpMediaResolver();
    return new LinkResolvers([
      new YouTubeResolver(opts.allowYouTube, opts.ytDlpPath, opts.timeoutMs),
      new BlockedPlatformResolver(),
      new ApplePodcastsResolver(http),
      http,
    ]);
  }

  resolverFor(url: URL): LinkResolver {
    return this.resolvers.find((r) => r.matches(url))!;
  }

  /** Synchronous checks before a job is created. Throws JobError('unsupported_link'). */
  precheck(raw: string): URL {
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      throw unsupported("That doesn't look like a link. Copy the full address, starting with https://.");
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') throw unsupported('Only web links (starting with https://) can be imported.');
    this.resolverFor(url).precheck?.(url);
    return url;
  }

  fetchMedia(url: URL, ctx: ResolveContext): Promise<FetchedMedia> {
    return this.resolverFor(url).fetchMedia(url, ctx);
  }
}
