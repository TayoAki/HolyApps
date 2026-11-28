import { File, UploadType } from 'expo-file-system';
import { Platform } from 'react-native';

import type {
  AnswerRequest,
  ApiErrorCode,
  ApproveRequest,
  AuthResponse,
  CancelResponse,
  DeckTheme,
  DevPurchaseRequest,
  EmailStartResponse,
  FileListResponse,
  FileResponse,
  LedgerResponse,
  LinkResponse,
  Locale,
  MeResponse,
  PatchMeRequest,
  PatchScheduleRequest,
  PatchTaskRequest,
  PlanRequest,
  PlanResponse,
  PushRegisterRequest,
  RedeemResponse,
  ReferralResponse,
  ScheduleDetailResponse,
  ScheduleListResponse,
  ScheduleResponse,
  ScheduleRule,
  StartTaskRequest,
  TaskListResponse,
  TaskResponse,
  TemplateListResponse,
  UploadResponse,
  User,
  VoiceResponse,
} from '@/src/api/contract';
import { config } from '@/src/config';
import { t } from '@/src/i18n';
import { getSession } from '@/src/store/session';

export class ApiError extends Error {
  constructor(
    public code: ApiErrorCode | 'offline' | 'timeout',
    message: string,
    public status = 0,
    public retryAfter: number | null = null,
  ) {
    super(message);
  }
}

/**
 * Copy for an error. Server messages are written for people ("Needs ~45 credits · You have 20"),
 * so they are shown as is; transport failures get our own sentence. Never a raw error string.
 */
export function friendlyError(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.code === 'offline') return t('errors.offline');
    if (e.code === 'timeout') return t('errors.timeout');
    if (e.code === 'unauthorized') return t('errors.unauthorized');
    if (e.code === 'server_error' && !e.message) return t('errors.server');
    return e.message || t('errors.server');
  }
  return t('common.error');
}

function headers(extra: Record<string, string> = {}): Record<string, string> {
  const token = getSession().token;
  return { 'X-Client': `offload-${Platform.OS}/${config.version}`, ...(token ? { Authorization: `Bearer ${token}` } : {}), ...extra };
}

async function parse<T>(res: Response | { status: number; body: string; headers?: Headers }): Promise<T> {
  const text = 'text' in res && typeof res.text === 'function' ? await res.text() : (res as { body: string }).body;
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* fall through */
  }
  const ok = res.status >= 200 && res.status < 300;
  if (!ok) {
    const err = (json as { error?: { code?: ApiErrorCode; message?: string } } | null)?.error;
    if (res.status === 401) getSession().signOut();
    const retry = 'headers' in res && res.headers ? Number(res.headers.get('retry-after')) || null : null;
    throw new ApiError(err?.code ?? (res.status === 404 ? 'not_found' : 'server_error'), err?.message ?? '', res.status, retry);
  }
  getSession().setOffline(false);
  return json as T;
}

async function request<T>(path: string, init: { method?: string; body?: unknown; timeoutMs?: number } = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), init.timeoutMs ?? 30_000);
  let res: Response;
  try {
    res = await fetch(`${config.apiUrl}${path}`, {
      method: init.method ?? (init.body !== undefined ? 'POST' : 'GET'),
      headers: headers(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: controller.signal,
    });
  } catch (e) {
    const timeout = (e as Error).name === 'AbortError';
    if (!timeout) getSession().setOffline(true);
    throw new ApiError(timeout ? 'timeout' : 'offline', (e as Error).message);
  } finally {
    clearTimeout(timer);
  }
  return parse<T>(res);
}

