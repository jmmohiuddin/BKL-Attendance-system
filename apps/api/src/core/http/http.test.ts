import { describe, expect, it } from 'vitest';
import { useTestApp } from '../testing/app.ts';

/** HTTP platform: health, version, problem details, security headers, validation, rate limits, docs. */
describe('http platform', () => {
  const ctx = useTestApp({
    rateLimits: {
      userPerMinute: 1000,
      devicePerMinute: 1000,
      anonymousPerMinute: 1000,
      signInPerMinute: 3,
    },
  });

  it('API-009 TC-API-002 serves liveness, readiness and version (api_version v1)', async () => {
    const health = await ctx.app.inject({ method: 'GET', url: '/health' });
    expect(health.statusCode).toBe(200);
    expect(health.json()).toEqual({ status: 'ok' });
    const ready = await ctx.app.inject({ method: 'GET', url: '/ready' });
    expect(ready.statusCode).toBe(200);
    expect(ready.json<{ status: string; schema_version: string }>().status).toBe('ready');
    const version = await ctx.app.inject({ method: 'GET', url: '/api/v1/ops/version' });
    expect(version.statusCode).toBe(200);
    expect(version.json()).toMatchObject({ service: 'bkl-api', api_version: 'v1' });
  });

  it('sets security headers and no-store on API responses', async () => {
    const r = await ctx.app.inject({ method: 'GET', url: '/api/v1/ops/version' });
    expect(r.headers['strict-transport-security']).toMatch(/max-age=31536000; includeSubDomains/);
    expect(r.headers['content-security-policy']).toMatch(/default-src 'self'/);
    expect(r.headers['content-security-policy']).toMatch(/frame-ancestors 'none'/);
    expect(r.headers['x-content-type-options']).toBe('nosniff');
    expect(r.headers['x-frame-options']).toBe('DENY');
    expect(r.headers['referrer-policy']).toBe('no-referrer');
    expect(r.headers['cache-control']).toBe('no-store');
    expect(r.headers['x-request-id']).toBeTruthy();
  });

  it('propagates a well-formed X-Request-Id and ignores a malformed one', async () => {
    const good = await ctx.app.inject({
      method: 'GET',
      url: '/health',
      headers: { 'x-request-id': 'proxy-req-12345678' },
    });
    expect(good.headers['x-request-id']).toBe('proxy-req-12345678');
    const bad = await ctx.app.inject({
      method: 'GET',
      url: '/health',
      headers: { 'x-request-id': 'bad id\n' },
    });
    expect(bad.headers['x-request-id']).not.toBe('bad id\n');
  });

  it('answers unknown routes with a problem document', async () => {
    const r = await ctx.app.inject({ method: 'GET', url: '/nope' });
    expect(r.statusCode).toBe(404);
    expect(r.headers['content-type']).toMatch(/application\/problem\+json/);
    expect(r.json()).toMatchObject({
      status: 404,
      title: expect.any(String),
      request_id: expect.any(String),
    });
  });

  it('reports request validation errors as 400 problems with field paths', async () => {
    const r = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/sign-in',
      payload: { login: 'x' },
    });
    expect(r.statusCode).toBe(400);
    const body = r.json<{ type: string; errors: Array<{ path: string }> }>();
    expect(body.type).toMatch(/validation-error$/);
    expect(body.errors.some((e) => e.path.includes('password'))).toBe(true);
    const extra = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/sign-in',
      payload: { login: 'someone', password: 'x', admin: true },
    });
    expect(extra.statusCode).toBe(400);
  });

  it('rejects unsupported media types and oversized bodies', async () => {
    const r = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/sign-in',
      headers: { 'content-type': 'application/xml' },
      payload: '<login>x</login>',
    });
    expect(r.statusCode).toBe(415);
    const big = await ctx.app.inject({
      method: 'POST',
      url: '/api/v1/auth/sign-in',
      payload: { login: 'someone', password: 'x'.repeat(2 * 1024 * 1024) },
    });
    expect(big.statusCode).toBe(413);
  });

  it('rate-limits sign-in attempts per address with Retry-After', async () => {
    const codes: number[] = [];
    let last: Awaited<ReturnType<typeof ctx.app.inject>> | undefined;
    for (let i = 0; i < 5; i++) {
      last = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/auth/sign-in',
        payload: { login: 'nobody.at.all', password: 'whatever-password' },
        remoteAddress: '10.9.8.7',
      });
      codes.push(last.statusCode);
    }
    expect(codes.slice(0, 3)).toEqual([401, 401, 401]);
    expect(codes[4]).toBe(429);
    expect(last!.headers['retry-after']).toBeTruthy();
    expect(last!.headers['content-type']).toMatch(/application\/problem\+json/);
  });

  it('API-009 TC-API-002 publishes the OpenAPI document and Swagger UI outside production', async () => {
    const doc = await ctx.app.inject({ method: 'GET', url: '/api/docs/json' });
    expect(doc.statusCode).toBe(200);
    const spec = doc.json<{ openapi: string; paths: Record<string, unknown> }>();
    expect(spec.openapi).toBe('3.1.0');
    expect(Object.keys(spec.paths)).toEqual(
      expect.arrayContaining([
        '/api/v1/auth/sign-in',
        '/api/v1/users',
        '/api/v1/centers/{id}/settings',
      ]),
    );
  });

  it('API-009 TC-API-002 every documented operation is under the major version /api/v1 (only health probes are unversioned)', async () => {
    const doc = await ctx.app.inject({ method: 'GET', url: '/api/docs/json' });
    const paths = Object.keys(doc.json<{ paths: Record<string, unknown> }>().paths);
    expect(paths.length).toBeGreaterThan(50);
    const unversioned = paths.filter((p) => !p.startsWith('/api/v1/'));
    expect(unversioned.sort()).toEqual(['/health', '/ready']);
  });

  it('API-009 every registered route, documented or not, is under /api/v1 (except health probes and the API docs)', () => {
    // printRoutes draws a tree: each top-level entry is a full path, children extend it.
    const tops = ctx.app
      .printRoutes({ commonPrefix: false })
      .split('\n')
      .map((line) => /^[├└]── (\S+)/.exec(line)?.[1])
      .filter((p): p is string => p !== undefined);
    expect(tops.length).toBeGreaterThan(30);
    const unversioned = tops.filter((p) => !p.startsWith('/api/v1/'));
    expect(unversioned.sort()).toEqual(['/api/docs', '/health', '/ready']);
  });
});
