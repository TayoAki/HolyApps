import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync, type StatementSync } from 'node:sqlite';
import type { LedgerRow } from '../billing/ledger-core.js';
import type { Repos, Store } from './types.js';

/**
 * SQLite implementation of Store on node:sqlite (built into Node 22).
 *
 * node:sqlite is synchronous and has one connection, so every call goes through one lock:
 * a transaction holds it from BEGIN to COMMIT, and no other request's statement can slip
 * inside it while it awaits. Code inside `tx` must only use the repos it is given.
 */

type Col = 'text' | 'int' | 'real' | 'bool' | 'json';
type TableSpec = { name: string; pk: string; cols: Record<string, Col> };

const snake = (s: string) => s.replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`);

const T = {
  users: {
    name: 'users',
    pk: 'id',
    cols: {
      id: 'text', createdAt: 'int', deviceId: 'text', tz: 'text', appleSub: 'text', googleSub: 'text', email: 'text', identityProvider: 'text',
      plan: 'text', productId: 'text', store: 'text', planAnchorAt: 'int', planExpiresAt: 'int', willRenew: 'bool', billingIssueAt: 'int',
      rcOriginalTxn: 'text', holdUntil: 'int', holdReason: 'text', missCapOverride: 'int', missCapNote: 'text', missCapUntil: 'int', improveModel: 'bool',
      firstKeptAt: 'int', mergedInto: 'text', deletedAt: 'int', deleteScheduledFor: 'int', photoRulesAt: 'int', photoRulesVersion: 'text', tokenVersion: 'int',
    },
  },
  devices: { name: 'devices', pk: 'id', cols: { id: 'text', userId: 'text', deviceCheckHash: 'text', expoPushToken: 'text', createdAt: 'int', updatedAt: 'int' } },
  ledger: {
    name: 'ledger',
    pk: 'id',
    cols: {
      id: 'text', userId: 'text', at: 'int', kind: 'text', bucket: 'text', seconds: 'int', previews: 'int', lotId: 'text', expiresAt: 'int',
      idemKey: 'text', sourceEntryId: 'text', refType: 'text', refId: 'text', storeTxnId: 'text', label: 'text', thumbAssetId: 'text',
    },
  },
  quotes: {
    name: 'quotes',
    pk: 'id',
    cols: {
      id: 'text', userId: 'text', kind: 'text', tier: 'text', durationS: 'int', aspect: 'text', audio: 'bool', count: 'int', hd: 'bool', seconds: 'int',
      previews: 'int', createdAt: 'int', expiresAt: 'int', usedAt: 'int', preflightDecision: 'text', preflightModel: 'text', promptSent: 'text',
    },
  },
  ideas: { name: 'ideas', pk: 'id', cols: { id: 'text', userId: 'text', mode: 'text', prompt: 'text', aspect: 'text', styleChips: 'json', createdAt: 'int', deletedAt: 'int', favorite: 'bool' } },
  previews: {
    name: 'previews',
    pk: 'id',
    cols: {
      id: 'text', ideaId: 'text', userId: 'text', idx: 'int', version: 'int', framePrompt: 'text', motionPrompt: 'text', model: 'text', assetId: 'text',
      costUsd: 'real', status: 'text', error: 'text', chargeRef: 'text', createdAt: 'int',
    },
  },
  renders: {
    name: 'renders',
    pk: 'id',
    cols: {
      id: 'text', userId: 'text', ideaId: 'text', previewId: 'text', sourceAssetId: 'text', parentRenderId: 'text', retryOf: 'text', templateId: 'text',
      tier: 'text', durationS: 'int', aspect: 'text', audio: 'bool', prompt: 'text', motionPrompt: 'text', promptSent: 'text', model: 'text', seed: 'int',
      providerJobId: 'text', status: 'text', stage: 'text', progress: 'real', chargedSeconds: 'int', costUsd: 'real', videoAssetId: 'text',
      exportAssetId: 'text', posterAssetId: 'text', stillAssetId: 'text', errorCode: 'text', errorMessage: 'text', keptAt: 'int', readyAt: 'int',
      refundedAt: 'int', refundReason: 'text', refundKind: 'text', refundSeconds: 'int', missReason: 'text', missNote: 'text', favorite: 'bool',
      thumbs: 'text', deletedAt: 'int', createdAt: 'int', updatedAt: 'int', submittedAt: 'int', notifiedAt: 'int', watermarkedExport: 'bool',
    },
  },
  assets: {
    name: 'assets',
    pk: 'id',
    cols: {
      id: 'text', userId: 'text', kind: 'text', storageKey: 'text', contentType: 'text', w: 'int', h: 'int', durationMs: 'int', bytes: 'int',
      watermarked: 'bool', ideaId: 'text', previewId: 'text', mode: 'text', prompt: 'text', chargedPreviews: 'int', favorite: 'bool', deletedAt: 'int',
      createdAt: 'int', meta: 'json',
    },
  },
  missClaims: { name: 'miss_claims', pk: 'id', cols: { id: 'text', renderId: 'text', userId: 'text', reason: 'text', note: 'text', seconds: 'int', createdAt: 'int' } },
  reports: { name: 'reports', pk: 'id', cols: { id: 'text', userId: 'text', assetId: 'text', reason: 'text', note: 'text', status: 'text', createdAt: 'int' } },
  feedback: { name: 'feedback', pk: 'id', cols: { id: 'text', userId: 'text', renderId: 'text', thumbs: 'text', reason: 'text', note: 'text', createdAt: 'int' } },
  support: { name: 'support_messages', pk: 'id', cols: { id: 'text', userId: 'text', message: 'text', email: 'text', lastRenderId: 'text', createdAt: 'int' } },
  emailCodes: { name: 'email_codes', pk: 'email', cols: { email: 'text', codeHash: 'text', expiresAt: 'int', attempts: 'int', createdAt: 'int' } },
  providerCalls: { name: 'provider_calls', pk: 'id', cols: { id: 'text', at: 'int', day: 'text', kind: 'text', model: 'text', costUsd: 'real', estimated: 'bool', refId: 'text' } },
} satisfies Record<string, TableSpec>;

function columnSql(spec: TableSpec): string {
  return Object.entries(spec.cols)
    .map(([k, t]) => `${snake(k)} ${t === 'int' || t === 'bool' ? 'INTEGER' : t === 'real' ? 'REAL' : 'TEXT'}${k === spec.pk ? ' PRIMARY KEY NOT NULL' : ''}`)
    .join(', ');
}

/** Never edit an old migration; add a new one. */
const MIGRATIONS: string[] = [
  /* 1 */ [
    `CREATE TABLE meta (key TEXT PRIMARY KEY NOT NULL, value TEXT NOT NULL)`,
    ...Object.values(T).map((s) => `CREATE TABLE ${s.name} (${columnSql(s)})`),
    `CREATE UNIQUE INDEX users_apple ON users(apple_sub) WHERE apple_sub IS NOT NULL`,
    `CREATE UNIQUE INDEX users_google ON users(google_sub) WHERE google_sub IS NOT NULL`,
    `CREATE UNIQUE INDEX users_email ON users(email) WHERE email IS NOT NULL`,
    `CREATE UNIQUE INDEX ledger_idem ON ledger(idem_key) WHERE idem_key IS NOT NULL`,
    `CREATE INDEX ledger_user_at ON ledger(user_id, at DESC, id DESC)`,
    `CREATE INDEX ledger_user_exp ON ledger(user_id, expires_at)`,
    `CREATE INDEX ledger_ref ON ledger(user_id, ref_type, ref_id)`,
    `CREATE INDEX ledger_source ON ledger(source_entry_id)`,
    `CREATE INDEX previews_idea ON previews(idea_id, idx, version)`,
    `CREATE INDEX renders_user ON renders(user_id, created_at DESC)`,
    `CREATE INDEX renders_idea ON renders(idea_id)`,
    `CREATE INDEX renders_job ON renders(provider_job_id)`,
    `CREATE INDEX renders_status ON renders(status)`,
    `CREATE UNIQUE INDEX renders_retry ON renders(retry_of) WHERE retry_of IS NOT NULL`,
    `CREATE INDEX assets_user ON assets(user_id, created_at DESC)`,
    `CREATE INDEX ideas_user ON ideas(user_id, created_at DESC)`,
    `CREATE UNIQUE INDEX miss_render ON miss_claims(render_id)`,
    `CREATE INDEX miss_user ON miss_claims(user_id, created_at)`,
    `CREATE INDEX calls_day ON provider_calls(day)`,
    `CREATE TABLE free_claims (device_id TEXT NOT NULL, day TEXT NOT NULL, user_id TEXT NOT NULL, PRIMARY KEY (device_id, day))`,
    `CREATE TABLE consents (user_id TEXT NOT NULL, kind TEXT NOT NULL, version TEXT NOT NULL, accepted_at INTEGER NOT NULL, PRIMARY KEY (user_id, kind, version))`,
    `CREATE TABLE webhook_events (id TEXT PRIMARY KEY NOT NULL, source TEXT NOT NULL, type TEXT NOT NULL, received_at INTEGER NOT NULL)`,
    `CREATE TABLE declines (user_id TEXT NOT NULL, at INTEGER NOT NULL)`,
    `CREATE INDEX declines_user ON declines(user_id, at)`,
  ].join(';\n'),
];

type SqlValue = string | number | null;

export class SqliteStore implements Store {
  private readonly db: DatabaseSync;
  private readonly stmts = new Map<string, StatementSync>();
  private chain: Promise<unknown> = Promise.resolve();
  private readonly raw: Repos;

  meta!: Repos['meta'];
  users!: Repos['users'];
  devices!: Repos['devices'];
  ledger!: Repos['ledger'];
  quotes!: Repos['quotes'];
  ideas!: Repos['ideas'];
  previews!: Repos['previews'];
  renders!: Repos['renders'];
  assets!: Repos['assets'];
  missClaims!: Repos['missClaims'];
  consents!: Repos['consents'];
  reports!: Repos['reports'];
  feedback!: Repos['feedback'];
  support!: Repos['support'];
  webhooks!: Repos['webhooks'];
  emailCodes!: Repos['emailCodes'];
  providerCalls!: Repos['providerCalls'];
  declines!: Repos['declines'];

  constructor(path: string) {
    if (path !== ':memory:') mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec('PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000; PRAGMA synchronous = NORMAL;');
    this.migrate();
    this.raw = this.makeRepos();
    for (const [name, repo] of Object.entries(this.raw)) {
      (this as unknown as Record<string, unknown>)[name] = this.locked(repo as Record<string, unknown>);
    }
  }

  close(): void {
    this.db.close();
  }

  tx<T>(fn: (tx: Repos) => Promise<T>): Promise<T> {
    return this.lock(async () => {
      this.db.exec('BEGIN IMMEDIATE');
      try {
        const out = await fn(this.raw);
        this.db.exec('COMMIT');
        return out;
      } catch (err) {
        this.db.exec('ROLLBACK');
        throw err;
      }
    });
  }

  /* --------------------------------------------------------------- plumbing */

  private lock<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.chain.then(fn, fn);
    this.chain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  }

  private locked<R extends Record<string, unknown>>(repo: R): R {
    return new Proxy(repo, {
      get: (target, prop) => {
        const v = target[prop as string];
        return typeof v === 'function' ? (...args: unknown[]) => this.lock(() => (v as (...a: unknown[]) => Promise<unknown>).apply(target, args)) : v;
      },
    });
  }

  private migrate() {
    const row = this.db.prepare('PRAGMA user_version').get() as { user_version: number };
    const current = row.user_version;
    if (current > MIGRATIONS.length) throw new Error('Database schema is newer than this server supports');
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

  private stmt(sql: string): StatementSync {
    let s = this.stmts.get(sql);
    if (!s) {
      s = this.db.prepare(sql);
      this.stmts.set(sql, s);
    }
    return s;
  }

  private all<R>(spec: TableSpec, where: string, params: SqlValue[] = []): R[] {
    return (this.stmt(`SELECT * FROM ${spec.name} ${where}`).all(...params) as Record<string, unknown>[]).map((r) => decode<R>(spec, r));
  }

  private one<R>(spec: TableSpec, where: string, params: SqlValue[] = []): R | null {
    const r = this.stmt(`SELECT * FROM ${spec.name} ${where} LIMIT 1`).get(...params) as Record<string, unknown> | undefined;
    return r ? decode<R>(spec, r) : null;
  }

  private insertRow(spec: TableSpec, row: object) {
    const keys = Object.keys(spec.cols);
    const sql = `INSERT INTO ${spec.name} (${keys.map(snake).join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`;
    this.stmt(sql).run(...keys.map((k) => encode(spec.cols[k]!, (row as Record<string, unknown>)[k])));
  }

  private updateRow(spec: TableSpec, id: string, patch: object) {
    const keys = Object.keys(patch).filter((k) => k in spec.cols && k !== spec.pk);
    if (!keys.length) return;
    const sql = `UPDATE ${spec.name} SET ${keys.map((k) => `${snake(k)} = ?`).join(', ')} WHERE ${snake(spec.pk)} = ?`;
    this.stmt(sql).run(...keys.map((k) => encode(spec.cols[k]!, (patch as Record<string, unknown>)[k])), id);
  }

  private makeRepos(): Repos {
    const s = this;
    const byId = <R>(spec: TableSpec) => async (id: string) => s.one<R>(spec, `WHERE ${snake(spec.pk)} = ?`, [id]);
    return {
      meta: {
        async get(key) {
          const r = s.stmt('SELECT value FROM meta WHERE key = ?').get(key) as { value: string } | undefined;
          return r?.value ?? null;
        },
        async set(key, value) {
          s.stmt('INSERT INTO meta (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, value);
        },
      },
      users: {
        insert: async (row) => s.insertRow(T.users, row),
        get: byId(T.users),
        byAppleSub: async (sub) => s.one(T.users, 'WHERE apple_sub = ?', [sub]),
        byGoogleSub: async (sub) => s.one(T.users, 'WHERE google_sub = ?', [sub]),
        byEmail: async (email) => s.one(T.users, 'WHERE email = ?', [email]),
        update: async (id, patch) => s.updateRow(T.users, id, patch),
        async moveContent(from, to) {
          const clips = s.stmt("SELECT COUNT(*) AS n FROM renders WHERE user_id = ? AND status = 'ready' AND deleted_at IS NULL").get(from) as { n: number };
          const images = s.stmt("SELECT COUNT(*) AS n FROM assets WHERE user_id = ? AND kind IN ('image', 'poster') AND deleted_at IS NULL").get(from) as { n: number };
          for (const table of ['ideas', 'previews', 'renders', 'assets', 'miss_claims', 'devices', 'feedback', 'reports']) {
            s.stmt(`UPDATE ${table} SET user_id = ? WHERE user_id = ?`).run(to, from);
          }
          s.stmt('INSERT OR IGNORE INTO consents (user_id, kind, version, accepted_at) SELECT ?, kind, version, accepted_at FROM consents WHERE user_id = ?').run(to, from);
          return { clips: Number(clips.n), images: Number(images.n) };
        },
      },
      devices: {
        get: byId(T.devices),
        async upsert(row) {
          s.stmt(
            `INSERT INTO devices (id, user_id, device_check_hash, expo_push_token, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)
             ON CONFLICT(id) DO UPDATE SET user_id = excluded.user_id, device_check_hash = COALESCE(excluded.device_check_hash, devices.device_check_hash),
             expo_push_token = COALESCE(excluded.expo_push_token, devices.expo_push_token), updated_at = excluded.updated_at`,
          ).run(row.id, row.userId, row.deviceCheckHash, row.expoPushToken, row.createdAt, row.updatedAt);
        },
        forUser: async (userId) => s.all(T.devices, 'WHERE user_id = ? ORDER BY updated_at DESC', [userId]),
        async claimFreeDay(deviceId, day, userId) {
          s.stmt('INSERT OR IGNORE INTO free_claims (device_id, day, user_id) VALUES (?, ?, ?)').run(deviceId, day, userId);
          const r = s.stmt('SELECT user_id FROM free_claims WHERE device_id = ? AND day = ?').get(deviceId, day) as { user_id: string };
          return r.user_id;
        },
      },
      ledger: {
        insert: async (row) => s.insertRow(T.ledger, row),
        byIdem: async (key) => s.one<LedgerRow>(T.ledger, 'WHERE idem_key = ?', [key]),
        live: async (userId, now) => s.all<LedgerRow>(T.ledger, 'WHERE user_id = ? AND (expires_at IS NULL OR expires_at > ?) ORDER BY at, id', [userId, now]),
        unswept: async (userId, now) =>
          s.all<LedgerRow>(
            T.ledger,
            `WHERE user_id = ? AND lot_id IN (
               SELECT lot_id FROM ledger WHERE user_id = ? AND expires_at IS NOT NULL AND expires_at <= ?
               GROUP BY lot_id HAVING SUM(seconds) != 0 OR SUM(previews) != 0)
             ORDER BY at, id`,
            [userId, userId, now],
          ),
        byRef: async (userId, refType, refId) => s.all<LedgerRow>(T.ledger, 'WHERE user_id = ? AND ref_type = ? AND ref_id = ? ORDER BY at, id', [userId, refType, refId]),
        bySources: async (ids) => (ids.length ? s.all<LedgerRow>(T.ledger, `WHERE source_entry_id IN (${ids.map(() => '?').join(',')})`, ids) : []),
        all: async (userId) => s.all<LedgerRow>(T.ledger, 'WHERE user_id = ? ORDER BY at, id', [userId]),
        page: async ({ userId, before, limit }) =>
          before
            ? s.all<LedgerRow>(T.ledger, 'WHERE user_id = ? AND (at < ? OR (at = ? AND id < ?)) ORDER BY at DESC, id DESC LIMIT ?', [userId, before.at, before.at, before.id, limit])
            : s.all<LedgerRow>(T.ledger, 'WHERE user_id = ? ORDER BY at DESC, id DESC LIMIT ?', [userId, limit]),
        async reassign(fromUser, toUser, ids) {
          for (const id of ids) s.stmt('UPDATE ledger SET user_id = ? WHERE id = ? AND user_id = ?').run(toUser, id, fromUser);
        },
      },
      quotes: { insert: async (row) => s.insertRow(T.quotes, row), get: byId(T.quotes), update: async (id, patch) => s.updateRow(T.quotes, id, patch) },
      ideas: {
        insert: async (row) => s.insertRow(T.ideas, row),
        get: byId(T.ideas),
        update: async (id, patch) => s.updateRow(T.ideas, id, patch),
        forUser: async (userId) => s.all(T.ideas, 'WHERE user_id = ? ORDER BY created_at DESC', [userId]),
      },
      previews: {
        insert: async (row) => s.insertRow(T.previews, row),
        get: byId(T.previews),
        update: async (id, patch) => s.updateRow(T.previews, id, patch),
        forIdea: async (ideaId) => s.all(T.previews, 'WHERE idea_id = ? ORDER BY idx, version', [ideaId]),
      },
      renders: {
        insert: async (row) => s.insertRow(T.renders, row),
        get: byId(T.renders),
        update: async (id, patch) => s.updateRow(T.renders, id, patch),
        byProviderJob: async (jobId) => s.one(T.renders, 'WHERE provider_job_id = ?', [jobId]),
        forUser: async (userId) => s.all(T.renders, 'WHERE user_id = ? ORDER BY created_at DESC', [userId]),
        forIdea: async (ideaId) => s.all(T.renders, 'WHERE idea_id = ? ORDER BY created_at DESC', [ideaId]),
        active: async () => s.all(T.renders, "WHERE status IN ('queued', 'generating', 'finalizing') ORDER BY created_at"),
        retryOf: async (id) => s.one(T.renders, 'WHERE retry_of = ?', [id]),
      },
      assets: {
        insert: async (row) => s.insertRow(T.assets, row),
        get: byId(T.assets),
        update: async (id, patch) => s.updateRow(T.assets, id, patch),
        forUser: async (userId) => s.all(T.assets, 'WHERE user_id = ? ORDER BY created_at DESC', [userId]),
      },
      missClaims: {
        insert: async (row) => s.insertRow(T.missClaims, row),
        forUserSince: async (userId, since) => s.all(T.missClaims, 'WHERE user_id = ? AND created_at >= ? ORDER BY created_at', [userId, since]),
      },
      consents: {
        async insert(userId, kind, version, at) {
          s.stmt('INSERT OR IGNORE INTO consents (user_id, kind, version, accepted_at) VALUES (?, ?, ?, ?)').run(userId, kind, version, at);
        },
      },
      reports: { insert: async (row) => s.insertRow(T.reports, row) },
      feedback: { insert: async (row) => s.insertRow(T.feedback, row) },
      support: { insert: async (row) => s.insertRow(T.support, row) },
      webhooks: {
        async markSeen(id, source, type, at) {
          const r = s.stmt('INSERT OR IGNORE INTO webhook_events (id, source, type, received_at) VALUES (?, ?, ?, ?)').run(id, source, type, at);
          return Number(r.changes) === 1;
        },
      },
      emailCodes: {
        async put(row) {
          s.stmt('INSERT OR REPLACE INTO email_codes (email, code_hash, expires_at, attempts, created_at) VALUES (?, ?, ?, ?, ?)').run(row.email, row.codeHash, row.expiresAt, row.attempts, row.createdAt);
        },
        get: byId(T.emailCodes),
        async delete(email) {
          s.stmt('DELETE FROM email_codes WHERE email = ?').run(email);
        },
      },
      providerCalls: {
        insert: async (row) => s.insertRow(T.providerCalls, row),
        update: async (id, patch) => s.updateRow(T.providerCalls, id, patch),
        async sumForDay(day) {
          const r = s.stmt('SELECT COALESCE(SUM(cost_usd), 0) AS total FROM provider_calls WHERE day = ?').get(day) as { total: number };
          return r.total;
        },
      },
      declines: {
        async add(userId, at) {
          s.stmt('INSERT INTO declines (user_id, at) VALUES (?, ?)').run(userId, at);
        },
        async countSince(userId, since) {
          const r = s.stmt('SELECT COUNT(*) AS n FROM declines WHERE user_id = ? AND at >= ?').get(userId, since) as { n: number };
          return r.n;
        },
      },
    };
  }
}

function encode(type: Col, v: unknown): SqlValue {
  if (v === undefined || v === null) return null;
  switch (type) {
    case 'bool':
      return v ? 1 : 0;
    case 'json':
      return JSON.stringify(v);
    case 'int':
      return Math.trunc(Number(v));
    case 'real':
      return Number(v);
    default:
      return String(v);
  }
}

function decode<R>(spec: TableSpec, row: Record<string, unknown>): R {
  const out: Record<string, unknown> = {};
  for (const [k, t] of Object.entries(spec.cols)) {
    const v = row[snake(k)];
    if (v === null || v === undefined) {
      out[k] = t === 'bool' ? false : t === 'json' ? (k === 'meta' ? {} : []) : null;
      continue;
    }
    out[k] = t === 'bool' ? v === 1 || v === 1n : t === 'json' ? JSON.parse(String(v)) : t === 'int' || t === 'real' ? Number(v) : v;
  }
  return out as R;
}
