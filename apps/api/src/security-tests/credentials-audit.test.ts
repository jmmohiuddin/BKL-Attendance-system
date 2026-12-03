import { v7 as uuidv7 } from 'uuid';
import { beforeAll, describe, expect, it } from 'vitest';
import { IMPORT_MAX_FILE_BYTES } from '@bkl/contracts';
import { SESSION_COOKIE } from '../core/auth/session.ts';
import { useTestApp } from '../core/testing/app.ts';
import {
  createCenter,
  createCredential,
  createDevice,
  createStudent,
  createUser,
  getProgram,
} from '../core/testing/factories.ts';
import { signIn, type TestSession } from '../core/testing/session.ts';

/**
 * WP-H1 station credentials, break-glass, audit integrity and upload limits (ASVS V8 / V12 / V16
 * L2, DOC-040 areas 4, 10 and 11; SEC-002, SEC-006, SEC-018, SEC-028, SEC-029, FR-077, API-006,
 * API-018; TC-SEC-003, TC-AUD-001, TC-SEC-023; AC-S2, AC-S6).
 */

type Problem = { status?: number; code?: string; detail?: string };

describe('WP-H1 station credential misuse (TC-SEC-003, SEC-002, API-006, AC-S2)', () => {
  const ctx = useTestApp();
  let center: string;
  let otherCenter: string;
  let station: { deviceId: string; token: string | null };
  let sibling: { deviceId: string; token: string | null };
  let credentialValue: string;
  let lead: TestSession;

  beforeAll(async () => {
    center = (await createCenter(ctx.ownerDb)).centerId;
    otherCenter = (await createCenter(ctx.ownerDb)).centerId;
    station = await createDevice(ctx.ownerDb, { centerId: center, label: 'Desk one' });
    sibling = await createDevice(ctx.ownerDb, { centerId: center, label: 'Desk two' });
    const leadUser = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId: center }],
      mfa: true,
    });
    lead = await signIn(ctx.app, ctx.ownerDb, leadUser);
    const { studentId } = await createStudent(ctx.ownerDb, {
      centerId: center,
      createdBy: leadUser.userId,
    });
    credentialValue = (
      await createCredential(ctx.ownerDb, ctx.config, {
        studentId,
        centerId: center,
        createdBy: leadUser.userId,
      })
    ).value;
  });

  const scan = (token: string, stationId: string, value = credentialValue) => {
    const eventId = uuidv7();
    return ctx.app.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: { authorization: `Bearer ${token}`, 'idempotency-key': eventId },
      payload: {
        event_id: eventId,
        station_id: stationId,
        occurred_at: new Date().toISOString(),
        sequence: Math.floor(Math.random() * 1e6),
        value,
      },
    });
  };

  it('TC-SEC-003 an unknown or malformed station credential is 401 and creates no evidence', async () => {
    const before = await ctx.ownerDb.query<{ n: number }>(
      'SELECT count(*)::int AS n FROM raw_scan_event',
    );
    const unknown = await scan('A'.repeat(43), station.deviceId);
    expect(unknown.statusCode).toBe(401);
    expect(unknown.json<Problem>().code).toBe('device_unknown');
    for (const authorization of [
      'Basic dXNlcjpwYXNz',
      'Bearer',
      'bearer  ',
      `Token ${station.token}`,
    ]) {
      const r = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/scans',
        headers: { authorization },
        payload: {},
      });
      expect(r.statusCode, authorization).toBe(401);
    }
    const after = await ctx.ownerDb.query<{ n: number }>(
      'SELECT count(*)::int AS n FROM raw_scan_event',
    );
    expect(after.rows[0]!.n).toBe(before.rows[0]!.n);
  });

  it('TC-SEC-003 a station cannot submit scans or heartbeats as another station', async () => {
    const spoof = await scan(station.token!, sibling.deviceId);
    expect(spoof.statusCode).toBe(403);
    expect(spoof.json<Problem>().code).toBe('station_mismatch');

    const heartbeat = await ctx.app.inject({
      method: 'POST',
      url: `/api/v1/devices/${sibling.deviceId}/heartbeat`,
      headers: { authorization: `Bearer ${station.token}` },
      payload: {
        app_version: '1.0.0',
        queue_depth: 0,
        persistence_granted: true,
        scanner_mode: 'keyboard_wedge',
        readiness: 'ready',
        device_time: new Date().toISOString(),
      },
    });
    expect(heartbeat.statusCode).toBe(403);
    expect(heartbeat.json<Problem>().code).toBe('device_mismatch');

    const roster = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/devices/${sibling.deviceId}/roster`,
      headers: { authorization: `Bearer ${station.token}` },
    });
    expect(roster.statusCode).toBe(403);
    expect(roster.json<Problem>().code).toBe('device_mismatch');
  });

  it('SEC-006 a station credential never opens staff endpoints, even next to a staff cookie', async () => {
    const r = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/students?center_id=${center}`,
      headers: { authorization: `Bearer ${station.token}` },
    });
    expect(r.statusCode).toBe(403);
    expect(r.json<Problem>().code).toBe('device_not_allowed');

    // Bearer and a valid staff cookie together: the station principal wins, so no staff rights.
    const both = await ctx.app.inject({
      method: 'GET',
      url: `/api/v1/students?center_id=${center}`,
      headers: {
        authorization: `Bearer ${station.token}`,
        cookie: `${SESSION_COOKIE}=${lead.cookie}`,
      },
    });
    expect(both.statusCode).toBe(403);
    expect(both.json<Problem>().code).toBe('device_not_allowed');

    // A staff session cannot submit scans as a station.
    const staffScan = await lead.request({
      method: 'POST',
      url: '/api/v1/scans',
      headers: { 'idempotency-key': uuidv7() },
      payload: {},
    });
    expect(staffScan.statusCode).toBe(403);
    expect(staffScan.json<Problem>().code).toBe('user_not_allowed');
  });

  it('TC-SEC-003 revocation through the API takes effect on the very next station request', async () => {
    const d = await createDevice(ctx.ownerDb, { centerId: center, label: 'Desk to retire' });
    expect((await scan(d.token!, d.deviceId)).statusCode).toBe(200);
    const view = await lead.request({ method: 'GET', url: `/api/v1/devices/${d.deviceId}` });
    expect(view.statusCode).toBe(200);
    const revoke = await lead.request({
      method: 'POST',
      url: `/api/v1/devices/${d.deviceId}/revocation`,
      payload: { version: view.json<{ version: number }>().version, reason: 'lost' },
    });
    expect(revoke.statusCode).toBe(200);
    const after = await scan(d.token!, d.deviceId);
    expect(after.statusCode).toBe(401);
    expect(after.json<Problem>().code).toBe('device_revoked');
    const stored = await ctx.ownerDb.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM audit_event WHERE object_id = $1 AND action LIKE 'device.%revoked'`,
      [d.deviceId],
    );
    expect(stored.rows[0]!.n).toBe(1);
  });

  it('TC-SEC-003 a station of an inactive center is refused', async () => {
    const d = await createDevice(ctx.ownerDb, { centerId: otherCenter, label: 'Closing desk' });
    await ctx.ownerDb.query(`UPDATE center SET status = 'inactive' WHERE center_id = $1`, [
      otherCenter,
    ]);
    try {
      const r = await scan(d.token!, d.deviceId);
      expect(r.statusCode).toBe(401);
      expect(r.json<Problem>().code).toBe('center_inactive');
    } finally {
      await ctx.ownerDb.query(`UPDATE center SET status = 'active' WHERE center_id = $1`, [
        otherCenter,
      ]);
    }
  });

  it('SEC-030 only a hash of the station credential is stored', async () => {
    const { rows } = await ctx.ownerDb.query<{ credential_hash: Buffer | string }>(
      'SELECT credential_hash FROM device WHERE device_id = $1',
      [station.deviceId],
    );
    const stored = rows[0]!.credential_hash;
    const asText = Buffer.isBuffer(stored) ? stored.toString('hex') : String(stored);
    expect(asText).not.toContain(station.token!);
    expect(asText).not.toContain(Buffer.from(station.token!).toString('hex'));
  });
});

describe('WP-H1 break-glass scope and expiry (FR-077, SEC-006)', () => {
  const ctx = useTestApp();
  let centerA: string;
  let centerB: string;
  let tech: TestSession;
  let techUserId: string;

  beforeAll(async () => {
    centerA = (await createCenter(ctx.ownerDb)).centerId;
    centerB = (await createCenter(ctx.ownerDb)).centerId;
    const user = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'technical_admin' }],
      mfa: true,
    });
    techUserId = user.userId;
    tech = await signIn(ctx.app, ctx.ownerDb, user);
  });

  const students = (centerId: string) =>
    tech.request({ method: 'GET', url: `/api/v1/students?center_id=${centerId}` });

  it('FR-077 without a grant a technical administrator cannot read student data', async () => {
    expect((await students(centerA)).statusCode).toBe(403);
  });

  it('FR-077 durations beyond the configured maximum are refused', async () => {
    const r = await tech.request({
      method: 'POST',
      url: '/api/v1/break-glass',
      payload: { reason: 'Investigating a station fault', center_id: centerA, duration_min: 241 },
    });
    expect([400, 422]).toContain(r.statusCode);
    const configured = await tech.request({
      method: 'POST',
      url: '/api/v1/break-glass',
      payload: { reason: 'Investigating a station fault', center_id: centerA, duration_min: 121 },
    });
    expect(configured.statusCode).toBe(422);
  });

  it('FR-077 a center grant is read-only, limited to that center, audited, and expires', async () => {
    const g = await tech.request({
      method: 'POST',
      url: '/api/v1/break-glass',
      payload: {
        reason: 'Investigating a station fault',
        center_id: centerA,
        duration_min: 30,
        ticket_ref: 'INC-1001',
      },
    });
    expect(g.statusCode).toBe(201);
    const grantId = g.json<{ grant_id: string }>().grant_id;

    expect((await students(centerA)).statusCode).toBe(200);
    expect((await students(centerB)).statusCode).toBe(404);
    const write = await tech.request({
      method: 'POST',
      url: '/api/v1/students',
      payload: {
        display_name: 'Should Not Exist',
        short_display_name: 'Nobody',
        center_id: centerA,
        programs: [
          {
            program_id: await getProgram(ctx.ownerDb, 'MATH'),
            start_date: new Date().toISOString().slice(0, 10),
          },
        ],
        confirm_not_duplicate: true,
      },
    });
    expect(write.statusCode).toBe(403);
    // A second concurrent grant is refused.
    const again = await tech.request({
      method: 'POST',
      url: '/api/v1/break-glass',
      payload: { reason: 'Investigating a station fault', center_id: centerB, duration_min: 30 },
    });
    expect(again.statusCode).toBe(409);

    const audit = await ctx.ownerDb.query<{ actor_id: string; reason: string }>(
      `SELECT actor_id, reason FROM audit_event WHERE action = 'break_glass.activated' AND object_id = $1`,
      [grantId],
    );
    expect(audit.rows).toEqual([{ actor_id: techUserId, reason: 'Investigating a station fault' }]);

    // Expiry: move the window into the past (keeps break_glass_window satisfied).
    await ctx.ownerDb.query(
      `UPDATE break_glass_grant
          SET granted_at = now() - interval '40 minutes', expires_at = now() - interval '10 minutes'
        WHERE grant_id = $1`,
      [grantId],
    );
    expect((await students(centerA)).statusCode).toBe(403);
  });

  it('FR-077 revocation ends access immediately and is audited', async () => {
    const g = await tech.request({
      method: 'POST',
      url: '/api/v1/break-glass',
      payload: { reason: 'Second investigation', center_id: centerB, duration_min: 15 },
    });
    expect(g.statusCode).toBe(201);
    const grantId = g.json<{ grant_id: string }>().grant_id;
    expect((await students(centerB)).statusCode).toBe(200);
    const end = await tech.request({
      method: 'POST',
      url: `/api/v1/break-glass/${grantId}/revocation`,
      payload: {},
    });
    expect(end.statusCode).toBe(200);
    expect((await students(centerB)).statusCode).toBe(403);
    const audit = await ctx.ownerDb.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM audit_event WHERE action = 'break_glass.revoked' AND object_id = $1`,
      [grantId],
    );
    expect(audit.rows[0]!.n).toBe(1);
  });
});

