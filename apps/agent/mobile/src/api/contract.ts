/**
 * Offload API contract. This file is copied exactly between
 * `mobile/src/api/contract.ts` and `server/src/contract.ts`. Change both together.
 *
 * All JSON over HTTPS with `Authorization: Bearer <session token>`.
 * Errors are `{ "error": { "code": string, "message": string } }`; `message` is written for people.
 */

/* ------------------------------------------------------------------ basics */

export type Plan = 'free' | 'plus' | 'pro';
export type Mode = 'auto' | 'fast' | 'best';
export type Locale = 'en' | 'zh-Hans';
export type WorkType = 'research' | 'spreadsheets' | 'slides' | 'writing' | 'other';
export type OutputKind = 'pdf' | 'docx' | 'xlsx' | 'pptx' | 'md' | 'csv';
export type FileKind = OutputKind | 'image' | 'txt' | 'upload';
export type StepKind = 'search' | 'read' | 'analyze' | 'write' | 'render' | 'ask';
export type TaskStatus = 'draft' | 'queued' | 'running' | 'needs_you' | 'done' | 'failed' | 'canceled';
export type StepStatus = 'pending' | 'running' | 'done' | 'warning' | 'skipped';
export type FailureReason = 'input_unreadable' | 'source_blocked' | 'budget_exhausted' | 'model_error' | 'render_error' | 'timeout' | 'canceled';
export type Provider = 'apple' | 'google' | 'email';

export type ApiErrorCode =
  | 'bad_request'
  | 'unauthorized'
  | 'forbidden'
  | 'not_found'
  | 'conflict'
  | 'rate_limited'
  | 'code_invalid'
  | 'code_expired'
  | 'auth_failed'
  | 'payment_required'
  | 'insufficient_credits'
  | 'parallel_limit'
  | 'plan_required'
  | 'unsupported_file'
  | 'too_large'
  | 'no_speech'
  | 'service_busy'
  | 'model_error'
  | 'server_error';

export type ApiError = { error: { code: ApiErrorCode; message: string } };

/* -------------------------------------------------------------------- auth */

export type User = {
  id: string;
  email: string | null;
  name: string | null;
  workType: WorkType | null;
  workRole: string | null;
  locale: Locale;
  timezone: string;
  providers: Provider[];
  createdAt: string;
};

export type AppleAuthRequest = { identityToken: string; nonce: string; fullName?: string | null };
export type GoogleAuthRequest = { idToken: string };
export type EmailStartRequest = { email: string; locale?: Locale };
export type EmailStartResponse = { sent: true; resendInSec: number };
export type EmailVerifyRequest = { email: string; code: string; referralCode?: string };
export type AuthResponse = { token: string; user: User; isNew: boolean };

/* ---------------------------------------------------------------------- me */

export type CreditBuckets = { monthly: number; packs: number; starter: number; referral: number };

export type Credits = {
  /** Spendable now: buckets minus credits held by queued and running tasks. */
  balance: number;
  held: number;
  buckets: CreditBuckets;
  monthlyGrant: number;
  renewsAt: string | null;
  starterLeft: number;
  /** The next task is free (first task, up to `freeTaskCap` credits). */
  firstTaskFree: boolean;
  freeTaskCap: number;
  /** True at or below 15% of the monthly grant (or of the starter credits on Free). */
  low: boolean;
};

export type Limits = { parallelTasks: number; schedules: number; modes: Mode[] };

export type Subscription = {
  plan: Plan;
  period: 'monthly' | 'annual' | null;
  productId: string | null;
  willRenew: boolean;
  expiresAt: string | null;
  inTrial: boolean;
};

export type Prefs = { mode: Mode; autoDeleteDays: 30 | 90 | null; outputLanguage: 'auto' | Locale };

export type MeResponse = {
  user: User;
  plan: Plan;
  credits: Credits;
  limits: Limits;
  locale: Locale;
  subscription: Subscription;
  prefs: Prefs;
  running: number;
  needsYou: number;
  referralCode: string;
};

export type PatchMeRequest = {
  workType?: WorkType | null;
  workRole?: string | null;
  locale?: Locale;
  timezone?: string;
  name?: string;
  prefs?: Partial<Prefs>;
};

export type DeleteMeRequest = { confirm: 'DELETE' };

/* ------------------------------------------------------------ uploads, voice */

export type UploadResponse = { fileId: string; name: string; mime: string; size: number; pages?: number; kind: FileKind; previewUrl?: string | null };
export type VoiceResponse = { text: string };

