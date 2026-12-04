import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CORRECTION_REASON_CODES,
  type CorrectionReasonCode,
  type MessageKey,
  type Session,
  type SessionResolution,
  type SessionResolutionBody,
} from '@bkl/contracts';
import { AbortedError, isProblem, type ProblemError } from '../../../shared/api/index.ts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Banner,
  Button,
  ConfirmDialog,
  RadioGroup,
  Select,
  SidePanel,
  Spinner,
  TextField,
  useToast,
} from '../../../shared/ui/index.ts';
import { todayApi } from './api.ts';
import { dayInstant, dayOf, localHhMm, localTimeToInstant, REASON_KEY } from './model.ts';

/**
 * Visit resolution side panel (FR-055 close-the-day, FR-056 unresolved visits, W15/W23): add a
 * known departure with its source (staff observation or paper register reference), mark the
 * departure unknown (no duration, BR-ATT-015: no time is ever invented), void with a reason (risky:
 * confirmed), confirm a flagged visit as correct, or leave a child still in the center for the
 * review queue (FR-055: recorded with its reason; the visit stays open and is flagged Needs
 * review). Every resolution carries a reason code (and a note for Other) and the session version (FR-053): a stale version reloads the visit and asks the
 * user to check it again. The list behind the panel stays visible (DOC-010 §7).
 */

export interface ResolvePanelProps {
  sessionId: string;
  /** Preselected resolution (e.g. 'departure_known' from "Add departure"). */
  preset?: SessionResolution;
  timeZone: string;
  onClose: () => void;
  onSaved: (session: Session) => void;
}

/** Resolutions the server accepts for a visit in this state (sessions.ts / domain isUnresolved). */
export function allowedResolutions(s: Session): SessionResolution[] {
  const flagged = s.flags.includes('needs_review');
  switch (s.state) {
    case 'open':
      return flagged
        ? ['departure_known', 'departure_unknown', 'void']
        : ['departure_known', 'departure_unknown', 'leave_for_review'];
    case 'incomplete':
      return s.departure_unknown
        ? ['departure_known', 'void', 'confirm']
        : ['departure_known', 'departure_unknown', 'void'];
    case 'closed':
      return flagged ? ['void', 'confirm'] : [];
    default:
      return [];
  }
}

const RESOLUTION_KEY: Record<SessionResolution, MessageKey> = {
  departure_known: 'res.departure_known',
  departure_unknown: 'res.departure_unknown',
  void: 'res.void',
  confirm: 'res.confirm',
  leave_for_review: 'res.leave_for_review',
};

const TIME_ERROR_CODES = new Set([
  'time_in_future',
  'departure_not_after_arrival',
  'after_day_close',
  'session_not_open_or_incomplete',
  'outside_attendance_day',
]);

interface FieldErrors {
  time?: string;
  sourceRef?: string;
  reason?: string;
  note?: string;
}

