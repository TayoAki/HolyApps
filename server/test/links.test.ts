import { describe, expect, it } from 'vitest';
import { looksLikeFeed, parseFeedEpisodes } from '../src/links/feed.js';
import { LinkResolvers, YOUTUBE_MESSAGE } from '../src/links/resolvers.js';
import { assertPublicUrl, isPublicAddress, UnsafeUrlError } from '../src/links/safeFetch.js';
import { JobError } from '../src/errors.js';

const RSS = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd">
  <channel>
    <title>Grace Church Sermons</title>
    <item>
      <title>Older &amp; Wiser</title>
      <pubDate>Sun, 16 Nov 2026 10:00:00 GMT</pubDate>
      <enclosure url="https://cdn.example.org/2026-11-16.mp3" length="1" type="audio/mpeg"/>
    </item>
    <item>
      <title>Show notes only</title>
      <pubDate>Mon, 24 Nov 2026 10:00:00 GMT</pubDate>
    </item>
    <item>
      <title><![CDATA[Grace That Holds]]></title>
      <pubDate>Sun, 23 Nov 2026 10:00:00 GMT</pubDate>
      <enclosure url="https://cdn.example.org/2026-11-23.mp3?a=1&amp;b=2" length="1" type="audio/mpeg"/>
    </item>
  </channel>
</rss>`;

describe('podcast feeds', () => {
  it('finds the newest episode with audio', () => {
    expect(looksLikeFeed(RSS)).toBe(true);
    const eps = parseFeedEpisodes(RSS);
    expect(eps).toHaveLength(2);
    expect(eps[0]).toMatchObject({ url: 'https://cdn.example.org/2026-11-23.mp3?a=1&b=2', title: 'Grace That Holds' });
  });

  it('reads Atom enclosures', () => {
    const atom = `<feed xmlns="http://www.w3.org/2005/Atom"><entry><title>Ep</title><updated>2026-11-23T10:00:00Z</updated><link rel="enclosure" href="https://x.example/a.m4a" type="audio/mp4"/></entry></feed>`;
    expect(parseFeedEpisodes(atom)[0]?.url).toBe('https://x.example/a.m4a');
  });

  it('returns nothing for HTML or garbage', () => {
    expect(looksLikeFeed('<!doctype html><html></html>')).toBe(false);
    expect(parseFeedEpisodes('<<<')).toEqual([]);
  });
});

describe('link precheck', () => {
  const resolvers = LinkResolvers.create({ allowYouTube: false, ytDlpPath: 'yt-dlp', timeoutMs: 1000 });

  it('rejects YouTube by default with a friendly message', () => {
    for (const url of ['https://www.youtube.com/watch?v=abc', 'https://youtu.be/abc', 'https://m.youtube.com/live/abc']) {
      try {
        resolvers.precheck(url);
        expect.unreachable();
      } catch (err) {
        expect(err).toBeInstanceOf(JobError);
        expect((err as JobError).code).toBe('unsupported_link');
        expect((err as JobError).message).toBe(YOUTUBE_MESSAGE);
      }
    }
  });

  it('allows YouTube only when enabled', () => {
    const on = LinkResolvers.create({ allowYouTube: true, ytDlpPath: 'yt-dlp', timeoutMs: 1000 });
    expect(on.precheck('https://youtu.be/abc').hostname).toBe('youtu.be');
  });

  it('rejects Spotify and non-web links, accepts feeds and media', () => {
    expect(() => resolvers.precheck('https://open.spotify.com/episode/1')).toThrow(/Spotify/);
    expect(() => resolvers.precheck('ftp://example.com/a.mp3')).toThrow(JobError);
    expect(() => resolvers.precheck('not a url')).toThrow(JobError);
    expect(resolvers.precheck('https://feeds.example.org/sermons.xml').pathname).toBe('/sermons.xml');
    expect(resolvers.resolverFor(new URL('https://podcasts.apple.com/us/podcast/x/id123?i=456')).name).toBe('apple_podcasts');
  });
});

describe('SSRF guard', () => {
  it.each(['127.0.0.1', '10.1.2.3', '172.16.0.1', '192.168.1.1', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1'])('blocks %s', (ip) => {
    expect(isPublicAddress(ip)).toBe(false);
  });

  it.each(['8.8.8.8', '104.20.23.154', '2606:4700::1111'])('allows %s', (ip) => {
    expect(isPublicAddress(ip)).toBe(true);
  });

  it('checks resolved addresses and blocks local names', async () => {
    const resolveTo = (address: string) => (async () => [{ address, family: 4 }]) as unknown as typeof import('node:dns/promises').lookup;
    await expect(assertPublicUrl(new URL('https://feeds.example.org/x'), resolveTo('93.184.216.34'))).resolves.toBeUndefined();
    await expect(assertPublicUrl(new URL('https://evil.example.org/x'), resolveTo('127.0.0.1'))).rejects.toBeInstanceOf(UnsafeUrlError);
    await expect(assertPublicUrl(new URL('http://localhost:8080/'))).rejects.toBeInstanceOf(UnsafeUrlError);
    await expect(assertPublicUrl(new URL('http://169.254.169.254/latest/meta-data'))).rejects.toBeInstanceOf(UnsafeUrlError);
    await expect(assertPublicUrl(new URL('https://user:pw@example.org/'))).rejects.toBeInstanceOf(UnsafeUrlError);
  });
});
