import { PLAN_LIMITS, type Schedule, type ScheduleRule } from '../contract.js';
import { ceilingFor } from '../credits/estimate.js';
import { InsufficientCreditsError, type Ledger } from '../credits/ledger.js';
import { newId, type RunRow, type ScheduleRow, type Store, type UserRow } from '../db/store.js';
import { HttpError, MESSAGES } from '../errors.js';
import type { FileService } from '../files.js';
import { strings } from '../i18n.js';
import { errInfo, type Logger } from '../log.js';
import type { PushService } from '../push/expo.js';
import type { JobQueue } from '../queue/queue.js';
import type { EventBus } from '../agent/events.js';
import type { TaskService } from '../agent/tasks.js';
import { planFor } from '../agent/tasks.js';
import { planOf, type Views } from '../views.js';
import { nextRun, parseTime, validTz } from './rule.js';

export function validateRule(rule: ScheduleRule): ScheduleRule {
  if (!parseTime(rule.time)) throw new HttpError(400, 'bad_request', 'Pick a time like 08:30.');
  if (!validTz(rule.tz)) throw new HttpError(400, 'bad_request', 'Unknown time zone.');
  if (rule.freq === 'weekly' && rule.byDay && !rule.byDay.every((d) => /^(MO|TU|WE|TH|FR|SA|SU)$/i.test(d))) throw new HttpError(400, 'bad_request', 'Days must be MO, TU, WE, TH, FR, SA or SU.');
  if (rule.freq === 'monthly' && rule.byDay && !rule.byDay.every((d) => /^([1-9]|[12]\d|3[01])$/.test(d))) throw new HttpError(400, 'bad_request', 'Days of the month must be 1 to 31.');
  return { freq: rule.freq, ...(rule.byDay?.length ? { byDay: rule.byDay.map((d) => d.toUpperCase()) } : {}), time: rule.time, tz: rule.tz };
}

/** AUTO-01 / AUTO-02: repeat a finished task on a rule; each run is a new task linked to the schedule. */
export class ScheduleService {
  constructor(
    private readonly d: { store: Store; ledger: Ledger; queue: JobQueue; bus: EventBus; views: Views; push: PushService; files: FileService; tasks: TaskService; log: Logger; now?: () => number },
  ) {}

  private now() {
    return (this.d.now ?? Date.now)();
  }

  private own(user: UserRow, id: string): ScheduleRow {
    const s = this.d.store.getSchedule(id);
    if (!s || s.user_id !== user.id) throw new HttpError(404, 'not_found', MESSAGES.notFound);
    return s;
  }

  create(user: UserRow, taskId: string, rule0: ScheduleRule): Schedule {
    const { store, views } = this.d;
    const t = store.getTask(taskId);
    if (!t || t.user_id !== user.id) throw new HttpError(404, 'not_found', MESSAGES.notFound);
    const limit = PLAN_LIMITS[planFor(user)].schedules;
    if (limit === 0) throw new HttpError(402, 'plan_required', 'Repeating tasks are part of Plus.');
    const rule = validateRule(rule0);
    const existing = store.scheduleForTask(t.id);
    const next = nextRun(rule, this.now(), new Date(this.now()).getUTCDate());
    if (existing) {
      store.updateSchedule(existing.id, { rule_json: JSON.stringify(rule), next_run_at: next, paused: 0, paused_reason: null });
      return views.schedule(store.getSchedule(existing.id)!);
    }
    if (store.activeScheduleCount(user.id) >= limit) throw new HttpError(402, 'plan_required', `Your plan allows ${limit} repeating tasks.`);
    if (t.status !== 'done') throw new HttpError(409, 'conflict', 'Repeat a task after it has finished once.');
    const id = newId('sch');
    store.insertSchedule({ id, user_id: user.id, task_id: t.id, title: t.title, rule_json: JSON.stringify(rule), paused: 0, paused_reason: null, next_run_at: next, created_at: this.now() });
    store.updateTask(t.id, { schedule_id: id });
    return views.schedule(store.getSchedule(id)!);
  }

  list(user: UserRow): Schedule[] {
    return this.d.store.schedulesForUser(user.id).map((s) => this.d.views.schedule(s));
  }

  detail(user: UserRow, id: string) {
    const s = this.own(user, id);
    return { schedule: this.d.views.schedule(s), runs: this.d.views.scheduleRuns(s) };
  }

