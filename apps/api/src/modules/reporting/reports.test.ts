import { beforeAll, describe, expect, it } from 'vitest';
import type {
  CorrectionsListResponse,
  DailyRegisterResponse,
  RejectedScansResponse,
  UnresolvedReportResponse,
} from '@bkl/contracts';
import { useTestApp } from '../../core/testing/app.ts';
import { createStudent, createUser } from '../../core/testing/factories.ts';
import { signIn } from '../../core/testing/session.ts';
import {
  at,
  daysAgo,
  seedCorrection,
  seedRejectedScan,
  seedSession,
  setupCenter,
  type ReportCenter,
} from '../../core/testing/reporting-fixtures.ts';

/**
 * WP-C13 daily reports: R2 Daily Register (FR-084), R3 Unresolved Visits (FR-085), R4 Corrections
 * Log (FR-086), Rejected Scans (FR-087) — TC-RPT-001, TC-DAY-001, TC-RPT-002, TC-INT-006.
 */
describe('daily reports', () => {
  const ctx = useTestApp();
  let a: ReportCenter;
  let b: ReportCenter;
  const day = daysAgo(2);
  const older = daysAgo(9);
  let s1: string;
  let s2: string;
  let s3: string;

  beforeAll(async () => {
    a = await setupCenter(ctx);
    b = await setupCenter(ctx);
    const mk = async (name: string, centerId = a.centerId) =>
      (
        await createStudent(ctx.ownerDb, {
          centerId,
          createdBy: a.leadUser.userId,
          displayName: name,
          shortName: name.split(' ')[0]!,
        })
      ).studentId;
    s1 = await mk('সাদিয়া ইসলাম');
    s2 = await mk('Tanvir Hasan');
    s3 = await mk('Nusrat Jahan');
    // TC-DAY-001: the same student visits twice on one day (two visits, one unique student).
    await seedSession(ctx.ownerDb, {
      centerId: a.centerId,
      studentId: s1,
      deviceId: a.deviceId,
      arrival: at(day, '09:00'),
      departure: at(day, '10:00:30'),
    });
    await seedSession(ctx.ownerDb, {
      centerId: a.centerId,
      studentId: s1,
      deviceId: a.deviceId,
      arrival: at(day, '15:00'),
      departure: at(day, '15:30:45'),
    });
    await seedSession(ctx.ownerDb, {
      centerId: a.centerId,
      studentId: s2,
      deviceId: a.deviceId,
      arrival: at(day, '11:00'),
      departure: null,
      state: 'incomplete',
      flags: ['departure_not_recorded'],
    });
    await seedSession(ctx.ownerDb, {
      centerId: a.centerId,
      studentId: s3,
      deviceId: a.deviceId,
      arrival: at(day, '12:00'),
      departure: at(day, '12:20'),
      source: 'staff',
      actorId: a.leadUser.userId,
    });
    await seedSession(ctx.ownerDb, {
      centerId: a.centerId,
      studentId: s3,
      deviceId: a.deviceId,
      arrival: at(day, '16:00'),
      departure: at(day, '16:10'),
      state: 'voided',
    });
    // An older unresolved visit (needs review) and one resolved as departure unknown.
    await seedSession(ctx.ownerDb, {
      centerId: a.centerId,
      studentId: s3,
      deviceId: a.deviceId,
      arrival: at(older, '10:00'),
      departure: at(older, '10:01'),
      flags: ['needs_review', 'long_stay'],
    });
    await seedSession(ctx.ownerDb, {
      centerId: a.centerId,
      studentId: s2,
      deviceId: a.deviceId,
      arrival: at(older, '11:00'),
      departure: null,
      state: 'incomplete',
      departureUnknown: true,
    });
    for (const outcome of [
      'unknown',
      'unknown',
      'revoked',
      'other_center',
      'ignored_repeat',
    ] as const) {
      await seedRejectedScan(ctx.ownerDb, {
        centerId: a.centerId,
        deviceId: a.deviceId,
        outcome,
        at: at(day, '09:30'),
        reason: outcome === 'revoked' ? 'credential_revoked' : undefined,
      });
    }
    await seedRejectedScan(ctx.ownerDb, {
      centerId: b.centerId,
      deviceId: b.deviceId,
      outcome: 'unknown',
      at: at(day, '09:30'),
    });
  });

  const get = (s: ReportCenter['lead'], url: string) =>
    s.request({ method: 'GET', url: `/api/v1/reports/${url}` });

  describe('FR-084 Daily Register', () => {
    it('TC-RPT-001 TC-DAY-001 FR-084 visits and unique students are separate totals', async () => {
      const res = await get(a.lead, `daily-register?center_id=${a.centerId}&date=${day}`);
      expect(res.statusCode).toBe(200);
      const body = res.json<DailyRegisterResponse>();
      expect(body.business_date).toBe(day);
      expect(body.totals.visits).toBe(4); // voided visit not counted
      expect(body.totals.unique_students).toBe(3);
      expect(body.totals.closed).toBe(3);
      expect(body.totals.incomplete).toBe(1);
      expect(body.totals.voided).toBe(1);
      expect(body.totals.unresolved).toBe(1);
      // 3630 + 1845 + 1200 seconds = 6675 s -> 111 whole minutes (sum then round, BR-ATT-012).
      expect(body.totals.total_minutes).toBe(111);
      expect(body.totals.by_source.scanned).toBe(3);
      expect(body.totals.by_source.manual).toBe(1);
      expect(body.provisional).toBe(true);
      expect(body.items.map((s) => s.arrival.time)).toEqual(
        [...body.items.map((s) => s.arrival.time)].sort(),
      );
      expect(body.items.find((s) => s.student_id === s1)?.display_name).toBe('সাদিয়া ইসলাম');
    });

    it('FR-084 a day with every visit resolved is not provisional; an empty day is zero', async () => {
      const empty = await get(a.lead, `daily-register?center_id=${a.centerId}&date=${daysAgo(20)}`);
      const body = empty.json<DailyRegisterResponse>();
      expect(body.totals.visits).toBe(0);
      expect(body.provisional).toBe(false);
      expect(body.items).toEqual([]);
    });

    it('DOC-017 Center Staff may read the Daily Register of their center, not another', async () => {
      const own = await get(a.staff, `daily-register?center_id=${a.centerId}&date=${day}`);
      expect(own.statusCode).toBe(200);
      const other = await get(a.staff, `daily-register?center_id=${b.centerId}&date=${day}`);
      expect(other.statusCode).toBe(404);
    });

    it('TC-INT-006 FR-084 a corrected visit is counted once (the voided original is not a visit)', async () => {
      const date = daysAgo(5);
      const student = (
        await createStudent(ctx.ownerDb, {
          centerId: b.centerId,
          createdBy: b.leadUser.userId,
          displayName: 'Corrected Once',
          shortName: 'Corrected',
        })
      ).studentId;
      await seedSession(ctx.ownerDb, {
        centerId: b.centerId,
        studentId: student,
        deviceId: b.deviceId,
        arrival: at(date, '10:00'),
        departure: at(date, '10:05'),
        state: 'voided',
      });
      await seedSession(ctx.ownerDb, {
        centerId: b.centerId,
        studentId: student,
        deviceId: b.deviceId,
        arrival: at(date, '10:00'),
        departure: at(date, '11:00'),
        flags: ['corrected'],
      });
      const body = (
        await get(b.lead, `daily-register?center_id=${b.centerId}&date=${date}`)
      ).json<DailyRegisterResponse>();
      expect(body.totals.visits).toBe(1);
      expect(body.totals.unique_students).toBe(1);
      expect(body.totals.voided).toBe(1);
      expect(body.totals.by_source.corrected).toBe(1);
      expect(body.totals.total_minutes).toBe(60);
    });

    it('DOC-017 Center Staff cannot read a Daily Register older than their history window (403)', async () => {
      const res = await get(a.staff, `daily-register?center_id=${a.centerId}&date=${daysAgo(45)}`);
      expect(res.statusCode).toBe(403);
      expect(res.json().code).toBe('history_limit');
    });

    it('API-018 the Daily Register validates its query', async () => {
      expect((await get(a.lead, `daily-register?date=${day}`)).statusCode).toBe(400);
      expect(
        (await get(a.lead, `daily-register?center_id=${a.centerId}&date=2026-13-01`)).statusCode,
      ).toBe(400);
    });
  });

  describe('FR-085 Unresolved Visits', () => {
    it('TC-DAY-001 FR-085 lists Incomplete and Needs-review visits oldest first with age and reason', async () => {
      const res = await get(a.lead, `unresolved-visits?center_id=${a.centerId}`);
      expect(res.statusCode).toBe(200);
      const body = res.json<UnresolvedReportResponse>();
      expect(body.total).toBe(2);
      expect(body.items.map((i) => i.business_date)).toEqual([older, day]);
      const [first, second] = body.items;
      expect(first!.age_days).toBe(9);
      expect(first!.reasons).toEqual(['long_stay']);
      expect(second!.reasons).toContain('departure_not_recorded');
      expect(second!.age_hours).toBeGreaterThanOrEqual(24);
    });

    it('FR-085 Center Staff may not read the report (403); other center lead 404', async () => {
      expect((await get(a.staff, `unresolved-visits?center_id=${a.centerId}`)).statusCode).toBe(
        403,
      );
      expect((await get(b.lead, `unresolved-visits?center_id=${a.centerId}`)).statusCode).toBe(404);
    });
  });

  describe('FR-087 Rejected Scans', () => {
    it('TC-RPT-002 FR-087 counts and lists rejected scans by outcome with masked values only', async () => {
      const res = await get(a.lead, `rejected-scans?center_id=${a.centerId}&from=${day}&to=${day}`);
      expect(res.statusCode).toBe(200);
      const body = res.json<RejectedScansResponse>();
      expect(body.counts).toEqual({ unknown: 2, revoked: 1, inactive: 0, other_center: 1 });
      expect(body.items).toHaveLength(4); // ignored repeats are not rejections
      expect(body.items.every((i) => i.value_masked === '***9Z1')).toBe(true);
      expect(JSON.stringify(body)).not.toMatch(/code_hash|value_enc/);
      expect(body.items[0]!.device_label).toBe('Front desk');
      const revoked = await get(
        a.lead,
        `rejected-scans?center_id=${a.centerId}&from=${day}&to=${day}&outcome=revoked`,
      );
      expect(revoked.json<RejectedScansResponse>().items.map((i) => i.reason)).toEqual([
        'credential_revoked',
      ]);
    });

    it('FR-087 pages through rejected scans without duplicates', async () => {
      const ids: string[] = [];
      let cursor: string | null = null;
      do {
        const r = await get(
          a.lead,
          `rejected-scans?center_id=${a.centerId}&from=${day}&to=${day}&limit=1${cursor ? `&cursor=${cursor}` : ''}`,
        );
        const p = r.json<RejectedScansResponse>();
        ids.push(...p.items.map((i) => i.scan_id));
        cursor = p.next_cursor;
      } while (cursor);
      expect(new Set(ids).size).toBe(4);
    });
  });

  describe('FR-086 R4 Corrections Log', () => {
    it('TC-RPT-002 FR-086 corrections log shows before/after, actor, reason and approval; filters by status', async () => {
      const session = (
        await ctx.ownerDb.query<{ session_id: string }>(
          `SELECT session_id FROM attendance_session WHERE center_id = $1 AND student_id = $2 AND state = 'incomplete' AND business_date = $3`,
          [a.centerId, s2, day],
        )
      ).rows[0]!.session_id;
      await seedCorrection(ctx.ownerDb, {
        centerId: a.centerId,
        studentId: s2,
        sessionId: session,
        businessDate: day,
        actorId: a.staffUser.userId,
        pending: true,
        note: '=HYPERLINK("x")',
        createdAt: at(day, '18:00'),
      });
      const res = await get(
        a.lead,
        `corrections-log?center_id=${a.centerId}&from=${day}&to=${day}`,
      );
      expect(res.statusCode).toBe(200);
      const body = res.json<CorrectionsListResponse>();
      expect(body.items).toHaveLength(1);
      expect(body.items[0]!.actor?.display_name).toBe('Staff Person');
      expect(body.items[0]!.approval_status).toBe('pending');
      expect(body.items[0]!.before).toEqual({ departure_time: null });
      const approved = await get(
        a.lead,
        `corrections-log?center_id=${a.centerId}&from=${day}&to=${day}&approval_status=approved`,
      );
      expect(approved.json<CorrectionsListResponse>().items).toEqual([]);
      expect((await get(a.staff, `corrections-log?center_id=${a.centerId}`)).statusCode).toBe(403);
    });
  });

  describe('RBAC across the daily reports', () => {
    it('SEC-006 auditor reads every center; HQ viewer is refused; anonymous is 401', async () => {
      const auditor = await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'auditor' }],
        mfa: true,
      });
      const au = await signIn(ctx.app, ctx.ownerDb, auditor);
      expect((await get(au, `unresolved-visits?center_id=${a.centerId}`)).statusCode).toBe(200);
      expect((await get(au, `daily-register?center_id=${b.centerId}`)).statusCode).toBe(200);
      const viewer = await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'hq_viewer' }] });
      const v = await signIn(ctx.app, ctx.ownerDb, viewer);
      expect((await get(v, `rejected-scans?center_id=${a.centerId}`)).statusCode).toBe(403);
      const anon = await ctx.app.inject({
        method: 'GET',
        url: `/api/v1/reports/daily-register?center_id=${a.centerId}`,
      });
      expect(anon.statusCode).toBe(401);
    });
  });
});
