import type { Config } from '../config.js';
import {
  PLAN_LIMITS,
  type AnswerRequest,
  type ApproveRequest,
  type CancelResponse,
  type FollowupRequest,
  type Locale,
  type Mode,
  type Plan,
  type PlanRequest,
  type PlanResponse,
  type StartTaskRequest,
  type Task,
} from '../contract.js';
import { ceilingFor, estimate } from '../credits/estimate.js';
import { InsufficientCreditsError, type Ledger } from '../credits/ledger.js';
import { newId, type DraftRow, type FileRow, type RunRow, type Store, type TaskRow, type UserRow } from '../db/store.js';
import { HttpError, MESSAGES } from '../errors.js';
import type { FileService } from '../files.js';
import { asLocale, strings } from '../i18n.js';
import type { SpendGuard } from '../llm/client.js';
import type { Logger } from '../log.js';
import type { JobQueue } from '../queue/queue.js';
import type { TemplateCatalog } from '../templates/catalog.js';
import { approvalView, planOf, questionView, type Views } from '../views.js';
import type { EventBus } from './events.js';
import type { Planner } from './planner.js';
import type { AgentRuntime } from './runtime.js';
import { emptyState, type PlannedStep, type RunState, type StoredPlan } from './tools.js';

const DRAFT_TTL = 24 * 3600_000;

type Draft = { req: PlanRequest; plan: StoredPlan; fileIds: string[]; links: string[]; prompt: string; refusal: { reason: string; suggestions: string[] } | null; followUp: boolean };

export function planFor(user: UserRow): Plan {
  return (user.plan as Plan) in PLAN_LIMITS ? (user.plan as Plan) : 'free';
}

export class TaskService {
  constructor(
    private readonly d: {
      config: Config;
      store: Store;
      files: FileService;
      ledger: Ledger;
      planner: Planner;
      templates: TemplateCatalog;
      queue: JobQueue;
      bus: EventBus;
      views: Views;
      runtime: AgentRuntime;
      guard: SpendGuard;
      log: Logger;
      now?: () => number;
    },
  ) {}

  private now() {
    return (this.d.now ?? Date.now)();
  }

  private ownTask(user: UserRow, taskId: string): TaskRow {
    const t = this.d.store.getTask(taskId);
    if (!t || t.user_id !== user.id) throw new HttpError(404, 'not_found', MESSAGES.notFound);
    return t;
  }

  private currentRun(t: TaskRow): RunRow {
    const runs = this.d.store.runsForTask(t.id);
    const r = runs.find((x) => x.id === t.current_run_id) ?? runs.at(-1);
    if (!r) throw new HttpError(404, 'not_found', MESSAGES.notFound);
    return r;
  }

  view(user: UserRow, taskId: string): Task {
    return this.d.views.task(this.ownTask(user, taskId), asLocale(user.locale));
  }

  private assertMode(user: UserRow, mode: Mode) {
    if (!PLAN_LIMITS[planFor(user)].modes.includes(mode)) throw new HttpError(402, 'plan_required', 'Best quality is part of Pro.');
  }

  private assertBusyFree() {
    if (!this.d.guard.available()) throw new HttpError(503, 'service_busy', MESSAGES.busy, { 'Retry-After': '600' });
  }

  /* ---------------------------------------------------------------- plan */

