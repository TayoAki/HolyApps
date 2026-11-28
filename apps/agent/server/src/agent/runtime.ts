import type { lookup } from 'node:dns/promises';
import type { Config } from '../config.js';
import { REFERRAL_CREDITS, type FailureReason, type Locale } from '../contract.js';
import { creditsForUsd } from '../credits/estimate.js';
import { InsufficientCreditsError, type Ledger } from '../credits/ledger.js';
import { newId, type FileRow, type RunRow, type Store, type TaskRow, type UserRow } from '../db/store.js';
import type { FileService } from '../files.js';
import { asLocale, strings } from '../i18n.js';
import { LlmError, type ChatMessage, type ModelClient, type ToolCallMsg } from '../llm/client.js';
import { errInfo, type Logger } from '../log.js';
import type { PushService } from '../push/expo.js';
import type { Renderer } from '../render/index.js';
import { approvalView, planOf, questionView, stepView, toolCallView, type Views } from '../views.js';
import type { EventBus } from './events.js';
import { runnerSystem } from './prompts.js';
import {
  ALL_TOOLS,
  emptyState,
  executeTool,
  FINISH_TOOLS,
  researchBudget,
  isToolName,
  parseArgs,
  TOOL_KIND,
  TOOL_SCHEMAS,
  ToolArgsError,
  toolDefs,
  type RunState,
  type StoredPlan,
  type ToolContext,
  type ToolName,
  type ToolResult,
} from './tools.js';

export type RuntimeDeps = {
  config: Config;
  store: Store;
  files: FileService;
  renderer: Renderer;
  model: ModelClient;
  ledger: Ledger;
  bus: EventBus;
  push: PushService;
  views: Views;
  log: Logger;
  fetch: typeof fetch;
  resolve?: typeof lookup;
  now?: () => number;
};

export type RunOutcome = 'paused' | 'done' | 'failed' | 'canceled' | 'skipped' | 'aborted';

const MAX_FORCED_TURNS = 3;

/** Tool calls in the last assistant message that have no result yet. */
export function pendingToolCalls(messages: ChatMessage[]): ToolCallMsg[] {
  for (let i = messages.length - 1; i >= 0; i--) {
    const m = messages[i]!;
    if (m.role === 'assistant') {
      const calls = ((m as { tool_calls?: ToolCallMsg[] }).tool_calls ?? []) as ToolCallMsg[];
      const answered = new Set(messages.slice(i + 1).filter((x) => x.role === 'tool').map((x) => (x as { tool_call_id: string }).tool_call_id));
      return calls.filter((c) => !answered.has(c.id));
    }
    if (m.role === 'user' || m.role === 'system') return [];
  }
  return [];
}

/**
 * One worker loop per run: a tool-calling model with a fixed tool set. Every tool call is a
 * `tool_calls` row and a live event under its plan step. State (the conversation, outputs,
 * charts) is checkpointed after every model turn and tool result, so a restarted server
 * resumes from the last completed call. Questions and approvals pause the run; answering
 * re-queues it.
 */
export class AgentRuntime {
  private readonly stopRequests = new Set<string>();

  constructor(private readonly d: RuntimeDeps) {}

  private now() {
    return (this.d.now ?? Date.now)();
  }

  /** "Stop and deliver" for a run that is executing right now (RUN-07). */
  requestStop(runId: string) {
    this.stopRequests.add(runId);
  }

  private initState(run: RunRow, task: TaskRow, plan: StoredPlan, inputs: FileRow[], links: string[], followUpContext: string | null, answers: Record<string, string> | null): RunState {
    const st = emptyState();
    const today = new Date(this.now()).toISOString().slice(0, 10);
    st.messages.push({ role: 'system', content: runnerSystem({ plan, today, language: plan.language, free: !!run.free, followUp: run.version > 1, budget: researchBudget(plan) }) });
    const parts: string[] = [`Task: ${run.prompt ?? task.prompt}`];
    if (inputs.length) parts.push(`Attached files (read them with read_file):\n${inputs.map((f) => `- ${f.id}: ${f.name} (${f.kind}${f.pages ? `, ${f.pages} pages` : ''})`).join('\n')}`);
    if (links.length) parts.push(`Links the user gave (read with fetch_page):\n${links.map((l) => `- ${l}`).join('\n')}`);
    if (answers && Object.keys(answers).length) {
      parts.push(`The user answered before starting:\n${plan.clarify.map((c) => (answers[c.id] ? `- ${c.question} ${answers[c.id]}` : null)).filter(Boolean).join('\n')}`);
    }
    if (followUpContext) parts.push(`Your earlier files (as JSON you can edit and render again):\n${followUpContext}`);
    parts.push('Start with step 1.');
    st.messages.push({ role: 'user', content: parts.join('\n\n') });
    return st;
  }