describe('WP-H1 audit integrity and security-event logging (TC-AUD-001, SEC-028, SEC-029)', () => {
  const ctx = useTestApp();
  let center: string;
  let hq: TestSession;
  let hqUserId: string;

  beforeAll(async () => {
    center = (await createCenter(ctx.ownerDb)).centerId;
    const user = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin' }],
      mfa: true,
    });
    hqUserId = user.userId;
    hq = await signIn(ctx.app, ctx.ownerDb, user);
  });

  const actions = async (sql: string, params: unknown[]) =>
    (await ctx.ownerDb.query<{ action: string }>(sql, params)).rows.map((r) => r.action);

  it('TC-AUD-001 SEC-028 security events are written to the audit log without secrets', async () => {
    const target = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_staff', centerId: center }],
    });
    const wrongPassword = 'Wrong-Password-Value-77';
    for (let i = 0; i < 5; i += 1) {
      await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/auth/sign-in',
        payload: { login: target.login, password: wrongPassword },
        remoteAddress: '10.9.0.1',
      });
    }
    const grant = await hq.request({
      method: 'POST',
      url: `/api/v1/users/${target.userId}/roles`,
      payload: {
        roles: [{ role: 'center_lead', center_id: center }],
        reason: 'Promotion for the security test',
      },
    });
    expect(grant.statusCode).toBe(200);
    const exp = await hq.request({
      method: 'POST',
      url: '/api/v1/exports',
      payload: {
        center_id: center,
        report: 'daily_register',
        date: new Date().toISOString().slice(0, 10),
        format: 'csv',
      },
    });
    expect([200, 201, 202]).toContain(exp.statusCode);

    const own = await actions(
      `SELECT action FROM audit_event WHERE object_id = $1 OR actor_id = $1 ORDER BY seq`,
      [target.userId],
    );
    expect(own).toEqual(expect.arrayContaining(['auth.sign_in_failed', 'auth.account_locked']));
    const admin = await actions(`SELECT action FROM audit_event WHERE actor_id = $1 ORDER BY seq`, [
      hqUserId,
    ]);
    expect(admin).toEqual(
      expect.arrayContaining([
        'auth.sign_in',
        'auth.mfa_verified',
        'user.role_granted',
        'export.created',
      ]),
    );

    // Audit rows carry no password, hash, session token or CSRF token.
    const dump = await ctx.ownerDb.query<{ row: string }>(
      `SELECT row_to_json(a)::text AS row FROM audit_event a WHERE actor_id = ANY($1) OR object_id = ANY($1)`,
      [[target.userId, hqUserId]],
    );
    const text = dump.rows.map((r) => r.row).join('\n');
    expect(text).not.toContain(wrongPassword);
    expect(text).not.toContain(target.password);
    expect(text).not.toContain(hq.cookie);
    expect(text).not.toContain(hq.csrf);
    expect(text).not.toMatch(/\$argon2/);
  });

  it('AC-S6 the API database role cannot change or delete audit or raw scan evidence', async () => {
    for (const sql of [
      `UPDATE audit_event SET reason = 'x' WHERE seq = 1`,
      `DELETE FROM audit_event WHERE seq = 1`,
      `TRUNCATE audit_event`,
      `UPDATE raw_scan_event SET value_masked = 'x'`,
      `DELETE FROM raw_scan_event`,
    ]) {
      await expect(ctx.appDb.query(sql), sql).rejects.toThrow();
    }
    // Even the owner is stopped by the immutability trigger.
    await expect(
      ctx.ownerDb.query(`UPDATE audit_event SET reason = 'x' WHERE seq = 1`),
    ).rejects.toThrow();
  });

  it('TC-AUD-001 SEC-029 tampering with a stored audit row is detected by chain verification', async () => {
    const ok = await hq.request({
      method: 'POST',
      url: '/api/v1/audit-log/verification',
      payload: {},
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json<{ ok: boolean }>().ok).toBe(true);

    const target = await ctx.ownerDb.query<{ seq: string }>(
      `SELECT seq FROM audit_event WHERE action = 'auth.sign_in' ORDER BY seq LIMIT 1`,
    );
    const seq = Number(target.rows[0]!.seq);
    await ctx.ownerDb.query('ALTER TABLE audit_event DISABLE TRIGGER audit_event_immutable');
    try {
      await ctx.ownerDb.query(
        `UPDATE audit_event SET after_summary = '{"forged":true}'::jsonb WHERE seq = $1`,
        [seq],
      );
    } finally {
      await ctx.ownerDb.query('ALTER TABLE audit_event ENABLE TRIGGER audit_event_immutable');
    }
    const broken = await hq.request({
      method: 'POST',
      url: '/api/v1/audit-log/verification',
      payload: {},
    });
    expect(broken.statusCode).toBe(200);
    expect(broken.json<{ ok: boolean; broken_at_seq: number }>()).toMatchObject({
      ok: false,
      broken_at_seq: seq,
    });
  });
});

