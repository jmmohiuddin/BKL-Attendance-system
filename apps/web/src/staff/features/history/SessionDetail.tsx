import { useCallback, useId, useState } from 'react';
import type {
  CorrectionLogItem,
  CorrectionReasonCode,
  EvidenceEvent,
  EvidenceScan,
  SessionEvidence,
} from '@bkl/contracts';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Badge,
  Banner,
  Button,
  ConfirmDialog,
  Select,
  Spinner,
  TextField,
  useToast,
} from '../../../shared/ui/index.ts';
import { ConflictDialog, isVersionConflict, useResource } from '../admin/common.tsx';
import { correctionsApi, historyApi } from '../corrections/api.ts';
import { ChangeSummary } from '../corrections/ChangeSummary.tsx';
import {
  ApprovalBadge,
  ChangedAfterReportingBadge,
  correctionProblemText,
  Facts,
  FlagList,
  middayOf,
  OfflineCorrectionsNotice,
  outcomeLabel,
  reasonLabel,
  reasonOptions,
  sourceLabel,
  sourceMarkLabel,
  StateBadge,
  typeLabel,
  useOnline,
} from '../corrections/common.tsx';
import {
  CorrectionPanel,
  type CorrectionMode,
  type SessionTarget,
} from '../corrections/CorrectionPanel.tsx';
import { useCorrectionResult } from '../corrections/useCorrectionResult.ts';

/**
 * Session detail with its original evidence (FR-043, DOC-009 W14 drawer): the visit, every
 * attendance event (voided and superseded ones stay visible), the original scans (masked values
 * only, API-017), every correction with before/after, actor, time, reason and approval, and the
 * offline-sync re-interpretations. Permitted roles start corrections from here (W15).
 */
export function SessionDetail({
  sessionId,
  timeZone,
  onChanged,
}: {
  sessionId: string;
  timeZone: string;
  /** The visit changed (correction saved or undone): refresh the list behind. */
  onChanged?: () => void;
}) {
  const t = useT();
  const res = useResource<SessionEvidence>(sessionId, (signal) =>
    historyApi.session(sessionId, signal),
  );
  const { reload } = res;
  const changed = useCallback(() => {
    reload();
    onChanged?.();
  }, [reload, onChanged]);

  if (res.status === 'loading' && !res.data) {
    return <Spinner label={t('common.loading')} />;
  }
  if (!res.data) {
    return (
      <Banner
        tone="danger"
        icon="alert-circle"
        live="alert"
        title={t('hist.detail.load_failed')}
        action={
          <Button variant="secondary" onClick={res.reload}>
            {t('common.retry')}
          </Button>
        }
      >
        {correctionProblemText(t, res.error)}
      </Banner>
    );
  }
  return <EvidenceView evidence={res.data} timeZone={timeZone} onChanged={changed} />;
}

