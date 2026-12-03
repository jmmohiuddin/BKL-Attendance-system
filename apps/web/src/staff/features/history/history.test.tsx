import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { addDays } from '@bkl/domain';
import { jsonResponse, problemResponse } from '../../../test/helpers.tsx';
import { todayIn } from '../corrections/common.tsx';
import { actingRoleAt, correctionOutcome } from '../corrections/CorrectionPanel.tsx';
import {
  callsTo,
  meFor,
  queryOf,
  renderAt,
  setupHarness,
  signIn,
  student,
  teardownHarness,
} from '../admin/testing.tsx';
import {
  C1,
  CORRECTION,
  correction,
  correctionLogItem,
  DAY,
  DEPARTURE,
  EVENT,
  evidence,
  historySession,
  ME_ID,
  NOW,
  S1,
  SESSION,
  SESSION2,
  TZ,
} from './testing.tsx';

beforeEach(setupHarness);
afterEach(() => {
  setOnline(true);
  teardownHarness();
});

function setOnline(online: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { configurable: true, get: () => online });
  window.dispatchEvent(new Event(online ? 'online' : 'offline'));
}

const lead = () => meFor(['center_lead']);
const staff = () => meFor(['center_staff']);

function historyList(items: unknown[]) {
  return { from: DAY, to: DAY, items, next_cursor: null };
}

async function openSession(me = lead(), handlers: Parameters<typeof signIn>[1] = {}) {
  const api = signIn(me, {
    [`GET /api/v1/history/sessions/${SESSION}`]: () => jsonResponse(evidence()),
    ...handlers,
  });
  renderAt(`/staff/history/sessions/${SESSION}`);
  await screen.findByRole('heading', { name: 'Ayesha Rahman' });
  return api;
}

describe('History list (FR-042, FR-044)', () => {
  it('TC-FR-006: loads visits of the selected center for the last 7 days, then corrections and activity tabs', async () => {
    const user = userEvent.setup();
    const api = signIn(lead(), {
      'GET /api/v1/history/sessions': () => jsonResponse(historyList([historySession()])),
      'GET /api/v1/history/corrections': () =>
        jsonResponse({
          center_id: C1,
          from: DAY,
          to: DAY,
          items: [correctionLogItem()],
          next_cursor: null,
        }),
      'GET /api/v1/history/activity': () =>
        jsonResponse({ center_id: C1, from: DAY, to: DAY, items: [], next_cursor: null }),
    });
    renderAt('/staff/history');
    expect((await screen.findAllByText(/Ayesha Rahman/)).length).toBeGreaterThan(0);
    const q = queryOf(callsTo(api.calls, 'GET', '/history/sessions')[0]!);
    expect(q.get('center_id')).toBe(C1);
    expect(q.get('from')).toBeTruthy();
    expect(q.get('to')).toBeTruthy();

    await user.click(screen.getByRole('tab', { name: 'Corrections' }));
    expect(await screen.findByText('Check-out added')).toBeInTheDocument();
    expect(callsTo(api.calls, 'GET', '/history/corrections')).toHaveLength(1);

    await user.click(screen.getByRole('tab', { name: 'Activity log' }));
    expect(await screen.findByText('No activity in this period.')).toBeInTheDocument();
  });

  it('FR-042: Center Staff past the history window sees the server reason, not a blank page', async () => {
    signIn(staff(), {
      'GET /api/v1/history/sessions': () =>
        problemResponse('forbidden', 403, { code: 'history_limit' }),
    });
    renderAt('/staff/history');
    expect(
      await screen.findByText(/Your role can only correct recent days|only.*recent days/),
    ).toBeInTheDocument();
  });
});

