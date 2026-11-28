/// <reference types="jest" />
import type { Approval, Question, Step, Task, TaskSummary } from '@/src/api/contract';

jest.mock('expo-sqlite/kv-store', () => {
  const m = new Map<string, string>();
  return { __esModule: true, default: { getItemSync: (k: string) => m.get(k) ?? null, setItemSync: (k: string, v: string) => m.set(k, v), removeItemSync: (k: string) => m.delete(k), getItem: async (k: string) => m.get(k) ?? null, setItem: async (k: string, v: string) => void m.set(k, v), removeItem: async (k: string) => void m.delete(k) } };
});
jest.mock('expo-localization', () => ({ getLocales: () => [{ languageCode: 'en', regionCode: 'US' }] }));
jest.mock('expo-crypto', () => ({ randomUUID: () => 'uuid' }));

import { en } from '@/src/i18n/en';
import { zh } from '@/src/i18n/zh';
import { interpolate, translate } from '@/src/i18n';
import { applyEvent, currentStep, homeSections, isQuiet, needsYou } from '@/src/lib/live';
import { clock, duration, perMonth, ruleText, shareName, startState } from '@/src/lib/format';
import { actionFor } from '@/src/services/notifications';
import { kindOf } from '@/src/store/composer';

const step = (id: string, idx: number, status: Step['status'] = 'pending'): Step => ({ id, idx, runVersion: 1, title: `Step ${idx + 1}`, kind: 'analyze', status, detail: null, startedAt: null, endedAt: null, toolCalls: [], fileIds: [] });

function task(over: Partial<Task> = {}): Task {
  return {
    id: 't1', title: 'Expenses', prompt: 'p', status: 'running', mode: 'auto', createdAt: '2026-11-28T09:00:00Z', updatedAt: '2026-11-28T09:00:00Z', startedAt: '2026-11-28T09:00:00Z', finishedAt: null,
    favourite: false, archived: false, scheduleId: null, templateId: null, steps: [step('s1', 0, 'running'), step('s2', 1), step('s3', 2)], questions: [], approvals: [], inputs: [], outputs: [],
    cost: { held: 12, charged: 0, refunded: 0 }, runs: [], version: 1, headline: null, followUps: [], failure: null, partial: false, rating: null, sources: [], estimate: { creditsLow: 8, creditsHigh: 12, minutes: 1 },
    free: false, elapsedMs: 0, notes: [], lastEventAt: null, ...over,
  };
}

const q: Question = { id: 'q1', taskId: 't1', prompt: 'Currency?', options: ['USD', 'EUR'], default: 'USD', answer: null, answeredBy: null, deadlineAt: '2026-11-28T09:30:00Z', decidedAt: null, createdAt: '2026-11-28T09:00:00Z' };
const ap: Approval = { id: 'a1', taskId: 't1', kind: 'spend', title: 'Go over the estimate?', detail: 'x', approveLabel: 'Approve +6 credits', denyLabel: 'Stop here', extraCredits: 6, decision: null, decidedAt: null, createdAt: '2026-11-28T09:00:00Z' };

