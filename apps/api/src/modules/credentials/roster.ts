import type { Tx } from '../../core/db/tx.ts';

/**
 * Station roster versioning (INTEGRATION_CONTRACTS §5, DOC-013 roster_version). Every change that can
 * alter what a center's stations resolve offline - a credential linked, revoked, suspended, replaced
 * or moved, a student's status or short display name, an assignment or enrollment change - bumps the
 * affected centers' roster version in the same transaction, so `GET /devices/{id}/roster?since_version`
 * picks it up on the next refresh.
 */
export async function bumpRosterVersion(tx: Tx, centerIds: Iterable<string | null>): Promise<void> {
  const ids = [...new Set([...centerIds].filter((c): c is string => typeof c === 'string'))].sort();
  if (ids.length === 0) return;
  await tx.query(
    `UPDATE roster_version SET version = version + 1, updated_at = now()
      WHERE center_id = ANY($1::uuid[])`,
    [ids],
  );
}

/** Centers whose roster lists this student: centers of the student's open credential assignments. */
export async function rosterCentersOfStudent(tx: Tx, studentId: string): Promise<string[]> {
  const { rows } = await tx.query<{ center_id: string }>(
    `SELECT DISTINCT center_id FROM credential_assignment WHERE student_id = $1 AND valid_to IS NULL`,
    [studentId],
  );
  return rows.map((r) => r.center_id);
}

/** Bump the roster of every center that lists the student, plus `extra` centers. */
export async function bumpRosterForStudent(
  tx: Tx,
  studentId: string,
  extra: Iterable<string | null> = [],
): Promise<void> {
  await bumpRosterVersion(tx, [...(await rosterCentersOfStudent(tx, studentId)), ...extra]);
}
