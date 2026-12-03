import { beforeAll, describe, expect, it } from 'vitest';
import type { ActivityListResponse, ScanResult } from '@bkl/contracts';
import { useTestApp } from '../../core/testing/app.ts';
import {
  createCenter,
  createCredential,
  createDevice,
  createStudent,
  createUser,
  type TestUser,
} from '../../core/testing/factories.ts';
import { signIn } from '../../core/testing/session.ts';
import { newId } from '../attendance/repo.ts';

/**
 * Performance finding F-1 (NFR-003): the activity feed looks up the raw scan behind each event by
 * primary key (LEFT JOIN LATERAL) instead of a set join on a computed key. These tests pin the
 * feed's meaning across that rewrite (FR-039, TC-FR-005): a system event that re-derives a scan's
 * meaning after an offline sync carries the source scan's masked value and station and the
 * `synced_late` mark; the superseded original stays visible with its status.
 */

function noonZone(now = new Date()): string {
  const offset = 12 - now.getUTCHours();
  if (offset === 0) return 'Etc/UTC';
  return offset > 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`;
}

const T0 = Date.now();
const minutesAgo = (m: number) => new Date(T0 - m * 60_000).toISOString();

describe('F-1 activity feed raw scan lookup (FR-039, TC-FR-005)', () => {
  const ctx = useTestApp();
  let admin: TestUser;

  beforeAll(async () => {
    admin = await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'hq_admin' }], mfa: true });
  });

  it('TC-FR-005 FR-039 NFR-003 a system re-derivation shows the source scan value, station and synced_late', async () => {
    const { centerId } = await createCenter(ctx.ownerDb, { timeZone: noonZone() });
    await ctx.ownerDb.query(
      `INSERT INTO configuration (center_id, key, value, changed_by) VALUES ($1, 'clock_tolerance_s', '3600', $2)`,
      [centerId, admin.userId],
    );
    const device = await createDevice(ctx.ownerDb, { centerId });
    const { studentId } = await createStudent(ctx.ownerDb, { centerId, createdBy: admin.userId });
    const { value } = await createCredential(ctx.ownerDb, ctx.config, {
      studentId,
      centerId,
      createdBy: admin.userId,
    });
    let seq = 1;
    const send = (body: Record<string, unknown>) =>
      ctx.app.inject({
        method: 'POST',
        url: '/api/v1/scans',
        headers: {
          authorization: `Bearer ${device.token}`,
          'idempotency-key': String(body.event_id),
        },
        payload: body,
      });
    const envelope = (at: string, extra: Record<string, unknown> = {}) => ({
      event_id: newId(),
      station_id: device.deviceId,
      occurred_at: at,
      sequence: seq++,
      value,
      ...extra,
    });

    // Online scan 10 min ago (arrival), then an offline scan from 40 min ago arrives: the online
    // scan is re-derived as a departure by a system event whose source_ref is the online scan id.
    const live = envelope(minutesAgo(10));
    expect((await send(live)).json<ScanResult>().outcome).toBe('arrival');
    const late = envelope(minutesAgo(40), { offline: true, provisional_outcome: 'arrival' });
    expect((await send(late)).statusCode).toBe(200);

    const { rows } = await ctx.ownerDb.query<{ attendance_event_id: string; device_id: string }>(
      `SELECT e.attendance_event_id, r.device_id
         FROM attendance_event e JOIN raw_scan_event r ON r.scan_id = e.source_ref::uuid
        WHERE e.source = 'system' AND e.scan_id IS NULL AND e.source_ref = $1`,
      [live.event_id],
    );
    expect(rows).toHaveLength(1);
    const systemEventId = rows[0]!.attendance_event_id;

    const lead = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId }],
      mfa: true,
    });
    const session = await signIn(ctx.app, ctx.ownerDb, lead);
    const res = await session.request({
      method: 'GET',
      url: `/api/v1/centers/${centerId}/activity?limit=50`,
    });
    expect(res.statusCode).toBe(200);
    const items = res.json<ActivityListResponse>().items;
    const masked = items.find((i) => i.activity_id === systemEventId);
    expect(masked).toMatchObject({
      kind: 'departure',
      source_mark: 'synced_late',
      event_status: 'effective',
      device_id: device.deviceId,
      student_id: studentId,
    });
    expect(masked!.value_masked).toMatch(new RegExp(`${value.slice(-2)}$`));
    expect(masked!.value_masked).not.toBe(value);

    // The superseded original arrival stays in the feed, marked by its status, as scanned.
    const original = items.find(
      (i) => i.kind === 'arrival' && i.event_status === 'superseded' && i.source_mark === 'scanned',
    );
    expect(original).toBeDefined();
    expect(original!.device_id).toBe(device.deviceId);
    // The offline arrival is shown as synced late, from its own raw scan.
    expect(
      items.find(
        (i) =>
          i.kind === 'arrival' && i.event_status === 'effective' && i.source_mark === 'synced_late',
      )?.device_id,
    ).toBe(device.deviceId);

    // Today embeds the same feed.
    const today = await session.request({
      method: 'GET',
      url: `/api/v1/centers/${centerId}/today`,
    });
    expect(today.statusCode).toBe(200);
    const recent = today.json<{ recent_activity: ActivityListResponse }>().recent_activity.items;
    expect(recent.find((i) => i.activity_id === systemEventId)?.source_mark).toBe('synced_late');
  });

  it('TC-FR-005 a staff entry has no raw scan: no value, no station, manual mark', async () => {
    const { centerId } = await createCenter(ctx.ownerDb, { timeZone: noonZone() });
    const { studentId } = await createStudent(ctx.ownerDb, { centerId, createdBy: admin.userId });
    const lead = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId }],
      mfa: true,
    });
    // A staff event with a UUID-shaped source_ref must not be mistaken for a re-derived scan.
    const { rows } = await ctx.ownerDb.query<{ attendance_event_id: string }>(
      `INSERT INTO attendance_event (center_id, student_id, type, effective_time, business_date,
                                     source, source_ref, rule_config_version, created_by)
       SELECT $1, $2, 'arrival', now() - interval '5 minutes',
              (now() AT TIME ZONE c.time_zone)::date, 'staff', $3, 1, $4
         FROM center c WHERE c.center_id = $1
       RETURNING attendance_event_id`,
      [centerId, studentId, newId(), lead.userId],
    );
    expect(rows).toHaveLength(1);
    const session = await signIn(ctx.app, ctx.ownerDb, lead);
    const items = (
      await session.request({ method: 'GET', url: `/api/v1/centers/${centerId}/activity` })
    ).json<ActivityListResponse>().items;
    expect(items.find((i) => i.activity_id === rows[0]!.attendance_event_id)).toMatchObject({
      source_mark: 'manual',
      value_masked: null,
      device_id: null,
    });
  });
});
