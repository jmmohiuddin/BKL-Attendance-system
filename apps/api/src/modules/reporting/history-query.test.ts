import pg from 'pg';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { HistoryListResponse } from '@bkl/contracts';
import { useTestApp } from '../../core/testing/app.ts';
import { createCredential, createStudent, createUser } from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';
import {
  at,
  daysAgo,
  seedSession,
  setupCenter,
  type ReportCenter,
} from '../../core/testing/reporting-fixtures.ts';

/**
 * History list query shape (WP-G3 follow-up; NFR-003, NFR-008, TC-PERF-005, TC-STF-003,
 * TC-STF-004, API-008, SEC-006). GET /history/sessions now reads each center's newest page through
 * attendance_session_center_arrival_idx (migration 0180) and merges the per-center pages, and a
 * search resolves the matching students first. These tests pin the contract that must not change:
 * the global newest-first order across centers, the keyset cursor across centers and equal arrival
 * times, the filters, the search alternatives and the center isolation, plus the plan itself.
 */

interface Captured {
  text: string;
  values: unknown[];
}

describe('history list query (TC-PERF-005)', () => {
  const ctx = useTestApp();
  let hq: TestSession;
  let a: ReportCenter;
  let b: ReportCenter;
  let ana: string;
  let bob: string;
  let other: string;
  let anaOldCode: string;
  let anaCode: string;
  let otherCode: string;
  const day = daysAgo(2);
  const day2 = daysAgo(1);

  beforeAll(async () => {
    const admin = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin' }],
      mfa: true,
    });
    hq = await signIn(ctx.app, ctx.ownerDb, admin);
    a = await setupCenter(ctx);
    b = await setupCenter(ctx);
    const student = async (centerId: string, displayName: string, shortName: string) =>
      (
        await createStudent(ctx.ownerDb, {
          centerId,
          createdBy: admin.userId,
          displayName,
          shortName,
        })
      ).studentId;
    ana = await student(a.centerId, 'Ana 100% Begum', 'Ana');
    bob = await student(a.centerId, 'Bob Khan', 'Bob');
    other = await student(b.centerId, 'Ana Rahman', 'Ana');
    await ctx.ownerDb.query(`UPDATE student SET student_number = 'NUM-7' WHERE student_id = $1`, [
      bob,
    ]);
    const code = async (studentId: string, centerId: string, value: string) =>
      (
        await createCredential(ctx.ownerDb, ctx.config, {
          studentId,
          centerId,
          createdBy: admin.userId,
          value,
        })
      ).value;
    anaOldCode = await code(ana, a.centerId, 'OLDCODE01');
    // The old code was replaced: a search by it still finds the visits (any assignment counts).
    await ctx.ownerDb.query(
      `UPDATE credential_assignment SET valid_to = now() WHERE student_id = $1 AND valid_to IS NULL`,
      [ana],
    );
    await ctx.ownerDb.query(
      `UPDATE scan_credential SET status = 'revoked' WHERE credential_id IN
         (SELECT credential_id FROM credential_assignment WHERE student_id = $1)`,
      [ana],
    );
    anaCode = await code(ana, a.centerId, 'NEWCODE02');
    otherCode = await code(other, b.centerId, 'BCODE003');

    const visit = (
      c: ReportCenter,
      studentId: string,
      date: string,
      time: string,
      end: string | null,
    ) =>
      seedSession(ctx.ownerDb, {
        centerId: c.centerId,
        studentId,
        deviceId: c.deviceId,
        arrival: at(date, time),
        departure: end ? at(date, end) : null,
        ...(end ? {} : { state: 'incomplete' as const, flags: ['needs_review'] }),
      });
    // Interleaved arrivals across the two centers, two pairs with the same arrival instant.
    await visit(a, ana, day, '09:00', '10:00');
    await visit(b, other, day, '09:30', '10:30');
    await visit(a, bob, day, '10:00', '11:00');
    await visit(b, other, day, '10:00', '12:00');
    await visit(a, bob, day, '11:00', null);
    await visit(a, ana, day2, '09:00', '09:45');
    await visit(b, other, day2, '09:00', '11:00');
    await visit(a, bob, day2, '12:00', '13:00');
    await ctx.ownerDb.query('ANALYZE attendance_session');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  const list = async (s: TestSession, query: string) => {
    const res = await s.request({ method: 'GET', url: `/api/v1/history/sessions?${query}` });
    expect(res.statusCode).toBe(200);
    return res.json<HistoryListResponse>();
  };

  /** Every page of a listing, following next_cursor. */
  const allPages = async (s: TestSession, query: string, limit: number) => {
    const ids: string[] = [];
    let cursor: string | null = null;
    let pages = 0;
    do {
      const body = await list(s, `${query}&limit=${limit}${cursor ? `&cursor=${cursor}` : ''}`);
      ids.push(...body.items.map((i) => i.session_id));
      cursor = body.next_cursor;
      pages++;
    } while (cursor && pages < 50);
    return ids;
  };

  /** The expected order straight from the table (owner connection, no RLS). */
  const expectedOrder = async (centers: string[], where = 'true') =>
    (
      await ctx.ownerDb.query<{ session_id: string }>(
        `SELECT session_id FROM attendance_session
          WHERE center_id = ANY ($1::uuid[]) AND business_date BETWEEN $2::date AND $3::date AND ${where}
          ORDER BY arrival_time DESC, session_id DESC`,
        [centers, day, day2],
      )
    ).rows.map((r) => r.session_id);

  it('TC-PERF-005 API-008 HQ without a center filter gets one newest-first order across centers', async () => {
    const want = await expectedOrder([a.centerId, b.centerId]);
    expect(want).toHaveLength(8);
    const first = await list(hq, `from=${day}&to=${day2}&limit=50`);
    const mine = first.items.filter(
      (i) => i.center_id === a.centerId || i.center_id === b.centerId,
    );
    expect(mine.map((i) => i.session_id)).toEqual(want);
  });

  it('TC-PERF-005 API-008 the cursor walks across centers and equal arrival times without gaps or repeats', async () => {
    const want = await expectedOrder([a.centerId, b.centerId]);
    for (const limit of [1, 2, 3]) {
      const got = (await allPages(hq, `from=${day}&to=${day2}`, limit)).filter((id) =>
        want.includes(id),
      );
      expect(got).toEqual(want);
    }
    const lead = await allPages(a.lead, `center_id=${a.centerId}&from=${day}&to=${day2}`, 2);
    expect(lead).toEqual(await expectedOrder([a.centerId]));
  });

  it('FR-042 state and source filters page correctly in the per-center path', async () => {
    const closed = await allPages(
      a.lead,
      `center_id=${a.centerId}&from=${day}&to=${day2}&state=closed`,
      1,
    );
    expect(closed).toEqual(await expectedOrder([a.centerId], `state = 'closed'`));
    const scanned = await allPages(
      a.lead,
      `center_id=${a.centerId}&from=${day}&to=${day2}&source=scanned`,
      2,
    );
    // Seeded scan visits without corrections or manual edges are all 'scanned'.
    expect(scanned).toEqual(await expectedOrder([a.centerId]));
    const manual = await list(
      a.lead,
      `center_id=${a.centerId}&from=${day}&to=${day2}&source=manual`,
    );
    expect(manual.items).toHaveLength(0);
    const flagged = await list(
      a.lead,
      `center_id=${a.centerId}&from=${day}&to=${day2}&flag=needs_review`,
    );
    expect(flagged.items.map((i) => i.student_id)).toEqual([bob]);
  });

  it('SEC-006 IMP-008 a center lead never sees the other center, with or without center_id', async () => {
    const own = await list(a.lead, `from=${day}&to=${day2}&limit=50`);
    expect(own.items.length).toBe(5);
    expect(own.items.every((i) => i.center_id === a.centerId)).toBe(true);
    const res = await a.lead.request({
      method: 'GET',
      url: `/api/v1/history/sessions?center_id=${b.centerId}`,
    });
    expect(res.statusCode).toBe(404);
  });

  it('TC-STF-003 FR-041 search by name fragment, student number and current or former code', async () => {
    const q = (term: string) =>
      list(a.lead, `center_id=${a.centerId}&from=${day}&to=${day2}&q=${encodeURIComponent(term)}`);
    const anaIds = await expectedOrder([a.centerId], `student_id = '${ana}'`);
    expect((await q('ana')).items.map((i) => i.session_id)).toEqual(anaIds);
    expect((await q('NUM-7')).items.map((i) => i.student_id)).toEqual([bob, bob, bob]);
    expect((await q(anaCode)).items.map((i) => i.session_id)).toEqual(anaIds);
    expect((await q(anaOldCode)).items.map((i) => i.session_id)).toEqual(anaIds);
    // LIKE wildcards in the term are literal: '%' matches only the name that contains it.
    expect(new Set((await q('100%')).items.map((i) => i.student_id))).toEqual(new Set([ana]));
    expect((await q('_')).items).toHaveLength(0);
    expect((await q('nobody-at-all')).items).toHaveLength(0);
  });

  it('SEC-006 search by another center code or name returns nothing for a center lead', async () => {
    const byCode = await list(a.lead, `from=${day}&to=${day2}&q=${otherCode}`);
    expect(byCode.items).toHaveLength(0);
    const byName = await list(a.lead, `from=${day}&to=${day2}&q=Rahman`);
    expect(byName.items).toHaveLength(0);
    const hqByName = await list(hq, `from=${day}&to=${day2}&q=Rahman`);
    expect(new Set(hqByName.items.map((i) => i.student_id))).toEqual(new Set([other]));
  });

  it('TC-STF-003 code search stays lead-only; Center Staff searching a code get no match', async () => {
    const staff = await list(a.staff, `center_id=${a.centerId}&q=${anaCode}`);
    expect(staff.items).toHaveLength(0);
  });

  it('FR-042 search combined with a student filter and paging', async () => {
    const both = await allPages(
      a.lead,
      `center_id=${a.centerId}&from=${day}&to=${day2}&student_id=${ana}&q=ana`,
      1,
    );
    expect(both).toEqual(await expectedOrder([a.centerId], `student_id = '${ana}'`));
    const none = await list(
      a.lead,
      `center_id=${a.centerId}&from=${day}&to=${day2}&student_id=${bob}&q=ana`,
    );
    expect(none.items).toHaveLength(0);
  });

  it('TC-PERF-005 NFR-003 the center page can be read in arrival order from the 0180 index, unsorted', async () => {
    const [q] = await captureSql(
      (text) => text.includes('CROSS JOIN LATERAL'),
      () => list(a.lead, `center_id=${a.centerId}&from=${daysAgo(364)}&to=${day2}&limit=50`),
    );
    // Sorting is disabled, so a Sort node remains only where no index can supply the order: the
    // merge of the per-center pages (at most limit + 1 rows per center). A center page that needed
    // a sort (for example center_id = ANY (...) on the index) would add a second one.
    const plan = await explain(q!, { noSort: true });
    expect(plan).toContain('attendance_session_center_arrival_idx');
    const sorts = plan.split('\n').filter((l) => /\bSort\b/.test(l) && !/Sort Key/.test(l));
    expect(sorts).toHaveLength(1);
  });

  // The session side of this plan (student index, measured in docs/qa/performance-report.md
  // section 10) is only meaningful on a large table; here the matching set itself is checked.
  it('TC-PERF-005 NFR-003 a code search resolves students by index probes, not per session', async () => {
    const [q] = await captureSql(
      (text) => text.includes(' UNION '),
      () => list(a.lead, `center_id=${a.centerId}&from=${daysAgo(364)}&to=${day2}&q=${anaCode}`),
    );
    const plan = await explain(q!);
    expect(plan).toMatch(/Index Scan using scan_credential_value_hash_key/);
    expect(plan).toMatch(/Index Scan using student_number_lookup_idx/);
    // The student alternatives are no longer tested row by row against the joined sessions.
    expect(plan).not.toMatch(/Join Filter: .*~~\*/);
    expect(plan).not.toMatch(/SubPlan[\s\S]*value_hash/);
  });

  it('TC-STF-003 FR-041 SEC-006 lead at one center and staff at another: code search covers only the lead center', async () => {
    // Review fix: without center_id the code alternative used to match credential assignments of
    // every visible center, so the staff role at B gained code search there.
    const mixedUser = await createUser(ctx.ownerDb, ctx.config, {
      roles: [
        { role: 'center_lead', centerId: a.centerId },
        { role: 'center_staff', centerId: b.centerId },
      ],
      mfa: true,
    });
    const mixed = await signIn(ctx.app, ctx.ownerDb, mixedUser);
    const range = `from=${day}&to=${day2}`;
    const byOtherCode = await list(mixed, `${range}&q=${otherCode}`);
    expect(byOtherCode.items).toHaveLength(0);
    const byOwnCode = await list(mixed, `${range}&q=${anaCode}`);
    expect(byOwnCode.items.map((i) => i.session_id)).toEqual(
      await expectedOrder([a.centerId], `student_id = '${ana}'`),
    );
    // Names stay searchable at both centers (staff may search by name).
    const byName = await list(mixed, `${range}&q=Rahman`);
    expect(new Set(byName.items.map((i) => i.student_id))).toEqual(new Set([other]));
    // With center_id = B the code search is refused for the staff role there.
    const atB = await list(mixed, `center_id=${b.centerId}&${range}&q=${otherCode}`);
    expect(atB.items).toHaveLength(0);
    // HQ (credentials.read everywhere) still finds the B code.
    const hqCode = await list(hq, `${range}&q=${otherCode}`);
    expect(new Set(hqCode.items.map((i) => i.student_id))).toEqual(new Set([other]));
  });

  it('DOC-017 SEC-006 Center Staff default range is clamped to staff_history_days in the per-center and search paths', async () => {
    const setDays = (days: number) =>
      ctx.ownerDb.query(
        `INSERT INTO configuration (center_id, key, value, changed_by)
         VALUES (NULL, 'staff_history_days', $1, (SELECT user_id FROM staff_user LIMIT 1))`,
        [JSON.stringify(days)],
      );
    await setDays(1);
    try {
      // Window = yesterday and today: the visits of `day` (two days ago) are outside it.
      const listed = await list(a.staff, `limit=50`);
      expect(listed.items.map((i) => i.session_id)).toEqual(
        await expectedOrder([a.centerId], `business_date >= '${day2}'`),
      );
      expect(listed.items.length).toBeGreaterThan(0);
      const searched = await list(a.staff, `q=ana&limit=50`);
      expect(searched.items.map((i) => i.session_id)).toEqual(
        await expectedOrder([a.centerId], `business_date >= '${day2}' AND student_id = '${ana}'`),
      );
      // An explicit start before the window is refused, as before.
      const res = await a.staff.request({
        method: 'GET',
        url: `/api/v1/history/sessions?center_id=${a.centerId}&from=${day}`,
      });
      expect(res.statusCode).toBe(403);
      expect(res.json<{ code: string }>().code).toBe('history_limit');
    } finally {
      await setDays(30);
    }
  });

  /** Parameterised statements the API sent while `run` ran (pg client spy, calls pass through). */
  async function captureSql(
    match: (text: string) => boolean,
    run: () => Promise<unknown>,
  ): Promise<Captured[]> {
    const spy = vi.spyOn(pg.Client.prototype, 'query');
    try {
      await run();
      const out: Captured[] = [];
      for (const call of spy.mock.calls as unknown[][]) {
        const [text, values] = call;
        if (typeof text === 'string' && Array.isArray(values) && match(text)) {
          out.push({ text, values: values as unknown[] });
        }
      }
      expect(out).toHaveLength(1);
      return out;
    } finally {
      spy.mockRestore();
    }
  }

  /** EXPLAIN of a captured statement with sequential scans disabled (tiny tables otherwise win). */
  async function explain(q: Captured, opts: { noSort?: boolean } = {}): Promise<string> {
    const client = await ctx.ownerDb.connect();
    try {
      await client.query('BEGIN');
      await client.query('SET LOCAL enable_seqscan = off');
      await client.query('SET LOCAL enable_bitmapscan = off');
      if (opts.noSort) await client.query('SET LOCAL enable_sort = off');
      const { rows } = await client.query<{ 'QUERY PLAN': string }>(`EXPLAIN ${q.text}`, q.values);
      return rows.map((r) => r['QUERY PLAN']).join('\n');
    } finally {
      await client.query('ROLLBACK');
      client.release();
    }
  }
});
