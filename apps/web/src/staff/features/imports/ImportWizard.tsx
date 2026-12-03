import { useId, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router';
import {
  IMPORT_MAX_FILE_BYTES,
  IMPORT_MAX_ROWS,
  IMPORT_TEMPLATE_COLUMNS,
  type ImportBatch,
  type ImportDryRunResponse,
  type MessageKey,
} from '@bkl/contracts';
import { isProblem, ProblemError } from '../../../shared/api/index.ts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import { Banner, Button, Card, ConfirmDialog, useToast } from '../../../shared/ui/index.ts';
import {
  ConflictDialog,
  downloadText,
  fieldErrorText,
  FormError,
  problemText,
} from '../admin/common.tsx';
import { BatchCounts, BatchFacts, PreviewTable, RowReport } from './BatchReport.tsx';
import {
  checkFile,
  fileToBase64,
  importsApi,
  templateCsv,
  type FileProblem,
} from './importFile.ts';

/**
 * Five-step import (W18; FR-092..FR-095, DOC-046): 1 template, 2 file, 3 dry run (row errors,
 * duplicates, counts, preview), 4 import valid rows, 5 result (reversible as a whole). The current
 * step is announced (aria-current="step" plus a polite status line).
 */

const STEPS: readonly MessageKey[] = [
  'imp.step.template',
  'imp.step.file',
  'imp.step.check',
  'imp.step.import',
  'imp.step.done',
];

const FILE_PROBLEM_KEY: Record<FileProblem, MessageKey> = {
  type: 'imp.file_type',
  size: 'imp.file_size',
  empty: 'imp.file_empty',
};

export function Stepper({ current }: { current: number }) {
  const t = useT();
  return (
    <>
      <ol className="adm-stepper" aria-label={t('imp.steps')}>
        {STEPS.map((key, i) => (
          <li
            key={key}
            aria-current={i === current ? 'step' : undefined}
            className={i < current ? 'is-done' : undefined}
          >
            {t(key)}
          </li>
        ))}
      </ol>
      <p className="bkl-visually-hidden" role="status">
        {t('imp.step_status', { step: current + 1, total: STEPS.length, name: t(STEPS[current]!) })}
      </p>
    </>
  );
}

/** File-level problems (template, encoding) with their fix instructions (W18 error states). */
export function FileProblemBanner({ error }: { error: unknown }) {
  const t = useT();
  if (!(error instanceof ProblemError)) return <FormError error={error} />;
  const columnErrors = error.fieldErrors.filter((fe) => fe.path === 'columns');
  return (
    <Banner tone="danger" icon="alert-circle" live="alert" title={t('imp.file_rejected')}>
      <div className="adm-stack adm-stack--tight">
        <p>{problemText(t, error)}</p>
        {columnErrors.length > 0 ? (
          <ul>
            {columnErrors.map((fe, i) => (
              <li key={i}>{fieldErrorText(t, fe)}</li>
            ))}
          </ul>
        ) : null}
        {error.requestId ? (
          <p className="adm-muted">{t('err.request_id', { id: error.requestId })}</p>
        ) : null}
      </div>
    </Banner>
  );
}

export function FilePicker({
  label,
  onFile,
  disabled,
}: {
  label: string;
  onFile: (file: File | null, problem: FileProblem | null) => void;
  disabled?: boolean;
}) {
  const t = useT();
  const f = useFormat();
  const id = useId();
  return (
    <div className="adm-file bkl-field">
      <label className="bkl-field__label" htmlFor={id}>
        {label}
      </label>
      <p className="bkl-field__hint" id={`${id}-hint`}>
        {t('imp.file_hint', {
          mb: f.number(IMPORT_MAX_FILE_BYTES / 1024 / 1024),
          rows: f.number(IMPORT_MAX_ROWS),
        })}
      </p>
      <input
        id={id}
        type="file"
        accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        aria-describedby={`${id}-hint`}
        disabled={disabled}
        onChange={(e) => {
          const file = e.currentTarget.files?.[0] ?? null;
          onFile(file, file ? checkFile(file) : null);
        }}
      />
    </div>
  );
}

export function ImportWizard({ onBatchChanged }: { onBatchChanged: () => void }) {
  const t = useT();
  const { show } = useToast();
  const [file, setFile] = useState<File | null>(null);
  const [fileProblem, setFileProblem] = useState<FileProblem | null>(null);
  const [content, setContent] = useState<string | null>(null);
  const [dryRun, setDryRun] = useState<ImportDryRunResponse | null>(null);
  const [result, setResult] = useState<ImportBatch | null>(null);
  const [confirmRows, setConfirmRows] = useState<Set<number>>(new Set());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [confirming, setConfirming] = useState(false);
  const [conflict, setConflict] = useState(false);
  const [pickerKey, setPickerKey] = useState(0);
  const topRef = useRef<HTMLDivElement>(null);

  const shownStep = result ? 4 : confirming ? 3 : dryRun ? 2 : file ? 1 : 0;

  const reset = () => {
    setFile(null);
    setFileProblem(null);
    setContent(null);
    setDryRun(null);
    setResult(null);
    setConfirmRows(new Set());
    setError(null);
    setPickerKey((k) => k + 1);
    topRef.current?.focus();
  };

  const runDryRun = () => {
    if (!file || fileProblem || busy) return;
    setBusy(true);
    setError(null);
    fileToBase64(file)
      .then(async (b64) => {
        const r = await importsApi.dryRun(file.name, b64);
        setContent(b64);
        setDryRun(r);
        setConfirmRows(new Set());
        onBatchChanged();
      })
      .catch((e: unknown) => setError(e))
      .finally(() => setBusy(false));
  };

  const commit = async () => {
    if (!dryRun || !content) return;
    setError(null);
    try {
      const r = await importsApi.commit(dryRun.batch_id, {
        version: dryRun.version,
        content_base64: content,
        confirm_rows: [...confirmRows].sort((a, b) => a - b),
      });
      setConfirming(false);
      setResult(r);
      onBatchChanged();
      show({ message: t('imp.done_toast') });
    } catch (e) {
      setConfirming(false);
      if (isProblem(e, 'conflict') && e.code === 'version_mismatch') setConflict(true);
      else setError(e);
    }
  };

  const importable = dryRun ? dryRun.rows_ok + confirmRows.size : 0;

  let body: ReactNode;
  if (result) {
    body = (
      <div className="adm-stack">
        <Banner tone="success" icon="check" title={t('imp.done_title')}>
          {t('imp.done_body')}
        </Banner>
        <BatchCounts batch={result} />
        <BatchFacts batch={result} />
        <div className="adm-actions">
          <Link to={`/staff/imports/${result.batch_id}`}>{t('imp.open_batch')}</Link>
          <Link to="/staff/students">{t('imp.open_students')}</Link>
          <Button variant="secondary" onClick={reset}>
            {t('imp.new_import')}
          </Button>
        </div>
        <RowReport batch={result} />
      </div>
    );
  } else if (dryRun) {
    body = (
      <div className="adm-stack">
        <Banner tone={dryRun.rows_error + dryRun.rows_duplicate > 0 ? 'attention' : 'success'}>
          {t('imp.dry_run_done', { file: dryRun.file_name })}
        </Banner>
        <FormError error={error} />
        <BatchCounts batch={dryRun} />
        <BatchFacts batch={dryRun} />
        <RowReport batch={dryRun} confirmRows={confirmRows} onConfirmRowsChange={setConfirmRows} />
        <PreviewTable preview={dryRun.preview} />
        <div className="adm-actions">
          <Button variant="secondary" onClick={reset}>
            {t('imp.other_file')}
          </Button>
          <Button variant="primary" disabled={importable === 0} onClick={() => setConfirming(true)}>
            {t('imp.commit', { n: importable })}
          </Button>
        </div>
        {importable === 0 ? <p className="adm-muted">{t('imp.nothing_to_import')}</p> : null}
      </div>
    );
  } else {
    body = (
      <div className="adm-stack">
        <section className="adm-stack adm-stack--tight" aria-labelledby="imp-template">
          <h3 id="imp-template">{t('imp.step.template')}</h3>
          <p>{t('imp.template_body')}</p>
          <p className="adm-muted adm-mono">{IMPORT_TEMPLATE_COLUMNS.join(', ')}</p>
          <div>
            <Button
              variant="secondary"
              icon="reports"
              onClick={() => downloadText('bkl-student-import-template.csv', templateCsv())}
            >
              {t('imp.template_download')}
            </Button>
          </div>
          <p className="adm-muted">{t('imp.encoding_note')}</p>
        </section>
        <FilePicker
          key={pickerKey}
          label={t('imp.step.file')}
          disabled={busy}
          onFile={(fl, problem) => {
            setFile(fl);
            setFileProblem(problem);
            setError(null);
          }}
        />
        {fileProblem ? (
          <Banner tone="danger" icon="alert-circle" live="alert">
            {t(FILE_PROBLEM_KEY[fileProblem])}
          </Banner>
        ) : null}
        {error ? <FileProblemBanner error={error} /> : null}
        <div>
          <Button
            variant="primary"
            busy={busy}
            disabled={!file || !!fileProblem}
            onClick={runDryRun}
          >
            {t('imp.check')}
          </Button>
        </div>
        <p className="adm-muted">{t('imp.check_note')}</p>
      </div>
    );
  }

  return (
    <Card title={t('imp.new_title')}>
      <div className="adm-stack" tabIndex={-1} ref={topRef}>
        <Stepper current={shownStep} />
        {body}
      </div>
      <ConfirmDialog
        open={confirming}
        title={t('imp.commit_title')}
        confirmLabel={t('imp.commit', { n: importable })}
        onCancel={() => setConfirming(false)}
        onConfirm={commit}
      >
        <p>
          {t('imp.commit_body', {
            n: importable,
            rejected: dryRun ? dryRun.rows_total - importable : 0,
          })}
        </p>
      </ConfirmDialog>
      <ConflictDialog
        open={conflict}
        onClose={() => setConflict(false)}
        onReload={() => {
          setConflict(false);
          reset();
        }}
      />
    </Card>
  );
}
