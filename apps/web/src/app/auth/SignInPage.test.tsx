import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@bkl/contracts';
import { setCsrfToken } from '../../shared/api/client.ts';
import {
  FakeEventSource,
  jsonResponse,
  makeMe,
  mockApi,
  problemResponse,
} from '../../test/helpers.tsx';
import { routes } from '../router.tsx';
import { normaliseOtp, groupSecret } from './SignInPage.tsx';
import { safeNextPath } from './guards.tsx';

let restore: (() => void) | undefined;

beforeEach(() => {
  FakeEventSource.reset();
  vi.stubGlobal('EventSource', FakeEventSource);
  localStorage.setItem('bkl.locale', 'en');
});
afterEach(() => {
  restore?.();
  restore = undefined;
  setCsrfToken(null);
  vi.unstubAllGlobals();
});

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

/** Server double: GET /auth/me reflects the current session. */
function server(extra: Parameters<typeof mockApi>[0] = {}) {
  const session: { me: Me | null } = { me: null };
  const m = mockApi({
    'GET /api/v1/auth/me': () =>
      session.me ? jsonResponse(session.me) : problemResponse('unauthenticated', 401),
    'GET /api/v1/centers/0190a000-0000-7000-8000-000000000001/present': () =>
      jsonResponse({ items: [] }),
    'POST /api/v1/auth/sign-out': () => {
      session.me = null;
      return new Response(null, { status: 204 });
    },
    ...extra,
  });
  restore = m.restore;
  return { ...m, session };
}

async function fillCredentials(login = 'rahima', password = 'correct horse battery') {
  const user = userEvent.setup();
  await user.type(await screen.findByRole('textbox', { name: /Username/ }), login);
  await user.type(screen.getByLabelText(/^Password/), password);
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  return user;
}

