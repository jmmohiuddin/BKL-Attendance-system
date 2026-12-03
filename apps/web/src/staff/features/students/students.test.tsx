import { act, render, screen, waitFor, within } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { routes } from '../../../app/router.tsx';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { jsonResponse, problemResponse } from '../../../test/helpers.tsx';
import {
  C1,
  callsTo,
  credential,
  meFor,
  programs,
  queryOf,
  renderAt,
  S1,
  S2,
  setupHarness,
  signIn,
  student,
  studentDetail,
  teardownHarness,
} from '../admin/testing.tsx';

beforeEach(setupHarness);
afterEach(teardownHarness);

const centersList = {
  items: [
    {
      center_id: C1,
      center_code: 'DHK-01',
      name: 'Dhanmondi',
      time_zone: 'Asia/Dhaka',
      status: 'active',
      created_at: '2026-01-01T00:00:00.000Z',
      updated_at: '2026-01-01T00:00:00.000Z',
      version: 1,
    },
  ],
  next_cursor: null,
};

describe('student list (W12, FR-057, UX-013)', () => {
  it('TC-STU-001 lists students of the selected center and searches by name', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['center_lead']), {
      'GET /api/v1/programs': () => jsonResponse(programs),
      'GET /api/v1/students': (req) =>
        jsonResponse({
          items: queryOf(req).get('q') === 'zzz' ? [] : [student()],
          next_cursor: null,
        }),
    });
    renderAt('/staff/students');
    expect(await screen.findByRole('heading', { level: 1, name: 'Students' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Ayesha Rahman' })).toHaveAttribute(
      'href',
      `/staff/students/${S1}`,
    );
    const first = callsTo(m.calls, 'GET', '/students')[0]!;
    expect(queryOf(first).get('center_id')).toBe(C1);

    await user.type(screen.getByRole('searchbox', { name: /Search students/ }), 'zzz');
    expect(
      await screen.findByText(/No student matches/, undefined, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(callsTo(m.calls, 'GET', '/students').some((c) => queryOf(c).get('q') === 'zzz')).toBe(
      true,
    );
  });

  it('TC-SEC-001 hides add and code actions from staff without the permissions (FR-072)', async () => {
    signIn(meFor(['center_staff']), {
      'GET /api/v1/programs': () => jsonResponse(programs),
      'GET /api/v1/students': () => jsonResponse({ items: [student()], next_cursor: null }),
    });
    renderAt('/staff/students');
    expect(await screen.findByRole('link', { name: 'Ayesha Rahman' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add student' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Check a code' })).not.toBeInTheDocument();
  });
});

describe('add student with duplicate warning (W17, FR-057, FR-058)', () => {
  it('TC-STU-002 warns about a possible duplicate and needs confirmation before saving', async () => {
    const user = userEvent.setup();
    const created = studentDetail({ student_id: S2, display_name: 'Ayesha Rahman' });
    const m = signIn(meFor(['center_lead']), {
      'GET /api/v1/programs': () => jsonResponse(programs),
      'GET /api/v1/students': () => jsonResponse({ items: [], next_cursor: null }),
      'GET /api/v1/students/duplicates': () =>
        jsonResponse({
          items: [
            {
              student_id: S1,
              display_name: 'Ayesha Rahman',
              display_name_alt: null,
              short_display_name: 'Ayesha',
              status: 'active',
              home_center_id: C1,
              same_center: true,
              matched_on: ['name'],
              score: 0.95,
            },
          ],
        }),
      'POST /api/v1/students': [
        () =>
          problemResponse('conflict', 409, {
            code: 'possible_duplicate',
            errors: [{ path: 'confirm_not_duplicate', message: 'Possible duplicate' }],
          }),
        () => jsonResponse(created, 201),
      ],
      [`GET /api/v1/students/${S2}`]: () => jsonResponse(created),
      [`GET /api/v1/students/${S2}/credentials`]: () => jsonResponse({ items: [] }),
    });
    renderAt('/staff/students');
    await user.click(await screen.findByRole('button', { name: 'Add student' }));
    const panel = await screen.findByRole('dialog', { name: 'Add a student' });
    await user.type(within(panel).getByRole('textbox', { name: /^Full name/ }), 'Ayesha Rahman');
    await user.type(within(panel).getByRole('textbox', { name: /^Short name/ }), 'Ayesha');
    await user.click(within(panel).getByRole('checkbox', { name: 'Mathematics' }));

    expect(
      await within(panel).findByText('Is this a student who is already registered?', undefined, {
        timeout: 3000,
      }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(
      await within(panel).findByText(/Confirm that this is a different child/),
    ).toBeInTheDocument();
    await user.click(
      within(panel).getByRole('checkbox', { name: 'I checked: this is a different child' }),
    );
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('heading', { level: 1, name: 'Ayesha Rahman' })).toBeVisible();
    const posts = callsTo(m.calls, 'POST', '/students');
    expect(posts).toHaveLength(2);
    expect(posts[1]!.body).toMatchObject({
      display_name: 'Ayesha Rahman',
      short_display_name: 'Ayesha',
      center_id: C1,
      confirm_not_duplicate: true,
      draft: false,
    });
  });
});

describe('student detail (W13, FR-059, FR-053)', () => {
  function detailHandlers(extra: Record<string, Parameters<typeof signIn>[1][string]> = {}) {
    return {
      'GET /api/v1/programs': () => jsonResponse(programs),
      'GET /api/v1/centers': () => jsonResponse(centersList),
      [`GET /api/v1/students/${S1}`]: () => jsonResponse(studentDetail()),
      [`GET /api/v1/students/${S1}/credentials`]: () => jsonResponse({ items: [credential()] }),
      ...extra,
    };
  }

  it('TC-STU-003 changes status with a reason and the version it was based on', async () => {
    const user = userEvent.setup();
    const m = signIn(
      meFor(['center_lead']),
      detailHandlers({
        [`PATCH /api/v1/students/${S1}`]: () =>
          jsonResponse(studentDetail({ status: 'inactive', inactive_reason: 'Ill', version: 4 })),
      }),
    );
    renderAt(`/staff/students/${S1}`);
    expect(await screen.findByRole('heading', { level: 1, name: 'Ayesha Rahman' })).toBeVisible();
    expect(await screen.findByText('•••001')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Change status' }));
    const dialog = await screen.findByRole('dialog', { name: 'Change status' });
    await user.click(within(dialog).getByRole('radio', { name: 'Inactive' }));
    await user.click(within(dialog).getByRole('button', { name: 'Change status' }));
    expect(within(dialog).getByText('Write a reason of 1-200 characters.')).toBeInTheDocument();
    await user.type(within(dialog).getByRole('textbox', { name: /^Why inactive/ }), 'Ill');
    await user.type(within(dialog).getByRole('textbox', { name: /^Reason/ }), 'Family call');
    await user.click(within(dialog).getByRole('button', { name: 'Change status' }));
    await waitFor(() => expect(callsTo(m.calls, 'PATCH', `/students/${S1}`)).toHaveLength(1));
    expect(callsTo(m.calls, 'PATCH', `/students/${S1}`)[0]!.body).toEqual({
      version: 3,
      status: 'inactive',
      reason: 'Family call',
      inactive_reason: 'Ill',
    });
  });

  it('TC-STU-003 FR-053 shows the conflict dialog when someone else saved first (FR-053)', async () => {
    const user = userEvent.setup();
    signIn(
      meFor(['center_lead']),
      detailHandlers({
        [`PATCH /api/v1/students/${S1}`]: () =>
          problemResponse('conflict', 409, { code: 'version_mismatch' }),
      }),
    );
    renderAt(`/staff/students/${S1}`);
    await user.click(await screen.findByRole('button', { name: 'Change status' }));
    const dialog = await screen.findByRole('dialog', { name: 'Change status' });
    await user.click(within(dialog).getByRole('radio', { name: 'Left' }));
    await user.type(within(dialog).getByRole('textbox', { name: /^Reason/ }), 'Moved away');
    await user.click(within(dialog).getByRole('button', { name: 'Change status' }));
    expect(
      await screen.findByRole('alertdialog', { name: 'Someone else changed this' }),
    ).toBeInTheDocument();
  });

  it('TC-CRD-001 links a scanned code and reports a code already in use (FR-064, FR-066)', async () => {
    const user = userEvent.setup();
    const m = signIn(
      meFor(['center_lead']),
      detailHandlers({
        [`GET /api/v1/students/${S1}/credentials`]: () => jsonResponse({ items: [] }),
        [`POST /api/v1/students/${S1}/credentials`]: [
          () =>
            problemResponse('conflict', 409, {
              code: 'credential_value_in_use',
              errors: [
                {
                  path: 'value',
                  code: 'credential_value_in_use_by_visible_student',
                  message: `In use by ${S2}`,
                },
              ],
            }),
          () => jsonResponse(credential({ value_masked: '•••777' }), 201),
        ],
      }),
    );
    renderAt(`/staff/students/${S1}`);
    expect(await screen.findByText('No code linked')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Link a code' }));
    const dialog = await screen.findByRole('dialog', { name: 'Link a code' });
    await user.type(within(dialog).getByRole('textbox', { name: /^Code/ }), 'BKL-000777');
    await user.click(within(dialog).getByRole('button', { name: 'Link code' }));
    expect(await within(dialog).findByText('This code is already linked')).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'Open that student' })).toHaveAttribute(
      'href',
      `/staff/students/${S2}`,
    );
    await user.click(within(dialog).getByRole('button', { name: 'Link code' }));
    await waitFor(() =>
      expect(callsTo(m.calls, 'POST', `/students/${S1}/credentials`)).toHaveLength(2),
    );
    expect(callsTo(m.calls, 'POST', `/students/${S1}/credentials`)[0]!.body).toMatchObject({
      kind: 'worksheet_code',
      activate: true,
      value: 'BKL-000777',
    });
  });

  it('TC-SEC-001 FR-072 shows a not-found state for a student outside the user scope (404)', async () => {
    signIn(meFor(['center_staff']), {
      'GET /api/v1/programs': () => jsonResponse(programs),
      [`GET /api/v1/students/${S1}`]: () => problemResponse('not-found', 404),
    });
    renderAt(`/staff/students/${S1}`);
    expect(await screen.findByText('Student not found')).toBeInTheDocument();
  });

  it('TC-SEC-001 FR-072 moving from a visible student to an out-of-scope one never keeps the first on screen', async () => {
    signIn(meFor(['center_staff']), {
      'GET /api/v1/programs': () => jsonResponse(programs),
      [`GET /api/v1/students/${S1}`]: () => jsonResponse(studentDetail()),
      [`GET /api/v1/students/${S1}/credentials`]: () => jsonResponse({ items: [] }),
      [`GET /api/v1/students/${S2}`]: () => problemResponse('not-found', 404),
    });
    const router = renderAt(`/staff/students/${S1}`);
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Ayesha Rahman' }),
    ).toBeInTheDocument();
    await act(() => router.navigate(`/staff/students/${S2}`));
    expect(await screen.findByText('Student not found')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Ayesha Rahman' })).not.toBeInTheDocument();
  });

  it('TC-CRD-001 FR-066 a code conflict names the owning student when the server allows it', async () => {
    const user = userEvent.setup();
    signIn(
      meFor(['center_lead']),
      detailHandlers({
        [`GET /api/v1/students/${S1}/credentials`]: () => jsonResponse({ items: [] }),
        [`GET /api/v1/students/${S2}`]: () =>
          jsonResponse(studentDetail({ student_id: S2, display_name: 'Rafi Islam' })),
        [`POST /api/v1/students/${S1}/credentials`]: () =>
          problemResponse('conflict', 409, {
            code: 'credential_value_in_use',
            errors: [
              {
                path: 'value',
                code: 'credential_value_in_use_by_visible_student',
                message: `This code is already used by student ${S2}`,
              },
            ],
          }),
      }),
    );
    renderAt(`/staff/students/${S1}`);
    await user.click(await screen.findByRole('button', { name: 'Link a code' }));
    const dialog = await screen.findByRole('dialog', { name: 'Link a code' });
    await user.type(within(dialog).getByRole('textbox', { name: /^Code/ }), 'BKL-000777');
    await user.click(within(dialog).getByRole('button', { name: 'Link code' }));
    expect(await within(dialog).findByRole('link', { name: 'Open Rafi Islam' })).toHaveAttribute(
      'href',
      `/staff/students/${S2}`,
    );
  });

  it('TC-CRD-001 FR-066 a code conflict with a hidden owner names nobody', async () => {
    const user = userEvent.setup();
    const m = signIn(
      meFor(['center_lead']),
      detailHandlers({
        [`GET /api/v1/students/${S1}/credentials`]: () => jsonResponse({ items: [] }),
        [`POST /api/v1/students/${S1}/credentials`]: () =>
          problemResponse('conflict', 409, {
            code: 'credential_value_in_use',
            errors: [
              {
                path: 'value',
                code: 'credential_value_in_use',
                message: 'This code is already used',
              },
            ],
          }),
      }),
    );
    renderAt(`/staff/students/${S1}`);
    await user.click(await screen.findByRole('button', { name: 'Link a code' }));
    const dialog = await screen.findByRole('dialog', { name: 'Link a code' });
    await user.type(within(dialog).getByRole('textbox', { name: /^Code/ }), 'BKL-000777');
    await user.click(within(dialog).getByRole('button', { name: 'Link code' }));
    expect(await within(dialog).findByText('This code is already linked')).toBeInTheDocument();
    expect(within(dialog).queryByRole('link')).not.toBeInTheDocument();
    expect(callsTo(m.calls, 'GET', `/students/${S2}`)).toHaveLength(0);
  });

  it('TC-STU-001 UX-013 keeps the typed search in the address after the debounce', async () => {
    const user = userEvent.setup();
    signIn(meFor(['center_lead']), {
      'GET /api/v1/programs': () => jsonResponse(programs),
      'GET /api/v1/students': () => jsonResponse({ items: [student()], next_cursor: null }),
    });
    const router = renderAt('/staff/students');
    await user.type(await screen.findByRole('searchbox', { name: /^Search/ }), 'Ayesha');
    await waitFor(() => expect(router.state.location.search).toBe('?q=Ayesha'));
  });

  it('TC-E2E-009 FR-064 UX-023 "save and link a code" opens the link dialog once and clears the request', async () => {
    signIn(
      meFor(['center_lead']),
      detailHandlers({
        [`GET /api/v1/students/${S1}/credentials`]: () => jsonResponse({ items: [] }),
      }),
    );
    const router = createMemoryRouter(routes, {
      initialEntries: [{ pathname: `/staff/students/${S1}`, state: { linkCode: true } }],
    });
    render(<RouterProvider router={router} />);
    expect(await screen.findByRole('dialog', { name: 'Link a code' })).toBeInTheDocument();
    await waitFor(() => expect(router.state.location.state).toBeNull());
  });

  it('TC-STU-002 FR-058 a new possible duplicate clears an earlier "different child" confirmation', async () => {
    const user = userEvent.setup();
    const cand = (id: string, name: string, on: string) => ({
      student_id: id,
      display_name: name,
      display_name_alt: null,
      short_display_name: name.split(' ')[0],
      status: 'active',
      home_center_id: C1,
      same_center: true,
      matched_on: [on],
      score: 0.9,
    });
    signIn(meFor(['center_lead']), {
      'GET /api/v1/programs': () => jsonResponse(programs),
      'GET /api/v1/students': () => jsonResponse({ items: [], next_cursor: null }),
      'GET /api/v1/students/duplicates': (req) =>
        jsonResponse({
          items: queryOf(req).get('student_number')
            ? [cand(S1, 'Ayesha Rahman', 'name'), cand(S2, 'Ayesha Begum', 'student_number')]
            : [cand(S1, 'Ayesha Rahman', 'name')],
        }),
    });
    renderAt('/staff/students');
    await user.click(await screen.findByRole('button', { name: 'Add student' }));
    const panel = await screen.findByRole('dialog', { name: 'Add a student' });
    await user.type(within(panel).getByRole('textbox', { name: /^Full name/ }), 'Ayesha Rahman');
    const confirm = await within(panel).findByRole(
      'checkbox',
      { name: 'I checked: this is a different child' },
      { timeout: 3000 },
    );
    await user.click(confirm);
    expect(confirm).toBeChecked();
    await user.type(within(panel).getByRole('textbox', { name: /^Student number/ }), 'BKL-42');
    expect(
      await within(panel).findByRole('link', { name: /Ayesha Begum/ }, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(
      within(panel).getByRole('checkbox', { name: 'I checked: this is a different child' }),
    ).not.toBeChecked();
  });

  it('TC-CRD-002 FR-066 FR-068 replaces a lost code with a generated one shown once', async () => {
    const user = userEvent.setup();
    const linked = credential({
      assignments: [
        {
          assignment_id: '0190a000-0000-7000-8000-000000000451',
          student_id: S1,
          center_id: C1,
          valid_from: '2026-11-01T04:00:00.000Z',
          valid_to: null,
          reason: null,
        },
      ],
    });
    const issued = credential({
      credential_id: '0190a000-0000-7000-8000-000000000402',
      value_masked: '•••XYZ',
      value: 'K7QF-2M9P-XYZ',
      assignments: linked.assignments,
    });
    const m = signIn(
      meFor(['center_lead']),
      detailHandlers({
        [`GET /api/v1/students/${S1}/credentials`]: () => jsonResponse({ items: [linked] }),
        [`POST /api/v1/credentials/${linked.credential_id}/replacement`]: () =>
          jsonResponse({ revoked: { ...linked, status: 'revoked' }, issued }),
      }),
    );
    renderAt(`/staff/students/${S1}`);
    await user.click(await screen.findByRole('button', { name: 'Replace' }));
    const dialog = await screen.findByRole('dialog', { name: /^Replace code/ });
    await user.click(within(dialog).getByRole('button', { name: 'Replace' }));
    expect(
      callsTo(m.calls, 'POST', `/credentials/${linked.credential_id}/replacement`),
    ).toHaveLength(0);
    await user.selectOptions(within(dialog).getByRole('combobox', { name: /^Reason/ }), 'lost');
    await user.click(within(dialog).getByRole('radio', { name: 'Make a new code for a card' }));
    await user.click(within(dialog).getByRole('button', { name: 'Replace' }));
    const shown = await screen.findByRole('dialog', { name: 'New code' });
    expect(within(shown).getByText('K7QF-2M9P-XYZ')).toBeInTheDocument();
    expect(
      callsTo(m.calls, 'POST', `/credentials/${linked.credential_id}/replacement`)[0]!.body,
    ).toEqual({
      version: 1,
      reason: 'lost',
      generate: true,
    });
  });
});
