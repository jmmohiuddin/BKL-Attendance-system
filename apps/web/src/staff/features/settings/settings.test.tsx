import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import {
  defaultSettings,
  SETTING_KEYS,
  SETTINGS,
  translate,
  type MessageKey,
  type MessageParams,
} from '@bkl/contracts';
import type { TFunction } from '../../../shared/i18n/index.ts';
import { jsonResponse, problemResponse } from '../../../test/helpers.tsx';
import {
  C1,
  C2,
  callsTo,
  meFor,
  renderAt,
  setupHarness,
  signIn,
  teardownHarness,
} from '../admin/testing.tsx';
import { valueText } from './SettingEditor.tsx';

beforeEach(setupHarness);
afterEach(teardownHarness);

/** Center settings as the API returns them for a Center Lead (center_lead keys editable). */
function centerSettings(over: Record<string, unknown> = {}, version = 7) {
  const values: Record<string, unknown> = { ...defaultSettings(), volume_max: 80, ...over };
  return {
    center_id: C1,
    config_version: version,
    settings: SETTING_KEYS.map((key) => ({
      key,
      value: values[key],
      origin: key === 'volume' ? 'center' : 'global',
      version: 1,
      effective_from: null,
      changed_by: null,
      editable: SETTINGS[key].scope === 'center' && SETTINGS[key].editableBy === 'center_lead',
      scope: SETTINGS[key].scope,
      provisional: SETTINGS[key].provisional,
    })),
  };
}

describe('center settings (W-S10, FR-034, FR-053, FR-069)', () => {
  it('TC-FR-007 FR-034 FR-069 lets a Center Lead change only allowed keys within HQ limits, with a reason', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['center_lead']), {
      [`GET /api/v1/centers/${C1}/settings`]: () => jsonResponse(centerSettings({ volume: 60 })),
      [`PATCH /api/v1/centers/${C1}/settings`]: () =>
        jsonResponse(centerSettings({ volume: 70 }, 8)),
    });
    renderAt('/staff/settings');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Centers and settings' }),
    ).toBeInTheDocument();
    const volume = await screen.findByRole('spinbutton', { name: /^Station sound volume/ });
    expect(screen.getByText(/HQ limit: at most 80\./)).toBeInTheDocument();
    // HQ-only keys are shown read-only.
    expect(
      screen.getByRole('spinbutton', { name: /^Ignore a departure scan within/ }),
    ).toBeDisabled();

    await user.clear(volume);
    await user.type(volume, '95');
    expect(await screen.findByText('Outside the limits set by HQ.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(callsTo(m.calls, 'PATCH', `/centers/${C1}/settings`)).toHaveLength(0);

    await user.clear(volume);
    await user.type(volume, '70');
    await user.type(screen.getByRole('textbox', { name: /^Reason/ }), 'Room is noisy');
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    await waitFor(() =>
      expect(callsTo(m.calls, 'PATCH', `/centers/${C1}/settings`)).toHaveLength(1),
    );
    expect(callsTo(m.calls, 'PATCH', `/centers/${C1}/settings`)[0]!.body).toEqual({
      values: { volume: 70 },
      reset: [],
      expected_config_version: 7,
      reason: 'Room is noisy',
    });
    expect(await screen.findByText('Configuration version 8.')).toBeInTheDocument();
  });

  it('TC-FR-007 FR-053 FR-069 shows a conflict when the configuration changed meanwhile, and maps field errors', async () => {
    const user = userEvent.setup();
    signIn(meFor(['center_lead']), {
      [`GET /api/v1/centers/${C1}/settings`]: () => jsonResponse(centerSettings()),
      [`PATCH /api/v1/centers/${C1}/settings`]: [
        () =>
          problemResponse('validation-error', 422, {
            errors: [
              { path: 'values.long_stay_min', code: 'outside_hq_limits', message: 'Between' },
            ],
          }),
        () => problemResponse('conflict', 409, { code: 'version_mismatch' }),
      ],
    });
    renderAt('/staff/settings');
    const longStay = await screen.findByRole('spinbutton', { name: /^Long stay alert after/ });
    await user.clear(longStay);
    await user.type(longStay, '200');
    await user.type(screen.getByRole('textbox', { name: /^Reason/ }), 'Longer classes');
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(await screen.findByText('Outside the limits set by HQ.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    expect(
      await screen.findByRole('alertdialog', { name: 'Someone else changed this' }),
    ).toBeInTheDocument();
  });

  it('TC-FR-007 TC-UAT-003 FR-069 HQ administrator adds a center with a permanent code', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['hq_admin']), {
      [`GET /api/v1/centers/${C1}/settings`]: () => jsonResponse(centerSettings()),
      'GET /api/v1/centers': () => jsonResponse({ items: [], next_cursor: null }),
      'POST /api/v1/centers': () =>
        jsonResponse(
          {
            center_id: '0190a000-0000-7000-8000-000000000003',
            center_code: 'UTT-03',
            name: 'Uttara',
            time_zone: 'Asia/Dhaka',
            status: 'active',
            created_at: '2026-12-01T00:00:00.000Z',
            updated_at: '2026-12-01T00:00:00.000Z',
            version: 1,
          },
          201,
        ),
    });
    renderAt('/staff/settings');
    await user.click(await screen.findByRole('tab', { name: 'Centers' }));
    await user.click(await screen.findByRole('button', { name: 'Add center' }));
    const panel = await screen.findByRole('dialog', { name: 'Add center' });
    await user.type(within(panel).getByRole('textbox', { name: /^Center code/ }), 'utt-03');
    await user.type(within(panel).getByRole('textbox', { name: /^Center name/ }), 'Uttara');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(callsTo(m.calls, 'POST', '/centers')).toHaveLength(1));
    expect(callsTo(m.calls, 'POST', '/centers')[0]!.body).toEqual({
      center_code: 'UTT-03',
      name: 'Uttara',
      time_zone: 'Asia/Dhaka',
      status: 'active',
    });
  });

  it('TC-STF-008 FR-070 switching the center in the header switches the settings view', async () => {
    const user = userEvent.setup();
    const m = signIn(meFor(['hq_admin']), {
      [`GET /api/v1/centers/${C1}/settings`]: () => jsonResponse(centerSettings({ volume: 60 })),
      [`GET /api/v1/centers/${C2}/settings`]: () =>
        jsonResponse({ ...centerSettings({ volume: 40 }), center_id: C2 }),
      'GET /api/v1/settings/global': () => jsonResponse(centerSettings()),
      'GET /api/v1/centers': () => jsonResponse({ items: [], next_cursor: null }),
    });
    renderAt('/staff/settings');
    expect(await screen.findByText(/Settings for Dhanmondi\./)).toBeInTheDocument();
    // The header switcher is the first "Center" picker; the page's own picker comes after it.
    const [headerSwitcher] = screen.getAllByRole('combobox', { name: /^Center/ });
    await user.selectOptions(headerSwitcher!, C2);
    expect(await screen.findByText(/Settings for Mirpur\./)).toBeInTheDocument();
    for (const picker of screen.getAllByRole('combobox', { name: /^Center/ })) {
      expect(picker).toHaveValue(C2);
    }
    await waitFor(() => expect(callsTo(m.calls, 'GET', `/centers/${C2}/settings`)).toHaveLength(1));
  });
});

