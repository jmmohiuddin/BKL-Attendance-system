import { beforeAll, describe, expect, it } from 'vitest';
import type { CenterSettingsResponse, Me } from '@bkl/contracts';
import { useTestApp } from '../../core/testing/app.ts';
import { createCenter, createUser, type TestUser } from '../../core/testing/factories.ts';
import { signIn } from '../../core/testing/session.ts';

/**
 * FR-106 / TC-LOC-001: the staff interface has a per-center default language
 * (`staff_default_locale`, center setting). A user who has not chosen a language gets the default of
 * their center (one center in scope) or the global default; the user's own choice always wins and is
 * remembered (PATCH /users/me).
 */
describe('FR-106 per-center default staff language', () => {
  const ctx = useTestApp();
  let centerEn: string;
  let centerBn: string;
  let adminId: string;

  /** A user whose stored language is `stored` but who never chose one (migration 0140 semantics). */
  async function userAt(
    roles: Array<{ role: 'center_staff' | 'center_lead' | 'hq_viewer'; centerId: string | null }>,
    stored: 'bn' | 'en',
    opts: { mfa?: boolean } = {},
  ): Promise<TestUser> {
    const u = await createUser(ctx.ownerDb, ctx.config, { roles, mfa: opts.mfa ?? false });
    await ctx.ownerDb.query(
      `UPDATE staff_user SET locale = $2, locale_saved = false WHERE user_id = $1`,
      [u.userId, stored],
    );
    return u;
  }

  const localeAudits = async (userId: string) =>
    (
      await ctx.ownerDb.query<{ after_summary: Record<string, unknown> }>(
        `SELECT after_summary FROM audit_event
          WHERE action = 'user.locale_changed' AND object_id = $1 ORDER BY seq`,
        [userId],
      )
    ).rows.map((r) => r.after_summary);

  beforeAll(async () => {
    adminId = (await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'hq_admin' }] })).userId;
    centerEn = (await createCenter(ctx.ownerDb)).centerId;
    centerBn = (await createCenter(ctx.ownerDb)).centerId;
    await ctx.ownerDb.query(
      `INSERT INTO configuration (center_id, key, value, changed_by, reason)
       VALUES ($1, 'staff_default_locale', '"en"', $2, 'English-speaking center')`,
      [centerEn, adminId],
    );
  });

  it('TC-LOC-001 FR-106 a user without a saved language gets the center default at sign-in and in Me', async () => {
    const user = await userAt([{ role: 'center_staff', centerId: centerEn }], 'bn');
    const s = await signIn(ctx.app, ctx.ownerDb, user);
    expect(s.me?.locale).toBe('en');
    const me = await s.request({ method: 'GET', url: '/api/v1/auth/me' });
    expect(me.json<Me>().locale).toBe('en');

    // A center without an override follows the global default (Bangla).
    const other = await userAt([{ role: 'center_staff', centerId: centerBn }], 'en');
    expect((await signIn(ctx.app, ctx.ownerDb, other)).me?.locale).toBe('bn');
  });

  it('TC-LOC-001 FR-106 the default also applies after MFA verification (sign-in response without Me)', async () => {
    const lead = await userAt([{ role: 'center_lead', centerId: centerEn }], 'bn', { mfa: true });
    const s = await signIn(ctx.app, ctx.ownerDb, lead);
    expect(s.status).toBe('mfa_required');
    expect(s.me?.locale).toBe('en');
  });

  it('FR-106 a user with several centers or all centers follows the global default', async () => {
    const multi = await userAt(
      [
        { role: 'center_staff', centerId: centerEn },
        { role: 'center_staff', centerId: centerBn },
      ],
      'en',
    );
    expect((await signIn(ctx.app, ctx.ownerDb, multi)).me?.locale).toBe('bn');
    const hq = await userAt([{ role: 'hq_viewer', centerId: null }], 'en');
    expect((await signIn(ctx.app, ctx.ownerDb, hq)).me?.locale).toBe('bn');
  });

  it("TC-LOC-001 FR-106 the user's own choice wins over the center default and is remembered", async () => {
    const user = await userAt([{ role: 'center_staff', centerId: centerEn }], 'bn');
    const s = await signIn(ctx.app, ctx.ownerDb, user);
    expect(s.me?.locale).toBe('en');
    // Choosing Bangla (the stored value) explicitly is a change: it stops following the default.
    const res = await s.request({
      method: 'PATCH',
      url: '/api/v1/users/me',
      payload: { locale: 'bn' },
    });
    expect(res.statusCode, res.body).toBe(200);
    expect(res.json<Me>().locale).toBe('bn');
    expect(await localeAudits(user.userId)).toEqual([{ locale: 'bn', locale_saved: true }]);
    // Remembered across sign-ins, whatever the center default says.
    expect((await signIn(ctx.app, ctx.ownerDb, user)).me?.locale).toBe('bn');
    // The same choice again changes and audits nothing.
    await s.request({ method: 'PATCH', url: '/api/v1/users/me', payload: { locale: 'bn' } });
    expect(await localeAudits(user.userId)).toHaveLength(1);
  });

  it('FR-106 an administrator setting the language on the account counts as a saved choice', async () => {
    const admin = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin' }],
      mfa: true,
    });
    const hq = await signIn(ctx.app, ctx.ownerDb, admin);
    const user = await userAt([{ role: 'center_staff', centerId: centerEn }], 'en');
    const current = await hq.request({ method: 'GET', url: `/api/v1/users/${user.userId}` });
    const res = await hq.request({
      method: 'PATCH',
      url: `/api/v1/users/${user.userId}`,
      payload: { version: current.json<{ version: number }>().version, locale: 'bn' },
    });
    expect(res.statusCode, res.body).toBe(200);
    expect((await signIn(ctx.app, ctx.ownerDb, user)).me?.locale).toBe('bn');
  });

  it('FR-106 an administrator choosing the stored language of a defaulting account saves it (audited)', async () => {
    const admin = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin' }],
      mfa: true,
    });
    const hq = await signIn(ctx.app, ctx.ownerDb, admin);
    // Stored 'bn' but not chosen: the 'en' center default applies until a language is saved.
    const user = await userAt([{ role: 'center_staff', centerId: centerEn }], 'bn');
    expect((await signIn(ctx.app, ctx.ownerDb, user)).me?.locale).toBe('en');
    const current = await hq.request({ method: 'GET', url: `/api/v1/users/${user.userId}` });
    const res = await hq.request({
      method: 'PATCH',
      url: `/api/v1/users/${user.userId}`,
      payload: { version: current.json<{ version: number }>().version, locale: 'bn' },
    });
    expect(res.statusCode, res.body).toBe(200);
    expect((await signIn(ctx.app, ctx.ownerDb, user)).me?.locale).toBe('bn');
    const { rows } = await ctx.ownerDb.query<{ after_summary: Record<string, unknown> }>(
      `SELECT after_summary FROM audit_event
        WHERE action = 'user.updated' AND object_id = $1 ORDER BY seq DESC LIMIT 1`,
      [user.userId],
    );
    expect(rows[0]?.after_summary).toMatchObject({ locale: 'bn', locale_saved: true });
  });

  it('FR-106 FR-069 a Center Lead sets the default for their own center; staff there follow it', async () => {
    const lead = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId: centerBn }],
      mfa: true,
    });
    const s = await signIn(ctx.app, ctx.ownerDb, lead);
    const res = await s.request({
      method: 'PATCH',
      url: `/api/v1/centers/${centerBn}/settings`,
      payload: { values: { staff_default_locale: 'en' }, reason: 'Staff read English' },
    });
    expect(res.statusCode, res.body).toBe(200);
    const entry = res
      .json<CenterSettingsResponse>()
      .settings.find((e) => e.key === 'staff_default_locale');
    expect(entry).toMatchObject({ value: 'en', origin: 'center' });
    const staff = await userAt([{ role: 'center_staff', centerId: centerBn }], 'bn');
    expect((await signIn(ctx.app, ctx.ownerDb, staff)).me?.locale).toBe('en');

    // Not for another center (out of scope = 404), and only valid languages.
    const other = await s.request({
      method: 'PATCH',
      url: `/api/v1/centers/${centerEn}/settings`,
      payload: { values: { staff_default_locale: 'bn' }, reason: 'Not my center' },
    });
    expect(other.statusCode).toBe(404);
    const bad = await s.request({
      method: 'PATCH',
      url: `/api/v1/centers/${centerBn}/settings`,
      payload: { values: { staff_default_locale: 'fr' }, reason: 'Unsupported' },
    });
    expect(bad.statusCode).toBe(422);
  });
});