  patch(user: UserRow, id: string, p: { paused?: boolean; rule?: ScheduleRule }): Schedule {
    const { store } = this.d;
    const s = this.own(user, id);
    const rule = p.rule ? validateRule(p.rule) : (JSON.parse(s.rule_json) as ScheduleRule);
    if (p.paused === false && PLAN_LIMITS[planFor(user)].schedules === 0) throw new HttpError(402, 'plan_required', 'Repeating tasks are part of Plus.');
    store.updateSchedule(s.id, {
      rule_json: JSON.stringify(rule),
      ...(p.paused !== undefined ? { paused: p.paused ? 1 : 0, paused_reason: p.paused ? 'user' : null } : {}),
      next_run_at: nextRun(rule, this.now(), new Date(s.created_at).getUTCDate()),
    });
    return this.d.views.schedule(store.getSchedule(s.id)!);
  }

  remove(user: UserRow, id: string) {
    const s = this.own(user, id);
    this.d.store.deleteSchedule(s.id);
  }

  async runNow(user: UserRow, id: string): Promise<{ taskId: string | null }> {
    const s = this.own(user, id);
    return { taskId: await this.fire(s, false) };
  }

  /** Starts one scheduled run as a new task. Skips (and says so) when credits are short. */
  async fire(s: ScheduleRow, advance = true): Promise<string | null> {
    const { store, ledger, queue, bus, push, log } = this.d;
    const user = store.getUser(s.user_id);
    const src = store.getTask(s.task_id);
    const now = this.now();
    const rule = JSON.parse(s.rule_json) as ScheduleRule;
    if (advance) store.updateSchedule(s.id, { next_run_at: nextRun(rule, now + 1000, new Date(s.created_at).getUTCDate()) });
    if (!user || !src) return null;
    const srcRun = store.runsForTask(src.id)[0];
    if (!srcRun) return null;
    const plan = planOf(srcRun);
    const S = strings(src.output_language);
    const taskId = newId('tsk');
    const runId = newId('run');
    const est = { creditsLow: srcRun.estimate_low, creditsHigh: srcRun.estimate_high, minutes: srcRun.minutes };
    try {
      store.tx(() => {
        store.insertTask({ ...src, id: taskId, status: 'queued', favourite: 0, archived: 0, schedule_id: s.id, current_run_id: runId, headline: null, follow_ups_json: '[]', rating: null, rating_comment: null, replace_pref: null, created_at: now, updated_at: now, started_at: null, finished_at: null, last_event_at: null });
        const boot = (JSON.parse(srcRun.state_json ?? '{}') as { bootstrap?: unknown }).bootstrap;
        const run: RunRow = {
          ...srcRun,
          id: runId,
          task_id: taskId,
          version: 1,
          status: 'queued',
          prompt: null,
          changed: null,
          plan_json: JSON.stringify(plan),
          ceiling: ceilingFor(est, false),
          free: 0,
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
        store.insertRun(run);
        plan.steps.forEach((st, i) => store.insertStep({ id: newId('stp'), run_id: runId, task_id: taskId, idx: i, title: st.title, kind: st.kind, status: 'pending', detail: null, started_at: null, ended_at: null }));
        for (const f of store.taskInputs(src.id)) store.linkTaskInput(taskId, f.id);
        store.updateRun(runId, { held: ledger.hold(run, est.creditsHigh, src.title) });
      });
    } catch (err) {
      if (err instanceof InsufficientCreditsError) {
        log.info('schedule.skipped', { schedule: s.id, reason: 'credits' });
        void push.send(user.id, { title: S.pushScheduleSkipped(src.title), body: S.pushScheduleSkippedBody, data: { url: '/repeat', kind: 'schedule' } });
        return null;
      }
      log.error('schedule.fire_failed', { schedule: s.id, ...errInfo(err) });
      return null;
    }
    bus.publish(taskId, { type: 'status', status: 'queued' });
    queue.enqueue(runId);
    return taskId;
  }

  /** The minute tick: due schedules, defaulted questions, expired drafts, auto-deleted files. */
  async tick() {
    const { store, log } = this.d;
    const now = this.now();
    for (const s of store.dueSchedules(now)) await this.fire(s);
    for (const q of store.dueQuestions(now)) this.d.tasks.applyDefault(q.id);
    store.purgeDrafts(now);
    for (const u of store.sql.all<{ id: string; pref_auto_delete_days: number }>('SELECT id, pref_auto_delete_days FROM users WHERE pref_auto_delete_days IS NOT NULL')) {
      for (const f of store.filesOlderThan(u.id, now - u.pref_auto_delete_days * 86_400_000)) {
        await this.d.files.delete(f).catch((err) => log.warn('autodelete.failed', errInfo(err)));
      }
    }
  }
}
