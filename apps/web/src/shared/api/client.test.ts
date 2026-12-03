import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { jsonResponse, mockApi, problemResponse } from '../../test/helpers.tsx';
import { api, apiRequest, buildUrl, retryDelayMs, setClientHooks, setCsrfToken } from './client.ts';
import {
  InvalidResponseError,
  NetworkError,
  ProblemError,
  parseRetryAfter,
  slugFromType,
} from './errors.ts';
import { fetchPage, iterateAll } from './pagination.ts';

let restore: (() => void) | undefined;
afterEach(() => {
  restore?.();
  restore = undefined;
  setCsrfToken(null);
  setClientHooks({});
});

describe('problem+json parsing (API-002, IMP-005)', () => {
  it('parses a problem into a typed error with slug, field errors, request id and message key', async () => {
    const m = mockApi({
      'POST /api/v1/students': () =>
        problemResponse('validation-error', 400, {
          errors: [{ path: 'body.display_name', message: 'Required' }],
          code: 'missing_field',
        }),
    });
    restore = m.restore;
    const err = await api.post('/students', { x: 1 }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ProblemError);
    const p = err as ProblemError;
    expect(p.status).toBe(400);
    expect(p.slug).toBe('validation-error');
    expect(p.requestId).toBe('req-123');
    expect(p.code).toBe('missing_field');
    expect(p.fieldError('display_name')).toBe('Required');
    expect(p.messageKey).toBe('err.validation-error');
  });

  it('reads Retry-After on 429', async () => {
    const m = mockApi({
      'POST /api/v1/auth/sign-in': () =>
        problemResponse('rate-limited', 429, {}, { 'Retry-After': '120' }),
    });
    restore = m.restore;
    const err = (await api.post('/auth/sign-in', {}).catch((e: unknown) => e)) as ProblemError;
    expect(err.slug).toBe('rate-limited');
    expect(err.retryAfterS).toBe(120);
  });

  it('falls back to a status-derived slug for non-problem error bodies', async () => {
    const m = mockApi({
      'DELETE /api/v1/things/1': () =>
        new Response('<html>Bad gateway</html>', {
          status: 502,
          headers: { 'Content-Type': 'text/html' },
        }),
    });
    restore = m.restore;
    const err = (await api.delete('/things/1').catch((e: unknown) => e)) as ProblemError;
    expect(err).toBeInstanceOf(ProblemError);
    expect(err.slug).toBe('service-unavailable');
    expect(err.messageKey).toBe('err.service-unavailable');
  });

  it('maps unknown slugs to the generic message', async () => {
    const m = mockApi({ 'GET /api/v1/x': () => problemResponse('brand-new-problem', 418) });
    restore = m.restore;
    const err = (await api.get('/x', { retries: 0 }).catch((e: unknown) => e)) as ProblemError;
    expect(err.slug).toBe('brand-new-problem');
    expect(err.messageKey).toBe('err.unknown');
  });

  it('extracts slugs and Retry-After values', () => {
    expect(slugFromType('https://api.bkl/problems/period-locked')).toBe('period-locked');
    expect(slugFromType('/problems/conflict')).toBe('conflict');
    expect(slugFromType('about:blank')).toBeUndefined();
    expect(parseRetryAfter('30')).toBe(30);
    expect(parseRetryAfter(new Date(Date.now() + 61_000).toUTCString())).toBeGreaterThanOrEqual(60);
    expect(parseRetryAfter(null)).toBeUndefined();
  });
});

describe('CSRF and credentials (IMP-006, INTEGRATION_CONTRACTS §3)', () => {
  it('sends X-CSRF-Token on non-GET requests and never on GET', async () => {
    const m = mockApi({
      'GET /api/v1/auth/me': () => jsonResponse({ ok: true }),
      'POST /api/v1/corrections': () => jsonResponse({ ok: true }, 201),
      'PATCH /api/v1/users/me': () => jsonResponse({}, 204),
    });
    restore = m.restore;
    setCsrfToken('token-1');
    await api.get('/auth/me');
    await api.post('/corrections', { a: 1 });
    await api.patch('/users/me', { locale: 'bn' });
    const [get, post, patch] = m.calls;
    expect(get?.headers.get('X-CSRF-Token')).toBeNull();
    expect(post?.headers.get('X-CSRF-Token')).toBe('token-1');
    expect(patch?.headers.get('X-CSRF-Token')).toBe('token-1');
    expect(post?.headers.get('Content-Type')).toBe('application/json');
    expect(post?.body).toEqual({ a: 1 });
    for (const c of m.calls) expect(c.credentials).toBe('include');
  });

  it('omits the header when no session token is known', async () => {
    const m = mockApi({ 'POST /api/v1/auth/sign-in': () => jsonResponse({}) });
    restore = m.restore;
    await api.post('/auth/sign-in', { login: 'a', password: 'b' });
    expect(m.calls[0]?.headers.get('X-CSRF-Token')).toBeNull();
  });

  it('returns undefined for 204 No Content', async () => {
    const m = mockApi({ 'POST /api/v1/auth/sign-out': () => new Response(null, { status: 204 }) });
    restore = m.restore;
    await expect(api.post('/auth/sign-out')).resolves.toBeUndefined();
  });
});

