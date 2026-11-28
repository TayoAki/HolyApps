import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

/**
 * SQLite through Node's built-in `node:sqlite` (synchronous, one connection, WAL).
 * Schema changes: append to MIGRATIONS, never edit an old entry.
 *
 * Postgres: the same tables work on Postgres with INTEGER → BIGINT for millisecond timestamps
 * and `INTEGER PRIMARY KEY AUTOINCREMENT` → `BIGSERIAL`. Implement `Store` (db/store.ts)
 * over `pg` with the same method names; nothing above the store touches SQL.
 */
const MIGRATIONS: string[] = [
  /* 1 */ `
  CREATE TABLE users (
    id TEXT PRIMARY KEY,
    email TEXT,
    email_verified INTEGER NOT NULL DEFAULT 0,
    apple_sub TEXT UNIQUE,
    google_sub TEXT UNIQUE,
    has_email_login INTEGER NOT NULL DEFAULT 0,
    name TEXT,
    locale TEXT NOT NULL DEFAULT 'en',
    timezone TEXT NOT NULL DEFAULT 'UTC',
    work_type TEXT,
    work_role TEXT,
    plan TEXT NOT NULL DEFAULT 'free',
    plan_product TEXT,
    plan_period TEXT,
    plan_expires_at INTEGER,
    plan_will_renew INTEGER NOT NULL DEFAULT 0,
    plan_in_trial INTEGER NOT NULL DEFAULT 0,
    renews_at INTEGER,
    first_task_done INTEGER NOT NULL DEFAULT 0,
    referral_code TEXT UNIQUE NOT NULL,
    referred_by TEXT,
    pref_mode TEXT NOT NULL DEFAULT 'auto',
    pref_auto_delete_days INTEGER,
    pref_output_language TEXT NOT NULL DEFAULT 'auto',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL
  );
  CREATE INDEX users_email ON users(email);

  CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    last_seen_at INTEGER NOT NULL
  );
  CREATE INDEX sessions_user ON sessions(user_id);

  CREATE TABLE email_codes (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    used_at INTEGER
  );
  CREATE INDEX email_codes_email ON email_codes(email, created_at);

  CREATE TABLE drafts (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    task_id TEXT,
    request_json TEXT NOT NULL,
    plan_json TEXT NOT NULL,
    estimate_low INTEGER NOT NULL,
    estimate_high INTEGER NOT NULL,
    minutes INTEGER NOT NULL,
    free INTEGER NOT NULL,
    mode TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    expires_at INTEGER NOT NULL
  );

  CREATE TABLE tasks (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    prompt TEXT NOT NULL,
    mode TEXT NOT NULL,
    template_id TEXT,
    status TEXT NOT NULL,
    favourite INTEGER NOT NULL DEFAULT 0,
    archived INTEGER NOT NULL DEFAULT 0,
    schedule_id TEXT,
    current_run_id TEXT,
    headline TEXT,
    follow_ups_json TEXT NOT NULL DEFAULT '[]',
    rating INTEGER,
    rating_comment TEXT,
    replace_pref TEXT,
    output_language TEXT NOT NULL DEFAULT 'en',
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,
    started_at INTEGER,
    finished_at INTEGER,
    last_event_at INTEGER
  );
  CREATE INDEX tasks_user ON tasks(user_id, updated_at DESC);
  CREATE INDEX tasks_status ON tasks(status);

  CREATE TABLE task_runs (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL,
    version INTEGER NOT NULL,
    status TEXT NOT NULL,
    prompt TEXT,
    changed TEXT,
    plan_json TEXT NOT NULL,
    estimate_low INTEGER NOT NULL,
    estimate_high INTEGER NOT NULL,
    minutes INTEGER NOT NULL,
    ceiling INTEGER NOT NULL,
    free INTEGER NOT NULL DEFAULT 0,
    held INTEGER NOT NULL DEFAULT 0,
    charged INTEGER NOT NULL DEFAULT 0,
    refunded INTEGER NOT NULL DEFAULT 0,
    cost_usd REAL NOT NULL DEFAULT 0,
    failure_reason TEXT,
    failure_message TEXT,
    partial INTEGER NOT NULL DEFAULT 0,
    state_json TEXT,
    attempts INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    started_at INTEGER,
    finished_at INTEGER,
    UNIQUE (task_id, version)
  );
  CREATE INDEX runs_status ON task_runs(status, created_at);

  CREATE TABLE steps (
    id TEXT PRIMARY KEY,
    run_id TEXT NOT NULL REFERENCES task_runs(id) ON DELETE CASCADE,
    task_id TEXT NOT NULL,
    idx INTEGER NOT NULL,
    title TEXT NOT NULL,
    kind TEXT NOT NULL,
    status TEXT NOT NULL,
    detail TEXT,
    started_at INTEGER,
    ended_at INTEGER
  );
  CREATE INDEX steps_run ON steps(run_id, idx);

  CREATE TABLE tool_calls (
    id TEXT PRIMARY KEY,
    run_id TEXT NOT NULL REFERENCES task_runs(id) ON DELETE CASCADE,
    step_id TEXT,
    tool TEXT NOT NULL,
    label TEXT NOT NULL,
    input_json TEXT,
    output_ref TEXT,
    cost_usd REAL NOT NULL DEFAULT 0,
    status TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX tool_calls_run ON tool_calls(run_id, created_at);

  CREATE TABLE task_events (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    type TEXT NOT NULL,
    data_json TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX events_task ON task_events(task_id, id);

  CREATE TABLE questions (
    id TEXT PRIMARY KEY,
    run_id TEXT NOT NULL REFERENCES task_runs(id) ON DELETE CASCADE,
    task_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    tool_call_id TEXT,
    prompt TEXT NOT NULL,
    options_json TEXT NOT NULL,
    default_answer TEXT,
    answer TEXT,
    answered_by TEXT,
    deadline_at INTEGER NOT NULL,
    decided_at INTEGER,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX questions_open ON questions(decided_at, deadline_at);

  CREATE TABLE approvals (
    id TEXT PRIMARY KEY,
    run_id TEXT NOT NULL REFERENCES task_runs(id) ON DELETE CASCADE,
    task_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    tool_call_id TEXT,
    kind TEXT NOT NULL,
    title TEXT NOT NULL,
    detail TEXT NOT NULL,
    approve_label TEXT NOT NULL,
    deny_label TEXT NOT NULL,
    extra_credits INTEGER,
    file_id TEXT,
    decision TEXT,
    decided_at INTEGER,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE files (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    task_id TEXT,
    run_id TEXT,
    run_version INTEGER,
    origin TEXT NOT NULL,
    kind TEXT NOT NULL,
    name TEXT NOT NULL,
    mime TEXT NOT NULL,
    size INTEGER NOT NULL,
    pages INTEGER,
    storage_key TEXT NOT NULL,
    pdf_key TEXT,
    preview_keys_json TEXT NOT NULL DEFAULT '[]',
    data_key TEXT,
    text_key TEXT,
    link_token TEXT UNIQUE,
    link_created_at INTEGER,
    supersedes_id TEXT,
    hidden INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX files_user ON files(user_id, created_at DESC);
  CREATE INDEX files_task ON files(task_id);

  CREATE TABLE task_inputs (
    task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    file_id TEXT NOT NULL,
    PRIMARY KEY (task_id, file_id)
  );

  CREATE TABLE sources (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    run_id TEXT NOT NULL,
    n INTEGER NOT NULL,
    url TEXT NOT NULL,
    title TEXT NOT NULL,
    publisher TEXT NOT NULL,
    quote TEXT NOT NULL,
    fetched_at INTEGER NOT NULL,
    UNIQUE (task_id, url)
  );

  CREATE TABLE task_notes (
    id TEXT PRIMARY KEY,
    task_id TEXT NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    text TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    read_at INTEGER
  );

  CREATE TABLE schedules (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    task_id TEXT NOT NULL,
    title TEXT NOT NULL,
    rule_json TEXT NOT NULL,
    paused INTEGER NOT NULL DEFAULT 0,
    paused_reason TEXT,
    next_run_at INTEGER,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX schedules_due ON schedules(paused, next_run_at);

  CREATE TABLE credit_ledger (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL,
    at INTEGER NOT NULL,
    delta INTEGER NOT NULL,
    kind TEXT NOT NULL,
    bucket TEXT,
    task_id TEXT,
    run_id TEXT,
    title TEXT NOT NULL,
    meta_json TEXT,
    idem_key TEXT UNIQUE
  );
  CREATE INDEX ledger_user ON credit_ledger(user_id, at DESC);
  CREATE INDEX ledger_run ON credit_ledger(run_id);

  CREATE TABLE push_tokens (
    expo_token TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    live_activity_token TEXT,
    platform TEXT NOT NULL,
    created_at INTEGER NOT NULL
  );

  CREATE TABLE referrals (
    invitee_id TEXT PRIMARY KEY,
    inviter_id TEXT NOT NULL,
    code TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    credited_at INTEGER
  );

  CREATE TABLE webhook_events (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    user_id TEXT,
    received_at INTEGER NOT NULL
  );

  CREATE TABLE llm_calls (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    day TEXT NOT NULL,
    user_id TEXT,
    task_id TEXT,
    run_id TEXT,
    purpose TEXT NOT NULL,
    model TEXT NOT NULL,
    in_tokens INTEGER,
    out_tokens INTEGER,
    cost_usd REAL NOT NULL,
    ms INTEGER NOT NULL,
    created_at INTEGER NOT NULL
  );
  CREATE INDEX llm_calls_day ON llm_calls(day);
  `,
  /* 2 */ `
  ALTER TABLE sources ADD COLUMN cited INTEGER NOT NULL DEFAULT 0;
  `,
];

