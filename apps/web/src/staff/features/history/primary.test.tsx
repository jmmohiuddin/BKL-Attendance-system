import { screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { jsonResponse } from '../../../test/helpers.tsx';
import { meFor, renderAt, setupHarness, signIn, teardownHarness } from '../admin/testing.tsx';
import { DAY, evidence, historySession, SESSION } from './testing.tsx';

beforeEach(setupHarness);
afterEach(teardownHarness);

/**
 * UX-016 / TC-UX-003 (COMPLETENESS_AUDIT §4 item 37): one primary button per screen on the
 * History list and the visit (session) detail.
 */
const primaries = () => document.querySelectorAll('main .bkl-button--primary');

describe('UX-016 one primary button per screen (History)', () => {
  it('TC-UX-003 UX-016 History list: the only primary is the filter Show button', async () => {
    signIn(meFor(['center_lead']), {
      'GET /api/v1/history/sessions': () =>
        jsonResponse({ from: DAY, to: DAY, items: [historySession()], next_cursor: null }),
    });
    renderAt('/staff/history');
    expect((await screen.findAllByText(/Ayesha Rahman/)).length).toBeGreaterThan(0);
    expect(primaries()).toHaveLength(1);
    expect(primaries()[0]).toHaveTextContent('Show');
  });

  it.each([['center_lead'], ['center_staff']] as const)(
    'TC-UX-003 UX-016 visit detail (%s): at most one primary action',
    async (role) => {
      signIn(meFor([role]), {
        [`GET /api/v1/history/sessions/${SESSION}`]: () => jsonResponse(evidence()),
      });
      renderAt(`/staff/history/sessions/${SESSION}`);
      await screen.findByRole('heading', { name: 'Ayesha Rahman' });
      expect(primaries().length).toBeLessThanOrEqual(1);
    },
  );
});
