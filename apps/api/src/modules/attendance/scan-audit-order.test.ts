import pg from 'pg';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import type { ScanResult } from '@bkl/contracts';
import { useTestApp } from '../../core/testing/app.ts';
import {
  createCenter,
  createCredential,
  createDevice,
  createStudent,
  createUser,
  type TestUser,
} from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';
import { SYSTEM_SCOPE, withTransaction } from '../../core/db/tx.ts';
import { verifyAuditChain } from '../../core/audit/writer.ts';
import { newId } from './repo.ts';

/**
 * Finding F-3 (NFR-003, NFR-004; FR-102 unchanged): a scan transaction appends its audit entry as its
 * LAST statement, so the center's audit chain head is locked only for the append and the COMMIT. This
 * holds for every scan path that commits: an interpreted scan, a debounce-suppressed read (BR-ATT-016)
 * and a test-card readiness check (FR-010). The entry is still written in the same transaction.
 *
 * The statements are observed on the pg client that ran the scan (only the SQL text, no values).
 */

type Logged = { client: unknown; text: string };

function noonZone(now = new Date()): string {
  const offset = 12 - now.getUTCHours();
  if (offset === 0) return 'Etc/UTC';
  return offset > 0 ? `Etc/GMT-${offset}` : `Etc/GMT+${-offset}`;
}