  async plan(user: UserRow, req: PlanRequest, followUpTask: TaskRow | null = null): Promise<PlanResponse> {
    const { store, templates, ledger } = this.d;
    this.assertMode(user, req.mode);
    this.assertBusyFree();
    const locale: Locale = asLocale(req.locale ?? user.locale);
    const template = req.templateId ? templates.get(req.templateId) : null;
    if (req.templateId && !template) throw new HttpError(400, 'bad_request', 'That template no longer exists.');
    let prompt = req.prompt.trim();
    const fileIds = [...new Set(req.fileIds)];
    let templatePrompt: string | null = null;
    if (template) {
      templatePrompt = template.samplePrompt || template.sample === 'topic' ? templates.samplePrompt(template, locale) : (locale === 'zh-Hans' ? template.zh.prompt : template.en.prompt);
      if (req.useSample) {
        // The composer trims what it sends, and topic templates end in "on: ", so compare trimmed.
        if (!prompt || prompt === (locale === 'zh-Hans' ? template.zh.prompt : template.en.prompt).trim()) prompt = templates.samplePrompt(template, locale);
        for (const s of await templates.sampleFiles(template)) fileIds.push((await this.d.files.copySample(user.id, s)).id);
        templatePrompt = templates.samplePrompt(template, locale);
      }
    }
    const inputs: FileRow[] = fileIds.map((id) => {
      const f = store.getFile(id);
      if (!f || f.user_id !== user.id) throw new HttpError(400, 'bad_request', 'One of the attached files is no longer available. Remove it and try again.');
      return f;
    });
    if (inputs.length > 10) throw new HttpError(400, 'bad_request', 'Up to 10 files per task.');
    const links = [...new Set(req.links.map((l) => l.trim()).filter(Boolean))].slice(0, 10);
    for (const l of links) {
      try {
        const u = new URL(l);
        if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('scheme');
      } catch {
        throw new HttpError(400, 'bad_request', `“${l.slice(0, 60)}” isn't a web link.`);
      }
    }
    if (!prompt && !inputs.length && !links.length) throw new HttpError(400, 'bad_request', 'Describe the task or attach something first.');

    const outcome = await this.d.planner.plan({
      user,
      prompt: followUpTask ? `${prompt}\n\n(This is a change to the files from the task “${followUpTask.title}”. Plan only the steps needed for the change.)` : prompt,
      inputs,
      links,
      locale,
      outputLanguage: req.outputLanguage ?? (user.pref_output_language as 'auto' | Locale) ?? 'auto',
      template: followUpTask ? null : template,
      templatePrompt: followUpTask ? null : templatePrompt,
    });
    const plan = outcome.plan;
    if (followUpTask) {
      // Follow-ups re-render files with their existing names, as new versions.
      const prev = store.filesForTask(followUpTask.id).filter((f) => f.origin === 'output' && f.kind !== 'image');
      plan.outputs = plan.outputs.map((o) => prev.find((p) => p.kind === o.kind) ? { kind: o.kind, name: prev.find((p) => p.kind === o.kind)!.name } : o);
      plan.title = followUpTask.title;
    }
    const est = estimate(plan.steps, req.mode);
    const fastEstimate = req.mode === 'fast' ? null : estimate(plan.steps, 'fast');
    const summary = ledger.summary(user);
    const free = !followUpTask && summary.firstTaskFree && !outcome.refusal;
    const balance = summary.balance;
    const draftId = newId('drf');
    const draft: Draft = { req: { ...req, prompt, fileIds }, plan, fileIds, links, prompt, refusal: outcome.refusal, followUp: !!followUpTask };
    const row: DraftRow = {
      id: draftId,
      user_id: user.id,
      task_id: followUpTask?.id ?? null,
      request_json: JSON.stringify(draft),
      plan_json: JSON.stringify(plan),
      estimate_low: est.creditsLow,
      estimate_high: est.creditsHigh,
      minutes: est.minutes,
      free: free ? 1 : 0,
      mode: req.mode,
      created_at: this.now(),
      expires_at: this.now() + DRAFT_TTL,
    };
    store.insertDraft(row);
    const limit = PLAN_LIMITS[planFor(user)].parallelTasks;
    return {
      draftId,
      title: plan.title,
      steps: plan.steps.map((s) => ({ id: s.id, title: s.title, kind: s.kind })),
      outputs: plan.outputs,
      estimate: est,
      fastEstimate,
      free,
      clarify: plan.clarify,
      refusal: outcome.refusal,
      mode: req.mode,
      outputLanguage: plan.language,
      balance,
      canAfford: free || balance >= est.creditsHigh,
      parallel: { running: store.occupiedRunCount(user.id), limit },
      inputs: inputs.map((f) => ({ fileId: f.id, name: f.name, kind: f.kind as PlanResponse['inputs'][number]['kind'] })),
      taskId: followUpTask?.id ?? null,
    };
  }

  /* --------------------------------------------------------------- start */

  private draftFor(user: UserRow, draftId: string): { row: DraftRow; draft: Draft } {
    const row = this.d.store.getDraft(draftId);
    if (!row || row.user_id !== user.id) throw new HttpError(404, 'not_found', 'That plan has expired. Plan the task again.');
    if (row.expires_at < this.now()) {
      this.d.store.deleteDraft(row.id);
      throw new HttpError(410 as never, 'not_found', 'That plan has expired. Plan the task again.');
    }
    return { row, draft: JSON.parse(row.request_json) as Draft };
  }

