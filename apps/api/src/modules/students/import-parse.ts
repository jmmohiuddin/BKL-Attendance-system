import { createHash } from 'node:crypto';
import { parse as parseCsvSync } from 'csv-parse/sync';
import ExcelJS from 'exceljs';
import {
  IMPORT_MAX_FILE_BYTES,
  IMPORT_MAX_ROWS,
  IMPORT_TEMPLATE_COLUMNS,
  type ImportTemplateColumn,
  type ProblemFieldError,
} from '@bkl/contracts';
import { unprocessable } from '../../core/errors/problem.ts';
import {
  IMPORT_MAX_COLUMNS,
  checkXlsxArchive,
  csvRecordLimiter,
  importLimitOf,
  limitProblem,
} from './import-limits.ts';

/**
 * Reading an import file (FR-092, DOC-046 §4-5): CSV UTF-8 or .xlsx in the BKL template. The file is
 * decoded strictly (invalid UTF-8 is refused, never replaced), names are kept exactly as written in
 * either script, and a file whose names carry replacement characters or '?' is rejected as a whole
 * (TC-IMP-002, Track 8 "Bangla encoding"). The file itself is never stored; only its SHA-256.
 */

export type ImportFormat = 'csv' | 'xlsx';

export interface DecodedFile {
  format: ImportFormat;
  bytes: Buffer;
  sha256: Buffer;
}

export type RawImportRow = { row: number } & Record<ImportTemplateColumn, string>;

const REQUIRED_COLUMNS: readonly ImportTemplateColumn[] = ['center_code', 'display_name', 'status'];
const NAME_COLUMNS: readonly ImportTemplateColumn[] = ['name_bangla', 'name_english'];

function fileError(detail: string, errors: ProblemFieldError[], code: string): never {
  throw unprocessable(detail, errors, code);
}

export function decodeUpload(fileName: string, base64: string): DecodedFile {
  const format: ImportFormat = /\.xlsx$/i.test(fileName) ? 'xlsx' : 'csv';
  const bytes = Buffer.from(base64, 'base64');
  if (bytes.length === 0) {
    fileError(
      'The file is empty',
      [{ path: 'content_base64', message: 'Empty file' }],
      'empty_file',
    );
  }
  if (bytes.length > IMPORT_MAX_FILE_BYTES) {
    fileError(
      'The file is too large',
      [{ path: 'content_base64', message: `At most ${IMPORT_MAX_FILE_BYTES} bytes` }],
      'file_too_large',
    );
  }
  return { format, bytes, sha256: createHash('sha256').update(bytes).digest() };
}

const BANGLA_DIGITS = /[০-৯]/gu;

/** Bangla digits to Latin digits (DOC-046 §5); other characters unchanged. */
export function latinDigits(s: string): string {
  return s.replace(BANGLA_DIGITS, (d) => String(d.charCodeAt(0) - 0x09e6));
}

/** Trim and collapse whitespace (DOC-046 §5); no transliteration. */
export function cleanCell(s: string): string {
  return s.replace(/\s+/gu, ' ').trim();
}

function headerKey(h: string): string {
  return cleanCell(h.replace(/^\uFEFF/, ''))
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
}

function mapRows(header: string[], records: string[][]): RawImportRow[] {
  const keys = header.map(headerKey);
  const known = new Set<string>(IMPORT_TEMPLATE_COLUMNS);
  const errors: ProblemFieldError[] = [];
  keys.forEach((k, i) => {
    if (k === '') return;
    if (!known.has(k)) {
      errors.push({
        path: `columns[${i}]`,
        message: `Unknown column '${k}'`,
        code: 'unknown_column',
      });
    }
  });
  const seen = new Set<string>();
  for (const k of keys) {
    if (k !== '' && seen.has(k)) {
      errors.push({
        path: 'columns',
        message: `Column '${k}' appears twice`,
        code: 'duplicate_column',
      });
    }
    seen.add(k);
  }
  for (const c of REQUIRED_COLUMNS) {
    if (!seen.has(c)) {
      errors.push({ path: 'columns', message: `Column '${c}' is missing`, code: 'missing_column' });
    }
  }
  if (!NAME_COLUMNS.some((c) => seen.has(c))) {
    errors.push({
      path: 'columns',
      message: "Column 'name_bangla' or 'name_english' is required",
      code: 'missing_column',
    });
  }
  if (errors.length > 0) {
    fileError('The file does not follow the import template', errors, 'template_mismatch');
  }

  const rows: RawImportRow[] = [];
  records.forEach((rec, idx) => {
    if (rec.every((v) => cleanCell(v) === '')) return; // blank lines are not rows
    const row = { row: idx + 1 } as RawImportRow;
    for (const c of IMPORT_TEMPLATE_COLUMNS) row[c] = '';
    keys.forEach((k, i) => {
      if (known.has(k)) row[k as ImportTemplateColumn] = cleanCell(rec[i] ?? '');
    });
    rows.push(row);
  });
  if (rows.length === 0) {
    fileError(
      'The file has no data rows',
      [{ path: 'content_base64', message: 'No rows' }],
      'no_rows',
    );
  }
  if (rows.length > IMPORT_MAX_ROWS) {
    fileError(
      'The file has too many rows',
      [{ path: 'content_base64', message: `At most ${IMPORT_MAX_ROWS} rows per file` }],
      'too_many_rows',
    );
  }
  return rows;
}

