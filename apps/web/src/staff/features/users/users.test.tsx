import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { jsonResponse, problemResponse } from '../../../test/helpers.tsx';
import {
  C1,
  callsTo,
  meFor,
  renderAt,
  setupHarness,
  signIn,
  staffUser,
  teardownHarness,
  USER,
} from '../admin/testing.tsx';

beforeEach(setupHarness);
afterEach(teardownHarness);

const ASSIGNMENT = '0190a000-0000-7000-8000-000000000701';

describe('users and roles (W-S10, FR-071..FR-076)', () => {
  it('TC-FR-008 FR-071 FR-072 creates a personal account with a center role and dates', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['hq_admin']), {
      'GET /api/v1/users': () => jsonResponse({ items: [staffUser()], next_cursor: null }),
      'GET /api/v1/break-glass': () => jsonResponse({ items: [], next_cursor: null }),
      'POST /api/v1/users': () =>
        jsonResponse(staffUser({ login: 'nasrin', display_name: 'Nasrin Akter' }), 201),
      [`GET /api/v1/users/${USER}`]: () =>
        jsonResponse(staffUser({ login: 'nasrin', display_name: 'Nasrin Akter' })),
    });
    renderAt('/staff/users');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Users and roles' }),
    ).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: 'Karim Uddin' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Add account' }));
    const panel = await screen.findByRole('dialog', { name: 'Add account' });
    await user.click(within(panel).getByRole('button', { name: 'Create account' }));
    expect(within(panel).getByText('Choose a role.')).toBeInTheDocument();

    await user.type(within(panel).getByRole('textbox', { name: /^Sign-in name/ }), 'Nasrin');
    await user.type(within(panel).getByRole('textbox', { name: /^Name/ }), 'Nasrin Akter');
    await user.type(within(panel).getByLabelText(/^First password/), 'correct horse battery');
    await user.selectOptions(within(panel).getByRole('combobox', { name: /^Role/ }), 'center_lead');
    await user.selectOptions(within(panel).getByRole('combobox', { name: /^Center/ }), C1);
    await user.click(within(panel).getByRole('button', { name: 'Create account' }));

    await waitFor(() => expect(callsTo(m.calls, 'POST', '/users')).toHaveLength(1));
    expect(callsTo(m.calls, 'POST', '/users')[0]!.body).toEqual({
      login: 'nasrin',
      display_name: 'Nasrin Akter',
      locale: 'bn',
      initial_password: 'correct horse battery',
      roles: [{ role: 'center_lead', center_id: C1 }],
    });
    expect(await screen.findByRole('dialog', { name: 'Nasrin Akter' })).toBeInTheDocument();
  });

  it('TC-SEC-001 TC-STF-007 FR-072 FR-073 ends a role and resets two-step sign-in with reason and version', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['hq_admin']), {
      'GET /api/v1/users': () => jsonResponse({ items: [staffUser()], next_cursor: null }),
      'GET /api/v1/break-glass': () => jsonResponse({ items: [], next_cursor: null }),
      [`GET /api/v1/users/${USER}`]: () => jsonResponse(staffUser()),
      [`DELETE /api/v1/users/${USER}/roles/${ASSIGNMENT}`]: () =>
        jsonResponse({
          ...staffUser().roles[0],
          valid_to: '2026-12-01T05:00:00.000Z',
          active: false,
        }),
      [`PATCH /api/v1/users/${USER}`]: [
        () => problemResponse('conflict', 409, { code: 'version_mismatch' }),
        () => jsonResponse(staffUser({ mfa_enrolled: false, version: 6 })),
      ],
    });
    renderAt('/staff/users');
    await user.click(await screen.findByRole('button', { name: 'Karim Uddin' }));
    const panel = await screen.findByRole('dialog', { name: 'Karim Uddin' });
    await user.click(await within(panel).findByRole('button', { name: 'End Center lead' }));
    const end = await screen.findByRole('alertdialog', {
      name: 'End Center lead for Karim Uddin?',
    });
    await user.type(within(end).getByRole('textbox', { name: /^Reason/ }), 'Moved to HQ');
    await user.click(within(end).getByRole('button', { name: 'End role' }));
    await waitFor(() =>
      expect(callsTo(m.calls, 'DELETE', `/users/${USER}/roles/${ASSIGNMENT}`)).toHaveLength(1),
    );
    expect(callsTo(m.calls, 'DELETE', `/users/${USER}/roles/${ASSIGNMENT}`)[0]!.body).toEqual({
      reason: 'Moved to HQ',
    });

    const panel2 = await screen.findByRole('dialog', { name: 'Karim Uddin' });
    await user.click(within(panel2).getByRole('button', { name: 'Reset two-step sign-in' }));
    let dialog = await screen.findByRole('dialog', {
      name: 'Reset two-step sign-in for Karim Uddin?',
    });
    await user.type(within(dialog).getByRole('textbox', { name: /^Reason/ }), 'Phone lost');
    await user.click(within(dialog).getByRole('button', { name: 'Reset two-step sign-in' }));
    expect(
      await screen.findByRole('alertdialog', { name: 'Someone else changed this' }),
    ).toBeInTheDocument();
    expect(callsTo(m.calls, 'PATCH', `/users/${USER}`)[0]!.body).toEqual({
      version: 4,
      reset_mfa: true,
      reason: 'Phone lost',
    });
    await user.click(screen.getByRole('button', { name: 'Reload latest' }));
    const panel3 = await screen.findByRole('dialog', { name: 'Karim Uddin' });
    await user.click(within(panel3).getByRole('button', { name: 'Reset two-step sign-in' }));
    dialog = await screen.findByRole('dialog', { name: 'Reset two-step sign-in for Karim Uddin?' });
    await user.type(within(dialog).getByRole('textbox', { name: /^Reason/ }), 'Phone lost');
    await user.click(within(dialog).getByRole('button', { name: 'Reset two-step sign-in' }));
    await waitFor(() => expect(callsTo(m.calls, 'PATCH', `/users/${USER}`)).toHaveLength(2));
  });

  it('TC-SEC-017 a user without users.read sees only emergency access (FR-077)', async () => {
    const user = userEvent.setup();
    let me = meFor(['technical_admin']);
    const grant = {
      grant_id: '0190a000-0000-7000-8000-000000000801',
      user_id: me.user_id,
      user_login: me.login,
      center_id: C1,
      reason: 'Station down at Dhanmondi',
      ticket_ref: null,
      granted_at: '2026-12-01T05:00:00.000Z',
      expires_at: '2026-12-01T06:00:00.000Z',
      ended_at: null,
      ended_by: null,
      active: true,
    };
    const m = signIn(() => me, {
      'GET /api/v1/break-glass': () => jsonResponse({ items: [], next_cursor: null }),
      'POST /api/v1/break-glass': () => {
        me = {
          ...me,
          break_glass: { grant_id: grant.grant_id, center_id: C1, expires_at: grant.expires_at },
        };
        return jsonResponse(grant, 201);
      },
    });
    renderAt('/staff/users');
    expect(await screen.findByRole('heading', { name: 'Start emergency access' })).toBeVisible();
    expect(screen.queryByRole('tab', { name: 'Staff accounts' })).not.toBeInTheDocument();
    expect(callsTo(m.calls, 'GET', '/users')).toHaveLength(0);

    await user.type(screen.getByRole('textbox', { name: /^Reason/ }), 'Station down at Dhanmondi');
    await user.click(screen.getByRole('button', { name: 'Start emergency access' }));
    const confirm = await screen.findByRole('alertdialog', {
      name: 'Start emergency access now?',
    });
    await user.click(within(confirm).getByRole('button', { name: 'Start emergency access' }));
    expect(await screen.findByText('Emergency access is on')).toBeInTheDocument();
    expect(callsTo(m.calls, 'POST', '/break-glass')[0]!.body).toEqual({
      reason: 'Station down at Dhanmondi',
      center_id: C1,
      duration_min: 60,
    });
  });
});

