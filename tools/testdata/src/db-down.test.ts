import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildApp } from '../../../apps/api/src/app.ts';
import { testConfig } from '../../../apps/api/src/core/testing/index.ts';
import { uuidV7 } from './api-load.ts';

/**
 * TC-INT-003 (Track 21 INT-03) "DB down returns 'not recorded'": with PostgreSQL unreachable the scan
 * endpoint answers a 5xx problem without an outcome, so the station keeps the scan in its outbox and
 * retries (apps/web/src/station/api/stationApi.ts: status >= 500 -> retry) - it never shows a recorded
 * arrival or departure. The problem body must not leak connection details.
 */

type App = Awaited<ReturnType<typeof buildApp>>;
const DEAD_DB = 'postgres://bkl_user:S3cret-Db-Pass@127.0.0.1:1/bkl_test_down';
let app: App;

beforeAll(async () => {
  app = await buildApp({ config: testConfig(DEAD_DB) });
});
afterAll(async () => {
  await app?.close();
});

describe('TC-INT-003 DATA-011 FR-005 database down', () => {
  it('TC-INT-003 FR-005 a scan while the database is down is not recorded (5xx, no outcome, no leak)', async () => {
    const eventId = uuidV7();
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: {
        authorization: `Bearer ${'d'.repeat(43)}`,
        'content-type': 'application/json',
        'idempotency-key': eventId,
      },
      payload: {
        event_id: eventId,
        station_id: '00000000-0000-4000-8000-000000000001',
        occurred_at: new Date().toISOString(),
        sequence: 1,
        value: 'TEST-QR-DBDOWN-0001',
      },
    });
    expect(res.statusCode).toBeGreaterThanOrEqual(500);
    expect(res.headers['content-type']).toMatch(/problem\+json/);
    const body = res.body;
    expect(body).not.toMatch(/outcome|arrival|departure/i);
    for (const secret of [
      'S3cret-Db-Pass',
      'bkl_user',
      '127.0.0.1',
      'ECONNREFUSED',
      'TEST-QR-DBDOWN',
    ]) {
      expect(body).not.toContain(secret);
    }
  });

  it('TC-INT-003 readiness reports the database as unavailable without details', async () => {
    const res = await app.inject({ method: 'GET', url: '/ready' });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toMatchObject({ status: 'not_ready' });
    expect(res.body).not.toContain('S3cret-Db-Pass');
  });
});
