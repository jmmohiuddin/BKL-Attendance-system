import { beforeAll, describe, expect, it } from 'vitest';
import type { StudentDetail, TodayResponse } from '@bkl/contracts';
import { useTestApp } from '../../core/testing/app.ts';
import { createCenter, createUser, getProgram } from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';

/**
 * FR-062 / TC-STU-004: incomplete (draft) student records are visible to staff on the Today screen
 * as a count (`status_strip.incomplete_records_count`), scoped to the center, so they get finished.
 */
describe('FR-062 Today shows the number of incomplete student records', () => {
  const ctx = useTestApp();
  let c1: string;
  let c2: string;
  let math: string;
  let lead1: TestSession;
  let lead2: TestSession;
  let staff1: TestSession;
  let n = 0;

  const draft = async (s: TestSession, center: string) => {
    const res = await s.request({
      method: 'POST',
      url: '/api/v1/students',
      payload: {
        display_name: `Draft Child ${++n}`,
        short_display_name: `Draft${n}`,
        center_id: center,
        programs: [],
        draft: true,
        confirm_not_duplicate: true,
      },
    });
    expect(res.statusCode, res.body).toBe(201);
    return res.json<StudentDetail>();
  };

  const incomplete = async (s: TestSession, center: string) => {
    const r = await s.request({ method: 'GET', url: `/api/v1/centers/${center}/today` });
    expect(r.statusCode, r.body).toBe(200);
    return r.json<TodayResponse>().status_strip.incomplete_records_count;
  };

  beforeAll(async () => {
    c1 = (await createCenter(ctx.ownerDb)).centerId;
    c2 = (await createCenter(ctx.ownerDb)).centerId;
    math = await getProgram(ctx.ownerDb, 'MATH');
    const lead = (center: string) =>
      createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_lead', centerId: center }],
        mfa: true,
      });
    lead1 = await signIn(ctx.app, ctx.ownerDb, await lead(c1));
    lead2 = await signIn(ctx.app, ctx.ownerDb, await lead(c2));
    staff1 = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_staff', centerId: c1 }],
      }),
    );
  });

  it('TC-STU-004 FR-062 drafts at the center are counted on Today; other centers are not', async () => {
    expect(await incomplete(staff1, c1)).toBe(0);
    const a = await draft(lead1, c1);
    await draft(lead1, c1);
    await draft(lead2, c2);
    expect(await incomplete(staff1, c1)).toBe(2);
    expect(await incomplete(lead2, c2)).toBe(1);

    // Completing a draft (enrol, then activate) takes it off the count.
    const e = await lead1.request({
      method: 'POST',
      url: `/api/v1/students/${a.student_id}/enrollments`,
      payload: { program_id: math, start_date: '2026-11-15' },
    });
    expect(e.statusCode, e.body).toBe(201);
    const cur = await lead1.request({ method: 'GET', url: `/api/v1/students/${a.student_id}` });
    const act = await lead1.request({
      method: 'PATCH',
      url: `/api/v1/students/${a.student_id}`,
      payload: { version: cur.json<StudentDetail>().version, status: 'active' },
    });
    expect(act.statusCode, act.body).toBe(200);
    expect(await incomplete(staff1, c1)).toBe(1);
  });

  it("FR-062 API-005 another center's Today is not reachable (404)", async () => {
    const r = await lead2.request({ method: 'GET', url: `/api/v1/centers/${c1}/today` });
    expect(r.statusCode).toBe(404);
  });
});
