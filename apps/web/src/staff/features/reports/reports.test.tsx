import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { todayBusinessDate } from '../../../shared/format/index.ts';
import { jsonResponse, problemResponse } from '../../../test/helpers.tsx';
import {
  C1,
  C2,
  callsTo,
  meFor,
  queryOf,
  renderAt,
  S1,
  S2,
  setupHarness,
  signIn,
  teardownHarness,
} from '../admin/testing.tsx';
import { exportFileName, rangeDays, readFilters } from './catalog.ts';

beforeEach(setupHarness);
afterEach(teardownHarness);

const NOW = '2026-12-01T04:00:00.000Z';
const TODAY = todayBusinessDate(new Date(), 'Asia/Dhaka');
const ID = (n: number) => `0190a000-0000-7000-8000-${String(n).padStart(12, '0')}`;

function visit(over: Record<string, unknown> = {}) {
  return {
    session_id: ID(9001),
    student_id: S1,
    center_id: C1,
    business_date: '2026-12-01',
    display_name: 'Ayesha Rahman',
    short_display_name: 'Ayesha',
    arrival: { event_id: ID(8001), time: '2026-12-01T10:00:00.000Z', source: 'scan' },
    departure: { event_id: ID(8002), time: '2026-12-01T11:07:59.000Z', source: 'scan' },
    state: 'closed',
    flags: [],
    duration_minutes: 67,
    so_far_min: null,
    departure_unknown: false,
    presence_uncertain: false,
    gaps: [],
    version: 1,
    updated_at: NOW,
    student_number: 'BKL-0001',
    source_mark: 'scanned',
    assisted: false,
    correction_count: 0,
    duration_seconds: 4079,
    ...over,
  };
}

function dailyRegister(over: Record<string, unknown> = {}) {
  return {
    center_id: C1,
    business_date: '2026-12-01',
    program_id: null,
    generated_at: NOW,
    provisional: true,
    totals: {
      visits: 3,
      unique_students: 2,
      open: 0,
      closed: 2,
      incomplete: 1,
      voided: 0,
      unresolved: 1,
      total_minutes: 127,
      by_source: { scanned: 2, manual: 1, corrected: 0, synced_late: 0 },
      assisted: 0,
    },
    items: [
      visit(),
      visit({
        session_id: ID(9002),
        arrival: { event_id: ID(8003), time: '2026-12-01T12:00:00.000Z', source: 'scan' },
        departure: { event_id: ID(8004), time: '2026-12-01T13:00:30.000Z', source: 'scan' },
        duration_seconds: 3630,
        flags: ['second_visit'],
      }),
      visit({
        session_id: ID(9003),
        student_id: S2,
        display_name: 'Rafiq Islam',
        student_number: null,
        departure: null,
        state: 'incomplete',
        flags: ['manual', 'departure_not_recorded'],
        source_mark: 'manual',
        duration_seconds: null,
        duration_minutes: null,
      }),
    ],
    next_cursor: null,
    ...over,
  };
}

function correctionLogItem(over: Record<string, unknown> = {}) {
  return {
    correction_id: ID(7001),
    center_id: C1,
    created_at: '2026-11-20T09:00:00.000Z',
    type: 'add_departure',
    student_id: S1,
    student_display_name: 'Ayesha Rahman',
    session_id: ID(9001),
    business_date: '2026-11-19',
    before: {
      session_id: ID(9001),
      state: 'incomplete',
      arrival_time: '2026-11-19T10:00:00.000Z',
      departure_time: null,
    },
    after: {
      session_id: ID(9001),
      state: 'closed',
      arrival_time: '2026-11-19T10:00:00.000Z',
      departure_time: '2026-11-19T11:30:00.000Z',
    },
    reason_code: 'missed_scan',
    note: 'Left with mother',
    source: 'staff',
    source_ref: null,
    actor: { user_id: ID(601), display_name: 'Karim Uddin' },
    approval_status: 'approved',
    approver: { user_id: ID(602), display_name: 'Nasrin Akter' },
    decided_at: '2026-11-20T10:00:00.000Z',
    self_approval: false,
    period_state: 'open',
    period_month: '2026-11',
    applied_at: '2026-11-20T10:00:00.000Z',
    reverses: null,
    ...over,
  };
}

function summary(over: Record<string, unknown> = {}) {
  return {
    schema_version: 'attendance.summary.v1',
    center_id: C1,
    month: '2026-11',
    revision: 3,
    generated_at: NOW,
    latest_revision: 3,
    status: 'provisional',
    provisional: true,
    period_state: 'open',
    count_incomplete_as_attended: true,
    totals: { students: 2, sessions: 14, total_minutes: 905, unresolved: 1 },
    program_id: null,
    items: [
      {
        student_id: S1,
        display_name: 'Ayesha Rahman',
        student_number: 'BKL-0001',
        attended_days: 8,
        sessions: 9,
        total_minutes: 610,
        total_seconds: 36630,
        unresolved: 0,
        provisional: false,
      },
      {
        student_id: S2,
        display_name: 'Rafiq Islam',
        student_number: null,
        attended_days: 5,
        sessions: 5,
        total_minutes: 295,
        total_seconds: 17700,
        unresolved: 1,
        provisional: true,
      },
    ],
    next_cursor: null,
    ...over,
  };
}

function exportResource(over: Record<string, unknown> = {}) {
  return {
    export_id: ID(5001),
    report: 'monthly_summary',
    center_id: C1,
    format: 'csv',
    schema_version: 'attendance.summary.v1',
    filters: { month: '2026-11' },
    file_name: 'DHK-01_monthly-summary_2026-11_provisional.csv',
    row_count: 2,
    provisional: true,
    created_at: NOW,
    expires_at: '2099-01-01T00:00:00.000Z',
    expired: false,
    download_count: 0,
    download_url: `/api/v1/exports/${ID(5001)}/file`,
    ...over,
  };
}

