import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { isMessageKey, type MessageKey, type ProblemFieldError } from '@bkl/contracts';
import {
  AbortedError,
  isApiError,
  isProblem,
  ProblemError,
  type ApiError,
} from '../../../shared/api/index.ts';
import { useT, type TFunction } from '../../../shared/i18n/index.ts';
import { Banner, Button, Dialog, TextField } from '../../../shared/ui/index.ts';
import './admin.css';

/**
 * Shared building blocks of the staff administration features (WP-D6 / WP-D8): loading a resource
 * with abort, mapping RFC 9457 problems to plain-language messages and to form fields (DOC-010 §21),
 * the optimistic-lock conflict dialog (FR-053) and the audited reason field.
 */

// -------------------------------------------------------------------------------------------------
// Loading
// -------------------------------------------------------------------------------------------------

export type LoadStatus = 'loading' | 'ready' | 'error';

export interface Resource<T> {
  data: T | null;
  status: LoadStatus;
  error: ApiError | null;
  reload: () => void;
  /** Replace the loaded value after a successful write (no refetch). */
  setData: (value: T) => void;
}

/**
 * Load one resource; reloads when `key` changes and aborts the previous request. `key = null`
 * keeps the hook idle (e.g. nothing selected yet).
 */
export function useResource<T>(
  key: string | null,
  load: (signal: AbortSignal) => Promise<T>,
): Resource<T> {
  const [data, setDataState] = useState<T | null>(null);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [error, setError] = useState<ApiError | null>(null);
  const [token, setToken] = useState(0);
  const loadRef = useRef(load);
  loadRef.current = load;
  /** Key the current `data` belongs to: a different key never shows the previous record. */
  const dataKey = useRef<string | null>(null);

  useEffect(() => {
    if (key === null) {
      dataKey.current = null;
      setDataState(null);
      setStatus('loading');
      return undefined;
    }
    const controller = new AbortController();
    if (dataKey.current !== key) {
      // Another record (e.g. /students/A -> /students/B): drop A at once so a slow or failed
      // (404 / out of scope) load of B can never leave A on screen under B's address.
      dataKey.current = null;
      setDataState(null);
      setStatus('loading');
    } else {
      // Same record reloaded: keep showing it while the fresh copy loads.
      setStatus((s) => (s === 'ready' ? s : 'loading'));
    }
    setError(null);
    loadRef
      .current(controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return;
        dataKey.current = key;
        setDataState(value);
        setStatus('ready');
      })
      .catch((e: unknown) => {
        if (e instanceof AbortedError || controller.signal.aborted) return;
        setError(isApiError(e) ? e : null);
        setStatus('error');
      });
    return () => controller.abort();
  }, [key, token]);

  const reload = useCallback(() => setToken((n) => n + 1), []);
  const setData = useCallback((value: T) => {
    setDataState(value);
    setStatus('ready');
  }, []);
  return { data, status, error, reload, setData };
}

// -------------------------------------------------------------------------------------------------
// Problems -> words
// -------------------------------------------------------------------------------------------------

/** `adm.code.<code>` when the catalogue explains this machine code, else undefined. */
function codeKey(code: string | undefined): MessageKey | undefined {
  if (!code) return undefined;
  const key = `adm.code.${code}`;
  return isMessageKey(key) ? key : undefined;
}

/** Plain-language text for any API failure (UX-028), specific to the problem code when known. */
export function problemText(t: TFunction, error: unknown): string {
  if (error instanceof ProblemError) {
    const specific = codeKey(error.code);
    return t(specific ?? error.messageKey);
  }
  if (isApiError(error)) return t(error.messageKey);
  return t('err.unknown');
}

/** Message for one field error: a catalogue text for its code, else the server's words. */
export function fieldErrorText(t: TFunction, fe: ProblemFieldError): string {
  const specific = codeKey(fe.code);
  return specific ? t(specific) : fe.message;
}

/** Strip 'body.' / 'values.' prefixes: 'body.values.volume' -> 'volume'. */
export function fieldPathName(path: string, prefixes: readonly string[] = ['body.']): string {
  let p = path;
  for (const prefix of ['body.', ...prefixes]) if (p.startsWith(prefix)) p = p.slice(prefix.length);
  return p;
}

export type FieldErrors = Readonly<Record<string, string>>;

