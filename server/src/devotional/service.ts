import { z } from 'zod';
import type { DevotionalRequest, DevotionalResponse } from '../contract.js';
import { parseRefString } from '../bible/parser.js';
import { formatRef } from '../bible/validate.js';
import { LlmError, type LlmClient } from '../llm/client.js';
import { devotionalSystemPrompt, fence } from '../llm/prompts.js';
import { DevotionalResponseSchema } from '../schemas.js';

const DevotionalDraftSchema = z.object({
  ref: z.string().trim().min(1).max(80),
  teachingTitle: z.string().trim().min(1).max(160),
  teaching: z.string().trim().min(1).max(4000),
  prayer: z.string().trim().min(1).max(1500),
  reflectionQuestion: z.string().trim().min(1).max(400),
});
type DevotionalDraft = z.infer<typeof DevotionalDraftSchema>;

const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;

export function devotionalQuality(d: DevotionalDraft, avoid: string[]): string[] {
  const issues: string[] = [];
  const ref = parseRefString(d.ref);
  if (!ref) issues.push(`"${d.ref}" is not a valid Bible reference. Choose a real verse or short passage.`);
  else if (ref.verseEnd - ref.verseStart > 4) issues.push('Choose a single verse or a passage of at most 5 verses.');
  else if (avoid.includes(formatRef(ref))) issues.push(`${formatRef(ref)} was used recently; choose a different passage.`);
  const words = wordCount(d.teaching);
  if (words < 130 || words > 280) issues.push(`The teaching must be 150-250 words (it has ${words}).`);
  return issues;
}

type Entry = { value: DevotionalResponse; at: number };

/**
 * Daily devotionals, cached in memory per (date, translation, language, sermonTheme) so every
 * user asking for the same day gets the same one and the model is called once.
 */
export class DevotionalService {
  private readonly cache = new Map<string, Entry>();
  private readonly inflight = new Map<string, Promise<DevotionalResponse>>();
  private readonly recent: string[] = [];

  constructor(
    private readonly llm: LlmClient,
    private readonly opts: { ttlMs?: number; maxEntries?: number; now?: () => number } = {},
  ) {}

  static key(req: DevotionalRequest): string {
    const theme = (req.sermonTheme ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
    return [req.date, req.translation.trim().toUpperCase(), (req.language ?? 'en').toLowerCase(), theme].join('|');
  }

  private now(): number {
    return (this.opts.now ?? Date.now)();
  }

  async get(req: DevotionalRequest): Promise<DevotionalResponse> {
    const key = DevotionalService.key(req);
    const hit = this.cache.get(key);
    if (hit && this.now() - hit.at < (this.opts.ttlMs ?? 48 * 3600_000)) {
      // Refresh LRU position.
      this.cache.delete(key);
      this.cache.set(key, hit);
      return hit.value;
    }
    let p = this.inflight.get(key);
    if (!p) {
      p = this.generate(req).finally(() => this.inflight.delete(key));
      this.inflight.set(key, p);
    }
    const value = await p;
    this.cache.set(key, { value, at: this.now() });
    while (this.cache.size > (this.opts.maxEntries ?? 5000)) this.cache.delete(this.cache.keys().next().value!);
    return value;
  }

  get size(): number {
    return this.cache.size;
  }

  private async generate(req: DevotionalRequest): Promise<DevotionalResponse> {
    const language = req.language ?? 'en';
    const weekday = new Date(`${req.date}T12:00:00Z`).toLocaleDateString('en-US', { weekday: 'long', timeZone: 'UTC' });
    const avoid = [...this.recent];
    const theme = req.sermonTheme
      ? `Connect it to this theme from the reader's most recent sermon: "${fence(req.sermonTheme)}".`
      : 'Choose an encouraging theme that suits ordinary life; you may reflect the season of the church year if it is clearly relevant.';
    const draft = await this.llm.completeJson({
      name: 'devotional',
      schema: DevotionalDraftSchema,
      messages: [
        { role: 'system', content: devotionalSystemPrompt(language) },
        {
          role: 'user',
          content: [
            `Write the devotional for ${weekday}, ${req.date}. The reader uses the ${req.translation} translation.`,
            theme,
            avoid.length ? `Do not use these recently featured passages: ${avoid.join('; ')}.` : '',
          ]
            .filter(Boolean)
            .join('\n'),
        },
      ],
      maxTokens: 1500,
      quality: (d) => devotionalQuality(d, avoid),
    });
    const ref = parseRefString(draft.ref);
    if (!ref) throw new LlmError('invalid_output', 'The devotional did not have a valid reference.');
    this.recent.push(formatRef(ref));
    if (this.recent.length > 30) this.recent.shift();
    return DevotionalResponseSchema.parse({
      ref,
      teachingTitle: draft.teachingTitle,
      teaching: draft.teaching,
      prayer: draft.prayer,
      reflectionQuestion: draft.reflectionQuestion,
    });
  }
}
