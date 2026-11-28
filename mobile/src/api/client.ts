import { File, UploadType } from 'expo-file-system';
import Storage from 'expo-sqlite/kv-store';

import type {
  ChatRequest,
  ChatResponse,
  CreateAudioJobFields,
  CreateJobResponse,
  CreateLinkJobRequest,
  DevotionalRequest,
  DevotionalResponse,
  JobErrorCode,
  JobStatus,
  StudyRequest,
  StudyResponse,
  TidyNotesRequest,
  TidyNotesResponse,
} from '@/src/api/contract';
import { config } from '@/src/config';
import { uid } from '@/src/lib/util';

export class ApiError extends Error {
  constructor(
    public code: JobErrorCode | 'bad_request' | 'not_found' | 'offline' | 'timeout',
    message: string,
    public status = 0,
  ) {
    super(message);
  }
}

const FRIENDLY: Partial<Record<ApiError['code'], string>> = {
  offline: "You're offline. We'll try again when you're back online.",
  timeout: 'The server took too long to answer. Try again in a moment.',
  not_subscribed: 'Your subscription is not active. Renew to use AI features.',
  server_error: 'Something went wrong on our side. Please try again.',
};

/**
 * Copy for an error. Server messages are written for people (rate limits, the weekly cap,
 * too long or too short), so they're used as is unless a code above overrides them.
 * Pass `recording` where a recording is involved, to reassure that it's still on the phone.
 */
export function friendlyError(e: unknown, opts: { recording?: boolean } = {}): string {
  const base = e instanceof ApiError ? (FRIENDLY[e.code] ?? (e.message || 'Something went wrong. Please try again.')) : 'Something went wrong. Please try again.';
  return opts.recording ? `${base} Your recording is safe on your phone.` : base;
}

let userIdOverride: string | null = null;
/** RevenueCat's app user id once purchases are configured; otherwise a local anonymous id. */
export function setApiUserId(id: string | null) {
  userIdOverride = id;
}

function appUserId(): string {
  if (userIdOverride) return userIdOverride;
  let id = Storage.getItemSync('kept.anonId');
  if (!id) {
    id = `anon_${uid()}`;
    Storage.setItemSync('kept.anonId', id);
  }
  return id;
}

function headers(extra: Record<string, string> = {}) {
  return { 'X-App-User-Id': appUserId(), 'X-Client': 'kept-mobile/1', ...extra };
}

async function request<T>(path: string, init: { method?: string; body?: unknown; timeoutMs?: number } = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), init.timeoutMs ?? 45_000);
  let res: Response;
  try {
    res = await fetch(`${config.apiUrl}${path}`, {
      method: init.method ?? (init.body ? 'POST' : 'GET'),
      headers: headers(init.body ? { 'Content-Type': 'application/json' } : {}),
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: controller.signal,
    });
  } catch (e) {
    throw new ApiError((e as Error).name === 'AbortError' ? 'timeout' : 'offline', (e as Error).message);
  } finally {
    clearTimeout(timer);
  }
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // fall through
  }
  if (!res.ok) {
    const err = (json as { error?: { code?: ApiError['code']; message?: string } } | null)?.error;
    throw new ApiError(err?.code ?? (res.status === 404 ? 'not_found' : 'server_error'), err?.message ?? `HTTP ${res.status}`, res.status);
  }
  return json as T;
}

export const api = {
  health: () => request<{ ok: boolean }>('/health', { timeoutMs: 8000 }),

  /**
   * Uploads a recording with a background URL session, so it keeps going if the phone locks.
   */
  async createAudioJob(fileUri: string, fields: CreateAudioJobFields, onProgress?: (fraction: number) => void): Promise<CreateJobResponse> {
    const file = new File(fileUri);
    const parameters = Object.fromEntries(Object.entries(fields).filter(([, v]) => v != null && v !== '')) as Record<string, string>;
    let result;
    try {
      result = await file.upload(`${config.apiUrl}/v1/sermons/jobs`, {
        httpMethod: 'POST',
        uploadType: UploadType.MULTIPART,
        fieldName: 'file',
        mimeType: fileUri.endsWith('.mp3') ? 'audio/mpeg' : fileUri.endsWith('.wav') ? 'audio/wav' : fileUri.endsWith('.aac') ? 'audio/aac' : 'audio/mp4',
        parameters,
        headers: headers(),
        sessionType: 'background',
        onProgress: onProgress ? (p) => p.totalBytes && onProgress(p.bytesSent / p.totalBytes) : undefined,
      });
    } catch (e) {
      throw new ApiError('offline', (e as Error).message);
    }
    let json: unknown = null;
    try {
      json = JSON.parse(result.body);
    } catch {
      // ignore
    }
    if (result.status < 200 || result.status >= 300) {
      const err = (json as { error?: { code?: ApiError['code']; message?: string } } | null)?.error;
      throw new ApiError(err?.code ?? 'server_error', err?.message ?? `HTTP ${result.status}`, result.status);
    }
    return json as CreateJobResponse;
  },

  createLinkJob: (body: CreateLinkJobRequest) => request<CreateJobResponse>('/v1/sermons/jobs/link', { body }),
  jobStatus: (id: string) => request<JobStatus>(`/v1/sermons/jobs/${encodeURIComponent(id)}`, { timeoutMs: 20_000 }),
  tidyNotes: (body: TidyNotesRequest) => request<TidyNotesResponse>('/v1/notes/tidy', { body, timeoutMs: 90_000 }),
  study: (body: StudyRequest) => request<StudyResponse>('/v1/study', { body, timeoutMs: 90_000 }),
  chat: (body: ChatRequest) => request<ChatResponse>('/v1/chat', { body, timeoutMs: 90_000 }),
  devotional: (body: DevotionalRequest) => request<DevotionalResponse>('/v1/devotional', { body, timeoutMs: 60_000 }),
};