describe('History program filter (DOC-019 §12)', () => {
  const MATH = '0190a000-0000-7000-8000-0000000000a1';
  const ENGLISH = '0190a000-0000-7000-8000-0000000000a2';
  const programs = () =>
    jsonResponse({
      items: [
        { program_id: MATH, program_code: 'MATH', name: 'Mathematics' },
        { program_id: ENGLISH, program_code: 'ENG', name: 'English' },
      ],
    });

  it('DOC-019 §12 visits and corrections are filtered by program on the server, kept in the URL', async () => {
    const user = userEvent.setup();
    const api = signIn(lead(), {
      'GET /api/v1/programs': programs,
      'GET /api/v1/history/sessions': () => jsonResponse(historyList([historySession()])),
      'GET /api/v1/history/corrections': () =>
        jsonResponse({ center_id: C1, from: DAY, to: DAY, items: [], next_cursor: null }),
    });
    const router = renderAt('/staff/history');
    const select = await screen.findByLabelText(/^Program/);
    expect(within(select).getByRole('option', { name: 'All programs' })).toBeInTheDocument();
    expect(
      queryOf(callsTo(api.calls, 'GET', '/history/sessions')[0]!).get('program_id'),
    ).toBeNull();
    await user.selectOptions(select, MATH);
    await user.click(screen.getByRole('button', { name: 'Show' }));
    await waitFor(() =>
      expect(
        queryOf(callsTo(api.calls, 'GET', '/history/sessions').at(-1)!).get('program_id'),
      ).toBe(MATH),
    );
    expect(router.state.location.search).toContain(`program=${MATH}`);

    // The corrections tab applies the same program.
    await user.click(screen.getByRole('tab', { name: 'Corrections' }));
    await waitFor(() => expect(callsTo(api.calls, 'GET', '/history/corrections')).toHaveLength(1));
    expect(queryOf(callsTo(api.calls, 'GET', '/history/corrections')[0]!).get('program_id')).toBe(
      MATH,
    );
  });

  it('DOC-019 §12 a malformed program in the URL is ignored; one program offers no filter', async () => {
    const api = signIn(lead(), {
      'GET /api/v1/programs': () =>
        jsonResponse({
          items: [{ program_id: MATH, program_code: 'MATH', name: 'Mathematics' }],
        }),
      'GET /api/v1/history/sessions': () => jsonResponse(historyList([historySession()])),
    });
    renderAt('/staff/history?program=not-a-uuid');
    expect((await screen.findAllByText(/Ayesha Rahman/)).length).toBeGreaterThan(0);
    await waitFor(() => expect(callsTo(api.calls, 'GET', '/programs')).toHaveLength(1));
    expect(
      queryOf(callsTo(api.calls, 'GET', '/history/sessions')[0]!).get('program_id'),
    ).toBeNull();
    expect(screen.queryByLabelText(/^Program/)).toBeNull();
  });
});

