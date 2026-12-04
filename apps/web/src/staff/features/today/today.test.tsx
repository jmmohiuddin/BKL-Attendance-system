import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '@bkl/contracts';
import { FakeEventSource, jsonResponse, problemResponse } from '../../../test/helpers.tsx';
import { allowedResolutions } from './ResolvePanel.tsx';
import { stripStateOf } from './StationsStatusOnly.tsx';
import { filterPresent, fixAvailable, newActivity } from './model.ts';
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
  S1,
  SES1,
  SES2,
  session,
  setupHarness,
  signIn,
  teardownHarness,
  today,
} from './testing.tsx';

beforeEach(setupHarness);
afterEach(teardownHarness);

const TODAY = `GET /api/v1/centers/${C1}/today`;

describe('Today screen (S-02, W10, FR-036..FR-040)', () => {
  it('TC-STF-001 FR-036 shows the four zones in fixed order with the status strip first', async () => {
    signIn(meFor(['center_staff']), { [TODAY]: () => jsonResponse(today()) });
    renderAt('/staff/today');
    // First render of the lazily loaded Today route can exceed the 1 s default under full-suite load.
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Needs attention' }, { timeout: 5000 }),
    ).toBeVisible();
    const names = within(screen.getByRole('main'))
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent);
    expect(names).toEqual(['Status', 'Needs attention', 'In the center now', 'Recent activity']);
    // Status strip: station state in words (not colour only), present count.
    expect(screen.getByText('Station working')).toBeInTheDocument();
    expect(screen.getAllByText('1 in the center').length).toBeGreaterThan(0);
    expect(screen.getByText('All scans sent')).toBeInTheDocument();
    expect(screen.getByText('Nothing needs attention.')).toBeInTheDocument();
    // Close-the-day entry point for a role with attendance.day_close.
    expect(screen.getByRole('button', { name: 'Close the day' })).toBeInTheDocument();
  });

  it('TC-UX-006 TC-RES-007 TC-OFF-003 FR-100 shows unsent scans in the strip and as an attention item with a fix route', async () => {
    const user = userEvent.setup();
    signIn(meFor(['center_staff']), {
      [TODAY]: () =>
        jsonResponse(
          today({
            status_strip: {
              station_state: 'attention',
              stations: [device({ queue_depth: 3, oldest_queued_at: '2026-12-01T03:40:00.000Z' })],
              unsent_count: 3,
              present_count: 1,
              attention_count: 1,
              stations_freshness: 'live',
            },
            needs_attention: { items: [attention()], count: 1, next_cursor: null },
          }),
        ),
      [`GET /api/v1/devices/${D1}`]: () => jsonResponse(device()),
      [`GET /api/v1/devices/${D1}/status-log`]: () =>
        jsonResponse({ items: [], next_cursor: null }),
    });
    const router = renderAt('/staff/today');
    expect(await screen.findByText('Saved on station, waiting to send (3)')).toBeInTheDocument();
    expect(screen.getByText('Station needs attention')).toBeInTheDocument();
    const zone = screen.getByRole('region', { name: 'Needs attention' });
    expect(within(zone).getByText('Scans waiting to send')).toBeInTheDocument();
    expect(within(zone).getByText(/3 scans waiting to send/)).toBeInTheDocument();
    // Station conditions clear by themselves: no Dismiss.
    expect(within(zone).queryByRole('button', { name: 'Dismiss' })).toBeNull();
    await user.click(within(zone).getByRole('button', { name: /Check waiting scans/ }));
    await waitFor(() => expect(router.state.location.pathname).toBe(`/staff/devices/${D1}`));
  });

  it('TC-ARR-002 TC-UX-002 FR-039 refreshes on a live scan event, announces it politely and never opens a dialog', async () => {
    const second = activity({
      activity_id: '0190a000-0000-7000-8000-000000000602',
      display_name: 'Bilal Hossain',
      short_display_name: 'Bilal',
      at: '2026-12-01T04:00:00.000Z',
      student_id: '0190a000-0000-7000-8000-000000000102',
    });
    const m = signIn(meFor(['center_staff']), {
      [TODAY]: [
        () => jsonResponse(today()),
        () =>
          jsonResponse(
            today({
              in_center_now: {
                count: 2,
                items: [
                  present(),
                  present({
                    session_id: '0190a000-0000-7000-8000-000000000503',
                    student_id: '0190a000-0000-7000-8000-000000000102',
                    display_name: 'Bilal Hossain',
                    short_display_name: 'Bilal',
                    arrived_at: '2026-12-01T04:00:00.000Z',
                    so_far_min: 0,
                  }),
                ],
              },
              recent_activity: { items: [second, activity()], next_cursor: null },
            }),
          ),
      ],
    });
    renderAt('/staff/today');
    expect(await screen.findByRole('heading', { level: 2, name: 'Recent activity' })).toBeVisible();
    await waitFor(() => expect(FakeEventSource.instances.length).toBeGreaterThan(0));
    act(() => FakeEventSource.latest().open());
    act(() => FakeEventSource.latest().emit('scan', { outcome: 'arrival' }, '11'));
    const presentZone = screen.getByRole('region', { name: 'In the center now' });
    expect(await within(presentZone).findByText('Bilal Hossain')).toBeInTheDocument();
    const feed = screen.getByRole('region', { name: 'Recent activity' });
    expect(within(feed).getByText('Bilal Hossain')).toBeInTheDocument();
    const said = await screen.findByText(/^Bilal arrived at /);
    expect(said.closest('[aria-live="polite"]')).not.toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(callsTo(m.calls, 'GET', `/centers/${C1}/today`).length).toBe(2);
  });

  it('TC-FR-005 FR-039 marks the source of every feed row and shows voided rows and durations', async () => {
    const user = userEvent.setup();
    signIn(meFor(['center_staff']), {
      [TODAY]: () =>
        jsonResponse(
          today({
            recent_activity: {
              items: [
                activity({ activity_id: '0190a000-0000-7000-8000-000000000611' }),
                activity({
                  activity_id: '0190a000-0000-7000-8000-000000000612',
                  kind: 'departure',
                  source_mark: 'manual',
                  duration_min: 65,
                }),
                activity({
                  activity_id: '0190a000-0000-7000-8000-000000000613',
                  source_mark: 'corrected',
                  event_status: 'voided',
                }),
                activity({
                  activity_id: '0190a000-0000-7000-8000-000000000614',
                  source_mark: 'synced_late',
                }),
                activity({
                  activity_id: '0190a000-0000-7000-8000-000000000615',
                  kind: 'rejected',
                  outcome: 'unknown',
                  student_id: null,
                  display_name: null,
                  short_display_name: null,
                  value_masked: '•••789',
                  event_status: null,
                  session_id: null,
                }),
              ],
              next_cursor: null,
            },
          }),
        ),
    });
    renderAt('/staff/today');
    const feed = await screen.findByRole('region', { name: 'Recent activity' });
    expect(await within(feed).findByText('Added by staff')).toBeInTheDocument();
    expect(within(feed).getAllByText('Scanned').length).toBeGreaterThan(0);
    expect(within(feed).getByText('Corrected')).toBeInTheDocument();
    expect(within(feed).getByText('Sent late')).toBeInTheDocument();
    expect(within(feed).getByText('Voided')).toBeInTheDocument();
    expect(within(feed).getByText(/^Stayed /)).toBeInTheDocument();
    expect(within(feed).getByText(/•••789/)).toBeInTheDocument();
    expect(within(feed).getByText('Not accepted')).toBeInTheDocument();
    // Rejected scans can be hidden (staff only list, client-side filter).
    await user.click(
      within(feed).getByRole('checkbox', { name: 'Show scans that were not accepted' }),
    );
    expect(within(feed).queryByText('Not accepted')).toBeNull();
  });

  it('TC-STF-002 FR-038 greys the zones and says so when the data is offline', async () => {
    signIn(meFor(['center_staff']), { [TODAY]: () => jsonResponse(today()) });
    renderAt('/staff/today');
    expect(await screen.findByRole('heading', { level: 2, name: 'Needs attention' })).toBeVisible();
    expect(screen.queryByText(/may be out of date/)).toBeNull();
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(await screen.findByText(/may be out of date/)).toBeInTheDocument();
    const zones = screen.getByRole('region', { name: 'Needs attention' }).parentElement;
    expect(zones).toHaveClass('is-greyed');
    // The strip says it in words, not colour only.
    expect(screen.getAllByText(/Offline/).length).toBeGreaterThan(0);
  });

  it('TC-INT-004 API-010 falls back to polling /today when the live stream fails', async () => {
    const m = signIn(meFor(['center_staff']), { [TODAY]: () => jsonResponse(today()) });
    renderAt('/staff/today');
    expect(await screen.findByRole('heading', { level: 2, name: 'Needs attention' })).toBeVisible();
    await waitFor(() => expect(FakeEventSource.instances.length).toBeGreaterThan(0));
    const before = callsTo(m.calls, 'GET', `/centers/${C1}/today`).length;
    act(() => FakeEventSource.latest().fail());
    await waitFor(() =>
      expect(callsTo(m.calls, 'GET', `/centers/${C1}/today`).length).toBeGreaterThan(before),
    );
  });

  it('FR-037 BR-ATT-014 answers "is this student here?" and marks presence uncertain in words', async () => {
    const user = userEvent.setup();
    signIn(meFor(['center_staff']), {
      [TODAY]: () =>
        jsonResponse(
          today({
            in_center_now: {
              count: 2,
              items: [
                present({ presence_uncertain: true, flags: ['presence_uncertain'] }),
                present({
                  session_id: '0190a000-0000-7000-8000-000000000503',
                  student_id: '0190a000-0000-7000-8000-000000000102',
                  display_name: 'Bilal Hossain',
                  short_display_name: 'Bilal',
                }),
              ],
            },
          }),
        ),
    });
    renderAt('/staff/today');
    const zone = await screen.findByRole('region', { name: 'In the center now' });
    expect(await within(zone).findByText('Bilal Hossain')).toBeInTheDocument();
    expect(within(zone).getAllByText('Presence not certain').length).toBeGreaterThan(0);
    await user.type(within(zone).getByRole('searchbox', { name: /Is this student here/ }), 'ayes');
    expect(within(zone).queryByText('Bilal Hossain')).toBeNull();
    expect(within(zone).getByText('Ayesha Rahman')).toBeInTheDocument();
    expect(within(zone).getByText('1 of 2 shown')).toBeInTheDocument();
  });

  it('TC-STF-005 FR-056 "Add departure" opens the resolution panel beside the list and saves with the version', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['center_staff']), {
      [TODAY]: () => jsonResponse(today()),
      [`GET /api/v1/sessions/${SES1}`]: () =>
        jsonResponse(
          session({
            session_id: SES1,
            business_date: '2026-11-30',
            state: 'open',
            flags: [],
            version: 7,
          }),
        ),
      [`POST /api/v1/sessions/${SES1}/resolution`]: () =>
        jsonResponse(session({ session_id: SES1, state: 'closed', version: 8 })),
    });
    renderAt('/staff/today');
    await user.click(await screen.findByRole('button', { name: 'Add departure: Ayesha Rahman' }));
    const panel = await screen.findByRole('dialog', { name: 'Resolve visit: Ayesha Rahman' });
    // The list stays on the page behind the panel.
    expect(screen.getByRole('region', { name: 'In the center now', hidden: true })).toBeTruthy();
    expect(within(panel).getByRole('radio', { name: 'I know when the child left' })).toBeChecked();
    fireEvent.change(within(panel).getByLabelText(/^Departure time/), {
      target: { value: '18:30' },
    });
    await user.selectOptions(
      within(panel).getByRole('combobox', { name: /^Reason/ }),
      'missed_scan',
    );
    await user.click(within(panel).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(callsTo(m.calls, 'POST', `/sessions/${SES1}/resolution`)).toHaveLength(1),
    );
    const body = callsTo(m.calls, 'POST', `/sessions/${SES1}/resolution`)[0]!.body as Record<
      string,
      unknown
    >;
    expect(body).toMatchObject({
      resolution: 'departure_known',
      source: 'staff',
      reason_code: 'missed_scan',
      version: 7,
    });
    // 18:30 in Dhaka on the visit's attendance day.
    expect(Date.parse(body['departure_time'] as string)).toBe(Date.parse('2026-11-30T12:30:00Z'));
    expect(await screen.findByText('Visit updated')).toBeInTheDocument();
  });
});

