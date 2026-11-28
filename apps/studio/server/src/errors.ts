import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { ApiError, ApiErrorCode } from './contract.js';

/** An HTTP error response in the contract's ApiError shape. `message` is shown to the user. */
export class HttpError extends Error {
  constructor(
    readonly status: ContentfulStatusCode,
    readonly code: ApiErrorCode,
    message: string,
    readonly extra: Omit<ApiError['error'], 'code' | 'message'> = {},
    readonly headers: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export function apiError(c: Context, status: ContentfulStatusCode, code: ApiErrorCode, message: string, extra: Omit<ApiError['error'], 'code' | 'message'> = {}, headers: Record<string, string> = {}) {
  const body: ApiError = { error: { code, message, ...extra } };
  for (const [k, v] of Object.entries(headers)) c.header(k, v);
  return c.json(body, status);
}

export const MESSAGES = {
  serverError: 'Something went wrong on our side. Nothing was charged. Please try again.',
  providerDown: 'Video is down right now. Previews still work. Nothing was charged.',
  spendCap: 'We have hit our safety limit for today. Nothing was charged. Please try again tomorrow.',
  unauthorized: 'Please sign in again.',
} as const;
