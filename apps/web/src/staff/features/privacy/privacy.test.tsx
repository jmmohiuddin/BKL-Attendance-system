import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, problemResponse } from '../../../test/helpers.tsx';
import {
  C1,
  NOW,
  S1,
  callsTo,
  meFor,
  queryOf,
  renderAt,
  setupHarness,
  signIn,
  student,
  teardownHarness,
} from '../admin/testing.tsx';
import { daysUntil, fileNameOf } from './api.ts';

beforeEach(setupHarness);
afterEach(teardownHarness);

const R1 = '0190a000-0000-7000-8000-000000000901';
const LIST = 'GET /api/v1/privacy-requests';
const DETAIL = `GET /api/v1/privacy-requests/${R1}`;

function request(over: Record<string, unknown> = {}) {
  return {
    request_id: R1,
    student_id: S1,
    center_id: C1,
    type: 'access',
    status: 'open',
    requester: 'guardian',
    request_reference: 'LTR-2026-17',
    received_at: NOW,
    due_at: '2026-12-31T04:00:00.000Z',
    overdue: false,
    note: null,
    counsel_reference: null,
    outcome: null,
    outcome_note: null,
    last_exported_at: null,
    export_count: 0,
    closed_at: null,
    closed_by: null,
    created_by: '0190a000-0000-7000-8000-0000000000aa',
    created_at: NOW,
    version: 1,
    ...over,
  };
}
const page = (...items: unknown[]) => jsonResponse({ items, next_cursor: null });

