import ExcelJS from 'exceljs';

/**
 * Safe export serialisation (FR-089, SEC-009, TC-SEC-010, IMP-017).
 *
 *  - CSV: UTF-8 with a byte-order mark (so spreadsheet programs keep Bangla intact), CRLF line ends,
 *    RFC 4180 quoting.
 *  - XLSX: one data sheet plus an "About" sheet with the report metadata (schema version, period,
 *    provisional flag).
 *  - Spreadsheet formula injection is neutralised: a text cell starting with = + - @ tab or carriage
 *    return is prefixed with a single quote, so it is shown as text and never evaluated. Numbers are
 *    written as numbers and are not altered.
 */

export type CellValue = string | number | boolean | null;

export interface ExportTable {
  /** Column keys (stable, machine readable). */
  columns: ReadonlyArray<{ key: string; header: string }>;
  rows: ReadonlyArray<Record<string, CellValue>>;
}

export interface ExportMeta {
  title: string;
  entries: ReadonlyArray<[string, CellValue]>;
}

/**
 * Formula leads: = + - @ (also their full-width forms, which some spreadsheet programs normalise),
 * tab, CR and LF, also when preceded by spaces (some programs trim a cell before evaluating it).
 */
const FORMULA_LEAD = /^[\s\u00a0\u3000]*[=+\-@\uFF1D\uFF0B\uFF0D\uFF20]|^[\t\r\n]/u;

/** Neutralise spreadsheet formula injection in a text cell (OWASP CSV injection). */
export function neutraliseText(value: string): string {
  return FORMULA_LEAD.test(value) ? `'${value}` : value;
}

function csvField(value: CellValue): string {
  if (value === null) return '';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  const text = neutraliseText(value);
  return /[",\r\n]/.test(text) || text !== text.trim() ? `"${text.replace(/"/g, '""')}"` : text;
}

export const CSV_CONTENT_TYPE = 'text/csv; charset=utf-8';
export const XLSX_CONTENT_TYPE =
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/** CSV bytes: BOM + header line + rows, CRLF separated. */
export function toCsv(table: ExportTable): Buffer {
  const lines = [table.columns.map((c) => csvField(c.header)).join(',')];
  for (const row of table.rows) {
    lines.push(table.columns.map((c) => csvField(row[c.key] ?? null)).join(','));
  }
  return Buffer.concat([
    Buffer.from([0xef, 0xbb, 0xbf]),
    Buffer.from(`${lines.join('\r\n')}\r\n`, 'utf8'),
  ]);
}

function xlsxCell(value: CellValue): ExcelJS.CellValue {
  if (value === null) return null;
  if (typeof value === 'string') return neutraliseText(value);
  return value;
}

/** XLSX bytes: data sheet (frozen header row) + About sheet. */
export async function toXlsx(table: ExportTable, meta: ExportMeta): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'BKL Attendance';
  wb.created = new Date(0);
  const sheet = wb.addWorksheet('Report', { views: [{ state: 'frozen', ySplit: 1 }] });
  sheet.addRow(table.columns.map((c) => neutraliseText(c.header)));
  sheet.getRow(1).font = { bold: true };
  for (const row of table.rows)
    sheet.addRow(table.columns.map((c) => xlsxCell(row[c.key] ?? null)));
  table.columns.forEach((c, i) => {
    sheet.getColumn(i + 1).width = Math.min(40, Math.max(10, c.header.length + 2));
  });
  const about = wb.addWorksheet('About');
  about.addRow([neutraliseText(meta.title)]);
  for (const [k, v] of meta.entries) about.addRow([neutraliseText(k), xlsxCell(v)]);
  about.getColumn(1).width = 24;
  about.getColumn(2).width = 48;
  const out = await wb.xlsx.writeBuffer();
  return Buffer.from(out);
}

/** Characters allowed in export file names (center code, report, period, 'provisional'). */
export function safeFilePart(value: string): string {
  return value.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '') || 'x';
}
