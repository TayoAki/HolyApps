import { z } from 'zod';
import { ASPECTS, DURATIONS, MAX_PROMPT_CHARS, MISS_REASONS, STYLE_CHIPS, TIERS } from './contract.js';

/** zod schemas for every request body. Messages are short; the route adds "Invalid request". */

const id = z.string().min(3).max(80).regex(/^[a-z]+_[0-9a-z]+$/);
const prompt = z.string().trim().min(1, 'Describe what you want to make.').max(MAX_PROMPT_CHARS, `Prompts can be up to ${MAX_PROMPT_CHARS} characters.`);
const aspect = z.enum(ASPECTS as [string, ...string[]]).transform((v) => v as (typeof ASPECTS)[number]);
const tier = z.enum(TIERS as [string, ...string[]]).transform((v) => v as (typeof TIERS)[number]);
const duration = z.union(DURATIONS.map((d) => z.literal(d)) as unknown as [z.ZodLiteral<4>, z.ZodLiteral<6>, z.ZodLiteral<8>, z.ZodLiteral<10>]);
const mode = z.enum(['video', 'image', 'poster']);
const composerMode = z.enum(['video', 'image', 'poster', 'animate']);
const token = z.string().min(10).max(300);

export const AnonymousAuthSchema = z.object({
  deviceId: z.string().min(8).max(128).regex(/^[A-Za-z0-9._:-]+$/),
  deviceCheckToken: z.string().max(10_000).optional(),
  tz: z.string().max(64).optional(),
});
export const AppleAuthSchema = z.object({ identityToken: z.string().min(20).max(10_000), anonymousToken: token.optional() });
export const GoogleAuthSchema = z.object({ idToken: z.string().min(20).max(10_000), anonymousToken: token.optional() });
export const EmailStartSchema = z.object({ email: z.email().max(254) });
export const EmailVerifySchema = z.object({ email: z.email().max(254), code: z.string().regex(/^\d{6}$/, 'The code is 6 digits.'), anonymousToken: token.optional() });
export const UpdateMeSchema = z.object({ improveModel: z.boolean().optional(), tz: z.string().max(64).optional() });

export const UploadSchema = z.object({ contentType: z.enum(['image/jpeg', 'image/png', 'image/heic']), bytes: z.number().int().positive() });

export const QuoteSchema = z.object({
  kind: z.enum(['previews', 'render', 'image', 'edit']),
  tier: tier.optional(),
  durationS: duration.optional(),
  aspect,
  audio: z.boolean().optional(),
  count: z.number().int().min(1).max(4).optional(),
  hd: z.boolean().optional(),
});

export const PreflightSchema = z.object({
  quoteId: id,
  prompt,
  motionPrompt: z.string().max(600).optional(),
  referenceAssetIds: z.array(id).max(4).default([]),
  sourceAssetId: id.optional(),
  previewId: id.optional(),
  parentRenderId: id.optional(),
  mode: composerMode,
});

export const PreviewsSchema = z.object({
  prompt,
  mode,
  aspect,
  styleChips: z.array(z.enum(STYLE_CHIPS as [string, ...string[]])).max(6).optional().transform((v) => v as (typeof STYLE_CHIPS)[number][] | undefined),
  referenceAssetIds: z.array(id).max(4).optional(),
  ideaId: id.optional(),
});
export const RerollSchema = z.object({ prompt: z.string().trim().max(MAX_PROMPT_CHARS).optional() });

export const RenderSchema = z.object({
  quoteId: id,
  ideaId: id.optional(),
  previewId: id.optional(),
  sourceAssetId: id.optional(),
  prompt,
  motionPrompt: z.string().trim().max(600).optional(),
  tier,
  durationS: duration,
  aspect,
  audio: z.boolean(),
  parentRenderId: id.optional(),
  templateId: z.string().max(60).optional(),
});
export const KeepSchema = z.object({ action: z.enum(['save', 'share', 'download']) });
export const MissSchema = z.object({ reason: z.enum(MISS_REASONS as [string, ...string[]]).transform((v) => v as (typeof MISS_REASONS)[number]), note: z.string().max(500).optional() });
export const FeedbackSchema = z.object({
  thumbs: z.enum(['up', 'down']),
  reason: z.enum(MISS_REASONS as [string, ...string[]]).transform((v) => v as (typeof MISS_REASONS)[number]).optional(),
  note: z.string().max(500).optional(),
});

export const ImageSchema = z.object({
  previewId: id.optional(),
  prompt,
  aspect,
  mode: z.enum(['image', 'poster']),
  hd: z.boolean(),
  referenceAssetIds: z.array(id).max(4).optional(),
  ideaId: id.optional(),
});
export const EditSchema = z.object({ assetId: id, op: z.enum(['replace', 'remove']), maskPngBase64: z.string().min(50).max(12_000_000), prompt: z.string().max(600).optional() });
export const PromptHelpSchema = z.object({ prompt, mode: composerMode });

export const LibraryPatchSchema = z.object({ favorite: z.boolean().optional() });
export const ConsentSchema = z.object({ kind: z.literal('photo_rules'), version: z.string().min(1).max(40) });
export const ReportSchema = z.object({ assetId: z.string().min(3).max(80), reason: z.enum(['sexual', 'minor', 'real_person', 'hateful', 'other']), note: z.string().max(1000).optional() });
export const DeviceSchema = z.object({ expoPushToken: z.string().min(10).max(300) });
export const SupportSchema = z.object({ message: z.string().trim().min(1).max(4000), email: z.email().max(254).optional(), lastRenderId: z.string().max(80).optional() });
export const SandboxPurchaseSchema = z.object({ productId: z.string().min(3).max(100), action: z.enum(['purchase', 'cancel', 'expire', 'renew', 'billing_issue']).optional() });