describe('review fixes (WP-D8 reviewer)', () => {
  const OTHER = '0190a000-0000-7000-8000-0000000009ff';
  const grantOf = (userId: string, login: string) => ({
    grant_id: '0190a000-0000-7000-8000-000000000802',
    user_id: userId,
    user_login: login,
    center_id: C1,
    reason: 'Station down at Dhanmondi',
    ticket_ref: null,
    granted_at: '2026-12-01T05:00:00.000Z',
    expires_at: '2099-12-01T06:00:00.000Z',
    ended_at: null,
    ended_by: null,
    active: true,
  });

  it('TC-SEC-017 FR-077 an auditor (break_glass.review only) reviews grants but cannot end another user grant', async () => {
    signIn(meFor(['auditor']), {
      'GET /api/v1/break-glass': () =>
        jsonResponse({ items: [grantOf(OTHER, 'tech1')], next_cursor: null }),
    });
    renderAt('/staff/users');
    expect(await screen.findByRole('rowheader', { name: 'tech1' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'End access of tech1' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Start emergency access' }),
    ).not.toBeInTheDocument();
  });

  it('TC-SEC-017 FR-077 an HQ administrator (users.manage) may end any active grant', async () => {
    signIn(meFor(['hq_admin']), {
      'GET /api/v1/users': () => jsonResponse({ items: [staffUser()], next_cursor: null }),
      'GET /api/v1/break-glass': () =>
        jsonResponse({ items: [grantOf(OTHER, 'tech1')], next_cursor: null }),
    });
    renderAt('/staff/users');
    await userEvent.setup().click(await screen.findByRole('tab', { name: 'Emergency access' }));
    expect(await screen.findByRole('button', { name: 'End access of tech1' })).toBeInTheDocument();
  });

  it('TC-SEC-008 FR-076 first password needs 15 characters when the first role does not require two-step sign-in', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['hq_admin']), {
      'GET /api/v1/users': () => jsonResponse({ items: [staffUser()], next_cursor: null }),
      'GET /api/v1/break-glass': () => jsonResponse({ items: [], next_cursor: null }),
      'POST /api/v1/users': () => jsonResponse(staffUser(), 201),
      [`GET /api/v1/users/${USER}`]: () => jsonResponse(staffUser()),
    });
    renderAt('/staff/users');
    await user.click(await screen.findByRole('button', { name: 'Add account' }));
    const panel = await screen.findByRole('dialog', { name: 'Add account' });
    await user.type(within(panel).getByRole('textbox', { name: /^Sign-in name/ }), 'rahim');
    await user.type(within(panel).getByRole('textbox', { name: /^Name/ }), 'Rahim Mia');
    await user.type(within(panel).getByLabelText(/^First password/), 'ten chars!');
    await user.selectOptions(
      within(panel).getByRole('combobox', { name: /^Role/ }),
      'center_staff',
    );
    await user.selectOptions(within(panel).getByRole('combobox', { name: /^Center/ }), C1);
    await user.click(within(panel).getByRole('button', { name: 'Create account' }));
    expect(within(panel).getByText('Use 15 to 128 characters.')).toBeInTheDocument();
    expect(callsTo(m.calls, 'POST', '/users')).toHaveLength(0);

    // A Center Lead role requires two-step sign-in, so 8+ characters are enough (server rule).
    await user.selectOptions(within(panel).getByRole('combobox', { name: /^Role/ }), 'center_lead');
    await user.selectOptions(within(panel).getByRole('combobox', { name: /^Center/ }), C1);
    await user.click(within(panel).getByRole('button', { name: 'Create account' }));
    await waitFor(() => expect(callsTo(m.calls, 'POST', '/users')).toHaveLength(1));
  });

  it('TC-E2E-010 TC-SEC-007 FR-075 deactivates an account with a reason and the version', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['hq_admin']), {
      'GET /api/v1/users': () => jsonResponse({ items: [staffUser()], next_cursor: null }),
      'GET /api/v1/break-glass': () => jsonResponse({ items: [], next_cursor: null }),
      [`GET /api/v1/users/${USER}`]: () => jsonResponse(staffUser()),
      [`PATCH /api/v1/users/${USER}`]: () =>
        jsonResponse(staffUser({ status: 'deactivated', version: 5 })),
    });
    renderAt('/staff/users');
    await user.click(await screen.findByRole('button', { name: 'Karim Uddin' }));
    const panel = await screen.findByRole('dialog', { name: 'Karim Uddin' });
    await user.click(await within(panel).findByRole('button', { name: 'Deactivate' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Deactivate Karim Uddin?' });
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }));
    expect(callsTo(m.calls, 'PATCH', `/users/${USER}`)).toHaveLength(0);
    await user.type(within(dialog).getByRole('textbox', { name: /^Reason/ }), 'Left BKL');
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }));
    await waitFor(() => expect(callsTo(m.calls, 'PATCH', `/users/${USER}`)).toHaveLength(1));
    expect(callsTo(m.calls, 'PATCH', `/users/${USER}`)[0]!.body).toEqual({
      version: 4,
      status: 'deactivated',
      reason: 'Left BKL',
    });
  });
});
