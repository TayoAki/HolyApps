/**
 * Proofreel API contract. This file is copied verbatim between
 * `mobile/src/api/contract.ts` and `server/src/contract.ts`; edit one, copy it to the other.
 *
 * Money is always an integer: `seconds` are whole seconds of Standard video and `previews`
 * are a count. The client never computes a price: it asks for a quote and shows it.
 * All routes are under /v1 with `Authorization: Bearer <token>` from /v1/auth/*.
 */

/* ------------------------------------------------------------------ enums */

export type PlanId = 'free' | 'plus' | 'pro';
export type Tier = 'draft' | 'standard' | 'best';
export type Mode = 'video' | 'image' | 'poster';
/** Composer modes: "animate" starts from the user's own photo and skips previews (CRE-04). */
export type ComposerMode = Mode | 'animate';
export type Aspect = '9:16' | '1:1' | '4:5' | '16:9' | '3:4';
export type DurationS = 4 | 6 | 8 | 10;
export type Bucket = 'free' | 'plan' | 'purchased';
export type LedgerKind = 'free_grant' | 'plan_grant' | 'purchase' | 'charge' | 'refund' | 'expire' | 'referral' | 'adjust';
export type RenderState = 'queued' | 'generating' | 'finalizing' | 'ready' | 'failed' | 'refunded' | 'cancelled';
export type MissReason = 'ignored_prompt' | 'weird_motion' | 'not_like_preview' | 'bad_quality' | 'other';
export type KeepAction = 'save' | 'share' | 'download';
export type ReportReason = 'sexual' | 'minor' | 'real_person' | 'hateful' | 'other';
export type StyleChip = 'cinematic' | 'cartoon' | 'anime' | 'handheld' | 'claymation' | 'product';
export type RefRole = 'style' | 'subject' | 'start';

export const ASPECTS: Aspect[] = ['9:16', '4:5', '1:1', '16:9', '3:4'];
export const DURATIONS: DurationS[] = [4, 6, 8, 10];
export const TIERS: Tier[] = ['draft', 'standard', 'best'];
export const STYLE_CHIPS: StyleChip[] = ['cinematic', 'cartoon', 'anime', 'handheld', 'claymation', 'product'];
export const MISS_REASONS: MissReason[] = ['ignored_prompt', 'weird_motion', 'not_like_preview', 'bad_quality', 'other'];
export const MAX_PROMPT_CHARS = 2000;

/* ----------------------------------------------------------------- errors */

export type ApiErrorCode =
  | 'bad_request'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'not_enough'
  | 'locked'
  | 'quote_expired'
  | 'quote_mismatch'
  | 'declined'
  | 'on_hold'
  | 'rate_limited'
  | 'conflict'
  | 'provider_down'
  | 'spend_cap'
  | 'server_error';

/** Every error body. `message` is written to be shown to the user as is. */
export type ApiError = {
  error: {
    code: ApiErrorCode;
    message: string;
    /** For not_enough: how much is missing. */
    shortBy?: { seconds: number; previews: number };
    /** For on_hold. */
    holdUntil?: string;
  };
};

/* ------------------------------------------------------------------- auth */

export type AnonymousAuthRequest = { deviceId: string; deviceCheckToken?: string; tz?: string };
export type AppleAuthRequest = { identityToken: string; anonymousToken?: string };
export type GoogleAuthRequest = { idToken: string; anonymousToken?: string };
export type EmailStartRequest = { email: string };
/** `devCode` is only present when the server echoes codes in development (EMAIL_DEV_ECHO). */
export type EmailStartResponse = { sent: true; devCode?: string };
export type EmailVerifyRequest = { email: string; code: string; anonymousToken?: string };
export type AuthResponse = {
  userId: string;
  token: string;
  /** True when this sign-in created the account. */
  isNew: boolean;
  /** Set when an anonymous account was merged into an existing one (ACT-05). */
  merged?: { clips: number; seconds: number };
};

/* ------------------------------------------------------------ me & plans */

