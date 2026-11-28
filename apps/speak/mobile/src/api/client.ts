import Storage from 'expo-sqlite/kv-store';
import { Platform } from 'react-native';

import type {
  CreateSessionRequest,
  CreateSessionResponse,
  CustomScenarioRequest,
  CustomScenarioResponse,
  CutMeOffRequest,
  DrillCheckResponse,
  EndSessionRequest,
  EndSessionResponse,
  ErrorCode,
  FeedbackRequest,
  HintResponse,
  PhraseAudioRequest,
  PhraseAudioResponse,
  PocketCardRequest,
  PocketCardResponse,
  ScenariosResponse,
  SessionMode,
  TranslateRequest,
  TranslateResponse,
  TurnFields,
  TurnResponse,
  UsageResponse,
} from '@/src/api/contract';
import { config } from '@/src/config';
import { tr } from '@/src/i18n';
import { uid } from '@/src/lib/util';
import { getSettings } from '@/src/store/settings';

export type ClientErrorCode = ErrorCode | 'offline' | 'timeout' | 'unauthorized';

export class ApiError extends Error {
  constructor(
    public code: ClientErrorCode,
    message: string,
    public status = 0,
    public fallback?: SessionMode,
  ) {
    super(message);
    this.name = 'ApiError';
  }
  get network() {
    return this.code === 'offline' || this.code === 'timeout';
  }
}

/** Copy for an error: the server writes user-facing messages in the interface language. */
export function friendlyError(e: unknown): string {
  if (e instanceof ApiError) {
    if (e.network) return tr('common.offline');
    return e.message || tr('common.error');
  }
  return tr('common.error');
}

let userIdOverride: string | null = null;
/** RevenueCat's app user id once purchases are configured; otherwise a local anonymous id. */
export function setApiUserId(id: string | null) {
  userIdOverride = id;
}

export function appUserId(): string {
  if (userIdOverride) return userIdOverride;
  let id = Storage.getItemSync('pausa.anonId');
  if (!id) {
    id = `anon_${uid()}`;
    Storage.setItemSync('pausa.anonId', id);
  }
  return id;
}

/** Debug builds without RevenueCat tell the dev server whether the sandbox purchase is active. */
const dev = { entitled: (): boolean => false };
export function setDevEntitlementSource(fn: () => boolean) {
  dev.entitled = fn;
}

function headers(extra: Record<string, string> = {}): Record<string, string> {
  const h: Record<string, string> = { 'X-App-User-Id': appUserId(), 'X-Client': 'pausa-mobile/1', 'X-Ui-Language': getSettings().uiLanguage, ...extra };
  // Only builds without a RevenueCat key (debug and web previews); a production server ignores it.
  if (!config.revenueCatKey) h['X-Dev-Entitlement'] = dev.entitled() ? 'pro' : 'none';
  return h;
}

async function parse<T>(res: Response): Promise<T> {
  const text = await res.text();
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    // fall through
  }
  if (!res.ok) {
    const err = (json as { error?: { code?: ClientErrorCode; message?: string; fallback?: SessionMode } } | null)?.error;
    throw new ApiError(err?.code ?? (res.status === 404 ? 'not_found' : 'server_error'), err?.message ?? `HTTP ${res.status}`, res.status, err?.fallback);
  }
  return json as T;
}

async function send<T>(path: string, init: { method?: string; body?: unknown; form?: FormData; timeoutMs?: number; signal?: AbortSignal } = {}): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), init.timeoutMs ?? 30_000);
  const onAbort = () => controller.abort();
  init.signal?.addEventListener('abort', onAbort);
  let res: Response;
  try {
    res = await fetch(`${config.apiUrl}${path}`, {
      method: init.method ?? (init.body || init.form ? 'POST' : 'GET'),
      headers: headers(init.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
      body: init.form ?? (init.body !== undefined ? JSON.stringify(init.body) : undefined),
      signal: controller.signal,
    });
  } catch (e) {
    if (init.signal?.aborted) throw new ApiError('timeout', 'cancelled');
    throw new ApiError((e as Error).name === 'AbortError' ? 'timeout' : 'offline', (e as Error).message);
  } finally {
    clearTimeout(timer);
    init.signal?.removeEventListener('abort', onAbort);
  }
  if (res.status === 204) return undefined as T;
  return parse<T>(res);
}