  private applyEdits(plan: StoredPlan, editedSteps: string[] | undefined): StoredPlan {
    if (!editedSteps) return plan;
    const titles = editedSteps.map((s) => s.trim()).filter(Boolean).slice(0, 10);
    if (!titles.length) throw new HttpError(400, 'bad_request', 'A plan needs at least one step.');
    const steps: PlannedStep[] = titles.map((title, i) => {
      const same = plan.steps.find((s) => s.title === title);
      return { id: `s${i + 1}`, title, kind: same?.kind ?? 'analyze', count: same?.count ?? 1, source: same?.source ?? null };
    });
    return { ...plan, steps };
  }

  /** Creates the run (and its task for a new task), holds the high estimate and queues it. */
  async start(user: UserRow, req: StartTaskRequest, existingTask: TaskRow | null = null): Promise<Task> {
    const { store, ledger, queue, bus, views } = this.d;
    const { row, draft } = this.draftFor(user, req.draftId);
    if (draft.refusal) throw new HttpError(400, 'bad_request', draft.refusal.reason);
    if (!!row.task_id !== !!existingTask || (existingTask && row.task_id !== existingTask.id)) throw new HttpError(400, 'bad_request', 'That plan belongs to another task.');
    const mode = row.mode as Mode;
    this.assertMode(user, mode);
    this.assertBusyFree();
    const limit = PLAN_LIMITS[planFor(user)].parallelTasks;
    const occupied = store.occupiedRunCount(user.id);
    if (occupied >= limit && !req.queue) {
      const planName = planFor(user) === 'free' ? 'Free' : planFor(user) === 'plus' ? 'Plus' : 'Pro';
      throw new HttpError(409, 'parallel_limit', `${limit} task${limit === 1 ? '' : 's'} running on ${planName}. Queue it?`);
    }
    const plan = this.applyEdits(draft.plan, req.editedSteps);
    const est = req.editedSteps ? estimate(plan.steps, mode) : { creditsLow: row.estimate_low, creditsHigh: row.estimate_high, minutes: row.minutes };
    const free = !!row.free && ledger.summary(user).firstTaskFree;
    const now = this.now();
    const title = (req.title?.trim() || plan.title).slice(0, 120);
    const followUp = existingTask ? await this.followUpContextData(existingTask) : null;
    const answers = req.answers ?? null;

    const taskId = existingTask?.id ?? newId('tsk');
    const runId = newId('run');
    store.tx(() => {
      const version = existingTask ? Math.max(0, ...store.runsForTask(existingTask.id).map((r) => r.version)) + 1 : 1;
      if (!existingTask) {
        store.insertTask({
          id: taskId,
          user_id: user.id,
          title,
          prompt: draft.prompt,
          mode,
          template_id: draft.req.templateId ?? null,
          status: 'queued',
          favourite: 0,
          archived: 0,
          schedule_id: null,
          current_run_id: runId,
          headline: null,
          follow_ups_json: '[]',
          rating: null,
          rating_comment: null,
          replace_pref: null,
          output_language: plan.language,
          created_at: now,
          updated_at: now,
          started_at: null,
          finished_at: null,
          last_event_at: null,
        });
      } else {
        store.updateTask(taskId, { status: 'queued', current_run_id: runId, finished_at: null, headline: existingTask.headline });
      }
      const runRow: RunRow = {
        id: runId,
        task_id: taskId,
        user_id: user.id,
        version,
        status: 'queued',
        prompt: existingTask ? draft.prompt : null,
        changed: existingTask ? draft.prompt.slice(0, 120) : null,
        plan_json: JSON.stringify(plan),
        estimate_low: est.creditsLow,
        estimate_high: est.creditsHigh,
        minutes: est.minutes,
        ceiling: ceilingFor(est, free),
        free: free ? 1 : 0,
        held: 0,
        charged: 0,
        refunded: 0,
        cost_usd: 0,
        failure_reason: null,
        failure_message: null,
        partial: 0,
        state_json: JSON.stringify({ bootstrap: { links: draft.links, answers, followUp } }),
        attempts: 0,
        created_at: now,
        started_at: null,
        finished_at: null,
      };
      store.insertRun(runRow);
      plan.steps.forEach((s, i) => store.insertStep({ id: newId('stp'), run_id: runId, task_id: taskId, idx: i, title: s.title, kind: s.kind, status: 'pending', detail: null, started_at: null, ended_at: null }));
      for (const fid of draft.fileIds) {
        store.linkTaskInput(taskId, fid);
        const f = store.getFile(fid);
        if (f && !f.task_id) store.updateFile(fid, { task_id: taskId });
      }
      try {
        const held = ledger.hold(runRow, est.creditsHigh, title);
        store.updateRun(runId, { held });
      } catch (err) {
        if (err instanceof InsufficientCreditsError) {
          throw new HttpError(402, 'insufficient_credits', `Needs ~${err.needed} credits · You have ${Math.max(0, err.balance)}`);
        }
        throw err;
      }
      store.deleteDraft(row.id);
    });
    bus.publish(taskId, { type: 'status', status: 'queued' });
    queue.enqueue(runId);
    return views.task(store.getTask(taskId)!, asLocale(user.locale));
  }

