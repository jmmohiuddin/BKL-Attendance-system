import { beforeAll, describe, expect, it } from 'vitest';
import type { AttendanceSummaryResponse, ExportResource } from '@bkl/contracts';
import { useTestApp } from '../../core/testing/app.ts';
import { createStudent, createUser } from '../../core/testing/factories.ts';
import { localMonth, previousMonth } from '../../core/time/index.ts';
import {
  at,
  seedSession,
  setupCenter,
  type ReportCenter,
} from '../../core/testing/reporting-fixtures.ts';

/**
 * FR-115 / DOC-051: a late correction regenerates the month with revision 2 and the export ledger
 * shows the revision-1 export as "changed after export" (latest_revision 2).
 */
describe('FR-115 export ledger shows a monthly summary changed after export', () => {
  const ctx = useTestApp();
  let a: ReportCenter;
  let incompleteId: string;
  const month = previousMonth(localMonth(new Date(), 'Asia/Dhaka'));
  const d = (day: number) => `${month}-${String(day).padStart(2, '0')}`;

  beforeAll(async () => {
    a = await setupCenter(ctx, { code: 'REVX' });
    const admin = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin' }],
      mfa: true,
    });
    const { studentId } = await createStudent(ctx.ownerDb, {
      centerId: a.centerId,
      createdBy: admin.userId,
      displayName: 'Nadia Sultana',
      shortName: 'Nadia',
    });
    await seedSession(ctx.ownerDb, {
      centerId: a.centerId,
      studentId,
      deviceId: a.deviceId,
      arrival: at(d(4), '10:00'),
      departure: at(d(4), '11:00'),
    });
    incompleteId = (
      await seedSession(ctx.ownerDb, {
        centerId: a.centerId,
        studentId,
        deviceId: a.deviceId,
        arrival: at(d(5), '15:00'),
        departure: null,
        state: 'incomplete',
        flags: ['departure_not_recorded', 'needs_review'],
      })
    ).sessionId;
  });

  const ledger = async () => {
    const r = await a.lead.request({ method: 'GET', url: '/api/v1/exports' });
    expect(r.statusCode, r.body).toBe(200);
    return r.json<{ items: ExportResource[] }>().items;
  };

  it('TC-INT-006 FR-115 DATA-024 export revision 1, late correction, the ledger marks it changed after export (latest revision 2)', async () => {
    const created = await a.lead.request({
      method: 'POST',
      url: '/api/v1/exports',
      payload: { report: 'monthly_summary', center_id: a.centerId, month },
    });
    expect(created.statusCode, created.body).toBe(201);
    const exportId = created.json<ExportResource>().export_id;
    const daily = await a.lead.request({
      method: 'POST',
      url: '/api/v1/exports',
      payload: { report: 'unresolved_visits', center_id: a.centerId },
    });
    expect(daily.statusCode, daily.body).toBe(201);

    let item = (await ledger()).find((e) => e.export_id === exportId)!;
    expect(item.filters).toMatchObject({ month, revision: 1 });
    expect(item).toMatchObject({ latest_revision: 1, changed_after_export: false });
    // Other reports carry no revision status.
    const other = (await ledger()).find((e) => e.report === 'unresolved_visits')!;
    expect(other.changed_after_export).toBeUndefined();
    expect(other.latest_revision).toBeUndefined();

    // Late correction: the missing departure is recorded; the month is regenerated as revision 2.
    const res = await a.lead.request({
      method: 'POST',
      url: `/api/v1/sessions/${incompleteId}/resolution`,
      payload: {
        resolution: 'departure_known',
        departure_time: at(d(5), '16:00').toISOString(),
        source: 'staff',
        reason_code: 'missed_scan',
        version: 1,
      },
    });
    expect(res.statusCode, res.body).toBe(200);
    const summary = await a.lead.request({
      method: 'GET',
      url: `/api/v1/attendance-summaries?center_id=${a.centerId}&month=${month}`,
    });
    expect(summary.json<AttendanceSummaryResponse>().revision).toBe(2);

    item = (await ledger()).find((e) => e.export_id === exportId)!;
    expect(item).toMatchObject({
      filters: { month, revision: 1 },
      latest_revision: 2,
      changed_after_export: true,
    });
    const one = await a.lead.request({ method: 'GET', url: `/api/v1/exports/${exportId}` });
    expect(one.statusCode, one.body).toBe(200);
    expect(one.json<ExportResource>()).toMatchObject({
      latest_revision: 2,
      changed_after_export: true,
    });
  });
});