describe('live events (RUN-02)', () => {
  it('updates a step and keeps its tool calls', () => {
    const withCall = applyEvent(task(), { type: 'log', stepId: 's1', toolCall: { id: 'c1', tool: 'read_file', label: 'Reading receipt.png', at: 'x', status: 'running' } });
    expect(withCall.steps[0]!.toolCalls).toHaveLength(1);
    const done = applyEvent(withCall, { type: 'step', step: { ...step('s1', 0, 'done'), toolCalls: [] } });
    expect(done.steps[0]!.status).toBe('done');
    expect(done.steps[0]!.toolCalls).toHaveLength(1);
    const updated = applyEvent(withCall, { type: 'log', stepId: 's1', toolCall: { id: 'c1', tool: 'read_file', label: 'Reading receipt.png', at: 'x', status: 'done' } });
    expect(updated.steps[0]!.toolCalls[0]!.status).toBe('done');
  });
  it('a question or approval makes the task need you, an answer does not', () => {
    expect(applyEvent(task(), { type: 'question', question: q }).status).toBe('needs_you');
    expect(applyEvent(task(), { type: 'approval', approval: ap }).status).toBe('needs_you');
    const answered = applyEvent(task({ questions: [q] }), { type: 'question', question: { ...q, answer: 'EUR', decidedAt: 'now', answeredBy: 'user' } });
    expect(answered.questions[0]!.answer).toBe('EUR');
    expect(answered.status).toBe('running');
  });
  it('adds files once and ties them to their step', () => {
    const file = { id: 'f1', name: 'Expenses.xlsx', mime: 'x', kind: 'xlsx' as const, size: 10, pages: 1, origin: 'output' as const, taskId: 't1', taskTitle: null, runVersion: 1, createdAt: 'x', previewUrl: null, linkActive: false };
    const a = applyEvent(task(), { type: 'output', file, stepId: 's2' });
    const b = applyEvent(a, { type: 'output', file, stepId: 's2' });
    expect(b.outputs).toHaveLength(1);
    expect(b.steps[1]!.fileIds).toEqual(['f1']);
    expect(applyEvent(task(), { type: 'output', file: { ...file, kind: 'image' }, stepId: null }).outputs).toHaveLength(0);
  });
  it('done finishes the steps; failed and canceled carry the refund', () => {
    const d = applyEvent(task(), { type: 'done', cost: { held: 0, charged: 9, refunded: 0 }, headline: '3 receipts · $214.60 total' });
    expect(d).toMatchObject({ status: 'done', headline: '3 receipts · $214.60 total', cost: { charged: 9 } });
    expect(d.steps.every((s) => s.status === 'done')).toBe(true);
    expect(applyEvent(task(), { type: 'failed', reason: 'input_unreadable', message: 'Blurry', refunded: 9 })).toMatchObject({ status: 'failed', failure: { refunded: 9, canRetry: true } });
    expect(applyEvent(task(), { type: 'failed', reason: 'canceled', message: 'Stopped', refunded: 12 }).status).toBe('canceled');
  });
  it('heartbeats keep the "still working" line away', () => {
    const now = Date.parse('2026-11-28T09:01:00Z');
    expect(isQuiet('2026-11-28T09:00:00Z', now)).toBe(true);
    expect(isQuiet(applyEvent(task(), { type: 'heartbeat' }, now).lastEventAt, now + 1000)).toBe(false);
  });
  it('finds the current step and what needs you', () => {
    expect(currentStep(task())).toMatchObject({ idx: 0, total: 3 });
    expect(currentStep(task({ steps: [step('a', 0, 'done'), step('b', 1)] }))!.idx).toBe(1);
    expect(needsYou(task({ questions: [q], approvals: [ap] }))!.kind).toBe('question');
    expect(needsYou(task({ approvals: [ap] }))!.kind).toBe('approval');
    expect(needsYou(task())).toBeNull();
  });
});

describe('Home sections (TASK-01)', () => {
  it('splits Needs you, Running and Recent', () => {
    const s = (id: string, status: TaskSummary['status']) => ({ id, status }) as TaskSummary;
    const r = homeSections([s('a', 'needs_you'), s('b', 'running'), s('c', 'queued'), s('d', 'done'), s('e', 'failed')]);
    expect(r.needsYou.map((x) => x.id)).toEqual(['a']);
    expect(r.running.map((x) => x.id)).toEqual(['b', 'c']);
    expect(r.recent.map((x) => x.id)).toEqual(['d', 'e']);
  });
});

describe('the Start button (RUN-01)', () => {
  const base = { free: false, canAfford: true, estimate: { creditsLow: 30, creditsHigh: 45, minutes: 2 }, balance: 150, parallel: { running: 0, limit: 1 }, refusal: null, clarify: [] };
  it('starts, or says what is missing', () => {
    expect(startState(base, {})).toEqual({ kind: 'start' });
    expect(startState({ ...base, canAfford: false, balance: 20 }, {})).toEqual({ kind: 'needs_credits', needed: 45, have: 20 });
    expect(startState({ ...base, free: true, canAfford: false }, {})).toEqual({ kind: 'start' });
    expect(startState({ ...base, parallel: { running: 3, limit: 3 } }, {})).toEqual({ kind: 'queue', running: 3, limit: 3 });
    expect(startState({ ...base, clarify: [{ id: 'q1', question: 'Currency?', options: ['USD'] }] }, {})).toEqual({ kind: 'answer_first' });
    expect(startState({ ...base, clarify: [{ id: 'q1', question: 'Currency?', options: ['USD'] }] }, { q1: 'USD' })).toEqual({ kind: 'start' });
    expect(startState({ ...base, refusal: { reason: 'x', suggestions: [] } }, {})).toEqual({ kind: 'refused' });
  });
});

