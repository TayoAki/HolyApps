import { randomBytes } from 'node:crypto';
import type { SQLInputValue } from 'node:sqlite';
import { Sqlite } from './sqlite.js';

/** Short random ids with a type prefix ("tsk_3f9k2…"). */
export function newId(prefix: string): string {
  const alphabet = '0123456789abcdefghjkmnpqrstvwxyz';
  const bytes = randomBytes(14);
  let out = '';
  for (const b of bytes) out += alphabet[b % 32];
  return `${prefix}_${out}`;
}

export type UserRow = {
  id: string;
  email: string | null;
  email_verified: number;
  apple_sub: string | null;
  google_sub: string | null;
  has_email_login: number;
  name: string | null;
  locale: string;
  timezone: string;
  work_type: string | null;
  work_role: string | null;
  plan: string;
  plan_product: string | null;
  plan_period: string | null;
  plan_expires_at: number | null;
  plan_will_renew: number;
  plan_in_trial: number;
  renews_at: number | null;
  first_task_done: number;
  referral_code: string;
  referred_by: string | null;
  pref_mode: string;
  pref_auto_delete_days: number | null;
  pref_output_language: string;
  created_at: number;
  updated_at: number;
};

export type DraftRow = {
  id: string;
  user_id: string;
  task_id: string | null;
  request_json: string;
  plan_json: string;
  estimate_low: number;
  estimate_high: number;
  minutes: number;
  free: number;
  mode: string;
  created_at: number;
  expires_at: number;
};

export type TaskRow = {
  id: string;
  user_id: string;
  title: string;
  prompt: string;
  mode: string;
  template_id: string | null;
  status: string;
  favourite: number;
  archived: number;
  schedule_id: string | null;
  current_run_id: string | null;
  headline: string | null;
  follow_ups_json: string;
  rating: number | null;
  rating_comment: string | null;
  replace_pref: string | null;
  output_language: string;
  created_at: number;
  updated_at: number;
  started_at: number | null;
  finished_at: number | null;
  last_event_at: number | null;
};

export type RunRow = {
  id: string;
  task_id: string;
  user_id: string;
  version: number;
  status: string;
  prompt: string | null;
  changed: string | null;
  plan_json: string;
  estimate_low: number;
  estimate_high: number;
  minutes: number;
  ceiling: number;
  free: number;
  held: number;
  charged: number;
  refunded: number;
  cost_usd: number;
  failure_reason: string | null;
  failure_message: string | null;
  partial: number;
  state_json: string | null;
  attempts: number;
  created_at: number;
  started_at: number | null;
  finished_at: number | null;
};

export type StepRow = {
  id: string;
  run_id: string;
  task_id: string;
  idx: number;
  title: string;
  kind: string;
  status: string;
  detail: string | null;
  started_at: number | null;
  ended_at: number | null;
};

export type ToolCallRow = {
  id: string;
  run_id: string;
  step_id: string | null;
  tool: string;
  label: string;
  input_json: string | null;
  output_ref: string | null;
  cost_usd: number;
  status: string;
  created_at: number;
};

export type QuestionRow = {
  id: string;
  run_id: string;
  task_id: string;
  user_id: string;
  tool_call_id: string | null;
  prompt: string;
  options_json: string;
  default_answer: string | null;
  answer: string | null;
  answered_by: string | null;
  deadline_at: number;
  decided_at: number | null;
  created_at: number;
};

export type ApprovalRow = {
  id: string;
  run_id: string;
  task_id: string;
  user_id: string;
  tool_call_id: string | null;
  kind: string;
  title: string;
  detail: string;
  approve_label: string;
  deny_label: string;
  extra_credits: number | null;
  file_id: string | null;
  decision: string | null;
  decided_at: number | null;
  created_at: number;
};

export type FileRow = {
  id: string;
  user_id: string;
  task_id: string | null;
  run_id: string | null;
  run_version: number | null;
  origin: string;
  kind: string;
  name: string;
  mime: string;
  size: number;
  pages: number | null;
  storage_key: string;
  pdf_key: string | null;
  preview_keys_json: string;
  data_key: string | null;
  text_key: string | null;
  link_token: string | null;
  link_created_at: number | null;
  supersedes_id: string | null;
  hidden: number;
  created_at: number;
};

export type SourceRow = { id: string; task_id: string; run_id: string; n: number; url: string; title: string; publisher: string; quote: string; fetched_at: number; cited?: number };

