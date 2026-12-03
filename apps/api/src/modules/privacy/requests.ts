import type { FastifyRequest } from 'fastify';
import type {
  CompletePrivacyRequestBody,
  CreatePrivacyRequestBody,
  PrivacyRequest,
  PrivacyRequestListQuery,
  RejectPrivacyRequestBody,
} from '@bkl/contracts';
import { requestActor, writeAudit } from '../../core/audit/index.ts';
import type { Tx } from '../../core/db/tx.ts';
import { badRequest, conflict, notFound } from '../../core/errors/problem.ts';
import { decodeCursor, page } from '../../core/http/pagination.ts';
import type { UserPrincipal } from '../../core/auth/types.ts';

/**
 * Data-subject request log (FR-113, SEC-037, NFR-061, DOC-050 §13). A request is registered when BKL
 * receives it, carries a due date (`dsr_response_days`, 30 days), and is closed with an outcome:
 * completed (exported / rectified / no_change / anonymised) or rejected with written reasons.
 * Every state change writes an audit entry in the same transaction (DOC-015 §17).
 */

export interface PrivacyRequestRow {
  request_id: string;
  student_id: string;
  center_id: string;
  type: PrivacyRequest['type'];
  status: PrivacyRequest['status'];
  requester: PrivacyRequest['requester'];
  request_reference: string;
  received_at: Date;
  due_at: Date;
  note: string | null;
  counsel_reference: string | null;
  outcome: PrivacyRequest['outcome'];
  outcome_note: string | null;
  last_exported_at: Date | null;
  export_count: number;
  closed_at: Date | null;
  closed_by: string | null;
  created_by: string;
  created_at: Date;
  version: number;
}

export const REQUEST_COLUMNS = `request_id, student_id, center_id, type, status, requester, request_reference,
  received_at, due_at, note, counsel_reference, outcome, outcome_note, last_exported_at, export_count,
  closed_at, closed_by, created_by, created_at, version`;

export function toPrivacyRequest(r: PrivacyRequestRow, now: Date = new Date()): PrivacyRequest {
  return {
    request_id: r.request_id,
    student_id: r.student_id,
    center_id: r.center_id,
    type: r.type,
    status: r.status,
    requester: r.requester,
    request_reference: r.request_reference,
    received_at: r.received_at.toISOString(),
    due_at: r.due_at.toISOString(),
    overdue: r.status === 'open' && r.due_at.getTime() < now.getTime(),
    note: r.note,
    counsel_reference: r.counsel_reference,
    outcome: r.outcome,
    outcome_note: r.outcome_note,
    last_exported_at: r.last_exported_at ? r.last_exported_at.toISOString() : null,
    export_count: r.export_count,
    closed_at: r.closed_at ? r.closed_at.toISOString() : null,
    closed_by: r.closed_by,
    created_by: r.created_by,
    created_at: r.created_at.toISOString(),
    version: r.version,
  };
}

/** The student's current home center, or the most recent one for a record without an open assignment. */
export async function studentPrivacyCenter(tx: Tx, studentId: string): Promise<string | null> {
  const { rows } = await tx.query<{ center_id: string }>(
    `SELECT center_id FROM student_center_assignment WHERE student_id = $1
      ORDER BY (valid_to IS NULL) DESC, valid_from DESC, created_at DESC LIMIT 1`,
    [studentId],
  );
  return rows[0]?.center_id ?? null;
}

export async function loadRequest(
  tx: Tx,
  requestId: string,
  forUpdate = false,
): Promise<PrivacyRequestRow | null> {
  const { rows } = await tx.query<PrivacyRequestRow>(
    `SELECT ${REQUEST_COLUMNS} FROM privacy_request WHERE request_id = $1${forUpdate ? ' FOR UPDATE' : ''}`,
    [requestId],
  );
  return rows[0] ?? null;
}

export async function createPrivacyRequest(
  tx: Tx,
  request: FastifyRequest,
  user: UserPrincipal,
  body: CreatePrivacyRequestBody,
  centerId: string,
  responseDays: number,
): Promise<PrivacyRequest> {
  const now = new Date();
  const receivedAt = body.received_at ? new Date(body.received_at) : now;
  if (receivedAt.getTime() > now.getTime() + 60_000) {
    throw badRequest('received_at cannot be in the future', [
      { path: 'body.received_at', message: 'Must not be in the future' },
    ]);
  }
  const dueAt = new Date(receivedAt.getTime() + responseDays * 86_400_000);
  const { rows } = await tx.query<PrivacyRequestRow>(
    `INSERT INTO privacy_request (student_id, center_id, type, requester, request_reference, received_at,
                                  due_at, note, created_by)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     RETURNING ${REQUEST_COLUMNS}`,
    [
      body.student_id,
      centerId,
      body.type,
      body.requester,
      body.request_reference,
      receivedAt,
      dueAt,
      body.note ?? null,
      user.userId,
    ],
  );
  const row = rows[0]!;
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'privacy.request_registered',
    objectType: 'privacy_request',
    objectId: row.request_id,
    centerId,
    after: {
      student_id: row.student_id,
      type: row.type,
      requester: row.requester,
      received_at: row.received_at.toISOString(),
      due_at: row.due_at.toISOString(),
    },
  });
  return toPrivacyRequest(row, now);
}

