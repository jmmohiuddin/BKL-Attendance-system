import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import {
  STUDENT_API_STATUSES,
  studentSchema,
  type CredentialLookupResponse,
  type Program,
  type Student,
} from '@bkl/contracts';
import { useCursorPagination } from '../../../shared/api/index.ts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Banner,
  Button,
  Checkbox,
  Dialog,
  LiveRegion,
  PageHeader,
  Pagination,
  Select,
  Table,
  TextField,
  useToast,
  type TableColumn,
} from '../../../shared/ui/index.ts';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { useCenter } from '../../../app/providers/CenterProvider.tsx';
import { FormError, problemText, useResource } from '../admin/common.tsx';
import { AddStudentPanel } from './AddStudentPanel.tsx';
import { credentialsApi, loadPrograms } from './api.ts';
import { CodeInput, type CodeInputMode } from './CodeInput.tsx';
import {
  CredentialStateBadge,
  StudentStatusBadge,
  studentStatusKey,
  useCenterNames,
} from './labels.tsx';

/**
 * Student search (W12; FR-041, UX-013, NFR-005): one box for a name in either script, the BKL
 * number or a worksheet code (a scan into the box works too), status filter, cursor paging, the
 * result count announced to screen readers. Only students of the selected center are listed
 * (FR-070); the server never returns other centers' students.
 */

const SEARCH_DELAY_MS = 300;

export function StudentListPage() {
  const t = useT();
  const navigate = useNavigate();
  const { show } = useToast();
  const { hasPermission } = useAuth();
  const { center, centers } = useCenter();
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [term, setTerm] = useState(q.trim());
  const status = params.get('status') ?? '';
  const includeFormer = params.get('former') === '1';
  const consentMissing = params.get('consent') === '1';
  const [adding, setAdding] = useState(false);
  const [investigating, setInvestigating] = useState(false);
  const programs = useResource<Program[]>(
    hasPermission('students.write') ? 'programs' : null,
    (s) => loadPrograms(s),
  );
  const centerName = useCenterNames();
  const f = useFormat(center?.time_zone);

  // setParams changes identity with every navigation; read the latest through a ref so the
  // debounce below runs only when the typed text changes.
  const urlRef = useRef({ params, setParams });
  urlRef.current = { params, setParams };
  useEffect(() => {
    const id = setTimeout(() => {
      const next = q.trim();
      setTerm(next);
      // Keep the search in the address so back / reload / a shared link restore it (UX-013).
      const { params: current, setParams: set } = urlRef.current;
      if ((current.get('q') ?? '') === next) return;
      const p = new URLSearchParams(current);
      if (next) p.set('q', next);
      else p.delete('q');
      set(p, { replace: true });
    }, SEARCH_DELAY_MS);
    return () => clearTimeout(id);
  }, [q]);

  const setParam = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const list = useCursorPagination(center ? '/students' : null, studentSchema, {
    query: {
      center_id: center?.center_id,
      q: term || undefined,
      status: status || undefined,
      include_former: includeFormer ? 'true' : undefined,
      consent_missing: consentMissing ? 'true' : undefined,
    },
  });

  const columns: TableColumn<Student>[] = [
    {
      key: 'name',
      header: t('stu.field.name'),
      isRowHeader: true,
      cell: (s) => (
        <span className="adm-stack adm-stack--tight">
          <Link to={`/staff/students/${s.student_id}`}>{s.display_name}</Link>
          {s.display_name_alt ? <span className="adm-muted">{s.display_name_alt}</span> : null}
        </span>
      ),
    },
    { key: 'short', header: t('stu.field.short'), cell: (s) => s.short_display_name },
    {
      key: 'number',
      header: t('stu.field.number'),
      cell: (s) => s.student_number ?? t('common.no_data'),
    },
    {
      key: 'status',
      header: t('stu.status'),
      cell: (s) => <StudentStatusBadge status={s.status} />,
    },
    {
      key: 'consent',
      header: t('stu.field.consent'),
      cell: (s) => (s.consent_reference ? t('common.yes') : t('stu.consent_missing')),
    },
    {
      key: 'since',
      header: t('stu.list.since'),
      cell: (s) => (s.home_center_since ? f.date(s.home_center_since) : t('stu.no_center')),
    },
  ];

  const count =
    list.status === 'ready'
      ? list.items.length === 0
        ? t('stu.list.none')
        : t('stu.list.count', { n: f.number(list.items.length) })
      : '';

  return (
    <div className="adm-stack">
      <PageHeader
        title={t('stf.nav.students')}
        description={center ? t('shell.center_scope', { center: center.name }) : undefined}
        actions={
          <div className="adm-actions">
            {hasPermission('credentials.read') && center ? (
              <Button variant="secondary" icon="search" onClick={() => setInvestigating(true)}>
                {t('cred.lookup.action')}
              </Button>
            ) : null}
            {hasPermission('students.write') && center ? (
              <Button variant="primary" icon="students" onClick={() => setAdding(true)}>
                {t('stu.add.action')}
              </Button>
            ) : null}
          </div>
        }
      />

      {!center ? (
        <Banner tone="attention">{t('shell.no_center')}</Banner>
      ) : (
        <>
          <form
            role="search"
            className="adm-row"
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              setTerm(q.trim());
              setParam('q', q.trim() || null);
            }}
          >
            <TextField
              type="search"
              label={t('stu.list.search')}
              hint={t('stu.list.search_hint')}
              value={q}
              maxLength={120}
              autoComplete="off"
              onChange={(e) => setQ(e.currentTarget.value)}
            />
            <Select
              label={t('stu.status')}
              value={status}
              onChange={(e) => setParam('status', e.currentTarget.value || null)}
              options={[
                { value: '', label: t('stu.list.all_statuses') },
                ...STUDENT_API_STATUSES.map((s) => ({ value: s, label: t(studentStatusKey(s)) })),
              ]}
            />
            <Button type="submit" variant="secondary" icon="search">
              {t('common.search')}
            </Button>
          </form>
          <div className="adm-actions">
            <Checkbox
              label={t('stu.list.include_former')}
              checked={includeFormer}
              onChange={(e) => setParam('former', e.currentTarget.checked ? '1' : null)}
            />
            <Checkbox
              label={t('stu.list.consent_missing')}
              checked={consentMissing}
              onChange={(e) => setParam('consent', e.currentTarget.checked ? '1' : null)}
            />
          </div>
          <LiveRegion message={count} />
          <Table
            caption={t('stu.list.caption')}
            columns={columns}
            rows={list.items}
            rowKey={(s) => s.student_id}
            status={list.status}
            errorText={list.error ? problemText(t, list.error) : undefined}
            onRetry={list.reload}
            emptyText={term ? t('stu.list.none_hint') : t('stu.list.empty')}
          />
          <Pagination
            page={list.page}
            hasPrevious={list.hasPrevious}
            hasNext={list.hasNext}
            onPrevious={list.previous}
            onNext={list.next}
            busy={list.status === 'loading'}
          />
        </>
      )}

      {adding && center ? (
        <AddStudentPanel
          centers={centers}
          defaultCenterId={center.center_id}
          programs={programs.data ?? []}
          centerName={centerName}
          onClose={() => setAdding(false)}
          onCreated={(s, linkCode) => {
            setAdding(false);
            show({
              message:
                s.status === 'draft'
                  ? t('stu.add.saved_draft', { name: s.display_name })
                  : t('stu.add.saved', { name: s.display_name }),
            });
            void navigate(`/staff/students/${s.student_id}`, { state: { linkCode } });
          }}
        />
      ) : null}
      {investigating && center ? (
        <InvestigateCodeDialog
          centerId={center.center_id}
          onClose={() => setInvestigating(false)}
        />
      ) : null}
    </div>
  );
}