describe('Close the day (FR-055, FR-056, W15)', () => {
  function closeDayHandlers(post: Array<() => Response>) {
    return {
      [`GET /api/v1/centers/${C1}/present`]: () =>
        jsonResponse({
          center_id: C1,
          business_date: '2026-12-01',
          count: 1,
          items: [present()],
          updated_at: '2026-12-01T04:00:00.000Z',
        }),
      [`GET /api/v1/centers/${C1}/unresolved-visits`]: () =>
        jsonResponse({ items: [session()], next_cursor: null }),
      [`GET /api/v1/centers/${C1}/attention`]: () =>
        jsonResponse({
          center_id: C1,
          business_date: '2026-12-01',
          items: [
            attention({
              item_key: 'unknown_code:x',
              kind: 'unknown_code',
              subject_id: '0190a000-0000-7000-8000-000000000901',
              device_id: D1,
              value_masked: '•••789',
              fix: 'review_scan',
              can_dismiss: true,
              detail: {},
            }),
          ],
          next_cursor: null,
          count: 1,
          counts: { unknown_code: 1 },
        }),
      [`GET /api/v1/sessions/${SES2}`]: () => jsonResponse(session()),
      [`POST /api/v1/sessions/${SES2}/resolution`]: post,
    };
  }

  it('TC-STF-005 FR-055 lists who is still here, visits to review and unknown codes', async () => {
    const m = signIn(meFor(['center_staff']), closeDayHandlers([() => jsonResponse(session())]));
    renderAt('/staff/today/close-day');
    expect(await screen.findByRole('heading', { level: 1, name: 'Close the day' })).toBeVisible();
    expect(await screen.findByText('2 still to resolve')).toBeInTheDocument();
    // One still in the center (open visit) and one older visit to review.
    expect(screen.getAllByRole('button', { name: 'Resolve: Ayesha Rahman' })).toHaveLength(2);
    expect(screen.getByText(/•••789/)).toBeInTheDocument();
    const att = callsTo(m.calls, 'GET', `/centers/${C1}/attention`)[0]!;
    expect(queryOf(att).get('kind')).toBe('unknown_code');
  });

  async function openReview(user: ReturnType<typeof userEvent.setup>) {
    const buttons = await screen.findAllByRole('button', { name: 'Resolve: Ayesha Rahman' });
    // The second table holds the visit to review (SES2).
    await user.click(buttons[buttons.length - 1]!);
    return screen.findByRole('dialog', { name: 'Resolve visit: Ayesha Rahman' });
  }

  it('TC-STF-005 FR-053 a version conflict reloads the visit and asks the user to check it again', async () => {
    const user = userEvent.setup();
    const m = signIn(
      meFor(['center_staff']),
      closeDayHandlers([
        () => problemResponse('conflict', 409, { code: 'version_mismatch' }),
        () => jsonResponse(session({ state: 'incomplete', departure_unknown: true, version: 5 })),
      ]),
    );
    renderAt('/staff/today/close-day');
    const panel = await openReview(user);
    // No time is guessed for an older visit.
    expect(within(panel).getByLabelText(/^Departure time/)).toHaveValue('');
    await user.click(
      within(panel).getByRole('radio', { name: 'Nobody knows when the child left' }),
    );
    await user.click(within(panel).getByRole('button', { name: 'Save' }));
    // Reason is required.
    expect(await within(panel).findByText('Choose a reason.')).toBeInTheDocument();
    expect(callsTo(m.calls, 'POST', `/sessions/${SES2}/resolution`)).toHaveLength(0);
    await user.selectOptions(within(panel).getByRole('combobox', { name: /^Reason/ }), 'other');
    await user.click(within(panel).getByRole('button', { name: 'Save' }));
    expect(
      await within(panel).findByText('Write a note of 10 to 200 characters.'),
    ).toBeInTheDocument();
    await user.type(within(panel).getByRole('textbox', { name: /^Note/ }), 'Parent called later');
    const sessionGets = callsTo(m.calls, 'GET', `/sessions/${SES2}`).length;
    await user.click(within(panel).getByRole('button', { name: 'Save' }));
    expect(await within(panel).findByText(/Someone else changed this visit/)).toBeInTheDocument();
    await waitFor(() =>
      expect(callsTo(m.calls, 'GET', `/sessions/${SES2}`).length).toBeGreaterThan(sessionGets),
    );
    expect(callsTo(m.calls, 'POST', `/sessions/${SES2}/resolution`)[0]!.body).toMatchObject({
      resolution: 'departure_unknown',
      reason_code: 'other',
      note: 'Parent called later',
      version: 4,
    });
  });

  it('TC-STF-005 FR-056 voiding asks for confirmation; approval-required is explained', async () => {
    const user = userEvent.setup();
    const m = signIn(
      meFor(['center_staff']),
      closeDayHandlers([() => problemResponse('conflict', 409, { code: 'approval_required' })]),
    );
    renderAt('/staff/today/close-day');
    const panel = await openReview(user);
    await user.click(
      within(panel).getByRole('radio', { name: 'This visit did not happen (void)' }),
    );
    await user.selectOptions(
      within(panel).getByRole('combobox', { name: /^Reason/ }),
      'staff_error',
    );
    await user.click(within(panel).getByRole('button', { name: 'Save' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Void this visit?' });
    expect(callsTo(m.calls, 'POST', `/sessions/${SES2}/resolution`)).toHaveLength(0);
    await user.click(within(confirm).getByRole('button', { name: 'Void visit' }));
    await waitFor(() =>
      expect(callsTo(m.calls, 'POST', `/sessions/${SES2}/resolution`)).toHaveLength(1),
    );
    expect(callsTo(m.calls, 'POST', `/sessions/${SES2}/resolution`)[0]!.body).toMatchObject({
      resolution: 'void',
      reason_code: 'staff_error',
      version: 4,
    });
    expect(
      await screen.findByText('This change needs approval. Propose it in Corrections.'),
    ).toBeInTheDocument();
  });

  it('TC-STF-005 FR-055 leave for review posts the decision with a reason; the child shows as in the review queue', async () => {
    const user = userEvent.setup();
    let left = false;
    const openVisit = (flags: Session['flags'], version: number) =>
      session({
        session_id: SES1,
        business_date: '2026-12-01',
        arrival: {
          event_id: '0190a000-0000-7000-8000-000000000702',
          time: '2026-12-01T03:30:00.000Z',
          source: 'scan',
        },
        state: 'open',
        flags,
        version,
      });
    const handlers = closeDayHandlers([]);
    const m = signIn(meFor(['center_staff']), {
      ...handlers,
      // Only the child still in the center is open; no other visit waits for review.
      [`GET /api/v1/centers/${C1}/unresolved-visits`]: () =>
        jsonResponse({ items: left ? [openVisit(['needs_review'], 2)] : [], next_cursor: null }),
      [`GET /api/v1/centers/${C1}/present`]: () =>
        jsonResponse({
          center_id: C1,
          business_date: '2026-12-01',
          count: 1,
          items: [present(left ? { flags: ['needs_review'], version: 2 } : {})],
          updated_at: '2026-12-01T04:00:00.000Z',
        }),
      [`GET /api/v1/sessions/${SES1}`]: () => jsonResponse(openVisit([], 1)),
      [`POST /api/v1/sessions/${SES1}/resolution`]: () => {
        left = true;
        return jsonResponse(openVisit(['needs_review'], 2));
      },
    });
    renderAt('/staff/today/close-day');
    const buttons = await screen.findAllByRole('button', { name: 'Resolve: Ayesha Rahman' });
    await user.click(buttons[0]!);
    const panel = await screen.findByRole('dialog', { name: 'Resolve visit: Ayesha Rahman' });
    await user.click(
      await within(panel).findByRole('radio', { name: 'Leave it for the review queue' }),
    );
    expect(within(panel).getByText(/goes to the review queue now/)).toBeInTheDocument();
    await user.click(within(panel).getByRole('button', { name: 'Save' }));
    // A reason is required before anything is sent.
    expect(await within(panel).findByText('Choose a reason.')).toBeInTheDocument();
    expect(callsTo(m.calls, 'POST', `/sessions/${SES1}/resolution`)).toHaveLength(0);
    await user.selectOptions(
      within(panel).getByRole('combobox', { name: /^Reason/ }),
      'missed_scan',
    );
    await user.click(within(panel).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(callsTo(m.calls, 'POST', `/sessions/${SES1}/resolution`)).toHaveLength(1),
    );
    const body = callsTo(m.calls, 'POST', `/sessions/${SES1}/resolution`)[0]!.body as Record<
      string,
      unknown
    >;
    expect(body).toEqual({
      resolution: 'leave_for_review',
      reason_code: 'missed_scan',
      version: 1,
    });
    // After the reload the decision is visible (it comes from the server, not browser state).
    expect(await screen.findByText('In review queue')).toBeInTheDocument();
    // The child is decided for FR-055: the count of what remains reaches zero, the row stays listed
    // (the queued open visit is not counted twice under Visits to review).
    expect(await screen.findByText('Every child is checked out or explained.')).toBeInTheDocument();
    expect(screen.getByRole('table', { name: 'Still in the center' })).toHaveTextContent(
      'Ayesha Rahman',
    );
  });

  it('TC-STF-005 FR-055 leave for review explains a refusal from the server', async () => {
    const user = userEvent.setup();
    const openVisit = session({
      session_id: SES1,
      business_date: '2026-12-01',
      state: 'open',
      flags: [],
      version: 1,
    });
    signIn(meFor(['center_staff']), {
      ...closeDayHandlers([]),
      [`GET /api/v1/sessions/${SES1}`]: () => jsonResponse(openVisit),
      [`POST /api/v1/sessions/${SES1}/resolution`]: () =>
        problemResponse('conflict', 409, { code: 'already_in_review' }),
    });
    renderAt('/staff/today/close-day');
    const buttons = await screen.findAllByRole('button', { name: 'Resolve: Ayesha Rahman' });
    await user.click(buttons[0]!);
    const panel = await screen.findByRole('dialog', { name: 'Resolve visit: Ayesha Rahman' });
    await user.click(
      await within(panel).findByRole('radio', { name: 'Leave it for the review queue' }),
    );
    await user.selectOptions(
      within(panel).getByRole('combobox', { name: /^Reason/ }),
      'missed_scan',
    );
    await user.click(within(panel).getByRole('button', { name: 'Save' }));
    expect(
      await within(panel).findByText('This visit is already in the review queue.'),
    ).toBeInTheDocument();
  });

  it('RBAC: a role without attendance.day_close cannot close the day', async () => {
    const m = signIn(meFor(['technical_admin']), {});
    renderAt('/staff/today/close-day');
    expect(await screen.findByText('Your role cannot close the day.')).toBeInTheDocument();
    expect(callsTo(m.calls, 'GET', `/centers/${C1}/unresolved-visits`)).toHaveLength(0);
  });
});

describe('Station status only (Technical Administrator: stations.status without today.view)', () => {
  it('TC-STF-006 RBAC shows station status only, no student data, from /stations', async () => {
    const m = signIn(meFor(['technical_admin']), {
      [`GET /api/v1/centers/${C1}/stations`]: () =>
        jsonResponse({
          center_id: C1,
          server_time: '2026-12-01T04:00:00.000Z',
          items: [device({ connection: 'not_connected' })],
          unsent_count: 0,
        }),
    });
    renderAt('/staff/today');
    expect(await screen.findByText(/station status only/)).toBeInTheDocument();
    expect(await screen.findByText('Station not connected')).toBeInTheDocument();
    expect(callsTo(m.calls, 'GET', `/centers/${C1}/today`)).toHaveLength(0);
    expect(screen.queryByRole('heading', { name: 'In the center now' })).toBeNull();
  });
});

describe('Today model rules', () => {
  it('TC-STF-006 strip state follows the server rule (worst station wins)', () => {
    expect(stripStateOf([])).toBe('no_station');
    expect(stripStateOf([device({ status: 'revoked' })])).toBe('no_station');
    expect(stripStateOf([device({ connection: 'not_connected' })])).toBe('not_connected');
    expect(stripStateOf([device({ scanner_status: 'not_ready' })])).toBe('attention');
    expect(stripStateOf([device()])).toBe('ok');
  });

  it('FR-056 offers only the resolutions the server accepts for the visit state', () => {
    expect(allowedResolutions(session({ state: 'open', flags: [] }))).toEqual([
      'departure_known',
      'departure_unknown',
      'leave_for_review',
    ]);
    // Already in the review queue: it cannot be left for review again.
    expect(allowedResolutions(session({ state: 'open', flags: ['needs_review'] }))).toEqual([
      'departure_known',
      'departure_unknown',
      'void',
    ]);
    expect(allowedResolutions(session({ state: 'incomplete', departure_unknown: true }))).toEqual([
      'departure_known',
      'void',
      'confirm',
    ]);
    expect(allowedResolutions(session({ state: 'closed', flags: [] }))).toEqual([]);
    expect(allowedResolutions(session({ state: 'closed', flags: ['needs_review'] }))).toEqual([
      'void',
      'confirm',
    ]);
    expect(allowedResolutions(session({ state: 'voided' }))).toEqual([]);
  });

  it('FR-040 a fix is offered only when its subject exists', () => {
    expect(fixAvailable(attention())).toBe(true);
    expect(fixAvailable(attention({ device_id: null }))).toBe(false);
    expect(
      fixAvailable(attention({ fix: 'convert_repeat', session_id: SES1, scan_id: null })),
    ).toBe(false);
    expect(fixAvailable(attention({ fix: 'review_scan', student_id: S1 }))).toBe(true);
  });

  it('FR-037 present search ignores case and accents; new activity is detected by id', () => {
    const items = [
      present(),
      present({ display_name: 'Bilal Hossain', short_display_name: 'Bilal', session_id: SES2 }),
    ];
    expect(filterPresent(items, 'AYÉS').map((p) => p.display_name)).toEqual(['Ayesha Rahman']);
    expect(filterPresent(items, '  ')).toHaveLength(2);
    const a = activity();
    const b = activity({ activity_id: '0190a000-0000-7000-8000-000000000699' });
    expect(newActivity([a], [b, a]).map((x) => x.activity_id)).toEqual([b.activity_id]);
  });
});
