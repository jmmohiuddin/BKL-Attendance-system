import { randomBytes, randomUUID } from 'node:crypto';
import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  IMPORT_TEMPLATE_COLUMNS,
  type ImportBatch,
  type ImportDryRunResponse,
} from '@bkl/contracts';
import { useTestApp } from '../../core/testing/app.ts';
import {
  createCenter,
  createDevice,
  createStudent,
  createUser,
} from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';

/**
 * Student import (WP-C7): FR-092 template upload (CSV UTF-8 and .xlsx), FR-093 dry run with
 * row-level errors and a 500-row preview, FR-094 commit as a recorded batch, FR-095 reversal,
 * DATA-015 import_batch, DOC-046 rules (Bangla kept exactly, damaged encoding rejected, Bangla digits
 * converted, duplicates flagged and never merged), HQ only.
 */

type Problem = { code?: string; errors?: Array<{ path: string; code?: string; message: string }> };
type Row = Partial<Record<(typeof IMPORT_TEMPLATE_COLUMNS)[number], string>>;

/** Pronounceable random names keep trigram similarity between generated students low. */
function randomName(): string {
  const syl = [
    'ka',
    'ri',
    'mo',
    'tu',
    'sel',
    'bran',
    'dov',
    'yel',
    'quin',
    'zar',
    'pha',
    'ghu',
    'lim',
    'nox',
  ];
  const word = () => Array.from({ length: 3 }, () => syl[randomBytes(1)[0]! % syl.length]).join('');
  const w = word();
  return `${w[0]!.toUpperCase()}${w.slice(1)} ${word()}`;
}