/** Investigate a worksheet code (UX-023 "investigate unknown code" in 3 steps; FR-066). */
function InvestigateCodeDialog({ centerId, onClose }: { centerId: string; onClose: () => void }) {
  const t = useT();
  const [value, setValue] = useState('');
  const [mode, setMode] = useState<CodeInputMode>('scanned');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [result, setResult] = useState<CredentialLookupResponse | null>(null);

  const submit = (e?: FormEvent) => {
    e?.preventDefault();
    if (!value.trim() || busy) return;
    setBusy(true);
    setError(null);
    credentialsApi
      .lookup({ center_id: centerId, value, input: mode })
      .then((r) => {
        setResult(r);
        setBusy(false);
      })
      .catch((err: unknown) => {
        setError(err);
        setBusy(false);
      });
  };

  return (
    <Dialog
      open
      title={t('cred.lookup.title')}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('common.close')}
          </Button>
          <Button variant="primary" busy={busy} onClick={() => submit()}>
            {t('cred.lookup.submit')}
          </Button>
        </>
      }
    >
      <form className="adm-stack" onSubmit={submit} noValidate>
        <CodeInput
          value={value}
          mode={mode}
          autoFocus
          onChange={(v, m) => {
            setValue(v);
            setMode(m);
            setResult(null);
          }}
        />
        <FormError error={error} />
        <div role="status" aria-live="polite">
          {result ? <LookupResult result={result} onNavigate={onClose} /> : null}
        </div>
        <button type="submit" hidden tabIndex={-1} aria-hidden="true" />
      </form>
    </Dialog>
  );
}

function LookupResult({
  result,
  onNavigate,
}: {
  result: CredentialLookupResponse;
  onNavigate: () => void;
}) {
  const t = useT();
  if (result.result === 'invalid') {
    return (
      <Banner tone="attention" live="off" title={t('cred.lookup.invalid')}>
        {t('cred.lookup.invalid_body')}
      </Banner>
    );
  }
  if (result.result === 'unknown') {
    return (
      <Banner tone="attention" live="off" title={t('cred.lookup.unknown')}>
        {t('cred.lookup.unknown_body')}
      </Banner>
    );
  }
  return (
    <Banner tone="info" live="off" title={t('cred.lookup.found')}>
      <div className="adm-stack adm-stack--tight">
        {result.credential ? (
          <p>
            <span className="adm-mono">{result.credential.value_masked}</span>{' '}
            <CredentialStateBadge state={result.credential.status} />
          </p>
        ) : null}
        {result.student ? (
          <p>
            <Link to={`/staff/students/${result.student.student_id}`} onClick={onNavigate}>
              {result.student.display_name}
            </Link>{' '}
            <StudentStatusBadge status={result.student.status} />
          </p>
        ) : null}
        {result.owner_outside_scope ? <p>{t('cred.lookup.outside_scope')}</p> : null}
      </div>
    </Banner>
  );
}
