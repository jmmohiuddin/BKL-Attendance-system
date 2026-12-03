import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonResponse, problemResponse } from '../../../test/helpers.tsx';
import {
  callsTo,
  meFor,
  queryOf,
  renderAt,
  setupHarness,
  signIn,
  teardownHarness,
} from '../admin/testing.tsx';
import { auditEntry, C1, NOW } from '../history/testing.tsx';
import { fileNameOf, maskSecrets, parseAnchors } from './api.ts';
import { auditQuery } from './AuditPage.tsx';

beforeEach(setupHarness);
afterEach(teardownHarness);

const page = (items: unknown[]) => ({ items, next_cursor: null });
const auditor = () => meFor(['auditor']);
const lead = () => meFor(['center_lead']);

function verification(over: Record<string, unknown> = {}) {
  return {
    ok: true,
    checked: 120,
    first_seq: 1,
    last_seq: 120,
    last_hash: 'b'.repeat(64),
    broken_at_seq: null,
    problem: null,
    digests_checked: 3,
    digest_mismatches: [],
    verified_at: NOW,
    ...over,
  };
}

describe('Audit viewer (FR-102, FR-104)', () => {
  it('TC-AUD-001 / FR-102: lists entries with filters and masks secret values in the detail', async () => {
    const user = userEvent.setup();
    const api = signIn(auditor(), {
      'GET /api/v1/audit-log': () => jsonResponse(page([auditEntry()])),
      'GET /api/v1/audit-log/digests': () => jsonResponse(page([])),
    });
    renderAt('/staff/audit');
    expect(await screen.findByText('correction.created')).toBeInTheDocument();
    const first = queryOf(callsTo(api.calls, 'GET', '/audit-log')[0]!);
    expect(first.get('center_id')).toBe(C1);
    expect(first.get('from')).toMatch(/T/);
    expect(first.get('to')).toMatch(/T/);

    await user.type(screen.getByLabelText(/^Object ID/), 'not-an-id');
    await user.click(screen.getByRole('button', { name: 'Show' }));
    expect(await screen.findByText('Enter a full ID (36 characters).')).toBeInTheDocument();
    await user.clear(screen.getByLabelText(/^Object ID/));
    await user.type(screen.getByLabelText(/^Action/), 'correction.');
    await user.selectOptions(screen.getByLabelText(/^Done by/), 'user');
    await user.click(screen.getByRole('button', { name: 'Show' }));
    await waitFor(() => {
      const last = queryOf(callsTo(api.calls, 'GET', '/audit-log').at(-1)!);
      expect(last.get('action')).toBe('correction.');
      expect(last.get('actor_type')).toBe('user');
    });

    await user.click(screen.getAllByRole('button', { name: /2026|Dec|12/ })[0]!);
    const panel = await screen.findByRole('dialog', { name: 'Audit entry' });
    expect(within(panel).queryByText(/should-not-show/)).not.toBeInTheDocument();
    expect(within(panel).getByText(/"token": "••••"/)).toBeInTheDocument();
    expect(within(panel).getByText('a'.repeat(64))).toBeInTheDocument();
  });

  it('TC-AUD-001 / FR-104: a Center Lead reads the log of own centers without export or verification', async () => {
    signIn(lead(), {
      'GET /api/v1/audit-log': () => jsonResponse(page([auditEntry()])),
    });
    renderAt('/staff/audit');
    expect(await screen.findByText('correction.created')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Export CSV' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tab', { name: 'Verify chain' })).not.toBeInTheDocument();
  });

  it('TC-AUD-002 / FR-102: export downloads the server CSV (MFA-gated permission)', async () => {
    const user = userEvent.setup();
    signIn(auditor(), {
      'GET /api/v1/audit-log': () => jsonResponse(page([auditEntry()])),
    });
    const fetchMock = vi.fn(
      async () =>
        new Response('seq,action\n42,correction.created\n', {
          status: 200,
          headers: {
            'content-type': 'text/csv; charset=utf-8',
            'content-disposition': `attachment; filename="audit.csv"; filename*=UTF-8''audit-2026-12.csv`,
          },
        }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const createObjectURL = vi.fn(() => 'blob:audit');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', Object.assign(URL, { createObjectURL, revokeObjectURL }));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    renderAt('/staff/audit');
    await user.click(await screen.findByRole('button', { name: 'Export CSV' }));
    expect(await screen.findByText(/Exported audit-2026-12.csv/)).toBeInTheDocument();
    const url = String((fetchMock.mock.calls[0] as unknown[])[0]);
    expect(url).toContain('/api/v1/audit-log/export?');
    expect(url).toContain(`center_id=${C1}`);
    expect(url).toContain('format=csv');
    expect(click).toHaveBeenCalled();
    click.mockRestore();
  });

  it('TC-AUD-002: export without a verified second factor explains why and is disabled', async () => {
    signIn(meFor(['auditor'], { mfa_state: 'not_required' }), {
      'GET /api/v1/audit-log': () => jsonResponse(page([])),
    });
    renderAt('/staff/audit');
    expect(await screen.findByRole('button', { name: 'Export CSV' })).toBeDisabled();
    expect(screen.getByText(/needs a verified two-step sign-in/)).toBeInTheDocument();
  });
});

describe('Tamper evidence (FR-103)', () => {
  it('TC-AUD-003: verification with anchors reports an intact chain', async () => {
    const user = userEvent.setup();
    const api = signIn(auditor(), {
      'GET /api/v1/audit-log': () => jsonResponse(page([])),
      'POST /api/v1/audit-log/verification': () => jsonResponse(verification()),
    });
    renderAt('/staff/audit');
    await user.click(await screen.findByRole('tab', { name: 'Verify chain' }));
    const box = screen.getByLabelText(/^Digest values kept outside the system/);
    await user.type(box, 'nonsense');
    await user.click(screen.getByRole('button', { name: 'Verify now' }));
    expect(await screen.findByText(/Lines 1 are not a number/)).toBeInTheDocument();
    await user.clear(box);
    await user.type(box, `120 ${'B'.repeat(64)}`);
    await user.click(screen.getByRole('button', { name: 'Verify now' }));
    expect(await screen.findByText('The audit log is intact')).toBeInTheDocument();
    expect(callsTo(api.calls, 'POST', '/audit-log/verification')[0]!.body).toEqual({
      anchors: [{ seq: 120, hash: 'b'.repeat(64) }],
    });
  });

  it('TC-AUD-003: a broken chain is reported with the entry number and mismatches', async () => {
    const user = userEvent.setup();
    signIn(auditor(), {
      'GET /api/v1/audit-log': () => jsonResponse(page([])),
      'POST /api/v1/audit-log/verification': () =>
        jsonResponse(
          verification({
            ok: false,
            broken_at_seq: 57,
            problem: 'hash_mismatch',
            digest_mismatches: [
              {
                source: 'stored_digest',
                digest_date: '2026-11-30',
                seq: 60,
                expected_hash: 'c'.repeat(64),
                actual_hash: 'd'.repeat(64),
              },
            ],
          }),
        ),
    });
    renderAt('/staff/audit');
    await user.click(await screen.findByRole('tab', { name: 'Verify chain' }));
    await user.click(screen.getByRole('button', { name: 'Verify now' }));
    expect(await screen.findByText('The audit log does not match')).toBeInTheDocument();
    expect(screen.getByText(/The chain breaks at entry 57/)).toBeInTheDocument();
    expect(screen.getByText('Stored daily digest')).toBeInTheDocument();
  });

  it('TC-AUD-003: a verification refused by the server is shown, not swallowed', async () => {
    const user = userEvent.setup();
    signIn(meFor(['technical_admin']), {
      'GET /api/v1/audit-log': () => jsonResponse(page([])),
      'POST /api/v1/audit-log/verification': () =>
        problemResponse('forbidden', 403, { code: 'hq_scope_required' }),
    });
    renderAt('/staff/audit');
    await user.click(await screen.findByRole('tab', { name: 'Verify chain' }));
    await user.click(screen.getByRole('button', { name: 'Verify now' }));
    expect(await screen.findByRole('alert')).toBeInTheDocument();
  });
});

describe('audit helpers', () => {
  it('masks secret-like keys at any depth', () => {
    expect(
      maskSecrets({ a: 1, password: 'x', nested: [{ api_key: 'k', code_value: '123', ok: 'y' }] }),
    ).toEqual({
      a: 1,
      password: '••••',
      nested: [{ api_key: '••••', code_value: '••••', ok: 'y' }],
    });
  });

  it('parses anchors and reports invalid lines', () => {
    const r = parseAnchors(`1 ${'a'.repeat(64)}\n\n2,${'F'.repeat(64)}\nbad`);
    expect(r.anchors).toEqual([
      { seq: 1, hash: 'a'.repeat(64) },
      { seq: 2, hash: 'f'.repeat(64) },
    ]);
    expect(r.invalidLines).toEqual([4]);
  });

  it('reads the file name from Content-Disposition', () => {
    expect(fileNameOf(`attachment; filename="a.csv"; filename*=UTF-8''b%20c.csv`)).toBe('b c.csv');
    expect(fileNameOf('attachment; filename="a.csv"')).toBe('a.csv');
    expect(fileNameOf(null)).toBe('audit-log.csv');
  });
});

describe('audit date filter (reviewer fix)', () => {
  const base = {
    center: '',
    action: '',
    actorType: '',
    objectType: '',
    objectId: '',
  };
  it('FR-102: "to" covers the whole local day, last millisecond included (server range is inclusive)', () => {
    const q = auditQuery({ ...base, from: '2026-11-30', to: '2026-12-01' }, 'Asia/Dhaka');
    // Asia/Dhaka is UTC+6: 2026-11-30 00:00 local = 2026-11-29T18:00Z; end of 12-01 local =
    // 2026-12-01T17:59:59.999Z.
    expect(q['from']).toBe('2026-11-29T18:00:00.000Z');
    expect(q['to']).toBe('2026-12-01T17:59:59.999Z');
  });
});
