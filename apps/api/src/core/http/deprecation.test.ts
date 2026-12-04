import Fastify from 'fastify';
import { describe, expect, it } from 'vitest';
import {
  DEPRECATED_ROUTES,
  deprecationHeaders,
  registerDeprecation,
  type DeprecationNotice,
} from './deprecation.ts';

/** API-009 (DOC-015 §5): retirement is announced with Deprecation (RFC 9745) and Sunset (RFC 8594). */
describe('API-009 deprecation and sunset headers', () => {
  const notice: DeprecationNotice = {
    deprecatedAt: new Date('2027-01-01T00:00:00Z'),
    sunsetAt: new Date('2027-07-01T00:00:00Z'),
    link: 'https://attendance.example/docs/api/migrations/v2',
  };

  it('API-009 TC-API-002 formats the RFC 9745 date, the RFC 8594 HTTP-date and the deprecation link', () => {
    expect(deprecationHeaders(notice)).toEqual({
      deprecation: '@1798761600',
      sunset: 'Thu, 01 Jul 2027 00:00:00 GMT',
      link: '<https://attendance.example/docs/api/migrations/v2>; rel="deprecation", <https://attendance.example/docs/api/migrations/v2>; rel="sunset"',
    });
  });

  it('API-009 phase one deprecates no operation', () => {
    expect(DEPRECATED_ROUTES.size).toBe(0);
  });

  it('API-009 TC-API-002 only the listed operation carries the headers, error responses included', async () => {
    const app = Fastify({ logger: false });
    registerDeprecation(app, new Map([['GET /api/v1/old/:id', notice]]));
    app.get('/api/v1/old/:id', async (req, reply) =>
      (req.params as { id: string }).id === 'gone' ? reply.code(404).send({}) : { ok: true },
    );
    app.post('/api/v1/old/:id', async () => ({ ok: true }));
    app.get('/api/v1/new/:id', async () => ({ ok: true }));
    await app.ready();
    for (const url of ['/api/v1/old/1', '/api/v1/old/gone']) {
      const r = await app.inject({ method: 'GET', url });
      expect(r.headers.deprecation).toBe('@1798761600');
      expect(r.headers.sunset).toBe('Thu, 01 Jul 2027 00:00:00 GMT');
      expect(r.headers.link).toContain('rel="deprecation"');
    }
    for (const [method, url] of [
      ['POST', '/api/v1/old/1'],
      ['GET', '/api/v1/new/1'],
    ] as const) {
      const r = await app.inject({ method, url });
      expect(r.headers.deprecation).toBeUndefined();
      expect(r.headers.sunset).toBeUndefined();
    }
    await app.close();
  });

  it('API-009 refuses a sunset before the deprecation or a relative link at start-up', () => {
    const app = Fastify({ logger: false });
    expect(() =>
      registerDeprecation(
        app,
        new Map([['GET /x', { ...notice, sunsetAt: new Date('2026-01-01T00:00:00Z') }]]),
      ),
    ).toThrow(/sunset is before/);
    expect(() =>
      registerDeprecation(app, new Map([['GET /x', { ...notice, link: '/docs/v2' }]])),
    ).toThrow(/absolute/);
  });
});