describe('WP-H1 request size and upload limits (SEC-018, API-018, TC-SEC-023)', () => {
  const ctx = useTestApp();
  let center: string;
  let hq: TestSession;

  beforeAll(async () => {
    center = (await createCenter(ctx.ownerDb)).centerId;
    const user = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin' }],
      mfa: true,
    });
    hq = await signIn(ctx.app, ctx.ownerDb, user);
  });

  const importBody = (content: string, fileName = 'students.csv') =>
    hq.request({
      method: 'POST',
      url: '/api/v1/imports',
      payload: { file_name: fileName, content_base64: content },
    });

  it('TC-SEC-023 API-018 JSON bodies over 1 MiB are refused with 413 before any processing', async () => {
    const r = await hq.request({
      method: 'POST',
      url: '/api/v1/students',
      payload: { display_name: 'x'.repeat(1024 * 1024 + 10), center_id: center },
    });
    expect(r.statusCode).toBe(413);
    expect(r.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(r.body).not.toContain('xxxxxxxx');
  });

  it('TC-SEC-023 API-018 unauthenticated large bodies are refused without reading them as staff input', async () => {
    const r = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/sign-in',
      payload: { login: 'a', password: 'p'.repeat(2 * 1024 * 1024) },
    });
    expect(r.statusCode).toBe(413);
  });

  it('TC-SEC-023 import files over the 5 MB limit are refused (schema 400, transport 413)', async () => {
    const max = Math.ceil((IMPORT_MAX_FILE_BYTES * 4) / 3) + 4;
    const justOver = 'A'.repeat(max + 4);
    expect((await importBody(justOver)).statusCode).toBe(400);
    const farOver = 'A'.repeat(max + 512 * 1024);
    expect((await importBody(farOver)).statusCode).toBe(413);
  });

  it('TC-SEC-023 only .csv/.xlsx file names and base64 content are accepted', async () => {
    const content = Buffer.from('display_name\nTest Student\n').toString('base64');
    for (const name of ['students.exe', 'students.csv.html', '../../etc/passwd', 'students']) {
      expect((await importBody(content, name)).statusCode, name).toBe(400);
    }
    expect((await importBody('not base64 !!!')).statusCode).toBe(400);
  });

  it('TC-SEC-023 API-018 non-JSON content types are refused with 415', async () => {
    const r = await hq.request({
      method: 'POST',
      url: '/api/v1/imports',
      headers: { 'content-type': 'multipart/form-data; boundary=x' },
      payload: '--x\r\nContent-Disposition: form-data; name="f"\r\n\r\nabc\r\n--x--',
    });
    expect(r.statusCode).toBe(415);
    const xml = await hq.request({
      method: 'POST',
      url: '/api/v1/students',
      headers: { 'content-type': 'application/xml' },
      payload: '<student/>',
    });
    expect(xml.statusCode).toBe(415);
  });
});
