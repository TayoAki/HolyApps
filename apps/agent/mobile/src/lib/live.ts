import type { Approval, Question, Step, Task, TaskEvent, TaskStatus, TaskSummary } from '@/src/api/contract';

/**
 * Applies one live event to the task the screen shows (RUN-02). Pure, so the screen can
 * replay from the last seen event with no flicker, and so it is unit-tested.
 */
export function applyEvent(task: Task, e: TaskEvent, now = Date.now()): Task {
  const at = new Date(now).toISOString();
  switch (e.type) {
    case 'status':
      return { ...task, status: e.status, lastEventAt: at };
    case 'step': {
      const i = task.steps.findIndex((s) => s.id === e.step.id);
      const steps = i >= 0 ? task.steps.map((s, j) => (j === i ? { ...e.step, toolCalls: e.step.toolCalls.length ? e.step.toolCalls : s.toolCalls } : s)) : [...task.steps, e.step];
      return { ...task, steps, lastEventAt: at };
    }
    case 'log': {
      const steps = task.steps.map((s) => {
        if (s.id !== e.stepId) return s;
        const j = s.toolCalls.findIndex((c) => c.id === e.toolCall.id);
        const toolCalls = j >= 0 ? s.toolCalls.map((c, k) => (k === j ? e.toolCall : c)) : [...s.toolCalls, e.toolCall];
        return { ...s, toolCalls };
      });
      return { ...task, steps, lastEventAt: at };
    }
    case 'question': {
      const questions = upsert(task.questions, e.question);
      return { ...task, questions, status: e.question.decidedAt ? task.status : 'needs_you', lastEventAt: at };
    }
    case 'approval': {
      const approvals = upsert(task.approvals, e.approval);
      return { ...task, approvals, status: e.approval.decision ? task.status : 'needs_you', lastEventAt: at };
    }
    case 'output': {
      const outputs = task.outputs.some((o) => o.id === e.file.id) ? task.outputs.map((o) => (o.id === e.file.id ? e.file : o)) : e.file.kind === 'image' ? task.outputs : [...task.outputs, e.file];
      const steps = e.stepId ? task.steps.map((s) => (s.id === e.stepId && !s.fileIds.includes(e.file.id) ? { ...s, fileIds: [...s.fileIds, e.file.id] } : s)) : task.steps;
      return { ...task, outputs, steps, lastEventAt: at };
    }
    case 'cost':
      return { ...task, cost: e.cost, lastEventAt: at };
    case 'done':
      return { ...task, status: 'done', cost: e.cost, headline: e.headline, lastEventAt: at, steps: task.steps.map((s) => (s.status === 'pending' || s.status === 'running' ? { ...s, status: 'done' } : s)) };
    case 'failed':
      return {
        ...task,
        status: e.reason === 'canceled' ? 'canceled' : 'failed',
        failure: { reason: e.reason, message: e.message, refunded: e.refunded, partial: false, canRetry: e.reason !== 'canceled' },
        lastEventAt: at,
      };
    case 'heartbeat':
      return { ...task, lastEventAt: at };
  }
}

function upsert<T extends Question | Approval>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
}

export const LIVE: TaskStatus[] = ['queued', 'running', 'needs_you'];
export const isLive = (s: TaskStatus) => LIVE.includes(s);

/** The step the task is on (for the Running bar, the Home row and the Live Activity text). */
export function currentStep(task: Pick<Task, 'steps' | 'version'>): { idx: number; total: number; step: Step } | null {
  const steps = task.steps.filter((s) => s.runVersion === task.version);
  if (!steps.length) return null;
  const i = steps.findIndex((s) => s.status === 'running');
  const j = i >= 0 ? i : steps.findIndex((s) => s.status === 'pending');
  const idx = j >= 0 ? j : steps.length - 1;
  return { idx, total: steps.length, step: steps[idx]! };
}

/** Open question or approval: what the Needs you card answers. */
export function needsYou(task: Pick<Task, 'questions' | 'approvals'>): { kind: 'question'; item: Question } | { kind: 'approval'; item: Approval } | null {
  const q = task.questions.find((x) => !x.decidedAt);
  if (q) return { kind: 'question', item: q };
  const a = task.approvals.find((x) => !x.decision);
  if (a) return { kind: 'approval', item: a };
  return null;
}

/** Sections on Home (TASK-01): Needs you, Running, Recent. */
export function homeSections(items: TaskSummary[]) {
  return {
    needsYou: items.filter((t) => t.status === 'needs_you'),
    running: items.filter((t) => t.status === 'running' || t.status === 'queued'),
    recent: items.filter((t) => !isLive(t.status)),
  };
}

/** Seconds of silence after which the task screen says "Still working on step N" (RUN-02). */
export const STILL_WORKING_AFTER_MS = 30_000;

export function isQuiet(lastEventAt: string | null, now = Date.now()): boolean {
  return !!lastEventAt && now - Date.parse(lastEventAt) > STILL_WORKING_AFTER_MS;
}
