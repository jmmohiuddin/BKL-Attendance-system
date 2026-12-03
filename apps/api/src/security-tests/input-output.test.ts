import Fastify from 'fastify';
import { v7 as uuidv7 } from 'uuid';
import { beforeAll, describe, expect, it } from 'vitest';
import { registerErrorHandling } from '../core/errors/handler.ts';
import { useTestApp } from '../core/testing/app.ts';
import {
  createCenter,
  createCredential,
  createDevice,
  createStudent,
  createUser,
} from '../core/testing/factories.ts';
import { registeredRoutes } from '../core/testing/security.ts';
import { signIn, type TestSession } from '../core/testing/session.ts';

/**
 * WP-H1 input handling and output safety (ASVS V1/V2/V3 L2, API-018, SEC-004, SEC-008, SEC-018,
 * SEC-030, DOC-040 areas 6, 7, 11 and 17; TC-SEC-009, TC-SEC-014, TC-SEC-023, TC-UNK-002):
 * mass assignment (strict bodies everywhere), prototype poisoning, SQL injection probes on every
 * free-text search / filter / cursor parameter, scan input treated as untrusted (XSS, control
 * characters, over-long), problem+json never leaks stack traces or SQL, and security headers on
 * every kind of response.
 */

type Problem = { type?: string; title?: string; status?: number; code?: string; detail?: string };
type JsonSchema = {
  type?: string | string[];
  properties?: Record<string, JsonSchema>;
  additionalProperties?: boolean | JsonSchema;
  items?: JsonSchema | JsonSchema[];
  anyOf?: JsonSchema[];
  oneOf?: JsonSchema[];
  allOf?: JsonSchema[];
};

/** Paths (within a body schema) of object schemas that accept unknown keys. */
function looseObjects(schema: JsonSchema | undefined, path = '$'): string[] {
  if (!schema || typeof schema !== 'object') return [];
  const out: string[] = [];
  if (schema.properties) {
    if (schema.additionalProperties !== false) out.push(path);
    for (const [k, v] of Object.entries(schema.properties))
      out.push(...looseObjects(v, `${path}.${k}`));
  } else if (
    (schema.type === 'object' || (Array.isArray(schema.type) && schema.type.includes('object'))) &&
    schema.additionalProperties === undefined
  ) {
    out.push(path);
  }
  for (const key of ['anyOf', 'oneOf', 'allOf'] as const) {
    (schema[key] ?? []).forEach((s, i) => out.push(...looseObjects(s, `${path}.${key}[${i}]`)));
  }
  if (schema.items) {
    const items = Array.isArray(schema.items) ? schema.items : [schema.items];
    items.forEach((s) => out.push(...looseObjects(s, `${path}[]`)));
  }
  return out;
}

const SQLI_PROBES = [
  `' OR '1'='1`,
  `' OR 1=1 --`,
  `'; DROP TABLE student; --`,
  `%' OR '%'='`,
  `\\'; SELECT pg_sleep(5); --`,
  `$$ OR $$1$$=$$1`,
  `1) OR (1=1`,
  `" OR ""="`,
];

