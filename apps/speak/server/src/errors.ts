import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { ApiError, ErrorCode, SessionMode } from './contract.js';

/** An HTTP error response in the contract's ApiError shape. Messages are shown to the user. */
export class HttpError extends Error {
  constructor(
    readonly status: ContentfulStatusCode,
    readonly code: ErrorCode,
    message: string,
    readonly headers: Record<string, string> = {},
    readonly fallback?: SessionMode,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export function apiError(c: Context, status: ContentfulStatusCode, code: ErrorCode, message: string, headers: Record<string, string> = {}, fallback?: SessionMode) {
  const body: ApiError = { error: { code, message, ...(fallback ? { fallback } : {}) } };
  for (const [k, v] of Object.entries(headers)) c.header(k, v);
  return c.json(body, status);
}
