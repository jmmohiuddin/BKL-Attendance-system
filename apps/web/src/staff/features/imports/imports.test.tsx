import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { jsonResponse, problemResponse } from '../../../test/helpers.tsx';
import {
  BATCH,
  batch,
  callsTo,
  meFor,
  renderAt,
  setupHarness,
  signIn,
  teardownHarness,
} from '../admin/testing.tsx';
import { errorReportCsv, fileToBase64 } from './importFile.ts';

beforeEach(setupHarness);
afterEach(teardownHarness);

const csv = 'center_code,display_name\r\nDHK-01,Ayesha Rahman\r\n';
const file = () => new File([csv], 'students.csv', { type: 'text/csv' });
const preview = [
  {
    row: 1,
    center_code: 'DHK-01',
    display_name: 'Ayesha Rahman',
    display_name_alt: null,
    short_display_name: 'Ayesha',
    status: 'active',
    programs: ['MATH'],
    has_student_number: false,
    has_consent_reference: true,
    code_masked: null,
  },
];

describe('import wizard (W18, FR-092..FR-095)', () => {
  it('TC-IMP-001 dry run shows row problems and imports valid rows plus confirmed duplicates', async () => {
    const user = userEvent.setup();
    const committed = batch({
      status: 'committed',
      reversible: true,
      committed_at: '2026-12-01T05:00:00.000Z',
      version: 2,
      rows: batch().rows.map((r) =>
        r.row === 2 ? { ...r, outcome: 'rejected' } : { ...r, outcome: 'imported' },
      ),
    });
    const m = signIn(meFor(['hq_admin']), {
      'GET /api/v1/imports': () => jsonResponse({ items: [], next_cursor: null }),
      'POST /api/v1/imports': () => jsonResponse({ ...batch(), preview }, 201),
      [`POST /api/v1/imports/${BATCH}/commit`]: () => jsonResponse(committed),
    });
    renderAt('/staff/imports');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Import students' }),
    ).toBeInTheDocument();
    await user.upload(screen.getByLabelText('Choose the file'), file());
    await user.click(screen.getByRole('button', { name: 'Check file' }));

    expect(await screen.findByText('students.csv checked')).toBeInTheDocument();
    const report = screen.getByRole('table', { name: 'Row report' });
    expect(within(report).getByText('start_date: Date is in the future')).toBeInTheDocument();
    expect(within(report).getByRole('link', { name: 'Similar registered student' })).toBeVisible();
    expect(screen.getByRole('table', { name: 'Preview (1 rows)' })).toBeInTheDocument();

    await user.click(within(report).getByRole('checkbox', { name: 'Row 3 is a different child' }));
    await user.click(screen.getByRole('button', { name: 'Import 2 students' }));
    const confirm = await screen.findByRole('alertdialog', { name: 'Import these students?' });
    await user.click(within(confirm).getByRole('button', { name: 'Import 2 students' }));

    expect(
      await screen.findByText('The students were added. Link codes to them before they scan.'),
    ).toBeInTheDocument();
    const commit = callsTo(m.calls, 'POST', `/imports/${BATCH}/commit`)[0]!;
    expect(commit.body).toEqual({
      version: 1,
      content_base64: await fileToBase64(file()),
      confirm_rows: [3],
    });
    expect(callsTo(m.calls, 'POST', '/imports')[0]!.body).toMatchObject({
      file_name: 'students.csv',
    });
  });

  it('TC-IMP-002 explains a file that does not match the template (file-level error)', async () => {
    const user = userEvent.setup();
    signIn(meFor(['hq_admin']), {
      'GET /api/v1/imports': () => jsonResponse({ items: [], next_cursor: null }),
      'POST /api/v1/imports': () =>
        problemResponse('validation-error', 422, {
          code: 'template_mismatch',
          errors: [{ path: 'columns', code: 'missing_column', message: 'display_name missing' }],
        }),
    });
    renderAt('/staff/imports');
    await user.upload(await screen.findByLabelText('Choose the file'), file());
    await user.click(screen.getByRole('button', { name: 'Check file' }));
    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('The file cannot be used')).toBeInTheDocument();
    expect(within(alert).getByText(/columns do not match the template/)).toBeInTheDocument();
    expect(within(alert).getByText('A required column is missing.')).toBeInTheDocument();
  });

  it('TC-IMP-003 reverses a committed batch with a reason (FR-094)', async () => {
    const user = userEvent.setup();
    const committed = batch({ status: 'committed', reversible: true, version: 2 });
    const m = signIn(meFor(['hq_admin']), {
      [`GET /api/v1/imports/${BATCH}`]: () => jsonResponse(committed),
      [`POST /api/v1/imports/${BATCH}/reversal`]: () =>
        jsonResponse({ ...committed, status: 'reversed', reversible: false, version: 3 }),
    });
    renderAt(`/staff/imports/${BATCH}`);
    await user.click(await screen.findByRole('button', { name: 'Reverse import' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Reverse the whole import?' });
    await user.type(within(dialog).getByRole('textbox', { name: /^Reason/ }), 'Wrong file');
    await user.click(within(dialog).getByRole('button', { name: 'Reverse import' }));
    expect(await screen.findByText('This import was reversed.')).toBeInTheDocument();
    await waitFor(() =>
      expect(callsTo(m.calls, 'POST', `/imports/${BATCH}/reversal`)[0]?.body).toEqual({
        version: 2,
        reason: 'Wrong file',
      }),
    );
  });

  it('TC-IMP-001 TC-IMP-002 FR-092 FR-093 rejects other file types before upload and builds an error report without names', async () => {
    const user = userEvent.setup({ applyAccept: false });
    signIn(meFor(['hq_admin']), {
      'GET /api/v1/imports': () => jsonResponse({ items: [], next_cursor: null }),
    });
    renderAt('/staff/imports');
    await user.upload(
      await screen.findByLabelText('Choose the file'),
      new File(['x'], 'photo.png', { type: 'image/png' }),
    );
    expect(await screen.findByText('Choose a .csv or .xlsx file.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Check file' })).toBeDisabled();

    const report = errorReportCsv(batch().rows as Parameters<typeof errorReportCsv>[0]);
    expect(report.split('\r\n')[1]).toBe(
      '2,3,error,start_date,future_date,Date is in the future,,',
    );
    expect(report).not.toContain('Ayesha');
  });
});