export type ScheduleRow = {
  id: string;
  user_id: string;
  task_id: string;
  title: string;
  rule_json: string;
  paused: number;
  paused_reason: string | null;
  next_run_at: number | null;
  created_at: number;
};

export type LedgerRow = {
  id: string;
  user_id: string;
  at: number;
  delta: number;
  kind: string;
  bucket: string | null;
  task_id: string | null;
  run_id: string | null;
  title: string;
  meta_json: string | null;
  idem_key: string | null;
};

export type EventRow = { id: number; task_id: string; type: string; data_json: string; created_at: number };

type Patch<T> = Partial<Omit<T, 'id'>>;

function setClause(patch: Record<string, unknown>): { sql: string; values: SQLInputValue[] } {
  const keys = Object.keys(patch).filter((k) => patch[k] !== undefined);
  for (const k of keys) if (!/^[a-z_]+$/.test(k)) throw new Error(`bad column ${k}`);
  return { sql: keys.map((k) => `${k} = ?`).join(', '), values: keys.map((k) => patch[k] as SQLInputValue) };
}

/**
 * Every query the app makes. One SQLite implementation; a Postgres one would implement the
 * same public methods (see db/sqlite.ts).
 */
export class Store {
  constructor(readonly sql: Sqlite) {}

  static open(path: string): Store {
    return new Store(new Sqlite(path));
  }

  tx<T>(fn: () => T): T {
    return this.sql.tx(fn);
  }

  close() {
    this.sql.close();
  }

  private update(table: string, id: string, patch: Record<string, unknown>, idCol = 'id') {
    const { sql, values } = setClause(patch);
    if (!sql) return;
    this.sql.run(`UPDATE ${table} SET ${sql} WHERE ${idCol} = ?`, ...values, id);
  }

  private insert(table: string, row: Record<string, unknown>) {
    const keys = Object.keys(row).filter((k) => row[k] !== undefined);
    this.sql.run(`INSERT INTO ${table} (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`, ...keys.map((k) => (row[k] ?? null) as SQLInputValue));
  }

  /* ------------------------------------------------------------- users */

  insertUser(row: UserRow) {
    this.insert('users', row);
  }
  getUser(id: string) {
    return this.sql.get<UserRow>('SELECT * FROM users WHERE id = ?', id);
  }
  userByAppleSub(sub: string) {
    return this.sql.get<UserRow>('SELECT * FROM users WHERE apple_sub = ?', sub);
  }
  userByGoogleSub(sub: string) {
    return this.sql.get<UserRow>('SELECT * FROM users WHERE google_sub = ?', sub);
  }
  /** Only verified emails link accounts. */
  userByVerifiedEmail(email: string) {
    return this.sql.get<UserRow>('SELECT * FROM users WHERE email = ? AND email_verified = 1 ORDER BY created_at LIMIT 1', email);
  }
  userByReferralCode(code: string) {
    return this.sql.get<UserRow>('SELECT * FROM users WHERE referral_code = ?', code.toUpperCase());
  }
  updateUser(id: string, patch: Patch<UserRow>) {
    this.update('users', id, { ...patch, updated_at: Date.now() });
  }
  deleteUser(id: string) {
    this.tx(() => {
      for (const t of ['sessions', 'drafts', 'schedules', 'push_tokens', 'files', 'tasks']) this.sql.run(`DELETE FROM ${t} WHERE user_id = ?`, id);
      this.sql.run('DELETE FROM referrals WHERE invitee_id = ? OR inviter_id = ?', id, id);
      // The ledger keeps anonymised totals only (needed for tax): titles and task links go.
      this.sql.run("UPDATE credit_ledger SET user_id = 'deleted', title = 'Deleted account', task_id = NULL, run_id = NULL, meta_json = NULL WHERE user_id = ?", id);
      this.sql.run('DELETE FROM users WHERE id = ?', id);
    });
  }

  /* ---------------------------------------------------------- sessions */

