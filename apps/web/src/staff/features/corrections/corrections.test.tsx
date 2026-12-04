import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { translate } from '@bkl/contracts';
import { jsonResponse, problemResponse } from '../../../test/helpers.tsx';
import { deviceEventLabel } from './common.tsx';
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
  historySession,
  incident,
  INCIDENT,
  ME_ID,
  NOW,
  OTHER_USER,
  period,
  present,
  presentItem,
  S1,
  SESSION,
} from '../history/testing.tsx';

beforeEach(setupHarness);
afterEach(teardownHarness);

const lead = () => meFor(['center_lead']);
const staff = () => meFor(['center_staff']);
const hq = () => meFor(['hq_admin']);

const page = (items: unknown[]) => ({ items, next_cursor: null });
const names = (items: unknown[]) => ({
  center_id: C1,
  from: DAY,
  to: DAY,
  items,
  next_cursor: null,
});

describe('Corrections navigation (permission gating)', () => {
  it('RBAC: shows only the sections a role may use and opens the first one', async () => {
    signIn(staff(), {
      'GET /api/v1/corrections': () => jsonResponse(page([])),
      'GET /api/v1/history/corrections': () => jsonResponse(names([])),
    });
    renderAt('/staff/corrections');
    const nav = await screen.findByRole('navigation', { name: 'Corrections sections' });
    await waitFor(() =>
      expect(within(nav).getByRole('link', { name: 'Approvals' })).toHaveAttribute(
        'aria-current',
        'page',
      ),
    );
    expect(within(nav).getByRole('link', { name: 'Close the day' })).toBeInTheDocument();
    expect(within(nav).getByRole('link', { name: 'Reporting months' })).toBeInTheDocument();
    expect(await screen.findByText('Nothing is waiting for approval.')).toBeInTheDocument();
  });
});

