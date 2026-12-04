import { useEffect, useRef, useState } from 'react';
import type {
  CorrectionReasonCode,
  Session,
  SessionResolution,
  SessionResolutionBody,
} from '@bkl/contracts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Banner,
  Button,
  ConfirmDialog,
  DateInput,
  RadioGroup,
  Select,
  SidePanel,
  TextField,
} from '../../../shared/ui/index.ts';
import { ConflictDialog, isVersionConflict } from '../admin/common.tsx';
import { attendanceApi } from './api.ts';
import {
  correctionFieldErrors,
  correctionProblemText,
  Facts,
  isApprovalRequired,
  localDateOf,
  middayOf,
  OfflineCorrectionsNotice,
  reasonOptions,
  StateBadge,
  toInstant,
  todayIn,
  useOnline,
} from './common.tsx';
import type { SessionTarget } from './CorrectionPanel.tsx';

/**
 * Resolve a visit (FR-055 close the day, FR-056 unresolved-visits queue, BR-ATT-015):
 *  - "I know when the child left": a known departure time with its source (staff saw it or the
 *    paper register + its reference); no time is ever invented;
 *  - "Nobody knows when the child left": the visit is kept without a duration;
 *  - "The visit is correct as recorded": clears Needs review on a checked visit;
 *  - "Leave it for the review queue" (FR-055, open visit not yet queued): the decision and its
 *    reason are recorded; the visit stays open and is flagged Needs review;
 *  - "This visit did not happen": void, confirmed first. When the role may not void directly the
 *    server answers approval_required and the visit goes to the correction workflow instead.
 */
export interface ResolvePanelProps {
  open: boolean;
  session: SessionTarget | null;
  timeZone: string;
  /** Choice selected when the panel opens (e.g. 'departure_known' from "Add departure"). */
  initial?: SessionResolution;
  onClose: () => void;
  onResolved: (s: Session) => void;
  onReload: () => void;
  /** Void needs approval for this role: continue in the correction panel. */
  onProposeVoid?: (session: SessionTarget) => void;
}

const NOTE_MIN = 10;
const NOTE_MAX = 200;

export function ResolvePanel(props: ResolvePanelProps) {
  if (!props.open || !props.session) return null;
  return (
    <ResolveForm
      key={`${props.session.session_id}:${props.initial ?? ''}`}
      {...props}
      session={props.session}
    />
  );
}