  async run(runId: string, signal: AbortSignal): Promise<RunOutcome> {
    const { store, bus, log } = this.d;
    let run = store.getRun(runId);
    if (!run || !['queued', 'running'].includes(run.status)) return 'skipped';
    const task = store.getTask(run.task_id);
    const user = store.getUser(run.user_id);
    if (!task || !user) return 'skipped';
    const plan = planOf(run);
    const locale = asLocale(plan.language);
    const S = strings(locale);
    const startedAt = run.started_at ?? this.now();
    if (run.status === 'queued') {
      store.updateRun(run.id, { status: 'running', started_at: startedAt, attempts: run.attempts + 1 });
      store.updateTask(task.id, { status: 'running', started_at: task.started_at ?? startedAt, current_run_id: run.id });
      bus.publish(task.id, { type: 'status', status: 'running' });
    }
    run = store.getRun(runId)!;
    const inputs = store.taskInputs(task.id);
    const runModels = runModelsFor(this.d.config, task.mode, inputs.length > 0 || run.version > 1);

    // A brand-new run has a small bootstrap in state_json (links, answers, follow-up context).
    let state: RunState;
    const raw = run.state_json ? (JSON.parse(run.state_json) as Partial<RunState> & { bootstrap?: { links: string[]; answers: Record<string, string> | null; followUp: string | null } }) : null;
    if (raw && Array.isArray(raw.messages) && raw.messages.length) state = { ...emptyState(), ...raw } as RunState;
    else {
      const boot = raw?.bootstrap ?? { links: [], answers: null, followUp: null };
      state = this.initState(run, task, plan, inputs, boot.links, boot.followUp, boot.answers);
    }
    if (state.pausedAt) {
      state.pausedMs += Math.max(0, this.now() - state.pausedAt);
      state.pausedAt = null;
    }
    let costUsd = run.cost_usd;
    const save = () => store.updateRun(runId, { state_json: JSON.stringify(state), cost_usd: costUsd });
    save();

    const steps = () => store.stepsForRun(runId);
    const warnSteps = new Set<string>();
    const emitStep = (stepId: string) => {
      const s = store.getStep(stepId);
      if (!s) return;
      const calls = store.toolCallsForTask(task.id).filter((c) => c.run_id === runId);
      bus.publish(task.id, { type: 'step', step: stepView(s, run!.version, calls, store.filesForTask(task.id)) });
    };
    const finishStep = (stepId: string) => {
      const s = store.getStep(stepId);
      if (!s || s.status === 'done' || s.status === 'warning') return;
      const warn = warnSteps.has(stepId);
      store.updateStep(stepId, { status: warn ? 'warning' : 'done', ended_at: this.now(), ...(warn ? { detail: S.retried } : {}) });
      emitStep(stepId);
    };
    const moveTo = (idx: number) => {
      const all = steps();
      const target = Math.max(state.stepIdx, Math.min(idx, all.length - 1));
      for (const s of all) if (s.idx < target) finishStep(s.id);
      state.stepIdx = target;
      const cur = all[target];
      if (cur && cur.status === 'pending') {
        store.updateStep(cur.id, { status: 'running', started_at: this.now() });
        emitStep(cur.id);
      }
      return all[target] ?? null;
    };
    const stepFor = (name: ToolName, argStep: unknown) => {
      const all = steps();
      if (!all.length) return null;
      if (typeof argStep === 'number' && argStep >= 1 && argStep <= all.length) return moveTo(argStep - 1);
      const kind = TOOL_KIND[name];
      const match = all.find((s) => s.idx >= state.stepIdx && s.kind === kind && s.status !== 'done');
      return moveTo(match ? match.idx : state.stepIdx);
    };
    let currentStepId: string | null = null;

    const ctx: ToolContext = {
      config: this.d.config,
      store,
      files: this.d.files,
      renderer: this.d.renderer,
      model: this.d.model,
      log,
      fetch: this.d.fetch,
      ...(this.d.resolve ? { resolve: this.d.resolve } : {}),
      run,
      task,
      user,
      plan,
      state,
      locale,
      addCost: (usd) => {
        costUsd += usd;
      },
      detail: (text) => {
        if (!currentStepId) return;
        store.updateStep(currentStepId, { detail: text });
        emitStep(currentStepId);
      },
      inputs,
      robots: new Map(),
      signal,
    };

    const emitCost = () => {
      const r = store.getRun(runId)!;
      bus.publish(task.id, { type: 'cost', cost: { held: this.d.ledger.heldForRun(runId), charged: r.free ? 0 : creditsForUsd(costUsd, this.d.config.credits.usdPerCredit), refunded: 0 } });
    };

    const forced = (reason: RunState['forcedReason'], text: string) => {
      if (state.forcedFinish) return;
      state.forcedFinish = true;
      state.forcedReason = reason;
      state.turns = Math.min(state.turns, this.d.config.agent.maxTurns);
      state.messages.push({ role: 'user', content: text });
    };

    let forcedTurns = 0;
    try {
      for (;;) {
        if (signal.aborted) return 'aborted';
        const fresh = store.getRun(runId)!;
        if (fresh.status === 'canceled') return 'canceled';
        if (this.stopRequests.delete(runId)) {
          if (state.outputs.length) {
            save();
            return this.complete(fresh, task, user, state, costUsd, warnSteps);
          }
          forced('stop', 'The user asked you to stop now. Render the planned files with what you have so far, then call finish.');
        }
        if (this.now() - startedAt - state.pausedMs > this.d.config.agent.maxMs && !state.forcedFinish) {
          forced('turns', 'Time is almost up. Render the planned files now with what you have, then call finish.');
        }

        // 1. Results for tool calls from the last turn.
        const pending = pendingToolCalls(state.messages);
        if (pending.length) {
          for (const tc of pending) {
            const r = await this.handleToolCall(ctx, tc, stepFor, (id) => (currentStepId = id), warnSteps, emitStep);
            if (r.pause) {
              state.pausedAt = this.now();
              save();
              this.pause(fresh, task, user);
              return 'paused';
            }
            state.messages.push({ role: 'tool', tool_call_id: tc.id, content: r.content });
            save();
            if (state.problem) return this.fail(store.getRun(runId)!, task, user, state.problem.reason, state.problem.message, state, costUsd, warnSteps);
          }
          if (state.finish) return this.complete(store.getRun(runId)!, task, user, state, costUsd, warnSteps);
          continue;
        }

        // 2. Budget guard (Build brief): the high estimate × 1.2, then ask before going over.
        const run2 = store.getRun(runId)!;
        const used = creditsForUsd(costUsd, this.d.config.credits.usdPerCredit);
        if (!state.forcedFinish && used >= run2.ceiling) {
          if (run2.free) forced('budget', 'This free task has reached its budget. Render the planned files now with what you have, then call finish.');
          else {
            const ap = store.openApprovalForRun(runId, 'spend');
            if (ap && !ap.decision) {
              state.pausedAt = this.now();
              save();
              this.pause(run2, task, user);
              return 'paused';
            }
            if (ap && ap.decision && !state.appliedApprovals.includes(ap.id)) {
              state.appliedApprovals.push(ap.id);
              if (ap.decision === 'approve') {
                try {
                  this.d.ledger.hold(run2, ap.extra_credits ?? 0, task.title, `:${ap.id}`);
                  store.updateRun(runId, { ceiling: run2.ceiling + (ap.extra_credits ?? 0) });
                  bus.publish(task.id, { type: 'cost', cost: { held: this.d.ledger.heldForRun(runId), charged: used, refunded: 0 } });
                } catch (err) {
                  if (!(err instanceof InsufficientCreditsError)) throw err;
                  forced('budget', 'The budget is used up. Render the planned files now with what you have, then call finish.');
                }
              } else forced('budget', 'The user chose to stop at the approved budget. Render the planned files now with what you have, then call finish.');
              save();
              continue;
            }
            // Enough to cover what it already used past the ceiling, plus half the estimate again.
            const extra = Math.max(5, used - run2.ceiling + Math.ceil(run2.estimate_high * 0.5));
            const balance = this.d.ledger.balance(user.id);
            if (balance < extra) forced('budget', 'The budget is used up. Render the planned files now with what you have, then call finish.');
            else {
              const id = newId('apr');
              store.insertApproval({
                id,
                run_id: runId,
                task_id: task.id,
                user_id: user.id,
                tool_call_id: null,
                kind: 'spend',
                title: S.spendTitle,
                detail: S.spendDetail(extra, run2.ceiling + extra, balance),
                approve_label: S.spendApprove(extra),
                deny_label: S.spendDeny,
                extra_credits: extra,
                file_id: null,
                decision: null,
                decided_at: null,
                created_at: this.now(),
              });
              const row = store.getApproval(id)!;
              bus.publish(task.id, { type: 'approval', approval: approvalView(row) });
              void this.d.push.send(user.id, { title: S.pushApprovalTitle(task.title), body: row.detail, categoryId: 'approval', data: { url: `/task/${task.id}`, taskId: task.id, kind: 'approval', approvalId: id } });
              state.pausedAt = this.now();
              save();
              this.pause(run2, task, user);
              return 'paused';
            }
          }
        }
        if (!state.forcedFinish && state.turns >= this.d.config.agent.maxTurns) forced('turns', 'You are at the step limit. Render the planned files now with what you have, then call finish.');
        if (state.forcedFinish) {
          forcedTurns++;
          if (forcedTurns > MAX_FORCED_TURNS) {
            if (state.outputs.length) return this.complete(store.getRun(runId)!, task, user, state, costUsd, warnSteps);
            return this.fail(store.getRun(runId)!, task, user, state.forcedReason === 'budget' ? 'budget_exhausted' : 'timeout', null, state, costUsd, warnSteps);
          }
        }

        // 3. Notes the user added while it runs (RUN-02, RUN-07 "change course").
        const notes = store.takeUnreadNotes(task.id);
        if (notes.length) state.messages.push({ role: 'user', content: `Note from the user (follow it from the next step): ${notes.map((n) => n.text).join(' / ')}` });

        // 4. One model turn.
        const res = await this.d.model.chat({
          ctx: { purpose: 'run', userId: user.id, taskId: task.id, runId },
          models: runModels,
          messages: state.messages,
          tools: toolDefs(state.forcedFinish ? FINISH_TOOLS : ALL_TOOLS),
          toolChoice: state.forcedFinish ? 'required' : 'auto',
          maxTokens: 12_000,
          signal,
        });
        costUsd += res.usage.costUsd;
        state.turns++;
        const msg: ChatMessage = res.toolCalls.length ? { role: 'assistant', content: res.content ?? '', tool_calls: res.toolCalls } : { role: 'assistant', content: res.content ?? '' };
        state.messages.push(msg);
        save();
        emitCost();
        if (!res.toolCalls.length) {
          state.nudges++;
          if (state.outputs.length && state.nudges >= 2) {
            state.finish = { headline: S.defaultHeadline(state.outputs.length), followUps: [] };
            save();
            return this.complete(store.getRun(runId)!, task, user, state, costUsd, warnSteps);
          }
          if (state.nudges > 3) return this.fail(store.getRun(runId)!, task, user, 'model_error', null, state, costUsd, warnSteps);
          state.messages.push({ role: 'user', content: 'Keep going with tool calls. When every planned file is rendered, call finish.' });
          save();
        }
      }
    } catch (err) {
      if (signal.aborted) {
        save();
        return 'aborted';
      }
      log.warn('run.error', { run: runId, ...errInfo(err) });
      const latest = store.getRun(runId);
      if (!latest || latest.status === 'canceled') return 'canceled';
      if (err instanceof LlmError && err.code === 'busy') return this.fail(latest, task, user, 'model_error', S.busy, state, costUsd, warnSteps);
      return this.fail(latest, task, user, 'model_error', null, state, costUsd, warnSteps);
    }
  }

