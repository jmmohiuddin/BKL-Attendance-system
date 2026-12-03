import { useRef, useState, type FormEvent } from 'react';
import type { CreateStudentBody, Program, StudentDetail, StudentSymbol } from '@bkl/contracts';
import { isProblem } from '../../../shared/api/index.ts';
import { todayBusinessDate } from '../../../shared/format/index.ts';
import { useT } from '../../../shared/i18n/index.ts';
import {
  Button,
  Checkbox,
  DateInput,
  RadioGroup,
  Select,
  SidePanel,
  TextField,
} from '../../../shared/ui/index.ts';
import type { MeCenter } from '../../../app/providers/CenterProvider.tsx';
import { fieldErrorsOf, FormError } from '../admin/common.tsx';
import { studentsApi } from './api.ts';
import { DuplicateWarning, useDuplicateCheck } from './DuplicateWarning.tsx';
import { SymbolPicker, useAllowedSymbols } from './symbols.tsx';

/**
 * Add a student with the minimum data set (W17; FR-057, FR-058, FR-062, VR-06): side panel over the
 * list, duplicate hint while typing, save as draft, save, or save and link a code (UX-023 "add
 * student < 2 min"). No other personal fields exist (DATA-003). The optional personal symbol (FR-034)
 * is chosen from HQ's allowed set.
 */

type Intent = 'save' | 'save_link' | 'draft';

interface ProgramChoice {
  checked: boolean;
  start: string;
}

