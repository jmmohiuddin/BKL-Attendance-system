import { useState } from 'react';
import { Link, useParams } from 'react-router';
import type { AnonymisationResult, PrivacyRequest } from '@bkl/contracts';
import { useAuth, useMe } from '../../../app/providers/AuthProvider.tsx';
import { isProblem } from '../../../shared/api/index.ts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Badge,
  Banner,
  Button,
  Card,
  Checkbox,
  Dialog,
  EmptyState,
  PageHeader,
  RadioGroup,
  Spinner,
  TextField,
  useToast,
} from '../../../shared/ui/index.ts';
import {
  ConflictDialog,
  FormError,
  LoadError,
  isVersionConflict,
  useResource,
} from '../admin/common.tsx';
import { daysUntil, privacyApi, saveBlob } from './api.ts';
import { OUTCOME_LABEL, REQUESTER_LABEL, STATUS_LABEL, STATUS_TONE, TYPE_LABEL } from './labels.ts';

type Action = 'complete' | 'reject' | 'anonymise' | null;
type CompleteOutcome = 'exported' | 'rectified' | 'no_change';

const NOTE_MIN = 3;
const NOTE_MAX = 500;

/**
 * One data-subject request (FR-113, TC-FR-014): the facts, the due date, and the actions for an
 * open request - access export (logged with the file's hash), complete, reject with a written
 * reason, or anonymise after an approved erasure (strong confirmation: counsel reference, retyped
 * student id and an "irreversible" acknowledgement). Every write carries the row version
 * (optimistic lock); out-of-scope requests read as "not found" (center isolation).
 */