  private async handleToolCall(
    ctx: ToolContext,
    tc: ToolCallMsg,
    stepFor: (n: ToolName, s: unknown) => { id: string } | null,
    setCurrent: (id: string | null) => void,
    warnSteps: Set<string>,
    emitStep: (id: string) => void,
  ): Promise<ToolResult> {
    const { store, bus } = this.d;
    const S = strings(ctx.locale);
    const name = tc.function.name;
    if (!isToolName(name)) return { ok: false, label: name, content: `There is no tool called ${name}.` };
    let args: Record<string, unknown>;
    try {
      args = parseArgs(name, tc.function.arguments) as Record<string, unknown>;
    } catch (err) {
      if (err instanceof ToolArgsError) {
        ctx.state.failedTools++;
        return { ok: false, label: name, content: err.message };
      }
      throw err;
    }
    const step = stepFor(name, args.step);
    setCurrent(step?.id ?? null);
    const run = ctx.run;

    // ---- tools that change the task's state
    if (name === 'ask_user') {
      const a = args as unknown as { question: string; options: string[]; default: string };
      const existing = store.questionByToolCall(run.id, tc.id);
      if (!existing) {
        if (store.questionCountForRun(run.id) >= 3) return { ok: false, label: S.asking, content: `You've asked 3 questions already. Go with "${a.default}" and say so in the document.` };
        const id = newId('qst');
        store.insertQuestion({
          id,
          run_id: run.id,
          task_id: ctx.task.id,
          user_id: ctx.user.id,
          tool_call_id: tc.id,
          prompt: a.question,
          options_json: JSON.stringify(a.options),
          default_answer: a.default,
          answer: null,
          answered_by: null,
          deadline_at: this.now() + this.d.config.agent.questionDefaultMs,
          decided_at: null,
          created_at: this.now(),
        });
        if (step) {
          store.updateStep(step.id, { detail: S.asking });
          emitStep(step.id);
        }
        const q = store.getQuestion(id)!;
        bus.publish(ctx.task.id, { type: 'question', question: questionView(q) });
        const letters = a.options.slice(0, 3).map((o, i) => `${'ABC'[i]}) ${o}`).join(' · ');
        void this.d.push.send(ctx.user.id, { title: S.pushQuestionTitle(ctx.task.title), body: `${a.question} ${letters}`, categoryId: 'question', data: { url: `/task/${ctx.task.id}`, taskId: ctx.task.id, kind: 'question', questionId: id, options: a.options.slice(0, 3) } });
        return { ok: true, label: S.asking, content: '', pause: { kind: 'question', id } };
      }
      if (!existing.decided_at) return { ok: true, label: S.asking, content: '', pause: { kind: 'question', id: existing.id } };
      if (existing.answered_by === 'skip') return { ok: true, label: S.asking, content: `The user skipped the question. Choose the most sensible option yourself and say in the document what you chose.` };
      if (existing.answered_by === 'default') return { ok: true, label: S.asking, content: `No answer within ${Math.round(this.d.config.agent.questionDefaultMs / 60000)} minutes. Use your default ("${existing.default_answer}") and note in the document: I went with ${existing.default_answer} since you didn't answer.` };
      return { ok: true, label: S.asking, content: `The user answered: "${existing.answer}".` };
    }

    if (name === 'request_approval') {
      const a = args as unknown as { kind: 'use_file' | 'replace'; fileId: string; reason: string };
      const file = store.getFile(a.fileId);
      const allowed = a.kind === 'use_file' ? ctx.inputs.some((f) => f.id === a.fileId) : !!file && file.task_id === ctx.task.id && file.origin === 'output';
      if (!file || !allowed) return { ok: false, label: S.approving, content: 'Approvals are only for files the user attached to this task, or files from its earlier versions. Carry on without asking.' };
      if (a.kind === 'replace' && ctx.task.replace_pref) return { ok: true, label: S.approving, content: ctx.task.replace_pref === 'keep' ? 'The user keeps both versions: render with the same name and it will be saved as a new copy.' : 'The user prefers replacing: render with the same name.' };
      const existing = store.approvalByToolCall(run.id, tc.id);
      if (!existing) {
        const id = newId('apr');
        const t = a.kind === 'use_file' ? { title: S.useFileTitle(file.name), detail: a.reason, approve: S.useFileApprove, deny: S.useFileDeny } : { title: S.replaceTitle(file.name), detail: S.replaceDetail, approve: S.replaceApprove, deny: S.replaceDeny };
        store.insertApproval({ id, run_id: run.id, task_id: ctx.task.id, user_id: ctx.user.id, tool_call_id: tc.id, kind: a.kind, title: t.title, detail: t.detail, approve_label: t.approve, deny_label: t.deny, extra_credits: null, file_id: file.id, decision: null, decided_at: null, created_at: this.now() });
        const row = store.getApproval(id)!;
        bus.publish(ctx.task.id, { type: 'approval', approval: approvalView(row) });
        void this.d.push.send(ctx.user.id, { title: S.pushApprovalTitle(ctx.task.title), body: t.title, categoryId: 'approval', data: { url: `/task/${ctx.task.id}`, taskId: ctx.task.id, kind: 'approval', approvalId: id } });
        return { ok: true, label: S.approving, content: '', pause: { kind: 'approval', id } };
      }
      if (!existing.decision) return { ok: true, label: S.approving, content: '', pause: { kind: 'approval', id: existing.id } };
      if (a.kind === 'replace') {
        store.updateTask(ctx.task.id, { replace_pref: existing.decision === 'approve' ? 'replace' : 'keep' });
        ctx.task.replace_pref = existing.decision === 'approve' ? 'replace' : 'keep';
      }
      return { ok: true, label: S.approving, content: existing.decision === 'approve' ? 'The user approved. Go ahead.' : 'The user said no. Carry on without it.' };
    }

    if (name === 'report_problem') {
      const a = args as unknown as { reason: 'input_unreadable' | 'source_blocked'; message: string };
      ctx.state.problem = { reason: a.reason, message: a.message };
      return { ok: true, label: name, content: 'Reported.' };
    }

    if (name === 'finish') {
      const a = args as unknown as { headline: string; followUps: string[]; summary?: string };
      if (!ctx.state.outputs.length) {
        // Don't let a confused model burn the user's credits: three empty finishes end the run (refunded).
        ctx.state.renderAttempts['finish_empty'] = (ctx.state.renderAttempts['finish_empty'] ?? 0) + 1;
        if (ctx.state.renderAttempts['finish_empty']! >= 3) ctx.state.problem = { reason: 'render_error', message: strings(ctx.locale).failure.render_error };
        return { ok: false, label: name, content: 'No files have been rendered yet. Render the planned files first, then call finish.' };
      }
      const missing = ctx.plan.outputs.filter((o) => !ctx.state.outputs.some((x) => x.kind === o.kind));
      if (missing.length && !ctx.state.renderAttempts['finish_warned']) {
        ctx.state.renderAttempts['finish_warned'] = 1;
        return { ok: false, label: name, content: `You haven't made ${missing.map((m) => m.name).join(', ')} yet. Make it now, or call finish again to deliver without it.` };
      }
      ctx.state.finish = { headline: a.headline, followUps: a.followUps.slice(0, 3), ...(a.summary ? { summary: a.summary } : {}) };
      return { ok: true, label: name, content: 'Delivered.' };
    }

    // ---- everything else: record the call under its step, run it, record the result
    const callId = newId('tcl');
    const label0 = name;
    store.insertToolCall({ id: callId, run_id: run.id, step_id: step?.id ?? null, tool: name, label: label0, input_json: JSON.stringify(redact(name, args)), output_ref: null, cost_usd: 0, status: 'running', created_at: this.now() });
    let result: ToolResult;
    try {
      result = await executeTool(ctx, name, args, callId);
    } catch (err) {
      if (err instanceof LlmError && err.code === 'busy') throw err;
      if (ctx.signal.aborted) throw err;
      this.d.log.warn('tool.error', { tool: name, ...errInfo(err) });
      result = { ok: false, label: name, content: `The ${name} tool failed (${(err as Error).message.slice(0, 120)}). Try something else.` };
    }
    store.updateToolCall(callId, { status: result.ok ? 'done' : 'failed', label: result.label || name, output_ref: result.output?.id ?? null });
    const row = store.getToolCall(callId)!;
    if (step) bus.publish(ctx.task.id, { type: 'log', stepId: step.id, toolCall: toolCallView(row) });
    if (!result.ok) {
      ctx.state.failedTools++;
      if (step && (name === 'web_search' || name === 'fetch_page' || name === 'read_file')) warnSteps.add(step.id);
    }
    if (result.output) {
      bus.publish(ctx.task.id, { type: 'output', file: this.d.files.ref(result.output, ctx.task.title), stepId: step?.id ?? null });
      if (step) emitStep(step.id);
    }
    return result;
  }

