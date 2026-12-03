import { createHash, timingSafeEqual } from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import {
  availabilityQuerySchema,
  availabilityResponseSchema,
  fleetQuerySchema,
  fleetResponseSchema,
  latencyQuerySchema,
  latencyResponseSchema,
  opsReadySchema,
  opsStatusSchema,
} from '@bkl/contracts';
import { withTransaction } from '../../core/db/tx.ts';
import { unauthenticated, unprocessable } from '../../core/errors/problem.ts';
import { requirePermission, scopedCenters, txScope } from '../../core/rbac/authorize.ts';
import { addDays } from '../../core/time/index.ts';
import { MAX_AVAILABILITY_DAYS, captureAvailability } from './availability.ts';
import { fleetView } from './fleet.ts';
import type { HttpMetrics } from './http-metrics.ts';
import { latencyByCenter } from './latency.ts';
import { renderMetrics } from './metrics.ts';
import { collectStatus, publicReady } from './status.ts';

/**
 * Ops routes (WP-C16):
 *  - GET /ops/ready         public readiness incl. job scheduler/workers (503 only when not ready)
 *  - GET /ops/status        detailed status (ops.read)
 *  - GET /ops/metrics       Prometheus text; staff with ops.read, or a scraper presenting
 *                           `Authorization: Bearer <OPS_METRICS_TOKEN>` (environment, never logged)
 *  - GET /ops/fleet         station fleet view (stations.status, center scoped), with each
 *                           station's version status against station_min_version (NFR-094)
 *  - GET /ops/latency       per-center scan latency histogram (ops.read, NFR-108)
 *  - GET /ops/availability  per-center capture availability (ops.read, NFR-020)
 */

const PROM_CONTENT_TYPE = 'text/plain; version=0.0.4; charset=utf-8';

function sha256(v: string): Buffer {
  return createHash('sha256').update(v, 'utf8').digest();
}

/** Scrape token from the environment (hashed once; compared in constant time). */
export function metricsTokenHash(env: NodeJS.ProcessEnv = process.env): Buffer | null {
  const t = env.OPS_METRICS_TOKEN;
  return t && t.length >= 32 ? sha256(t) : null;
}

function presentedBearer(request: FastifyRequest): string | null {
  const h = request.headers.authorization;
  if (!h) return null;
  const m = /^Bearer\s+(\S+)$/i.exec(h);
  return m ? m[1]! : null;
}

export function opsRoutes(app: FastifyInstance, http: HttpMetrics): void {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const services = app.services;
  const { db, settings } = services;
  const tokenHash = metricsTokenHash();

  r.get(
    '/ops/ready',
    {
      config: { auth: 'public', rateLimit: false },
      schema: {
        tags: ['ops'],
        summary: 'Readiness incl. job scheduler and workers (NFR-102); 503 only when not ready',
        response: { 200: opsReadySchema, 503: opsReadySchema },
      },
    },
    async (_request, reply) => {
      const s = publicReady(await collectStatus(services));
      return reply.code(s.status === 'not_ready' ? 503 : 200).send(s);
    },
  );

  r.get(
    '/ops/status',
    {
      schema: {
        tags: ['ops'],
        summary: 'Detailed operational status: components, jobs, schedules, outbox, stations',
        response: { 200: opsStatusSchema },
      },
    },
    async (request) => {
      requirePermission(request, 'ops.read');
      return collectStatus(services);
    },
  );

  r.get(
    '/ops/metrics',
    {
      config: { auth: 'public', rateLimit: false },
      schema: {
        tags: ['ops'],
        summary: 'Prometheus metrics (text exposition 0.0.4); ops.read or the scrape token',
      },
    },
    async (request, reply) => {
      const bearer = presentedBearer(request);
      const tokenOk =
        bearer !== null && tokenHash !== null && timingSafeEqual(sha256(bearer), tokenHash);
      if (!tokenOk) {
        if (!request.principal) throw unauthenticated('no_credentials');
        requirePermission(request, 'ops.read');
      }
      const body = await renderMetrics(services, http, request.log);
      return reply
        .header('content-type', PROM_CONTENT_TYPE)
        .header('cache-control', 'no-store')
        .send(body);
    },
  );

  r.get(
    '/ops/fleet',
    {
      schema: {
        tags: ['ops'],
        summary: 'Station fleet: heartbeat, connection, app version, queue depth (center scoped)',
        querystring: fleetQuerySchema,
        response: { 200: fleetResponseSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'stations.status');
      const scope = scopedCenters(user, 'stations.status', request.query.center_id);
      const stale = await settings.globalValue('station_stale_after_s');
      const minVersion = await settings.globalValue('station_min_version');
      return withTransaction(
        db,
        txScope(request),
        (tx) =>
          fleetView(
            tx,
            scope,
            stale,
            request.query.include_revoked === 'true',
            new Date(),
            minVersion,
          ),
        { readOnly: true },
      );
    },
  );

  r.get(
    '/ops/latency',
    {
      schema: {
        tags: ['ops'],
        summary: 'Per-center capture-to-record scan latency, daily p50/p95/p99 (NFR-108)',
        querystring: latencyQuerySchema,
        response: { 200: latencyResponseSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'ops.read');
      const scope = scopedCenters(user, 'ops.read', request.query.center_id);
      return withTransaction(
        db,
        txScope(request),
        (tx) => latencyByCenter(tx, scope, request.query.date),
        { readOnly: true },
      );
    },
  );

  r.get(
    '/ops/availability',
    {
      schema: {
        tags: ['ops'],
        summary: 'Per-center capture availability over operating time (NFR-020)',
        querystring: availabilityQuerySchema,
        response: { 200: availabilityResponseSchema },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'ops.read');
      const { from, to, center_id } = request.query;
      if (from > to) throw unprocessable('from must not be after to', undefined, 'invalid_range');
      if (addDays(from, MAX_AVAILABILITY_DAYS - 1) < to) {
        throw unprocessable(`At most ${MAX_AVAILABILITY_DAYS} days`, undefined, 'range_too_long');
      }
      const scope = scopedCenters(user, 'ops.read', center_id);
      return withTransaction(
        db,
        txScope(request),
        (tx) => captureAvailability(tx, settings, scope, from, to),
        { readOnly: true },
      );
    },
  );
}
