import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { ZodTypeProvider } from 'fastify-type-provider-zod';
import { z } from 'zod';
import {
  STATION_ENROLMENT_REDEEM_PATH,
  centerStationsResponseSchema,
  deviceEnrolmentBodySchema,
  deviceIdParamSchema,
  devicePairingCodeBodySchema,
  devicePairingCodeResponseSchema,
  deviceReplacementBodySchema,
  deviceReplacementResponseSchema,
  deviceRevocationBodySchema,
  deviceSchema,
  devicesListQuerySchema,
  deviceUpdateBodySchema,
  heartbeatBodySchema,
  heartbeatResponseSchema,
  rosterQuerySchema,
  rosterResponseSchema,
  stationEnrolmentRedeemBodySchema,
  stationEnrolmentRedeemResponseSchema,
  stationStatusLogItemSchema,
  stationStatusLogQuerySchema,
  uuidSchema,
  type Permission,
} from '@bkl/contracts';
import { SYSTEM_SCOPE, withTransaction, type Tx } from '../../core/db/tx.ts';
import { forbidden, unauthenticated } from '../../core/errors/problem.ts';
import { requireDevice, requirePermission, txScope } from '../../core/rbac/authorize.ts';
import type { UserPrincipal } from '../../core/auth/types.ts';
import { expectedVersion } from '../students/common.ts';
import { recordHeartbeat } from './heartbeat.ts';
import { rosterFor } from './roster.ts';
import {
  PAIRING_REDEEM_FAILED,
  centerStations,
  deviceCenter,
  enrolDevice,
  getDevice,
  issuePairingCode,
  listDevices,
  redeemPairingCode,
  replaceDevice,
  revokeDevice,
  stationStatusLog,
  updateDevice,
} from './service.ts';

/**
 * Devices API (WP-C8; INTEGRATION_CONTRACTS §5, DOC-015). Staff endpoints authorise against the
 * station's center (out of scope = 404); station endpoints (heartbeat, roster) accept only the
 * station's own credential and only for itself.
 */
