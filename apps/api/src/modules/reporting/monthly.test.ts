import { beforeAll, describe, expect, it } from 'vitest';
import type { AttendanceSummaryResponse, AttendanceSummaryRevision } from '@bkl/contracts';
import { SESSION_COOKIE } from '../../core/auth/session.ts';
import { SYSTEM_SCOPE, withTransaction } from '../../core/db/tx.ts';
import { useTestApp } from '../../core/testing/app.ts';
import { createStudent, createUser } from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';
import { localMonth, previousMonth } from '../../core/time/index.ts';
import { sweepMonthlySummaries } from './jobs.ts';
import { computeMonth, enqueueMonthlySummary, MONTHLY_SUMMARY_JOB } from './monthly.ts';
import {
  at,
  seedSession,
  setupCenter,
  type ReportCenter,
} from '../../core/testing/reporting-fixtures.ts';

/**
 * WP-C14 Monthly Student Summary and the attendance-summaries API: FR-088, FR-115, API-019,
 * DATA-024, BR-ATT-012, BR-ATT-036 (TC-RPT-003, TC-INT-006).
 */
describe('monthly student summary', () => {
  const ctx = useTestApp();
  let a: ReportCenter;
  let b: ReportCenter;
  let hq: TestSession;
  const month = previousMonth(localMonth(new Date(), 'Asia/Dhaka'));
  const d = (day: number) => `${month}-${String(day).padStart(2, '0')}`;
  let rahim: string; // Bangla name
  let nadia: string;
  let duplicate: string;
  let incompleteId: string;

  const summary = (s: TestSession, query: string) =>
    s.request({ method: 'GET', url: `/api/v1/attendance-summaries?${query}` });
  const regen = (s: TestSession, payload: Record<string, unknown>) =>
    s.request({ method: 'POST', url: '/api/v1/attendance-summaries/regeneration', payload });
  const runs = async (centerId: string, m = month) =>
    (
      await ctx.ownerDb.query<{ revision: number; trigger: string }>(
        'SELECT revision, trigger FROM monthly_summary_run WHERE center_id = $1 AND month = $2 ORDER BY revision',
        [centerId, m],
      )
    ).rows;

  beforeAll(async () => {
    a = await setupCenter(ctx);
    b = await setupCenter(ctx);
    const admin = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin' }],
      mfa: true,
    });
    hq = await signIn(ctx.app, ctx.ownerDb, admin);
    const mk = async (name: string) =>
      (
        await createStudent(ctx.ownerDb, {
          centerId: a.centerId,
          createdBy: admin.userId,
          displayName: name,
          shortName: name.split(' ')[0]!,
        })
      ).studentId;
    rahim = await mk('রহিম উদ্দিন');
    nadia = await mk('Nadia Sultana');
    duplicate = await mk('Nadia Sultana (2)');
    // Rahim: two Closed visits on one day (raw seconds 3630 + 1845 = 5475 -> 91 minutes, not
    // 60 + 30 = 90), one Incomplete visit on another day, one Voided visit.
    await seedSession(ctx.ownerDb, {
      centerId: a.centerId,
      studentId: rahim,
      deviceId: a.deviceId,
      arrival: at(d(3), '09:00'),
      departure: at(d(3), '10:00:30'),
    });
    await seedSession(ctx.ownerDb, {
      centerId: a.centerId,
      studentId: rahim,
      deviceId: a.deviceId,
      arrival: at(d(3), '15:00'),
      departure: at(d(3), '15:30:45'),
    });
    incompleteId = (
      await seedSession(ctx.ownerDb, {
        centerId: a.centerId,
        studentId: rahim,
        deviceId: a.deviceId,
        arrival: at(d(5), '15:00'),
        departure: null,
        state: 'incomplete',
        flags: ['departure_not_recorded'],
      })
    ).sessionId;
    await seedSession(ctx.ownerDb, {
      centerId: a.centerId,
      studentId: rahim,
      deviceId: a.deviceId,
      arrival: at(d(6), '15:00'),
      departure: at(d(6), '16:00'),
      state: 'voided',
    });
    // Nadia: one visit of her own, one under a duplicate record merged into her (FR-063).
    await seedSession(ctx.ownerDb, {
      centerId: a.centerId,
      studentId: nadia,
      deviceId: a.deviceId,
      arrival: at(d(4), '10:00'),
      departure: at(d(4), '11:00'),
    });
    await seedSession(ctx.ownerDb, {
      centerId: a.centerId,
      studentId: duplicate,
      deviceId: a.deviceId,
      arrival: at(d(7), '10:00'),
      departure: at(d(7), '10:45'),
    });
    await ctx.ownerDb.query(
      `UPDATE student SET status = 'merged', merged_into = $2 WHERE student_id = $1`,
      [duplicate, nadia],
    );
  });

  it('TC-RPT-003 FR-088 API-019 per-student attended days, sessions, minutes and unresolved', async () => {
    const res = await summary(a.lead, `center_id=${a.centerId}&month=${month}`);
    expect(res.statusCode).toBe(200);
    const body = res.json<AttendanceSummaryResponse>();
    expect(body.schema_version).toBe('attendance.summary.v1');
    expect(body.revision).toBe(1);
    expect(body.latest_revision).toBe(1);
    expect(body.status).toBe('provisional');
    expect(body.provisional).toBe(true);
    expect(body.period_state).toBe('open');
    expect(body.count_incomplete_as_attended).toBe(true);
    const r = body.items.find((i) => i.student_id === rahim)!;
    expect(r.display_name).toBe('রহিম উদ্দিন');
    expect(r.attended_days).toBe(2); // Incomplete counts as attended by default (OQ-020)
    expect(r.sessions).toBe(3); // voided not counted
    expect(r.total_seconds).toBe(5475);
    expect(r.total_minutes).toBe(91); // BR-ATT-012 sum then round down once
    expect(r.unresolved).toBe(1);
    expect(r.provisional).toBe(true);
    const n = body.items.find((i) => i.student_id === nadia)!;
    expect(n.sessions).toBe(2); // merged duplicate counted under the survivor
    expect(n.attended_days).toBe(2);
    expect(n.total_minutes).toBe(105);
    expect(n.provisional).toBe(false);
    expect(body.items.some((i) => i.student_id === duplicate)).toBe(false);
    expect(body.totals).toEqual({ students: 2, sessions: 5, total_minutes: 196, unresolved: 1 });
    const audit = await ctx.ownerDb.query(
      `SELECT 1 FROM audit_event WHERE action = 'monthly_summary.generated' AND center_id = $1`,
      [a.centerId],
    );
    expect(audit.rowCount).toBe(1);
  });

  it('FR-115 reading again without changes keeps the same revision (no new run)', async () => {
    const res = await summary(a.lead, `center_id=${a.centerId}&month=${month}`);
    expect(res.json<AttendanceSummaryResponse>().revision).toBe(1);
    expect(await runs(a.centerId)).toHaveLength(1);
  });

  it('BR-ATT-036 OQ-020 with the setting off an Incomplete visit is not an attended day', async () => {
    const items = await withTransaction(ctx.ownerDb, SYSTEM_SCOPE, (tx) =>
      computeMonth(tx, a.centerId, month, false),
    );
    const r = items.find((i) => i.studentId === rahim)!;
    expect(r.attendedDays).toBe(1);
    expect(r.sessions).toBe(3);
  });

  it('API-019 pages in name order with a stable cursor', async () => {
    const first = await summary(a.lead, `center_id=${a.centerId}&month=${month}&limit=1`);
    const p1 = first.json<AttendanceSummaryResponse>();
    expect(p1.items).toHaveLength(1);
    expect(p1.next_cursor).not.toBeNull();
    const second = await summary(
      a.lead,
      `center_id=${a.centerId}&month=${month}&limit=1&cursor=${p1.next_cursor}`,
    );
    const p2 = second.json<AttendanceSummaryResponse>();
    expect(p2.items).toHaveLength(1);
    expect(p2.next_cursor).toBeNull();
    expect(p2.items[0]!.student_id).not.toBe(p1.items[0]!.student_id);
  });

  it('TC-INT-006 DATA-024 FR-115 a late resolution yields a higher revision; the old one stays readable', async () => {
    const res = await a.lead.request({
      method: 'POST',
      url: `/api/v1/sessions/${incompleteId}/resolution`,
      payload: {
        resolution: 'departure_known',
        departure_time: at(d(5), '16:00:59').toISOString(),
        source: 'staff',
        reason_code: 'missed_scan',
        version: 1,
      },
    });
    expect(res.statusCode).toBe(200);
    const now = await summary(a.lead, `center_id=${a.centerId}&month=${month}`);
    const body = now.json<AttendanceSummaryResponse>();
    expect(body.revision).toBe(2);
    // FR-088: provisional only while unresolved items remain (the month has ended).
    expect(body.status).toBe('final');
    expect(body.provisional).toBe(false);
    expect(body.period_state).toBe('open');
    expect(body.totals.unresolved).toBe(0);
    const r = body.items.find((i) => i.student_id === rahim)!;
    expect(r.total_seconds).toBe(5475 + 3659);
    expect(r.total_minutes).toBe(152);
    expect(r.unresolved).toBe(0);
    const old = await summary(a.lead, `center_id=${a.centerId}&month=${month}&revision=1`);
    const oldBody = old.json<AttendanceSummaryResponse>();
    expect(oldBody.revision).toBe(1);
    expect(oldBody.latest_revision).toBe(2);
    expect(oldBody.items.find((i) => i.student_id === rahim)!.total_minutes).toBe(91);
    // Revision 1 still had the unresolved visit: it stays provisional.
    expect(oldBody.status).toBe('provisional');
    expect(oldBody.totals.unresolved).toBe(1);
    const missing = await summary(a.lead, `center_id=${a.centerId}&month=${month}&revision=9`);
    expect(missing.statusCode).toBe(404);
  });

  it('FR-088 the period lock is reported separately and does not change the figures', async () => {
    await ctx.ownerDb.query(
      `INSERT INTO reporting_period (center_id, month, state, locked_by, locked_at)
       VALUES ($1, $2, 'locked', $3, now())`,
      [a.centerId, month, a.leadUser.userId],
    );
    const res = await summary(a.lead, `center_id=${a.centerId}&month=${month}`);
    const body = res.json<AttendanceSummaryResponse>();
    expect(body.period_state).toBe('locked');
    expect(body.status).toBe('final');
    expect(body.provisional).toBe(false);
    expect(body.revision).toBe(2); // locking does not change the figures
  });

  it('FR-088 the current month is provisional; a month that has not started is 400 and writes nothing', async () => {
    const current = localMonth(new Date(), 'Asia/Dhaka');
    const res = await summary(a.lead, `center_id=${a.centerId}&month=${current}`);
    expect(res.statusCode).toBe(200);
    expect(res.json<AttendanceSummaryResponse>().status).toBe('provisional');
    const future = await summary(a.lead, `center_id=${a.centerId}&month=2999-01`);
    expect(future.statusCode).toBe(400);
    expect(await runs(a.centerId, '2999-01')).toHaveLength(0);
  });

  it('FR-115 manual regeneration recomputes but writes no revision when nothing changed', async () => {
    const res = await regen(a.lead, { center_id: a.centerId, month });
    expect(res.statusCode).toBe(200);
    const body = res.json<AttendanceSummaryRevision>();
    expect(body.changed).toBe(false);
    expect(body.revision).toBe(2);
    expect(body.students).toBe(2);
    const future = await regen(a.lead, { center_id: a.centerId, month: '2999-01' });
    expect(future.statusCode).toBe(400);
  });

  it('FR-063 FR-115 a merge of a surviving record without visits still yields a new revision', async () => {
    // Q (one visit) was merged into P (no visit this month). Later P is merged into S. No session of
    // the month changes, only the survivor: the summary must follow it (fingerprint covers survivors).
    const mkStudent = async (name: string) =>
      (
        await createStudent(ctx.ownerDb, {
          centerId: a.centerId,
          createdBy: a.leadUser.userId,
          displayName: name,
          shortName: name.split(' ')[0]!,
        })
      ).studentId;
    const q = await mkStudent('Quazi Merge');
    const p = await mkStudent('Parvez Merge');
    const sv = await mkStudent('Sabbir Merge');
    await seedSession(ctx.ownerDb, {
      centerId: a.centerId,
      studentId: q,
      deviceId: a.deviceId,
      arrival: at(d(12), '10:00'),
      departure: at(d(12), '11:00'),
    });
    await ctx.ownerDb.query(
      `UPDATE student SET status = 'merged', merged_into = $2 WHERE student_id = $1`,
      [q, p],
    );
    const before = (
      await summary(a.lead, `center_id=${a.centerId}&month=${month}`)
    ).json<AttendanceSummaryResponse>();
    expect(before.items.find((i) => i.student_id === p)!.sessions).toBe(1);
    await ctx.ownerDb.query(
      `UPDATE student SET status = 'merged', merged_into = $2 WHERE student_id = $1`,
      [p, sv],
    );
    const after = (
      await summary(a.lead, `center_id=${a.centerId}&month=${month}`)
    ).json<AttendanceSummaryResponse>();
    expect(after.revision).toBe(before.revision + 1);
    expect(after.items.find((i) => i.student_id === sv)!.sessions).toBe(1);
    expect(after.items.find((i) => i.student_id === p)).toBeUndefined();
  });

  it('IMP-013 concurrent first reads of a month write exactly one revision', async () => {
    await seedSession(ctx.ownerDb, {
      centerId: b.centerId,
      studentId: (
        await createStudent(ctx.ownerDb, {
          centerId: b.centerId,
          createdBy: b.leadUser.userId,
          displayName: 'Concurrent Student',
          shortName: 'Concurrent',
        })
      ).studentId,
      deviceId: b.deviceId,
      arrival: at(d(10), '10:00'),
      departure: at(d(10), '11:00'),
    });
    const results = await Promise.all(
      Array.from({ length: 6 }, () => summary(b.lead, `center_id=${b.centerId}&month=${month}`)),
    );
    expect(results.map((r) => r.statusCode)).toEqual(Array(6).fill(200));
    expect(new Set(results.map((r) => r.json<AttendanceSummaryResponse>().revision))).toEqual(
      new Set([1]),
    );
    expect(await runs(b.centerId)).toHaveLength(1);
  });

  it('IMP-013 the sweep job brings changed months up to date and the job can be enqueued', async () => {
    // A late change written directly (e.g. by a sync) is picked up by the scheduled sweep.
    await ctx.ownerDb.query(
      `UPDATE attendance_session SET departure_time = departure_time + interval '10 minutes',
                                     duration_seconds = duration_seconds + 600, updated_at = now()
        WHERE center_id = $1 AND business_date = $2`,
      [b.centerId, d(10)],
    );
    const log = { error: () => undefined } as unknown as Parameters<
      typeof sweepMonthlySummaries
    >[2];
    const result = await sweepMonthlySummaries(ctx.appDb, ctx.app.services.settings, log);
    expect(result.revised).toBeGreaterThanOrEqual(1);
    const revisions = await runs(b.centerId);
    expect(revisions.map((r) => r.revision)).toEqual([1, 2]);
    expect(revisions[1]!.trigger).toBe('schedule');
    const again = await sweepMonthlySummaries(ctx.appDb, ctx.app.services.settings, log);
    expect(again.revised).toBe(0);
    const jobId = await withTransaction(ctx.ownerDb, SYSTEM_SCOPE, (tx) =>
      enqueueMonthlySummary(tx, b.centerId, month),
    );
    expect(jobId).not.toBeNull();
    const job = await ctx.ownerDb.query<{ name: string }>(
      'SELECT name FROM job WHERE job_id = $1',
      [jobId],
    );
    expect(job.rows[0]!.name).toBe(MONTHLY_SUMMARY_JOB);
  });

  describe('RBAC and validation (SEC-006, DOC-017)', () => {
    it('TC-RPT-003 Center Staff 403; other center lead 404; HQ admin and auditor read any center', async () => {
      expect((await summary(a.staff, `center_id=${a.centerId}&month=${month}`)).statusCode).toBe(
        403,
      );
      expect((await summary(b.lead, `center_id=${a.centerId}&month=${month}`)).statusCode).toBe(
        404,
      );
      expect((await summary(hq, `center_id=${a.centerId}&month=${month}`)).statusCode).toBe(200);
      const auditorUser = await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'auditor' }],
        mfa: true,
      });
      const auditor = await signIn(ctx.app, ctx.ownerDb, auditorUser);
      expect((await summary(auditor, `center_id=${a.centerId}&month=${month}`)).statusCode).toBe(
        200,
      );
      // Auditors may read but not regenerate.
      expect((await regen(auditor, { center_id: a.centerId, month })).statusCode).toBe(403);
    });

    it('API-018 bad month, unknown field and missing CSRF token are rejected', async () => {
      expect((await summary(a.lead, `center_id=${a.centerId}&month=2026-13`)).statusCode).toBe(400);
      expect((await summary(a.lead, `center_id=${a.centerId}`)).statusCode).toBe(400);
      expect((await regen(a.lead, { center_id: a.centerId, month, extra: true })).statusCode).toBe(
        400,
      );
      expect((await regen(a.staff, { center_id: a.centerId, month })).statusCode).toBe(403);
      const noCsrf = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/attendance-summaries/regeneration',
        headers: { cookie: `${SESSION_COOKIE}=${a.lead.cookie}` },
        payload: { center_id: a.centerId, month },
      });
      expect(noCsrf.statusCode).toBe(403);
    });
  });
});
