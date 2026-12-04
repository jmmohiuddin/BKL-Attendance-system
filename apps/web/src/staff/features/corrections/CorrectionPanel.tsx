import { useEffect, useMemo, useRef, useState } from 'react';
import type {
  Correction,
  CorrectionReasonCode,
  CorrectionRequest,
  MessageKey,
  SessionState,
} from '@bkl/contracts';
import {
  correctionAuthority,
  correctionNeedsConfirmation,
  type AuthorityDecision,
  type Role,
} from '@bkl/domain';
import { useAuth, useMe } from '../../../app/providers/AuthProvider.tsx';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Banner,
  Button,
  Checkbox,
  ConfirmDialog,
  DateInput,
  RadioGroup,
  Select,
  SidePanel,
  TextField,
} from '../../../shared/ui/index.ts';
import { ConflictDialog, isVersionConflict, useResource } from '../admin/common.tsx';
import { correctionsApi, newIdempotencyKey, periodsApi } from './api.ts';
import {
  correctionFieldErrors,
  correctionProblemText,
  Facts,
  localDateOf,
  localTimeOf,
  middayOf,
  OfflineCorrectionsNotice,
  reasonOptions,
  StateBadge,
  toInstant,
  todayIn,
  useOnline,
} from './common.tsx';
import { StudentPicker, type PickedStudent } from './StudentPicker.tsx';

/**
 * Correction side panel (DOC-009 W15; UX-014, FR-045..FR-053, BR-ATT-021..BR-ATT-026).
 *
 *  - Opens beside the list; the original values are shown read-only above the new values.
 *  - Reason pick list (Missed scan, Forgot sheet, Scanner down, Wrong sheet used, Duplicate scan,
 *    Staff error, Other) and a note, required for Other (10-200 characters, VR-04).
 *  - Departure before arrival and times in the future are refused before sending (TC-COR-007); the
 *    server checks again and its field errors are shown next to the fields.
 *  - Moving to another student, voiding and shifting a time by more than 60 minutes ask for an
 *    explicit confirmation (FR-052); the request then carries `confirmed: true`.
 *  - The session version is sent with every change; a stale version shows the conflict notice
 *    (FR-053) and never overwrites someone else's change.
 *  - Offline the panel only says to connect (corrections are never queued on this computer).
 */

export type CorrectionMode =
  | 'add_arrival'
  | 'add_departure'
  | 'replace_time'
  | 'convert_repeat'
  | 'void'
  | 'move_student'
  | 'reopen';

/** The visit being corrected (a history row or a session resource). */
export interface SessionTarget {
  session_id: string;
  student_id: string;
  center_id: string;
  business_date: string;
  display_name: string;
  state: SessionState;
  arrival: { time: string };
  departure: { time: string } | null;
  version: number;
  /** Session flags when known (e.g. `needs_review`: already in the review queue, FR-055). */
  flags?: readonly string[];
}

export interface RepeatScan {
  scan_id: string;
  occurred_at: string;
}

export interface CorrectionPanelProps {
  open: boolean;
  mode: CorrectionMode;
  centerId: string;
  timeZone: string;
  /** Required for every mode except add_arrival. */
  session?: SessionTarget | null;
  /** convert_repeat: ignored repeat scans of this visit (FR-047). */
  repeatScans?: readonly RepeatScan[];
  /** add_arrival: the student when already known (e.g. from a history filter). */
  student?: PickedStudent | null;
  /** add_arrival: default attendance day. */
  defaultDate?: string;
  onClose: () => void;
  onSaved: (c: Correction) => void;
  /** The visit changed meanwhile: reload it (FR-053). */
  onReload: () => void;
}

const TITLE_KEY = {
  add_arrival: 'cor.panel.add_arrival',
  add_departure: 'cor.panel.add_departure',
  replace_time: 'cor.panel.replace_time',
  convert_repeat: 'cor.panel.convert_repeat',
  void: 'cor.panel.void',
  move_student: 'cor.panel.move_student',
  reopen: 'cor.panel.reopen',
} as const;

/**
 * The role the user acts in at the center for the BR-ATT-026 authority matrix: the same order the
 * server uses (apps/api attendance/sessions.ts `actingRole`): Center Lead, then Center Staff, then
 * an all-centers HQ Administrator role.
 */