/* -------------------------------------------------------------------- plan */

export type PlanRequest = {
  prompt: string;
  fileIds: string[];
  links: string[];
  mode: Mode;
  templateId?: string;
  /** Use the template's bundled sample inputs (ACT-06). */
  useSample?: boolean;
  locale: Locale;
  outputLanguage?: 'auto' | Locale;
};

export type PlanStep = { id: string; title: string; kind: StepKind };
export type PlannedOutput = { kind: OutputKind; name: string };
export type Estimate = { creditsLow: number; creditsHigh: number; minutes: number };
export type Clarify = { id: string; question: string; options: string[] };

export type PlanResponse = {
  draftId: string;
  title: string;
  steps: PlanStep[];
  outputs: PlannedOutput[];
  estimate: Estimate;
  /** Estimate of the same plan on Fast, when the current mode isn't Fast. */
  fastEstimate: Estimate | null;
  free: boolean;
  clarify?: Clarify[];
  refusal?: { reason: string; suggestions: string[] } | null;
  mode: Mode;
  outputLanguage: Locale;
  balance: number;
  /** False when the high estimate is above the spendable balance (and the task isn't free). */
  canAfford: boolean;
  parallel: { running: number; limit: number };
  /** Inputs the plan will use, with names, so the sheet can list them. */
  inputs: { fileId: string; name: string; kind: FileKind }[];
  /** For follow-ups (RUN-09): the task this draft belongs to. */
  taskId?: string | null;
  inputsPending?: boolean;
};

export type StartTaskRequest = {
  draftId: string;
  answers?: Record<string, string>;
  editedSteps?: string[];
  title?: string;
  /** Accept waiting when the parallel limit is reached. */
  queue?: boolean;
};

/* -------------------------------------------------------------------- task */

export type ToolCall = { id: string; tool: string; label: string; at: string; status: 'running' | 'done' | 'failed' };

export type Step = {
  id: string;
  idx: number;
  runVersion: number;
  title: string;
  kind: StepKind;
  status: StepStatus;
  detail: string | null;
  startedAt: string | null;
  endedAt: string | null;
  toolCalls: ToolCall[];
  fileIds: string[];
};

export type Question = {
  id: string;
  taskId: string;
  prompt: string;
  options: string[];
  default: string | null;
  answer: string | null;
  answeredBy: 'user' | 'default' | 'skip' | null;
  deadlineAt: string;
  decidedAt: string | null;
  createdAt: string;
};

export type ApprovalKind = 'spend' | 'use_file' | 'replace';

export type Approval = {
  id: string;
  taskId: string;
  kind: ApprovalKind;
  title: string;
  detail: string;
  approveLabel: string;
  denyLabel: string;
  extraCredits: number | null;
  decision: 'approve' | 'deny' | null;
  decidedAt: string | null;
  createdAt: string;
};

export type FileRef = {
  id: string;
  name: string;
  mime: string;
  kind: FileKind;
  size: number;
  pages: number | null;
  origin: 'upload' | 'output';
  taskId: string | null;
  taskTitle: string | null;
  runVersion: number | null;
  createdAt: string;
  previewUrl: string | null;
  linkActive: boolean;
};

export type Source = { n: number; title: string; url: string; publisher: string; quote: string };

export type Cost = { held: number; charged: number; refunded: number };

export type RunSummary = {
  id: string;
  version: number;
  status: TaskStatus;
  prompt: string | null;
  changed: string | null;
  estimate: Estimate;
  cost: Cost;
  free: boolean;
  createdAt: string;
  finishedAt: string | null;
  outputIds: string[];
};

export type Failure = { reason: FailureReason; message: string; refunded: number; partial: boolean; canRetry: boolean };

export type Task = {
  id: string;
  title: string;
  prompt: string;
  status: TaskStatus;
  mode: Mode;
  createdAt: string;
  updatedAt: string;
  startedAt: string | null;
  finishedAt: string | null;
  favourite: boolean;
  archived: boolean;
  scheduleId: string | null;
  templateId: string | null;
  steps: Step[];
  questions: Question[];
  approvals: Approval[];
  inputs: FileRef[];
  outputs: FileRef[];
  cost: Cost;
  runs: RunSummary[];
  version: number;
  headline: string | null;
  followUps: string[];
  failure: Failure | null;
  partial: boolean;
  rating: number | null;
  sources: Source[];
  estimate: Estimate;
  free: boolean;
  elapsedMs: number;
  notes: { id: string; text: string; at: string; read: boolean }[];
  /** Live state for the "Still working" line: ms since the last server event. */
  lastEventAt: string | null;
};