/**
 * Field errors of a problem keyed by field name (the first message per field). Paths are matched
 * after removing `prefixes` (always 'body.'), e.g. ['values.'] for settings.
 */
export function fieldErrorsOf(
  t: TFunction,
  error: unknown,
  prefixes: readonly string[] = [],
): FieldErrors {
  if (!(error instanceof ProblemError)) return {};
  const out: Record<string, string> = {};
  for (const fe of error.fieldErrors) {
    const name = fieldPathName(fe.path, prefixes);
    if (!(name in out)) out[name] = fieldErrorText(t, fe);
  }
  return out;
}

/** True for the optimistic-lock failure (someone else saved first, FR-053). */
export function isVersionConflict(error: unknown): boolean {
  return isProblem(error, 'conflict') && error.code === 'version_mismatch';
}

/** Error summary shown above a form (role=alert) with the support reference. */
export function FormError({ error, title }: { error: unknown; title?: ReactNode }) {
  const t = useT();
  if (!error) return null;
  const requestId = error instanceof ProblemError ? error.requestId : undefined;
  return (
    <Banner tone="danger" icon="alert-circle" live="alert" title={title}>
      <p>{problemText(t, error)}</p>
      {requestId ? <p className="adm-muted">{t('err.request_id', { id: requestId })}</p> : null}
    </Banner>
  );
}

/** Error block for a failed load with a retry button. */
export function LoadError({ error, onRetry }: { error: ApiError | null; onRetry: () => void }) {
  const t = useT();
  return (
    <Banner
      tone="danger"
      icon="alert-circle"
      live="alert"
      title={t('adm.load_failed')}
      action={
        <Button variant="secondary" onClick={onRetry}>
          {t('common.retry')}
        </Button>
      }
    >
      {problemText(t, error)}
    </Banner>
  );
}

// -------------------------------------------------------------------------------------------------
// Conflict dialog (FR-053)
// -------------------------------------------------------------------------------------------------

/**
 * Someone else saved this record first. The user reloads the latest version (their unsaved input
 * is discarded) or keeps editing and copies what they need before reloading.
 */
export function ConflictDialog({
  open,
  onReload,
  onClose,
}: {
  open: boolean;
  onReload: () => void;
  onClose: () => void;
}) {
  const t = useT();
  return (
    <Dialog
      open={open}
      role="alertdialog"
      size="sm"
      title={t('adm.conflict_title')}
      onClose={onClose}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t('adm.conflict_keep')}
          </Button>
          <Button variant="primary" onClick={onReload}>
            {t('adm.conflict_reload')}
          </Button>
        </>
      }
    >
      <p>{t('adm.conflict_body')}</p>
    </Dialog>
  );
}

// -------------------------------------------------------------------------------------------------
// Reason field (audited changes, DOC-015 §17)
// -------------------------------------------------------------------------------------------------

export const REASON_MIN = 3;
export const REASON_MAX = 200;

export function ReasonField({
  value,
  onChange,
  error,
  label,
  hint,
  min = REASON_MIN,
  max = REASON_MAX,
  required = true,
}: {
  value: string;
  onChange: (value: string) => void;
  error?: string | undefined;
  label?: string;
  hint?: string;
  min?: number;
  max?: number;
  required?: boolean;
}) {
  const t = useT();
  return (
    <TextField
      label={label ?? t('adm.reason')}
      hint={hint ?? t('adm.reason_hint', { min, max })}
      value={value}
      required={required}
      optional={!required}
      maxLength={max}
      error={error}
      onChange={(e) => onChange(e.currentTarget.value)}
    />
  );
}

/** Client-side check matching the server's boundedText(min, max) (trimmed length). */
export function reasonError(t: TFunction, value: string, min = REASON_MIN, max = REASON_MAX) {
  const n = value.trim().length;
  if (n < min || n > max) return t('adm.reason_length', { min, max });
  return undefined;
}

/** Trigger a download of text content (UTF-8 with BOM for spreadsheet programs). */
export function downloadText(fileName: string, content: string, type = 'text/csv'): void {
  const blob = new Blob(['﻿', content], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  a.rel = 'noopener';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** One CSV cell: quoted when needed; formula-like starts neutralised (IMP-017). */
export function csvCell(value: string | number | null | undefined): string {
  let s = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function csvLine(cells: readonly (string | number | null | undefined)[]): string {
  return cells.map(csvCell).join(',');
}
