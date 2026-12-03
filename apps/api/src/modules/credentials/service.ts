import type { FastifyRequest } from 'fastify';
import {
  CREDENTIAL_TRANSITIONS,
  type ChangeCredentialStateBody,
  type Credential,
  type CredentialAssignment,
  type CredentialKind,
  type CredentialLookupBody,
  type CredentialLookupResponse,
  type CredentialState,
  type LinkCredentialBody,
  type ReplaceCredentialBody,
  type RevokeCredentialBody,
} from '@bkl/contracts';
import type { ScanValuePattern } from '@bkl/domain';
import type { AppConfig } from '../../config.ts';
import type { UserPrincipal } from '../../core/auth/types.ts';
import { requestActor } from '../../core/audit/context.ts';
import { writeAudit } from '../../core/audit/writer.ts';
import type { Tx } from '../../core/db/tx.ts';
import { AppError, assertVersion, conflict, notFound } from '../../core/errors/problem.ts';
import type { SettingsService } from '../../core/settings/service.ts';
import {
  apiStatus,
  assertNotMerged,
  canSeeStudent,
  loadStudentRow,
  resolveStudent,
  type StudentRow,
} from '../students/common.ts';
import { bumpRosterVersion } from './roster.ts';
import {
  credentialInsertConflict,
  generateOpaqueValue,
  hashCandidates,
  normaliseOrThrow,
  normaliseValue,
  patternFromSettings,
  protectValue,
  revealValue,
} from './values.ts';

/**
 * Scan credentials (WP-C6): FR-064 link, FR-065 states and uniqueness for all time, FR-066 revoke and
 * replace, FR-067 several codes per student, FR-068 opaque cards, DATA-004 assignment history.
 * Every change writes an audit_event in the same transaction and bumps the station roster version.
 */

export interface CredentialDeps {
  config: AppConfig;
  settings: SettingsService;
}

interface CredentialRow {
  credential_id: string;
  value_enc: Buffer;
  value_masked: string;
  kind: CredentialKind;
  status: CredentialState;
  status_reason: string | null;
  status_changed_at: Date;
  created_at: Date;
  updated_at: Date;
  version: number;
}

interface AssignmentRow {
  assignment_id: string;
  credential_id: string;
  student_id: string;
  center_id: string;
  valid_from: Date;
  valid_to: Date | null;
  reason: CredentialAssignment['reason'];
}

const CREDENTIAL_COLUMNS = `c.credential_id, c.value_enc, c.value_masked, c.kind, c.status, c.status_reason,
  c.status_changed_at, c.created_at, c.updated_at, c.version`;

function toAssignment(a: AssignmentRow): CredentialAssignment {
  return {
    assignment_id: a.assignment_id,
    student_id: a.student_id,
    center_id: a.center_id,
    valid_from: a.valid_from.toISOString(),
    valid_to: a.valid_to ? a.valid_to.toISOString() : null,
    reason: a.reason,
  };
}

function toCredential(c: CredentialRow, assignments: AssignmentRow[], value?: string): Credential {
  const last = assignments[assignments.length - 1]!;
  return {
    credential_id: c.credential_id,
    student_id: last.student_id,
    kind: c.kind,
    status: c.status,
    status_reason: c.status_reason,
    status_changed_at: c.status_changed_at.toISOString(),
    value_masked: c.value_masked,
    ...(value !== undefined ? { value } : {}),
    center_id: last.center_id,
    assignments: assignments.map(toAssignment),
    created_at: c.created_at.toISOString(),
    updated_at: c.updated_at.toISOString(),
    version: c.version,
  };
}

async function assignmentsOf(
  tx: Tx,
  credentialIds: string[],
): Promise<Map<string, AssignmentRow[]>> {
  const { rows } = await tx.query<AssignmentRow>(
    `SELECT assignment_id, credential_id, student_id, center_id, valid_from, valid_to, reason
       FROM credential_assignment WHERE credential_id = ANY($1::uuid[])
      ORDER BY valid_from, created_at`,
    [credentialIds],
  );
  const out = new Map<string, AssignmentRow[]>();
  for (const r of rows) {
    const list = out.get(r.credential_id) ?? [];
    list.push(r);
    out.set(r.credential_id, list);
  }
  return out;
}

