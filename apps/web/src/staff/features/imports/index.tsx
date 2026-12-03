import { useState } from 'react';
import { Link, Route, Routes, useParams } from 'react-router';
import {
  importBatchSummarySchema,
  type ImportBatch,
  type ImportBatchSummary,
} from '@bkl/contracts';
import { isProblem, useCursorPagination } from '../../../shared/api/index.ts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import {
  Banner,
  Button,
  Card,
  Dialog,
  EmptyState,
  PageHeader,
  Pagination,
  Skeleton,
  Table,
  useToast,
  type TableColumn,
} from '../../../shared/ui/index.ts';
import { NotFoundPage } from '../../../app/pages/SystemPages.tsx';
import {
  ConflictDialog,
  FormError,
  isVersionConflict,
  LoadError,
  problemText,
  ReasonField,
  reasonError,
  useResource,
} from '../admin/common.tsx';
import { BatchCounts, BatchFacts, BatchStatusBadge, RowReport } from './BatchReport.tsx';
import { fileToBase64, importsApi, type FileProblem } from './importFile.ts';
import { FilePicker, FileProblemBanner, ImportWizard } from './ImportWizard.tsx';

/**
 * Student import (WP-D6; W18, FR-092..FR-095, DOC-046), mounted at /staff/imports/* for holders of
 * students.import (HQ administrators; Center Leads only if BKL allows, FR-095):
 *   /staff/imports        new import (five steps) and earlier batches
 *   /staff/imports/:id    one batch: row report, commit a dry run, reverse a committed batch
 */