function changeItem() {
  return {
    correction_id: ID(7100),
    center_id: C1,
    type: 'replace_time',
    student_id: S1,
    session_id: ID(9001),
    business_date: '2026-10-15',
    target_ids: [],
    before: { state: 'closed', arrival_time: '2026-10-15T10:00:00.000Z' },
    after: { state: 'closed', arrival_time: '2026-10-15T09:30:00.000Z' },
    reason_code: 'staff_error',
    note: null,
    source: 'staff',
    source_ref: null,
    actor_id: ID(601),
    actor_name: 'Karim Uddin',
    created_at: NOW,
    approval_status: 'approved',
    approval_reason: 'period_locked',
    approver_roles: ['hq_admin'],
    self_approval_allowed: false,
    approval: {
      decision: 'approved',
      approver_id: ID(603),
      approver_name: 'HQ Admin',
      decided_at: NOW,
      self_approval: false,
      note: null,
    },
    period_state: 'locked',
    period_month: '2026-10',
    changed_after_reporting: true,
    application: {
      session_id: ID(9001),
      session_version: 2,
      period_state: 'locked',
      applied_at: NOW,
      applied_by: ID(603),
    },
    reverses: null,
    reversed_by: null,
    undo_until: null,
    student_display_name: 'Ayesha Rahman',
    student_number: 'BKL-0001',
  };
}

const lead = (over = {}) => meFor(['center_lead'], { mfa_state: 'verified', ...over });