function parseCsv(bytes: Buffer): RawImportRow[] {
  let text: string;
  try {
    text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    fileError(
      'The file is not valid UTF-8; save it as CSV UTF-8 or .xlsx',
      [{ path: 'content_base64', message: 'Not UTF-8', code: 'encoding_damaged' }],
      'encoding_damaged',
    );
  }
  let records: string[][];
  try {
    const parsed: unknown = parseCsvSync(text.replace(/^\uFEFF/, ''), {
      bom: true,
      relax_column_count: true,
      skip_empty_lines: false,
      // Row / column limits are enforced while parsing (a file over a limit is never materialised).
      on_record: csvRecordLimiter(),
    });
    // Without `columns`, csv-parse returns one string array per record.
    records = parsed as string[][];
  } catch (err) {
    const limit = importLimitOf(err);
    if (limit) limitProblem(limit.limit);
    const line = (err as { lines?: number }).lines;
    fileError(
      'The CSV file could not be read',
      [
        {
          path: 'content_base64',
          message: line ? `CSV syntax error near line ${line}` : 'CSV syntax error',
          code: 'csv_syntax',
        },
      ],
      'unreadable_file',
    );
  }
  const [header, ...data] = records;
  if (!header) {
    fileError(
      'The file has no header row',
      [{ path: 'content_base64', message: 'No header' }],
      'no_rows',
    );
  }
  return mapRows(header, data);
}

function cellText(v: ExcelJS.CellValue): string {
  if (v === null || v === undefined) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number') return String(v);
  if (typeof v === 'boolean') return v ? 'TRUE' : 'FALSE';
  if (v instanceof Date) {
    // Excel dates are stored as UTC midnight of the calendar day.
    return v.toISOString().slice(0, 10);
  }
  if (typeof v === 'object') {
    if ('richText' in v) return v.richText.map((t) => t.text).join('');
    if ('text' in v && typeof v.text === 'string') return v.text;
    if ('result' in v) return cellText(v.result);
    if ('error' in v) return '';
  }
  return '';
}

async function parseXlsx(bytes: Buffer): Promise<RawImportRow[]> {
  // Zip-bomb defence: decompressed size, part and sheet counts are checked before ExcelJS loads it.
  checkXlsxArchive(bytes);
  const wb = new ExcelJS.Workbook();
  try {
    await wb.xlsx.load(bytes as unknown as ArrayBuffer);
  } catch {
    fileError(
      'The .xlsx file could not be read',
      [{ path: 'content_base64', message: 'Not a valid .xlsx workbook', code: 'xlsx_invalid' }],
      'unreadable_file',
    );
  }
  const ws = wb.worksheets[0];
  if (!ws)
    fileError(
      'The workbook has no sheet',
      [{ path: 'content_base64', message: 'No sheet' }],
      'no_rows',
    );
  if (ws.actualRowCount > IMPORT_MAX_ROWS + 1) limitProblem('too_many_rows');
  const width = ws.columnCount;
  if (width > IMPORT_MAX_COLUMNS) limitProblem('too_many_columns');
  const lines: string[][] = [];
  ws.eachRow({ includeEmpty: true }, (r, n) => {
    const values: string[] = [];
    for (let c = 1; c <= width; c++) values.push(cellText(r.getCell(c).value));
    lines[n - 1] = values;
  });
  const dense = Array.from({ length: lines.length }, (_, i) => lines[i] ?? []);
  const [header, ...data] = dense;
  if (!header)
    fileError(
      'The sheet has no header row',
      [{ path: 'content_base64', message: 'No header' }],
      'no_rows',
    );
  return mapRows(header, data);
}

/** Names with '?' or U+FFFD mean the file was saved in the wrong encoding (TC-IMP-002). */
export function assertNoEncodingDamage(rows: RawImportRow[]): void {
  const damaged = rows.filter((r) =>
    NAME_COLUMNS.concat(['display_name']).some((c) => /[?�]/u.test(r[c])),
  );
  if (damaged.length > 0) {
    fileError(
      "File rejected: replacement characters ('?') found in names; save as CSV UTF-8 or .xlsx",
      damaged.slice(0, 50).map((r) => ({
        path: `rows[${r.row}]`,
        message: `Row ${r.row}: name contains a replacement character`,
        code: 'encoding_damaged',
      })),
      'encoding_damaged',
    );
  }
}

export async function readImportFile(file: DecodedFile): Promise<RawImportRow[]> {
  const rows = file.format === 'xlsx' ? await parseXlsx(file.bytes) : parseCsv(file.bytes);
  assertNoEncodingDamage(rows);
  return rows;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/** YYYY-MM-DD (Bangla digits allowed) that is a real calendar date, or null. */
export function parseImportDate(raw: string): string | null {
  const m = ISO_DATE.exec(latinDigits(raw));
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d)
    return null;
  return `${m[1]}-${m[2]}-${m[3]}`;
}