describe('Approval queue, four-eyes (FR-050, BR-ATT-026)', () => {
  const pendingOther = correction({
    actor_id: OTHER_USER,
    actor_name: 'Karim Uddin',
    approval_status: 'pending',
    approval_reason: 'propose_only',
    approver_roles: ['center_lead', 'hq_admin'],
    application: null,
    undo_until: null,
  });

  it('TC-COR-005: an approver approves a colleague’s change', async () => {
    const user = userEvent.setup();
    const api = signIn(lead(), {
      'GET /api/v1/corrections': () => jsonResponse(page([pendingOther])),
      'GET /api/v1/history/corrections': () =>
        jsonResponse(names([correctionLogItem({ approval_status: 'pending' })])),
      [`POST /api/v1/corrections/${CORRECTION}/approval`]: () =>
        jsonResponse({ ...pendingOther, approval_status: 'approved' }),
    });
    renderAt('/staff/corrections/approvals');
    expect(await screen.findByText('Check-out added - Ayesha Rahman')).toBeInTheDocument();
    expect(screen.getByText('Proposed by Center Staff')).toBeInTheDocument();
    expect(screen.getByText(/Asked by Karim Uddin/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Approve this change?' });
    await user.click(within(dialog).getByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(callsTo(api.calls, 'POST', `/corrections/${CORRECTION}/approval`)).toHaveLength(1),
    );
    expect(await screen.findByText('Change approved')).toBeInTheDocument();
    const q = queryOf(callsTo(api.calls, 'GET', '/corrections')[0]!);
    expect(q.get('status')).toBe('pending');
    expect(q.get('center_id')).toBe(C1);
  });

  it('TC-COR-005: the person who made a change cannot approve it (four-eyes)', async () => {
    signIn(lead(), {
      'GET /api/v1/corrections': () =>
        jsonResponse(page([{ ...pendingOther, actor_id: ME_ID, actor_name: 'Rahima Khatun' }])),
      'GET /api/v1/history/corrections': () => jsonResponse(names([])),
    });
    renderAt('/staff/corrections/approvals');
    expect(
      await screen.findByText('You made this change. Another approver must decide on it.'),
    ).toBeInTheDocument();
    expect(screen.getByText(/Asked by you/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Approve' })).not.toBeInTheDocument();
  });

  it('TC-COR-005 / BR-ATT-026: a single-staff center may self-approve with a reason', async () => {
    const user = userEvent.setup();
    const mine = { ...pendingOther, actor_id: ME_ID, self_approval_allowed: true };
    const api = signIn(lead(), {
      'GET /api/v1/corrections': () => jsonResponse(page([mine])),
      'GET /api/v1/history/corrections': () => jsonResponse(names([])),
      [`POST /api/v1/corrections/${CORRECTION}/approval`]: () =>
        jsonResponse({ ...mine, approval_status: 'approved' }),
    });
    renderAt('/staff/corrections/approvals');
    await user.click(await screen.findByRole('button', { name: 'Approve my own change' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Approve your own change?' });
    await user.click(within(dialog).getByRole('button', { name: 'Approve' }));
    expect(await within(dialog).findByText('Write 3 to 200 characters.')).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/^Note/), 'Only staff today');
    await user.click(within(dialog).getByRole('button', { name: 'Approve' }));
    await waitFor(() =>
      expect(callsTo(api.calls, 'POST', `/corrections/${CORRECTION}/approval`)[0]?.body).toEqual({
        note: 'Only staff today',
      }),
    );
  });

  it('TC-COR-005: a rejection needs a note; a decision taken meanwhile is explained', async () => {
    const user = userEvent.setup();
    signIn(lead(), {
      'GET /api/v1/corrections': () => jsonResponse(page([pendingOther])),
      'GET /api/v1/history/corrections': () => jsonResponse(names([])),
      [`POST /api/v1/corrections/${CORRECTION}/rejection`]: () =>
        problemResponse('conflict', 409, { code: 'already_decided' }),
    });
    renderAt('/staff/corrections/approvals');
    await user.click(await screen.findByRole('button', { name: 'Reject' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Reject this change?' });
    await user.type(within(dialog).getByLabelText(/^Note/), 'Wrong day');
    await user.click(within(dialog).getByRole('button', { name: 'Reject' }));
    expect(
      await within(dialog).findByText('Someone has already decided on this change.'),
    ).toBeInTheDocument();
  });
});

describe('Close the day (FR-055, UX-022)', () => {
  it('TC-STF-005 / TC-DAY-001: lists who is still here and unresolved visits; departure unknown resolves one', async () => {
    const user = userEvent.setup();
    const api = signIn(staff(), {
      [`GET /api/v1/centers/${C1}/present`]: () => jsonResponse(present([presentItem()])),
      [`GET /api/v1/centers/${C1}/unresolved-visits`]: () =>
        jsonResponse(
          page([
            historySession({
              session_id: '0190a000-0000-7000-8000-000000000802',
              display_name: 'Rafi Hasan',
              short_display_name: 'Rafi',
            }),
          ]),
        ),
      [`GET /api/v1/centers/${C1}/scans`]: () => jsonResponse(page([])),
      [`POST /api/v1/sessions/${SESSION}/resolution`]: () =>
        jsonResponse({ ...historySession(), state: 'incomplete', departure_unknown: true }),
    });
    renderAt('/staff/corrections/close-day');
    expect(await screen.findByText('Still checked in: 1')).toBeInTheDocument();
    expect((await screen.findAllByText('Unresolved visits: 1')).length).toBeGreaterThan(0);
    expect(screen.getByText('Rafi Hasan')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Departure unknown' }));
    const panel = await screen.findByRole('dialog', { name: /Resolve the visit of Ayesha/ });
    await user.selectOptions(within(panel).getByLabelText(/^Reason/), 'forgot_sheet');
    await user.click(within(panel).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(callsTo(api.calls, 'POST', `/sessions/${SESSION}/resolution`)).toHaveLength(1),
    );
    expect(callsTo(api.calls, 'POST', `/sessions/${SESSION}/resolution`)[0]!.body).toMatchObject({
      resolution: 'departure_unknown',
      reason_code: 'forgot_sheet',
      version: 2,
    });
    expect(await screen.findByText('Visit of Ayesha Rahman resolved')).toBeInTheDocument();
  });

  it('TC-STF-005 / FR-055: leave for review posts the decision with a reason; it survives a reload', async () => {
    const user = userEvent.setup();
    const api = signIn(staff(), {
      [`GET /api/v1/centers/${C1}/present`]: [
        () => jsonResponse(present([presentItem()])),
        // After the save (and on any later reload) the server reports the visit as queued.
        () => jsonResponse(present([presentItem({ flags: ['needs_review'], version: 3 })])),
      ],
      [`GET /api/v1/centers/${C1}/unresolved-visits`]: [
        () => jsonResponse(page([])),
        () =>
          jsonResponse(
            page([historySession({ state: 'open', flags: ['needs_review'], version: 3 })]),
          ),
      ],
      [`GET /api/v1/centers/${C1}/scans`]: () => jsonResponse(page([])),
      [`POST /api/v1/sessions/${SESSION}/resolution`]: () =>
        jsonResponse({ ...historySession(), state: 'open', flags: ['needs_review'], version: 3 }),
    });
    renderAt('/staff/corrections/close-day');
    await user.click(await screen.findByRole('button', { name: 'Leave for review' }));
    const panel = await screen.findByRole('dialog', { name: /Resolve the visit of Ayesha/ });
    expect(
      within(panel).getByRole('radio', { name: 'Leave it for the review queue' }),
    ).toBeChecked();
    expect(within(panel).getByText(/goes to the review queue now/)).toBeInTheDocument();
    // A reason is required: nothing is sent without one.
    await user.click(within(panel).getByRole('button', { name: 'Save' }));
    expect(await within(panel).findByText(/Choose a reason/)).toBeInTheDocument();
    expect(callsTo(api.calls, 'POST', `/sessions/${SESSION}/resolution`)).toHaveLength(0);
    await user.selectOptions(within(panel).getByLabelText(/^Reason/), 'other');
    await user.type(
      within(panel).getByRole('textbox', { name: /^Note/ }),
      'Parent will confirm the pick-up time tomorrow',
    );
    await user.click(within(panel).getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(callsTo(api.calls, 'POST', `/sessions/${SESSION}/resolution`)).toHaveLength(1),
    );
    expect(callsTo(api.calls, 'POST', `/sessions/${SESSION}/resolution`)[0]!.body).toEqual({
      resolution: 'leave_for_review',
      reason_code: 'other',
      note: 'Parent will confirm the pick-up time tomorrow',
      version: 2,
    });
    expect(await screen.findByText('Ayesha Rahman left for the review queue')).toBeInTheDocument();
    // The list comes from the server: the queued child is decided (not counted as remaining) but
    // stays listed as still checked in, and it cannot be left for review a second time.
    expect(
      await screen.findByText('Every student still checked in is in the review queue.'),
    ).toBeInTheDocument();
    expect(screen.queryByText('Everyone is checked out.')).not.toBeInTheDocument();
    expect(screen.getByText('In the review queue: 1')).toBeInTheDocument();
    expect(screen.getByText(/1 already in the review queue/)).toBeInTheDocument();
    const here = screen.getByRole('table', { name: 'Still checked in' });
    expect(within(here).getByText('Ayesha Rahman')).toBeInTheDocument();
    expect(within(here).queryByRole('button', { name: 'Leave for review' })).toBeNull();
    expect((await screen.findAllByText('Unresolved visits: 1')).length).toBeGreaterThan(0);
  });

  it('TC-STF-005 / FR-055: a child flagged by the system stays listed; only undecided children count', async () => {
    const user = userEvent.setup();
    signIn(staff(), {
      [`GET /api/v1/centers/${C1}/present`]: () =>
        jsonResponse(
          present([
            presentItem({
              flags: ['presence_uncertain', 'needs_review'],
              presence_uncertain: true,
            }),
            presentItem({
              session_id: '0190a000-0000-7000-8000-000000000803',
              student_id: '0190a000-0000-7000-8000-000000000903',
              display_name: 'Rafi Hasan',
              short_display_name: 'Rafi',
            }),
          ]),
        ),
      [`GET /api/v1/centers/${C1}/unresolved-visits`]: () => jsonResponse(page([])),
      [`GET /api/v1/centers/${C1}/scans`]: () => jsonResponse(page([])),
    });
    renderAt('/staff/corrections/close-day');
    // Rafi is still to decide; Ayesha is in the review queue but is never hidden.
    expect(await screen.findByText('Still checked in: 1')).toBeInTheDocument();
    const here = screen.getByRole('table', { name: 'Still checked in' });
    const rows = within(here).getAllByRole('row');
    const ayesha = rows.find((r) => within(r).queryByText('Ayesha Rahman'))!;
    const rafi = rows.find((r) => within(r).queryByText('Rafi Hasan'))!;
    expect(within(ayesha).queryByRole('button', { name: 'Leave for review' })).toBeNull();
    expect(within(ayesha).getByRole('button', { name: 'Departure unknown' })).toBeInTheDocument();
    expect(screen.getByText(/1 already in the review queue/)).toBeInTheDocument();
    // An open visit not yet in the queue offers leave for review, and no direct void (the server
    // only voids an unresolved visit here).
    await user.click(within(rafi).getByRole('button', { name: 'Leave for review' }));
    const panel = await screen.findByRole('dialog', { name: /Resolve the visit of Rafi/ });
    expect(
      within(panel).getByRole('radio', { name: 'Leave it for the review queue' }),
    ).toBeChecked();
    expect(within(panel).queryByRole('radio', { name: /did not happen/ })).toBeNull();
  });

  it('TC-STF-005 / FR-055: a visit already in the review queue cannot be left for review again', async () => {
    const user = userEvent.setup();
    signIn(staff(), {
      [`GET /api/v1/centers/${C1}/present`]: () => jsonResponse(present([presentItem()])),
      [`GET /api/v1/centers/${C1}/unresolved-visits`]: () => jsonResponse(page([])),
      [`GET /api/v1/centers/${C1}/scans`]: () => jsonResponse(page([])),
      [`POST /api/v1/sessions/${SESSION}/resolution`]: () =>
        problemResponse('conflict', 409, { code: 'already_in_review' }),
    });
    renderAt('/staff/corrections/close-day');
    await user.click(await screen.findByRole('button', { name: 'Leave for review' }));
    const panel = await screen.findByRole('dialog', { name: /Resolve the visit of Ayesha/ });
    await user.selectOptions(within(panel).getByLabelText(/^Reason/), 'missed_scan');
    await user.click(within(panel).getByRole('button', { name: 'Save' }));
    expect(
      await within(panel).findByText('This visit is already in the review queue.'),
    ).toBeInTheDocument();
  });
});

describe('Reporting months (FR-051, FR-090)', () => {
  it('TC-COR-006: a Center Lead locks an ended month; reopening is HQ only', async () => {
    const user = userEvent.setup();
    const api = signIn(lead(), {
      'GET /api/v1/reporting-periods': () =>
        jsonResponse({
          items: [
            period(),
            period({
              month: '2026-09',
              state: 'locked',
              locked_at: NOW,
              changed_after_reporting: 2,
              lock_due: false,
              version: 3,
            }),
          ],
        }),
      [`POST /api/v1/centers/${C1}/reporting-periods/2026-10/lock`]: () =>
        jsonResponse(period({ state: 'locked', locked_at: NOW, version: 2, lock_due: false })),
    });
    renderAt('/staff/corrections/periods');
    expect(await screen.findByText('Lock due')).toBeInTheDocument();
    expect(screen.getByText('Only HQ can reopen')).toBeInTheDocument();
    expect(screen.getByText('2 changes')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Lock / }));
    const dialog = await screen.findByRole('alertdialog', { name: /^Lock .*\?$/ });
    await user.click(within(dialog).getByRole('button', { name: 'Lock month' }));
    await waitFor(() =>
      expect(
        callsTo(api.calls, 'POST', `/centers/${C1}/reporting-periods/2026-10/lock`)[0]?.body,
      ).toEqual({ version: 1 }),
    );
  });

  it('TC-COR-006: HQ reopens a locked month with a reason of at least 10 characters', async () => {
    const user = userEvent.setup();
    const api = signIn(hq(), {
      'GET /api/v1/reporting-periods': () =>
        jsonResponse({
          items: [
            period({
              month: '2026-09',
              state: 'locked',
              locked_at: NOW,
              version: 3,
              lock_due: false,
            }),
          ],
        }),
      [`POST /api/v1/centers/${C1}/reporting-periods/2026-09/unlock`]: () =>
        jsonResponse(period({ month: '2026-09', version: 4, lock_due: false })),
    });
    renderAt('/staff/corrections/periods');
    await user.click(await screen.findByRole('button', { name: /^Reopen / }));
    const dialog = await screen.findByRole('alertdialog', { name: /^Reopen .*\?$/ });
    await user.type(within(dialog).getByLabelText(/^Note/), 'short');
    await user.click(within(dialog).getByRole('button', { name: 'Reopen month' }));
    expect(await within(dialog).findByText('Write 10 to 200 characters.')).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText(/^Note/), ' - AB report was wrong');
    await user.click(within(dialog).getByRole('button', { name: 'Reopen month' }));
    await waitFor(() =>
      expect(
        callsTo(api.calls, 'POST', `/centers/${C1}/reporting-periods/2026-09/unlock`)[0]?.body,
      ).toEqual({ version: 3, note: 'short - AB report was wrong' }),
    );
  });
});

describe('Paper back-entry (FR-105)', () => {
  it('TC-FR-013: registers a sheet and opens it', async () => {
    const user = userEvent.setup();
    const api = signIn(lead(), {
      [`GET /api/v1/centers/${C1}/paper-incidents`]: () => jsonResponse(page([])),
      [`POST /api/v1/centers/${C1}/paper-incidents`]: () => jsonResponse(incident(), 201),
      [`GET /api/v1/paper-incidents/${INCIDENT}`]: () => jsonResponse(incident()),
    });
    renderAt('/staff/corrections/paper');
    await user.type(await screen.findByLabelText(/^Sheet number/), '!bad');
    await user.click(screen.getByRole('button', { name: 'Register sheet' }));
    expect(await screen.findByText(/Use letters, digits/)).toBeInTheDocument();
    await user.clear(screen.getByLabelText(/^Sheet number/));
    await user.type(screen.getByLabelText(/^Sheet number/), 'PS-17');
    await user.click(screen.getByRole('button', { name: 'Register sheet' }));
    expect(await screen.findByRole('heading', { name: 'Paper sheet PS-17' })).toBeInTheDocument();
    expect(callsTo(api.calls, 'POST', `/centers/${C1}/paper-incidents`)[0]!.body).toMatchObject({
      incident_ref: 'PS-17',
    });
  });

  it('TC-FR-013 / TC-BK-007: checks rows (dry run), asks keep-or-correct for a match, then saves', async () => {
    const user = userEvent.setup();
    const existing = {
      session_id: SESSION,
      state: 'closed',
      arrival_time: `${DAY}T03:00:00.000Z`,
      departure_time: `${DAY}T10:00:00.000Z`,
      version: 7,
    };
    const result = (outcome: string, extra: Record<string, unknown> = {}) => ({
      incident_id: INCIDENT,
      dry_run: outcome === 'would_create' || outcome === 'needs_decision',
      results: [
        {
          row_ref: '1',
          outcome,
          correction_ids: [],
          session_id: null,
          existing_session: null,
          errors: [],
          ...extra,
        },
      ],
    });
    const api = signIn(lead(), {
      [`GET /api/v1/paper-incidents/${INCIDENT}`]: () => jsonResponse(incident()),
      'GET /api/v1/students': () => jsonResponse(page([student()])),
      [`POST /api/v1/paper-incidents/${INCIDENT}/entries`]: [
        () => jsonResponse(result('needs_decision', { existing_session: existing })),
        () =>
          jsonResponse(result('corrected', { correction_ids: [CORRECTION], session_id: SESSION })),
      ],
    });
    renderAt(`/staff/corrections/paper/${INCIDENT}`);
    await screen.findByRole('heading', { name: 'Paper sheet PS-17' });
    const row = screen.getByRole('group', { name: 'Row 1' });
    await user.type(within(row).getByLabelText(/^Student/), 'Ayesha');
    await user.click(within(row).getByRole('button', { name: 'Find' }));
    await user.click(await within(row).findByRole('radio', { name: /Ayesha Rahman/ }));
    await user.type(within(row).getByLabelText(/^Check-in time/), '09:00');
    await user.type(within(row).getByLabelText(/^Check-out time/), '17:00');

    await user.click(screen.getByRole('button', { name: 'Check rows' }));
    expect(await screen.findByText('Choose keep or correct')).toBeInTheDocument();
    const first = callsTo(api.calls, 'POST', `/paper-incidents/${INCIDENT}/entries`)[0]!;
    expect(first.body).toMatchObject({
      dry_run: true,
      reason_code: 'paper_fallback',
      rows: [
        {
          row_ref: '1',
          student_id: S1,
          arrival_time: `${DAY}T03:00:00.000Z`,
          departure_time: `${DAY}T11:00:00.000Z`,
        },
      ],
    });

    await user.click(screen.getByRole('button', { name: 'Save rows (1)' }));
    expect(
      await screen.findByText('Choose to keep the existing record or correct it.'),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: 'Correct it with the sheet’s times' }));
    await user.click(screen.getByRole('button', { name: 'Save rows (1)' }));
    await waitFor(() =>
      expect(callsTo(api.calls, 'POST', `/paper-incidents/${INCIDENT}/entries`)).toHaveLength(2),
    );
    expect(
      callsTo(api.calls, 'POST', `/paper-incidents/${INCIDENT}/entries`)[1]!.body,
    ).toMatchObject({
      dry_run: false,
      rows: [{ row_ref: '1', decision: 'correct', existing_session_id: SESSION, version: 7 }],
    });
    expect(await screen.findByText('Existing record corrected')).toBeInTheDocument();
    expect(await screen.findByText('1 of 1 rows saved')).toBeInTheDocument();
  });
});

describe('Reviewer fixes (WP-D5 review)', () => {
  it('NFR-074 / UX-023 / TC-E2E-002 (UI part): a missed check-out is corrected from Close the day in at most 5 actions', async () => {
    const user = userEvent.setup();
    const api = signIn(staff(), {
      [`GET /api/v1/centers/${C1}/present`]: [
        () => jsonResponse(present([presentItem()])),
        () => jsonResponse(present([])),
      ],
      [`GET /api/v1/centers/${C1}/unresolved-visits`]: () => jsonResponse(page([])),
      [`GET /api/v1/centers/${C1}/scans`]: () => jsonResponse(page([])),
      [`POST /api/v1/sessions/${SESSION}/resolution`]: () =>
        jsonResponse({ ...historySession(), state: 'closed', flags: [] }),
    });
    renderAt('/staff/corrections/close-day');
    let actions = 0;
    const act = async (step: () => Promise<void>) => {
      actions += 1;
      await step();
    };
    const addCheckOut = await screen.findByRole('button', { name: 'Add check-out for Ayesha' });
    await act(() => user.click(addCheckOut));
    const panel = await screen.findByRole('dialog', { name: /Resolve the visit of Ayesha/ });
    await act(() => user.type(within(panel).getByLabelText(/^Check-out time/), '17:00'));
    await act(() => user.selectOptions(within(panel).getByLabelText(/^Reason/), 'missed_scan'));
    await act(() => user.click(within(panel).getByRole('button', { name: 'Save' })));
    await waitFor(() =>
      expect(callsTo(api.calls, 'POST', `/sessions/${SESSION}/resolution`)).toHaveLength(1),
    );
    expect(actions).toBeLessThanOrEqual(5);
    expect(callsTo(api.calls, 'POST', `/sessions/${SESSION}/resolution`)[0]!.body).toMatchObject({
      resolution: 'departure_known',
      source: 'staff',
      reason_code: 'missed_scan',
      departure_time: `${DAY}T11:00:00.000Z`,
      version: 2,
    });
    expect(await screen.findByText('Visit of Ayesha Rahman resolved')).toBeInTheDocument();
  });

  it('FR-105 / TC-BK-007: a keep-or-correct choice survives a dry run and is sent with the real save', async () => {
    const user = userEvent.setup();
    const existing = {
      session_id: SESSION,
      state: 'closed',
      arrival_time: `${DAY}T03:00:00.000Z`,
      departure_time: `${DAY}T10:00:00.000Z`,
      version: 7,
    };
    const result = (dry: boolean, outcome: string, extra: Record<string, unknown> = {}) => ({
      incident_id: INCIDENT,
      dry_run: dry,
      results: [
        {
          row_ref: '1',
          outcome,
          correction_ids: [],
          session_id: null,
          existing_session: existing,
          errors: [],
          ...extra,
        },
      ],
    });
    const api = signIn(lead(), {
      [`GET /api/v1/paper-incidents/${INCIDENT}`]: () => jsonResponse(incident()),
      'GET /api/v1/students': () => jsonResponse(page([student()])),
      [`POST /api/v1/paper-incidents/${INCIDENT}/entries`]: [
        () => jsonResponse(result(true, 'needs_decision')),
        // A dry run with a decision answers what WOULD happen ('kept'); nothing was saved.
        () => jsonResponse(result(true, 'kept')),
        () => jsonResponse(result(false, 'kept', { session_id: SESSION })),
      ],
    });
    renderAt(`/staff/corrections/paper/${INCIDENT}`);
    await screen.findByRole('heading', { name: 'Paper sheet PS-17' });
    const row = screen.getByRole('group', { name: 'Row 1' });
    await user.type(within(row).getByLabelText(/^Student/), 'Ayesha');
    await user.click(within(row).getByRole('button', { name: 'Find' }));
    await user.click(await within(row).findByRole('radio', { name: /Ayesha Rahman/ }));
    await user.type(within(row).getByLabelText(/^Check-in time/), '09:00');

    await user.click(screen.getByRole('button', { name: 'Check rows' }));
    await user.click(await screen.findByRole('radio', { name: 'Keep the existing record' }));
    await user.click(screen.getByRole('button', { name: 'Check rows' }));
    expect(await screen.findByText('Existing record kept')).toBeInTheDocument();
    // The dry run saved nothing: the row is still open for saving and keeps its choice.
    const save = screen.getByRole('button', { name: 'Save rows (1)' });
    expect(save).toBeEnabled();
    expect(screen.getByRole('radio', { name: 'Keep the existing record' })).toBeChecked();
    await user.click(save);
    await waitFor(() =>
      expect(callsTo(api.calls, 'POST', `/paper-incidents/${INCIDENT}/entries`)).toHaveLength(3),
    );
    const calls = callsTo(api.calls, 'POST', `/paper-incidents/${INCIDENT}/entries`);
    expect(calls[1]!.body).toMatchObject({
      dry_run: true,
      rows: [{ row_ref: '1', decision: 'keep', existing_session_id: SESSION }],
    });
    expect(calls[2]!.body).toMatchObject({
      dry_run: false,
      rows: [{ row_ref: '1', decision: 'keep', existing_session_id: SESSION }],
    });
    expect(await screen.findByText('1 of 1 rows saved')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Save rows/ })).toBeDisabled();
  });
});

describe('device activity labels', () => {
  it('FR-013 a dropped repeat scan is named in the station activity (en and bn)', () => {
    const en = (k: Parameters<typeof translate>[1]) => translate('en', k);
    const bn = (k: Parameters<typeof translate>[1]) => translate('bn', k);
    expect(deviceEventLabel(en, 'duplicate_dropped')).toBe('Repeated scan dropped (already saved)');
    expect(deviceEventLabel(bn, 'duplicate_dropped')).toBe(
      translate('bn', 'hist.device.duplicate_dropped'),
    );
    expect(deviceEventLabel(en, 'something_new')).toBe('Station event');
  });
});
