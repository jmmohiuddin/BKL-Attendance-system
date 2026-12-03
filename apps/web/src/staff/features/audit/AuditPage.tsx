import { useId, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import {
  ACTOR_TYPES,
  auditDigestSchema,
  auditEntrySchema,
  PERMISSIONS,
  type AuditDigest,
  type AuditEntry,
  type AuditVerification,
} from '@bkl/contracts';
import { addDays } from '@bkl/domain';
import { useAuth, useMe } from '../../../app/providers/AuthProvider.tsx';
import { useCenter, useCenterTimeZone } from '../../../app/providers/CenterProvider.tsx';
import { isProblem, useCursorPagination, type Query } from '../../../shared/api/index.ts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Badge,
  Banner,
  Button,
  Card,
  DateInput,
  EmptyState,
  FieldError,
  PageHeader,
  Pagination,
  Select,
  SidePanel,
  Table,
  Tabs,
  TextField,
  fieldDescribedBy,
  useToast,
  type TableColumn,
} from '../../../shared/ui/index.ts';
import '../corrections/corrections.css';
import {
  correctionProblemText,
  Facts,
  todayIn,
  toInstant,
  useOnline,
} from '../corrections/common.tsx';
import { auditApi, MASK, maskSecrets, parseAnchors, saveBlob } from './api.ts';

/**
 * Audit viewer (WP-D8; FR-102 search with filters, FR-103 tamper evidence, FR-104 scope; DOC-008
 * S-20). Entries are newest first; before/after summaries come masked from the server and are masked
 * again here. Export needs `audit.export` with a verified second factor (the export is audited).
 * Holders of `audit.verify` (all-centers grant) can run the hash-chain verification, with optional
 * off-system digest values, and see the stored daily digests.
 */
const OBJECT_ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACTION_RE = /^[a-z_][a-z0-9_.]{0,59}$/;
const OBJECT_TYPE_RE = /^[a-z_][a-z0-9_]{0,39}$/;
const DEFAULT_DAYS = 7;
/** Common action families offered as suggestions (the field also takes any exact action). */
const ACTION_PREFIXES = [
  'auth.',
  'correction.',
  'session.',
  'scan.',
  'period.',
  'paper_incident.',
  'student.',
  'credential.',
  'device.',
  'user.',
  'settings.',
  'import.',
  'export.',
  'audit.',
  'break_glass.',
  'privacy.',
  'retention.',
];

interface Filters {
  center: string;
  action: string;
  actorType: string;
  objectType: string;
  objectId: string;
  from: string;
  to: string;
}

export function AuditPage() {
  const t = useT();
  const { hasPermission } = useAuth();
  const canRead = hasPermission('audit.read');
  const canVerify = hasPermission('audit.verify');
  const [tab, setTab] = useState('log');

  if (!canRead) {
    // Only break-glass review: that list is under Users.
    return (
      <>
        <PageHeader title={t('stf.nav.audit')} />
        <EmptyState
          icon="audit"
          title={t('aud.no_log_title')}
          body={t('aud.no_log_body')}
          action={<Link to="/staff/users">{t('aud.to_break_glass')}</Link>}
        />
      </>
    );
  }

  const items = [
    { id: 'log', label: t('aud.tab.log'), panel: <LogTab /> },
    ...(canVerify
      ? [
          { id: 'verify', label: t('aud.tab.verify'), panel: <VerifyTab /> },
          { id: 'digests', label: t('aud.tab.digests'), panel: <DigestsTab /> },
        ]
      : []),
  ];
  return (
    <>
      <PageHeader title={t('stf.nav.audit')} description={t('aud.description')} />
      {items.length > 1 ? (
        <Tabs label={t('aud.tabs')} items={items} selectedId={tab} onSelect={setTab} />
      ) : (
        <LogTab />
      )}
    </>
  );
}

function defaultFilters(centerId: string, today: string): Filters {
  return {
    center: centerId,
    action: '',
    actorType: '',
    objectType: '',
    objectId: '',
    from: addDays(today, -(DEFAULT_DAYS - 1)),
    to: today,
  };
}