function ResolveForm({
  session,
  timeZone,
  initial,
  onClose,
  onResolved,
  onReload,
  onProposeVoid,
}: ResolvePanelProps & { session: SessionTarget }) {
  const t = useT();
  const f = useFormat(timeZone);
  const online = useOnline();
  const today = todayIn(timeZone);
  const firstRef = useRef<HTMLSelectElement>(null);
  const [choice, setChoice] = useState<SessionResolution | null>(initial ?? null);
  const [date, setDate] = useState(session.business_date);
  const [time, setTime] = useState('');
  const [source, setSource] = useState<'staff' | 'paper'>('staff');
  const [sourceRef, setSourceRef] = useState('');
  const [reason, setReason] = useState<CorrectionReasonCode | ''>('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [confirmVoid, setConfirmVoid] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [needsApproval, setNeedsApproval] = useState(false);

  useEffect(() => {
    if (initial) firstRef.current?.focus();
  }, [initial]);

  const canConfirm = session.state !== 'open';
  const queued = session.flags?.includes('needs_review') ?? false;
  const canLeave = session.state === 'open' && !queued;
  // The server voids an open visit here only once it is unresolved (in the review queue); an open
  // visit not yet queued is voided through the correction workflow instead.
  const canVoid = session.state !== 'open' || queued;

  const build = (): { errors: Record<string, string> } | { body: SessionResolutionBody } => {
    const e: Record<string, string> = {};
    if (!choice) e['resolution'] = t('cday.err.choice_required');
    if (!reason) e['reason_code'] = t('cor.err.reason_required');
    const trimmed = note.trim();
    if (
      (reason === 'other' || trimmed) &&
      (trimmed.length < NOTE_MIN || trimmed.length > NOTE_MAX)
    ) {
      e['note'] = t('cor.err.note_length', { min: NOTE_MIN, max: NOTE_MAX });
    }
    let departure: string | null = null;
    if (choice === 'departure_known') {
      departure = toInstant(date, time, timeZone);
      if (!departure) e['departure_time'] = t('cor.err.time_required');
      else if (Date.parse(departure) > Date.now())
        e['departure_time'] = t('cor.code.time_in_future');
      else if (Date.parse(departure) <= Date.parse(session.arrival.time)) {
        e['departure_time'] = t('cor.code.departure_not_after_arrival');
      }
      if (source === 'paper' && !sourceRef.trim()) e['source_ref'] = t('cday.err.paper_ref');
    }
    if (Object.keys(e).length > 0 || !choice || !reason) return { errors: e };
    return {
      body: {
        resolution: choice,
        reason_code: reason,
        version: session.version,
        ...(trimmed ? { note: trimmed } : {}),
        ...(choice === 'departure_known' && departure
          ? {
              departure_time: departure,
              source,
              ...(source === 'paper' ? { source_ref: sourceRef.trim() } : {}),
            }
          : {}),
      },
    };
  };

  const send = async () => {
    const r = build();
    if ('errors' in r) {
      setErrors(r.errors);
      return;
    }
    setErrors({});
    setBusy(true);
    setFailure(null);
    setNeedsApproval(false);
    try {
      const s = await attendanceApi.resolve(session.session_id, r.body);
      onResolved(s);
      onClose();
    } catch (err) {
      if (isVersionConflict(err)) setConflict(true);
      else if (isApprovalRequired(err)) setNeedsApproval(true);
      else {
        setErrors(correctionFieldErrors(t, err));
        setFailure(err);
      }
    } finally {
      setBusy(false);
    }
  };

  const options = [
    { value: 'departure_known', label: t('cday.choice.departure_known') },
    { value: 'departure_unknown', label: t('cday.choice.departure_unknown') },
    ...(canConfirm ? [{ value: 'confirm', label: t('cday.choice.confirm') }] : []),
    ...(canVoid ? [{ value: 'void', label: t('cday.choice.void') }] : []),
    ...(canLeave ? [{ value: 'leave_for_review', label: t('cday.choice.leave_for_review') }] : []),
  ];

  return (
    <>
      <SidePanel
        open
        title={t('cday.resolve_title', { name: session.display_name })}
        onClose={onClose}
        dismissible={!busy}
        footer={
          <>
            <Button variant="secondary" onClick={onClose} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button
              variant={choice === 'void' ? 'danger' : 'primary'}
              busy={busy}
              disabled={!online}
              onClick={() => {
                if (choice === 'void') {
                  const r = build();
                  if ('errors' in r) {
                    setErrors(r.errors);
                    return;
                  }
                  setConfirmVoid(true);
                } else void send();
              }}
            >
              {t('common.save')}
            </Button>
          </>
        }
      >
        <form
          className="cor-stack"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          {!online ? <OfflineCorrectionsNotice /> : null}
          <section className="cor-original">
            <Facts
              items={[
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
          <RadioGroup
            legend={t('cday.choice')}
            name="resolution"
            required
            value={choice}
            onChange={(v) => setChoice(v as SessionResolution)}
            error={errors['resolution']}
            options={options}
          />
          {choice === 'departure_known' ? (
            <>
              <div className="cor-time-pair">
                <DateInput
                  label={t('cor.field.departure_date')}
                  value={date}
                  min={session.business_date}
                  max={today}
                  required
                  onChange={setDate}
                />
                <TextField
                  type="time"
                  label={t('cor.field.departure_time')}
                  hint={t('cor.field.known_time_hint')}
                  required
                  value={time}
                  error={errors['departure_time']}
                  onChange={(e) => setTime(e.currentTarget.value)}
                />
              </div>
              <RadioGroup
                legend={t('cday.source')}
                name="resolution-source"
                required
                value={source}
                onChange={(v) => setSource(v === 'paper' ? 'paper' : 'staff')}
                options={[
                  { value: 'staff', label: t('cday.source.staff') },
                  { value: 'paper', label: t('cday.source.paper') },
                ]}
              />
              {source === 'paper' ? (
                <TextField
                  label={t('cday.source_ref')}
                  required
                  maxLength={40}
                  value={sourceRef}
                  error={errors['source_ref']}
                  onChange={(e) => setSourceRef(e.currentTarget.value)}
                />
              ) : null}
            </>
          ) : null}
          {choice === 'departure_unknown' ? (
            <p className="cor-muted">{t('cday.unknown_hint')}</p>
          ) : null}
          {choice === 'leave_for_review' ? (
            <p className="cor-muted">{t('cday.leave_review_hint')}</p>
          ) : null}
          <Select
            ref={firstRef}
            label={t('cor.field.reason')}
            required
            placeholder
            options={reasonOptions(t, { includePaper: true })}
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
          {needsApproval ? (
            <Banner
              tone="attention"
              live="alert"
              title={t('cday.approval_required')}
              action={
                onProposeVoid ? (
                  <Button
                    variant="secondary"
                    onClick={() => {
                      onClose();
                      onProposeVoid(session);
                    }}
                  >
                    {t('cday.propose_void')}
                  </Button>
                ) : undefined
              }
            >
              {t('cday.approval_required_body')}
            </Banner>
          ) : null}
          {failure ? (
            <Banner tone="danger" icon="alert-circle" live="alert" title={t('cor.err.not_saved')}>
              {correctionProblemText(t, failure)}
            </Banner>
          ) : null}
        </form>
      </SidePanel>
      <ConfirmDialog
        open={confirmVoid}
        title={t('cor.confirm.void_title')}
        tone="danger"
        confirmLabel={t('cor.confirm.void')}
        onCancel={() => setConfirmVoid(false)}
        onConfirm={async () => {
          setConfirmVoid(false);
          await send();
        }}
      >
        <p>{t('cor.confirm.void_body')}</p>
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

/** Present-list row -> target (open visit of today). */
export function presentTarget(
  p: {
    session_id: string;
    student_id: string;
    display_name: string;
    arrived_at: string;
    version: number;
    flags?: readonly string[];
  },
  centerId: string,
  timeZone: string,
): SessionTarget {
  return {
    session_id: p.session_id,
    student_id: p.student_id,
    center_id: centerId,
    business_date: localDateOf(p.arrived_at, timeZone),
    display_name: p.display_name,
    state: 'open',
    arrival: { time: p.arrived_at },
    departure: null,
    version: p.version,
    ...(p.flags ? { flags: p.flags } : {}),
  };
}
