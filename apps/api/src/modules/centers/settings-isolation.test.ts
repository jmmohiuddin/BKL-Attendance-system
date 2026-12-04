import { beforeAll, describe, expect, it } from 'vitest';
import { useTestApp } from '../../core/testing/app.ts';
import { createCenter, createUser } from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';

/**
 * FR-069 acceptance: changing the arrival guard at one center affects only that center and creates
 * an audit record with the old and the new value (DOC-013 21.18 versioned configuration).
 */
describe('FR-069 per-center settings are isolated and audited with old and new values', () => {
  const ctx = useTestApp();
  let admin: TestSession;
  let centerA: string;
  let centerB: string;

  beforeAll(async () => {
    centerA = (await createCenter(ctx.ownerDb, { code: 'ISOA' })).centerId;
    centerB = (await createCenter(ctx.ownerDb, { code: 'ISOB' })).centerId;
    const user = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin' }],
      mfa: true,
    });
    admin = await signIn(ctx.app, ctx.ownerDb, user);
  });

  const settingOf = async (centerId: string, key: string) => {
    const r = await admin.request({ method: 'GET', url: `/api/v1/centers/${centerId}/settings` });
    expect(r.statusCode, r.body).toBe(200);
    return r
      .json<{ settings: Array<{ key: string; value: unknown; origin: string }> }>()
      .settings.find((s) => s.key === key)!;
  };

  it('TC-CFG-001 FR-069 arrival guard 120 s at center A leaves center B on the global value; the audit has before and after', async () => {
    const globalValue = (await settingOf(centerB, 'arrival_guard_s')).value;
    const beforeA = await settingOf(centerA, 'arrival_guard_s');
    expect(beforeA).toMatchObject({ value: globalValue, origin: 'global' });

    const r = await admin.request({
      method: 'PATCH',
      url: `/api/v1/centers/${centerA}/settings`,
      payload: { values: { arrival_guard_s: 120 }, reason: 'Pilot: shorter guard' },
    });
    expect(r.statusCode, r.body).toBe(200);

    expect(await settingOf(centerA, 'arrival_guard_s')).toMatchObject({
      value: 120,
      origin: 'center',
    });
    expect(await settingOf(centerB, 'arrival_guard_s')).toMatchObject({
      value: globalValue,
      origin: 'global',
    });

    const audit = await ctx.ownerDb.query<{
      center_id: string;
      object_ref: string;
      before_summary: Record<string, unknown>;
      after_summary: Record<string, unknown>;
      reason: string;
    }>(
      `SELECT center_id, object_ref, before_summary, after_summary, reason FROM audit_event
        WHERE action = 'settings.changed' AND center_id = ANY($1::uuid[])
        ORDER BY seq DESC`,
      [[centerA, centerB]],
    );
    expect(audit.rows).toHaveLength(1);
    const a = audit.rows[0]!;
    expect(a.center_id).toBe(centerA);
    expect(a.object_ref).toBe(`center:${centerA}`);
    expect(a.before_summary.arrival_guard_s).toBe(globalValue);
    expect(a.after_summary.arrival_guard_s).toBe(120);
    expect(a.reason).toBe('Pilot: shorter guard');
  });
});