async function loadCredential(
  tx: Tx,
  credentialId: string,
  forUpdate = false,
): Promise<{ row: CredentialRow; assignments: AssignmentRow[] } | null> {
  const { rows } = await tx.query<CredentialRow>(
    `SELECT ${CREDENTIAL_COLUMNS} FROM scan_credential c WHERE c.credential_id = $1 ${forUpdate ? 'FOR UPDATE' : ''}`,
    [credentialId],
  );
  const row = rows[0];
  if (!row) return null;
  // RLS: only assignments in the caller's centers are visible; none visible -> not found.
  const assignments = (await assignmentsOf(tx, [credentialId])).get(credentialId) ?? [];
  if (assignments.length === 0) return null;
  return { row, assignments };
}

async function centerPattern(
  tx: Tx,
  settings: SettingsService,
  centerId: string,
): Promise<ScanValuePattern> {
  const resolved = await settings.resolve(tx, centerId);
  return patternFromSettings(resolved.values.scan_pattern);
}

/** Credentials of a student (all states, all assignment history), oldest first. */
export async function listStudentCredentials(
  tx: Tx,
  deps: CredentialDeps,
  request: FastifyRequest,
  user: UserPrincipal,
  studentId: string,
  reveal: boolean,
): Promise<Credential[]> {
  const student = await resolveStudent(tx, user, studentId, 'credentials.read', 'read');
  if (reveal) {
    // credentials.reveal at a center of the student (DOC-013 21.6: unmasked only to center leads).
    if (!(await canSeeStudent(tx, user, studentId, 'credentials.reveal'))) {
      throw new AppError('forbidden', { code: 'missing_permission' });
    }
  }
  const { rows } = await tx.query<CredentialRow>(
    `SELECT ${CREDENTIAL_COLUMNS} FROM scan_credential c
      WHERE c.credential_id IN (SELECT credential_id FROM credential_assignment WHERE student_id = $1)
      ORDER BY c.created_at, c.credential_id`,
    [studentId],
  );
  const assignments = await assignmentsOf(
    tx,
    rows.map((r) => r.credential_id),
  );
  const out: Credential[] = [];
  for (const r of rows) {
    const a = assignments.get(r.credential_id);
    if (!a || a.length === 0) continue;
    out.push(toCredential(r, a, reveal ? revealValue(deps.config, r.value_enc) : undefined));
  }
  if (reveal && out.length > 0) {
    await writeAudit(tx, {
      ...requestActor(request),
      action: 'credential.revealed',
      objectType: 'student',
      objectId: studentId,
      centerId: student.home_center_id,
      after: { credential_ids: out.map((c) => c.credential_id) },
    });
  }
  return out;
}

/** Look a credential up by its value hashes (current pepper, then previous during a rotation). */
async function findByHash(
  tx: Tx,
  hashes: readonly Buffer[],
): Promise<{
  credential_id: string;
  status: CredentialState;
  kind: CredentialKind;
  value_masked: string;
} | null> {
  const { rows } = await tx.query<{
    credential_id: string;
    status: CredentialState;
    kind: CredentialKind;
    value_masked: string;
  }>(
    `SELECT credential_id, status, kind, value_masked FROM scan_credential
      WHERE value_hash = ANY($1::bytea[]) LIMIT 1`,
    [hashes],
  );
  return rows[0] ?? null;
}

/** The student a credential belongs to now (open assignment) or last belonged to; RLS-limited. */
async function ownerOf(tx: Tx, credentialId: string): Promise<string | null> {
  const { rows } = await tx.query<{ student_id: string }>(
    `SELECT student_id FROM credential_assignment WHERE credential_id = $1
      ORDER BY (valid_to IS NULL) DESC, valid_from DESC LIMIT 1`,
    [credentialId],
  );
  return rows[0]?.student_id ?? null;
}

