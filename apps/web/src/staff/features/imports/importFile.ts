import {
  IMPORT_MAX_FILE_BYTES,
  IMPORT_TEMPLATE_COLUMNS,
  importBatchSchema,
  importDryRunResponseSchema,
  type ImportBatch,
  type ImportDryRunResponse,
  type ImportRowReport,
} from '@bkl/contracts';
import { api } from '../../../shared/api/index.ts';
import { csvLine } from '../admin/common.tsx';

/**
 * Import file handling (FR-092..FR-095, DOC-046): the file is read in the browser and sent as
 * base64 for a dry run; committing sends the same bytes again (the server verifies the hash; files
 * are never stored). Template and error report are generated locally (row numbers, columns and codes
 * only - no names or code values).
 */

export const ACCEPTED_EXTENSIONS = ['.csv', '.xlsx'] as const;

export type FileProblem = 'type' | 'size' | 'empty';

export function checkFile(file: File): FileProblem | null {
  const name = file.name.toLowerCase();
  if (!ACCEPTED_EXTENSIONS.some((ext) => name.endsWith(ext))) return 'type';
  if (file.size === 0) return 'empty';
  if (file.size > IMPORT_MAX_FILE_BYTES) return 'size';
  return null;
}

async function bytesOf(file: Blob): Promise<Uint8Array> {
  if (typeof file.arrayBuffer === 'function') return new Uint8Array(await file.arrayBuffer());
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error ?? new Error('read failed'));
    reader.readAsArrayBuffer(file);
  });
}

/** Base64 of a file's bytes (chunked so large files do not overflow the call stack). */
export async function fileToBase64(file: Blob): Promise<string> {
  const bytes = await bytesOf(file);
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

/** The template header (DOC-046 §4) as CSV UTF-8. */
export function templateCsv(): string {
  return `${csvLine(IMPORT_TEMPLATE_COLUMNS)}\r\n`;
}

/** Row-level error report: one line per issue (or per problem row without issues). */
export function errorReportCsv(rows: readonly ImportRowReport[]): string {
  const lines = [
    csvLine([
      'row',
      'spreadsheet_line',
      'outcome',
      'column',
      'code',
      'message',
      'possible_duplicate_of',
      'same_as_rows',
    ]),
  ];
  for (const r of rows) {
    if (r.outcome === 'ok' || r.outcome === 'imported') continue;
    const dupOf = r.duplicate_of.join(' ');
    const dupRows = r.duplicate_rows.join(' ');
    if (r.issues.length === 0) {
      lines.push(csvLine([r.row, r.row + 1, r.outcome, '', '', '', dupOf, dupRows]));
    }
    for (const i of r.issues) {
      lines.push(
        csvLine([r.row, r.row + 1, r.outcome, i.field, i.code, i.message, dupOf, dupRows]),
      );
    }
  }
  return `${lines.join('\r\n')}\r\n`;
}

export const importsApi = {
  dryRun(file_name: string, content_base64: string): Promise<ImportDryRunResponse> {
    return api.post(
      '/imports',
      { file_name, content_base64 },
      { schema: importDryRunResponseSchema },
    );
  },
  get(id: string, signal?: AbortSignal): Promise<ImportBatch> {
    return api.get(`/imports/${encodeURIComponent(id)}`, { schema: importBatchSchema, signal });
  },
  commit(id: string, body: { version: number; content_base64: string; confirm_rows: number[] }) {
    return api.post(`/imports/${encodeURIComponent(id)}/commit`, body, {
      schema: importBatchSchema,
    });
  },
  reverse(id: string, body: { version: number; reason: string }) {
    return api.post(`/imports/${encodeURIComponent(id)}/reversal`, body, {
      schema: importBatchSchema,
    });
  },
};
