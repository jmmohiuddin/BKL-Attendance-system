import { beforeAll, describe, expect, it } from 'vitest';
import {
  compareSemver,
  inUpdateWindow,
  parseSemver,
  stationVersionStatus,
  type FleetResponse,
  type HeartbeatResponse,
  type ScanResult,
} from '@bkl/contracts';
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
 * NFR-094 / OPS-015 / OPS-004 station-API version compatibility (TC-NFR-040 version-skew test,
 * TC-OPS-012). The minimum supported station version is the global setting `station_min_version`;
 * a station below it is refused on scans with 426 `station-outdated`, keeps its heartbeat (fleet
 * view) and learns the minimum from the heartbeat settings.
 */

type Problem = { type: string; status: number; code?: string; title: string };

describe('NFR-094 station version gate', () => {
  const ctx = useTestApp();
  let admin: TestUser;
  let tech: TestSession;
  let hq: TestSession;
  let lead: TestSession;
  let centerId: string;
  let device: { deviceId: string; token: string };
  let seq = 1;
  let value: string;
  let studentId: string;

  const scan = (headers: Record<string, string> = {}, payload: Record<string, unknown> = {}) => {
    const eventId = newId();
    return {
      eventId,
      res: ctx.app.inject({
        method: 'POST',
        url: '/api/v1/scans',
        headers: {
          authorization: `Bearer ${device.token}`,
          'idempotency-key': eventId,
          ...headers,
        },
        payload: {
          event_id: eventId,
          station_id: device.deviceId,
          occurred_at: new Date().toISOString(),
          sequence: seq++,
          value,
          ...payload,
        },
      }),
    };
  };

  const heartbeat = (appVersion: string, headers: Record<string, string> = {}) =>
    ctx.app.inject({
      method: 'POST',
      url: `/api/v1/devices/${device.deviceId}/heartbeat`,
      headers: { authorization: `Bearer ${device.token}`, ...headers },
      payload: {
        app_version: appVersion,
        queue_depth: 2,
        persistence_granted: true,
        scanner_mode: 'keyboard_wedge',
        readiness: 'ready',
        device_time: new Date().toISOString(),
      },
    });

  const setMinVersion = async (session: TestSession, version: string) => {
    const res = await session.request({
      method: 'PATCH',
      url: '/api/v1/settings/global',
      payload: { values: { station_min_version: version }, reason: 'Version skew test' },
    });
    // The gate reads the global settings through the short in-process cache; drop it.
    ctx.app.services.settings.invalidate();
    return res;
  };

  const scansOfEvent = async (eventId: string) =>
    (await ctx.ownerDb.query('SELECT 1 FROM raw_scan_event WHERE scan_id = $1', [eventId]))
      .rowCount;

  beforeAll(async () => {
    admin = await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'hq_admin' }], mfa: true });
    hq = await signIn(ctx.app, ctx.ownerDb, admin);
    tech = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'technical_admin', centerId: null }],
        mfa: true,
      }),
    );
    centerId = (await createCenter(ctx.ownerDb)).centerId;
    lead = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_lead', centerId }],
        mfa: true,
      }),
    );
    const d = await createDevice(ctx.ownerDb, { centerId, label: 'Desk' });
    device = { deviceId: d.deviceId, token: d.token! };
    studentId = (await createStudent(ctx.ownerDb, { centerId, createdBy: admin.userId })).studentId;
    value = (
      await createCredential(ctx.ownerDb, ctx.config, {
        studentId,
        centerId,
        createdBy: admin.userId,
      })
    ).value;
  });

  describe('semantic version rules (OPS-004)', () => {
    it('NFR-094 orders versions by semantic-version precedence', () => {
      const v = (s: string) => parseSemver(s)!;
      expect(compareSemver(v('1.4.0'), v('1.10.0'))).toBeLessThan(0);
      expect(compareSemver(v('2.0.0'), v('1.99.99'))).toBeGreaterThan(0);
      expect(compareSemver(v('1.0.0-rc.1'), v('1.0.0'))).toBeLessThan(0);
      expect(compareSemver(v('1.0.0-alpha'), v('1.0.0-alpha.1'))).toBeLessThan(0);
      expect(compareSemver(v('1.0.0-alpha.2'), v('1.0.0-alpha.10'))).toBeLessThan(0);
      expect(compareSemver(v('1.0.0+build.5'), v('1.0.0'))).toBe(0);
      expect(parseSemver('1.4')).toBeNull();
      expect(parseSemver('01.4.0')).toBeNull();
      expect(stationVersionStatus('1.3.9', '1.4.0')).toBe('outdated');
      expect(stationVersionStatus('1.4.0', '1.4.0')).toBe('supported');
      expect(stationVersionStatus('1', '1.4.0')).toBe('unknown');
      expect(stationVersionStatus(null, '1.4.0')).toBe('unknown');
    });

    it('OPS-015 update window may span midnight and is evaluated in the local time zone', () => {
      // 2026-12-03T16:00Z = 22:00 in Asia/Dhaka (UTC+6); 02:00Z = 08:00 Dhaka.
      expect(
        inUpdateWindow(Date.parse('2026-12-03T16:00:00Z'), 'Asia/Dhaka', '21:30', '07:30'),
      ).toBe(true);
      expect(
        inUpdateWindow(Date.parse('2026-12-03T02:00:00Z'), 'Asia/Dhaka', '21:30', '07:30'),
      ).toBe(false);
      expect(
        inUpdateWindow(Date.parse('2026-12-03T01:00:00Z'), 'Asia/Dhaka', '21:30', '07:30'),
      ).toBe(true);
      expect(
        inUpdateWindow(Date.parse('2026-12-03T08:00:00Z'), 'Asia/Dhaka', '13:00', '15:00'),
      ).toBe(true);
      expect(
        inUpdateWindow(Date.parse('2026-12-03T08:00:00Z'), 'Asia/Dhaka', '10:00', '10:00'),
      ).toBe(false);
    });
  });

  describe('setting station_min_version', () => {
    it('NFR-094 is seeded, global, and only accepts a semantic version (422 otherwise)', async () => {
      const bad = await setMinVersion(tech, 'latest');
      expect(bad.statusCode).toBe(422);
      const ok = await setMinVersion(tech, '0.1.0');
      expect(ok.statusCode).toBe(200);
      const audit = await ctx.ownerDb.query(
        `SELECT 1 FROM audit_event WHERE action = 'settings.changed' AND after_summary::text LIKE '%station_min_version%'`,
      );
      expect(audit.rowCount).toBeGreaterThan(0);
    });

    it('NFR-094 a Center Lead cannot change the minimum station version (403)', async () => {
      const res = await setMinVersion(lead, '9.0.0');
      expect(res.statusCode).toBe(403);
    });

    it('NFR-094 OPS-015 the heartbeat delivers the minimum version and the update window to the station', async () => {
      const res = await heartbeat('1.4.0');
      expect(res.statusCode).toBe(200);
      const body = res.json<HeartbeatResponse>();
      expect(body.settings.station_min_version).toBe('0.1.0');
      expect(body.settings.station_update_from).toBe('21:30');
      expect(body.settings.station_update_to).toBe('07:30');
    });
  });

  describe('version-skew test (TC-NFR-040)', () => {
    beforeAll(async () => {
      expect((await setMinVersion(hq, '1.4.0')).statusCode).toBe(200);
    });

    it('TC-NFR-040 NFR-094 a station below the minimum is refused with 426 station-outdated and nothing is recorded', async () => {
      const { eventId, res } = scan({ 'x-bkl-station-version': '1.3.9' });
      const r = await res;
      expect(r.statusCode).toBe(426);
      expect(r.headers['content-type']).toContain('application/problem+json');
      expect(r.headers['x-bkl-min-station-version']).toBe('1.4.0');
      const p = r.json<Problem>();
      expect(p.type).toMatch(/\/problems\/station-outdated$/);
      expect(p.code).toBe('station_outdated');
      expect(await scansOfEvent(eventId)).toBe(0);
      const sessions = await ctx.ownerDb.query(
        'SELECT 1 FROM attendance_session WHERE student_id = $1',
        [studentId],
      );
      expect(sessions.rowCount).toBe(0);
    });

    it('TC-NFR-040 NFR-094 a whole batch from an outdated station is refused before validation (incompatible format)', async () => {
      const r = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/scans',
        headers: {
          authorization: `Bearer ${device.token}`,
          'idempotency-key': newId(),
          'x-bkl-station-version': '1.0.0',
        },
        // An older envelope format the current schema would reject with 400.
        payload: { batch: [{ id: 'old-format', code: value }] },
      });
      expect(r.statusCode).toBe(426);
    });

    it('TC-NFR-040 NFR-094 the same scan is accepted once the station runs a supported version (scans kept by the station are not lost)', async () => {
      const eventId = newId();
      const payload = {
        event_id: eventId,
        station_id: device.deviceId,
        occurred_at: new Date().toISOString(),
        sequence: seq++,
        value,
        offline: true,
      };
      const send = (version: string) =>
        ctx.app.inject({
          method: 'POST',
          url: '/api/v1/scans',
          headers: {
            authorization: `Bearer ${device.token}`,
            'idempotency-key': eventId,
            'x-bkl-station-version': version,
          },
          payload,
        });
      expect((await send('1.3.0')).statusCode).toBe(426);
      const ok = await send('1.4.0');
      expect(ok.statusCode).toBe(200);
      expect(ok.json<ScanResult>().outcome).toBe('arrival');
      expect(await scansOfEvent(eventId)).toBe(1);
      // A newer station (pre-release of the next version) is supported too.
      const { res } = scan({ 'x-bkl-station-version': '1.5.0-rc.1' });
      expect((await res).statusCode).toBe(200);
    });

    it('NFR-094 an invalid version header is refused with 400 (never silently accepted)', async () => {
      const { res } = scan({ 'x-bkl-station-version': 'v1.4' });
      const r = await res;
      expect(r.statusCode).toBe(400);
      expect(r.json<Problem>().code).toBe('station_version_invalid');
    });

    it('NFR-094 a build without the header is judged by the version it last reported', async () => {
      // Stations that predate the header report app_version in every heartbeat.
      expect((await heartbeat('1.2.0')).statusCode).toBe(200);
      expect((await scan().res).statusCode).toBe(426);
      expect((await heartbeat('1.4.1')).statusCode).toBe(200);
      expect((await scan().res).statusCode).toBe(200);
    });

    it('NFR-094 a station that never reported a semantic version is not blocked (cannot be proven outdated)', async () => {
      const d = await createDevice(ctx.ownerDb, { centerId, label: 'Old desk' });
      await ctx.ownerDb.query(`UPDATE device SET app_version = NULL WHERE device_id = $1`, [
        d.deviceId,
      ]);
      const eventId = newId();
      const r = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/scans',
        headers: { authorization: `Bearer ${d.token}`, 'idempotency-key': eventId },
        payload: {
          event_id: eventId,
          station_id: d.deviceId,
          occurred_at: new Date().toISOString(),
          sequence: 1,
          value: 'UNKNOWNCODE1',
        },
      });
      expect(r.statusCode).toBe(200);
    });

    it('NFR-094 OPS-015 an outdated station keeps its heartbeat (stays visible) and reads its roster', async () => {
      const hb = await heartbeat('1.0.0', { 'x-bkl-station-version': '1.0.0' });
      expect(hb.statusCode).toBe(200);
      expect(hb.json<HeartbeatResponse>().settings.station_min_version).toBe('1.4.0');
      const roster = await ctx.app.inject({
        method: 'GET',
        url: `/api/v1/devices/${device.deviceId}/roster`,
        headers: { authorization: `Bearer ${device.token}`, 'x-bkl-station-version': '1.0.0' },
      });
      expect(roster.statusCode).toBe(200);
    });

    it('NFR-094 FR-083 the fleet view marks outdated stations and counts them (center scoped)', async () => {
      await heartbeat('1.0.0');
      const res = await tech.request({ method: 'GET', url: '/api/v1/ops/fleet' });
      expect(res.statusCode).toBe(200);
      const fleet = res.json<FleetResponse>();
      expect(fleet.min_supported_version).toBe('1.4.0');
      const mine = fleet.items.find((i) => i.device_id === device.deviceId)!;
      expect(mine.app_version).toBe('1.0.0');
      expect(mine.version_status).toBe('outdated');
      expect(fleet.summary.outdated).toBeGreaterThanOrEqual(1);
      const own = await lead.request({ method: 'GET', url: '/api/v1/ops/fleet' });
      expect(own.statusCode).toBe(200);
      expect(new Set(own.json<FleetResponse>().items.map((i) => i.center_id))).toEqual(
        new Set([centerId]),
      );
    });

    it('NFR-094 staff requests are never gated by the station version header', async () => {
      const res = await hq.request({
        method: 'PATCH',
        url: '/api/v1/settings/global',
        headers: { 'x-bkl-station-version': '0.0.1' },
        payload: { values: { station_min_version: '1.4.0' }, reason: 'Staff not gated' },
      });
      expect(res.statusCode).toBe(200);
    });

    it('NFR-094 lowering the minimum (rollback) lets the older station submit again', async () => {
      expect((await setMinVersion(tech, '1.0.0')).statusCode).toBe(200);
      const { res } = scan({ 'x-bkl-station-version': '1.0.0' });
      expect((await res).statusCode).toBe(200);
    });
  });
});
