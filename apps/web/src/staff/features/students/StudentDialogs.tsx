import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  MERGE_FIELDS,
  type Center,
  type MergeField,
  type MessageKey,
  type Student,
  type StudentDetail,
  type StudentSettableStatus,
  type StudentSymbol,
} from '@bkl/contracts';
import { AbortedError, isProblem } from '../../../shared/api/index.ts';
import { todayBusinessDate } from '../../../shared/format/index.ts';
import { useT } from '../../../shared/i18n/index.ts';
import {
  Banner,
  Button,
  Checkbox,
  DateInput,
  Dialog,
  RadioGroup,
  Select,
  SidePanel,
  TextField,
} from '../../../shared/ui/index.ts';
import {
  ConflictDialog,
  fieldErrorsOf,
  FormError,
  isVersionConflict,
  ReasonField,
  reasonError,
} from '../admin/common.tsx';
import { studentsApi } from './api.ts';
import { DuplicateWarning, useDuplicateCheck } from './DuplicateWarning.tsx';
import { studentStatusKey, StudentStatusBadge } from './labels.tsx';
import { SymbolPicker, useAllowedSymbols } from './symbols.tsx';

/** Status moves staff may make (FR-059; mirrors the server, which stays authoritative). */
export const STATUS_MOVES: Readonly<Record<string, readonly StudentSettableStatus[]>> = {
  draft: ['active', 'withdrawn'],
  active: ['inactive', 'withdrawn'],
  inactive: ['active', 'withdrawn'],
  withdrawn: ['active'],
  merged: [],
};

interface SaveState {
  busy: boolean;
  error: unknown;
  conflict: boolean;
}

/** Shared save handling: busy flag, error, and the optimistic-lock conflict dialog (FR-053). */
function useSave() {
  const [state, setState] = useState<SaveState>({ busy: false, error: null, conflict: false });
  const run = <T,>(
    call: () => Promise<T>,
    onOk: (v: T) => void,
    onErr?: (e: unknown) => boolean,
  ) => {
    setState({ busy: true, error: null, conflict: false });
    call()
      .then((v) => {
        setState({ busy: false, error: null, conflict: false });
        onOk(v);
      })
      .catch((e: unknown) => {
        if (onErr?.(e)) {
          setState({ busy: false, error: null, conflict: false });
          return;
        }
        setState({
          busy: false,
          error: isVersionConflict(e) ? null : e,
          conflict: isVersionConflict(e),
        });
      });
  };
  const closeConflict = () => setState((s) => ({ ...s, conflict: false }));
  return { ...state, run, closeConflict };
}

// -------------------------------------------------------------------------------------------------
// Edit profile (names, personal symbol, BKL number, consent reference)
// -------------------------------------------------------------------------------------------------

