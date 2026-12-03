import { inflateRawSync } from 'node:zlib';
import { IMPORT_MAX_ROWS, type ProblemFieldError } from '@bkl/contracts';
import { unprocessable } from '../../core/errors/problem.ts';

/**
 * Resource limits for import files (FR-092, SEC-017, NFR-061): an upload is at most
 * IMPORT_MAX_FILE_BYTES, but a .xlsx is a ZIP archive whose parts can expand enormously ("zip
 * bomb") and a CSV can hold a huge number of tiny rows or columns. Before any parser builds a
 * workbook or a record list, the file is checked against these limits; a file over a limit is
 * refused with 422 and is never parsed.
 *
 * For .xlsx the ZIP central directory is walked and every part is actually inflated with a hard
 * output cap (the sizes declared in the archive are not trusted). ZIP64, encryption and unknown
 * compression methods are refused (Excel does not write them for files of this size).
 */

/** Total decompressed size of all parts of a .xlsx (a 10 000-row template is a few MB). */
export const XLSX_MAX_UNCOMPRESSED_BYTES = 64 * 1024 * 1024;
/** Parts in the archive (a template workbook has about 10-20). */
export const XLSX_MAX_ENTRIES = 500;
/** Worksheets in the workbook (the template has one; a few extra sheets are tolerated). */
export const XLSX_MAX_SHEETS = 10;
/** Columns per row (the template has 16). */
export const IMPORT_MAX_COLUMNS = 64;

function refuse(detail: string, message: string, code: string): never {
  const errors: ProblemFieldError[] = [{ path: 'content_base64', message, code }];
  throw unprocessable(detail, errors, code);
}

function invalidXlsx(message: string): never {
  throw unprocessable(
    'The .xlsx file could not be read',
    [{ path: 'content_base64', message, code: 'xlsx_invalid' }],
    'unreadable_file',
  );
}

const EOCD_SIG = 0x06054b50;
const CDH_SIG = 0x02014b50;
const LFH_SIG = 0x04034b50;
const EOCD_MIN = 22;

function findEndOfCentralDirectory(buf: Buffer): number {
  const stop = Math.max(0, buf.length - EOCD_MIN - 0xffff);
  for (let i = buf.length - EOCD_MIN; i >= stop; i--) {
    if (buf.readUInt32LE(i) === EOCD_SIG) return i;
  }
  return -1;
}

export interface XlsxArchiveStats {
  entries: number;
  sheets: number;
  uncompressedBytes: number;
}

/**
 * Check a .xlsx archive against the limits by inflating every part with a running output budget.
 * Throws a 422 problem (`xlsx_too_large`, `too_many_sheets`, `too_many_parts`, or
 * `unreadable_file`) and returns the measured sizes otherwise.
 */
