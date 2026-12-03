-- 0020 Student register, scan credentials and import (WP-C5, WP-C6, WP-C7).
-- Forward-only; adds to the reference layer created in 0002/0003 without changing applied files.

-- FR-062 Draft records ---------------------------------------------------------------------------
-- An incomplete record is saved as a draft. A draft is never scannable: its status is held at
-- 'inactive' (so every consumer of student.status - scan interpretation, station roster - already
-- rejects it, BR-ATT-003) and record_state tells staff screens that it is incomplete rather than
-- deactivated. The API reports such a record with status 'draft'.
ALTER TABLE student
  ADD COLUMN record_state text NOT NULL DEFAULT 'complete'
    CONSTRAINT student_record_state_check CHECK (record_state IN ('draft', 'complete'));
ALTER TABLE student
  ADD CONSTRAINT student_draft_not_scannable CHECK (record_state = 'complete' OR status = 'inactive');

CREATE INDEX student_draft_idx ON student (created_at) WHERE record_state = 'draft';
-- Import reversal (FR-094) and merge look-ups.
CREATE INDEX student_import_batch_idx ON student (import_batch_id) WHERE import_batch_id IS NOT NULL;
CREATE INDEX student_merged_into_idx ON student (merged_into) WHERE merged_into IS NOT NULL;
-- Search by BKL/IMS number in any status (the unique index only covers active/inactive rows).
CREATE INDEX student_number_lookup_idx ON student (student_number) WHERE student_number IS NOT NULL;
-- Ordered register lists (display name, id) with cursor pagination.
CREATE INDEX student_display_name_order_idx ON student (display_name, student_id);
CREATE INDEX program_enrollment_student_idx ON program_enrollment (student_id);
CREATE INDEX credential_assignment_credential_idx ON credential_assignment (credential_id, valid_from);

-- DATA-015 import batch: file format next to name and hash (the file itself is never stored).
ALTER TABLE import_batch
  ADD COLUMN format text CONSTRAINT import_batch_format_check CHECK (format IS NULL OR format IN ('csv', 'xlsx'));
CREATE INDEX import_batch_created_idx ON import_batch (created_at, batch_id);

-- Credential assignment reasons (DOC-013 21.7): add the two system moves that keep a credential with
-- the same child - a center transfer (roster of the new center) and a logical merge (FR-063).
ALTER TABLE credential_assignment DROP CONSTRAINT credential_assignment_reason_check;
ALTER TABLE credential_assignment
  ADD CONSTRAINT credential_assignment_reason_check
  CHECK (reason IS NULL OR reason IN ('issued', 'lost', 'damaged', 'replaced', 'transferred', 'merged'));

-- FR-063 / FR-065: a credential is never reassigned to a different child. A logical merge folds a
-- duplicate record of the SAME child into the survivor, so a credential of a record that has been
-- merged (directly or through a chain) into the new owner may move to it (Track 8 W13: credentials
-- are moved to the survivor). Every other change of student is still rejected.
CREATE OR REPLACE FUNCTION bkl_student_merged_into(from_student uuid, to_student uuid) RETURNS boolean
LANGUAGE sql STABLE AS $$
  WITH RECURSIVE chain (id, depth) AS (
    SELECT s.merged_into, 1 FROM student s WHERE s.student_id = from_student AND s.merged_into IS NOT NULL
    UNION ALL
    SELECT s.merged_into, c.depth + 1
      FROM student s JOIN chain c ON s.student_id = c.id
     WHERE s.merged_into IS NOT NULL AND c.depth < 32
  )
  SELECT EXISTS (SELECT 1 FROM chain WHERE id = to_student)
$$;

CREATE OR REPLACE FUNCTION bkl_credential_same_student() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM credential_assignment ca
     WHERE ca.credential_id = NEW.credential_id
       AND ca.student_id <> NEW.student_id
       AND ca.assignment_id <> NEW.assignment_id
       AND NOT bkl_student_merged_into(ca.student_id, NEW.student_id)
  ) THEN
    RAISE EXCEPTION 'a credential is never reassigned to a different student'
      USING ERRCODE = 'check_violation';
  END IF;
  IF TG_OP = 'UPDATE' AND (NEW.credential_id <> OLD.credential_id OR NEW.student_id <> OLD.student_id
                           OR NEW.valid_from <> OLD.valid_from) THEN
    RAISE EXCEPTION 'credential assignment identity is immutable; end it and create a new one'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END
$$;

GRANT EXECUTE ON FUNCTION bkl_student_merged_into(uuid, uuid) TO bkl_app;

-- FR-114 consent gate (PRV-002): OFF until BKL approves (OQ-010, OQ-029). Mirrors
-- packages/contracts/src/settings.ts (consent_gate); migrations.test asserts they stay identical.
INSERT INTO configuration (center_id, key, value, effective_from, source, reason)
VALUES (NULL, 'consent_gate', 'false'::jsonb, '2026-01-01T00:00:00Z'::timestamptz, 'seed',
        'PROVISIONAL - FR-114 / PRV-002: consent gate OFF until BKL approves (OQ-010, OQ-029)');
