import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { jsonResponse, problemResponse } from '../../../test/helpers.tsx';
import { callsTo, meFor, queryOf, renderAt, setupHarness, signIn, teardownHarness } from '../admin/testing.tsx';
import {
  C1,
  CORRECTION,
  correction,
  correctionLogItem,
  DAY,
  evidence,
  historySession,
  NOW,
  SESSION,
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
        jsonResponse({ center_id: C1, from: DAY, to: DAY, items: [correctionLogItem()], next_cursor: null }),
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

  it('TC-STF-004: Center Staff past the history window sees the server reason, not a blank page', async () => {
    signIn(staff(), {
      'GET /api/v1/history/sessions': () => problemResponse('forbidden', 403, { code: 'history_limit' }),
    });
    renderAt('/staff/history');
    expect(
      await screen.findByText(/Your role can only correct recent days|only.*recent days/),
    ).toBeInTheDocument();
  });
});

describe('Session detail and corrections side panel (UX-014, FR-045..FR-053)', () => {
  it('TC-UX-001 / TC-COR-001: shows the original values, validates, sends add_departure with version and idempotency key', async () => {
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

  it('TC-COR-004 / UX-023: void asks for confirmation and sends confirmed: true', async () => {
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

  it('UX-023: a time shift of more than 60 minutes asks for confirmation first', async () => {
    const user = userEvent.setup();
    const api = await openSession(lead(), {
      'POST /api/v1/corrections': () =>
        jsonResponse(correction({ type: 'replace_time' }), 201),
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
      'POST /api/v1/corrections': () => problemResponse('conflict', 409, { code: 'version_mismatch' }),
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

  it('TC-COR-007: problem+json field errors are shown next to the field', async () => {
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

  it('FR-049: Center Staff propose; a pending correction says it was sent for approval', async () => {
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

  it('NFR-074: offline, corrections are not offered and the reason is shown', async () => {
    await openSession(lead());
    act(() => setOnline(false));
    expect(await screen.findByText('Connect to make corrections')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add check-out' })).not.toBeInTheDocument();
  });

  it('BR-ATT-025: an applied correction can be reversed with a reason', async () => {
    const user = userEvent.setup();
    const api = await openSession(lead(), {
      [`GET /api/v1/history/sessions/${SESSION}`]: () =>
        jsonResponse(evidence({ corrections: [correctionLogItem({ created_at: NOW })] })),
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
    expect(callsTo(api.calls, 'POST', `/corrections/${CORRECTION}/reversal`)[0]!.body).toMatchObject({
      reason_code: 'staff_error',
      version: 4,
    });
  });
});
