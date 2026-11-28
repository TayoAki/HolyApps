import type {
  Approval,
  Cost,
  Estimate,
  FailureReason,
  FileKind,
  Mode,
  Question,
  RunSummary,
  Schedule,
  ScheduleRule,
  ScheduleRun,
  Step,
  StepKind,
  StepStatus,
  Task,
  TaskStatus,
  TaskSummary,
  ToolCall,
  User,
  Provider,
  Locale,
  WorkType,
} from './contract.js';
import type { ApprovalRow, FileRow, QuestionRow, RunRow, ScheduleRow, StepRow, Store, TaskRow, ToolCallRow, UserRow } from './db/store.js';
import type { FileService } from './files.js';
import type { Ledger } from './credits/ledger.js';
import { strings } from './i18n.js';
import type { StoredPlan } from './agent/tools.js';

const iso = (t: number | null | undefined) => (t ? new Date(t).toISOString() : null);

export function userView(u: UserRow): User {
  const providers: Provider[] = [];
  if (u.apple_sub) providers.push('apple');
  if (u.google_sub) providers.push('google');
  if (u.has_email_login) providers.push('email');
  return {
    id: u.id,
    email: u.email,
    name: u.name,
    workType: (u.work_type as WorkType | null) ?? null,
    workRole: u.work_role,
    locale: (u.locale as Locale) ?? 'en',
    timezone: u.timezone,
    providers,
    createdAt: new Date(u.created_at).toISOString(),
  };
}

export function toolCallView(c: ToolCallRow): ToolCall {
  return { id: c.id, tool: c.tool, label: c.label, at: new Date(c.created_at).toISOString(), status: c.status as ToolCall['status'] };
}

export function stepView(s: StepRow, version: number, calls: ToolCallRow[], files: FileRow[]): Step {
  return {
    id: s.id,
    idx: s.idx,
    runVersion: version,
    title: s.title,
    kind: s.kind as StepKind,
    status: s.status as StepStatus,
    detail: s.detail,
    startedAt: iso(s.started_at),
    endedAt: iso(s.ended_at),
    toolCalls: calls.filter((c) => c.step_id === s.id).map(toolCallView),
    fileIds: files.filter((f) => f.run_id === s.run_id && calls.some((c) => c.step_id === s.id && c.output_ref === f.id)).map((f) => f.id),
  };
}

export function questionView(q: QuestionRow): Question {
  return {
    id: q.id,
    taskId: q.task_id,
    prompt: q.prompt,
    options: JSON.parse(q.options_json) as string[],
    default: q.default_answer,
    answer: q.answer,
    answeredBy: (q.answered_by as Question['answeredBy']) ?? null,
    deadlineAt: new Date(q.deadline_at).toISOString(),
    decidedAt: iso(q.decided_at),
    createdAt: new Date(q.created_at).toISOString(),
  };
}

export function approvalView(a: ApprovalRow): Approval {
  return {
    id: a.id,
    taskId: a.task_id,
    kind: a.kind as Approval['kind'],
    title: a.title,
    detail: a.detail,
    approveLabel: a.approve_label,
    denyLabel: a.deny_label,
    extraCredits: a.extra_credits,
    decision: (a.decision as Approval['decision']) ?? null,
    decidedAt: iso(a.decided_at),
    createdAt: new Date(a.created_at).toISOString(),
  };
}

export function runEstimate(r: RunRow): Estimate {
  return { creditsLow: r.estimate_low, creditsHigh: r.estimate_high, minutes: r.minutes };
}

export class Views {
  constructor(
    private readonly deps: { store: Store; files: FileService; ledger: Ledger; usdPerCredit: number },
  ) {}

