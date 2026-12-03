import { beforeAll, describe, expect, it } from 'vitest';
import {
  ATTENTION_KINDS,
  type AttentionItem,
  type AttentionListResponse,
  type Correction,
  type TodayResponse,
} from '@bkl/contracts';
import { useTestApp } from '../../core/testing/app.ts';
import {
  createCenter,
  createStudent,
  createUser,
  type TestUser,
} from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';

/**
 * FR-040 / FR-050 (staff-UI gap closure): a correction waiting for approval is a Needs-attention
 * item (`pending_approval`, fix `review_approval`) until it is approved or rejected. It can be
 * acknowledged but not dismissed; attention.changed is published live when it is raised and when
 * it leaves the queue. Center isolation: another center's reader gets 404.
 */

type Problem = { code?: string };

function noonZone(now = new Date()): string {
  const offset = 12 - now.getUTCHours();
  if (offset === 0) return 'Etc/UTC';
  return offset > 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`;
}
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);

interface Center {
  centerId: string;
  lead: TestSession;
  staff: TestSession;
}

describe('FR-040 pending approvals in Needs attention', () => {
  const ctx = useTestApp();
  let admin: TestUser;

  async function newCenter(): Promise<Center> {
    const { centerId } = await createCenter(ctx.ownerDb, { timeZone: noonZone() });
    await ctx.ownerDb.query(
      `INSERT INTO configuration (center_id, key, value, changed_by) VALUES ($1, 'clock_tolerance_s', '3600', $2)`,
      [centerId, admin.userId],
    );
    const lead = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId }],
      mfa: true,
    });
    const staff = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_staff', centerId }],
    });
    return {
      centerId,
      lead: await signIn(ctx.app, ctx.ownerDb, lead),
      staff: await signIn(ctx.app, ctx.ownerDb, staff),
    };
  }

  /** A closed visit recorded by the lead, then a void proposed by staff (needs the lead). */
  async function proposeVoid(c: Center): Promise<Correction> {
    const { studentId } = await createStudent(ctx.ownerDb, {
      centerId: c.centerId,
      createdBy: admin.userId,
    });
    const visit = await c.lead.request({
      method: 'POST',
      url: '/api/v1/corrections',
      payload: {
        type: 'add_arrival',
        center_id: c.centerId,
        student_id: studentId,
        arrival_time: minutesAgo(90).toISOString(),
        departure_time: minutesAgo(30).toISOString(),
        reason_code: 'forgot_sheet',
      },
    });
    expect(visit.statusCode, visit.body).toBe(201);
    const app = visit.json<Correction>().application!;
    const proposed = await c.staff.request({
      method: 'POST',
      url: '/api/v1/corrections',
      payload: {
        type: 'void',
        session_id: app.session_id,
        version: app.session_version,
        confirmed: true,
        reason_code: 'staff_error',
      },
    });
    expect(proposed.statusCode, proposed.body).toBe(201);
    const p = proposed.json<Correction>();
    expect(p.approval_status).toBe('pending');
    return p;
  }

  const queue = async (c: Center, who: TestSession = c.staff) => {
    const r = await who.request({
      method: 'GET',
      url: `/api/v1/centers/${c.centerId}/attention?limit=200`,
    });
    expect(r.statusCode, r.body).toBe(200);
    return r.json<AttentionListResponse>();
  };
  const act = (c: Center, subject: string, action: string, who: TestSession = c.staff) =>
    who.request({
      method: 'POST',
      url: `/api/v1/centers/${c.centerId}/attention/pending_approval/${subject}/${action}`,
      payload: { note: 'Seen it' },
    });
  const attentionEvents = async (centerId: string) =>
    (
      await ctx.ownerDb.query<{ data: Record<string, unknown> }>(
        `SELECT data FROM live_feed WHERE center_id = $1 AND event_type = 'attention.changed'
          ORDER BY id`,
        [centerId],
      )
    ).rows.map((r) => r.data);

  beforeAll(async () => {
    admin = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin', centerId: null }],
      mfa: true,
    });
  });

  it('FR-040 FR-050 TC-STF-006 a pending correction is a Needs-attention item with the approvals fix', async () => {
    const c = await newCenter();
    const p = await proposeVoid(c);
    const q = await queue(c);
    const item = q.items.find((i) => i.kind === 'pending_approval');
    expect(item).toMatchObject({
      item_key: `pending_approval:${p.correction_id}`,
      subject_id: p.correction_id,
      status: 'open',
      fix: 'review_approval',
      can_dismiss: false,
      session_id: p.session_id,
      student_id: p.student_id,
      value_masked: null,
    });
    expect(item!.detail).toMatchObject({
      correction_type: 'void',
      approval_reason: 'propose_only',
      approver_roles: ['center_lead'],
    });
    expect(q.counts.pending_approval).toBe(1);

    const today = await c.staff.request({
      method: 'GET',
      url: `/api/v1/centers/${c.centerId}/today`,
    });
    expect(today.statusCode, today.body).toBe(200);
    const t = today.json<TodayResponse>();
    expect(t.needs_attention.items.map((i) => i.item_key)).toContain(
      `pending_approval:${p.correction_id}`,
    );

    const events = await attentionEvents(c.centerId);
    expect(events.at(-1)).toMatchObject({
      kind: 'pending_approval',
      item_key: `pending_approval:${p.correction_id}`,
      change: 'raised',
    });
  });

  it('FR-040 a pending approval can be acknowledged (audited, idempotent) but not dismissed', async () => {
    const c = await newCenter();
    const p = await proposeVoid(c);
    const ack = await act(c, p.correction_id, 'acknowledgement');
    expect(ack.statusCode, ack.body).toBe(200);
    expect(ack.json<AttentionItem>()).toMatchObject({ status: 'acknowledged' });
    expect((await act(c, p.correction_id, 'acknowledgement')).statusCode).toBe(200);
    const audits = await ctx.ownerDb.query(
      `SELECT 1 FROM audit_event WHERE action = 'attention.acknowledged' AND center_id = $1`,
      [c.centerId],
    );
    expect(audits.rowCount).toBe(1);
    const still = (await queue(c)).items.find((i) => i.subject_id === p.correction_id);
    expect(still).toMatchObject({ status: 'acknowledged', can_dismiss: false });

    const dismiss = await act(c, p.correction_id, 'resolution');
    expect(dismiss.statusCode, dismiss.body).toBe(409);
    expect(dismiss.json<Problem>().code).toBe('resolve_via_approval');
    expect((await queue(c)).items.some((i) => i.subject_id === p.correction_id)).toBe(true);
  });

  it('FR-040 FR-050 approval or rejection removes the item and publishes attention.changed', async () => {
    const c = await newCenter();
    const approved = await proposeVoid(c);
    const rejected = await proposeVoid(c);
    expect((await queue(c)).counts.pending_approval).toBe(2);

    const ok = await c.lead.request({
      method: 'POST',
      url: `/api/v1/corrections/${approved.correction_id}/approval`,
      payload: {},
    });
    expect(ok.statusCode, ok.body).toBe(200);
    const no = await c.lead.request({
      method: 'POST',
      url: `/api/v1/corrections/${rejected.correction_id}/rejection`,
      payload: { note: 'Not a mistake' },
    });
    expect(no.statusCode, no.body).toBe(200);

    const q = await queue(c);
    expect(q.items.some((i) => i.kind === 'pending_approval')).toBe(false);
    expect(q.counts.pending_approval ?? 0).toBe(0);
    const resolved = (await attentionEvents(c.centerId)).filter((e) => e['change'] === 'resolved');
    expect(resolved.map((e) => e['item_key']).sort()).toEqual(
      [
        `pending_approval:${approved.correction_id}`,
        `pending_approval:${rejected.correction_id}`,
      ].sort(),
    );
  });

  it('FR-040 SEC-006 another center sees 404, and an unknown correction is 404', async () => {
    const c = await newCenter();
    const other = await newCenter();
    const p = await proposeVoid(c);
    const foreign = await other.lead.request({
      method: 'GET',
      url: `/api/v1/centers/${c.centerId}/attention`,
    });
    expect(foreign.statusCode).toBe(404);
    expect((await act(c, p.correction_id, 'acknowledgement', other.lead)).statusCode).toBe(404);
    expect((await queue(other)).items.some((i) => i.kind === 'pending_approval')).toBe(false);
    expect(
      (await act(c, '00000000-0000-4000-8000-000000000000', 'acknowledgement')).statusCode,
    ).toBe(404);
  });

  it('FR-040 IMP-011 the stored attention kind CHECK equals the contract ATTENTION_KINDS', async () => {
    const { rows } = await ctx.ownerDb.query<{ def: string }>(
      `SELECT pg_get_constraintdef(oid) AS def FROM pg_constraint
        WHERE conname = 'attention_item_kind_check'`,
    );
    expect(rows).toHaveLength(1);
    const stored = [...rows[0]!.def.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]).sort();
    expect(stored).toEqual([...ATTENTION_KINDS].sort());
  });
});
