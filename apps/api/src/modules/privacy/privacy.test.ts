import { createHash, randomUUID } from 'node:crypto';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  accessExportSchema,
  type AccessExport,
  type AnonymisationResult,
  type ConsentReport,
  type PrivacyRequest,
  type RetentionPoliciesResponse,
  type RetentionRun,
} from '@bkl/contracts';
import { SESSION_COOKIE } from '../../core/auth/session.ts';
import { SYSTEM_SCOPE, withTransaction } from '../../core/db/tx.ts';
import { verifyAuditChain } from '../../core/audit/writer.ts';
import { useTestApp } from '../../core/testing/app.ts';
import {
  createCenter,
  createCredential,
  createDevice,
  createStudent,
  createUser,
} from '../../core/testing/factories.ts';
import { signIn, type TestSession } from '../../core/testing/session.ts';
import { anonymisedToken } from './anonymise.ts';
import { retentionDeps } from './index.ts';
import { runRetention, scheduledRunDue } from './retention.ts';

/**
 * WP-C15 privacy operations: data-subject request log (FR-113, NFR-061, TC-NFR-025), access export
 * (SEC-037, TC-SEC-034, TC-FR-014), anonymisation (FR-113, DATA-010, TC-DATA-010, TC-BR-004),
 * consent-reference data check (FR-114, NFR-057, TC-NFR-022, TC-FR-015) and retention jobs (DATA-019,
 * NFR-060, NFR-109, OPS-027, TC-NFR-024, TC-OPS-024, TC-NFR-055).
 */

type Problem = { code?: string; type?: string; status?: number };