  /** Credits a run has used so far (live) or was charged (settled). */
  runCost(r: RunRow): Cost {
    const { ledger } = this.deps;
    const settled = ['done', 'failed', 'canceled'].includes(r.status);
    const used = Math.ceil(r.cost_usd / this.deps.usdPerCredit - 1e-9);
    return {
      held: settled ? 0 : ledger.heldForRun(r.id),
      charged: settled ? ledger.chargedForRun(r.id) : r.free ? 0 : used,
      refunded: ledger.refundedForRun(r.id),
    };
  }

  taskCost(runs: RunRow[]): Cost {
    return runs.map((r) => this.runCost(r)).reduce((a, b) => ({ held: a.held + b.held, charged: a.charged + b.charged, refunded: a.refunded + b.refunded }), { held: 0, charged: 0, refunded: 0 });
  }

  runSummary(r: RunRow, files: FileRow[]): RunSummary {
    return {
      id: r.id,
      version: r.version,
      status: r.status as TaskStatus,
      prompt: r.prompt,
      changed: r.changed,
      estimate: runEstimate(r),
      cost: this.runCost(r),
      free: !!r.free,
      createdAt: new Date(r.created_at).toISOString(),
      finishedAt: iso(r.finished_at),
      outputIds: files.filter((f) => f.run_id === r.id && f.origin === 'output' && f.kind !== 'image').map((f) => f.id),
    };
  }

  task(t: TaskRow, locale: Locale): Task {
    const { store, files } = this.deps;
    const runs = store.runsForTask(t.id);
    const current = runs.find((r) => r.id === t.current_run_id) ?? runs.at(-1);
    const allFiles = store.filesForTask(t.id);
    const calls = store.toolCallsForTask(t.id);
    const steps = store.stepsForTask(t.id).map((s) => stepView(s, s.version, calls, allFiles));
    const outputs = allFiles.filter((f) => f.origin === 'output' && f.kind !== 'image' && !f.hidden);
    // The newest version of each file comes first; older versions stay reachable through the viewer.
    const latest = outputs.filter((f) => !outputs.some((o) => o.supersedes_id === f.id));
    const failure = current?.status === 'failed' && current.failure_reason
      ? {
          reason: current.failure_reason as FailureReason,
          message: current.failure_message ?? strings(locale).failure[current.failure_reason as FailureReason] ?? '',
          refunded: this.deps.ledger.refundedForRun(current.id),
          partial: !!current.partial,
          canRetry: current.failure_reason !== 'canceled',
        }
      : null;
    const started = current?.started_at ?? null;
    const end = current?.finished_at ?? Date.now();
    return {
      id: t.id,
      title: t.title,
      prompt: t.prompt,
      status: t.status as TaskStatus,
      mode: t.mode as Mode,
      createdAt: new Date(t.created_at).toISOString(),
      updatedAt: new Date(t.updated_at).toISOString(),
      startedAt: iso(t.started_at),
      finishedAt: iso(t.finished_at),
      favourite: !!t.favourite,
      archived: !!t.archived,
      scheduleId: t.schedule_id,
      templateId: t.template_id,
      steps,
      questions: store.questionsForTask(t.id).map(questionView),
      approvals: store.approvalsForTask(t.id).map(approvalView),
      inputs: store.taskInputs(t.id).map((f) => files.ref(f, t.title)),
      outputs: latest.sort((a, b) => (b.run_version ?? 0) - (a.run_version ?? 0) || a.created_at - b.created_at).map((f) => files.ref(f, t.title)),
      cost: this.taskCost(runs),
      runs: runs.map((r) => this.runSummary(r, allFiles)),
      version: current?.version ?? 1,
      headline: t.headline,
      followUps: JSON.parse(t.follow_ups_json) as string[],
      failure,
      partial: !!current?.partial,
      rating: t.rating,
      sources: store.citedSourcesForTask(t.id).map((s) => ({ n: s.n, title: s.title, url: s.url, publisher: s.publisher, quote: s.quote })),
      estimate: current ? runEstimate(current) : { creditsLow: 0, creditsHigh: 0, minutes: 0 },
      free: !!current?.free,
      elapsedMs: started ? Math.max(0, end - started) : 0,
      notes: store.notesForTask(t.id).map((n) => ({ id: n.id, text: n.text, at: new Date(n.created_at).toISOString(), read: !!n.read_at })),
      lastEventAt: iso(t.last_event_at),
    };
  }

