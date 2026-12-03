import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadMigrationFiles, migrate, MIGRATIONS_DIR } from '../db/migrate.ts';
import { Db, quoteIdent } from '../db/pool.ts';
import { scopeFor, SYSTEM_SCOPE, withTransaction } from '../db/tx.ts';
import { testServerUrl, urlForDatabase, withAdminClient, WORKER_PREFIX } from '../testing/db.ts';
import { auditHash, GENESIS_HASH, verifyAuditChain, writeAudit } from './writer.ts';

/**
 * Upgrade of a database whose audit log was written with the single global chain (before migration
 * 0160): it stays in 'global' mode (older and newer releases append the same version-1 rows, OPS-003)
 * until `audit-chains enable`; after that the global chain continues from the old head, new center
 * chains start at genesis, an older release is refused, and verification covers old and new rows
 * together (FR-102, FR-103, DATA-009, SEC-029; finding F-3).
 */

const CHAINS_MIGRATION = '0160';
const CLI = fileURLToPath(new URL('../../cli/audit-chains.ts', import.meta.url));

describe('migration 0160: chain modes on a database with a version-1 chain', () => {
  const name = `${WORKER_PREFIX}mig_${process.pid}_${randomBytes(4).toString('hex')}`;
  const url = urlForDatabase(testServerUrl(), name);
  let partialDir: string;
  let owner: Db;
  let app: Db;
  let center: string;
  const legacyRows = 5;

  beforeAll(async () => {
    await withAdminClient((c) => c.query(`CREATE DATABASE ${quoteIdent(name)}`));
    // Every migration before 0160.
    partialDir = await mkdtemp(join(tmpdir(), 'bkl-mig-'));
    for (const f of await loadMigrationFiles()) {
      if (f.version < CHAINS_MIGRATION) {
        await cp(join(MIGRATIONS_DIR, f.file), join(partialDir, f.file));
      }
    }
    await migrate({ connectionString: url, dir: partialDir });
    owner = new Db({ connectionString: url, appRole: null, max: 2 });
    app = new Db({ connectionString: url, appRole: 'bkl_app', max: 4 });
    const { rows } = await owner.query<{ center_id: string }>(
      `INSERT INTO center (center_code, name, time_zone, status)
       VALUES ('MIGC1', 'Migration center', 'Asia/Dhaka', 'active') RETURNING center_id`,
    );
    center = rows[0]!.center_id;
    // Version-1 rows exactly as the old writer appended them (one chain, position = seq, center rows
    // included), checked by the old trigger.
    let prev: Buffer = GENESIS_HASH;
    for (let seq = 1; seq <= legacyRows; seq++) {
      prev = await legacyInsert(owner, seq, prev, seq % 2 ? center : null);
    }
    await migrate({ connectionString: url });
  });

  afterAll(async () => {
    await app?.close();
    await owner?.close();
    await withAdminClient((c) =>
      c.query(`DROP DATABASE IF EXISTS ${quoteIdent(name)} WITH (FORCE)`),
    );
    if (partialDir) await rm(partialDir, { recursive: true, force: true });
  });

  const verify = () =>
    withTransaction(app, SYSTEM_SCOPE, (tx) => verifyAuditChain(tx, { batchSize: 2 }), {
      readOnly: true,
    });

  const legacyInsert = (db: Db, seq: number, prev: Buffer, centerId: string | null) => {
    // A version-1 row exactly as a release older than 0160 appends it (no chain_seq).
    const fields = {
      audit_id: `00000000-0000-7000-8000-${String(seq).padStart(12, '0')}`,
      seq,
      actor_type: 'system' as const,
      actor_id: null,
      action: 'legacy.event',
      object_type: 'test',
      object_id: null,
      object_ref: `legacy-${seq}`,
      center_id: centerId,
      before_summary: null,
      after_summary: { seq },
      reason: null,
      occurred_at: new Date(Date.UTC(2026, 0, 1, 0, 0, seq)),
      ip_or_device: null,
      request_id: null,
    };
    const hash = auditHash(prev, fields);
    return db
      .query(
        `INSERT INTO audit_event (audit_id, seq, actor_type, action, object_type, object_ref, center_id,
                                  after_summary, occurred_at, prev_hash, hash)
         VALUES ($1, $2, 'system', 'legacy.event', 'test', $3, $4, $5, $6, $7, $8)`,
        [
          fields.audit_id,
          seq,
          fields.object_ref,
          centerId,
          JSON.stringify(fields.after_summary),
          fields.occurred_at,
          prev,
          hash,
        ],
      )
      .then(() => hash);
  };
  const head = async () =>
    (
      await owner.query<{ last_seq: string; last_hash: Buffer; chain_mode: string }>(
        'SELECT last_seq, last_hash, chain_mode FROM audit_chain_head WHERE id = 1',
      )
    ).rows[0]!;
  const runCli = (args: string[]) => {
    const r = spawnSync(process.execPath, [CLI, ...args], {
      encoding: 'utf8',
      timeout: 60_000,
      env: { PATH: process.env.PATH ?? '', DATABASE_MIGRATION_URL: url },
    });
    return { code: r.status, stdout: r.stdout, stderr: r.stderr };
  };

  it('FR-103 DATA-009 version-1 rows still verify after the migration, unchanged; mode stays global', async () => {
    const r = await verify();
    expect(r.ok, r.problem ?? '').toBe(true);
    expect(r).toMatchObject({ checked: legacyRows, firstSeq: 1, lastSeq: legacyRows });
    const { rows } = await owner.query<{ n: number }>(
      'SELECT count(*)::int AS n FROM audit_event WHERE chain_seq IS NULL',
    );
    expect(rows[0]!.n).toBe(legacyRows);
    expect((await head()).chain_mode).toBe('global');
  });

  it('OPS-003 in global mode this release and an older release append to the same chain', async () => {
    const g = await withTransaction(app, SYSTEM_SCOPE, (tx) =>
      writeAudit(tx, {
        actorType: 'system',
        actorId: null,
        action: 'new.global',
        objectType: 'test',
      }),
    );
    const c = await withTransaction(app, scopeFor([center], 'test'), (tx) =>
      writeAudit(tx, {
        actorType: 'system',
        actorId: null,
        action: 'new.center',
        objectType: 'test',
        centerId: center,
      }),
    );
    expect(g.seq).toBe(legacyRows + 1);
    expect(c.seq).toBe(legacyRows + 2);
    // The previous release's writer (version-1 row, position = seq), as during a rolling release.
    await legacyInsert(owner, legacyRows + 3, (await head()).last_hash, center);
    const { rows } = await owner.query<{ n: number }>(
      'SELECT count(*)::int AS n FROM audit_event WHERE chain_seq IS NOT NULL',
    );
    expect(rows[0]!.n).toBe(0);
    const r = await verify();
    expect(r.ok, r.problem ?? '').toBe(true);
    expect(r).toMatchObject({ checked: legacyRows + 3, lastSeq: legacyRows + 3 });
    expect(r.chains).toHaveLength(1);
  });

  it('FR-103 audit-chains enable switches once (audited); the global chain continues, a center chain starts at genesis', async () => {
    const before = runCli(['status', '--json']);
    expect(before.code, before.stderr).toBe(0);
    expect(JSON.parse(before.stdout)).toMatchObject({ mode: 'global', globalHeadPosition: 8 });
    const oldHead = await head();

    const enabled = runCli(['enable', '--json']);
    expect(enabled.code, enabled.stderr).toBe(0);
    expect(JSON.parse(enabled.stdout)).toMatchObject({
      previousMode: 'global',
      status: { mode: 'per_center' },
    });
    const again = runCli(['enable', '--json']);
    expect(again.code, again.stderr).toBe(0);
    expect(JSON.parse(again.stdout)).toMatchObject({ previousMode: 'per_center' });
    expect(again.stderr).toContain('nothing changed');

    const switched = await owner.query<{
      seq: number;
      chain_seq: number;
      center_id: string | null;
      prev_hash: Buffer;
      after_summary: unknown;
    }>(
      `SELECT seq, chain_seq, center_id, prev_hash, after_summary FROM audit_event
        WHERE action = 'audit.chain_mode_changed'`,
    );
    expect(switched.rows).toHaveLength(1);
    expect(switched.rows[0]).toMatchObject({ seq: 9, chain_seq: 9, center_id: null });
    expect(switched.rows[0]!.prev_hash.equals(oldHead.last_hash)).toBe(true);

    const c = await withTransaction(app, scopeFor([center], 'test'), (tx) =>
      writeAudit(tx, {
        actorType: 'system',
        actorId: null,
        action: 'new.center',
        objectType: 'test',
        centerId: center,
      }),
    );
    expect(c.seq).toBe(10);
    const { rows } = await owner.query<{ chain_seq: number; prev_hash: Buffer }>(
      'SELECT chain_seq, prev_hash FROM audit_event WHERE seq = 10',
    );
    expect(rows[0]!.chain_seq).toBe(1);
    expect(rows[0]!.prev_hash.equals(GENESIS_HASH)).toBe(true);

    const r = await verify();
    expect(r.ok, r.problem ?? '').toBe(true);
    expect(r.checked).toBe(10);
    expect(r.chains.find((x) => x.centerId === null)).toMatchObject({
      rows: 9,
      firstPosition: 1,
      lastPosition: 9,
    });
    expect(r.chains.find((x) => x.centerId === center)).toMatchObject({ rows: 1, lastPosition: 1 });
  });

  it('OPS-003 after the switch an older release cannot append (no forked chain)', async () => {
    const h = await head();
    await expect(legacyInsert(owner, Number(h.last_seq) + 100, h.last_hash, null)).rejects.toThrow(
      /chain_seq is required/,
    );
    const r = await verify();
    expect(r.ok, r.problem ?? '').toBe(true);
  });

  it('SEC-029 tampering with a version-1 row is still detected after the migration', async () => {
    const client = await owner.connect();
    try {
      await client.query('BEGIN');
      await client.query('SET LOCAL session_replication_role = replica');
      await client.query(`UPDATE audit_event SET after_summary = '{"seq": 99}' WHERE seq = 2`);
      await client.query('COMMIT');
    } finally {
      client.release();
    }
    const r = await verify();
    expect(r.ok).toBe(false);
    expect(r.brokenAtSeq).toBe(2);
    expect(r.brokenChainCenterId).toBeNull();
  });
});
