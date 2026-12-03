import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Me } from '@bkl/contracts';
import { setCsrfToken } from '../../shared/api/client.ts';
import { prefCenterKey } from '../../shared/storage/index.ts';
import { FakeEventSource, jsonResponse, makeMe, mockApi } from '../../test/helpers.tsx';
import { pickInitialCenter } from '../providers/CenterProvider.tsx';
import { routes } from '../router.tsx';
import { idleDecision, warningLeadSeconds } from './IdleTimeout.tsx';

const C1 = '0190a000-0000-7000-8000-000000000001';
const C2 = '0190a000-0000-7000-8000-000000000002';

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
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

function signedIn(me: Me) {
  const m = mockApi({
    'GET /api/v1/auth/me': () => jsonResponse(me),
    [`GET /api/v1/centers/${C1}/present`]: () => jsonResponse({ items: [] }),
    [`GET /api/v1/centers/${C2}/present`]: () => jsonResponse({ items: [] }),
    'POST /api/v1/auth/sign-out': () => new Response(null, { status: 204 }),
  });
  restore = m.restore;
  return m;
}

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

function navLinks(): string[] {
  const nav = screen.getByRole('navigation', { name: 'Main navigation' });
  return within(nav)
    .getAllByRole('link')
    .map((a) => a.textContent ?? '');
}

describe('staff shell navigation (DOC-008 §5, FR-072)', () => {
  it('shows center staff only the pages their role allows and lands on Today', async () => {
    signedIn(makeMe({ roleList: ['center_staff'] }));
    const router = renderAt('/staff');
    expect(await screen.findByRole('heading', { level: 1, name: 'Today' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/staff/today');
    const links = navLinks();
    expect(links).toContain('Today');
    expect(links).toContain('Students');
    expect(links).not.toContain('Users and roles');
    expect(links).not.toContain('Audit log');
    // Skip link, landmarks and the always-visible center scope (DOC-010 §19).
    expect(screen.getByRole('link', { name: 'Skip to main content' })).toHaveAttribute(
      'href',
      '#main',
    );
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByText('Dhanmondi (DHK-01)')).toBeInTheDocument();
  });

  it('gives HQ admin the administration pages', async () => {
    signedIn(makeMe({ roleList: ['hq_admin'], all_centers: true }));
    renderAt('/staff/users');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Users and roles' }),
    ).toBeInTheDocument();
    expect(navLinks()).toEqual(
      expect.arrayContaining(['Users and roles', 'Audit log', 'Centers and settings']),
    );
  });

  it('shows the access-denied page for a route the role cannot use (FR-072)', async () => {
    signedIn(makeMe({ roleList: ['center_staff'] }));
    renderAt('/staff/users');
    expect(
      await screen.findByRole('heading', { name: 'You do not have access to this page' }),
    ).toBeInTheDocument();
  });

  it('shows not found for an unknown staff address', async () => {
    signedIn(makeMe());
    renderAt('/staff/nope');
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });

  it('signs out and returns to sign-in with an explanation', async () => {
    const m = signedIn(makeMe());
    const router = renderAt('/staff/today');
    const user = userEvent.setup();
    await screen.findByRole('heading', { level: 1, name: 'Today' });
    await user.click(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(router.state.location.pathname).toBe('/staff/sign-in'));
    const out = m.calls.find((c) => c.url === '/api/v1/auth/sign-out');
    expect(out?.headers.get('X-CSRF-Token')).toBe('csrf-abc');
  });

  it('opens the live stream for the selected center and shows freshness', async () => {
    signedIn(makeMe());
    renderAt('/staff/today');
    await screen.findByRole('heading', { level: 1, name: 'Today' });
    await waitFor(() => expect(FakeEventSource.instances.length).toBeGreaterThan(0));
    const es = FakeEventSource.instances.at(-1);
    expect(es?.url).toContain(`/api/v1/centers/${C1}/stream`);
    act(() => {
      es?.open();
      es?.emit('heartbeat', { at: new Date().toISOString() }, 'e1');
    });
    expect(await screen.findByText('Live')).toBeInTheDocument();
  });
});

describe('center switcher (FR-070)', () => {
  const twoCenters = () =>
    makeMe({
      roleList: ['center_staff', 'center_staff'],
      centers: [
        { center_id: C1, center_code: 'DHK-01', name: 'Dhanmondi', time_zone: 'Asia/Dhaka' },
        { center_id: C2, center_code: 'CTG-02', name: 'Chattogram', time_zone: 'Asia/Dhaka' },
      ],
    });

  it('lets a multi-center user switch and remembers the choice', async () => {
    const me = twoCenters();
    signedIn(me);
    renderAt('/staff/today');
    const user = userEvent.setup();
    const select = await screen.findByRole('combobox', { name: /Center/ });
    expect(select).toHaveValue(C1);
    await user.selectOptions(select, C2);
    expect(select).toHaveValue(C2);
    expect(localStorage.getItem(prefCenterKey(me.user_id))).toBe(C2);
    await waitFor(() =>
      expect(FakeEventSource.instances.some((e) => e.url.includes(C2) && !e.closed)).toBe(true),
    );
  });

  it('restores the remembered center and ignores a stale one', () => {
    const me = twoCenters();
    expect(pickInitialCenter(me.centers, C2)?.center_id).toBe(C2);
    expect(pickInitialCenter(me.centers, 'gone')?.center_id).toBe(C1);
    expect(pickInitialCenter([], C2)).toBeNull();
  });
});

describe('idle timeout (FR-074)', () => {
  it('warns 60 s before a 15 minute limit and expires at the limit', () => {
    expect(warningLeadSeconds(900)).toBe(60);
    expect(warningLeadSeconds(30)).toBe(10);
    const start = 1_000_000;
    expect(idleDecision(start + 839_000, start, 900)).toBe('active');
    expect(idleDecision(start + 840_000, start, 900)).toBe('warn');
    expect(idleDecision(start + 900_000, start, 900)).toBe('expire');
  });

  it('shows the warning dialog and signs out when the user stays idle', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const m = signedIn(makeMe({ idle_timeout_s: 30 }));
    const router = renderAt('/staff/today');
    await screen.findByRole('heading', { level: 1, name: 'Today' });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(21_000);
    });
    const dialog = await screen.findByRole('alertdialog', { name: 'Are you still there?' });
    expect(within(dialog).getByRole('button', { name: 'Stay signed in' })).toHaveFocus();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    await waitFor(() => expect(router.state.location.pathname).toBe('/staff/sign-in'));
    expect(m.calls.some((c) => c.url === '/api/v1/auth/sign-out')).toBe(true);
  });
});