  /** RUN-09: the JSON behind the latest files, so the follow-up patches them instead of starting over. */
  async followUpContextData(task: TaskRow): Promise<string> {
    const outputs = this.d.store.filesForTask(task.id).filter((f) => f.origin === 'output' && f.kind !== 'image');
    const parts: string[] = [];
    for (const f of outputs) {
      const data = await this.d.files.readData<unknown>(f);
      if (data) parts.push(`${f.name} (${f.kind}):\n${JSON.stringify(data).slice(0, 40_000)}`);
    }
    return parts.join('\n\n');
  }

  async startRun(user: UserRow, taskId: string, draftId: string): Promise<Task> {
    const t = this.ownTask(user, taskId);
    if (['queued', 'running', 'needs_you'].includes(t.status)) throw new HttpError(409, 'conflict', 'This task is still running. Wait for it to finish, or stop it first.');
    return this.start(user, { draftId }, t);
  }

  async followup(user: UserRow, taskId: string, req: FollowupRequest): Promise<PlanResponse> {
    const t = this.ownTask(user, taskId);
    if (!req.prompt.trim()) throw new HttpError(400, 'bad_request', 'Say what to change.');
    return this.plan(user, { prompt: req.prompt, fileIds: req.fileIds, links: [], mode: t.mode as Mode, locale: asLocale(user.locale), outputLanguage: asLocale(t.output_language) }, t);
  }

  /** RUN-08 "Retry": the same plan again as a new run (new hold; the failed one was refunded). */
  retry(user: UserRow, taskId: string): Task {
    const { store, ledger, queue, bus, views } = this.d;
    const t = this.ownTask(user, taskId);
    if (t.status !== 'failed' && t.status !== 'canceled') throw new HttpError(409, 'conflict', 'Only a failed or stopped task can be retried.');
    this.assertBusyFree();
    const last = this.currentRun(t);
    const limit = PLAN_LIMITS[planFor(user)].parallelTasks;
    if (store.occupiedRunCount(user.id) >= limit) throw new HttpError(409, 'parallel_limit', `${limit} task${limit === 1 ? '' : 's'} already running. Try again when one finishes.`);
    const plan = planOf(last);
    const free = ledger.summary(user).firstTaskFree && last.version === 1;
    const est = { creditsLow: last.estimate_low, creditsHigh: last.estimate_high, minutes: last.minutes };
    const runId = newId('run');
    const now = this.now();
    store.tx(() => {
      const version = Math.max(...store.runsForTask(t.id).map((r) => r.version)) + 1;
      const boot = (JSON.parse(store.runsForTask(t.id)[0]?.state_json ?? '{}') as { bootstrap?: unknown }).bootstrap;
      const runRow: RunRow = {
        ...last,
        id: runId,
        version,
        status: 'queued',
        ceiling: ceilingFor(est, free),
        free: free ? 1 : 0,
        held: 0,
        charged: 0,
        refunded: 0,
        cost_usd: 0,
        failure_reason: null,
        failure_message: null,
        partial: 0,
        state_json: JSON.stringify({ bootstrap: boot ?? { links: [], answers: null, followUp: null } }),
        attempts: 0,
        created_at: now,
        started_at: null,
        finished_at: null,
      };
      store.insertRun(runRow);
      plan.steps.forEach((s, i) => store.insertStep({ id: newId('stp'), run_id: runId, task_id: t.id, idx: i, title: s.title, kind: s.kind, status: 'pending', detail: null, started_at: null, ended_at: null }));
      try {
        store.updateRun(runId, { held: ledger.hold(runRow, est.creditsHigh, t.title) });
      } catch (err) {
        if (err instanceof InsufficientCreditsError) throw new HttpError(402, 'insufficient_credits', `Needs ~${err.needed} credits · You have ${Math.max(0, err.balance)}`);
        throw err;
      }
      store.updateTask(t.id, { status: 'queued', current_run_id: runId, finished_at: null });
    });
    bus.publish(t.id, { type: 'status', status: 'queued' });
    queue.enqueue(runId);
    return views.task(store.getTask(t.id)!, asLocale(user.locale));
  }

