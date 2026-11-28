import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { renderSeconds } from '../billing/catalog.js';
import type { InspirationItem, TemplateItem } from '../contract.js';
import { SAMPLE, SAMPLES_DIR } from '../gen/mock.js';

/**
 * INS-01 and INS-02. Curated by us, no public feed: every example is a real output of our own
 * pipeline (the test calls in assets/samples), stored with the exact prompt and settings so
 * "Use this prompt" reproduces it. Media is served publicly at /static/samples/<file>.
 */

type Example = Omit<InspirationItem, 'mediaUrl' | 'posterUrl'> & { media: string; poster: string };

const EXAMPLES: Example[] = [
  {
    id: 'ex-dog-chef-clip',
    title: 'Dog chef',
    media: SAMPLE.dogClip,
    poster: SAMPLE.dogKlein,
    prompt: 'A golden retriever in a tiny chef hat flips a pancake in a sunny kitchen, handheld phone camera, playful',
    mode: 'video',
    aspect: '9:16',
    tags: ['Pets', 'Food'],
    animateLikeThis: true,
    tier: 'standard',
    durationS: 4,
  },
  {
    id: 'ex-night-market-poster',
    title: 'Night market flyer',
    media: SAMPLE.poster,
    poster: SAMPLE.poster,
    prompt: 'A bold event poster for a neighborhood night market, headline text reads "NIGHT MARKET" and smaller text "Fri 7pm - Elm St", warm string lights, flat illustration',
    mode: 'poster',
    aspect: '3:4',
    tags: ['Posters'],
    animateLikeThis: false,
    tier: 'standard',
    durationS: 4,
  },
  {
    id: 'ex-night-market-clip',
    title: 'Flyer that moves',
    media: SAMPLE.posterClip,
    poster: SAMPLE.poster,
    prompt: 'The string lights twinkle and sway gently, people walk slowly between the stalls, the camera pushes in slowly toward the headline. Keep all text unchanged.',
    mode: 'video',
    aspect: '3:4',
    tags: ['Posters', 'Cinematic'],
    animateLikeThis: true,
    tier: 'draft',
    durationS: 4,
  },
  {
    id: 'ex-dog-chef-still',
    title: 'Ready to cook',
    media: SAMPLE.dogKlein,
    poster: SAMPLE.dogKlein,
    prompt:
      'Vertical 9:16 cinematic still of a cheerful golden retriever dressed as a tiny chef, wearing a white chef hat and apron, standing on a safe step stool behind a kitchen counter. A mixing bowl, flour, and pancake batter are arranged nearby. Warm morning light, cozy home kitchen, playful realistic style.',
    mode: 'image',
    aspect: '9:16',
    tags: ['Pets', 'Cinematic'],
    animateLikeThis: false,
    tier: 'standard',
    durationS: 4,
  },
  {
    id: 'ex-dog-chef-flip',
    title: 'The flip',
    media: SAMPLE.dogGemini,
    poster: SAMPLE.dogGemini,
    prompt:
      'Vertical 9:16 action still of the same chef dog flipping a golden pancake high above a griddle with a small spatula held gently in its paw. The pancake is midair, perfectly framed against a bright kitchen backsplash; the dog looks delighted and focused. Wholesome, playful cinematic realism.',
    mode: 'image',
    aspect: '9:16',
    tags: ['Pets', 'Food', 'Cartoons'],
    animateLikeThis: false,
    tier: 'standard',
    durationS: 4,
  },
];

const TEMPLATES: Omit<TemplateItem, 'demoUrl' | 'posterUrl' | 'seconds'>[] = [
  {
    id: 'tpl-pet-chef',
    title: 'Pet chef',
    needs: { photos: 1 },
    durationS: 4,
    tier: 'standard',
    aspect: '9:16',
    prompt: 'Your pet, now a tiny chef in a white hat, flips a pancake in a sunny kitchen while steam rises. Playful handheld camera.',
  },
  {
    id: 'tpl-poster-alive',
    title: 'Poster comes alive',
    needs: { photos: 1 },
    durationS: 4,
    tier: 'standard',
    aspect: '3:4',
    prompt: 'The lights twinkle and sway, people walk slowly past, and the camera pushes in slowly toward the headline. Keep all text unchanged.',
  },
  {
    id: 'tpl-push-in',
    title: 'Slow push-in',
    needs: { photos: 1 },
    durationS: 4,
    tier: 'draft',
    aspect: '9:16',
    prompt: 'The camera pushes in slowly, soft light drifts across the scene, and the background moves gently. Keep the subject unchanged.',
  },
];
const TEMPLATE_MEDIA: Record<string, { demo: string; poster: string }> = {
  'tpl-pet-chef': { demo: SAMPLE.dogClip, poster: SAMPLE.dogKlein },
  'tpl-poster-alive': { demo: SAMPLE.posterClip, poster: SAMPLE.poster },
  'tpl-push-in': { demo: SAMPLE.dogClip, poster: SAMPLE.dogGemini },
};

/** Extra examples from our live end-to-end checks, if any were saved under assets/samples/live. */
function liveExamples(): Example[] {
  const dir = join(SAMPLES_DIR, 'live');
  if (!existsSync(dir)) return [];
  const files = readdirSync(dir);
  return files
    .filter((f) => f.endsWith('.json'))
    .flatMap((f) => {
      try {
        const meta = JSON.parse(readFileSync(join(dir, f), 'utf8')) as Example;
        return files.includes(meta.media) ? [{ ...meta, media: `live/${meta.media}`, poster: `live/${meta.poster}` }] : [];
      } catch {
        return [];
      }
    });
}

export class Inspiration {
  private readonly items: Example[];
  constructor(private readonly baseUrl: string) {
    this.items = [...EXAMPLES, ...liveExamples()];
  }

  private url(file: string) {
    return `${this.baseUrl}/static/samples/${file}`;
  }

  list(tag?: string): InspirationItem[] {
    return this.items
      .filter((e) => !tag || e.tags.map((t) => t.toLowerCase()).includes(tag.toLowerCase()))
      .map(({ media, poster, ...e }) => ({ ...e, mediaUrl: this.url(media), posterUrl: this.url(poster) }));
  }

  templates(): TemplateItem[] {
    return TEMPLATES.map((t) => ({ ...t, demoUrl: this.url(TEMPLATE_MEDIA[t.id]!.demo), posterUrl: this.url(TEMPLATE_MEDIA[t.id]!.poster), seconds: renderSeconds(t.tier, t.durationS) }));
  }

  template(id: string): TemplateItem | undefined {
    return this.templates().find((t) => t.id === id);
  }
}
