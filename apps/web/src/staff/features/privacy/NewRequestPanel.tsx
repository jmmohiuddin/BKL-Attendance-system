import { useEffect, useId, useState } from 'react';
import {
  PRIVACY_REQUEST_TYPES,
  PRIVACY_REQUESTERS,
  type PrivacyRequest,
  type PrivacyRequester,
  type PrivacyRequestType,
  type Student,
} from '@bkl/contracts';
import { AbortedError } from '../../../shared/api/index.ts';
import { useT } from '../../../shared/i18n/index.ts';
import { Button, DateInput, RadioGroup, SidePanel, TextField } from '../../../shared/ui/index.ts';
import { FormError, fieldErrorsOf } from '../admin/common.tsx';
import { privacyApi } from './api.ts';
import { REQUESTER_LABEL, TYPE_LABEL } from './labels.ts';

const SEARCH_MIN = 2;

/** Today's Asia/Dhaka business date ('YYYY-MM-DD'). */
function dhakaToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/** A business date as the instant of its start in Asia/Dhaka (UTC+06:00, no DST). */
function dhakaStart(date: string): string {
  return new Date(`${date}T00:00:00+06:00`).toISOString();
}

/**
 * Record a new data-subject request (FR-113). The student is chosen by search (name, number or code);
 * the server starts the 30-day clock from the received date (NFR-061) and audits the creation.
 */
export function NewRequestPanel({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (request: PrivacyRequest) => void;
}) {
  const t = useT();
  const resultsId = useId();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Student[]>([]);
  const [searching, setSearching] = useState(false);
  const [student, setStudent] = useState<Student | null>(null);
  const [type, setType] = useState<PrivacyRequestType | null>(null);
  const [requester, setRequester] = useState<PrivacyRequester | null>(null);
  const [reference, setReference] = useState('');
  const [received, setReceived] = useState(dhakaToday());
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!open) {
      setQuery('');
      setResults([]);
      setStudent(null);
      setType(null);
      setRequester(null);
      setReference('');
      setReceived(dhakaToday());
      setNote('');
      setSubmitted(false);
      setError(null);
    }
  }, [open]);

  useEffect(() => {
    const q = query.trim();
    if (!open || q.length < SEARCH_MIN) {
      setResults([]);
      setSearching(false);
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setSearching(true);
      privacyApi
        .searchStudents(q, controller.signal)
        .then((items) => {
          if (!controller.signal.aborted) setResults(items);
        })
        .catch((e: unknown) => {
          if (!(e instanceof AbortedError) && !controller.signal.aborted) setResults([]);
        })
        .finally(() => {
          if (!controller.signal.aborted) setSearching(false);
        });
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, open]);

  const today = dhakaToday();
  const refError =
    submitted && reference.trim().length === 0 ? t('prv.new.reference_required') : undefined;
  const noteError =
    submitted && note.trim().length > 0 && note.trim().length < 3
      ? t('adm.reason_length', { min: 3, max: 500 })
      : undefined;
  // The received date is never in the future (the server refuses it too; NFR-061 clock start).
  const receivedInFuture = received !== '' && received > today;
  const receivedError =
    submitted && receivedInFuture ? t('prv.new.received_future') : undefined;
  const serverFields = fieldErrorsOf(t, error);

  const submit = async () => {
    setSubmitted(true);
    setError(null);
    if (!student || !type || !requester || reference.trim().length === 0) return;
    if (note.trim().length > 0 && note.trim().length < 3) return;
    if (receivedInFuture) return;
    setBusy(true);
    try {
      const created = await privacyApi.create({
        student_id: student.student_id,
        type,
        requester,
        request_reference: reference.trim(),
        ...(received && received !== today ? { received_at: dhakaStart(received) } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      onCreated(created);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <SidePanel
      open={open}
      title={t('prv.new.title')}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" busy={busy} onClick={() => void submit()}>
            {t('prv.new.submit')}
          </Button>
        </>
      }
    >
      <form
        className="adm-stack"
        noValidate
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <FormError error={error} />
        {student ? (
          <div className="prv-chosen">
            <p>
              <strong>{student.display_name}</strong>
              {student.student_number ? (
                <span className="adm-muted"> {student.student_number}</span>
              ) : null}
            </p>
            <p className="adm-mono adm-muted">{student.student_id}</p>
            <Button variant="ghost" onClick={() => setStudent(null)}>
              {t('prv.new.change_student')}
            </Button>
          </div>
        ) : (
          <div>
            <TextField
              label={t('prv.new.student')}
              hint={t('prv.new.student_hint')}
              type="search"
              value={query}
              autoComplete="off"
              aria-controls={resultsId}
              error={
                submitted ? (serverFields.student_id ?? t('prv.new.student_required')) : undefined
              }
              onChange={(e) => setQuery(e.currentTarget.value)}
            />
            <ul id={resultsId} className="prv-results" aria-live="polite" aria-busy={searching}>
              {results.map((s) => (
                <li key={s.student_id}>
                  <button type="button" className="prv-result" onClick={() => setStudent(s)}>
                    <span>{s.display_name}</span>
                    {s.student_number ? (
                      <span className="adm-muted"> {s.student_number}</span>
                    ) : null}
                  </button>
                </li>
              ))}
              {!searching && query.trim().length >= SEARCH_MIN && results.length === 0 ? (
                <li className="adm-muted">{t('prv.new.no_match')}</li>
              ) : null}
            </ul>
          </div>
        )}
        <RadioGroup
          legend={t('prv.new.type')}
          name="prv-type"
          value={type}
          onChange={(v) => setType(v as PrivacyRequestType)}
          required
          error={submitted && !type ? t('prv.new.choose') : undefined}
          options={PRIVACY_REQUEST_TYPES.map((v) => ({ value: v, label: t(TYPE_LABEL[v]) }))}
        />
        <RadioGroup
          legend={t('prv.new.requester')}
          name="prv-requester"
          value={requester}
          onChange={(v) => setRequester(v as PrivacyRequester)}
          required
          error={submitted && !requester ? t('prv.new.choose') : undefined}
          options={PRIVACY_REQUESTERS.map((v) => ({ value: v, label: t(REQUESTER_LABEL[v]) }))}
        />
        <TextField
          label={t('prv.new.reference')}
          hint={t('prv.new.reference_hint')}
          value={reference}
          maxLength={80}
          required
          error={refError ?? serverFields.request_reference}
          onChange={(e) => setReference(e.currentTarget.value)}
        />
        <DateInput
          label={t('prv.new.received')}
          hint={t('prv.new.received_hint')}
          value={received}
          max={today}
          error={receivedError ?? serverFields.received_at}
          onChange={setReceived}
        />
        <TextField
          label={t('prv.new.note')}
          optional
          value={note}
          maxLength={500}
          error={noteError ?? serverFields.note}
          onChange={(e) => setNote(e.currentTarget.value)}
        />
      </form>
    </SidePanel>
  );
}