  /* ----------------------------------------------------- needs you: answer */

  private resumeIfReady(run: RunRow, task: TaskRow) {
    const { store, queue, bus } = this.d;
    const openQ = store.questionsForTask(task.id).some((q) => q.run_id === run.id && !q.decided_at);
    const openA = store.approvalsForTask(task.id).some((a) => a.run_id === run.id && !a.decision);
    if (openQ || openA || run.status !== 'needs_you') return;
    store.updateRun(run.id, { status: 'running' });
    store.updateTask(task.id, { status: 'running' });
    bus.publish(task.id, { type: 'status', status: 'running' });
    queue.enqueue(run.id);
  }

  answer(user: UserRow, taskId: string, req: AnswerRequest): Task {
    const { store, bus } = this.d;
    const t = this.ownTask(user, taskId);
    const q = store.getQuestion(req.questionId);
    if (!q || q.task_id !== t.id) throw new HttpError(404, 'not_found', 'That question is gone.');
    if (q.decided_at) return this.view(user, taskId);
    const skip = !!req.skip || !req.answer?.trim();
    store.updateQuestion(q.id, { answer: skip ? null : req.answer!.trim().slice(0, 500), answered_by: skip ? 'skip' : 'user', decided_at: this.now() });
    bus.publish(t.id, { type: 'question', question: questionView(store.getQuestion(q.id)!) });
    const run = store.getRun(q.run_id);
    if (run) this.resumeIfReady(run, t);
    return this.view(user, taskId);
  }

  /** Scheduler: questions unanswered after 30 minutes take the agent's default (RUN-05). */
  applyDefault(questionId: string) {
    const { store, bus } = this.d;
    const q = store.getQuestion(questionId);
    if (!q || q.decided_at) return;
    store.updateQuestion(q.id, { answer: q.default_answer, answered_by: 'default', decided_at: this.now() });
    bus.publish(q.task_id, { type: 'question', question: questionView(store.getQuestion(q.id)!) });
    const run = store.getRun(q.run_id);
    const t = store.getTask(q.task_id);
    if (run && t) this.resumeIfReady(run, t);
  }

  approve(user: UserRow, taskId: string, req: ApproveRequest): Task {
    const { store, bus } = this.d;
    const t = this.ownTask(user, taskId);
    const a = store.getApproval(req.approvalId);
    if (!a || a.task_id !== t.id) throw new HttpError(404, 'not_found', 'That approval is gone.');
    if (a.decision) return this.view(user, taskId);
    if (req.decision === 'approve' && a.kind === 'spend' && (a.extra_credits ?? 0) > this.d.ledger.balance(user.id)) {
      throw new HttpError(402, 'insufficient_credits', `Needs ${a.extra_credits} more credits · You have ${Math.max(0, this.d.ledger.balance(user.id))}`);
    }
    store.updateApproval(a.id, { decision: req.decision, decided_at: this.now() });
    bus.publish(t.id, { type: 'approval', approval: approvalView(store.getApproval(a.id)!) });
    const run = store.getRun(a.run_id);
    if (run) this.resumeIfReady(run, t);
    return this.view(user, taskId);
  }

  /* ---------------------------------------------------------------- stop */