function csv(rows: Row[], columns: readonly string[] = IMPORT_TEMPLATE_COLUMNS): string {
  const esc = (v: string) => (/[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return [
    columns.join(','),
    ...rows.map((r) => columns.map((c) => esc((r as Record<string, string>)[c] ?? '')).join(',')),
  ].join('\n');
}

async function xlsx(rows: Row[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Students');
  ws.addRow([...IMPORT_TEMPLATE_COLUMNS]);
  for (const r of rows) ws.addRow(IMPORT_TEMPLATE_COLUMNS.map((c) => r[c] ?? ''));
  return Buffer.from(await wb.xlsx.writeBuffer());
}

describe('WP-C7 student import', () => {
  const ctx = useTestApp();
  let hq: TestSession;
  let lead: TestSession;
  let staff: TestSession;
  let hqUserId: string;
  let centerA: { centerId: string; code: string };
  let centerB: { centerId: string; code: string };

  const upload = (s: TestSession, fileName: string, content: Buffer | string) =>
    s.request({
      method: 'POST',
      url: '/api/v1/imports',
      payload: { file_name: fileName, content_base64: Buffer.from(content).toString('base64') },
    });
  const commit = (
    s: TestSession,
    id: string,
    content: Buffer | string,
    extra: Record<string, unknown> = {},
  ) =>
    s.request({
      method: 'POST',
      url: `/api/v1/imports/${id}/commit`,
      payload: { content_base64: Buffer.from(content).toString('base64'), ...extra },
    });
  const goodRow = (center: string, overrides: Row = {}): Row => ({
    center_code: center,
    name_english: randomName(),
    display_name: 'Kid',
    program_math_start: '2026-10-01',
    status: 'Active',
    ...overrides,
  });
  const batchStudents = async (batchId: string) =>
    (
      await ctx.ownerDb.query<{
        student_id: string;
        display_name: string;
        status: string;
        source: string;
      }>(
        'SELECT student_id, display_name, status, source FROM student WHERE import_batch_id = $1 ORDER BY display_name',
        [batchId],
      )
    ).rows;

  beforeAll(async () => {
    centerA = await createCenter(ctx.ownerDb, { code: 'IMPA' });
    centerB = await createCenter(ctx.ownerDb, { code: 'IMPB' });
    const h = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin', centerId: null }],
      mfa: true,
    });
    hqUserId = h.userId;
    hq = await signIn(ctx.app, ctx.ownerDb, h);
    lead = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_lead', centerId: centerA.centerId }],
        mfa: true,
      }),
    );
    staff = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_staff', centerId: centerA.centerId }],
      }),
    );
  });

  describe('TC-IMP-001 / FR-093 dry run', () => {
    it('TC-IMP-001 500 rows with 20 errors: preview, counts and row-level errors; no student created', async () => {
      const rows: Row[] = Array.from({ length: 500 }, (_, i) =>
        goodRow(centerA.code, {
          name_bangla: `ছাত্র ${i}`,
          name_english: randomName(),
          code_value: `IMP${i.toString().padStart(5, '0')}`,
        }),
      );
      const errorRows = new Map<number, string>();
      const breakRow = (i: number, change: Row, code: string) => {
        rows[i] = { ...rows[i], ...change };
        errorRows.set(i + 1, code);
      };
      for (let k = 0; k < 4; k++) breakRow(10 + k, { display_name: '' }, 'required');
      for (let k = 0; k < 4; k++) breakRow(100 + k, { status: 'Transferred' }, 'invalid_status');
      for (let k = 0; k < 4; k++)
        breakRow(200 + k, { program_math_start: '2026-02-30' }, 'invalid_date');
      for (let k = 0; k < 4; k++)
        breakRow(300 + k, { center_code: 'C-09' }, 'center_not_permitted');
      for (let k = 0; k < 4; k++)
        breakRow(400 + k, { code_value: 'bad code!' }, 'invalid_code_format');
      const file = await xlsx(rows);

      const res = await upload(hq, 'roster.xlsx', file);
      expect(res.statusCode, res.body.slice(0, 500)).toBe(201);
      const body = res.json<ImportDryRunResponse>();
      expect(body).toMatchObject({
        status: 'dry_run',
        format: 'xlsx',
        rows_total: 500,
        rows_error: 20,
        rows_ok: 480,
        rows_duplicate: 0,
      });
      expect(body.center_id).toBe(centerA.centerId);
      expect(body.reversible).toBe(false);
      expect(body.preview).toHaveLength(500);
      expect(body.preview[0]).toMatchObject({
        row: 1,
        display_name: 'ছাত্র 0',
        short_display_name: 'Kid',
        programs: ['MATH'],
        code_masked: '•••000',
      });
      for (const [row, code] of errorRows) {
        const r = body.rows.find((x) => x.row === row)!;
        expect(r.outcome).toBe('error');
        expect(r.issues.map((i) => i.code)).toContain(code);
        expect(r.issues[0]!.message).toMatch(new RegExp(`^Row ${row}: `));
      }
      expect(body.rows.find((r) => r.row === 301)!.issues[0]!.message).toBe(
        "Row 301: center 'C-09' not found or not permitted",
      );
      // Nothing written to the register.
      expect(await batchStudents(body.batch_id)).toEqual([]);
      const creds = await ctx.ownerDb.query('SELECT 1 FROM scan_credential');
      expect(creds.rowCount).toBe(0);
      // The stored report holds no names or code values (SEC-030).
      const stored = await ctx.ownerDb.query<{ report: unknown }>(
        'SELECT report FROM import_batch WHERE batch_id = $1',
        [body.batch_id],
      );
      const text = JSON.stringify(stored.rows[0]!.report);
      expect(text).not.toContain('ছাত্র');
      expect(text).not.toContain('IMP00001');
      const audit = await ctx.ownerDb.query<{ action: string }>(
        'SELECT action FROM audit_event WHERE object_id = $1',
        [body.batch_id],
      );
      expect(audit.rows).toEqual([{ action: 'import.dry_run' }]);
    });

    it('FR-092 a file that does not follow the template is rejected with the reason', async () => {
      const res = await upload(hq, 'bad.csv', 'center_code,date_of_birth\nIMPA,2015-01-01\n');
      expect(res.statusCode).toBe(422);
      expect(res.json<Problem>().code).toBe('template_mismatch');
      expect(res.json<Problem>().errors!.map((e) => e.code)).toEqual(
        expect.arrayContaining(['unknown_column', 'missing_column']),
      );
    });

    it('FR-092 only .csv and .xlsx files are accepted; a corrupt .xlsx is refused', async () => {
      expect((await upload(hq, 'roster.pdf', 'x')).statusCode).toBe(400);
      const bad = await upload(hq, 'roster.xlsx', 'not a zip file');
      expect(bad.statusCode).toBe(422);
      expect(bad.json<Problem>().code).toBe('unreadable_file');
    });

    it('DOC-046 the same BKL number or code twice in a file is an error; active rows need a program', async () => {
      const rows = [
        goodRow(centerA.code, { bkl_student_number: 'N-1', code_value: 'DUPCODE1' }),
        goodRow(centerA.code, { bkl_student_number: 'N-1', code_value: 'DUPCODE1' }),
        goodRow(centerA.code, { program_math_start: '' }),
        goodRow(centerA.code, { program_math_start: '', status: 'Inactive' }),
      ];
      const res = await upload(hq, 'dups.csv', csv(rows));
      expect(res.statusCode, res.body).toBe(201);
      const b = res.json<ImportDryRunResponse>();
      expect(b.rows[1]!.issues.map((i) => i.code).sort()).toEqual([
        'duplicate_in_file',
        'duplicate_in_file',
      ]);
      expect(b.rows[2]!.issues.map((i) => i.code)).toEqual(['program_required']);
      expect(b.rows[3]!.outcome).toBe('ok');
    });
  });

  describe('TC-IMP-002 Bangla and encoding', () => {
    it('TC-IMP-002 Bangla names survive a CSV UTF-8 round trip exactly; Bangla digits in dates are converted', async () => {
      const name = 'মোহাম্মদ রাফিউল ইসলাম';
      const rows = [
        goodRow(centerA.code, {
          name_bangla: name,
          name_english: 'Mohammad Rafiul Islam',
          display_name: 'রাফি',
          program_math_start: '২০২৬-১০-০৫',
          bkl_student_number: '১২৩৪',
        }),
      ];
      const file = `\uFEFF${csv(rows)}`;
      const dry = await upload(hq, 'bangla.csv', file);
      expect(dry.statusCode, dry.body).toBe(201);
      const b = dry.json<ImportDryRunResponse>();
      expect(b.rows[0]!.outcome).toBe('ok');
      const done = await commit(hq, b.batch_id, file, { version: b.version });
      expect(done.statusCode, done.body).toBe(200);
      const id = done.json<ImportBatch>().rows[0]!.student_id!;
      const s = await hq.request({ method: 'GET', url: `/api/v1/students/${id}` });
      expect(s.json()).toMatchObject({
        display_name: name,
        display_name_alt: 'Mohammad Rafiul Islam',
        short_display_name: 'রাফি',
        student_number: '1234',
        source: 'import',
      });
      expect(
        s.json<{ enrollments: Array<{ start_date: string }> }>().enrollments[0]!.start_date,
      ).toBe('2026-10-05');
    });

    it("TC-IMP-002 a file with '?' replacement characters in names is rejected as a whole", async () => {
      const rows = [goodRow(centerA.code), goodRow(centerA.code, { name_bangla: '???? ????' })];
      const res = await upload(hq, 'damaged.csv', csv(rows));
      expect(res.statusCode).toBe(422);
      expect(res.json<Problem>().code).toBe('encoding_damaged');
      expect(res.json<Problem>().errors![0]!.message).toBe(
        'Row 2: name contains a replacement character',
      );
      const batches = await ctx.ownerDb.query(
        `SELECT 1 FROM import_batch WHERE file_name = 'damaged.csv'`,
      );
      expect(batches.rowCount).toBe(0);
    });

    it('TC-IMP-002 a file that is not UTF-8 (U+FFFD after decoding) is rejected', async () => {
      const latin1 = Buffer.concat([
        Buffer.from(`${IMPORT_TEMPLATE_COLUMNS.join(',')}\n${centerA.code},,`),
        Buffer.from([0xe0, 0xa6]), // truncated UTF-8 sequence
        Buffer.from(',Name,Kid,2026-10-01,,Active,,\n'),
      ]);
      const res = await upload(hq, 'latin.csv', latin1);
      expect(res.statusCode).toBe(422);
      expect(res.json<Problem>().code).toBe('encoding_damaged');
    });
  });

  describe('TC-IMP-003 / FR-094 / FR-095 commit and reversal', () => {
    it('TC-IMP-003 Center Staff and Center Lead are refused (HQ only)', async () => {
      const file = csv([goodRow(centerA.code)]);
      expect((await upload(staff, 'x.csv', file)).statusCode).toBe(403);
      expect((await upload(lead, 'x.csv', file)).statusCode).toBe(403);
      expect((await lead.request({ method: 'GET', url: '/api/v1/imports' })).statusCode).toBe(403);
    });

    it('TC-IMP-003 the batch is recorded and reversible; reversal removes students without attendance', async () => {
      const rows = [
        goodRow(centerA.code, { code_value: 'REV-001' }),
        goodRow(centerA.code, { code_value: 'REV-002' }),
        goodRow(centerB.code, {
          program_english_start: '2026-09-01',
          status: 'Withdrawn',
          code_value: 'REV-003',
        }),
        goodRow(centerA.code, { status: 'Bogus' }),
      ];
      const file = csv(rows);
      const dry = (await upload(hq, 'batch.csv', file)).json<ImportDryRunResponse>();
      expect(dry.center_id).toBeNull();
      const rosterBefore = await ctx.ownerDb.query<{ version: number }>(
        'SELECT version FROM roster_version WHERE center_id = $1',
        [centerA.centerId],
      );

      // The file must be the one that was checked.
      const other = await commit(hq, dry.batch_id, `${file}\n`);
      expect(other.statusCode).toBe(422);
      expect(other.json<Problem>().code).toBe('file_mismatch');

      const res = await commit(hq, dry.batch_id, file, { version: dry.version });
      expect(res.statusCode, res.body).toBe(200);
      const batch = res.json<ImportBatch>();
      expect(batch).toMatchObject({
        status: 'committed',
        reversible: true,
        rows_total: 4,
        rows_ok: 3,
        rows_error: 1,
        committed_by: hqUserId,
      });
      expect(batch.rows.map((r) => r.outcome)).toEqual([
        'imported',
        'imported',
        'imported',
        'rejected',
      ]);
      expect(batch.file_sha256).toMatch(/^[0-9a-f]{64}$/);
      const students = await batchStudents(dry.batch_id);
      expect(students).toHaveLength(3);
      expect(students.every((s) => s.source === 'import')).toBe(true);
      const withdrawn = students.find((s) => s.status === 'withdrawn')!;
      const wd = await hq.request({
        method: 'GET',
        url: `/api/v1/students/${withdrawn.student_id}`,
      });
      const wdEnrollments = wd.json<{ enrollments: Array<{ status: string }> }>().enrollments;
      expect(wdEnrollments).toHaveLength(2);
      expect(wdEnrollments.every((e) => e.status === 'ended')).toBe(true);
      const rosterAfter = await ctx.ownerDb.query<{ version: number }>(
        'SELECT version FROM roster_version WHERE center_id = $1',
        [centerA.centerId],
      );
      expect(Number(rosterAfter.rows[0]!.version)).toBeGreaterThan(
        Number(rosterBefore.rows[0]!.version),
      );

      // Committing twice is refused.
      const twice = await commit(hq, dry.batch_id, file);
      expect(twice.statusCode).toBe(409);

      // One student gets attendance evidence before the reversal.
      const kept = batch.rows[0]!.student_id!;
      const { deviceId } = await createDevice(ctx.ownerDb, { centerId: centerA.centerId });
      await ctx.ownerDb.query(
        `INSERT INTO raw_scan_event (scan_id, device_id, center_id, student_id, value_masked, occurred_at, sequence, outcome, rule_config_version)
         VALUES ($1, $2, $3, $4, '•••001', now(), 1, 'inactive', 1)`,
        [randomUUID(), deviceId, centerA.centerId, kept],
      );

      const rev = await hq.request({
        method: 'POST',
        url: `/api/v1/imports/${dry.batch_id}/reversal`,
        payload: { version: batch.version, reason: 'Wrong file for the pilot' },
      });
      expect(rev.statusCode, rev.body).toBe(200);
      const reversed = rev.json<ImportBatch>();
      expect(reversed).toMatchObject({ status: 'reversed', reversible: false });
      expect(reversed.rows.map((r) => r.outcome)).toEqual([
        'kept',
        'removed',
        'removed',
        'rejected',
      ]);
      const left = await batchStudents(dry.batch_id);
      expect(left).toEqual([expect.objectContaining({ student_id: kept, status: 'inactive' })]);
      // Codes of removed students are gone; their values can be imported again.
      const codes = await ctx.ownerDb.query(
        `SELECT 1 FROM scan_credential c JOIN credential_assignment ca USING (credential_id) WHERE ca.student_id = $1`,
        [kept],
      );
      expect(codes.rowCount).toBe(1);
      const audit = await ctx.ownerDb.query<{ action: string; reason: string | null }>(
        'SELECT action, reason FROM audit_event WHERE object_id = $1 ORDER BY seq',
        [dry.batch_id],
      );
      expect(audit.rows).toEqual([
        { action: 'import.dry_run', reason: null },
        { action: 'import.committed', reason: null },
        { action: 'import.reversed', reason: 'Wrong file for the pilot' },
      ]);
      const again = await hq.request({
        method: 'POST',
        url: `/api/v1/imports/${dry.batch_id}/reversal`,
        payload: { reason: 'again' },
      });
      expect(again.statusCode).toBe(409);

      // Listing and detail.
      const list = await hq.request({ method: 'GET', url: '/api/v1/imports?status=reversed' });
      expect(
        list.json<{ items: Array<{ batch_id: string }> }>().items.map((i) => i.batch_id),
      ).toContain(dry.batch_id);
      const detail = await hq.request({ method: 'GET', url: `/api/v1/imports/${dry.batch_id}` });
      expect(detail.json<ImportBatch>().rows).toHaveLength(4);
    });

    it('FR-058 / DOC-046 possible duplicates need confirmation and are never merged', async () => {
      const existing = (
        await createStudent(ctx.ownerDb, {
          centerId: centerA.centerId,
          createdBy: hqUserId,
          displayName: 'Rina Akter',
        })
      ).studentId;
      const rows = [
        goodRow(centerA.code, { name_english: 'Rina Akter' }),
        goodRow(centerA.code, { name_english: 'Twin Name' }),
        goodRow(centerA.code, { name_english: 'Twin Name' }),
      ];
      const file = csv(rows);
      const dry = (await upload(hq, 'dups2.csv', file)).json<ImportDryRunResponse>();
      expect(dry.rows_duplicate).toBe(3);
      expect(dry.rows[0]).toMatchObject({ outcome: 'duplicate', duplicate_of: [existing] });
      expect(dry.rows[0]!.issues[0]!.message).toBe(
        `Row 1: may be the same student as ${existing}; confirm or link`,
      );
      expect(dry.rows[1]).toMatchObject({ outcome: 'duplicate', duplicate_rows: [3] });

      const res = await commit(hq, dry.batch_id, file, { confirm_rows: [1, 2] });
      expect(res.statusCode, res.body).toBe(200);
      expect(res.json<ImportBatch>().rows.map((r) => r.outcome)).toEqual([
        'imported',
        'imported',
        'rejected',
      ]);
      const s = await ctx.ownerDb.query<{ status: string }>(
        'SELECT status FROM student WHERE student_id = $1',
        [existing],
      );
      expect(s.rows[0]!.status).toBe('active');
    });

    it('FR-094 codes already in the register are rejected at commit even if added after the dry run', async () => {
      const rows = [goodRow(centerA.code, { code_value: 'LATE-CODE-1' })];
      const file = csv(rows);
      const dry = (await upload(hq, 'late.csv', file)).json<ImportDryRunResponse>();
      expect(dry.rows[0]!.outcome).toBe('ok');
      const someone = (
        await createStudent(ctx.ownerDb, {
          centerId: centerA.centerId,
          createdBy: hqUserId,
          displayName: 'Code Taker',
        })
      ).studentId;
      const linked = await hq.request({
        method: 'POST',
        url: `/api/v1/students/${someone}/credentials`,
        payload: { value: 'LATE-CODE-1' },
      });
      expect(linked.statusCode, linked.body).toBe(201);
      const res = await commit(hq, dry.batch_id, file);
      expect(res.statusCode).toBe(200);
      const b = res.json<ImportBatch>();
      expect(b.rows[0]).toMatchObject({ outcome: 'rejected' });
      expect(b.rows[0]!.issues.map((i) => i.code)).toContain('credential_value_in_use');
    });

    it('DATA-015 / API-008 batch list pages do not skip batches created within the same millisecond', async () => {
      const ids: string[] = [];
      for (const us of ['100', '400', '700']) {
        const r = await ctx.ownerDb.query<{ batch_id: string }>(
          `INSERT INTO import_batch (center_id, file_name, file_sha256, created_by, created_at)
           VALUES ($1, 'same-ms.csv', $2, $3, '2031-01-01T00:00:00.123${us}Z') RETURNING batch_id`,
          [centerA.centerId, randomBytes(32), hqUserId],
        );
        ids.push(r.rows[0]!.batch_id);
      }
      const seen: string[] = [];
      let cursor: string | null = null;
      for (let i = 0; i < 3; i++) {
        const res = await hq.request({
          method: 'GET',
          url: `/api/v1/imports?limit=1${cursor ? `&cursor=${cursor}` : ''}`,
        });
        expect(res.statusCode, res.body).toBe(200);
        const body = res.json<{ items: Array<{ batch_id: string }>; next_cursor: string | null }>();
        seen.push(...body.items.map((b) => b.batch_id));
        cursor = body.next_cursor;
      }
      expect(seen).toEqual([...ids].reverse());

      const forged = Buffer.from(JSON.stringify(['2031-01-01', 'not-a-uuid'])).toString(
        'base64url',
      );
      const bad = await hq.request({ method: 'GET', url: `/api/v1/imports?cursor=${forged}` });
      expect(bad.statusCode).toBe(400);
      const badStudents = await hq.request({
        method: 'GET',
        url: `/api/v1/students?cursor=${forged}`,
      });
      expect(badStudents.statusCode).toBe(400);
    });

    it('FR-059 / FR-094 an Inactive row is imported with a reason; Active rows have none', async () => {
      const rows = [goodRow(centerA.code, { status: 'Inactive' }), goodRow(centerA.code)];
      const file = csv(rows);
      const dry = (await upload(hq, 'inactive.csv', file)).json<ImportDryRunResponse>();
      const res = await commit(hq, dry.batch_id, file);
      expect(res.statusCode, res.body).toBe(200);
      const stored = await ctx.ownerDb.query<{ status: string; inactive_reason: string | null }>(
        'SELECT status, inactive_reason FROM student WHERE import_batch_id = $1 ORDER BY status',
        [dry.batch_id],
      );
      expect(stored.rows).toEqual([
        { status: 'active', inactive_reason: null },
        { status: 'inactive', inactive_reason: 'Imported as inactive' },
      ]);
    });
  });
});