export type Row = Record<string, SQLInputValue>;

export class Sqlite {
  readonly db: DatabaseSync;
  private depth = 0;

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA synchronous = NORMAL;');
    this.migrate();
  }

  private migrate() {
    const current = Number((this.db.prepare('PRAGMA user_version').get() as { user_version: number }).user_version);
    for (let v = current; v < MIGRATIONS.length; v++) {
      this.db.exec('BEGIN');
      try {
        this.db.exec(MIGRATIONS[v]!);
        this.db.exec(`PRAGMA user_version = ${v + 1}`);
        this.db.exec('COMMIT');
      } catch (err) {
        this.db.exec('ROLLBACK');
        throw err;
      }
    }
  }

  get<T = Row>(sql: string, ...params: SQLInputValue[]): T | undefined {
    return this.db.prepare(sql).get(...params) as T | undefined;
  }

  all<T = Row>(sql: string, ...params: SQLInputValue[]): T[] {
    return this.db.prepare(sql).all(...params) as T[];
  }

  run(sql: string, ...params: SQLInputValue[]): { changes: number; lastInsertRowid: number } {
    const r = this.db.prepare(sql).run(...params);
    return { changes: Number(r.changes), lastInsertRowid: Number(r.lastInsertRowid) };
  }

  /** Runs `fn` in one transaction (nested calls join the outer one). */
  tx<T>(fn: () => T): T {
    if (this.depth > 0) return fn();
    this.db.exec('BEGIN IMMEDIATE');
    this.depth++;
    try {
      const out = fn();
      this.db.exec('COMMIT');
      return out;
    } catch (err) {
      this.db.exec('ROLLBACK');
      throw err;
    } finally {
      this.depth--;
    }
  }

  close() {
    this.db.close();
  }
}
