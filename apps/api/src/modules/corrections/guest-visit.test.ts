import { beforeAll, describe, expect, it } from 'vitest';
import type { ScanResult } from '@bkl/contracts';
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
import { newId } from '../attendance/repo.ts';

/**
 * BR-ATT-004 / FR-017 / OQ-019 "Visiting allowed: No (default)": other-center scans are always
 * rejected. With the center setting visiting_allowed on, staff may record a guest visit manually for
 * an active student of another center, with a written note; the visit is flagged 'guest' and
 * Needs review. Off (the default), manual entry for such a student is refused.
 */

function noonZone(now = new Date()): string {
  const offset = 12 - now.getUTCHours();
  if (offset === 0) return 'Etc/UTC';
  return offset > 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`;
}
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);

describe('BR-ATT-004 guest visits behind the visiting_allowed switch', () => {
  const ctx = useTestApp();
  let admin: TestUser;
  let staffA: TestSession;
  let centerA: string;
  let centerB: string;
  let stationA: { deviceId: string; token: string };

  const setSetting = (center: string, key: string, value: unknown) =>
    ctx.ownerDb.query(
      `INSERT INTO configuration (center_id, key, value, changed_by) VALUES ($1, $2, $3, $4)`,
      [center, key, JSON.stringify(value), admin.userId],
    );

  beforeAll(async () => {
    admin = await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'hq_admin' }], mfa: true });
    const zone = noonZone();
    centerA = (await createCenter(ctx.ownerDb, { timeZone: zone })).centerId;
    centerB = (await createCenter(ctx.ownerDb, { timeZone: zone })).centerId;
    const d = await createDevice(ctx.ownerDb, { centerId: centerA });
    stationA = { deviceId: d.deviceId, token: d.token! };
    staffA = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_staff', centerId: centerA }],
      }),
    );
  });

  async function studentOfB() {
    const { studentId } = await createStudent(ctx.ownerDb, {
      centerId: centerB,
      createdBy: admin.userId,
    });
    const { value } = await createCredential(ctx.ownerDb, ctx.config, {
      studentId,
      centerId: centerB,
      createdBy: admin.userId,
    });
    return { studentId, value };
  }

  const addArrival = (studentId: string, extra: Record<string, unknown> = {}) =>
    staffA.request({
      method: 'POST',
      url: '/api/v1/corrections',
      payload: {
        type: 'add_arrival',
        center_id: centerA,
        student_id: studentId,
        arrival_time: minutesAgo(30).toISOString(),
        reason_code: 'missed_scan',
        ...extra,
      },
    });

  const sessionsAt = async (studentId: string) =>
    (
      await ctx.ownerDb.query<{
        session_id: string;
        center_id: string;
        state: string;
        flags: string[];
        version: number;
      }>(
        `SELECT session_id, center_id, state, flags, version FROM attendance_session
          WHERE student_id = $1 ORDER BY arrival_time`,
        [studentId],
      )
    ).rows;

  it('BR-ATT-004 FR-017 visiting not allowed (default): a manual visit for another center’s student is refused', async () => {
    const s = await studentOfB();
    const r = await addArrival(s.studentId, { note: 'Visiting from the other center today' });
    expect(r.statusCode, r.body).toBe(422);
    expect(r.json<{ code: string }>().code).toBe('student_not_at_center');
    expect(await sessionsAt(s.studentId)).toEqual([]);
  });

  it('BR-ATT-004 FR-017 visiting allowed: a guest visit needs a note, is flagged guest and needs review; scans stay rejected', async () => {
    await setSetting(centerA, 'visiting_allowed', true);
    const s = await studentOfB();

    // Scans of another center's student are rejected whatever the switch says.
    const eventId = newId();
    const scan = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: { authorization: `Bearer ${stationA.token}`, 'idempotency-key': eventId },
      payload: {
        event_id: eventId,
        station_id: stationA.deviceId,
        occurred_at: new Date().toISOString(),
        sequence: 1,
        value: s.value,
      },
    });
    expect(scan.json<ScanResult>().outcome).toBe('other_center');

    const noNote = await addArrival(s.studentId);
    expect(noNote.statusCode, noNote.body).toBe(422);
    expect(noNote.json<{ code: string }>().code).toBe('guest_note_required');

    const ok = await addArrival(s.studentId, { note: 'Visiting while her center is closed' });
    expect(ok.statusCode, ok.body).toBe(201);
    const [visit] = await sessionsAt(s.studentId);
    expect(visit).toMatchObject({ center_id: centerA, state: 'open' });
    expect(visit!.flags).toEqual(expect.arrayContaining(['manual', 'guest', 'needs_review']));

    // The departure is recorded like any other; the visit stays a guest visit for review.
    const dep = await staffA.request({
      method: 'POST',
      url: '/api/v1/corrections',
      payload: {
        type: 'add_departure',
        session_id: visit!.session_id,
        departure_time: minutesAgo(5).toISOString(),
        version: visit!.version,
        reason_code: 'missed_scan',
      },
    });
    expect(dep.statusCode, dep.body).toBe(201);
    const [closed] = await sessionsAt(s.studentId);
    expect(closed!.state).toBe('closed');
    expect(closed!.flags).toEqual(expect.arrayContaining(['guest', 'needs_review']));
    const queue = await staffA.request({
      method: 'GET',
      url: `/api/v1/centers/${centerA}/unresolved-visits`,
    });
    expect(
      queue
        .json<{ items: Array<{ session_id: string; flags: string[] }> }>()
        .items.find((i) => i.session_id === visit!.session_id)?.flags,
    ).toContain('guest');
    // Both changes are correction records, audited in their own transaction (DATA-008).
    const corrections = await ctx.ownerDb.query<{ correction_id: string }>(
      `SELECT correction_id FROM correction WHERE center_id = $1 AND student_id = $2`,
      [centerA, s.studentId],
    );
    expect(corrections.rows).toHaveLength(2);
    const audit = await ctx.ownerDb.query(
      `SELECT 1 FROM audit_event WHERE center_id = $1 AND object_id = ANY($2::uuid[])`,
      [centerA, corrections.rows.map((r) => r.correction_id)],
    );
    expect(audit.rows.length).toBeGreaterThanOrEqual(2);
  });

  it('BR-ATT-004 a guest must be an active student', async () => {
    await setSetting(centerA, 'visiting_allowed', true);
    const s = await studentOfB();
    await ctx.ownerDb.query(`UPDATE student SET status = 'inactive' WHERE student_id = $1`, [
      s.studentId,
    ]);
    const r = await addArrival(s.studentId, { note: 'Visiting from the other center today' });
    expect(r.statusCode, r.body).toBe(422);
    expect(r.json<{ code: string }>().code).toBe('student_inactive');
  });
});