describe('WP-H1 input validation, injection and output safety', () => {
  const ctx = useTestApp();
  let center: string;
  let hq: TestSession;
  let lead: TestSession;
  let station: { deviceId: string; token: string };
  let adminId: string;

  beforeAll(async () => {
    center = (await createCenter(ctx.ownerDb)).centerId;
    const admin = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin', centerId: null }],
      mfa: true,
    });
    adminId = admin.userId;
    hq = await signIn(ctx.app, ctx.ownerDb, admin);
    lead = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_lead', centerId: center }],
        mfa: true,
      }),
    );
    const d = await createDevice(ctx.ownerDb, { centerId: center });
    station = { deviceId: d.deviceId, token: d.token! };
    for (let i = 0; i < 3; i++) {
      const { studentId } = await createStudent(ctx.ownerDb, {
        centerId: center,
        createdBy: adminId,
        displayName: `Injection Probe Child ${i}`,
      });
      await createCredential(ctx.ownerDb, ctx.config, {
        studentId,
        centerId: center,
        createdBy: adminId,
      });
    }
  });

  describe('API-018 mass assignment: every request body rejects unknown fields', () => {
    it('every JSON request body schema in the API is closed (additionalProperties: false)', () => {
      const spec = ctx.app.swagger() as {
        paths: Record<
          string,
          Record<string, { requestBody?: { content?: Record<string, { schema?: JsonSchema }> } }>
        >;
      };
      const loose: string[] = [];
      let bodies = 0;
      for (const [path, ops] of Object.entries(spec.paths)) {
        for (const [method, op] of Object.entries(ops)) {
          const schema = op.requestBody?.content?.['application/json']?.schema;
          if (!schema) continue;
          bodies++;
          for (const p of looseObjects(schema)) loose.push(`${method.toUpperCase()} ${path} ${p}`);
        }
      }
      expect(bodies).toBeGreaterThanOrEqual(50);
      // Free-form maps by design: settings values (validated per key by the settings registry).
      const allowed = (l: string) =>
        / \/api\/v1\/(centers\/\{id\}\/settings|settings\/global) \$\.values$/.test(l);
      expect(loose.filter((l) => !allowed(l))).toEqual([]);
    });

    it('privilege fields smuggled into bodies are refused with 400', async () => {
      const probes: Array<[TestSession, Parameters<TestSession['request']>[0]]> = [
        [
          lead,
          {
            method: 'PATCH',
            url: '/api/v1/users/me',
            payload: { locale: 'en', roles: ['hq_admin'] },
          },
        ],
        [
          lead,
          {
            method: 'PATCH',
            url: '/api/v1/users/me',
            payload: { locale: 'en', status: 'active', mfa_enrolled: true },
          },
        ],
        [
          lead,
          {
            method: 'POST',
            url: '/api/v1/devices/enrolment',
            payload: {
              center_id: center,
              label: 'Mass assign',
              status: 'active',
              credential_hash: 'x',
            },
          },
        ],
        [
          hq,
          {
            method: 'POST',
            url: '/api/v1/students',
            payload: {
              display_name: 'Mass Assign',
              short_display_name: 'Mass',
              center_id: center,
              student_id: uuidv7(),
              created_by: uuidv7(),
            },
          },
        ],
        [
          hq,
          {
            method: 'POST',
            url: '/api/v1/break-glass',
            payload: { reason: 'Mass assignment probe text', expires_at: '2099-01-01T00:00:00Z' },
          },
        ],
      ];
      for (const [s, req] of probes) {
        const r = await s.request(req);
        expect(r.statusCode, `${req.method} ${JSON.stringify(req.url)}`).toBe(400);
        expect(r.json<Problem>().type).toMatch(/validation-error$/);
      }
    });

    it('unknown query parameters are refused too (strict querystrings)', async () => {
      const r = await lead.request({
        method: 'GET',
        url: `/api/v1/students?center_id=${center}&all_centers=true`,
      });
      expect(r.statusCode).toBe(400);
    });

    it('prototype poisoning (__proto__ / constructor.prototype) is refused', async () => {
      for (const payload of [
        '{"locale":"en","__proto__":{"isAdmin":true}}',
        '{"locale":"en","constructor":{"prototype":{"isAdmin":true}}}',
      ]) {
        const r = await lead.request({
          method: 'PATCH',
          url: '/api/v1/users/me',
          headers: { 'content-type': 'application/json' },
          payload,
        });
        expect(r.statusCode).toBe(400);
      }
      expect(({} as Record<string, unknown>).isAdmin).toBeUndefined();
    });
  });

  describe('SQL injection probes (parameterised queries, API-018)', () => {
    const searches = () => [
      (p: string) => `/api/v1/students?center_id=${center}&q=${encodeURIComponent(p)}`,
      (p: string) => `/api/v1/students?q=${encodeURIComponent(p)}`,
      (p: string) => `/api/v1/history/sessions?center_id=${center}&q=${encodeURIComponent(p)}`,
      (p: string) => `/api/v1/users?q=${encodeURIComponent(p)}`,
      (p: string) =>
        `/api/v1/students/duplicates?center_id=${center}&name=${encodeURIComponent(p)}`,
      (p: string) => `/api/v1/audit-log?action=${encodeURIComponent(p)}`,
      (p: string) => `/api/v1/audit-log?object_type=${encodeURIComponent(p)}`,
    ];

    it('no probe causes a server error, and none widens a search', async () => {
      const failures: string[] = [];
      for (const url of searches()) {
        for (const probe of SQLI_PROBES) {
          const r = await hq.request({ method: 'GET', url: url(probe) });
          if (r.statusCode >= 500) failures.push(`${url(probe)} -> ${r.statusCode}`);
          if (r.statusCode === 200) {
            const items = r.json<{ items?: unknown[] }>().items ?? [];
            if (items.length > 0) failures.push(`${url(probe)} returned ${items.length} rows`);
          } else if (r.statusCode !== 400) {
            failures.push(`${url(probe)} -> ${r.statusCode}`);
          }
          // The probe is never reflected back in an error body (reflected XSS / info leak).
          if (r.statusCode >= 400 && r.body.includes(probe))
            failures.push(`${url(probe)} reflected`);
        }
      }
      expect(failures).toEqual([]);
      const still = await ctx.ownerDb.query('SELECT count(*)::int AS n FROM student');
      expect(still.rows[0]).toMatchObject({ n: expect.any(Number) });
    });

    it('forged pagination cursors are refused without a server error', async () => {
      const forged = [
        Buffer.from(JSON.stringify({ k: "' OR 1=1 --", id: "x' OR '1'='1" })).toString('base64url'),
        Buffer.from(
          JSON.stringify({ k: '2026-01-01T00:00:00Z', id: "'; DROP TABLE audit_event; --" }),
        ).toString('base64url'),
        'not-base64-%%%',
        Buffer.from('{"k":').toString('base64url'),
      ];
      const lists = [
        `/api/v1/students?center_id=${center}`,
        '/api/v1/users',
        '/api/v1/audit-log',
        '/api/v1/break-glass',
        `/api/v1/centers/${center}/scans`,
        `/api/v1/history/sessions?center_id=${center}`,
      ];
      const failures: string[] = [];
      for (const list of lists) {
        for (const c of forged) {
          const r = await hq.request({
            method: 'GET',
            url: `${list}${list.includes('?') ? '&' : '?'}cursor=${encodeURIComponent(c)}`,
          });
          if (
            r.statusCode >= 500 ||
            (r.statusCode === 200 && r.json<{ items: unknown[] }>().items.length > 50)
          ) {
            failures.push(`${list} ${c.slice(0, 12)} -> ${r.statusCode}`);
          }
        }
      }
      expect(failures).toEqual([]);
    });

    it('router-level errors (bad percent-encoding, over-long parameter) are problem+json without reflection', async () => {
      const long = 'x'.repeat(300);
      for (const [url, status] of [
        [`/api/v1/students/${long}`, 414],
        ['/api/v1/students/%E0%A4%A', 400],
      ] as const) {
        const r = await hq.request({ method: 'GET', url });
        expect(r.statusCode, url).toBe(status);
        expect(r.headers['content-type']).toMatch(/application\/problem\+json/);
        expect(r.headers['x-content-type-options']).toBe('nosniff');
        expect(r.headers['content-security-policy']).toMatch(/default-src 'none'/);
        expect(r.body).not.toContain('FST_ERR');
        expect(r.body).not.toContain(long);
        expect(r.body).not.toContain('%E0');
        expect(r.json<Problem>().type).toMatch(/validation-error$/);
      }
    });

    it('identifiers in paths must be UUIDs (400, no reflection)', async () => {
      for (const bad of ["1' OR '1'='1", '../../etc/passwd', '%00', 'x'.repeat(300)]) {
        const r = await hq.request({
          method: 'GET',
          url: `/api/v1/students/${encodeURIComponent(bad)}`,
        });
        expect([400, 404, 414]).toContain(r.statusCode);
        expect(r.body).not.toContain(bad);
      }
    });
  });

  describe('SEC-004 TC-UNK-002 TC-SEC-009 scan input is untrusted', () => {
    const scan = (value: string) => {
      const eventId = uuidv7();
      return ctx.app.inject({
        method: 'POST',
        url: '/api/v1/scans',
        headers: { authorization: `Bearer ${station.token}`, 'idempotency-key': eventId },
        payload: {
          event_id: eventId,
          station_id: station.deviceId,
          occurred_at: new Date().toISOString(),
          sequence: Math.floor(Math.random() * 1e6),
          value,
        },
      });
    };

    it('script, control-character and over-long values never create attendance and are never echoed raw', async () => {
      const before = await ctx.ownerDb.query<{ n: number }>(
        'SELECT count(*)::int AS n FROM attendance_event WHERE center_id = $1',
        [center],
      );
      const payloads = [
        '<script>alert(1)</script>',
        '"><img src=x onerror=alert(1)>',
        "WS1234'; DROP TABLE raw_scan_event; --",
        'WS12\u0000\u0007\u001b[31m',
        'W'.repeat(5000),
        '=HYPERLINK("http://evil")',
      ];
      for (const v of payloads) {
        const r = await scan(v);
        expect([200, 400], v.slice(0, 20)).toContain(r.statusCode);
        if (r.statusCode === 200) {
          const body = r.json<{ outcome: string; display: { family: string } }>();
          expect(body.outcome).toBe('unknown');
          expect(body.display.family).toBe('ask_teacher');
        }
        expect(r.body).not.toContain('<script>');
        expect(r.body).not.toContain('onerror');
      }
      const after = await ctx.ownerDb.query<{ n: number }>(
        'SELECT count(*)::int AS n FROM attendance_event WHERE center_id = $1',
        [center],
      );
      expect(after.rows[0]!.n).toBe(before.rows[0]!.n);
      // Staff views receive masked values as JSON data, never markup.
      const log = await lead.request({ method: 'GET', url: `/api/v1/centers/${center}/scans` });
      expect(log.statusCode).toBe(200);
      expect(log.headers['content-type']).toMatch(/application\/json/);
      expect(log.headers['x-content-type-options']).toBe('nosniff');
      expect(log.body).not.toContain('<script>');
      expect(log.body).not.toContain('onerror');
      expect(log.body).not.toContain('DROP TABLE');
      const stored = await ctx.ownerDb.query<{ value_masked: string | null }>(
        'SELECT value_masked FROM raw_scan_event WHERE center_id = $1',
        [center],
      );
      // Only a masked tail (at most 3 characters) of an unknown value is kept, never the payload;
      // staff screens render it as text (React escaping, CSP without unsafe-inline).
      for (const r of stored.rows) {
        expect((r.value_masked ?? '').replace(/^[•*]+/u, '').length).toBeLessThanOrEqual(3);
      }
    });
  });

  describe('TC-SEC-004 AC-S3 unknown and revoked codes are rejected and logged', () => {
    it('TC-SEC-004 SEC-004 SEC-005 a revoked and an unknown code create no attendance; each is kept masked', async () => {
      const { studentId } = await createStudent(ctx.ownerDb, {
        centerId: center,
        createdBy: adminId,
        displayName: 'Revoked Code Child',
      });
      const cred = await createCredential(ctx.ownerDb, ctx.config, {
        studentId,
        centerId: center,
        createdBy: adminId,
        value: 'WS9R3V0K7Q',
      });
      await ctx.ownerDb.query(
        `UPDATE scan_credential SET status = 'revoked' WHERE credential_id = $1`,
        [cred.credentialId],
      );
      for (const value of [cred.value, 'WS0NKN0WN55']) {
        const eventId = uuidv7();
        const r = await ctx.app.inject({
          method: 'POST',
          url: '/api/v1/scans',
          headers: { authorization: `Bearer ${station.token}`, 'idempotency-key': eventId },
          payload: {
            event_id: eventId,
            station_id: station.deviceId,
            occurred_at: new Date().toISOString(),
            sequence: Math.floor(Math.random() * 1e6),
            value,
          },
        });
        expect(r.statusCode).toBe(200);
        const body = r.json<{ outcome: string; display: { family: string } }>();
        expect(['revoked', 'unknown']).toContain(body.outcome);
        expect(body.display.family).toBe('ask_teacher');
        expect(r.body).not.toContain(value);
        const raw = await ctx.ownerDb.query<{
          value_masked: string;
          attendance_event_id: string | null;
        }>('SELECT value_masked, attendance_event_id FROM raw_scan_event WHERE scan_id = $1', [
          eventId,
        ]);
        // Logged: one rejected-scan row, holding a masked value and no attendance.
        expect(raw.rows).toHaveLength(1);
        expect(raw.rows[0]!.attendance_event_id).toBeNull();
        expect(raw.rows[0]!.value_masked).not.toBe(value);
        expect(raw.rows[0]!.value_masked.replace(/^[•*]+/u, '').length).toBeLessThanOrEqual(3);
      }
      const att = await ctx.ownerDb.query('SELECT 1 FROM attendance_event WHERE student_id = $1', [
        studentId,
      ]);
      expect(att.rowCount).toBe(0);
    });
  });

  describe('SEC-030 TC-SEC-014 problem+json never leaks internals', () => {
    it('a 500 carries no stack trace, SQL, error message or personal data', async () => {
      const app = Fastify({ logger: false });
      registerErrorHandling(app, 'https://attendance.example.test');
      app.get('/boom-pg', () => {
        const err = Object.assign(
          new Error(
            'syntax error at or near "FROM" in SELECT display_name FROM student WHERE display_name = \'Rahim Uddin\'',
          ),
          { code: '42601', severity: 'ERROR', routine: 'scanner_yyerror' },
        );
        throw err;
      });
      app.get('/boom-js', () => {
        throw new TypeError("Cannot read properties of undefined (reading 'password_hash')");
      });
      for (const url of ['/boom-pg', '/boom-js']) {
        const r = await app.inject({ method: 'GET', url });
        expect(r.statusCode).toBe(500);
        expect(r.headers['content-type']).toMatch(/application\/problem\+json/);
        const body = r.json<Record<string, unknown>>();
        expect(Object.keys(body).sort()).toEqual([
          'instance',
          'request_id',
          'status',
          'title',
          'type',
        ]);
        for (const leak of [
          'stack',
          'SELECT',
          'student',
          'Rahim',
          'password_hash',
          'TypeError',
          '42601',
          'at ',
        ]) {
          expect(r.body).not.toContain(leak);
        }
      }
      await app.close();
    });

    it('constraint violations are reported without SQL, values or table internals', async () => {
      const code = `DUP${Date.now().toString(36).toUpperCase()}`.slice(0, 12);
      const first = await hq.request({
        method: 'POST',
        url: '/api/v1/centers',
        payload: { center_code: code, name: 'Leak probe', time_zone: 'Asia/Dhaka' },
      });
      expect(first.statusCode).toBe(201);
      const dup = await hq.request({
        method: 'POST',
        url: '/api/v1/centers',
        payload: { center_code: code, name: 'Leak probe', time_zone: 'Asia/Dhaka' },
      });
      expect([409, 422]).toContain(dup.statusCode);
      expect(dup.body).not.toMatch(/duplicate key|violates|INSERT|Key \(/i);
      expect(dup.body).not.toContain('at /');
    });

    it('malformed JSON and wrong types are 400 without parser internals', async () => {
      const r = await lead.request({
        method: 'PATCH',
        url: '/api/v1/users/me',
        headers: { 'content-type': 'application/json' },
        payload: '{"locale": "en",,}',
      });
      expect(r.statusCode).toBe(400);
      expect(r.body).not.toMatch(/Unexpected token|at JSON\.parse|node_modules/);
    });
  });

  describe('SEC-008 NFR-045 security headers on every kind of response', () => {
    const check = (headers: Record<string, unknown>, where: string) => {
      expect(headers['content-security-policy'], where).toMatch(/default-src 'self'/);
      expect(headers['content-security-policy'], where).toMatch(/script-src 'self'/);
      expect(headers['content-security-policy'], where).toMatch(/object-src 'none'/);
      expect(headers['content-security-policy'], where).toMatch(/frame-ancestors 'none'/);
      expect(headers['content-security-policy'], where).not.toMatch(/unsafe-inline|unsafe-eval|\*/);
      expect(headers['strict-transport-security'], where).toMatch(
        /max-age=31536000; includeSubDomains/,
      );
      expect(headers['x-content-type-options'], where).toBe('nosniff');
      expect(headers['x-frame-options'], where).toBe('DENY');
      expect(headers['referrer-policy'], where).toBe('no-referrer');
      expect(headers['cross-origin-opener-policy'], where).toBe('same-origin');
      expect(headers['x-powered-by'], where).toBeUndefined();
      expect(headers.server, where).toBeUndefined();
    };

    it('JSON, problem (401/403/404/400), and health responses all carry the headers', async () => {
      const responses = [
        ['200 JSON', await lead.request({ method: 'GET', url: '/api/v1/auth/me' })],
        ['401', await ctx.app.inject({ method: 'GET', url: '/api/v1/auth/me' })],
        ['403', await lead.request({ method: 'GET', url: '/api/v1/users' })],
        ['404 route', await ctx.app.inject({ method: 'GET', url: '/api/v1/nope' })],
        ['400', await lead.request({ method: 'GET', url: '/api/v1/students/not-a-uuid' })],
        ['health', await ctx.app.inject({ method: 'GET', url: '/health' })],
      ] as const;
      for (const [where, r] of responses) {
        check(r.headers, where);
        if (where !== 'health') expect(r.headers['cache-control'], where).toMatch(/no-store/);
      }
    });

    it('the route inventory has no catch-all or debugging endpoints (API9 inventory)', () => {
      const keys = registeredRoutes(ctx.app).map((r) => `${r.method} ${r.path}`);
      for (const k of keys) {
        expect(k).not.toMatch(/debug|test-only|__|\/admin\/sql|\/eval|\/env\b/i);
      }
      expect(keys.filter((k) => k.endsWith('*'))).toEqual(['GET /api/docs/*']);
    });
  });
});
