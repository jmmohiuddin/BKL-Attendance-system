import { deflateRawSync } from 'node:zlib';
import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import { IMPORT_MAX_ROWS, IMPORT_TEMPLATE_COLUMNS } from '@bkl/contracts';
import { isAppError } from '../../core/errors/problem.ts';
import { useTestApp } from '../../core/testing/app.ts';
import { createUser } from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';
import {
  IMPORT_MAX_COLUMNS,
  XLSX_MAX_SHEETS,
  XLSX_MAX_UNCOMPRESSED_BYTES,
  checkXlsxArchive,
} from './import-limits.ts';
import { decodeUpload, readImportFile } from './import-parse.ts';

/**
 * Import file resource limits (FR-092, SEC-017, NFR-061; TC-IMP-010 zip-bomb defence): the
 * decompressed size, part and sheet counts of a .xlsx and the row / column counts of a CSV or .xlsx
 * are checked before the file is materialised; a file over a limit is refused with 422.
 */

/** Minimal ZIP writer (deflate) for crafted archives. */
function zip(entries: Array<{ name: string; data: Buffer; declaredSize?: number }>): Buffer {
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name, 'utf8');
    const comp = deflateRawSync(e.data);
    const size = e.declaredSize ?? e.data.length;
    const lfh = Buffer.alloc(30);
    lfh.writeUInt32LE(0x04034b50, 0);
    lfh.writeUInt16LE(20, 4);
    lfh.writeUInt16LE(8, 8);
    lfh.writeUInt32LE(comp.length, 18);
    lfh.writeUInt32LE(size, 22);
    lfh.writeUInt16LE(name.length, 26);
    const cdh = Buffer.alloc(46);
    cdh.writeUInt32LE(0x02014b50, 0);
    cdh.writeUInt16LE(20, 4);
    cdh.writeUInt16LE(20, 6);
    cdh.writeUInt16LE(8, 10);
    cdh.writeUInt32LE(comp.length, 20);
    cdh.writeUInt32LE(size, 24);
    cdh.writeUInt16LE(name.length, 28);
    cdh.writeUInt32LE(offset, 42);
    locals.push(lfh, name, comp);
    centrals.push(cdh, name);
    offset += lfh.length + name.length + comp.length;
  }
  const cd = Buffer.concat(centrals);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(entries.length, 8);
  eocd.writeUInt16LE(entries.length, 10);
  eocd.writeUInt32LE(cd.length, 12);
  eocd.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, eocd]);
}

async function problemOf(p: Promise<unknown>): Promise<{ status: number; code?: string }> {
  try {
    await p;
  } catch (err) {
    if (isAppError(err)) return { status: err.status, code: err.code };
    throw err;
  }
  throw new Error('expected a problem');
}

const read = (name: string, bytes: Buffer) =>
  readImportFile(decodeUpload(name, bytes.toString('base64')));

