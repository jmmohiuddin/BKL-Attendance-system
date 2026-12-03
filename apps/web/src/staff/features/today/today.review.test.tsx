import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FakeEventSource, jsonResponse } from '../../../test/helpers.tsx';
import { dayInstant } from './model.ts';
import {
  activity,
  attention,
  C1,
  callsTo,
  D1,
  device,
  meFor,
  present,
  queryOf,
  renderAt,
  session,
  setupHarness,
  signIn,
  teardownHarness,
  today,
} from './testing.tsx';

/**
 * Review fixes of the Today screen (WP-D4 independent review): honest unsent state for a station
 * that is not connected (UX-021), station storage and silence items routed to their fix (TC-RES-012,
 * FR-082), attendance-day rollover, the day label in the center's zone and close-the-day paging.
 */

beforeEach(setupHarness);
afterEach(teardownHarness);

const TODAY = `GET /api/v1/centers/${C1}/today`;

describe('Today review fixes (WP-D4)', () => {
  it('TC-UX-006 UX-021 FR-100 never says "All scans sent" for a station that is not connected', async () => {
    signIn(meFor(['center_staff']), {
      [TODAY]: () =>
        jsonResponse(
          today({
            status_strip: {
              station_state: 'not_connected',
              stations: [
                device({
                  connection: 'not_connected',
                  scanner_status: 'unknown',
                  queue_depth: 0,
                  last_scan_at: '2026-12-01T03:20:00.000Z',
                }),
              ],
              unsent_count: 0,
              present_count: 1,
              attention_count: 1,
              stations_freshness: 'stale',
            },
          }),
        ),
    });
    renderAt('/staff/today');
    const strip = await screen.findByRole('region', { name: 'Status' });
    expect(within(strip).queryByText('All scans sent')).toBeNull();
    const unsent = within(strip).getByTestId('tdy-unsent');
    expect(unsent).toHaveTextContent('Offline - scans are being saved on the station');
    // The last saved scan time is still shown (UX-021).
    expect(unsent).toHaveTextContent(/Last saved scan/);
  });

  it('TC-UX-006 UX-021 keeps the last known waiting count and says the station is saving offline', async () => {
    signIn(meFor(['center_staff']), {
      [TODAY]: () =>
        jsonResponse(
          today({
            status_strip: {
              station_state: 'not_connected',
              stations: [
                device({
                  connection: 'not_connected',
                  queue_depth: 4,
                  oldest_queued_at: '2026-12-01T03:10:00.000Z',
                }),
              ],
              unsent_count: 4,
              present_count: 1,
              attention_count: 1,
              stations_freshness: 'stale',
            },
          }),
        ),
    });
    renderAt('/staff/today');
    const unsent = await screen.findByTestId('tdy-unsent');
    expect(unsent).toHaveTextContent('Saved on station, waiting to send (4)');
    expect(unsent).toHaveTextContent('Offline - scans are being saved on the station');
  });

  it('TC-UX-006 a connected station with nothing waiting still says "All scans sent"', async () => {
    signIn(meFor(['center_staff']), { [TODAY]: () => jsonResponse(today()) });
    renderAt('/staff/today');
    const unsent = await screen.findByTestId('tdy-unsent');
    expect(unsent).toHaveTextContent('All scans sent');
    expect(unsent).not.toHaveTextContent('Offline');
  });

  it('TC-RES-012 FR-100 station storage problems are attention items routed to the station', async () => {
    const user = userEvent.setup();
    signIn(meFor(['center_staff']), {
      [TODAY]: () =>
        jsonResponse(
          today({
            status_strip: {
              station_state: 'attention',
              stations: [device()],
              unsent_count: 0,
              present_count: 1,
              attention_count: 2,
              stations_freshness: 'live',
            },
            needs_attention: {
              items: [
                attention({
                  item_key: `station_storage:${D1}`,
                  kind: 'station_storage',
                  fix: 'check_storage',
                  detail: {},
                }),
                attention({
                  item_key: 'storage_failed:x',
                  kind: 'storage_failed',
                  subject_id: '0190a000-0000-7000-8000-000000000a01',
                  fix: 'check_storage',
                  can_dismiss: true,
                  detail: {},
                }),
              ],
              count: 2,
              next_cursor: null,
            },
          }),
        ),
      [`GET /api/v1/devices/${D1}`]: () => jsonResponse(device()),
      [`GET /api/v1/devices/${D1}/status-log`]: () =>
        jsonResponse({ items: [], next_cursor: null }),
    });
    const router = renderAt('/staff/today');
    const zone = await screen.findByRole('region', { name: 'Needs attention' });
    expect(within(zone).getByText('Station storage at risk')).toBeInTheDocument();
    expect(within(zone).getByText('Station could not save scans')).toBeInTheDocument();
    // The station condition clears by itself (no Dismiss); the station event can be dismissed.
    expect(within(zone).getAllByRole('button', { name: 'Dismiss' })).toHaveLength(1);
    const fixes = within(zone).getAllByRole('button', { name: 'Check station storage' });
    expect(fixes).toHaveLength(2);
    await user.click(fixes[0]!);
    await waitFor(() => expect(router.state.location.pathname).toBe(`/staff/devices/${D1}`));
  });

  it('FR-082 TC-STF-006 a silence prompt asks for the test card and opens the station', async () => {
    const user = userEvent.setup();
    signIn(meFor(['center_staff']), {
      [TODAY]: () =>
        jsonResponse(
          today({
            needs_attention: {
              items: [
                attention({
                  item_key: `silence:${D1}`,
                  kind: 'silence',
                  fix: 'scan_test_card',
                  detail: {},
                }),
              ],
              count: 1,
              next_cursor: null,
            },
          }),
        ),
      [`GET /api/v1/devices/${D1}`]: () => jsonResponse(device()),
      [`GET /api/v1/devices/${D1}/status-log`]: () =>
        jsonResponse({ items: [], next_cursor: null }),
    });
    const router = renderAt('/staff/today');
    const zone = await screen.findByRole('region', { name: 'Needs attention' });
    expect(within(zone).getByText('No scans for a while')).toBeInTheDocument();
    expect(within(zone).getByText(/Station Front desk|Front desk/)).toBeInTheDocument();
    await user.click(within(zone).getByRole('button', { name: 'Scan the test card' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/staff/devices/${D1}`));
  });

  it('FR-039 a new attendance day drops older rows loaded with "Show older"', async () => {
    const user = userEvent.setup();
    const older = activity({
      activity_id: '0190a000-0000-7000-8000-000000000699',
      display_name: 'Older Visitor',
      short_display_name: 'Older',
      at: '2026-12-01T02:00:00.000Z',
    });
    const m = signIn(meFor(['center_staff']), {
      [TODAY]: [
        () => jsonResponse(today({ recent_activity: { items: [activity()], next_cursor: 'c1' } })),
        () =>
          jsonResponse(
            today({
              business_date: '2026-12-02',
              in_center_now: { count: 0, items: [] },
              recent_activity: { items: [], next_cursor: null },
            }),
          ),
      ],
      [`GET /api/v1/centers/${C1}/activity`]: () =>
        jsonResponse({
          center_id: C1,
          business_date: '2026-12-01',
          items: [older],
          next_cursor: null,
        }),
    });
    renderAt('/staff/today');
    const feed = await screen.findByRole('region', { name: 'Recent activity' });
    await user.click(within(feed).getByRole('button', { name: 'Show older' }));
    expect(await within(feed).findByText('Older Visitor')).toBeInTheDocument();
    expect(queryOf(callsTo(m.calls, 'GET', `/centers/${C1}/activity`)[0]!).get('cursor')).toBe(
      'c1',
    );
    await waitFor(() => expect(FakeEventSource.instances.length).toBeGreaterThan(0));
    act(() => FakeEventSource.latest().open());
    act(() => FakeEventSource.latest().emit('scan', { outcome: 'arrival' }, '11'));
    await waitFor(() => expect(within(feed).queryByText('Older Visitor')).toBeNull());
    expect(screen.getByText(/^Attendance day /)).toHaveTextContent('2');
  });

  it('the attendance day label is the center-local date, also east of UTC+12', () => {
    const fmt = (d: Date, tz: string) =>
      new Intl.DateTimeFormat('en-CA', { timeZone: tz, dateStyle: 'short' }).format(d);
    expect(fmt(dayInstant('2026-12-01', 'Asia/Dhaka'), 'Asia/Dhaka')).toBe('2026-12-01');
    expect(fmt(dayInstant('2026-12-01', 'Pacific/Kiritimati'), 'Pacific/Kiritimati')).toBe(
      '2026-12-01',
    );
    // The previous formula (noon UTC) lands on the next day there.
    expect(fmt(new Date('2026-12-01T12:00:00Z'), 'Pacific/Kiritimati')).toBe('2026-12-02');
  });
});

describe('Close the day review fixes (FR-055)', () => {
  it('TC-STF-005 FR-055 follows every page of visits to review so the remaining count is complete', async () => {
    const second = session({ session_id: '0190a000-0000-7000-8000-000000000509' });
    const m = signIn(meFor(['center_staff']), {
      [`GET /api/v1/centers/${C1}/present`]: () =>
        jsonResponse({
          center_id: C1,
          business_date: '2026-12-01',
          count: 1,
          items: [present()],
          updated_at: '2026-12-01T04:00:00.000Z',
        }),
      [`GET /api/v1/centers/${C1}/unresolved-visits`]: [
        () => jsonResponse({ items: [session()], next_cursor: 'p2' }),
        () => jsonResponse({ items: [second], next_cursor: null }),
      ],
      [`GET /api/v1/centers/${C1}/attention`]: () =>
        jsonResponse({
          center_id: C1,
          business_date: '2026-12-01',
          items: [],
          next_cursor: null,
          count: 0,
          counts: {},
        }),
    });
    renderAt('/staff/today/close-day');
    expect(await screen.findByText('3 still to resolve')).toBeInTheDocument();
    const pages = callsTo(m.calls, 'GET', `/centers/${C1}/unresolved-visits`);
    expect(pages).toHaveLength(2);
    expect(queryOf(pages[1]!).get('cursor')).toBe('p2');
  });
});
