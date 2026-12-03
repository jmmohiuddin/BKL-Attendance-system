import { randomUUID } from 'node:crypto';
import { createServer, request as httpRequest, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { beforeAll, describe, expect, it } from 'vitest';
import type {
  AvailabilityResponse,
  FleetResponse,
  LatencyResponse,
  OpsReady,
  OpsStatus,
} from '@bkl/contracts';
import { useTestApp } from '../../core/testing/app.ts';
import { createCenter, createDevice, createUser } from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';
import { HttpMetrics, PromWriter, routeTemplate } from './http-metrics.ts';
import { collectStatus, publicReady } from './status.ts';

/**
 * WP-C16 ops: readiness incl. job scheduler (NFR-102, TC-NFR-048), detailed status, Prometheus metrics
 * with the server error rate (NFR-018, TC-PERF-009), per-center scan latency histograms (NFR-108,
 * TC-NFR-054), capture availability (NFR-020, TC-NFR-005) and the center-scoped fleet view.
 */

const METRICS_TOKEN = 'ops-metrics-test-token-0123456789abcdef';
process.env.OPS_METRICS_TOKEN = METRICS_TOKEN;

type Problem = { code?: string };

function get(port: number, path: string, headers: Record<string, string> = {}) {
  return new Promise<{ status: number; body: string }>((resolve, reject) => {
    const req = httpRequest({ host: '127.0.0.1', port, path, headers }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (c: string) => (body += c));
      res.on('end', () => resolve({ status: res.statusCode ?? 0, body }));
    });
    req.on('error', reject);
    req.end();
  });
}