  insertSession(tokenHash: string, userId: string, expiresAt: number) {
    const now = Date.now();
    this.insert('sessions', { token_hash: tokenHash, user_id: userId, created_at: now, expires_at: expiresAt, last_seen_at: now });
  }
  getSession(tokenHash: string) {
    return this.sql.get<{ token_hash: string; user_id: string; expires_at: number; last_seen_at: number }>('SELECT * FROM sessions WHERE token_hash = ?', tokenHash);
  }
  touchSession(tokenHash: string, expiresAt: number) {
    this.sql.run('UPDATE sessions SET expires_at = ?, last_seen_at = ? WHERE token_hash = ?', expiresAt, Date.now(), tokenHash);
  }
  deleteSession(tokenHash: string) {
    this.sql.run('DELETE FROM sessions WHERE token_hash = ?', tokenHash);
  }

  /* ------------------------------------------------------- email codes */

  insertEmailCode(row: { id: string; email: string; code_hash: string; created_at: number; expires_at: number }) {
    this.insert('email_codes', row);
  }
  emailCodesSince(email: string, since: number) {
    return this.sql.get<{ n: number }>('SELECT COUNT(*) AS n FROM email_codes WHERE email = ? AND created_at >= ?', email, since)!.n;
  }
  latestEmailCode(email: string) {
    return this.sql.get<{ id: string; code_hash: string; created_at: number; expires_at: number; attempts: number; used_at: number | null }>(
      'SELECT * FROM email_codes WHERE email = ? ORDER BY created_at DESC LIMIT 1',
      email,
    );
  }
  updateEmailCode(id: string, patch: { attempts?: number; used_at?: number }) {
    this.update('email_codes', id, patch);
  }

  /* ------------------------------------------------------------ drafts */

  insertDraft(row: DraftRow) {
    this.insert('drafts', row);
  }
  getDraft(id: string) {
    return this.sql.get<DraftRow>('SELECT * FROM drafts WHERE id = ?', id);
  }
  deleteDraft(id: string) {
    this.sql.run('DELETE FROM drafts WHERE id = ?', id);
  }
  purgeDrafts(now: number) {
    return this.sql.run('DELETE FROM drafts WHERE expires_at < ?', now).changes;
  }

  /* ------------------------------------------------------------- tasks */

  insertTask(row: TaskRow) {
    this.insert('tasks', row);
  }
  getTask(id: string) {
    return this.sql.get<TaskRow>('SELECT * FROM tasks WHERE id = ?', id);
  }
  updateTask(id: string, patch: Patch<TaskRow>) {
    this.update('tasks', id, { ...patch, updated_at: Date.now() });
  }
  deleteTask(id: string) {
    this.sql.run('DELETE FROM tasks WHERE id = ?', id);
  }
  listTasks(userId: string, opts: { statuses?: string[]; favourite?: boolean; scheduled?: boolean; archived?: boolean; q?: string; before?: number; limit: number }) {
    const where = ['t.user_id = ?'];
    const params: SQLInputValue[] = [userId];
    if (opts.statuses?.length) {
      where.push(`t.status IN (${opts.statuses.map(() => '?').join(',')})`);
      params.push(...opts.statuses);
    }
    if (opts.favourite) where.push('t.favourite = 1');
    if (opts.scheduled) where.push('t.schedule_id IS NOT NULL');
    where.push(opts.archived ? 't.archived = 1' : 't.archived = 0');
    if (opts.q) {
      const like = `%${opts.q.replace(/[%_]/g, (m) => `\\${m}`)}%`;
      where.push("(t.title LIKE ? ESCAPE '\\' OR t.prompt LIKE ? ESCAPE '\\' OR EXISTS (SELECT 1 FROM files f WHERE f.task_id = t.id AND f.name LIKE ? ESCAPE '\\'))");
      params.push(like, like, like);
    }
    if (opts.before) {
      where.push('t.updated_at < ?');
      params.push(opts.before);
    }
    return this.sql.all<TaskRow>(`SELECT t.* FROM tasks t WHERE ${where.join(' AND ')} ORDER BY t.updated_at DESC LIMIT ?`, ...params, opts.limit);
  }
  countTasks(userId: string, statuses: string[]) {
    return this.sql.get<{ n: number }>(`SELECT COUNT(*) AS n FROM tasks WHERE user_id = ? AND archived = 0 AND status IN (${statuses.map(() => '?').join(',')})`, userId, ...statuses)!.n;
  }
  /** Tasks finished successfully, for the free-first-task rule and referral credit. */
  doneTaskCount(userId: string) {
    return this.sql.get<{ n: number }>("SELECT COUNT(*) AS n FROM task_runs WHERE user_id = ? AND status = 'done'", userId)!.n;
  }

  /* -------------------------------------------------------------- runs */