export function EditStudentPanel({
  student,
  centerName,
  onClose,
  onSaved,
  onReload,
}: {
  student: StudentDetail;
  centerName: (id: string) => string;
  onClose: () => void;
  onSaved: (s: StudentDetail) => void;
  onReload: () => void;
}) {
  const t = useT();
  const first = useRef<HTMLInputElement>(null);
  const [name, setName] = useState(student.display_name);
  const [nameAlt, setNameAlt] = useState(student.display_name_alt ?? '');
  const [shortName, setShortName] = useState(student.short_display_name);
  const [number, setNumber] = useState(student.student_number ?? '');
  const [consent, setConsent] = useState(student.consent_reference ?? '');
  const currentSymbol: StudentSymbol | null = student.symbol ?? null;
  const [symbol, setSymbol] = useState<StudentSymbol | null>(currentSymbol);
  const symbols = useAllowedSymbols();
  const [confirmed, setConfirmed] = useState(false);
  const [dupRequired, setDupRequired] = useState(false);
  const save = useSave();
  const server = fieldErrorsOf(t, save.error);

  const renamed =
    name.trim() !== student.display_name ||
    (nameAlt.trim() !== '' && nameAlt.trim() !== (student.display_name_alt ?? ''));
  const candidates = useDuplicateCheck({
    name: renamed ? name : '',
    nameAlt: renamed ? nameAlt : '',
    studentNumber: '',
    centerId: student.home_center_id ?? '',
    excludeStudentId: student.student_id,
  });

  const nameError = name.trim() ? undefined : t('stu.err.name_required');
  const shortError = shortName.trim() ? undefined : t('stu.err.short_required');

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (save.busy || nameError || shortError || (dupRequired && !confirmed)) return;
    const opt = (v: string, old: string | null) =>
      v.trim() === (old ?? '') ? undefined : v.trim() === '' ? null : v.trim();
    const body = {
      version: student.version,
      confirm_not_duplicate: confirmed,
      ...(name.trim() !== student.display_name ? { display_name: name.trim() } : {}),
      ...(shortName.trim() !== student.short_display_name
        ? { short_display_name: shortName.trim() }
        : {}),
      ...(opt(nameAlt, student.display_name_alt) !== undefined
        ? { display_name_alt: opt(nameAlt, student.display_name_alt) }
        : {}),
      ...(opt(number, student.student_number) !== undefined
        ? { student_number: opt(number, student.student_number) }
        : {}),
      ...(opt(consent, student.consent_reference) !== undefined
        ? { consent_reference: opt(consent, student.consent_reference) }
        : {}),
      ...(symbol !== currentSymbol ? { symbol } : {}),
    };
    save.run(
      () => studentsApi.update(student.student_id, body),
      onSaved,
      (err) => {
        if (isProblem(err, 'conflict') && err.code === 'possible_duplicate') {
          setDupRequired(true);
          return true;
        }
        return false;
      },
    );
  };

  return (
    <>
      <SidePanel
        open
        title={t('stu.edit.title')}
        onClose={onClose}
        dismissible={!save.busy}
        initialFocus={first}
        footer={
          <div className="adm-actions adm-actions--end">
            <Button variant="secondary" onClick={onClose} disabled={save.busy}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" busy={save.busy} onClick={() => submit()}>
              {t('common.save')}
            </Button>
          </div>
        }
      >
        <form className="adm-stack" onSubmit={submit} noValidate>
          <FormError error={save.error} />
          <TextField
            ref={first}
            label={t('stu.field.name')}
            required
            maxLength={120}
            value={name}
            error={nameError ?? server['display_name']}
            onChange={(e) => {
              setName(e.currentTarget.value);
              setConfirmed(false);
            }}
          />
          <TextField
            label={t('stu.field.name_alt')}
            optional
            maxLength={120}
            value={nameAlt}
            error={server['display_name_alt']}
            onChange={(e) => setNameAlt(e.currentTarget.value)}
          />
          <DuplicateWarning
            candidates={candidates}
            centerName={centerName}
            confirmed={confirmed}
            onConfirmedChange={setConfirmed}
            required={dupRequired}
          />
          <TextField
            label={t('stu.field.short')}
            hint={t('stu.field.short_hint')}
            required
            maxLength={20}
            value={shortName}
            error={shortError ?? server['short_display_name']}
            onChange={(e) => setShortName(e.currentTarget.value)}
          />
          <SymbolPicker
            name="edit-symbol"
            value={symbol}
            current={currentSymbol}
            allowed={symbols.allowed}
            status={symbols.status}
            error={server['symbol']}
            onChange={setSymbol}
          />
          <TextField
            label={t('stu.field.number')}
            optional
            maxLength={32}
            value={number}
            error={server['student_number']}
            onChange={(e) => setNumber(e.currentTarget.value)}
          />
          <TextField
            label={t('stu.field.consent')}
            hint={t('stu.field.consent_hint')}
            optional
            maxLength={80}
            value={consent}
            error={server['consent_reference']}
            onChange={(e) => setConsent(e.currentTarget.value)}
          />
          <button type="submit" hidden tabIndex={-1} aria-hidden="true" />
        </form>
      </SidePanel>
      <ConflictDialog open={save.conflict} onReload={onReload} onClose={save.closeConflict} />
    </>
  );
}

