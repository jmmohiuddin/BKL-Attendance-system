import { beforeAll, describe, expect, it } from 'vitest';
import {
  STUDENT_SYMBOLS,
  type RosterResponse,
  type ScanResult,
  type StudentDetail,
} from '@bkl/contracts';
import { rosterValueHash } from '../../core/crypto/index.ts';
import { useTestApp } from '../../core/testing/app.ts';
import {
  createCenter,
  createCredential,
  createDevice,
  createUser,
  getProgram,
} from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';

/**
 * FR-034 / TC-CHD-012 symbol confirmation mode: a student may carry a personal symbol from the
 * fixed, documented set (STUDENT_SYMBOLS, narrowed by the HQ setting `allowed_student_symbols`).
 * In `confirmation_mode = 'symbol'` the station shows that symbol (scan display and offline roster),
 * never a name; the other modes never show it.
 */

/** Local noon zone, so the scan times used below never straddle a business day. */
function noonZone(now = new Date()): string {
  const offset = 12 - now.getUTCHours();
  if (offset === 0) return 'Etc/UTC';
  return offset > 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`;
}

describe('FR-034 student symbol confirmation', () => {
  const ctx = useTestApp();
  let adminId: string;
  let c1: string;
  let c2: string;
  let math: string;
  let lead1: TestSession;
  let lead2: TestSession;
  let staff1: TestSession;
  let n = 0;

  const setSetting = (center: string | null, key: string, value: unknown) =>
    ctx.ownerDb.query(
      `INSERT INTO configuration (center_id, key, value, changed_by, reason)
       VALUES ($1, $2, $3, $4, 'test')`,
      [center, key, JSON.stringify(value), adminId],
    );

  const create = (s: TestSession, body: Record<string, unknown>) =>
    s.request({
      method: 'POST',
      url: '/api/v1/students',
      payload: {
        display_name: `Symbol Student ${++n}`,
        short_display_name: `Sym${n}`,
        center_id: c1,
        programs: [{ program_id: math, start_date: '2026-11-01' }],
        confirm_not_duplicate: true,
        ...body,
      },
    });

  const patch = (s: TestSession, id: string, version: number, body: Record<string, unknown>) =>
    s.request({
      method: 'PATCH',
      url: `/api/v1/students/${id}`,
      payload: { version, ...body },
    });

  const audits = async (id: string) =>
    (
      await ctx.ownerDb.query<{
        action: string;
        before_summary: Record<string, unknown> | null;
        after_summary: Record<string, unknown> | null;
      }>(
        `SELECT action, before_summary, after_summary FROM audit_event
          WHERE object_id = $1 ORDER BY seq`,
        [id],
      )
    ).rows;

  async function station(center: string, mode: 'symbol' | 'short_name' | 'generic') {
    const d = await createDevice(ctx.ownerDb, { centerId: center });
    await setSetting(center, 'confirmation_mode', mode);
    return { deviceId: d.deviceId, token: d.token!, seq: 1 };
  }

  function scan(st: { deviceId: string; token: string; seq: number }, value: string) {
    const eventId = crypto.randomUUID();
    return ctx.app.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: { authorization: `Bearer ${st.token}`, 'idempotency-key': eventId },
      payload: {
        event_id: eventId,
        station_id: st.deviceId,
        occurred_at: new Date().toISOString(),
        sequence: st.seq++,
        value,
      },
    });
  }

  async function newCenterWithStudent(mode: 'symbol' | 'short_name' | 'generic', symbol?: string) {
    const center = (await createCenter(ctx.ownerDb, { timeZone: noonZone() })).centerId;
    await setSetting(center, 'clock_tolerance_s', 3600);
    const st = await station(center, mode);
    const lead = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_lead', centerId: center }],
        mfa: true,
      }),
    );
    const res = await create(lead, {
      center_id: center,
      short_display_name: 'Mitu',
      ...(symbol ? { symbol } : {}),
    });
    expect(res.statusCode, res.body).toBe(201);
    const s = res.json<StudentDetail>();
    const cred = await createCredential(ctx.ownerDb, ctx.config, {
      studentId: s.student_id,
      centerId: center,
      createdBy: adminId,
    });
    return { center, st, studentId: s.student_id, value: cred.value };
  }

  beforeAll(async () => {
    adminId = (
      await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'hq_admin' }], mfa: true })
    ).userId;
    c1 = (await createCenter(ctx.ownerDb, { timeZone: noonZone() })).centerId;
    c2 = (await createCenter(ctx.ownerDb, { timeZone: noonZone() })).centerId;
    math = await getProgram(ctx.ownerDb, 'MATH');
    lead1 = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_lead', centerId: c1 }],
        mfa: true,
      }),
    );
    lead2 = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_lead', centerId: c2 }],
        mfa: true,
      }),
    );
    staff1 = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_staff', centerId: c1 }],
      }),
    );
  });

  it('FR-034 the symbol set is fixed, documented and offered by default in full', async () => {
    expect(STUDENT_SYMBOLS.length).toBeGreaterThanOrEqual(12);
    expect(new Set(STUDENT_SYMBOLS).size).toBe(STUDENT_SYMBOLS.length);
    for (const s of STUDENT_SYMBOLS) expect(s).toMatch(/^[a-z][a-z_]{1,31}$/);
    const { rows } = await ctx.ownerDb.query<{ value: string[] }>(
      `SELECT value FROM configuration WHERE key = 'allowed_student_symbols' AND center_id IS NULL
        AND source = 'seed' ORDER BY seq DESC LIMIT 1`,
    );
    expect(rows[0]!.value).toEqual([...STUDENT_SYMBOLS]);
  });

  it('TC-CHD-012 FR-034 a student is created and updated with a symbol; changes are audited', async () => {
    const res = await create(lead1, { symbol: 'mango' });
    expect(res.statusCode, res.body).toBe(201);
    const s = res.json<StudentDetail>();
    expect(s.symbol).toBe('mango');
    const upd = await patch(lead1, s.student_id, s.version, { symbol: 'boat' });
    expect(upd.statusCode, upd.body).toBe(200);
    expect(upd.json<StudentDetail>().symbol).toBe('boat');
    const cleared = await patch(lead1, s.student_id, upd.json<StudentDetail>().version, {
      symbol: null,
    });
    expect(cleared.statusCode, cleared.body).toBe(200);
    expect(cleared.json<StudentDetail>().symbol).toBeNull();
    const got = await lead1.request({ method: 'GET', url: `/api/v1/students/${s.student_id}` });
    expect(got.json<StudentDetail>().symbol).toBeNull();

    const rows = await audits(s.student_id);
    expect(rows[0]!.after_summary).toMatchObject({ has_symbol: true });
    const changes = rows.filter((r) => r.after_summary && 'symbol' in r.after_summary);
    expect(changes.map((r) => [r.before_summary?.symbol, r.after_summary?.symbol])).toEqual([
      ['mango', 'boat'],
      ['boat', null],
    ]);
  });

  it('FR-034 only symbols of the documented set, and only those HQ allows, are accepted', async () => {
    expect((await create(lead1, { symbol: 'dragon' })).statusCode).toBe(400);
    expect((await create(lead1, { symbol: 'Mango' })).statusCode).toBe(400);

    await setSetting(null, 'allowed_student_symbols', ['mango', 'boat']);
    try {
      const refused = await create(lead1, { symbol: 'sun' });
      expect(refused.statusCode).toBe(422);
      expect(refused.json<{ errors: Array<{ path: string; code?: string }> }>().errors).toEqual([
        expect.objectContaining({ path: 'symbol', code: 'symbol_not_allowed' }),
      ]);
      const ok = await create(lead1, { symbol: 'boat' });
      expect(ok.statusCode, ok.body).toBe(201);
      // An unchanged symbol that HQ later withdrew does not block other edits.
      await setSetting(null, 'allowed_student_symbols', ['mango']);
      const s = ok.json<StudentDetail>();
      const edit = await patch(lead1, s.student_id, s.version, { short_display_name: 'Boaty' });
      expect(edit.statusCode, edit.body).toBe(200);
      expect(edit.json<StudentDetail>().symbol).toBe('boat');
    } finally {
      await setSetting(null, 'allowed_student_symbols', [...STUDENT_SYMBOLS]);
    }
  });

  it('FR-034 API-005 RBAC and center isolation apply to symbol changes', async () => {
    const s = (await create(lead1, { symbol: 'kite' })).json<StudentDetail>();
    expect((await patch(lead2, s.student_id, s.version, { symbol: 'fish' })).statusCode).toBe(404);
    // Center Staff may view students but not edit them (students.write).
    expect((await patch(staff1, s.student_id, s.version, { symbol: 'fish' })).statusCode).toBe(403);
    const got = await staff1.request({ method: 'GET', url: `/api/v1/students/${s.student_id}` });
    expect(got.json<StudentDetail>().symbol).toBe('kite');
  });

  it('TC-CHD-012 FR-034 symbol mode: the scan display shows the symbol, never a name', async () => {
    const { st, value } = await newCenterWithStudent('symbol', 'elephant');
    const r = await scan(st, value);
    expect(r.statusCode, r.body).toBe(200);
    expect(r.json<ScanResult>().display).toEqual({ family: 'youre_in', symbol: 'elephant' });
    expect(r.body).not.toContain('Mitu');
  });

  it('FR-034 symbol mode without a symbol falls back to the generic confirmation', async () => {
    const { st, value } = await newCenterWithStudent('symbol');
    const r = await scan(st, value);
    expect(r.json<ScanResult>().display).toEqual({ family: 'youre_in' });
  });

  it('FR-034 the other modes never show the symbol', async () => {
    const short = await newCenterWithStudent('short_name', 'fish');
    expect((await scan(short.st, short.value)).json<ScanResult>().display).toEqual({
      family: 'youre_in',
      short_name: 'Mitu',
    });
    const generic = await newCenterWithStudent('generic', 'fish');
    expect((await scan(generic.st, generic.value)).json<ScanResult>().display).toEqual({
      family: 'youre_in',
    });
  });

  it('TC-CHD-012 FR-034 the offline roster carries the symbol and a change bumps the roster', async () => {
    const { center, st, studentId, value } = await newCenterWithStudent('symbol', 'duck');
    const roster = async (since?: number) => {
      const r = await ctx.app.inject({
        method: 'GET',
        url: `/api/v1/devices/${st.deviceId}/roster${since === undefined ? '' : `?since_version=${since}`}`,
        headers: { authorization: `Bearer ${st.token}` },
      });
      expect(r.statusCode, r.body).toBe(200);
      return r.json<RosterResponse>();
    };
    const first = await roster();
    const hash = rosterValueHash(Buffer.from(first.hash_salt, 'base64'), value);
    expect(first.items.find((i) => i.value_hash === hash)).toMatchObject({
      student_id: studentId,
      symbol: 'duck',
    });

    const lead = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'center_lead', centerId: center }],
        mfa: true,
      }),
    );
    const cur = (
      await lead.request({ method: 'GET', url: `/api/v1/students/${studentId}` })
    ).json<StudentDetail>();
    const upd = await patch(lead, studentId, cur.version, { symbol: 'rabbit' });
    expect(upd.statusCode, upd.body).toBe(200);
    const delta = await roster(first.version);
    expect(delta.version).toBeGreaterThan(first.version);
    expect(delta.items.find((i) => i.value_hash === hash)).toMatchObject({ symbol: 'rabbit' });
  });
});
