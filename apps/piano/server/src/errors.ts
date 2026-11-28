import type { Context } from 'hono';
import type { ContentfulStatusCode } from 'hono/utils/http-status';
import type { ApiError, ErrorCode } from './contract.js';

/** An HTTP error response in the contract's ApiError shape. Messages are written for people. */
export class HttpError extends Error {
  constructor(
    readonly status: ContentfulStatusCode,
    readonly code: ErrorCode,
    message: string,
    readonly headers: Record<string, string> = {},
  ) {
    super(message);
    this.name = 'HttpError';
  }
}

export function apiError(c: Context, status: ContentfulStatusCode, code: ErrorCode, message: string, headers: Record<string, string> = {}) {
  const body: ApiError = { error: { code, message } };
  for (const [k, v] of Object.entries(headers)) c.header(k, v);
  return c.json(body, status);
}

export const MESSAGES = {
  serverError: 'Something went wrong on our side. Please try again.',
  noMusic: "We couldn't hear music in this clip.",
  tooNoisy: 'Too noisy to read the notes.',
  badFile: "We couldn't read this file.",
  internal: 'Something went wrong on our side.',
  restarted: 'The server restarted while arranging. Tap Try again.',
} as const;