export function checkXlsxArchive(buf: Buffer): XlsxArchiveStats {
  if (buf.length < EOCD_MIN) invalidXlsx('Not a valid .xlsx workbook');
  const eocd = findEndOfCentralDirectory(buf);
  if (eocd < 0) invalidXlsx('Not a valid .xlsx workbook');
  const declaredEntries = buf.readUInt16LE(eocd + 10);
  const cdSize = buf.readUInt32LE(eocd + 12);
  const cdOffset = buf.readUInt32LE(eocd + 16);
  if (declaredEntries === 0xffff || cdSize === 0xffffffff || cdOffset === 0xffffffff) {
    invalidXlsx('ZIP64 archives are not accepted');
  }
  if (declaredEntries > XLSX_MAX_ENTRIES) {
    refuse(
      'The workbook has too many parts',
      `At most ${XLSX_MAX_ENTRIES} parts`,
      'too_many_parts',
    );
  }
  if (cdOffset + cdSize > eocd) invalidXlsx('Damaged ZIP directory');

  let p = cdOffset;
  let entries = 0;
  let sheets = 0;
  let total = 0;
  while (p < cdOffset + cdSize) {
    if (p + 46 > buf.length || buf.readUInt32LE(p) !== CDH_SIG)
      invalidXlsx('Damaged ZIP directory');
    const flags = buf.readUInt16LE(p + 8);
    const method = buf.readUInt16LE(p + 10);
    const compressed = buf.readUInt32LE(p + 20);
    const nameLen = buf.readUInt16LE(p + 28);
    const extraLen = buf.readUInt16LE(p + 30);
    const commentLen = buf.readUInt16LE(p + 32);
    const localOffset = buf.readUInt32LE(p + 42);
    const name = buf.subarray(p + 46, p + 46 + nameLen).toString('utf8');
    p += 46 + nameLen + extraLen + commentLen;
    entries++;
    if (entries > XLSX_MAX_ENTRIES) {
      refuse(
        'The workbook has too many parts',
        `At most ${XLSX_MAX_ENTRIES} parts`,
        'too_many_parts',
      );
    }
    if (flags & 0x1) invalidXlsx('Encrypted workbooks are not accepted');
    if (compressed === 0xffffffff || localOffset === 0xffffffff) {
      invalidXlsx('ZIP64 archives are not accepted');
    }
    if (/^xl\/(work|chart)sheets\/[^/]+\.xml$/i.test(name)) {
      sheets++;
      if (sheets > XLSX_MAX_SHEETS) {
        refuse(
          'The workbook has too many sheets',
          `At most ${XLSX_MAX_SHEETS} sheets; keep the students on the first sheet`,
          'too_many_sheets',
        );
      }
    }
    if (name.endsWith('/') && compressed === 0) continue; // directory entry

    if (localOffset + 30 > buf.length || buf.readUInt32LE(localOffset) !== LFH_SIG) {
      invalidXlsx('Damaged ZIP entry');
    }
    const dataStart =
      localOffset + 30 + buf.readUInt16LE(localOffset + 26) + buf.readUInt16LE(localOffset + 28);
    if (dataStart + compressed > buf.length) invalidXlsx('Damaged ZIP entry');
    const data = buf.subarray(dataStart, dataStart + compressed);
    const budget = XLSX_MAX_UNCOMPRESSED_BYTES - total;
    let size: number;
    if (method === 0) {
      size = data.length;
    } else if (method === 8) {
      try {
        size = inflateRawSync(data, { maxOutputLength: budget + 1 }).length;
      } catch (err) {
        if ((err as { code?: string }).code === 'ERR_BUFFER_TOO_LARGE') size = budget + 1;
        else invalidXlsx('Damaged ZIP entry');
      }
    } else {
      invalidXlsx('Unsupported ZIP compression');
    }
    total += size;
    if (total > XLSX_MAX_UNCOMPRESSED_BYTES) {
      refuse(
        'The workbook expands to more data than an import may hold',
        `At most ${XLSX_MAX_UNCOMPRESSED_BYTES} bytes uncompressed`,
        'xlsx_too_large',
      );
    }
  }
  if (entries !== declaredEntries) invalidXlsx('Damaged ZIP directory');
  return { entries, sheets, uncompressedBytes: total };
}

/** Raised from the CSV parser's record hook when a file goes over a limit. */
export class ImportLimitError extends Error {
  readonly limit: 'too_many_rows' | 'too_many_columns';
  constructor(limit: 'too_many_rows' | 'too_many_columns') {
    super(limit);
    this.limit = limit;
  }
}

/**
 * Record hook for csv-parse: counts non-blank records (header included) and refuses the file as soon
 * as it has more than IMPORT_MAX_ROWS data rows or a row wider than IMPORT_MAX_COLUMNS.
 */
export function csvRecordLimiter(): (record: string[]) => string[] {
  let nonBlank = 0;
  return (record) => {
    if (record.length > IMPORT_MAX_COLUMNS) throw new ImportLimitError('too_many_columns');
    if (record.some((v) => v.trim() !== '')) {
      nonBlank++;
      if (nonBlank > IMPORT_MAX_ROWS + 1) throw new ImportLimitError('too_many_rows');
    }
    return record;
  };
}

/** The 422 problem of a limit (same codes for CSV and .xlsx). */
export function limitProblem(limit: ImportLimitError['limit']): never {
  if (limit === 'too_many_rows') {
    refuse(
      'The file has too many rows',
      `At most ${IMPORT_MAX_ROWS} rows per file`,
      'too_many_rows',
    );
  }
  refuse(
    'The file has too many columns',
    `At most ${IMPORT_MAX_COLUMNS} columns`,
    'too_many_columns',
  );
}

/** Find an ImportLimitError thrown inside a parser (csv-parse may wrap it). */
export function importLimitOf(err: unknown): ImportLimitError | null {
  let e: unknown = err;
  for (let i = 0; i < 4 && e; i++) {
    if (e instanceof ImportLimitError) return e;
    e = (e as { cause?: unknown }).cause;
  }
  return null;
}
