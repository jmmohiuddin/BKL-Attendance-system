import { beforeAll, describe, expect, it } from 'vitest';
import type { Session, UnresolvedReportResponse } from '@bkl/contracts';
import { localTime } from '../../core/time/index.ts';
import { useTestApp } from '../../core/testing/app.ts';
import {
  createCenter,
  createCredential,
  createDevice,
  createStudent,
  createUser,
  type TestUser,
} from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';
import { sweepCenter } from '../attendance/day-close.ts';
import { newId } from '../attendance/repo.ts';

/**
 * FR-085 acceptance: the Unresolved Visits report matches the review queue count. Both use the one
 * shared definition (attendance/repo.ts isUnresolvedRow / UNRESOLVED_SQL), and 'confirm' can no
 * longer take an Incomplete visit out of the queue while it stays unresolved in the report (FR-056).
 */

function noonZone(now = new Date()): string {
  const offset = 12 - now.getUTCHours();
  if (offset === 0) return 'Etc/UTC';
  return offset > 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`;
}
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);

describe('FR-085 the Unresolved Visits report matches the review queue', () => {
  const ctx = useTestApp();
  let admin: TestUser;
  let lead: TestSession;
  let centerId: string;
  let zone: string;
  let device: { deviceId: string; token: string };
  let seq = 1;

  const setSetting = (key: string, value: unknown) =>
    ctx.ownerDb.query(
      `INSERT INTO configuration (center_id, key, value, changed_by) VALUES ($1, $2, $3, $4)`,
      [centerId, key, JSON.stringify(value), admin.userId],
    );

  beforeAll(async () => {
    admin = await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'hq_admin' }], mfa: true });
    zone = noonZone();
    centerId = (await createCenter(ctx.ownerDb, { timeZone: zone })).centerId;
    const d = await createDevice(ctx.ownerDb, { centerId });
    device = { deviceId: d.deviceId, token: d.token! };
    await setSetting('clock_tolerance_s', 3600);
    await setSetting('max_stay_min', 30);
    const leadUser = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId }],
      mfa: true,
    });
    lead = await signIn(ctx.app, ctx.ownerDb, leadUser);
  });

  async function student() {
    const { studentId } = await createStudent(ctx.ownerDb, { centerId, createdBy: admin.userId });
    const { value } = await createCredential(ctx.ownerDb, ctx.config, {
      studentId,
      centerId,
      createdBy: admin.userId,
    });
    return { studentId, value };
  }

  async function scan(value: string, at: Date) {
    const eventId = newId();
    const r = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: { authorization: `Bearer ${device.token}`, 'idempotency-key': eventId },
      payload: {
        event_id: eventId,
        station_id: device.deviceId,
        occurred_at: at.toISOString(),
        sequence: seq++,
        value,
      },
    });
    expect(r.statusCode, r.body).toBe(200);
  }

  const sessionOf = async (studentId: string) =>
    (
      await ctx.ownerDb.query<{ session_id: string; version: number; state: string }>(
        `SELECT session_id, version, state FROM attendance_session WHERE student_id = $1`,
        [studentId],
      )
    ).rows[0]!;

  const resolve = (sessionId: string, body: Record<string, unknown>) =>
    lead.request({
      method: 'POST',
      url: `/api/v1/sessions/${sessionId}/resolution`,
      payload: body,
    });

  const queueIds = async () => {
    const r = await lead.request({
      method: 'GET',
      url: `/api/v1/centers/${centerId}/unresolved-visits?limit=100`,
    });
    expect(r.statusCode, r.body).toBe(200);
    return r.json<{ items: Session[] }>().items.map((i) => i.session_id);
  };
  const report = async () => {
    const r = await lead.request({
      method: 'GET',
      url: `/api/v1/reports/unresolved-visits?center_id=${centerId}`,
    });
    expect(r.statusCode, r.body).toBe(200);
    return r.json<UnresolvedReportResponse>();
  };

  it('TC-RPT-003 FR-085 FR-056 incomplete, long-stay, confirmed and departure-unknown visits: report total equals queue length', async () => {
    // Long stays: closed visits over max_stay_min (30) are flagged Needs review.
    const longA = await student();
    const longB = await student();
    for (const s of [longA, longB]) {
      await scan(s.value, minutesAgo(55));
      await scan(s.value, minutesAgo(1));
    }
    // Three visits left open, then day-closed to Incomplete.
    const incomplete = await student();
    const unknown = await student();
    const triedConfirm = await student();
    for (const s of [incomplete, unknown, triedConfirm]) await scan(s.value, minutesAgo(50));
    await setSetting('day_close_local', localTime(minutesAgo(1), zone));
    await sweepCenter(ctx.appDb, ctx.app.services.settings, centerId, new Date(), {
      flagLongStays: false,
    });
    expect((await sessionOf(incomplete.studentId)).state).toBe('incomplete');

    // A long stay confirmed by the lead leaves both lists.
    const b = await sessionOf(longB.studentId);
    const confirmed = await resolve(b.session_id, {
      resolution: 'confirm',
      reason_code: 'staff_error',
      version: b.version,
    });
    expect(confirmed.statusCode, confirmed.body).toBe(200);

    // Departure unknown settles an Incomplete visit: it leaves both lists.
    const u = await sessionOf(unknown.studentId);
    expect(
      (
        await resolve(u.session_id, {
          resolution: 'departure_unknown',
          reason_code: 'forgot_sheet',
          version: u.version,
        })
      ).statusCode,
    ).toBe(200);

    // 'confirm' cannot settle a missing departure (it used to drop the visit from the queue only).
    const t = await sessionOf(triedConfirm.studentId);
    const refused = await resolve(t.session_id, {
      resolution: 'confirm',
      reason_code: 'staff_error',
      version: t.version,
    });
    expect(refused.statusCode).toBe(409);
    expect(refused.json<{ code: string }>().code).toBe('departure_required');

    // A visit confirmed before this rule existed (Incomplete, Needs review cleared, departure not
    // settled) is still unresolved, and now in the queue as well as the report.
    const legacy = await student();
    await scan(legacy.value, minutesAgo(45));
    await sweepCenter(ctx.appDb, ctx.app.services.settings, centerId, new Date(), {
      flagLongStays: false,
    });
    const l = await sessionOf(legacy.studentId);
    await ctx.ownerDb.query(
      `UPDATE attendance_session SET flags = array_remove(flags, 'needs_review') WHERE session_id = $1`,
      [l.session_id],
    );

    const queue = await queueIds();
    const rep = await report();
    const expected = [
      (await sessionOf(longA.studentId)).session_id,
      (await sessionOf(incomplete.studentId)).session_id,
      t.session_id,
      l.session_id,
    ];
    expect(queue.sort()).toEqual([...expected].sort());
    expect(rep.total).toBe(queue.length);
    expect(rep.items.map((i) => i.session_id).sort()).toEqual([...queue].sort());
  });
  it('FR-085 FR-056 an Incomplete visit already marked departure-unknown and re-flagged for review can be confirmed; lists stay equal', async () => {
    const s = await student();
    await scan(s.value, minutesAgo(40));
    await setSetting('day_close_local', localTime(minutesAgo(1), zone));
    await sweepCenter(ctx.appDb, ctx.app.services.settings, centerId, new Date(), {
      flagLongStays: false,
    });
    let v = await sessionOf(s.studentId);
    expect(v.state).toBe('incomplete');
    const unknown = await resolve(v.session_id, {
      resolution: 'departure_unknown',
      reason_code: 'forgot_sheet',
      version: v.version,
    });
    expect(unknown.statusCode, unknown.body).toBe(200);
    // Re-flagged later (e.g. a sync conflict on the same day): back in both lists.
    await ctx.ownerDb.query(
      `UPDATE attendance_session SET flags = array_append(flags, 'needs_review'), version = version + 1
        WHERE session_id = $1`,
      [v.session_id],
    );
    expect(await queueIds()).toContain(v.session_id);
    v = await sessionOf(s.studentId);
    const ok = await resolve(v.session_id, {
      resolution: 'confirm',
      reason_code: 'staff_error',
      version: v.version,
    });
    expect(ok.statusCode, ok.body).toBe(200);
    const queue = await queueIds();
    expect(queue).not.toContain(v.session_id);
    const rep = await report();
    expect(rep.total).toBe(queue.length);
    expect(rep.items.map((i) => i.session_id)).not.toContain(v.session_id);
  });
});
