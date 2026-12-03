import { createHash, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type {
  Device,
  DevicePairingCodeResponse,
  DeviceReplacementResponse,
  HeartbeatResponse,
  RosterResponse,
  StationEnrolmentRedeemResponse,
} from '@bkl/contracts';
import { rosterValueHash } from '../../core/crypto/index.ts';
import { useTestApp } from '../../core/testing/app.ts';
import {
  createCenter,
  createCredential,
  createDevice,
  createStudent,
  createUser,
} from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';
import { formatPairingCode, normalisePairingCode } from './service.ts';
import { evaluateConditions, runStationWatch, type WatchContext } from './watch.ts';
import type { DeviceRow } from './status.ts';

/**
 * WP-C8 devices: enrolment by one-time pairing code (FR-078, IMP-007), credential rotation, rename /
 * revoke / replace (FR-083, TC-FR-009), station least privilege (TC-SEC-003, TC-NFR-015, TC-CHD-010),
 * heartbeat per INTEGRATION_CONTRACTS §5 (TC-FR-011 clock offset, TC-NFR-050), honest readiness
 * (FR-079..FR-082, TC-FR-010, TC-STF-006, TC-HW-013), the roster with exclusions and deltas
 * (TC-DATA-008, TC-OFF-003) and the station watch (TC-NFR-051/052, TC-OFF-001/002/003).
 */

type Problem = { code?: string; type?: string };

describe('WP-C8 devices', () => {
  const ctx = useTestApp();
  let c1: string;
  let c2: string;
  let adminId: string;
  let lead1: TestSession;
  let lead2: TestSession;
  let staff1: TestSession;
  let tech: TestSession;
  let hq: TestSession;

  const hb = (deviceId: string, token: string, body: Record<string, unknown> = {}) =>
    ctx.app.inject({
      method: 'POST',
      url: `/api/v1/devices/${deviceId}/heartbeat`,
      headers: { authorization: `Bearer ${token}` },
      payload: {
        app_version: '1.4.0',
        queue_depth: 0,
        persistence_granted: true,
        scanner_mode: 'keyboard_wedge',
        readiness: 'ready',
        device_time: new Date().toISOString(),
        ...body,
      },
    });
  const roster = (deviceId: string, token: string, since?: number) =>
    ctx.app.inject({
      method: 'GET',
      url: `/api/v1/devices/${deviceId}/roster${since === undefined ? '' : `?since_version=${since}`}`,
      headers: { authorization: `Bearer ${token}` },
    });
  const enrol = async (s: TestSession, centerId: string, label: string) => {
    const r = await s.request({
      method: 'POST',
      url: '/api/v1/devices/enrolment',
      payload: { center_id: centerId, label },
    });
    expect(r.statusCode, r.body).toBe(201);
    return r.json<DevicePairingCodeResponse>();
  };
  const redeem = (code: string) =>
    ctx.app.inject({
      method: 'POST',
      url: '/api/v1/devices/enrolment/redeem',
      payload: { pairing_code: code, app_version: '1.4.0', user_agent: 'Test Browser' },
    });
  const auditCount = async (action: string, objectId: string) =>
    Number(
      (
        await ctx.ownerDb.query<{ n: string }>(
          'SELECT count(*) AS n FROM audit_event WHERE action = $1 AND object_id = $2',
          [action, objectId],
        )
      ).rows[0]!.n,
    );
  const station = async (centerId: string, label?: string) => {
    const d = await createDevice(ctx.ownerDb, {
      centerId,
      label: label ?? `St ${randomUUID().slice(0, 8)}`,
    });
    return { deviceId: d.deviceId, token: d.token! };
  };

  beforeAll(async () => {
    c1 = (await createCenter(ctx.ownerDb, { code: 'DEV1' })).centerId;
    c2 = (await createCenter(ctx.ownerDb, { code: 'DEV2' })).centerId;
    const admin = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin', centerId: null }],
      mfa: true,
    });
    adminId = admin.userId;
    hq = await signIn(ctx.app, ctx.ownerDb, admin);
    lead1 = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_lead', centerId: c1 }],
        mfa: true,
      }),
    );
    lead2 = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_lead', centerId: c2 }],
        mfa: true,
      }),
    );
    staff1 = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_staff', centerId: c1 }],
      }),
    );
    tech = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'technical_admin', centerId: null }],
        mfa: true,
      }),
    );
  });

  describe('enrolment and pairing (FR-078, IMP-007)', () => {
    it('FR-078 IMP-007 enrols with a one-time code stored only as SHA-256 and redeems it once', async () => {
      const e = await enrol(lead1, c1, 'Front desk A');
      expect(e.pairing_code).toMatch(/^\d{4}-\d{4}-\d{4}$/);
      expect(e.device).toMatchObject({
        status: 'pending',
        pairing_pending: true,
        connection: 'never_seen',
        center_id: c1,
      });
      const stored = await ctx.ownerDb.query<{
        pairing_code_hash: Buffer;
        credential_hash: Buffer | null;
      }>('SELECT pairing_code_hash, credential_hash FROM device WHERE device_id = $1', [
        e.device.device_id,
      ]);
      const digits = e.pairing_code.replace(/-/g, '');
      expect(
        stored.rows[0]!.pairing_code_hash.equals(createHash('sha256').update(digits).digest()),
      ).toBe(true);
      expect(stored.rows[0]!.credential_hash).toBeNull();
      // The code is never written to the audit log.
      const audit = await ctx.ownerDb.query<{ after_summary: unknown }>(
        `SELECT after_summary FROM audit_event WHERE action = 'device.enrolment_started' AND object_id = $1`,
        [e.device.device_id],
      );
      expect(JSON.stringify(audit.rows[0]!.after_summary)).not.toContain(digits);

      // Hyphens are ignored; the credential is shown once and stored hashed.
      const r = await redeem(`${digits.slice(0, 6)}-${digits.slice(6)}`);
      expect(r.statusCode, r.body).toBe(200);
      const red = r.json<StationEnrolmentRedeemResponse>();
      expect(red).toMatchObject({
        device_id: e.device.device_id,
        center_id: c1,
        label: 'Front desk A',
      });
      const after = await ctx.ownerDb.query<{
        credential_hash: Buffer;
        status: string;
        pairing_code_hash: Buffer | null;
      }>('SELECT credential_hash, status, pairing_code_hash FROM device WHERE device_id = $1', [
        e.device.device_id,
      ]);
      expect(after.rows[0]!.status).toBe('active');
      expect(after.rows[0]!.pairing_code_hash).toBeNull();
      expect(
        after.rows[0]!.credential_hash.equals(createHash('sha256').update(red.credential).digest()),
      ).toBe(true);
      expect(await auditCount('device.enrolled', e.device.device_id)).toBe(1);

      // One-time: the same code is refused afterwards.
      const again = await redeem(e.pairing_code);
      expect(again.statusCode).toBe(401);
      expect(again.json<Problem>().code).toBe('pairing_code_invalid');

      // The credential works for the station's own endpoints.
      expect((await hb(red.device_id, red.credential)).statusCode).toBe(200);
    });

    it('FR-078 unknown, malformed and expired codes all answer the same 401', async () => {
      expect((await redeem('0000-0000-0000')).json<Problem>().code).toBe('pairing_code_invalid');
      expect((await redeem('12ab-34')).statusCode).toBe(401);
      const e = await enrol(lead1, c1, 'Expiring');
      await ctx.ownerDb.query(
        `UPDATE device SET pairing_expires_at = now() - interval '1 minute' WHERE device_id = $1`,
        [e.device.device_id],
      );
      const r = await redeem(e.pairing_code);
      expect(r.statusCode).toBe(401);
      expect(r.json<Problem>().code).toBe('pairing_code_invalid');
      // A fresh code can be issued for the pending station.
      const fresh = await lead1.request({
        method: 'POST',
        url: `/api/v1/devices/${e.device.device_id}/pairing-code`,
        payload: {},
      });
      expect(fresh.statusCode, fresh.body).toBe(200);
      expect((await redeem(fresh.json<DevicePairingCodeResponse>().pairing_code)).statusCode).toBe(
        200,
      );
    });

    it('pairing code helpers format and normalise', () => {
      expect(formatPairingCode('123456789012')).toBe('1234-5678-9012');
      expect(normalisePairingCode('1234 5678-9012')).toBe('123456789012');
      expect(normalisePairingCode('1234')).toBeNull();
    });

    it('RBAC: staff cannot enrol (403), another center lead gets 404, inactive center 409', async () => {
      const r = await staff1.request({
        method: 'POST',
        url: '/api/v1/devices/enrolment',
        payload: { center_id: c1, label: 'Nope' },
      });
      expect(r.statusCode).toBe(403);
      const other = await lead2.request({
        method: 'POST',
        url: '/api/v1/devices/enrolment',
        payload: { center_id: c1, label: 'Nope' },
      });
      expect(other.statusCode).toBe(404);
      const inactive = (await createCenter(ctx.ownerDb, { status: 'inactive' })).centerId;
      const r3 = await hq.request({
        method: 'POST',
        url: '/api/v1/devices/enrolment',
        payload: { center_id: inactive, label: 'X' },
      });
      expect(r3.statusCode).toBe(409);
      expect(r3.json<Problem>().code).toBe('center_inactive');
    });

    it('a label is unique among the stations of a center (409 label_in_use)', async () => {
      await enrol(lead1, c1, 'Hall');
      const r = await lead1.request({
        method: 'POST',
        url: '/api/v1/devices/enrolment',
        payload: { center_id: c1, label: 'hall' },
      });
      expect(r.statusCode).toBe(409);
      expect(r.json<Problem>().code).toBe('label_in_use');
      // Another center may use the same name.
      await enrol(lead2, c2, 'Hall');
    });

    it('credential rotation: the old credential works until the new code is redeemed', async () => {
      const e = await enrol(lead1, c1, 'Rotating');
      const first = (await redeem(e.pairing_code)).json<StationEnrolmentRedeemResponse>();
      const issued = await lead1.request({
        method: 'POST',
        url: `/api/v1/devices/${e.device.device_id}/pairing-code`,
        headers: { 'if-match': String((await getDevice(e.device.device_id)).version) },
        payload: {},
      });
      expect(issued.statusCode, issued.body).toBe(200);
      expect(issued.json<DevicePairingCodeResponse>().device).toMatchObject({
        status: 'active',
        pairing_pending: true,
      });
      expect((await hb(e.device.device_id, first.credential)).statusCode).toBe(200);
      const second = await redeem(issued.json<DevicePairingCodeResponse>().pairing_code);
      expect(second.statusCode).toBe(200);
      const old = await hb(e.device.device_id, first.credential);
      expect(old.statusCode).toBe(401);
      expect(
        (await hb(e.device.device_id, second.json<StationEnrolmentRedeemResponse>().credential))
          .statusCode,
      ).toBe(200);
      expect(await auditCount('device.credential_rotated', e.device.device_id)).toBe(1);
    });
  });

  async function getDevice(id: string, s: TestSession = lead1): Promise<Device> {
    const r = await s.request({ method: 'GET', url: `/api/v1/devices/${id}` });
    expect(r.statusCode, r.body).toBe(200);
    return r.json<Device>();
  }

  describe('fleet administration (FR-083)', () => {
    it('lists stations per scope; out-of-scope station is 404', async () => {
      const a = await station(c1);
      const b = await station(c2);
      const mine = await staff1.request({ method: 'GET', url: '/api/v1/devices?limit=200' });
      expect(mine.statusCode).toBe(200);
      const ids = mine.json<{ items: Device[] }>().items.map((d) => d.device_id);
      expect(ids).toContain(a.deviceId);
      expect(ids).not.toContain(b.deviceId);
      expect(
        (await staff1.request({ method: 'GET', url: `/api/v1/devices/${b.deviceId}` })).statusCode,
      ).toBe(404);
      expect(
        (await staff1.request({ method: 'GET', url: `/api/v1/devices?center_id=${c2}` }))
          .statusCode,
      ).toBe(404);
      const all = await hq.request({ method: 'GET', url: '/api/v1/devices?limit=1' });
      expect(all.json<{ next_cursor: string | null }>().next_cursor).not.toBeNull();
      const next = await hq.request({
        method: 'GET',
        url: `/api/v1/devices?limit=1&cursor=${all.json<{ next_cursor: string }>().next_cursor}`,
      });
      expect(next.json<{ items: Device[] }>().items[0]!.device_id).not.toBe(
        all.json<{ items: Device[] }>().items[0]!.device_id,
      );
    });

    it('rename with optimistic locking; staff cannot rename (403)', async () => {
      const a = await station(c1, 'Old name');
      const d = await getDevice(a.deviceId);
      const stale = await lead1.request({
        method: 'PATCH',
        url: `/api/v1/devices/${a.deviceId}`,
        payload: { version: d.version + 1, label: 'New name' },
      });
      expect(stale.statusCode).toBe(409);
      expect(stale.json<Problem>().code).toBe('version_mismatch');
      const ok = await lead1.request({
        method: 'PATCH',
        url: `/api/v1/devices/${a.deviceId}`,
        headers: { 'if-match': `"${d.version}"` },
        payload: { label: 'New name', mode: 'web_serial' },
      });
      expect(ok.statusCode, ok.body).toBe(200);
      expect(ok.json<Device>()).toMatchObject({
        label: 'New name',
        mode: 'web_serial',
        version: d.version + 1,
      });
      expect(await auditCount('device.updated', a.deviceId)).toBe(1);
      // A heartbeat does not change the version (telemetry is not an edit).
      await hb(a.deviceId, a.token);
      expect((await getDevice(a.deviceId)).version).toBe(d.version + 1);
      const denied = await staff1.request({
        method: 'PATCH',
        url: `/api/v1/devices/${a.deviceId}`,
        payload: { label: 'X' },
      });
      expect(denied.statusCode).toBe(403);
    });

    it('TC-FR-009 TC-SEC-003 FR-078 SEC-002 revoking a station: its credential is refused on the next request', async () => {
      const a = await station(c1);
      await hb(a.deviceId, a.token, { queue_depth: 3, oldest_queued_at: new Date().toISOString() });
      const r = await tech.request({
        method: 'POST',
        url: `/api/v1/devices/${a.deviceId}/revocation`,
        payload: { reason: 'lost' },
      });
      expect(r.statusCode, r.body).toBe(200);
      expect(r.json<Device>()).toMatchObject({ status: 'revoked', revoke_reason: 'lost' });
      const after = await hb(a.deviceId, a.token);
      expect(after.statusCode).toBe(401);
      expect(after.json<Problem>().code).toBe('device_revoked');
      const scan = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/scans',
        headers: { authorization: `Bearer ${a.token}`, 'idempotency-key': randomUUID() },
        payload: {},
      });
      expect(scan.statusCode).toBe(401);
      const again = await lead1.request({
        method: 'POST',
        url: `/api/v1/devices/${a.deviceId}/revocation`,
        payload: { reason: 'lost' },
      });
      expect(again.statusCode).toBe(409);
      const audit = await ctx.ownerDb.query<{ after_summary: { queue_depth: number } }>(
        `SELECT after_summary FROM audit_event WHERE action = 'device.revoked' AND object_id = $1`,
        [a.deviceId],
      );
      expect(audit.rows[0]!.after_summary.queue_depth).toBe(3);
      // 'other' needs a note.
      const b = await station(c1);
      const noNote = await lead1.request({
        method: 'POST',
        url: `/api/v1/devices/${b.deviceId}/revocation`,
        payload: { reason: 'other' },
      });
      expect(noNote.statusCode).toBe(400);
      expect(
        (
          await staff1.request({
            method: 'POST',
            url: `/api/v1/devices/${b.deviceId}/revocation`,
            payload: { reason: 'retired' },
          })
        ).statusCode,
      ).toBe(403);
      expect(
        (
          await lead2.request({
            method: 'POST',
            url: `/api/v1/devices/${b.deviceId}/revocation`,
            payload: { reason: 'retired' },
          })
        ).statusCode,
      ).toBe(404);
    });

    it('replacement revokes the old station and enrols the new one under the same name', async () => {
      const a = await station(c1, 'Replace me');
      const r = await lead1.request({
        method: 'POST',
        url: `/api/v1/devices/${a.deviceId}/replacement`,
        payload: { note: 'Screen broken' },
      });
      expect(r.statusCode, r.body).toBe(201);
      const body = r.json<DeviceReplacementResponse>();
      expect(body.revoked).toMatchObject({ status: 'revoked', revoke_reason: 'replaced' });
      expect(body.revoked.replaced_by).toBe(body.replacement.device_id);
      expect(body.replacement).toMatchObject({ status: 'pending', label: 'Replace me' });
      expect((await hb(a.deviceId, a.token)).statusCode).toBe(401);
      expect((await redeem(body.pairing_code)).statusCode).toBe(200);
    });

    it('TC-NFR-015 TC-CHD-010 station credentials cannot call staff endpoints and vice versa', async () => {
      const a = await station(c1);
      const asStation = await ctx.app.inject({
        method: 'GET',
        url: '/api/v1/devices',
        headers: { authorization: `Bearer ${a.token}` },
      });
      expect(asStation.statusCode).toBe(403);
      expect(asStation.json<Problem>().code).toBe('device_not_allowed');
      const today = await ctx.app.inject({
        method: 'GET',
        url: `/api/v1/centers/${c1}/today`,
        headers: { authorization: `Bearer ${a.token}` },
      });
      expect(today.statusCode).toBe(403);
      const asStaff = await lead1.request({
        method: 'POST',
        url: `/api/v1/devices/${a.deviceId}/heartbeat`,
        payload: {},
      });
      expect(asStaff.statusCode).toBe(403);
      // A station can only report for itself and read its own roster.
      const b = await station(c1);
      const other = await hb(b.deviceId, a.token);
      expect(other.statusCode).toBe(403);
      expect(other.json<Problem>().code).toBe('device_mismatch');
      expect((await roster(b.deviceId, a.token)).statusCode).toBe(403);
    });
  });

  describe('heartbeat (INTEGRATION_CONTRACTS §5)', () => {
    it('TC-FR-011 TC-NFR-050 FR-083 NFR-104 returns server time, clock offset, versions and station settings; logs it', async () => {
      const a = await station(c1);
      const deviceTime = new Date(Date.now() + 125_000);
      const r = await hb(a.deviceId, a.token, {
        device_time: deviceTime.toISOString(),
        storage_estimate: { usage: 1000, quota: 100000 },
      });
      expect(r.statusCode, r.body).toBe(200);
      const body = r.json<HeartbeatResponse>();
      expect(body.clock_offset_s).toBeGreaterThanOrEqual(123);
      expect(body.clock_offset_s).toBeLessThanOrEqual(126);
      expect(body.config_version).toBeGreaterThan(0);
      expect(body.roster_version).toBeGreaterThanOrEqual(0);
      expect(body.settings).toHaveProperty('heartbeat_interval_s');
      expect(body.settings).toHaveProperty('debounce_ms');
      // NFR-031: the station's unsent-scan alert uses the same threshold as the server's `unsent` item.
      expect(body.settings).toHaveProperty('unsent_alert_min', 30);
      expect(body.settings).not.toHaveProperty('lockout_threshold');
      const d = await getDevice(a.deviceId, staff1);
      expect(d).toMatchObject({
        connection: 'online',
        app_version: '1.4.0',
        last_clock_offset_s: body.clock_offset_s,
        storage_usage_bytes: 1000,
        storage_quota_bytes: 100000,
        scanner_status: 'receiving',
      });
      const log = await staff1.request({
        method: 'GET',
        url: `/api/v1/devices/${a.deviceId}/status-log?event=heartbeat`,
      });
      expect(log.statusCode).toBe(200);
      expect(
        log.json<{ items: Array<{ clock_offset_s: number }> }>().items[0]!.clock_offset_s,
      ).toBe(body.clock_offset_s);
    });

    it('TC-STF-006 BR-ATT-020 FR-080 readiness changes are logged and audited; keyboard mode never "connected"', async () => {
      const a = await station(c1);
      await hb(a.deviceId, a.token, { readiness: 'ready' });
      await hb(a.deviceId, a.token, { readiness: 'not_ready' });
      expect((await getDevice(a.deviceId)).scanner_status).toBe('not_ready');
      await hb(a.deviceId, a.token, { readiness: 'ready' });
      const d = await getDevice(a.deviceId);
      expect(d.scanner_status).toBe('receiving');
      expect(d.scanner_status).not.toBe('connected');
      expect(await auditCount('device.readiness_changed', a.deviceId)).toBe(3);
      await hb(a.deviceId, a.token, { readiness: 'ready', scanner_mode: 'web_serial' });
      expect((await getDevice(a.deviceId)).scanner_status).toBe('connected');
      await hb(a.deviceId, a.token, { readiness: 'not_detected', scanner_mode: 'web_serial' });
      expect((await getDevice(a.deviceId)).scanner_status).toBe('disconnected');
    });

    it('TC-FR-081 TC-HW-013 a test-card scan marks the scanner Verified until readiness changes', async () => {
      const a = await station(c1);
      await hb(a.deviceId, a.token);
      const card = await lead1.request({
        method: 'POST',
        url: `/api/v1/centers/${c1}/test-card`,
        payload: {},
      });
      expect(card.statusCode, card.body).toBe(201);
      const value = card.json<{ value: string }>().value;
      const eventId = randomUUID();
      const s = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/scans',
        headers: { authorization: `Bearer ${a.token}`, 'idempotency-key': eventId },
        payload: {
          event_id: eventId,
          station_id: a.deviceId,
          occurred_at: new Date().toISOString(),
          sequence: 1,
          value,
        },
      });
      expect(s.statusCode, s.body).toBe(200);
      const d = await getDevice(a.deviceId);
      expect(d.scanner_status).toBe('verified');
      expect(d.test_card_verified_at).not.toBeNull();
      // A reconnection (readiness change) requires a new test-card scan.
      await hb(a.deviceId, a.token, { readiness: 'not_ready' });
      await hb(a.deviceId, a.token, { readiness: 'ready' });
      expect((await getDevice(a.deviceId)).scanner_status).toBe('receiving');
    });

    it('station events become attention items once (resend after a lost response adds nothing)', async () => {
      const a = await station(c1);
      const at = new Date(Date.now() - 5000).toISOString();
      const events = [
        { type: 'assistance_required', at, detail: { failures: 2 } },
        { type: 'not_saved', at },
        { type: 'focus_lost', at },
      ];
      expect((await hb(a.deviceId, a.token, { station_events: events })).statusCode).toBe(200);
      expect((await hb(a.deviceId, a.token, { station_events: events })).statusCode).toBe(200);
      const items = await ctx.ownerDb.query<{ kind: string }>(
        `SELECT kind FROM attention_item WHERE device_id = $1 AND source = 'station_event' ORDER BY kind`,
        [a.deviceId],
      );
      expect(items.rows.map((r) => r.kind)).toEqual(['assistance', 'not_saved']);
      const logged = await ctx.ownerDb.query(
        `SELECT 1 FROM station_status_log WHERE device_id = $1 AND event = 'station_event'`,
        [a.deviceId],
      );
      expect(logged.rowCount).toBe(3);
    });

    it('concurrent heartbeats of one station are serialised without errors', async () => {
      const a = await station(c1);
      const results = await Promise.all(Array.from({ length: 6 }, () => hb(a.deviceId, a.token)));
      expect(results.map((r) => r.statusCode)).toEqual([200, 200, 200, 200, 200, 200]);
      const n = await ctx.ownerDb.query(
        `SELECT 1 FROM station_status_log WHERE device_id = $1 AND event = 'heartbeat'`,
        [a.deviceId],
      );
      expect(n.rowCount).toBe(6);
    });
  });

  describe('roster (TC-DATA-008, TC-OFF-003)', () => {
    let rc: string;
    let st: { deviceId: string; token: string };
    let salt: Buffer;
    const hashOf = (v: string) => rosterValueHash(salt, v);

    beforeAll(async () => {
      rc = (await createCenter(ctx.ownerDb, { code: 'ROST' })).centerId;
      st = await station(rc);
      salt = (
        await ctx.ownerDb.query<{ salt: Buffer }>(
          'SELECT salt FROM roster_secret WHERE center_id = $1 AND retired_at IS NULL',
          [rc],
        )
      ).rows[0]!.salt;
    });

    it('lists only codes the server would accept here; hashes use the roster salt, not the pepper', async () => {
      const mk = async (short: string) => {
        const { studentId } = await createStudent(ctx.ownerDb, {
          centerId: rc,
          createdBy: adminId,
          shortName: short,
        });
        const cred = await createCredential(ctx.ownerDb, ctx.config, {
          studentId,
          centerId: rc,
          createdBy: adminId,
        });
        return { studentId, ...cred };
      };
      const ok = await mk('Asha');
      const inactive = await mk('Inactive');
      await ctx.ownerDb.query(`UPDATE student SET status = 'inactive' WHERE student_id = $1`, [
        inactive.studentId,
      ]);
      const revoked = await mk('Revoked');
      await ctx.ownerDb.query(
        `UPDATE scan_credential SET status = 'revoked', status_reason = 'lost' WHERE credential_id = $1`,
        [revoked.credentialId],
      );
      const suspended = await mk('Suspended');
      await ctx.ownerDb.query(
        `UPDATE scan_credential SET status = 'suspended' WHERE credential_id = $1`,
        [suspended.credentialId],
      );
      // A student of another center.
      const { studentId: otherStudent } = await createStudent(ctx.ownerDb, {
        centerId: c2,
        createdBy: adminId,
      });
      const other = await createCredential(ctx.ownerDb, ctx.config, {
        studentId: otherStudent,
        centerId: c2,
        createdBy: adminId,
      });

      const r = await roster(st.deviceId, st.token);
      expect(r.statusCode, r.body).toBe(200);
      const body = r.json<RosterResponse>();
      expect(body.full).toBe(true);
      expect(body.center_id).toBe(rc);
      expect(Buffer.from(body.hash_salt, 'base64').equals(salt)).toBe(true);
      const hashes = body.items.map((i) => i.value_hash);
      expect(hashes).toContain(hashOf(ok.value));
      for (const x of [inactive, revoked, suspended, other])
        expect(hashes).not.toContain(hashOf(x.value));
      expect(body.items.find((i) => i.value_hash === hashOf(ok.value))).toMatchObject({
        student_id: ok.studentId,
        short_display_name: 'Asha',
        status: 'active',
      });
      // The stored-value pepper hash is never sent.
      expect(JSON.stringify(body)).not.toContain(
        createHash('sha256').update(ok.value).digest('hex'),
      );

      // Consent gate (FR-114): students without a consent reference drop out.
      const gate = (on: boolean) =>
        ctx.ownerDb.query(
          `INSERT INTO configuration (center_id, key, value, source, reason)
           VALUES (NULL, 'consent_gate', $1::jsonb, 'seed', 'test')`,
          [JSON.stringify(on)],
        );
      await gate(true);
      const gated = (await roster(st.deviceId, st.token)).json<RosterResponse>();
      expect(gated.items.map((i) => i.value_hash)).not.toContain(hashOf(ok.value));
      await ctx.ownerDb.query(
        `UPDATE student SET consent_reference = 'FORM-1' WHERE student_id = $1`,
        [ok.studentId],
      );
      await ctx.ownerDb.query(
        'UPDATE roster_version SET version = version + 1 WHERE center_id = $1',
        [rc],
      );
      const consented = (await roster(st.deviceId, st.token)).json<RosterResponse>();
      expect(consented.items.map((i) => i.value_hash)).toContain(hashOf(ok.value));
      expect(consented.version).toBeGreaterThan(gated.version);
      await gate(false);
    });

    it('delta since a version carries changes and removals; unchanged roster keeps its version', async () => {
      const base = (await roster(st.deviceId, st.token)).json<RosterResponse>();
      const same = (await roster(st.deviceId, st.token, base.version)).json<RosterResponse>();
      expect(same).toMatchObject({ version: base.version, full: false, items: [], removed: [] });

      // Nothing relevant changed: a roster_version bump without content change keeps the version.
      await ctx.ownerDb.query(
        'UPDATE roster_version SET version = version + 1 WHERE center_id = $1',
        [rc],
      );
      expect((await roster(st.deviceId, st.token)).json<RosterResponse>().version).toBe(
        base.version,
      );

      const { studentId } = await createStudent(ctx.ownerDb, {
        centerId: rc,
        createdBy: adminId,
        shortName: 'New',
      });
      await ctx.ownerDb.query(
        `UPDATE student SET consent_reference = 'FORM-2' WHERE student_id = $1`,
        [studentId],
      );
      const added = await createCredential(ctx.ownerDb, ctx.config, {
        studentId,
        centerId: rc,
        createdBy: adminId,
      });
      const gone = base.items[0]!;
      await ctx.ownerDb.query(
        `UPDATE scan_credential SET status = 'revoked', status_reason = 'lost'
          WHERE credential_id = (SELECT credential_id FROM roster_entry WHERE center_id = $1 AND value_hash = $2)`,
        [rc, gone.value_hash],
      );
      await ctx.ownerDb.query(
        'UPDATE roster_version SET version = version + 1 WHERE center_id = $1',
        [rc],
      );
      const delta = (await roster(st.deviceId, st.token, base.version)).json<RosterResponse>();
      expect(delta.full).toBe(false);
      expect(delta.version).toBe(base.version + 1);
      expect(delta.items.map((i) => i.value_hash)).toEqual([hashOf(added.value)]);
      expect(delta.removed).toEqual([gone.value_hash]);

      // A station claiming a version the server does not know (restored backup) gets the full roster.
      const future = (
        await roster(st.deviceId, st.token, delta.version + 50)
      ).json<RosterResponse>();
      expect(future.full).toBe(true);
      expect(future.items.map((i) => i.value_hash)).not.toContain(gone.value_hash);

      // The heartbeat reports the same roster version.
      const beat = (await hb(st.deviceId, st.token)).json<HeartbeatResponse>();
      expect(beat.roster_version).toBe(delta.version);
    });

    it('concurrent roster refreshes build the snapshot once and agree on the version', async () => {
      await ctx.ownerDb.query(
        'UPDATE roster_version SET version = version + 1 WHERE center_id = $1',
        [rc],
      );
      const rs = await Promise.all(Array.from({ length: 5 }, () => roster(st.deviceId, st.token)));
      expect(rs.every((r) => r.statusCode === 200)).toBe(true);
      expect(new Set(rs.map((r) => r.json<RosterResponse>().version)).size).toBe(1);
    });
  });

  describe('station watch (FR-079, FR-082, FR-100)', () => {
    it('TC-FR-010 TC-NFR-052 TC-OFF-003 FR-079 NFR-017 NFR-031 a station without heartbeat is marked not connected and recovers; old unsent scans alert', async () => {
      const wc = (await createCenter(ctx.ownerDb, { code: 'WATCH' })).centerId;
      const a = await station(wc);
      await hb(a.deviceId, a.token);
      // A class session: one child present.
      const { studentId } = await createStudent(ctx.ownerDb, { centerId: wc, createdBy: adminId });
      const cred = await createCredential(ctx.ownerDb, ctx.config, {
        studentId,
        centerId: wc,
        createdBy: adminId,
      });
      const eventId = randomUUID();
      const sc = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/scans',
        headers: { authorization: `Bearer ${a.token}`, 'idempotency-key': eventId },
        payload: {
          event_id: eventId,
          station_id: a.deviceId,
          occurred_at: new Date().toISOString(),
          sequence: 1,
          value: cred.value,
        },
      });
      expect(sc.json<{ outcome: string }>().outcome).toBe('arrival');
      await ctx.ownerDb.query(
        `UPDATE device SET last_seen_at = now() - interval '10 minutes' WHERE device_id = $1`,
        [a.deviceId],
      );
      const res = await runStationWatch(ctx.appDb, ctx.app.services.settings, ctx.app.log);
      expect(res.stale).toBeGreaterThanOrEqual(1);
      const d = await getDevice(a.deviceId, hq);
      expect(d.connection).toBe('not_connected');
      const open = await ctx.ownerDb.query<{ kind: string }>(
        `SELECT kind FROM attention_item WHERE device_id = $1 AND status <> 'resolved'`,
        [a.deviceId],
      );
      expect(open.rows.map((r) => r.kind)).toEqual(['station_offline']);
      expect(await auditCount('device.connection_lost', a.deviceId)).toBe(1);
      // Running again changes nothing (idempotent).
      await runStationWatch(ctx.appDb, ctx.app.services.settings, ctx.app.log);
      expect(await auditCount('device.connection_lost', a.deviceId)).toBe(1);

      // TC-OFF-002: the next heartbeat restores it and clears the item; queued scans are reported.
      const back = await hb(a.deviceId, a.token, {
        queue_depth: 4,
        oldest_queued_at: new Date(Date.now() - 45 * 60_000).toISOString(),
      });
      expect(back.statusCode).toBe(200);
      expect(await auditCount('device.connection_restored', a.deviceId)).toBe(1);
      const now = await ctx.ownerDb.query<{ kind: string; status: string }>(
        `SELECT kind, status FROM attention_item WHERE device_id = $1 ORDER BY created_at`,
        [a.deviceId],
      );
      expect(now.rows).toEqual([
        { kind: 'station_offline', status: 'resolved' },
        // FR-100: the oldest unsent scan is older than unsent_alert_min (30).
        { kind: 'unsent', status: 'open' },
      ]);
      const strip = await hq.request({ method: 'GET', url: `/api/v1/centers/${wc}/stations` });
      expect(strip.json<{ unsent_count: number }>().unsent_count).toBe(4);
      // Queue drained -> the unsent item clears.
      await hb(a.deviceId, a.token, { queue_depth: 0 });
      const cleared = await ctx.ownerDb.query(
        `SELECT 1 FROM attention_item WHERE device_id = $1 AND status <> 'resolved'`,
        [a.deviceId],
      );
      expect(cleared.rowCount).toBe(0);
    });

    it('TC-NFR-091 refused persistent storage raises a storage item', async () => {
      const a = await station(c1);
      await hb(a.deviceId, a.token, { persistence_granted: false });
      const r = await ctx.ownerDb.query<{ kind: string }>(
        `SELECT kind FROM attention_item WHERE device_id = $1 AND status = 'open'`,
        [a.deviceId],
      );
      expect(r.rows.map((x) => x.kind)).toContain('station_storage');
      await hb(a.deviceId, a.token, {
        persistence_granted: true,
        storage_estimate: { usage: 95, quota: 100 },
      });
      const still = await ctx.ownerDb.query<{ detail: { usage_pct: number } }>(
        `SELECT detail FROM attention_item WHERE device_id = $1 AND kind = 'station_storage' AND status = 'open'`,
        [a.deviceId],
      );
      expect(still.rows[0]!.detail.usage_pct).toBe(95);
    });

    describe('condition rules (pure)', () => {
      const now = new Date('2026-12-03T05:00:00Z');
      const row = (over: Partial<DeviceRow> = {}): DeviceRow => ({
        device_id: randomUUID(),
        center_id: randomUUID(),
        device_type: 'scanning_station',
        label: 'x',
        mode: 'keyboard_wedge',
        status: 'active',
        registered_at: now,
        enrolled_by: null,
        revoked_at: null,
        revoke_reason: null,
        pairing_code_hash: null,
        pairing_expires_at: null,
        replaced_by: null,
        last_seen_at: new Date(now.getTime() - 20_000),
        last_clock_offset_s: 0,
        app_version: '1',
        queue_depth: 0,
        oldest_queued_at: null,
        persistence_granted: true,
        storage_usage_bytes: null,
        storage_quota_bytes: null,
        scanner_mode: 'keyboard_wedge',
        scanner_readiness: 'ready',
        readiness_changed_at: null,
        last_scan_at: null,
        reported_verified_at: null,
        stale_since: null,
        created_at: now,
        updated_at: now,
        version: 1,
        self_test_at: null,
        server_last_scan_at: null,
        ...over,
      });
      const ctxFor = (inSession: boolean, since: Date | null): WatchContext => ({
        centerId: randomUUID(),
        timeZone: 'Asia/Dhaka',
        now,
        values: {
          station_stale_after_s: 90,
          silence_min: 15,
          unsent_alert_min: 30,
          offline_queue_warn_pct: 80,
          test_card_valid_min: 240,
        } as WatchContext['values'],
        session: { inSession, since },
      });

      it('TC-FR-082 TC-NFR-051 silence in a class session asks for the test card', () => {
        const since = new Date(now.getTime() - 40 * 60_000);
        const v = evaluateConditions(
          row({ last_scan_at: new Date(now.getTime() - 16 * 60_000) }),
          ctxFor(true, since),
        );
        expect(v.silence).toMatchObject({ on: true });
        // A recent test-card scan counts as activity.
        const quiet = evaluateConditions(
          row({
            last_scan_at: new Date(now.getTime() - 16 * 60_000),
            self_test_at: new Date(now.getTime() - 60_000),
          }),
          ctxFor(true, since),
        );
        expect(quiet.silence).toEqual({ on: false });
        // Outside class hours silence is normal.
        expect(evaluateConditions(row(), ctxFor(false, null)).silence).toEqual({ on: false });
      });

      it('NFR-017 NFR-031 not connected during class raises station_offline; unsent keeps state offline', () => {
        const off = row({ last_seen_at: new Date(now.getTime() - 300_000), queue_depth: 5 });
        const v = evaluateConditions(off, ctxFor(true, now));
        expect(v.station_offline).toMatchObject({ on: true });
        expect(v.unsent).toBe('keep');
        expect(evaluateConditions(off, ctxFor(false, null)).station_offline).toEqual({ on: false });
      });

      it('BR-ATT-020 scan input not ready during class raises scanner_not_ready', () => {
        const v = evaluateConditions(row({ scanner_readiness: 'not_ready' }), ctxFor(true, now));
        expect(v.scanner_not_ready).toMatchObject({ on: true });
        expect(
          evaluateConditions(row({ scanner_readiness: 'not_ready' }), ctxFor(false, null))
            .scanner_not_ready,
        ).toEqual({ on: false });
      });
    });
  });
  describe('review fixes', () => {
    it('FR-053 a rename must name the version it is based on (400 version_required)', async () => {
      const a = await station(c1);
      const r = await lead1.request({
        method: 'PATCH',
        url: `/api/v1/devices/${a.deviceId}`,
        payload: { label: 'No version' },
      });
      expect(r.statusCode).toBe(400);
      expect(r.json<Problem>().code).toBe('version_required');
      expect(await auditCount('device.updated', a.deviceId)).toBe(0);
    });

    it('BR-ATT-031 a wildly wrong clock or absurd numbers never fail the heartbeat with 500', async () => {
      const a = await station(c1);
      const far = await hb(a.deviceId, a.token, {
        device_time: '2200-01-01T00:00:00.000Z',
        storage_estimate: { usage: 1e30, quota: 1e30 },
      });
      expect(far.statusCode, far.body).toBe(200);
      expect(far.json<HeartbeatResponse>().clock_offset_s).toBe(2_147_483_647);
      const d = await getDevice(a.deviceId);
      expect(d.storage_usage_bytes).toBe(Number.MAX_SAFE_INTEGER);
      const huge = await hb(a.deviceId, a.token, { queue_depth: 3_000_000_000 });
      expect(huge.statusCode).toBe(400);
      expect(huge.json<Problem>().type).toContain('validation-error');
    });

    it('BR-ATT-031 FR-082 station instants are moved onto the server clock and never in the future', async () => {
      const a = await station(c1);
      const ahead = 3600_000;
      const now = Date.now();
      const r = await hb(a.deviceId, a.token, {
        device_time: new Date(now + ahead).toISOString(),
        // 20 minutes ago on the station's clock, which runs one hour ahead.
        last_scan_at: new Date(now + ahead - 20 * 60_000).toISOString(),
        queue_depth: 2,
        oldest_queued_at: new Date(now + ahead - 5 * 60_000).toISOString(),
      });
      expect(r.statusCode, r.body).toBe(200);
      const d = await getDevice(a.deviceId);
      const lastScan = Date.parse(d.last_scan_at!);
      expect(Math.abs(lastScan - (now - 20 * 60_000))).toBeLessThan(10_000);
      expect(Math.abs(Date.parse(d.oldest_queued_at!) - (now - 5 * 60_000))).toBeLessThan(10_000);
      // A five-minute-old queue is not an unsent alert (it would be with the station's clock read
      // as server time, 65 minutes).
      const unsent = await ctx.ownerDb.query(
        `SELECT 1 FROM attention_item WHERE device_id = $1 AND kind = 'unsent'`,
        [a.deviceId],
      );
      expect(unsent.rowCount).toBe(0);
      // A future instant stored earlier (bad clock before the fix) is dropped, not kept forever.
      await ctx.ownerDb.query(
        `UPDATE device SET last_scan_at = now() + interval '1 day' WHERE device_id = $1`,
        [a.deviceId],
      );
      await hb(a.deviceId, a.token, { last_scan_at: null });
      expect((await getDevice(a.deviceId)).last_scan_at).toBeNull();
    });

    it('TC-HW-013 FR-081 after a reconnection the test card must be scanned again', async () => {
      const a = await station(c1);
      await hb(a.deviceId, a.token);
      const verifiedAt = new Date().toISOString();
      await hb(a.deviceId, a.token, { verified_at: verifiedAt });
      expect((await getDevice(a.deviceId)).scanner_status).toBe('verified');
      // The station watch saw the heartbeats stop.
      await ctx.ownerDb.query(
        `UPDATE device SET stale_since = now(), last_seen_at = now() - interval '5 minutes'
          WHERE device_id = $1`,
        [a.deviceId],
      );
      await hb(a.deviceId, a.token, { verified_at: verifiedAt });
      const d = await getDevice(a.deviceId);
      expect(d.connection).toBe('online');
      expect(d.scanner_status).toBe('receiving');
      // A new test card after the reconnection verifies again.
      await hb(a.deviceId, a.token, { verified_at: new Date(Date.now() + 1000).toISOString() });
      expect((await getDevice(a.deviceId)).scanner_status).toBe('verified');
    });

    it('FR-078 refused pairing codes are audited (reason only, never the code); answer stays 401', async () => {
      const unknown = await redeem('9876-5432-1098');
      expect(unknown.statusCode).toBe(401);
      expect(unknown.json<Problem>().code).toBe('pairing_code_invalid');
      const rows = await ctx.ownerDb.query<{ after_summary: { reason: string }; raw: string }>(
        `SELECT after_summary, row_to_json(a)::text AS raw FROM audit_event a
          WHERE action = 'device.pairing_failed' ORDER BY seq DESC LIMIT 1`,
      );
      expect(rows.rows[0]!.after_summary.reason).toBe('unknown');
      expect(rows.rows[0]!.raw).not.toContain('987654321098');
      const e = await enrol(lead1, c1, 'Expired again');
      await ctx.ownerDb.query(
        `UPDATE device SET pairing_expires_at = now() - interval '1 minute' WHERE device_id = $1`,
        [e.device.device_id],
      );
      expect((await redeem(e.pairing_code)).statusCode).toBe(401);
      const expired = await ctx.ownerDb.query<{ after_summary: { reason: string } }>(
        `SELECT after_summary FROM audit_event WHERE action = 'device.pairing_failed' AND object_id = $1`,
        [e.device.device_id],
      );
      expect(expired.rows.map((x) => x.after_summary.reason)).toEqual(['expired']);
    });

    it('FR-083 two enrolments with one name sent at the same moment: one wins, one is 409', async () => {
      const send = () =>
        lead1.request({
          method: 'POST',
          url: '/api/v1/devices/enrolment',
          payload: { center_id: c1, label: 'Race desk' },
        });
      const res = await Promise.all([send(), send(), send()]);
      expect(res.map((r) => r.statusCode).sort()).toEqual([201, 409, 409]);
      const n = await ctx.ownerDb.query(
        `SELECT 1 FROM device WHERE center_id = $1 AND lower(label) = 'race desk'`,
        [c1],
      );
      expect(n.rowCount).toBe(1);
    });

    it('FR-100 the station strip of an unknown center is 404', async () => {
      const r = await hq.request({
        method: 'GET',
        url: `/api/v1/centers/${randomUUID()}/stations`,
      });
      expect(r.statusCode).toBe(404);
    });

    it('TC-RES-012 FR-100 a storage failure reported by the station needs attention', async () => {
      const a = await station(c1);
      const at = new Date(Date.now() - 2000).toISOString();
      const r = await hb(a.deviceId, a.token, {
        station_events: [{ type: 'storage_failed', at, detail: { queue_depth: 7 } }],
      });
      expect(r.statusCode, r.body).toBe(200);
      const q = await lead1.request({
        method: 'GET',
        url: `/api/v1/centers/${c1}/attention?kind=storage_failed&limit=200`,
      });
      expect(q.statusCode, q.body).toBe(200);
      const item = q
        .json<{ items: Array<{ device_id: string; fix: string; can_dismiss: boolean }> }>()
        .items.find((i) => i.device_id === a.deviceId);
      expect(item).toMatchObject({ fix: 'check_storage', can_dismiss: true });
    });

    it('TC-NFR-015 TC-CHD-010 NFR-048 API-006 authorization matrix: a station reaches only scan, heartbeat and roster', async () => {
      const a = await station(c1);
      const spec = JSON.parse(
        readFileSync(new URL('../../../openapi.json', import.meta.url), 'utf8'),
      ) as { paths: Record<string, Record<string, unknown>> };
      const allowed = new Set([
        'POST /api/v1/scans',
        'POST /api/v1/devices/{id}/heartbeat',
        'GET /api/v1/devices/{id}/roster',
      ]);
      let checked = 0;
      for (const [path, methods] of Object.entries(spec.paths)) {
        for (const method of Object.keys(methods)) {
          const key = `${method.toUpperCase()} ${path}`;
          if (allowed.has(key) || !path.startsWith('/api/v1/')) continue;
          const url = path
            .replace(/^\/api\/v1\/centers\/\{id\}/, `/api/v1/centers/${c1}`)
            .replace(/^\/api\/v1\/devices\/\{id\}/, `/api/v1/devices/${a.deviceId}`)
            .replace('{kind}', 'silence')
            .replace(/\{[^}]+\}/g, randomUUID());
          const payload = method === 'get' || method === 'delete' ? {} : { payload: {} };
          // Public routes (probes, sign-in, redeeming a pairing code) need no principal at all.
          const anonymous = await ctx.app.inject({
            method: method.toUpperCase() as 'GET',
            url,
            ...payload,
          });
          if (anonymous.statusCode !== 401) continue;
          const res = await ctx.app.inject({
            method: method.toUpperCase() as 'GET',
            url,
            headers: { authorization: `Bearer ${a.token}` },
            ...payload,
          });
          expect([key, res.statusCode]).toEqual([key, 403]);
          expect(res.json<Problem>().code).toBe('device_not_allowed');
          checked++;
        }
      }
      expect(checked).toBeGreaterThan(40);
    });
  });
});