export type TaskSummary = {
  id: string;
  title: string;
  status: TaskStatus;
  mode: Mode;
  createdAt: string;
  updatedAt: string;
  finishedAt: string | null;
  favourite: boolean;
  scheduleId: string | null;
  step: { idx: number; total: number; title: string; detail: string | null } | null;
  startedAt: string | null;
  mainOutput: { id: string; kind: FileKind; name: string } | null;
  headline: string | null;
  cost: Cost;
  free: boolean;
  question: Question | null;
  approval: Approval | null;
  failureReason: FailureReason | null;
  partial: boolean;
};

export type TaskListResponse = { items: TaskSummary[]; nextCursor: string | null };
export type TaskResponse = { task: Task };
export type AnswerRequest = { questionId: string; answer: string | null; skip?: boolean };
export type ApproveRequest = { approvalId: string; decision: 'approve' | 'deny' };
export type CancelRequest = { mode: 'deliver' | 'discard' };
export type CancelResponse = { task: Task; refunded: number };
export type FollowupRequest = { prompt: string; fileIds: string[] };
export type RunRequest = { draftId: string };
export type RateRequest = { stars: number; comment?: string };
export type NoteRequest = { text: string };
export type PatchTaskRequest = { favourite?: boolean; archived?: boolean; title?: string };
export type RetryRequest = Record<string, never>;

/* ------------------------------------------------------------- live events */

export type TaskEvent =
  | { type: 'status'; status: TaskStatus }
  | { type: 'step'; step: Step }
  | { type: 'log'; stepId: string; toolCall: ToolCall }
  | { type: 'question'; question: Question }
  | { type: 'approval'; approval: Approval }
  | { type: 'output'; file: FileRef; stepId: string | null }
  | { type: 'cost'; cost: Cost }
  | { type: 'done'; cost: Cost; headline: string | null }
  | { type: 'failed'; reason: FailureReason; message: string; refunded: number }
  | { type: 'heartbeat' };

/* ------------------------------------------------------------------- files */

export type DocInline = { text: string; sourceIds?: number[] };

export type DocBlock =
  | { type: 'paragraph'; text: string; sourceIds?: number[] }
  | { type: 'bullets'; ordered?: boolean; items: DocInline[] }
  | { type: 'table'; caption?: string; columns: string[]; rows: (string | number | null)[][]; totalRow?: boolean }
  | { type: 'callout'; title?: string; text: string }
  | { type: 'kpis'; items: { label: string; value: string }[] }
  | { type: 'chart'; chartId: string; caption?: string };

export type DocSection = { heading: string; blocks: DocBlock[] };

/** The structured document behind a PDF/DOCX (OUT-02, OUT-05). */
export type DocJson = {
  title: string;
  subtitle?: string;
  summary?: string;
  sections: DocSection[];
  sources?: Source[];
  /** Signed chart image URLs, by chartId, filled in by GET /v1/files/:id. */
  chartUrls?: Record<string, string>;
};

export type SheetColumnType = 'text' | 'number' | 'integer' | 'currency' | 'percent' | 'date';

export type SheetView = {
  name: string;
  columns: { header: string; type: SheetColumnType; currency?: string; formula?: string; total?: boolean }[];
  rows: (string | number | null)[][];
  /** Computed totals row (same length as columns), or null. */
  totals: (string | number | null)[] | null;
  /** Formulas shown in the cell sheet: [row][col] → "=SUM(B2:B9)". */
  formulas: Record<string, string>;
};

/** The table data behind an XLSX (OUT-03). */
export type TableJson = { title: string; sheets: SheetView[] };

export type DeckSlide = {
  layout: 'title' | 'section' | 'bullets' | 'two_column' | 'stat' | 'table' | 'chart' | 'quote';
  title: string;
  subtitle?: string;
  bullets?: string[];
  left?: { heading: string; bullets: string[] };
  right?: { heading: string; bullets: string[] };
  stats?: { value: string; label: string }[];
  columns?: string[];
  rows?: (string | number | null)[][];
  chartId?: string;
  quote?: string;
  attribution?: string;
  notes?: string;
};

export type DeckTheme = 'slate' | 'paper' | 'cobalt';

/** The deck behind a PPTX (OUT-04). */
export type DeckJson = { title: string; subtitle?: string; theme: DeckTheme; slides: DeckSlide[] };