describe('import file limits', () => {
  it('TC-IMP-010 a .xlsx that inflates beyond the limit is refused before parsing (zip bomb)', async () => {
    // ~65 KB on the wire, 80 MB once inflated; the declared size lies (says 1 KB).
    const bomb = zip([
      { name: '[Content_Types].xml', data: Buffer.from('<Types/>') },
      {
        name: 'xl/worksheets/sheet1.xml',
        data: Buffer.alloc(80 * 1024 * 1024),
        declaredSize: 1024,
      },
    ]);
    expect(bomb.length).toBeLessThan(200 * 1024);
    expect(await problemOf(read('bomb.xlsx', bomb))).toEqual({
      status: 422,
      code: 'xlsx_too_large',
    });
    expect(XLSX_MAX_UNCOMPRESSED_BYTES).toBeLessThan(80 * 1024 * 1024);
  });

  it('a .xlsx with too many sheets is refused (422 too_many_sheets)', async () => {
    const parts = Array.from({ length: XLSX_MAX_SHEETS + 1 }, (_, i) => ({
      name: `xl/worksheets/sheet${i + 1}.xml`,
      data: Buffer.from('<worksheet/>'),
    }));
    expect(await problemOf(read('sheets.xlsx', zip(parts)))).toEqual({
      status: 422,
      code: 'too_many_sheets',
    });
  });

  it('damaged archives are unreadable (422), never a server error', async () => {
    const good = zip([{ name: 'a.xml', data: Buffer.from('x') }]);
    const truncated = good.subarray(0, good.length - 30);
    expect((await problemOf(read('t.xlsx', truncated))).code).toBe('unreadable_file');
    expect((await problemOf(read('t.xlsx', Buffer.from('not a zip at all, just text')))).code).toBe(
      'unreadable_file',
    );
  });

  it('a real workbook passes the archive check', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Students');
    ws.addRow([...IMPORT_TEMPLATE_COLUMNS]);
    ws.addRow(['C1', '', '', 'Asha Rahman', 'Asha', '2026-10-01', '', 'Active', '', '']);
    const stats = checkXlsxArchive(Buffer.from(await wb.xlsx.writeBuffer()));
    expect(stats.sheets).toBe(1);
    expect(stats.uncompressedBytes).toBeGreaterThan(0);
  });

  it('a .xlsx with more than IMPORT_MAX_ROWS rows is refused (422 too_many_rows)', async () => {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Students');
    ws.addRow([...IMPORT_TEMPLATE_COLUMNS]);
    for (let i = 0; i < IMPORT_MAX_ROWS + 1; i++)
      ws.addRow(['C1', '', '', `N${i}`, 'K', '', '', 'Active']);
    const bytes = Buffer.from(await wb.xlsx.writeBuffer());
    expect(await problemOf(read('rows.xlsx', bytes))).toEqual({
      status: 422,
      code: 'too_many_rows',
    });
  });

  it('a CSV with more than IMPORT_MAX_ROWS rows or too many columns is refused (422)', async () => {
    const header = IMPORT_TEMPLATE_COLUMNS.join(',');
    const many = [
      header,
      ...Array.from({ length: IMPORT_MAX_ROWS + 1 }, (_, i) => `C1,,,N${i},K,,,Active,,`),
    ].join('\n');
    expect(await problemOf(read('rows.csv', Buffer.from(many)))).toEqual({
      status: 422,
      code: 'too_many_rows',
    });
    const wide = `${header}\n${'x,'.repeat(IMPORT_MAX_COLUMNS + 5)}x`;
    expect(await problemOf(read('wide.csv', Buffer.from(wide)))).toEqual({
      status: 422,
      code: 'too_many_columns',
    });
    // Blank lines do not count as rows.
    const blanks = [header, 'C1,,,Asha,K,,,Active,,', ...Array.from({ length: 50 }, () => '')].join(
      '\n',
    );
    expect(await read('blank.csv', Buffer.from(blanks))).toHaveLength(1);
  });

  describe('API', () => {
    const ctx = useTestApp();
    let hq: TestSession;
    beforeAll(async () => {
      hq = await signIn(
        ctx.app,
        ctx.ownerDb,
        await createUser(ctx.ownerDb, ctx.config, {
          roles: [{ role: 'hq_admin', centerId: null }],
          mfa: true,
        }),
      );
    });

    it('TC-IMP-010 the import endpoint answers 422 for a zip bomb and records nothing', async () => {
      const bomb = zip([
        {
          name: 'xl/worksheets/sheet1.xml',
          data: Buffer.alloc(70 * 1024 * 1024),
          declaredSize: 10,
        },
      ]);
      const r = await hq.request({
        method: 'POST',
        url: '/api/v1/imports',
        payload: { file_name: 'students.xlsx', content_base64: bomb.toString('base64') },
      });
      expect(r.statusCode).toBe(422);
      expect(r.json<{ code: string }>().code).toBe('xlsx_too_large');
      const n = await ctx.ownerDb.query('SELECT 1 FROM import_batch');
      expect(n.rowCount).toBe(0);
    });
  });
});
