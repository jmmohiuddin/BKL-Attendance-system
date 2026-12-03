import { describe, expect, it } from 'vitest';
import {
  checkApproval,
  correctionAuthority,
  correctionNeedsConfirmation,
  validateConvertRepeat,
  validateCorrectionReason,
  validateManualArrival,
  validateManualDeparture,
  type AuthorityInput,
} from '../src/corrections.ts';
import { dk } from './helpers.ts';

const TODAY = '2026-12-03';
const auth = (over: Partial<AuthorityInput>): AuthorityInput => ({
  actorRole: 'center_lead',
  correctionType: 'add_departure',
  recordDate: TODAY,
  today: TODAY,
  periodLocked: false,
  ...over,
});

describe('correction authority (BR-ATT-026, FR-050, TC-COR-005)', () => {
  it('BR-ATT-026 Center Staff add missing arrivals/departures for today directly', () => {
    for (const t of ['add_arrival', 'add_departure', 'convert_repeat'] as const) {
      expect(correctionAuthority(auth({ actorRole: 'center_staff', correctionType: t }))).toEqual({
        decision: 'allowed',
        age: 'today',
        flags: [],
      });
    }
  });

  it('TC-COR-005 step 1 FR-050 Center Staff editing a closed-day record may only propose (Center Lead approves)', () => {
    const r = correctionAuthority(
      auth({ actorRole: 'center_staff', recordDate: '2026-12-01', correctionType: 'replace_time' }),
    );
    expect(r).toMatchObject({
      decision: 'needs_approval',
      reason: 'propose_only',
      approverRoles: ['center_lead'],
    });
  });

  it('FR-050 a Center Staff user cannot void a session directly, even today', () => {
    expect(
      correctionAuthority(auth({ actorRole: 'center_staff', correctionType: 'void' })),
    ).toMatchObject({
      decision: 'needs_approval',
      reason: 'propose_only',
    });
    expect(
      correctionAuthority(auth({ actorRole: 'center_staff', correctionType: 'move_student' }))
        .decision,
    ).toBe('needs_approval');
  });

  it('BR-ATT-026 Center Staff cannot touch records older than the previous month', () => {
    expect(
      correctionAuthority(auth({ actorRole: 'center_staff', recordDate: '2026-10-31' })),
    ).toEqual({
      decision: 'forbidden',
      age: 'older',
      reason: 'record_too_old',
    });
  });

  it('TC-COR-005 step 2 a Center Lead corrects the current and previous month with a reason', () => {
    expect(
      correctionAuthority(auth({ recordDate: '2026-12-01', correctionType: 'void' })).decision,
    ).toBe('allowed');
    expect(correctionAuthority(auth({ recordDate: '2026-11-01', correctionType: 'void' }))).toEqual(
      {
        decision: 'allowed',
        age: 'previous_month',
        flags: [],
      },
    );
  });

  it('TC-COR-005 step 3 FR-050 a Center Lead change older than the previous month goes to HQ approval', () => {
    expect(correctionAuthority(auth({ recordDate: '2026-10-31' }))).toEqual({
      decision: 'needs_approval',
      age: 'older',
      reason: 'older_than_previous_month',
      approverRoles: ['hq_admin'],
      selfApprovalAllowed: false,
      flags: [],
    });
  });

  it('BR-ATT-026 record-age boundary across the year: 31 Dec is previous month on 2 Jan', () => {
    expect(
      correctionAuthority(auth({ recordDate: '2025-12-31', today: '2026-01-02' })).decision,
    ).toBe('allowed');
    expect(
      correctionAuthority(auth({ recordDate: '2025-11-30', today: '2026-01-02' })).decision,
    ).toBe('needs_approval');
  });

  it('TC-COR-006 FR-051 BR-ATT-027 a correction to a locked month needs approval and is flagged changed_after_reporting', () => {
    const r = correctionAuthority(auth({ recordDate: '2026-11-15', periodLocked: true }));
    expect(r).toEqual({
      decision: 'needs_approval',
      age: 'previous_month',
      reason: 'period_locked',
      approverRoles: ['center_lead', 'hq_admin'],
      selfApprovalAllowed: false,
      flags: ['changed_after_reporting'],
    });
    const staff = correctionAuthority(auth({ actorRole: 'center_staff', periodLocked: true }));
    expect(staff).toMatchObject({
      decision: 'needs_approval',
      reason: 'period_locked',
      flags: ['changed_after_reporting'],
    });
  });

  it('BR-ATT-026 HQ Administrators approve; their own corrections need a different HQ Administrator', () => {
    expect(correctionAuthority(auth({ actorRole: 'hq_admin' }))).toMatchObject({
      decision: 'needs_approval',
      reason: 'hq_initiated',
      approverRoles: ['hq_admin'],
      selfApprovalAllowed: false,
    });
  });

  it.each(['hq_viewer', 'technical_admin', 'auditor'] as const)(
    'FR-077 %s may not correct attendance',
    (role) => {
      expect(correctionAuthority(auth({ actorRole: role }))).toMatchObject({
        decision: 'forbidden',
        reason: 'role_cannot_correct',
      });
    },
  );

  it('a record in the future cannot be corrected', () => {
    expect(correctionAuthority(auth({ recordDate: '2026-12-04' }))).toMatchObject({
      decision: 'forbidden',
      reason: 'future_record',
    });
  });

  it('BR-ATT-026 a single-staff center may self-approve center-level approvals but never HQ-only ones', () => {
    const locked = correctionAuthority(auth({ periodLocked: true, singleStaffCenter: true }));
    expect(locked).toMatchObject({ decision: 'needs_approval', selfApprovalAllowed: true });
    const older = correctionAuthority(auth({ recordDate: '2026-09-01', singleStaffCenter: true }));
    expect(older).toMatchObject({ decision: 'needs_approval', selfApprovalAllowed: false });
  });
});

