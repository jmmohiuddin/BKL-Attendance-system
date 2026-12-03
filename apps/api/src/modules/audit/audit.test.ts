import type { FastifyBaseLogger } from 'fastify';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { AuditDigest, AuditEntry, AuditVerification } from '@bkl/contracts';
import { writeAudit } from '../../core/audit/writer.ts';
import { SYSTEM_SCOPE, withTransaction } from '../../core/db/tx.ts';
import { localDate } from '../../core/time/index.ts';
import { useTestApp } from '../../core/testing/app.ts';
import { createCenter, createUser, type TestUser } from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';
import { runDailyDigest } from './digest.ts';
import { csvCell, maskSummary, verifySnapshot } from './service.ts';

/**
 * WP-C12: audit viewer with role scope and masking, CSV export, hash-chain verification, the daily
 * digest and its mismatch alert (FR-102..FR-104, DATA-009, DATA-012, NFR-050, SEC-015, SEC-029).
 */

type Page = { items: AuditEntry[]; next_cursor: string | null };

function fakeLog() {
  const log = { info: vi.fn(), error: vi.fn(), warn: vi.fn(), debug: vi.fn(), child: vi.fn() };
  log.child.mockReturnValue(log);
  return log as typeof log & FastifyBaseLogger;
}

describe('audit log viewer, export and tamper evidence', () => {
  const ctx = useTestApp();
  let hqUser: TestUser;
  let hq: TestSession;
  let auditor: TestSession;
  let tech: TestSession;
  let centerA: string;
  let centerB: string;
  let leadA: TestSession;
  let leadAUser: TestUser;

  const audit = (entry: Parameters<typeof writeAudit>[1]) =>
    withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) => writeAudit(tx, entry));

  beforeAll(async () => {
    hqUser = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin' }],
      mfa: true,
    });
    hq = await signIn(ctx.app, ctx.ownerDb, hqUser);
    auditor = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'auditor' }], mfa: true }),
    );
    tech = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'technical_admin' }],
        mfa: true,
      }),
    );
    centerA = (await createCenter(ctx.ownerDb)).centerId;
    centerB = (await createCenter(ctx.ownerDb)).centerId;
    leadAUser = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId: centerA }],
      mfa: true,
      displayName: 'Lead A',
    });
    leadA = await signIn(ctx.app, ctx.ownerDb, leadAUser);
    await audit({
      actorType: 'user',
      actorId: leadAUser.userId,
      action: 'correction.created',
      objectType: 'correction',
      objectId: '01a00000-0000-7000-8000-000000000001',
      centerId: centerA,
      after: { type: 'void' },
      reason: 'staff_error',
    });
    await audit({
      actorType: 'user',
      actorId: hqUser.userId,
      action: 'correction.created',
      objectType: 'correction',
      centerId: centerB,
      after: { type: 'void' },
    });
    await audit({
      actorType: 'user',
      actorId: hqUser.userId,
      action: 'credential.issued',
      objectType: 'scan_credential',
      centerId: centerA,
      after: {
        value: 'CARD-0000123',
        value_masked: '•••123',
        token: 'secret-token',
        nested: { password: 'hunter2', note: 'ok' },
      },
    });
  });

  it('TC-UAT-003 FR-104 a Center Lead sees only own-center entries, newest first, with actor names and cursor paging', async () => {
    const r = await leadA.request({ method: 'GET', url: '/api/v1/audit-log?limit=1' });
    expect(r.statusCode, r.body).toBe(200);
    const p1 = r.json<Page>();
    expect(p1.items).toHaveLength(1);
    expect(p1.next_cursor).not.toBeNull();
    const all: AuditEntry[] = [...p1.items];
    let cursor = p1.next_cursor;
    while (cursor) {
      const next = await leadA.request({
        method: 'GET',
        url: `/api/v1/audit-log?limit=1&cursor=${cursor}`,
      });
      const p = next.json<Page>();
      all.push(...p.items);
      cursor = p.next_cursor;
    }
    expect(all.every((e) => e.center_id === centerA)).toBe(true);
    const seqs = all.map((e) => e.seq);
    expect(seqs).toEqual([...seqs].sort((a, b) => b - a));
    const created = all.find((e) => e.action === 'correction.created');
    expect(created).toMatchObject({ actor_name: 'Lead A', reason: 'staff_error' });
    expect(created!.hash).toMatch(/^[0-9a-f]{64}$/);
    const other = await leadA.request({
      method: 'GET',
      url: `/api/v1/audit-log?center_id=${centerB}`,
    });
    expect(other.statusCode).toBe(404);
  });

  it('TC-NFR-016 NFR-050 all-centers roles filter by action prefix, object and actor; HQ-wide rows are theirs only', async () => {
    const prefix = await auditor.request({
      method: 'GET',
      url: '/api/v1/audit-log?action=correction.&limit=200',
    });
    const items = prefix.json<Page>().items;
    expect(items.map((e) => e.center_id).sort()).toEqual([centerA, centerB].sort());
    const signIns = await tech.request({
      method: 'GET',
      url: `/api/v1/audit-log?action=auth.sign_in&actor_id=${hqUser.userId}`,
    });
    expect(signIns.statusCode).toBe(200);
    const rows = signIns.json<Page>().items;
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((e) => e.action === 'auth.sign_in' && e.actor_id === hqUser.userId)).toBe(
      true,
    );
    const leadView = await leadA.request({
      method: 'GET',
      url: '/api/v1/audit-log?action=auth.sign_in',
    });
    expect(leadView.json<Page>().items.every((e) => e.center_id === centerA)).toBe(true);
    const byObject = await hq.request({
      method: 'GET',
      url: '/api/v1/audit-log?object_id=01a00000-0000-7000-8000-000000000001',
    });
    expect(byObject.json<Page>().items).toHaveLength(1);
    const badRange = await hq.request({
      method: 'GET',
      url: '/api/v1/audit-log?from=2026-02-01T00:00:00Z&to=2026-01-01T00:00:00Z',
    });
    expect(badRange.statusCode).toBe(400);
  });

  it('API-017 SEC-030 summaries are masked: codes, secrets and passwords are never shown', async () => {
    const r = await hq.request({
      method: 'GET',
      url: '/api/v1/audit-log?action=credential.issued',
    });
    const [entry] = r.json<Page>().items;
    expect(entry!.after).toEqual({
      value: '•••123',
      value_masked: '•••123',
      token: '[masked]',
      nested: { password: '[masked]', note: 'ok' },
    });
    expect(r.body).not.toContain('CARD-0000123');
    expect(r.body).not.toContain('hunter2');
    expect(maskSummary({ api_key: 'k', list: [{ secret: 's' }] }, 'x')).toEqual({
      api_key: '[masked]',
      list: [{ secret: '[masked]' }],
    });
  });

  it('FR-104 only audit.export holders export, with MFA; the CSV is neutralised and the export is audited', async () => {
    const denied = await leadA.request({ method: 'GET', url: '/api/v1/audit-log/export' });
    expect(denied.statusCode).toBe(403);
    const r = await auditor.request({
      method: 'GET',
      url: `/api/v1/audit-log/export?center_id=${centerA}`,
    });
    expect(r.statusCode, r.body).toBe(200);
    expect(r.headers['content-type']).toContain('text/csv');
    expect(r.headers['content-disposition']).toContain('attachment');
    expect(r.body.startsWith('﻿seq,occurred_at')).toBe(true);
    expect(r.body).toContain('correction.created');
    expect(r.body).not.toContain(centerB);
    expect(csvCell('=HYPERLINK("x")')).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell({ a: 1 })).toBe('"{""a"":1}"');
    const logged = await ctx.ownerDb.query<{ report: string; row_count: number }>(
      `SELECT report, row_count FROM export_log WHERE report = 'audit_log'`,
    );
    expect(logged.rows).toHaveLength(1);
    const exported = await ctx.ownerDb.query(
      `SELECT 1 FROM audit_event WHERE action = 'audit.exported'`,
    );
    expect(exported.rows).toHaveLength(1);
  });

  it('TC-AUD-002 DATA-012 SEC-015 the application role cannot update or delete audit rows', async () => {
    await expect(
      ctx.appDb.query(`UPDATE audit_event SET reason = 'x' WHERE seq = 1`),
    ).rejects.toThrow();
    await expect(ctx.appDb.query('DELETE FROM audit_event WHERE seq = 1')).rejects.toThrow();
  });

  it('TC-AUD-001 NFR-050 FR-103 the chain verifies; verification is audited; a Center Lead cannot run it', async () => {
    const lead = await leadA.request({
      method: 'POST',
      url: '/api/v1/audit-log/verification',
      payload: {},
    });
    expect(lead.statusCode).toBe(403);
    const r = await tech.request({
      method: 'POST',
      url: '/api/v1/audit-log/verification',
      payload: {},
    });
    expect(r.statusCode, r.body).toBe(200);
    const v = r.json<AuditVerification>();
    expect(v).toMatchObject({ ok: true, broken_at_seq: null, digest_mismatches: [] });
    expect(v.checked).toBeGreaterThan(3);
    const head = await ctx.ownerDb.query<{ seq: string; hash: Buffer }>(
      'SELECT seq, hash FROM audit_event ORDER BY seq DESC LIMIT 1',
    );
    const anchor = { seq: Number(head.rows[0]!.seq), hash: head.rows[0]!.hash.toString('hex') };
    const withAnchor = await auditor.request({
      method: 'POST',
      url: '/api/v1/audit-log/verification',
      payload: { anchors: [anchor] },
    });
    expect(withAnchor.json<AuditVerification>()).toMatchObject({ ok: true, digests_checked: 1 });
    const wrong = await auditor.request({
      method: 'POST',
      url: '/api/v1/audit-log/verification',
      payload: { anchors: [{ seq: anchor.seq, hash: '0'.repeat(64) }] },
    });
    expect(wrong.json<AuditVerification>()).toMatchObject({
      ok: false,
      digest_mismatches: [{ source: 'anchor', seq: anchor.seq }],
    });
    const verified = await ctx.ownerDb.query(
      `SELECT 1 FROM audit_event WHERE action = 'audit.verified'`,
    );
    expect(verified.rows.length).toBeGreaterThanOrEqual(3);
  });

  it('TC-AUD-001 NFR-050 verification reads one snapshot: entries committed while it runs never raise a false alert', async () => {
    let written = 0;
    const v = await verifySnapshot(ctx.appDb, SYSTEM_SCOPE, {}, async () => {
      // Busy system: other transactions append to the chain after verification has started.
      for (let i = 0; i < 3; i++) {
        await audit({
          actorType: 'system',
          actorId: null,
          action: 'test.concurrent_write',
          objectType: 'test',
          centerId: centerA,
        });
        written++;
      }
    });
    expect(written).toBe(3);
    expect(v).toMatchObject({ ok: true, broken_at_seq: null, problem: null });
    const head = await ctx.ownerDb.query<{ max: string }>(
      'SELECT max(seq) AS max FROM audit_event',
    );
    // The verified head is the snapshot's; the 3 later rows are verified on the next run.
    expect(Number(head.rows[0]!.max)).toBe(v.last_seq! + 3);
    // They went to center A's own chain (migration 0160), whose head moved by 3 since the snapshot.
    const chainA = v.chains!.find((c) => c.center_id === centerA)!;
    const headA = await ctx.ownerDb.query<{ last_seq: string }>(
      'SELECT last_seq FROM audit_center_chain_head WHERE center_id = $1',
      [centerA],
    );
    expect(Number(headA.rows[0]!.last_seq)).toBe(chainA.last_position! + 3);
    const next = await hq.request({
      method: 'POST',
      url: '/api/v1/audit-log/verification',
      payload: {},
    });
    expect(next.json<AuditVerification>()).toMatchObject({ ok: true });
  });

  it('FR-103 SEC-029 the daily digest stores the head, writes the off-database log line and is idempotent', async () => {
    const date = localDate(new Date());
    const log = fakeLog();
    const first = await runDailyDigest(ctx.appDb, log, date);
    expect(first).toMatchObject({ digest_date: date, created: true });
    expect(first.verification.ok).toBe(true);
    expect(log.info).toHaveBeenCalledWith(
      expect.objectContaining({
        audit_digest: expect.objectContaining({
          last_seq: first.last_seq,
          last_hash: first.last_hash,
        }),
      }),
      'audit daily digest',
    );
    const again = await runDailyDigest(ctx.appDb, fakeLog(), date);
    expect(again.created).toBe(false);
    const list = await hq.request({ method: 'GET', url: '/api/v1/audit-log/digests' });
    expect(list.statusCode, list.body).toBe(200);
    const [digest] = list.json<{ items: AuditDigest[] }>().items;
    expect(digest).toMatchObject({
      digest_date: date,
      last_seq: first.last_seq,
      last_hash: first.last_hash,
      verified: true,
      export_ref: 'app-log:audit_digest',
    });
    // Every chain head is in the digest (global + one per center with entries) and in the log line.
    expect(first.chains.length).toBeGreaterThanOrEqual(2);
    expect(first.chains.some((c) => c.center_id === centerA)).toBe(true);
    expect(digest!.chains_hash).toBe(first.chains_hash);
    expect(digest!.chains).toHaveLength(first.chains.length);
    expect(log.info).toHaveBeenCalledWith(
      expect.objectContaining({
        audit_digest: expect.objectContaining({
          chains_hash: first.chains_hash,
          chains: expect.arrayContaining([expect.objectContaining({ center_id: centerA })]),
        }),
      }),
      'audit daily digest',
    );
    // The stored chain heads are real rows: their hashes match the chain.
    for (const c of first.chains) {
      const row = await ctx.ownerDb.query<{ hash: Buffer; center_id: string | null }>(
        'SELECT hash, center_id FROM audit_event WHERE seq = $1',
        [c.seq],
      );
      expect(row.rows[0]!.hash.toString('hex')).toBe(c.hash);
      expect(row.rows[0]!.center_id).toBe(c.center_id);
    }
    const leadList = await leadA.request({ method: 'GET', url: '/api/v1/audit-log/digests' });
    expect(leadList.statusCode).toBe(403);
  });

  it('FR-103 SEC-029 a stored per-center chain head that no longer matches is reported with its center', async () => {
    const before = await auditor.request({
      method: 'POST',
      url: '/api/v1/audit-log/verification',
      payload: {},
    });
    expect(before.json<AuditVerification>().ok).toBe(true);
    await ctx.ownerDb.query(
      `UPDATE audit_digest_chain SET last_hash = decode(repeat('cd', 32), 'hex') WHERE center_id = $1`,
      [centerA],
    );
    const r = await auditor.request({
      method: 'POST',
      url: '/api/v1/audit-log/verification',
      payload: {},
    });
    const v = r.json<AuditVerification>();
    expect(v.ok).toBe(false);
    expect(v.digest_mismatches).toEqual([
      expect.objectContaining({
        source: 'stored_digest',
        center_id: centerA,
        expected_hash: 'cd'.repeat(32),
      }),
    ]);
    // Restore for the following tests.
    const { rows } = await ctx.ownerDb.query<{ last_seq: string }>(
      'SELECT last_seq FROM audit_digest_chain WHERE center_id = $1',
      [centerA],
    );
    await ctx.ownerDb.query(
      `UPDATE audit_digest_chain d SET last_hash = e.hash FROM audit_event e
        WHERE d.center_id = $1 AND e.seq = $2`,
      [centerA, Number(rows[0]!.last_seq)],
    );
  });

  it('TC-AUD-003 SEC-029 a tampered row breaks the chain; the digest job raises the mismatch alert', async () => {
    const target = await ctx.ownerDb.query<{ seq: string }>(
      `SELECT seq FROM audit_event WHERE action = 'correction.created' ORDER BY seq LIMIT 1`,
    );
    const seq = Number(target.rows[0]!.seq);
    await ctx.ownerDb.query('ALTER TABLE audit_event DISABLE TRIGGER audit_event_immutable');
    try {
      await ctx.ownerDb.query(`UPDATE audit_event SET reason = 'tampered' WHERE seq = $1`, [seq]);
    } finally {
      await ctx.ownerDb.query('ALTER TABLE audit_event ENABLE TRIGGER audit_event_immutable');
    }
    const r = await hq.request({
      method: 'POST',
      url: '/api/v1/audit-log/verification',
      payload: {},
    });
    expect(r.json<AuditVerification>()).toMatchObject({ ok: false, broken_at_seq: seq });

    const log = fakeLog();
    const outcome = await runDailyDigest(ctx.appDb, log, '2020-01-01');
    expect(outcome.verification.ok).toBe(false);
    expect(log.error).toHaveBeenCalledWith(
      expect.objectContaining({ alert: 'audit_chain_mismatch', broken_at_seq: seq }),
      'audit chain verification failed',
    );
    const stored = await ctx.ownerDb.query<{ verified: boolean; alerted_at: Date | null }>(
      `SELECT verified, alerted_at FROM audit_digest WHERE digest_date = '2020-01-01'`,
    );
    expect(stored.rows[0]).toMatchObject({ verified: false });
    expect(stored.rows[0]!.alerted_at).not.toBeNull();
    const alerts = await ctx.ownerDb.query(
      `SELECT 1 FROM audit_event WHERE action = 'audit.chain_alert'`,
    );
    expect(alerts.rows.length).toBeGreaterThanOrEqual(2);
  });

  it('FR-103 a stored digest that no longer matches the chain is reported', async () => {
    await ctx.ownerDb.query(
      `UPDATE audit_digest SET last_hash = decode(repeat('ab', 32), 'hex')
        WHERE digest_date = (SELECT max(digest_date) FROM audit_digest)`,
    );
    const r = await auditor.request({
      method: 'POST',
      url: '/api/v1/audit-log/verification',
      payload: {},
    });
    const v = r.json<AuditVerification>();
    expect(v.ok).toBe(false);
    expect(v.digest_mismatches.some((m) => m.source === 'stored_digest')).toBe(true);
  });
});