export function ResolvePanel({ sessionId, preset, timeZone, onClose, onSaved }: ResolvePanelProps) {
  const t = useT();
  const f = useFormat(timeZone);
  const toast = useToast();
  const [session, setSession] = useState<Session | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [resolution, setResolution] = useState<SessionResolution | null>(preset ?? null);
  const [time, setTime] = useState('');
  const [source, setSource] = useState<'staff' | 'paper'>('staff');
  const [sourceRef, setSourceRef] = useState('');
  const [reason, setReason] = useState<CorrectionReasonCode | ''>('');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmVoid, setConfirmVoid] = useState(false);

  const load = useCallback(
    async (signal?: AbortSignal) => {
      setLoadError(null);
      try {
        const s = await todayApi.session(sessionId, signal);
        setSession(s);
        const allowed = allowedResolutions(s);
        setResolution((r) => (r && allowed.includes(r) ? r : (allowed[0] ?? null)));
        // A visit of today gets the current time as a starting point (the user must confirm it
        // is the time the child left); older visits start empty: no time is ever guessed.
        setTime((cur) => {
          if (cur) return cur;
          const now = new Date();
          return dayOf(now, timeZone) === s.business_date && s.state === 'open'
            ? localHhMm(now, timeZone)
            : '';
        });
      } catch (e: unknown) {
        if (e instanceof AbortedError) return;
        setLoadError(isProblem(e) ? t(e.messageKey) : t('tdy.load_failed'));
      }
    },
    [sessionId, timeZone, t],
  );

  useEffect(() => {
    const c = new AbortController();
    void load(c.signal);
    return () => c.abort();
  }, [load]);

  function validate(): { body: SessionResolutionBody | null; errs: FieldErrors } {
    const errs: FieldErrors = {};
    if (!session || !resolution) return { body: null, errs };
    let departure: string | null = null;
    if (resolution === 'departure_known') {
      departure = time ? localTimeToInstant(session.business_date, time, timeZone) : null;
      if (!departure) errs.time = t('res.time_required');
      if (source === 'paper' && !sourceRef.trim()) errs.sourceRef = t('res.source_ref_required');
    }
    if (!reason) errs.reason = t('res.reason_required');
    const n = note.trim();
    if (
      (reason === 'other' && n.length === 0) ||
      (n.length > 0 && (n.length < 10 || n.length > 200))
    )
      errs.note = t('res.note_length');
    if (Object.keys(errs).length > 0 || !reason) return { body: null, errs };
    const body: SessionResolutionBody = {
      resolution,
      reason_code: reason,
      version: session.version,
      ...(n ? { note: n } : {}),
      ...(resolution === 'departure_known' && departure
        ? {
            departure_time: departure,
            source,
            ...(source === 'paper' ? { source_ref: sourceRef.trim() } : {}),
          }
        : {}),
    };
    return { body, errs };
  }

  async function save(body: SessionResolutionBody) {
    setSaving(true);
    setFormError(null);
    try {
      const updated = await todayApi.resolve(sessionId, body);
      toast.show({ message: t('res.saved') });
      onSaved(updated);
    } catch (e: unknown) {
      handleError(e);
    } finally {
      setSaving(false);
    }
  }

  function handleError(e: unknown) {
    if (!isProblem(e)) {
      setFormError(t('err.unknown'));
      return;
    }
    const p: ProblemError = e;
    if (p.slug === 'conflict') {
      if (p.code === 'version_mismatch') {
        setFormError(t('res.conflict'));
        void load();
        return;
      }
      if (p.code === 'approval_required') return setFormError(t('res.approval_required'));
      if (p.code === 'not_unresolved') return setFormError(t('res.not_unresolved'));
      if (p.code === 'session_voided') return setFormError(t('res.voided'));
      if (p.code === 'already_in_review') return setFormError(t('res.already_in_review'));
      if (p.code === 'session_not_open') return setFormError(t('res.not_open'));
    }
    if (p.slug === 'validation-error' && p.code && TIME_ERROR_CODES.has(p.code)) {
      setErrors({ time: t(`res.err.${p.code}` as MessageKey) });
      return;
    }
    setFormError(t(p.messageKey));
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const { body, errs } = validate();
    setErrors(errs);
    if (!body) return;
    if (body.resolution === 'void') {
      setConfirmVoid(true);
      return;
    }
    void save(body);
  }

  const allowed = session ? allowedResolutions(session) : [];
  const title = session ? t('res.title', { name: session.display_name }) : t('tdy.action.resolve');

  return (
    <SidePanel
      open
      title={title}
      onClose={onClose}
      dismissible={!saving}
      footer={
        session && allowed.length > 0 ? (
          <>
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" type="submit" form="tdy-resolve-form" busy={saving}>
              {t('res.save')}
            </Button>
          </>
        ) : undefined
      }
    >
      {loadError ? (
        <Banner
          tone="danger"
          icon="alert-circle"
          action={
            <Button variant="secondary" onClick={() => void load()}>
              {t('common.retry')}
            </Button>
          }
        >
          {loadError}
        </Banner>
      ) : null}
      {!session && !loadError ? <Spinner label={t('common.loading')} /> : null}
      {session ? (
        <form id="tdy-resolve-form" className="tdy-form" noValidate onSubmit={onSubmit}>
          <p>
            {t('res.arrived', { time: f.time(session.arrival.time) })}
            {session.departure
              ? ` · ${t('res.left', { time: f.time(session.departure.time) })}`
              : null}
            {' · '}
            {t('res.state')}: {t(`stf.session.${session.state}`)}
          </p>
          {formError ? (
            <Banner tone="attention" icon="warning" live="alert">
              {formError}
            </Banner>
          ) : null}
          {allowed.length === 0 ? (
            <Banner tone="info">{t('res.not_unresolved')}</Banner>
          ) : (
            <>
              <RadioGroup
                legend={t('res.choice')}
                name="resolution"
                required
                value={resolution}
                onChange={(v) => setResolution(v as SessionResolution)}
                options={allowed.map((r) => ({ value: r, label: t(RESOLUTION_KEY[r]) }))}
              />
              {resolution === 'departure_known' ? (
                <>
                  <TextField
                    type="time"
                    label={t('res.time')}
                    hint={t('res.time_hint', {
                      date: f.date(dayInstant(session.business_date, timeZone)),
                    })}
                    required
                    value={time}
                    onChange={(e) => setTime(e.currentTarget.value)}
                    error={errors.time}
                  />
                  <RadioGroup
                    legend={t('res.source')}
                    name="source"
                    inline
                    value={source}
                    onChange={(v) => setSource(v as 'staff' | 'paper')}
                    options={[
                      { value: 'staff', label: t('res.source_staff') },
                      { value: 'paper', label: t('res.source_paper') },
                    ]}
                  />
                  {source === 'paper' ? (
                    <TextField
                      label={t('res.source_ref')}
                      required
                      maxLength={40}
                      value={sourceRef}
                      onChange={(e) => setSourceRef(e.currentTarget.value)}
                      error={errors.sourceRef}
                    />
                  ) : null}
                </>
              ) : null}
              {resolution === 'departure_unknown' ? (
                <p className="tdy-muted">{t('res.unknown_hint')}</p>
              ) : null}
              {resolution === 'leave_for_review' ? (
                <p className="tdy-muted">{t('res.leave_hint')}</p>
              ) : null}
              <Select
                label={t('res.reason')}
                required
                placeholder
                value={reason}
                onChange={(e) => setReason(e.currentTarget.value as CorrectionReasonCode | '')}
                options={CORRECTION_REASON_CODES.map((c) => ({
                  value: c,
                  label: t(REASON_KEY[c]),
                }))}
                error={errors.reason}
              />
              <TextField
                label={t('res.note')}
                hint={t('res.note_hint')}
                optional={reason !== 'other'}
                required={reason === 'other'}
                maxLength={200}
                value={note}
                onChange={(e) => setNote(e.currentTarget.value)}
                error={errors.note}
              />
            </>
          )}
        </form>
      ) : null}
      <ConfirmDialog
        open={confirmVoid}
        title={t('res.void_title')}
        tone="danger"
        confirmLabel={t('res.void_confirm')}
        onCancel={() => setConfirmVoid(false)}
        onConfirm={async () => {
          const { body } = validate();
          setConfirmVoid(false);
          if (body) await save(body);
        }}
      >
        {t('res.void_body')}
      </ConfirmDialog>
    </SidePanel>
  );
}