describe('W09 staff sign-in (FR-071, FR-073, FR-076, UX-025)', () => {
  it('redirects a deep link to sign-in, signs in and returns to the page', async () => {
    const me = makeMe();
    const s = server({
      'POST /api/v1/auth/sign-in': () => {
        s.session.me = me;
        return jsonResponse({ status: 'ok', csrf_token: me.csrf_token, user: me });
      },
    });
    const router = renderAt('/staff/history');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByText('Please sign in to continue.')).toBeInTheDocument();
    expect(router.state.location.search).toContain('next=%2Fstaff%2Fhistory');

    // Paste and password managers allowed: plain password input with autocomplete hints.
    expect(screen.getByLabelText(/^Password/)).toHaveAttribute('autocomplete', 'current-password');
    expect(screen.getByRole('textbox', { name: /Username/ })).toHaveAttribute(
      'autocomplete',
      'username',
    );

    await fillCredentials();
    expect(await screen.findByRole('heading', { level: 1, name: 'History' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/staff/history');

    const signIn = s.calls.find((c) => c.url === '/api/v1/auth/sign-in');
    expect(signIn?.body).toEqual({ login: 'rahima', password: 'correct horse battery' });
    expect(signIn?.headers.get('X-CSRF-Token')).toBeNull();
    expect(signIn?.credentials).toBe('include');
  });

  it('shows one generic message for a wrong username or password and clears the password', async () => {
    server({ 'POST /api/v1/auth/sign-in': () => problemResponse('unauthenticated', 401) });
    renderAt('/staff/sign-in');
    await fillCredentials('rahima', 'wrong');
    expect(await screen.findByText('Username or password is wrong.')).toBeInTheDocument();
    expect(screen.getByLabelText(/^Password/)).toHaveValue('');
  });

  it('explains a temporary lockout using Retry-After', async () => {
    server({
      'POST /api/v1/auth/sign-in': () =>
        problemResponse('rate-limited', 429, { code: 'account_locked' }, { 'Retry-After': '300' }),
    });
    renderAt('/staff/sign-in');
    await fillCredentials();
    expect(
      await screen.findByText('Too many attempts. Try again in 5 minutes.'),
    ).toBeInTheDocument();
  });

  it('asks for the MFA code, accepts Bangla digits and sends the CSRF token of the pre-MFA session', async () => {
    const me = makeMe({
      roleList: ['center_lead'],
      mfa_enrolled: true,
      mfa_required: true,
      mfa_state: 'verified',
    });
    const s = server({
      'POST /api/v1/auth/sign-in': () =>
        jsonResponse({ status: 'mfa_required', csrf_token: 'pre-mfa-token' }),
      'POST /api/v1/auth/mfa/verify': () => {
        s.session.me = me;
        return jsonResponse({ status: 'ok', user: me });
      },
    });
    renderAt('/staff/sign-in');
    const user = await fillCredentials();
    expect(
      await screen.findByRole('heading', { name: 'Enter your verification code' }),
    ).toHaveFocus();
    const code = screen.getByRole('textbox', { name: /6-digit code/ });
    expect(code).toHaveAttribute('autocomplete', 'one-time-code');
    await user.type(code, '১২৩ ৪৫৬');
    await user.click(screen.getByRole('button', { name: 'Verify' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Today' })).toBeInTheDocument();
    const verify = s.calls.find((c) => c.url === '/api/v1/auth/mfa/verify');
    expect(verify?.body).toEqual({ code: '123456' });
    expect(verify?.headers.get('X-CSRF-Token')).toBe('pre-mfa-token');
  });

  it('rejects a malformed code locally and a wrong code from the server', async () => {
    server({
      'POST /api/v1/auth/sign-in': () => jsonResponse({ status: 'mfa_required', csrf_token: 't' }),
      'POST /api/v1/auth/mfa/verify': () => problemResponse('unauthenticated', 401),
    });
    renderAt('/staff/sign-in');
    const user = await fillCredentials();
    const code = await screen.findByRole('textbox', { name: /6-digit code/ });
    await user.type(code, '12');
    await user.click(screen.getByRole('button', { name: 'Verify' }));
    expect(await screen.findByText('Enter the 6 digits shown in your app.')).toBeInTheDocument();
    await user.clear(code);
    await user.type(code, '999999');
    await user.click(screen.getByRole('button', { name: 'Verify' }));
    expect(await screen.findByText(/That code did not work/)).toBeInTheDocument();
  });

  it('enrols MFA with a QR code and manual key, then continues', async () => {
    const me = makeMe({
      roleList: ['hq_admin'],
      mfa_enrolled: true,
      mfa_required: true,
      mfa_state: 'verified',
      all_centers: true,
    });
    const s = server({
      'POST /api/v1/auth/sign-in': () =>
        jsonResponse({ status: 'mfa_enrolment_required', csrf_token: 'enrol-token' }),
      'POST /api/v1/auth/mfa/enrol': () =>
        jsonResponse({
          otpauth_url: 'otpauth://totp/BKL:hq?secret=JBSWY3DPEHPK3PXP',
          qr_svg:
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1 1"><rect width="1" height="1"/></svg>',
          secret: 'JBSWY3DPEHPK3PXP',
        }),
      'POST /api/v1/auth/mfa/enrol/confirm': () => {
        s.session.me = me;
        return jsonResponse({ status: 'ok', user: me });
      },
    });
    renderAt('/staff/sign-in');
    const user = await fillCredentials();
    expect(
      await screen.findByRole('heading', { name: 'Set up two-step sign-in' }),
    ).toBeInTheDocument();
    const qr = await screen.findByRole('img', {
      name: 'QR code to add your account to an authenticator app',
    });
    expect(qr.getAttribute('src')).toMatch(/^data:image\/svg\+xml/);
    expect(screen.getByText('JBSW Y3DP EHPK 3PXP')).toBeInTheDocument();
    await user.type(screen.getByRole('textbox', { name: /6-digit code/ }), '654321');
    await user.click(screen.getByRole('button', { name: 'Finish setup' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Today' })).toBeInTheDocument();
    expect(s.calls.filter((c) => c.url === '/api/v1/auth/mfa/enrol')).toHaveLength(1);
    expect(s.calls.find((c) => c.url === '/api/v1/auth/mfa/enrol/confirm')?.body).toEqual({
      code: '654321',
    });
  });

  it('requires a password change before continuing (FR-076)', async () => {
    const pending = makeMe({ must_change_password: true });
    const done = makeMe();
    const s = server({
      'POST /api/v1/auth/sign-in': () => {
        s.session.me = pending;
        return jsonResponse({ status: 'ok', csrf_token: pending.csrf_token, user: pending });
      },
      'POST /api/v1/auth/password': () => {
        s.session.me = done;
        return new Response(null, { status: 204 });
      },
    });
    renderAt('/staff/sign-in');
    const user = await fillCredentials('rahima', 'temporary-password-1');
    expect(
      await screen.findByRole('heading', { name: 'Choose a new password' }),
    ).toBeInTheDocument();
    // Without MFA the minimum is 15 characters.
    expect(screen.getByText(/At least 15 characters/)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/^Current password/), 'temporary-password-1');
    await user.type(screen.getByLabelText(/^New password/), 'short');
    await user.type(screen.getByLabelText(/^Type the new password again/), 'different');
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByText('Use at least 15 characters.')).toBeInTheDocument();
    expect(screen.getByText('The two new passwords are not the same.')).toBeInTheDocument();

    await user.clear(screen.getByLabelText(/^New password/));
    await user.clear(screen.getByLabelText(/^Type the new password again/));
    await user.type(screen.getByLabelText(/^New password/), 'mango boat river morning');
    await user.type(
      screen.getByLabelText(/^Type the new password again/),
      'mango boat river morning',
    );
    await user.click(screen.getByRole('button', { name: 'Change password' }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Today' })).toBeInTheDocument();
    const change = s.calls.find((c) => c.url === '/api/v1/auth/password');
    expect(change?.body).toEqual({
      current_password: 'temporary-password-1',
      new_password: 'mango boat river morning',
    });
    expect(change?.headers.get('X-CSRF-Token')).toBe(pending.csrf_token);
  });

  it('switches language at sign-in and sets the lang attribute (FR-106, UX-027)', async () => {
    server();
    renderAt('/staff/sign-in');
    const user = userEvent.setup();
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');
    await user.click(screen.getByRole('button', { name: 'বাংলা' }));
    expect(await screen.findByRole('heading', { name: 'সাইন ইন' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('bn');
    expect(localStorage.getItem('bkl.locale')).toBe('bn');
  });

  it('shows the offline page when the server cannot be reached', async () => {
    const m = mockApi({
      'GET /api/v1/auth/me': () => {
        throw new TypeError('Failed to fetch');
      },
    });
    restore = m.restore;
    renderAt('/staff/today');
    expect(
      await screen.findByRole('heading', { name: 'No connection to the server' }),
    ).toBeInTheDocument();
    await waitFor(() => expect(m.calls.length).toBeGreaterThanOrEqual(1));
  });
});

describe('sign-in helpers', () => {
  it('normalises OTP input', () => {
    expect(normaliseOtp(' ১২৩ ৪৫৬ ')).toBe('123456');
  });
  it('groups the manual key', () => {
    expect(groupSecret('JBSWY3DPEHPK3PXP')).toBe('JBSW Y3DP EHPK 3PXP');
  });
  it('accepts only same-app staff paths after sign-in (no open redirect)', () => {
    expect(safeNextPath('/staff/today')).toBe('/staff/today');
    expect(safeNextPath('/staff')).toBe('/staff');
    expect(safeNextPath('https://evil.example')).toBeNull();
    expect(safeNextPath('//evil.example/staff/')).toBeNull();
    expect(safeNextPath('/station/')).toBeNull();
    expect(safeNextPath('/staff/sign-in')).toBeNull();
    expect(safeNextPath(null)).toBeNull();
  });
});
