import type {
  AuthResponse,
  CoachTipRequest,
  CoachTipResponse,
  CreateSongFields,
  CreateSongResponse,
  ErrorCode,
  HealthResponse,
  MeResponse,
  ReportRequest,
  SongStatusResponse,
  SongUnlockResponse,
  SupportRequest,
  SupportResponse,
  TitleCleanRequest,
  TitleCleanResponse,
} from '@/src/api/contract';
import { uploadFile, type UploadSource } from '@/src/api/upload';
import { config } from '@/src/config';
import { uid } from '@/src/lib/util';
import { getSettings } from '@/src/store/settings';

export class ApiError extends Error {
  constructor(
    public code: ErrorCode | 'offline' | 'timeout',
    message: string,
    public status = 0,
  ) {
    super(message);
  }
}

const FRIENDLY: Partial<Record<ApiError['code'], string>> = {
  offline: "You're offline. Connect to the internet and try again.",
  timeout: 'The server took too long to answer. Try again in a moment.',
  server_error: 'Something went wrong on our side. Please try again.',
};

/** Copy for an error: server messages are written for people and used as they are. */
export function friendlyError(e: unknown): string {
  if (e instanceof ApiError) return FRIENDLY[e.code] ?? (e.message || 'Something went wrong. Please try again.');
  return 'Something went wrong. Please try again.';
}

let revenuecatId: string | null = null;
export function setRevenueCatId(id: string | null) {
  revenuecatId = id;
}

function deviceId(): string {
  const s = getSettings();
  if (s.deviceId) return s.deviceId;
  const id = `dev_${uid()}`;
  s.set({ deviceId: id });
  return id;
}

function sandboxHeader(): Record<string, string> {
  // Only meaningful to a server running without RevenueCat (dev mode); production ignores it.
  return getSettings().devPremium ? { 'X-Keyleaf-Sandbox-Plus': '1' } : {};
}

let authing: Promise<string> | null = null;

/** ACT-01: an anonymous account is made in the background, no email or sign-up. */
export async function ensureAuth(force = false): Promise<string> {
  const s = getSettings();
  if (s.auth && !force) return s.auth.token;
  authing ??= (async () => {
    const res = await raw<AuthResponse>('/v1/auth/anonymous', { body: { deviceId: deviceId(), ...(revenuecatId ? { revenuecatAppUserId: revenuecatId } : {}) }, auth: false });
    getSettings().set({ auth: { token: res.token, userId: res.userId } });
    return res.token;
  })().finally(() => {
    authing = null;
  });
  return authing;
}

type Init = { method?: string; body?: unknown; timeoutMs?: number; auth?: boolean };

async function raw<T>(path: string, init: Init = {}, token?: string): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), init.timeoutMs ?? 30_000);
  let res: Response;
  try {
    res = await fetch(`${config.apiUrl}${path}`, {
      method: init.method ?? (init.body ? 'POST' : 'GET'),
      headers: {
        'X-Client': `keyleaf/${config.appVersion}`,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...sandboxHeader(),
      },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: controller.signal,
    });
  } catch (e) {
    throw new ApiError((e as Error).name === 'AbortError' ? 'timeout' : 'offline', (e as Error).message);
  } finally {
    clearTimeout(timer);
  }
  return parse<T>(res.status, await res.text());
}

export function parse<T>(status: number, text: string): T {
  let json: unknown = null;
  try {
    json = text ? JSON.parse(text) : null;
  } catch {
    /* not JSON */
  }
  if (status < 200 || status >= 300) {
    const err = (json as { error?: { code?: ErrorCode; message?: string } } | null)?.error;
    throw new ApiError(err?.code ?? (status === 404 ? 'not_found' : 'server_error'), err?.message ?? `HTTP ${status}`, status);
  }
  return json as T;
}

async function request<T>(path: string, init: Init = {}): Promise<T> {
  const token = await ensureAuth();
  try {
    return await raw<T>(path, init, token);
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) return raw<T>(path, init, await ensureAuth(true));
    throw e;
  }
}

async function requestText(path: string): Promise<string> {
  const token = await ensureAuth();
  let res: Response;
  try {
    res = await fetch(`${config.apiUrl}${path}`, { headers: { Authorization: `Bearer ${token}` } });
  } catch (e) {
    throw new ApiError('offline', (e as Error).message);
  }
  const text = await res.text();
  if (!res.ok) parse(res.status, text);
  return text;
}

export const api = {
  health: () => raw<HealthResponse>('/health', { timeoutMs: 6000 }),
  me: () => request<MeResponse>('/v1/me', { timeoutMs: 10_000 }),

  /** POST /v1/songs with the file (ADD-02..ADD-05). Progress reports the upload fraction. */
  async createSong(source: UploadSource, fields: CreateSongFields, onProgress?: (f: number) => void): Promise<CreateSongResponse> {
    const send = async (token: string) => {
      const r = await uploadFile(`${config.apiUrl}/v1/songs`, source, fields as Record<string, string | undefined>, { Authorization: `Bearer ${token}`, ...sandboxHeader() }, onProgress);
      return parse<CreateSongResponse>(r.status, r.body);
    };
    try {
      return await send(await ensureAuth());
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) return send(await ensureAuth(true));
      throw e;
    }
  },
  song: (id: string) => request<SongStatusResponse>(`/v1/songs/${encodeURIComponent(id)}`, { timeoutMs: 15_000 }),
  retrySong: (id: string) => request<SongStatusResponse>(`/v1/songs/${encodeURIComponent(id)}/retry`, { method: 'POST' }),
  deleteSong: (id: string) => request<{ deleted: true }>(`/v1/songs/${encodeURIComponent(id)}`, { method: 'DELETE' }),
  fileText: (url: string) => requestText(url),
  report: (id: string, body: ReportRequest) => request<{ ok: true }>(`/v1/songs/${encodeURIComponent(id)}/report`, { body }),
  songUnlock: (transactionId: string) => request<SongUnlockResponse>('/v1/purchases/song-unlock', { body: { transactionId, productId: 'keyleaf_one_song' } }),
  coachTip: (body: CoachTipRequest) => request<CoachTipResponse>('/v1/coach/tip', { body, timeoutMs: 12_000 }),
  cleanTitle: (body: TitleCleanRequest) => request<TitleCleanResponse>('/v1/titles/clean', { body, timeoutMs: 8000 }),
  support: (body: SupportRequest) => request<SupportResponse>('/v1/support', { body, timeoutMs: 30_000 }),
};

export { uid };
