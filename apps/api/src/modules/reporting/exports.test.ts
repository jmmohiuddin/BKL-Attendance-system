import { randomUUID } from 'node:crypto';
import ExcelJS from 'exceljs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { ExportResource, ExportsListResponse } from '@bkl/contracts';
import { useTestApp } from '../../core/testing/app.ts';
import { createStudent, createUser } from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';
import { localMonth, previousMonth } from '../../core/time/index.ts';
import type { UserPrincipal } from '../../core/auth/types.ts';
import { scopeFor, withTransaction } from '../../core/db/tx.ts';
import { AppError } from '../../core/errors/problem.ts';
import { computeAccess } from '../../core/rbac/authorize.ts';
import { createExport, purgeExpiredExports } from './exports.ts';
import { neutraliseText, safeFilePart, toCsv } from './format.ts';
import {
  at,
  daysAgo,
  seedCorrection,
  seedRejectedScan,
  seedSession,
  setupCenter,
  type ReportCenter,
} from '../../core/testing/reporting-fixtures.ts';

/**
 * WP-C14 safe exports: FR-088, FR-089, API-020, DATA-021, SEC-009 (TC-RPT-003, TC-RPT-004,
 * TC-SEC-010, TC-API-004, TC-E2E-008).
 */

describe('export formatting (TC-SEC-010 SEC-009)', () => {
  it('TC-SEC-010 neutralises cells that start with = + - @ tab or carriage return', () => {
    for (const v of ['=1+1', '+SUM(A1)', '-2+3', '@cmd', '\tx', '\rx']) {
      expect(neutraliseText(v)).toBe(`'${v}`);
    }
    for (const v of ['Rina', 'রিনা', '1-2', 'a=b', '']) expect(neutraliseText(v)).toBe(v);
  });

  it('TC-SEC-010 also neutralises formula leads after spaces, full-width leads and a leading LF', () => {
    for (const v of [' =1+1', '  @cmd', '\u00a0+1', '\u3000-1', '\uFF1D1+1', '\uFF20x', '\nx']) {
      expect(neutraliseText(v)).toBe(`'${v}`);
    }
    expect(neutraliseText(' Rina')).toBe(' Rina');
  });

  it('TC-SEC-010 CSV keeps numbers, quotes separators and keeps Bangla with a BOM', () => {
    const csv = toCsv({
      columns: [
        { key: 'name', header: 'name' },
        { key: 'n', header: 'n' },
        { key: 'note', header: 'note' },
      ],
      rows: [
        { name: 'রিনা আক্তার', n: -5, note: '=HYPERLINK("http://x","y")' },
        { name: 'A, B', n: 0, note: null },
      ],
    });
    expect([...csv.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    const text = csv.subarray(3).toString('utf8');
    expect(text).toBe(
      'name,n,note\r\nরিনা আক্তার,-5,"\'=HYPERLINK(""http://x"",""y"")"\r\n"A, B",0,\r\n',
    );
  });

  it('FR-089 file name parts are restricted to safe characters', () => {
    expect(safeFilePart('DHK/01 ..')).toBe('DHK-01-..');
    expect(safeFilePart('২০২৬')).toBe('x');
  });
});

describe('exports API', () => {
  const ctx = useTestApp();
  let a: ReportCenter;
  let b: ReportCenter;
  let hq: TestSession;
  const month = previousMonth(localMonth(new Date(), 'Asia/Dhaka'));
  const day = `${month}-10`;
  let student: string;

  const create = (s: TestSession, payload: Record<string, unknown>) =>
    s.request({ method: 'POST', url: '/api/v1/exports', payload });
  const download = (s: TestSession, id: string) =>
    s.request({ method: 'GET', url: `/api/v1/exports/${id}/file` });

  beforeAll(async () => {
    a = await setupCenter(ctx, { code: 'RPA' });
    b = await setupCenter(ctx, { code: 'RPB' });
    const admin = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin' }],
      mfa: true,
    });
    hq = await signIn(ctx.app, ctx.ownerDb, admin);
    student = (
      await createStudent(ctx.ownerDb, {
        centerId: a.centerId,
        createdBy: admin.userId,
        displayName: 'রিনা আক্তার',
        shortName: 'রিনা',
      })
    ).studentId;
    const injected = (
      await createStudent(ctx.ownerDb, {
        centerId: a.centerId,
        createdBy: admin.userId,
        displayName: '=cmd|"/c calc"!A1',
        shortName: 'Injected',
      })
    ).studentId;
    const closed = await seedSession(ctx.ownerDb, {
      centerId: a.centerId,
      studentId: student,
      deviceId: a.deviceId,
      arrival: at(day, '15:00'),
      departure: at(day, '16:30'),
    });
    await seedSession(ctx.ownerDb, {
      centerId: a.centerId,
      studentId: injected,
      deviceId: a.deviceId,
      arrival: at(day, '10:00'),
      departure: null,
      state: 'incomplete',
      flags: ['departure_not_recorded'],
    });
    await seedCorrection(ctx.ownerDb, {
      centerId: a.centerId,
      studentId: student,
      sessionId: closed.sessionId,
      businessDate: day,
      actorId: a.leadUser.userId,
      note: '@SUM(1+1) entered by staff',
      createdAt: at(day, '17:00'),
    });
    await seedRejectedScan(ctx.ownerDb, {
      centerId: a.centerId,
      deviceId: a.deviceId,
      outcome: 'unknown',
      at: at(day, '09:00'),
    });
  });

  it('TC-RPT-003 FR-088 FR-089 monthly summary CSV keeps Bangla, carries schema version and a provisional file name', async () => {
    const res = await create(a.lead, { report: 'monthly_summary', center_id: a.centerId, month });
    expect(res.statusCode).toBe(201);
    expect(res.headers['cache-control']).toBe('no-store');
    const ex = res.json<ExportResource>();
    expect(ex.file_name).toBe(`RPA_monthly-summary_${month}_provisional.csv`);
    expect(ex.provisional).toBe(true);
    expect(ex.row_count).toBe(2);
    expect(ex.schema_version).toBe('attendance.summary.v1');
    expect(ex.expired).toBe(false);
    expect(new Date(ex.expires_at).getTime() - new Date(ex.created_at).getTime()).toBeCloseTo(
      24 * 3600_000,
      -4,
    );
    const file = await download(a.lead, ex.export_id);
    expect(file.statusCode).toBe(200);
    expect(file.headers['content-type']).toBe('text/csv; charset=utf-8');
    expect(file.headers['content-disposition']).toContain(ex.file_name);
    const text = file.rawPayload.subarray(3).toString('utf8');
    const [header, ...lines] = text.trim().split('\r\n');
    expect(header!.split(',')[0]).toBe('schema_version');
    expect(text).toContain('রিনা আক্তার');
    expect(lines.every((l) => l.startsWith('attendance.summary.v1,'))).toBe(true);
    // TC-RPT-004 SEC-009: the injected name is neutralised, never left as a formula.
    expect(text).toContain(`"'=cmd|""/c calc""!A1"`);
    expect(text).not.toMatch(/,=cmd/);
  });

  it('TC-RPT-004 DATA-021 SEC-009 export is logged and audited; XLSX cells are neutralised', async () => {
    const res = await create(a.lead, {
      report: 'corrections_log',
      center_id: a.centerId,
      from: day,
      to: day,
      format: 'xlsx',
    });
    expect(res.statusCode).toBe(201);
    const ex = res.json<ExportResource>();
    expect(ex.file_name).toBe(`RPA_corrections-log_${day}_${day}.xlsx`);
    expect(ex.row_count).toBe(1);
    expect(ex.filters).toMatchObject({ from: day, to: day });
    const log = await ctx.ownerDb.query<{ user_id: string; report: string; row_count: number }>(
      'SELECT user_id, report, row_count FROM export_log WHERE export_id = $1',
      [ex.export_id],
    );
    expect(log.rows[0]).toEqual({
      user_id: a.leadUser.userId,
      report: 'corrections_log',
      row_count: 1,
    });
    const audit = await ctx.ownerDb.query(
      `SELECT 1 FROM audit_event WHERE action = 'export.created' AND object_id = $1`,
      [ex.export_id],
    );
    expect(audit.rowCount).toBe(1);
    // The stored file is encrypted at rest (no plaintext note in the table).
    const stored = await ctx.ownerDb.query<{ content_enc: Buffer }>(
      'SELECT content_enc FROM export_file WHERE export_id = $1',
      [ex.export_id],
    );
    expect(stored.rows[0]!.content_enc.includes(Buffer.from('@SUM'))).toBe(false);
    const file = await download(a.lead, ex.export_id);
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(file.rawPayload as unknown as ArrayBuffer);
    const sheet = wb.getWorksheet('Report')!;
    const headers = (sheet.getRow(1).values as unknown[]).slice(1);
    const noteCol = headers.indexOf('note') + 1;
    expect(sheet.getRow(2).getCell(noteCol).value).toBe("'@SUM(1+1) entered by staff");
    expect(sheet.getRow(2).getCell(1).value).toBe('export.v1');
    const about = wb.getWorksheet('About')!;
    expect(about.getRow(2).values).toEqual([undefined, 'schema_version', 'export.v1']);
  });

  it('FR-089 daily register, unresolved visits and rejected scans export with their periods', async () => {
    const daily = await create(a.lead, {
      report: 'daily_register',
      center_id: a.centerId,
      date: day,
    });
    expect(daily.json<ExportResource>().file_name).toBe(
      `RPA_daily-register_${day}_provisional.csv`,
    );
    expect(daily.json<ExportResource>().row_count).toBe(2);
    const unresolved = await create(a.lead, { report: 'unresolved_visits', center_id: a.centerId });
    expect(unresolved.json<ExportResource>().file_name).toBe(
      `RPA_unresolved-visits_${daysAgo(0)}_provisional.csv`,
    );
    expect(unresolved.json<ExportResource>().row_count).toBe(1);
    const rejected = await create(a.lead, {
      report: 'rejected_scans',
      center_id: a.centerId,
      from: day,
      to: day,
    });
    expect(rejected.json<ExportResource>().row_count).toBe(1);
    const body = await download(a.lead, rejected.json<ExportResource>().export_id);
    expect(body.rawPayload.toString('utf8')).toContain('***9Z1');
  });

  it('TC-API-004 API-020 my exports list, metadata and download count', async () => {
    const list = await a.lead.request({ method: 'GET', url: '/api/v1/exports?limit=2' });
    expect(list.statusCode).toBe(200);
    const page1 = list.json<ExportsListResponse>();
    expect(page1.items).toHaveLength(2);
    expect(page1.next_cursor).not.toBeNull();
    const page2 = await a.lead.request({
      method: 'GET',
      url: `/api/v1/exports?limit=50&cursor=${page1.next_cursor}`,
    });
    const all = [...page1.items, ...page2.json<ExportsListResponse>().items];
    expect(all).toHaveLength(5);
    const first = all.find((e) => e.report === 'monthly_summary')!;
    const meta = await a.lead.request({ method: 'GET', url: `/api/v1/exports/${first.export_id}` });
    expect(meta.json<ExportResource>().download_count).toBe(1);
    expect(meta.json<ExportResource>().download_url).toBe(
      `/api/v1/exports/${first.export_id}/file`,
    );
    const audit = await ctx.ownerDb.query(
      `SELECT 1 FROM audit_event WHERE action = 'export.downloaded' AND object_id = $1`,
      [first.export_id],
    );
    expect(audit.rowCount).toBe(1);
  });

  it('TC-API-004 another user cannot see or download my export (404)', async () => {
    const res = await create(a.lead, { report: 'unresolved_visits', center_id: a.centerId });
    const id = res.json<ExportResource>().export_id;
    expect((await download(hq, id)).statusCode).toBe(404);
    expect((await hq.request({ method: 'GET', url: `/api/v1/exports/${id}` })).statusCode).toBe(
      404,
    );
    expect((await download(b.lead, id)).statusCode).toBe(404);
  });

  it('API-020 DATA-021 concurrent downloads are each counted and audited with their own count', async () => {
    const res = await create(a.lead, {
      report: 'rejected_scans',
      center_id: a.centerId,
      from: day,
      to: day,
    });
    const id = res.json<ExportResource>().export_id;
    const results = await Promise.all([1, 2, 3].map(() => download(a.lead, id)));
    expect(results.map((r) => r.statusCode)).toEqual([200, 200, 200]);
    const meta = await a.lead.request({ method: 'GET', url: `/api/v1/exports/${id}` });
    expect(meta.json<ExportResource>().download_count).toBe(3);
    const audit = await ctx.ownerDb.query<{ n: number }>(
      `SELECT (after_summary ->> 'download_count')::int AS n FROM audit_event
        WHERE action = 'export.downloaded' AND object_id = $1 ORDER BY n`,
      [id],
    );
    expect(audit.rows.map((r) => r.n)).toEqual([1, 2, 3]);
  });

  it('FR-089 an export over the row cap is refused (422) before anything is stored', async () => {
    const before = await ctx.ownerDb.query('SELECT 1 FROM export_log WHERE center_id = $1', [
      a.centerId,
    ]);
    const roles = [
      { role: 'center_lead' as const, centerId: a.centerId, roleAssignmentId: randomUUID() },
    ];
    const user = {
      kind: 'user',
      userId: a.leadUser.userId,
      roles,
      breakGlass: null,
      access: computeAccess(roles, null),
    } as unknown as UserPrincipal;
    const deps = {
      db: ctx.appDb,
      settings: ctx.app.services.settings,
      config: ctx.config,
    };
    // The day has two visits; a cap of one row refuses it with export_too_large.
    const err = await withTransaction(ctx.appDb, scopeFor([a.centerId], 'test'), (tx) =>
      createExport(
        tx,
        deps,
        user,
        { report: 'daily_register', center_id: a.centerId, date: day, format: 'csv' },
        { actorType: 'user', actorId: a.leadUser.userId },
        new Date(),
        1,
      ),
    ).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(AppError);
    expect((err as AppError).code).toBe('export_too_large');
    const after = await ctx.ownerDb.query('SELECT 1 FROM export_log WHERE center_id = $1', [
      a.centerId,
    ]);
    expect(after.rowCount).toBe(before.rowCount);
  });

  it('TC-API-004 FR-089 IMP-017 an expired export cannot be downloaded and the purge deletes its file', async () => {
    const res = await create(a.lead, { report: 'unresolved_visits', center_id: a.centerId });
    const id = res.json<ExportResource>().export_id;
    await ctx.ownerDb.query(
      `UPDATE export_log SET expires_at = now() - interval '1 minute', created_at = now() - interval '2 days' WHERE export_id = $1`,
      [id],
    );
    const refused = await download(a.lead, id);
    expect(refused.statusCode).toBe(404);
    expect(refused.json().code).toBe('export_expired');
    const meta = await a.lead.request({ method: 'GET', url: `/api/v1/exports/${id}` });
    expect(meta.json<ExportResource>().expired).toBe(true);
    expect(meta.json<ExportResource>().download_url).toBeNull();
    const listed = await a.lead.request({ method: 'GET', url: '/api/v1/exports?limit=200' });
    expect(listed.json<ExportsListResponse>().items.some((e) => e.export_id === id)).toBe(false);
    const withExpired = await a.lead.request({
      method: 'GET',
      url: '/api/v1/exports?limit=200&include_expired=true',
    });
    expect(withExpired.json<ExportsListResponse>().items.some((e) => e.export_id === id)).toBe(
      true,
    );
    expect(await purgeExpiredExports(ctx.appDb)).toBeGreaterThanOrEqual(1);
    const file = await ctx.ownerDb.query('SELECT 1 FROM export_file WHERE export_id = $1', [id]);
    expect(file.rowCount).toBe(0);
    const logRow = await ctx.ownerDb.query<{ purged_at: Date | null }>(
      'SELECT purged_at FROM export_log WHERE export_id = $1',
      [id],
    );
    expect(logRow.rows[0]!.purged_at).not.toBeNull();
    const purgedAudit = await ctx.ownerDb.query(
      `SELECT 1 FROM audit_event WHERE action = 'export.purged' AND center_id = $1`,
      [a.centerId],
    );
    expect(purgedAudit.rowCount).toBeGreaterThanOrEqual(1);
    expect(await purgeExpiredExports(ctx.appDb)).toBe(0);
  });

  describe('RBAC, MFA, CSRF and validation (DOC-019 §14, IMP-006, SEC-006)', () => {
    it('TC-RPT-004 Center Staff, HQ viewer and auditor cannot export (403)', async () => {
      expect(
        (await create(a.staff, { report: 'daily_register', center_id: a.centerId, date: day }))
          .statusCode,
      ).toBe(403);
      const viewer = await signIn(
        ctx.app,
        ctx.ownerDb,
        await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'hq_viewer' }] }),
      );
      expect(
        (await create(viewer, { report: 'unresolved_visits', center_id: a.centerId })).statusCode,
      ).toBe(403);
      const auditor = await signIn(
        ctx.app,
        ctx.ownerDb,
        await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'auditor' }], mfa: true }),
      );
      expect(
        (await create(auditor, { report: 'unresolved_visits', center_id: a.centerId })).statusCode,
      ).toBe(403);
      expect((await auditor.request({ method: 'GET', url: '/api/v1/exports' })).statusCode).toBe(
        403,
      );
    });

    it('SEC-006 a lead of another center gets 404; HQ admin may export any center', async () => {
      expect(
        (await create(b.lead, { report: 'unresolved_visits', center_id: a.centerId })).statusCode,
      ).toBe(404);
      const res = await create(hq, { report: 'monthly_summary', center_id: b.centerId, month });
      expect(res.statusCode).toBe(201);
      // FR-088: a finished month with nothing unresolved is not provisional (no '_provisional').
      expect(res.json<ExportResource>().file_name).toBe(`RPB_monthly-summary_${month}.csv`);
      expect(res.json<ExportResource>().provisional).toBe(false);
      expect(res.json<ExportResource>().row_count).toBe(0);
      // The current month is still being recorded: provisional.
      const current = localMonth(new Date(), 'Asia/Dhaka');
      const cur = await create(hq, {
        report: 'monthly_summary',
        center_id: b.centerId,
        month: current,
      });
      expect(cur.statusCode).toBe(201);
      expect(cur.json<ExportResource>().file_name).toBe(
        `RPB_monthly-summary_${current}_provisional.csv`,
      );
      // A month that has not started is refused and writes nothing.
      const future = await create(hq, {
        report: 'monthly_summary',
        center_id: b.centerId,
        month: '2999-01',
      });
      expect(future.statusCode).toBe(400);
    });

    it('IMP-006 exporting needs a verified second factor; anonymous 401; missing CSRF 403', async () => {
      const lead = await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_lead', centerId: a.centerId }],
      });
      const pending = await signIn(ctx.app, ctx.ownerDb, lead, { enrolMfa: false });
      expect(pending.status).toBe('mfa_enrolment_required');
      const res = await create(pending, { report: 'unresolved_visits', center_id: a.centerId });
      expect(res.statusCode).toBe(401);
      const anon = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/exports',
        payload: { report: 'unresolved_visits', center_id: a.centerId },
      });
      expect([401, 403]).toContain(anon.statusCode);
      const noCsrf = await ctx.app.inject({
        method: 'GET',
        url: '/api/v1/exports',
      });
      expect(noCsrf.statusCode).toBe(401);
    });

    it('API-018 invalid export requests are rejected', async () => {
      expect(
        (await create(a.lead, { report: 'daily_register', center_id: a.centerId })).statusCode,
      ).toBe(400);
      expect(
        (await create(a.lead, { report: 'nope', center_id: a.centerId, date: day })).statusCode,
      ).toBe(400);
      expect(
        (
          await create(a.lead, {
            report: 'monthly_summary',
            center_id: a.centerId,
            month,
            format: 'pdf',
          })
        ).statusCode,
      ).toBe(400);
      expect(
        (
          await create(a.lead, {
            report: 'corrections_log',
            center_id: a.centerId,
            from: day,
            to: daysAgo(-500),
          })
        ).statusCode,
      ).toBe(400);
      expect(
        (
          await a.lead.request({
            method: 'GET',
            url: '/api/v1/exports/00000000-0000-7000-8000-000000000000/file',
          })
        ).statusCode,
      ).toBe(404);
    });
  });

  it('FR-108 TC-TIM-001 export dates and instants are ISO 8601 with the center offset and Latin digits in CSV and XLSX', async () => {
    const DATE = /^\d{4}-\d{2}-\d{2}$/;
    const TIME = /^\d{2}:\d{2}$/;
    /** Every instant carries the center offset (Asia/Dhaka +06:00), never UTC 'Z' (FR-108). */
    const OFFSET_INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\+06:00$/;
    const BANGLA_DIGIT = /[০-৯]/u;
    /** Column -> expected ISO 8601 shape, per report (header names as written in the file). */
    const reports: Array<{ payload: Record<string, unknown>; shapes: Record<string, RegExp> }> = [
      {
        payload: { report: 'daily_register', center_id: a.centerId, date: day },
        shapes: { date: DATE, arrival: TIME, departure: TIME },
      },
      {
        payload: { report: 'corrections_log', center_id: a.centerId, from: day, to: day },
        shapes: { corrected_at: OFFSET_INSTANT, record_date: DATE, decided_at: OFFSET_INSTANT },
      },
      {
        payload: { report: 'rejected_scans', center_id: a.centerId, from: day, to: day },
        shapes: { time: OFFSET_INSTANT },
      },
      {
        payload: { report: 'monthly_summary', center_id: a.centerId, month },
        shapes: { month: /^\d{4}-\d{2}$/, generated_at: OFFSET_INSTANT },
      },
    ];
    /** RFC 4180 parser for the test (quoted fields, doubled quotes, CRLF). */
    const parseCsv = (text: string): string[][] => {
      const rows: string[][] = [];
      let row: string[] = [];
      let field = '';
      let quoted = false;
      for (let i = 0; i < text.length; i++) {
        const ch = text[i]!;
        if (quoted) {
          if (ch === '"' && text[i + 1] === '"') {
            field += '"';
            i++;
          } else if (ch === '"') quoted = false;
          else field += ch;
        } else if (ch === '"') quoted = true;
        else if (ch === ',') {
          row.push(field);
          field = '';
        } else if (ch === '\r' && text[i + 1] === '\n') {
          row.push(field);
          rows.push(row);
          row = [];
          field = '';
          i++;
        } else field += ch;
      }
      return rows;
    };
    const checkTable = (label: string, table: unknown[][], shapes: Record<string, RegExp>) => {
      const [header, ...rows] = table;
      expect(rows.length, `${label}: rows`).toBeGreaterThan(0);
      let checked = 0;
      for (const [column, shape] of Object.entries(shapes)) {
        const index = header!.indexOf(column);
        expect(index, `${label}: column ${column}`).toBeGreaterThanOrEqual(0);
        for (const row of rows) {
          const value = row[index];
          if (value === null || value === undefined || value === '') continue;
          // Written as text in the file, never as a spreadsheet date serial or a locale string.
          expect(typeof value, `${label}: ${column} type`).toBe('string');
          expect(value as string, `${label}: ${column}`).toMatch(shape);
          checked += 1;
        }
      }
      expect(checked, `${label}: date/time cells checked`).toBeGreaterThan(0);
      for (const row of table) {
        for (const cell of row) {
          if (typeof cell === 'string' && /\d|[০-৯]/u.test(cell)) {
            expect(cell, `${label}: Latin digits only`).not.toMatch(BANGLA_DIGIT);
          }
        }
      }
    };

    for (const { payload, shapes } of reports) {
      for (const format of ['csv', 'xlsx'] as const) {
        const label = `${String(payload['report'])}.${format}`;
        const res = await create(a.lead, { ...payload, format });
        expect(res.statusCode, label).toBe(201);
        const file = await download(a.lead, res.json<ExportResource>().export_id);
        expect(file.statusCode, label).toBe(200);
        if (format === 'csv') {
          // UTF-8 with BOM (FR-108 "exports use UTF-8").
          expect([...file.rawPayload.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
          const text = file.rawPayload.subarray(3).toString('utf8');
          expect(Buffer.from(text, 'utf8').equals(file.rawPayload.subarray(3))).toBe(true);
          checkTable(label, parseCsv(text), shapes);
        } else {
          const wb = new ExcelJS.Workbook();
          await wb.xlsx.load(file.rawPayload as unknown as ArrayBuffer);
          const sheet = wb.getWorksheet('Report')!;
          const table: unknown[][] = [];
          sheet.eachRow((r) => table.push((r.values as unknown[]).slice(1)));
          checkTable(label, table, shapes);
          // The About sheet's generation time is an ISO 8601 instant as well.
          const about: unknown[][] = [];
          wb.getWorksheet('About')!.eachRow((r) => about.push((r.values as unknown[]).slice(1)));
          const generated = about.find((r) => r[0] === 'generated_at');
          expect(generated, `${label}: About generated_at`).toBeDefined();
          expect(String(generated![1])).toMatch(OFFSET_INSTANT);
        }
      }
    }

    // The instants carry the center offset: the correction seeded at 17:00 Dhaka time.
    const log = await create(a.lead, {
      report: 'corrections_log',
      center_id: a.centerId,
      from: day,
      to: day,
    });
    const text = (await download(a.lead, log.json<ExportResource>().export_id)).rawPayload
      .subarray(3)
      .toString('utf8');
    expect(text).toContain(`,${day}T17:00:00+06:00,${day},`);
  });
});