export type Balance = {
  /** Total seconds you can spend now (free + plan + purchased). */
  seconds: number;
  freeSecondsToday: number;
  planSeconds: number;
  purchasedSeconds: number;
  /** Total previews you can spend now. */
  previews: number;
  previewsToday: number;
  planPreviews: number;
  missRefundsLeft: number;
  missRefundsCap: number;
  /** When the free allowance refreshes (the user's next local midnight). */
  resetsAt: string;
  /** When plan seconds reset (renewal), if on a plan. */
  planResetsAt?: string;
  /** When the miss-refund allowance resets. */
  missResetsAt?: string;
};

export type Limits = { maxDurationS: DurationS; tiers: Tier[]; watermark: boolean; previewsPerSet: number };

export type PlanCatalogEntry = { id: 'plus' | 'pro'; secondsPerMonth: number; previewsPerMonth: number; maxDurationS: DurationS; tiers: Tier[]; missRefundsPerMonth: number };
export type PackCatalogEntry = { productId: string; seconds: number };
export type Catalog = {
  free: { secondsPerDay: number; previewsPerDay: number; maxDurationS: DurationS; missRefundsPerWeek: number; welcomePreviews: number };
  plans: PlanCatalogEntry[];
  packs: PackCatalogEntry[];
  /** Seconds of balance charged per second of video. */
  tierRates: Record<Tier, number>;
};

export type Me = {
  userId: string;
  plan: PlanId;
  renewsAt?: string;
  /** False after cancellation: the plan ends at renewsAt. */
  willRenew: boolean;
  billingIssue: boolean;
  store?: 'app_store' | 'play_store' | 'sandbox';
  productId?: string;
  signedIn: boolean;
  identity?: { provider: 'apple' | 'google' | 'email'; email?: string };
  balance: Balance;
  limits: Limits;
  consents: { photoRules?: string };
  /** Account-level hold (SAFE-02). Creating is paused; library and exports still work. */
  hold?: { until: string; reason: string };
  /** Why the miss-refund cap was lowered, if it was (RES-03 abuse signal). */
  missCapNote?: string;
  prefs: { improveModel: boolean };
  firstKeptAt?: string;
  deletionScheduledFor?: string;
  catalog: Catalog;
};

export type UpdateMeRequest = { improveModel?: boolean; tz?: string };

/* ---------------------------------------------------------------- uploads */

export type UploadRequest = { contentType: 'image/jpeg' | 'image/png' | 'image/heic'; bytes: number };
/** `putUrl` accepts a raw PUT of the bytes for 15 minutes (presigned on S3; on our disk store it is a signed URL). */
export type UploadResponse = { assetId: string; putUrl: string };
export type UploadCompleteResponse = { assetId: string; w: number; h: number; url: string };

/* ------------------------------------------------------------ quote/check */

export type QuoteKind = 'previews' | 'render' | 'image' | 'edit';
export type QuoteRequest = {
  kind: QuoteKind;
  tier?: Tier;
  durationS?: DurationS;
  aspect: Aspect;
  audio?: boolean;
  /** previews: how many tiles (default 4). */
  count?: number;
  /** image: an HD still (3 previews) instead of a standard one (1). */
  hd?: boolean;
};
export type BucketSplit = { free: number; plan: number; purchased: number };
export type QuoteResponse = {
  quoteId: string;
  kind: QuoteKind;
  seconds: number;
  previews: number;
  enough: boolean;
  /** In the quote's unit (seconds for render, previews otherwise). */
  shortBy?: number;
  /** Which buckets would pay, in spend order (free, then plan, then purchased). */
  uses: BucketSplit;
  /** Seconds or previews left after this. */
  balanceAfter: number;
  /** Seconds charged per second of video for this tier. */
  rate: number;
  /** Set when the plan does not allow this (Best on Free, clips over the plan's length). */
  locked?: { reason: 'tier' | 'duration'; message: string };
  expiresAt: string;
};

export type PreflightDecision = 'allow' | 'reroute' | 'decline';
export type PreflightRequest = {
  quoteId: string;
  prompt: string;
  motionPrompt?: string;
  referenceAssetIds: string[];
  sourceAssetId?: string;
  previewId?: string;
  /** Another take or a Draft made in Standard: the new clip starts from this one's still. */
  parentRenderId?: string;
  mode: ComposerMode;
};
export type PreflightResponse = {
  decision: PreflightDecision;
  reasons: { code: string; message: string }[];
  suggestions: { label: string; prompt?: string }[];
  model: { tier: Tier; id: string; name: string; note?: string };
  promptSent: string;
};

