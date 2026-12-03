import { beforeAll, describe, expect, it } from 'vitest';
import type { Me } from '@bkl/contracts';
import { useTestApp } from '../../core/testing/app.ts';
import { createCenter, createUser } from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';

/** PATCH /users/me: the interface language is remembered per user (FR-106, TC-LOC-001). */
describe('FR-106 PATCH /users/me remembers the language per user', () => {
  const ctx = useTestApp();
  let session: TestSession;
  let userId: string;

  const localeAudits = async () =>
    (
      await ctx.ownerDb.query<{ n: number }>(
        `SELECT count(*)::int AS n FROM audit_event
          WHERE action = 'user.locale_changed' AND object_id = $1`,
        [userId],
      )
    ).rows[0]!.n;

  beforeAll(async () => {
    const centerId = (await createCenter(ctx.ownerDb, { code: 'LOCME' })).centerId;
    const user = await createUser(ctx.ownerDb, ctx.config, {
      login: 'locale.staff',
      roles: [{ role: 'center_staff', centerId }],
    });
    userId = user.userId;
    session = await signIn(ctx.app, ctx.ownerDb, user);
  });

  it('TC-LOC-001 FR-106 a staff member switches to Bangla and Me keeps it', async () => {
    const res = await session.request({
      method: 'PATCH',
      url: '/api/v1/users/me',
      payload: { locale: 'bn' },
    });
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json<Me>().locale).toBe('bn');

    const me = await session.request({ method: 'GET', url: '/api/v1/auth/me' });
    expect(me.json<Me>().locale).toBe('bn');
    expect(await localeAudits()).toBe(1);
  });

  it('FR-106 setting the same language again changes and audits nothing', async () => {
    const res = await session.request({
      method: 'PATCH',
      url: '/api/v1/users/me',
      payload: { locale: 'bn' },
    });
    expect(res.statusCode).toBe(200);
    expect(await localeAudits()).toBe(1);
  });

  it('API-018 unknown fields and unsupported languages are rejected', async () => {
    const extra = await session.request({
      method: 'PATCH',
      url: '/api/v1/users/me',
      payload: { locale: 'en', display_name: 'Someone else' },
    });
    expect(extra.statusCode).toBe(400);
    const bad = await session.request({
      method: 'PATCH',
      url: '/api/v1/users/me',
      payload: { locale: 'fr' },
    });
    expect(bad.statusCode).toBe(400);
  });

  it('SEC-008 requires a session and the CSRF header', async () => {
    const anonymous = await ctx.app.inject({
      method: 'PATCH',
      url: '/api/v1/users/me',
      payload: { locale: 'en' },
    });
    expect(anonymous.statusCode).toBe(401);

    const noCsrf = await ctx.app.inject({
      method: 'PATCH',
      url: '/api/v1/users/me',
      payload: { locale: 'en' },
      cookies: { bkl_sid: session.cookie },
    });
    expect(noCsrf.statusCode).toBe(403);
    const me = await session.request({ method: 'GET', url: '/api/v1/auth/me' });
    expect(me.json<Me>().locale).toBe('bn');
  });
});