// -------------------------------------------------------------------------------------------------
// Status change with reason (FR-059)
// -------------------------------------------------------------------------------------------------

export function StatusDialog({
  student,
  onClose,
  onSaved,
  onReload,
}: {
  student: StudentDetail;
  onClose: () => void;
  onSaved: (s: StudentDetail) => void;
  onReload: () => void;
}) {
  const t = useT();
  const moves = STATUS_MOVES[student.status] ?? [];
  const [to, setTo] = useState<StudentSettableStatus | ''>(moves[0] ?? '');
  const [inactiveReason, setInactiveReason] = useState('');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const save = useSave();
  const server = fieldErrorsOf(t, save.error);
  const reasonErr = touched ? reasonError(t, reason, 1, 200) : undefined;
  const inactiveErr =
    touched && to === 'inactive' && !inactiveReason.trim()
      ? t('stu.err.inactive_reason')
      : undefined;

  const submit = () => {
    setTouched(true);
    if (!to || reasonError(t, reason, 1, 200)) return;
    if (to === 'inactive' && !inactiveReason.trim()) return;
    save.run(
      () =>
        studentsApi.update(student.student_id, {
          version: student.version,
          status: to,
          reason: reason.trim(),
          ...(to === 'inactive' ? { inactive_reason: inactiveReason.trim() } : {}),
        }),
      onSaved,
    );
  };

  return (
    <>
      <Dialog
        open={!save.conflict}
        title={t('stu.status_change.title')}
        onClose={onClose}
        dismissible={!save.busy}
        footer={
          <>
            <Button variant="secondary" onClick={onClose} disabled={save.busy}>
              {t('common.cancel')}
            </Button>
            <Button
              variant={to === 'withdrawn' ? 'danger' : 'primary'}
              busy={save.busy}
              onClick={submit}
            >
              {t('stu.status_change.submit')}
            </Button>
          </>
        }
      >
        <div className="adm-stack">
          <p>
            {t('stu.status_change.current')} <StudentStatusBadge status={student.status} />
          </p>
          <FormError error={save.error} />
          <RadioGroup
            legend={t('stu.status_change.new')}
            name="status-to"
            required
            value={to}
            onChange={(v) => setTo(v as StudentSettableStatus)}
            options={moves.map((m) => ({ value: m, label: t(studentStatusKey(m)) }))}
          />
          {to === 'withdrawn' ? (
            <Banner tone="attention" icon="warning">
              {t('stu.status_change.withdraw_note')}
            </Banner>
          ) : null}
          {to === 'active' ? (
            <p className="adm-muted">{t('stu.status_change.active_note')}</p>
          ) : null}
          {to === 'inactive' ? (
            <TextField
              label={t('stu.field.inactive_reason')}
              required
              maxLength={60}
              value={inactiveReason}
              error={inactiveErr ?? server['inactive_reason']}
              onChange={(e) => setInactiveReason(e.currentTarget.value)}
            />
          ) : null}
          <ReasonField
            value={reason}
            onChange={setReason}
            min={1}
            max={200}
            error={reasonErr ?? server['reason']}
          />
        </div>
      </Dialog>
      <ConflictDialog open={save.conflict} onReload={onReload} onClose={save.closeConflict} />
    </>
  );
}

// -------------------------------------------------------------------------------------------------
// Transfer (FR-060, HQ)
// -------------------------------------------------------------------------------------------------

