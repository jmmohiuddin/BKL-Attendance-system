import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  attendanceEventV1Schema,
  DORMANT_INTEGRATION_SCOPES,
  PERMISSIONS,
  SETTING_KEYS,
} from '@bkl/contracts';
import { SYSTEM_SCOPE, withTransaction } from '../../core/db/tx.ts';
import { useTestApp } from '../../core/testing/app.ts';
import {
  createCenter,
  createCredential,
  createDevice,
  createStudent,
  createUser,
} from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';
import { newId } from '../attendance/repo.ts';
import { externalIdentifierCount, externalIdentifiersForStudents } from './external-identifiers.ts';

/**
 * WP-B2 dormant integration readiness: no integration surface in phase one (FR-111, API-013,
 * TC-API-001, TC-API-004, TC-NFR-011), the outbox payload follows the published event contract
 * (FR-112, API-015, API-016, TC-API-002) and external identifiers exist but stay empty and protected
 * (FR-110, DATA-014, TC-API-003).
 */

const INTEGRATION_PATH =
  /external-identifier|integration|webhook|\bims\b|change-feed|changes-feed|outbox/i;

describe('WP-B2 dormant integration readiness', () => {
  const ctx = useTestApp();
  let c1: string;
  let hq: TestSession;
  let tech: TestSession;

  beforeAll(async () => {
    c1 = (await createCenter(ctx.ownerDb)).centerId;
    const admin = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin', centerId: null }],
      mfa: true,
    });
    hq = await signIn(ctx.app, ctx.ownerDb, admin);
    tech = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'technical_admin', centerId: null }],
        mfa: true,
      }),
    );
    const { studentId } = await createStudent(ctx.ownerDb, {
      centerId: c1,
      createdBy: admin.userId,
    });
    const { value } = await createCredential(ctx.ownerDb, ctx.config, {
      studentId,
      centerId: c1,
      createdBy: admin.userId,
    });
    const device = await createDevice(ctx.ownerDb, { centerId: c1 });
    const eventId = newId();
    const res = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: { authorization: `Bearer ${device.token!}`, 'idempotency-key': eventId },
      payload: {
        event_id: eventId,
        station_id: device.deviceId,
        occurred_at: new Date().toISOString(),
        sequence: 1,
        value,
      },
    });
    expect(res.statusCode, res.body).toBeLessThan(300);
  });

  it('TC-API-001 no integration, external-identifier, webhook or IMS route is registered', () => {
    const routes = ctx.app.printRoutes({ commonPrefix: false });
    const offending = routes.split('\n').filter((l) => INTEGRATION_PATH.test(l));
    expect(offending).toEqual([]);
  });

  it('TC-API-001 the OpenAPI document has no integration paths', () => {
    const spec = ctx.app.swagger() as { paths?: Record<string, unknown> };
    const paths = Object.keys(spec.paths ?? {});
    expect(paths.length).toBeGreaterThan(0);
    expect(paths.filter((p) => INTEGRATION_PATH.test(p))).toEqual([]);
  });

  it('TC-API-004 creating an integration client is not possible (404) and no permission grants it', async () => {
    for (const url of ['/api/v1/integration-clients', '/api/v1/integrations', '/api/v1/webhooks']) {
      const res = await hq.request({ method: 'POST', url, payload: { name: 'ims' } });
      expect(res.statusCode, url).toBe(404);
    }
    const ext = await hq.request({ method: 'GET', url: '/api/v1/external-identifiers' });
    expect(ext.statusCode).toBe(404);
    expect(Object.keys(PERMISSIONS).filter((p) => /integration|external|webhook/i.test(p))).toEqual(
      [],
    );
    expect(DORMANT_INTEGRATION_SCOPES.some((s) => /^attendance(?!.*:read)/.test(s))).toBe(false);
  });

  it('TC-NFR-011 there are no IMS / integration configuration keys', () => {
    expect(SETTING_KEYS.filter((k) => /ims|integration|webhook|outbox|external/i.test(k))).toEqual(
      [],
    );
  });

  it('TC-API-002 every outbox payload validates against attendance.event.v1 and stays undelivered', async () => {
    const { rows } = await ctx.ownerDb.query<{
      outbox_id: string;
      schema_version: string;
      event_type: string;
      payload: unknown;
      delivered_at: Date | null;
    }>(`SELECT outbox_id, schema_version, event_type, payload, delivered_at FROM outbox`);
    expect(rows.length).toBeGreaterThan(0);
    for (const r of rows) {
      const event = attendanceEventV1Schema.parse(r.payload);
      expect(event.event_id).toBe(r.outbox_id);
      expect(event.event_type).toBe(r.event_type);
      expect(r.schema_version).toBe(event.schema_version);
      expect(r.delivered_at).toBeNull();
      expect(JSON.stringify(r.payload)).not.toMatch(/display_name|value_masked|"value"/);
    }
    const status = await tech.request({ method: 'GET', url: '/api/v1/ops/status' });
    expect(status.statusCode).toBe(200);
    expect(
      status.json<{ outbox: { undelivered: number; delivery_enabled: boolean } }>().outbox,
    ).toMatchObject({
      undelivered: rows.length,
      delivery_enabled: false,
    });
  });

  it('TC-API-002 the published JSON Schema equals the contract', () => {
    const doc = readFileSync(
      fileURLToPath(new URL('../../../../../docs/integration/events.md', import.meta.url)),
      'utf8',
    );
    const block = /```json\n([\s\S]*?)\n```/.exec(doc);
    expect(block).not.toBeNull();
    expect(JSON.parse(block![1]!)).toEqual(z.toJSONSchema(attendanceEventV1Schema));
  });

  it('TC-API-003 external identifiers are empty and the application role cannot change or delete them', async () => {
    const n = await withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) => externalIdentifierCount(tx), {
      readOnly: true,
    });
    expect(n).toBe(0);
    const none = await withTransaction(
      ctx.appDb,
      SYSTEM_SCOPE,
      (tx) => externalIdentifiersForStudents(tx, [newId()]),
      { readOnly: true },
    );
    expect(none).toEqual([]);
    await expect(
      withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) =>
        tx.query(`UPDATE external_identifier SET external_value = 'x'`),
      ),
    ).rejects.toThrow(/permission denied/);
    await expect(
      withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) => tx.query(`DELETE FROM external_identifier`)),
    ).rejects.toThrow(/permission denied/);
  });
});
