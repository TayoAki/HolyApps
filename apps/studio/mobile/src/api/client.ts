import { fetch as expoFetch } from 'expo/fetch';
import { Platform } from 'react-native';

import type {
  AccountDeleteResponse,
  AccountExportResponse,
  AnonymousAuthRequest,
  ApiErrorCode,
  AuthResponse,
  EditRequest,
  EditResponse,
  EmailStartResponse,
  FeedbackRequest,
  Idea,
  ImageRequest,
  ImageResult,
  InspirationItem,
  KeepAction,
  LedgerPage,
  LibraryDetail,
  LibraryFilter,
  LibraryPage,
  Me,
  MissRequest,
  MissResponse,
  MoreLikeThisResponse,
  PreflightRequest,
  PreflightResponse,
  PreviewEvent,
  PreviewsRequest,
  PromptHelpResponse,
  QuoteRequest,
  QuoteResponse,
  RenderCreateResponse,
  RenderRequest,
  RenderStatus,
  ReportRequest,
  RerollResponse,
  SandboxPurchaseRequest,
  SupportRequest,
  TemplateItem,
  UpdateMeRequest,
  UploadResponse,
  UploadCompleteResponse,
  ComposerMode,
} from '@/src/api/contract';
import { config } from '@/src/config';
import { SseParser } from '@/src/lib/sse';

export class ApiError extends Error {
  constructor(
    public code: ApiErrorCode | 'offline' | 'timeout',
    message: string,
    public status = 0,
    public extra: { shortBy?: { seconds: number; previews: number }; holdUntil?: string } = {},
  ) {
    super(message);
  }
}

/** The server writes messages for people; these codes get our own wording on the device. */
const FRIENDLY: Partial<Record<ApiError['code'], string>> = {
  offline: "You're offline. Nothing was charged.",
  timeout: 'The server took too long to answer. Nothing was charged. Try again.',
  server_error: 'Something went wrong on our side. Nothing was charged. Try again.',
};

export function friendlyError(e: unknown): string {
  if (e instanceof ApiError) return FRIENDLY[e.code] ?? (e.message || 'Something went wrong. Try again.');
  return 'Something went wrong. Try again.';
}

let tokenGetter: () => string | null = () => null;
let onUnauthorized: () => void = () => {};
let onNetwork: (online: boolean) => void = () => {};
export function bindAuth(get: () => string | null, unauthorized: () => void, network?: (online: boolean) => void) {
  tokenGetter = get;
  onUnauthorized = unauthorized;
  if (network) onNetwork = network;
}

function headers(json: boolean): Record<string, string> {
  const token = tokenGetter();
  return { 'X-Client': 'proofreel-mobile/1', ...(json ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) };
}

async function request<T>(path: string, init: { method?: string; body?: unknown; timeoutMs?: number; auth?: boolean } = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), init.timeoutMs ?? 30_000);
  let res: Response;
  try {
    res = await fetch(`${config.apiUrl}${path}`, {
      method: init.method ?? (init.body !== undefined ? 'POST' : 'GET'),
      headers: headers(init.body !== undefined),
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      signal: controller.signal,
    });
  } catch (e) {
    const timeout = (e as Error).name === 'AbortError';
    if (!timeout) onNetwork(false);
    throw new ApiError(timeout ? 'timeout' : 'offline', (e as Error).message);
  } finally {
    clearTimeout(timer);
  }
  onNetwork(true);
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // not JSON
  }
  if (!res.ok) {
    const err = (json as { error?: { code?: ApiErrorCode; message?: string; shortBy?: { seconds: number; previews: number }; holdUntil?: string } } | null)?.error;
    if (res.status === 401 && init.auth !== false) onUnauthorized();
    throw new ApiError(err?.code ?? (res.status === 404 ? 'not_found' : 'server_error'), err?.message ?? `HTTP ${res.status}`, res.status, {
      ...(err?.shortBy ? { shortBy: err.shortBy } : {}),
      ...(err?.holdUntil ? { holdUntil: err.holdUntil } : {}),
    });
  }
  return json as T;
}