export async function listPrivacyRequests(
  tx: Tx,
  query: PrivacyRequestListQuery,
  scope: { all: boolean; centerIds: string[] },
): Promise<{ items: PrivacyRequest[]; next_cursor: string | null }> {
  const where: string[] = [];
  const params: unknown[] = [];
  const add = (sql: string, value: unknown) => {
    params.push(value);
    where.push(sql.replace('?', `$${params.length}`));
  };
  if (!scope.all) add('center_id = ANY(?::uuid[])', scope.centerIds);
  if (query.status) add('status = ?', query.status);
  if (query.type) add('type = ?', query.type);
  if (query.student_id) add('student_id = ?', query.student_id);
  if (query.overdue === 'true') where.push(`status = 'open' AND due_at < now()`);
  if (query.overdue === 'false') where.push(`NOT (status = 'open' AND due_at < now())`);
  const cursor = decodeCursor(query.cursor);
  if (cursor) {
    params.push(String(cursor.k), cursor.id);
    where.push(
      `(received_at, request_id) > ($${params.length - 1}::timestamptz, $${params.length}::uuid)`,
    );
  }
  params.push(query.limit + 1);
  const { rows } = await tx.query<PrivacyRequestRow>(
    `SELECT ${REQUEST_COLUMNS} FROM privacy_request
      ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
      ORDER BY received_at, request_id LIMIT $${params.length}`,
    params,
  );
  const now = new Date();
  const p = page(rows, query.limit, (r) => ({ k: r.received_at.toISOString(), id: r.request_id }));
  return { items: p.items.map((r) => toPrivacyRequest(r, now)), next_cursor: p.next_cursor };
}

export function assertOpen(row: PrivacyRequestRow, version: number | undefined): void {
  if (row.status !== 'open') throw conflict('The request is already closed', 'request_closed');
  if (version !== undefined && version !== row.version) {
    throw conflict(
      `Version mismatch: expected ${version}, current ${row.version}`,
      'version_mismatch',
    );
  }
}

export async function completePrivacyRequest(
  tx: Tx,
  request: FastifyRequest,
  user: UserPrincipal,
  row: PrivacyRequestRow,
  body: CompletePrivacyRequestBody,
): Promise<PrivacyRequest> {
  assertOpen(row, body.version);
  const allowed: Record<PrivacyRequestRow['type'], ReadonlyArray<string>> = {
    access: ['exported', 'no_change'],
    rectification: ['rectified', 'no_change'],
    // Erasure is completed by the anonymisation (or rejected with reasons).
    erasure: [],
  };
  if (!allowed[row.type].includes(body.outcome)) {
    throw conflict(
      row.type === 'erasure'
        ? 'An erasure request is completed by anonymising the student, or rejected with reasons'
        : `Outcome ${body.outcome} does not fit a ${row.type} request`,
      'outcome_not_allowed',
    );
  }
  if (row.type === 'access' && body.outcome === 'exported' && row.export_count === 0) {
    throw conflict('Produce the access export before completing the request', 'export_missing');
  }
  const updated = await closeRequest(tx, row, user, 'completed', body.outcome, body.outcome_note);
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'privacy.request_completed',
    objectType: 'privacy_request',
    objectId: row.request_id,
    centerId: row.center_id,
    before: { status: 'open' },
    after: { status: 'completed', outcome: body.outcome, student_id: row.student_id },
  });
  return toPrivacyRequest(updated);
}

export async function rejectPrivacyRequest(
  tx: Tx,
  request: FastifyRequest,
  user: UserPrincipal,
  row: PrivacyRequestRow,
  body: RejectPrivacyRequestBody,
): Promise<PrivacyRequest> {
  assertOpen(row, body.version);
  const updated = await closeRequest(tx, row, user, 'rejected', 'rejected', body.outcome_note);
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'privacy.request_rejected',
    objectType: 'privacy_request',
    objectId: row.request_id,
    centerId: row.center_id,
    before: { status: 'open' },
    after: { status: 'rejected', student_id: row.student_id },
    reason: body.outcome_note,
  });
  return toPrivacyRequest(updated);
}

export async function closeRequest(
  tx: Tx,
  row: PrivacyRequestRow,
  user: UserPrincipal,
  status: 'completed' | 'rejected',
  outcome: NonNullable<PrivacyRequest['outcome']>,
  outcomeNote: string | undefined,
  counselReference?: string,
): Promise<PrivacyRequestRow> {
  const { rows } = await tx.query<PrivacyRequestRow>(
    `UPDATE privacy_request
        SET status = $2, outcome = $3, outcome_note = $4, closed_at = now(), closed_by = $5,
            counsel_reference = coalesce($6, counsel_reference)
      WHERE request_id = $1 AND status = 'open'
      RETURNING ${REQUEST_COLUMNS}`,
    [row.request_id, status, outcome, outcomeNote ?? null, user.userId, counselReference ?? null],
  );
  if (!rows[0]) throw notFound();
  return rows[0];
}
