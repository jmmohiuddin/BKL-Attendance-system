import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { FakeEventSource, jsonResponse, problemResponse } from '../../../test/helpers.tsx';
import {
  C1,
  callsTo,
  D1,
  D2,
  device,
  meFor,
  queryOf,
  renderAt,
  setupHarness,
  signIn,
  teardownHarness,
} from '../today/testing.tsx';
import { honestScannerStatus, readinessLadder, stationStatusKey } from './labels.ts';

/**
 * Review fixes of the Stations screens (WP-D8 devices, independent review): the keyboard-mode
 * honesty rule is enforced on screen too (FR-080, TC-STF-006), and a late response for another
 * center or another station never replaces what is on screen (center isolation).
 */

beforeEach(setupHarness);
afterEach(teardownHarness);

const C2 = '0190a000-0000-7000-8000-000000000002';
const CENTERS = [
  { center_id: C1, center_code: 'DHK-01', name: 'Dhanmondi', time_zone: 'Asia/Dhaka' },
  { center_id: C2, center_code: 'GUL-01', name: 'Gulshan', time_zone: 'Asia/Dhaka' },
];
const list = (...items: ReturnType<typeof device>[]) => jsonResponse({ items, next_cursor: null });
const emptyLog = () => jsonResponse({ items: [], next_cursor: null });

function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

describe('Station honesty (FR-080, TC-STF-006)', () => {
  it('TC-STF-006 FR-080 a keyboard station is never shown as "Scanner connected", even if reported so', () => {
    const kb = device({ scanner_status: 'connected' });
    expect(honestScannerStatus(kb)).toBe('receiving');
    expect(stationStatusKey(kb)).toBe('dev.scanner.receiving');
    expect(honestScannerStatus(device({ scanner_status: 'disconnected' }))).toBe('unknown');
    const serial = device({ mode: 'web_serial', scanner_mode: 'web_serial' });
    expect(honestScannerStatus({ ...serial, scanner_status: 'connected' })).toBe('connected');
    expect(honestScannerStatus({ ...serial, scanner_status: 'disconnected' })).toBe('disconnected');
    expect(readinessLadder(kb)[1]).toMatchObject({ labelKey: 'dev.ladder.input', state: 'done' });
  });

  it('TC-STF-006 FR-080 the station card says "Scan input ready" for such a report', async () => {
    signIn(meFor(['center_staff']), {
      'GET /api/v1/devices': () => list(device({ scanner_status: 'connected' })),
    });
    renderAt('/staff/devices');
    const card = await screen.findByRole('article');
    expect(within(card).queryByText('Scanner connected')).toBeNull();
    expect(within(card).getAllByText('Scan input ready').length).toBeGreaterThan(0);
  });
});

describe('Center isolation on screen (late responses)', () => {
  it("a refresh of the previous center that answers late never replaces the selected center's stations", async () => {
    const user = userEvent.setup();
    const late = deferred<Response>();
    let c1Calls = 0;
    const m = signIn(meFor(['hq_admin'], { centers: CENTERS }), {
      'GET /api/v1/devices': (req) => {
        const center = queryOf(req).get('center_id');
        if (center === C2) {
          return list(device({ device_id: D2, center_id: C2, label: 'Gulshan desk' }));
        }
        c1Calls += 1;
        return c1Calls === 1 ? list(device()) : late.promise;
      },
      [`GET /api/v1/centers/${C1}/test-card`]: () => problemResponse('not-found', 404),
      [`GET /api/v1/centers/${C2}/test-card`]: () => problemResponse('not-found', 404),
      [`GET /api/v1/centers/${C1}/today`]: () => problemResponse('not-found', 404),
      [`GET /api/v1/centers/${C2}/today`]: () => problemResponse('not-found', 404),
    });
    renderAt('/staff/devices');
    expect(await screen.findByText('Front desk')).toBeInTheDocument();
    // A refresh of Dhanmondi is still on its way when the user switches to Gulshan.
    await user.click(screen.getByRole('button', { name: 'Refresh' }));
    await waitFor(() => expect(c1Calls).toBe(2));
    await user.selectOptions(screen.getByRole('combobox', { name: /Center/ }), C2);
    expect(await screen.findByText('Gulshan desk')).toBeInTheDocument();
    await act(async () => {
      late.resolve(list(device({ label: 'Front desk' })));
      await late.promise;
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(screen.getByText('Gulshan desk')).toBeInTheDocument();
    expect(screen.queryByText('Front desk')).toBeNull();
    expect(
      callsTo(m.calls, 'GET', '/devices').some((c) => queryOf(c).get('center_id') === C2),
    ).toBe(true);
  });

  it("FR-078 a late reload of the replaced station does not land on its replacement's page", async () => {
    const user = userEvent.setup();
    const lateOld = deferred<Response>();
    let d1Gets = 0;
    const replacement = device({
      device_id: D2,
      label: 'Front desk 2',
      status: 'pending',
      connection: 'never_seen',
      pairing_pending: true,
      pairing_expires_at: new Date(Date.now() + 600_000).toISOString(),
    });
    signIn(meFor(['center_lead']), {
      [`GET /api/v1/devices/${D1}`]: () => {
        d1Gets += 1;
        return d1Gets === 1 ? jsonResponse(device()) : lateOld.promise;
      },
      [`GET /api/v1/devices/${D1}/status-log`]: emptyLog,
      [`GET /api/v1/devices/${D2}`]: () => jsonResponse(replacement),
      [`GET /api/v1/devices/${D2}/status-log`]: emptyLog,
      [`GET /api/v1/centers/${C1}/today`]: () => problemResponse('not-found', 404),
      [`POST /api/v1/devices/${D1}/replacement`]: () =>
        jsonResponse(
          {
            revoked: device({ status: 'revoked', replaced_by: D2, version: 3 }),
            replacement,
            pairing_code: '1234-5678-9012',
            pairing_expires_at: replacement.pairing_expires_at,
          },
          201,
        ),
    });
    const router = renderAt(`/staff/devices/${D1}`);
    await screen.findByRole('button', { name: 'Replace station' });
    // A live status event for the old station starts a reload that answers late.
    await waitFor(() => expect(FakeEventSource.instances.length).toBeGreaterThan(0));
    act(() => FakeEventSource.latest().open());
    act(() =>
      FakeEventSource.latest().emit('station.status', { device_id: D1, change: 'revoked' }, '12'),
    );
    await waitFor(() => expect(d1Gets).toBe(2));
    await user.click(screen.getByRole('button', { name: 'Replace station' }));
    const panel = await screen.findByRole('dialog', { name: 'Replace Front desk' });
    await user.click(within(panel).getByRole('button', { name: 'Replace and create code' }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/staff/devices/${D2}`));
    expect(await screen.findByRole('heading', { level: 1, name: 'Front desk 2' })).toBeVisible();
    await act(async () => {
      lateOld.resolve(jsonResponse(device({ status: 'revoked', version: 3 })));
      await lateOld.promise;
      await new Promise((r) => setTimeout(r, 20));
    });
    expect(screen.getByRole('heading', { level: 1, name: 'Front desk 2' })).toBeVisible();
  });
});
