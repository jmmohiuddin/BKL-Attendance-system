import { spawn, type ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { v7 as uuidv7 } from 'uuid';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { useTestApp } from '../core/testing/app.ts';
import {
  createCenter,
  createCredential,
  createStudent,
  createUser,
  getProgram,
  type TestUser,
} from '../core/testing/factories.ts';
import { totpCode } from '../modules/access/totp.ts';

/**
 * WP-H1 log redaction (TC-SEC-014, NFR-059, NFR-100, API-017, SEC-030, DOC-040 area 6): the real
 * API process (src/server.ts, NODE_ENV=production, LOG_LEVEL=info) is exercised over HTTP while its
 * stdout is captured. Every line must be JSON carrying a request id where it concerns a request, and
 * no line may contain a password, a student or staff name, a scan credential value, a session cookie,
 * a CSRF token, a station bearer credential, a pairing code, a TOTP secret or code, or a search term.
 */

const API_DIR = fileURLToPath(new URL('../..', import.meta.url));

async function freePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = createServer();
    srv.unref();
    srv.on('error', reject);
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      srv.close(() => resolve(typeof addr === 'object' && addr ? addr.port : 0));
    });
  });
}

const secret = () => randomBytes(32).toString('base64');
const SECRETS = {
  SESSION_SECRET: secret(),
  CREDENTIAL_PEPPER: secret(),
  DATA_ENCRYPTION_KEY: secret(),
};

