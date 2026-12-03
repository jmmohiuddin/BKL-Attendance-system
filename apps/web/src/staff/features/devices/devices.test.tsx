import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { jsonResponse, problemResponse, Providers } from '../../../test/helpers.tsx';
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
import { sortDevices } from './DeviceListPage.tsx';
import { readinessLadder } from './labels.ts';
import { formatCountdown, PairingCodeDialog } from './PairingCodeDialog.tsx';

beforeEach(setupHarness);
afterEach(teardownHarness);

const LIST = 'GET /api/v1/devices';
const CODE = '1234-5678-9012';
const inMinutes = (n: number) => new Date(Date.now() + n * 60_000).toISOString();
const list = (...items: ReturnType<typeof device>[]) => jsonResponse({ items, next_cursor: null });
const emptyLog = () => jsonResponse({ items: [], next_cursor: null });

describe('Stations list (S-16, W21, FR-078..FR-083)', () => {
  it('TC-FR-010 TC-FR-011 FR-079 lists stations with connection and status in words; read-only roles see no actions', async () => {
    const m = signIn(meFor(['center_staff']), {
      [LIST]: () =>
        list(
          device(),
          device({
            device_id: D2,
            label: 'Back room',
            connection: 'not_connected',
            last_seen_at: '2026-12-01T02:00:00.000Z',
          }),
          device({
            device_id: '0190a000-0000-7000-8000-000000000d03',
            label: 'Spare',
            status: 'pending',
            connection: 'never_seen',
            pairing_pending: true,
            pairing_expires_at: inMinutes(10),
            last_seen_at: null,
            scanner_status: 'unknown',
          }),
        ),
    });
    renderAt('/staff/devices');
    const grid = await screen.findByRole('region', { name: /Dhanmondi \(DHK-01\)/ });
    expect(within(grid).getByText('Front desk')).toBeInTheDocument();
    expect(within(grid).getAllByText('Connected').length).toBeGreaterThan(0);
    expect(within(grid).getAllByText('Not connected').length).toBeGreaterThan(0);
    expect(within(grid).getAllByText('Waiting for pairing').length).toBeGreaterThan(0);
    expect(queryOf(callsTo(m.calls, 'GET', '/devices')[0]!).get('center_id')).toBe(C1);
    // devices.read only: no enrolment, no test card management.
    expect(screen.queryByRole('button', { name: 'Add station' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Test card' })).toBeNull();
    expect(callsTo(m.calls, 'GET', `/centers/${C1}/test-card`)).toHaveLength(0);
  });

  it('TC-FR-009 FR-078 enrols a station and shows the pairing code once with copy and a countdown', async () => {
    const user = userEvent.setup();
    const pending = device({
      device_id: D2,
      label: 'Back room',
      status: 'pending',
      connection: 'never_seen',
      pairing_pending: true,
      pairing_expires_at: inMinutes(10),
    });
    const m = signIn(meFor(['center_lead']), {
      [LIST]: [() => list(device()), () => list(device(), pending)],
      [`GET /api/v1/centers/${C1}/test-card`]: () => problemResponse('not-found', 404),
      'POST /api/v1/devices/enrolment': () =>
        jsonResponse(
          { device: pending, pairing_code: CODE, pairing_expires_at: inMinutes(10) },
          201,
        ),
    });
    renderAt('/staff/devices');
    await user.click(await screen.findByRole('button', { name: 'Add station' }));
    const panel = await screen.findByRole('dialog', { name: 'Add a station' });
    await user.click(within(panel).getByRole('button', { name: 'Create pairing code' }));
    expect(await within(panel).findByText(/Enter a name/i)).toBeInTheDocument();
    expect(callsTo(m.calls, 'POST', '/devices/enrolment')).toHaveLength(0);
    await user.type(within(panel).getByRole('textbox', { name: /^Station name/ }), 'Back room');
    await user.click(within(panel).getByRole('button', { name: 'Create pairing code' }));
    const dialog = await screen.findByRole('dialog', { name: 'Pairing code for Back room' });
    expect(callsTo(m.calls, 'POST', '/devices/enrolment')[0]!.body).toEqual({
      center_id: C1,
      label: 'Back room',
      mode: 'keyboard_wedge',
    });
    expect(within(dialog).getByTestId('pairing-code')).toHaveTextContent(CODE);
    expect(within(dialog).getByText(/shown only once/)).toBeInTheDocument();
    expect(within(dialog).getByText(/^Valid for \d+:\d\d more$/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Copy code' })).toBeInTheDocument();
    // The list refreshed with the pending station.
    await waitFor(() => expect(callsTo(m.calls, 'GET', '/devices').length).toBeGreaterThan(1));
    await user.click(within(dialog).getByRole('button', { name: 'I have entered the code' }));
    await waitFor(() => expect(screen.queryByTestId('pairing-code')).toBeNull());
    // Never shown again: the code is not kept anywhere on the page.
    expect(document.body.textContent).not.toContain(CODE);
    expect(JSON.stringify({ ...localStorage })).not.toContain(CODE);
  });

  it('TC-STF-006 HW-016 keyboard mode never claims "Scanner connected"; Web Serial does', async () => {
    signIn(meFor(['center_staff']), {
      [LIST]: () =>
        list(
          device({ scanner_status: 'receiving' }),
          device({
            device_id: D2,
            label: 'Serial desk',
            mode: 'web_serial',
            scanner_mode: 'web_serial',
            scanner_status: 'connected',
          }),
        ),
    });
    renderAt('/staff/devices');
    const grid = await screen.findByRole('region', { name: /Dhanmondi/ });
    const cards = within(grid).getAllByRole('article');
    const keyboard = cards.find((c) => within(c).queryByText('Front desk'))!;
    const serial = cards.find((c) => within(c).queryByText('Serial desk'))!;
    expect(within(keyboard).queryByText('Scanner connected')).toBeNull();
    expect(within(keyboard).getAllByText('Scan input ready').length).toBeGreaterThan(0);
    expect(within(serial).getAllByText('Scanner connected').length).toBeGreaterThan(0);
  });

  it('FR-081 issues a new test card after confirmation and reveals it for printing', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['center_lead']), {
      [LIST]: () => list(device()),
      [`GET /api/v1/centers/${C1}/test-card`]: () => problemResponse('not-found', 404),
      [`POST /api/v1/centers/${C1}/test-card`]: () =>
        jsonResponse(
          {
            center_id: C1,
            value: 'BKL-TEST-7F3K9Q',
            value_masked: '•••K9Q',
            created_at: '2026-12-01T04:00:00.000Z',
          },
          201,
        ),
    });
    renderAt('/staff/devices');
    expect(await screen.findByText(/No test card has been issued/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Issue new test card' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Issue a new test card?' });
    expect(callsTo(m.calls, 'POST', `/centers/${C1}/test-card`)).toHaveLength(0);
    await user.click(within(confirm).getByRole('button', { name: 'Issue card' }));
    expect(await screen.findByText('BKL-TEST-7F3K9Q')).toBeInTheDocument();
    expect(screen.getByText(/Current card •••K9Q/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Hide code' }));
    expect(screen.queryByText('BKL-TEST-7F3K9Q')).toBeNull();
  });
});

describe('Station detail (W21, FR-078, FR-083)', () => {
  const GET1 = `GET /api/v1/devices/${D1}`;
  const LOG1 = `GET /api/v1/devices/${D1}/status-log`;

  it('FR-053 a rename that meets a newer version reloads the station and says so', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['center_lead']), {
      [GET1]: [() => jsonResponse(device()), () => jsonResponse(device({ version: 3 }))],
      [LOG1]: emptyLog,
      [`PATCH /api/v1/devices/${D1}`]: () =>
        problemResponse('conflict', 409, { code: 'version_mismatch' }),
    });
    renderAt(`/staff/devices/${D1}`);
    await user.click(await screen.findByRole('button', { name: 'Rename or change scanner' }));
    const panel = await screen.findByRole('dialog', { name: 'Change station' });
    await user.click(within(panel).getByRole('button', { name: 'Save' }));
    expect(await within(panel).findByText('Nothing was changed.')).toBeInTheDocument();
    const name = within(panel).getByRole('textbox', { name: /^Station name/ });
    await user.clear(name);
    await user.type(name, 'Entrance');
    await user.click(within(panel).getByRole('button', { name: 'Save' }));
    expect(await within(panel).findByText(/Someone else changed this station/)).toBeInTheDocument();
    expect(callsTo(m.calls, 'PATCH', `/devices/${D1}`)[0]!.body).toEqual({
      version: 2,
      label: 'Entrance',
    });
    await waitFor(() => expect(callsTo(m.calls, 'GET', `/devices/${D1}`)).toHaveLength(2));
  });

  it('FR-078 SEC revoking needs a reason (and a note for Other) and removes the actions', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['center_lead']), {
      [GET1]: () => jsonResponse(device()),
      [LOG1]: emptyLog,
      [`POST /api/v1/devices/${D1}/revocation`]: () =>
        jsonResponse(
          device({
            status: 'revoked',
            revoked_at: '2026-12-01T04:00:00.000Z',
            revoke_reason: 'other',
            version: 3,
          }),
        ),
    });
    renderAt(`/staff/devices/${D1}`);
    await user.click(await screen.findByRole('button', { name: 'Revoke' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Revoke Front desk?' });
    await user.click(within(dialog).getByRole('button', { name: 'Revoke station' }));
    expect(await within(dialog).findByText('Choose a reason.')).toBeInTheDocument();
    await user.selectOptions(within(dialog).getByRole('combobox', { name: /^Reason/ }), 'other');
    await user.click(within(dialog).getByRole('button', { name: 'Revoke station' }));
    expect(
      await within(dialog).findByText('Write a note of 3 to 160 characters.'),
    ).toBeInTheDocument();
    expect(callsTo(m.calls, 'POST', `/devices/${D1}/revocation`)).toHaveLength(0);
    await user.type(within(dialog).getByRole('textbox', { name: /^Note/ }), 'Moved to storage');
    await user.click(within(dialog).getByRole('button', { name: 'Revoke station' }));
    await waitFor(() =>
      expect(callsTo(m.calls, 'POST', `/devices/${D1}/revocation`)).toHaveLength(1),
    );
    expect(callsTo(m.calls, 'POST', `/devices/${D1}/revocation`)[0]!.body).toEqual({
      version: 2,
      reason: 'other',
      note: 'Moved to storage',
    });
    expect((await screen.findAllByText('Station revoked')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Revoked').length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: 'Revoke' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'New pairing code' })).toBeNull();
  });

  it('FR-078 replacing a station shows the new pairing code and opens the new station', async () => {
    const user = userEvent.setup();
    const replacement = device({
      device_id: D2,
      label: 'Front desk',
      status: 'pending',
      connection: 'never_seen',
      pairing_pending: true,
      pairing_expires_at: inMinutes(10),
    });
    const m = signIn(meFor(['center_lead']), {
      [GET1]: () => jsonResponse(device()),
      [LOG1]: emptyLog,
      [`GET /api/v1/devices/${D2}`]: () => jsonResponse(replacement),
      [`GET /api/v1/devices/${D2}/status-log`]: emptyLog,
      [`POST /api/v1/devices/${D1}/replacement`]: () =>
        jsonResponse(
          {
            revoked: device({ status: 'revoked', replaced_by: D2, version: 3 }),
            replacement,
            pairing_code: CODE,
            pairing_expires_at: inMinutes(10),
          },
          201,
        ),
    });
    const router = renderAt(`/staff/devices/${D1}`);
    await user.click(await screen.findByRole('button', { name: 'Replace station' }));
    const panel = await screen.findByRole('dialog', { name: 'Replace Front desk' });
    await user.click(within(panel).getByRole('button', { name: 'Replace and create code' }));
    expect(await screen.findByTestId('pairing-code')).toHaveTextContent(CODE);
    expect(callsTo(m.calls, 'POST', `/devices/${D1}/replacement`)[0]!.body).toEqual({ version: 2 });
    await waitFor(() => expect(router.state.location.pathname).toBe(`/staff/devices/${D2}`));
  });

  it('FR-083 a new pairing code for an active station is confirmed first', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['technical_admin']), {
      [GET1]: () => jsonResponse(device()),
      [LOG1]: emptyLog,
      [`POST /api/v1/devices/${D1}/pairing-code`]: () =>
        jsonResponse({
          device: device({ pairing_pending: true, pairing_expires_at: inMinutes(10), version: 3 }),
          pairing_code: CODE,
          pairing_expires_at: inMinutes(10),
        }),
    });
    renderAt(`/staff/devices/${D1}`);
    await user.click(await screen.findByRole('button', { name: 'New pairing code' }));
    // Technical Administrator: no devices.manage -> no rename.
    expect(screen.queryByRole('button', { name: 'Rename or change scanner' })).toBeNull();
    const confirm = await screen.findByRole('alertdialog', { name: 'Create a new pairing code?' });
    await user.click(within(confirm).getByRole('button', { name: 'Create code' }));
    expect(await screen.findByTestId('pairing-code')).toHaveTextContent(CODE);
    expect(callsTo(m.calls, 'POST', `/devices/${D1}/pairing-code`)[0]!.body).toEqual({
      version: 2,
    });
  });

  it('FR-079 shows the status history and filters it by event', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['center_staff']), {
      [GET1]: () => jsonResponse(device()),
      [LOG1]: () =>
        jsonResponse({
          items: [
            {
              id: 2,
              device_id: D1,
              event: 'readiness_changed',
              readiness: 'not_ready',
              queue_depth: 4,
              persistence_granted: true,
              clock_offset_s: 2,
              app_version: '1.0.0',
              detail: null,
              at: '2026-12-01T03:50:00.000Z',
            },
          ],
          next_cursor: null,
        }),
    });
    renderAt(`/staff/devices/${D1}`);
    const table = await screen.findByRole('table', { name: 'Status history' });
    expect(await within(table).findByText('Readiness changed')).toBeInTheDocument();
    expect(within(table).getByText(/Readiness: Scan input not ready/)).toBeInTheDocument();
    expect(within(table).getByText(/Waiting: 4/)).toBeInTheDocument();
    await user.selectOptions(screen.getByRole('combobox', { name: 'Event' }), 'self_test');
    await waitFor(() =>
      expect(
        callsTo(m.calls, 'GET', `/devices/${D1}/status-log`).some(
          (c) => queryOf(c).get('event') === 'self_test',
        ),
      ).toBe(true),
    );
    // devices.read only: no change actions.
    expect(screen.queryByRole('button', { name: 'Revoke' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Rename or change scanner' })).toBeNull();
  });

  it('center isolation: an unknown or out-of-scope station is simply "not found"', async () => {
    signIn(meFor(['center_staff']), {
      [GET1]: () => problemResponse('not-found', 404),
    });
    renderAt(`/staff/devices/${D1}`);
    expect(await screen.findByText('This station was not found.')).toBeInTheDocument();
  });
});