describe('Session detail and corrections side panel (UX-014, FR-045..FR-053)', () => {
  it('TC-UX-001 / TC-STF-004 / TC-COR-001: shows the original values, validates, sends add_departure with version and idempotency key', async () => {
    const user = userEvent.setup();
    const api = await openSession(lead(), {
      'POST /api/v1/corrections': () => jsonResponse(correction(), 201),
    });
    expect(screen.getByText('•••001', { exact: false })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Add check-out' }));
    const panel = await screen.findByRole('dialog', { name: 'Add check-out' });
    expect(within(panel).getByText('Recorded now')).toBeInTheDocument();

    await user.click(within(panel).getByRole('button', { name: 'Save correction' }));
    expect(await within(panel).findByText('Choose a reason.')).toBeInTheDocument();
    expect(within(panel).getByText('Enter a time.')).toBeInTheDocument();
    expect(callsTo(api.calls, 'POST', '/corrections')).toHaveLength(0);

    await user.selectOptions(within(panel).getByLabelText(/^Reason/), 'missed_scan');
    await user.type(within(panel).getByLabelText(/^Check-out time/), '17:00');
    await user.click(within(panel).getByRole('button', { name: 'Save correction' }));

    await waitFor(() => expect(callsTo(api.calls, 'POST', '/corrections')).toHaveLength(1));
    const req = callsTo(api.calls, 'POST', '/corrections')[0]!;
    expect(req.body).toMatchObject({
      type: 'add_departure',
      session_id: SESSION,
      version: 4,
      reason_code: 'missed_scan',
      departure_time: `${DAY}T11:00:00.000Z`,
    });
    expect(req.headers.get('Idempotency-Key')).toMatch(/^[0-9a-f-]{36}$/);
    expect(req.headers.get('X-CSRF-Token')).toBe('csrf-abc');
  });

  it('TC-COR-002 / BR-ATT-021: adds a missed visit for a chosen student', async () => {
    const user = userEvent.setup();
    const api = signIn(lead(), {
      'GET /api/v1/history/sessions': () => jsonResponse(historyList([])),
      'GET /api/v1/students': () => jsonResponse({ items: [student()], next_cursor: null }),
      'POST /api/v1/corrections': () =>
        jsonResponse(correction({ type: 'add_arrival', undo_until: null }), 201),
    });
    renderAt('/staff/history');
    await user.click(await screen.findByRole('button', { name: 'Add missed visit' }));
    const panel = await screen.findByRole('dialog', { name: 'Add a missed visit' });
    await user.type(within(panel).getByLabelText(/^Student/), 'Ayesha');
    await user.click(within(panel).getByRole('button', { name: 'Find' }));
    await user.click(await within(panel).findByRole('radio', { name: /Ayesha Rahman/ }));
    const date = within(panel).getByLabelText(/^Date/);
    await user.clear(date);
    await user.type(date, DAY);
    await user.type(within(panel).getByLabelText(/^Check-in time/), '09:00');
    await user.selectOptions(within(panel).getByLabelText(/^Reason/), 'forgot_sheet');
    await user.click(within(panel).getByRole('button', { name: 'Save correction' }));
    await waitFor(() => expect(callsTo(api.calls, 'POST', '/corrections')).toHaveLength(1));
    expect(callsTo(api.calls, 'POST', '/corrections')[0]!.body).toMatchObject({
      type: 'add_arrival',
      center_id: C1,
      student_id: S1,
      arrival_time: `${DAY}T03:00:00.000Z`,
      reason_code: 'forgot_sheet',
    });
    expect(callsTo(api.calls, 'POST', '/corrections')[0]!.body).not.toHaveProperty('assisted');
    expect(await screen.findByText('Correction saved')).toBeInTheDocument();
  });

  it('TC-UX-007 UX-024 a check-in made with the student is sent as assisted and shown as such', async () => {
    const user = userEvent.setup();
    const api = signIn(lead(), {
      'GET /api/v1/history/sessions': () =>
        jsonResponse(historyList([historySession({ assisted: true, source_mark: 'manual' })])),
      'GET /api/v1/students': () => jsonResponse({ items: [student()], next_cursor: null }),
      'POST /api/v1/corrections': () =>
        jsonResponse(correction({ type: 'add_arrival', undo_until: null }), 201),
    });
    renderAt('/staff/history');
    // The history list marks assisted visits next to the source.
    expect(await screen.findByText('Entered by staff, Helped by staff')).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: 'Add missed visit' }));
    const panel = await screen.findByRole('dialog', { name: 'Add a missed visit' });
    await user.type(within(panel).getByLabelText(/^Student/), 'Ayesha');
    await user.click(within(panel).getByRole('button', { name: 'Find' }));
    await user.click(await within(panel).findByRole('radio', { name: /Ayesha Rahman/ }));
    const date = within(panel).getByLabelText(/^Date/);
    await user.clear(date);
    await user.type(date, DAY);
    await user.type(within(panel).getByLabelText(/^Check-in time/), '09:00');
    await user.click(within(panel).getByRole('checkbox', { name: 'Helped by staff' }));
    await user.selectOptions(within(panel).getByLabelText(/^Reason/), 'scanner_down');
    await user.click(within(panel).getByRole('button', { name: 'Save correction' }));
    await waitFor(() => expect(callsTo(api.calls, 'POST', '/corrections')).toHaveLength(1));
    expect(callsTo(api.calls, 'POST', '/corrections')[0]!.body).toMatchObject({
      type: 'add_arrival',
      student_id: S1,
      assisted: true,
      reason_code: 'scanner_down',
    });
  });

  it('TC-COR-003 / BR-ATT-023: converts an ignored repeat scan into the check-out', async () => {
    const user = userEvent.setup();
    const repeat = '0190a000-0000-7000-8000-000000000c02';
    const ev = evidence();
    const api = await openSession(lead(), {
      [`GET /api/v1/history/sessions/${SESSION}`]: () =>
        jsonResponse({
          ...ev,
          scans: [
            ...ev.scans,
            {
              ...ev.scans[0],
              scan_id: repeat,
              outcome: 'ignored_repeat',
              occurred_at: `${DAY}T10:28:00.000Z`,
              sequence: 2,
            },
          ],
        }),
      'POST /api/v1/corrections': () => jsonResponse(correction({ type: 'convert_repeat' }), 201),
    });
    await user.click(screen.getByRole('button', { name: 'Use a repeat scan as check-out' }));
    const panel = await screen.findByRole('dialog', { name: 'Use a repeat scan as check-out' });
    await user.selectOptions(within(panel).getByLabelText(/^Reason/), 'missed_scan');
    await user.click(within(panel).getByRole('button', { name: 'Save correction' }));
    await waitFor(() => expect(callsTo(api.calls, 'POST', '/corrections')).toHaveLength(1));
    expect(callsTo(api.calls, 'POST', '/corrections')[0]!.body).toMatchObject({
      type: 'convert_repeat',
      session_id: SESSION,
      scan_id: repeat,
      version: 4,
    });
  });

  it('TC-COR-009 / FR-052: a routine correction shows a 10 s undo; undo calls the server', async () => {
    const user = userEvent.setup();
    const api = await openSession(lead(), {
      'POST /api/v1/corrections': () => jsonResponse(correction(), 201),
      [`POST /api/v1/corrections/${CORRECTION}/undo`]: () =>
        jsonResponse(correction({ reversed_by: CORRECTION })),
    });
    await user.click(screen.getByRole('button', { name: 'Add check-out' }));
    const panel = await screen.findByRole('dialog', { name: 'Add check-out' });
    await user.selectOptions(within(panel).getByLabelText(/^Reason/), 'missed_scan');
    await user.type(within(panel).getByLabelText(/^Check-out time/), '17:00');
    await user.click(within(panel).getByRole('button', { name: 'Save correction' }));

    const undo = await screen.findByRole('button', { name: 'Undo (10 s)' });
    expect(screen.getByText('Correction saved')).toBeInTheDocument();
    await user.click(undo);
    await waitFor(() =>
      expect(callsTo(api.calls, 'POST', `/corrections/${CORRECTION}/undo`)).toHaveLength(1),
    );
    expect(await screen.findByText('Change undone')).toBeInTheDocument();
  });

  it('TC-COR-009: an undo the server refuses (window passed) is reported, not shown as undone', async () => {
    const user = userEvent.setup();
    await openSession(lead(), {
      'POST /api/v1/corrections': () => jsonResponse(correction(), 201),
      [`POST /api/v1/corrections/${CORRECTION}/undo`]: () =>
        problemResponse('conflict', 409, { code: 'undo_expired' }),
    });
    await user.click(screen.getByRole('button', { name: 'Add check-out' }));
    const panel = await screen.findByRole('dialog', { name: 'Add check-out' });
    await user.selectOptions(within(panel).getByLabelText(/^Reason/), 'missed_scan');
    await user.type(within(panel).getByLabelText(/^Check-out time/), '17:00');
    await user.click(within(panel).getByRole('button', { name: 'Save correction' }));
    await user.click(await screen.findByRole('button', { name: 'Undo (10 s)' }));
    expect(
      await screen.findByText('The time to undo has passed. Reverse the correction instead.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Change undone')).not.toBeInTheDocument();
  });

  it('TC-STF-005 / UX-023: void asks for confirmation and sends confirmed: true', async () => {
    const user = userEvent.setup();
    const api = await openSession(lead(), {
      'POST /api/v1/corrections': () =>
        jsonResponse(correction({ type: 'void', undo_until: null }), 201),
    });
    await user.click(screen.getByRole('button', { name: 'Void' }));
    const panel = await screen.findByRole('dialog', { name: 'Void' });
    await user.selectOptions(within(panel).getByLabelText(/^Reason/), 'duplicate_scan');
    await user.click(within(panel).getByRole('button', { name: 'Save correction' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Void this visit?' });
    expect(callsTo(api.calls, 'POST', '/corrections')).toHaveLength(0);
    await user.click(within(confirm).getByRole('button', { name: 'Void' }));
    await waitFor(() => expect(callsTo(api.calls, 'POST', '/corrections')).toHaveLength(1));
    expect(callsTo(api.calls, 'POST', '/corrections')[0]!.body).toMatchObject({
      type: 'void',
      confirmed: true,
      version: 4,
    });
  });

  it('TC-STF-005 / UX-023: a time shift of more than 60 minutes asks for confirmation first', async () => {
    const user = userEvent.setup();
    const api = await openSession(lead(), {
      'POST /api/v1/corrections': () => jsonResponse(correction({ type: 'replace_time' }), 201),
    });
    await user.click(screen.getByRole('button', { name: 'Change a time' }));
    const panel = await screen.findByRole('dialog', { name: 'Change a time' });
    const arrival = within(panel).getByLabelText(/^New check-in time/);
    await user.clear(arrival);
    await user.type(arrival, '11:00');
    await user.selectOptions(within(panel).getByLabelText(/^Reason/), 'staff_error');
    await user.click(within(panel).getByRole('button', { name: 'Save correction' }));
    const confirm = await screen.findByRole('alertdialog', {
      name: 'Change the time by more than an hour?',
    });
    await user.click(within(confirm).getByRole('button', { name: 'Save the new time' }));
    await waitFor(() => expect(callsTo(api.calls, 'POST', '/corrections')).toHaveLength(1));
    expect(callsTo(api.calls, 'POST', '/corrections')[0]!.body).toMatchObject({
      type: 'replace_time',
      arrival_time: `${DAY}T05:00:00.000Z`,
      confirmed: true,
    });
  });

  it('TC-COR-008 / FR-053: a version conflict offers to reload the visit', async () => {
    const user = userEvent.setup();
    const api = await openSession(lead(), {
      'POST /api/v1/corrections': () =>
        problemResponse('conflict', 409, { code: 'version_mismatch' }),
    });
    await user.click(screen.getByRole('button', { name: 'Add check-out' }));
    const panel = await screen.findByRole('dialog', { name: 'Add check-out' });
    await user.selectOptions(within(panel).getByLabelText(/^Reason/), 'missed_scan');
    await user.type(within(panel).getByLabelText(/^Check-out time/), '17:00');
    await user.click(within(panel).getByRole('button', { name: 'Save correction' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Someone else changed this' });
    await user.click(within(dialog).getByRole('button', { name: 'Reload latest' }));
    await waitFor(() =>
      expect(callsTo(api.calls, 'GET', `/history/sessions/${SESSION}`).length).toBeGreaterThan(1),
    );
  });

  it('TC-COR-007 / FR-048: problem+json field errors are shown next to the field', async () => {
    const user = userEvent.setup();
    await openSession(lead(), {
      'POST /api/v1/corrections': () =>
        problemResponse('validation-failed', 422, {
          errors: [
            {
              path: 'body.departure_time',
              message: 'Departure must be after arrival',
              code: 'outside_attendance_day',
            },
          ],
        }),
    });
    await user.click(screen.getByRole('button', { name: 'Add check-out' }));
    const panel = await screen.findByRole('dialog', { name: 'Add check-out' });
    await user.selectOptions(within(panel).getByLabelText(/^Reason/), 'missed_scan');
    await user.type(within(panel).getByLabelText(/^Check-out time/), '17:00');
    await user.click(within(panel).getByRole('button', { name: 'Save correction' }));
    expect(
      await within(panel).findAllByText('The time is outside the attendance day of that date.'),
    ).not.toHaveLength(0);
  });

  it('TC-COR-004 / FR-049: Center Staff propose; a pending correction says it was sent for approval', async () => {
    const user = userEvent.setup();
    await openSession(staff(), {
      'POST /api/v1/corrections': () =>
        jsonResponse(
          correction({
            approval_status: 'pending',
            approval_reason: 'propose_only',
            application: null,
            undo_until: null,
          }),
          201,
        ),
    });
    await user.click(screen.getByRole('button', { name: 'Add check-out' }));
    const panel = await screen.findByRole('dialog', { name: 'Add check-out' });
    expect(within(panel).getByText(/Your role can propose corrections/)).toBeInTheDocument();
    await user.selectOptions(within(panel).getByLabelText(/^Reason/), 'missed_scan');
    await user.type(within(panel).getByLabelText(/^Check-out time/), '17:00');
    await user.click(within(panel).getByRole('button', { name: 'Send for approval' }));
    expect(
      await screen.findByText('Sent for approval. The visit changes once it is approved.'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Undo/ })).not.toBeInTheDocument();
  });

  describe('D-1 / BR-ATT-026: the panel button says what the server will do', () => {
    const today = todayIn(TZ);
    const todaySession = () =>
      evidence(
        {},
        historySession({
          business_date: today,
          arrival: {
            event_id: EVENT,
            time: new Date(Date.now() - 60_000).toISOString(),
            source: 'scan',
          },
          state: 'open',
          flags: [],
        }),
      );
    const period = (month: string, state: 'open' | 'locked') => ({
      period_id: state === 'locked' ? CORRECTION : null,
      center_id: C1,
      month,
      state,
      locked_by: state === 'locked' ? ME_ID : null,
      locked_at: state === 'locked' ? NOW : null,
      unlocked_by: null,
      unlocked_at: null,
      lock_due: false,
      changed_after_reporting: 0,
      version: 1,
    });

    it('D-1 FR-049 Center Staff adding today\'s check-out is applied at once: "Save correction", no approval hint', async () => {
      const user = userEvent.setup();
      const api = await openSession(staff(), {
        [`GET /api/v1/history/sessions/${SESSION}`]: () => jsonResponse(todaySession()),
        'GET /api/v1/reporting-periods': () =>
          jsonResponse({ items: [period(today.slice(0, 7), 'open')] }),
      });
      await user.click(screen.getByRole('button', { name: 'Add check-out' }));
      const panel = await screen.findByRole('dialog', { name: 'Add check-out' });
      await waitFor(() => expect(callsTo(api.calls, 'GET', '/reporting-periods')).toHaveLength(1));
      const q = queryOf(callsTo(api.calls, 'GET', '/reporting-periods')[0]!);
      expect(q.get('from')).toBe(today.slice(0, 7));
      expect(q.get('to')).toBe(today.slice(0, 7));
      expect(within(panel).getByRole('button', { name: 'Save correction' })).toBeEnabled();
      expect(within(panel).queryByRole('button', { name: 'Send for approval' })).toBeNull();
      expect(within(panel).queryByText(/Your role can propose corrections/)).toBeNull();
    });

    it('D-1 BR-ATT-026 Center Staff changing a time today needs approval: "Send for approval"', async () => {
      const user = userEvent.setup();
      await openSession(staff(), {
        [`GET /api/v1/history/sessions/${SESSION}`]: () => jsonResponse(todaySession()),
      });
      await user.click(screen.getByRole('button', { name: 'Change a time' }));
      const panel = await screen.findByRole('dialog', { name: 'Change a time' });
      expect(within(panel).getByRole('button', { name: 'Send for approval' })).toBeInTheDocument();
      expect(within(panel).getByText(/Your role can propose corrections/)).toBeInTheDocument();
    });

    it('D-1 BR-ATT-027 Center Lead correcting a locked month is sent for approval with the reason', async () => {
      const user = userEvent.setup();
      await openSession(lead(), {
        'GET /api/v1/reporting-periods': () =>
          jsonResponse({ items: [period(DAY.slice(0, 7), 'locked')] }),
      });
      await user.click(screen.getByRole('button', { name: 'Add check-out' }));
      const panel = await screen.findByRole('dialog', { name: 'Add check-out' });
      expect(
        await within(panel).findByRole('button', { name: 'Send for approval' }),
      ).toBeInTheDocument();
      expect(within(panel).getByText('Month locked for reporting')).toBeInTheDocument();
    });

    it('D-1 BR-ATT-026 outcome rules: role order, HQ always approval, fallback by permission', () => {
      const roles = [
        { role: 'center_staff', center_id: C1 },
        { role: 'center_lead', center_id: C1 },
        { role: 'hq_viewer', center_id: null },
      ];
      expect(actingRoleAt(roles, C1)).toBe('center_lead');
      expect(actingRoleAt(roles, '0190a000-0000-7000-8000-000000000099')).toBeNull();
      expect(actingRoleAt([{ role: 'hq_admin', center_id: null }], C1)).toBe('hq_admin');
      const base = { recordDate: today, today, periodLocked: false, canCreate: true };
      expect(correctionOutcome({ ...base, role: 'hq_admin', mode: 'add_departure' })).toEqual({
        kind: 'approval',
        reason: 'hq_initiated',
      });
      expect(correctionOutcome({ ...base, role: 'center_staff', mode: 'add_arrival' })).toEqual({
        kind: 'apply',
      });
      expect(correctionOutcome({ ...base, role: 'center_staff', mode: 'void' })).toEqual({
        kind: 'approval',
        reason: 'propose_only',
      });
      expect(
        correctionOutcome({
          ...base,
          role: 'center_staff',
          mode: 'add_departure',
          periodLocked: true,
        }),
      ).toEqual({ kind: 'approval', reason: 'period_locked' });
      expect(correctionOutcome({ ...base, role: null, mode: 'void', canCreate: false })).toEqual({
        kind: 'approval',
        reason: 'propose_only',
      });
    });

    it('D-1 BR-ATT-026 Center Staff cannot correct a record older than last month: refused before sending', async () => {
      const user = userEvent.setup();
      const old = addDays(today, -75);
      const api = await openSession(staff(), {
        [`GET /api/v1/history/sessions/${SESSION}`]: () =>
          jsonResponse(
            evidence(
              {},
              historySession({
                business_date: old,
                arrival: { event_id: EVENT, time: `${old}T03:00:00.000Z`, source: 'scan' },
              }),
            ),
          ),
      });
      await user.click(screen.getByRole('button', { name: 'Add check-out' }));
      const panel = await screen.findByRole('dialog', { name: 'Add check-out' });
      expect(
        within(panel).getByText('This record is too old to correct here.'),
      ).toBeInTheDocument();
      expect(within(panel).getByRole('button', { name: 'Save correction' })).toBeDisabled();
      expect(callsTo(api.calls, 'POST', '/corrections')).toHaveLength(0);
    });
  });

  it('TC-E2E-002 (unit part) / NFR-074: offline, corrections are not offered and the reason is shown', async () => {
    await openSession(lead());
    act(() => setOnline(false));
    expect(await screen.findByText('Connect to make corrections')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add check-out' })).not.toBeInTheDocument();
  });

  it('TC-COR-004 / BR-ATT-025: an applied correction can be reversed with a reason', async () => {
    const user = userEvent.setup();
    const api = await openSession(lead(), {
      [`GET /api/v1/history/sessions/${SESSION}`]: () =>
        jsonResponse(evidence({ corrections: [correctionLogItem({ created_at: NOW })] })),
      [`GET /api/v1/corrections/${CORRECTION}`]: () =>
        jsonResponse(
          correction({
            application: {
              session_id: SESSION,
              session_version: 4,
              period_state: 'open',
              applied_at: NOW,
              applied_by: ME_ID,
            },
          }),
        ),
      [`POST /api/v1/corrections/${CORRECTION}/reversal`]: () =>
        jsonResponse(correction({ reverses: CORRECTION, undo_until: null }), 201),
    });
    await user.click(screen.getByRole('button', { name: 'Reverse' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Reverse this correction?' });
    await user.selectOptions(within(dialog).getByLabelText(/^Reason/), 'staff_error');
    await user.click(within(dialog).getByRole('button', { name: 'Reverse' }));
    await waitFor(() =>
      expect(callsTo(api.calls, 'POST', `/corrections/${CORRECTION}/reversal`)).toHaveLength(1),
    );
    expect(
      callsTo(api.calls, 'POST', `/corrections/${CORRECTION}/reversal`)[0]!.body,
    ).toMatchObject({
      reason_code: 'staff_error',
      version: 4,
    });
  });
});

describe('Reviewer fixes (WP-D5 review)', () => {
  it('TC-COR-004 / BR-ATT-025: reversing a move from the old visit sends the version of the visit the move created', async () => {
    const user = userEvent.setup();
    const moved = correctionLogItem({
      type: 'move_student',
      created_at: NOW,
      before: { student_id: S1 },
      after: { session_id: SESSION2 },
    });
    const api = await openSession(lead(), {
      [`GET /api/v1/history/sessions/${SESSION}`]: () =>
        jsonResponse(
          evidence(
            { corrections: [moved] },
            historySession({ state: 'voided', flags: [], version: 6 }),
          ),
        ),
      [`GET /api/v1/corrections/${CORRECTION}`]: () =>
        jsonResponse(
          correction({
            type: 'move_student',
            undo_until: null,
            application: {
              session_id: SESSION2,
              session_version: 1,
              period_state: 'open',
              applied_at: NOW,
              applied_by: ME_ID,
            },
          }),
        ),
      [`POST /api/v1/corrections/${CORRECTION}/reversal`]: () =>
        jsonResponse(correction({ reverses: CORRECTION, undo_until: null }), 201),
    });
    await user.click(screen.getByRole('button', { name: 'Reverse' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Reverse this correction?' });
    await user.selectOptions(within(dialog).getByLabelText(/^Reason/), 'staff_error');
    await user.click(within(dialog).getByRole('button', { name: 'Reverse' }));
    await waitFor(() =>
      expect(callsTo(api.calls, 'POST', `/corrections/${CORRECTION}/reversal`)).toHaveLength(1),
    );
    // The voided visit on screen has version 6; the server checks the moved visit (version 1).
    expect(
      callsTo(api.calls, 'POST', `/corrections/${CORRECTION}/reversal`)[0]!.body,
    ).toMatchObject({ reason_code: 'staff_error', version: 1, confirmed: true });
  });

  it('BR-ATT-025: a correction that is not applied cannot be reversed and says why', async () => {
    const user = userEvent.setup();
    const api = await openSession(lead(), {
      [`GET /api/v1/history/sessions/${SESSION}`]: () =>
        jsonResponse(evidence({ corrections: [correctionLogItem({ created_at: NOW })] })),
      [`GET /api/v1/corrections/${CORRECTION}`]: () =>
        jsonResponse(correction({ application: null, undo_until: null })),
    });
    await user.click(screen.getByRole('button', { name: 'Reverse' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Reverse this correction?' });
    await user.selectOptions(within(dialog).getByLabelText(/^Reason/), 'staff_error');
    await user.click(within(dialog).getByRole('button', { name: 'Reverse' }));
    expect(await within(dialog).findByText('This correction is not applied.')).toBeInTheDocument();
    expect(callsTo(api.calls, 'POST', `/corrections/${CORRECTION}/reversal`)).toHaveLength(0);
  });

  it('FR-053 / BR-ATT-022: "Change a time" on a visit without a check-out offers only the check-in time', async () => {
    const user = userEvent.setup();
    await openSession(lead());
    await user.click(screen.getByRole('button', { name: 'Change a time' }));
    const panel = await screen.findByRole('dialog', { name: 'Change a time' });
    expect(within(panel).getByLabelText(/^New check-in time/)).toBeInTheDocument();
    expect(within(panel).queryByLabelText(/^New check-out time/)).not.toBeInTheDocument();
  });

  it('FR-053: "Change a time" on a complete visit offers both times', async () => {
    const user = userEvent.setup();
    await openSession(lead(), {
      [`GET /api/v1/history/sessions/${SESSION}`]: () =>
        jsonResponse(
          evidence(
            {},
            historySession({
              state: 'closed',
              flags: [],
              departure: { event_id: SESSION2, time: DEPARTURE, source: 'scan' },
              duration_seconds: 28_800,
            }),
          ),
        ),
    });
    await user.click(screen.getByRole('button', { name: 'Change a time' }));
    const panel = await screen.findByRole('dialog', { name: 'Change a time' });
    expect(within(panel).getByLabelText(/^New check-out time/)).toBeInTheDocument();
  });

  it('FR-042: applying one filter keeps the other filters already in the address', async () => {
    const user = userEvent.setup();
    const api = signIn(lead(), {
      'GET /api/v1/history/sessions': () => jsonResponse(historyList([historySession()])),
    });
    renderAt(`/staff/history?q=Ayesha&flag=needs_review&from=${DAY}&to=${DAY}`);
    await screen.findAllByText(/Ayesha Rahman/);
    await user.selectOptions(screen.getByLabelText(/^Status/), 'closed');
    await user.click(screen.getByRole('button', { name: 'Show' }));
    await waitFor(() => expect(callsTo(api.calls, 'GET', '/history/sessions')).toHaveLength(2));
    const q = queryOf(callsTo(api.calls, 'GET', '/history/sessions')[1]!);
    expect(q.get('state')).toBe('closed');
    expect(q.get('q')).toBe('Ayesha');
    expect(q.get('flag')).toBe('needs_review');
  });

  it('FR-042: an end date before the start date is explained next to the field, not sent', async () => {
    const user = userEvent.setup();
    const api = signIn(lead(), {
      'GET /api/v1/history/sessions': () => jsonResponse(historyList([])),
    });
    renderAt(`/staff/history?from=${DAY}&to=${DAY}`);
    expect(await screen.findByText('No visits match these filters.')).toBeInTheDocument();
    await waitFor(() => expect(callsTo(api.calls, 'GET', '/history/sessions')).toHaveLength(1));
    const to = screen.getByLabelText(/^To/);
    await user.clear(to);
    await user.type(to, '2020-01-01');
    await user.click(screen.getByRole('button', { name: 'Show' }));
    expect(
      await screen.findByText('The end date must not be before the start date.'),
    ).toBeInTheDocument();
    expect(callsTo(api.calls, 'GET', '/history/sessions')).toHaveLength(1);
  });
});