describe('WP-C16 ops', () => {
  const ctx = useTestApp();
  let c1: string;
  let c2: string;
  let c3: string;
  let code1: string;
  let tech: TestSession;
  let hq: TestSession;
  let lead1: TestSession;
  let dev1: string;
  let dev2: string;
  let dev3: string;

  const insertScan = (o: {
    centerId: string;
    deviceId: string;
    occurredAt: Date;
    latencyMs: number;
    offline?: boolean;
    clockOffsetS?: number | null;
    outcome?: string;
  }) =>
    ctx.ownerDb.query(
      `INSERT INTO raw_scan_event (scan_id, device_id, center_id, value_masked, occurred_at, recorded_at,
                                   received_at, sequence, outcome, rule_config_version, offline, clock_offset_s)
       VALUES ($1, $2, $3, '***001', $4, $5, $5, $6, $7, 1, $8, $9)`,
      [
        randomUUID(),
        o.deviceId,
        o.centerId,
        o.occurredAt,
        new Date(o.occurredAt.getTime() + o.latencyMs),
        Math.floor(Math.random() * 1e9),
        o.outcome ?? 'unknown',
        o.offline ?? false,
        o.clockOffsetS ?? null,
      ],
    );

  beforeAll(async () => {
    const a = await createCenter(ctx.ownerDb);
    c1 = a.centerId;
    code1 = a.code;
    c2 = (await createCenter(ctx.ownerDb)).centerId;
    c3 = (await createCenter(ctx.ownerDb)).centerId;
    tech = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'technical_admin', centerId: null }],
        mfa: true,
      }),
    );
    hq = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'hq_admin', centerId: null }],
        mfa: true,
      }),
    );
    lead1 = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_lead', centerId: c1 }],
        mfa: true,
      }),
    );
    dev1 = (await createDevice(ctx.ownerDb, { centerId: c1, label: 'Desk A' })).deviceId;
    dev2 = (await createDevice(ctx.ownerDb, { centerId: c2, label: 'Desk B' })).deviceId;
    dev3 = (await createDevice(ctx.ownerDb, { centerId: c3, label: 'Desk C' })).deviceId;
    await ctx.ownerDb.query(
      `UPDATE device SET last_seen_at = now(), app_version = '1.4.0', queue_depth = 3 WHERE device_id = $1`,
      [dev1],
    );
    await ctx.ownerDb.query(
      `UPDATE device SET last_seen_at = now() - interval '1 hour', app_version = '1.3.9' WHERE device_id = $1`,
      [dev2],
    );
  });

  describe('readiness and status (NFR-102, TC-NFR-048)', () => {
    it('TC-NFR-048 /ops/ready is public, carries no personal data and reports the job scheduler', async () => {
      const res = await ctx.app.inject({ method: 'GET', url: '/api/v1/ops/ready' });
      expect(res.statusCode, res.body).toBe(200);
      const body = res.json<OpsReady>();
      expect(body.components.map((c) => c.name)).toEqual([
        'database',
        'schema',
        'job_scheduler',
        'job_workers',
      ]);
      // Jobs are disabled in tests: nothing enqueues schedules, which is degraded, not down.
      expect(body.status).toBe('degraded');
      expect(body.components.find((c) => c.name === 'job_scheduler')!.status).toBe('degraded');
      expect(Object.keys(body)).toEqual(['status', 'checked_at', 'components']);
    });

    it('TC-NFR-048 the scheduler is ok once the heartbeat schedule enqueues; dead jobs degrade workers', async () => {
      await ctx.ownerDb.query(
        `INSERT INTO job (name, payload, dedupe_key, status, run_at)
         VALUES ('core.session_cleanup', '{}', 'core.session_cleanup:test-' || gen_random_uuid(), 'succeeded', now())`,
      );
      const res = await tech.request({ method: 'GET', url: '/api/v1/ops/status' });
      expect(res.statusCode, res.body).toBe(200);
      const s = res.json<OpsStatus>();
      expect(s.components.find((c) => c.name === 'job_scheduler')!.status).toBe('ok');
      expect(s.outbox.delivery_enabled).toBe(false);
      expect(s.stations.active).toBeGreaterThanOrEqual(3);
      expect(s.jobs.registered).toContain('privacy.retention');
      await ctx.ownerDb.query(
        `INSERT INTO job (name, payload, status, run_at, finished_at, attempts)
         VALUES ('privacy.retention', '{}', 'dead', now(), now(), 3)`,
      );
      const after = (
        await tech.request({ method: 'GET', url: '/api/v1/ops/status' })
      ).json<OpsStatus>();
      expect(after.components.find((c) => c.name === 'job_workers')!.status).toBe('degraded');
      expect(after.status).toBe('degraded');
      expect(after.jobs.dead_last_24h).toBe(1);
    });

    it('TC-NFR-048 NFR-102 a database that fails the status queries is not ready (no unhandled error)', async () => {
      const services = ctx.app.services;
      const broken = {
        ...services,
        settings: {
          ...services.settings,
          resolve: () => Promise.reject(new Error('connection terminated')),
        },
      } as unknown as typeof services;
      const s = await collectStatus(broken);
      expect(s.status).toBe('not_ready');
      expect(s.components.find((c) => c.name === 'database')).toEqual({
        name: 'database',
        status: 'failed',
        detail: 'database unavailable',
      });
      expect(publicReady(s).components.map((c) => c.name)).toEqual(['database', 'schema']);
    });

    it('status needs ops.read: a center lead gets 403, no session 401', async () => {
      expect((await lead1.request({ method: 'GET', url: '/api/v1/ops/status' })).statusCode).toBe(
        403,
      );
      expect((await ctx.app.inject({ method: 'GET', url: '/api/v1/ops/status' })).statusCode).toBe(
        401,
      );
      expect((await hq.request({ method: 'GET', url: '/api/v1/ops/status' })).statusCode).toBe(200);
    });
  });

  describe('metrics (NFR-018, NFR-108, TC-PERF-009)', () => {
    it('requires ops.read or the scrape token', async () => {
      const anon = await ctx.app.inject({ method: 'GET', url: '/api/v1/ops/metrics' });
      expect(anon.statusCode).toBe(401);
      const wrong = await ctx.app.inject({
        method: 'GET',
        url: '/api/v1/ops/metrics',
        headers: { authorization: 'Bearer not-the-token-not-the-token-not-the-token' },
      });
      expect(wrong.statusCode).toBe(401);
      const lead = await lead1.request({ method: 'GET', url: '/api/v1/ops/metrics' });
      expect(lead.statusCode).toBe(403);
      const staff = await tech.request({ method: 'GET', url: '/api/v1/ops/metrics' });
      expect(staff.statusCode).toBe(200);
      expect(staff.headers['content-type']).toContain('text/plain; version=0.0.4');
      const scraper = await ctx.app.inject({
        method: 'GET',
        url: '/api/v1/ops/metrics',
        headers: { authorization: `Bearer ${METRICS_TOKEN}` },
      });
      expect(scraper.statusCode).toBe(200);
      for (const name of [
        'bkl_database_up 1',
        '# TYPE bkl_jobs gauge',
        'bkl_outbox_undelivered',
        'bkl_audit_chain_head_seq',
        'bkl_privacy_requests_open',
        'bkl_retention_last_success_age_seconds',
        `bkl_stations{center="${code1}",connection="online"} 1`,
        `bkl_station_queued_scans{center="${code1}"} 3`,
        'bkl_http_server_error_ratio',
        'bkl_process_uptime_seconds',
      ]) {
        expect(scraper.body, name).toContain(name);
      }
    });

    it('TC-PERF-009 counts HTTP requests and 5xx responses on a listening server', async () => {
      const m = new HttpMetrics();
      const server: Server = createServer((req, res) => {
        res.statusCode = req.url?.startsWith('/fail') ? 503 : 200;
        res.end('x');
      });
      const detach = m.attach(server);
      await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
      const port = (server.address() as AddressInfo).port;
      await get(port, '/api/v1/students/0190a5b2-7c3d-7e4f-8a9b-0c1d2e3f4a5b');
      await get(port, '/api/v1/students/0190a5b2-7c3d-7e4f-8a9b-0c1d2e3f4a5c?q=Rahim');
      await get(port, '/fail/42');
      detach();
      await new Promise<void>((r) => server.close(() => r()));
      expect(m.totals()).toEqual({ requests: 3, serverErrors: 1 });
      const out = new PromWriter();
      m.render(out);
      const text = out.toString();
      expect(text).toContain(
        'bkl_http_requests_total{method="GET",route="/api/v1/students/:id",status_class="2xx"} 2',
      );
      expect(text).toContain(
        'bkl_http_requests_total{method="GET",route="/fail/:id",status_class="5xx"} 1',
      );
      expect(text).not.toContain('Rahim');
    });

    it('TC-PERF-009 the API server itself is observed when listening', async () => {
      await ctx.app.listen({ port: 0, host: '127.0.0.1' });
      const port = (ctx.app.server.address() as AddressInfo).port;
      expect((await get(port, '/health')).status).toBe(200);
      const metrics = await get(port, '/api/v1/ops/metrics', {
        authorization: `Bearer ${METRICS_TOKEN}`,
      });
      expect(metrics.status).toBe(200);
      expect(metrics.body).toContain(
        'bkl_http_requests_total{method="GET",route="/health",status_class="2xx"} 1',
      );
    });

    it('routeTemplate removes ids, numbers and query strings', () => {
      expect(
        routeTemplate(
          '/api/v1/privacy-requests/0190a5b2-7c3d-7e4f-8a9b-0c1d2e3f4a5b/completion?x=1',
        ),
      ).toBe('/api/v1/privacy-requests/:id/completion');
      expect(routeTemplate('/a/12345')).toBe('/a/:id');
      expect(routeTemplate('/a/b%20c')).toBe('/a/:x');
    });
  });

  describe('latency histograms per center (NFR-108, TC-NFR-054)', () => {
    const day = '2026-06-10';
    // 10:00 local time in Asia/Dhaka (UTC+6).
    const base = new Date('2026-06-10T04:00:00Z');

    beforeAll(async () => {
      for (const [i, ms] of [100, 200, 300, 400, 1500].entries()) {
        await insertScan({
          centerId: c1,
          deviceId: dev1,
          occurredAt: new Date(base.getTime() + i * 1000),
          latencyMs: ms,
        });
      }
      // Excluded: queued offline (long latency) and debounce suppressions.
      await insertScan({
        centerId: c1,
        deviceId: dev1,
        occurredAt: base,
        latencyMs: 600_000,
        offline: true,
      });
      await insertScan({
        centerId: c1,
        deviceId: dev1,
        occurredAt: base,
        latencyMs: 50_000,
        outcome: 'suppressed',
      });
      // Station clock 3 s behind (measured by its heartbeat): raw difference 3.2 s, corrected 0.2 s.
      await ctx.ownerDb.query(
        `INSERT INTO station_status_log (device_id, center_id, event, readiness, clock_offset_s, at)
         VALUES ($1, $2, 'heartbeat', 'ready', -3, $3)`,
        [dev2, c2, new Date(base.getTime() - 60_000)],
      );
      await insertScan({
        centerId: c2,
        deviceId: dev2,
        occurredAt: base,
        latencyMs: 3200,
        clockOffsetS: -3,
      });
      // A station with a correct clock whose online scan really took 2.5 s: the pipeline stores the
      // scan's own offset (capture - server time = -2 s), which must not cancel the latency.
      const dev2b = (await createDevice(ctx.ownerDb, { centerId: c2, label: 'Desk B2' })).deviceId;
      await insertScan({
        centerId: c2,
        deviceId: dev2b,
        occurredAt: new Date(base.getTime() + 1000),
        latencyMs: 2500,
        clockOffsetS: -2,
      });
    });

    it('TC-NFR-054 NFR-108 reports daily p50/p95/p99 and cumulative buckets of online scans per center', async () => {
      const res = await tech.request({ method: 'GET', url: `/api/v1/ops/latency?date=${day}` });
      expect(res.statusCode, res.body).toBe(200);
      const body = res.json<LatencyResponse>();
      const one = body.items.find((i) => i.center_id === c1)!;
      expect(one).toMatchObject({ date: day, scans: 5, p50_ms: 300, max_ms: 1500 });
      expect(one.p95_ms).toBeGreaterThan(1000);
      expect(one.buckets.find((b) => b.le === '0.25')!.count).toBe(2);
      expect(one.buckets.find((b) => b.le === '2')!.count).toBe(5);
      expect(one.buckets.at(-1)).toEqual({ le: '+Inf', count: 5 });
      const two = body.items.find((i) => i.center_id === c2)!;
      expect(two).toMatchObject({ scans: 2, max_ms: 2500 });
      expect(two.buckets.find((b) => b.le === '0.25')!.count).toBe(1);
      const empty = body.items.find((i) => i.center_id === c3)!;
      expect(empty).toMatchObject({ scans: 0, p50_ms: null });
    });

    it('is ops.read only and validates the center', async () => {
      expect((await lead1.request({ method: 'GET', url: '/api/v1/ops/latency' })).statusCode).toBe(
        403,
      );
      const one = await tech.request({
        method: 'GET',
        url: `/api/v1/ops/latency?date=${day}&center_id=${c2}`,
      });
      expect(one.json<LatencyResponse>().items.map((i) => i.center_id)).toEqual([c2]);
      const bad = await tech.request({ method: 'GET', url: '/api/v1/ops/latency?date=2026-13-01' });
      expect(bad.statusCode).toBe(400);
    });
  });

  describe('capture availability (NFR-020, TC-NFR-005)', () => {
    const day = '2026-06-11';
    const start = new Date('2026-06-11T03:00:00Z');

    beforeAll(async () => {
      // One heartbeat a minute for 60 minutes with a 10-minute outage (minutes 31..40 missing).
      const values: string[] = [];
      for (let m = 0; m <= 60; m++) {
        if (m >= 31 && m <= 40) continue;
        values.push(
          `('${dev3}', '${c3}', 'heartbeat', 'ready', '${new Date(start.getTime() + m * 60_000).toISOString()}')`,
        );
      }
      // A heartbeat that says the scanner is not detected is no evidence of capture.
      values.push(
        `('${dev3}', '${c3}', 'heartbeat', 'not_detected', '${new Date(start.getTime() + 35 * 60_000).toISOString()}')`,
      );
      await ctx.ownerDb.query(
        `INSERT INTO station_status_log (device_id, center_id, event, readiness, at) VALUES ${values.join(', ')}`,
      );
    });

    it('TC-NFR-005 computes capture time over the operating span and compares with the 99% target', async () => {
      const res = await tech.request({
        method: 'GET',
        url: `/api/v1/ops/availability?from=${day}&to=${day}&center_id=${c3}`,
      });
      expect(res.statusCode, res.body).toBe(200);
      const item = res.json<AvailabilityResponse>().items[0]!;
      const stale = 120; // station_stale_after_s default
      const operating = 60 * 60;
      const captured = 30 * 60 + stale + 19 * 60;
      expect(item).toMatchObject({
        center_id: c3,
        basis: 'station_activity',
        operating_seconds: operating,
        capture_seconds: captured,
        target_pct: 99,
        target_met: false,
      });
      expect(item.availability_pct).toBeCloseTo((captured / operating) * 100, 1);
      expect(item.days).toHaveLength(1);
    });

    it('uses configured class hours as operating time when set', async () => {
      await ctx.ownerDb.query(
        `INSERT INTO configuration (center_id, key, value, effective_from, source, reason)
         VALUES ($1, 'class_hours', $2::jsonb, now() - interval '1 second', 'seed', 'test')`,
        [c3, JSON.stringify([{ days: [1, 2, 3, 4, 5, 6, 7], from: '09:00', to: '09:30' }])],
      );
      const res = await tech.request({
        method: 'GET',
        url: `/api/v1/ops/availability?from=${day}&to=${day}&center_id=${c3}`,
      });
      const item = res.json<AvailabilityResponse>().items[0]!;
      expect(item.basis).toBe('class_hours');
      expect(item.operating_seconds).toBe(30 * 60);
      expect(item.capture_seconds).toBe(30 * 60);
      expect(item.target_met).toBe(true);
    });

    it('validates the range (422) and the permission (403)', async () => {
      const rev = await tech.request({
        method: 'GET',
        url: '/api/v1/ops/availability?from=2026-06-11&to=2026-06-10',
      });
      expect(rev.statusCode).toBe(422);
      expect(rev.json<Problem>().code).toBe('invalid_range');
      const long = await tech.request({
        method: 'GET',
        url: '/api/v1/ops/availability?from=2026-01-01&to=2026-03-01',
      });
      expect(long.statusCode).toBe(422);
      expect(long.json<Problem>().code).toBe('range_too_long');
      const lead = await lead1.request({
        method: 'GET',
        url: `/api/v1/ops/availability?from=${day}&to=${day}`,
      });
      expect(lead.statusCode).toBe(403);
    });
  });

  describe('fleet view (FR-083 support, WP-I4)', () => {
    it('lists stations with connection, version and queue depth', async () => {
      const res = await tech.request({ method: 'GET', url: '/api/v1/ops/fleet' });
      expect(res.statusCode, res.body).toBe(200);
      const body = res.json<FleetResponse>();
      const a = body.items.find((i) => i.device_id === dev1)!;
      expect(a).toMatchObject({ connection: 'online', app_version: '1.4.0', queue_depth: 3 });
      expect(body.items.find((i) => i.device_id === dev2)!.connection).toBe('not_connected');
      expect(body.items.find((i) => i.device_id === dev3)!.connection).toBe('never_seen');
      expect(body.summary.versions).toEqual(
        expect.arrayContaining([{ app_version: '1.4.0', stations: 1 }]),
      );
    });

    it('is center scoped: a lead sees own center only; another center is 404', async () => {
      const own = await lead1.request({ method: 'GET', url: '/api/v1/ops/fleet' });
      expect(own.statusCode).toBe(200);
      expect(new Set(own.json<FleetResponse>().items.map((i) => i.center_id))).toEqual(
        new Set([c1]),
      );
      const other = await lead1.request({
        method: 'GET',
        url: `/api/v1/ops/fleet?center_id=${c2}`,
      });
      expect(other.statusCode).toBe(404);
    });
  });
});
