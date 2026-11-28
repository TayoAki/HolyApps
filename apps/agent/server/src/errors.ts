import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { ApiError, ApiErrorCode } from './contract.js';

/** An HTTP error response in the contract's ApiError shape. `message` is safe to show to people. */
export class HttpError extends Error {
  constructor(
    readonly status: ContentfulStatusCode,
    readonly code: ApiErrorCode,
    message: string,
    readonly headers: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

/** Raised by the copied link fetcher (links/safeFetch.ts). */
export class JobError extends Error {
  constructor(
    readonly code: 'fetch_failed' | 'too_long',
    message: string,
    override readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'JobError';
  }
}

export function apiError(c: Context, status: ContentfulStatusCode, code: ApiErrorCode, message: string, headers: Record<string, string> = {}) {
  const body: ApiError = { error: { code, message } };
  for (const [k, v] of Object.entries(headers)) c.header(k, v);
  return c.json(body, status);
}

export const MESSAGES = {
  serverError: 'Something went wrong on our side. Please try again.',
  busy: 'Service busy, try later. Nothing was charged.',
  unauthorized: 'Please sign in again.',
  notFound: "We couldn't find that.",
} as const;