/** Filters -> API query (from/to are whole days at the selected center). */
export function auditQuery(f: Filters, timeZone: string): Query {
  const from = f.from ? toInstant(f.from, '00:00', timeZone) : null;
  const nextDay = f.to ? toInstant(addDays(f.to, 1), '00:00', timeZone) : null;
  return {
    center_id: f.center || undefined,
    action: f.action.trim() || undefined,
    actor_type: f.actorType || undefined,
    object_type: f.objectType.trim() || undefined,
    object_id: f.objectId.trim().toLowerCase() || undefined,
    from: from ?? undefined,
    // The server range is inclusive (occurred_at <= to): end on the last millisecond of the day so
    // entries in the final second (with sub-second times) are not dropped.
    to: nextDay ? new Date(Date.parse(nextDay) - 1).toISOString() : undefined,
  };
}

function LogTab() {
  const t = useT();
  const me = useMe();
  const { hasPermission } = useAuth();
  const { center, centers } = useCenter();
  const timeZone = useCenterTimeZone();
  const f = useFormat(timeZone);
  const { show } = useToast();
  const online = useOnline();
  const today = todayIn(timeZone);
  // Starts on the selected center; later changes go through the filter form.
  const [initial] = useState(() => defaultFilters(center?.center_id ?? '', today));
  const [draft, setDraft] = useState<Filters>(initial);
  const [applied, setApplied] = useState<Filters>(initial);
  const [errors, setErrors] = useState<Partial<Record<keyof Filters, string>>>({});
  const [open, setOpen] = useState<AuditEntry | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const listId = useId();

  const query = useMemo(() => auditQuery(applied, timeZone), [applied, timeZone]);
  const page = useCursorPagination('/audit-log', auditEntrySchema, { query });

  const canExport = hasPermission('audit.export');
  const mfaOk = !PERMISSIONS['audit.export'].requiresMfa || me.mfa_state === 'verified';
  const centerName = (id: string | null) =>
    id
      ? (centers.find((c) => c.center_id === id)?.name ?? t('aud.other_center'))
      : t('aud.hq_wide');

  const apply = (e: FormEvent) => {
    e.preventDefault();
    const errs: Partial<Record<keyof Filters, string>> = {};
    if (draft.action.trim() && !ACTION_RE.test(draft.action.trim()))
      errs.action = t('aud.err.action');
    if (draft.objectType.trim() && !OBJECT_TYPE_RE.test(draft.objectType.trim())) {
      errs.objectType = t('aud.err.object_type');
    }
    if (draft.objectId.trim() && !OBJECT_ID_RE.test(draft.objectId.trim())) {
      errs.objectId = t('aud.err.object_id');
    }
    if (draft.from && draft.to && draft.from > draft.to) errs.to = t('aud.err.range');
    setErrors(errs);
    if (Object.keys(errs).length === 0) setApplied(draft);
  };

  const exportCsv = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const file = await auditApi.exportCsv(query);
      saveBlob(file.fileName, file.blob);
      show({ message: t('aud.exported', { file: file.fileName }) });
    } catch (e) {
      setExportError(
        isProblem(e, 'mfa-required') ? t('aud.export_mfa') : correctionProblemText(t, e),
      );
    } finally {
      setExporting(false);
    }
  };

  const columns: TableColumn<AuditEntry>[] = [
    {
      key: 'when',
      header: t('aud.col.when'),
      isRowHeader: true,
      cell: (r) => (
        <Button variant="row" onClick={() => setOpen(r)}>
          {f.dateTime(r.occurred_at)}
        </Button>
      ),
    },
    {
      key: 'action',
      header: t('aud.col.action'),
      cell: (r) => <code className="cor-mono">{r.action}</code>,
    },
    {
      key: 'actor',
      header: t('aud.col.actor'),
      cell: (r) => (
        <>
          {r.actor_name ?? t(`aud.actor.${r.actor_type}`)}
          {r.actor_name ? (
            <span className="cor-muted"> ({t(`aud.actor.${r.actor_type}`)})</span>
          ) : null}
        </>
      ),
    },
    {
      key: 'object',
      header: t('aud.col.object'),
      cell: (r) => (
        <>
          <code className="cor-mono">{r.object_type}</code>
          {r.object_ref ? ` ${r.object_ref}` : ''}
        </>
      ),
    },
    { key: 'center', header: t('aud.col.center'), cell: (r) => centerName(r.center_id) },
    { key: 'reason', header: t('aud.col.reason'), cell: (r) => r.reason ?? '' },
  ];

  const set = (p: Partial<Filters>) => setDraft((d) => ({ ...d, ...p }));

  return (
    <div className="cor-stack">
      <form className="cor-stack" noValidate onSubmit={apply} aria-label={t('aud.filters')}>
        <div className="cor-filters">
          <Select
            label={t('aud.filter.center')}
            placeholder={me.all_centers ? t('aud.all_centers') : t('aud.my_centers')}
            value={draft.center}
            options={centers.map((c) => ({ value: c.center_id, label: c.name }))}
            onChange={(e) => set({ center: e.currentTarget.value })}
          />
          <TextField
            label={t('aud.filter.action')}
            hint={t('aud.filter.action_hint')}
            list={listId}
            value={draft.action}
            error={errors.action}
            maxLength={60}
            autoComplete="off"
            onChange={(e) => set({ action: e.currentTarget.value })}
          />
          <datalist id={listId}>
            {ACTION_PREFIXES.map((p) => (
              <option key={p} value={p} />
            ))}
          </datalist>
          <Select
            label={t('aud.filter.actor_type')}
            placeholder={t('hist.filter.any')}
            value={draft.actorType}
            options={ACTOR_TYPES.map((a) => ({ value: a, label: t(`aud.actor.${a}`) }))}
            onChange={(e) => set({ actorType: e.currentTarget.value })}
          />
          <TextField
            label={t('aud.filter.object_type')}
            value={draft.objectType}
            error={errors.objectType}
            maxLength={40}
            autoComplete="off"
            onChange={(e) => set({ objectType: e.currentTarget.value })}
          />
          <TextField
            label={t('aud.filter.object_id')}
            value={draft.objectId}
            error={errors.objectId}
            maxLength={36}
            autoComplete="off"
            spellCheck={false}
            onChange={(e) => set({ objectId: e.currentTarget.value })}
          />
          <DateInput
            label={t('hist.filter.from')}
            value={draft.from}
            max={today}
            onChange={(v) => set({ from: v })}
          />
          <DateInput
            label={t('hist.filter.to')}
            value={draft.to}
            max={today}
            error={errors.to}
            onChange={(v) => set({ to: v })}
          />
        </div>
        <div className="cor-row">
          <Button type="submit" variant="primary">
            {t('hist.filter.apply')}
          </Button>
          <Button
            variant="secondary"
            onClick={() => {
              const d = defaultFilters(center?.center_id ?? '', today);
              setDraft(d);
              setApplied(d);
              setErrors({});
            }}
          >
            {t('hist.filter.reset')}
          </Button>
          {canExport ? (
            <Button
              variant="secondary"
              busy={exporting}
              disabled={!mfaOk || !online}
              onClick={() => void exportCsv()}
            >
              {t('aud.export')}
            </Button>
          ) : null}
        </div>
      </form>
      {canExport && !mfaOk ? (
        <Banner tone="attention" icon="lock" live="off">
          {t('aud.export_mfa')}
        </Banner>
      ) : null}
      {exportError ? (
        <Banner tone="danger" icon="alert-circle" live="alert" title={t('aud.export_failed')}>
          {exportError}
        </Banner>
      ) : null}
      <Table
        caption={t('aud.caption')}
        columns={columns}
        rows={page.items}
        rowKey={(r) => r.audit_id}
        status={page.status}
        errorText={page.error ? correctionProblemText(t, page.error) : undefined}
        onRetry={page.reload}
        emptyText={t('aud.empty')}
      />
      <Pagination
        page={page.page}
        hasPrevious={page.hasPrevious}
        hasNext={page.hasNext}
        onPrevious={page.previous}
        onNext={page.next}
        busy={page.status === 'loading'}
      />
      <SidePanel open={open !== null} title={t('aud.detail_title')} onClose={() => setOpen(null)}>
        {open ? <EntryDetail entry={open} centerName={centerName(open.center_id)} /> : null}
      </SidePanel>
    </div>
  );
}

