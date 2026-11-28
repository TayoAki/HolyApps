import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { ApiError, JobErrorCode } from './contract.js';

export type ApiErrorCode = ApiError['error']['code'];

/** A failure with a code from the contract and a message that is safe to show to the user. */
export class JobError extends Error {
  constructor(
    readonly code: JobErrorCode,
    message: string,
    override readonly cause?: unknown,
  ) {
    super(message);
    this.name = 'JobError';
  }
}

/** An HTTP error response in the contract's ApiError shape. */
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

export function apiError(c: Context, status: ContentfulStatusCode, code: ApiErrorCode, message: string, headers: Record<string, string> = {}) {
  const body: ApiError = { error: { code, message } };
  for (const [k, v] of Object.entries(headers)) c.header(k, v);
  return c.json(body, status);
}

/** HTTP status for a job error code returned synchronously from a create request. */
export function statusForCode(code: JobErrorCode): ContentfulStatusCode {
  switch (code) {
    case 'not_subscribed':
      return 403;
    case 'rate_limited':
      return 429;
    case 'too_long':
      return 413;
    case 'too_short':
    case 'no_speech':
    case 'unsupported_link':
      return 422;
    case 'fetch_failed':
      return 502;
    default:
      return 500;
  }
}

export const MESSAGES = {
  serverError: 'Something went wrong on our side. Please try again.',
  transcriptionFailed: "We couldn't transcribe this recording. Please try again in a few minutes.",
  analysisFailed: "We transcribed your recording but couldn't finish the notes. Please try again.",
} as const;