  private pause(run: RunRow, task: TaskRow, _user: UserRow) {
    const { store, bus } = this.d;
    store.updateRun(run.id, { status: 'needs_you' });
    store.updateTask(task.id, { status: 'needs_you' });
    bus.publish(task.id, { type: 'status', status: 'needs_you' });
  }

  private finishSteps(runId: string, taskId: string, version: number, warnSteps: Set<string>, final: 'done' | 'warning') {
    const { store, bus } = this.d;
    const S = strings(null);
    for (const s of store.stepsForRun(runId)) {
      if (s.status === 'done' || s.status === 'warning') continue;
      const status = s.status === 'running' && final === 'warning' ? 'warning' : warnSteps.has(s.id) ? 'warning' : 'done';
      store.updateStep(s.id, { status, ended_at: this.now(), ...(warnSteps.has(s.id) ? { detail: S.retried } : {}) });
      const calls = store.toolCallsForTask(taskId).filter((c) => c.run_id === runId);
      bus.publish(taskId, { type: 'step', step: stepView(store.getStep(s.id)!, version, calls, store.filesForTask(taskId)) });
    }
  }

  /** Done: charge actual use, release the rest; a missing planned file refunds its share ("Partly done"). */
  complete(run: RunRow, task: TaskRow, user: UserRow, state: RunState, costUsd: number, warnSteps = new Set<string>()): RunOutcome {
    const { store, ledger, bus, push } = this.d;
    const plan = planOf(run);
    const S = strings(plan.language);
    const actual = run.free ? 0 : creditsForUsd(costUsd, this.d.config.credits.usdPerCredit);
    const title = run.free ? S.freeTask(task.title) : run.version > 1 ? `${task.title} (v${run.version})` : task.title;
    const charged = ledger.settle(run, actual, title);
    const missing = plan.outputs.filter((o) => !state.outputs.some((x) => x.kind === o.kind));
    const partial = missing.length > 0 && plan.outputs.length > 0;
    let refunded = 0;
    if (partial && charged > 0) refunded = ledger.refund(run, Math.round((charged * missing.length) / plan.outputs.length), S.partialRefund(task.title));
    const finish = state.finish ?? { headline: S.defaultHeadline(state.outputs.length), followUps: [] };
    const slim: Partial<RunState> = { outputs: state.outputs, charts: state.charts, finish: state.finish, turns: state.turns };
    store.updateRun(run.id, { status: 'done', charged, refunded, partial: partial ? 1 : 0, finished_at: this.now(), cost_usd: costUsd, state_json: JSON.stringify(slim) });
    this.finishSteps(run.id, task.id, run.version, warnSteps, 'done');
    store.updateTask(task.id, { status: 'done', headline: finish.headline, follow_ups_json: JSON.stringify(finish.followUps), finished_at: this.now(), current_run_id: run.id });
    if (!user.first_task_done) store.updateUser(user.id, { first_task_done: 1 });
    this.creditReferral(user);
    const cost = this.d.views.runCost(store.getRun(run.id)!);
    bus.publish(task.id, { type: 'done', cost, headline: finish.headline });
    const main = state.outputs.find((o) => o.kind !== 'image') ?? state.outputs[0];
    void push.send(user.id, { title: S.pushDoneTitle(main?.name ?? task.title), body: S.pushDoneBody(finish.headline, task.title), data: { url: `/task/${task.id}`, taskId: task.id, kind: 'done' } });
    this.d.log.info('run.done', { run: run.id, credits: charged, usd: Number(costUsd.toFixed(5)), partial, turns: state.turns });
    return 'done';
  }