export function RequestDetailPage() {
  const { id = '' } = useParams();
  const t = useT();
  const f = useFormat();
  const me = useMe();
  const { hasPermission } = useAuth();
  const toast = useToast();
  const res = useResource(id ? `prv:${id}` : null, (signal) => privacyApi.get(id, signal));
  const [action, setAction] = useState<Action>(null);
  const [conflict, setConflict] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<unknown>(null);
  const [anonymised, setAnonymised] = useState<AnonymisationResult | null>(null);

  if (res.status === 'loading' && !res.data) return <Spinner label={t('common.loading')} />;
  if (res.status === 'error' || !res.data) {
    if (isProblem(res.error, 'not-found')) {
      return (
        <EmptyState
          icon="lock"
          title={t('prv.not_found')}
          action={<Link to="/staff/privacy">{t('prv.back')}</Link>}
        />
      );
    }
    return <LoadError error={res.error} onRetry={res.reload} />;
  }

  const r = res.data;
  const open = r.status === 'open';
  const centerCode = me.centers.find((c) => c.center_id === r.center_id)?.center_code ?? '';
  const due = daysUntil(r.due_at);

  const onWritten = (next: PrivacyRequest, message: string) => {
    res.setData(next);
    setAction(null);
    toast.show({ message, tone: 'success' });
  };
  const onWriteError = (e: unknown): boolean => {
    if (isVersionConflict(e)) {
      setAction(null);
      setConflict(true);
      return true;
    }
    return false;
  };

  const exportAccess = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const file = await privacyApi.accessExport(r.request_id);
      saveBlob(file.fileName, file.blob);
      toast.show({ message: t('prv.export.done'), tone: 'success' });
      res.reload();
    } catch (e) {
      setExportError(e);
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="adm-stack">
      <PageHeader
        title={`${t(TYPE_LABEL[r.type])} · ${r.request_reference}`}
        description={<Link to="/staff/privacy">{t('prv.back')}</Link>}
      />
      {r.overdue ? (
        <Banner tone="danger" icon="warning" title={t('prv.overdue_title')}>
          <p>{t('prv.overdue_body', { date: f.date(r.due_at) })}</p>
        </Banner>
      ) : null}
      {anonymised ? (
        <Banner tone="success" title={t('prv.anon.done_title')} live="status">
          <p>
            {t('prv.anon.done_body', {
              credentials: f.number(anonymised.revoked_credentials),
              enrollments: f.number(anonymised.ended_enrollments),
              events: f.number(anonymised.kept_attendance_events),
            })}
          </p>
        </Banner>
      ) : null}
      <div className="adm-grid">
        <Card title={t('prv.facts')}>
          <dl className="adm-dl">
            <dt>{t('prv.col.status')}</dt>
            <dd>
              <Badge tone={STATUS_TONE[r.status]}>{t(STATUS_LABEL[r.status])}</Badge>
            </dd>
            <dt>{t('prv.col.type')}</dt>
            <dd>{t(TYPE_LABEL[r.type])}</dd>
            <dt>{t('prv.field.requester')}</dt>
            <dd>{t(REQUESTER_LABEL[r.requester])}</dd>
            <dt>{t('prv.col.reference')}</dt>
            <dd className="adm-mono">{r.request_reference}</dd>
            <dt>{t('prv.col.center')}</dt>
            <dd>{centerCode}</dd>
            <dt>{t('prv.field.student')}</dt>
            <dd>
              {hasPermission('students.read') ? (
                <Link to={`/staff/students/${r.student_id}`} className="adm-mono">
                  {r.student_id}
                </Link>
              ) : (
                <span className="adm-mono">{r.student_id}</span>
              )}
            </dd>
            <dt>{t('prv.col.received')}</dt>
            <dd>{f.date(r.received_at)}</dd>
            <dt>{t('prv.col.due')}</dt>
            <dd>
              {f.date(r.due_at)}
              {open ? (
                <span className="adm-muted">
                  {' '}
                  {due >= 0
                    ? t('prv.due_in', { n: f.number(due) })
                    : t('prv.due_ago', { n: f.number(-due) })}
                </span>
              ) : null}
            </dd>
            {r.note ? (
              <>
                <dt>{t('prv.field.note')}</dt>
                <dd>{r.note}</dd>
              </>
            ) : null}
            {r.outcome ? (
              <>
                <dt>{t('prv.field.outcome')}</dt>
                <dd>
                  {t(OUTCOME_LABEL[r.outcome])}
                  {r.outcome_note ? ` · ${r.outcome_note}` : null}
                </dd>
              </>
            ) : null}
            {r.counsel_reference ? (
              <>
                <dt>{t('prv.field.counsel')}</dt>
                <dd>{r.counsel_reference}</dd>
              </>
            ) : null}
            {r.closed_at ? (
              <>
                <dt>{t('prv.field.closed')}</dt>
                <dd>{f.dateTime(r.closed_at)}</dd>
              </>
            ) : null}
            {r.type === 'access' ? (
              <>
                <dt>{t('prv.field.exports')}</dt>
                <dd>
                  {r.last_exported_at
                    ? t('prv.exports_n', {
                        n: f.number(r.export_count),
                        date: f.dateTime(r.last_exported_at),
                      })
                    : t('prv.exports_none')}
                </dd>
              </>
            ) : null}
          </dl>
        </Card>
        {open ? (
          <Card title={t('prv.actions')}>
            <div className="adm-stack">
              {r.type === 'access' ? (
                <>
                  <p>{t('prv.export.help')}</p>
                  <FormError error={exportError} />
                  <Button
                    variant="primary"
                    icon="upload"
                    busy={exporting}
                    onClick={() => void exportAccess()}
                  >
                    {t('prv.export.download')}
                  </Button>
                </>
              ) : null}
              {r.type === 'rectification' && hasPermission('students.read') ? (
                <p>
                  {t('prv.rectify.help')}{' '}
                  <Link to={`/staff/students/${r.student_id}`}>{t('prv.rectify.open')}</Link>
                </p>
              ) : null}
              {r.type === 'erasure' ? (
                <>
                  <p>{t('prv.anon.help')}</p>
                  <Button variant="danger" icon="lock" onClick={() => setAction('anonymise')}>
                    {t('prv.anon.start')}
                  </Button>
                </>
              ) : null}
              <div className="prv-actions">
                {r.type !== 'erasure' ? (
                  <Button variant="secondary" onClick={() => setAction('complete')}>
                    {t('prv.complete')}
                  </Button>
                ) : null}
                <Button variant="ghost" onClick={() => setAction('reject')}>
                  {t('prv.reject')}
                </Button>
              </div>
            </div>
          </Card>
        ) : null}
      </div>

      <CompleteDialog
        open={action === 'complete'}
        request={r}
        onClose={() => setAction(null)}
        onDone={(next) => onWritten(next, t('prv.complete.done'))}
        onError={onWriteError}
      />
      <RejectDialog
        open={action === 'reject'}
        request={r}
        onClose={() => setAction(null)}
        onDone={(next) => onWritten(next, t('prv.reject.done'))}
        onError={onWriteError}
      />
      <AnonymiseDialog
        open={action === 'anonymise'}
        request={r}
        onClose={() => setAction(null)}
        onDone={(result) => {
          setAnonymised(result);
          onWritten(result.request, t('prv.anon.done_title'));
        }}
        onError={onWriteError}
      />
      <ConflictDialog
        open={conflict}
        onClose={() => setConflict(false)}
        onReload={() => {
          setConflict(false);
          res.reload();
        }}
      />
    </div>
  );
}