function EntryDetail({ entry, centerName }: { entry: AuditEntry; centerName: string }) {
  const t = useT();
  const timeZone = useCenterTimeZone();
  const f = useFormat(timeZone);
  return (
    <div className="cor-stack">
      <Facts
        items={[
          [t('aud.col.when'), f.dateTime(entry.occurred_at)],
          [t('aud.col.action'), <code className="cor-mono">{entry.action}</code>],
          [
            t('aud.col.actor'),
            `${entry.actor_name ?? ''}${entry.actor_name ? ' - ' : ''}${t(`aud.actor.${entry.actor_type}`)}`,
          ],
          [
            t('aud.col.object'),
            <>
              <code className="cor-mono">{entry.object_type}</code>
              {entry.object_ref ? ` ${entry.object_ref}` : ''}
              {entry.object_id ? (
                <span className="cor-mono cor-muted"> {entry.object_id}</span>
              ) : null}
            </>,
          ],
          [t('aud.col.center'), centerName],
          [t('aud.col.reason'), entry.reason ?? t('common.no_data')],
          [t('aud.col.device'), entry.ip_or_device ?? t('common.no_data')],
          [t('aud.col.request'), entry.request_id ?? t('common.no_data')],
          [t('aud.col.seq'), f.number(entry.seq)],
          // Migration 0160: each center has its own chain; HQ-wide entries (and older ones) the global chain.
          ...(entry.chain_seq !== undefined
            ? [
                [
                  t('aud.col.chain_position'),
                  entry.chain_center_id
                    ? f.number(entry.chain_seq)
                    : `${f.number(entry.chain_seq)} (${t('aud.hq_wide')})`,
                ] as const,
              ]
            : []),
          [t('aud.col.hash'), <code className="cor-mono">{entry.hash}</code>],
        ]}
      />
      {entry.object_type === 'session' && entry.object_id ? (
        <p>
          <Link to={`/staff/history/sessions/${entry.object_id}`}>{t('aud.open_session')}</Link>
        </p>
      ) : null}
      <JsonBlock title={t('aud.before')} value={entry.before} />
      <JsonBlock title={t('aud.after')} value={entry.after} />
      <p className="cor-muted">{t('aud.masked_note', { mask: MASK })}</p>
    </div>
  );
}