describe('Privacy requests (FR-113, NFR-061, WP-D8)', () => {
  it('TC-FR-014 lists open requests first with due date and overdue mark; filters go to the server', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['hq_admin']), {
      [LIST]: () =>
        page(
          request(),
          request({
            request_id: '0190a000-0000-7000-8000-000000000902',
            type: 'erasure',
            request_reference: 'FRM-9',
            overdue: true,
            due_at: '2026-11-01T04:00:00.000Z',
          }),
        ),
    });
    renderAt('/staff/privacy');
    const table = await screen.findByRole('table', { name: 'Data-subject requests' });
    expect(within(table).getByText('LTR-2026-17')).toBeInTheDocument();
    expect(within(table).getByText('Overdue')).toBeInTheDocument();
    expect(queryOf(callsTo(m.calls, 'GET', '/privacy-requests')[0]!).get('status')).toBe('open');

    await user.click(screen.getByRole('checkbox', { name: 'Only overdue' }));
    await waitFor(() => {
      const last = callsTo(m.calls, 'GET', '/privacy-requests').at(-1)!;
      expect(queryOf(last).get('overdue')).toBe('true');
    });
  });

  it('TC-FR-014 records a new request for a searched student', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['hq_admin']), {
      [LIST]: () => page(),
      'GET /api/v1/students': () => page(student()),
      'POST /api/v1/privacy-requests': () => jsonResponse(request(), 201),
      [DETAIL]: () => jsonResponse(request()),
    });
    renderAt('/staff/privacy');
    await user.click(await screen.findByRole('button', { name: 'New request' }));
    const panel = await screen.findByRole('dialog', { name: 'New data-subject request' });
    await user.click(within(panel).getByRole('button', { name: 'Record request' }));
    expect(
      within(panel).getByText('Choose the student this request is about.'),
    ).toBeInTheDocument();
    expect(callsTo(m.calls, 'POST', '/privacy-requests')).toHaveLength(0);

    await user.type(within(panel).getByRole('searchbox', { name: /Student/ }), 'Ra');
    const hit = await within(panel).findByRole('button', { name: /Ayesha Rahman/ });
    await user.click(hit);
    await user.click(within(panel).getByRole('radio', { name: 'Access (copy of the data)' }));
    await user.click(within(panel).getByRole('radio', { name: 'Guardian' }));
    await user.type(
      within(panel).getByRole('textbox', { name: /Request reference/ }),
      'LTR-2026-17',
    );
    await user.click(within(panel).getByRole('button', { name: 'Record request' }));

    await waitFor(() => expect(callsTo(m.calls, 'POST', '/privacy-requests')).toHaveLength(1));
    const body = callsTo(m.calls, 'POST', '/privacy-requests')[0]!.body as Record<string, unknown>;
    expect(body).toMatchObject({
      student_id: S1,
      type: 'access',
      requester: 'guardian',
      request_reference: 'LTR-2026-17',
    });
    expect(body).not.toHaveProperty('received_at');
    expect(await screen.findByRole('heading', { name: /LTR-2026-17/ })).toBeInTheDocument();
  });

  it('TC-FR-014 NFR-061 a received date in the future is refused; a past date starts the clock at the start of that Dhaka day', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['hq_admin']), {
      [LIST]: () => page(),
      'GET /api/v1/students': () => page(student()),
      'POST /api/v1/privacy-requests': () => jsonResponse(request(), 201),
      [DETAIL]: () => jsonResponse(request()),
    });
    renderAt('/staff/privacy');
    await user.click(await screen.findByRole('button', { name: 'New request' }));
    const panel = await screen.findByRole('dialog', { name: 'New data-subject request' });
    await user.type(within(panel).getByRole('searchbox', { name: /Student/ }), 'Ra');
    await user.click(await within(panel).findByRole('button', { name: /Ayesha Rahman/ }));
    await user.click(within(panel).getByRole('radio', { name: 'Erasure' }));
    await user.click(within(panel).getByRole('radio', { name: 'Guardian' }));
    await user.type(within(panel).getByRole('textbox', { name: /Request reference/ }), 'LTR-9');
    const received = within(panel).getByLabelText(/Received on/);
    const future = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    fireEvent.change(received, { target: { value: future } });
    await user.click(within(panel).getByRole('button', { name: 'Record request' }));
    expect(
      await within(panel).findByText('The received date cannot be in the future.'),
    ).toBeInTheDocument();
    expect(callsTo(m.calls, 'POST', '/privacy-requests')).toHaveLength(0);

    fireEvent.change(received, { target: { value: '2026-11-20' } });
    await user.click(within(panel).getByRole('button', { name: 'Record request' }));
    await waitFor(() => expect(callsTo(m.calls, 'POST', '/privacy-requests')).toHaveLength(1));
    expect(callsTo(m.calls, 'POST', '/privacy-requests')[0]!.body).toMatchObject({
      type: 'erasure',
      received_at: '2026-11-19T18:00:00.000Z',
    });
  });

  it('TC-FR-014 access export downloads the exact bytes with CSRF and then completes as exported', async () => {
    const user = userEvent.setup();
    const exported = request({ export_count: 1, last_exported_at: NOW, version: 2 });
    const m = signIn(meFor(['hq_admin']), {
      [DETAIL]: [() => jsonResponse(request()), () => jsonResponse(exported)],
      [`POST /api/v1/privacy-requests/${R1}/completion`]: () =>
        jsonResponse({ ...exported, status: 'completed', outcome: 'exported', version: 3 }),
    });
    const fetchSpy = vi.fn(
      async () =>
        new Response('{"schema_version":"privacy.access_export.v1"}', {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'Content-Disposition': `attachment; filename="access-${R1}.json"`,
          },
        }),
    );
    vi.stubGlobal('fetch', fetchSpy);
    const createUrl = vi.fn(() => 'blob:x');
    vi.stubGlobal(
      'URL',
      Object.assign(URL, { createObjectURL: createUrl, revokeObjectURL: vi.fn() }),
    );
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => undefined);

    renderAt(`/staff/privacy/requests/${R1}`);
    await user.click(await screen.findByRole('button', { name: 'Download access export' }));
    await waitFor(() => expect(click).toHaveBeenCalled());
    const [url, init] = fetchSpy.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toContain(`/api/v1/privacy-requests/${R1}/access-export`);
    expect(init.method).toBe('POST');
    expect(new Headers(init.headers).get('X-CSRF-Token')).toBe('csrf-abc');
    expect(await screen.findByText(/1 downloaded/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Complete request' }));
    const dialog = await screen.findByRole('dialog', { name: 'Complete the request' });
    await user.click(within(dialog).getByRole('radio', { name: 'Data exported to the requester' }));
    await user.click(within(dialog).getByRole('button', { name: 'Complete request' }));
    await waitFor(() =>
      expect(callsTo(m.calls, 'POST', `/privacy-requests/${R1}/completion`)).toHaveLength(1),
    );
    expect(callsTo(m.calls, 'POST', `/privacy-requests/${R1}/completion`)[0]!.body).toEqual({
      outcome: 'exported',
      version: 2,
    });
    expect(await screen.findByText('Completed')).toBeInTheDocument();
    click.mockRestore();
  });

  it('TC-FR-014 erasure needs counsel reference, retyped student id and acknowledgement before anonymising', async () => {
    const user = userEvent.setup();
    const erasure = request({ type: 'erasure' });
    const m = signIn(meFor(['hq_admin']), {
      [DETAIL]: () => jsonResponse(erasure),
      [`POST /api/v1/privacy-requests/${R1}/anonymisation`]: () =>
        jsonResponse({
          request: { ...erasure, status: 'completed', outcome: 'anonymised', version: 2 },
          student_id: S1,
          anonymised_at: NOW,
          revoked_credentials: 2,
          ended_credential_assignments: 2,
          ended_enrollments: 1,
          kept_attendance_events: 40,
          kept_sessions: 20,
        }),
    });
    renderAt(`/staff/privacy/requests/${R1}`);
    await user.click(await screen.findByRole('button', { name: 'Anonymise student' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Anonymise this student?' });
    const confirm = within(dialog).getByRole('button', { name: 'Anonymise for good' });
    expect(confirm).toBeDisabled();
    await user.type(
      within(dialog).getByRole('textbox', { name: /Approval reference/ }),
      'LEGAL-42',
    );
    await user.type(within(dialog).getByRole('textbox', { name: /Type the student ID/ }), 'wrong');
    expect(within(dialog).getByText('This does not match the student ID.')).toBeInTheDocument();
    await user.clear(within(dialog).getByRole('textbox', { name: /Type the student ID/ }));
    await user.type(
      within(dialog).getByRole('textbox', { name: /Type the student ID/ }),
      S1.toUpperCase(),
    );
    expect(confirm).toBeDisabled();
    await user.click(within(dialog).getByRole('checkbox', { name: /cannot be undone/ }));
    expect(confirm).toBeEnabled();
    await user.click(confirm);
    await waitFor(() =>
      expect(callsTo(m.calls, 'POST', `/privacy-requests/${R1}/anonymisation`)).toHaveLength(1),
    );
    expect(callsTo(m.calls, 'POST', `/privacy-requests/${R1}/anonymisation`)[0]!.body).toEqual({
      counsel_reference: 'LEGAL-42',
      confirm_student_id: S1,
      version: 1,
    });
    expect(await screen.findByText(/2 codes revoked/)).toBeInTheDocument();
  });

  it('TC-FR-014 rejecting needs a written reason; a version conflict offers a reload', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['hq_admin']), {
      [DETAIL]: () => jsonResponse(request({ type: 'rectification' })),
      [`POST /api/v1/privacy-requests/${R1}/rejection`]: () =>
        problemResponse('conflict', 409, { code: 'version_mismatch' }),
    });
    renderAt(`/staff/privacy/requests/${R1}`);
    await user.click(await screen.findByRole('button', { name: 'Reject request' }));
    const dialog = await screen.findByRole('dialog', { name: 'Reject the request' });
    await user.click(within(dialog).getByRole('button', { name: 'Reject request' }));
    expect(callsTo(m.calls, 'POST', `/privacy-requests/${R1}/rejection`)).toHaveLength(0);
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Not the guardian');
    await user.click(within(dialog).getByRole('button', { name: 'Reject request' }));
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
  });

  it('TC-FR-014 an out-of-scope request reads as not found (center isolation)', async () => {
    signIn(meFor(['hq_admin']), { [DETAIL]: () => problemResponse('not-found', 404) });
    renderAt(`/staff/privacy/requests/${R1}`);
    expect(
      await screen.findByText('This request does not exist or is outside your centers.'),
    ).toBeInTheDocument();
  });

  it('FR-072 the privacy area is not offered without privacy.manage', async () => {
    signIn(meFor(['center_staff']), {});
    renderAt('/staff/privacy');
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'Privacy' })).not.toBeInTheDocument(),
    );
    expect(screen.queryByRole('link', { name: 'Operations' })).toBeNull();
  });
});