/* --------------------------------------------------------------- previews */

export type PreviewsRequest = {
  prompt: string;
  mode: Mode;
  aspect: Aspect;
  styleChips?: StyleChip[];
  referenceAssetIds?: string[];
  ideaId?: string;
};

export type PreviewTile = {
  previewId: string;
  ideaId: string;
  index: number;
  version: number;
  framePrompt: string;
  motionPrompt: string;
  status: 'pending' | 'ready' | 'failed';
  url?: string;
  w?: number;
  h?: number;
};

/** Server-sent events from POST /v1/previews, one JSON object per `data:` line. */
export type PreviewEvent =
  | { type: 'plan'; ideaId: string; framePrompts: string[]; motionPrompts: string[]; previewIds: string[]; charged: number }
  | { type: 'tile'; index: number; previewId: string; url: string; w: number; h: number }
  | { type: 'tile_failed'; index: number; previewId: string; message: string; refunded: number }
  | { type: 'done'; ideaId: string; previewsLeft: number; previewsLeftToday: number }
  | { type: 'error'; code: ApiErrorCode; message: string };

export type RerollRequest = { prompt?: string };
export type RerollResponse = { previewId: string; index: number; version: number; url: string; w: number; h: number; previewsLeftToday: number; previewsLeft: number };
/** PRV-02 "More like this": keeps the chosen tile and makes three new takes around it. */
export type MoreLikeThisResponse = { tiles: PreviewTile[]; previewsLeftToday: number; previewsLeft: number };

export type Idea = {
  id: string;
  mode: Mode;
  prompt: string;
  aspect: Aspect;
  styleChips: StyleChip[];
  createdAt: string;
  /** The current version of each of the four slots. */
  slots: PreviewTile[];
  /** Every version ever made, newest first (re-rolls keep old ones). */
  history: PreviewTile[];
  renders: RenderStatus[];
  images: ImageResult[];
};

/* ---------------------------------------------------------------- renders */

export type RenderRequest = {
  quoteId: string;
  ideaId?: string;
  previewId?: string;
  sourceAssetId?: string;
  prompt: string;
  motionPrompt?: string;
  tier: Tier;
  durationS: DurationS;
  aspect: Aspect;
  audio: boolean;
  /** Another take or an extend starts from this render. */
  parentRenderId?: string;
  templateId?: string;
};

export type RenderStatus = {
  id: string;
  ideaId?: string;
  previewId?: string;
  status: RenderState;
  progress?: number;
  etaS?: number;
  stage?: string;
  prompt: string;
  motionPrompt?: string;
  promptSent?: string;
  tier: Tier;
  durationS: number;
  aspect: Aspect;
  audio: boolean;
  model: string;
  modelName: string;
  /** Clean clip for on-screen playback. */
  videoUrl?: string;
  /** What Save and Share use: has a small corner mark on Free (RES-02). */
  exportUrl?: string;
  posterUrl?: string;
  /** The poster frame's asset id, so the clip can be used as a reference (RES-05). */
  posterAssetId?: string;
  stillUrl?: string;
  w?: number;
  h?: number;
  chargedSeconds: number;
  /** Which buckets paid for it. */
  chargedFrom: BucketSplit;
  refund?: { seconds: number; reason: string; at: string; kind: 'failure' | 'miss' | 'cancel' };
  error?: { code: string; message: string };
  createdAt: string;
  readyAt?: string;
  keptAt?: string;
  watermarkedExport: boolean;
  /** Whether "Not what you asked for?" can refund it right now, and if not, why. */
  miss: { allowed: boolean; reason?: string; refundsLeft: number };
  /** A free retry is available once after a failure (GEN-03). */
  retryAvailable: boolean;
  favorite: boolean;
};