describe('reports page (W19): picker, permissions and states', () => {
  it('TC-RPT-001 FR-084 center staff see only the Daily Register with visits and unique students apart', async () => {
    const m = signIn(meFor(['center_staff']), {
      'GET /api/v1/reports/daily-register': () => jsonResponse(dailyRegister()),
    });
    renderAt('/staff/reports');
    expect(await screen.findByRole('heading', { level: 1, name: 'Reports' })).toBeInTheDocument();
    const tabs = screen.getAllByRole('tab');
    expect(tabs.map((t) => t.textContent)).toEqual(['Daily register']);

    const table = await screen.findByRole('table', { name: /Daily register/ });
    expect(within(table).getByRole('rowheader', { name: /Rafiq Islam/ })).toBeInTheDocument();
    expect(
      within(table)
        .getAllByRole('columnheader')
        .map((h) => h.textContent),
    ).toEqual(
      expect.arrayContaining([
        expect.stringContaining('Check-in'),
        expect.stringContaining('Time at center'),
        expect.stringContaining('Status'),
        expect.stringContaining('Source'),
      ]),
    );
    // Per-visit time in whole minutes rounded down (4079 s -> 1 h 07 min); missing is '- no data'.
    expect(await within(table).findByText('1 h 07 min')).toBeInTheDocument();
    expect(within(table).getAllByText('- no data').length).toBeGreaterThan(0);
    expect(within(table).getAllByText('Added by staff').length).toBe(2); // source mark and mark

    const totals = screen.getByRole('region', { name: 'Totals' });
    expect(within(totals).getByText('Visits').nextSibling).toHaveTextContent('3');
    expect(within(totals).getByText('Unique students').nextSibling).toHaveTextContent('2');
    expect(within(totals).getByText('Complete').nextSibling).toHaveTextContent('2 of 3');
    // Server total (seconds summed, rounded once) - not a sum of rounded rows.
    expect(within(totals).getByText('Total time of complete visits').nextSibling).toHaveTextContent(
      '2 h 07 min',
    );
    expect(
      screen.getByText(/Provisional: some visits of this day still need review \(1\)/),
    ).toBeVisible();

    // Center Staff cannot export (DOC-019 §17) but may print.
    expect(screen.queryByRole('button', { name: 'Export' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Print view' })).toHaveAttribute(
      'href',
      `/staff/reports/print?report=daily_register&date=${TODAY}`,
    );
    const q = queryOf(callsTo(m.calls, 'GET', '/reports/daily-register')[0]!);
    expect(q.get('center_id')).toBe(C1);
    expect(q.get('date')).toBe(TODAY);
  });

  it('FR-072 a role without center reports (HQ viewer, FR-091 deferred) is told so', async () => {
    signIn(meFor(['hq_viewer'], { all_centers: true }), {});
    renderAt('/staff/reports');
    expect(
      await screen.findByRole('heading', { name: 'No center reports for your role' }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('tab')).not.toBeInTheDocument();
  });

  it('FR-072 a report in the URL the role may not open falls back to a permitted one', async () => {
    const m = signIn(meFor(['center_staff']), {
      'GET /api/v1/reports/daily-register': () => jsonResponse(dailyRegister()),
    });
    renderAt('/staff/reports?report=corrections_log');
    expect(await screen.findByRole('table', { name: /Daily register/ })).toBeInTheDocument();
    expect(callsTo(m.calls, 'GET', '/reports/corrections-log')).toHaveLength(0);
  });

  it('API-005 an out-of-scope center (404) shows the error with a retry, then recovers', async () => {
    const user = userEvent.setup();
    signIn(meFor(['center_staff']), {
      'GET /api/v1/reports/daily-register': [
        () => problemResponse('not-found', 404),
        () => jsonResponse(dailyRegister({ items: [], provisional: false })),
      ],
    });
    renderAt('/staff/reports');
    expect(await screen.findByText(/The report could not be loaded/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No visits on this day.')).toBeInTheDocument();
    expect(screen.getByText('Final')).toBeInTheDocument();
  });

  it('FR-084 sorts the loaded rows by a column and filters them by name on the page', async () => {
    const user = userEvent.setup();
    signIn(meFor(['center_staff']), {
      'GET /api/v1/reports/daily-register': () => jsonResponse(dailyRegister()),
    });
    renderAt('/staff/reports');
    const table = await screen.findByRole('table', { name: /Daily register/ });
    const names = () =>
      within(table)
        .getAllByRole('rowheader')
        .map((r) => r.textContent);
    await user.click(within(table).getByRole('button', { name: /Time at center/ }));
    expect(within(table).getByRole('columnheader', { name: /Time at center/ })).toHaveAttribute(
      'aria-sort',
      'ascending',
    );
    expect(names()[0]).toContain('Ayesha'); // 3630 s before 4079 s, missing last
    expect(names()[2]).toContain('Rafiq');

    await user.type(screen.getByRole('searchbox', { name: /Find a student/ }), 'rafiq');
    expect(names()).toHaveLength(1);
    await user.clear(screen.getByRole('searchbox', { name: /Find a student/ }));
    await user.type(screen.getByRole('searchbox', { name: /Find a student/ }), 'zzz');
    expect(screen.getByText('No student on this page matches “zzz”.')).toBeInTheDocument();
  });

  it('API-008 pages forward and back with the opaque cursor', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['center_staff']), {
      'GET /api/v1/reports/daily-register': (req) =>
        queryOf(req).get('cursor') === 'c2'
          ? jsonResponse(dailyRegister({ items: [visit({ session_id: ID(9100) })] }))
          : jsonResponse(dailyRegister({ next_cursor: 'c2' })),
    });
    renderAt('/staff/reports');
    await screen.findByRole('table', { name: /Daily register/ });
    await user.click(await screen.findByRole('button', { name: 'Next page' }));
    await waitFor(() => expect(screen.getByText('Page 2')).toBeInTheDocument());
    const calls = callsTo(m.calls, 'GET', '/reports/daily-register');
    expect(queryOf(calls[calls.length - 1]!).get('cursor')).toBe('c2');
    await user.click(screen.getByRole('button', { name: 'Previous page' }));
    await waitFor(() => expect(screen.getByText('Page 1')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();
  });

  it('FR-106 shows the report in Bangla with Bangla digits', async () => {
    localStorage.setItem('bkl.locale', 'bn');
    signIn(meFor(['center_staff'], { locale: 'bn' }), {
      'GET /api/v1/reports/daily-register': () => jsonResponse(dailyRegister()),
    });
    renderAt('/staff/reports');
    expect(await screen.findByRole('tab', { name: 'দৈনিক রেজিস্টার' })).toBeInTheDocument();
    const totals = await screen.findByRole('region', { name: 'মোট' });
    expect(within(totals).getByText('আলাদা শিক্ষার্থী').nextSibling).toHaveTextContent('২');
    expect(screen.getAllByText('অস্থায়ী').length).toBeGreaterThan(0);
  });
});

describe('center reports for the Center Lead (FR-085..FR-090)', () => {
  it('TC-DAY-001 FR-085 lists unresolved visits oldest first with age and reason', async () => {
    signIn(lead(), {
      'GET /api/v1/reports/unresolved-visits': () =>
        jsonResponse({
          center_id: C1,
          generated_at: NOW,
          total: 1,
          items: [
            {
              ...visit({
                state: 'incomplete',
                departure: null,
                duration_seconds: null,
                flags: ['departure_not_recorded'],
              }),
              age_days: 2,
              age_hours: 50,
              reasons: ['departure_not_recorded'],
            },
          ],
          next_cursor: null,
        }),
    });
    renderAt('/staff/reports?report=unresolved_visits');
    const table = await screen.findByRole('table', { name: /Unresolved visits/ });
    expect(await within(table).findByText('2 days (50 h)')).toBeInTheDocument();
    expect(within(table).getAllByText('Departure not recorded').length).toBeGreaterThan(0);
    const totals = screen.getByRole('region', { name: 'Totals' });
    expect(within(totals).getByText('Visits waiting for review').nextSibling).toHaveTextContent(
      '1',
    );
  });

  it('TC-RPT-002 FR-086 corrections log shows before/after, actor, reason and approval', async () => {
    const user = userEvent.setup();
    const m = signIn(lead(), {
      'GET /api/v1/reports/corrections-log': () =>
        jsonResponse({
          center_id: C1,
          from: '2026-11-01',
          to: '2026-11-30',
          items: [
            correctionLogItem(),
            correctionLogItem({
              correction_id: ID(7002),
              type: 'void',
              approval_status: 'pending',
              approver: null,
              decided_at: null,
              applied_at: null,
              period_state: 'locked',
              source: 'paper',
              source_ref: 'SHEET-7',
            }),
          ],
          next_cursor: null,
        }),
    });
    renderAt('/staff/reports?report=corrections_log&from=2026-11-01&to=2026-11-30');
    const table = await screen.findByRole('table', { name: /Corrections log/ });
    await within(table).findAllByText('Left with mother');
    const row = within(table).getAllByRole('row')[1]!;
    expect(within(row).getByText('Check-out added')).toBeInTheDocument();
    expect(within(row).getByText('Missed scan')).toBeInTheDocument();
    expect(within(row).getByText('Left with mother')).toBeInTheDocument();
    expect(within(row).getByText('Karim Uddin')).toBeInTheDocument();
    expect(within(row).getByText('Approved')).toBeInTheDocument();
    expect(within(row).getByText(/Nasrin Akter/)).toBeInTheDocument();
    // Before has no check-out, after has one; both show status.
    expect(within(row).getByText('Needs review')).toBeInTheDocument();
    expect(within(row).getByText('Complete')).toBeInTheDocument();
    const second = within(table).getAllByRole('row')[2]!;
    expect(within(second).getByText('Waiting for approval')).toBeInTheDocument();
    expect(within(second).getByText('Paper sheet SHEET-7')).toBeInTheDocument();
    expect(within(second).getByText('Changed after reporting')).toBeInTheDocument();
    expect(screen.getByText(/some corrections are still waiting for approval/)).toBeVisible();
    const q = queryOf(callsTo(m.calls, 'GET', '/reports/corrections-log')[0]!);
    expect([q.get('from'), q.get('to')]).toEqual(['2026-11-01', '2026-11-30']);

    // A reversed range is refused before any request (DOC-010 §21).
    const before = callsTo(m.calls, 'GET', '/reports/corrections-log').length;
    const from = screen.getByLabelText(/^From/);
    await user.clear(from);
    await user.type(from, '2026-12-01');
    await user.click(screen.getByRole('button', { name: 'Show report' }));
    expect(
      await screen.findByText('The first day must be on or before the last day.'),
    ).toBeInTheDocument();
    expect(callsTo(m.calls, 'GET', '/reports/corrections-log')).toHaveLength(before);

    // Filter by approval state.
    await user.clear(from);
    await user.type(from, '2026-11-01');
    await user.selectOptions(screen.getByRole('combobox', { name: 'Approval' }), 'pending');
    await user.click(screen.getByRole('button', { name: 'Show report' }));
    await waitFor(() => {
      const calls = callsTo(m.calls, 'GET', '/reports/corrections-log');
      expect(queryOf(calls[calls.length - 1]!).get('approval_status')).toBe('pending');
    });
  });

  it('TC-RPT-002 FR-087 rejected scans show time, station, reason and only the masked code', async () => {
    const user = userEvent.setup();
    const m = signIn(lead(), {
      'GET /api/v1/reports/rejected-scans': () =>
        jsonResponse({
          center_id: C1,
          from: '2026-11-01',
          to: '2026-11-30',
          counts: { unknown: 1, revoked: 0, inactive: 0, other_center: 1 },
          items: [
            {
              scan_id: ID(4001),
              occurred_at: '2026-11-10T10:00:00.000Z',
              received_at: '2026-11-10T10:00:01.000Z',
              device_id: ID(3001),
              device_label: 'Front desk',
              outcome: 'unknown',
              reason: 'unknown credential',
              value_masked: '•••123',
              offline: false,
            },
            {
              scan_id: ID(4002),
              occurred_at: '2026-11-11T10:00:00.000Z',
              received_at: '2026-11-11T10:05:00.000Z',
              device_id: ID(3001),
              device_label: null,
              outcome: 'other_center',
              reason: null,
              value_masked: '•••777',
              offline: true,
            },
          ],
          next_cursor: null,
        }),
    });
    renderAt('/staff/reports?report=rejected_scans&from=2026-11-01&to=2026-11-30');
    const table = await screen.findByRole('table', { name: /Rejected scans/ });
    expect(await within(table).findByText('•••123')).toBeInTheDocument();
    expect(within(table).getByText('Front desk')).toBeInTheDocument();
    expect(within(table).getByText('Unnamed station')).toBeInTheDocument();
    expect(within(table).getByText('Unknown worksheet code')).toBeInTheDocument();
    expect(within(table).getByText('Student belongs to another center')).toBeInTheDocument();
    const totals = screen.getByRole('region', { name: 'Totals' });
    expect(within(totals).getByText('Rejected scans').nextSibling).toHaveTextContent('2');

    await user.selectOptions(screen.getByRole('combobox', { name: 'Reason' }), 'revoked');
    await user.click(screen.getByRole('button', { name: 'Show report' }));
    await waitFor(() => {
      const calls = callsTo(m.calls, 'GET', '/reports/rejected-scans');
      expect(queryOf(calls[calls.length - 1]!).get('outcome')).toBe('revoked');
    });
  });

  it('TC-RPT-003 FR-088 FR-115 monthly summary: per-student figures, provisional, revision, lock', async () => {
    const user = userEvent.setup();
    const m = signIn(lead(), {
      'GET /api/v1/attendance-summaries': (req) =>
        queryOf(req).get('revision') === '2'
          ? jsonResponse(summary({ revision: 2 }))
          : jsonResponse(summary()),
      'POST /api/v1/attendance-summaries/regeneration': () =>
        jsonResponse({
          schema_version: 'attendance.summary.v1',
          center_id: C1,
          month: '2026-11',
          revision: 4,
          generated_at: NOW,
          changed: true,
          students: 2,
          unresolved: 1,
        }),
    });
    renderAt('/staff/reports?report=monthly_summary&month=2026-11');
    const table = await screen.findByRole('table', { name: /Monthly student summary/ });
    const rafiq = (await within(table).findByRole('rowheader', { name: /Rafiq Islam/ })).closest(
      'tr',
    )!;
    expect(within(rafiq).getByText('4 h 55 min')).toBeInTheDocument();
    expect(within(rafiq).getAllByText('5')).toHaveLength(2);
    const totals = screen.getByRole('region', { name: 'Totals' });
    expect(within(totals).getByText('Total time of complete visits').nextSibling).toHaveTextContent(
      '15 h 05 min',
    );
    expect(within(totals).getByText('Unresolved').nextSibling).toHaveTextContent('1 of 14');
    expect(screen.getByText(/Provisional: the month has not ended/)).toBeVisible();
    expect(screen.getByText('Month not locked')).toBeInTheDocument();
    expect(screen.getByText('Revision 3 of 3')).toBeInTheDocument();
    expect(
      screen.getByText('Visits without a recorded departure count as attended days.'),
    ).toBeInTheDocument();

    await user.selectOptions(screen.getByRole('combobox', { name: 'Revision' }), '2');
    expect(await screen.findByText(/You are looking at an older revision/)).toBeInTheDocument();
    const calls = callsTo(m.calls, 'GET', '/attendance-summaries');
    expect(queryOf(calls[calls.length - 1]!).get('revision')).toBe('2');

    await user.click(screen.getByRole('button', { name: 'Recalculate now' }));
    await waitFor(() =>
      expect(callsTo(m.calls, 'POST', '/attendance-summaries/regeneration')).toHaveLength(1),
    );
    const post = callsTo(m.calls, 'POST', '/attendance-summaries/regeneration')[0]!;
    expect(post.body).toEqual({ center_id: C1, month: '2026-11' });
    expect(post.headers.get('X-CSRF-Token')).toBe('csrf-abc');
    expect(await screen.findByText('Recalculated. Revision 4 is now current.')).toBeInTheDocument();
  });

  it('TC-COR-006 FR-090 changed-after-reporting lists changes with the student name and number', async () => {
    signIn(lead(), {
      'GET /api/v1/reporting-periods': () =>
        jsonResponse({
          items: [
            {
              period_id: null,
              center_id: C1,
              month: '2026-10',
              state: 'open',
              locked_by: null,
              locked_at: null,
              unlocked_by: null,
              unlocked_at: null,
              lock_due: false,
              changed_after_reporting: 1,
              version: 2,
            },
          ],
        }),
      'GET /api/v1/reporting-periods/changes': () =>
        jsonResponse({
          items: [
            changeItem(),
            // A row whose name the server withheld still links to the student record.
            {
              ...changeItem(),
              correction_id: ID(7101),
              student_id: S2,
              student_display_name: null,
              student_number: null,
            },
          ],
          next_cursor: null,
        }),
    });
    renderAt('/staff/reports?report=changed_after_reporting&month=2026-10');
    const table = await screen.findByRole('table', { name: /Changed after reporting/ });
    expect(await within(table).findAllByText('Time changed')).toHaveLength(2);
    expect(within(table).getAllByText('Staff error')).toHaveLength(2);
    expect(within(table).getAllByText(/HQ Admin/)).toHaveLength(2);
    expect(await screen.findByText(/This month is not locked/)).toBeInTheDocument();
    // FR-090: the row names the student (with the number) and links to the record.
    expect(within(table).getByRole('link', { name: 'Ayesha Rahman' })).toHaveAttribute(
      'href',
      `/staff/students/${S1}`,
    );
    expect(within(table).getByText('BKL-0001')).toBeInTheDocument();
    expect(within(table).getByRole('link', { name: 'Open student record' })).toHaveAttribute(
      'href',
      `/staff/students/${S2}`,
    );
    // FR-089 / FR-090: the report exports as changed_after_reporting.
    expect(screen.getByRole('button', { name: 'Export' })).toBeInTheDocument();
  });
});

describe('exports (FR-089, TC-RPT-004)', () => {
  it('TC-RPT-004 FR-089 exports a CSV with the name preview, logging and expiry notes', async () => {
    const user = userEvent.setup();
    const m = signIn(lead(), {
      'GET /api/v1/attendance-summaries': () => jsonResponse(summary()),
      'POST /api/v1/exports': () => jsonResponse(exportResource(), 201),
    });
    renderAt('/staff/reports?report=monthly_summary&month=2026-11');
    await screen.findByRole('table', { name: /Monthly student summary/ });
    await user.click(screen.getByRole('button', { name: 'Export' }));
    const dialog = await screen.findByRole('dialog', { name: 'Export: Monthly student summary' });
    expect(
      within(dialog).getByText('DHK-01_monthly-summary_2026-11_provisional.csv'),
    ).toBeVisible();
    expect(within(dialog).getByText(/Every export is recorded/)).toBeInTheDocument();
    expect(within(dialog).getByText(/The download link stops working/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole('radio', { name: 'Excel workbook (.xlsx)' }));
    expect(
      within(dialog).getByText('DHK-01_monthly-summary_2026-11_provisional.xlsx'),
    ).toBeVisible();
    await user.click(within(dialog).getByRole('radio', { name: /^CSV/ }));
    await user.click(within(dialog).getByRole('button', { name: 'Make the file' }));

    const link = await within(dialog).findByRole('link', {
      name: 'Download DHK-01_monthly-summary_2026-11_provisional.csv',
    });
    expect(link).toHaveAttribute('href', `/api/v1/exports/${ID(5001)}/file`);
    expect(within(dialog).getByText(/Available until/)).toBeInTheDocument();
    const post = callsTo(m.calls, 'POST', '/exports')[0]!;
    expect(post.body).toEqual({
      report: 'monthly_summary',
      center_id: C1,
      month: '2026-11',
      format: 'csv',
    });
    expect(post.headers.get('X-CSRF-Token')).toBe('csrf-abc');
  });

  it('SEC-009 FR-089 without a verified second factor the dialog explains and does not export', async () => {
    const user = userEvent.setup();
    const m = signIn(lead({ mfa_state: 'not_required' }), {
      'GET /api/v1/reports/daily-register': () => jsonResponse(dailyRegister()),
    });
    renderAt('/staff/reports');
    await screen.findByRole('table', { name: /Daily register/ });
    await user.click(screen.getByRole('button', { name: 'Export' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText(/Exports need two-step sign-in/)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Make the file' })).toBeDisabled();
    expect(callsTo(m.calls, 'POST', '/exports')).toHaveLength(0);
  });

  it('SEC-009 server refusals: mfa-required, forbidden and too large are explained', async () => {
    const user = userEvent.setup();
    signIn(lead(), {
      'GET /api/v1/reports/rejected-scans': () =>
        jsonResponse({
          center_id: C1,
          from: '2026-11-01',
          to: '2026-11-30',
          counts: { unknown: 0, revoked: 0, inactive: 0, other_center: 0 },
          items: [],
          next_cursor: null,
        }),
      'POST /api/v1/exports': [
        () => problemResponse('forbidden', 403),
        () => problemResponse('validation-error', 422, { code: 'export_too_large' }),
        () => problemResponse('mfa-required', 401),
      ],
    });
    renderAt('/staff/reports?report=rejected_scans&from=2026-11-01&to=2026-11-30');
    expect(await screen.findByText('No rejected scans in this period.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Export' }));
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText('DHK-01_rejected-scans_2026-11-01_2026-11-30.csv'),
    ).toBeVisible();
    const submit = within(dialog).getByRole('button', { name: 'Make the file' });
    await user.click(submit);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Your role cannot export reports.',
    );
    await user.click(submit);
    await waitFor(() =>
      expect(within(dialog).getByRole('alert')).toHaveTextContent(
        'The file would be too large. Choose a shorter period.',
      ),
    );
    await user.click(submit);
    expect(await within(dialog).findByText(/Exports need two-step sign-in/)).toBeInTheDocument();
    expect(submit).toBeDisabled();
  });

  it('FR-089 DATA-021 the export log links only files that have not expired', async () => {
    const user = userEvent.setup();
    const m = signIn(lead(), {
      'GET /api/v1/exports': (req) =>
        jsonResponse({
          items: [
            exportResource(),
            ...(queryOf(req).get('include_expired') === 'true'
              ? [
                  exportResource({
                    export_id: ID(5002),
                    report: 'daily_register',
                    file_name: 'DHK-01_daily-register_2026-11-02.csv',
                    provisional: false,
                    expired: true,
                    expires_at: '2026-11-03T00:00:00.000Z',
                    download_url: null,
                    download_count: 2,
                  }),
                ]
              : []),
          ],
          next_cursor: null,
        }),
    });
    renderAt('/staff/reports/exports');
    expect(await screen.findByRole('heading', { level: 1, name: 'My exports' })).toBeVisible();
    expect(
      await screen.findByRole('link', {
        name: 'Download DHK-01_monthly-summary_2026-11_provisional.csv',
      }),
    ).toHaveAttribute('href', `/api/v1/exports/${ID(5001)}/file`);
    await user.click(screen.getByRole('checkbox', { name: 'Also show expired files' }));
    const expiredRow = (await screen.findByText('DHK-01_daily-register_2026-11-02.csv')).closest(
      'tr',
    )!;
    expect(within(expiredRow).getByText('Expired')).toBeInTheDocument();
    expect(within(expiredRow).queryByRole('link')).not.toBeInTheDocument();
    const calls = callsTo(m.calls, 'GET', '/exports');
    expect(queryOf(calls[calls.length - 1]!).get('include_expired')).toBe('true');
  });
});

describe('review fixes (WP-D7 reviewer)', () => {
  const emptyRejected = () =>
    jsonResponse({
      center_id: C1,
      from: '2026-11-01',
      to: '2026-11-30',
      counts: { unknown: 0, revoked: 0, inactive: 0, other_center: 0 },
      items: [],
      next_cursor: null,
    });

  it('DOC-010 §21 a typed filter survives a page re-render (session refresh after an MFA prompt)', async () => {
    const user = userEvent.setup();
    const m = signIn(lead(), {
      'GET /api/v1/reports/rejected-scans': emptyRejected,
      'POST /api/v1/exports': () => problemResponse('mfa-required', 401),
    });
    renderAt('/staff/reports?report=rejected_scans&from=2026-11-01&to=2026-11-30');
    expect(await screen.findByText('No rejected scans in this period.')).toBeInTheDocument();
    const from = screen.getByLabelText(/^From/);
    await user.clear(from);
    await user.type(from, '2026-11-15');

    // The refused export makes the shell re-read the session; the page re-renders with a new
    // `filters` object for the same URL. The unapplied draft must stay.
    const mesBefore = callsTo(m.calls, 'GET', '/auth/me').length;
    await user.click(screen.getByRole('button', { name: 'Export' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Make the file' }));
    expect(await within(dialog).findByText(/Exports need two-step sign-in/)).toBeInTheDocument();
    await waitFor(() =>
      expect(callsTo(m.calls, 'GET', '/auth/me').length).toBeGreaterThan(mesBefore),
    );
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByLabelText(/^From/)).toHaveValue('2026-11-15');
  });

  it('NFR-008 API-008 a period longer than the server limit is refused before any request', async () => {
    const user = userEvent.setup();
    const m = signIn(lead(), { 'GET /api/v1/reports/rejected-scans': emptyRejected });
    renderAt('/staff/reports?report=rejected_scans&from=2026-11-01&to=2026-11-30');
    expect(await screen.findByText('No rejected scans in this period.')).toBeInTheDocument();
    const before = callsTo(m.calls, 'GET', '/reports/rejected-scans').length;
    const from = screen.getByLabelText(/^From/);
    // 2025-10-27 .. 2026-11-30 is 400 days (allowed); one day more is 401 (refused).
    await user.clear(from);
    await user.type(from, '2025-10-26');
    await user.click(screen.getByRole('button', { name: 'Show report' }));
    expect(await screen.findByText('Choose a period of at most 400 days.')).toBeInTheDocument();
    expect(callsTo(m.calls, 'GET', '/reports/rejected-scans')).toHaveLength(before);
    await user.clear(from);
    await user.type(from, '2025-10-27');
    await user.click(screen.getByRole('button', { name: 'Show report' }));
    await waitFor(() => {
      const calls = callsTo(m.calls, 'GET', '/reports/rejected-scans');
      expect(queryOf(calls[calls.length - 1]!).get('from')).toBe('2025-10-27');
    });
    expect(screen.queryByText('Choose a period of at most 400 days.')).not.toBeInTheDocument();
  });

  it('FR-089 FR-086 the export dialog says the file ignores the approval filter', async () => {
    const user = userEvent.setup();
    const m = signIn(lead(), {
      'GET /api/v1/reports/corrections-log': () =>
        jsonResponse({
          center_id: C1,
          from: '2026-11-01',
          to: '2026-11-30',
          items: [correctionLogItem()],
          next_cursor: null,
        }),
      'POST /api/v1/exports': () =>
        jsonResponse(
          exportResource({
            report: 'corrections_log',
            file_name: 'DHK-01_corrections-log_2026-11-01_2026-11-30.csv',
          }),
          201,
        ),
    });
    renderAt(
      '/staff/reports?report=corrections_log&from=2026-11-01&to=2026-11-30&approval=approved',
    );
    await screen.findByRole('table', { name: /Corrections log/ });
    await user.click(screen.getByRole('button', { name: 'Export' }));
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText(/The approval filter only changes the screen/),
    ).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Make the file' }));
    await within(dialog).findByRole('link', { name: /^Download/ });
    expect(callsTo(m.calls, 'POST', '/exports')[0]!.body).toEqual({
      report: 'corrections_log',
      center_id: C1,
      from: '2026-11-01',
      to: '2026-11-30',
      format: 'csv',
    });
  });

  it('FR-088 FR-115 exporting while an older revision is shown says the file holds the latest', async () => {
    const user = userEvent.setup();
    signIn(lead(), {
      'GET /api/v1/attendance-summaries': () => jsonResponse(summary({ revision: 2 })),
    });
    renderAt('/staff/reports?report=monthly_summary&month=2026-11&revision=2');
    await screen.findByRole('table', { name: /Monthly student summary/ });
    await user.click(screen.getByRole('button', { name: 'Export' }));
    const dialog = await screen.findByRole('dialog');
    expect(
      within(dialog).getByText(/The file holds the latest revision of the month/),
    ).toBeInTheDocument();
  });

  it('FR-089 the latest revision gives no revision note', async () => {
    const user = userEvent.setup();
    signIn(lead(), { 'GET /api/v1/attendance-summaries': () => jsonResponse(summary()) });
    renderAt('/staff/reports?report=monthly_summary&month=2026-11');
    await screen.findByRole('table', { name: /Monthly student summary/ });
    await user.click(screen.getByRole('button', { name: 'Export' }));
    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).queryByText(/latest revision of the month/)).not.toBeInTheDocument();
  });

  it('DATA-021 FR-089 the export log shows the center and filters of each file', async () => {
    signIn(lead(), {
      'GET /api/v1/exports': () =>
        jsonResponse({
          items: [
            exportResource({ filters: { month: '2026-11', revision: 3 } }),
            exportResource({
              export_id: ID(5003),
              report: 'rejected_scans',
              filters: { from: '2026-11-01', to: '2026-11-30', outcome: 'unknown' },
              file_name: 'DHK-01_rejected-scans_2026-11-01_2026-11-30.csv',
              provisional: false,
            }),
          ],
          next_cursor: null,
        }),
    });
    renderAt('/staff/reports/exports');
    const table = await screen.findByRole('table', { name: 'Files you exported' });
    const monthly = (
      await within(table).findByText('DHK-01_monthly-summary_2026-11_provisional.csv')
    ).closest('tr')!;
    expect(within(monthly).getByText('DHK-01')).toBeInTheDocument();
    expect(within(monthly).getByText('November 2026')).toBeInTheDocument();
    expect(within(monthly).getByText('Revision 3')).toBeInTheDocument();
    const rejected = within(table)
      .getByText('DHK-01_rejected-scans_2026-11-01_2026-11-30.csv')
      .closest('tr')!;
    expect(within(rejected).getByText(/^Reason: /)).toBeInTheDocument();
    expect(within(rejected).getByText(/ to /)).toBeInTheDocument();
  });

  it('TC-INT-006 FR-115 the export log says when the month changed after the file was made', async () => {
    signIn(lead(), {
      'GET /api/v1/exports': () =>
        jsonResponse({
          items: [
            exportResource({
              filters: { month: '2026-11', revision: 2 },
              latest_revision: 4,
              changed_after_export: true,
            }),
            exportResource({
              export_id: ID(5004),
              filters: { month: '2026-10', revision: 1 },
              file_name: 'DHK-01_monthly-summary_2026-10.csv',
              latest_revision: 1,
              changed_after_export: false,
            }),
          ],
          next_cursor: null,
        }),
    });
    renderAt('/staff/reports/exports');
    const table = await screen.findByRole('table', { name: 'Files you exported' });
    const changed = (
      await within(table).findByText('DHK-01_monthly-summary_2026-11_provisional.csv')
    ).closest('tr')!;
    expect(within(changed).getByText('Revision 2')).toBeInTheDocument();
    expect(within(changed).getByText('Changed after export (now revision 4)')).toBeInTheDocument();
    const current = within(table).getByText('DHK-01_monthly-summary_2026-10.csv').closest('tr')!;
    expect(within(current).queryByText(/Changed after export/)).not.toBeInTheDocument();
  });

  it('FR-090 the print view of changes names the student without the on-screen link', async () => {
    signIn(lead(), {
      'GET /api/v1/reporting-periods/changes': () =>
        jsonResponse({ items: [changeItem()], next_cursor: null }),
    });
    renderAt('/staff/reports/print?report=changed_after_reporting&month=2026-10');
    const table = await screen.findByRole('table', { name: /Changed after reporting/ });
    expect(await within(table).findByText('Time changed')).toBeInTheDocument();
    const headers = within(table)
      .getAllByRole('columnheader')
      .map((h) => h.textContent);
    expect(headers).toContain('Student');
    expect(within(table).getByText('Ayesha Rahman')).toBeInTheDocument();
    expect(within(table).queryByRole('link')).not.toBeInTheDocument();
  });

  it('rangeDays counts inclusive attendance days', () => {
    expect(rangeDays('2026-11-01', '2026-11-01')).toBe(1);
    expect(rangeDays('2025-10-27', '2026-11-30')).toBe(400);
    expect(rangeDays('2026-03-01', '2026-03-31')).toBe(31);
  });
});

describe('print view (FR-088)', () => {
  it('FR-088 prints every page of the report with center, period, status and totals', async () => {
    const user = userEvent.setup();
    const print = vi.fn();
    vi.stubGlobal('print', print);
    signIn(lead(), {
      'GET /api/v1/attendance-summaries': (req) =>
        queryOf(req).get('cursor') === 'p2'
          ? jsonResponse(summary({ items: [summary().items[1]] }))
          : jsonResponse(summary({ items: [summary().items[0]], next_cursor: 'p2' })),
    });
    renderAt('/staff/reports/print?report=monthly_summary&month=2026-11');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Monthly student summary' }),
    ).toBeInTheDocument();
    const table = await screen.findByRole('table', { name: /Monthly student summary/ });
    await waitFor(() => expect(within(table).getAllByRole('rowheader')).toHaveLength(2));
    expect(within(table).getAllByRole('columnheader')[0]).toHaveAttribute('scope', 'col');
    // Names are plain text on paper (no links).
    expect(within(table).queryByRole('link')).not.toBeInTheDocument();
    expect(screen.getByText('Center: Dhanmondi (DHK-01)')).toBeInTheDocument();
    expect(screen.getByText('Period: November 2026')).toBeInTheDocument();
    expect(screen.getByText('Provisional', { selector: 'strong' }).parentElement).toHaveTextContent(
      /Provisional - Provisional: the month has not ended/,
    );
    expect(screen.getByText('Checked by (name and signature):')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Print' }));
    expect(print).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('link', { name: 'Back to the report' })).toHaveAttribute(
      'href',
      '/staff/reports?report=monthly_summary&month=2026-11',
    );
  });
});

describe('catalog helpers', () => {
  it('FR-089 file names follow center_report_period[_provisional].ext like the server', () => {
    expect(
      exportFileName(
        'DHK 01',
        { report: 'daily_register', center_id: C2, date: '2026-12-01' },
        'xlsx',
        false,
        '2026-12-01',
      ),
    ).toBe('DHK-01_daily-register_2026-12-01.xlsx');
    expect(
      exportFileName(
        'DHK-01',
        { report: 'unresolved_visits', center_id: C1 },
        'csv',
        true,
        '2026-12-03',
      ),
    ).toBe('DHK-01_unresolved-visits_2026-12-03_provisional.csv');
  });

  it('defaults and rejects invalid filter values from the URL', () => {
    const f = readFilters(
      new URLSearchParams('report=nope&date=2026-02-30&month=2026-13&outcome=x&revision=-1'),
      '2026-12-03',
      'daily_register',
    );
    expect(f).toMatchObject({
      report: 'daily_register',
      date: '2026-12-03',
      month: '2026-12',
      from: '2026-11-04',
      to: '2026-12-03',
      outcome: null,
      revision: null,
    });
  });
});

describe('staff-UI gap closure (DOC-019 §12, FR-090, UX-024)', () => {
  const MATH = ID(4001);
  const ENGLISH = ID(4002);
  const programs = () =>
    jsonResponse({
      items: [
        { program_id: MATH, program_code: 'MATH', name: 'Mathematics' },
        { program_id: ENGLISH, program_code: 'ENGLISH', name: 'English' },
      ],
    });

  it('DOC-019 §12 the program filter is applied to the report, kept in the URL and sent with the export', async () => {
    const user = userEvent.setup();
    const m = signIn(lead(), {
      'GET /api/v1/programs': programs,
      'GET /api/v1/reports/daily-register': () => jsonResponse(dailyRegister()),
      'POST /api/v1/exports': () =>
        jsonResponse(
          exportResource({
            report: 'daily_register',
            schema_version: 'export.v1',
            filters: { date: '2026-12-01', program_id: MATH },
            file_name: 'DHK-01_daily-register_2026-12-01_provisional.csv',
          }),
          201,
        ),
    });
    const router = renderAt('/staff/reports?report=daily_register&date=2026-12-01');
    await screen.findByRole('table', { name: /Daily register/ });
    const select = await screen.findByRole('combobox', { name: 'Program' });
    await user.selectOptions(select, MATH);
    await user.click(screen.getByRole('button', { name: 'Show report' }));
    await waitFor(() => expect(router.state.location.search).toContain(`program=${MATH}`));
    await waitFor(() =>
      expect(
        callsTo(m.calls, 'GET', '/reports/daily-register').some(
          (c) => queryOf(c).get('program_id') === MATH,
        ),
      ).toBe(true),
    );
    await user.click(screen.getByRole('button', { name: 'Export' }));
    const dialog = await screen.findByRole('dialog', { name: /Export/ });
    await user.click(within(dialog).getByRole('button', { name: 'Make the file' }));
    await waitFor(() => expect(callsTo(m.calls, 'POST', '/exports')).toHaveLength(1));
    expect(callsTo(m.calls, 'POST', '/exports')[0]!.body).toMatchObject({
      report: 'daily_register',
      date: '2026-12-01',
      program_id: MATH,
    });
  });

  it('DOC-019 §12 reports without the filter (rejected scans) do not offer it; a bad id is ignored', async () => {
    signIn(lead(), {
      'GET /api/v1/programs': programs,
      'GET /api/v1/reports/rejected-scans': () =>
        jsonResponse({
          center_id: C1,
          from: '2026-11-01',
          to: '2026-11-30',
          counts: { unknown: 0, revoked: 0, inactive: 0, other_center: 0 },
          items: [],
          next_cursor: null,
        }),
    });
    renderAt('/staff/reports?report=rejected_scans&from=2026-11-01&to=2026-11-30&program=MATH');
    await screen.findByRole('combobox', { name: 'Reason' });
    expect(screen.queryByRole('combobox', { name: 'Program' })).toBeNull();
    expect(readFilters(new URLSearchParams('program=MATH'), TODAY, 'daily_register').program).toBe(
      null,
    );
  });

  it('FR-089 FR-090 the changed-after-reporting export asks for the month only', async () => {
    const user = userEvent.setup();
    const m = signIn(lead(), {
      'GET /api/v1/reporting-periods': () => jsonResponse({ items: [] }),
      'GET /api/v1/reporting-periods/changes': () =>
        jsonResponse({ items: [changeItem()], next_cursor: null }),
      'POST /api/v1/exports': () =>
        jsonResponse(
          exportResource({
            report: 'changed_after_reporting',
            schema_version: 'export.v1',
            filters: { month: '2026-10' },
            file_name: 'DHK-01_changed-after-reporting_2026-10.csv',
            provisional: false,
          }),
          201,
        ),
    });
    renderAt('/staff/reports?report=changed_after_reporting&month=2026-10');
    await screen.findByRole('table', { name: /Changed after reporting/ });
    await user.click(screen.getByRole('button', { name: 'Export' }));
    const dialog = await screen.findByRole('dialog', { name: /Export/ });
    expect(within(dialog).getByText('DHK-01_changed-after-reporting_2026-10.csv')).toBeVisible();
    await user.click(within(dialog).getByRole('button', { name: 'Make the file' }));
    await waitFor(() => expect(callsTo(m.calls, 'POST', '/exports')).toHaveLength(1));
    expect(callsTo(m.calls, 'POST', '/exports')[0]!.body).toEqual({
      report: 'changed_after_reporting',
      center_id: C1,
      month: '2026-10',
      format: 'csv',
    });
  });

  it('TC-UX-007 UX-024 the Daily Register marks assisted visits and counts them', async () => {
    signIn(meFor(['center_staff']), {
      'GET /api/v1/reports/daily-register': () =>
        jsonResponse(
          dailyRegister({
            totals: { ...dailyRegister().totals, assisted: 1 },
            items: [visit({ assisted: true })],
          }),
        ),
    });
    renderAt('/staff/reports');
    const table = await screen.findByRole('table', { name: /Daily register/ });
    expect(await within(table).findByText('Helped by staff')).toBeInTheDocument();
    const totals = screen.getByRole('region', { name: 'Totals' });
    expect(within(totals).getByText('Helped by staff')).toBeInTheDocument();
  });
});