  /** Failed: charge the actual use and refund all of it in the same breath (RUN-08). */
  fail(run: RunRow, task: TaskRow, user: UserRow, reason: FailureReason, message: string | null, state: RunState, costUsd: number, warnSteps = new Set<string>()): RunOutcome {
    const { store, ledger, bus, push } = this.d;
    if (state.outputs.length && reason !== 'canceled') return this.complete(run, task, user, state, costUsd, warnSteps);
    const plan = planOf(run);
    const S = strings(plan.language);
    const actual = run.free ? 0 : creditsForUsd(costUsd, this.d.config.credits.usdPerCredit);
    const charged = ledger.settle(run, actual, run.free ? S.freeTask(task.title) : task.title);
    const refunded = charged > 0 ? ledger.refund(run, 'all', S.refund(task.title)) : 0;
    const text = message ?? S.failure[reason];
    store.updateRun(run.id, { status: 'failed', failure_reason: reason, failure_message: text, charged, refunded, finished_at: this.now(), cost_usd: costUsd, state_json: JSON.stringify({ outputs: [], turns: state.turns }) });
    this.finishSteps(run.id, task.id, run.version, warnSteps, 'warning');
    store.updateTask(task.id, { status: 'failed', finished_at: this.now() });
    bus.publish(task.id, { type: 'failed', reason, message: text, refunded });
    void push.send(user.id, { title: S.pushFailedTitle(task.title), body: S.pushFailedBody(refunded, !!run.free), data: { url: `/task/${task.id}`, taskId: task.id, kind: 'failed' } });
    this.d.log.info('run.failed', { run: run.id, reason, refunded });
    return 'failed';
  }