  insertRun(row: RunRow) {
    this.insert('task_runs', row);
  }
  getRun(id: string) {
    return this.sql.get<RunRow>('SELECT * FROM task_runs WHERE id = ?', id);
  }
  updateRun(id: string, patch: Patch<RunRow>) {
    this.update('task_runs', id, patch);
  }
  runsForTask(taskId: string) {
    return this.sql.all<RunRow>('SELECT * FROM task_runs WHERE task_id = ? ORDER BY version', taskId);
  }
  runsByStatus(statuses: string[]) {
    return this.sql.all<RunRow>(`SELECT * FROM task_runs WHERE status IN (${statuses.map(() => '?').join(',')}) ORDER BY created_at`, ...statuses);
  }
  activeRunCount(userId: string) {
    return this.sql.get<{ n: number }>("SELECT COUNT(*) AS n FROM task_runs WHERE user_id = ? AND status IN ('running','needs_you')", userId)!.n;
  }
  /** Runs holding a parallel slot or waiting for one (queued counts against the limit at start). */
  occupiedRunCount(userId: string) {
    return this.sql.get<{ n: number }>("SELECT COUNT(*) AS n FROM task_runs WHERE user_id = ? AND status IN ('queued','running','needs_you')", userId)!.n;
  }
  hasActiveFreeRun(userId: string) {
    return !!this.sql.get("SELECT 1 AS x FROM task_runs WHERE user_id = ? AND free = 1 AND status IN ('queued','running','needs_you') LIMIT 1", userId);
  }

  /* ------------------------------------------------------------- steps */

  insertStep(row: StepRow) {
    this.insert('steps', row);
  }
  stepsForRun(runId: string) {
    return this.sql.all<StepRow>('SELECT * FROM steps WHERE run_id = ? ORDER BY idx', runId);
  }
  stepsForTask(taskId: string) {
    return this.sql.all<StepRow & { version: number }>(
      'SELECT s.*, r.version AS version FROM steps s JOIN task_runs r ON r.id = s.run_id WHERE s.task_id = ? ORDER BY r.version, s.idx',
      taskId,
    );
  }
  getStep(id: string) {
    return this.sql.get<StepRow>('SELECT * FROM steps WHERE id = ?', id);
  }
  updateStep(id: string, patch: Patch<StepRow>) {
    this.update('steps', id, patch);
  }

  /* -------------------------------------------------------- tool calls */

  insertToolCall(row: ToolCallRow) {
    this.insert('tool_calls', row);
  }
  updateToolCall(id: string, patch: Patch<ToolCallRow>) {
    this.update('tool_calls', id, patch);
  }
  getToolCall(id: string) {
    return this.sql.get<ToolCallRow>('SELECT * FROM tool_calls WHERE id = ?', id);
  }
  toolCallsForTask(taskId: string) {
    return this.sql.all<ToolCallRow>('SELECT c.* FROM tool_calls c JOIN task_runs r ON r.id = c.run_id WHERE r.task_id = ? ORDER BY c.created_at', taskId);
  }

  /* ------------------------------------------------------------ events */

  insertEvent(taskId: string, type: string, data: unknown): number {
    const now = Date.now();
    const r = this.sql.run('INSERT INTO task_events (task_id, type, data_json, created_at) VALUES (?, ?, ?, ?)', taskId, type, JSON.stringify(data), now);
    this.sql.run('UPDATE tasks SET last_event_at = ? WHERE id = ?', now, taskId);
    return r.lastInsertRowid;
  }
  eventsSince(taskId: string, afterId: number, limit = 500) {
    return this.sql.all<EventRow>('SELECT * FROM task_events WHERE task_id = ? AND id > ? ORDER BY id LIMIT ?', taskId, afterId, limit);
  }

  /* ------------------------------------------------ questions, approvals */

