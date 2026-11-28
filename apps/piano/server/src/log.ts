import { createHash } from 'node:crypto';

/**
 * Structured JSON logs, one object per line. Never log user content (transcripts, notes,
 * chat messages, push tokens): only ids, sizes, durations and error codes.
 */
export type LogLevel = 'debug' | 'info' | 'warn' | 'error';
export type LogFields = Record<string, string | number | boolean | null | undefined>;

export interface Logger {
  debug(msg: string, fields?: LogFields): void;
  info(msg: string, fields?: LogFields): void;
  warn(msg: string, fields?: LogFields): void;
  error(msg: string, fields?: LogFields): void;
}

const ORDER: Record<LogLevel, number> = { debug: 10, info: 20, warn: 30, error: 40 };

export function createLogger(level: LogLevel = 'info', sink: (line: string) => void = (l) => process.stdout.write(l + '\n')): Logger {
  const min = ORDER[level];
  const emit = (lvl: LogLevel, msg: string, fields?: LogFields) => {
    if (ORDER[lvl] < min) return;
    sink(JSON.stringify({ t: new Date().toISOString(), level: lvl, msg, ...fields }));
  };
  return {
    debug: (m, f) => emit('debug', m, f),
    info: (m, f) => emit('info', m, f),
    warn: (m, f) => emit('warn', m, f),
    error: (m, f) => emit('error', m, f),
  };
}

export const silentLogger: Logger = { debug() {}, info() {}, warn() {}, error() {} };

/** Pseudonymous user id for logs. */
export function userTag(userId: string): string {
  return createHash('sha256').update(userId).digest('hex').slice(0, 12);
}

/** A short, content-free description of an error for logs. */
export function errInfo(err: unknown): LogFields {
  if (err instanceof Error) {
    const status = (err as { status?: unknown }).status;
    return {
      err: err.name,
      errMsg: err.message.slice(0, 300),
      ...(typeof status === 'number' ? { status } : {}),
    };
  }
  return { err: String(err).slice(0, 300) };
}