export default function ImportsPage() {
  return (
    <Routes>
      <Route index element={<ImportsHome />} />
      <Route path=":id" element={<BatchPage />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}

function ImportsHome() {
  const t = useT();
  const f = useFormat();
  const list = useCursorPagination('/imports', importBatchSummarySchema, { limit: 20 });

  const columns: TableColumn<ImportBatchSummary>[] = [
    {
      key: 'file',
      header: t('imp.file'),
      isRowHeader: true,
      cell: (b) => <Link to={`/staff/imports/${b.batch_id}`}>{b.file_name}</Link>,
    },
    { key: 'created', header: t('imp.created'), cell: (b) => f.dateTime(b.created_at) },
    { key: 'status', header: t('stu.status'), cell: (b) => <BatchStatusBadge status={b.status} /> },
    {
      key: 'rows',
      header: t('imp.count.total'),
      align: 'end',
      cell: (b) => f.number(b.rows_total),
    },
    { key: 'ok', header: t('imp.count.ok'), align: 'end', cell: (b) => f.number(b.rows_ok) },
    {
      key: 'errors',
      header: t('imp.count.error'),
      align: 'end',
      cell: (b) => f.number(b.rows_error),
    },
  ];

  return (
    <div className="adm-stack">
      <PageHeader title={t('stf.nav.imports')} description={t('imp.intro')} />
      <ImportWizard onBatchChanged={list.reload} />
      <Card title={t('imp.batches')}>
        <Table
          caption={t('imp.batches')}
          columns={columns}
          rows={list.items}
          rowKey={(b) => b.batch_id}
          status={list.status}
          errorText={list.error ? problemText(t, list.error) : undefined}
          onRetry={list.reload}
          emptyText={t('imp.no_batches')}
        />
        <Pagination
          page={list.page}
          hasPrevious={list.hasPrevious}
          hasNext={list.hasNext}
          onPrevious={list.previous}
          onNext={list.next}
          busy={list.status === 'loading'}
        />
      </Card>
    </div>
  );
}

function BatchPage() {
  const { id = '' } = useParams();
  const t = useT();
  const res = useResource(id, (signal) => importsApi.get(id, signal));
  const batch = res.data;

  if (!batch) {
    return (
      <div className="adm-stack">
        <p>
          <Link to="/staff/imports">{t('imp.back')}</Link>
        </p>
        <PageHeader title={t('imp.batch_title')} />
        {res.status === 'error' ? (
          isProblem(res.error, 'not-found') ? (
            <EmptyState title={t('imp.batch_not_found')} />
          ) : (
            <LoadError error={res.error} onRetry={res.reload} />
          )
        ) : (
          <Skeleton lines={5} />
        )}
      </div>
    );
  }

  return (
    <div className="adm-stack">
      <p>
        <Link to="/staff/imports">{t('imp.back')}</Link>
      </p>
      <PageHeader title={t('imp.batch_title')} description={batch.file_name} />
      <BatchCounts batch={batch} />
      <Card title={t('imp.batch_facts')}>
        <BatchFacts batch={batch} />
      </Card>
      {batch.status === 'dry_run' ? (
        <CommitAgain batch={batch} onDone={res.setData} onReload={res.reload} />
      ) : null}
      {batch.status === 'committed' && batch.reversible ? (
        <Reverse batch={batch} onDone={res.setData} onReload={res.reload} />
      ) : null}
      {batch.status === 'reversed' ? (
        <Banner tone="neutral">{t('imp.reversed_note')}</Banner>
      ) : null}
      <RowReport batch={batch} />
    </div>
  );
}

/** Commit a dry run later: the file is not stored, so the same file is chosen again (hash check). */
function CommitAgain({
  batch,
  onDone,
  onReload,
}: {
  batch: ImportBatch;
  onDone: (b: ImportBatch) => void;
  onReload: () => void;
}) {
  const t = useT();
  const { show } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<FileProblem | null>(null);
  const [confirmRows, setConfirmRows] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [conflict, setConflict] = useState(false);
  const importable = batch.rows_ok + confirmRows.size;

  const commit = () => {
    if (!file || problem || busy) return;
    setBusy(true);
    setError(null);
    fileToBase64(file)
      .then((b64) =>
        importsApi.commit(batch.batch_id, {
          version: batch.version,
          content_base64: b64,
          confirm_rows: [...confirmRows].sort((a, b) => a - b),
        }),
      )
      .then((b) => {
        onDone(b);
        show({ message: t('imp.done_toast') });
      })
      .catch((e: unknown) => {
        if (isVersionConflict(e)) setConflict(true);
        else setError(e);
      })
      .finally(() => setBusy(false));
  };

  return (
    <Card title={t('imp.commit_later_title')}>
      <div className="adm-stack">
        <p>{t('imp.commit_later_body')}</p>
        <FilePicker
          label={t('imp.same_file')}
          onFile={(fl, p) => {
            setFile(fl);
            setProblem(p);
          }}
        />
        {error ? <FileProblemBanner error={error} /> : null}
        <RowReport batch={batch} confirmRows={confirmRows} onConfirmRowsChange={setConfirmRows} />
        <div>
          <Button
            variant="primary"
            busy={busy}
            disabled={!file || !!problem || importable === 0}
            onClick={commit}
          >
            {t('imp.commit', { n: importable })}
          </Button>
        </div>
      </div>
      <ConflictDialog
        open={conflict}
        onClose={() => setConflict(false)}
        onReload={() => {
          setConflict(false);
          onReload();
        }}
      />
    </Card>
  );
}

/** Reverse a committed batch as a whole (FR-094, DATA-015). */
function Reverse({
  batch,
  onDone,
  onReload,
}: {
  batch: ImportBatch;
  onDone: (b: ImportBatch) => void;
  onReload: () => void;
}) {
  const t = useT();
  const { show } = useToast();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [conflict, setConflict] = useState(false);

  const submit = () => {
    setTouched(true);
    if (reasonError(t, reason, 1, 200) || busy) return;
    setBusy(true);
    setError(null);
    importsApi
      .reverse(batch.batch_id, { version: batch.version, reason: reason.trim() })
      .then((b) => {
        setOpen(false);
        onDone(b);
        show({ message: t('imp.reversed_toast') });
      })
      .catch((e: unknown) => {
        if (isVersionConflict(e)) {
          setOpen(false);
          setConflict(true);
        } else setError(e);
      })
      .finally(() => setBusy(false));
  };

  return (
    <Card title={t('imp.reverse_title')}>
      <div className="adm-stack">
        <p>{t('imp.reverse_body')}</p>
        <div>
          <Button variant="danger" onClick={() => setOpen(true)}>
            {t('imp.reverse')}
          </Button>
        </div>
      </div>
      <Dialog
        open={open}
        role="alertdialog"
        title={t('imp.reverse_confirm_title')}
        onClose={() => setOpen(false)}
        dismissible={!busy}
        footer={
          <>
            <Button variant="secondary" onClick={() => setOpen(false)} disabled={busy}>
              {t('common.cancel')}
            </Button>
            <Button variant="danger" busy={busy} onClick={submit}>
              {t('imp.reverse')}
            </Button>
          </>
        }
      >
        <div className="adm-stack">
          <p>{t('imp.reverse_confirm_body')}</p>
          <FormError error={error} />
          <ReasonField
            value={reason}
            onChange={setReason}
            min={1}
            max={200}
            error={touched ? reasonError(t, reason, 1, 200) : undefined}
          />
        </div>
      </Dialog>
      <ConflictDialog
        open={conflict}
        onClose={() => setConflict(false)}
        onReload={() => {
          setConflict(false);
          onReload();
        }}
      />
    </Card>
  );
}
