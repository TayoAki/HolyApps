import { z } from 'zod';
import type * as C from './contract.js';

const Locale = z.enum(['en', 'zh-Hans']);
const Mode = z.enum(['auto', 'fast', 'best']);

export const AppleAuthSchema = z.object({ identityToken: z.string().min(20).max(8000), nonce: z.string().min(8).max(200), fullName: z.string().max(120).nullable().optional(), locale: Locale.optional() });
export const GoogleAuthSchema = z.object({ idToken: z.string().min(20).max(8000), locale: Locale.optional() });
export const EmailStartSchema = z.object({ email: z.string().min(3).max(320), locale: Locale.optional() });
export const EmailVerifySchema = z.object({ email: z.string().min(3).max(320), code: z.string().min(4).max(12), referralCode: z.string().max(20).optional(), locale: Locale.optional() });

export const PatchMeSchema = z.object({
  workType: z.enum(['research', 'spreadsheets', 'slides', 'writing', 'other']).nullable().optional(),
  workRole: z.string().max(60).nullable().optional(),
  locale: Locale.optional(),
  timezone: z.string().max(64).optional(),
  name: z.string().max(80).optional(),
  prefs: z
    .object({ mode: Mode.optional(), autoDeleteDays: z.union([z.literal(30), z.literal(90), z.null()]).optional(), outputLanguage: z.enum(['auto', 'en', 'zh-Hans']).optional() })
    .optional(),
});
export const DeleteMeSchema = z.object({ confirm: z.literal('DELETE') });

export const PlanRequestSchema = z.object({
  prompt: z.string().max(8000),
  fileIds: z.array(z.string().max(60)).max(10).default([]),
  links: z.array(z.string().max(2000)).max(10).default([]),
  mode: Mode.default('auto'),
  templateId: z.string().max(60).optional(),
  useSample: z.boolean().optional(),
  locale: Locale.default('en'),
  outputLanguage: z.enum(['auto', 'en', 'zh-Hans']).optional(),
});

export const StartTaskSchema = z.object({
  draftId: z.string().min(3).max(60),
  answers: z.record(z.string().max(10), z.string().max(200)).optional(),
  editedSteps: z.array(z.string().max(120)).max(10).optional(),
  title: z.string().max(120).optional(),
  queue: z.boolean().optional(),
});

export const AnswerSchema = z.object({ questionId: z.string().max(60), answer: z.string().max(500).nullable(), skip: z.boolean().optional() });
export const ApproveSchema = z.object({ approvalId: z.string().max(60), decision: z.enum(['approve', 'deny']) });
export const CancelSchema = z.object({ mode: z.enum(['deliver', 'discard']).default('discard') });
export const FollowupSchema = z.object({ prompt: z.string().min(1).max(4000), fileIds: z.array(z.string().max(60)).max(10).default([]) });
export const RunSchema = z.object({ draftId: z.string().min(3).max(60) });
export const RateSchema = z.object({ stars: z.number().int().min(1).max(5), comment: z.string().max(2000).optional() });
export const NoteSchema = z.object({ text: z.string().min(1).max(1000) });
export const PatchTaskSchema = z.object({ favourite: z.boolean().optional(), archived: z.boolean().optional(), title: z.string().max(120).optional() });
export const ScheduleRuleSchema = z.object({ freq: z.enum(['daily', 'weekly', 'monthly']), byDay: z.array(z.string().max(3)).max(31).optional(), time: z.string().max(5), tz: z.string().max(64) });
export const ScheduleSchema = z.object({ rule: ScheduleRuleSchema });
export const PatchScheduleSchema = z.object({ paused: z.boolean().optional(), rule: ScheduleRuleSchema.optional() });
export const PushRegisterSchema = z.object({ expoPushToken: z.string().min(10).max(300), liveActivityPushToken: z.string().max(400).nullable().optional(), platform: z.enum(['ios', 'android', 'web']) });
export const RedeemSchema = z.object({ code: z.string().min(3).max(20) });
export const ThemeSchema = z.object({ theme: z.enum(['slate', 'paper', 'cobalt']) });
export const DevPurchaseSchema = z.object({
  productId: z.string().max(100),
  trial: z.boolean().optional(),
  event: z.enum(['INITIAL_PURCHASE', 'RENEWAL', 'NON_RENEWING_PURCHASE', 'CANCELLATION', 'EXPIRATION']).optional(),
});

/* Compile-time checks: request schemas accept what the contract says the app sends. */
type Accepts<S extends z.ZodType, T> = T extends z.input<S> ? true : never;
const _checks: [
  Accepts<typeof AppleAuthSchema, C.AppleAuthRequest>,
  Accepts<typeof GoogleAuthSchema, C.GoogleAuthRequest>,
  Accepts<typeof EmailStartSchema, C.EmailStartRequest>,
  Accepts<typeof EmailVerifySchema, C.EmailVerifyRequest>,
  Accepts<typeof PatchMeSchema, C.PatchMeRequest>,
  Accepts<typeof PlanRequestSchema, C.PlanRequest>,
  Accepts<typeof StartTaskSchema, C.StartTaskRequest>,
  Accepts<typeof AnswerSchema, C.AnswerRequest>,
  Accepts<typeof ApproveSchema, C.ApproveRequest>,
  Accepts<typeof CancelSchema, C.CancelRequest>,
  Accepts<typeof FollowupSchema, C.FollowupRequest>,
  Accepts<typeof RateSchema, C.RateRequest>,
  Accepts<typeof ScheduleSchema, C.ScheduleRequest>,
  Accepts<typeof PatchScheduleSchema, C.PatchScheduleRequest>,
  Accepts<typeof PushRegisterSchema, C.PushRegisterRequest>,
  Accepts<typeof RedeemSchema, C.RedeemRequest>,
  Accepts<typeof DevPurchaseSchema, C.DevPurchaseRequest>,
] = [true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true, true];
void _checks;
