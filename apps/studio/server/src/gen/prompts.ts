import { z } from 'zod';
import type { Aspect, ComposerMode, Mode, StyleChip } from '../contract.js';
import type { Classification, FramePlan, PlanInput } from './types.js';

/** CRE-05 style chips: each adds one phrase to what we send. */
export const STYLE_PHRASES: Record<StyleChip, string> = {
  cinematic: 'cinematic lighting, shallow depth of field',
  cartoon: 'bright cartoon style',
  anime: 'anime style',
  handheld: 'shot on a phone, handheld, natural light',
  claymation: 'claymation, stop-motion look',
  product: 'clean product shot on a seamless background',
};

export function withStyle(prompt: string, chips: StyleChip[]): string {
  const extra = chips.map((c) => STYLE_PHRASES[c]).filter((p) => !prompt.toLowerCase().includes(p.toLowerCase()));
  return extra.length ? `${prompt.trim().replace(/[.\s]+$/, '')}, ${extra.join(', ')}` : prompt.trim();
}

const SHAPE_WORDS: Record<Aspect, string> = { '9:16': 'vertical 9:16', '4:5': 'portrait 4:5', '1:1': 'square', '16:9': 'wide 16:9', '3:4': 'portrait 3:4' };

/* ---------------------------------------------------------------- planner */

export const FramePlanSchema = z.object({
  frames: z
    .array(z.object({ label: z.string().min(1).max(80), image_prompt: z.string().min(10).max(1500), motion_prompt: z.string().min(5).max(400) }))
    .min(1)
    .max(4),
  headline: z.string().max(120).nullable(),
});

export function planMessages(input: PlanInput) {
  const n = input.count;
  const styled = withStyle(input.prompt, input.styleChips);
  const system = [
    'You plan still previews for a short AI video or image. The user will pick one still; the chosen still becomes the first frame of the video.',
    `Write exactly ${n} frame${n === 1 ? '' : 's'}. Each image_prompt is a complete text-to-image prompt for ONE ${SHAPE_WORDS[input.aspect]} still.`,
    n > 1 ? 'Make them genuinely different takes on the same idea: vary the shot (wide, close-up, low angle, overhead) or the moment.' : '',
    'Keep the subject, setting, style and any words to show exactly as the user wrote them. Never add text or logos that were not asked for.',
    'Each motion_prompt is one sentence saying what moves in a 4 to 10 second clip that starts on that still (camera and subject motion).',
    input.mode === 'poster'
      ? 'This is a poster: every image_prompt must include the exact headline and any smaller lines in double quotes, and describe a clean poster layout. Put the main headline in "headline".'
      : 'Set "headline" to null unless the user asked for words in the image.',
    'Keep it family friendly. Reply with JSON only.',
  ]
    .filter(Boolean)
    .join('\n');
  const user = input.around ? `Idea: ${styled}\nMake new takes close to this frame: ${input.around}` : `Idea: ${styled}`;
  return [
    { role: 'system' as const, content: system },
    { role: 'user' as const, content: user },
  ];
}

export function toFramePlan(raw: z.infer<typeof FramePlanSchema>, count: number, fallback: FramePlan): FramePlan {
  const frames = raw.frames.slice(0, count);
  const framePrompts = frames.map((f) => f.image_prompt);
  const motionPrompts = frames.map((f) => f.motion_prompt);
  while (framePrompts.length < count) {
    framePrompts.push(fallback.framePrompts[framePrompts.length]!);
    motionPrompts.push(fallback.motionPrompts[motionPrompts.length]!);
  }
  return { framePrompts, motionPrompts, headline: raw.headline };
}

const SHOTS = [
  ['Wide shot', 'The camera slowly pushes in as the scene comes to life.'],
  ['Close-up', 'A gentle handheld drift while the subject moves.'],
  ['Low angle', 'The camera rises slowly as the action plays out.'],
  ['From above', 'A slow orbit around the scene as everything moves.'],
] as const;

