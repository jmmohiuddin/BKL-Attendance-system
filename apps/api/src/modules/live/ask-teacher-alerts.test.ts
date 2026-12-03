import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  OUTCOME_FAMILY,
  STATION_LOCAL_FAMILIES,
  type AttentionKind,
  type AttentionListResponse,
  type ScanOutcome,
  type ScanResult,
  type TodayResponse,
} from '@bkl/contracts';
import { useTestApp } from '../../core/testing/app.ts';
import {
  createCenter,
  createCredential,
  createDevice,
  createStudent,
  createUser,
} from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';

/**
 * NFR-071 "Errors raise a staff alert: 100% of Ask-teacher states" (Track 20 USE-005; FR-035,
 * FR-040; TC-CHD-007 evidence for the staff side). Table-driven over every outcome the server maps
 * to the 'ask_teacher' family, plus the station-local states (not saved, assistance, which the
 * station reports with its next heartbeat) and the event-ID conflict (FR-024). Each case must:
 *  - show 'ask teacher' to the child (server outcomes);
 *  - publish a live event to the center's staff screens (SSE feed, same transaction);
 *  - put an item in the center's needs-attention queue and on the Today screen.
 * A new ask_teacher outcome added to OUTCOME_FAMILY without a case here fails the coverage test.
 */