export type RenderCreateResponse = { renderId: string; status: 'queued'; chargedSeconds: number; balance: Balance };
export type KeepRequest = { action: KeepAction };
export type MissRequest = { reason: MissReason; note?: string };
export type MissResponse = { refundedSeconds: number; balance: Balance; missRefundsLeft: number };
export type FeedbackRequest = { thumbs: 'up' | 'down'; reason?: MissReason; note?: string };

/* ----------------------------------------------------------------- images */

export type ImageRequest = { previewId?: string; prompt: string; aspect: Aspect; mode: 'image' | 'poster'; hd: boolean; referenceAssetIds?: string[]; ideaId?: string };
export type ImageResult = { assetId: string; ideaId?: string; url: string; exportUrl: string; w: number; h: number; chargedPreviews: number; mode: 'image' | 'poster'; prompt: string; createdAt: string; favorite: boolean };
export type EditRequest = { assetId: string; op: 'replace' | 'remove'; maskPngBase64: string; prompt?: string };
export type EditResponse = { assetId: string; url: string; chargedPreviews: number; w: number; h: number };
export type PromptHelpRequest = { prompt: string; mode: ComposerMode };
export type PromptHelpResponse = { options: string[] };

/* ---------------------------------------------------------------- library */

/** `deleted` lists Recently deleted (kept 30 days, LIB-04). */
export type LibraryFilter = 'all' | 'video' | 'image' | 'poster' | 'favorite' | 'deleted';
export type LibraryItem = {
  id: string;
  kind: 'video' | 'image' | 'poster' | 'previews';
  ideaId?: string;
  thumbUrl?: string;
  mediaUrl?: string;
  durationS?: number;
  status: 'rendering' | 'ready' | 'failed' | 'refunded';
  progress?: number;
  favorite: boolean;
  prompt: string;
  aspect: Aspect;
  createdAt: string;
  deletedAt?: string;
};
export type LibraryPage = { items: LibraryItem[]; nextCursor?: string };
export type LibraryDetail = LibraryItem & {
  /** What Save and Share use (marked on Free). */
  exportUrl?: string;
  /** The image itself, or a clip's poster frame: usable as a reference (LIB-02 Reuse). */
  referenceAssetId?: string;
  promptSent?: string;
  tier?: Tier;
  model?: string;
  modelName?: string;
  cost: { seconds: number; previews: number };
  refund?: { seconds: number; reason: string; at: string };
  previewId?: string;
  renderId?: string;
};
export type LibraryPatch = { favorite?: boolean };

/* ----------------------------------------------------------------- ledger */

/**
 * One row per event. A charge that drew from more than one bucket is one row whose `parts`
 * add up to `seconds`/`previews`; `bucket` is the first bucket it drew from.
 */
export type LedgerEntry = {
  id: string;
  at: string;
  kind: LedgerKind;
  seconds: number;
  previews: number;
  bucket: Bucket;
  label: string;
  parts: { bucket: Bucket; seconds: number; previews: number }[];
  refId?: string;
  thumbUrl?: string;
};
export type LedgerPage = { entries: LedgerEntry[]; nextCursor?: string };

/** Debug builds only: simulates a store purchase through the same grant path as the RevenueCat webhook. */
export type SandboxPurchaseRequest = { productId: string; action?: 'purchase' | 'cancel' | 'expire' | 'renew' | 'billing_issue' };

/* ------------------------------------------------------------------ ideas */

export type InspirationItem = { id: string; mediaUrl: string; posterUrl: string; prompt: string; mode: Mode; aspect: Aspect; tags: string[]; title: string; animateLikeThis: boolean; tier: Tier; durationS: DurationS };
export type TemplateItem = { id: string; title: string; demoUrl: string; posterUrl: string; needs: { photos: number }; durationS: DurationS; tier: Tier; seconds: number; prompt: string; aspect: Aspect };

/* ------------------------------------------------- safety, account, misc */

export type ConsentRequest = { kind: 'photo_rules'; version: string };
export type ConsentResponse = { acceptedAt: string };
export type ReportRequest = { assetId: string; reason: ReportReason; note?: string };
export type DeviceRequest = { expoPushToken: string };
export type SupportRequest = { message: string; email?: string; lastRenderId?: string };
export type AccountExportResponse = { url: string };
export type AccountDeleteResponse = { scheduledFor: string };
