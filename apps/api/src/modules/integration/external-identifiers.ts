import type { ExternalIdentifier } from '@bkl/contracts';
import type { Tx } from '../../core/db/tx.ts';

/**
 * External identifier mapping (FR-110, DATA-014, DOC-013 §19): the table exists, is empty in phase one
 * and has no endpoint (API-013). Mappings are superseded, never deleted; the application role may only
 * read and insert them (0005 grants). This module only READS them - for a data-subject access export
 * (FR-113) and for the dormancy check - and never writes: the first links are a phase-two workflow
 * (proposed by the system, confirmed by staff).
 */

interface ExternalIdentifierRow {
  ext_id: string;
  system: string;
  external_value: string;
  student_id: string;
  valid_from: string;
  valid_to: string | null;
  verified_by: string;
  verified_at: Date;
  superseded_by: string | null;
}

export async function externalIdentifiersForStudents(
  tx: Tx,
  studentIds: readonly string[],
): Promise<ExternalIdentifier[]> {
  if (studentIds.length === 0) return [];
  const { rows } = await tx.query<ExternalIdentifierRow>(
    `SELECT ext_id, system, external_value, student_id, valid_from, valid_to, verified_by, verified_at,
            superseded_by
       FROM external_identifier WHERE student_id = ANY($1::uuid[])
      ORDER BY valid_from, ext_id`,
    [studentIds],
  );
  return rows.map((r) => ({ ...r, verified_at: r.verified_at.toISOString() }));
}

/** Number of stored mappings; phase one expects 0 (TC-API-003 dormancy check). */
export async function externalIdentifierCount(tx: Tx): Promise<number> {
  const { rows } = await tx.query<{ n: number }>(
    'SELECT count(*)::int AS n FROM external_identifier',
  );
  return rows[0]?.n ?? 0;
}