function JsonBlock({ title, value }: { title: string; value: unknown }) {
  const t = useT();
  return (
    <section className="cor-section">
      <h3>{title}</h3>
      {value === null || value === undefined ? (
        <p className="cor-muted">{t('common.no_data')}</p>
      ) : (
        <pre className="cor-json" tabIndex={0}>
          {JSON.stringify(maskSecrets(value), null, 2)}
        </pre>
      )}
    </section>
  );
}

/** FR-103: verify the hash chain, the stored daily digests and off-system anchors. */
function VerifyTab() {
  const t = useT();
  const timeZone = useCenterTimeZone();
  const f = useFormat(timeZone);
  const online = useOnline();
  const id = useId();
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<AuditVerification | null>(null);

  const run = async () => {
    const { anchors, invalidLines } = parseAnchors(text);
    if (invalidLines.length > 0) {
      setError(t('aud.err.anchors', { lines: invalidLines.join(', ') }));
      return;
    }
    if (anchors.length > 400) {
      setError(t('aud.err.anchors_max', { max: 400 }));
      return;
    }
    setError(null);
    setFailure(null);
    setBusy(true);
    try {
      setResult(await auditApi.verify(anchors.length ? { anchors } : {}));
    } catch (e) {
      setFailure(correctionProblemText(t, e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="cor-stack">
      <p>{t('aud.verify_intro')}</p>
      <div className={error ? 'bkl-field is-invalid' : 'bkl-field'}>
        <label className="bkl-field__label" htmlFor={id}>
          {t('aud.anchors')}
          <span className="bkl-field__marker"> {t('common.optional')}</span>
        </label>
        <p className="bkl-field__hint" id={`${id}-hint`}>
          {t('aud.anchors_hint')}
        </p>
        <textarea
          id={id}
          className="bkl-input cor-mono"
          rows={4}
          spellCheck={false}
          value={text}
          aria-invalid={error ? true : undefined}
          aria-describedby={fieldDescribedBy(id, true, error)}
          onChange={(e) => setText(e.currentTarget.value)}
        />
        {error ? <FieldError id={`${id}-error`}>{error}</FieldError> : null}
      </div>
      <div>
        <Button variant="primary" busy={busy} disabled={!online} onClick={() => void run()}>
          {t('aud.verify')}
        </Button>
      </div>
      {failure ? (
        <Banner tone="danger" icon="alert-circle" live="alert">
          {failure}
        </Banner>
      ) : null}
      {result ? (
        <Card title={t('aud.result_title')}>
          <div className="cor-stack">
            {result.ok ? (
              <Banner tone="success" icon="check" live="status" title={t('aud.result_ok')}>
                {t('aud.result_ok_body', { n: result.checked, digests: result.digests_checked })}
              </Banner>
            ) : (
              <Banner tone="danger" icon="alert-circle" live="alert" title={t('aud.result_broken')}>
                {result.broken_at_seq !== null
                  ? t('aud.result_broken_at', { seq: result.broken_at_seq })
                  : t('aud.result_broken_body')}
                {result.problem ? ` (${result.problem})` : ''}
              </Banner>
            )}
            <Facts
              items={[
                [t('aud.result.checked'), f.number(result.checked)],
                [
                  t('aud.result.range'),
                  result.first_seq !== null && result.last_seq !== null
                    ? `${result.first_seq} - ${result.last_seq}`
                    : t('common.no_data'),
                ],
                [
                  t('aud.result.last_hash'),
                  result.last_hash ? (
                    <code className="cor-mono">{result.last_hash}</code>
                  ) : (
                    t('common.no_data')
                  ),
                ],
                [t('aud.result.digests'), f.number(result.digests_checked)],
                [t('aud.result.at'), f.dateTime(result.verified_at)],
              ]}
            />
            {result.digest_mismatches.length > 0 ? (
              <Table
                caption={t('aud.mismatch_caption')}
                columns={[
                  {
                    key: 'source',
                    header: t('aud.mismatch.source'),
                    isRowHeader: true,
                    cell: (m) => t(`aud.mismatch.${m.source}`),
                  },
                  {
                    key: 'date',
                    header: t('hist.col.date'),
                    cell: (m) => m.digest_date ?? t('common.no_data'),
                  },
                  {
                    key: 'seq',
                    header: t('aud.col.seq'),
                    align: 'end',
                    cell: (m) => f.number(m.seq),
                  },
                  {
                    key: 'expected',
                    header: t('aud.mismatch.expected'),
                    cell: (m) => <code className="cor-mono">{m.expected_hash}</code>,
                  },
                  {
                    key: 'actual',
                    header: t('aud.mismatch.actual'),
                    cell: (m) =>
                      m.actual_hash ? (
                        <code className="cor-mono">{m.actual_hash}</code>
                      ) : (
                        t('aud.mismatch.missing')
                      ),
                  },
                ]}
                rows={result.digest_mismatches}
                rowKey={(m) => `${m.source}-${m.seq}-${m.expected_hash}`}
                status="ready"
              />
            ) : null}
          </div>
        </Card>
      ) : null}
    </div>
  );
}

function DigestsTab() {
  const t = useT();
  const timeZone = useCenterTimeZone();
  const f = useFormat(timeZone);
  const page = useCursorPagination('/audit-log/digests', auditDigestSchema, { query: {} });
  const columns: TableColumn<AuditDigest>[] = [
    { key: 'date', header: t('hist.col.date'), isRowHeader: true, cell: (r) => r.digest_date },
    {
      key: 'range',
      header: t('aud.result.range'),
      cell: (r) => `${r.first_seq ?? '-'} - ${r.last_seq}`,
    },
    { key: 'rows', header: t('aud.digest.rows'), align: 'end', cell: (r) => f.number(r.row_count) },
    {
      key: 'verified',
      header: t('aud.digest.verified'),
      cell: (r) =>
        r.verified ? (
          <Badge tone="arrival" icon="check">
            {t('aud.digest.ok')}
          </Badge>
        ) : (
          <Badge tone="danger" icon="alert-circle">
            {r.verify_error
              ? t('aud.digest.failed_with', { error: r.verify_error })
              : t('aud.digest.failed')}
          </Badge>
        ),
    },
    {
      key: 'hash',
      header: t('aud.result.last_hash'),
      cell: (r) => <code className="cor-mono">{r.last_hash}</code>,
    },
    {
      key: 'exported',
      header: t('aud.digest.exported'),
      cell: (r) =>
        r.exported_at
          ? `${f.dateTime(r.exported_at)}${r.export_ref ? ` (${r.export_ref})` : ''}`
          : t('aud.digest.not_exported'),
    },
  ];
  return (
    <div className="cor-stack">
      <p>{t('aud.digests_intro')}</p>
      <Table
        caption={t('aud.digests_caption')}
        columns={columns}
        rows={page.items}
        rowKey={(r) => r.digest_date}
        status={page.status}
        errorText={page.error ? correctionProblemText(t, page.error) : undefined}
        onRetry={page.reload}
        emptyText={t('aud.digests_empty')}
      />
      <Pagination
        page={page.page}
        hasPrevious={page.hasPrevious}
        hasNext={page.hasNext}
        onPrevious={page.previous}
        onNext={page.next}
        busy={page.status === 'loading'}
      />
    </div>
  );
}
