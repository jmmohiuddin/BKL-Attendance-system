import { beforeAll, describe, expect, it } from 'vitest';
import type { PresentListResponse, Session } from '@bkl/contracts';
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
import { sweepCenter } from './day-close.ts';
import { newId } from './repo.ts';

/**
 * BR-ATT-006 / BR-ATT-014 / FR-026: past the long-stay threshold OR the center's closing time an
 * Open visit shows 'Presence uncertain' (never closed with an invented time). The closing time is
 * the center setting closing_time_local (default null = long-stay threshold only, OQ-017).
 */

function noonZone(now = new Date()): string {
  const offset = 12 - now.getUTCHours();
  if (offset === 0) return 'Etc/UTC';
  return offset > 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`;
}
const minutesFromNow = (m: number) => new Date(Date.now() + m * 60_000);

describe('BR-ATT-006 presence uncertain after the center closing time', () => {
  const ctx = useTestApp();
  let admin: TestUser;
  let staff: TestSession;
  let centerId: string;
  let zone: string;
  let device: { deviceId: string; token: string };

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
    staff = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'center_staff', centerId }] }),
    );
  });

  const present = async () => {
    const r = await staff.request({ method: 'GET', url: `/api/v1/centers/${centerId}/present` });
    expect(r.statusCode, r.body).toBe(200);
    return r.json<PresentListResponse>().items;
  };
  const sessionView = async (sessionId: string) => {
    const r = await staff.request({ method: 'GET', url: `/api/v1/sessions/${sessionId}` });
    expect(r.statusCode, r.body).toBe(200);
    return r.json<Session>();
  };
  const attentionLongStay = async (sessionId: string) => {
    const r = await staff.request({ method: 'GET', url: `/api/v1/centers/${centerId}/attention` });
    expect(r.statusCode, r.body).toBe(200);
    return r
      .json<{ items: Array<{ kind: string; session_id: string | null }> }>()
      .items.filter((i) => i.kind === 'long_stay' && i.session_id === sessionId);
  };

  it('TC-DAY-003 BR-ATT-006 BR-ATT-014 FR-026 an Open visit under the threshold is present before closing time and presence uncertain after it', async () => {
    const { studentId } = await createStudent(ctx.ownerDb, { centerId, createdBy: admin.userId });
    const { value } = await createCredential(ctx.ownerDb, ctx.config, {
      studentId,
      centerId,
      createdBy: admin.userId,
    });
    const eventId = newId();
    const scan = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: { authorization: `Bearer ${device.token}`, 'idempotency-key': eventId },
      payload: {
        event_id: eventId,
        station_id: device.deviceId,
        occurred_at: minutesFromNow(-20).toISOString(),
        sequence: 1,
        value,
      },
    });
    expect(scan.statusCode, scan.body).toBe(200);

    // Default: no closing time; 20 minutes is far under the 3 h long-stay threshold.
    let [item] = await present();
    expect(item).toMatchObject({ student_id: studentId, presence_uncertain: false });
    const sessionId = item!.session_id;

    // Closing time later today: still present.
    await setSetting('closing_time_local', localTime(minutesFromNow(30), zone));
    [item] = await present();
    expect(item!.presence_uncertain).toBe(false);
    expect((await sessionView(sessionId)).presence_uncertain).toBe(false);
    expect(await attentionLongStay(sessionId)).toHaveLength(0);

    // Closing time has passed: presence uncertain in every view, the sweep flags it for review,
    // and the visit stays Open with no invented departure.
    await setSetting('closing_time_local', localTime(minutesFromNow(-2), zone));
    [item] = await present();
    expect(item!.presence_uncertain).toBe(true);
    const view = await sessionView(sessionId);
    expect(view).toMatchObject({ state: 'open', departure: null, presence_uncertain: true });
    expect(await attentionLongStay(sessionId)).toHaveLength(1);
    await sweepCenter(ctx.appDb, ctx.app.services.settings, centerId, new Date(), {
      flagLongStays: true,
    });
    const flags = (
      await ctx.ownerDb.query<{ flags: string[]; state: string }>(
        'SELECT flags, state FROM attendance_session WHERE session_id = $1',
        [sessionId],
      )
    ).rows[0]!;
    expect(flags.state).toBe('open');
    expect(flags.flags).toEqual(expect.arrayContaining(['presence_uncertain', 'needs_review']));
    expect(flags.flags).not.toContain('long_stay');
  });
});