  summary(t: TaskRow): TaskSummary {
    const { store, files } = this.deps;
    const runs = store.runsForTask(t.id);
    const current = runs.find((r) => r.id === t.current_run_id) ?? runs.at(-1);
    const steps = current ? store.stepsForRun(current.id) : [];
    const running = steps.find((s) => s.status === 'running') ?? steps.find((s) => s.status === 'pending');
    const doneCount = steps.filter((s) => s.status === 'done' || s.status === 'warning').length;
    const outs = store.filesForTask(t.id).filter((f) => f.origin === 'output' && f.kind !== 'image' && !f.hidden);
    const main = outs.sort((a, b) => (b.run_version ?? 0) - (a.run_version ?? 0) || a.created_at - b.created_at)[0];
    const q = store.questionsForTask(t.id).find((x) => !x.decided_at);
    const a = store.approvalsForTask(t.id).find((x) => !x.decision);
    return {
      id: t.id,
      title: t.title,
      status: t.status as TaskStatus,
      mode: t.mode as Mode,
      createdAt: new Date(t.created_at).toISOString(),
      updatedAt: new Date(t.updated_at).toISOString(),
      finishedAt: iso(t.finished_at),
      favourite: !!t.favourite,
      scheduleId: t.schedule_id,
      step: steps.length && running ? { idx: Math.min(doneCount, steps.length - 1), total: steps.length, title: running.title, detail: running.detail } : null,
      startedAt: iso(current?.started_at),
      mainOutput: main ? { id: main.id, kind: main.kind as FileKind, name: main.name } : null,
      headline: t.headline,
      cost: this.taskCost(runs),
      free: !!current?.free,
      question: q ? questionView(q) : null,
      approval: a ? approvalView(a) : null,
      failureReason: (current?.failure_reason as FailureReason | null) ?? null,
      partial: !!current?.partial,
    };
  }

  schedule(s: ScheduleRow, nextRunAt: number | null = s.next_run_at): Schedule {
    const { store } = this.deps;
    const runs = this.scheduleRuns(s);
    const src = store.getTask(s.task_id);
    const srcRun = src ? (store.runsForTask(src.id)[0] ?? null) : null;
    const est = srcRun ? runEstimate(srcRun) : { creditsLow: 0, creditsHigh: 0, minutes: 0 };
    return {
      id: s.id,
      taskId: s.task_id,
      title: s.title,
      rule: JSON.parse(s.rule_json) as ScheduleRule,
      paused: !!s.paused,
      pausedReason: (s.paused_reason as Schedule['pausedReason']) ?? null,
      nextRunAt: s.paused ? null : iso(nextRunAt),
      lastRun: runs[0] ?? null,
      estimatePerRun: est,
      createdAt: new Date(s.created_at).toISOString(),
    };
  }

  scheduleRuns(s: ScheduleRow): ScheduleRun[] {
    const { store } = this.deps;
    return store
      .tasksForSchedule(s.id)
      .filter((t) => t.id !== s.task_id)
      .map((t) => {
        const runs = store.runsForTask(t.id);
        const main = store.filesForTask(t.id).find((f) => f.origin === 'output' && f.kind !== 'image');
        return { taskId: t.id, status: t.status as TaskStatus, at: new Date(t.created_at).toISOString(), credits: this.taskCost(runs).charged - this.taskCost(runs).refunded, mainOutputId: main?.id ?? null };
      });
  }
}

export function planOf(r: RunRow): StoredPlan {
  return JSON.parse(r.plan_json) as StoredPlan;
}
