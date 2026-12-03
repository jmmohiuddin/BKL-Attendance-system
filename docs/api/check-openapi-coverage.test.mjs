/**
 * Tests of the API documentation gate (WP-B1 / WP-J1). No database or network.
 *
 *   node --test docs/api/check-openapi-coverage.test.mjs
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';
import {
  HEARTBEAT_BUDGET_BYTES,
  KNOWN_CONTRACT_GAPS,
  REFERENCE_STATION_EVENT,
  contractGapProblems,
  documentedWho,
  findWebCalls,
  heartbeatResponseSchema,
  maxJsonBytes,
  operationKeys,
  permissionProblems,
  referenceHeartbeat,
  routePermissions,
  runChecks,
  webCallProblems,
} from './check-openapi-coverage.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const spec = JSON.parse(readFileSync(join(ROOT, 'apps/api/openapi.json'), 'utf8'));
const contracts = (file) => import(pathToFileURL(join(ROOT, 'packages/contracts/src', file)).href);

const miniSpec = {
  paths: {
    '/api/v1/students': { get: {}, post: {} },
    '/api/v1/students/{id}': { get: {}, patch: {} },
  },
};

describe('rule 6: web calls (FR-109)', () => {
  const tops = new Set(['students']);
  const keys = operationKeys(miniSpec);

  it('TC-INT-008 FR-109 accepts documented paths and methods', () => {
    const calls = findWebCalls(
      "api.get('/students', schema); api.patch(`/students/${id}`, body); const p = '/students';",
      tops,
    );
    assert.deepEqual(webCallProblems(calls, keys), []);
  });

  it('TC-INT-008 FR-109 rejects a documented path called with an undocumented method', () => {
    const calls = findWebCalls('api.delete(`/students/${id}`);', tops);
    const problems = webCallProblems(calls, keys);
    assert.equal(problems.length, 1);
    assert.match(problems[0], /DELETE .*no DELETE there/);
  });

  it('TC-INT-008 FR-109 rejects a method given to apiRequest when openapi.json lacks it', () => {
    const calls = findWebCalls("apiRequest('/students', { method: 'PUT', body });", tops);
    assert.match(webCallProblems(calls, keys).join(), /PUT/);
  });

  it('TC-INT-008 FR-109 rejects an undocumented path once', () => {
    const calls = findWebCalls("api.post('/students/bulk-delete', x);", tops);
    assert.deepEqual(webCallProblems(calls, keys), [
      'calls /students/bulk-delete, which is not in openapi.json',
    ]);
  });
});

describe('rules 8 and 9: payload bounds (NFR-088)', () => {
  it('TC-RES-008 NFR-088 bounds a closed object and refuses open ones', () => {
    const closed = {
      type: 'object',
      additionalProperties: false,
      properties: { a: { type: 'string', maxLength: 3 }, b: { type: 'boolean' } },
    };
    // {"a":"xxx","b":false} with 4-byte characters: 2 + 1 + (3+1+14) + (3+1+5)
    assert.equal(maxJsonBytes(closed), 30);
    assert.equal(maxJsonBytes({ type: 'object', additionalProperties: { type: 'string' } }), null);
    assert.equal(maxJsonBytes({ type: 'string' }), null);
    assert.equal(maxJsonBytes({ type: 'array', items: { type: 'boolean' } }), null);
  });

  it('TC-RES-008 NFR-088 treats date-time as unbounded in the strict contract bound only', () => {
    const instant = { type: 'string', format: 'date-time' };
    assert.equal(maxJsonBytes(instant), 37);
    assert.equal(maxJsonBytes(instant, { assumeFormats: false }), null);
    assert.equal(maxJsonBytes({ type: 'string', format: 'uuid' }, { assumeFormats: false }), 38);
  });

  it('TC-RES-008 NFR-088 the contract really accepts an instant with 5000 fractional digits', async () => {
    const { instantSchema } = await contracts('common.ts');
    const long = `2026-12-03T10:00:00.${'1'.repeat(5000)}+06:00`;
    assert.equal(instantSchema.safeParse(long).success, true);
    assert.ok(KNOWN_CONTRACT_GAPS['scan-request'], 'the gap must stay listed while it exists');
  });

  it('TC-RES-008 NFR-088 an unbounded message must be listed as a known gap', () => {
    assert.match(contractGapProblems('x', null, 100, {}).join(), /unbounded.*KNOWN_CONTRACT_GAPS/);
    assert.match(contractGapProblems('x', 200, 100, {}).join(), /200-byte/);
    assert.deepEqual(contractGapProblems('x', null, 100, { x: 'why' }), []);
  });

  it('TC-RES-008 NFR-088 a closed gap must be removed from the list', () => {
    assert.match(contractGapProblems('x', 50, 100, { x: 'why' }).join(), /remove it/);
    assert.deepEqual(contractGapProblems('x', 50, 100, {}), []);
  });

  it('TC-PERF-010 NFR-088 the largest reference heartbeat is valid and under 10 KB', async () => {
    const { heartbeatBodySchema, STATION_EVENTS_MAX } = await contracts('station.ts');
    const body = referenceHeartbeat(STATION_EVENTS_MAX);
    assert.equal(heartbeatBodySchema.safeParse(body).success, true);
    assert.equal(body.station_events.length, STATION_EVENTS_MAX);
    assert.ok(Buffer.byteLength(JSON.stringify(body)) < HEARTBEAT_BUDGET_BYTES);
  });

  it('TC-PERF-010 NFR-088 the reference event matches the recovery event of the station app', () => {
    const app = readFileSync(join(ROOT, 'apps/web/src/station/StationApp.tsx'), 'utf8');
    const recovery = /noteRecovery\(\{([^}]*)\}\)/s.exec(app);
    assert.ok(recovery, 'StationApp.tsx no longer calls noteRecovery({...})');
    const keys = [...recovery[1].matchAll(/^\s*(\w+):/gm)].map((m) => m[1]).sort();
    assert.deepEqual(keys, Object.keys(REFERENCE_STATION_EVENT.detail).sort());
    assert.match(recovery[1], /slice\(0, 40\)/, 'the version is no longer cut to 40 characters');
  });

  it('TC-PERF-010 NFR-088 the contract really accepts a heartbeat far over 10 KB', async () => {
    const { heartbeatBodySchema } = await contracts('station.ts');
    const detail = Object.fromEntries(
      Array.from({ length: 200 }, (_, i) => [`k${i}`, 'x'.repeat(64)]),
    );
    const body = {
      ...referenceHeartbeat(1),
      station_events: [{ type: 'restarted', at: '2026-12-03T10:00:00Z', detail }],
    };
    assert.equal(heartbeatBodySchema.safeParse(body).success, true);
    assert.ok(Buffer.byteLength(JSON.stringify(body)) > HEARTBEAT_BUDGET_BYTES);
    assert.ok(KNOWN_CONTRACT_GAPS['heartbeat-request'], 'the gap must stay listed while it exists');
  });

  it('TC-PERF-010 NFR-088 the heartbeat response is bounded by the station settings', () => {
    const response =
      spec.paths['/api/v1/devices/{id}/heartbeat'].post.responses['200'].content['application/json']
        .schema;
    assert.equal(maxJsonBytes(response), null, 'openapi.json types settings as a free record');
    const bounded = heartbeatResponseSchema(response, {
      volume: { type: 'integer', minimum: 0, maximum: 100 },
    });
    assert.ok(maxJsonBytes(bounded) < HEARTBEAT_BUDGET_BYTES);
    assert.equal(
      maxJsonBytes(heartbeatResponseSchema(response, { free: { type: 'string' } })),
      null,
    );
  });
});

describe('rule 10: documented permissions', () => {
  const source = `
    r.get('/students/:id', {}, async (request) => {
      const user = requirePermission(request, 'students.read');
    });
    r.post('/devices/:id/revocation', {}, async (request) => {
      await authorise(tx, request, request.params.id, ['devices.revoke']);
    });
    r.get('/privacy/retention-runs', {}, async (request) => requireAny(request, ['privacy.manage', 'ops.read']));
  `;
  const known = new Set(['students.read', 'devices.revoke', 'privacy.manage', 'ops.read']);

  it('TC-INT-008 API-005 reads the permissions each handler checks', () => {
    const perms = routePermissions(source);
    assert.deepEqual(perms.get('GET /api/v1/students/{}'), ['students.read']);
    assert.deepEqual(perms.get('POST /api/v1/devices/{}/revocation'), ['devices.revoke']);
    assert.deepEqual(perms.get('GET /api/v1/privacy/retention-runs'), [
      'privacy.manage',
      'ops.read',
    ]);
  });

  it('TC-INT-008 API-005 accepts guides that name every checked permission', () => {
    const md = [
      '| `GET /students/{id}` | `students.read` | x |',
      '| `POST /devices/{id}/revocation` | `devices.revoke` | x |',
      '| `GET /privacy/retention-runs` | `privacy.manage` or `ops.read` | x |',
    ].join('\n');
    assert.deepEqual(permissionProblems(routePermissions(source), documentedWho(md), known), []);
  });

  it('TC-INT-008 API-005 rejects a guide that omits a checked permission', () => {
    const md = '| `GET /privacy/retention-runs` | `privacy.manage` | x |';
    const problems = permissionProblems(routePermissions(source), documentedWho(md), known);
    assert.match(problems.join(), /checks ops\.read/);
  });

  it('TC-INT-008 API-005 rejects a public row for a protected handler', () => {
    const md = '| `GET /students/{id}` | public | x |';
    assert.equal(permissionProblems(routePermissions(source), documentedWho(md), known).length, 1);
  });

  it('TC-INT-008 API-005 rejects an unknown permission name', () => {
    const md = '| `GET /students/{id}` | `students.read` or `students.view` | x |';
    const problems = permissionProblems(routePermissions(source), documentedWho(md), known);
    assert.match(problems.join(), /unknown permission students\.view/);
  });
});

describe('the whole gate on this repository', () => {
  it('TC-API-001 TC-NFR-044 FR-109 API-012 API-013 NFR-098 passes with no drift', async () => {
    const { failures, summary } = await runChecks();
    assert.deepEqual(failures, []);
    // every operation is documented (the count itself grows with the API)
    assert.match(summary, /\b(\d+) operations, \1 documented\b/);
  });
});
