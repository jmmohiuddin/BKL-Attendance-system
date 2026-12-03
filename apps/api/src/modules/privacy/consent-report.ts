import type { ConsentReport } from '@bkl/contracts';
import type { Tx } from '../../core/db/tx.ts';

/**
 * Consent-reference data check (FR-114, SEC-035, NFR-057 "zero scannable students without consent
 * reference", TC-NFR-022). Counts per center of active students, students without a consent reference
 * and those of them who still hold a usable code. With the consent gate ON the scan pipeline already
 * refuses such a child (outcome inactive, reason consent_missing); the report shows how many records
 * staff must complete before the gate can be switched on without blocking children.
 *
 * Counts only: the list of students is in the register (`GET /students?consent_missing=true`).
 */
export async function consentReport(
  tx: Tx,
  scope: { all: boolean; centerIds: string[] },
  consentGate: boolean,
  now: Date = new Date(),
): Promise<ConsentReport> {
  const { rows } = await tx.query<{
    center_id: string;
    center_code: string;
    active_students: number;
    missing_consent_reference: number;
    scannable_without_consent: number;
  }>(
    `WITH home AS (
       SELECT a.center_id, s.student_id, s.consent_reference
         FROM student s
         JOIN student_center_assignment a ON a.student_id = s.student_id AND a.valid_to IS NULL
        WHERE s.status = 'active' AND s.record_state = 'complete' AND s.anonymised_at IS NULL
     )
     SELECT c.center_id, c.center_code,
            count(h.student_id)::int AS active_students,
            count(h.student_id) FILTER (WHERE h.consent_reference IS NULL)::int AS missing_consent_reference,
            count(h.student_id) FILTER (
              WHERE h.consent_reference IS NULL AND EXISTS (
                SELECT 1 FROM credential_assignment ca
                  JOIN scan_credential sc ON sc.credential_id = ca.credential_id
                 WHERE ca.student_id = h.student_id AND ca.valid_to IS NULL AND sc.status = 'active'))::int
              AS scannable_without_consent
       FROM center c
       LEFT JOIN home h ON h.center_id = c.center_id
      WHERE c.status = 'active' AND ($1::boolean OR c.center_id = ANY($2::uuid[]))
      GROUP BY c.center_id, c.center_code
      ORDER BY c.center_code`,
    [scope.all, scope.centerIds],
  );
  const scannable = rows.reduce((n, r) => n + r.scannable_without_consent, 0);
  return {
    generated_at: now.toISOString(),
    consent_gate: consentGate,
    // With the gate ON a scannable child without a reference is refused at the station, so the
    // target is about the register: zero such records.
    target_met: scannable === 0,
    centers: rows,
  };
}
