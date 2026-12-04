import { beforeAll, describe, expect, it } from 'vitest';
import { attendanceEventV1Schema } from '@bkl/contracts';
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
 * FR-112 invariant: every closed session has exactly one closing outbox row with schema_version
 * attendance.event.v1, whatever path closed it. The closing row is the row where the session leaves
 * the Open state (payload state closed or incomplete, the previous row of the session Open):
 *
 *   path                                   closing event_type             payload source
 *   live departure scan                    attendance.session.closed      scan
 *   offline replay (departure in a batch)  attendance.session.closed      scan
 *   staff departure on an open visit       attendance.session.closed      staff
 *   day close (no departure, Incomplete)   attendance.session.corrected   system
 *
 * Later changes of a closed session (corrections, resolutions) add attendance.session.corrected rows
 * that are not closing rows; the session still has exactly one closing row.
 */

function noonZone(now = new Date()): string {
  const offset = 12 - now.getUTCHours();
  if (offset === 0) return 'Etc/UTC';
  return offset > 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`;
}
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);

interface OutboxRow {
  event_type: string;
  schema_version: string;
  payload: { state: string; source: string; revision: number; schema_version: string };
}

describe('FR-112 one closing outbox row per closed session on every path', () => {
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
    lead = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_lead', centerId }],
        mfa: true,
      }),
    );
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

  const envelope = (value: string, at: Date, offline = false) => ({
    event_id: newId(),
    station_id: device.deviceId,
    occurred_at: at.toISOString(),
    sequence: seq++,
    value,
    ...(offline ? { offline: true, provisional_outcome: 'arrival' } : {}),
  });

  async function post(payload: object, key: string) {
    const r = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: { authorization: `Bearer ${device.token}`, 'idempotency-key': key },
      payload,
    });
    expect(r.statusCode, r.body).toBe(200);
  }
  const scan = async (value: string, at: Date) => {
    const e = envelope(value, at);
    await post(e, e.event_id);
  };

  const sessionOf = async (studentId: string) =>
    (
      await ctx.ownerDb.query<{ session_id: string; version: number; state: string }>(
        `SELECT session_id, version, state FROM attendance_session WHERE student_id = $1`,
        [studentId],
      )
    ).rows[0]!;

  const outboxOf = async (sessionId: string) =>
    (
      await ctx.ownerDb.query<OutboxRow>(
        `SELECT event_type, schema_version, payload FROM outbox WHERE aggregate_id = $1
          ORDER BY (payload ->> 'revision')::int, created_at, outbox_id`,
        [sessionId],
      )
    ).rows;

  /** Rows where the session leaves Open (the previous row of the same session is Open). */
  const closingRows = (rows: OutboxRow[]) =>
    rows.filter(
      (r, i) => r.payload.state !== 'open' && i > 0 && rows[i - 1]!.payload.state === 'open',
    );

  it('TC-API-003 FR-112 API-015 live, offline replay, staff and day-close closes each emit exactly one closing row', async () => {
    const live = await student();
    await scan(live.value, minutesAgo(50));
    await scan(live.value, minutesAgo(10));

    const offline = await student();
    await post(
      {
        batch: [
          envelope(offline.value, minutesAgo(48), true),
          { ...envelope(offline.value, minutesAgo(12), true), provisional_outcome: 'departure' },
        ],
      },
      newId(),
    );

    const staffClosed = await student();
    await scan(staffClosed.value, minutesAgo(46));
    const sc = await sessionOf(staffClosed.studentId);
    const departed = await lead.request({
      method: 'POST',
      url: `/api/v1/sessions/${sc.session_id}/resolution`,
      payload: {
        resolution: 'departure_known',
        departure_time: minutesAgo(5).toISOString(),
        source: 'staff',
        reason_code: 'missed_scan',
        version: sc.version,
      },
    });
    expect(departed.statusCode, departed.body).toBe(200);

    const dayClosed = await student();
    await scan(dayClosed.value, minutesAgo(44));
    await setSetting('day_close_local', localTime(minutesAgo(1), zone));
    await sweepCenter(ctx.appDb, ctx.app.services.settings, centerId, new Date(), {
      flagLongStays: false,
    });
    // A later staff decision on the closed visit adds a corrected row, not a second closing row.
    const dc = await sessionOf(dayClosed.studentId);
    expect(dc.state).toBe('incomplete');
    const resolved = await lead.request({
      method: 'POST',
      url: `/api/v1/sessions/${dc.session_id}/resolution`,
      payload: {
        resolution: 'departure_unknown',
        reason_code: 'forgot_sheet',
        version: dc.version,
      },
    });
    expect(resolved.statusCode, resolved.body).toBe(200);

    const expected: Array<[string, string, string, string]> = [
      [live.studentId, 'attendance.session.closed', 'closed', 'scan'],
      [offline.studentId, 'attendance.session.closed', 'closed', 'scan'],
      [staffClosed.studentId, 'attendance.session.closed', 'closed', 'staff'],
      [dayClosed.studentId, 'attendance.session.corrected', 'incomplete', 'system'],
    ];
    for (const [studentId, type, state, source] of expected) {
      const s = await sessionOf(studentId);
      expect(s.state, studentId).toBe(state);
      const rows = await outboxOf(s.session_id);
      expect(rows[0]!.event_type).toBe('attendance.session.opened');
      for (const r of rows) {
        expect(r.schema_version).toBe('attendance.event.v1');
        expect(
          attendanceEventV1Schema.safeParse(r.payload).success,
          JSON.stringify(r.payload),
        ).toBe(true);
      }
      const closing = closingRows(rows);
      expect(closing, `${type} for ${state}`).toHaveLength(1);
      expect(closing[0]).toMatchObject({ event_type: type, payload: { state, source } });
    }
    // The day-closed visit also carries the later resolution, which is not a closing row.
    const dcRows = await outboxOf(dc.session_id);
    expect(dcRows.map((r) => r.event_type)).toEqual([
      'attendance.session.opened',
      'attendance.session.corrected',
      'attendance.session.corrected',
    ]);
  });
});