describe('allowed personal symbols (FR-034, OQ-021)', () => {
  function globalSettings(allowed: readonly string[]) {
    const base = centerSettings({ allowed_student_symbols: allowed });
    return {
      config_version: base.config_version,
      settings: base.settings.map((s) => ({
        ...s,
        origin: 'global',
        editable: s.key === 'allowed_student_symbols',
      })),
    };
  }

  it('TC-CHD-012 FR-034 HQ narrows the symbols with named choices (picture + name), saved with a reason', async () => {
    const user = userEvent.setup();
    const all = SETTINGS.allowed_student_symbols.default;
    const m = signIn(meFor(['hq_admin']), {
      [`GET /api/v1/centers/${C1}/settings`]: () => jsonResponse(centerSettings()),
      'GET /api/v1/settings/global': () => jsonResponse(globalSettings(all)),
      'PATCH /api/v1/settings/global': () =>
        jsonResponse(globalSettings(all.filter((s) => s !== 'cat'))),
      'GET /api/v1/centers': () => jsonResponse({ items: [], next_cursor: null }),
    });
    renderAt('/staff/settings');
    await user.click(await screen.findByRole('tab', { name: 'Global defaults' }));
    const group = await screen.findByRole('group', {
      name: 'Personal symbols staff may give a student',
    });
    // Every symbol has a readable name; the picture is decorative.
    const mango = within(group).getByRole('checkbox', { name: 'Mango' });
    expect(mango).toBeChecked();
    expect(within(group).getAllByRole('checkbox')).toHaveLength(all.length);
    expect(group.querySelector('svg[data-symbol="water_lily"]')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    await user.click(within(group).getByRole('checkbox', { name: 'Cat' }));
    await user.type(screen.getByRole('textbox', { name: /^Reason/ }), 'Educator review result');
    await user.click(screen.getByRole('button', { name: 'Save settings' }));
    await waitFor(() => expect(callsTo(m.calls, 'PATCH', '/settings/global')).toHaveLength(1));
    const body = callsTo(m.calls, 'PATCH', '/settings/global')[0]!.body as {
      values: Record<string, unknown>;
      reason: string;
    };
    expect(body.values).toEqual({ allowed_student_symbols: all.filter((s) => s !== 'cat') });
    expect(body.reason).toBe('Educator review result');
  });

  it('TC-CHD-012 FR-034 a stored list of symbols reads as names in both languages', () => {
    const en = ((k: MessageKey, p?: MessageParams) => translate('en', k, p)) as TFunction;
    const bn = ((k: MessageKey, p?: MessageParams) => translate('bn', k, p)) as TFunction;
    expect(valueText(en, 'allowed_student_symbols', ['mango', 'water_lily'])).toBe(
      'Mango, Water lily',
    );
    expect(valueText(bn, 'allowed_student_symbols', ['mango', 'boat'])).toBe('আম, নৌকা');
  });
});