/** 409 for a value that already exists; names the owner only to staff who may see it (FR-066). */
async function valueInUse(
  tx: Tx,
  user: UserPrincipal,
  existing: { credential_id: string },
): Promise<AppError> {
  const owner = await ownerOf(tx, existing.credential_id);
  const visible = owner !== null && (await canSeeStudent(tx, user, owner, 'students.read'));
  return new AppError('conflict', {
    detail: 'This code is already used',
    code: 'credential_value_in_use',
    errors: [
      {
        path: 'value',
        message: visible
          ? `This code is already used by student ${owner}`
          : 'This code is already used',
        code: visible ? 'credential_value_in_use_by_visible_student' : 'credential_value_in_use',
      },
    ],
  });
}

function assertLinkable(student: StudentRow): string {
  assertNotMerged(student);
  if (student.status === 'withdrawn') {
    throw conflict(
      'A withdrawn student cannot receive a code; reactivate first',
      'student_withdrawn',
    );
  }
  if (!student.home_center_id) {
    throw conflict('The student has no current home center', 'no_home_center');
  }
  return student.home_center_id;
}

interface IssueInput {
  kind: CredentialKind;
  value?: string | undefined;
  input: 'scanned' | 'typed';
  generate: boolean;
  status: 'active' | 'registered';
  reason: 'issued' | 'lost' | 'damaged' | 'replaced';
}

/** Insert a new credential and its first assignment. Returns the credential and generated value. */
async function issueCredential(
  tx: Tx,
  deps: CredentialDeps,
  user: UserPrincipal,
  student: StudentRow,
  centerId: string,
  input: IssueInput,
): Promise<{ credential: Credential; generated: string | null }> {
  const pattern = await centerPattern(tx, deps.settings, centerId);
  let value: string;
  let generated: string | null = null;
  if (input.generate) {
    // Collisions at 64+ bits are practically impossible; retry anyway rather than fail.
    let candidate = generateOpaqueValue(pattern);
    for (let i = 0; i < 3 && (await findByHash(tx, hashCandidates(deps.config, candidate))); i++) {
      candidate = generateOpaqueValue(pattern);
    }
    value = candidate;
    generated = candidate;
  } else {
    value = normaliseOrThrow(pattern, input.value ?? '', input.input);
  }
  const stored = protectValue(deps.config, value);
  const existing = await findByHash(tx, hashCandidates(deps.config, value));
  if (existing) throw await valueInUse(tx, user, existing);

  let credentialId: string;
  try {
    const { rows } = await tx.query<{ credential_id: string }>(
      `INSERT INTO scan_credential (value_hash, value_enc, value_masked, kind, status, created_by)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING credential_id`,
      [stored.hash, stored.enc, stored.masked, input.kind, input.status, user.userId],
    );
    credentialId = rows[0]!.credential_id;
  } catch (err) {
    // A concurrent link of the same value, or a value reserved as a center test card (the whole
    // transaction is rolled back by the caller).
    throw credentialInsertConflict(err) ?? err;
  }
  await tx.query(
    `INSERT INTO credential_assignment (credential_id, student_id, center_id, reason, assigned_by)
     VALUES ($1, $2, $3, $4, $5)`,
    [credentialId, student.student_id, centerId, input.reason, user.userId],
  );
  const loaded = await loadCredential(tx, credentialId);
  return {
    credential: toCredential(loaded!.row, loaded!.assignments, generated ?? undefined),
    generated,
  };
}

/** FR-064 / FR-067 / FR-068: link a scanned, typed or generated code to a student. */
export async function linkCredential(
  tx: Tx,
  deps: CredentialDeps,
  request: FastifyRequest,
  user: UserPrincipal,
  studentId: string,
  body: LinkCredentialBody,
): Promise<Credential> {
  const student = await resolveStudent(tx, user, studentId, 'credentials.manage', 'write', true);
  const centerId = assertLinkable(student);
  const { credential } = await issueCredential(tx, deps, user, student, centerId, {
    kind: body.generate ? 'student_card' : body.kind,
    value: body.value,
    input: body.input,
    generate: body.generate,
    status: body.activate ? 'active' : 'registered',
    reason: 'issued',
  });
  await bumpRosterVersion(tx, [centerId]);
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'credential.linked',
    objectType: 'scan_credential',
    objectId: credential.credential_id,
    centerId,
    after: {
      student_id: studentId,
      kind: credential.kind,
      status: credential.status,
      value_masked: credential.value_masked,
      generated: body.generate,
    },
  });
  return credential;
}