  insertQuestion(row: QuestionRow) {
    this.insert('questions', row);
  }
  getQuestion(id: string) {
    return this.sql.get<QuestionRow>('SELECT * FROM questions WHERE id = ?', id);
  }
  questionByToolCall(runId: string, toolCallId: string) {
    return this.sql.get<QuestionRow>('SELECT * FROM questions WHERE run_id = ? AND tool_call_id = ?', runId, toolCallId);
  }
  updateQuestion(id: string, patch: Patch<QuestionRow>) {
    this.update('questions', id, patch);
  }
  questionsForTask(taskId: string) {
    return this.sql.all<QuestionRow>('SELECT * FROM questions WHERE task_id = ? ORDER BY created_at', taskId);
  }
  questionCountForRun(runId: string) {
    return this.sql.get<{ n: number }>('SELECT COUNT(*) AS n FROM questions WHERE run_id = ?', runId)!.n;
  }
  dueQuestions(now: number) {
    return this.sql.all<QuestionRow>('SELECT * FROM questions WHERE decided_at IS NULL AND deadline_at <= ?', now);
  }
  insertApproval(row: ApprovalRow) {
    this.insert('approvals', row);
  }
  getApproval(id: string) {
    return this.sql.get<ApprovalRow>('SELECT * FROM approvals WHERE id = ?', id);
  }
  approvalByToolCall(runId: string, toolCallId: string) {
    return this.sql.get<ApprovalRow>('SELECT * FROM approvals WHERE run_id = ? AND tool_call_id = ?', runId, toolCallId);
  }
  updateApproval(id: string, patch: Patch<ApprovalRow>) {
    this.update('approvals', id, patch);
  }
  approvalsForTask(taskId: string) {
    return this.sql.all<ApprovalRow>('SELECT * FROM approvals WHERE task_id = ? ORDER BY created_at', taskId);
  }
  openApprovalForRun(runId: string, kind: string) {
    return this.sql.get<ApprovalRow>('SELECT * FROM approvals WHERE run_id = ? AND kind = ? ORDER BY created_at DESC LIMIT 1', runId, kind);
  }

  /* ------------------------------------------------------------- files */

  insertFile(row: FileRow) {
    this.insert('files', row);
  }
  getFile(id: string) {
    return this.sql.get<FileRow>('SELECT * FROM files WHERE id = ?', id);
  }
  fileByLinkToken(token: string) {
    return this.sql.get<FileRow>('SELECT * FROM files WHERE link_token = ?', token);
  }
  updateFile(id: string, patch: Patch<FileRow>) {
    this.update('files', id, patch);
  }
  deleteFile(id: string) {
    this.sql.run('DELETE FROM files WHERE id = ?', id);
  }
  filesForTask(taskId: string) {
    return this.sql.all<FileRow>('SELECT * FROM files WHERE task_id = ? ORDER BY created_at', taskId);
  }
  filesForUser(userId: string) {
    return this.sql.all<FileRow>('SELECT * FROM files WHERE user_id = ?', userId);
  }
  listFiles(userId: string, opts: { kinds?: string[]; origin?: string; q?: string; before?: number; limit: number; sort?: 'recent' | 'name' }) {
    const where = ["user_id = ?", 'hidden = 0', "origin IN ('upload','output')"];
    const params: SQLInputValue[] = [userId];
    if (opts.kinds?.length) {
      where.push(`kind IN (${opts.kinds.map(() => '?').join(',')})`);
      params.push(...opts.kinds);
    }
    if (opts.origin) {
      where.push('origin = ?');
      params.push(opts.origin);
    }
    if (opts.q) {
      where.push("name LIKE ? ESCAPE '\\'");
      params.push(`%${opts.q.replace(/[%_]/g, (m) => `\\${m}`)}%`);
    }
    if (opts.before) {
      where.push('created_at < ?');
      params.push(opts.before);
    }
    const order = opts.sort === 'name' ? 'name COLLATE NOCASE ASC' : 'created_at DESC';
    return this.sql.all<FileRow>(`SELECT * FROM files WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT ?`, ...params, opts.limit);
  }
  filesOlderThan(userId: string, before: number) {
    return this.sql.all<FileRow>('SELECT * FROM files WHERE user_id = ? AND created_at < ?', userId, before);
  }
  linkTaskInput(taskId: string, fileId: string) {
    this.sql.run('INSERT OR IGNORE INTO task_inputs (task_id, file_id) VALUES (?, ?)', taskId, fileId);
  }
  taskInputs(taskId: string) {
    return this.sql.all<FileRow>('SELECT f.* FROM files f JOIN task_inputs i ON i.file_id = f.id WHERE i.task_id = ? ORDER BY f.created_at', taskId);
  }

  /* ----------------------------------------------------------- sources */