describe('approval (BR-ATT-026, DOC-013 21.15 approver differs from actor)', () => {
  const base = { actorId: 'u1', approverRoles: ['hq_admin'] as const, selfApprovalAllowed: false };

  it('TC-COR-005 the approver must be a different person with an allowed role', () => {
    expect(checkApproval({ ...base, approverId: 'u2', approverRole: 'hq_admin' })).toEqual({
      ok: true,
      selfApproved: false,
      listOnHqReport: false,
    });
    expect(checkApproval({ ...base, approverId: 'u1', approverRole: 'hq_admin' })).toEqual({
      ok: false,
      error: 'approver_is_actor',
    });
    expect(checkApproval({ ...base, approverId: 'u2', approverRole: 'center_lead' })).toEqual({
      ok: false,
      error: 'approver_role_not_allowed',
    });
  });

  it('BR-ATT-026 single-staff self-approval needs a reason and is listed on the HQ report', () => {
    const self = {
      actorId: 'u1',
      approverId: 'u1',
      approverRole: 'center_lead' as const,
      approverRoles: ['center_lead', 'hq_admin'] as const,
      selfApprovalAllowed: true,
    };
    expect(checkApproval({ ...self, selfApprovalNote: 'short' })).toEqual({
      ok: false,
      error: 'self_approval_reason_required',
    });
    expect(
      checkApproval({ ...self, selfApprovalNote: 'Only staff member at this center today' }),
    ).toEqual({
      ok: true,
      selfApproved: true,
      listOnHqReport: true,
    });
  });
});