/**
 * PRV-01: four previews over server-sent events. Each event is delivered as it lands.
 * Streams with `expo/fetch` on iOS and Android and the browser's fetch on web; if a platform
 * can't stream, the whole response is parsed at the end (tiles then arrive together).
 */
async function streamPreviews(body: PreviewsRequest, onEvent: (e: PreviewEvent) => void, signal?: AbortSignal): Promise<void> {
  const doFetch = (Platform.OS === 'web' ? fetch : (expoFetch as unknown as typeof fetch)) as typeof fetch;
  let res: Response;
  try {
    res = await doFetch(`${config.apiUrl}/v1/previews`, { method: 'POST', headers: { ...headers(true), Accept: 'text/event-stream' }, body: JSON.stringify(body), ...(signal ? { signal } : {}) });
  } catch (e) {
    throw new ApiError('offline', (e as Error).message);
  }
  if (!res.ok) {
    const json = (await res.json().catch(() => null)) as { error?: { code?: ApiErrorCode; message?: string; holdUntil?: string } } | null;
    if (res.status === 401) onUnauthorized();
    throw new ApiError(json?.error?.code ?? 'server_error', json?.error?.message ?? `HTTP ${res.status}`, res.status, json?.error?.holdUntil ? { holdUntil: json.error.holdUntil } : {});
  }
  const parser = new SseParser();
  const deliver = (datas: string[]) => {
    for (const d of datas) {
      try {
        onEvent(JSON.parse(d) as PreviewEvent);
      } catch {
        // skip a malformed event
      }
    }
  };
  const reader = res.body?.getReader?.();
  if (!reader) {
    deliver(parser.push(await res.text()));
    deliver(parser.flush());
    return;
  }
  const decoder = new TextDecoder();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    deliver(parser.push(decoder.decode(value, { stream: true })));
  }
  deliver(parser.flush());
}

const enc = encodeURIComponent;

