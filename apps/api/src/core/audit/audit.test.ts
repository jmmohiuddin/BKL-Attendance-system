import { describe, expect, it } from 'vitest';
import { useTestDatabase } from '../testing/app.ts';
import { createCenter } from '../testing/factories.ts';
import { scopeFor, SYSTEM_SCOPE, withTransaction } from '../db/tx.ts';
import { verifyAuditChain, writeAudit } from './writer.ts';
import type { Db } from '../db/pool.ts';

/**
 * Hash-chained audit log (FR-102, FR-103, DATA-009, SEC-029): tampering is detected. Since migration
 * 0160 every center has its own chain and rows without a center extend the global chain (F-3,
 * NFR-003/NFR-004: appends of different centers no longer serialise).
 */

async function append(db: Db, n: number, centerId: string | null = null): Promise<void> {
  for (let i = 0; i < n; i++) {
    await withTransaction(db, SYSTEM_SCOPE, (tx) =>
      writeAudit(tx, {
        actorType: 'system',
        actorId: null,
        action: 'test.event',
        objectType: 'test',
        objectRef: `item-${i}`,
        centerId,
        after: { i, nested: { b: 2, a: [1, 'x', null] } },
        reason: i % 2 ? 'odd' : null,
      }),
    );
  }
}

/** Superuser edit bypassing the append-only triggers (simulates a database-level attacker). */
async function tamper(db: Db, sql: string, params: unknown[] = []): Promise<void> {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SET LOCAL session_replication_role = replica`);
    await client.query(sql, params);
    await client.query('COMMIT');
  } finally {
    client.release();
  }
}

const verify = (db: Db, fromSeq?: number) =>
  withTransaction(
    db,
    SYSTEM_SCOPE,
    (tx) => verifyAuditChain(tx, { batchSize: 3, ...(fromSeq ? { fromSeq } : {}) }),
    { readOnly: true },
  );

describe('audit hash chain (global chain)', () => {
  const ctx = useTestDatabase();

  it('FR-103 appends linked entries and verifies an intact chain', async () => {
    await append(ctx.appDb, 8);
    const r = await verify(ctx.appDb);
    expect(r).toMatchObject({ ok: true, checked: 8, firstSeq: 1, lastSeq: 8, brokenAtSeq: null });
    expect(r.chains).toEqual([
      expect.objectContaining({ centerId: null, rows: 8, firstPosition: 1, lastPosition: 8 }),
    ]);
  });

  it('FR-103 serialises concurrent appends to one chain without forking it', async () => {
    await Promise.all([append(ctx.appDb, 5), append(ctx.appDb, 5), append(ctx.appDb, 5)]);
    const r = await verify(ctx.appDb);
    expect(r.ok, r.problem ?? '').toBe(true);
    expect(r.checked).toBe(23);
  });

  it('SEC-029 rejects a row inserted without the writer (wrong prev_hash, or no chain position)', async () => {
    await expect(
      withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) =>
        tx.query(
          `INSERT INTO audit_event (seq, chain_seq, actor_type, action, object_type, occurred_at, prev_hash, hash)
           VALUES (1000, (SELECT last_seq + 1 FROM audit_chain_head), 'system', 'forged', 'test', now(), $1, $2)`,
          [Buffer.alloc(32, 1), Buffer.alloc(32, 2)],
        ),
      ),
    ).rejects.toBeTruthy();
    // The version-1 form (no chain_seq) is refused after migration 0160, even with the right head.
    await expect(
      withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) =>
        tx.query(
          `INSERT INTO audit_event (seq, actor_type, action, object_type, occurred_at, prev_hash, hash)
           SELECT last_seq + 1, 'system', 'forged', 'test', now(), last_hash, $1 FROM audit_chain_head`,
          [Buffer.alloc(32, 3)],
        ),
      ),
    ).rejects.toThrow(/chain_seq is required/);
    // bkl_app cannot move a chain head or burn global seq numbers by itself.
    await expect(
      ctx.appDb.query('UPDATE audit_chain_head SET last_seq = last_seq + 1'),
    ).rejects.toThrow();
    await expect(ctx.appDb.query(`SELECT nextval('audit_event_seq')`)).rejects.toThrow();
    expect((await verify(ctx.appDb)).ok).toBe(true);
  });

  it('SEC-029 detects a modified summary', async () => {
    await tamper(
      ctx.ownerDb,
      `UPDATE audit_event SET after_summary = '{"i": 999}'::jsonb WHERE seq = 5`,
    );
    const r = await verify(ctx.appDb);
    expect(r.ok).toBe(false);
    expect(r.brokenAtSeq).toBe(5);
    expect(r.brokenChainCenterId).toBeNull();
    expect(r.problem).toMatch(/hash/);
  });

  it('SEC-029 detects a deleted row (position gap)', async () => {
    // Verify from after the row modified above, then remove another row.
    await tamper(ctx.ownerDb, `DELETE FROM audit_event WHERE seq = 12`);
    const r = await verify(ctx.appDb, 6);
    expect(r.ok).toBe(false);
    expect(r.brokenAtSeq).toBe(13);
    expect(r.problem).toMatch(/gap: expected position 12, found 13/);
  });

  it('SEC-029 detects a truncated tail (head mismatch)', async () => {
    await tamper(
      ctx.ownerDb,
      `DELETE FROM audit_event WHERE seq = (SELECT max(seq) FROM audit_event)`,
    );
    const r = await verify(ctx.appDb, 13);
    expect(r.ok).toBe(false);
    expect(r.problem).toMatch(/head does not match/);
  });
});

describe('per-center audit chains (migration 0160; F-3, NFR-003, NFR-004)', () => {
  const ctx = useTestDatabase();
  let a: string;
  let b: string;

  it('FR-102 FR-103 keeps one gapless chain per center plus the global chain; seq stays globally unique', async () => {
    a = (await createCenter(ctx.ownerDb)).centerId;
    b = (await createCenter(ctx.ownerDb)).centerId;
    await append(ctx.appDb, 3, a);
    await append(ctx.appDb, 2, null);
    await append(ctx.appDb, 4, b);
    await append(ctx.appDb, 2, a);
    const { rows } = await ctx.ownerDb.query<{
      seq: number;
      chain_seq: number;
      center_id: string | null;
    }>('SELECT seq, chain_seq, center_id FROM audit_event ORDER BY seq');
    expect(rows.map((r) => r.seq)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    const positions = (c: string | null) =>
      rows.filter((r) => r.center_id === c).map((r) => r.chain_seq);
    expect(positions(a)).toEqual([1, 2, 3, 4, 5]);
    expect(positions(b)).toEqual([1, 2, 3, 4]);
    expect(positions(null)).toEqual([1, 2]);
    const r = await verify(ctx.appDb);
    expect(r.ok, r.problem ?? '').toBe(true);
    expect(r.checked).toBe(11);
    expect(r.chains.map((c) => [c.centerId, c.rows]).sort()).toEqual(
      [
        [null, 2],
        [a, 5],
        [b, 4],
      ].sort(),
    );
    // Each center's first row links to the genesis hash.
    const first = await ctx.ownerDb.query<{ prev_hash: Buffer }>(
      'SELECT prev_hash FROM audit_event WHERE center_id = $1 AND chain_seq = 1',
      [b],
    );
    expect(first.rows[0]!.prev_hash.equals(Buffer.alloc(32))).toBe(true);
  });

  it('NFR-003 NFR-004 an open append of one center does not block another center, but does block its own chain', async () => {
    const holder = await ctx.appDb.connect();
    try {
      await holder.query('BEGIN');
      await holder.query(`SELECT set_config('app.all_centers', 'on', true)`);
      await holder.query('SELECT * FROM bkl_audit_chain_reserve($1::uuid)', [a]);
      // Center B (and the global chain) append and commit while A's head is held.
      const other = withTransaction(ctx.appDb, scopeFor([b], 'test'), async (tx) => {
        await tx.query(`SET LOCAL lock_timeout = '2s'`);
        return writeAudit(tx, {
          actorType: 'system',
          actorId: null,
          action: 'test.parallel',
          objectType: 'test',
          centerId: b,
        });
      });
      await expect(other).resolves.toMatchObject({ seq: expect.any(Number) });
      // Center A waits for the holder (lock timeout instead of an unbounded wait).
      await expect(
        withTransaction(
          ctx.appDb,
          scopeFor([a], 'test'),
          async (tx) => {
            await tx.query(`SET LOCAL lock_timeout = '200ms'`);
            return writeAudit(tx, {
              actorType: 'system',
              actorId: null,
              action: 'test.blocked',
              objectType: 'test',
              centerId: a,
            });
          },
          { retries: 0 },
        ),
      ).rejects.toMatchObject({ code: '55P03' });
    } finally {
      await holder.query('ROLLBACK');
      holder.release();
    }
    const r = await verify(ctx.appDb);
    expect(r.ok, r.problem ?? '').toBe(true);
  });

  it('FR-103 concurrent appends across centers and the global chain never fork a chain', async () => {
    await Promise.all([
      append(ctx.appDb, 6, a),
      append(ctx.appDb, 6, a),
      append(ctx.appDb, 6, b),
      append(ctx.appDb, 6, null),
      append(ctx.appDb, 6, b),
    ]);
    const r = await verify(ctx.appDb);
    expect(r.ok, r.problem ?? '').toBe(true);
    expect(r.checked).toBe(12 + 30);
  });

  it('FR-103 a rolled-back append leaves a seq gap but no chain gap', async () => {
    await expect(
      withTransaction(ctx.appDb, SYSTEM_SCOPE, async (tx) => {
        await writeAudit(tx, {
          actorType: 'system',
          actorId: null,
          action: 't',
          objectType: 't',
          centerId: a,
        });
        throw new Error('rollback');
      }),
    ).rejects.toThrow('rollback');
    await append(ctx.appDb, 1, a);
    const r = await verify(ctx.appDb);
    expect(r.ok, r.problem ?? '').toBe(true);
  });

  it('SEC-029 detects a modified row in a center chain and names the chain', async () => {
    const { rows } = await ctx.ownerDb.query<{ seq: number }>(
      'SELECT seq FROM audit_event WHERE center_id = $1 AND chain_seq = 3',
      [b],
    );
    await tamper(ctx.ownerDb, `UPDATE audit_event SET reason = 'edited' WHERE seq = $1`, [
      rows[0]!.seq,
    ]);
    const r = await verify(ctx.appDb);
    expect(r.ok).toBe(false);
    expect(r.brokenAtSeq).toBe(rows[0]!.seq);
    expect(r.brokenChainCenterId).toBe(b);
    expect(r.problem).toMatch(new RegExp(`chain of center ${b}: row content`));
  });
});

describe('per-center audit chains: deleted rows (SEC-029)', () => {
  const ctx = useTestDatabase();

  it('SEC-029 detects a row deleted from the middle of a center chain', async () => {
    const a = (await createCenter(ctx.ownerDb)).centerId;
    await append(ctx.appDb, 4, a);
    await append(ctx.appDb, 2, null);
    expect((await verify(ctx.appDb)).ok).toBe(true);
    await tamper(ctx.ownerDb, 'DELETE FROM audit_event WHERE center_id = $1 AND chain_seq = 2', [
      a,
    ]);
    const r = await verify(ctx.appDb);
    expect(r.ok).toBe(false);
    expect(r.brokenChainCenterId).toBe(a);
    expect(r.problem).toMatch(/gap: expected position 2, found 3/);
  });
});

describe('per-center audit chains: removed tail and head (SEC-029)', () => {
  const ctx = useTestDatabase();

  it('SEC-029 detects a removed chain tail and a removed head row', async () => {
    const c = (await createCenter(ctx.ownerDb)).centerId;
    await append(ctx.appDb, 3, c);
    await append(ctx.appDb, 1, null);
    await tamper(ctx.ownerDb, 'DELETE FROM audit_event WHERE center_id = $1 AND chain_seq = 3', [
      c,
    ]);
    const all = await verify(ctx.appDb);
    expect(all.ok).toBe(false);
    expect(all.brokenChainCenterId).toBe(c);
    expect(all.brokenAtSeq).toBe(3);
    expect(all.problem).toMatch(/head does not match/);
    // Hiding the chain by also deleting its head row leaves rows without a head: refused too.
    await tamper(ctx.ownerDb, 'DELETE FROM audit_center_chain_head WHERE center_id = $1', [c]);
    const headless = await verify(ctx.appDb);
    expect(headless.ok).toBe(false);
    expect(headless.problem).toMatch(/chain head is missing/);
  });
});

describe('per-center audit chains: center isolation of the chain tables (migration 0161)', () => {
  const ctx = useTestDatabase();

  it('SEC-020 NFR-065 a center-scoped transaction sees only its own chain heads and digest heads', async () => {
    const a = (await createCenter(ctx.ownerDb)).centerId;
    const b = (await createCenter(ctx.ownerDb)).centerId;
    await append(ctx.appDb, 2, a);
    await append(ctx.appDb, 1, b);
    await append(ctx.appDb, 1, null);
    await ctx.ownerDb.query(
      `INSERT INTO audit_digest (digest_date, first_seq, last_seq, last_hash, row_count, verified)
       VALUES ('2026-01-01', 1, 1, decode(repeat('11', 32), 'hex'), 1, true)`,
    );
    await ctx.ownerDb.query(
      `INSERT INTO audit_digest_chain (digest_date, center_id, last_seq, chain_seq, last_hash, row_count)
       SELECT '2026-01-01', c, 1, 1, decode(repeat('22', 32), 'hex'), 1
         FROM unnest(ARRAY[$1::uuid, $2::uuid, NULL::uuid]) AS c`,
      [a, b],
    );
    const seen = await withTransaction(
      ctx.appDb,
      scopeFor([a], 'test'),
      async (tx) => ({
        heads: (
          await tx.query<{ center_id: string }>('SELECT center_id FROM audit_center_chain_head')
        ).rows.map((r) => r.center_id),
        digests: (
          await tx.query<{ center_id: string | null }>('SELECT center_id FROM audit_digest_chain')
        ).rows.map((r) => r.center_id),
      }),
      { readOnly: true },
    );
    expect(seen).toEqual({ heads: [a], digests: [a] });
    // All-centers scope (verification, digest job) sees every chain, the global one included.
    const all = await withTransaction(
      ctx.appDb,
      SYSTEM_SCOPE,
      (tx) => tx.query('SELECT center_id FROM audit_digest_chain'),
      { readOnly: true },
    );
    expect(all.rows).toHaveLength(3);
    // A center-scoped caller cannot store a digest head for another center or the global chain.
    for (const other of [b, null]) {
      await expect(
        withTransaction(ctx.appDb, scopeFor([a], 'test'), (tx) =>
          tx.query(
            `INSERT INTO audit_digest_chain (digest_date, center_id, last_seq, chain_seq, last_hash, row_count)
             VALUES ('2026-01-01', $1, 9, 9, decode(repeat('33', 32), 'hex'), 1)`,
            [other],
          ),
        ),
      ).rejects.toMatchObject({ code: '42501' });
    }
    // The appends of center-scoped callers still work (the chain functions run as the owner).
    await withTransaction(ctx.appDb, scopeFor([a], 'test'), (tx) =>
      writeAudit(tx, {
        actorType: 'system',
        actorId: null,
        action: 't',
        objectType: 't',
        centerId: a,
      }),
    );
    expect((await verify(ctx.appDb)).ok).toBe(true);
  });
});

describe('per-center audit chains: one transaction appending to two chains (F-3)', () => {
  const ctx = useTestDatabase();

  it('FR-102 FR-103 opposite lock orders across two chains deadlock at most once and are retried; both commit', async () => {
    const c = (await createCenter(ctx.ownerDb)).centerId;
    const entry = (centerId: string | null) => ({
      actorType: 'system' as const,
      actorId: null,
      action: 'test.two_chains',
      objectType: 'test',
      centerId,
    });
    let attemptsA = 0;
    let attemptsB = 0;
    let readyA!: () => void;
    let readyB!: () => void;
    const aHolds = new Promise<void>((r) => (readyA = r));
    const bHolds = new Promise<void>((r) => (readyB = r));
    const txA = withTransaction(ctx.appDb, SYSTEM_SCOPE, async (tx) => {
      attemptsA++;
      await writeAudit(tx, entry(c));
      if (attemptsA === 1) {
        readyA();
        await bHolds;
      }
      return writeAudit(tx, entry(null));
    });
    const txB = withTransaction(ctx.appDb, SYSTEM_SCOPE, async (tx) => {
      attemptsB++;
      await writeAudit(tx, entry(null));
      if (attemptsB === 1) {
        readyB();
        await aHolds;
      }
      return writeAudit(tx, entry(c));
    });
    await expect(Promise.all([txA, txB])).resolves.toHaveLength(2);
    // Exactly one of them was chosen as the deadlock victim and re-run.
    expect(attemptsA + attemptsB).toBe(3);
    const { rows } = await ctx.ownerDb.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM audit_event WHERE action = 'test.two_chains'`,
    );
    expect(rows[0]!.n).toBe(4);
    const r = await verify(ctx.appDb);
    expect(r.ok, r.problem ?? '').toBe(true);
  });
});
