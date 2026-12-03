import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import type {
  ChangedAfterReportingResponse,
  Correction,
  DailyRegisterResponse,
  ExportResource,
  HistoryListResponse,
  ReportingPeriod,
} from '@bkl/contracts';
import type { UserPrincipal } from '../../core/auth/types.ts';
import { scopeFor, withTransaction } from '../../core/db/tx.ts';
import { AppError } from '../../core/errors/problem.ts';
import { computeAccess } from '../../core/rbac/authorize.ts';
import { localDate, previousMonth, zonedLocalToInstant } from '../../core/time/index.ts';
import { useTestApp } from '../../core/testing/app.ts';
import {
  createCenter,
  createStudent,
  createUser,
  type TestUser,
} from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';
import { createExport } from '../reporting/exports.ts';
import { changedAfterReporting } from './changes.ts';

/**
 * Staff-UI gap closure, corrections side:
 *  - UX-024 / TC-UX-007: a staff `add_arrival` may be recorded as assisted; the arrival is the same
 *    record (manual entry) flagged 'assisted' and shown as such in history and the Daily Register;
 *  - FR-090 / TC-COR-006: `/reporting-periods/changes` rows carry the student's name and number,
 *    and the report exports as `changed_after_reporting` (role-gated, scoped, logged, audited).
 */