describe('scan transaction appends its audit entry last (F-3)', () => {
  const ctx = useTestApp();
  let admin: TestUser;
  let lead: TestSession;
  let centerId: string;
  let station: { deviceId: string; token: string; seq: number };
  const logged: Logged[] = [];
  // eslint-disable-next-line @typescript-eslint/unbound-method -- restored as is, always called via apply(this)
  const original = pg.Client.prototype.query;

  beforeAll(async () => {
    admin = await createUser(ctx.ownerDb, ctx.config, { roles: [{ role: 'hq_admin' }], mfa: true });
    centerId = (await createCenter(ctx.ownerDb, { timeZone: noonZone() })).centerId;
    const d = await createDevice(ctx.ownerDb, { centerId });
    station = { deviceId: d.deviceId, token: d.token!, seq: 1 };
    await ctx.ownerDb.query(
      `INSERT INTO configuration (center_id, key, value, changed_by) VALUES ($1, 'clock_tolerance_s', '3600', $2)`,
      [centerId, admin.userId],
    );
    const leadUser = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'center_lead', centerId }],
      mfa: true,
    });
    lead = await signIn(ctx.app, ctx.ownerDb, leadUser);
  });

  beforeEach(() => {
    logged.length = 0;
    const patched = function (this: unknown, ...args: unknown[]) {
      const q = args[0] as string | { text?: string } | undefined;
      const text = typeof q === 'string' ? q : (q?.text ?? '');
      logged.push({ client: this, text });
      return (original as (...a: unknown[]) => unknown).apply(this, args);
    };
    pg.Client.prototype.query = patched as typeof pg.Client.prototype.query;
  });

  afterEach(() => {
    pg.Client.prototype.query = original;
  });

  /** Statements of the transaction (BEGIN..COMMIT) that reserved an audit chain position. */
  function scanTransaction(): string[] {
    const reserve = logged.findIndex((l) => l.text.includes('bkl_audit_chain_reserve'));
    expect(reserve, 'the scan reserved an audit chain position').toBeGreaterThanOrEqual(0);
    const client = logged[reserve]!.client;
    const own = logged.filter((l) => l.client === client).map((l) => l.text.trim());
    const at = own.findIndex((t) => t.includes('bkl_audit_chain_reserve'));
    const begin = own.slice(0, at).findLastIndex((t) => t.startsWith('BEGIN'));
    const commit = own.findIndex((t, i) => i > at && t === 'COMMIT');
    expect(begin).toBeGreaterThanOrEqual(0);
    expect(commit).toBeGreaterThan(at);
    return own.slice(begin, commit + 1);
  }

  function expectAuditLast(tx: string[]): void {
    const at = tx.findIndex((t) => t.includes('bkl_audit_chain_reserve'));
    // Exactly one append, and after it only the INSERT of the row and the COMMIT.
    expect(tx.filter((t) => t.includes('bkl_audit_chain_reserve'))).toHaveLength(1);
    expect(tx.slice(at + 1).map((t) => t.split(/\s+/).slice(0, 3).join(' '))).toEqual([
      'INSERT INTO audit_event',
      'COMMIT',
    ]);
    // The idempotency record is completed before the append (inside the same transaction).
    expect(tx.slice(0, at).some((t) => /idempotency/i.test(t))).toBe(true);
  }

  const post = (payload: Record<string, unknown>) => {
    const eventId = newId();
    return ctx.app.inject({
      method: 'POST',
      url: '/api/v1/scans',
      headers: { authorization: `Bearer ${station.token}`, 'idempotency-key': eventId },
      payload: {
        event_id: eventId,
        station_id: station.deviceId,
        occurred_at: new Date().toISOString(),
        sequence: station.seq++,
        ...payload,
      },
    });
  };

  async function newCredentialValue(): Promise<string> {
    const { studentId } = await createStudent(ctx.ownerDb, {
      centerId,
      createdBy: admin.userId,
      shortName: 'Rafi',
    });
    const { value } = await createCredential(ctx.ownerDb, ctx.config, {
      studentId,
      centerId,
      createdBy: admin.userId,
    });
    return value;
  }

  async function auditOf(eventId: string, action: string) {
    const { rows } = await ctx.ownerDb.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM audit_event
        WHERE action = $1 AND center_id = $2::uuid
          AND (object_id::text = $3::text OR after_summary->>'scan_id' = $3::text)`,
      [action, centerId, eventId],
    );
    return rows[0]!.n;
  }

  it('TC-NFR-002 NFR-004 FR-102 an interpreted scan (arrival) appends scan.recorded last, same transaction', async () => {
    const value = await newCredentialValue();
    logged.length = 0;
    const r = await post({ value });
    expect(r.statusCode).toBe(200);
    const body = r.json<ScanResult>();
    expect(body.outcome).toBe('arrival');
    expectAuditLast(scanTransaction());
    expect(await auditOf(body.event_id, 'scan.recorded')).toBe(1);
  });

  it('TC-NFR-002 NFR-004 BR-ATT-016 a debounce-suppressed read appends scan.recorded last', async () => {
    const value = await newCredentialValue();
    logged.length = 0;
    const r = await post({ value, provisional_outcome: 'suppressed' });
    expect(r.statusCode).toBe(200);
    const body = r.json<ScanResult>();
    expect(body.outcome).toBe('suppressed');
    expectAuditLast(scanTransaction());
    expect(await auditOf(body.event_id, 'scan.recorded')).toBe(1);
  });

  it('TC-NFR-002 NFR-004 FR-010 a test-card readiness check appends station.self_test last', async () => {
    const issued = await lead.request({
      method: 'POST',
      url: `/api/v1/centers/${centerId}/test-card`,
      payload: {},
    });
    expect(issued.statusCode).toBe(201);
    const card = issued.json<{ value: string }>();
    logged.length = 0;
    const r = await post({ value: card.value });
    expect(r.statusCode).toBe(200);
    const body = r.json<ScanResult>();
    expect(body.readiness_check).toBe(true);
    expectAuditLast(scanTransaction());
    expect(await auditOf(body.event_id, 'station.self_test')).toBe(1);
  });

  it('FR-103 the center chain written by those scans verifies', async () => {
    const r = await withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) => verifyAuditChain(tx), {
      readOnly: true,
    });
    expect(r.ok, r.problem ?? '').toBe(true);
    expect(r.chains.some((c) => c.centerId === centerId && c.rows >= 3)).toBe(true);
  });
});