const ROLE_ORDER: readonly Role[] = ['center_lead', 'center_staff', 'hq_admin'];

export function actingRoleAt(
  roles: ReadonlyArray<{ role: string; center_id: string | null }>,
  centerId: string,
): Role | null {
  const held = new Set(
    roles.filter((r) => r.center_id === null || r.center_id === centerId).map((r) => r.role),
  );
  return ROLE_ORDER.find((r) => held.has(r)) ?? null;
}

/**
 * What the server will do with this correction (D-1): applied at once, sent for approval, or
 * refused. Computed with the server's own matrix (@bkl/domain `correctionAuthority`, BR-ATT-026,
 * BR-ATT-027) from the acting role, the record's day, center-local today and the month's lock
 * state, so the button says what will happen. Center Staff adding today's missing check-out is
 * applied immediately and the button says "Save correction", not "Send for approval".
 */
export type CorrectionOutcome =
  { kind: 'apply' } | { kind: 'approval'; reason: string } | { kind: 'forbidden'; reason: string };

export function correctionOutcome(input: {
  role: Role | null;
  mode: CorrectionMode;
  recordDate: string;
  today: string;
  periodLocked: boolean;
  canCreate: boolean;
}): CorrectionOutcome {
  if (!input.role || !/^\d{4}-\d{2}-\d{2}$/.test(input.recordDate)) {
    // No center role to evaluate (should not happen for a user who can open the panel): fall
    // back to the permission the server checks first.
    return input.canCreate ? { kind: 'apply' } : { kind: 'approval', reason: 'propose_only' };
  }
  const d: AuthorityDecision = correctionAuthority({
    actorRole: input.role,
    correctionType: input.mode,
    recordDate: input.recordDate,
    today: input.today,
    periodLocked: input.periodLocked,
  });
  if (d.decision === 'allowed') return { kind: 'apply' };
  if (d.decision === 'needs_approval') return { kind: 'approval', reason: d.reason };
  return { kind: 'forbidden', reason: d.reason };
}

const APPROVAL_HINT: Record<string, MessageKey> = {
  propose_only: 'cor.panel.propose_hint',
  older_than_previous_month: 'apr.reason.older_than_previous_month',
  period_locked: 'apr.reason.period_locked',
  hq_initiated: 'apr.reason.hq_initiated',
};

const FORBIDDEN_TEXT: Record<string, MessageKey> = {
  role_cannot_correct: 'cor.code.role_cannot_correct',
  record_too_old: 'cor.code.record_too_old',
  future_record: 'cor.code.time_in_future',
};

const NOTE_MIN = 10;
const NOTE_MAX = 200;

type Errors = Record<string, string>;

export function CorrectionPanel(props: CorrectionPanelProps) {
  // Remount the form whenever another visit or mode is opened so no input leaks between them.
  const key = `${props.mode}:${props.session?.session_id ?? 'new'}:${String(props.open)}`;
  return props.open ? <CorrectionForm key={key} {...props} /> : null;
}