function noonZone(now = new Date()): string {
  const offset = 12 - now.getUTCHours();
  if (offset === 0) return 'Etc/UTC';
  return offset > 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`;
}
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);

interface Center {
  centerId: string;
  code: string;
  zone: string;
  lead: TestSession;
  staff: TestSession;
}

describe('corrections gap closure (UX-024, FR-090)', () => {
  const ctx = useTestApp();
  let admin: TestUser;
  let hq: TestSession;

  async function newCenter(): Promise<Center> {
    const zone = noonZone();
    const { centerId, code } = await createCenter(ctx.ownerDb, { timeZone: zone });
    await ctx.ownerDb.query(
      `INSERT INTO configuration (center_id, key, value, changed_by) VALUES ($1, 'clock_tolerance_s', '3600', $2)`,
      [centerId, admin.userId],
    );
    const leadUser = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId }],
      mfa: true,
    });
    const staffUser = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_staff', centerId }],
    });
    return {
      centerId,
      code,
      zone,
      lead: await signIn(ctx.app, ctx.ownerDb, leadUser),
      staff: await signIn(ctx.app, ctx.ownerDb, staffUser),
    };
  }

  async function newStudent(c: Center, name: string, number: string | null = null) {
    const { studentId } = await createStudent(ctx.ownerDb, {
      centerId: c.centerId,
      createdBy: admin.userId,
      displayName: name,
    });
    await ctx.ownerDb.query(
      `UPDATE student_center_assignment SET valid_from = '2020-01-01' WHERE student_id = $1`,
      [studentId],
    );
    await ctx.ownerDb.query(
      `UPDATE program_enrollment SET start_date = '2020-01-01' WHERE student_id = $1`,
      [studentId],
    );
    if (number) {
      await ctx.ownerDb.query(`UPDATE student SET student_number = $2 WHERE student_id = $1`, [
        studentId,
        number,
      ]);
    }
    return studentId;
  }

  const correct = (who: TestSession, payload: Record<string, unknown>) =>
    who.request({ method: 'POST', url: '/api/v1/corrections', payload });
  const at = (c: Center, date: string, time: string) => zonedLocalToInstant(date, time, c.zone);
  const today = (c: Center) => localDate(new Date(), c.zone);

  beforeAll(async () => {
    admin = await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'hq_admin' }], mfa: true });
    hq = await signIn(ctx.app, ctx.ownerDb, admin);
  });

  describe('UX-024 assisted manual arrival', () => {
    it('TC-UX-007 UX-024 FR-045 an assisted add_arrival is recorded like any check-in and flagged assisted', async () => {
      const c = await newCenter();
      const helped = await newStudent(c, 'Rafi Helped');
      const plain = await newStudent(c, 'Mina Plain');
      const r = await correct(c.staff, {
        type: 'add_arrival',
        center_id: c.centerId,
        student_id: helped,
        arrival_time: minutesAgo(40).toISOString(),
        reason_code: 'scanner_down',
        assisted: true,
      });
      expect(r.statusCode, r.body).toBe(201);
      const body = r.json<Correction>();
      expect(body).toMatchObject({ type: 'add_arrival', approval_status: 'not_required' });
      expect(body.after).toMatchObject({ assisted: true });
      const plainRes = await correct(c.staff, {
        type: 'add_arrival',
        center_id: c.centerId,
        student_id: plain,
        arrival_time: minutesAgo(40).toISOString(),
        reason_code: 'missed_scan',
      });
      expect(plainRes.statusCode, plainRes.body).toBe(201);

      const events = await ctx.ownerDb.query<{ student_id: string; flags: string[] }>(
        `SELECT student_id, flags FROM attendance_event WHERE center_id = $1`,
        [c.centerId],
      );
      const flagsOf = (id: string) => events.rows.find((e) => e.student_id === id)!.flags;
      expect(flagsOf(helped).sort()).toEqual(['assisted', 'manual']);
      expect(flagsOf(plain)).toEqual(['manual']);

      const history = await c.staff.request({
        method: 'GET',
        url: `/api/v1/history/sessions?center_id=${c.centerId}`,
      });
      expect(history.statusCode, history.body).toBe(200);
      const items = history.json<HistoryListResponse>().items;
      expect(items.find((i) => i.student_id === helped)).toMatchObject({
        assisted: true,
        source_mark: 'manual',
        state: 'open',
      });
      expect(items.find((i) => i.student_id === plain)?.assisted).toBe(false);

      const register = await c.staff.request({
        method: 'GET',
        url: `/api/v1/reports/daily-register?center_id=${c.centerId}&date=${today(c)}`,
      });
      expect(register.statusCode, register.body).toBe(200);
      expect(register.json<DailyRegisterResponse>().totals).toMatchObject({
        visits: 2,
        assisted: 1,
      });
    });

    it('UX-024 assisted must be a boolean and is only accepted on add_arrival (400)', async () => {
      const c = await newCenter();
      const s = await newStudent(c, 'Bad Request');
      const notBool = await correct(c.staff, {
        type: 'add_arrival',
        center_id: c.centerId,
        student_id: s,
        arrival_time: minutesAgo(10).toISOString(),
        reason_code: 'missed_scan',
        assisted: 'yes',
      });
      expect(notBool.statusCode, notBool.body).toBe(400);
      const wrongType = await correct(c.staff, {
        type: 'add_departure',
        session_id: s,
        departure_time: minutesAgo(5).toISOString(),
        version: 1,
        reason_code: 'missed_scan',
        assisted: true,
      });
      expect(wrongType.statusCode, wrongType.body).toBe(400);
    });
  });

  describe('FR-090 changed-after-reporting report and export', () => {
    let c: Center;
    let other: Center;
    let student: string;
    let month: string;
    let correctionId: string;

    beforeAll(async () => {
      c = await newCenter();
      other = await newCenter();
      student = await newStudent(c, 'Ayesha Rahman', '1042');
      month = previousMonth(today(c).slice(0, 7));
      const day = `${month}-10`;
      const visit = await correct(c.lead, {
        type: 'add_arrival',
        center_id: c.centerId,
        student_id: student,
        arrival_time: at(c, day, '09:00').toISOString(),
        departure_time: at(c, day, '10:00').toISOString(),
        reason_code: 'forgot_sheet',
      });
      expect(visit.statusCode, visit.body).toBe(201);
      const lock = await c.lead.request({
        method: 'POST',
        url: `/api/v1/centers/${c.centerId}/reporting-periods/${month}/lock`,
        payload: { version: 1, note: 'AB Report sent' },
      });
      expect(lock.json<ReportingPeriod>().state).toBe('locked');
      const sessionId = visit.json<Correction>().application!.session_id;
      const version = visit.json<Correction>().application!.session_version;
      const late = await correct(c.lead, {
        type: 'replace_time',
        session_id: sessionId,
        departure_time: at(c, day, '10:30').toISOString(),
        version,
        reason_code: 'staff_error',
      });
      expect(late.json<Correction>().approval_status).toBe('pending');
      correctionId = late.json<Correction>().correction_id;
      const ok = await hq.request({
        method: 'POST',
        url: `/api/v1/corrections/${correctionId}/approval`,
        payload: {},
      });
      expect(ok.statusCode, ok.body).toBe(200);
    });

    it('TC-COR-006 FR-090 rows carry the student name and number for readers of attendance', async () => {
      const r = await c.lead.request({
        method: 'GET',
        url: `/api/v1/reporting-periods/changes?center_id=${c.centerId}&month=${month}`,
      });
      expect(r.statusCode, r.body).toBe(200);
      const body = r.json<ChangedAfterReportingResponse>();
      expect(body.items).toHaveLength(1);
      expect(body.items[0]).toMatchObject({
        correction_id: correctionId,
        student_id: student,
        student_display_name: 'Ayesha Rahman',
        student_number: '1042',
        changed_after_reporting: true,
        approval_status: 'approved',
      });
      const viaHq = await hq.request({
        method: 'GET',
        url: `/api/v1/reporting-periods/changes?center_id=${c.centerId}&month=${month}`,
      });
      expect(viaHq.json<ChangedAfterReportingResponse>().items[0]!.student_number).toBe('1042');
    });

    it('FR-090 SEC-006 RBAC: center staff 403, another center 404, month required 400', async () => {
      const staff = await c.staff.request({
        method: 'GET',
        url: `/api/v1/reporting-periods/changes?center_id=${c.centerId}&month=${month}`,
      });
      expect(staff.statusCode).toBe(403);
      const foreign = await other.lead.request({
        method: 'GET',
        url: `/api/v1/reporting-periods/changes?center_id=${c.centerId}&month=${month}`,
      });
      expect(foreign.statusCode).toBe(404);
      const noMonth = await c.lead.request({
        method: 'GET',
        url: `/api/v1/reporting-periods/changes?center_id=${c.centerId}`,
      });
      expect(noMonth.statusCode).toBe(400);
    });

    it('FR-090 without attendance.read the student name and number are withheld', async () => {
      const res = await withTransaction(ctx.appDb, scopeFor([c.centerId], 'test'), (tx) =>
        changedAfterReporting(
          tx,
          { settings: ctx.app.services.settings },
          { centerId: c.centerId, month, limit: 50, showStudent: false },
        ),
      );
      expect(res.items).toHaveLength(1);
      expect(res.items[0]).toMatchObject({
        student_id: student,
        student_display_name: null,
        student_number: null,
      });
    });

    it('TC-COR-006 FR-089 FR-090 the report exports as changed_after_reporting (logged, audited, scoped)', async () => {
      const created = await c.lead.request({
        method: 'POST',
        url: '/api/v1/exports',
        payload: { report: 'changed_after_reporting', center_id: c.centerId, month },
      });
      expect(created.statusCode, created.body).toBe(201);
      const exp = created.json<ExportResource>();
      expect(exp).toMatchObject({
        report: 'changed_after_reporting',
        row_count: 1,
        filters: { month },
        file_name: `${c.code}_changed-after-reporting_${month}.csv`,
      });
      const file = await c.lead.request({
        method: 'GET',
        url: `/api/v1/exports/${exp.export_id}/file`,
      });
      expect(file.statusCode, file.body).toBe(200);
      const lines = file.body.replace(/^﻿/, '').trim().split(/\r\n/);
      expect(lines[0]).toContain('student_name');
      expect(lines[0]).toContain('student_number');
      expect(lines[1]).toContain('Ayesha Rahman');
      expect(lines[1]).toContain('1042');
      expect(lines[1]).toContain(correctionId);
      const audit = await ctx.ownerDb.query(
        `SELECT 1 FROM audit_event WHERE action = 'export.created' AND object_id = $1`,
        [exp.export_id],
      );
      expect(audit.rows).toHaveLength(1);

      const staff = await c.staff.request({
        method: 'POST',
        url: '/api/v1/exports',
        payload: { report: 'changed_after_reporting', center_id: c.centerId, month },
      });
      expect(staff.statusCode).toBe(403);
      const foreign = await other.lead.request({
        method: 'POST',
        url: '/api/v1/exports',
        payload: { report: 'changed_after_reporting', center_id: c.centerId, month },
      });
      expect(foreign.statusCode).toBe(404);
      const noMonth = await c.lead.request({
        method: 'POST',
        url: '/api/v1/exports',
        payload: { report: 'changed_after_reporting', center_id: c.centerId },
      });
      expect(noMonth.statusCode).toBe(400);
    });

    it('FR-090 a month with no late changes exports an empty, non-provisional file', async () => {
      const empty = previousMonth(month);
      const created = await c.lead.request({
        method: 'POST',
        url: '/api/v1/exports',
        payload: { report: 'changed_after_reporting', center_id: c.centerId, month: empty },
      });
      expect(created.statusCode, created.body).toBe(201);
      expect(created.json<ExportResource>()).toMatchObject({ row_count: 0, provisional: false });
    });

    it('FR-090 BR-ATT-027 a pending late change is not listed until approved; the export honours the row cap', async () => {
      const list = async () =>
        (
          await c.lead.request({
            method: 'GET',
            url: `/api/v1/reporting-periods/changes?center_id=${c.centerId}&month=${month}`,
          })
        ).json<ChangedAfterReportingResponse>().items;
      // A visit added to the locked month needs approval: while pending it is not a change yet.
      const day = `${month}-11`;
      const pending = await correct(c.lead, {
        type: 'add_arrival',
        center_id: c.centerId,
        student_id: student,
        arrival_time: at(c, day, '09:00').toISOString(),
        departure_time: at(c, day, '09:45').toISOString(),
        reason_code: 'forgot_sheet',
      });
      expect(pending.statusCode, pending.body).toBe(201);
      expect(pending.json<Correction>().approval_status).toBe('pending');
      expect(await list()).toHaveLength(1);
      const approved = await hq.request({
        method: 'POST',
        url: `/api/v1/corrections/${pending.json<Correction>().correction_id}/approval`,
        payload: {},
      });
      expect(approved.statusCode, approved.body).toBe(200);
      expect((await list()).map((i) => i.correction_id)).toEqual([
        correctionId,
        pending.json<Correction>().correction_id,
      ]);

      // The export reads one bounded page: two changes over a cap of one are refused (422).
      const { rows: leadRow } = await ctx.ownerDb.query<{ user_id: string }>(
        `SELECT r.user_id FROM role_assignment r
          WHERE r.center_id = $1 AND r.role = 'center_lead' LIMIT 1`,
        [c.centerId],
      );
      const roles = [
        { role: 'center_lead' as const, centerId: c.centerId, roleAssignmentId: randomUUID() },
      ];
      const user = {
        kind: 'user',
        userId: leadRow[0]!.user_id,
        roles,
        breakGlass: null,
        access: computeAccess(roles, null),
      } as unknown as UserPrincipal;
      const deps = { db: ctx.appDb, settings: ctx.app.services.settings, config: ctx.config };
      const build = (cap: number) =>
        withTransaction(ctx.appDb, scopeFor([c.centerId], 'test'), (tx) =>
          createExport(
            tx,
            deps,
            user,
            { report: 'changed_after_reporting', center_id: c.centerId, month, format: 'csv' },
            { actorType: 'user', actorId: user.userId },
            new Date(),
            cap,
          ),
        );
      const err = await build(1).catch((e: unknown) => e);
      expect(err).toBeInstanceOf(AppError);
      expect((err as AppError).code).toBe('export_too_large');
      expect((await build(2)).row_count).toBe(2);
    });
  });
});
