import { z } from 'zod';
import type { TitleCleanRequest, TitleCleanResponse } from '../contract.js';
import type { AiBudget } from '../llm/budget.js';
import type { LlmClient } from '../llm/client.js';
import { errInfo, type Logger } from '../log.js';

const NOISE = [
  /\b(official|lyric|lyrics|audio|video|music video|mv|hd|hq|4k|remastered|remaster)\b/gi,
  /\b(piano|cover|tutorial|synthesia|easy|ver\.?|version|tv size|full|instrumental|karaoke|ost)\b/gi,
];

const tidy = (s: string) =>
  s
    .replace(/\s{2,}/g, ' ')
    .replace(/^[\s\-–—_.,·|]+|[\s\-–—_.,·|]+$/g, '')
    .trim();

/**
 * Deterministic clean-up of a file name: drops the extension, track numbers, bracketed extras
 * ("(TV size)", "[piano]"), common upload words, and splits "Artist - Title".
 */
export function cleanTitleRules(fileName: string): { title: string; artist: string; confident: boolean } {
  let s = fileName.replace(/\.[a-z0-9]{2,5}$/i, '');
  s = s.replace(/[_]+/g, ' ');
  s = s.replace(/^\s*(\d{1,3}|[A-D]\d)\s*[-.)_ ]\s*/, '');
  const hadBrackets = /[([{【「].*[)\]}】」]/.test(s);
  s = s.replace(/[([{【「][^)\]}】」]*[)\]}】」]/g, ' ');
  for (const re of NOISE) s = s.replace(re, ' ');
  s = tidy(s);
  let artist = '';
  let title = s;
  const parts = s.split(/\s+[-–—|]\s+/);
  if (parts.length === 2) {
    artist = tidy(parts[0]!);
    title = tidy(parts[1]!);
  }
  if (!title) title = tidy(fileName.replace(/\.[a-z0-9]{2,5}$/i, '')) || 'My song';
  const confident = parts.length <= 2 && !/\d{3,}/.test(title) && title.length >= 2 && title.length <= 60 && (!hadBrackets || title.length > 0);
  return { title: title.slice(0, 80), artist: artist.slice(0, 60), confident };
}

const Schema = z.object({ title: z.string().min(1).max(80), artist: z.string().max(60) });

const SYSTEM = `You clean up song file names for a piano app. Return the song's title and artist as people would write them.
Remove track numbers, file extensions, words like "piano", "cover", "official video", "TV size", "lyrics", uploader names and brackets.
If the artist isn't in the name, return an empty artist. Never invent an artist. Keep the original language and script of the title.`;

export class TitleService {
  constructor(
    private readonly llm: LlmClient,
    private readonly budget: AiBudget,
    private readonly log: Logger,
  ) {}

  async clean(req: TitleCleanRequest): Promise<TitleCleanResponse> {
    // Tags win when present (spec ADD-05: tags first, the model only when tags are missing).
    if (req.tags?.title?.trim()) return { title: req.tags.title.trim().slice(0, 80), artist: req.tags.artist?.trim().slice(0, 60) ?? '', source: 'tags' };
    const rules = cleanTitleRules(req.fileName);
    if (!this.llm.configured || !(await this.budget.allows())) return { title: rules.title, artist: rules.artist, source: 'rules' };
    try {
      const out = await this.llm.completeJson({
        name: 'song_title',
        schema: Schema,
        maxTokens: 60,
        messages: [
          { role: 'system', content: SYSTEM },
          { role: 'user', content: JSON.stringify({ fileName: req.fileName.slice(0, 200) }) },
        ],
        onUsage: (u) => void this.budget.record('title_cleanup', u.model, u.inTokens, u.outTokens).catch(() => undefined),
      });
      const title = out.title.trim();
      // A model answer that isn't drawn from the file name is ignored (no invented titles).
      const words = title.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
      const lower = req.fileName.toLowerCase();
      if (words.length && !words.some((w) => lower.includes(w))) return { title: rules.title, artist: rules.artist, source: 'rules' };
      const artist = out.artist.trim() && lower.includes(out.artist.trim().toLowerCase().split(/\s+/)[0] ?? '') ? out.artist.trim() : rules.artist;
      return { title, artist, source: 'model' };
    } catch (err) {
      this.log.warn('title.fallback', errInfo(err));
      return { title: rules.title, artist: rules.artist, source: 'rules' };
    }
  }
}
