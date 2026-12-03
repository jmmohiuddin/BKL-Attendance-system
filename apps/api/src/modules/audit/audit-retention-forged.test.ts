import { beforeAll, describe, expect, it } from 'vitest';
import type { FastifyBaseLogger } from 'fastify';
import { writeAudit } from '../../core/audit/writer.ts';
import { SYSTEM_SCOPE, withTransaction } from '../../core/db/tx.ts';
import { localDate } from '../../core/time/index.ts';
import { useTestDatabase } from '../../core/testing/app.ts';
import { runDailyDigest } from './digest.ts';
import { verifySnapshot } from './service.ts';

/**
 * Retention evidence is not a blanket excuse (NFR-050, SEC-029, FR-103, NFR-109): the audit retention
 * purge only removes rows older than its cutoff, so a stored digest of a day that began after the
 * recorded cutoff can never be "retained out". A prefix deleted past that point is still a mismatch,
 * even when a `retention.purged` row claims a purge.
 */

const silent = {
  info: () => undefined,
  error: () => undefined,
  warn: () => undefined,
  debug: () => undefined,
  child: () => silent,
} as unknown as FastifyBaseLogger;

describe('audit verification against an over-reaching purge', () => {
  const ctx = useTestDatabase();
  let digestSeq: number;
  let digestHash: string;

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

  beforeAll(async () => {
    await audit(5);
    const digest = await runDailyDigest(ctx.appDb, silent, localDate(new Date()));
    expect(digest.verification.ok).toBe(true);
    expect(digest.row_count).toBeGreaterThan(0);
    digestSeq = digest.last_seq;
    digestHash = digest.last_hash;
    await audit(3);
  });

  it('TC-AUD-003 NFR-050 SEC-029 a digest of a day after the recorded cutoff is still compared after its rows were deleted', async () => {
    // Owner-level deletion of today's rows, "explained" by a retention entry whose cutoff (3 years
    // ago) could never have removed them.
    await withTransaction(ctx.ownerDb, SYSTEM_SCOPE, async (tx) => {
      await tx.query(`SELECT set_config('bkl.retention_purge', 'on', true)`);
      await tx.query('DELETE FROM audit_event WHERE seq <= $1', [digestSeq]);
      await writeAudit(tx, {
        actorType: 'system',
        actorId: null,
        action: 'retention.purged',
        objectType: 'retention_run',
        after: {
          policy: 'audit_events',
          cutoff: new Date(Date.now() - 3 * 365 * 86_400_000).toISOString(),
          rows_affected: digestSeq,
          mode: 'purge',
        },
      });
    });
    const v = await verifySnapshot(ctx.appDb, SYSTEM_SCOPE);
    // The chain itself is intact from its first kept row, and the evidence row exists ...
    expect(v.broken_at_seq).toBeNull();
    expect(v.first_seq).toBe(digestSeq + 1);
    // ... but the stored digest of today cannot have left through retention.
    expect(v.ok).toBe(false);
    expect(v.problem).toBe('stored digest does not match the chain');
    expect(v.digests_checked).toBe(1);
    expect(v.digest_mismatches).toEqual([
      expect.objectContaining({
        source: 'stored_digest',
        seq: digestSeq,
        expected_hash: digestHash,
        actual_hash: null,
      }),
    ]);
  });
});