function EvidenceView({
  evidence,
  timeZone,
  onChanged,
}: {
  evidence: SessionEvidence;
  timeZone: string;
  onChanged: () => void;
}) {
  const t = useT();
  const f = useFormat(timeZone);
  const { hasAnyPermission } = useAuth();
  const online = useOnline();
  const headingId = useId();
  const [mode, setMode] = useState<CorrectionMode | null>(null);
  const [reversing, setReversing] = useState<CorrectionLogItem | null>(null);
  const onSaved = useCorrectionResult(onChanged);
  const s = evidence.session;
  const canCorrect = hasAnyPermission([
    'corrections.create',
    'corrections.propose',
    'attendance.manual_entry',
  ]);
  const repeatScans = evidence.scans
    .filter((x) => x.outcome === 'ignored_repeat')
    .map((x) => ({ scan_id: x.scan_id, occurred_at: x.occurred_at }));
  const voided = s.state === 'voided';
  const target: SessionTarget = s;

  const actions: { mode: CorrectionMode; label: string; show: boolean }[] = [
    {
      mode: 'add_departure',
      label: t('cor.action.add_departure'),
      show: !voided && s.departure === null,
    },
    { mode: 'replace_time', label: t('cor.action.replace_time'), show: !voided },
    {
      mode: 'convert_repeat',
      label: t('cor.action.convert_repeat'),
      show: !voided && s.departure === null && repeatScans.length > 0,
    },
    { mode: 'move_student', label: t('cor.action.move_student'), show: !voided },
    { mode: 'void', label: t('cor.action.void'), show: !voided },
    { mode: 'reopen', label: t('cor.action.reopen'), show: voided },
  ];

  return (
    <div className="cor-stack">
      <section className="cor-section" aria-labelledby={headingId}>
        <h2 id={headingId}>{s.display_name}</h2>
        <Facts
          items={[
            [t('hist.col.date'), f.date(middayOf(s.business_date))],
            [
              t('hist.col.arrival'),
              `${f.time(s.arrival.time)} - ${sourceLabel(t, s.arrival.source)}`,
            ],
            [
              t('hist.col.departure'),
              s.departure
                ? `${f.time(s.departure.time)} - ${sourceLabel(t, s.departure.source)}`
                : s.departure_unknown
                  ? t('hist.departure_unknown')
                  : t('common.no_data'),
            ],
            [t('hist.col.duration'), f.duration(s.duration_seconds)],
            [t('hist.col.state'), <StateBadge key="state" state={s.state} />],
            [t('hist.col.source'), sourceMarkLabel(t, s.source_mark)],
            [
              t('hist.col.flags'),
              s.flags.length ? <FlagList key="flags" flags={s.flags} /> : t('common.no_data'),
            ],
            ...(s.student_number
              ? ([[t('hist.col.student_number'), s.student_number]] as const)
              : []),
          ]}
        />
      </section>

      {canCorrect ? (
        online ? (
          <div className="cor-item__actions" role="group" aria-label={t('hist.detail.actions')}>
            {actions
              .filter((a) => a.show)
              .map((a) => (
                <Button
                  key={a.mode}
                  variant={
                    a.mode === 'add_departure'
                      ? 'primary'
                      : a.mode === 'void'
                        ? 'danger'
                        : 'secondary'
                  }
                  onClick={() => setMode(a.mode)}
                >
                  {a.label}
                </Button>
              ))}
          </div>
        ) : (
          <OfflineCorrectionsNotice />
        )
      ) : null}

      <CorrectionsList
        items={evidence.corrections}
        timeZone={timeZone}
        canReverse={canCorrect && online}
        onReverse={setReversing}
      />
      <EventsList events={evidence.events} timeZone={timeZone} />
      <ScansList scans={evidence.scans} timeZone={timeZone} />
      {evidence.reinterpretations.length > 0 ? (
        <section className="cor-section">
          <h3>{t('hist.detail.reinterpretations')}</h3>
          <ul className="cor-list">
            {evidence.reinterpretations.map((r) => (
              <li key={`${r.scan_id}-${r.created_at}`} className="cor-item">
                <p>
                  {t('hist.detail.reinterpreted', {
                    time: f.dateTime(r.created_at),
                    from: outcomeLabel(t, r.previous_outcome),
                    to: outcomeLabel(t, r.new_outcome),
                  })}
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <CorrectionPanel
        open={mode !== null}
        mode={mode ?? 'add_departure'}
        centerId={s.center_id}
        timeZone={timeZone}
        session={target}
        repeatScans={repeatScans}
        onClose={() => setMode(null)}
        onSaved={onSaved}
        onReload={onChanged}
      />
      <ReverseDialog correction={reversing} onClose={() => setReversing(null)} onDone={onChanged} />
    </div>
  );
}

function CorrectionsList({
  items,
  timeZone,
  canReverse,
  onReverse,
}: {
  items: readonly CorrectionLogItem[];
  timeZone: string;
  canReverse: boolean;
  onReverse: (c: CorrectionLogItem) => void;
}) {
  const t = useT();
  const f = useFormat(timeZone);
  const reversed = new Set(items.map((c) => c.reverses).filter(Boolean));
  return (
    <section className="cor-section">
      <h3>{t('hist.detail.corrections')}</h3>
      {items.length === 0 ? (
        <p className="cor-muted">{t('hist.detail.no_corrections')}</p>
      ) : (
        <ul className="cor-list">
          {items.map((c) => (
            <li key={c.correction_id} className="cor-item">
              <div className="cor-item__head">
                <p className="cor-item__title">{typeLabel(t, c.type)}</p>
                <div className="cor-chips">
                  <ApprovalBadge status={c.approval_status} />
                  {c.period_state === 'locked' ? <ChangedAfterReportingBadge /> : null}
                  {c.source === 'paper' ? (
                    <Badge tone="info" icon={null}>
                      {t('stf.source.paper')}
                    </Badge>
                  ) : null}
                </div>
              </div>
              <p className="cor-muted">
                {t('hist.detail.correction_by', {
                  name: c.actor?.display_name ?? t('hist.unknown_person'),
                  time: f.dateTime(c.created_at),
                })}
              </p>
              <p>
                {t('hist.detail.reason', { reason: reasonLabel(t, c.reason_code) })}
                {c.note ? ` - ${c.note}` : ''}
              </p>
              {c.source_ref ? (
                <p className="cor-muted">{t('hist.detail.incident', { ref: c.source_ref })}</p>
              ) : null}
              <ChangeSummary
                before={c.before}
                after={c.after}
                timeZone={timeZone}
                studentName={c.student_display_name}
              />
              {c.approver ? (
                <p className="cor-muted">
                  {t(c.self_approval ? 'hist.detail.self_approved_by' : 'hist.detail.decided_by', {
                    name: c.approver.display_name,
                    time: c.decided_at ? f.dateTime(c.decided_at) : '',
                  })}
                </p>
              ) : null}
              {c.reverses ? <p className="cor-muted">{t('hist.detail.reverses')}</p> : null}
              {canReverse &&
              c.applied_at &&
              !c.reverses &&
              !reversed.has(c.correction_id) &&
              c.approval_status !== 'pending' &&
              c.approval_status !== 'rejected' ? (
                <div className="cor-item__actions">
                  <Button variant="row" onClick={() => onReverse(c)}>
                    {t('cor.action.reverse')}
                  </Button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function EventsList({ events, timeZone }: { events: readonly EvidenceEvent[]; timeZone: string }) {
  const t = useT();
  const f = useFormat(timeZone);
  return (
    <section className="cor-section">
      <h3>{t('hist.detail.events')}</h3>
      <ul className="cor-list">
        {events.map((e) => (
          <li
            key={e.attendance_event_id}
            className={e.status === 'effective' ? 'cor-item' : 'cor-item cor-item--voided'}
          >
            <div className="cor-item__head">
              <p className="cor-item__title">
                {t(e.type === 'arrival' ? 'stf.outcome.arrival' : 'stf.outcome.departure')}{' '}
                {f.time(e.effective_time, true)}
              </p>
              <Badge tone={e.status === 'effective' ? 'neutral' : 'attention'}>
                {t(`hist.event.${e.status}`)}
              </Badge>
            </div>
            <p className="cor-muted">
              {t('hist.detail.event_line', {
                source: sourceLabel(t, e.source),
                time: f.dateTime(e.recorded_at),
              })}
              {e.created_by ? ` - ${e.created_by.display_name}` : ''}
              {e.source_ref ? ` - ${e.source_ref}` : ''}
            </p>
            {e.flags.length > 0 ? <FlagList flags={e.flags} /> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function ScansList({ scans, timeZone }: { scans: readonly EvidenceScan[]; timeZone: string }) {
  const t = useT();
  const f = useFormat(timeZone);
  return (
    <section className="cor-section">
      <h3>{t('hist.detail.scans')}</h3>
      {scans.length === 0 ? (
        <p className="cor-muted">{t('hist.detail.no_scans')}</p>
      ) : (
        <ul className="cor-list">
          {scans.map((s) => (
            <li key={s.scan_id} className="cor-item">
              <div className="cor-item__head">
                <p className="cor-item__title">
                  {outcomeLabel(t, s.outcome)} {f.time(s.occurred_at, true)}
                </p>
                <span className="cor-mono">{s.value_masked}</span>
              </div>
              <p className="cor-muted">
                {t('hist.detail.scan_line', {
                  station: s.device_label ?? t('hist.unknown_station'),
                  time: f.dateTime(s.received_at),
                })}
              </p>
              <div className="cor-chips">
                {s.offline ? <Badge tone="info">{t('stf.flag.late_sync')}</Badge> : null}
                {s.reinterpreted_as ? (
                  <Badge tone="attention">
                    {t('hist.detail.now_counted_as', {
                      outcome: outcomeLabel(t, s.reinterpreted_as),
                    })}
                  </Badge>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

const NOTE_MIN = 10;
const NOTE_MAX = 200;

/** BR-ATT-025: reverse an applied correction (a new correction that restores the earlier state). */
function ReverseDialog({
  correction,
  onClose,
  onDone,
}: {
  correction: CorrectionLogItem | null;
  onClose: () => void;
  onDone: () => void;
}) {
  const t = useT();
  const { show } = useToast();
  const [reason, setReason] = useState<CorrectionReasonCode | ''>('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [conflict, setConflict] = useState(false);
  const close = () => {
    setReason('');
    setNote('');
    setError(null);
    onClose();
  };
  return (
    <>
      <ConfirmDialog
        open={correction !== null}
        title={t('cor.reverse.title')}
        tone="danger"
        confirmLabel={t('cor.reverse.confirm')}
        onCancel={close}
        errorText={error ?? undefined}
        onConfirm={async () => {
          if (!correction) return;
          const trimmed = note.trim();
          if (!reason) {
            setError(t('cor.err.reason_required'));
            return;
          }
          if (
            (reason === 'other' || trimmed) &&
            (trimmed.length < NOTE_MIN || trimmed.length > NOTE_MAX)
          ) {
            setError(t('cor.err.note_length', { min: NOTE_MIN, max: NOTE_MAX }));
            return;
          }
          try {
            // The reversal acts on the session the correction produced, which is not always the
            // visit on screen (a move creates a new visit for the other student). The server
            // checks that session's version, so send the version recorded with the correction.
            const full = await correctionsApi.get(correction.correction_id);
            const version = full.application?.session_version;
            if (version === undefined) {
              setError(t('cor.code.not_applied'));
              return;
            }
            const c = await correctionsApi.reverse(correction.correction_id, {
              reason_code: reason,
              ...(trimmed ? { note: trimmed } : {}),
              confirmed: true,
              version,
            });
            show({
              message:
                c.approval_status === 'pending'
                  ? t('cor.sent_for_approval')
                  : t('cor.reverse.done'),
              tone: c.approval_status === 'pending' ? 'info' : 'success',
            });
            close();
            onDone();
          } catch (e) {
            if (isVersionConflict(e)) {
              close();
              setConflict(true);
              return;
            }
            setError(correctionProblemText(t, e));
          }
        }}
      >
        <p>{t('cor.reverse.body', { type: correction ? typeLabel(t, correction.type) : '' })}</p>
        <Select
          label={t('cor.field.reason')}
          required
          placeholder
          options={reasonOptions(t)}
          value={reason}
          onChange={(e) => setReason(e.currentTarget.value as CorrectionReasonCode | '')}
        />
        <TextField
          label={t('cor.field.note')}
          hint={t('cor.field.note_hint', { min: NOTE_MIN, max: NOTE_MAX })}
          required={reason === 'other'}
          optional={reason !== 'other'}
          maxLength={NOTE_MAX}
          value={note}
          onChange={(e) => setNote(e.currentTarget.value)}
        />
      </ConfirmDialog>
      <ConflictDialog
        open={conflict}
        onClose={() => setConflict(false)}
        onReload={() => {
          setConflict(false);
          onDone();
        }}
      />
    </>
  );
}