/** Multipart upload. Native uses a background URL session (keeps going with the phone locked); web posts FormData. */
async function upload<T>(path: string, field: string, file: { uri: string; name: string; mime: string }, onProgress?: (f: number) => void): Promise<T> {
  if (Platform.OS === 'web') {
    let blob: Blob;
    try {
      blob = await (await fetch(file.uri)).blob();
    } catch {
      throw new ApiError('bad_request', t('common.error'));
    }
    const fd = new FormData();
    fd.append(field, blob, file.name);
    let res: Response;
    try {
      res = await fetch(`${config.apiUrl}${path}`, { method: 'POST', headers: headers(), body: fd });
    } catch (e) {
      getSession().setOffline(true);
      throw new ApiError('offline', (e as Error).message);
    }
    onProgress?.(1);
    return parse<T>(res);
  }
  let result;
  try {
    result = await new File(file.uri).upload(`${config.apiUrl}${path}`, {
      httpMethod: 'POST',
      uploadType: UploadType.MULTIPART,
      fieldName: field,
      mimeType: file.mime,
      headers: headers(),
      sessionType: 'background',
      onProgress: onProgress ? (p) => p.totalBytes && onProgress(p.bytesSent / p.totalBytes) : undefined,
    });
  } catch (e) {
    throw new ApiError('offline', (e as Error).message);
  }
  return parse<T>({ status: result.status, body: result.body });
}

const enc = encodeURIComponent;

