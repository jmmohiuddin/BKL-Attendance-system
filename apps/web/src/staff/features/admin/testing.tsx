/**
 * Test-only harness for the administration feature tests (students, import, settings, users). It
 * renders the real router and providers with a signed-in user; the network is replaced by
 * `mockApi` (tests only - never imported by application code).
 */
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';
import type { Me, Role } from '@bkl/contracts';
import { setCsrfToken } from '../../../shared/api/client.ts';
import { routes } from '../../../app/router.tsx';
import {
  FakeEventSource,
  jsonResponse,
  makeMe,
  mockApi,
  type RecordedRequest,
} from '../../../test/helpers.tsx';

export const C1 = '0190a000-0000-7000-8000-000000000001';
export const C2 = '0190a000-0000-7000-8000-000000000002';
export const P1 = '0190a000-0000-7000-8000-0000000000b1';
export const S1 = '0190a000-0000-7000-8000-000000000101';
export const S2 = '0190a000-0000-7000-8000-000000000102';
export const NOW = '2026-12-01T04:00:00.000Z';

type Handler = (req: RecordedRequest) => Response | Promise<Response>;

let restoreFn: (() => void) | undefined;

export function setupHarness(): void {
  FakeEventSource.reset();
  vi.stubGlobal('EventSource', FakeEventSource);
  localStorage.setItem('bkl.locale', 'en');
}

export function teardownHarness(): void {
  restoreFn?.();
  restoreFn = undefined;
  setCsrfToken(null);
  vi.unstubAllGlobals();
}

export function meFor(roles: Role[], overrides: Partial<Me> = {}): Me {
  const hq = roles.some((r) => r === 'hq_admin' || r === 'technical_admin' || r === 'auditor');
  return makeMe({
    roleList: roles,
    all_centers: hq,
    mfa_enrolled: hq,
    mfa_required: hq,
    mfa_state: hq ? 'verified' : 'not_required',
    centers: [
      { center_id: C1, center_code: 'DHK-01', name: 'Dhanmondi', time_zone: 'Asia/Dhaka' },
      ...(hq
        ? [{ center_id: C2, center_code: 'MRP-02', name: 'Mirpur', time_zone: 'Asia/Dhaka' }]
        : []),
    ],
    ...overrides,
  });
}

/** Sign in as `me` and answer the API with `handlers` (shell endpoints answered as empty). */
export function signIn(me: Me | (() => Me), handlers: Record<string, Handler | Handler[]>) {
  const m = mockApi({
    'GET /api/v1/auth/me': () => jsonResponse(typeof me === 'function' ? me() : me),
    [`GET /api/v1/centers/${C1}/present`]: () => jsonResponse({ items: [] }),
    [`GET /api/v1/centers/${C2}/present`]: () => jsonResponse({ items: [] }),
    ...handlers,
  });
  restoreFn = m.restore;
  return m;
}

export function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(<RouterProvider router={router} />);
  return router;
}

/** Requests made with this method and path (query ignored). */
export function callsTo(calls: readonly RecordedRequest[], method: string, path: string) {
  return calls.filter((c) => c.method === method && c.url.split('?')[0] === `/api/v1${path}`);
}

export function queryOf(req: RecordedRequest): URLSearchParams {
  return new URLSearchParams(req.url.split('?')[1] ?? '');
}

// -------------------------------------------------------------------------------------------------
// Fixtures (shapes follow @bkl/contracts; values are test data)
// -------------------------------------------------------------------------------------------------

export function student(over: Record<string, unknown> = {}) {
  return {
    student_id: S1,
    display_name: 'Ayesha Rahman',
    display_name_alt: null,
    short_display_name: 'Ayesha',
    student_number: null,
    status: 'active',
    inactive_reason: null,
    merged_into: null,
    consent_reference: 'CONS-1',
    home_center_id: C1,
    home_center_since: '2026-01-10',
    source: 'manual',
    import_batch_id: null,
    created_at: NOW,
    updated_at: NOW,
    version: 3,
    ...over,
  };
}

export function studentDetail(over: Record<string, unknown> = {}) {
  return {
    ...student(),
    enrollments: [
      {
        enrollment_id: '0190a000-0000-7000-8000-000000000201',
        student_id: S1,
        program_id: P1,
        program_code: 'MATH',
        center_id: C1,
        start_date: '2026-01-10',
        end_date: null,
        status: 'active',
        created_at: NOW,
        updated_at: NOW,
        version: 1,
      },
    ],
    assignments: [
      {
        assignment_id: '0190a000-0000-7000-8000-000000000301',
        center_id: C1,
        valid_from: '2026-01-10',
        valid_to: null,
        reason: null,
        created_at: NOW,
      },
    ],
    merged_from: [],
    scan_readiness: { ready: false, issues: ['no_active_credential'] },
    ...over,
  };
}

export const programs = {
  items: [{ program_id: P1, program_code: 'MATH', name: 'Mathematics' }],
};

export function credential(over: Record<string, unknown> = {}) {
  return {
    credential_id: '0190a000-0000-7000-8000-000000000401',
    student_id: S1,
    kind: 'worksheet_code',
    status: 'active',
    status_reason: null,
    status_changed_at: NOW,
    value_masked: '•••001',
    center_id: C1,
    assignments: [],
    created_at: NOW,
    updated_at: NOW,
    version: 1,
    ...over,
  };
}

export const BATCH = '0190a000-0000-7000-8000-000000000501';

export function batch(over: Record<string, unknown> = {}) {
  return {
    batch_id: BATCH,
    center_id: C1,
    file_name: 'students.csv',
    file_sha256: 'ab'.repeat(32),
    format: 'csv',
    rows_total: 3,
    rows_ok: 1,
    rows_error: 1,
    rows_duplicate: 1,
    status: 'dry_run',
    reversible: false,
    created_by: '0190a000-0000-7000-8000-0000000000aa',
    created_at: NOW,
    committed_by: null,
    committed_at: null,
    reversed_by: null,
    reversed_at: null,
    version: 1,
    rows: [
      { row: 1, outcome: 'ok', issues: [], duplicate_of: [], duplicate_rows: [], student_id: null },
      {
        row: 2,
        outcome: 'error',
        issues: [{ field: 'start_date', code: 'future_date', message: 'Date is in the future' }],
        duplicate_of: [],
        duplicate_rows: [],
        student_id: null,
      },
      {
        row: 3,
        outcome: 'duplicate',
        issues: [],
        duplicate_of: [S2],
        duplicate_rows: [],
        student_id: null,
      },
    ],
    ...over,
  };
}

export const USER = '0190a000-0000-7000-8000-000000000601';

export function staffUser(over: Record<string, unknown> = {}) {
  return {
    user_id: USER,
    login: 'karim',
    display_name: 'Karim Uddin',
    locale: 'bn',
    status: 'active',
    mfa_enrolled: true,
    mfa_required: true,
    must_change_password: false,
    last_sign_in_at: NOW,
    locked_until: null,
    created_at: NOW,
    updated_at: NOW,
    version: 4,
    roles: [
      {
        role_assignment_id: '0190a000-0000-7000-8000-000000000701',
        user_id: USER,
        role: 'center_lead',
        center_id: C1,
        valid_from: NOW,
        valid_to: null,
        granted_by: null,
        active: true,
      },
    ],
    ...over,
  };
}