function CorrectionForm({
  mode,
  centerId,
  timeZone,
  session,
  repeatScans = [],
  student: initialStudent = null,
  defaultDate,
  onClose,
  onSaved,
  onReload,
}: CorrectionPanelProps) {
  const t = useT();
  const f = useFormat(timeZone);
  const { hasPermission } = useAuth();
  const me = useMe();
  const online = useOnline();
  const firstField = useRef<HTMLSelectElement>(null);

  const today = todayIn(timeZone);
  const sessionDate = session?.business_date ?? defaultDate ?? today;

  const [student, setStudent] = useState<PickedStudent | null>(initialStudent);
  const [toStudent, setToStudent] = useState<PickedStudent | null>(null);
  const [arrDate, setArrDate] = useState(sessionDate);
  const [arrTime, setArrTime] = useState(
    session && mode === 'replace_time' ? localTimeOf(session.arrival.time, timeZone) : '',
  );
  const [depDate, setDepDate] = useState(
    session?.departure ? localDateOf(session.departure.time, timeZone) : sessionDate,
  );
  const [depTime, setDepTime] = useState(
    session?.departure && mode === 'replace_time'
      ? localTimeOf(session.departure.time, timeZone)
      : '',
  );
  const [scanId, setScanId] = useState<string | null>(
    repeatScans.length === 1 ? (repeatScans[0]?.scan_id ?? null) : null,
  );
  const [voidTarget, setVoidTarget] = useState<'session' | 'departure'>('session');
  // UX-024: the check-in was made with a staff member helping the student (recorded and marked).
  const [assisted, setAssisted] = useState(false);
  const [reason, setReason] = useState<CorrectionReasonCode | ''>('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState<CorrectionRequest | null>(null);
  const [conflict, setConflict] = useState(false);
  /** One idempotency key per distinct request body: a retry of the same body reuses it. */
  const idem = useRef<{ body: string; key: string } | null>(null);

  useEffect(() => {
    firstField.current?.focus();
  }, []);

  // D-1: the button follows the authority matrix the server applies, re-evaluated as the record's
  // day changes (add a missed visit). The month's lock state comes from the reporting periods.
  const recordDate = mode === 'add_arrival' ? arrDate : sessionDate;
  const recordMonth = recordDate.slice(0, 7);
  const period = useResource(
    hasPermission('periods.read') && /^\d{4}-\d{2}$/.test(recordMonth)
      ? `period:${centerId}:${recordMonth}`
      : null,
    (signal) => periodsApi.list(centerId, signal, { from: recordMonth, to: recordMonth }),
  );
  const periodLocked =
    period.data?.items.some((p) => p.month === recordMonth && p.state === 'locked') ?? false;
  const outcome = correctionOutcome({
    role: actingRoleAt(me.roles, centerId),
    mode,
    recordDate,
    today,
    periodLocked,
    canCreate: hasPermission('corrections.create'),
  });

  /** Build the request from the form, or the field errors that stop it (VR-01..VR-04). */
  const build = (): { body: CorrectionRequest; shift: number } | { errors: Errors } => {
    const e: Errors = {};
    const now = Date.now();
    if (!reason) e['reason_code'] = t('cor.err.reason_required');
    const trimmed = note.trim();
    if (
      (reason === 'other' || trimmed.length > 0) &&
      (trimmed.length < NOTE_MIN || trimmed.length > NOTE_MAX)
    ) {
      e['note'] = t('cor.err.note_length', { min: NOTE_MIN, max: NOTE_MAX });
    }
    const reasonPart = {
      reason_code: reason || 'other',
      ...(trimmed ? { note: trimmed } : {}),
    };
    const checkTime = (iso: string | null, field: string, required: boolean) => {
      if (!iso) {
        if (required) e[field] = t('cor.err.time_required');
        return;
      }
      if (Date.parse(iso) > now) e[field] = t('cor.code.time_in_future');
    };
    let shift = 0;
    let body: CorrectionRequest | null = null;

    switch (mode) {
      case 'add_arrival': {
        if (!student) e['student_id'] = t('cor.err.student_required');
        const arr = toInstant(arrDate, arrTime, timeZone);
        const dep = depTime ? toInstant(arrDate, depTime, timeZone) : null;
        checkTime(arr, 'arrival_time', true);
        if (depTime) checkTime(dep, 'departure_time', true);
        if (arr && dep && Date.parse(dep) <= Date.parse(arr)) {
          e['departure_time'] = t('cor.code.departure_not_after_arrival');
        }
        if (student && arr) {
          body = {
            type: 'add_arrival',
            center_id: centerId,
            student_id: student.student_id,
            arrival_time: arr,
            business_date: arrDate,
            ...(dep ? { departure_time: dep } : {}),
            ...(assisted ? { assisted: true } : {}),
            ...reasonPart,
          };
        }
        break;
      }
      case 'add_departure': {
        if (!session) break;
        const dep = toInstant(depDate, depTime, timeZone);
        checkTime(dep, 'departure_time', true);
        if (dep && Date.parse(dep) <= Date.parse(session.arrival.time)) {
          e['departure_time'] = t('cor.code.departure_not_after_arrival');
        }
        if (dep) {
          body = {
            type: 'add_departure',
            session_id: session.session_id,
            departure_time: dep,
            version: session.version,
            ...reasonPart,
          };
        }
        break;
      }
      case 'replace_time': {
        if (!session) break;
        const arr = arrTime ? toInstant(session.business_date, arrTime, timeZone) : null;
        const dep =
          depTime && session.state === 'closed' ? toInstant(depDate, depTime, timeZone) : null;
        if (arrTime) checkTime(arr, 'arrival_time', true);
        if (depTime && session.state === 'closed') checkTime(dep, 'departure_time', true);
        const newArr = arr ?? session.arrival.time;
        const arrChanged = arr !== null && Date.parse(arr) !== Date.parse(session.arrival.time);
        const depChanged =
          dep !== null &&
          (!session.departure || Date.parse(dep) !== Date.parse(session.departure.time));
        if (!arrChanged && !depChanged && !e['arrival_time'] && !e['departure_time']) {
          e['arrival_time'] = t('cor.code.no_change');
        }
        const effectiveDep = dep ?? session.departure?.time ?? null;
        if (effectiveDep && Date.parse(effectiveDep) <= Date.parse(newArr)) {
          e['departure_time'] = t('cor.code.departure_not_after_arrival');
        }
        if (arrChanged) {
          shift = Math.max(
            shift,
            Math.abs(Date.parse(newArr) - Date.parse(session.arrival.time)) / 1000,
          );
        }
        if (depChanged && dep && session.departure) {
          shift = Math.max(
            shift,
            Math.abs(Date.parse(dep) - Date.parse(session.departure.time)) / 1000,
          );
        }
        if (arrChanged || depChanged) {
          body = {
            type: 'replace_time',
            session_id: session.session_id,
            ...(arrChanged && arr ? { arrival_time: arr } : {}),
            ...(depChanged && dep ? { departure_time: dep } : {}),
            version: session.version,
            ...reasonPart,
          };
        }
        break;
      }
      case 'convert_repeat': {
        if (!session) break;
        if (!scanId) e['scan_id'] = t('cor.err.scan_required');
        else
          body = {
            type: 'convert_repeat',
            session_id: session.session_id,
            scan_id: scanId,
            version: session.version,
            ...reasonPart,
          };
        break;
      }
      case 'void': {
        if (!session) break;
        body = {
          type: 'void',
          session_id: session.session_id,
          target: voidTarget,
          version: session.version,
          ...reasonPart,
        };
        break;
      }
      case 'move_student': {
        if (!session) break;
        if (!toStudent) e['to_student_id'] = t('cor.err.student_required');
        else
          body = {
            type: 'move_student',
            session_id: session.session_id,
            to_student_id: toStudent.student_id,
            version: session.version,
            ...reasonPart,
          };
        break;
      }
      case 'reopen': {
        if (!session) break;
        body = {
          type: 'reopen',
          session_id: session.session_id,
          version: session.version,
          ...reasonPart,
        };
        break;
      }
    }
    if (Object.keys(e).length > 0 || !body) return { errors: e };
    return { body, shift };
  };

  const send = async (body: CorrectionRequest) => {
    const text = JSON.stringify(body);
    if (!idem.current || idem.current.body !== text) {
      idem.current = { body: text, key: newIdempotencyKey() };
    }
    setBusy(true);
    setFailure(null);
    try {
      const c = await correctionsApi.create(body, idem.current.key);
      onSaved(c);
      onClose();
    } catch (err) {
      if (isVersionConflict(err)) {
        setConflict(true);
      } else {
        setErrors(correctionFieldErrors(t, err));
        setFailure(err);
      }
    } finally {
      setBusy(false);
    }
  };

  const submit = () => {
    const result = build();
    if ('errors' in result) {
      setErrors(result.errors);
      return;
    }
    setErrors({});
    if (correctionNeedsConfirmation(result.body.type, result.shift)) {
      setConfirming(result.body);
      return;
    }
    void send(result.body);
  };

  const original = useMemo(() => {
    if (!session) return null;
    return (
      <section className="cor-original" aria-labelledby="cor-original-title">
        <h3 id="cor-original-title" className="cor-original__title">
          {t('cor.panel.original')}
        </h3>
        <Facts
          items={[
            [t('hist.col.student'), session.display_name],
            [t('hist.col.date'), f.date(middayOf(session.business_date))],
            [t('hist.col.arrival'), f.time(session.arrival.time)],
            [
              t('hist.col.departure'),
              session.departure ? f.time(session.departure.time) : t('common.no_data'),
            ],
            [t('hist.col.state'), <StateBadge key="s" state={session.state} />],
          ]}
        />
      </section>
    );
  }, [session, t, f]);

  const reasons = reasonOptions(t);
  const confirmText =
    confirming?.type === 'move_student'
      ? t('cor.confirm.move_body', {
          from: session?.display_name ?? '',
          to: toStudent?.display_name ?? '',
        })
      : confirming?.type === 'void'
        ? t(
            confirming.target === 'departure'
              ? 'cor.confirm.void_departure_body'
              : 'cor.confirm.void_body',
          )
        : t('cor.confirm.shift_body');

  return (
    <>
      <SidePanel
        open
        title={t(TITLE_KEY[mode])}
        onClose={onClose}
        dismissible={!busy}
        footer={
          <>
            <Button variant="secondary" onClick={onClose} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button
              variant={mode === 'void' ? 'danger' : 'primary'}
              busy={busy}
              disabled={!online || outcome.kind === 'forbidden'}
              onClick={submit}
            >
              {outcome.kind === 'approval' ? t('cor.panel.propose') : t('cor.panel.save')}
            </Button>
          </>
        }
      >
        <form
          className="cor-stack"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          {!online ? <OfflineCorrectionsNotice /> : null}
          {outcome.kind === 'approval' ? (
            <Banner tone="info" live="off">
              {t(APPROVAL_HINT[outcome.reason] ?? 'cor.panel.propose_hint')}
            </Banner>
          ) : outcome.kind === 'forbidden' ? (
            <Banner tone="attention" live="status">
              {t(FORBIDDEN_TEXT[outcome.reason] ?? 'cor.code.role_cannot_correct')}
            </Banner>
          ) : null}
          {original}

          {mode === 'add_arrival' ? (
            <>
              <StudentPicker
                centerId={centerId}
                label={t('hist.col.student')}
                value={student}
                onChange={setStudent}
                error={errors['student_id']}
              />
              <DateInput
                label={t('cor.field.date')}
                value={arrDate}
                max={today}
                required
                onChange={setArrDate}
              />
              <div className="cor-time-pair">
                <TextField
                  type="time"
                  label={t('cor.field.arrival_time')}
                  required
                  value={arrTime}
                  error={errors['arrival_time']}
                  onChange={(e) => setArrTime(e.currentTarget.value)}
                />
                <TextField
                  type="time"
                  label={t('cor.field.departure_time')}
                  optional
                  hint={t('cor.field.departure_optional_hint')}
                  value={depTime}
                  error={errors['departure_time']}
                  onChange={(e) => setDepTime(e.currentTarget.value)}
                />
              </div>
              <Checkbox
                label={t('stf.flag.assisted')}
                hint={t('cor.field.assisted_hint')}
                checked={assisted}
                onChange={(e) => setAssisted(e.currentTarget.checked)}
              />
            </>
          ) : null}

          {mode === 'add_departure' ? (
            <div className="cor-time-pair">
              <DateInput
                label={t('cor.field.departure_date')}
                value={depDate}
                min={sessionDate}
                max={today}
                required
                onChange={setDepDate}
              />
              <TextField
                type="time"
                label={t('cor.field.departure_time')}
                hint={t('cor.field.known_time_hint')}
                required
                value={depTime}
                error={errors['departure_time']}
                onChange={(e) => setDepTime(e.currentTarget.value)}
              />
            </div>
          ) : null}

          {mode === 'replace_time' && session ? (
            <>
              <TextField
                type="time"
                label={t('cor.field.new_arrival_time')}
                hint={t('cor.field.replace_hint')}
                value={arrTime}
                error={errors['arrival_time']}
                onChange={(e) => setArrTime(e.currentTarget.value)}
              />
              {/* The server replaces a check-out time only on a closed visit (invalid_transition
                  otherwise); a missing check-out is added with "Add check-out" instead. */}
              {session.state === 'closed' ? (
                <div className="cor-time-pair">
                  <DateInput
                    label={t('cor.field.departure_date')}
                    value={depDate}
                    min={sessionDate}
                    max={today}
                    onChange={setDepDate}
                  />
                  <TextField
                    type="time"
                    label={t('cor.field.new_departure_time')}
                    value={depTime}
                    error={errors['departure_time']}
                    onChange={(e) => setDepTime(e.currentTarget.value)}
                  />
                </div>
              ) : null}
            </>
          ) : null}

          {mode === 'convert_repeat' ? (
            repeatScans.length === 0 ? (
              <Banner tone="attention" live="off">
                {t('cor.panel.no_repeat')}
              </Banner>
            ) : (
              <RadioGroup
                legend={t('cor.field.repeat_scan')}
                name="repeat-scan"
                required
                value={scanId}
                onChange={setScanId}
                error={errors['scan_id']}
                hint={t('cor.field.repeat_hint')}
                options={repeatScans.map((s) => ({
                  value: s.scan_id,
                  label: t('cor.field.repeat_option', { time: f.time(s.occurred_at, true) }),
                }))}
              />
            )
          ) : null}

          {mode === 'void' && session ? (
            <RadioGroup
              legend={t('cor.field.void_target')}
              name="void-target"
              required
              value={voidTarget}
              onChange={(v) => setVoidTarget(v === 'departure' ? 'departure' : 'session')}
              options={[
                { value: 'session', label: t('cor.field.void_session') },
                {
                  value: 'departure',
                  label: t('cor.field.void_departure'),
                  disabled: !session.departure,
                },
              ]}
            />
          ) : null}

          {mode === 'move_student' && session ? (
            <StudentPicker
              centerId={centerId}
              label={t('cor.field.to_student')}
              value={toStudent}
              excludeId={session.student_id}
              onChange={setToStudent}
              error={errors['to_student_id']}
            />
          ) : null}

          {mode === 'reopen' ? (
            <Banner tone="info" live="off">
              {t('cor.panel.reopen_hint')}
            </Banner>
          ) : null}

          <Select
            ref={firstField}
            label={t('cor.field.reason')}
            required
            placeholder
            options={reasons}
            value={reason}
            error={errors['reason_code']}
            onChange={(e) => setReason(e.currentTarget.value as CorrectionReasonCode | '')}
          />
          <TextField
            label={t('cor.field.note')}
            hint={t('cor.field.note_hint', { min: NOTE_MIN, max: NOTE_MAX })}
            required={reason === 'other'}
            optional={reason !== 'other'}
            maxLength={NOTE_MAX}
            value={note}
            error={errors['note']}
            onChange={(e) => setNote(e.currentTarget.value)}
          />
          {failure && !Object.keys(errors).length ? (
            <Banner tone="danger" icon="alert-circle" live="alert" title={t('cor.err.not_saved')}>
              {correctionProblemText(t, failure)}
            </Banner>
          ) : failure ? (
            <p className="bkl-field__error" role="alert">
              {correctionProblemText(t, failure)}
            </p>
          ) : null}
        </form>
      </SidePanel>
      <ConfirmDialog
        open={confirming !== null}
        title={
          confirming?.type === 'move_student'
            ? t('cor.confirm.move_title')
            : confirming?.type === 'void'
              ? t('cor.confirm.void_title')
              : t('cor.confirm.shift_title')
        }
        tone="danger"
        confirmLabel={
          confirming?.type === 'move_student'
            ? t('cor.confirm.move')
            : confirming?.type === 'void'
              ? t('cor.confirm.void')
              : t('cor.confirm.shift')
        }
        onCancel={() => setConfirming(null)}
        onConfirm={async () => {
          const body = confirming;
          setConfirming(null);
          if (body) await send({ ...body, confirmed: true } as CorrectionRequest);
        }}
      >
        <p>{confirmText}</p>
      </ConfirmDialog>
      <ConflictDialog
        open={conflict}
        onClose={() => setConflict(false)}
        onReload={() => {
          setConflict(false);
          onReload();
          onClose();
        }}
      />
    </>
  );
}
