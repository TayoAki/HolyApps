import JSZip from 'jszip';
import { PLAN_LIMITS, REFERRAL_CREDITS, type MeResponse, type PatchMeRequest, type ReferralResponse } from './contract.js';
import type { Ledger } from './credits/ledger.js';
import type { Store, UserRow } from './db/store.js';
import type { FileService } from './files.js';
import { HttpError } from './errors.js';
import { asLocale } from './i18n.js';
import type { BlobStore } from './storage/blob.js';
import { userView, type Views } from './views.js';
import type { TaskService } from './agent/tasks.js';
import { planFor } from './agent/tasks.js';
import type { AuthService } from './auth/service.js';
import { validTz } from './scheduler/rule.js';

export class MeService {
  constructor(
    private readonly d: { store: Store; ledger: Ledger; files: FileService; blobs: BlobStore; views: Views; tasks: TaskService; auth: AuthService; publicBaseUrl: string },
  ) {}

  me(user: UserRow): MeResponse {
    const { store, ledger } = this.d;
    const plan = planFor(user);
    const limits = PLAN_LIMITS[plan];
    return {
      user: userView(user),
      plan,
      credits: ledger.summary(user),
      limits: { parallelTasks: limits.parallelTasks, schedules: limits.schedules, modes: limits.modes },
      locale: asLocale(user.locale),
      subscription: {
        plan,
        period: (user.plan_period as 'monthly' | 'annual' | null) ?? null,
        productId: user.plan_product,
        willRenew: !!user.plan_will_renew,
        expiresAt: user.plan_expires_at ? new Date(user.plan_expires_at).toISOString() : null,
        inTrial: !!user.plan_in_trial,
      },
      prefs: {
        mode: (user.pref_mode as MeResponse['prefs']['mode']) ?? 'auto',
        autoDeleteDays: (user.pref_auto_delete_days as 30 | 90 | null) ?? null,
        outputLanguage: (user.pref_output_language as MeResponse['prefs']['outputLanguage']) ?? 'auto',
      },
      running: store.countTasks(user.id, ['queued', 'running']),
      needsYou: store.countTasks(user.id, ['needs_you']),
      referralCode: user.referral_code,
    };
  }

  patch(user: UserRow, p: PatchMeRequest): UserRow {
    const { store } = this.d;
    if (p.timezone !== undefined && !validTz(p.timezone)) throw new HttpError(400, 'bad_request', 'Unknown time zone.');
    if (p.prefs?.mode && !PLAN_LIMITS[planFor(user)].modes.includes(p.prefs.mode)) throw new HttpError(402, 'plan_required', 'Best quality is part of Pro.');
    store.updateUser(user.id, {
      ...(p.workType !== undefined ? { work_type: p.workType } : {}),
      ...(p.workRole !== undefined ? { work_role: p.workRole?.slice(0, 60) ?? null } : {}),
      ...(p.locale ? { locale: p.locale } : {}),
      ...(p.timezone ? { timezone: p.timezone } : {}),
      ...(p.name !== undefined ? { name: p.name.slice(0, 80) } : {}),
      ...(p.prefs?.mode ? { pref_mode: p.prefs.mode } : {}),
      ...(p.prefs && 'autoDeleteDays' in p.prefs ? { pref_auto_delete_days: p.prefs.autoDeleteDays ?? null } : {}),
      ...(p.prefs?.outputLanguage ? { pref_output_language: p.prefs.outputLanguage } : {}),
    });
    return store.getUser(user.id)!;
  }

  /** ACC-05 "Download my data": a ZIP of every task (JSON) and file, behind a 24-hour signed link. */
  async export(user: UserRow): Promise<string> {
    const { store, files, blobs, views } = this.d;
    const zip = new JSZip();
    const tasks = store.listTasks(user.id, { limit: 10_000 }).concat(store.listTasks(user.id, { limit: 10_000, archived: true }));
    zip.file('account.json', JSON.stringify({ user: userView(user), plan: user.plan, ledger: store.ledgerForUser(user.id, undefined, 100_000).map((r) => ({ at: new Date(r.at).toISOString(), delta: r.delta, kind: r.kind, title: r.title })) }, null, 2));
    zip.file('tasks.json', JSON.stringify(tasks.map((t) => views.task(t, asLocale(user.locale))), null, 2));
    const used = new Set<string>();
    for (const f of store.filesForUser(user.id)) {
      let name = `${f.origin === 'upload' ? 'uploads' : 'files'}/${f.name}`;
      for (let i = 2; used.has(name); i++) name = `${f.origin === 'upload' ? 'uploads' : 'files'}/${f.name.replace(/(\.[a-z0-9]+)?$/i, ` (${i})$1`)}`;
      used.add(name);
      try {
        zip.file(name, await files.read(f));
      } catch {
        /* a missing blob doesn't stop the export */
      }
    }
    const buf = await zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' });
    const key = `u/${user.id}/export/offload-export-${Date.now()}.zip`;
    await blobs.put(key, buf, 'application/zip');
    return blobs.signedUrl(key, { ttlSec: 24 * 3600, mime: 'application/zip', filename: 'offload-export.zip', download: true });
  }

  /** ACC-05 "Delete all tasks and files": the account, plan and credits stay. */
  async deleteData(user: UserRow) {
    const { store, files, tasks } = this.d;
    for (const t of store.listTasks(user.id, { limit: 100_000 }).concat(store.listTasks(user.id, { limit: 100_000, archived: true }))) await tasks.remove(user, t.id);
    for (const f of store.filesForUser(user.id)) await files.delete(f);
  }

  /**
   * ACC-05 "Delete account": tasks, files, schedules, push tokens and sessions, then the identity.
   * Ledger rows are kept anonymised for tax. The App Store subscription is cancelled separately.
   */
  async deleteAccount(user: UserRow) {
    await this.deleteData(user);
    await this.d.blobs.deletePrefix(`u/${user.id}`);
    this.d.store.deleteUser(user.id);
  }

  referrals(user: UserRow): ReferralResponse {
    const monthStart = new Date(new Date().toISOString().slice(0, 7) + '-01T00:00:00Z').getTime();
    const s = this.d.store.referralStats(user.id, monthStart);
    return {
      code: user.referral_code,
      link: `${this.d.publicBaseUrl}/i/${user.referral_code}`,
      invited: s.invited,
      earned: s.credited * REFERRAL_CREDITS,
      pending: s.invited - s.credited,
      reward: REFERRAL_CREDITS,
      monthlyCap: 10,
    };
  }

  redeem(user: UserRow, code: string): { credited: boolean; message: string } {
    if (this.d.store.referralForInvitee(user.id)) return { credited: false, message: 'You already used an invite code.' };
    if (code.trim().toUpperCase() === user.referral_code) return { credited: false, message: "That's your own code. Share it with a friend instead." };
    if (this.d.store.doneTaskCount(user.id) > 0) return { credited: false, message: 'Invite codes work before your first finished task.' };
    const ok = this.d.auth.attachReferral(user, code);
    return ok
      ? { credited: true, message: `Code added. You both get ${REFERRAL_CREDITS} credits when your first task finishes.` }
      : { credited: false, message: "That code doesn't exist. Check it and try again." };
  }
}
