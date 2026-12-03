/**
 * Test-only fixtures for the history, corrections, approvals, paper and audit tests (WP-D5, WP-D8
 * audit). Shapes follow @bkl/contracts; values are test data. Never imported by application code.
 */
import { addDays } from '@bkl/domain';
import { todayIn } from '../corrections/common.tsx';
import { C1, NOW, S1, S2 } from '../admin/testing.tsx';

export const TZ = 'Asia/Dhaka';
/** Yesterday at the center (so times are in the past and inside the staff history window). */
export const DAY = addDays(todayIn(TZ), -1);
/** 09:00 and 17:00 at the center on DAY. */
export const ARRIVAL = `${DAY}T03:00:00.000Z`;
export const DEPARTURE = `${DAY}T11:00:00.000Z`;

export const SESSION = '0190a000-0000-7000-8000-000000000801';
export const SESSION2 = '0190a000-0000-7000-8000-000000000802';
export const CORRECTION = '0190a000-0000-7000-8000-000000000901';
export const INCIDENT = '0190a000-0000-7000-8000-000000000a01';
export const ME_ID = '0190a000-0000-7000-8000-0000000000aa';
export const OTHER_USER = '0190a000-0000-7000-8000-0000000000bb';
export const EVENT = '0190a000-0000-7000-8000-000000000b01';
export const SCAN = '0190a000-0000-7000-8000-000000000c01';
export const DEVICE = '0190a000-0000-7000-8000-000000000d01';

export function historySession(over: Record<string, unknown> = {}) {
  return {
    session_id: SESSION,
    student_id: S1,
    center_id: C1,
    business_date: DAY,
    display_name: 'Ayesha Rahman',
    short_display_name: 'Ayesha',
    arrival: { event_id: EVENT, time: ARRIVAL, source: 'scan' },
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
    student_number: 'ST-001',
    source_mark: 'scanned',
    assisted: false,
    correction_count: 0,
    duration_seconds: null,
    ...over,
  };
}

export function evidence(over: Record<string, unknown> = {}, session = historySession()) {
  return {
    session,
    events: [
      {
        attendance_event_id: EVENT,
        type: 'arrival',
        effective_time: ARRIVAL,
        business_date: DAY,
        recorded_at: ARRIVAL,
        source: 'scan',
        source_ref: null,
        status: 'effective',
        status_changed_at: null,
        scan_id: SCAN,
        correction_id: null,
        status_correction_id: null,
        supersedes: null,
        created_by: null,
        flags: [],
      },
    ],
    scans: [
      {
        scan_id: SCAN,
        device_id: DEVICE,
        device_label: 'Front desk',
        occurred_at: ARRIVAL,
        received_at: ARRIVAL,
        recorded_at: ARRIVAL,
        sequence: 1,
        outcome: 'arrival',
        reason: null,
        value_masked: '•••001',
        offline: false,
        flags: [],
        reinterpreted_as: null,
      },
    ],
    corrections: [],
    reinterpretations: [],
    ...over,
  };
}

export function correction(over: Record<string, unknown> = {}) {
  return {
    correction_id: CORRECTION,
    center_id: C1,
    type: 'add_departure',
    student_id: S1,
    session_id: SESSION,
    business_date: DAY,
    target_ids: [SESSION],
    before: { departure_time: null, state: 'incomplete' },
    after: { departure_time: DEPARTURE, state: 'closed' },
    reason_code: 'missed_scan',
    note: null,
    source: 'staff',
    source_ref: null,
    actor_id: ME_ID,
    actor_name: 'Rahima Khatun',
    created_at: NOW,
    approval_status: 'not_required',
    approval_reason: null,
    approver_roles: [],
    self_approval_allowed: false,
    approval: null,
    period_state: 'open',
    period_month: DAY.slice(0, 7),
    changed_after_reporting: false,
    application: {
      session_id: SESSION,
      session_version: 5,
      period_state: 'open',
      applied_at: NOW,
      applied_by: ME_ID,
    },
    reverses: null,
    reversed_by: null,
    // 10 s undo window measured from the server's applied_at (FR-052).
    undo_until: new Date(Date.parse(NOW) + 10_000).toISOString(),
    ...over,
  };
}

export function correctionLogItem(over: Record<string, unknown> = {}) {
  return {
    correction_id: CORRECTION,
    center_id: C1,
    created_at: NOW,
    type: 'add_departure',
    student_id: S1,
    student_display_name: 'Ayesha Rahman',
    session_id: SESSION,
    business_date: DAY,
    before: { departure_time: null },
    after: { departure_time: DEPARTURE },
    reason_code: 'missed_scan',
    note: null,
    source: 'staff',
    source_ref: null,
    actor: { user_id: ME_ID, display_name: 'Rahima Khatun' },
    approval_status: 'not_required',
    approver: null,
    decided_at: null,
    self_approval: false,
    period_state: 'open',
    period_month: DAY.slice(0, 7),
    applied_at: NOW,
    reverses: null,
    ...over,
  };
}

export function presentItem(over: Record<string, unknown> = {}) {
  return {
    session_id: SESSION,
    student_id: S1,
    display_name: 'Ayesha Rahman',
    short_display_name: 'Ayesha',
    arrived_at: ARRIVAL,
    so_far_min: 120,
    source: 'scan',
    flags: [],
    presence_uncertain: false,
    version: 2,
    ...over,
  };
}

export function present(items: unknown[] = []) {
  return {
    center_id: C1,
    business_date: todayIn(TZ),
    count: items.length,
    items,
    updated_at: NOW,
  };
}

export function period(over: Record<string, unknown> = {}) {
  return {
    period_id: null,
    center_id: C1,
    month: '2026-10',
    state: 'open',
    locked_by: null,
    locked_at: null,
    unlocked_by: null,
    unlocked_at: null,
    lock_due: true,
    changed_after_reporting: 0,
    version: 1,
    ...over,
  };
}

export function incident(over: Record<string, unknown> = {}) {
  return {
    incident_id: INCIDENT,
    center_id: C1,
    incident_ref: 'PS-17',
    business_date: DAY,
    status: 'open',
    note: null,
    opened_by: ME_ID,
    opened_at: NOW,
    closed_by: null,
    closed_at: null,
    entered_rows: 0,
    kept_rows: 0,
    version: 1,
    ...over,
  };
}

export function auditEntry(over: Record<string, unknown> = {}) {
  return {
    audit_id: '0190a000-0000-7000-8000-000000000e01',
    seq: 42,
    occurred_at: NOW,
    actor_type: 'user',
    actor_id: ME_ID,
    actor_name: 'Rahima Khatun',
    action: 'correction.created',
    object_type: 'session',
    object_id: SESSION,
    object_ref: null,
    center_id: C1,
    before: { departure_time: null },
    after: { departure_time: DEPARTURE, token: 'should-not-show' },
    reason: 'missed_scan',
    ip_or_device: '10.0.0.1',
    request_id: 'req-1',
    hash: 'a'.repeat(64),
    ...over,
  };
}

export { C1, S1, S2, NOW };