describe('Station rules', () => {
  it('TC-STF-006 the readiness ladder never says "connected" for keyboard mode', () => {
    const ladder = readinessLadder(device());
    expect(ladder.map((r) => r.key)).toEqual(['station', 'input', 'test']);
    expect(ladder.find((r) => r.key === 'input')!.labelKey).toBe('dev.ladder.input');
    expect(
      readinessLadder(device({ mode: 'web_serial', scanner_mode: 'web_serial' })).find(
        (r) => r.key === 'input',
      )!.labelKey,
    ).toBe('dev.ladder.input_serial');
    expect(readinessLadder(device({ connection: 'not_connected' }))[0]!.state).toBe('problem');
    expect(
      readinessLadder(
        device({ test_card_verified_at: '2026-12-01T03:00:00.000Z', scanner_status: 'verified' }),
      )[2]!.state,
    ).toBe('done');
  });

  it('sorts active, then pending, then revoked stations by name', () => {
    const sorted = sortDevices([
      device({ label: 'B', status: 'revoked' }),
      device({ label: 'Z' }),
      device({ label: 'A', status: 'pending' }),
      device({ label: 'C' }),
    ]);
    expect(sorted.map((d) => d.label)).toEqual(['C', 'Z', 'A', 'B']);
  });

  it('FR-078 the pairing countdown runs down and says when the code has expired', () => {
    expect(formatCountdown(600_000)).toBe('10:00');
    expect(formatCountdown(61_001)).toBe('1:02');
    expect(formatCountdown(-5)).toBe('0:00');
    let now = Date.parse('2026-12-01T04:00:00.000Z');
    const clock = () => now;
    render(
      <Providers>
        <PairingCodeDialog
          label="Front desk"
          code={CODE}
          expiresAt="2026-12-01T04:00:02.000Z"
          onClose={() => undefined}
          now={clock}
        />
      </Providers>,
    );
    // The countdown is readable by assistive technology (it is not a live region, so it is not
    // announced every second); fixed: it used to be aria-hidden while valid.
    expect(screen.getByText('Valid for 0:02 more').closest('[aria-hidden="true"]')).toBeNull();
    expect(screen.getAllByRole('status').map((el) => el.textContent ?? '')).not.toContain(
      'This code has expired. Create a new one.',
    );
    now += 3000;
    return act(async () => {
      await new Promise((r) => setTimeout(r, 1100));
    }).then(() => {
      expect(
        screen.getAllByText('This code has expired. Create a new one.').length,
      ).toBeGreaterThan(0);
      expect(screen.queryByRole('button', { name: 'Copy code' })).toBeNull();
      // Announced once, through the status region; the visible copy is hidden from AT.
      const visible = screen
        .getAllByText('This code has expired. Create a new one.')
        .filter((el) => el.getAttribute('role') !== 'status');
      expect(visible.every((el) => el.closest('[aria-hidden="true"]') !== null)).toBe(true);
      expect(
        screen
          .getAllByRole('status')
          .some((el) => el.textContent === 'This code has expired. Create a new one.'),
      ).toBe(true);
    });
  });
});
