import { beforeAll, describe, expect, it } from 'vitest';
import { useTestApp } from '../../core/testing/app.ts';
import { createCenter, createUser } from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';

/**
 * Settings writes are checked by the rules engine (@bkl/domain) as well as by the setting schemas,
 * so a configuration change can never leave scan processing with unusable parameters
 * (FR-069, FR-003, BR-ATT-011 P3, IMP-019).
 */
describe('FR-069 settings are validated by the rules engine', () => {
  const ctx = useTestApp();
  let centerId: string;
  let admin: TestSession;

  type Problem = { errors: Array<{ path: string; code: string }> };

  beforeAll(async () => {
    centerId = (await createCenter(ctx.ownerDb, { code: 'RULES' })).centerId;
    const user = await createUser(ctx.ownerDb, ctx.config, {
      login: 'rules.admin',
      roles: [{ role: 'hq_admin', centerId: null }],
      mfa: true,
    });
    admin = await signIn(ctx.app, ctx.ownerDb, user);
  });

  const patch = (values: Record<string, unknown>) =>
    admin.request({
      method: 'PATCH',
      url: `/api/v1/centers/${centerId}/settings`,
      payload: { values, reason: 'Rules engine check' },
    });

  it('BR-ATT-011 P3 is refused when the re-entry gap is not longer than the departure guard', async () => {
    const res = await patch({ multi_visit_policy: 'P3', reentry_gap_s: 120 });
    expect(res.statusCode, res.body).toBe(422);
    expect(res.json<Problem>().errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: 'values.reentry_gap_s', code: 'invalid_value' }),
      ]),
    );
  });

  it('BR-ATT-011 P3 with a re-entry gap longer than the departure guard is accepted', async () => {
    const res = await patch({ multi_visit_policy: 'P3', reentry_gap_s: 900 });
    expect(res.statusCode, res.body).toBe(200);
  });

  it('FR-003 a scan pattern that is not a valid regular expression is refused', async () => {
    const res = await patch({
      scan_pattern: {
        allowed: '[A-Z',
        min_length: 4,
        max_length: 20,
        strip_prefix: '',
        strip_suffix: '',
        case_rule: 'upper',
        check_digit: 'none',
      },
    });
    expect(res.statusCode, res.body).toBe(422);
    expect(res.json<Problem>().errors).toEqual([
      expect.objectContaining({ path: 'values.scan_pattern.allowed', code: 'invalid_value' }),
    ]);
  });

  it('FR-003 a scan pattern with a Luhn mod 36 check digit is accepted', async () => {
    const res = await patch({
      scan_pattern: {
        allowed: '[0-9A-Z]+',
        min_length: 4,
        max_length: 20,
        strip_prefix: 'K',
        strip_suffix: '',
        case_rule: 'upper',
        check_digit: 'luhn_mod36',
      },
    });
    expect(res.statusCode, res.body).toBe(200);
  });
});
