import type { FastifyBaseLogger } from 'fastify';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { AuditVerification } from '@bkl/contracts';
import { writeAudit } from '../../core/audit/writer.ts';
import { SYSTEM_SCOPE, withTransaction } from '../../core/db/tx.ts';
import { localDate } from '../../core/time/index.ts';
import { useTestApp } from '../../core/testing/app.ts';
import { createCenter, createUser } from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';
import { retentionDeps } from '../privacy/index.ts';
import { runRetention } from '../privacy/retention.ts';
import { runDailyDigest } from './digest.ts';
import { verifySnapshot } from './service.ts';

/**
 * Audit chain verification after the retention purge (NFR-060, NFR-109, FR-103, NFR-050, SEC-029).
 * Digests and anchors whose last_seq lies below the first remaining row are retained out (their rows
 * left by policy), while a prefix that disappeared without the retention path is still reported.
 */

function fakeLog() {
  const log = { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), child: vi.fn() };
  log.child.mockReturnValue(log);
  return log as typeof log & FastifyBaseLogger;
}

describe('audit verification across a retention purge', () => {
  const ctx = useTestApp();
  let hq: TestSession;
  let digestSeq: number;
  let digestHash: string;
  /** A center whose whole chain (migration 0160) is older than the retention period. */
  let oldCenter: string;

  const audit = (n: number) =>
    withTransaction(ctx.appDb, SYSTEM_SCOPE, async (tx) => {
      for (let i = 0; i < n; i++) {
        await writeAudit(tx, {
          actorType: 'system',
          actorId: null,
          action: 'test.retention_fixture',
          objectType: 'test',
          objectRef: `row-${i}`,
          after: { i },
        });
      }
    });

  const setSetting = (key: string, value: unknown) =>
    ctx.ownerDb.query(
      `INSERT INTO configuration (center_id, key, value, effective_from, source, reason)
       VALUES (NULL, $1, $2::jsonb, now() - interval '1 second', 'seed', 'test')`,
      [key, JSON.stringify(value)],
    );

  beforeAll(async () => {
    hq = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'hq_admin' }], mfa: true }),
    );
    await audit(5);
    oldCenter = (await createCenter(ctx.ownerDb)).centerId;
    await withTransaction(ctx.appDb, SYSTEM_SCOPE, async (tx) => {
      for (let i = 0; i < 2; i++) {
        await writeAudit(tx, {
          actorType: 'system',
          actorId: null,
          action: 'test.retention_fixture',
          objectType: 'test',
          centerId: oldCenter,
        });
      }
    });
    // A stored daily digest of today: its last_seq is the head before the purge.
    const digest = await runDailyDigest(ctx.appDb, fakeLog(), localDate(new Date()));
    expect(digest.verification.ok).toBe(true);
    digestSeq = digest.last_seq;
    digestHash = digest.last_hash;
    await audit(3);
  });

  it('TC-NFR-024 NFR-109 FR-103 a digest below the purged prefix is retained out and the chain verifies cleanly', async () => {
    // Audit rows cannot be back-dated (the hash covers occurred_at), so the run is evaluated as if it
    // were 7 years later: every existing row is then past the retention period.
    const later = new Date(Date.now() + 7 * 365 * 86_400_000);
    await setSetting('retention_purge_enabled', true);
    try {
      const results = await runRetention(retentionDeps(ctx.app.services), {
        trigger: 'test',
        now: later,
      });
      const purge = results.find((r) => r.policy === 'audit_events')!;
      expect(purge).toMatchObject({ status: 'succeeded', mode: 'purge' });
      expect(purge.rows_affected).toBeGreaterThan(0);
    } finally {
      await setSetting('retention_purge_enabled', false);
    }
    const first = await ctx.ownerDb.query<{ min: string }>(
      'SELECT min(seq)::text AS min FROM audit_event',
    );
    const firstSeq = Number(first.rows[0]!.min);
    expect(firstSeq).toBeGreaterThan(digestSeq);
    // The stored digest row is still there, its chain row is gone.
    const stored = await ctx.ownerDb.query('SELECT 1 FROM audit_digest WHERE last_seq = $1', [
      digestSeq,
    ]);
    expect(stored.rowCount).toBe(1);

    const v = await verifySnapshot(ctx.appDb, SYSTEM_SCOPE, {
      anchors: [{ seq: digestSeq, hash: digestHash }],
    });
    expect(v.problem).toBeNull();
    expect(v).toMatchObject({ ok: true, first_seq: firstSeq, digest_mismatches: [] });
    // Retained-out digests and anchors are not counted as checked.
    expect(v.digests_checked).toBe(0);
    // The center chain lost every row to the purge: only its head remains, explained by the evidence.
    expect(v.chains).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ center_id: oldCenter, rows: 0, prefix_removed: true }),
      ]),
    );

    // The HTTP route and the daily digest job agree (no chain alert).
    const r = await hq.request({
      method: 'POST',
      url: '/api/v1/audit-log/verification',
      payload: {},
    });
    expect(r.statusCode, r.body).toBe(200);
    expect(r.json<AuditVerification>()).toMatchObject({ ok: true, digest_mismatches: [] });
    const log = fakeLog();
    const next = await runDailyDigest(ctx.appDb, log, '2030-01-01');
    expect(next.verification.ok).toBe(true);
    expect(log.error).not.toHaveBeenCalled();
    const alerts = await ctx.ownerDb.query(
      `SELECT 1 FROM audit_event WHERE action = 'audit.chain_alert'`,
    );
    expect(alerts.rowCount).toBe(0);
  });

  it('FR-103 SEC-029 a digest whose row is still kept is compared: a changed value is still a mismatch', async () => {
    const head = await ctx.ownerDb.query<{ max: string }>(
      'SELECT max(seq)::text AS max FROM audit_event',
    );
    const kept = Number(head.rows[0]!.max);
    const v = await verifySnapshot(ctx.appDb, SYSTEM_SCOPE, {
      anchors: [{ seq: kept, hash: 'ab'.repeat(32) }],
    });
    expect(v.ok).toBe(false);
    expect(v.digest_mismatches).toEqual([
      expect.objectContaining({ source: 'anchor', seq: kept, expected_hash: 'ab'.repeat(32) }),
    ]);
  });

  it('TC-AUD-003 NFR-050 a prefix removed outside the retention path is reported as a broken chain', async () => {
    // Remove the retention evidence and one more row through the owner purge switch, as an attacker
    // with owner access would: the remaining chain no longer explains its missing prefix.
    await withTransaction(ctx.ownerDb, SYSTEM_SCOPE, async (tx) => {
      await tx.query(`SELECT set_config('bkl.retention_purge', 'on', true)`);
      await tx.query(
        `DELETE FROM audit_event WHERE seq <= (
           SELECT max(seq) FROM audit_event
            WHERE action = 'retention.purged' AND after_summary ->> 'policy' = 'audit_events')`,
      );
    });
    const v = await verifySnapshot(ctx.appDb, SYSTEM_SCOPE);
    expect(v.ok).toBe(false);
    // Reported at the first remaining row of the global chain.
    const first = await ctx.ownerDb.query<{ min: string }>(
      'SELECT min(seq)::text AS min FROM audit_event WHERE center_id IS NULL',
    );
    expect(v.broken_at_seq).toBe(Number(first.rows[0]!.min));
    expect(v.broken_chain_center_id).toBeNull();
    expect(v.problem).toMatch(/without a recorded audit retention purge/);
  });
});