describe('401 handling', () => {
  it('calls the unauthenticated hook (redirect to sign-in) on 401', async () => {
    const onUnauthenticated = vi.fn();
    const onMfaRequired = vi.fn();
    setClientHooks({ onUnauthenticated, onMfaRequired });
    const m = mockApi({
      'GET /api/v1/students': () =>
        problemResponse('unauthenticated', 401, { code: 'idle_timeout' }),
      'GET /api/v1/reports': () => problemResponse('mfa-required', 401),
    });
    restore = m.restore;
    await expect(api.get('/students')).rejects.toBeInstanceOf(ProblemError);
    expect(onUnauthenticated).toHaveBeenCalledTimes(1);
    expect((onUnauthenticated.mock.calls[0]?.[0] as ProblemError).code).toBe('idle_timeout');
    await expect(api.get('/reports')).rejects.toBeInstanceOf(ProblemError);
    expect(onMfaRequired).toHaveBeenCalledTimes(1);
  });

  it('does not redirect when the caller opts out (sign-in flow)', async () => {
    const onUnauthenticated = vi.fn();
    setClientHooks({ onUnauthenticated });
    const m = mockApi({
      'POST /api/v1/auth/sign-in': () => problemResponse('unauthenticated', 401),
    });
    restore = m.restore;
    await expect(api.post('/auth/sign-in', {}, { skipAuthRedirect: true })).rejects.toBeInstanceOf(
      ProblemError,
    );
    expect(onUnauthenticated).not.toHaveBeenCalled();
  });
});

describe('retries for idempotent GETs', () => {
  it('retries GET on 503 and network failure, then succeeds', async () => {
    let n = 0;
    const m = mockApi({
      'GET /api/v1/centers': () => {
        n += 1;
        if (n === 1) return problemResponse('service-unavailable', 503);
        if (n === 2) throw new TypeError('Failed to fetch');
        return jsonResponse({ items: [], next_cursor: null });
      },
    });
    restore = m.restore;
    await expect(api.get('/centers')).resolves.toEqual({ items: [], next_cursor: null });
    expect(m.calls).toHaveLength(3);
  });

  it('gives up after the retry budget with a NetworkError', async () => {
    const m = mockApi({
      'GET /api/v1/centers': () => {
        throw new TypeError('Failed to fetch');
      },
    });
    restore = m.restore;
    await expect(api.get('/centers', { retries: 1 })).rejects.toBeInstanceOf(NetworkError);
    expect(m.calls).toHaveLength(2);
  });

  it('never retries non-idempotent requests', async () => {
    const m = mockApi({
      'POST /api/v1/corrections': () => problemResponse('service-unavailable', 503),
    });
    restore = m.restore;
    await expect(api.post('/corrections', {})).rejects.toBeInstanceOf(ProblemError);
    expect(m.calls).toHaveLength(1);
  });

  it('backs off exponentially and honours Retry-After (capped)', () => {
    expect(retryDelayMs(0, undefined, () => 0.5)).toBe(300);
    expect(retryDelayMs(2, undefined, () => 0.5)).toBe(1200);
    expect(retryDelayMs(0, 3)).toBe(3000);
    expect(retryDelayMs(0, 600)).toBe(10_000);
  });
});

describe('response validation and URLs', () => {
  it('validates responses against the contract schema', async () => {
    const m = mockApi({ 'GET /api/v1/thing': () => jsonResponse({ id: 42 }) });
    restore = m.restore;
    await expect(
      api.get('/thing', { schema: z.object({ id: z.string() }) }),
    ).rejects.toBeInstanceOf(InvalidResponseError);
    await expect(api.get('/thing', { schema: z.object({ id: z.number() }) })).resolves.toEqual({
      id: 42,
    });
  });

  it('builds query strings, skipping empty values and repeating arrays', () => {
    expect(
      buildUrl('/students', {
        q: 'রহিমা',
        status: undefined,
        center_id: null,
        tag: ['a', 'b'],
        limit: 50,
      }),
    ).toBe('/api/v1/students?q=%E0%A6%B0%E0%A6%B9%E0%A6%BF%E0%A6%AE%E0%A6%BE&tag=a&tag=b&limit=50');
    expect(buildUrl('/api/v1/auth/me')).toBe('/api/v1/auth/me');
  });

  it('aborts cleanly', async () => {
    const m = mockApi({ 'GET /api/v1/slow': () => jsonResponse({}) });
    restore = m.restore;
    const c = new AbortController();
    c.abort();
    await expect(apiRequest('/slow', { signal: c.signal })).rejects.toMatchObject({
      kind: 'aborted',
    });
  });
});

describe('cursor pagination helper (API-008)', () => {
  it('passes limit and cursor and validates items', async () => {
    const m = mockApi({
      'GET /api/v1/students': [
        () => jsonResponse({ items: [{ id: 'a' }, { id: 'b' }], next_cursor: 'c1' }),
        () => jsonResponse({ items: [{ id: 'c' }], next_cursor: null }),
      ],
    });
    restore = m.restore;
    const item = z.object({ id: z.string() });
    const first = await fetchPage('/students', item, { limit: 500, query: { q: 'x' } });
    expect(first.next_cursor).toBe('c1');
    expect(m.calls[0]?.url).toBe('/api/v1/students?q=x&limit=200');
    const all: string[] = [];
    for await (const s of iterateAll('/students', item)) all.push(s.id);
    expect(all).toEqual(['c']);
  });

  it('iterates every page until next_cursor is null', async () => {
    const m = mockApi({
      'GET /api/v1/devices': [
        () => jsonResponse({ items: [{ id: '1' }], next_cursor: 'p2' }),
        () => jsonResponse({ items: [{ id: '2' }], next_cursor: 'p3' }),
        () => jsonResponse({ items: [{ id: '3' }], next_cursor: null }),
      ],
    });
    restore = m.restore;
    const ids: string[] = [];
    for await (const d of iterateAll('/devices', z.object({ id: z.string() }))) ids.push(d.id);
    expect(ids).toEqual(['1', '2', '3']);
    expect(m.calls.map((c) => new URL(c.url, 'http://x').searchParams.get('cursor'))).toEqual([
      null,
      'p2',
      'p3',
    ]);
  });
});