interface WriteDialogProps<T> {
  open: boolean;
  request: PrivacyRequest;
  onClose: () => void;
  onDone: (value: T) => void;
  /** True when the error was handled by the page (version conflict). */
  onError: (e: unknown) => boolean;
}

function noteError(t: ReturnType<typeof useT>, value: string, required: boolean) {
  const n = value.trim().length;
  if (!required && n === 0) return undefined;
  return n < NOTE_MIN || n > NOTE_MAX
    ? t('adm.reason_length', { min: NOTE_MIN, max: NOTE_MAX })
    : undefined;
}

function CompleteDialog({
  open,
  request,
  onClose,
  onDone,
  onError,
}: WriteDialogProps<PrivacyRequest>) {
  const t = useT();
  const choices: CompleteOutcome[] =
    request.type === 'access' ? ['exported', 'no_change'] : ['rectified', 'no_change'];
  const [outcome, setOutcome] = useState<CompleteOutcome | null>(null);
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const noteErr = submitted ? noteError(t, note, outcome === 'no_change') : undefined;

  const close = () => {
    setOutcome(null);
    setNote('');
    setSubmitted(false);
    setError(null);
    onClose();
  };
  const submit = async () => {
    setSubmitted(true);
    setError(null);
    if (!outcome || noteError(t, note, outcome === 'no_change')) return;
    setBusy(true);
    try {
      const next = await privacyApi.complete(request.request_id, {
        outcome,
        ...(note.trim() ? { outcome_note: note.trim() } : {}),
        version: request.version,
      });
      setOutcome(null);
      setNote('');
      setSubmitted(false);
      onDone(next);
    } catch (e) {
      if (!onError(e)) setError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      title={t('prv.complete.title')}
      onClose={close}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" busy={busy} onClick={() => void submit()}>
            {t('prv.complete')}
          </Button>
        </>
      }
    >
      <div className="adm-stack">
        <FormError error={error} />
        <RadioGroup
          legend={t('prv.field.outcome')}
          name="prv-outcome"
          value={outcome}
          onChange={(v) => setOutcome(v as CompleteOutcome)}
          required
          error={submitted && !outcome ? t('prv.new.choose') : undefined}
          hint={
            request.type === 'access' && request.export_count === 0
              ? t('prv.complete.export_first')
              : undefined
          }
          options={choices.map((v) => ({
            value: v,
            label: t(OUTCOME_LABEL[v]),
            disabled: v === 'exported' && request.export_count === 0,
          }))}
        />
        <TextField
          label={t('prv.field.outcome_note')}
          hint={outcome === 'no_change' ? t('prv.complete.note_required') : undefined}
          optional={outcome !== 'no_change'}
          value={note}
          maxLength={NOTE_MAX}
          error={noteErr}
          onChange={(e) => setNote(e.currentTarget.value)}
        />
      </div>
    </Dialog>
  );
}

