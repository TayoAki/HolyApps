import type { Aspect, Bucket, Mode, PlanId, RenderState, StyleChip, Tier } from '../contract.js';
import type { LedgerRow } from '../billing/ledger-core.js';

/**
 * Persistence interfaces. The server only talks to `Store`; `SqliteStore` implements it on
 * node:sqlite. A Postgres adapter implements the same interface (see README "Storage"): every
 * method is already async, and `tx` maps to BEGIN/COMMIT on one pooled client.
 * Times are epoch milliseconds.
 */

export type UserRow = {
  id: string;
  createdAt: number;
  deviceId: string | null;
  tz: string;
  appleSub: string | null;
  googleSub: string | null;
  email: string | null;
  identityProvider: 'apple' | 'google' | 'email' | null;
  plan: PlanId;
  productId: string | null;
  store: 'app_store' | 'play_store' | 'sandbox' | null;
  /** Start of the current subscription; monthly plan periods count from here. */
  planAnchorAt: number | null;
  planExpiresAt: number | null;
  willRenew: boolean;
  billingIssueAt: number | null;
  rcOriginalTxn: string | null;
  holdUntil: number | null;
  holdReason: string | null;
  missCapOverride: number | null;
  missCapNote: string | null;
  missCapUntil: number | null;
  improveModel: boolean;
  firstKeptAt: number | null;
  mergedInto: string | null;
  deletedAt: number | null;
  deleteScheduledFor: number | null;
  photoRulesAt: number | null;
  photoRulesVersion: string | null;
  tokenVersion: number;
};

export type DeviceRow = { id: string; userId: string; deviceCheckHash: string | null; expoPushToken: string | null; createdAt: number; updatedAt: number };

export type QuoteRow = {
  id: string;
  userId: string;
  kind: 'previews' | 'render' | 'image' | 'edit';
  tier: Tier | null;
  durationS: number | null;
  aspect: Aspect;
  audio: boolean;
  count: number | null;
  hd: boolean;
  seconds: number;
  previews: number;
  createdAt: number;
  expiresAt: number;
  usedAt: number | null;
  preflightDecision: 'allow' | 'reroute' | 'decline' | null;
  preflightModel: string | null;
  promptSent: string | null;
};

export type IdeaRow = {
  id: string;
  userId: string;
  mode: Mode;
  prompt: string;
  aspect: Aspect;
  styleChips: StyleChip[];
  createdAt: number;
  deletedAt: number | null;
  favorite: boolean;
};

export type PreviewRow = {
  id: string;
  ideaId: string;
  userId: string;
  idx: number;
  version: number;
  framePrompt: string;
  motionPrompt: string;
  model: string | null;
  assetId: string | null;
  costUsd: number;
  status: 'pending' | 'ready' | 'failed';
  error: string | null;
  chargeRef: string;
  createdAt: number;
};

export type RenderRow = {
  id: string;
  userId: string;
  ideaId: string | null;
  previewId: string | null;
  sourceAssetId: string | null;
  parentRenderId: string | null;
  retryOf: string | null;
  templateId: string | null;
  tier: Tier;
  durationS: number;
  aspect: Aspect;
  audio: boolean;
  prompt: string;
  motionPrompt: string | null;
  promptSent: string;
  model: string;
  seed: number | null;
  providerJobId: string | null;
  status: RenderState;
  stage: string | null;
  progress: number | null;
  chargedSeconds: number;
  costUsd: number;
  videoAssetId: string | null;
  exportAssetId: string | null;
  posterAssetId: string | null;
  stillAssetId: string | null;
  errorCode: string | null;
  errorMessage: string | null;
  keptAt: number | null;
  readyAt: number | null;
  refundedAt: number | null;
  refundReason: string | null;
  refundKind: 'failure' | 'miss' | 'cancel' | null;
  refundSeconds: number;
  missReason: string | null;
  missNote: string | null;
  favorite: boolean;
  thumbs: 'up' | 'down' | null;
  deletedAt: number | null;
  createdAt: number;
  updatedAt: number;
  submittedAt: number | null;
  notifiedAt: number | null;
  watermarkedExport: boolean;
};

export type AssetKind = 'upload' | 'preview' | 'image' | 'poster' | 'video' | 'export' | 'still' | 'reference' | 'edit';
export type AssetRow = {
  id: string;
  userId: string;
  kind: AssetKind;
  storageKey: string | null;
  contentType: string;
  w: number | null;
  h: number | null;
  durationMs: number | null;
  bytes: number | null;
  watermarked: boolean;
  ideaId: string | null;
  previewId: string | null;
  mode: Mode | null;
  prompt: string | null;
  chargedPreviews: number;
  favorite: boolean;
  deletedAt: number | null;
  createdAt: number;
  /** Free-form metadata, e.g. which bundled sample a mock output came from. */
  meta: Record<string, unknown>;
};

export type MissClaimRow = { id: string; renderId: string; userId: string; reason: string; note: string | null; seconds: number; createdAt: number };
export type ReportRow = { id: string; userId: string; assetId: string; reason: string; note: string | null; status: string; createdAt: number };
export type EmailCodeRow = { email: string; codeHash: string; expiresAt: number; attempts: number; createdAt: number };
export type ProviderCallRow = { id: string; at: number; day: string; kind: string; model: string; costUsd: number; estimated: boolean; refId: string | null };