/** Adds a recorded file to a form: a file URI on iOS/Android, a blob URL on the web. */
async function appendAudio(form: FormData, uri: string) {
  if (Platform.OS === 'web') {
    const blob = await (await fetch(uri)).blob();
    const ext = blob.type.includes('wav') ? 'wav' : blob.type.includes('mp4') ? 'm4a' : 'webm';
    form.append('audio', blob, `turn.${ext}`);
  } else {
    const name = uri.split('/').pop() ?? 'turn.m4a';
    const type = name.endsWith('.wav') ? 'audio/wav' : name.endsWith('.webm') ? 'audio/webm' : 'audio/mp4';
    form.append('audio', { uri, name, type } as unknown as Blob);
  }
}

export const api = {
  health: () => send<{ ok: boolean; version: string }>('/health', { timeoutMs: 8000 }),

  createSession: (body: CreateSessionRequest) => send<CreateSessionResponse>('/v1/sessions', { body, timeoutMs: 20_000 }),

  /** POST /v1/sessions/:id/turns with audio (a recorded chunk) or typed text. */
  async turn(sessionId: string, input: { audioUri?: string } & TurnFields, signal?: AbortSignal): Promise<TurnResponse> {
    const form = new FormData();
    if (input.audioUri) await appendAudio(form, input.audioUri);
    for (const [k, v] of Object.entries(input)) if (k !== 'audioUri' && v !== undefined && v !== '') form.append(k, String(v));
    return send<TurnResponse>(`/v1/sessions/${encodeURIComponent(sessionId)}/turns`, { form, timeoutMs: 25_000, signal });
  },

  hint: (sessionId: string) => send<HintResponse>(`/v1/sessions/${encodeURIComponent(sessionId)}/hint`, { method: 'POST', timeoutMs: 8000 }),
  cutMeOff: (sessionId: string, body: CutMeOffRequest) => send<void>(`/v1/sessions/${encodeURIComponent(sessionId)}/cut-me-off`, { body, timeoutMs: 8000 }),
  endSession: (sessionId: string, body: EndSessionRequest) => send<EndSessionResponse>(`/v1/sessions/${encodeURIComponent(sessionId)}/end`, { body, timeoutMs: 30_000 }),

  scenarios: (since: number) => send<ScenariosResponse>(`/v1/scenarios?since=${since}`, { timeoutMs: 10_000 }),
  customScenario: (body: CustomScenarioRequest) => send<CustomScenarioResponse>('/v1/scenarios/custom', { body, timeoutMs: 40_000 }),
  phraseAudio: (body: PhraseAudioRequest) => send<PhraseAudioResponse>('/v1/audio/phrase', { body, timeoutMs: 20_000 }),

  async drillCheck(audioUri: string, targetText: string): Promise<DrillCheckResponse> {
    const form = new FormData();
    await appendAudio(form, audioUri);
    form.append('targetText', targetText);
    form.append('uiLanguage', getSettings().uiLanguage);
    return send<DrillCheckResponse>('/v1/drills/check', { form, timeoutMs: 25_000 });
  },

  pocketCard: (body: PocketCardRequest) => send<PocketCardResponse>('/v1/pocket-cards', { body, timeoutMs: 40_000 }),
  translate: (body: TranslateRequest) => send<TranslateResponse>('/v1/translate', { body, timeoutMs: 12_000 }),
  usage: () => send<UsageResponse>('/v1/usage', { timeoutMs: 8000 }),
  feedback: (body: FeedbackRequest) => send<void>('/v1/feedback', { body, timeoutMs: 10_000 }),
  deleteMe: () => send<void>('/v1/me', { method: 'DELETE', timeoutMs: 15_000 }),
};
