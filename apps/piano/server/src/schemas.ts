import { z } from 'zod';

export const AuthAnonymousSchema = z.object({
  deviceId: z.string().trim().min(8).max(100),
  revenuecatAppUserId: z.string().trim().min(1).max(200).optional(),
});

const intStr = z
  .string()
  .regex(/^\d{1,9}$/)
  .transform(Number);

export const CreateSongFieldsSchema = z.object({
  kind: z.enum(['audio', 'recording', 'midi', 'musicxml']),
  startMs: intStr.optional(),
  endMs: intStr.optional(),
  title: z.string().trim().max(120).optional(),
  artist: z.string().trim().max(120).optional(),
  personalUseConfirmed: z.string().optional(),
  unlock: z.enum(['free', 'plus', 'purchase']),
  unlockToken: z.string().trim().max(100).optional(),
  melodyTrack: intStr.optional(),
  part: intStr.optional(),
  pushToken: z.string().trim().max(300).optional(),
});

export const ReportSchema = z.object({
  level: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  issue: z.enum(['wrong_notes', 'wrong_rhythm', 'wrong_chords', 'too_hard', 'too_easy', 'other']),
  measure: z.number().int().min(1).max(10_000).optional(),
  note: z.string().trim().max(1000).optional(),
});

export const SongUnlockSchema = z.object({
  transactionId: z.string().trim().min(3).max(200),
  productId: z.literal('keyleaf_one_song'),
});

const BarStatSchema = z.object({
  measure: z.number().int().min(1).max(10_000),
  expected: z.number().int().min(0).max(1000),
  hit: z.number().int().min(0).max(1000),
  waitsOver2s: z.number().int().min(0).max(1000),
  wrong: z.number().int().min(0).max(1000),
  meanLateMs: z.number().min(0).max(60_000),
});

export const CoachTipSchema = z.object({
  songId: z.string().trim().min(1).max(100),
  level: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]),
  mode: z.enum(['wait', 'play']),
  input: z.enum(['mic', 'midi', 'touch', 'tap']),
  hands: z.enum(['right', 'left', 'both']),
  tempoPct: z.number().min(10).max(200),
  minutes: z.number().min(0).max(600),
  bars: z.array(BarStatSchema).max(400),
});

export const TitleCleanSchema = z.object({
  fileName: z.string().trim().min(1).max(300),
  tags: z.object({ title: z.string().max(200).optional(), artist: z.string().max(200).optional() }).optional(),
});

export const SupportSchema = z.object({
  message: z.string().trim().min(3).max(5000),
  email: z.string().trim().email().max(200).optional(),
  diagnostics: z.object({
    appVersion: z.string().max(40),
    device: z.string().max(100),
    plan: z.string().max(40),
    songId: z.string().max(100).optional(),
    input: z.string().max(40).optional(),
    level: z.number().int().min(1).max(4).optional(),
    measure: z.number().int().min(1).optional(),
  }),
  attachmentBase64: z.string().max(4_000_000).optional(),
});

export const RevenueCatWebhookSchema = z.object({
  event: z.object({
    id: z.string().optional(),
    type: z.string(),
    app_user_id: z.string(),
    original_app_user_id: z.string().optional(),
    entitlement_ids: z.array(z.string()).nullable().optional(),
    expiration_at_ms: z.number().nullable().optional(),
  }),
});
