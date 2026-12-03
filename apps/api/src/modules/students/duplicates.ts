import type { DuplicateCandidate, DuplicateCheckQuery } from '@bkl/contracts';
import type { UserPrincipal } from '../../core/auth/types.ts';
import type { Tx } from '../../core/db/tx.ts';
import { apiStatus, normaliseName, type StudentRow } from './common.ts';

/**
 * Possible-duplicate detection (FR-058, DOC-046 §6). Matches names in either script with trigram
 * similarity (pg_trgm, both scripts) and the BKL/IMS number exactly. Searches the given center and,
 * for users permitted elsewhere, the other centers in their students.read scope. Records are never
 * merged automatically: the caller must confirm 'different student'.
 */

/** Minimum trigram similarity for a name match (pg_trgm, 0..1). */
export const DUPLICATE_NAME_SIMILARITY = 0.45;
const MAX_CANDIDATES = 10;

export interface DuplicateInput {
  names: string[];
  studentNumber?: string | null | undefined;
  centerId: string;
  excludeStudentId?: string | undefined;
}

export async function findDuplicates(
  tx: Tx,
  user: UserPrincipal,
  input: DuplicateInput,
): Promise<DuplicateCandidate[]> {
  const scope = user.access.permissions.get('students.read');
  if (!scope) return [];
  const names = [...new Set(input.names.map(normaliseName).filter((n) => n.length >= 2))];
  if (names.length === 0 && !input.studentNumber) return [];
  const centers = scope === 'all' ? null : [...scope];
  const { rows } = await tx.query<
    StudentRow & {
      score: number;
      name_match: boolean;
      number_match: boolean;
    }
  >(
    `WITH cand AS (
       SELECT s.student_id,
              coalesce((SELECT max(greatest(similarity(s.display_name, n),
                                            similarity(coalesce(s.display_name_alt, ''), n)))
                          FROM unnest($1::text[]) n), 0) AS score,
              ($2::text IS NOT NULL AND s.student_number = $2) AS number_match
         FROM student s
        WHERE s.status <> 'merged'
          AND ($3::uuid IS NULL OR s.student_id <> $3)
          AND (EXISTS (SELECT 1 FROM unnest($1::text[]) n
                        WHERE s.display_name % n OR s.display_name_alt % n
                           OR lower(s.display_name) = lower(n) OR lower(s.display_name_alt) = lower(n))
               OR ($2::text IS NOT NULL AND s.student_number = $2))
     )
     SELECT s.student_id, s.display_name, s.display_name_alt, s.short_display_name, s.status,
            s.record_state, ha.center_id AS home_center_id, c.score, c.number_match,
            c.score >= $4 AS name_match
       FROM cand c
       JOIN student s ON s.student_id = c.student_id
       LEFT JOIN LATERAL (
         SELECT a.center_id FROM student_center_assignment a
          WHERE a.student_id = s.student_id AND a.valid_to IS NULL LIMIT 1
       ) ha ON true
      WHERE (c.score >= $4 OR c.number_match)
        -- Visible only through a center in the caller's students.read scope (current or former);
        -- filtered before the limit so out-of-scope look-alikes cannot crowd out visible ones.
        AND EXISTS (SELECT 1 FROM student_center_assignment a
                     WHERE a.student_id = s.student_id
                       AND ($5::uuid[] IS NULL OR a.center_id = ANY($5::uuid[])))
      -- Same center first (FR-058), then BKL number matches, then name similarity.
      ORDER BY (ha.center_id IS NOT DISTINCT FROM $6::uuid) DESC, c.number_match DESC, c.score DESC,
               s.student_id
      LIMIT $7`,
    [
      names,
      input.studentNumber ?? null,
      input.excludeStudentId ?? null,
      DUPLICATE_NAME_SIMILARITY,
      centers,
      input.centerId,
      MAX_CANDIDATES,
    ],
  );
  const out: DuplicateCandidate[] = [];
  for (const r of rows) {
    const sameCenter = r.home_center_id === input.centerId;
    out.push({
      student_id: r.student_id,
      display_name: r.display_name,
      display_name_alt: r.display_name_alt,
      short_display_name: r.short_display_name,
      status: apiStatus(r),
      home_center_id: r.home_center_id,
      same_center: sameCenter,
      matched_on: [
        ...(r.name_match ? (['name'] as const) : []),
        ...(r.number_match ? (['student_number'] as const) : []),
      ],
      score: Math.round(Number(r.score) * 100) / 100,
    });
  }
  return out;
}

export function duplicateInputFromQuery(q: DuplicateCheckQuery): DuplicateInput {
  return {
    names: [q.name, ...(q.name_alt ? [q.name_alt] : [])],
    studentNumber: q.student_number,
    centerId: q.center_id,
    excludeStudentId: q.exclude_student_id,
  };
}