export function AddStudentPanel({
  centers,
  defaultCenterId,
  programs,
  centerName,
  onClose,
  onCreated,
}: {
  centers: readonly MeCenter[];
  defaultCenterId: string;
  programs: readonly Program[];
  centerName: (id: string) => string;
  onClose: () => void;
  onCreated: (student: StudentDetail, linkCode: boolean) => void;
}) {
  const t = useT();
  const nameRef = useRef<HTMLInputElement>(null);
  const [centerId, setCenterId] = useState(defaultCenterId);
  const tz = centers.find((c) => c.center_id === centerId)?.time_zone ?? 'Asia/Dhaka';
  const today = todayBusinessDate(new Date(), tz);
  const [name, setName] = useState('');
  const [nameAlt, setNameAlt] = useState('');
  const [shortName, setShortName] = useState('');
  const [number, setNumber] = useState('');
  const [consent, setConsent] = useState('');
  const [symbol, setSymbol] = useState<StudentSymbol | null>(null);
  const symbols = useAllowedSymbols();
  const [status, setStatus] = useState<'active' | 'inactive'>('active');
  const [inactiveReason, setInactiveReason] = useState('');
  const [chosen, setChosen] = useState<Record<string, ProgramChoice>>({});
  const [confirmed, setConfirmed] = useState(false);
  const [dupRequired, setDupRequired] = useState(false);
  const [busy, setBusy] = useState<Intent | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [touched, setTouched] = useState(false);

  const candidates = useDuplicateCheck({ name, nameAlt, studentNumber: number, centerId });
  // FR-058: a "different student" confirmation covers the candidates it was given for. When the
  // second name, number or center brings up other possible duplicates, it must be given again.
  const candidateIds = candidates.map((c) => c.student_id).join(',');
  const [confirmedFor, setConfirmedFor] = useState(candidateIds);
  if (confirmedFor !== candidateIds) {
    setConfirmedFor(candidateIds);
    if (candidateIds !== '') setConfirmed(false);
  }
  const server = fieldErrorsOf(t, error);

  const picked = programs.filter((p) => chosen[p.program_id]?.checked);
  const local = {
    display_name: name.trim() ? undefined : t('stu.err.name_required'),
    short_display_name: shortName.trim() ? undefined : t('stu.err.short_required'),
  };
  const completeLocal = {
    programs: picked.length > 0 ? undefined : t('stu.err.program_required'),
    inactive_reason:
      status === 'inactive' && !inactiveReason.trim() ? t('stu.err.inactive_reason') : undefined,
  };

  const submit = (intent: Intent, e?: FormEvent) => {
    e?.preventDefault();
    if (busy) return;
    setTouched(true);
    const blocking =
      local.display_name ||
      local.short_display_name ||
      (intent !== 'draft' && (completeLocal.programs || completeLocal.inactive_reason));
    if (blocking) {
      nameRef.current?.focus();
      return;
    }
    if (dupRequired && !confirmed) return;
    const body: Partial<CreateStudentBody> = {
      display_name: name.trim(),
      short_display_name: shortName.trim(),
      center_id: centerId,
      programs: picked.map((p) => ({
        program_id: p.program_id,
        start_date: chosen[p.program_id]?.start || today,
      })),
      draft: intent === 'draft',
      status,
      confirm_not_duplicate: confirmed,
      ...(nameAlt.trim() ? { display_name_alt: nameAlt.trim() } : {}),
      ...(number.trim() ? { student_number: number.trim() } : {}),
      ...(consent.trim() ? { consent_reference: consent.trim() } : {}),
      ...(symbol ? { symbol } : {}),
      ...(status === 'inactive' && inactiveReason.trim()
        ? { inactive_reason: inactiveReason.trim() }
        : {}),
    };
    setBusy(intent);
    setError(null);
    studentsApi
      .create(body)
      .then((s) => onCreated(s, intent === 'save_link'))
      .catch((err: unknown) => {
        setBusy(null);
        if (isProblem(err, 'conflict') && err.code === 'possible_duplicate') {
          setDupRequired(true);
          return;
        }
        setError(err);
      });
  };

  const err = (k: keyof typeof local) => (touched ? local[k] : undefined) ?? server[k];
  const errComplete = (k: keyof typeof completeLocal) =>
    (touched ? completeLocal[k] : undefined) ?? server[k];

  return (
    <SidePanel
      open
      title={t('stu.add.title')}
      onClose={onClose}
      dismissible={busy === null}
      initialFocus={nameRef}
      footer={
        <div className="adm-actions adm-actions--end">
          <Button variant="secondary" onClick={() => submit('draft')} busy={busy === 'draft'}>
            {t('stu.add.save_draft')}
          </Button>
          <Button
            variant="secondary"
            onClick={() => submit('save_link')}
            busy={busy === 'save_link'}
          >
            {t('stu.add.save_link')}
          </Button>
          <Button variant="primary" onClick={() => submit('save')} busy={busy === 'save'}>
            {t('stu.add.save')}
          </Button>
        </div>
      }
    >
      <form className="adm-stack" onSubmit={(e) => submit('save', e)} noValidate>
        <p className="adm-muted">{t('stu.add.intro')}</p>
        <FormError error={error} />
        <TextField
          ref={nameRef}
          label={t('stu.field.name')}
          hint={t('stu.field.name_hint')}
          required
          maxLength={120}
          autoComplete="off"
          value={name}
          error={err('display_name')}
          onChange={(e) => {
            setName(e.currentTarget.value);
            setConfirmed(false);
          }}
        />
        <TextField
          label={t('stu.field.name_alt')}
          hint={t('stu.field.name_alt_hint')}
          optional
          maxLength={120}
          autoComplete="off"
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
          autoComplete="off"
          value={shortName}
          error={err('short_display_name')}
          onChange={(e) => setShortName(e.currentTarget.value)}
        />
        <SymbolPicker
          name="add-symbol"
          value={symbol}
          allowed={symbols.allowed}
          status={symbols.status}
          error={server['symbol']}
          onChange={setSymbol}
        />
        <Select
          label={t('stu.field.center')}
          required
          value={centerId}
          error={server['center_id']}
          onChange={(e) => setCenterId(e.currentTarget.value)}
          options={centers.map((c) => ({
            value: c.center_id,
            label: `${c.name} (${c.center_code})`,
          }))}
        />
        <fieldset
          className="adm-fieldset"
          aria-describedby={errComplete('programs') ? 'add-programs-error' : undefined}
        >
          <legend>
            {t('stu.field.programs')} <span className="adm-muted">{t('common.required')}</span>
          </legend>
          <div className="adm-stack">
            {programs.map((p) => {
              const c = chosen[p.program_id] ?? { checked: false, start: today };
              return (
                <div key={p.program_id} className="adm-row">
                  <Checkbox
                    label={p.name}
                    checked={c.checked}
                    onChange={(e) => {
                      const checked = e.currentTarget.checked;
                      setChosen((prev) => ({ ...prev, [p.program_id]: { ...c, checked } }));
                    }}
                  />
                  {c.checked ? (
                    <DateInput
                      label={t('stu.field.program_start', { program: p.name })}
                      value={c.start}
                      max={today}
                      onChange={(start) =>
                        setChosen((prev) => ({ ...prev, [p.program_id]: { ...c, start } }))
                      }
                    />
                  ) : null}
                </div>
              );
            })}
            {errComplete('programs') ? (
              <p className="bkl-field__error" id="add-programs-error">
                {errComplete('programs')}
              </p>
            ) : null}
          </div>
        </fieldset>
        <RadioGroup
          legend={t('stu.status')}
          name="add-status"
          inline
          value={status}
          onChange={(v) => setStatus(v === 'inactive' ? 'inactive' : 'active')}
          options={[
            { value: 'active', label: t('stu.status.active') },
            { value: 'inactive', label: t('stu.status.inactive') },
          ]}
        />
        {status === 'inactive' ? (
          <TextField
            label={t('stu.field.inactive_reason')}
            required
            maxLength={60}
            value={inactiveReason}
            error={errComplete('inactive_reason')}
            onChange={(e) => setInactiveReason(e.currentTarget.value)}
          />
        ) : null}
        <TextField
          label={t('stu.field.number')}
          hint={t('stu.field.number_hint')}
          optional
          maxLength={32}
          autoComplete="off"
          value={number}
          error={server['student_number']}
          onChange={(e) => setNumber(e.currentTarget.value)}
        />
        <TextField
          label={t('stu.field.consent')}
          hint={t('stu.field.consent_hint')}
          optional
          maxLength={80}
          autoComplete="off"
          value={consent}
          error={server['consent_reference']}
          onChange={(e) => setConsent(e.currentTarget.value)}
        />
        <p className="adm-muted">{t('stu.add.draft_note')}</p>
        <button type="submit" hidden tabIndex={-1} aria-hidden="true" />
      </form>
    </SidePanel>
  );
}
