import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { jsonResponse } from '../../../test/helpers.tsx';
import {
  attention,
  C1,
  meFor,
  renderAt,
  session,
  SES1,
  setupHarness,
  signIn,
  teardownHarness,
  today,
} from './testing.tsx';

beforeEach(setupHarness);
afterEach(teardownHarness);

/**
 * Today screen completeness (COMPLETENESS_AUDIT §4 items 16 and 37):
 *  - FR-062 / TC-STU-004: incomplete (draft) student records are counted on Today, with a link to
 *    the drafts for staff who can see the student register;
 *  - UX-016 / TC-UX-003: one primary button per screen (Today, and its side panel).
 */

const TODAY = `GET /api/v1/centers/${C1}/today`;

function withIncomplete(n: number | undefined) {
  const base = today();
  return today({
    status_strip: {
      ...base.status_strip,
      ...(n === undefined ? {} : { incomplete_records_count: n }),
    },
  });
}

describe('FR-062 incomplete student records on Today', () => {
  it('TC-STU-004 FR-062 the draft count shows in the status strip and links to the drafts', async () => {
    const user = userEvent.setup();
    signIn(meFor(['center_lead']), { [TODAY]: () => jsonResponse(withIncomplete(3)) });
    const router = renderAt('/staff/today');
    const item = await screen.findByTestId('tdy-incomplete', {}, { timeout: 5000 });
    expect(item).toHaveTextContent('3 incomplete student records');
    await user.click(within(item).getByRole('link', { name: 'Complete them' }));
    expect(router.state.location.pathname).toBe('/staff/students');
    expect(router.state.location.search).toBe('?status=draft');
  });

  it.each([0, undefined])(
    'TC-STU-004 FR-062 nothing is shown for %s drafts (none, or an older API that does not report them)',
    async (n) => {
      signIn(meFor(['center_lead']), { [TODAY]: () => jsonResponse(withIncomplete(n)) });
      renderAt('/staff/today');
      await screen.findByRole('region', { name: 'Needs attention' }, { timeout: 5000 });
      expect(screen.queryByTestId('tdy-incomplete')).toBeNull();
    },
  );

  it('TC-STU-004 FR-062 RBAC: a role without the student register does not see the count', async () => {
    signIn(
      meFor(['center_lead'], { permissions: ['today.view', 'centers.read', 'stations.status'] }),
      {
        [TODAY]: () => jsonResponse(withIncomplete(3)),
      },
    );
    renderAt('/staff/today');
    await screen.findByRole('region', { name: 'Needs attention' }, { timeout: 5000 });
    expect(screen.queryByTestId('tdy-incomplete')).toBeNull();
  });
});

describe('UX-016 one primary button per screen (Today)', () => {
  const primaries = () => document.querySelectorAll('main .bkl-button--primary');

  it('TC-UX-003 UX-016 the Today screen has no competing primary buttons', async () => {
    signIn(meFor(['center_lead']), {
      [TODAY]: () =>
        jsonResponse(
          today({
            needs_attention: { items: [attention()], count: 1, next_cursor: null },
            status_strip: { ...today().status_strip, incomplete_records_count: 2 },
          }),
        ),
    });
    renderAt('/staff/today');
    await screen.findByRole('region', { name: 'Needs attention' }, { timeout: 5000 });
    expect(primaries().length).toBeLessThanOrEqual(1);
  });

  it('TC-UX-003 UX-016 the resolve side panel has exactly one primary action', async () => {
    const user = userEvent.setup();
    signIn(meFor(['center_staff']), {
      [TODAY]: () => jsonResponse(today()),
      [`GET /api/v1/sessions/${SES1}`]: () =>
        jsonResponse(session({ session_id: SES1, state: 'open', flags: [], version: 7 })),
    });
    renderAt('/staff/today');
    await user.click(await screen.findByRole('button', { name: 'Add departure: Ayesha Rahman' }));
    const panel = await screen.findByRole('dialog', { name: 'Resolve visit: Ayesha Rahman' });
    expect(panel.querySelectorAll('.bkl-button--primary')).toHaveLength(1);
  });
});
