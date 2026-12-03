import { beforeAll, describe, expect, it } from 'vitest';
import type {
  AttendanceSummaryResponse,
  CorrectionsListResponse,
  DailyRegisterResponse,
  ExportResource,
  HistoryListResponse,
  UnresolvedReportResponse,
} from '@bkl/contracts';
import { useTestApp } from '../../core/testing/app.ts';
import { createStudent, getProgram } from '../../core/testing/factories.ts';
import {
  at,
  daysAgo,
  seedCorrection,
  seedSession,
  setupCenter,
  type ReportCenter,
} from '../../core/testing/reporting-fixtures.ts';
import { localMonth, previousMonth } from '../../core/time/index.ts';

/**
 * DOC-019 §12 program filter (staff-UI gap closure): the history list, Daily Register, Unresolved
 * Visits, Corrections Log, the monthly summary and their exports take an optional `program_id`. A
 * record counts for a program when its student was enrolled in that program at the center on the
 * record's day (the monthly summary: at any time in the month). Totals follow the filter.
 */
describe('DOC-019 §12 report program filter', () => {
  const ctx = useTestApp();
  let a: ReportCenter;
  let b: ReportCenter;
  let math: string;
  let english: string;
  let mathStudent: string;
  let englishStudent: string;
  let leaver: string;
  const day = daysAgo(2);
  const month = previousMonth(localMonth(new Date(), 'Asia/Dhaka'));

  const get = (s: ReportCenter['lead'], url: string) =>
    s.request({ method: 'GET', url: `/api/v1/${url}` });

  beforeAll(async () => {
    a = await setupCenter(ctx);
    b = await setupCenter(ctx);
    math = await getProgram(ctx.ownerDb, 'MATH');
    english = await getProgram(ctx.ownerDb, 'ENGLISH');
    const mk = async (name: string, programCode: string) => {
      const { studentId } = await createStudent(ctx.ownerDb, {
        centerId: a.centerId,
        createdBy: a.leadUser.userId,
        displayName: name,
        programCode,
      });
      await ctx.ownerDb.query(
        `UPDATE program_enrollment SET start_date = '2020-01-01' WHERE student_id = $1`,
        [studentId],
      );
      return studentId;
    };
    mathStudent = await mk('Arif Math', 'MATH');
    englishStudent = await mk('Bina English', 'ENGLISH');
    // Left MATH before `day`: their visit that day is not a MATH visit.
    leaver = await mk('Chandra Left', 'MATH');
    await ctx.ownerDb.query(
      `UPDATE program_enrollment SET end_date = $2::date - 1 WHERE student_id = $1`,
      [leaver, day],
    );

    const visit = (studentId: string, open = false, d = day) =>
      seedSession(ctx.ownerDb, {
        centerId: a.centerId,
        studentId,
        deviceId: a.deviceId,
        arrival: at(d, '09:00'),
        departure: open ? null : at(d, '10:00'),
        ...(open ? { state: 'incomplete' as const, flags: ['departure_not_recorded'] } : {}),
      });
    const m1 = await visit(mathStudent);
    await visit(englishStudent);
    await visit(englishStudent, true, daysAgo(3));
    await visit(leaver);
    await visit(mathStudent, false, `${month}-10`);
    await visit(englishStudent, false, `${month}-11`);
    await seedCorrection(ctx.ownerDb, {
      centerId: a.centerId,
      studentId: mathStudent,
      sessionId: m1.sessionId,
      businessDate: day,
      actorId: a.leadUser.userId,
      createdAt: at(day, '12:00'),
    });
  });

  it('DOC-019 §12 FR-084 the Daily Register filters rows and totals by program', async () => {
    const all = await get(a.lead, `reports/daily-register?center_id=${a.centerId}&date=${day}`);
    expect(all.statusCode, all.body).toBe(200);
    expect(all.json<DailyRegisterResponse>()).toMatchObject({
      program_id: null,
      totals: { visits: 3 },
    });
    const m = await get(
      a.lead,
      `reports/daily-register?center_id=${a.centerId}&date=${day}&program_id=${math}`,
    );
    expect(m.statusCode, m.body).toBe(200);
    const body = m.json<DailyRegisterResponse>();
    expect(body.program_id).toBe(math);
    expect(body.totals).toMatchObject({ visits: 1, unique_students: 1, total_minutes: 60 });
    expect(body.items.map((i) => i.student_id)).toEqual([mathStudent]);
    const e = await get(
      a.lead,
      `reports/daily-register?center_id=${a.centerId}&date=${day}&program_id=${english}`,
    );
    expect(e.json<DailyRegisterResponse>().items.map((i) => i.student_id)).toEqual([
      englishStudent,
    ]);
  });

  it('DOC-019 §12 FR-085 Unresolved Visits and history follow the program filter', async () => {
    const e = await get(
      a.lead,
      `reports/unresolved-visits?center_id=${a.centerId}&program_id=${english}`,
    );
    expect(e.statusCode, e.body).toBe(200);
    expect(e.json<UnresolvedReportResponse>()).toMatchObject({ total: 1 });
    const m = await get(
      a.lead,
      `reports/unresolved-visits?center_id=${a.centerId}&program_id=${math}`,
    );
    expect(m.json<UnresolvedReportResponse>()).toMatchObject({ total: 0, items: [] });

    const h = await get(
      a.lead,
      `history/sessions?center_id=${a.centerId}&from=${day}&to=${day}&program_id=${math}`,
    );
    expect(h.statusCode, h.body).toBe(200);
    expect(h.json<HistoryListResponse>().items.map((i) => i.student_id)).toEqual([mathStudent]);
  });

  it('DOC-019 §12 FR-086 the Corrections Log follows the program filter', async () => {
    const m = await get(
      a.lead,
      `reports/corrections-log?center_id=${a.centerId}&from=${day}&to=${day}&program_id=${math}`,
    );
    expect(m.statusCode, m.body).toBe(200);
    expect(m.json<CorrectionsListResponse>().items).toHaveLength(1);
    const e = await get(
      a.lead,
      `reports/corrections-log?center_id=${a.centerId}&from=${day}&to=${day}&program_id=${english}`,
    );
    expect(e.json<CorrectionsListResponse>().items).toHaveLength(0);
  });

  it('DOC-019 §12 FR-088 the monthly summary filters students and recomputes totals', async () => {
    const all = await get(a.lead, `attendance-summaries?center_id=${a.centerId}&month=${month}`);
    expect(all.statusCode, all.body).toBe(200);
    const whole = all.json<AttendanceSummaryResponse>();
    expect(whole.program_id).toBeNull();
    expect(whole.totals.students).toBe(2);
    const m = await get(
      a.lead,
      `attendance-summaries?center_id=${a.centerId}&month=${month}&program_id=${math}`,
    );
    expect(m.statusCode, m.body).toBe(200);
    const body = m.json<AttendanceSummaryResponse>();
    expect(body.program_id).toBe(math);
    expect(body.items.map((i) => i.student_id)).toEqual([mathStudent]);
    expect(body.totals).toMatchObject({ students: 1, sessions: 1, total_minutes: 60 });
    // The filter never creates a new summary revision.
    expect(body.revision).toBe(whole.revision);
  });

  it('DOC-019 §12 FR-089 exports record the program filter and contain only its rows', async () => {
    const created = await a.lead.request({
      method: 'POST',
      url: '/api/v1/exports',
      payload: {
        report: 'daily_register',
        center_id: a.centerId,
        date: day,
        program_id: english,
      },
    });
    expect(created.statusCode, created.body).toBe(201);
    const exp = created.json<ExportResource>();
    expect(exp).toMatchObject({ row_count: 1, filters: { date: day, program_id: english } });
    const file = await a.lead.request({
      method: 'GET',
      url: `/api/v1/exports/${exp.export_id}/file`,
    });
    expect(file.statusCode).toBe(200);
    expect(file.body).toContain('Bina English');
    expect(file.body).not.toContain('Arif Math');
    const log = await ctx.ownerDb.query<{ filters: Record<string, unknown> }>(
      `SELECT filters FROM export_log WHERE export_id = $1`,
      [exp.export_id],
    );
    expect(log.rows[0]!.filters).toMatchObject({ program_id: english });
  });

  it('DOC-019 §12 SEC-006 an unknown program matches nothing; a bad id is 400; other center 404', async () => {
    const none = await get(
      a.lead,
      `reports/daily-register?center_id=${a.centerId}&date=${day}&program_id=00000000-0000-4000-8000-000000000000`,
    );
    expect(none.statusCode).toBe(200);
    expect(none.json<DailyRegisterResponse>().totals.visits).toBe(0);
    const bad = await get(
      a.lead,
      `reports/daily-register?center_id=${a.centerId}&date=${day}&program_id=MATH`,
    );
    expect(bad.statusCode).toBe(400);
    const foreign = await get(
      b.lead,
      `reports/daily-register?center_id=${a.centerId}&date=${day}&program_id=${math}`,
    );
    expect(foreign.statusCode).toBe(404);
  });

  it('DOC-019 §12 a correction without an attendance day counts on its local creation day at the center', async () => {
    // Enrolled in ENGLISH from `day`; the correction was made at 02:00 local time on `day`
    // (20:00 UTC the day before, Asia/Dhaka is UTC+6).
    const { studentId } = await createStudent(ctx.ownerDb, {
      centerId: a.centerId,
      createdBy: a.leadUser.userId,
      displayName: 'Dipa Early',
      programCode: 'ENGLISH',
    });
    await ctx.ownerDb.query(
      `UPDATE program_enrollment SET start_date = $2::date WHERE student_id = $1`,
      [studentId, day],
    );
    const s = await seedSession(ctx.ownerDb, {
      centerId: a.centerId,
      studentId,
      deviceId: a.deviceId,
      arrival: at(day, '01:00'),
      departure: at(day, '01:30'),
    });
    // The ledger is append-only: the row is written without an attendance day from the start.
    const { rows } = await ctx.ownerDb.query<{ correction_id: string }>(
      `INSERT INTO correction (center_id, type, target_ids, student_id, session_id, business_date,
                               before_value, after_value, reason_code, actor_id, approval_status,
                               period_state, period_month, approver_roles, created_at)
       VALUES ($1, 'replace_time', ARRAY[$2::uuid], $3, $2, NULL, '{}', '{}', 'missed_scan', $4,
               'not_required', 'open', NULL, '{}', $5)
       RETURNING correction_id`,
      [a.centerId, s.sessionId, studentId, a.leadUser.userId, at(day, '02:00')],
    );
    const id = rows[0]!.correction_id;
    const r = await get(
      a.lead,
      `reports/corrections-log?center_id=${a.centerId}&from=${day}&to=${day}&program_id=${english}`,
    );
    expect(r.statusCode, r.body).toBe(200);
    expect(r.json<CorrectionsListResponse>().items.map((c) => c.correction_id)).toEqual([id]);
  });
});
