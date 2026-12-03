import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import {
  CREDENTIAL_KINDS,
  CREDENTIAL_REPLACE_REASONS,
  CREDENTIAL_REVOKE_REASONS,
  CREDENTIAL_TRANSITIONS,
  type Credential,
  type CredentialKind,
  type CredentialReplaceReason,
  type CredentialRevokeReason,
  type CredentialState,
  type MessageKey,
} from '@bkl/contracts';
import { isProblem, ProblemError } from '../../../shared/api/index.ts';
import { useFormat, useT, type TFunction } from '../../../shared/i18n/index.ts';
import {
  Banner,
  Button,
  Card,
  Checkbox,
  Dialog,
  EmptyState,
  RadioGroup,
  Select,
  Skeleton,
  TextField,
  useToast,
} from '../../../shared/ui/index.ts';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import {
  ConflictDialog,
  fieldErrorsOf,
  FormError,
  isVersionConflict,
  LoadError,
  reasonError,
  useResource,
} from '../admin/common.tsx';
import { CodeInput, type CodeInputMode } from './CodeInput.tsx';
import { credentialsApi, studentsApi } from './api.ts';
import { CredentialStateBadge } from './labels.tsx';

/**
 * Codes card of the student profile (W13; FR-064..FR-068, FR-066 conflict naming, UX-023 "replace
 * code 4 steps"). Values are masked (last 3 characters) unless a Center Lead reveals them (audited by
 * the server). A generated card value is shown exactly once, right after it was issued.
 */

const KIND_KEY: Record<CredentialKind, MessageKey> = {
  worksheet_code: 'cred.kind.worksheet_code',
  student_card: 'cred.kind.student_card',
};

const REVOKE_KEY: Record<CredentialRevokeReason, MessageKey> = {
  lost: 'cred.reason.lost',
  damaged: 'cred.reason.damaged',
  replaced: 'cred.reason.replaced',
  withdrawn: 'cred.reason.withdrawn',
  issued_in_error: 'cred.reason.issued_in_error',
  other: 'cred.reason.other',
};

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

/** Owner id of a 'code in use' conflict, present only when the server says the user may see them. */
function visibleOwnerOf(error: unknown): string | undefined {
  if (!(error instanceof ProblemError) || error.code !== 'credential_value_in_use')
    return undefined;
  const fe = error.fieldErrors.find((f) => f.code === 'credential_value_in_use_by_visible_student');
  return fe ? UUID_RE.exec(fe.message)?.[0] : undefined;
}

/**
 * FR-066: the code is used by another student. The conflict names the owner (display name, linked)
 * only when the server marked them visible to this user; otherwise it says only "already used".
 */
function CodeConflict({ error }: { error: unknown }) {
  const t = useT();
  const owner = visibleOwnerOf(error);
  const ownerRecord = useResource(owner ?? null, (signal) => studentsApi.get(owner!, signal));
  if (!(error instanceof ProblemError) || error.code !== 'credential_value_in_use') return null;
  const ownerName = owner ? ownerRecord.data?.display_name : undefined;
  return (
    <Banner tone="danger" icon="alert-circle" live="alert" title={t('cred.in_use_title')}>
      <p>{owner ? t('cred.in_use_visible') : t('cred.in_use_hidden')}</p>
      {owner ? (
        <p>
          <Link to={`/staff/students/${owner}`}>
            {ownerName ? t('cred.open_owner_named', { name: ownerName }) : t('cred.open_owner')}
          </Link>
        </p>
      ) : null}
    </Banner>
  );
}

function codeError(t: TFunction, error: unknown): string | undefined {
  if (isProblem(error, 'conflict') && error.code === 'credential_value_in_use') return undefined;
  return fieldErrorsOf(t, error)['value'];
}

/** Print a generated card value (layout and placement are BKL decisions, FR-068). */
function printValue(value: string, title: string): void {
  const w = window.open('', '_blank', 'width=480,height=320');
  if (!w) return;
  const doc = w.document;
  doc.title = title;
  const p = doc.createElement('p');
  p.textContent = value;
  p.style.cssText =
    'font: 700 28px monospace; letter-spacing: .1em; text-align: center; margin-top: 40px';
  doc.body.append(p);
  w.focus();
  w.print();
}

