import { expect, test } from '../fixtures/index.ts';

/**
 * Harness self-check (TC-NFR-043, TEST-001): proves the shared fixtures work end to end against the
 * real API and web app on the seeded scratch database. Journeys (WP-G2+) live next to this file.
 */

test.describe('TC-NFR-043 e2e harness', () => {
  test('TC-NFR-043 TEST-001 staff signs in through the UI with password and TOTP', async ({
    page,
    signIn,
  }) => {
    await signIn('center_staff');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('TC-NFR-043 TEST-016 station scan and staff API session use only synthetic data', async ({
    seed,
    scan,
    staffApi,
  }) => {
    const code = seed.centers[0]!.codes[0]!.value;
    expect(code).toMatch(/^TEST-QR-/);
    const first = await scan(code);
    expect(first.status).toBe(200);
    expect(first.outcomes).toEqual(['arrival']);
    const unknown = await scan('XQ-NOT-A-CODE-0001');
    expect(unknown.outcomes).toEqual(['unknown']);

    const lead = await staffApi('center_lead', seed.centers[0]!.code);
    const me = await lead.get('/api/v1/auth/me');
    expect(me.status).toBe(200);
  });
});
