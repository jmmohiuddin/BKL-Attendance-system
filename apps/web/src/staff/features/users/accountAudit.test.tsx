import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { jsonResponse, problemResponse } from '../../../test/helpers.tsx';
import {
  callsTo,
  meFor,
  queryOf,
  renderAt,
  setupHarness,
  signIn,
  staffUser,
  teardownHarness,
  USER,
} from '../admin/testing.tsx';

/**
 * NFR-046 / TC-NFR-014 staff account review screen (Users and roles > Account review): HQ only
 * (users.read for all centers), filters scope / include_deactivated / dormant_days sent to
 * GET /users/account-audit, summary and findings shown as labelled badges.
 */

beforeEach(setupHarness);
afterEach(teardownHarness);

const OTHER = '0190a000-0000-7000-8000-000000000602';
const NOW = '2026-12-01T04:00:00.000Z';

function report(over: Record<string, unknown> = {}) {
  return {
    generated_at: NOW,
    scope: 'privileged',
    dormant_days: 90,
    summary: { accounts: 2, mfa_required: 2, mfa_enrolled: 1, compliant: 1, with_findings: 1 },
    items: [
      {
        user_id: USER,
        login: 'karim',
        display_name: 'Karim Uddin',
        status: 'active',
        roles: [{ role: 'hq_admin', center_id: null }],
        privileged: true,
        mfa_required: true,
        mfa_enrolled: true,
        mfa_enrolled_at: NOW,
        last_sign_in_at: NOW,
        password_changed_at: NOW,
        must_change_password: false,
        created_at: NOW,
        findings: [],
      },
      {
        user_id: OTHER,
        login: 'admin2',
        display_name: 'Office account',
        status: 'active',
        roles: [{ role: 'technical_admin', center_id: null }],
        privileged: true,
        mfa_required: true,
        mfa_enrolled: false,
        mfa_enrolled_at: null,
        last_sign_in_at: null,
        password_changed_at: NOW,
        must_change_password: true,
        created_at: NOW,
        findings: ['mfa_missing', 'never_signed_in', 'password_change_pending', 'generic_login'],
      },
    ],
    ...over,
  };
}

const shell = {
  'GET /api/v1/users': () => jsonResponse({ items: [staffUser()], next_cursor: null }),
  'GET /api/v1/break-glass': () => jsonResponse({ items: [], next_cursor: null }),
};

describe('NFR-046 account review (TC-NFR-014)', () => {
  it('TC-NFR-014 NFR-046 HQ sees the summary and every finding as a labelled badge', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['hq_admin']), {
      ...shell,
      'GET /api/v1/users/account-audit': () => jsonResponse(report()),
    });
    renderAt('/staff/users');
    await user.click(await screen.findByRole('tab', { name: 'Account review' }));
    const table = await screen.findByRole('table', { name: 'Account review results' });
    const row = within(table).getByRole('row', { name: /Office account/ });
    for (const text of [
      'Two-step sign-in missing',
      'Never signed in',
      'First password not changed yet',
      'Shared or general sign-in name',
    ]) {
      expect(within(row).getByText(text)).toBeInTheDocument();
    }
    expect(within(row).getByText('Technical administrator')).toBeInTheDocument();
    const ok = within(table).getByRole('row', { name: /Karim Uddin/ });
    expect(within(ok).getByText('No findings')).toBeInTheDocument();

    const summary = screen.getByRole('heading', { name: 'Summary' }).closest('section')!;
    expect(within(summary).getByText('Accounts checked').nextElementSibling).toHaveTextContent('2');
    expect(within(summary).getByText('With findings').nextElementSibling).toHaveTextContent('1');
    expect(within(summary).getByText('1 accounts need attention.')).toBeInTheDocument();

    const first = callsTo(m.calls, 'GET', '/users/account-audit')[0]!;
    expect(Object.fromEntries(queryOf(first))).toEqual({
      scope: 'privileged',
      include_deactivated: 'false',
      dormant_days: '90',
    });
  });

  it('TC-NFR-014 NFR-046 filters: scope, deactivated accounts and unused days are sent; invalid days are refused', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['hq_admin']), {
      ...shell,
      'GET /api/v1/users/account-audit': (req) =>
        jsonResponse(
          report({
            scope: queryOf(req).get('scope'),
            dormant_days: Number(queryOf(req).get('dormant_days')),
            items: [
              {
                ...report().items[1],
                findings: ['dormant'],
                last_sign_in_at: '2026-09-01T04:00:00.000Z',
              },
            ],
            summary: {
              accounts: 1,
              mfa_required: 1,
              mfa_enrolled: 0,
              compliant: 0,
              with_findings: 1,
            },
          }),
        ),
    });
    renderAt('/staff/users');
    await user.click(await screen.findByRole('tab', { name: 'Account review' }));
    await screen.findByRole('table', { name: 'Account review results' });

    await user.click(screen.getByRole('radio', { name: 'All accounts' }));
    await user.click(screen.getByRole('checkbox', { name: 'Include deactivated accounts' }));
    const days = screen.getByRole('spinbutton', { name: /^Not used for more than/ });
    await user.clear(days);
    await user.type(days, '5');
    expect(await screen.findByText('Enter a number of days from 7 to 730.')).toBeInTheDocument();
    await user.clear(days);
    await user.type(days, '30');
    await waitFor(() =>
      expect(
        callsTo(m.calls, 'GET', '/users/account-audit').some(
          (c) => queryOf(c).get('dormant_days') === '30',
        ),
      ).toBe(true),
    );
    const sent = callsTo(m.calls, 'GET', '/users/account-audit').map((c) =>
      Object.fromEntries(queryOf(c)),
    );
    // An out-of-range number never reaches the server.
    expect(sent.some((q) => q.dormant_days === '5')).toBe(false);
    expect(sent.at(-1)).toEqual({ scope: 'all', include_deactivated: 'true', dormant_days: '30' });
    expect(await screen.findByText('Not used for more than 30 days')).toBeInTheDocument();
  });

  it('TC-NFR-014 "Check again" reloads; an API refusal is shown in plain words', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['hq_admin']), {
      ...shell,
      'GET /api/v1/users/account-audit': [
        () => jsonResponse(report()),
        () => problemResponse('forbidden', 403),
      ],
    });
    renderAt('/staff/users');
    await user.click(await screen.findByRole('tab', { name: 'Account review' }));
    await screen.findByRole('table', { name: 'Account review results' });
    await user.click(screen.getByRole('button', { name: 'Check again' }));
    await waitFor(() => expect(callsTo(m.calls, 'GET', '/users/account-audit')).toHaveLength(2));
    expect(await screen.findByRole('button', { name: /Try again/ })).toBeInTheDocument();
  });

  it('TC-SEC-001 NFR-046 the tab is permission-gated: not for a Center Lead, a Technical Administrator or users.read without all centers', async () => {
    for (const me of [
      meFor(['center_lead']),
      meFor(['technical_admin']),
      meFor(['hq_admin'], { all_centers: false }),
    ]) {
      const m = signIn(me, {
        ...shell,
        'GET /api/v1/users/account-audit': () => jsonResponse(report()),
      });
      renderAt('/staff/users');
      await screen.findByRole('heading', { level: 1 });
      // Let the page settle, then check the tab and the request are both absent.
      await waitFor(() => expect(screen.queryByRole('tab', { name: 'Account review' })).toBeNull());
      expect(callsTo(m.calls, 'GET', '/users/account-audit')).toHaveLength(0);
      cleanup();
      teardownHarness();
      setupHarness();
    }
  });
});