const TERMINAL_STATES: ReadonlySet<CredentialState> = new Set(['revoked', 'retired']);

async function lockStudentRow(tx: Tx, studentId: string): Promise<void> {
  await tx.query('SELECT 1 FROM student WHERE student_id = $1 FOR UPDATE', [studentId]);
}

/**
 * Load a credential the caller may change; out of scope -> 404.
 *
 * Locks the owning student row first and then the credential row - the same order as a status
 * change of the student (withdrawal suspends codes), a link and a merge - so an eligibility check
 * here cannot be overtaken by a concurrent withdrawal (and the two cannot deadlock).
 *
 * Assignments are read under RLS. A center that only sees an ended assignment of a code that is still
 * usable (not revoked or retired) is looking at history: the code was moved to another center by a
 * transfer or merge, and changes are made there (FR-060: history stays with the old center).
 */
async function resolveCredentialForChange(
  tx: Tx,
  user: UserPrincipal,
  credentialId: string,
): Promise<{ row: CredentialRow; assignments: AssignmentRow[]; current: AssignmentRow }> {
  const scope = user.access.permissions.get('credentials.manage');
  if (!scope) throw notFound();
  const peek = await loadCredential(tx, credentialId);
  if (!peek) throw notFound();
  const owner = peek.assignments[peek.assignments.length - 1]!;
  if (owner.valid_to === null) await lockStudentRow(tx, owner.student_id);
  const loaded = await loadCredential(tx, credentialId, true);
  if (!loaded) throw notFound();
  const current = loaded.assignments[loaded.assignments.length - 1]!;
  if (current.valid_to === null && current.student_id !== owner.student_id) {
    // Moved by a merge between the two reads: lock the new owner as well.
    await lockStudentRow(tx, current.student_id);
  }
  if (scope !== 'all') {
    if (!scope.has(current.center_id)) throw notFound();
    if (current.valid_to !== null && !TERMINAL_STATES.has(loaded.row.status)) throw notFound();
  }
  return { ...loaded, current };
}

function assertTransition(from: CredentialState, to: CredentialState): void {
  if (!CREDENTIAL_TRANSITIONS[from].includes(to)) {
    throw conflict(`A ${from} code cannot become ${to}`, 'invalid_credential_transition');
  }
}

async function setState(
  tx: Tx,
  user: UserPrincipal,
  credentialId: string,
  current: AssignmentRow,
  to: CredentialState,
  reason: string,
): Promise<void> {
  await tx.query(
    `UPDATE scan_credential SET status = $2, status_reason = $3 WHERE credential_id = $1`,
    [credentialId, to, reason.slice(0, 200)],
  );
  if ((to === 'revoked' || to === 'retired') && current.valid_to === null) {
    // The code stops belonging to anyone: end the assignment now (blocked immediately, FR-066).
    await tx.query(
      `UPDATE credential_assignment SET valid_to = greatest(now(), valid_from + interval '1 millisecond'),
              ended_by = $2
        WHERE assignment_id = $1`,
      [current.assignment_id, user.userId],
    );
  }
}

async function reload(tx: Tx, credentialId: string): Promise<Credential> {
  const loaded = await loadCredential(tx, credentialId);
  if (!loaded) throw notFound();
  return toCredential(loaded.row, loaded.assignments);
}

