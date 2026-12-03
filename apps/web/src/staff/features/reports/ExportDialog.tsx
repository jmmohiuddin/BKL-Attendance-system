import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import {
  EXPORT_FORMATS,
  exportSchema,
  PERMISSIONS,
  type ExportFormat,
  type ExportResource,
} from '@bkl/contracts';
import { useAuth } from '../../../app/providers/AuthProvider.tsx';
import { api, isApiError, isProblem } from '../../../shared/api/index.ts';
import { useFormat, useT } from '../../../shared/i18n/index.ts';
import { Banner, Button, Dialog, RadioGroup } from '../../../shared/ui/index.ts';
import { exportFileName, type ExportBody } from './catalog.ts';

/**
 * Export dialog (FR-089, API-020, SEC-009; DOC-019 §14): choose CSV or XLSX, see the file name the
 * server will give (center, report, period, 'provisional'), learn that the export is logged and
 * that the link expires, then make the file and download it. Exports need the export permission
 * with a verified second factor: without it the dialog explains how to get it instead of failing.
 */
export interface ExportDialogProps {
  open: boolean;
  onClose: () => void;
  reportLabel: string;
  request: ExportBody;
  centerCode: string;
  /** Provisional status of the figures on screen (the server decides at export time). */
  provisional: boolean;
  /** Today at the center ('YYYY-MM-DD'), the period of the Unresolved Visits export. */
  today: string;
  timeZone: string;
  /** Where the file will differ from the screen (filters the export does not take). */
  notes?: readonly string[];
}

/** Whether the signed-in session may export at all, and if not, why (permission or MFA). */
export function useExportAccess(): 'allowed' | 'no_permission' | 'mfa_required' {
  const { hasPermission, me } = useAuth();
  if (!hasPermission('exports.create')) return 'no_permission';
  if (PERMISSIONS['exports.create'].requiresMfa && me?.mfa_state !== 'verified') {
    return 'mfa_required';
  }
  return 'allowed';
}

export function ExportDialog({
  open,
  onClose,
  reportLabel,
  request,
  centerCode,
  provisional,
  today,
  timeZone,
  notes = [],
}: ExportDialogProps) {
  const t = useT();
  const access = useExportAccess();
  const [format, setFormat] = useState<ExportFormat>('csv');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mfaNeeded, setMfaNeeded] = useState(false);
  const [result, setResult] = useState<ExportResource | null>(null);

  // A new opening starts clean.
  useEffect(() => {
    if (open) {
      setError(null);
      setResult(null);
      setBusy(false);
      setMfaNeeded(false);
    }
  }, [open]);

  const blocked = access !== 'allowed' || mfaNeeded;
  const preview = exportFileName(centerCode, request, format, provisional, today);

  const submit = () => {
    setBusy(true);
    setError(null);
    api
      .post('/exports', { ...request, format }, { schema: exportSchema })
      .then((res) => setResult(res))
      .catch((e: unknown) => {
        if (isProblem(e, 'mfa-required')) {
          setMfaNeeded(true);
        } else if (isProblem(e, 'forbidden')) {
          setError(t('rpt.export.no_permission'));
        } else if (isProblem(e) && e.code === 'export_too_large') {
          setError(t('rpt.export.too_large'));
        } else {
          setError(t(isApiError(e) ? e.messageKey : 'err.unknown'));
        }
      })
      .finally(() => setBusy(false));
  };

  const footer = result ? (
    <Button variant="primary" onClick={onClose}>
      {t('common.close')}
    </Button>
  ) : (
    <>
      <Button variant="secondary" onClick={onClose} disabled={busy}>
        {t('common.cancel')}
      </Button>
      <Button variant="primary" onClick={submit} busy={busy} disabled={blocked}>
        {t('rpt.export.submit')}
      </Button>
    </>
  );

  return (
    <Dialog
      open={open}
      title={t('rpt.export.title', { report: reportLabel })}
      onClose={onClose}
      dismissible={!busy}
      footer={footer}
    >
      <div className="rpt-dialog">
        {access === 'no_permission' ? (
          <Banner tone="attention">{t('rpt.export.no_permission')}</Banner>
        ) : null}
        {access === 'mfa_required' || mfaNeeded ? (
          <Banner tone="attention" icon="lock">
            {t('rpt.export.mfa_required')}
          </Banner>
        ) : null}
        {result ? (
          <ExportReady result={result} timeZone={timeZone} />
        ) : (
          <>
            <RadioGroup
              legend={t('rpt.export.format')}
              name="export-format"
              value={format}
              onChange={(v) => setFormat(v as ExportFormat)}
              options={EXPORT_FORMATS.map((fmt) => ({
                value: fmt,
                label: t(fmt === 'csv' ? 'rpt.export.csv' : 'rpt.export.xlsx'),
              }))}
            />
            <div className="rpt-filename">
              <p className="rpt-filename__label" id="rpt-filename-label">
                {t('rpt.export.filename')}
              </p>
              <p className="rpt-filename__value" aria-labelledby="rpt-filename-label">
                <code>{preview}</code>
              </p>
              <p className="rpt-muted">{t('rpt.export.filename_hint')}</p>
            </div>
            {notes.map((note) => (
              <Banner key={note} tone="info">
                {note}
              </Banner>
            ))}
            <ul className="rpt-notes">
              <li>{t('rpt.export.logged')}</li>
              <li>{t('rpt.export.expiry')}</li>
              <li>{t('rpt.export.privacy')}</li>
            </ul>
            {error ? (
              <p className="bkl-dialog__error" role="alert">
                {error}
              </p>
            ) : null}
          </>
        )}
      </div>
    </Dialog>
  );
}

function ExportReady({ result, timeZone }: { result: ExportResource; timeZone: string }) {
  const t = useT();
  const f = useFormat(timeZone);
  return (
    <div className="rpt-ready" role="status">
      <p>{t('rpt.export.ready', { name: result.file_name })}</p>
      <p className="rpt-muted">
        {t('rpt.export.rows', { n: f.number(result.row_count) })} ·{' '}
        {t('rpt.export.available_until', { time: f.dateTime(result.expires_at) })}
      </p>
      {result.download_url && !result.expired ? (
        <a
          className="bkl-button bkl-button--primary"
          href={result.download_url}
          download={result.file_name}
        >
          {t('rpt.export.download', { name: result.file_name })}
        </a>
      ) : (
        <p>{t('rpt.exports.expired')}</p>
      )}
      <p>
        <Link to="/staff/reports/exports">{t('rpt.action.exports')}</Link>
      </p>
    </div>
  );
}