export function CodesCard({
  studentId,
  canLink,
  autoOpenLink = false,
  onChanged,
}: {
  studentId: string;
  canLink: boolean;
  /** Open the link dialog at once ("Save and link code" from the add panel). */
  autoOpenLink?: boolean;
  onChanged: () => void;
}) {
  const t = useT();
  const f = useFormat();
  const { show } = useToast();
  const { hasPermission } = useAuth();
  const canManage = hasPermission('credentials.manage');
  const canReveal = hasPermission('credentials.reveal');
  const [reveal, setReveal] = useState(false);
  const res = useResource(`${studentId}:${reveal}`, (signal) =>
    credentialsApi.list(studentId, reveal, signal),
  );
  const [linkOpen, setLinkOpen] = useState(autoOpenLink && canManage && canLink);
  const [generated, setGenerated] = useState<Credential | null>(null);
  const [revokeOf, setRevokeOf] = useState<Credential | null>(null);
  const [replaceOf, setReplaceOf] = useState<Credential | null>(null);
  const [stateOf, setStateOf] = useState<{ c: Credential; to: CredentialState } | null>(null);

  const afterChange = (message: string, issued?: Credential) => {
    show({ message });
    if (issued?.value) setGenerated(issued);
    res.reload();
    onChanged();
  };

  const items = res.data?.items ?? [];
  return (
    <Card
      title={t('cred.title')}
      action={
        canManage && canLink ? (
          <Button variant="secondary" onClick={() => setLinkOpen(true)}>
            {t('cred.link')}
          </Button>
        ) : undefined
      }
    >
      <div className="adm-stack">
        {canReveal && items.length > 0 ? (
          <Checkbox
            label={t('cred.reveal')}
            hint={t('cred.reveal_hint')}
            checked={reveal}
            onChange={(e) => setReveal(e.currentTarget.checked)}
          />
        ) : null}
        {res.status === 'loading' ? (
          <Skeleton lines={3} />
        ) : res.status === 'error' ? (
          <LoadError error={res.error} onRetry={res.reload} />
        ) : items.length === 0 ? (
          <EmptyState headingLevel={3} title={t('cred.none')} body={t('cred.none_body')} />
        ) : (
          <ul className="adm-list" aria-label={t('cred.title')}>
            {items.map((c) => {
              const moves = CREDENTIAL_TRANSITIONS[c.status];
              const current = c.assignments.find((a) => a.valid_to === null);
              return (
                <li key={c.credential_id}>
                  <div className="adm-list__head">
                    <strong className="adm-mono">
                      <span className="bkl-visually-hidden">{t('stf.term.code')}: </span>
                      {c.value ?? c.value_masked}
                    </strong>
                    <CredentialStateBadge state={c.status} />
                  </div>
                  <dl className="adm-dl">
                    <dt>{t('cred.kind')}</dt>
                    <dd>{t(KIND_KEY[c.kind])}</dd>
                    <dt>{t('cred.since')}</dt>
                    <dd>{f.dateTime(c.status_changed_at)}</dd>
                    {c.status_reason ? (
                      <>
                        <dt>{t('cred.reason')}</dt>
                        <dd>{c.status_reason}</dd>
                      </>
                    ) : null}
                    {current ? (
                      <>
                        <dt>{t('cred.linked_on')}</dt>
                        <dd>{f.date(current.valid_from)}</dd>
                      </>
                    ) : null}
                  </dl>
                  {canManage && moves.length > 0 && current ? (
                    <div className="adm-actions">
                      {moves.includes('active') ? (
                        <Button variant="row" onClick={() => setStateOf({ c, to: 'active' })}>
                          {t('cred.activate')}
                        </Button>
                      ) : null}
                      {moves.includes('suspended') ? (
                        <Button variant="row" onClick={() => setStateOf({ c, to: 'suspended' })}>
                          {t('cred.suspend')}
                        </Button>
                      ) : null}
                      {moves.includes('revoked') ? (
                        <Button variant="row" onClick={() => setReplaceOf(c)}>
                          {t('cred.replace')}
                        </Button>
                      ) : null}
                      {moves.includes('retired') ? (
                        <Button variant="row" onClick={() => setStateOf({ c, to: 'retired' })}>
                          {t('cred.retire')}
                        </Button>
                      ) : null}
                      {moves.includes('revoked') ? (
                        <Button variant="row" onClick={() => setRevokeOf(c)}>
                          {t('cred.revoke')}
                        </Button>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {linkOpen ? (
        <LinkCodeDialog
          studentId={studentId}
          onClose={() => setLinkOpen(false)}
          onDone={(c) => {
            setLinkOpen(false);
            afterChange(t('cred.linked_toast'), c);
          }}
        />
      ) : null}
      {revokeOf ? (
        <RevokeDialog
          credential={revokeOf}
          onClose={() => setRevokeOf(null)}
          onConflict={() => {
            setRevokeOf(null);
            res.reload();
          }}
          onDone={() => {
            setRevokeOf(null);
            afterChange(t('cred.revoked_toast'));
          }}
        />
      ) : null}
      {replaceOf ? (
        <ReplaceDialog
          credential={replaceOf}
          onClose={() => setReplaceOf(null)}
          onConflict={() => {
            setReplaceOf(null);
            res.reload();
          }}
          onDone={(issued) => {
            setReplaceOf(null);
            afterChange(t('cred.replaced_toast'), issued);
          }}
        />
      ) : null}
      {stateOf ? (
        <StateDialog
          credential={stateOf.c}
          to={stateOf.to}
          onClose={() => setStateOf(null)}
          onConflict={() => {
            setStateOf(null);
            res.reload();
          }}
          onDone={() => {
            setStateOf(null);
            afterChange(t('common.saved'));
          }}
        />
      ) : null}
      <Dialog
        open={generated !== null}
        title={t('cred.generated_title')}
        onClose={() => setGenerated(null)}
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() =>
                generated?.value && printValue(generated.value, t('cred.generated_title'))
              }
            >
              {t('cred.print')}
            </Button>
            <Button variant="primary" onClick={() => setGenerated(null)}>
              {t('cred.generated_done')}
            </Button>
          </>
        }
      >
        <div className="adm-stack">
          <p>{t('cred.generated_body')}</p>
          <p className="adm-generated" aria-label={t('cred.generated_value')}>
            {generated?.value}
          </p>
        </div>
      </Dialog>
    </Card>
  );
}

// -------------------------------------------------------------------------------------------------

type NewCodeSource = 'enter' | 'generate';

function NewCodeFields({
  source,
  setSource,
  value,
  mode,
  setValue,
  error,
}: {
  source: NewCodeSource;
  setSource: (s: NewCodeSource) => void;
  value: string;
  mode: CodeInputMode;
  setValue: (v: string, m: CodeInputMode) => void;
  error: string | undefined;
}) {
  const t = useT();
  return (
    <>
      <RadioGroup
        legend={t('cred.source')}
        name="code-source"
        value={source}
        onChange={(v) => setSource(v === 'generate' ? 'generate' : 'enter')}
        options={[
          { value: 'enter', label: t('cred.source_enter') },
          { value: 'generate', label: t('cred.source_generate') },
        ]}
      />
      {source === 'enter' ? (
        <CodeInput value={value} mode={mode} onChange={setValue} error={error} autoFocus />
      ) : (
        <p className="adm-muted">{t('cred.generate_hint')}</p>
      )}
    </>
  );
}

function LinkCodeDialog({
  studentId,
  onClose,
  onDone,
}: {
  studentId: string;
  onClose: () => void;
  onDone: (c: Credential) => void;
}) {
  const t = useT();
  const [kind, setKind] = useState<CredentialKind>('worksheet_code');
  const [source, setSource] = useState<NewCodeSource>('enter');
  const [value, setValue] = useState('');
  const [mode, setMode] = useState<CodeInputMode>('scanned');
  const [activate, setActivate] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [localError, setLocalError] = useState<string | undefined>();

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (busy) return;
    if (source === 'enter' && value.trim().length === 0) {
      setLocalError(t('cred.value_required'));
      return;
    }
    setLocalError(undefined);
    setBusy(true);
    setError(null);
    credentialsApi
      .link(studentId, {
        kind,
        activate,
        ...(source === 'generate' ? { generate: true } : { value, input: mode }),
      })
      .then(onDone)
      .catch((err: unknown) => {
        setError(err);
        setBusy(false);
      });
  };

  return (
    <Dialog
      open
      title={t('cred.link_title')}
      onClose={onClose}
      dismissible={!busy}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={busy}>
            {t('common.cancel')}
          </Button>
          <Button variant="primary" busy={busy} onClick={() => submit()}>
            {source === 'generate' ? t('cred.generate') : t('cred.link_submit')}
          </Button>
        </>
      }
    >
      <form className="adm-stack" onSubmit={submit} noValidate>
        <CodeConflict error={error} />
        {error && !(isProblem(error, 'conflict') && error.code === 'credential_value_in_use') ? (
          <FormError error={error} />
        ) : null}
        <Select
          label={t('cred.kind')}
          value={kind}
          onChange={(e) => setKind(e.currentTarget.value as CredentialKind)}
          options={CREDENTIAL_KINDS.map((k) => ({ value: k, label: t(KIND_KEY[k]) }))}
        />
        <NewCodeFields
          source={source}
          setSource={setSource}
          value={value}
          mode={mode}
          setValue={(v, m) => {
            setValue(v);
            setMode(m);
          }}
          error={localError ?? codeError(t, error)}
        />
        <Checkbox
          label={t('cred.activate_now')}
          hint={t('cred.activate_now_hint')}
          checked={activate}
          onChange={(e) => setActivate(e.currentTarget.checked)}
        />
        <button type="submit" hidden tabIndex={-1} aria-hidden="true" />
      </form>
    </Dialog>
  );
}

function RevokeDialog({
  credential,
  onClose,
  onDone,
  onConflict,
}: {
  credential: Credential;
  onClose: () => void;
  onDone: () => void;
  onConflict: () => void;
}) {
  const t = useT();
  const [reason, setReason] = useState<CredentialRevokeReason | ''>('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [touched, setTouched] = useState(false);
  const [conflict, setConflict] = useState(false);
  const fields = fieldErrorsOf(t, error);

  const submit = () => {
    setTouched(true);
    if (!reason) return;
    setBusy(true);
    setError(null);
    credentialsApi
      .revoke(credential.credential_id, {
        version: credential.version,
        reason,
        ...(note.trim() ? { note: note.trim() } : {}),
      })
      .then(onDone)
      .catch((err: unknown) => {
        setBusy(false);
        if (isVersionConflict(err)) setConflict(true);
        else setError(err);
      });
  };

  return (
    <>
      <Dialog
        open={!conflict}
        role="alertdialog"
        title={t('cred.revoke_title', { code: credential.value_masked })}
        onClose={onClose}
        dismissible={!busy}
        footer={
          <>
            <Button variant="secondary" onClick={onClose} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" busy={busy} onClick={submit}>
              {t('cred.revoke')}
            </Button>
          </>
        }
      >
        <div className="adm-stack">
          <p>{t('cred.revoke_body')}</p>
          <FormError error={error} />
          <Select
            label={t('cred.reason')}
            required
            placeholder
            value={reason}
            error={touched && !reason ? t('cred.reason_required') : fields['reason']}
            onChange={(e) => setReason(e.currentTarget.value as CredentialRevokeReason)}
            options={CREDENTIAL_REVOKE_REASONS.map((r) => ({ value: r, label: t(REVOKE_KEY[r]) }))}
          />
          <TextField
            label={t('cred.note')}
            optional
            maxLength={160}
            value={note}
            error={fields['note']}
            onChange={(e) => setNote(e.currentTarget.value)}
          />
        </div>
      </Dialog>
      <ConflictDialog open={conflict} onReload={onConflict} onClose={() => setConflict(false)} />
    </>
  );
}

function ReplaceDialog({
  credential,
  onClose,
  onDone,
  onConflict,
}: {
  credential: Credential;
  onClose: () => void;
  onDone: (issued: Credential) => void;
  onConflict: () => void;
}) {
  const t = useT();
  const [reason, setReason] = useState<CredentialReplaceReason | ''>('');
  const [source, setSource] = useState<NewCodeSource>('enter');
  const [value, setValue] = useState('');
  const [mode, setMode] = useState<CodeInputMode>('scanned');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [touched, setTouched] = useState(false);
  const [conflict, setConflict] = useState(false);

  const valueMissing = source === 'enter' && value.trim().length === 0;
  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    setTouched(true);
    if (!reason || valueMissing || busy) return;
    setBusy(true);
    setError(null);
    credentialsApi
      .replace(credential.credential_id, {
        version: credential.version,
        reason,
        ...(source === 'generate' ? { generate: true } : { value, input: mode }),
      })
      .then((r) => onDone(r.issued))
      .catch((err: unknown) => {
        setBusy(false);
        if (isVersionConflict(err)) setConflict(true);
        else setError(err);
      });
  };

  return (
    <>
      <Dialog
        open={!conflict}
        title={t('cred.replace_title', { code: credential.value_masked })}
        onClose={onClose}
        dismissible={!busy}
        footer={
          <>
            <Button variant="secondary" onClick={onClose} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" busy={busy} onClick={() => submit()}>
              {t('cred.replace')}
            </Button>
          </>
        }
      >
        <form className="adm-stack" onSubmit={submit} noValidate>
          <p>{t('cred.replace_body')}</p>
          <CodeConflict error={error} />
          {error && !(isProblem(error, 'conflict') && error.code === 'credential_value_in_use') ? (
            <FormError error={error} />
          ) : null}
          <Select
            label={t('cred.reason')}
            required
            placeholder
            value={reason}
            error={touched && !reason ? t('cred.reason_required') : undefined}
            onChange={(e) => setReason(e.currentTarget.value as CredentialReplaceReason)}
            options={CREDENTIAL_REPLACE_REASONS.map((r) => ({ value: r, label: t(REVOKE_KEY[r]) }))}
          />
          <NewCodeFields
            source={source}
            setSource={setSource}
            value={value}
            mode={mode}
            setValue={(v, m) => {
              setValue(v);
              setMode(m);
            }}
            error={touched && valueMissing ? t('cred.value_required') : codeError(t, error)}
          />
          <button type="submit" hidden tabIndex={-1} aria-hidden="true" />
        </form>
      </Dialog>
      <ConflictDialog open={conflict} onReload={onConflict} onClose={() => setConflict(false)} />
    </>
  );
}

const STATE_TITLE: Partial<Record<CredentialState, MessageKey>> = {
  active: 'cred.activate',
  suspended: 'cred.suspend',
  retired: 'cred.retire',
};

function StateDialog({
  credential,
  to,
  onClose,
  onDone,
  onConflict,
}: {
  credential: Credential;
  to: CredentialState;
  onClose: () => void;
  onDone: () => void;
  onConflict: () => void;
}) {
  const t = useT();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [touched, setTouched] = useState(false);
  const [conflict, setConflict] = useState(false);
  const localError = touched ? reasonError(t, reason, 1, 200) : undefined;

  const submit = () => {
    setTouched(true);
    if (
      reasonError(t, reason, 1, 200) ||
      (to !== 'active' && to !== 'suspended' && to !== 'retired')
    )
      return;
    setBusy(true);
    setError(null);
    credentialsApi
      .changeState(credential.credential_id, {
        version: credential.version,
        state: to,
        reason: reason.trim(),
      })
      .then(onDone)
      .catch((err: unknown) => {
        setBusy(false);
        if (isVersionConflict(err)) setConflict(true);
        else setError(err);
      });
  };

  return (
    <>
      <Dialog
        open={!conflict}
        title={`${t(STATE_TITLE[to] ?? 'common.confirm')}: ${credential.value_masked}`}
        onClose={onClose}
        dismissible={!busy}
        footer={
          <>
            <Button variant="secondary" onClick={onClose} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button variant={to === 'active' ? 'primary' : 'danger'} busy={busy} onClick={submit}>
              {t(STATE_TITLE[to] ?? 'common.confirm')}
            </Button>
          </>
        }
      >
        <div className="adm-stack">
          {to === 'suspended' ? <p>{t('cred.suspend_body')}</p> : null}
          {to === 'retired' ? <p>{t('cred.retire_body')}</p> : null}
          <FormError error={error} />
          <TextField
            label={t('adm.reason')}
            required
            maxLength={200}
            value={reason}
            error={localError ?? fieldErrorsOf(t, error)['reason']}
            onChange={(e) => setReason(e.currentTarget.value)}
          />
        </div>
      </Dialog>
      <ConflictDialog open={conflict} onReload={onConflict} onClose={() => setConflict(false)} />
    </>
  );
}