/** FR-066: revoke with a reason; the old code is blocked immediately (BR-ATT-002). */
export async function revokeCredential(
  tx: Tx,
  request: FastifyRequest,
  user: UserPrincipal,
  credentialId: string,
  body: RevokeCredentialBody,
  version: number | undefined,
): Promise<Credential> {
  const { row, current } = await resolveCredentialForChange(tx, user, credentialId);
  assertVersion(version, row.version);
  assertTransition(row.status, 'revoked');
  const reason = body.note ? `${body.reason}: ${body.note}` : body.reason;
  await setState(tx, user, credentialId, current, 'revoked', reason);
  await bumpRosterVersion(tx, [current.center_id]);
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'credential.revoked',
    objectType: 'scan_credential',
    objectId: credentialId,
    centerId: current.center_id,
    before: { status: row.status },
    after: { status: 'revoked', student_id: current.student_id, value_masked: row.value_masked },
    reason,
  });
  return reload(tx, credentialId);
}

/** FR-065: Registered->Active, Active<->Suspended, Active->Retired (revocation has its own path). */
export async function changeCredentialState(
  tx: Tx,
  request: FastifyRequest,
  user: UserPrincipal,
  credentialId: string,
  body: ChangeCredentialStateBody,
  version: number | undefined,
): Promise<Credential> {
  const { row, current } = await resolveCredentialForChange(tx, user, credentialId);
  assertVersion(version, row.version);
  assertTransition(row.status, body.state);
  if (body.state === 'active') {
    if (current.valid_to !== null) {
      throw conflict('The code no longer belongs to a student', 'credential_unassigned');
    }
    const student = await loadStudentRow(tx, current.student_id);
    if (!student || student.status === 'merged' || student.status === 'withdrawn') {
      throw conflict(
        'The student of this code is withdrawn or merged; reactivate the student first',
        'student_not_eligible',
      );
    }
  }
  await setState(tx, user, credentialId, current, body.state, body.reason);
  await bumpRosterVersion(tx, [current.center_id]);
  await writeAudit(tx, {
    ...requestActor(request),
    action: `credential.${body.state === 'active' ? 'activated' : body.state}`,
    objectType: 'scan_credential',
    objectId: credentialId,
    centerId: current.center_id,
    before: { status: row.status },
    after: { status: body.state, student_id: current.student_id, value_masked: row.value_masked },
    reason: body.reason,
  });
  return reload(tx, credentialId);
}

/** FR-066: replace = revoke the old code and issue a new one to the same student, atomically. */
export async function replaceCredential(
  tx: Tx,
  deps: CredentialDeps,
  request: FastifyRequest,
  user: UserPrincipal,
  credentialId: string,
  body: ReplaceCredentialBody,
  version: number | undefined,
): Promise<{ revoked: Credential; issued: Credential }> {
  const { row, current } = await resolveCredentialForChange(tx, user, credentialId);
  assertVersion(version, row.version);
  assertTransition(row.status, 'revoked');
  if (current.valid_to !== null) {
    throw conflict('The code no longer belongs to a student', 'credential_unassigned');
  }
  const student = await resolveStudent(
    tx,
    user,
    current.student_id,
    'credentials.manage',
    'write',
    true,
  );
  const centerId = assertLinkable(student);
  await setState(tx, user, credentialId, current, 'revoked', body.reason);
  const { credential: issued } = await issueCredential(tx, deps, user, student, centerId, {
    kind: body.kind ?? (body.generate ? 'student_card' : row.kind),
    value: body.value,
    input: body.input,
    generate: body.generate,
    status: 'active',
    reason: body.reason,
  });
  await bumpRosterVersion(tx, [current.center_id, centerId]);
  await writeAudit(tx, {
    ...requestActor(request),
    action: 'credential.replaced',
    objectType: 'scan_credential',
    objectId: credentialId,
    centerId,
    before: { status: row.status, value_masked: row.value_masked },
    after: {
      status: 'revoked',
      student_id: student.student_id,
      replacement_id: issued.credential_id,
      replacement_masked: issued.value_masked,
      generated: body.generate,
    },
    reason: body.reason,
  });
  return { revoked: await reload(tx, credentialId), issued };
}