export function TransferDialog({
  student,
  centers,
  timeZone,
  onClose,
  onSaved,
  onReload,
}: {
  student: StudentDetail;
  centers: readonly Center[];
  timeZone: string;
  onClose: () => void;
  onSaved: (s: StudentDetail) => void;
  onReload: () => void;
}) {
  const t = useT();
  const today = todayBusinessDate(new Date(), timeZone);
  const targets = centers.filter(
    (c) => c.center_id !== student.home_center_id && c.status === 'active',
  );
  const [to, setTo] = useState('');
  const [date, setDate] = useState(today);
  const [reason, setReason] = useState('');
  const [move, setMove] = useState(true);
  const [touched, setTouched] = useState(false);
  const save = useSave();
  const server = fieldErrorsOf(t, save.error);

  const submit = () => {
    setTouched(true);
    if (!to || !date || reasonError(t, reason, 1, 80)) return;
    save.run(
      () =>
        studentsApi.transfer(student.student_id, {
          version: student.version,
          to_center_id: to,
          effective_date: date,
          reason: reason.trim(),
          move_enrollments: move,
        }),
      onSaved,
    );
  };

  return (
    <>
      <Dialog
        open={!save.conflict}
        title={t('stu.transfer.title')}
        onClose={onClose}
        dismissible={!save.busy}
        footer={
          <>
            <Button variant="secondary" onClick={onClose} disabled={save.busy}>
              {t('common.cancel')}
            </Button>
            <Button variant="primary" busy={save.busy} onClick={submit}>
              {t('stu.transfer.submit')}
            </Button>
          </>
        }
      >
        <div className="adm-stack">
          <p>{t('stu.transfer.body')}</p>
          <FormError error={save.error} />
          <Select
            label={t('stu.transfer.to')}
            required
            placeholder
            value={to}
            error={touched && !to ? t('stu.transfer.to_required') : server['to_center_id']}
            onChange={(e) => setTo(e.currentTarget.value)}
            options={targets.map((c) => ({
              value: c.center_id,
              label: `${c.name} (${c.center_code})`,
            }))}
          />
          <DateInput
            label={t('stu.transfer.date')}
            required
            value={date}
            max={today}
            error={server['effective_date']}
            onChange={setDate}
          />
          <ReasonField
            value={reason}
            onChange={setReason}
            min={1}
            max={80}
            error={(touched ? reasonError(t, reason, 1, 80) : undefined) ?? server['reason']}
          />
          <Checkbox
            label={t('stu.transfer.move_enrollments')}
            hint={t('stu.transfer.move_enrollments_hint')}
            checked={move}
            onChange={(e) => setMove(e.currentTarget.checked)}
          />
        </div>
      </Dialog>
      <ConflictDialog open={save.conflict} onReload={onReload} onClose={save.closeConflict} />
    </>
  );
}

// -------------------------------------------------------------------------------------------------
// Merge a duplicate into this record (FR-063, HQ)
// -------------------------------------------------------------------------------------------------

const MERGE_FIELD_KEY: Record<MergeField, MessageKey> = {
  display_name: 'stu.field.name',
  display_name_alt: 'stu.field.name_alt',
  short_display_name: 'stu.field.short',
  student_number: 'stu.field.number',
  consent_reference: 'stu.field.consent',
};