  /** Adds a source once per task and returns its citation number. */
  addSource(row: Omit<SourceRow, 'id' | 'n'>): number {
    return this.tx(() => {
      const existing = this.sql.get<{ n: number }>('SELECT n FROM sources WHERE task_id = ? AND url = ?', row.task_id, row.url);
      if (existing) return existing.n;
      const n = (this.sql.get<{ m: number | null }>('SELECT MAX(n) AS m FROM sources WHERE task_id = ?', row.task_id)!.m ?? 0) + 1;
      this.insert('sources', { ...row, id: newId('src'), n });
      return n;
    });
  }
  updateSourceQuote(taskId: string, n: number, quote: string, title?: string) {
    this.sql.run('UPDATE sources SET quote = ?, title = COALESCE(?, title) WHERE task_id = ? AND n = ?', quote, title ?? null, taskId, n);
  }
  sourcesForTask(taskId: string) {
    return this.sql.all<SourceRow>('SELECT * FROM sources WHERE task_id = ? ORDER BY n', taskId);
  }
  /** Sources a delivered document cites (searches return many more than a document uses). */
  citedSourcesForTask(taskId: string) {
    return this.sql.all<SourceRow>('SELECT * FROM sources WHERE task_id = ? AND cited = 1 ORDER BY n', taskId);
  }
  markSourcesCited(taskId: string, urls: string[]) {
    for (const u of new Set(urls)) this.sql.run('UPDATE sources SET cited = 1 WHERE task_id = ? AND url = ?', taskId, u);
  }

  /* ------------------------------------------------------------- notes */

  insertNote(row: { id: string; task_id: string; text: string; created_at: number }) {
    this.insert('task_notes', row);
  }
  notesForTask(taskId: string) {
    return this.sql.all<{ id: string; text: string; created_at: number; read_at: number | null }>('SELECT * FROM task_notes WHERE task_id = ? ORDER BY created_at', taskId);
  }
  takeUnreadNotes(taskId: string) {
    return this.tx(() => {
      const rows = this.sql.all<{ id: string; text: string }>('SELECT id, text FROM task_notes WHERE task_id = ? AND read_at IS NULL ORDER BY created_at', taskId);
      if (rows.length) this.sql.run('UPDATE task_notes SET read_at = ? WHERE task_id = ? AND read_at IS NULL', Date.now(), taskId);
      return rows;
    });
  }

  /* --------------------------------------------------------- schedules */

  insertSchedule(row: ScheduleRow) {
    this.insert('schedules', row);
  }
  getSchedule(id: string) {
    return this.sql.get<ScheduleRow>('SELECT * FROM schedules WHERE id = ?', id);
  }
  scheduleForTask(taskId: string) {
    return this.sql.get<ScheduleRow>('SELECT * FROM schedules WHERE task_id = ?', taskId);
  }
  updateSchedule(id: string, patch: Patch<ScheduleRow>) {
    this.update('schedules', id, patch);
  }
  deleteSchedule(id: string) {
    this.tx(() => {
      // Past runs keep their link (history); only the source task forgets the schedule.
      this.sql.run('UPDATE tasks SET schedule_id = NULL WHERE id IN (SELECT task_id FROM schedules WHERE id = ?)', id);
      this.sql.run('DELETE FROM schedules WHERE id = ?', id);
    });
  }
  schedulesForUser(userId: string) {
    return this.sql.all<ScheduleRow>('SELECT * FROM schedules WHERE user_id = ? ORDER BY created_at DESC', userId);
  }
  activeScheduleCount(userId: string) {
    return this.sql.get<{ n: number }>('SELECT COUNT(*) AS n FROM schedules WHERE user_id = ?', userId)!.n;
  }
  dueSchedules(now: number) {
    return this.sql.all<ScheduleRow>('SELECT * FROM schedules WHERE paused = 0 AND next_run_at IS NOT NULL AND next_run_at <= ?', now);
  }
  tasksForSchedule(scheduleId: string) {
    return this.sql.all<TaskRow>('SELECT * FROM tasks WHERE schedule_id = ? ORDER BY created_at DESC LIMIT 50', scheduleId);
  }

  /* ------------------------------------------------------------ ledger */

