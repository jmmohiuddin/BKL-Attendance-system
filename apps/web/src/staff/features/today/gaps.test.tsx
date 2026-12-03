import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REFRESH_MIN_MS } from '../../../app/layout/useUnsentCount.ts';
import { FakeEventSource, jsonResponse } from '../../../test/helpers.tsx';
import { fixAvailable, FIX_ACTION, FIX_PERMISSIONS } from './model.ts';
import {
  activity,
  attention,
  C1,
  callsTo,
  device,
  meFor,
  NOW,
  renderAt,
  S1,
  SES1,
  setupHarness,
  signIn,
  teardownHarness,
  today,
} from './testing.tsx';

beforeEach(setupHarness);
afterEach(teardownHarness);

/**
 * Staff-UI gap closure on the Today screen and the staff shell:
 *  - FR-040: a correction waiting for approval is a Needs-attention item whose fix opens the
 *    approval queue (approvers only);
 *  - UX-024 / TC-UX-007: assisted check-ins carry a "Helped by staff" mark in the feed;
 *  - TC-FR-005: corrected feed rows link to the visit and its correction history;
 *  - FR-100: the shell's offline banner says how many scans the stations still hold, as last known.
 */

const TODAY = `GET /api/v1/centers/${C1}/today`;
const CORR = '0190a000-0000-7000-8000-000000000701';

const pendingItem = () =>
  attention({
    item_key: `pending_approval:${CORR}`,
    kind: 'pending_approval',
    subject_id: CORR,
    device_id: null,
    session_id: SES1,
    student_id: S1,
    display_name: 'Ayesha Rahman',
    short_display_name: 'Ayesha',
    detail: { correction_type: 'void', approver_roles: ['center_lead'] },
    fix: 'review_approval',
    can_dismiss: false,
  });

describe('FR-040 pending approvals in Needs attention', () => {
  it('FR-040 FR-050 a lead sees the pending approval and the fix opens the approval queue', async () => {
    const user = userEvent.setup();
    signIn(meFor(['center_lead'], { mfa_state: 'verified' }), {
      [TODAY]: () =>
        jsonResponse(
          today({ needs_attention: { items: [pendingItem()], count: 1, next_cursor: null } }),
        ),
      'GET /api/v1/corrections': () => jsonResponse({ items: [], next_cursor: null }),
    });
    const router = renderAt('/staff/today');
    const zone = await screen.findByRole('region', { name: 'Needs attention' }, { timeout: 5000 });
    expect(await within(zone).findByText('Correction waiting for approval')).toBeInTheDocument();
    // Approve or reject the correction instead: never dismissed from here.
    expect(within(zone).queryByRole('button', { name: 'Dismiss' })).toBeNull();
    await user.click(within(zone).getByRole('button', { name: /Review approval/ }));
    await waitFor(() =>
      expect(router.state.location.pathname).toBe('/staff/corrections/approvals'),
    );
  });

  it('FR-040 RBAC center staff see the item but not the approval fix', async () => {
    signIn(meFor(['center_staff']), {
      [TODAY]: () =>
        jsonResponse(
          today({ needs_attention: { items: [pendingItem()], count: 1, next_cursor: null } }),
        ),
    });
    renderAt('/staff/today');
    const zone = await screen.findByRole('region', { name: 'Needs attention' }, { timeout: 5000 });
    expect(await within(zone).findByText('Correction waiting for approval')).toBeInTheDocument();
    expect(within(zone).queryByRole('button', { name: /Review approval/ })).toBeNull();
  });

  it('FR-040 the approval fix needs corrections.approve and is always available', () => {
    expect(FIX_ACTION.review_approval).toBe('approval');
    expect(FIX_PERMISSIONS.approval).toEqual(['corrections.approve']);
    expect(fixAvailable(pendingItem())).toBe(true);
  });
});

describe('UX-024 / TC-FR-005 activity feed marks', () => {
  it('TC-UX-007 UX-024 TC-FR-005 assisted rows are marked; corrected rows link to the visit', async () => {
    signIn(meFor(['center_staff']), {
      [TODAY]: () =>
        jsonResponse(
          today({
            recent_activity: {
              items: [
                activity({ activity_id: '0190a000-0000-7000-8000-000000000621', assisted: true }),
                activity({
                  activity_id: '0190a000-0000-7000-8000-000000000622',
                  source_mark: 'corrected',
                  correction_id: CORR,
                  display_name: 'Rafiq Islam',
                }),
              ],
              next_cursor: null,
            },
          }),
        ),
    });
    renderAt('/staff/today');
    const feed = await screen.findByRole('region', { name: 'Recent activity' }, { timeout: 5000 });
    expect(await within(feed).findByText('Helped by staff')).toBeInTheDocument();
    // Never shown as a failure: the row is an ordinary check-in.
    expect(within(feed).getAllByText('Scanned').length).toBeGreaterThan(0);
    const link = within(feed).getByRole('link', { name: /See the correction/ });
    expect(link).toHaveAttribute('href', `/staff/history/sessions/${SES1}`);
    expect(within(feed).getAllByRole('link')).toHaveLength(1);
  });
});

