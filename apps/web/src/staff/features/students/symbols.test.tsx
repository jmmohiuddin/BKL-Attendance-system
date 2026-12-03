import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { defaultSettings, SETTING_KEYS, SETTINGS } from '@bkl/contracts';
import { jsonResponse, problemResponse } from '../../../test/helpers.tsx';
import {
  C1,
  callsTo,
  credential,
  meFor,
  programs,
  renderAt,
  S1,
  S2,
  setupHarness,
  signIn,
  studentDetail,
  teardownHarness,
} from '../admin/testing.tsx';

/**
 * FR-034 personal symbol picker in the student forms (TC-CHD-012): only symbols HQ allows
 * (`allowed_student_symbols`), each option a named radio button with the station's picture, the
 * symbol shown on the profile, a removed symbol kept as "no longer offered", and the server's
 * `symbol_not_allowed` refusal shown on the field.
 */

beforeEach(setupHarness);
afterEach(teardownHarness);

function settingsWith(allowed: readonly string[]) {
  const values: Record<string, unknown> = {
    ...defaultSettings(),
    allowed_student_symbols: allowed,
  };
  return {
    center_id: C1,
    config_version: 3,
    settings: SETTING_KEYS.map((key) => ({
      key,
      value: values[key],
      origin: 'global',
      version: 1,
      effective_from: null,
      changed_by: null,
      editable: false,
      scope: SETTINGS[key].scope,
      provisional: SETTINGS[key].provisional,
    })),
  };
}

