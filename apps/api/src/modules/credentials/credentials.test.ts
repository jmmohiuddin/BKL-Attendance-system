import { beforeAll, describe, expect, it } from 'vitest';
import type { Credential, CredentialLookupResponse } from '@bkl/contracts';
import { credentialValueHash, encryptString, maskValue } from '../../core/crypto/index.ts';
import { useTestApp } from '../../core/testing/app.ts';
import { createCenter, createStudent, createUser } from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';

/**
 * Scan credentials (WP-C6): FR-064 link, FR-065 states, FR-066 revoke / replace, FR-067 several codes
 * per student, FR-068 opaque cards, DATA-004 assignment history, SEC-005 hashed + encrypted values,
 * FR-003 pattern validation, roster version bumps, RBAC and center isolation.
 */

type Problem = { code?: string; errors?: Array<{ path: string; code?: string; message: string }> };

describe('WP-C6 scan credentials', () => {
  const ctx = useTestApp();
  let c1: string;
  let c2: string;
  let ownerId: string;
  let lead1: TestSession;
  let lead2: TestSession;
  let staff1: TestSession;
  let hq: TestSession;
  let s1: string;
  let s2: string;

  const hash = (v: string) => credentialValueHash(ctx.config.secrets.credentialPepper, v);
  const facts = async (value: string) =>
    (
      await ctx.ownerDb.query<{ credential_status: string; student_id: string | null }>(
        'SELECT credential_status, student_id FROM bkl_scan_credential_facts($1, now())',
        [hash(value)],
      )
    ).rows[0];
  const rosterVersion = async (centerId: string) =>
    Number(
      (
        await ctx.ownerDb.query<{ version: number }>(
          'SELECT version FROM roster_version WHERE center_id = $1',
          [centerId],
        )
      ).rows[0]!.version,
    );
  const link = (s: TestSession, studentId: string, body: Record<string, unknown>) =>
    s.request({ method: 'POST', url: `/api/v1/students/${studentId}/credentials`, payload: body });

  beforeAll(async () => {
    c1 = (await createCenter(ctx.ownerDb, { code: 'CRD1' })).centerId;
    c2 = (await createCenter(ctx.ownerDb, { code: 'CRD2' })).centerId;
    const owner = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin', centerId: null }],
      mfa: true,
    });
    ownerId = owner.userId;
    hq = await signIn(ctx.app, ctx.ownerDb, owner);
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
    s1 = (
      await createStudent(ctx.ownerDb, {
        centerId: c1,
        createdBy: ownerId,
        displayName: 'Code Owner One',
      })
    ).studentId;
    s2 = (
      await createStudent(ctx.ownerDb, {
        centerId: c1,
        createdBy: ownerId,
        displayName: 'Code Owner Two',
      })
    ).studentId;
  });

  describe('TC-CRD-001 / FR-064 / DATA-004 link, revoke, history', () => {
    let first: Credential;

    it('FR-064 links a scanned code: stored hashed and encrypted, listed masked, roster bumped', async () => {
      const before = await rosterVersion(c1);
      const res = await link(lead1, s1, { value: 'WS-100200', input: 'scanned' });
      expect(res.statusCode, res.body).toBe(201);
      first = res.json<Credential>();
      expect(first).toMatchObject({
        student_id: s1,
        center_id: c1,
        status: 'active',
        kind: 'worksheet_code',
        value_masked: '•••200',
      });
      expect(first).not.toHaveProperty('value');
      expect(await rosterVersion(c1)).toBe(before + 1);
      const row = await ctx.ownerDb.query<{ value_hash: Buffer; value_enc: Buffer }>(
        'SELECT value_hash, value_enc FROM scan_credential WHERE credential_id = $1',
        [first.credential_id],
      );
      expect(row.rows[0]!.value_hash.equals(hash('WS-100200'))).toBe(true);
      expect(row.rows[0]!.value_enc.toString('utf8')).not.toContain('WS-100200');
      const audit = await ctx.ownerDb.query<{ after_summary: unknown }>(
        `SELECT after_summary FROM audit_event WHERE object_id = $1`,
        [first.credential_id],
      );
      expect(JSON.stringify(audit.rows)).not.toContain('WS-100200');
      expect((await facts('WS-100200'))!.student_id).toBe(s1);
    });

    it('TC-CRD-001 linking the same code to another student is refused (unique for all time)', async () => {
      const res = await link(lead1, s2, { value: 'WS-100200', input: 'scanned' });
      expect(res.statusCode).toBe(409);
      expect(res.json<Problem>().code).toBe('credential_value_in_use');
      expect(res.json<Problem>().errors![0]!.message).toContain(s1);
    });

    it('FR-003 a value that does not match the configured pattern is refused with the reason', async () => {
      const res = await link(lead1, s1, { value: 'a b', input: 'typed' });
      expect(res.statusCode).toBe(422);
      expect(res.json<Problem>().code).toBe('invalid_code_format');
    });

    it('FR-067 a student can hold several active codes (Math and English worksheets)', async () => {
      const res = await link(lead1, s1, { value: 'WS-100200E', input: 'scanned' });
      expect(res.statusCode, res.body).toBe(201);
      const list = await lead1.request({
        method: 'GET',
        url: `/api/v1/students/${s1}/credentials`,
      });
      expect(
        list.json<{ items: Credential[] }>().items.filter((c) => c.status === 'active'),
      ).toHaveLength(2);
      // TC-DEP-002 support: both codes resolve to the same student.
      expect((await facts('WS-100200E'))!.student_id).toBe(s1);
    });

    it('TC-CRD-001 / TC-UNK-003 revoke blocks the code immediately; the history shows both students', async () => {
      const before = await rosterVersion(c1);
      const res = await lead1.request({
        method: 'POST',
        url: `/api/v1/credentials/${first.credential_id}/revocation`,
        payload: { version: first.version, reason: 'lost' },
      });
      expect(res.statusCode, res.body).toBe(200);
      const revoked = res.json<Credential>();
      expect(revoked.status).toBe('revoked');
      expect(revoked.assignments[0]!.valid_to).not.toBeNull();
      expect(await rosterVersion(c1)).toBe(before + 1);
      const f = await facts('WS-100200');
      expect(f).toMatchObject({ credential_status: 'revoked' });
      // The value is never reused, not even for the same student.
      const reuse = await link(lead1, s2, { value: 'WS-100200', input: 'scanned' });
      expect(reuse.statusCode).toBe(409);
      // Revoked is final.
      const reactivate = await lead1.request({
        method: 'POST',
        url: `/api/v1/credentials/${first.credential_id}/state`,
        payload: { state: 'active', reason: 'found' },
      });
      expect(reactivate.statusCode).toBe(409);
      expect(reactivate.json<Problem>().code).toBe('invalid_credential_transition');
      const audit = await ctx.ownerDb.query<{ action: string; reason: string }>(
        `SELECT action, reason FROM audit_event WHERE object_id = $1 ORDER BY seq`,
        [first.credential_id],
      );
      expect(audit.rows.map((a) => a.action)).toEqual(['credential.linked', 'credential.revoked']);
      expect(audit.rows[1]!.reason).toBe('lost');
    });

    it('DATA-004 a code moved by merge shows both students in its assignment history', async () => {
      const a = (
        await createStudent(ctx.ownerDb, {
          centerId: c1,
          createdBy: ownerId,
          displayName: 'History A',
        })
      ).studentId;
      const b = (
        await createStudent(ctx.ownerDb, {
          centerId: c1,
          createdBy: ownerId,
          displayName: 'History B',
        })
      ).studentId;
      const c = (await link(lead1, b, { value: 'WS-HIST-1', input: 'scanned' })).json<Credential>();
      const m = await hq.request({
        method: 'POST',
        url: `/api/v1/students/${a}/merge`,
        payload: { merged_student_id: b, reason: 'dup' },
      });
      expect(m.statusCode, m.body).toBe(200);
      const list = await lead1.request({ method: 'GET', url: `/api/v1/students/${a}/credentials` });
      const moved = list
        .json<{ items: Credential[] }>()
        .items.find((x) => x.credential_id === c.credential_id)!;
      expect(moved.assignments.map((x) => x.student_id)).toEqual([b, a]);
      expect(moved.assignments[1]!.reason).toBe('merged');
    });
  });

  describe('FR-065 states', () => {
    let c: Credential;

    beforeAll(async () => {
      c = (
        await link(lead1, s2, { value: 'WS-STATE-1', input: 'scanned', activate: false })
      ).json<Credential>();
    });

    it('FR-065 Registered -> Active -> Suspended -> Active -> Retired; invalid moves refused', async () => {
      expect(c.status).toBe('registered');
      const toSuspended = await lead1.request({
        method: 'POST',
        url: `/api/v1/credentials/${c.credential_id}/state`,
        payload: { state: 'suspended', reason: 'x' },
      });
      expect(toSuspended.statusCode).toBe(409);
      for (const state of ['active', 'suspended', 'active', 'retired'] as const) {
        const res = await lead1.request({
          method: 'POST',
          url: `/api/v1/credentials/${c.credential_id}/state`,
          payload: { state, reason: `to ${state}` },
        });
        expect(res.statusCode, `${state}: ${res.body}`).toBe(200);
        expect(res.json<Credential>().status).toBe(state);
      }
      expect((await facts('WS-STATE-1'))!.credential_status).toBe('retired');
    });

    it('FR-065 a stale version is refused', async () => {
      const d = (
        await link(lead1, s2, { value: 'WS-STATE-2', input: 'scanned' })
      ).json<Credential>();
      const res = await lead1.request({
        method: 'POST',
        url: `/api/v1/credentials/${d.credential_id}/state`,
        headers: { 'if-match': String(d.version + 1) },
        payload: { state: 'suspended', reason: 'x' },
      });
      expect(res.statusCode).toBe(409);
      expect(res.json<Problem>().code).toBe('version_mismatch');
    });
  });

  describe('TC-CRD-002 / FR-066 / FR-068 replace and opaque cards', () => {
    it('TC-CRD-002 a generated card is opaque (>= 64 bits) and the old code is rejected', async () => {
      const old = (
        await link(lead1, s2, { value: 'WS-REPL-1', input: 'scanned' })
      ).json<Credential>();
      const res = await lead1.request({
        method: 'POST',
        url: `/api/v1/credentials/${old.credential_id}/replacement`,
        payload: { reason: 'lost', generate: true },
      });
      expect(res.statusCode, res.body).toBe(201);
      const { revoked, issued } = res.json<{ revoked: Credential; issued: Credential }>();
      expect(revoked.status).toBe('revoked');
      expect(issued).toMatchObject({ status: 'active', kind: 'student_card', student_id: s2 });
      // The generated value is returned once, for printing.
      const value = issued.value!;
      expect(value).toMatch(/^[0-9A-Z]+$/);
      expect(value.length * Math.log2(32)).toBeGreaterThanOrEqual(64);
      expect(value).not.toContain('Two');
      expect(issued.assignments[0]!.reason).toBe('lost');
      expect(await facts('WS-REPL-1')).toMatchObject({ credential_status: 'revoked' });
      expect((await facts(value))!.student_id).toBe(s2);
      // Two generated cards differ.
      const other = (await link(lead1, s2, { generate: true })).json<Credential>();
      expect(other.value).not.toBe(value);
    });

    it('FR-066 replacing with a value that is in use leaves the old code untouched', async () => {
      const old = (
        await link(lead1, s2, { value: 'WS-REPL-2', input: 'scanned' })
      ).json<Credential>();
      const res = await lead1.request({
        method: 'POST',
        url: `/api/v1/credentials/${old.credential_id}/replacement`,
        payload: { reason: 'damaged', value: 'WS-100200E', input: 'scanned' },
      });
      expect(res.statusCode).toBe(409);
      expect(await facts('WS-REPL-2')).toEqual({ credential_status: 'active', student_id: s2 });
    });

    it('FR-066 value and generate are mutually exclusive', async () => {
      const res = await link(lead1, s2, { value: 'WS-X', generate: true });
      expect(res.statusCode).toBe(400);
    });
  });

  describe('RBAC, reveal and center isolation (SEC-005, API-005)', () => {
    it('Center Staff cannot link or list codes', async () => {
      expect((await link(staff1, s1, { value: 'WS-STAFF', input: 'scanned' })).statusCode).toBe(
        403,
      );
      expect(
        (await staff1.request({ method: 'GET', url: `/api/v1/students/${s1}/credentials` }))
          .statusCode,
      ).toBe(403);
    });

    it('a Center Lead of another center gets 404 for the student and the credential', async () => {
      expect((await link(lead2, s1, { value: 'WS-OTHER', input: 'scanned' })).statusCode).toBe(404);
      const list = await lead1.request({
        method: 'GET',
        url: `/api/v1/students/${s1}/credentials`,
      });
      const cred = list.json<{ items: Credential[] }>().items.find((c) => c.status === 'active')!;
      const res = await lead2.request({
        method: 'POST',
        url: `/api/v1/credentials/${cred.credential_id}/revocation`,
        payload: { reason: 'lost' },
      });
      expect(res.statusCode).toBe(404);
    });

    it('SEC-005 reveal returns the plain value to a Center Lead and is audited', async () => {
      const res = await lead1.request({
        method: 'GET',
        url: `/api/v1/students/${s1}/credentials?reveal=true`,
      });
      expect(res.statusCode, res.body).toBe(200);
      expect(res.json<{ items: Credential[] }>().items.map((c) => c.value)).toContain('WS-100200E');
      const audit = await ctx.ownerDb.query(
        `SELECT 1 FROM audit_event WHERE action = 'credential.revealed' AND object_id = $1`,
        [s1],
      );
      expect(audit.rowCount).toBe(1);
    });

    it('TC-SEC-004 / UX-023 lookup tells invalid, unknown and found apart without leaking other centers', async () => {
      const invalid = await lead1.request({
        method: 'POST',
        url: '/api/v1/credentials/lookup',
        payload: { center_id: c1, value: '!!', input: 'typed' },
      });
      expect(invalid.json<CredentialLookupResponse>()).toMatchObject({ result: 'invalid' });
      const unknown = await lead1.request({
        method: 'POST',
        url: '/api/v1/credentials/lookup',
        payload: { center_id: c1, value: 'NEVER-SEEN', input: 'typed' },
      });
      expect(unknown.json<CredentialLookupResponse>()).toMatchObject({
        result: 'unknown',
        student: null,
      });
      const found = await lead1.request({
        method: 'POST',
        url: '/api/v1/credentials/lookup',
        payload: { center_id: c1, value: 'WS-100200', input: 'typed' },
      });
      expect(found.json<CredentialLookupResponse>()).toMatchObject({
        result: 'found',
        credential: { status: 'revoked' },
      });
      // TC-UNK-005: a code of C1 looked up at C2 is 'found' but the owner stays hidden.
      const elsewhere = await lead2.request({
        method: 'POST',
        url: '/api/v1/credentials/lookup',
        payload: { center_id: c2, value: 'WS-100200E', input: 'typed' },
      });
      expect(elsewhere.json<CredentialLookupResponse>()).toMatchObject({
        result: 'found',
        student: null,
        owner_outside_scope: true,
      });
      const outOfScope = await lead2.request({
        method: 'POST',
        url: '/api/v1/credentials/lookup',
        payload: { center_id: c1, value: 'WS-100200E', input: 'typed' },
      });
      expect(outOfScope.statusCode).toBe(404);
    });

    it('a center test card value cannot become a student credential', async () => {
      await ctx.ownerDb.query(
        `INSERT INTO center_test_card (center_id, value_hash, value_enc, value_masked, created_by)
         VALUES ($1, $2, $3, $4, $5)`,
        [
          c1,
          hash('TEST-CARD-1'),
          encryptString(ctx.config.secrets.dataEncryptionKey, 'TEST-CARD-1', 'x'),
          maskValue('TEST-CARD-1'),
          ownerId,
        ],
      );
      const res = await link(lead1, s1, { value: 'TEST-CARD-1', input: 'scanned' });
      expect(res.statusCode).toBe(409);
      expect(res.json<Problem>().code).toBe('credential_value_reserved');
    });

    it('FR-064 a withdrawn student cannot receive a code', async () => {
      const w = (
        await createStudent(ctx.ownerDb, {
          centerId: c1,
          createdBy: ownerId,
          displayName: 'Withdrawn',
        })
      ).studentId;
      await ctx.ownerDb.query(`UPDATE student SET status = 'withdrawn' WHERE student_id = $1`, [w]);
      const res = await link(lead1, w, { value: 'WS-WD', input: 'scanned' });
      expect(res.statusCode).toBe(409);
      expect(res.json<Problem>().code).toBe('student_withdrawn');
    });

    it('FR-064 concurrent links of the same value: exactly one succeeds', async () => {
      const results = await Promise.all([
        link(lead1, s1, { value: 'WS-RACE', input: 'scanned' }),
        link(lead1, s2, { value: 'WS-RACE', input: 'scanned' }),
      ]);
      expect(results.map((r) => r.statusCode).sort()).toEqual([201, 409]);
    });
  });
});