describe('WP-C15 privacy operations', () => {
  const ctx = useTestApp();
  let c1: string;
  let c2: string;
  let hqId: string;
  let hq: TestSession;
  let tech: TestSession;
  let lead1: TestSession;
  let lead2: TestSession;
  let device1: string;
  let s1: string;
  let s2: string;
  let s1Credential: string;

  const insertScan = async (o: {
    centerId: string;
    deviceId: string;
    studentId?: string | null;
    outcome?: string;
    occurredAt?: Date;
    recordedAt?: Date;
    offline?: boolean;
    clockOffsetS?: number | null;
  }) => {
    const id = randomUUID();
    const occurred = o.occurredAt ?? new Date();
    await ctx.ownerDb.query(
      `INSERT INTO raw_scan_event (scan_id, device_id, center_id, student_id, value_masked, occurred_at,
                                   recorded_at, received_at, sequence, outcome, rule_config_version,
                                   offline, clock_offset_s)
       VALUES ($1, $2, $3, $4, '***123', $5, $6, $6, $7, $8, 1, $9, $10)`,
      [
        id,
        o.deviceId,
        o.centerId,
        o.studentId ?? null,
        occurred,
        o.recordedAt ?? occurred,
        Math.floor(Math.random() * 1e9),
        o.outcome ?? 'unknown',
        o.offline ?? false,
        o.clockOffsetS ?? null,
      ],
    );
    return id;
  };

  const register = (s: TestSession, body: Record<string, unknown>) =>
    s.request({ method: 'POST', url: '/api/v1/privacy-requests', payload: body });

  const auditActions = async (objectId: string) =>
    (
      await ctx.ownerDb.query<{ action: string }>(
        `SELECT action FROM audit_event WHERE object_id = $1 ORDER BY seq`,
        [objectId],
      )
    ).rows.map((r) => r.action);

  beforeAll(async () => {
    c1 = (await createCenter(ctx.ownerDb)).centerId;
    c2 = (await createCenter(ctx.ownerDb)).centerId;
    const hqUser = await createUser(ctx.ownerDb, ctx.config, {
      roles: [{ role: 'hq_admin', centerId: null }],
      mfa: true,
    });
    hqId = hqUser.userId;
    hq = await signIn(ctx.app, ctx.ownerDb, hqUser);
    tech = await signIn(
      ctx.app,
      ctx.ownerDb,
      await createUser(ctx.ownerDb, ctx.config, {
        roles: [{ role: 'technical_admin', centerId: null }],
        mfa: true,
      }),
    );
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
    device1 = (await createDevice(ctx.ownerDb, { centerId: c1 })).deviceId;
    s1 = (
      await createStudent(ctx.ownerDb, {
        centerId: c1,
        createdBy: hqId,
        displayName: 'Rahim Uddin',
        shortName: 'Rahim',
      })
    ).studentId;
    s2 = (
      await createStudent(ctx.ownerDb, {
        centerId: c1,
        createdBy: hqId,
        displayName: 'Other Child',
        shortName: 'Other',
      })
    ).studentId;
    await ctx.ownerDb.query(
      `UPDATE student SET consent_reference = 'FORM-2026-001', student_number = 'BKL-9001' WHERE student_id = $1`,
      [s1],
    );
    s1Credential = (
      await createCredential(ctx.ownerDb, ctx.config, {
        studentId: s1,
        centerId: c1,
        createdBy: hqId,
      })
    ).credentialId;
    await createCredential(ctx.ownerDb, ctx.config, {
      studentId: s2,
      centerId: c1,
      createdBy: hqId,
    });
    await insertScan({ centerId: c1, deviceId: device1, studentId: s1, outcome: 'inactive' });
    await insertScan({ centerId: c1, deviceId: device1, studentId: s2, outcome: 'inactive' });
  });

  describe('data-subject request log (FR-113, NFR-061, TC-NFR-025)', () => {
    it('TC-NFR-025 registers a request with a due date 30 days after receipt and audits it', async () => {
      const received = new Date(Date.now() - 2 * 86_400_000);
      const res = await register(hq, {
        student_id: s1,
        type: 'access',
        requester: 'guardian',
        request_reference: 'LETTER-17',
        received_at: received.toISOString(),
        note: 'Guardian asked for a copy',
      });
      expect(res.statusCode, res.body).toBe(201);
      const body = res.json<PrivacyRequest>();
      expect(res.headers.location).toBe(`/api/v1/privacy-requests/${body.request_id}`);
      expect(body).toMatchObject({
        status: 'open',
        center_id: c1,
        overdue: false,
        export_count: 0,
      });
      expect(new Date(body.due_at).getTime() - new Date(body.received_at).getTime()).toBe(
        30 * 86_400_000,
      );
      expect(await auditActions(body.request_id)).toEqual(['privacy.request_registered']);
    });

    it('TC-NFR-025 marks an open request past its due date as overdue and filters by it', async () => {
      const res = await register(hq, {
        student_id: s2,
        type: 'rectification',
        requester: 'student',
        request_reference: 'OLD-1',
        received_at: new Date(Date.now() - 40 * 86_400_000).toISOString(),
      });
      expect(res.statusCode, res.body).toBe(201);
      const id = res.json<PrivacyRequest>().request_id;
      expect(res.json<PrivacyRequest>().overdue).toBe(true);
      const list = await hq.request({
        method: 'GET',
        url: '/api/v1/privacy-requests?overdue=true',
      });
      expect(list.statusCode).toBe(200);
      const ids = list.json<{ items: PrivacyRequest[] }>().items.map((i) => i.request_id);
      expect(ids).toContain(id);
      const notOverdue = await hq.request({
        method: 'GET',
        url: '/api/v1/privacy-requests?overdue=false',
      });
      expect(
        notOverdue.json<{ items: PrivacyRequest[] }>().items.map((i) => i.request_id),
      ).not.toContain(id);
    });

    it('TC-NFR-025 FR-113 a request is registered once: concurrent duplicates give one 201 and one 409', async () => {
      const body = {
        student_id: s2,
        type: 'access',
        requester: 'guardian',
        request_reference: 'DUP-LETTER-5',
      };
      const results = await Promise.all([
        register(hq, body),
        register(hq, { ...body, request_reference: 'dup-letter-5' }),
      ]);
      expect(results.map((r) => r.statusCode).sort()).toEqual([201, 409]);
      const dup = results.find((r) => r.statusCode === 409)!;
      expect(dup.json<Problem>().code).toBe('privacy_request_duplicate');
      const rows = await ctx.ownerDb.query(
        `SELECT 1 FROM privacy_request WHERE lower(request_reference) = 'dup-letter-5'`,
      );
      expect(rows.rowCount).toBe(1);
    });

    it('rejects a receipt date in the future (400), unknown students (404) and unknown fields (400)', async () => {
      const future = await register(hq, {
        student_id: s1,
        type: 'access',
        requester: 'guardian',
        request_reference: 'X',
        received_at: new Date(Date.now() + 86_400_000).toISOString(),
      });
      expect(future.statusCode).toBe(400);
      const unknown = await register(hq, {
        student_id: randomUUID(),
        type: 'access',
        requester: 'guardian',
        request_reference: 'X',
      });
      expect(unknown.statusCode).toBe(404);
      const extra = await register(hq, {
        student_id: s1,
        type: 'access',
        requester: 'guardian',
        request_reference: 'X',
        name: 'not allowed',
      });
      expect(extra.statusCode).toBe(400);
    });

    it('RBAC: center lead and technical administrator get 403; missing CSRF gets 403', async () => {
      const body = {
        student_id: s1,
        type: 'access',
        requester: 'guardian',
        request_reference: 'R',
      };
      expect((await register(lead1, body)).statusCode).toBe(403);
      expect((await register(tech, body)).statusCode).toBe(403);
      expect(
        (await lead1.request({ method: 'GET', url: '/api/v1/privacy-requests' })).statusCode,
      ).toBe(403);
      const noCsrf = await ctx.app.inject({
        method: 'POST',
        url: '/api/v1/privacy-requests',
        headers: { cookie: `${SESSION_COOKIE}=${hq.cookie}` },
        payload: body,
      });
      expect(noCsrf.statusCode).toBe(403);
      expect(noCsrf.json<Problem>().code).toBe('csrf');
      const anon = await ctx.app.inject({ method: 'GET', url: '/api/v1/privacy-requests' });
      expect(anon.statusCode).toBe(401);
    });

    it('returns 404 for an unknown request id', async () => {
      const res = await hq.request({
        method: 'GET',
        url: `/api/v1/privacy-requests/${randomUUID()}`,
      });
      expect(res.statusCode).toBe(404);
    });
  });

  describe('access export (SEC-037, TC-SEC-034, TC-FR-014)', () => {
    let requestId: string;

    beforeAll(async () => {
      const res = await register(hq, {
        student_id: s1,
        type: 'access',
        requester: 'guardian',
        request_reference: 'ACCESS-1',
      });
      requestId = res.json<PrivacyRequest>().request_id;
    });

    it('TC-FR-014 completing as exported before an export exists is refused (409 export_missing)', async () => {
      const res = await hq.request({
        method: 'POST',
        url: `/api/v1/privacy-requests/${requestId}/completion`,
        payload: { outcome: 'exported', version: 1 },
      });
      expect(res.statusCode).toBe(409);
      expect(res.json<Problem>().code).toBe('export_missing');
    });

    it('TC-SEC-034 exports the child record with masked codes and nothing about other students', async () => {
      const res = await hq.request({
        method: 'POST',
        url: `/api/v1/privacy-requests/${requestId}/access-export`,
        payload: {},
      });
      expect(res.statusCode, res.body).toBe(200);
      expect(res.headers['content-disposition']).toContain('privacy-access-export_');
      expect(res.headers['cache-control']).toBe('no-store');
      const bundle = accessExportSchema.parse(res.json<AccessExport>());
      expect(bundle.student).toMatchObject({ student_id: s1, display_name: 'Rahim Uddin' });
      expect(bundle.credentials.length).toBe(1);
      expect(JSON.stringify(bundle.credentials)).not.toMatch(/value_enc|value_hash/);
      expect(bundle.scans.length).toBe(1);
      expect(bundle.privacy_requests.map((p) => p.request_id)).toContain(requestId);
      const text = JSON.stringify(bundle);
      expect(text).not.toContain(s2);
      expect(text).not.toContain('Other Child');
      const log = await ctx.ownerDb.query<{
        report: string;
        format: string;
        user_id: string;
        file_sha256: Buffer;
      }>(
        `SELECT report, format, user_id, file_sha256 FROM export_log WHERE report = 'privacy_access_export'`,
      );
      expect(log.rows.map(({ file_sha256: _h, ...r }) => r)).toEqual([
        { report: 'privacy_access_export', format: 'json', user_id: hqId },
      ]);
      // The delivered file is exactly the one whose hash was logged.
      expect(createHash('sha256').update(res.rawPayload).digest('hex')).toBe(
        log.rows[0]!.file_sha256.toString('hex'),
      );
      expect(await auditActions(requestId)).toEqual([
        'privacy.request_registered',
        'privacy.access_exported',
      ]);
    });

    it('TC-FR-014 completes after the export; version mismatch 409; a second completion is 409', async () => {
      const stale = await hq.request({
        method: 'POST',
        url: `/api/v1/privacy-requests/${requestId}/completion`,
        payload: { outcome: 'exported', version: 99 },
      });
      expect(stale.statusCode).toBe(409);
      expect(stale.json<Problem>().code).toBe('version_mismatch');
      const current = (
        await hq.request({ method: 'GET', url: `/api/v1/privacy-requests/${requestId}` })
      ).json<PrivacyRequest>();
      expect(current.export_count).toBe(1);
      const done = await hq.request({
        method: 'POST',
        url: `/api/v1/privacy-requests/${requestId}/completion`,
        payload: { outcome: 'exported', outcome_note: 'Sent by post', version: current.version },
      });
      expect(done.statusCode, done.body).toBe(200);
      expect(done.json<PrivacyRequest>()).toMatchObject({
        status: 'completed',
        outcome: 'exported',
      });
      const again = await hq.request({
        method: 'POST',
        url: `/api/v1/privacy-requests/${requestId}/completion`,
        payload: { outcome: 'no_change', version: done.json<PrivacyRequest>().version },
      });
      expect(again.statusCode).toBe(409);
      expect(again.json<Problem>().code).toBe('request_closed');
    });

    it('refuses an access export for a non-access request (409 not_access_request)', async () => {
      const r = await register(hq, {
        student_id: s2,
        type: 'erasure',
        requester: 'guardian',
        request_reference: 'E-0',
      });
      const id = r.json<PrivacyRequest>().request_id;
      const res = await hq.request({
        method: 'POST',
        url: `/api/v1/privacy-requests/${id}/access-export`,
        payload: {},
      });
      expect(res.statusCode).toBe(409);
      expect(res.json<Problem>().code).toBe('not_access_request');
      const wrongOutcome = await hq.request({
        method: 'POST',
        url: `/api/v1/privacy-requests/${id}/completion`,
        payload: { outcome: 'rectified', version: 1 },
      });
      expect(wrongOutcome.statusCode).toBe(409);
      expect(wrongOutcome.json<Problem>().code).toBe('outcome_not_allowed');
      const rejected = await hq.request({
        method: 'POST',
        url: `/api/v1/privacy-requests/${id}/rejection`,
        payload: { outcome_note: 'Counsel advised retention obligation applies', version: 1 },
      });
      expect(rejected.statusCode, rejected.body).toBe(200);
      expect(rejected.json<PrivacyRequest>()).toMatchObject({
        status: 'rejected',
        outcome: 'rejected',
      });
      expect(await auditActions(id)).toEqual([
        'privacy.request_registered',
        'privacy.request_rejected',
      ]);
    });

    it("TC-SEC-034 FR-113 includes a correction that targets only one of the child's scans, masking other children", async () => {
      const child = (
        await createStudent(ctx.ownerDb, {
          centerId: c1,
          createdBy: hqId,
          displayName: 'Scan Target Child',
          shortName: 'Target',
        })
      ).studentId;
      // Withdrawn, so that the per-center consent counts of the later tests are unchanged.
      await ctx.ownerDb.query(`UPDATE student SET status = 'withdrawn' WHERE student_id = $1`, [
        child,
      ]);
      const scanId = await insertScan({
        centerId: c1,
        deviceId: device1,
        studentId: child,
        outcome: 'inactive',
      });
      const { rows } = await ctx.ownerDb.query<{ correction_id: string }>(
        `INSERT INTO correction (center_id, type, target_ids, student_id, before_value, after_value,
                                 reason_code, note, actor_id, approval_status, period_state)
         VALUES ($1, 'convert_repeat', ARRAY[$2::uuid], NULL, $3::jsonb, '{}'::jsonb, 'other',
                 'Scan reviewed by the center lead', $4, 'not_required', 'open')
         RETURNING correction_id`,
        [c1, scanId, JSON.stringify({ compared_with: s2 }), hqId],
      );
      const reg = await register(hq, {
        student_id: child,
        type: 'access',
        requester: 'guardian',
        request_reference: 'ACCESS-SCAN-1',
      });
      const res = await hq.request({
        method: 'POST',
        url: `/api/v1/privacy-requests/${reg.json<PrivacyRequest>().request_id}/access-export`,
        payload: {},
      });
      expect(res.statusCode, res.body).toBe(200);
      const bundle = accessExportSchema.parse(res.json<AccessExport>());
      const correction = bundle.corrections.find((c) => c.correction_id === rows[0]!.correction_id);
      expect(correction).toBeDefined();
      expect(correction!.before_value).toEqual({ compared_with: '[other student]' });
      expect(JSON.stringify(bundle)).not.toContain(s2);
    });
  });

  describe('anonymisation (FR-113, DATA-010, TC-DATA-010, TC-BR-004)', () => {
    let subject: string;
    let erasureId: string;

    beforeAll(async () => {
      subject = (
        await createStudent(ctx.ownerDb, {
          centerId: c1,
          createdBy: hqId,
          displayName: 'Karim Hasan',
          shortName: 'Karim',
        })
      ).studentId;
      await ctx.ownerDb.query(
        `UPDATE student SET consent_reference = 'FORM-77', student_number = 'BKL-7777' WHERE student_id = $1`,
        [subject],
      );
      await createCredential(ctx.ownerDb, ctx.config, {
        studentId: subject,
        centerId: c1,
        createdBy: hqId,
      });
      await insertScan({
        centerId: c1,
        deviceId: device1,
        studentId: subject,
        outcome: 'inactive',
      });
      const r = await register(hq, {
        student_id: subject,
        type: 'erasure',
        requester: 'guardian',
        request_reference: 'ERASE-1',
      });
      erasureId = r.json<PrivacyRequest>().request_id;
    });

    const anonymise = (body: Record<string, unknown>, id = erasureId) =>
      hq.request({
        method: 'POST',
        url: `/api/v1/privacy-requests/${id}/anonymisation`,
        payload: body,
      });

    it('TC-BR-004 refuses while the student is still active (409 student_active)', async () => {
      const res = await anonymise({
        counsel_reference: 'CNSL-1',
        confirm_student_id: subject,
        version: 1,
      });
      expect(res.statusCode).toBe(409);
      expect(res.json<Problem>().code).toBe('student_active');
    });

    it('refuses a confirmation that does not match the student (422)', async () => {
      await ctx.ownerDb.query(`UPDATE student SET status = 'withdrawn' WHERE student_id = $1`, [
        subject,
      ]);
      const res = await anonymise({
        counsel_reference: 'CNSL-1',
        confirm_student_id: s1,
        version: 1,
      });
      expect(res.statusCode).toBe(422);
    });

    it('refuses anonymisation on an access request (409 not_erasure_request) and for a lead (403)', async () => {
      const r = await register(hq, {
        student_id: subject,
        type: 'access',
        requester: 'guardian',
        request_reference: 'A-2',
      });
      const id = r.json<PrivacyRequest>().request_id;
      const res = await anonymise(
        { counsel_reference: 'CNSL-1', confirm_student_id: subject, version: 1 },
        id,
      );
      expect(res.statusCode).toBe(409);
      expect(res.json<Problem>().code).toBe('not_erasure_request');
      const lead = await lead1.request({
        method: 'POST',
        url: `/api/v1/privacy-requests/${erasureId}/anonymisation`,
        payload: { counsel_reference: 'CNSL-1', confirm_student_id: subject, version: 1 },
      });
      expect(lead.statusCode).toBe(403);
    });

    it('TC-DATA-010 removes the name, keeps the internal id and attendance, revokes codes, audits', async () => {
      const res = await anonymise({
        counsel_reference: 'CNSL-1',
        confirm_student_id: subject,
        version: 1,
      });
      expect(res.statusCode, res.body).toBe(200);
      const out = res.json<AnonymisationResult>();
      expect(out).toMatchObject({
        student_id: subject,
        revoked_credentials: 1,
        ended_enrollments: 1,
      });
      expect(out.request).toMatchObject({
        status: 'completed',
        outcome: 'anonymised',
        counsel_reference: 'CNSL-1',
      });
      const st = await ctx.ownerDb.query(
        `SELECT display_name, short_display_name, display_name_alt, student_number, consent_reference,
                anonymised_at IS NOT NULL AS anonymised
           FROM student WHERE student_id = $1`,
        [subject],
      );
      const token = anonymisedToken(subject);
      expect(st.rows[0]).toEqual({
        display_name: token,
        short_display_name: token,
        display_name_alt: null,
        student_number: null,
        consent_reference: null,
        anonymised: true,
      });
      const scans = await ctx.ownerDb.query(`SELECT 1 FROM raw_scan_event WHERE student_id = $1`, [
        subject,
      ]);
      expect(scans.rowCount).toBe(1);
      const creds = await ctx.ownerDb.query<{ status: string }>(
        `SELECT c.status FROM scan_credential c JOIN credential_assignment a USING (credential_id)
          WHERE a.student_id = $1`,
        [subject],
      );
      expect(creds.rows.map((r) => r.status)).toEqual(['revoked']);
      const actions = (
        await ctx.ownerDb.query<{ action: string }>(
          `SELECT action FROM audit_event WHERE object_id IN ($1, $2) ORDER BY seq`,
          [subject, erasureId],
        )
      ).rows.map((r) => r.action);
      expect(actions).toEqual(
        expect.arrayContaining(['privacy.student_anonymised', 'privacy.request_completed']),
      );
      const audit = await ctx.ownerDb.query<{ after_summary: unknown; before_summary: unknown }>(
        `SELECT before_summary, after_summary FROM audit_event WHERE action = 'privacy.student_anonymised' AND object_id = $1`,
        [subject],
      );
      expect(JSON.stringify(audit.rows)).not.toContain('Karim');
      const again = await anonymise({
        counsel_reference: 'CNSL-1',
        confirm_student_id: subject,
        version: 2,
      });
      expect(again.statusCode).toBe(409);
    });

    it('TC-DATA-010 the anonymisation is one-way, even for the owner role', async () => {
      await expect(
        ctx.ownerDb.query(`UPDATE student SET display_name = 'Karim Hasan' WHERE student_id = $1`, [
          subject,
        ]),
      ).rejects.toThrow();
      await expect(
        ctx.ownerDb.query(`UPDATE student SET status = 'active' WHERE student_id = $1`, [subject]),
      ).rejects.toThrow();
      await expect(
        ctx.ownerDb.query(`UPDATE student SET anonymised_at = NULL WHERE student_id = $1`, [
          subject,
        ]),
      ).rejects.toThrow();
    });

    it('the audit chain still verifies after the privacy operations', async () => {
      const result = await withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) => verifyAuditChain(tx), {
        readOnly: true,
      });
      expect(result.ok).toBe(true);
    });
  });

  describe('consent-reference data check (FR-114, NFR-057, TC-NFR-022, TC-FR-015)', () => {
    it('TC-NFR-022 counts active students without consent reference who can still scan', async () => {
      const res = await hq.request({
        method: 'GET',
        url: `/api/v1/privacy/consent-report?center_id=${c1}`,
      });
      expect(res.statusCode, res.body).toBe(200);
      const body = res.json<ConsentReport>();
      expect(body.centers).toHaveLength(1);
      // s1 has a reference; s2 has none and an active code.
      expect(body.centers[0]).toMatchObject({
        center_id: c1,
        active_students: 2,
        missing_consent_reference: 1,
        scannable_without_consent: 1,
      });
      expect(body.target_met).toBe(false);
    });

    it('TC-FR-015 is center scoped: a lead sees only own center; another center is 404', async () => {
      const own = await lead1.request({ method: 'GET', url: '/api/v1/privacy/consent-report' });
      expect(own.statusCode).toBe(200);
      expect(own.json<ConsentReport>().centers.map((c) => c.center_id)).toEqual([c1]);
      const other = await lead1.request({
        method: 'GET',
        url: `/api/v1/privacy/consent-report?center_id=${c2}`,
      });
      expect(other.statusCode).toBe(404);
      const two = await lead2.request({ method: 'GET', url: '/api/v1/privacy/consent-report' });
      expect(two.json<ConsentReport>().centers.map((c) => c.center_id)).toEqual([c2]);
    });
  });

  describe('retention (DATA-019, NFR-060, NFR-109, OPS-027)', () => {
    const old = new Date(Date.now() - 400 * 86_400_000);
    let oldRejected: string;
    let recentRejected: string;
    let oldAccepted: string;

    const setSetting = (key: string, value: unknown) =>
      ctx.ownerDb.query(
        `INSERT INTO configuration (center_id, key, value, effective_from, source, reason)
         VALUES (NULL, $1, $2::jsonb, now() - interval '1 second', 'seed', 'test')`,
        [key, JSON.stringify(value)],
      );

    beforeAll(async () => {
      oldRejected = await insertScan({
        centerId: c1,
        deviceId: device1,
        outcome: 'unknown',
        occurredAt: old,
        recordedAt: old,
      });
      recentRejected = await insertScan({ centerId: c1, deviceId: device1, outcome: 'unknown' });
      // An old 'inactive' scan referenced by nothing, and old station log rows.
      oldAccepted = await insertScan({
        centerId: c1,
        deviceId: device1,
        studentId: s1,
        outcome: 'inactive',
        occurredAt: old,
        recordedAt: old,
      });
      await ctx.ownerDb.query(
        `INSERT INTO station_status_log (device_id, center_id, event, at) VALUES
           ($1, $2, 'heartbeat', now() - interval '200 days'), ($1, $2, 'heartbeat', now())`,
        [device1, c1],
      );
    });

    it('TC-NFR-024 the retention schedule is listed with its settings (privacy.manage or ops.read)', async () => {
      const res = await tech.request({ method: 'GET', url: '/api/v1/privacy/retention-policies' });
      expect(res.statusCode, res.body).toBe(200);
      const body = res.json<RetentionPoliciesResponse>();
      const names = body.policies.map((p) => p.policy);
      expect(names).toEqual(
        expect.arrayContaining([
          'rejected_scans',
          'audit_events',
          'station_status_log',
          'export_log',
        ]),
      );
      expect(
        (await lead1.request({ method: 'GET', url: '/api/v1/privacy/retention-policies' }))
          .statusCode,
      ).toBe(403);
    });

    it('TC-OPS-024 report mode (default, purge disabled) counts eligible rows and deletes nothing', async () => {
      const results = await runRetention(retentionDeps(ctx.app.services), { trigger: 'test' });
      const byPolicy = Object.fromEntries(results.map((r) => [r.policy, r]));
      expect(results.every((r) => r.status === 'succeeded')).toBe(true);
      expect(results.every((r) => r.mode === 'report')).toBe(true);
      expect(byPolicy.rejected_scans!.eligible).toBeGreaterThanOrEqual(2);
      expect(byPolicy.rejected_scans!.rows_affected).toBe(0);
      expect(byPolicy.station_status_log!.eligible).toBe(1);
      const still = await ctx.ownerDb.query(`SELECT 1 FROM raw_scan_event WHERE scan_id = $1`, [
        oldRejected,
      ]);
      expect(still.rowCount).toBe(1);
      const runs = await hq.request({
        method: 'GET',
        url: '/api/v1/privacy/retention-runs?limit=50',
      });
      expect(runs.statusCode).toBe(200);
      const items = runs.json<{ items: RetentionRun[] }>().items;
      expect(items.length).toBeGreaterThanOrEqual(results.length);
      const reported = await ctx.ownerDb.query(
        `SELECT 1 FROM audit_event WHERE action = 'retention.reported'`,
      );
      expect(reported.rowCount).toBe(results.length);
    });

    it('TC-NFR-055 the application role can never delete ledger rows', async () => {
      await expect(
        withTransaction(ctx.appDb, SYSTEM_SCOPE, async (tx) => {
          await tx.query(`SELECT set_config('bkl.retention_purge', 'on', true)`);
          await tx.query(`DELETE FROM raw_scan_event WHERE scan_id = $1`, [oldRejected]);
        }),
      ).rejects.toThrow();
      await expect(
        ctx.ownerDb.query(`DELETE FROM raw_scan_event WHERE scan_id = $1`, [oldRejected]),
      ).rejects.toThrow();
    });

    it('TC-NFR-024 purge mode (enabled by HQ) deletes only expired rows via the owner path', async () => {
      await setSetting('retention_purge_enabled', true);
      const results = await runRetention(retentionDeps(ctx.app.services), { trigger: 'test' });
      const byPolicy = Object.fromEntries(results.map((r) => [r.policy, r]));
      expect(results.filter((r) => r.status === 'failed')).toEqual([]);
      expect(byPolicy.rejected_scans).toMatchObject({ mode: 'purge' });
      expect(byPolicy.rejected_scans!.rows_affected).toBeGreaterThanOrEqual(2);
      expect(byPolicy.station_status_log!.rows_affected).toBe(1);
      expect(byPolicy.attendance_archive!.mode).toBe('report');
      const gone = await ctx.ownerDb.query<{ scan_id: string }>(
        `SELECT scan_id FROM raw_scan_event WHERE scan_id = ANY($1::uuid[])`,
        [[oldRejected, oldAccepted, recentRejected]],
      );
      expect(gone.rows.map((r) => r.scan_id)).toEqual([recentRejected]);
      const recentLog = await ctx.ownerDb.query(
        `SELECT count(*)::int AS n FROM station_status_log WHERE device_id = $1`,
        [device1],
      );
      expect(recentLog.rows[0]).toEqual({ n: 1 });
      const purged = await ctx.ownerDb.query(
        `SELECT 1 FROM audit_event WHERE action = 'retention.purged'`,
      );
      expect(purged.rowCount).toBeGreaterThan(0);
      const chain = await withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) => verifyAuditChain(tx), {
        readOnly: true,
      });
      expect(chain.ok).toBe(true);
      await setSetting('retention_purge_enabled', false);
    });

    it('TC-NFR-024 NFR-060 NFR-109 the audit purge removes only the oldest prefix and the chain still verifies', async () => {
      const before = await ctx.ownerDb.query<{ min: string; max: string; n: number }>(
        `SELECT min(seq)::text AS min, max(seq)::text AS max, count(*)::int AS n FROM audit_event`,
      );
      const headSeq = Number(before.rows[0]!.max);
      // Audit rows cannot be back-dated (the hash covers occurred_at), so the run is evaluated as if it
      // were 7 years later: every existing row is then past the retention period.
      const later = new Date(Date.now() + 7 * 365 * 86_400_000);
      await setSetting('retention_purge_enabled', true);
      try {
        const results = await runRetention(retentionDeps(ctx.app.services), {
          trigger: 'test',
          now: later,
        });
        const audit = results.find((r) => r.policy === 'audit_events')!;
        expect(audit).toMatchObject({ status: 'succeeded', mode: 'purge' });
        // The rejected-scans policy runs first and appends one audit row; everything before that row
        // goes, and that newest row stays as the anchor of the remaining chain.
        expect(audit.rows_affected).toBe(before.rows[0]!.n);
        // The cutoff honours max(audit years, attendance years): 7 years later minus 5 years.
        expect(new Date(audit.cutoff).getUTCFullYear()).toBe(later.getUTCFullYear() - 5);
        const after = await ctx.ownerDb.query<{ min: string }>(
          `SELECT min(seq)::text AS min FROM audit_event`,
        );
        expect(Number(after.rows[0]!.min)).toBe(headSeq + 1);
        const chain = await withTransaction(ctx.appDb, SYSTEM_SCOPE, (tx) => verifyAuditChain(tx), {
          readOnly: true,
        });
        expect(chain.ok, chain.problem ?? '').toBe(true);
        expect(chain.firstSeq).toBe(headSeq + 1);
        const purged = await ctx.ownerDb.query(
          `SELECT 1 FROM audit_event WHERE action = 'retention.purged'
              AND after_summary ->> 'policy' = 'audit_events'`,
        );
        expect(purged.rowCount).toBe(1);
      } finally {
        await setSetting('retention_purge_enabled', false);
      }
    });

    it('OPS-027 a scheduled run is due once per month', async () => {
      expect(await scheduledRunDue(ctx.appDb)).toBe(true);
      await runRetention(retentionDeps(ctx.app.services), { trigger: 'schedule', mode: 'report' });
      expect(await scheduledRunDue(ctx.appDb)).toBe(false);
    });

    it('OPS-027 the month is the Asia/Dhaka calendar month and a failed policy keeps the run due', async () => {
      const policies = [
        'rejected_scans',
        'audit_events',
        'station_status_log',
        'export_log',
        'attendance_archive',
      ];
      const insertRuns = async (startedAt: string, failed: string | null) => {
        for (const p of policies) {
          await ctx.ownerDb.query(
            `INSERT INTO retention_run (policy, cutoff, status, detail, started_at, finished_at)
             VALUES ($1, $2, $3, '{"trigger":"schedule","mode":"report"}'::jsonb, $2, $2)`,
            [p, startedAt, p === failed ? 'failed' : 'succeeded'],
          );
        }
      };
      try {
        // 2031-02-01 02:30 in Dhaka is 2031-01-31 20:30 UTC: it is February's run.
        await insertRuns('2031-01-31T20:30:00Z', null);
        expect(await scheduledRunDue(ctx.appDb, new Date('2031-02-01T20:30:00Z'))).toBe(false);
        // 2031-03-01 02:30 Dhaka: one policy failed, so the next daily evaluation runs again.
        await insertRuns('2031-02-28T20:30:00Z', 'audit_events');
        expect(await scheduledRunDue(ctx.appDb, new Date('2031-03-01T20:30:00Z'))).toBe(true);
      } finally {
        await ctx.ownerDb.query(`DELETE FROM retention_run WHERE started_at >= '2031-01-01'`);
      }
    });

    it('queues an on-demand run (202, audited); a center lead is refused (403)', async () => {
      const res = await hq.request({
        method: 'POST',
        url: '/api/v1/privacy/retention-runs',
        payload: { mode: 'report' },
      });
      expect(res.statusCode, res.body).toBe(202);
      expect(res.json<{ mode: string; queued: boolean }>()).toMatchObject({
        mode: 'report',
        queued: true,
      });
      const job = await ctx.ownerDb.query<{ name: string }>(
        `SELECT name FROM job WHERE name = 'privacy.retention'`,
      );
      expect(job.rowCount).toBe(1);
      const lead = await lead1.request({
        method: 'POST',
        url: '/api/v1/privacy/retention-runs',
        payload: {},
      });
      expect(lead.statusCode).toBe(403);
    });
  });

  it('keeps the credential of a non-anonymised student active', async () => {
    const r = await ctx.ownerDb.query<{ status: string }>(
      `SELECT status FROM scan_credential WHERE credential_id = $1`,
      [s1Credential],
    );
    expect(r.rows[0]!.status).toBe('active');
  });
});