const centers = {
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

describe('FR-034 personal symbol picker (TC-CHD-012)', () => {
  it('TC-CHD-012 FR-034 add student: offers only the symbols HQ allows, as a named radio group, and sends the choice', async () => {
    const user = userEvent.setup();
    const created = studentDetail({ student_id: S2, symbol: 'boat' });
    const m = signIn(meFor(['center_lead']), {
      'GET /api/v1/programs': () => jsonResponse(programs),
      'GET /api/v1/students': () => jsonResponse({ items: [], next_cursor: null }),
      'GET /api/v1/students/duplicates': () => jsonResponse({ items: [] }),
      'GET /api/v1/settings/global': () => jsonResponse(settingsWith(['boat', 'mango', 'sun'])),
      'POST /api/v1/students': () => jsonResponse(created, 201),
      [`GET /api/v1/students/${S2}`]: () => jsonResponse(created),
      [`GET /api/v1/students/${S2}/credentials`]: () => jsonResponse({ items: [] }),
    });
    renderAt('/staff/students');
    await user.click(await screen.findByRole('button', { name: 'Add student' }));
    const panel = await screen.findByRole('dialog', { name: 'Add a student' });
    const group = await within(panel).findByRole('group', { name: /^Personal symbol/ });
    const radios = within(group).getAllByRole('radio');
    // "No symbol" + the three allowed ones, in the documented order (mango, boat, sun).
    expect(radios.map((r) => r.closest('div')?.textContent)).toEqual([
      'No symbol',
      'Mango',
      'Boat',
      'Sun',
    ]);
    expect(within(group).getByRole('radio', { name: 'No symbol' })).toBeChecked();
    expect(within(group).queryByRole('radio', { name: 'Kite' })).toBeNull();
    // The picture is the station artwork, decorative next to the written name.
    expect(group.querySelector('svg[data-symbol="boat"]')).toHaveAttribute('aria-hidden', 'true');

    await user.type(within(panel).getByRole('textbox', { name: /^Full name/ }), 'Nadia Islam');
    await user.type(within(panel).getByRole('textbox', { name: /^Short name/ }), 'Nadia');
    await user.click(within(panel).getByRole('checkbox', { name: 'Mathematics' }));
    await user.click(within(group).getByRole('radio', { name: 'Boat' }));
    expect(within(group).getByRole('radio', { name: 'Boat' })).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(callsTo(m.calls, 'POST', '/students')).toHaveLength(1));
    expect(callsTo(m.calls, 'POST', '/students')[0]!.body).toMatchObject({
      display_name: 'Nadia Islam',
      symbol: 'boat',
    });
  });

  it('TC-CHD-012 FR-034 add student without a symbol sends no symbol field', async () => {
    const user = userEvent.setup();
    const created = studentDetail({ student_id: S2 });
    const m = signIn(meFor(['center_lead']), {
      'GET /api/v1/programs': () => jsonResponse(programs),
      'GET /api/v1/students': () => jsonResponse({ items: [], next_cursor: null }),
      'GET /api/v1/students/duplicates': () => jsonResponse({ items: [] }),
      'GET /api/v1/settings/global': () => jsonResponse(settingsWith(['mango'])),
      'POST /api/v1/students': () => jsonResponse(created, 201),
      [`GET /api/v1/students/${S2}`]: () => jsonResponse(created),
      [`GET /api/v1/students/${S2}/credentials`]: () => jsonResponse({ items: [] }),
    });
    renderAt('/staff/students');
    await user.click(await screen.findByRole('button', { name: 'Add student' }));
    const panel = await screen.findByRole('dialog', { name: 'Add a student' });
    await within(panel).findByRole('radio', { name: 'Mango' });
    await user.type(within(panel).getByRole('textbox', { name: /^Full name/ }), 'Nadia Islam');
    await user.type(within(panel).getByRole('textbox', { name: /^Short name/ }), 'Nadia');
    await user.click(within(panel).getByRole('checkbox', { name: 'Mathematics' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(callsTo(m.calls, 'POST', '/students')).toHaveLength(1));
    expect(callsTo(m.calls, 'POST', '/students')[0]!.body).not.toHaveProperty('symbol');
  });

  function detailHandlers(
    detail: Record<string, unknown>,
    extra: Record<string, Parameters<typeof signIn>[1][string]> = {},
  ) {
    return {
      'GET /api/v1/programs': () => jsonResponse(programs),
      'GET /api/v1/centers': () => jsonResponse(centers),
      [`GET /api/v1/students/${S1}`]: () => jsonResponse(studentDetail(detail)),
      [`GET /api/v1/students/${S1}/credentials`]: () => jsonResponse({ items: [credential()] }),
      'GET /api/v1/students/duplicates': () => jsonResponse({ items: [] }),
      ...extra,
    };
  }

  it('TC-CHD-012 FR-034 the profile names the symbol; edit keeps a symbol HQ no longer offers and changes it', async () => {
    const user = userEvent.setup();
    const m = signIn(
      meFor(['center_lead']),
      detailHandlers(
        { symbol: 'kite' },
        {
          'GET /api/v1/settings/global': () => jsonResponse(settingsWith(['mango', 'sun'])),
          [`PATCH /api/v1/students/${S1}`]: () =>
            jsonResponse(studentDetail({ symbol: 'sun', version: 4 })),
        },
      ),
    );
    renderAt(`/staff/students/${S1}`);
    expect(await screen.findByRole('heading', { level: 1, name: 'Ayesha Rahman' })).toBeVisible();
    expect(screen.getByText('Personal symbol')).toBeInTheDocument();
    expect(screen.getByText('Kite')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Edit details' }));
    const panel = await screen.findByRole('dialog', { name: 'Edit student details' });
    const group = await within(panel).findByRole('group', { name: /^Personal symbol/ });
    const kept = await within(group).findByRole('radio', { name: 'Kite (no longer offered)' });
    expect(kept).toBeChecked();

    await user.click(within(group).getByRole('radio', { name: 'Sun' }));
    await user.click(within(panel).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(callsTo(m.calls, 'PATCH', `/students/${S1}`)).toHaveLength(1));
    expect(callsTo(m.calls, 'PATCH', `/students/${S1}`)[0]!.body).toEqual({
      version: 3,
      confirm_not_duplicate: false,
      symbol: 'sun',
    });
  });

  it('TC-CHD-012 FR-034 edit: removing the symbol sends null; an unchanged symbol is not sent', async () => {
    const user = userEvent.setup();
    const m = signIn(
      meFor(['center_lead']),
      detailHandlers(
        { symbol: 'mango' },
        {
          'GET /api/v1/settings/global': () => jsonResponse(settingsWith(['mango'])),
          [`PATCH /api/v1/students/${S1}`]: [
            () => jsonResponse(studentDetail({ symbol: 'mango', short_display_name: 'Ayu' })),
            () => jsonResponse(studentDetail({ symbol: null, version: 5 })),
          ],
        },
      ),
    );
    renderAt(`/staff/students/${S1}`);
    await user.click(await screen.findByRole('button', { name: 'Edit details' }));
    let panel = await screen.findByRole('dialog', { name: 'Edit student details' });
    await within(panel).findByRole('radio', { name: 'Mango' });
    const short = within(panel).getByRole('textbox', { name: /^Short name/ });
    await user.clear(short);
    await user.type(short, 'Ayu');
    await user.click(within(panel).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(callsTo(m.calls, 'PATCH', `/students/${S1}`)).toHaveLength(1));
    expect(callsTo(m.calls, 'PATCH', `/students/${S1}`)[0]!.body).not.toHaveProperty('symbol');

    await user.click(await screen.findByRole('button', { name: 'Edit details' }));
    panel = await screen.findByRole('dialog', { name: 'Edit student details' });
    await user.click(await within(panel).findByRole('radio', { name: 'No symbol' }));
    await user.click(within(panel).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(callsTo(m.calls, 'PATCH', `/students/${S1}`)).toHaveLength(2));
    expect(callsTo(m.calls, 'PATCH', `/students/${S1}`)[1]!.body).toMatchObject({ symbol: null });
  });

  it('TC-CHD-012 FR-034 the allowed list is HQ-wide: a record without a home center still offers the symbols and never asks a center for them', async () => {
    const user = userEvent.setup();
    const m = signIn(
      meFor(['center_lead']),
      detailHandlers(
        { home_center_id: null },
        {
          'GET /api/v1/settings/global': () => jsonResponse(settingsWith(['sun'])),
          [`PATCH /api/v1/students/${S1}`]: () =>
            jsonResponse(studentDetail({ home_center_id: null, symbol: 'sun', version: 4 })),
        },
      ),
    );
    renderAt(`/staff/students/${S1}`);
    await user.click(await screen.findByRole('button', { name: 'Edit details' }));
    const panel = await screen.findByRole('dialog', { name: 'Edit student details' });
    await user.click(await within(panel).findByRole('radio', { name: 'Sun' }));
    await user.click(within(panel).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(callsTo(m.calls, 'PATCH', `/students/${S1}`)).toHaveLength(1));
    expect(callsTo(m.calls, 'PATCH', `/students/${S1}`)[0]!.body).toMatchObject({ symbol: 'sun' });
    expect(m.calls.some((c) => /\/centers\/[^/]+\/settings/.test(c.url))).toBe(false);
  });

  it('TC-CHD-012 FR-034 the server refusal symbol_not_allowed (422) is shown on the symbol field', async () => {
    const user = userEvent.setup();
    signIn(
      meFor(['center_lead']),
      detailHandlers(
        {},
        {
          'GET /api/v1/settings/global': () => jsonResponse(settingsWith(['mango'])),
          [`PATCH /api/v1/students/${S1}`]: () =>
            problemResponse('validation-error', 422, {
              errors: [
                {
                  path: 'symbol',
                  code: 'symbol_not_allowed',
                  message: 'Not in the allowed symbols',
                },
              ],
            }),
        },
      ),
    );
    renderAt(`/staff/students/${S1}`);
    await user.click(await screen.findByRole('button', { name: 'Edit details' }));
    const panel = await screen.findByRole('dialog', { name: 'Edit student details' });
    await user.click(await within(panel).findByRole('radio', { name: 'Mango' }));
    await user.click(within(panel).getByRole('button', { name: 'Save' }));
    const group = within(panel).getByRole('group', { name: /^Personal symbol/ });
    expect(
      await within(group).findByText('HQ no longer offers this symbol. Choose another one.'),
    ).toBeInTheDocument();
    expect(group).toHaveAttribute('aria-invalid', 'true');
  });

  it('TC-CHD-012 FR-034 when the allowed list cannot be read, the picker says so and sends nothing', async () => {
    const user = userEvent.setup();
    const m = signIn(
      meFor(['center_lead']),
      detailHandlers(
        { symbol: 'mango' },
        {
          'GET /api/v1/settings/global': () => problemResponse('forbidden', 403),
          [`PATCH /api/v1/students/${S1}`]: () => jsonResponse(studentDetail({ version: 4 })),
        },
      ),
    );
    renderAt(`/staff/students/${S1}`);
    await user.click(await screen.findByRole('button', { name: 'Edit details' }));
    const panel = await screen.findByRole('dialog', { name: 'Edit student details' });
    expect(
      await within(panel).findByText(
        'The list of symbols could not be loaded. The symbol stays as it is.',
      ),
    ).toBeInTheDocument();
    expect(within(panel).queryAllByRole('radio')).toHaveLength(0);
    const short = within(panel).getByRole('textbox', { name: /^Short name/ });
    await user.type(short, 'x');
    await user.click(within(panel).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(callsTo(m.calls, 'PATCH', `/students/${S1}`)).toHaveLength(1));
    expect(callsTo(m.calls, 'PATCH', `/students/${S1}`)[0]!.body).not.toHaveProperty('symbol');
  });
});