export const api = {
  health: () => request<{ ok: boolean }>('/health', { timeoutMs: 8000 }),

  // ACT-02
  emailStart: (email: string, locale: Locale) => request<EmailStartResponse>('/v1/auth/email/start', { body: { email, locale } }),
  emailVerify: (email: string, code: string, locale: Locale, referralCode?: string) => request<AuthResponse>('/v1/auth/email/verify', { body: { email, code, locale, ...(referralCode ? { referralCode } : {}) } }),
  apple: (identityToken: string, nonce: string, fullName: string | null, locale: Locale) => request<AuthResponse>('/v1/auth/apple', { body: { identityToken, nonce, fullName, locale } }),
  google: (idToken: string, locale: Locale) => request<AuthResponse>('/v1/auth/google', { body: { idToken, locale } }),
  signOut: () => request<{ ok: boolean }>('/v1/auth/signout', { body: {} }),

  // ACC-01, ACC-05
  me: () => request<MeResponse>('/v1/me', { timeoutMs: 12_000 }),
  patchMe: (body: PatchMeRequest) => request<{ user: User }>('/v1/me', { method: 'PATCH', body }),
  deleteMe: () => request<{ deleted: true }>('/v1/me', { method: 'DELETE', body: { confirm: 'DELETE' } }),
  deleteData: () => request<{ deleted: true }>('/v1/me/delete-data', { body: { confirm: 'DELETE' } }),
  exportData: () => request<{ url: string }>('/v1/me/export', { timeoutMs: 120_000 }),

  // ASK-02, ASK-03
  upload: (file: { uri: string; name: string; mime: string }, onProgress?: (f: number) => void) => upload<UploadResponse>('/v1/uploads', 'file', file, onProgress),
  voice: (file: { uri: string; name: string; mime: string }) => upload<VoiceResponse>('/v1/voice', 'audio', file),

  // RUN-01
  plan: (body: PlanRequest) => request<PlanResponse>('/v1/tasks/plan', { body, timeoutMs: 60_000 }),
  start: (body: StartTaskRequest) => request<TaskResponse>('/v1/tasks', { body }),

  // TASK-01, RUN-02..09
  tasks: (q: { status?: string; filter?: string; q?: string; cursor?: string } = {}) => {
    const qs = new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]).toString();
    return request<TaskListResponse>(`/v1/tasks${qs ? `?${qs}` : ''}`);
  },
  task: (id: string) => request<TaskResponse>(`/v1/tasks/${enc(id)}`),
  patchTask: (id: string, body: PatchTaskRequest) => request<TaskResponse>(`/v1/tasks/${enc(id)}`, { method: 'PATCH', body }),
  deleteTask: (id: string) => request<{ deleted: boolean }>(`/v1/tasks/${enc(id)}`, { method: 'DELETE' }),
  answer: (id: string, body: AnswerRequest) => request<TaskResponse>(`/v1/tasks/${enc(id)}/answer`, { body }),
  approve: (id: string, body: ApproveRequest) => request<TaskResponse>(`/v1/tasks/${enc(id)}/approve`, { body }),
  cancel: (id: string, mode: 'deliver' | 'discard') => request<CancelResponse>(`/v1/tasks/${enc(id)}/cancel`, { body: { mode } }),
  retry: (id: string) => request<TaskResponse>(`/v1/tasks/${enc(id)}/retry`, { body: {} }),
  note: (id: string, text: string) => request<TaskResponse>(`/v1/tasks/${enc(id)}/note`, { body: { text } }),
  followup: (id: string, prompt: string, fileIds: string[] = []) => request<PlanResponse>(`/v1/tasks/${enc(id)}/followup`, { body: { prompt, fileIds }, timeoutMs: 60_000 }),
  startRun: (id: string, draftId: string) => request<TaskResponse>(`/v1/tasks/${enc(id)}/runs`, { body: { draftId } }),
  rate: (id: string, stars: number, comment?: string) => request<{ ok: boolean }>(`/v1/tasks/${enc(id)}/rate`, { body: { stars, ...(comment ? { comment } : {}) } }),
  schedule: (id: string, rule: ScheduleRule) => request<ScheduleResponse>(`/v1/tasks/${enc(id)}/schedule`, { body: { rule } }),

  // OUT-02..06, TASK-02
  files: (q: { kind?: string; q?: string; sort?: string; cursor?: string } = {}) => {
    const qs = new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]).toString();
    return request<FileListResponse>(`/v1/files${qs ? `?${qs}` : ''}`);
  },
  file: (id: string) => request<FileResponse>(`/v1/files/${enc(id)}`),
  link: (id: string) => request<LinkResponse>(`/v1/files/${enc(id)}/link`, { body: {} }),
  revokeLink: (id: string) => request<{ ok: boolean }>(`/v1/files/${enc(id)}/link`, { method: 'DELETE' }),
  deleteFile: (id: string) => request<{ deleted: boolean }>(`/v1/files/${enc(id)}`, { method: 'DELETE' }),
  theme: (id: string, theme: DeckTheme) => request<FileResponse>(`/v1/files/${enc(id)}/theme`, { body: { theme }, timeoutMs: 60_000 }),

  // AUTO-01, AUTO-02
  schedules: () => request<ScheduleListResponse>('/v1/schedules'),
  scheduleDetail: (id: string) => request<ScheduleDetailResponse>(`/v1/schedules/${enc(id)}`),
  patchSchedule: (id: string, body: PatchScheduleRequest) => request<ScheduleResponse>(`/v1/schedules/${enc(id)}`, { method: 'PATCH', body }),
  deleteSchedule: (id: string) => request<{ deleted: boolean }>(`/v1/schedules/${enc(id)}`, { method: 'DELETE' }),
  runSchedule: (id: string) => request<{ taskId: string | null }>(`/v1/schedules/${enc(id)}/run`, { body: {} }),

  // ASK-05, ACC-02, ACT-05, GRO-01
  templates: (locale: Locale, workType?: string | null) => request<TemplateListResponse>(`/v1/templates?locale=${enc(locale)}${workType ? `&workType=${enc(workType)}` : ''}`),
  ledger: (cursor?: string) => request<LedgerResponse>(`/v1/credits/ledger${cursor ? `?cursor=${enc(cursor)}` : ''}`),
  registerPush: (body: PushRegisterRequest) => request<{ ok: boolean }>('/v1/push/register', { body }),
  referrals: () => request<ReferralResponse>('/v1/referrals'),
  redeem: (code: string) => request<RedeemResponse>('/v1/referrals/redeem', { body: { code } }),
  devPurchase: (body: DevPurchaseRequest) => request<{ ok: boolean; granted: number; me: MeResponse }>('/v1/dev/purchase', { body }),

  /** URL for the live event stream (RUN-02). The token rides in the query for EventSource on the web. */
  streamUrl: (id: string) => `${config.apiUrl}/v1/tasks/${enc(id)}/stream`,
  authHeaders: () => headers(),
};