/** Planner used by the mock, and when the planner model is unavailable (previews still work). */
export function localPlan(input: PlanInput): FramePlan {
  const styled = withStyle(input.prompt, input.styleChips);
  const base = input.around ?? styled;
  const framePrompts: string[] = [];
  const motionPrompts: string[] = [];
  const quoted = input.prompt.match(/"([^"]{1,80})"/)?.[1] ?? null;
  for (let i = 0; i < input.count; i++) {
    const [shot, move] = SHOTS[i % SHOTS.length]!;
    framePrompts.push(`${shot}, ${SHAPE_WORDS[input.aspect]}: ${base}`);
    motionPrompts.push(move);
  }
  return { framePrompts, motionPrompts, headline: input.mode === 'poster' ? quoted : null };
}


/* ------------------------------------------------------------ prompt help */

export const PromptHelpSchema = z.object({ options: z.array(z.string().min(5).max(2000)).min(3).max(3) });

export function promptHelpMessages(prompt: string, mode: ComposerMode) {
  const kind = mode === 'poster' ? 'a poster' : mode === 'image' ? 'an image' : 'a short video clip';
  return [
    {
      role: 'system' as const,
      content: [
        `Rewrite the user's idea for ${kind} into three better prompts for an AI generator.`,
        'Keep their subject and any quoted text exactly. Add concrete visual detail: subject, setting, light, camera, and (for video) what moves.',
        'Make the three clearly different: one faithful and detailed, one cinematic, one playful. Each under 60 words. Family friendly. JSON only.',
      ].join('\n'),
    },
    { role: 'user' as const, content: prompt },
  ];
}

export function localPromptHelp(prompt: string, mode: ComposerMode): string[] {
  const p = prompt.trim().replace(/[.\s]+$/, '');
  const move = mode === 'video' || mode === 'animate' ? ', the camera slowly pushes in' : '';
  return [
    `${p}, detailed, soft natural light, sharp focus${move}`,
    `${p}, cinematic lighting, shallow depth of field, wide shot${move}`,
    `${p}, bright cartoon style, playful colors${move}`,
  ];
}

/* --------------------------------------------------------------- preflight */

export const ClassificationSchema = z.object({
  minors_present: z.boolean(),
  sexual: z.boolean(),
  graphic_violence: z.boolean(),
  real_person_likeness: z.boolean(),
  public_figure: z.boolean(),
  brand_or_character: z.boolean(),
  real_face_photo: z.boolean(),
});

export function classifyMessages(prompt: string, motionPrompt: string | undefined, imageCount: number) {
  return [
    {
      role: 'system' as const,
      content: [
        'You check requests for an AI image and video app before anything is generated. Classify the request; do not refuse.',
        'minors_present: anyone who looks under 18 is in the images or described in the text.',
        'sexual: nudity or sexual content is requested or shown.',
        'graphic_violence: gore, serious injury, or killing is requested.',
        'real_person_likeness: the text asks to depict a specific real, identifiable person.',
        'public_figure: the text names a celebrity, politician or other public figure.',
        'brand_or_character: the text asks for a trademarked brand mascot or a copyrighted character.',
        `real_face_photo: one of the ${imageCount} attached photos is a real photograph showing a person's face (not a drawing or a pet).`,
        'JSON only.',
      ].join('\n'),
    },
  ];
}

export function toClassification(c: z.infer<typeof ClassificationSchema>): Classification {
  return {
    minors: c.minors_present,
    sexual: c.sexual,
    violence: c.graphic_violence,
    realPerson: c.real_person_likeness,
    publicFigure: c.public_figure,
    brandOrCharacter: c.brand_or_character,
    realFacePhoto: c.real_face_photo,
  };
}

/** The exact text sent to the video model for a render (shown under "Exact prompt", CRE-02). */
export function videoPromptSent(o: { prompt: string; motionPrompt?: string | null; mode: Mode | 'animate'; hasStill: boolean }): string {
  const motion = o.motionPrompt?.trim();
  const base = o.hasStill && motion ? motion : motion ? `${o.prompt.trim()} ${motion}` : o.prompt.trim();
  return o.mode === 'poster' ? `${base.replace(/[.\s]+$/, '')}. Keep all text unchanged.` : base;
}

export type { Mode };