/** Investigate a code (UX-023): format check, existence and - for authorized staff - the owner. */
export async function lookupCredential(
  tx: Tx,
  deps: CredentialDeps,
  user: UserPrincipal,
  body: CredentialLookupBody,
): Promise<CredentialLookupResponse> {
  const pattern = await centerPattern(tx, deps.settings, body.center_id);
  const norm = normaliseValue(pattern, body.value, body.input);
  if (!norm.ok) {
    return {
      result: 'invalid',
      invalid_reason: norm.reason,
      credential: null,
      student: null,
      owner_outside_scope: false,
    };
  }
  const found = await findByHash(tx, hashCandidates(deps.config, norm.value));
  if (!found) {
    return {
      result: 'unknown',
      invalid_reason: null,
      credential: null,
      student: null,
      owner_outside_scope: false,
    };
  }
  const owner = await ownerOf(tx, found.credential_id);
  const visible = owner !== null && (await canSeeStudent(tx, user, owner, 'students.read'));
  const ownerRow = visible ? await loadStudentRow(tx, owner) : null;
  return {
    result: 'found',
    invalid_reason: null,
    // Details of a code issued elsewhere stay with that center (TC-UNK-005).
    credential: owner !== null ? found : null,
    student: ownerRow
      ? {
          student_id: ownerRow.student_id,
          display_name: ownerRow.display_name,
          short_display_name: ownerRow.short_display_name,
          status: apiStatus(ownerRow),
          home_center_id: ownerRow.home_center_id,
        }
      : null,
    owner_outside_scope: !visible,
  };
}

// ---------------------------------------------------------------------------------------------
// Used by the students module (status changes, transfer, merge, import)
// ---------------------------------------------------------------------------------------------

/** Suspend the student's active codes (withdrawal); returns the affected roster centers. */
export async function suspendStudentCredentials(
  tx: Tx,
  studentId: string,
  reason: string,
): Promise<{ count: number; centers: string[] }> {
  const { rows } = await tx.query<{ credential_id: string; center_id: string }>(
    `UPDATE scan_credential c SET status = 'suspended', status_reason = $2
       FROM credential_assignment ca
      WHERE ca.credential_id = c.credential_id AND ca.student_id = $1 AND ca.valid_to IS NULL
        AND c.status = 'active'
      RETURNING c.credential_id, ca.center_id`,
    [studentId, reason],
  );
  return { count: rows.length, centers: [...new Set(rows.map((r) => r.center_id))] };
}

/**
 * Move the open credential assignments of `fromStudent` to `toStudent` at `centerId` (transfer: same
 * student, new center; merge: survivor). The credential state is unchanged. Returns the centers whose
 * roster changed.
 */
export async function moveStudentCredentials(
  tx: Tx,
  user: UserPrincipal,
  fromStudent: string,
  toStudent: string,
  centerId: string,
  reason: 'transferred' | 'merged',
): Promise<{ count: number; centers: string[]; credentialIds: string[] }> {
  const { rows } = await tx.query<{
    assignment_id: string;
    credential_id: string;
    center_id: string;
  }>(
    `SELECT assignment_id, credential_id, center_id FROM credential_assignment
      WHERE student_id = $1 AND valid_to IS NULL ORDER BY credential_id FOR UPDATE`,
    [fromStudent],
  );
  const centers = new Set<string>([centerId]);
  const credentialIds: string[] = [];
  for (const r of rows) {
    if (reason === 'transferred' && r.center_id === centerId) continue;
    centers.add(r.center_id);
    // One statement so the new assignment starts exactly (microseconds) where the old one ends.
    await tx.query(
      `WITH ended AS (
         UPDATE credential_assignment SET valid_to = greatest(now(), valid_from + interval '1 millisecond'),
                ended_by = $2
          WHERE assignment_id = $1 RETURNING credential_id, valid_to
       )
       INSERT INTO credential_assignment (credential_id, student_id, center_id, valid_from, reason, assigned_by)
       SELECT credential_id, $3, $4, valid_to, $5, $2 FROM ended`,
      [r.assignment_id, user.userId, toStudent, centerId, reason],
    );
    credentialIds.push(r.credential_id);
  }
  return { count: credentialIds.length, centers: [...centers], credentialIds };
}
