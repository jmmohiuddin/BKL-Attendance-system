/**
 * Test-only harness for the Today and Stations feature tests. It renders the real router and
 * providers with a signed-in user; the network is replaced by `mockApi` and the live stream by
 * `FakeEventSource` (tests only - never imported by application code).
 */
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { vi } from 'vitest';
import type {
  ActivityItem,
  AttentionItem,
  Device,
  Me,
  PresentItem,
  Role,
  Session,
  TodayResponse,
} from '@bkl/contracts';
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
export const D1 = '0190a000-0000-7000-8000-000000000d01';
export const D2 = '0190a000-0000-7000-8000-000000000d02';
export const S1 = '0190a000-0000-7000-8000-000000000101';
export const SES1 = '0190a000-0000-7000-8000-000000000501';
export const SES2 = '0190a000-0000-7000-8000-000000000502';
/** 10:00 in Dhaka on 2026-12-01. */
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
    centers: [{ center_id: C1, center_code: 'DHK-01', name: 'Dhanmondi', time_zone: 'Asia/Dhaka' }],
    ...overrides,
  });
}

/** Sign in as `me` and answer the API with `handlers` (the shell's reachability check answered). */
export function signIn(me: Me, handlers: Record<string, Handler | Handler[]>) {
  const m = mockApi({
    'GET /api/v1/auth/me': () => jsonResponse(me),
    [`GET /api/v1/centers/${C1}/present`]: () =>
      jsonResponse({
        center_id: C1,
        business_date: '2026-12-01',
        count: 0,
        items: [],
        updated_at: NOW,
      }),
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

export function callsTo(calls: readonly RecordedRequest[], method: string, path: string) {
  return calls.filter((c) => c.method === method && c.url.split('?')[0] === `/api/v1${path}`);
}

export function queryOf(req: RecordedRequest): URLSearchParams {
  return new URLSearchParams(req.url.split('?')[1] ?? '');
}

// -------------------------------------------------------------------------------------------------
// Fixtures (shapes follow @bkl/contracts; values are test data)
// -------------------------------------------------------------------------------------------------

export function device(over: Partial<Device> = {}): Device {
  return {
    device_id: D1,
    center_id: C1,
    device_type: 'scanning_station',
    label: 'Front desk',
    mode: 'keyboard_wedge',
    status: 'active',
    registered_at: '2026-11-01T03:00:00.000Z',
    enrolled_by: null,
    revoked_at: null,
    revoke_reason: null,
    pairing_pending: false,
    pairing_expires_at: null,
    replaced_by: null,
    last_seen_at: '2026-12-01T03:59:50.000Z',
    last_clock_offset_s: 1,
    app_version: '1.0.0',
    queue_depth: 0,
    oldest_queued_at: null,
    persistence_granted: true,
    storage_usage_bytes: 1_048_576,
    storage_quota_bytes: 100_000_000,
    scanner_mode: 'keyboard_wedge',
    scanner_readiness: 'ready',
    last_scan_at: '2026-12-01T03:55:00.000Z',
    connection: 'online',
    scanner_status: 'receiving',
    test_card_verified_at: null,
    created_at: '2026-11-01T03:00:00.000Z',
    updated_at: '2026-11-01T03:00:00.000Z',
    version: 2,
    ...over,
  };
}

export function present(over: Partial<PresentItem> = {}): PresentItem {
  return {
    session_id: SES1,
    student_id: S1,
    display_name: 'Ayesha Rahman',
    short_display_name: 'Ayesha',
    arrived_at: '2026-12-01T03:30:00.000Z',
    so_far_min: 30,
    source: 'scan',
    flags: [],
    presence_uncertain: false,
    version: 1,
    ...over,
  };
}

export function activity(over: Partial<ActivityItem> = {}): ActivityItem {
  return {
    activity_id: '0190a000-0000-7000-8000-000000000601',
    kind: 'arrival',
    at: '2026-12-01T03:30:00.000Z',
    recorded_at: '2026-12-01T03:30:01.000Z',
    student_id: S1,
    display_name: 'Ayesha Rahman',
    short_display_name: 'Ayesha',
    outcome: 'arrival',
    reason: null,
    value_masked: '•••001',
    source_mark: 'scanned',
    event_status: 'effective',
    session_id: SES1,
    duration_min: null,
    correction_id: null,
    device_id: D1,
    assisted: false,
    ...over,
  };
}

export function attention(over: Partial<AttentionItem> = {}): AttentionItem {
  return {
    item_key: `unsent:${D1}`,
    kind: 'unsent',
    subject_id: D1,
    status: 'open',
    raised_at: '2026-12-01T03:40:00.000Z',
    device_id: D1,
    session_id: null,
    scan_id: null,
    student_id: null,
    display_name: null,
    short_display_name: null,
    value_masked: null,
    outcome: null,
    detail: { queue_depth: 3 },
    fix: 'check_unsent',
    can_dismiss: false,
    acknowledged_at: null,
    acknowledged_by: null,
    resolved_at: null,
    ...over,
  };
}

export function today(over: Partial<TodayResponse> = {}): TodayResponse {
  return {
    center_id: C1,
    business_date: '2026-12-01',
    server_time: NOW,
    last_event_id: 10,
    status_strip: {
      station_state: 'ok',
      stations: [device()],
      unsent_count: 0,
      present_count: 1,
      attention_count: 0,
      stations_freshness: 'live',
    },
    needs_attention: { items: [], count: 0, next_cursor: null },
    in_center_now: { count: 1, items: [present()] },
    recent_activity: { items: [activity()], next_cursor: null },
    ...over,
  };
}

export function session(over: Partial<Session> = {}): Session {
  return {
    session_id: SES2,
    student_id: S1,
    center_id: C1,
    business_date: '2026-11-30',
    display_name: 'Ayesha Rahman',
    short_display_name: 'Ayesha',
    arrival: {
      event_id: '0190a000-0000-7000-8000-000000000701',
      time: '2026-11-30T09:00:00.000Z',
      source: 'scan',
    },
    departure: null,
    state: 'incomplete',
    flags: ['needs_review'],
    duration_minutes: null,
    so_far_min: null,
    departure_unknown: false,
    presence_uncertain: false,
    gaps: [],
    version: 4,
    updated_at: NOW,
    ...over,
  };
}
