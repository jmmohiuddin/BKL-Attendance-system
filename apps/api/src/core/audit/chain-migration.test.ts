import { randomBytes } from 'node:crypto';
import { cp, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadMigrationFiles, migrate, MIGRATIONS_DIR } from '../db/migrate.ts';
import { Db, quoteIdent } from '../db/pool.ts';
import { scopeFor, SYSTEM_SCOPE, withTransaction } from '../db/tx.ts';
import { testServerUrl, urlForDatabase, withAdminClient, WORKER_PREFIX } from '../testing/db.ts';
import { auditHash, GENESIS_HASH, verifyAuditChain, writeAudit } from './writer.ts';

/**
 * Upgrade of a database whose audit log was written with the single global chain (before migration
 * 0160) to per-center chains (F-3): the old rows keep their version-1 hashes and positions, the global
 * chain continues from the old head, new center chains start at genesis, and verification covers old
 * and new rows together (FR-102, FR-103, DATA-009, SEC-029).
 */

const CHAINS_MIGRATION = '0160';

describe('migration 0160: per-center chains on a database with a version-1 chain', () => {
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
      const fields = {
        audit_id: `00000000-0000-7000-8000-00000000000${seq}`,
        seq,
        actor_type: 'system' as const,
        actor_id: null,
        action: 'legacy.event',
        object_type: 'test',
        object_id: null,
        object_ref: `legacy-${seq}`,
        center_id: seq % 2 ? center : null,
        before_summary: null,
        after_summary: { seq },
        reason: null,
        occurred_at: new Date(Date.UTC(2026, 0, 1, 0, 0, seq)),
        ip_or_device: null,
        request_id: null,
      };
      const hash = auditHash(prev, fields);
      await owner.query(
        `INSERT INTO audit_event (audit_id, seq, actor_type, action, object_type, object_ref, center_id,
                                  after_summary, occurred_at, prev_hash, hash)
         VALUES ($1, $2, 'system', 'legacy.event', 'test', $3, $4, $5, $6, $7, $8)`,
        [
          fields.audit_id,
          seq,
          fields.object_ref,
          fields.center_id,
          JSON.stringify(fields.after_summary),
          fields.occurred_at,
          prev,
          hash,
        ],
      );
      prev = hash;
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

  it('FR-103 DATA-009 version-1 rows still verify after the migration, unchanged', async () => {
    const r = await verify();
    expect(r.ok, r.problem ?? '').toBe(true);
    expect(r).toMatchObject({ checked: legacyRows, firstSeq: 1, lastSeq: legacyRows });
    const { rows } = await owner.query<{ n: number }>(
      'SELECT count(*)::int AS n FROM audit_event WHERE chain_seq IS NULL',
    );
    expect(rows[0]!.n).toBe(legacyRows);
  });

  it('FR-103 the global chain continues from the old head; a center chain starts at genesis', async () => {
    const oldHead = await owner.query<{ last_hash: Buffer }>(
      'SELECT last_hash FROM audit_chain_head WHERE id = 1',
    );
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
    const { rows } = await owner.query<{
      seq: number;
      chain_seq: number;
      prev_hash: Buffer;
    }>('SELECT seq, chain_seq, prev_hash FROM audit_event WHERE seq > $1 ORDER BY seq', [
      legacyRows,
    ]);
    expect(rows[0]!.chain_seq).toBe(legacyRows + 1);
    expect(rows[0]!.prev_hash.equals(oldHead.rows[0]!.last_hash)).toBe(true);
    expect(rows[1]!.chain_seq).toBe(1);
    expect(rows[1]!.prev_hash.equals(GENESIS_HASH)).toBe(true);
    const r = await verify();
    expect(r.ok, r.problem ?? '').toBe(true);
    expect(r.checked).toBe(legacyRows + 2);
    const global = r.chains.find((x) => x.centerId === null)!;
    expect(global).toMatchObject({
      rows: legacyRows + 1,
      firstPosition: 1,
      lastPosition: legacyRows + 1,
    });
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