  /** RUN-07: "Stop and deliver" pays only for what it used; "Stop and discard" charges nothing. */
  cancel(user: UserRow, taskId: string, mode: 'deliver' | 'discard'): CancelResponse {
    const { store, ledger, queue, bus, runtime } = this.d;
    const t = this.ownTask(user, taskId);
    const run = this.currentRun(t);
    if (!['queued', 'running', 'needs_you'].includes(run.status)) throw new HttpError(409, 'conflict', 'This task has already finished.');
    const S = strings(t.output_language);
    const heldBefore = ledger.heldForRun(run.id);
    // Close open questions and approvals either way.
    for (const q of store.questionsForTask(t.id)) if (q.run_id === run.id && !q.decided_at) store.updateQuestion(q.id, { answered_by: 'skip', decided_at: this.now() });
    for (const a of store.approvalsForTask(t.id)) if (a.run_id === run.id && !a.decision) store.updateApproval(a.id, { decision: 'deny', decided_at: this.now() });
    const state = JSON.parse(run.state_json ?? '{}') as { outputs?: unknown[]; messages?: unknown[] };
    if (mode === 'deliver' && run.status !== 'queued') {
      if (queue.isActive(run.id)) {
        runtime.requestStop(run.id);
        return { task: this.view(user, taskId), refunded: 0 };
      }
      // Paused: deliver what exists, or render what it has.
      if (state.outputs?.length) {
        runtime.complete(run, t, user, { ...emptyState(), ...(state as Partial<RunState>) }, run.cost_usd);
        const after = ledger.heldForRun(run.id);
        return { task: this.view(user, taskId), refunded: heldBefore - after - ledger.chargedForRun(run.id) };
      }
      runtime.requestStop(run.id);
      store.updateRun(run.id, { status: 'running' });
      store.updateTask(t.id, { status: 'running' });
      bus.publish(t.id, { type: 'status', status: 'running' });
      queue.enqueue(run.id);
      return { task: this.view(user, taskId), refunded: 0 };
    }
    // Discard (or a queued run that never started): nothing is charged.
    store.updateRun(run.id, { status: 'canceled', failure_reason: 'canceled', failure_message: S.failure.canceled, finished_at: this.now() });
    queue.abort(run.id);
    ledger.settle(run, 0, S.stopped(t.title));
    for (const s of store.stepsForRun(run.id)) if (s.status === 'running' || s.status === 'pending') store.updateStep(s.id, { status: 'skipped', ended_at: this.now() });
    store.updateTask(t.id, { status: 'canceled', finished_at: this.now() });
    bus.publish(t.id, { type: 'status', status: 'canceled' });
    bus.publish(t.id, { type: 'failed', reason: 'canceled', message: S.failure.canceled, refunded: heldBefore });
    return { task: this.view(user, taskId), refunded: heldBefore };
  }

  /* --------------------------------------------------------------- misc */

  note(user: UserRow, taskId: string, text: string): Task {
    const t = this.ownTask(user, taskId);
    if (!['queued', 'running', 'needs_you'].includes(t.status)) throw new HttpError(409, 'conflict', 'This task has finished. Ask for changes instead.');
    this.d.store.insertNote({ id: newId('not'), task_id: t.id, text: text.trim().slice(0, 1000), created_at: this.now() });
    return this.view(user, taskId);
  }

  rate(user: UserRow, taskId: string, stars: number, comment?: string) {
    const t = this.ownTask(user, taskId);
    this.d.store.updateTask(t.id, { rating: stars, rating_comment: comment?.slice(0, 2000) ?? null });
  }

  patch(user: UserRow, taskId: string, p: { favourite?: boolean; archived?: boolean; title?: string }): Task {
    const t = this.ownTask(user, taskId);
    this.d.store.updateTask(t.id, {
      ...(p.favourite !== undefined ? { favourite: p.favourite ? 1 : 0 } : {}),
      ...(p.archived !== undefined ? { archived: p.archived ? 1 : 0 } : {}),
      ...(p.title?.trim() ? { title: p.title.trim().slice(0, 120) } : {}),
    });
    return this.view(user, taskId);
  }

  async remove(user: UserRow, taskId: string) {
    const { store, files } = this.d;
    const t = this.ownTask(user, taskId);
    if (['queued', 'running', 'needs_you'].includes(t.status)) this.cancel(user, taskId, 'discard');
    for (const f of store.filesForTask(t.id)) if (f.origin === 'output') await files.delete(f);
    const sched = store.scheduleForTask(t.id);
    if (sched) store.deleteSchedule(sched.id);
    store.deleteTask(t.id);
  }
}