describe('reason and note (BR-ATT-024, VR-04, TC-COR-007)', () => {
  it('TC-COR-007 VR-04 a correction cannot be saved without a reason', () => {
    expect(validateCorrectionReason({ reasonCode: null })).toEqual(['reason_required']);
    expect(validateCorrectionReason({ reasonCode: '' })).toEqual(['reason_required']);
    expect(validateCorrectionReason({ reasonCode: 'because' })).toEqual(['unknown_reason']);
  });

  it('VR-04 a note is required for Other and must be 10-200 characters when given', () => {
    expect(validateCorrectionReason({ reasonCode: 'missed_scan' })).toEqual([]);
    expect(validateCorrectionReason({ reasonCode: 'other' })).toEqual(['note_required_for_other']);
    expect(validateCorrectionReason({ reasonCode: 'other', note: 'too short' })).toEqual([
      'note_too_short',
    ]);
    expect(validateCorrectionReason({ reasonCode: 'other', note: 'x'.repeat(10) })).toEqual([]);
    expect(validateCorrectionReason({ reasonCode: 'other', note: 'x'.repeat(200) })).toEqual([]);
    expect(validateCorrectionReason({ reasonCode: 'other', note: 'x'.repeat(201) })).toEqual([
      'note_too_long',
    ]);
    // Bangla notes are measured in characters, not bytes.
    expect(validateCorrectionReason({ reasonCode: 'other', note: 'স্ক্যানার কাজ করছিল না' })).toEqual(
      [],
    );
  });
});

describe('manual arrival (BR-ATT-021, VR-01, VR-03, TC-COR-002)', () => {
  const now = dk('2026-12-03 17:00');

  it('TC-COR-002 AC-23 manual arrival 4:20 PM today is accepted', () => {
    expect(
      validateManualArrival({
        arrivalAt: dk('2026-12-03 16:20'),
        now,
        attendanceDate: TODAY,
        hasOpenSession: false,
      }),
    ).toEqual({
      ok: true,
      errors: [],
      warnings: [],
      value: { arrivalAt: dk('2026-12-03 16:20'), businessDate: TODAY },
    });
  });

  it('TC-COR-002 VR-01 an arrival in the future is refused', () => {
    expect(
      validateManualArrival({
        arrivalAt: dk('2026-12-03 17:00:01'),
        now,
        attendanceDate: TODAY,
        hasOpenSession: false,
      }).errors,
    ).toEqual(['time_in_future']);
    expect(
      validateManualArrival({ arrivalAt: now, now, attendanceDate: TODAY, hasOpenSession: false })
        .ok,
    ).toBe(true);
  });

  it('TC-COR-002 VR-03 a second arrival while a session is Open is refused', () => {
    expect(
      validateManualArrival({
        arrivalAt: dk('2026-12-03 16:20'),
        now,
        attendanceDate: TODAY,
        hasOpenSession: true,
      }).errors,
    ).toEqual(['open_session_exists']);
  });

  it('VR-01 the time must fall within the attendance day (Asia/Dhaka local date)', () => {
    const r = validateManualArrival({
      arrivalAt: dk('2026-12-02 23:59'),
      now,
      attendanceDate: TODAY,
      hasOpenSession: false,
    });
    expect(r.errors).toEqual(['outside_attendance_day']);
    expect(r.value).toBeNull();
    // Paper back-entry for yesterday is fine when the attendance day is yesterday.
    expect(
      validateManualArrival({
        arrivalAt: dk('2026-12-02 16:00'),
        now,
        attendanceDate: '2026-12-02',
        hasOpenSession: false,
      }).ok,
    ).toBe(true);
  });
});