export type FileResponse = {
  file: FileRef;
  url: string;
  /** Signed PNG URLs of every page (PDF/DOCX twin) or slide; 15 min. */
  pages: string[];
  pdfUrl: string | null;
  csvUrl: string | null;
  doc: DocJson | null;
  table: TableJson | null;
  deck: DeckJson | null;
  markdown: string | null;
  versions: { id: string; runVersion: number; createdAt: string }[];
};

export type FileListResponse = { items: FileRef[]; nextCursor: string | null };
export type LinkResponse = { url: string };
export type ThemeRequest = { theme: DeckTheme };

/* ----------------------------------------------------------------- credits */

export type LedgerReason = 'grant' | 'task' | 'refund' | 'pack' | 'referral' | 'hold' | 'expire';
export type LedgerItem = { id: string; at: string; delta: number; reason: LedgerReason; taskId: string | null; title: string; bucket: keyof CreditBuckets | null };
export type LedgerResponse = { items: LedgerItem[]; nextCursor: string | null };

/* ---------------------------------------------------------------- schedules */

export type ScheduleRule = { freq: 'daily' | 'weekly' | 'monthly'; byDay?: string[]; time: string; tz: string };
export type ScheduleRun = { taskId: string; status: TaskStatus; at: string; credits: number; mainOutputId: string | null };

export type Schedule = {
  id: string;
  taskId: string;
  title: string;
  rule: ScheduleRule;
  paused: boolean;
  pausedReason: 'user' | 'plan' | 'credits' | null;
  nextRunAt: string | null;
  lastRun: ScheduleRun | null;
  estimatePerRun: Estimate;
  createdAt: string;
};

export type ScheduleRequest = { rule: ScheduleRule };
export type ScheduleResponse = { schedule: Schedule };
export type ScheduleDetailResponse = { schedule: Schedule; runs: ScheduleRun[] };
export type ScheduleListResponse = { items: Schedule[] };
export type PatchScheduleRequest = { paused?: boolean; rule?: ScheduleRule };

/* ---------------------------------------------------------------- templates */

export type TemplateCategory = 'research' | 'spreadsheets' | 'slides' | 'writing' | 'sales' | 'admin';

export type Template = {
  id: string;
  title: string;
  subtitle: string;
  category: TemplateCategory;
  prompt: string;
  inputs: { key: string; label: string; kind: 'files' | 'text' }[];
  outputs: OutputKind[];
  typicalCredits: number;
  sample: { label: string } | null;
  workTypes: WorkType[];
  icon: string;
};

export type TemplateListResponse = { items: Template[] };

/* ------------------------------------------------------------ push, growth */

export type PushRegisterRequest = { expoPushToken: string; liveActivityPushToken?: string | null; platform: 'ios' | 'android' | 'web' };
export type ReferralResponse = { code: string; link: string; invited: number; earned: number; pending: number; reward: number; monthlyCap: number };
export type RedeemRequest = { code: string };
export type RedeemResponse = { credited: boolean; message: string };

/** Debug builds without RevenueCat keys: simulate a store purchase through the webhook path. */
export type DevPurchaseRequest = { productId: string; trial?: boolean; event?: 'INITIAL_PURCHASE' | 'RENEWAL' | 'NON_RENEWING_PURCHASE' | 'CANCELLATION' | 'EXPIRATION' };

/* ---------------------------------------------------------------- products */

export const PRODUCTS = {
  plusMonthly: 'com.holyapps.agent.plus.monthly',
  plusAnnual: 'com.holyapps.agent.plus.annual',
  proMonthly: 'com.holyapps.agent.pro.monthly',
  proAnnual: 'com.holyapps.agent.pro.annual',
  credits600: 'com.holyapps.agent.credits.600',
} as const;

export const PLAN_LIMITS: Record<Plan, Limits & { monthlyCredits: number }> = {
  free: { parallelTasks: 1, schedules: 0, modes: ['auto', 'fast'], monthlyCredits: 0 },
  plus: { parallelTasks: 3, schedules: 10, modes: ['auto', 'fast'], monthlyCredits: 1500 },
  pro: { parallelTasks: 10, schedules: 50, modes: ['auto', 'fast', 'best'], monthlyCredits: 4000 },
};

export const STARTER_CREDITS = 150;
export const FREE_TASK_CAP = 100;
export const TRIAL_CREDITS = 300;
export const PACK_CREDITS = 600;
export const REFERRAL_CREDITS = 200;