  /** GRO-01: both sides get 200 credits after the invitee's first finished task (max 10 a month per inviter). */
  private creditReferral(user: UserRow) {
    const { store, ledger } = this.d;
    const ref = store.referralForInvitee(user.id);
    if (!ref || ref.credited_at) return;
    const monthStart = new Date(new Date(this.now()).toISOString().slice(0, 7) + '-01T00:00:00Z').getTime();
    const stats = store.referralStats(ref.inviter_id, monthStart);
    store.markReferralCredited(user.id);
    ledger.grant(user.id, { amount: REFERRAL_CREDITS, bucket: 'referral', kind: 'referral', title: 'Invite bonus', idem: `ref:invitee:${user.id}` });
    if (stats.thisMonth < 10) ledger.grant(ref.inviter_id, { amount: REFERRAL_CREDITS, bucket: 'referral', kind: 'referral', title: 'A friend joined', idem: `ref:inviter:${user.id}` });
  }
}

/** Tool inputs are kept for the activity log, without the bulky document JSON. */
function redact(name: ToolName, args: Record<string, unknown>): Record<string, unknown> {
  if (name.startsWith('make_')) return { name: args.name ?? args.chartId };
  if (name === 'table_ops') return { fileId: args.fileId, ops: args.ops };
  return args;
}

export { TOOL_SCHEMAS };
export type { Locale };

/**
 * The run model chain for a task. The privacy promise (ACT-04, ACC-05) is that the user's own files
 * only go to OpenAI models, so a task with attached files (or a follow-up on one) keeps only the
 * OpenAI models of its mode's chain: Best then runs on its OpenAI fallback.
 */
export function runModelsFor(config: Config, mode: string, userFiles: boolean): string[] {
  const chains = config.llm.modeModels;
  const chain = chains[mode as keyof typeof chains] ?? chains.auto;
  if (!userFiles || config.llm.provider !== 'openrouter') return chain;
  const openai = chain.filter((m) => m.startsWith('openai/'));
  return openai.length ? openai : chains.auto.filter((m) => m.startsWith('openai/')).length ? chains.auto.filter((m) => m.startsWith('openai/')) : chain;
}
