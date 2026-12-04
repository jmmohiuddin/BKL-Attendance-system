import { randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Credential, StudentDetail } from '@bkl/contracts';
import { localDate } from '../../core/time/index.ts';
import { useTestApp } from '../../core/testing/app.ts';
import {
  createCenter,
  createDevice,
  createUser,
  getProgram,
} from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';

/**
 * End to end through the real scan pipeline (POST /api/v1/scans): students and codes are created only
 * through the register and credential APIs of WP-C5/C6, so these tests prove that a code linked by
 * staff hashes exactly like the same code scanned at a station, and that register states reach the
 * station decision: TC-E2E-009 (new student first day), TC-STU-004 (draft cannot scan), TC-UNK-004
 * (inactive / withdrawn), TC-UNK-003 / TC-CRD-002 (old code rejected after replacement), TC-DEP-002
 * (two codes of one student pair), FR-060 (transfer moves scanning to the new center).
 */

/** A zone where it is about noon now, so test scans never cross a local midnight. */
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
interface ScanResult {
  outcome: string;
}

describe('WP-C5/C6 register to station (end to end)', () => {
  const ctx = useTestApp();
  const zone = noonZone();
  const today = localDate(new Date(), zone);
  let c1: string;
  let c2: string;
  let math: string;
  let english: string;
  let hq: TestSession;
  let lead: TestSession;
  let st1: Station;
  let st2: Station;
  let n = 0;

  const scan = (st: Station, value: string, at = new Date()) => {
    const eventId = randomUUID();
    return ctx.app.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: { authorization: `Bearer ${st.token}`, 'idempotency-key': eventId },
      payload: {
        event_id: eventId,
        station_id: st.deviceId,
        occurred_at: at.toISOString(),
        sequence: st.seq++,
        value,
      },
    });
  };
  const outcome = async (st: Station, value: string, at?: Date) => {
    const r = await scan(st, value, at);
    expect(r.statusCode, r.body).toBe(200);
    return r.json<ScanResult>().outcome;
  };
  const sessions = async (studentId: string) =>
    (
      await ctx.ownerDb.query<{ state: string; center_id: string }>(
        'SELECT state, center_id FROM attendance_session WHERE student_id = $1',
        [studentId],
      )
    ).rows;

  async function addStudent(
    s: TestSession,
    body: Record<string, unknown> = {},
  ): Promise<StudentDetail> {
    const res = await s.request({
      method: 'POST',
      url: '/api/v1/students',
      payload: {
        display_name: `E2E Student ${++n} ${randomUUID().slice(0, 8)}`,
        short_display_name: `Kid${n}`,
        center_id: c1,
        programs: [{ program_id: math, start_date: today }],
        confirm_not_duplicate: true,
        ...body,
      },
    });
    expect(res.statusCode, res.body).toBe(201);
    return res.json<StudentDetail>();
  }
  async function linkCode(s: TestSession, studentId: string, value: string): Promise<Credential> {
    const res = await s.request({
      method: 'POST',
      url: `/api/v1/students/${studentId}/credentials`,
      payload: { value },
    });
    expect(res.statusCode, res.body).toBe(201);
    return res.json<Credential>();
  }

  beforeAll(async () => {
    c1 = (await createCenter(ctx.ownerDb, { code: 'E2E1', timeZone: zone })).centerId;
    c2 = (await createCenter(ctx.ownerDb, { code: 'E2E2', timeZone: zone })).centerId;
    math = await getProgram(ctx.ownerDb, 'MATH');
    english = await getProgram(ctx.ownerDb, 'ENGLISH');
    const h = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin', centerId: null }],
      mfa: true,
    });
    hq = await signIn(ctx.app, ctx.ownerDb, h);
    lead = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_lead', centerId: c1 }],
        mfa: true,
      }),
    );
    for (const c of [c1, c2]) {
      await ctx.ownerDb.query(
        `INSERT INTO configuration (center_id, key, value, changed_by) VALUES ($1, 'clock_tolerance_s', '3600', $2)`,
        [c, h.userId],
      );
    }
    const d1 = await createDevice(ctx.ownerDb, { centerId: c1 });
    const d2 = await createDevice(ctx.ownerDb, { centerId: c2 });
    st1 = { deviceId: d1.deviceId, token: d1.token!, seq: 1 };
    st2 = { deviceId: d2.deviceId, token: d2.token!, seq: 1 };
  });

  it('TC-E2E-009 FR-057 FR-064 a student added and given a code by the Center Lead is checked in by the first scan', async () => {
    const s = await addStudent(lead);
    expect(s.scan_readiness).toEqual({ ready: false, issues: ['no_active_credential'] });
    await linkCode(lead, s.student_id, 'E2E-FIRST-DAY');
    const detail = (
      await lead.request({ method: 'GET', url: `/api/v1/students/${s.student_id}` })
    ).json<StudentDetail>();
    expect(detail.scan_readiness).toEqual({ ready: true, issues: [] });
    expect(await outcome(st1, 'E2E-FIRST-DAY')).toBe('arrival');
    expect(await sessions(s.student_id)).toEqual([{ state: 'open', center_id: c1 }]);
  });

  it('TC-STU-004 FR-062 a draft record cannot scan even with a linked code; staff reason is record incomplete', async () => {
    const draft = await addStudent(lead, { draft: true, programs: [] });
    expect(draft.status).toBe('draft');
    await linkCode(lead, draft.student_id, 'E2E-DRAFT-1');
    expect(await outcome(st1, 'E2E-DRAFT-1')).toBe('inactive');
    expect(await sessions(draft.student_id)).toEqual([]);
    const { rows } = await ctx.ownerDb.query<{ reason: string; rule: string }>(
      `SELECT reason, rule FROM raw_scan_event WHERE student_id = $1`,
      [draft.student_id],
    );
    expect(rows).toEqual([{ reason: 'student_record_incomplete', rule: 'FR-062' }]);
  });

  it('TC-UNK-004 FR-059 Inactive and Withdrawn students create no attendance', async () => {
    const a = await addStudent(lead);
    await linkCode(lead, a.student_id, 'E2E-INACTIVE-1');
    const inactive = await lead.request({
      method: 'PATCH',
      url: `/api/v1/students/${a.student_id}`,
      payload: { version: a.version, status: 'inactive', inactive_reason: 'Long illness' },
    });
    expect(inactive.statusCode, inactive.body).toBe(200);
    expect(await outcome(st1, 'E2E-INACTIVE-1')).toBe('inactive');

    const w = await addStudent(lead);
    await linkCode(lead, w.student_id, 'E2E-WITHDRAWN-1');
    const withdrawn = await lead.request({
      method: 'PATCH',
      url: `/api/v1/students/${w.student_id}`,
      payload: { version: w.version, status: 'withdrawn' },
    });
    expect(withdrawn.statusCode, withdrawn.body).toBe(200);
    // Withdrawal suspends the codes, so the scan is refused at the credential step already.
    expect(['revoked', 'inactive']).toContain(await outcome(st1, 'E2E-WITHDRAWN-1'));
    expect(await sessions(a.student_id)).toEqual([]);
    expect(await sessions(w.student_id)).toEqual([]);
  });

  it('TC-UNK-003 TC-CRD-002 FR-066 after a replacement the old code is rejected and the new card checks in', async () => {
    const s = await addStudent(lead);
    const old = await linkCode(lead, s.student_id, 'E2E-LOST-CARD');
    const res = await lead.request({
      method: 'POST',
      url: `/api/v1/credentials/${old.credential_id}/replacement`,
      payload: { reason: 'lost', generate: true },
    });
    expect(res.statusCode, res.body).toBe(201);
    const issued = res.json<{ issued: Credential }>().issued;
    expect(await outcome(st1, 'E2E-LOST-CARD')).toBe('revoked');
    expect(await sessions(s.student_id)).toEqual([]);
    expect(await outcome(st1, issued.value!)).toBe('arrival');
  });

  it('TC-DEP-002 FR-067 arrival with one code and departure with the other code of the same student pair up', async () => {
    const s = await addStudent(lead, {
      programs: [
        { program_id: math, start_date: today },
        { program_id: english, start_date: today },
      ],
    });
    await linkCode(lead, s.student_id, 'E2E-MATH-SHEET');
    await linkCode(lead, s.student_id, 'E2E-ENGLISH-SHEET');
    expect(await outcome(st1, 'E2E-MATH-SHEET', minutesAgo(50))).toBe('arrival');
    expect(await outcome(st1, 'E2E-ENGLISH-SHEET', minutesAgo(1))).toBe('departure');
    expect(await sessions(s.student_id)).toEqual([{ state: 'closed', center_id: c1 }]);
  });

  it('FR-060 BR-ATT-004 after a transfer the code works at the new center and is refused at the old one', async () => {
    const s = await addStudent(lead);
    await linkCode(lead, s.student_id, 'E2E-TRANSFER-1');
    const moved = await hq.request({
      method: 'POST',
      url: `/api/v1/students/${s.student_id}/transfer`,
      payload: { to_center_id: c2, effective_date: today, reason: 'Moved' },
    });
    expect(moved.statusCode, moved.body).toBe(200);
    expect(await outcome(st1, 'E2E-TRANSFER-1')).toBe('other_center');
    expect(await outcome(st2, 'E2E-TRANSFER-1')).toBe('arrival');
    expect(await sessions(s.student_id)).toEqual([{ state: 'open', center_id: c2 }]);
  });

  it('TC-FR-015 FR-114 with the consent gate on, a student made active before the gate cannot scan', async () => {
    // Made Active (and given a code) while the gate is OFF, with no consent reference on file.
    const s = await addStudent(lead);
    await linkCode(lead, s.student_id, 'E2E-NO-CONSENT');
    const withRef = await addStudent(lead, { consent_reference: 'Form 2026/15' });
    await linkCode(lead, withRef.student_id, 'E2E-WITH-CONSENT');
    const gate = (on: boolean) =>
      hq.request({
        method: 'PATCH',
        url: '/api/v1/settings/global',
        payload: { values: { consent_gate: on }, reason: 'Consent gate scan test' },
      });
    const on = await gate(true);
    expect(on.statusCode, on.body).toBe(200);
    try {
      const r = await scan(st1, 'E2E-NO-CONSENT');
      expect(r.statusCode, r.body).toBe(200);
      expect(
        r.json<{ outcome: string; display: { family: string; short_name?: string } }>(),
      ).toMatchObject({ outcome: 'inactive', display: { family: 'ask_teacher' } });
      expect(r.json<{ display: { short_name?: string } }>().display.short_name).toBeUndefined();
      const raw = await ctx.ownerDb.query<{ outcome: string; reason: string }>(
        'SELECT outcome, reason FROM raw_scan_event WHERE student_id = $1',
        [s.student_id],
      );
      expect(raw.rows).toEqual([{ outcome: 'inactive', reason: 'consent_missing' }]);
      expect(await sessions(s.student_id)).toEqual([]);
      // A student with a consent reference on file is not affected by the gate.
      expect(await outcome(st1, 'E2E-WITH-CONSENT')).toBe('arrival');
    } finally {
      const off = await gate(false);
      expect(off.statusCode, off.body).toBe(200);
    }
    // Gate OFF again: the same student checks in.
    expect(await outcome(st1, 'E2E-NO-CONSENT')).toBe('arrival');
  });
});