  /** Appends a ledger row. Returns false when `idem_key` was already used (idempotent replays). */
  insertLedger(row: Omit<LedgerRow, 'id'>): boolean {
    if (row.idem_key && this.sql.get('SELECT 1 AS x FROM credit_ledger WHERE idem_key = ?', row.idem_key)) return false;
    this.insert('credit_ledger', { ...row, id: newId('led') });
    return true;
  }
  ledgerForUser(userId: string, before: number | undefined, limit: number) {
    return before
      ? this.sql.all<LedgerRow>('SELECT * FROM credit_ledger WHERE user_id = ? AND at < ? ORDER BY at DESC, rowid DESC LIMIT ?', userId, before, limit)
      : this.sql.all<LedgerRow>('SELECT * FROM credit_ledger WHERE user_id = ? ORDER BY at DESC, rowid DESC LIMIT ?', userId, limit);
  }
  ledgerForRun(runId: string) {
    return this.sql.all<LedgerRow>('SELECT * FROM credit_ledger WHERE run_id = ? ORDER BY at, rowid', runId);
  }
  /** Sum of non-hold rows per bucket. */
  bucketSums(userId: string) {
    return this.sql.all<{ bucket: string; total: number }>(
      "SELECT bucket, COALESCE(SUM(delta), 0) AS total FROM credit_ledger WHERE user_id = ? AND bucket IS NOT NULL GROUP BY bucket",
      userId,
    );
  }
  /** Credits held by runs (hold rows not yet released). */
  heldTotal(userId: string) {
    return -this.sql.get<{ t: number | null }>("SELECT COALESCE(SUM(delta), 0) AS t FROM credit_ledger WHERE user_id = ? AND kind IN ('hold','release')", userId)!.t!;
  }

  /* -------------------------------------------------------------- push */

  upsertPushToken(row: { expo_token: string; user_id: string; live_activity_token: string | null; platform: string }) {
    this.sql.run(
      `INSERT INTO push_tokens (expo_token, user_id, live_activity_token, platform, created_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(expo_token) DO UPDATE SET user_id = excluded.user_id, live_activity_token = excluded.live_activity_token, platform = excluded.platform`,
      row.expo_token,
      row.user_id,
      row.live_activity_token,
      row.platform,
      Date.now(),
    );
  }
  pushTokens(userId: string) {
    return this.sql.all<{ expo_token: string; live_activity_token: string | null; platform: string }>('SELECT * FROM push_tokens WHERE user_id = ?', userId);
  }
  deletePushToken(token: string) {
    this.sql.run('DELETE FROM push_tokens WHERE expo_token = ?', token);
  }

  /* --------------------------------------------------------- referrals */

  insertReferral(row: { invitee_id: string; inviter_id: string; code: string; created_at: number }) {
    this.insert('referrals', row);
  }
  referralForInvitee(inviteeId: string) {
    return this.sql.get<{ invitee_id: string; inviter_id: string; credited_at: number | null }>('SELECT * FROM referrals WHERE invitee_id = ?', inviteeId);
  }
  markReferralCredited(inviteeId: string) {
    this.sql.run('UPDATE referrals SET credited_at = ? WHERE invitee_id = ?', Date.now(), inviteeId);
  }
  referralStats(inviterId: string, monthStart: number) {
    return this.sql.get<{ invited: number; credited: number; thisMonth: number }>(
      `SELECT COUNT(*) AS invited,
              COALESCE(SUM(CASE WHEN credited_at IS NOT NULL THEN 1 ELSE 0 END), 0) AS credited,
              COALESCE(SUM(CASE WHEN credited_at >= ? THEN 1 ELSE 0 END), 0) AS thisMonth
         FROM referrals WHERE inviter_id = ?`,
      monthStart,
      inviterId,
    )!;
  }

  /* ---------------------------------------------------------- webhooks */

  /** Records a webhook event id. Returns false if it was seen before. */
  recordWebhook(id: string, type: string, userId: string | null): boolean {
    const r = this.sql.run('INSERT OR IGNORE INTO webhook_events (id, type, user_id, received_at) VALUES (?, ?, ?, ?)', id, type, userId, Date.now());
    return r.changes === 1;
  }

  /* --------------------------------------------------------- llm spend */

  insertLlmCall(row: { day: string; user_id: string | null; task_id: string | null; run_id: string | null; purpose: string; model: string; in_tokens: number | null; out_tokens: number | null; cost_usd: number; ms: number }) {
    this.insert('llm_calls', { ...row, created_at: Date.now() });
  }
  spendForDay(day: string) {
    return this.sql.get<{ t: number | null }>('SELECT COALESCE(SUM(cost_usd), 0) AS t FROM llm_calls WHERE day = ?', day)!.t ?? 0;
  }
}