export type LedgerPageQuery = { userId: string; before?: { at: number; id: string }; limit: number };

export interface Repos {
  meta: { get(key: string): Promise<string | null>; set(key: string, value: string): Promise<void> };

  users: {
    insert(row: UserRow): Promise<void>;
    get(id: string): Promise<UserRow | null>;
    byAppleSub(sub: string): Promise<UserRow | null>;
    byGoogleSub(sub: string): Promise<UserRow | null>;
    byEmail(email: string): Promise<UserRow | null>;
    update(id: string, patch: Partial<UserRow>): Promise<void>;
    /** ACT-05 merge: moves ideas, previews, renders, assets, miss claims, consents and devices. Returns clips moved. */
    moveContent(fromUser: string, toUser: string): Promise<{ clips: number; images: number }>;
  };

  devices: {
    get(id: string): Promise<DeviceRow | null>;
    upsert(row: DeviceRow): Promise<void>;
    forUser(userId: string): Promise<DeviceRow[]>;
    /** Free daily grant guard: one user per device per local day. Returns the user that holds the claim. */
    claimFreeDay(deviceId: string, day: string, userId: string): Promise<string>;
  };

  ledger: {
    insert(row: LedgerRow): Promise<void>;
    byIdem(key: string): Promise<LedgerRow | null>;
    /** Rows of lots that are still live at `now`. */
    live(userId: string, now: number): Promise<LedgerRow[]>;
    /** Rows of lots that have expired by `now` and still sum to something. */
    unswept(userId: string, now: number): Promise<LedgerRow[]>;
    byRef(userId: string, refType: string, refId: string): Promise<LedgerRow[]>;
    bySources(sourceIds: string[]): Promise<LedgerRow[]>;
    all(userId: string): Promise<LedgerRow[]>;
    page(q: LedgerPageQuery): Promise<LedgerRow[]>;
    reassign(fromUser: string, toUser: string, onlyIds: string[]): Promise<void>;
  };

  quotes: { insert(row: QuoteRow): Promise<void>; get(id: string): Promise<QuoteRow | null>; update(id: string, patch: Partial<QuoteRow>): Promise<void> };

  ideas: {
    insert(row: IdeaRow): Promise<void>;
    get(id: string): Promise<IdeaRow | null>;
    update(id: string, patch: Partial<IdeaRow>): Promise<void>;
    forUser(userId: string): Promise<IdeaRow[]>;
  };

  previews: {
    insert(row: PreviewRow): Promise<void>;
    get(id: string): Promise<PreviewRow | null>;
    update(id: string, patch: Partial<PreviewRow>): Promise<void>;
    forIdea(ideaId: string): Promise<PreviewRow[]>;
  };

  renders: {
    insert(row: RenderRow): Promise<void>;
    get(id: string): Promise<RenderRow | null>;
    update(id: string, patch: Partial<RenderRow>): Promise<void>;
    byProviderJob(jobId: string): Promise<RenderRow | null>;
    forUser(userId: string): Promise<RenderRow[]>;
    forIdea(ideaId: string): Promise<RenderRow[]>;
    active(): Promise<RenderRow[]>;
    retryOf(renderId: string): Promise<RenderRow | null>;
  };

  assets: {
    insert(row: AssetRow): Promise<void>;
    get(id: string): Promise<AssetRow | null>;
    update(id: string, patch: Partial<AssetRow>): Promise<void>;
    forUser(userId: string): Promise<AssetRow[]>;
  };

  missClaims: { insert(row: MissClaimRow): Promise<void>; forUserSince(userId: string, since: number): Promise<MissClaimRow[]> };
  consents: { insert(userId: string, kind: string, version: string, at: number): Promise<void> };
  reports: { insert(row: ReportRow): Promise<void> };
  feedback: { insert(row: { id: string; userId: string; renderId: string; thumbs: string; reason: string | null; note: string | null; createdAt: number }): Promise<void> };
  support: { insert(row: { id: string; userId: string; message: string; email: string | null; lastRenderId: string | null; createdAt: number }): Promise<void> };
  /** Webhook deliveries already processed (idempotency by provider event id). Returns false if seen. */
  webhooks: { markSeen(id: string, source: string, type: string, at: number): Promise<boolean> };
  emailCodes: { put(row: EmailCodeRow): Promise<void>; get(email: string): Promise<EmailCodeRow | null>; delete(email: string): Promise<void> };
  providerCalls: { insert(row: ProviderCallRow): Promise<void>; update(id: string, patch: Partial<ProviderCallRow>): Promise<void>; sumForDay(day: string): Promise<number> };
  declines: { add(userId: string, at: number): Promise<void>; countSince(userId: string, since: number): Promise<number> };
}

export interface Store extends Repos {
  /** Runs `fn` atomically. Inside, use only the `tx` repos passed in. */
  tx<T>(fn: (tx: Repos) => Promise<T>): Promise<T>;
  close(): void;
}

export type { Bucket };