describe('FR-100 staff shell offline banner', () => {
  it('FR-100 TC-OFF-003 offline: the banner shows the last known unsent count with its time', async () => {
    const m = signIn(meFor(['center_staff']), {
      [TODAY]: () => jsonResponse(today()),
      [`GET /api/v1/centers/${C1}/stations`]: () =>
        jsonResponse({
          center_id: C1,
          server_time: NOW,
          items: [device({ queue_depth: 4 })],
          unsent_count: 4,
        }),
    });
    renderAt('/staff/today');
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Needs attention' }, { timeout: 5000 }),
    ).toBeVisible();
    await waitFor(() => expect(callsTo(m.calls, 'GET', `/centers/${C1}/stations`)).toHaveLength(1));
    // Live: no banner.
    expect(screen.queryByText(/Saved on station, waiting to send \(4\)/)).toBeNull();

    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    const banner = (await screen.findByText(/Saved on station, waiting to send \(4\)/)).closest(
      '.bkl-banner',
    );
    expect(banner).not.toBeNull();
    // The time of the last reading (server time, center zone: 10:00 in Asia/Dhaka).
    expect(within(banner as HTMLElement).getByText(/Updated at 10:00/)).toBeInTheDocument();
  });

  const stations = (n: number) => () =>
    jsonResponse({
      center_id: C1,
      server_time: NOW,
      items: [device({ queue_depth: n })],
      unsent_count: n,
    });

  it('FR-100 every staff screen shows the unsent count while live; nothing when the queue is empty', async () => {
    signIn(meFor(['center_staff']), { [`GET /api/v1/centers/${C1}/stations`]: stations(3) });
    renderAt('/staff/nope');
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    const es = await waitFor(() => FakeEventSource.latest());
    act(() => {
      es.open();
      es.emit('heartbeat', { at: new Date().toISOString() }, 'e1');
    });
    const banner = (await screen.findByText(/Saved on station, waiting to send \(3\)/)).closest(
      '.bkl-banner',
    );
    expect(banner).not.toBeNull();
    expect(within(banner as HTMLElement).getByText(/Updated at 10:00/)).toBeInTheDocument();
  });

  it('FR-100 an empty station queue shows no banner while live', async () => {
    const m = signIn(meFor(['center_staff']), {
      [`GET /api/v1/centers/${C1}/stations`]: stations(0),
    });
    renderAt('/staff/nope');
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    await waitFor(() => expect(callsTo(m.calls, 'GET', `/centers/${C1}/stations`)).toHaveLength(1));
    expect(screen.queryByText(/Saved on station, waiting to send/)).toBeNull();
  });

  it('FR-100 station reports inside the refresh window are not lost: one trailing re-read', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      let n = 2;
      const m = signIn(meFor(['center_staff']), {
        [`GET /api/v1/centers/${C1}/stations`]: () => stations(n)(),
      });
      renderAt('/staff/nope');
      await screen.findByText(/Saved on station, waiting to send \(2\)/, undefined, {
        timeout: 5000,
      });
      const es = FakeEventSource.latest();
      n = 0;
      act(() => {
        es.open();
        es.emit('station.status', { device_id: device().device_id }, 'e2');
        es.emit('station.status', { device_id: device().device_id }, 'e3');
      });
      // Inside the 10 s window: no immediate re-read, a single one at its end.
      expect(callsTo(m.calls, 'GET', `/centers/${C1}/stations`)).toHaveLength(1);
      await act(async () => {
        await vi.advanceTimersByTimeAsync(REFRESH_MIN_MS);
      });
      await waitFor(() =>
        expect(callsTo(m.calls, 'GET', `/centers/${C1}/stations`)).toHaveLength(2),
      );
      await waitFor(() =>
        expect(screen.queryByText(/Saved on station, waiting to send/)).toBeNull(),
      );
    } finally {
      vi.useRealTimers();
    }
  });
});
