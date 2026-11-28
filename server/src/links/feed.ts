import { XMLParser } from 'fast-xml-parser';

export type FeedEpisode = { url: string; type?: string; title?: string; published?: number };

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  // Entity expansion is off: feeds are untrusted input.
  processEntities: false,
  htmlEntities: false,
  parseTagValue: false,
  trimValues: true,
});

const asArray = <T>(v: T | T[] | undefined): T[] => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

function text(v: unknown): string | undefined {
  if (typeof v === 'string') return decodeBasicEntities(v);
  if (v && typeof v === 'object' && '#text' in v) return decodeBasicEntities(String((v as Record<string, unknown>)['#text']));
  return undefined;
}

function decodeBasicEntities(s: string): string {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&amp;/g, '&')
    .trim();
}

const MEDIA_TYPE = /^(audio|video)\//i;
const MEDIA_EXT = /\.(mp3|m4a|mp4|aac|wav|ogg|oga|opus|webm|mov|m4v)(\?|#|$)/i;

export function looksLikeFeed(body: string): boolean {
  const head = body.slice(0, 2000).trimStart();
  return /^(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*<(rss|feed|rdf:RDF)\b/i.test(head);
}

/** Episodes with an audio or video enclosure, newest first. Supports RSS 2.0 and Atom. */
export function parseFeedEpisodes(xml: string): FeedEpisode[] {
  let doc: Record<string, unknown>;
  try {
    doc = parser.parse(xml) as Record<string, unknown>;
  } catch {
    return [];
  }
  const episodes: FeedEpisode[] = [];
  const rss = doc.rss as { channel?: { item?: unknown } } | undefined;
  for (const item of asArray(rss?.channel?.item) as Record<string, unknown>[]) {
    const enclosures = [...asArray(item.enclosure), ...asArray(item['media:content'])] as Record<string, string>[];
    const media = enclosures.find((e) => e['@_url'] && (MEDIA_TYPE.test(e['@_type'] ?? '') || MEDIA_EXT.test(e['@_url']) || e['@_medium'] === 'audio'));
    if (!media) continue;
    const published = Date.parse(text(item.pubDate) ?? '');
    episodes.push({
      url: decodeBasicEntities(media['@_url']!),
      ...(media['@_type'] ? { type: media['@_type'] } : {}),
      ...(text(item.title) ? { title: text(item.title)! } : {}),
      ...(Number.isFinite(published) ? { published } : {}),
    });
  }
  const atom = doc.feed as { entry?: unknown } | undefined;
  for (const entry of asArray(atom?.entry) as Record<string, unknown>[]) {
    const links = asArray(entry.link) as Record<string, string>[];
    const media = links.find((l) => l['@_rel'] === 'enclosure' && l['@_href']);
    if (!media) continue;
    const published = Date.parse(text(entry.published) ?? text(entry.updated) ?? '');
    episodes.push({
      url: decodeBasicEntities(media['@_href']!),
      ...(media['@_type'] ? { type: media['@_type'] } : {}),
      ...(text(entry.title) ? { title: text(entry.title)! } : {}),
      ...(Number.isFinite(published) ? { published } : {}),
    });
  }
  // Feeds are usually newest first already; sort by date when every item has one.
  if (episodes.length > 1 && episodes.every((e) => e.published !== undefined)) {
    episodes.sort((a, b) => b.published! - a.published!);
  }
  return episodes;
}