/** Local noon zone, so the scan times used below never straddle a business day. */
function noonZone(now = new Date()): string {
  const offset = 12 - now.getUTCHours();
  if (offset === 0) return 'Etc/UTC';
  return offset > 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`;
}
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000);

interface Station {
  deviceId: string;
  token: string;
  seq: number;
}

interface ServerCase {
  outcome: ScanOutcome;
  kind: AttentionKind;
  /** Arrange the situation; returns the value to scan last (and the scans needed before it). */
  arrange(): Promise<{ value: string; before?: Date[] }>;
}

describe('NFR-071 every Ask-teacher state raises a staff alert', () => {
  const ctx = useTestApp();
  let adminId: string;
  let centerId: string;
  let otherCenterId: string;
  let station: Station;
  let staff: TestSession;

  const setSetting = (center: string, key: string, value: unknown) =>
    ctx.ownerDb.query(
      `INSERT INTO configuration (center_id, key, value, changed_by) VALUES ($1, $2, $3, $4)`,
      [center, key, JSON.stringify(value), adminId],
    );

  async function studentWithCode(center: string) {
    const { studentId } = await createStudent(ctx.ownerDb, {
      centerId: center,
      createdBy: adminId,
    });
    const cred = await createCredential(ctx.ownerDb, ctx.config, {
      studentId,
      centerId: center,
      createdBy: adminId,
    });
    return { studentId, ...cred };
  }

  function scan(value: string, at: Date = new Date(), eventId: string = randomUUID()) {
    return ctx.app.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: { authorization: `Bearer ${station.token}`, 'idempotency-key': eventId },
      payload: {
        event_id: eventId,
        station_id: station.deviceId,
        occurred_at: at.toISOString(),
        sequence: station.seq++,
        value,
      },
    });
  }

  function heartbeat(events: Array<{ type: string; at: string }>) {
    return ctx.app.inject({
      method: 'POST',
      url: `/api/v1/devices/${station.deviceId}/heartbeat`,
      headers: { authorization: `Bearer ${station.token}` },
      payload: {
        app_version: '1.4.0',
        queue_depth: 0,
        persistence_granted: true,
        scanner_mode: 'keyboard_wedge',
        readiness: 'ready',
        device_time: new Date().toISOString(),
        station_events: events,
      },
    });
  }

  async function liveEvents(type: string) {
    const { rows } = await ctx.ownerDb.query<{ data: Record<string, unknown> }>(
      `SELECT data FROM live_feed WHERE center_id = $1 AND event_type = $2 ORDER BY id`,
      [centerId, type],
    );
    return rows.map((r) => r.data);
  }

  async function attention() {
    const r = await staff.request({
      method: 'GET',
      url: `/api/v1/centers/${centerId}/attention?limit=200`,
    });
    expect(r.statusCode, r.body).toBe(200);
    return r.json<AttentionListResponse>();
  }

  async function today() {
    const r = await staff.request({ method: 'GET', url: `/api/v1/centers/${centerId}/today` });
    expect(r.statusCode, r.body).toBe(200);
    return r.json<TodayResponse>();
  }

  const SERVER_CASES: ServerCase[] = [
    {
      outcome: 'unknown',
      kind: 'unknown_code',
      arrange: async () => ({ value: `ZZ${randomUUID().slice(0, 8).toUpperCase()}` }),
    },
    {
      outcome: 'revoked',
      kind: 'rejected_scan',
      arrange: async () => {
        const s = await studentWithCode(centerId);
        await ctx.ownerDb.query(
          `UPDATE scan_credential SET status = 'revoked' WHERE credential_id = $1`,
          [s.credentialId],
        );
        return { value: s.value };
      },
    },
    {
      outcome: 'inactive',
      kind: 'rejected_scan',
      arrange: async () => {
        const s = await studentWithCode(centerId);
        await ctx.ownerDb.query(
          `UPDATE student SET status = 'inactive', inactive_reason = 'Away' WHERE student_id = $1`,
          [s.studentId],
        );
        return { value: s.value };
      },
    },
    {
      outcome: 'other_center',
      kind: 'rejected_scan',
      arrange: async () => ({ value: (await studentWithCode(otherCenterId)).value }),
    },
    {
      outcome: 'checked_out_today',
      kind: 'rejected_scan',
      arrange: async () => {
        // P1 (one visit a day) is set on this center in beforeAll: a return after check-out.
        const s = await studentWithCode(centerId);
        return { value: s.value, before: [minutesAgo(60), minutesAgo(50)] };
      },
    },
  ];

  beforeAll(async () => {
    adminId = (
      await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'hq_admin' }], mfa: true })
    ).userId;
    centerId = (await createCenter(ctx.ownerDb, { timeZone: noonZone() })).centerId;
    otherCenterId = (await createCenter(ctx.ownerDb, { timeZone: noonZone() })).centerId;
    await setSetting(centerId, 'clock_tolerance_s', 3600);
    await setSetting(centerId, 'multi_visit_policy', 'P1');
    const d = await createDevice(ctx.ownerDb, { centerId });
    station = { deviceId: d.deviceId, token: d.token!, seq: 1 };
    staff = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'center_staff', centerId }] }),
    );
  });

  it('NFR-071 TC-CHD-007 the cases below cover every server outcome of the ask_teacher family', () => {
    const askTeacher = (Object.keys(OUTCOME_FAMILY) as ScanOutcome[]).filter(
      (o) => OUTCOME_FAMILY[o] === 'ask_teacher',
    );
    // 'error' is never produced by the server's interpretation (InterpretedOutcome excludes it): a
    // station that cannot save shows 'not saved' and reports it (station-local case below).
    expect(new Set(askTeacher)).toEqual(new Set([...SERVER_CASES.map((c) => c.outcome), 'error']));
    expect(STATION_LOCAL_FAMILIES).toEqual(['not_saved']);
  });

  for (const c of SERVER_CASES) {
    it(`NFR-071 TC-CHD-007 FR-035 FR-040 '${c.outcome}' shows Ask teacher, publishes a live event and raises an attention item`, async () => {
      const { value, before = [] } = await c.arrange();
      for (const at of before) {
        const r = await scan(value, at);
        expect(r.statusCode, r.body).toBe(200);
      }
      const eventId = randomUUID();
      const res = await scan(value, new Date(), eventId);
      expect(res.statusCode, res.body).toBe(200);
      const body = res.json<ScanResult>();
      expect(body.outcome).toBe(c.outcome);
      expect(body.display).toEqual({ family: 'ask_teacher' });

      // Live event to the staff screens (committed with the scan).
      const scans = await liveEvents('scan');
      expect(scans.find((e) => e.scan_id === eventId)).toMatchObject({
        outcome: c.outcome,
        scan_id: eventId,
      });

      // Needs-attention queue and the Today screen.
      const queue = await attention();
      const item = queue.items.find((i) => i.scan_id === eventId);
      expect(item, `${c.outcome} in the attention queue`).toMatchObject({
        kind: c.kind,
        outcome: c.outcome,
        status: 'open',
        fix: 'review_scan',
      });
      const t = await today();
      expect(t.needs_attention.items.some((i) => i.scan_id === eventId)).toBe(true);
      expect(t.status_strip.attention_count).toBe(queue.count);
    });
  }

  it("NFR-071 TC-CHD-007 FR-035 station-local 'not saved' (and a failed save, outcome error) raises an alert through the heartbeat", async () => {
    const at = new Date().toISOString();
    const r = await heartbeat([{ type: 'not_saved', at }]);
    expect(r.statusCode, r.body).toBe(200);
    const queue = await attention();
    const item = queue.items.find(
      (i) => i.kind === 'not_saved' && i.device_id === station.deviceId,
    );
    expect(item).toMatchObject({ status: 'open', fix: 'help_student' });
    const changes = await liveEvents('attention.changed');
    expect(changes.some((e) => e.kind === 'not_saved' || e.item_key === item!.item_key)).toBe(true);
    expect((await today()).needs_attention.items.some((i) => i.item_key === item!.item_key)).toBe(
      true,
    );
  });

  it("NFR-071 FR-011 station-local 'assistance required' (repeated Ask teacher) raises an alert", async () => {
    const r = await heartbeat([{ type: 'assistance_required', at: new Date().toISOString() }]);
    expect(r.statusCode, r.body).toBe(200);
    const item = (await attention()).items.find(
      (i) => i.kind === 'assistance' && i.device_id === station.deviceId,
    );
    expect(item).toMatchObject({ status: 'open', fix: 'help_student' });
  });

  it('NFR-071 FR-024 a reused event ID with different content is refused and raises an alert', async () => {
    const eventId = randomUUID();
    const first = await scan(`ZZ${randomUUID().slice(0, 8).toUpperCase()}`, new Date(), eventId);
    expect(first.statusCode, first.body).toBe(200);
    station.seq--; // same envelope position, different value
    const second = await scan(`ZZ${randomUUID().slice(0, 8).toUpperCase()}`, new Date(), eventId);
    expect(second.statusCode).toBe(422);
    const changes = await liveEvents('attention.changed');
    expect(changes.some((e) => e.scan_id === eventId && e.reason === 'event_id_conflict')).toBe(
      true,
    );
    const item = (await attention()).items.find(
      (i) => i.kind === 'event_id_conflict' && i.subject_id === eventId,
    );
    expect(item).toMatchObject({ status: 'open', fix: 'review_scan' });
  });
});