export const api = {
  health: () => request<{ ok: boolean }>('/health', { timeoutMs: 6000, auth: false }),

  anonymous: (body: AnonymousAuthRequest) => request<AuthResponse>('/v1/auth/anonymous', { body, auth: false }),
  apple: (identityToken: string, anonymousToken?: string) => request<AuthResponse>('/v1/auth/apple', { body: { identityToken, anonymousToken }, auth: false }),
  google: (idToken: string, anonymousToken?: string) => request<AuthResponse>('/v1/auth/google', { body: { idToken, anonymousToken }, auth: false }),
  emailStart: (email: string) => request<EmailStartResponse>('/v1/auth/email/start', { body: { email }, auth: false }),
  emailVerify: (email: string, code: string, anonymousToken?: string) => request<AuthResponse>('/v1/auth/email/verify', { body: { email, code, anonymousToken }, auth: false }),

  me: () => request<Me>('/v1/me', { timeoutMs: 15_000 }),
  updateMe: (body: UpdateMeRequest) => request<Me>('/v1/me', { method: 'PATCH', body }),

  quote: (body: QuoteRequest) => request<QuoteResponse>('/v1/quote', { body, timeoutMs: 15_000 }),
  preflight: (body: PreflightRequest) => request<PreflightResponse>('/v1/preflight', { body, timeoutMs: 15_000 }),
  previews: streamPreviews,
  reroll: (previewId: string, prompt?: string) => request<RerollResponse>(`/v1/previews/${enc(previewId)}/reroll`, { body: prompt ? { prompt } : {}, timeoutMs: 90_000 }),
  moreLikeThis: (previewId: string) => request<MoreLikeThisResponse>(`/v1/previews/${enc(previewId)}/more`, { body: {}, timeoutMs: 120_000 }),
  idea: (id: string) => request<Idea>(`/v1/ideas/${enc(id)}`),

  render: (body: RenderRequest) => request<RenderCreateResponse>('/v1/renders', { body, timeoutMs: 30_000 }),
  renderStatus: (id: string) => request<RenderStatus>(`/v1/renders/${enc(id)}`, { timeoutMs: 15_000 }),
  keep: (id: string, action: KeepAction) => request<{ ok: true; firstKeep: boolean }>(`/v1/renders/${enc(id)}/keep`, { body: { action } }),
  miss: (id: string, body: MissRequest) => request<MissResponse>(`/v1/renders/${enc(id)}/miss`, { body }),
  retry: (id: string) => request<RenderCreateResponse>(`/v1/renders/${enc(id)}/retry`, { body: {} }),
  cancel: (id: string) => request<RenderStatus>(`/v1/renders/${enc(id)}/cancel`, { body: {} }),
  feedback: (id: string, body: FeedbackRequest) => request<{ ok: true }>(`/v1/renders/${enc(id)}/feedback`, { body }),

  image: (body: ImageRequest) => request<ImageResult>('/v1/images', { body, timeoutMs: 120_000 }),
  edit: (body: EditRequest) => request<EditResponse>('/v1/edits', { body, timeoutMs: 120_000 }),
  promptHelp: (prompt: string, mode: ComposerMode) => request<PromptHelpResponse>('/v1/prompt/help', { body: { prompt, mode }, timeoutMs: 45_000 }),

  upload: (contentType: 'image/jpeg' | 'image/png' | 'image/heic', bytes: number) => request<UploadResponse>('/v1/uploads', { body: { contentType, bytes } }),
  completeUpload: (assetId: string) => request<UploadCompleteResponse>(`/v1/uploads/${enc(assetId)}/complete`, { body: {} }),

  library: (q: { filter?: LibraryFilter; q?: string; cursor?: string }) =>
    request<LibraryPage>(`/v1/library?${new URLSearchParams(Object.entries(q).filter(([, v]) => v) as [string, string][]).toString()}`),
  libraryItem: (id: string) => request<LibraryDetail>(`/v1/library/${enc(id)}`),
  favorite: (id: string, favorite: boolean) => request<{ ok: true }>(`/v1/library/${enc(id)}`, { method: 'PATCH', body: { favorite } }),
  deleteItem: (id: string) => request<{ ok: true }>(`/v1/library/${enc(id)}`, { method: 'DELETE' }),
  restoreItem: (id: string) => request<{ ok: true }>(`/v1/library/${enc(id)}/restore`, { body: {} }),
  deleteAllCreations: () => request<{ deleted: number }>('/v1/library', { method: 'DELETE' }),

  ledger: (cursor?: string) => request<LedgerPage>(`/v1/ledger${cursor ? `?cursor=${enc(cursor)}` : ''}`),
  sandboxPurchase: (body: SandboxPurchaseRequest) => request<{ result: { status: string }; me: Me }>('/v1/dev/sandbox-purchase', { body }),

  inspiration: (tag?: string) => request<{ items: InspirationItem[] }>(`/v1/inspiration${tag ? `?tag=${enc(tag)}` : ''}`),
  templates: () => request<{ items: TemplateItem[] }>('/v1/templates'),

  consent: (version: string) => request<{ acceptedAt: string }>('/v1/consents', { body: { kind: 'photo_rules', version } }),
  report: (body: ReportRequest) => request<{ ok: true }>('/v1/reports', { body }),
  registerDevice: (expoPushToken: string) => request<{ ok: true }>('/v1/devices', { body: { expoPushToken } }),
  support: (body: SupportRequest) => request<{ ok: true; replyWithinHours: number }>('/v1/support', { body }),
  exportAccount: () => request<AccountExportResponse>('/v1/account/export'),
  deleteAccount: () => request<AccountDeleteResponse>('/v1/account/delete', { body: {} }),
};

/** Uploads bytes to the presigned PUT URL (S3 in production, our disk store in development). */
export async function putUpload(url: string, data: Blob | ArrayBuffer, contentType: string): Promise<void> {
  let res: Response;
  try {
    res = await fetch(url, { method: 'PUT', headers: { 'Content-Type': contentType }, body: data as BodyInit });
  } catch (e) {
    throw new ApiError('offline', (e as Error).message);
  }
  if (!res.ok) {
    const json = (await res.json().catch(() => null)) as { error?: { message?: string } } | null;
    throw new ApiError('bad_request', json?.error?.message ?? "We couldn't upload that photo.", res.status);
  }
}