describe('formatting', () => {
  it('formats timers and durations', () => {
    expect(clock(42_000)).toBe('0:42');
    expect(clock(3_725_000)).toBe('1:02:05');
    expect(duration(72_000)).toBe('1 min 12 s');
    expect(duration(45_000)).toBe('45 s');
    expect(duration(72_000, 'zh-Hans')).toBe('1 分 12 秒');
  });
  it('writes schedule rules in words (AUTO-01)', () => {
    expect(ruleText({ freq: 'weekly', byDay: ['TH', 'MO'], time: '08:30', tz: 'UTC' })).toBe('Every Mon, Thu at 08:30');
    expect(ruleText({ freq: 'daily', time: '07:00', tz: 'UTC' })).toBe('Every day at 07:00');
    expect(ruleText({ freq: 'monthly', byDay: ['15'], time: '09:00', tz: 'UTC' })).toBe('Every month on day 15 at 09:00');
    expect(ruleText({ freq: 'weekly', byDay: ['MO'], time: '08:30', tz: 'UTC' }, 'zh-Hans')).toBe('每周一 08:30');
    expect(perMonth({ freq: 'weekly', byDay: ['MO'], time: '08:30', tz: 'UTC' }, 45)).toBe(194);
  });
  it('names shared files sensibly (OUT-06)', () => {
    expect(shareName('Expenses.xlsx', '2026-11-28T10:00:00Z')).toBe('Expenses-Nov-2026.xlsx');
    expect(shareName('Q4 market brief.pdf', '2026-12-02T10:00:00Z')).toBe('Q4-market-brief-Dec-2026.pdf');
  });
  it('knows attachment kinds', () => {
    expect(kindOf('receipt.HEIC', 'image/heic')).toBe('image');
    expect(kindOf('deals.csv', 'text/csv')).toBe('csv');
    expect(kindOf('deck.pptx', 'application/octet-stream')).toBe('pptx');
    expect(kindOf('notes.pages', 'application/octet-stream')).toBe('upload');
  });
});

describe('notification actions (RUN-04, RUN-05, RUN-06)', () => {
  it('answers, approves or opens from a notification', () => {
    const data = { taskId: 't1', questionId: 'q1', options: ['USD', 'EUR', 'GBP'], url: '/task/t1' };
    expect(actionFor(data, 'opt1')).toEqual({ type: 'answer', taskId: 't1', questionId: 'q1', answer: 'EUR' });
    expect(actionFor({ taskId: 't1', approvalId: 'a1' }, 'approve')).toEqual({ type: 'approve', taskId: 't1', approvalId: 'a1', decision: 'approve' });
    expect(actionFor({ taskId: 't1', approvalId: 'a1' }, 'deny')).toMatchObject({ decision: 'deny' });
    expect(actionFor(data, 'expo.modules.notifications.actions.DEFAULT')).toEqual({ type: 'open', url: '/task/t1' });
    expect(actionFor({ taskId: 't9' }, 'x')).toEqual({ type: 'open', url: '/task/t9' });
    expect(actionFor(undefined, 'x')).toEqual({ type: 'none' });
  });
});

describe('strings (ACT-08)', () => {
  const flat = (o: Record<string, unknown>, p = ''): Record<string, string> =>
    Object.entries(o).reduce((acc, [k, v]) => (typeof v === 'string' ? { ...acc, [`${p}${k}`]: v } : { ...acc, ...flat(v as Record<string, unknown>, `${p}${k}.`) }), {} as Record<string, string>);
  const E = flat(en);
  const Z = flat(zh as unknown as Record<string, unknown>);
  it('has every key in both languages', () => {
    expect(Object.keys(Z).sort()).toEqual(Object.keys(E).sort());
  });
  it('keeps the same placeholders', () => {
    for (const k of Object.keys(E)) {
      const ph = (s: string) => (s.match(/\{\{\w+\}\}/g) ?? []).sort();
      expect([k, ph(Z[k]!)]).toEqual([k, ph(E[k]!)]);
    }
  });
  it('interpolates, pluralises and falls back', () => {
    expect(interpolate('Hi {{name}}', { name: 'Ana' })).toBe('Hi Ana');
    expect(translate('en', 'common.credits', { n: 1 })).toBe('1 credit');
    expect(translate('en', 'common.credits', { n: 5 })).toBe('5 credits');
    expect(translate('zh-Hans', 'plan.start')).toBe('开始');
    expect(translate('en', 'nope.key' as never)).toBe('nope.key');
  });
});