describe('manual departure (BR-ATT-022, VR-02, TC-COR-001, TC-COR-007)', () => {
  const session = {
    state: 'Incomplete' as const,
    arrivalAt: dk('2026-12-01 16:05'),
    businessDate: '2026-12-01',
  };
  const now = dk('2026-12-03 10:00');

  it('TC-COR-001 a departure 5:15 PM for an Incomplete session is accepted', () => {
    expect(validateManualDeparture({ session, departureAt: dk('2026-12-01 17:15'), now })).toEqual({
      ok: true,
      errors: [],
      warnings: [],
      value: { departureAt: dk('2026-12-01 17:15') },
    });
  });

  it('TC-COR-007 FR-046 a departure 3:00 PM for a 4:05 PM arrival is refused; equal times too', () => {
    expect(
      validateManualDeparture({ session, departureAt: dk('2026-12-01 15:00'), now }).errors,
    ).toEqual(['departure_not_after_arrival']);
    expect(
      validateManualDeparture({ session, departureAt: session.arrivalAt, now }).errors,
    ).toEqual(['departure_not_after_arrival']);
  });

  it('BR-ATT-022 only Open or Incomplete sessions take a manual departure', () => {
    expect(
      validateManualDeparture({
        session: { ...session, state: 'Closed' },
        departureAt: dk('2026-12-01 17:15'),
        now,
      }).errors,
    ).toEqual(['session_not_open_or_incomplete']);
  });

  it("DOC-005 §18 a departure may not cross the session's day close; nor be in the future", () => {
    expect(
      validateManualDeparture({ session, departureAt: dk('2026-12-02 00:00'), now }).errors,
    ).toEqual(['after_day_close']);
    expect(
      validateManualDeparture({ session, departureAt: dk('2026-12-01 23:59:59'), now }).ok,
    ).toBe(true);
    const openToday = {
      state: 'Open' as const,
      arrivalAt: dk('2026-12-03 09:00'),
      businessDate: TODAY,
    };
    expect(
      validateManualDeparture({ session: openToday, departureAt: dk('2026-12-03 10:30'), now })
        .errors,
    ).toEqual(['time_in_future']);
  });

  it('BR-ATT-008 a long stay is a warning, not an error', () => {
    const r = validateManualDeparture({
      session,
      departureAt: dk('2026-12-01 20:00'),
      now,
      maxStayS: 10_800,
    });
    expect(r.ok).toBe(true);
    expect(r.warnings).toEqual(['long_stay']);
  });
});

describe('convert ignored repeat (BR-ATT-023, FR-047, TC-COR-003)', () => {
  const session = {
    id: 's1',
    state: 'Open' as const,
    arrivalAt: dk('2026-12-01 16:05'),
    businessDate: '2026-12-01',
  };
  const now = dk('2026-12-01 17:00');

  it('TC-COR-003 AC-25 the 4:28 PM repeat becomes a departure at its own capture time', () => {
    expect(
      validateConvertRepeat({
        session,
        repeat: { outcome: 'ignored_repeat', occurredAt: dk('2026-12-01 16:28'), sessionId: 's1' },
        now,
      }),
    ).toEqual({
      ok: true,
      errors: [],
      warnings: [],
      value: { departureAt: dk('2026-12-01 16:28') },
    });
  });

  it('BR-ATT-023 only an ignored repeat of this session can be converted', () => {
    expect(
      validateConvertRepeat({
        session,
        repeat: { outcome: 'arrival', occurredAt: dk('2026-12-01 16:28'), sessionId: 's1' },
        now,
      }).errors,
    ).toEqual(['not_an_ignored_repeat']);
    expect(
      validateConvertRepeat({
        session,
        repeat: {
          outcome: 'ignored_repeat',
          occurredAt: dk('2026-12-01 16:28'),
          sessionId: 'other',
        },
        now,
      }).errors,
    ).toEqual(['repeat_not_for_this_session']);
  });

  it('BR-ATT-023 a repeat after a departure (session Closed) cannot be converted', () => {
    expect(
      validateConvertRepeat({
        session: { ...session, state: 'Closed' },
        repeat: { outcome: 'ignored_repeat', occurredAt: dk('2026-12-01 16:53'), sessionId: 's1' },
        now,
      }).errors,
    ).toEqual(['session_not_open_or_incomplete']);
  });

  it('BR-ATT-023 an Incomplete session can still take its repeat as departure the next day', () => {
    expect(
      validateConvertRepeat({
        session: { ...session, state: 'Incomplete' },
        repeat: { outcome: 'ignored_repeat', occurredAt: dk('2026-12-01 16:08'), sessionId: 's1' },
        now: dk('2026-12-02 09:00'),
      }).ok,
    ).toBe(true);
  });
});

describe('confirmation (FR-052)', () => {
  it('FR-052 move, void and time shifts over 60 min need confirmation; routine corrections do not', () => {
    expect(correctionNeedsConfirmation('move_student')).toBe(true);
    expect(correctionNeedsConfirmation('void')).toBe(true);
    expect(correctionNeedsConfirmation('replace_time', 3600)).toBe(false);
    expect(correctionNeedsConfirmation('replace_time', -3601)).toBe(true);
    expect(correctionNeedsConfirmation('add_departure')).toBe(false);
  });
});
