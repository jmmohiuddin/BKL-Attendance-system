import { beforeAll, describe, expect, it } from 'vitest';
import type {
  AttendanceSummaryResponse,
  DailyRegisterResponse,
  HistoryListResponse,
} from '@bkl/contracts';
import { useTestApp } from '../../core/testing/app.ts';
import { createUser } from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';
import { localMonth } from '../../core/time/index.ts';
import { setupCenter, type ReportCenter } from '../../core/testing/reporting-fixtures.ts';

/**
 * TC-PERF-006 NFR-008 NFR-009: history search, 12-month history and monthly summary generation on a
 * pilot-sized data set (5,000 students with Bangla and English names, 12 months of visits: 60,000
 * sessions with their arrival and departure events). Targets: search < 1 s, 12-month history of a
 * student < 2 s, monthly summary generation of a center month < 10 s.
 */

const STUDENTS = 5000;

function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number) as [number, number];
  const idx = y * 12 + (m - 1) + n;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`;
}
const MONTHS = 12;

describe('reporting performance (TC-PERF-006)', () => {
  const ctx = useTestApp();
  let a: ReportCenter;
  let hq: TestSession;
  const thisMonth = localMonth(new Date(), 'Asia/Dhaka');
  const first = addMonths(thisMonth, -MONTHS);
  const months = Array.from({ length: MONTHS }, (_, i) => addMonths(first, i));
  let sampleStudent: string;

  beforeAll(async () => {
    a = await setupCenter(ctx);
    const admin = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin' }],
      mfa: true,
    });
    hq = await signIn(ctx.app, ctx.ownerDb, admin);
    await ctx.ownerDb.query(
      `WITH s AS (
         INSERT INTO student (display_name, short_display_name, display_name_alt, student_number, created_by)
         SELECT CASE WHEN i % 2 = 0 THEN 'ছাত্রী নম্বর ' || i ELSE 'Student Number ' || i END,
                'S' || i,
                CASE WHEN i % 2 = 0 THEN 'Chhatri ' || i ELSE NULL END,
                'P-' || lpad(i::text, 5, '0'),
                $2
           FROM generate_series(1, $3::int) AS i
         RETURNING student_id)
       INSERT INTO student_center_assignment (student_id, center_id, valid_from, created_by)
       SELECT student_id, $1, current_date - 400, $2 FROM s`,
      [a.centerId, a.leadUser.userId, STUDENTS],
    );
    // One visit per student per month (15:00 + 0..119 min, stay 30..149 min) on day 1..28.
    await ctx.ownerDb.query(
      `CREATE TEMP TABLE perf_visit AS
       SELECT gen_random_uuid() AS session_id, gen_random_uuid() AS arr_id, gen_random_uuid() AS dep_id,
              st.student_id,
              (to_date(m.month, 'YYYY-MM') + (n % 28)::int) AS business_date,
              ((to_date(m.month, 'YYYY-MM') + (n % 28)::int)::timestamp + time '15:00'
                 + make_interval(mins => (n % 120)::int)) AT TIME ZONE 'Asia/Dhaka' AS arrival,
              ((30 + (n % 120)) * 60 + (n % 59))::int AS stay
         FROM (SELECT student_id, row_number() OVER (ORDER BY student_id) AS n
                 FROM student WHERE student_number LIKE 'P-%') st
        CROSS JOIN unnest($1::text[]) AS m(month)`,
      [months],
    );
    await ctx.ownerDb.query(
      `INSERT INTO attendance_event (attendance_event_id, student_id, center_id, type, effective_time,
                                     business_date, source, created_by)
       SELECT arr_id, student_id, $1::uuid, 'arrival', arrival, business_date, 'staff', $2::uuid FROM perf_visit
       UNION ALL
       SELECT dep_id, student_id, $1::uuid, 'departure', arrival + make_interval(secs => stay), business_date,
              'staff', $2::uuid FROM perf_visit`,
      [a.centerId, a.leadUser.userId],
    );
    await ctx.ownerDb.query(
      `INSERT INTO attendance_session (session_id, student_id, center_id, business_date, arrival_event_id,
                                       departure_event_id, arrival_time, departure_time, state, flags,
                                       duration_seconds)
       SELECT session_id, student_id, $1, business_date, arr_id, dep_id, arrival,
              arrival + make_interval(secs => stay), 'closed', ARRAY['manual'], stay
         FROM perf_visit`,
      [a.centerId],
    );
    await ctx.ownerDb.query(
      'ANALYZE student; ANALYZE attendance_session; ANALYZE attendance_event',
    );
    sampleStudent = (
      await ctx.ownerDb.query<{ student_id: string }>(
        `SELECT student_id FROM student WHERE student_number = 'P-04242'`,
      )
    ).rows[0]!.student_id;
  }, 120_000);

  const timed = async <T>(fn: () => Promise<T>): Promise<{ ms: number; value: T }> => {
    const t = performance.now();
    const value = await fn();
    return { ms: performance.now() - t, value };
  };

  it('TC-PERF-006 NFR-008 FR-041 search by Bangla name, English name and number answers in under 1 s', async () => {
    const range = `from=${first}-01&to=${thisMonth}-01`;
    for (const q of [encodeURIComponent('ছাত্রী নম্বর 4242'), 'chhatri%204242', 'P-04242']) {
      const { ms, value } = await timed(() =>
        hq.request({
          method: 'GET',
          url: `/api/v1/history/sessions?center_id=${a.centerId}&${range}&q=${q}`,
        }),
      );
      expect(value.statusCode).toBe(200);
      expect(value.json<HistoryListResponse>().items.length).toBeGreaterThan(0);
      expect(ms).toBeLessThan(1000);
    }
  });

  it('TC-PERF-006 NFR-008 FR-042 12-month history of a student answers in under 2 s', async () => {
    const { ms, value } = await timed(() =>
      hq.request({
        method: 'GET',
        url: `/api/v1/history/sessions?student_id=${sampleStudent}&from=${first}-01&to=${thisMonth}-01&limit=200`,
      }),
    );
    expect(value.statusCode).toBe(200);
    expect(value.json<HistoryListResponse>().items).toHaveLength(MONTHS);
    expect(ms).toBeLessThan(2000);
  });

  it('TC-PERF-006 NFR-009 FR-088 monthly summary generation for 5,000 students in under 10 s', async () => {
    const month = months[MONTHS - 1]!;
    const { ms, value } = await timed(() =>
      hq.request({
        method: 'GET',
        url: `/api/v1/attendance-summaries?center_id=${a.centerId}&month=${month}&limit=200`,
      }),
    );
    expect(value.statusCode).toBe(200);
    const body = value.json<AttendanceSummaryResponse>();
    expect(body.totals.students).toBe(STUDENTS);
    expect(body.totals.sessions).toBe(STUDENTS);
    expect(ms).toBeLessThan(10_000);
    // A second read of an unchanged month only checks the fingerprint.
    const again = await timed(() =>
      hq.request({
        method: 'GET',
        url: `/api/v1/attendance-summaries?center_id=${a.centerId}&month=${month}&limit=200`,
      }),
    );
    expect(again.value.json<AttendanceSummaryResponse>().revision).toBe(body.revision);
    expect(again.ms).toBeLessThan(2000);
  }, 30_000);

  it('NFR-008 FR-084 the busiest Daily Register of the period answers in under 2 s', async () => {
    const { ms, value } = await timed(() =>
      hq.request({
        method: 'GET',
        url: `/api/v1/reports/daily-register?center_id=${a.centerId}&date=${months[MONTHS - 1]}-05`,
      }),
    );
    expect(value.statusCode).toBe(200);
    expect(value.json<DailyRegisterResponse>().totals.visits).toBeGreaterThan(100);
    expect(ms).toBeLessThan(2000);
  });
});