export function deviceRoutes(app: FastifyInstance): void {
  const r = app.withTypeProvider<ZodTypeProvider>();
  const { db, config, settings, rateLimits } = app.services;
  const deps = { config, settings };

  /** Authorise `perms` at the device's center inside the transaction (404 when not visible). */
  async function authorise(
    tx: Tx,
    request: FastifyRequest,
    deviceId: string,
    perms: Permission[],
  ): Promise<UserPrincipal> {
    const centerId = await deviceCenter(tx, deviceId);
    let user: UserPrincipal | null = null;
    for (const p of perms) user = requirePermission(request, p, { centerId });
    return user!;
  }

  r.post(
    '/devices/enrolment',
    {
      schema: {
        tags: ['devices'],
        summary: 'Enrol a station: creates it and returns a one-time pairing code (shown once)',
        body: deviceEnrolmentBodySchema,
        response: { 201: devicePairingCodeResponseSchema },
      },
    },
    async (request, reply) => {
      const user = requirePermission(request, 'devices.enrol', {
        centerId: request.body.center_id,
      });
      const res = await withTransaction(db, txScope(request), (tx) =>
        enrolDevice(tx, deps, request, user, request.body),
      );
      return reply.code(201).header('cache-control', 'no-store').send(res);
    },
  );

  r.post(
    STATION_ENROLMENT_REDEEM_PATH,
    {
      config: {
        auth: 'public',
        rateLimit: {
          max: rateLimits.signInPerMinute,
          timeWindow: 60_000,
          keyGenerator: (request: FastifyRequest) => `pairing:${request.ip}`,
        },
      },
      schema: {
        tags: ['devices'],
        summary: 'Station: redeem a one-time pairing code for the device credential (shown once)',
        body: stationEnrolmentRedeemBodySchema,
        response: { 200: stationEnrolmentRedeemResponseSchema },
      },
    },
    async (request, reply) => {
      const res = await withTransaction(db, SYSTEM_SCOPE, (tx) =>
        redeemPairingCode(tx, request, request.body),
      );
      // The refusal was audited in the committed transaction; every reason answers the same 401.
      if ('failed' in res) throw unauthenticated(PAIRING_REDEEM_FAILED);
      return reply.header('cache-control', 'no-store').send(res);
    },
  );

  r.get(
    '/devices',
    {
      schema: {
        tags: ['devices'],
        summary: 'Stations with status, last seen, app version, queue and clock offset',
        querystring: devicesListQuerySchema,
        response: {
          200: z.object({ items: z.array(deviceSchema), next_cursor: z.string().nullable() }),
        },
      },
    },
    async (request) => {
      const user = requirePermission(request, 'devices.read');
      return withTransaction(
        db,
        txScope(request),
        (tx) => listDevices(tx, deps, user, request.query),
        { readOnly: true },
      );
    },
  );

  r.get(
    '/devices/:id',
    {
      schema: {
        tags: ['devices'],
        summary: 'One station with its honest readiness status',
        params: deviceIdParamSchema,
        response: { 200: deviceSchema },
      },
    },
    async (request) =>
      withTransaction(
        db,
        txScope(request),
        async (tx) => {
          await authorise(tx, request, request.params.id, ['devices.read']);
          return getDevice(tx, deps, request.params.id);
        },
        { readOnly: true },
      ),
  );

  r.patch(
    '/devices/:id',
    {
      schema: {
        tags: ['devices'],
        summary: 'Rename a station or change its scanner mode (If-Match or body version required)',
        params: deviceIdParamSchema,
        body: deviceUpdateBodySchema,
        response: { 200: deviceSchema },
      },
    },
    async (request) => {
      const given = expectedVersion(request, request.body.version, false);
      return withTransaction(db, txScope(request), async (tx) => {
        await authorise(tx, request, request.params.id, ['devices.manage']);
        // INTEGRATION_CONTRACTS §2 / FR-053: an edit must name the version it was based on
        // (checked after authorisation so callers without the right still get 403 / 404).
        const version = expectedVersion(request, given, true);
        return updateDevice(tx, deps, request, request.params.id, request.body, version);
      });
    },
  );

  r.post(
    '/devices/:id/revocation',
    {
      schema: {
        tags: ['devices'],
        summary: 'Revoke (retire) a station: its credential is refused from the next request',
        params: deviceIdParamSchema,
        body: deviceRevocationBodySchema,
        response: { 200: deviceSchema },
      },
    },
    async (request) => {
      const version = expectedVersion(request, request.body.version, false);
      return withTransaction(db, txScope(request), async (tx) => {
        const user = await authorise(tx, request, request.params.id, ['devices.revoke']);
        return revokeDevice(tx, deps, request, user, request.params.id, request.body, version);
      });
    },
  );

  r.post(
    '/devices/:id/replacement',
    {
      schema: {
        tags: ['devices'],
        summary: 'Replace a station: revoke it and enrol its replacement (one-time pairing code)',
        params: deviceIdParamSchema,
        body: deviceReplacementBodySchema,
        response: { 201: deviceReplacementResponseSchema },
      },
    },
    async (request, reply) => {
      const version = expectedVersion(request, request.body.version, false);
      const res = await withTransaction(db, txScope(request), async (tx) => {
        const user = await authorise(tx, request, request.params.id, [
          'devices.revoke',
          'devices.enrol',
        ]);
        return replaceDevice(tx, deps, request, user, request.params.id, request.body, version);
      });
      return reply.code(201).header('cache-control', 'no-store').send(res);
    },
  );

  r.post(
    '/devices/:id/pairing-code',
    {
      schema: {
        tags: ['devices'],
        summary: 'New one-time pairing code (expired code, re-pairing or credential rotation)',
        params: deviceIdParamSchema,
        body: devicePairingCodeBodySchema,
        response: { 200: devicePairingCodeResponseSchema },
      },
    },
    async (request, reply) => {
      const version = expectedVersion(request, request.body?.version, false);
      const res = await withTransaction(db, txScope(request), async (tx) => {
        const user = await authorise(tx, request, request.params.id, ['devices.enrol']);
        return issuePairingCode(tx, deps, request, user, request.params.id, version);
      });
      return reply.header('cache-control', 'no-store').send(res);
    },
  );

  r.get(
    '/devices/:id/status-log',
    {
      schema: {
        tags: ['devices'],
        summary: 'Station status history (heartbeats, readiness changes, outages; no student data)',
        params: deviceIdParamSchema,
        querystring: stationStatusLogQuerySchema,
        response: {
          200: z.object({
            items: z.array(stationStatusLogItemSchema),
            next_cursor: z.string().nullable(),
          }),
        },
      },
    },
    async (request) =>
      withTransaction(
        db,
        txScope(request),
        async (tx) => {
          await authorise(tx, request, request.params.id, ['devices.read']);
          return stationStatusLog(tx, request.params.id, request.query);
        },
        { readOnly: true },
      ),
  );

  r.get(
    '/centers/:id/stations',
    {
      schema: {
        tags: ['devices'],
        summary: 'Stations of a center for the status strip, with the unsent total',
        params: z.strictObject({ id: uuidSchema }),
        response: { 200: centerStationsResponseSchema },
      },
    },
    async (request) => {
      requirePermission(request, 'stations.status', { centerId: request.params.id });
      return withTransaction(
        db,
        txScope(request),
        (tx) => centerStations(tx, deps, request.params.id),
        { readOnly: true },
      );
    },
  );

  // ---- Station endpoints (device credential) -------------------------------------------------

  r.post(
    '/devices/:id/heartbeat',
    {
      config: { auth: 'device' },
      schema: {
        tags: ['station'],
        summary: 'Station heartbeat: telemetry in; server time, clock offset and versions out',
        params: deviceIdParamSchema,
        body: heartbeatBodySchema,
        response: { 200: heartbeatResponseSchema },
      },
    },
    async (request) => {
      const device = requireDevice(request);
      if (device.deviceId !== request.params.id) {
        throw forbidden('A station can only report for itself', 'device_mismatch');
      }
      return withTransaction(db, txScope(request), (tx) =>
        recordHeartbeat(tx, deps, request, device, request.params.id, request.body),
      );
    },
  );

  r.get(
    '/devices/:id/roster',
    {
      config: { auth: 'device' },
      schema: {
        tags: ['station'],
        summary: 'Station roster (hashed values, per-center salt); full or delta since a version',
        params: deviceIdParamSchema,
        querystring: rosterQuerySchema,
        response: { 200: rosterResponseSchema },
      },
    },
    async (request, reply) => {
      const device = requireDevice(request);
      if (device.deviceId !== request.params.id) {
        throw forbidden('A station can only read its own roster', 'device_mismatch');
      }
      const res = await withTransaction(db, txScope(request), (tx) =>
        rosterFor(tx, deps, device.centerId, request.query.since_version),
      );
      return reply.header('cache-control', 'no-store').send(res);
    },
  );
}
