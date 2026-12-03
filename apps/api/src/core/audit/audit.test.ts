import { describe, expect, it } from 'vitest';
import { useTestDatabase } from '../testing/app.ts';
import { SYSTEM_SCOPE, withTransaction } from '../db/tx.ts';
import { verifyAuditChain, writeAudit } from './writer.ts';
import type { Db } from '../db/pool.ts';

/** Hash-chained audit log (FR-102, FR-103, DATA-009, SEC-029): tampering is detected. */

async function append(db: Db, n: number): Promise<void> {
  for (let i = 0; i < n; i++) {
    await withTransaction(db, SYSTEM_SCOPE, (tx) =>
      writeAudit(tx, {
        actorType: 'system',
        actorId: null,
        action: 'test.event',
        objectType: 'test',
        objectRef: `item-${i}`,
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

const verify = (db: Db) =>
  withTransaction(db, SYSTEM_SCOPE, (tx) => verifyAuditChain(tx, { batchSize: 3 }), {
    readOnly: true,
  });

describe('audit hash chain', () => {
  const ctx = useTestDatabase();

  it('appends linked entries and verifies an intact chain', async () => {
    await append(ctx.appDb, 8);
    const r = await verify(ctx.appDb);
    expect(r).toMatchObject({ ok: true, checked: 8, firstSeq: 1, lastSeq: 8, brokenAtSeq: null });
  });

  it('serialises concurrent appends without forking the chain', async () => {
    await Promise.all([append(ctx.appDb, 5), append(ctx.appDb, 5), append(ctx.appDb, 5)]);
    const r = await verify(ctx.appDb);
    expect(r.ok).toBe(true);
    expect(r.checked).toBe(23);
  });

  it('rejects a row inserted without the writer (wrong prev_hash)', async () => {
    await expect(
      withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) =>
        tx.query(
          `INSERT INTO audit_event (seq, actor_type, action, object_type, occurred_at, prev_hash, hash)
           VALUES ((SELECT last_seq + 1 FROM audit_chain_head), 'system', 'forged', 'test', now(), $1, $2)`,
          [Buffer.alloc(32, 1), Buffer.alloc(32, 2)],
        ),
      ),
    ).rejects.toBeTruthy();
    expect((await verify(ctx.appDb)).ok).toBe(true);
  });

  it('detects a modified summary', async () => {
    await tamper(
      ctx.ownerDb,
      `UPDATE audit_event SET after_summary = '{"i": 999}'::jsonb WHERE seq = 5`,
    );
    const r = await verify(ctx.appDb);
    expect(r.ok).toBe(false);
    expect(r.brokenAtSeq).toBe(5);
    expect(r.problem).toMatch(/hash/);
  });

  it('detects a deleted row (sequence gap)', async () => {
    // Verify from after the row modified above, then remove another row.
    await tamper(ctx.ownerDb, `DELETE FROM audit_event WHERE seq = 12`);
    const r = await withTransaction(
      ctx.appDb,
      SYSTEM_SCOPE,
      (tx) => verifyAuditChain(tx, { fromSeq: 6 }),
      { readOnly: true },
    );
    expect(r.ok).toBe(false);
    expect(r.brokenAtSeq).toBe(12);
    expect(r.problem).toMatch(/gap/);
  });

  it('detects a truncated tail (head mismatch)', async () => {
    await tamper(
      ctx.ownerDb,
      `DELETE FROM audit_event WHERE seq = (SELECT max(seq) FROM audit_event)`,
    );
    const r = await withTransaction(
      ctx.appDb,
      SYSTEM_SCOPE,
      (tx) => verifyAuditChain(tx, { fromSeq: 13 }),
      { readOnly: true },
    );
    expect(r.ok).toBe(false);
  });
});