function RejectDialog({
  open,
  request,
  onClose,
  onDone,
  onError,
}: WriteDialogProps<PrivacyRequest>) {
  const t = useT();
  const [note, setNote] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const noteErr = submitted ? noteError(t, note, true) : undefined;

  const close = () => {
    setNote('');
    setSubmitted(false);
    setError(null);
    onClose();
  };
  const submit = async () => {
    setSubmitted(true);
    setError(null);
    if (noteError(t, note, true)) return;
    setBusy(true);
    try {
      const next = await privacyApi.reject(request.request_id, {
        outcome_note: note.trim(),
        version: request.version,
      });
      setNote('');
      setSubmitted(false);
      onDone(next);
    } catch (e) {
      if (!onError(e)) setError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      title={t('prv.reject.title')}
      onClose={close}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" busy={busy} onClick={() => void submit()}>
            {t('prv.reject')}
          </Button>
        </>
      }
    >
      <div className="adm-stack">
        <FormError error={error} />
        <TextField
          label={t('prv.reject.reason')}
          hint={t('prv.reject.hint')}
          required
          value={note}
          maxLength={NOTE_MAX}
          error={noteErr}
          onChange={(e) => setNote(e.currentTarget.value)}
        />
      </div>
    </Dialog>
  );
}

/**
 * Irreversible anonymisation (FR-113 "where erasure is approved"): asks for counsel's approval
 * reference, the student id retyped, and an explicit acknowledgement; the button stays disabled
 * until all three are given. Attendance rows are kept under the internal id (aggregate integrity).
 */
function AnonymiseDialog({
  open,
  request,
  onClose,
  onDone,
  onError,
}: WriteDialogProps<AnonymisationResult>) {
  const t = useT();
  const [counsel, setCounsel] = useState('');
  const [retyped, setRetyped] = useState('');
  const [ack, setAck] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const idMatches = retyped.trim().toLowerCase() === request.student_id.toLowerCase();
  const ready = counsel.trim().length > 0 && idMatches && ack;

  const reset = () => {
    setCounsel('');
    setRetyped('');
    setAck(false);
    setError(null);
  };
  const close = () => {
    reset();
    onClose();
  };
  const submit = async () => {
    if (!ready) return;
    setBusy(true);
    setError(null);
    try {
      const result = await privacyApi.anonymise(request.request_id, {
        counsel_reference: counsel.trim(),
        // The value the person typed: the server checks it against the request's student again.
        confirm_student_id: retyped.trim().toLowerCase(),
        version: request.version,
      });
      reset();
      onDone(result);
    } catch (e) {
      if (!onError(e)) setError(e);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      open={open}
      role="alertdialog"
      title={t('prv.anon.title')}
      onClose={close}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" busy={busy} disabled={!ready} onClick={() => void submit()}>
            {t('prv.anon.confirm')}
          </Button>
        </>
      }
    >
      <div className="adm-stack">
        <Banner tone="danger" icon="warning" title={t('prv.anon.warning_title')}>
          <p>{t('prv.anon.warning_body')}</p>
        </Banner>
        <FormError error={error} />
        <TextField
          label={t('prv.anon.counsel')}
          hint={t('prv.anon.counsel_hint')}
          required
          maxLength={80}
          value={counsel}
          onChange={(e) => setCounsel(e.currentTarget.value)}
        />
        <TextField
          label={t('prv.anon.retype', { id: request.student_id })}
          required
          autoComplete="off"
          spellCheck={false}
          value={retyped}
          error={retyped.trim() && !idMatches ? t('prv.anon.retype_mismatch') : undefined}
          onChange={(e) => setRetyped(e.currentTarget.value)}
        />
        <Checkbox
          label={t('prv.anon.ack')}
          checked={ack}
          onChange={(e) => setAck(e.currentTarget.checked)}
        />
      </div>
    </Dialog>
  );
}