describe('Consent check and retention (FR-114, NFR-057, DATA-019, NFR-060)', () => {
  it('TC-NFR-022 shows students who can scan without a consent reference as not met', async () => {
    const user = userEvent.setup();
    signIn(meFor(['hq_admin']), {
      [LIST]: () => page(),
      'GET /api/v1/privacy/consent-report': () =>
        jsonResponse({
          generated_at: NOW,
          consent_gate: true,
          target_met: false,
          centers: [
            {
              center_id: C1,
              center_code: 'DHK-01',
              active_students: 120,
              missing_consent_reference: 4,
              scannable_without_consent: 2,
            },
          ],
        }),
    });
    renderAt('/staff/privacy');
    await user.click(await screen.findByRole('tab', { name: 'Consent check' }));
    expect(
      await screen.findByText('Some students can scan without a consent reference'),
    ).toBeInTheDocument();
    const table = screen.getByRole('table', { name: 'Consent references per center' });
    expect(within(table).getByText('120')).toBeInTheDocument();
  });

  it('NFR-060 OPS-027 starting a retention report run is confirmed and audited server side', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['hq_admin']), {
      [LIST]: () => page(),
      'GET /api/v1/privacy/retention-policies': () =>
        jsonResponse({
          purge_enabled: false,
          policies: [
            {
              policy: 'rejected_scans',
              data: 'Rejected scans',
              setting_key: 'retention_rejected_scans_days',
              period: 90,
              unit: 'days',
              mode: 'report',
              executed_by: 'privacy.retention',
              provisional: true,
              note: 'Counts only until purging is enabled',
            },
          ],
          last_runs: [],
        }),
      'GET /api/v1/privacy/retention-runs': () => page(),
      'POST /api/v1/privacy/retention-runs': () =>
        jsonResponse({ job_id: 7, mode: 'report', queued: true }, 202),
    });
    renderAt('/staff/privacy');
    await user.click(await screen.findByRole('tab', { name: 'Retention' }));
    expect(await screen.findByText('90 days')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete old data now' })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Count now' }));
    const dialog = await screen.findByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Count now' }));
    await waitFor(() =>
      expect(callsTo(m.calls, 'POST', '/privacy/retention-runs')).toHaveLength(1),
    );
    expect(callsTo(m.calls, 'POST', '/privacy/retention-runs')[0]!.body).toEqual({
      mode: 'report',
    });
  });
});

describe('privacy helpers', () => {
  it('FR-113 reads the export file name and counts days to the due date', () => {
    expect(fileNameOf("attachment; filename*=UTF-8''a%20b.json", 'x')).toBe('a b.json');
    expect(fileNameOf('attachment; filename="c.json"', 'x')).toBe('c.json');
    expect(fileNameOf(null, 'x')).toBe('x');
    const now = Date.parse(NOW);
    expect(daysUntil('2026-12-03T04:00:00.000Z', now)).toBe(2);
    expect(daysUntil('2026-11-30T04:00:00.000Z', now)).toBe(-1);
  });
});