export function MergeDialog({
  survivor,
  centerName,
  onClose,
  onMerged,
  onReload,
}: {
  survivor: StudentDetail;
  centerName: (id: string) => string;
  onClose: () => void;
  onMerged: (s: StudentDetail) => void;
  onReload: () => void;
}) {
  const t = useT();
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Student[] | null>(null);
  const [searchError, setSearchError] = useState<unknown>(null);
  const [picked, setPicked] = useState<Student | null>(null);
  const [take, setTake] = useState<MergeField[]>([]);
  const [reason, setReason] = useState('');
  const [step, setStep] = useState<'pick' | 'confirm'>('pick');
  const [touched, setTouched] = useState(false);
  const save = useSave();

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) {
      setResults(null);
      return undefined;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      studentsApi
        .search({ q: term }, controller.signal)
        .then((r) => {
          setSearchError(null);
          setResults(
            r.items.filter((s) => s.student_id !== survivor.student_id && s.status !== 'merged'),
          );
        })
        .catch((e: unknown) => {
          if (!(e instanceof AbortedError)) setSearchError(e);
        });
    }, 300);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q, survivor.student_id]);

  const valueOf = (s: Student | StudentDetail, f: MergeField) => s[f] ?? t('common.no_data');

  const submit = () => {
    if (!picked) return;
    setTouched(true);
    if (reasonError(t, reason, 1, 200)) return;
    save.run(
      () =>
        studentsApi.merge(survivor.student_id, {
          merged_student_id: picked.student_id,
          survivor_version: survivor.version,
          merged_version: picked.version,
          take_from_merged: take,
          reason: reason.trim(),
        }),
      (r) => onMerged(r.survivor),
    );
  };

  return (
    <>
      <Dialog
        open={!save.conflict}
        size="lg"
        role={step === 'confirm' ? 'alertdialog' : 'dialog'}
        title={step === 'pick' ? t('stu.merge.title') : t('stu.merge.confirm_title')}
        onClose={onClose}
        dismissible={!save.busy}
        footer={
          step === 'pick' ? (
            <>
              <Button variant="secondary" onClick={onClose}>
                {t('common.cancel')}
              </Button>
              <Button
                variant="primary"
                disabled={!picked}
                onClick={() => {
                  setTouched(true);
                  if (picked && !reasonError(t, reason, 1, 200)) setStep('confirm');
                }}
              >
                {t('common.continue')}
              </Button>
            </>
          ) : (
            <>
              <Button variant="secondary" onClick={() => setStep('pick')} disabled={save.busy}>
                {t('common.back')}
              </Button>
              <Button variant="danger" busy={save.busy} onClick={submit}>
                {t('stu.merge.submit')}
              </Button>
            </>
          )
        }
      >
        {step === 'pick' ? (
          <div className="adm-stack">
            <p>{t('stu.merge.body', { name: survivor.display_name })}</p>
            <TextField
              type="search"
              label={t('stu.merge.search')}
              hint={t('stu.merge.search_hint')}
              value={q}
              onChange={(e) => setQ(e.currentTarget.value)}
            />
            <FormError error={searchError} />
            {results && results.length === 0 ? <p role="status">{t('stu.list.none')}</p> : null}
            {results && results.length > 0 ? (
              <RadioGroup
                legend={t('stu.merge.pick')}
                name="merge-pick"
                value={picked?.student_id ?? null}
                onChange={(id) => setPicked(results.find((s) => s.student_id === id) ?? null)}
                options={results.map((s) => ({
                  value: s.student_id,
                  label: `${s.display_name}${s.display_name_alt ? ` (${s.display_name_alt})` : ''} - ${t(
                    studentStatusKey(s.status),
                  )}${s.home_center_id ? ` - ${centerName(s.home_center_id)}` : ''}`,
                }))}
              />
            ) : null}
            {picked ? (
              <fieldset className="adm-fieldset">
                <legend>{t('stu.merge.take')}</legend>
                <p className="adm-muted">{t('stu.merge.take_hint')}</p>
                <div className="adm-stack adm-stack--tight">
                  {MERGE_FIELDS.map((field) => (
                    <Checkbox
                      key={field}
                      label={`${t(MERGE_FIELD_KEY[field])}: ${valueOf(picked, field)} (${t(
                        'stu.merge.instead_of',
                        { value: valueOf(survivor, field) },
                      )})`}
                      checked={take.includes(field)}
                      onChange={(e) => {
                        const on = e.currentTarget.checked;
                        setTake((prev) =>
                          on ? [...prev, field] : prev.filter((x) => x !== field),
                        );
                      }}
                    />
                  ))}
                </div>
              </fieldset>
            ) : null}
            <ReasonField
              value={reason}
              onChange={setReason}
              min={1}
              max={200}
              error={touched ? reasonError(t, reason, 1, 200) : undefined}
            />
          </div>
        ) : (
          <div className="adm-stack">
            <p>
              {t('stu.merge.confirm_body', {
                merged: picked?.display_name ?? '',
                survivor: survivor.display_name,
              })}
            </p>
            <ul>
              <li>{t('stu.merge.keeps_history')}</li>
              <li>{t('stu.merge.moves_codes')}</li>
              <li>{t('stu.merge.not_automatic')}</li>
            </ul>
            <FormError error={save.error} />
          </div>
        )}
      </Dialog>
      <ConflictDialog open={save.conflict} onReload={onReload} onClose={save.closeConflict} />
    </>
  );
}