describe('WP-H1 log redaction and security event log in the production process (TC-SEC-014, NFR-059, NFR-100, SEC-028)', () => {
  const ctx = useTestApp({ env: SECRETS });
  let child: ChildProcess;
  let base: string;
  let output = '';
  const sensitive: Array<[string, string]> = [];
  const keep = (label: string, value: string) => {
    sensitive.push([label, value]);
    return value;
  };

  beforeAll(async () => {
    const port = await freePort();
    base = `http://127.0.0.1:${port}`;
    child = spawn(process.execPath, ['--import', 'tsx', 'src/server.ts'], {
      cwd: API_DIR,
      env: {
        PATH: process.env.PATH ?? '',
        NODE_ENV: 'production',
        BASE_URL: 'https://attendance.example.test',
        LOG_LEVEL: 'info',
        HOST: '127.0.0.1',
        PORT: String(port),
        DATABASE_URL: ctx.database.url,
        DATABASE_APP_ROLE: 'bkl_app',
        JOBS_ENABLED: 'false',
        ...SECRETS,
      },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    child.stdout!.on('data', (d: Buffer) => (output += d.toString('utf8')));
    child.stderr!.on('data', (d: Buffer) => (output += d.toString('utf8')));
    const deadline = Date.now() + 30_000;
    for (;;) {
      try {
        if ((await fetch(`${base}/health`)).ok) break;
      } catch {
        // not listening yet
      }
      if (Date.now() > deadline || child.exitCode !== null) {
        throw new Error(`API process did not start:\n${output}`);
      }
      await new Promise((r) => setTimeout(r, 200));
    }
  }, 60_000);

  afterAll(async () => {
    if (child && child.exitCode === null) {
      const exited = new Promise((r) => child.once('exit', r));
      child.kill('SIGTERM');
      await exited;
    }
  });

  type Res = { status: number; body: Record<string, unknown>; cookie: string | null };
  const call = async (
    method: string,
    path: string,
    opts: { body?: unknown; cookie?: string; csrf?: string; bearer?: string } = {},
  ): Promise<Res> => {
    const headers: Record<string, string> = {};
    if (opts.body !== undefined) headers['content-type'] = 'application/json';
    if (opts.cookie) headers.cookie = `bkl_sid=${opts.cookie}`;
    if (opts.csrf) headers['x-csrf-token'] = opts.csrf;
    if (opts.bearer) {
      headers.authorization = `Bearer ${opts.bearer}`;
      const eventId = (opts.body as { event_id?: string } | undefined)?.event_id;
      if (eventId) headers['idempotency-key'] = eventId;
    }
    const r = await fetch(`${base}${path}`, {
      method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
      redirect: 'manual',
    });
    const set = r.headers.get('set-cookie');
    const cookie = set ? (/bkl_sid=([^;]+)/.exec(set)?.[1] ?? null) : null;
    const text = await r.text();
    let body: Record<string, unknown> = {};
    try {
      body = JSON.parse(text) as Record<string, unknown>;
    } catch {
      body = {};
    }
    return { status: r.status, body, cookie };
  };

  const signIn = async (user: TestUser) => {
    const s = await call('POST', '/api/v1/auth/sign-in', {
      body: { login: user.login, password: user.password },
    });
    expect(s.status).toBe(200);
    const cookie = keep('session cookie', s.cookie!);
    const csrf = keep('csrf token', s.body.csrf_token as string);
    if (s.body.status === 'mfa_required') {
      const code = keep('totp code', totpCode(user.totpSecret!));
      const v = await call('POST', '/api/v1/auth/mfa/verify', { body: { code }, cookie, csrf });
      expect(v.status).toBe(200);
      return {
        cookie: keep('rotated cookie', v.cookie ?? cookie),
        csrf: (v.body.csrf_token as string) ?? csrf,
      };
    }
    return { cookie, csrf };
  };

  it('TC-SEC-014 NFR-059 no sensitive value reaches the log stream', async () => {
    const center = (await createCenter(ctx.ownerDb)).centerId;
    const leadUser = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId: center }],
      mfa: true,
      displayName: keep('staff name', 'Rahela Quorvintasdottir'),
      password: keep('password', 'Saffron-Lattice-Quiver-93'),
    });
    keep('totp secret', leadUser.totpSecret!);
    keep('login', leadUser.login);

    // Failed sign-ins (wrong password, unknown login).
    const wrong = keep('wrong password', 'Mistyped-Orchard-Signal-11');
    expect(
      (
        await call('POST', '/api/v1/auth/sign-in', {
          body: { login: leadUser.login, password: wrong },
        })
      ).status,
    ).toBe(401);
    expect(
      (
        await call('POST', '/api/v1/auth/sign-in', {
          body: { login: keep('unknown login', 'zebulon.notauser'), password: wrong },
        })
      ).status,
    ).toBe(401);

    const lead = await signIn(leadUser);

    // Student with a distinctive name, created through the API.
    const studentName = keep('student name', 'Tahsinul Brevornikov');
    const created = await call('POST', '/api/v1/students', {
      body: {
        display_name: studentName,
        short_display_name: keep('student short name', 'Brevornikov'),
        center_id: center,
        programs: [
          {
            program_id: await getProgram(ctx.ownerDb, 'MATH'),
            start_date: new Date().toISOString().slice(0, 10),
          },
        ],
        confirm_not_duplicate: true,
      },
      ...lead,
    });
    expect(created.status).toBe(201);

    // Search by name in the query string.
    const search = await call(
      'GET',
      `/api/v1/students?center_id=${center}&q=${encodeURIComponent('Brevornikov')}`,
      lead,
    );
    expect(search.status).toBe(200);

    // Station enrolment: pairing code and the bearer credential.
    const enrol = await call('POST', '/api/v1/devices/enrolment', {
      body: { center_id: center, label: 'Front desk log test' },
      ...lead,
    });
    expect(enrol.status).toBe(201);
    const pairing = keep('pairing code', enrol.body.pairing_code as string);
    keep('pairing code digits', pairing.replace(/\D/g, ''));
    const redeem = await call('POST', '/api/v1/devices/enrolment/redeem', {
      body: { pairing_code: pairing, app_version: '1.0.0' },
    });
    expect(redeem.status).toBe(200);
    const bearer = keep('station credential', redeem.body.credential as string);
    const deviceId = redeem.body.device_id as string;

    // Scans: a known credential, an unknown value, and a bad bearer.
    const admin = (
      await ctx.ownerDb.query<{ user_id: string }>(
        'SELECT user_id FROM staff_user WHERE user_id = $1',
        [leadUser.userId],
      )
    ).rows[0]!.user_id;
    const { studentId } = await createStudent(ctx.ownerDb, {
      centerId: center,
      createdBy: admin,
      displayName: keep('seeded student name', 'Orlaithe Vankemsworth'),
    });
    const credential = await createCredential(ctx.ownerDb, ctx.config, {
      studentId,
      centerId: center,
      createdBy: admin,
      value: keep('credential value', 'WS7QX4ZP9K'),
    });
    expect(credential.value).toBe('WS7QX4ZP9K');
    for (const value of [credential.value, keep('unknown scan value', 'WSNOPE88123')]) {
      const s = await call('POST', '/api/v1/scans', {
        bearer,
        body: {
          event_id: uuidv7(),
          station_id: deviceId,
          occurred_at: new Date().toISOString(),
          sequence: Math.floor(Math.random() * 1e6),
          value,
        },
      });
      expect(s.status).toBe(200);
    }
    expect(
      (await call('GET', '/api/v1/auth/me', { bearer: keep('bad bearer', 'B'.repeat(43)) })).status,
    ).toBe(401);

    // Probe another center by id (SEC-028: access denied for another center alerts every time).
    const otherCenter = (await createCenter(ctx.ownerDb)).centerId;
    expect((await call('GET', `/api/v1/centers/${otherCenter}/settings`, lead)).status).toBe(404);

    // Password change and a validation error that echoes nothing.
    const newPassword = keep('new password', 'Granite-Willow-Comet-58');
    const pw = await call('POST', '/api/v1/auth/password', {
      body: { current_password: leadUser.password, new_password: newPassword },
      ...lead,
    });
    expect(pw.status).toBe(200);

    // Let the process flush.
    await new Promise((r) => setTimeout(r, 300));
    const lines = output.split('\n').filter((l) => l.trim() !== '');
    expect(lines.length).toBeGreaterThan(10);

    const notJson: string[] = [];
    const requestLinesWithoutId: string[] = [];
    for (const line of lines) {
      let parsed: Record<string, unknown>;
      try {
        parsed = JSON.parse(line) as Record<string, unknown>;
      } catch {
        notJson.push(line.slice(0, 120));
        continue;
      }
      if (parsed.req || parsed.res) {
        if (typeof parsed.reqId !== 'string' && typeof parsed.request_id !== 'string') {
          requestLinesWithoutId.push(line.slice(0, 120));
        }
      }
    }
    expect(notJson).toEqual([]);
    expect(requestLinesWithoutId).toEqual([]);

    // SEC-028 / TC-AUD-001: security events reach the log stream (a copy for the log service and
    // its alerts), with ids only.
    const events = lines
      .map((l) => JSON.parse(l) as Record<string, unknown>)
      .filter((l) => typeof l.security_event === 'string');
    const named = (name: string) => events.filter((e) => e.security_event === name);
    expect(named('auth.sign_in_failed').length).toBeGreaterThanOrEqual(2);
    expect(named('auth.sign_in_failed').every((e) => e.alert === false)).toBe(true);
    expect(named('device.enrolled')).toEqual([
      expect.objectContaining({ alert: true, center_id: center, object_id: deviceId }),
    ]);
    expect(named('auth.password_changed')).toEqual([
      expect.objectContaining({ alert: false, actor_id: leadUser.userId }),
    ]);
    expect(named('access.cross_center_denied')).toEqual([
      expect.objectContaining({
        alert: true,
        level: 40,
        actor_id: leadUser.userId,
        center_id: otherCenter,
        permission: 'settings.read',
      }),
    ]);

    const leaks = sensitive
      .filter(([, value]) => value && value.length >= 6 && output.includes(value))
      .map(([label]) => label);
    expect(leaks).toEqual([]);
    expect(output).not.toMatch(/\$argon2/);
    expect(output).not.toMatch(/"(authorization|cookie|x-csrf-token)":"(?!\[redacted\])/i);
  }, 60_000);
});
