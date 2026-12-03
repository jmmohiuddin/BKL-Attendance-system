-- 0040 Corrections, approvals, reporting periods, paper back-entry and audit digests
-- (WP-C10..C12: FR-045..FR-053, FR-090, FR-101, FR-103..FR-105, BR-ATT-021..028, DATA-008, OPS-016).
-- Forward-only; owned by the corrections and audit modules.

-- Correction metadata (DATA-008, BR-ATT-025, BR-ATT-026, FR-052, FR-053). The correction row stays
-- insert-only (0005 triggers): everything known when the change is requested is stored on insert.
--   reverses              : the applied correction this one reverses (void/replacement reversal, undo)
--   base_version          : version of the target session the change was based on (optimistic lock)
--   approval_reason       : why approval is needed (domain correctionAuthority)
--   approver_roles        : roles that may approve (the approver must be a different person)
--   self_approval_allowed : single-staff center may self-approve with a reason (listed on the HQ report)
--   confirmed             : the actor confirmed a high-impact change (move, void, shift > 60 min)
ALTER TABLE correction
  ADD COLUMN reverses              uuid REFERENCES correction (correction_id),
  ADD COLUMN base_version          integer CHECK (base_version IS NULL OR base_version >= 1),
  ADD COLUMN approval_reason       text CHECK (approval_reason IS NULL OR approval_reason IN
                                     ('propose_only', 'older_than_previous_month', 'period_locked', 'hq_initiated')),
  ADD COLUMN approver_roles        text[] NOT NULL DEFAULT '{}',
  ADD COLUMN self_approval_allowed boolean NOT NULL DEFAULT false,
  ADD COLUMN confirmed             boolean NOT NULL DEFAULT false,
  -- Rows written before 0040 (and the attendance module's day-level records) carry no reason; a
  -- correction that names an approval reason must name who may approve it.
  ADD CONSTRAINT correction_reason_has_approvers
    CHECK (approval_reason IS NULL OR (approval_status = 'pending' AND cardinality(approver_roles) > 0)),
  ADD CONSTRAINT correction_not_self_reversing CHECK (reverses IS NULL OR reverses <> correction_id);
CREATE INDEX correction_reverses_idx ON correction (reverses) WHERE reverses IS NOT NULL;
CREATE INDEX correction_session_idx ON correction (session_id) WHERE session_id IS NOT NULL;
CREATE INDEX correction_period_idx ON correction (center_id, period_month);

-- Application of a correction to the ledger (insert-only). A correction that needs no approval is
-- applied in the transaction that records it; a pending one when it is approved. The lock state of
-- the record's month AT APPLICATION drives the 'changed after reporting' report (FR-090, BR-ATT-027).
CREATE TABLE correction_application (
  correction_id   uuid PRIMARY KEY REFERENCES correction (correction_id),
  center_id       uuid NOT NULL REFERENCES center (center_id),
  session_id      uuid NOT NULL REFERENCES attendance_session (session_id),
  session_version integer NOT NULL CHECK (session_version >= 1),
  period_state    text NOT NULL CHECK (period_state IN ('open', 'locked')),
  after_summary   jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(after_summary) = 'object'),
  applied_by      uuid NOT NULL REFERENCES staff_user (user_id),
  applied_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX correction_application_center_time_idx ON correction_application (center_id, applied_at);
CREATE INDEX correction_application_session_idx ON correction_application (session_id);

-- An application must belong to an applicable correction in the same center.
CREATE OR REPLACE FUNCTION bkl_correction_application_check() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  c correction%ROWTYPE;
  d text;
BEGIN
  SELECT * INTO c FROM correction WHERE correction_id = NEW.correction_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'correction % not found', NEW.correction_id USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF c.center_id <> NEW.center_id THEN
    RAISE EXCEPTION 'application center must match the correction center' USING ERRCODE = 'check_violation';
  END IF;
  IF c.approval_status = 'pending' THEN
    SELECT decision INTO d FROM correction_approval WHERE correction_id = NEW.correction_id;
    IF d IS DISTINCT FROM 'approved' THEN
      RAISE EXCEPTION 'a pending correction is applied only after approval' USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER correction_application_check BEFORE INSERT ON correction_application
  FOR EACH ROW EXECUTE FUNCTION bkl_correction_application_check();
CREATE TRIGGER correction_application_immutable BEFORE UPDATE OR DELETE ON correction_application
  FOR EACH ROW EXECUTE FUNCTION bkl_reject_ledger_change();
CREATE TRIGGER correction_application_no_truncate BEFORE TRUNCATE ON correction_application
  FOR EACH STATEMENT EXECUTE FUNCTION bkl_reject_truncate();

-- Paper fallback incidents (FR-105, OPS-016, DOC-027 §5 "Back-enter a paper sheet"): the incident
-- number written on the paper sheet; rows are back-entered as corrections with source 'paper' and
-- source_ref = incident_ref; the incident is closed when every row is entered.
CREATE TABLE paper_incident (
  incident_id   uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  center_id     uuid NOT NULL REFERENCES center (center_id),
  incident_ref  text NOT NULL CHECK (incident_ref ~ '^[A-Za-z0-9][A-Za-z0-9._/-]{0,39}$'),
  business_date date NOT NULL,
  status        text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  note          text CHECK (note IS NULL OR char_length(note) BETWEEN 3 AND 200),
  opened_by     uuid NOT NULL REFERENCES staff_user (user_id),
  opened_at     timestamptz NOT NULL DEFAULT now(),
  closed_by     uuid REFERENCES staff_user (user_id),
  closed_at     timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  version       integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  CONSTRAINT paper_incident_ref_key UNIQUE (center_id, incident_ref),
  CONSTRAINT paper_incident_closed_consistent
    CHECK ((status = 'closed') = (closed_at IS NOT NULL) AND (closed_at IS NULL) = (closed_by IS NULL))
);
CREATE TRIGGER paper_incident_touch BEFORE UPDATE ON paper_incident FOR EACH ROW EXECUTE FUNCTION bkl_touch_row();
CREATE INDEX paper_incident_center_idx ON paper_incident (center_id, business_date);

-- Paper rows already decided ('keep' the existing record) are recorded so that the sheet can be
-- reconciled; created / corrected rows are the corrections themselves (source_ref = incident_ref).
CREATE TABLE paper_entry_decision (
  decision_id   uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  incident_id   uuid NOT NULL REFERENCES paper_incident (incident_id),
  center_id     uuid NOT NULL REFERENCES center (center_id),
  row_ref       text NOT NULL CHECK (char_length(row_ref) BETWEEN 1 AND 20),
  student_id    uuid NOT NULL REFERENCES student (student_id),
  session_id    uuid REFERENCES attendance_session (session_id),
  decision      text NOT NULL CHECK (decision IN ('kept_existing')),
  sheet_values  jsonb NOT NULL CHECK (jsonb_typeof(sheet_values) = 'object'),
  decided_by    uuid NOT NULL REFERENCES staff_user (user_id),
  decided_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT paper_entry_decision_row_key UNIQUE (incident_id, row_ref)
);
CREATE TRIGGER paper_entry_decision_immutable BEFORE UPDATE OR DELETE ON paper_entry_decision
  FOR EACH ROW EXECUTE FUNCTION bkl_reject_ledger_change();

-- Audit digests (FR-103, SEC-029): the verification outcome of each daily digest and of on-demand
-- verifications that compared stored digests is recorded in audit_event itself; audit_digest keeps
-- its 0003 shape plus the time the mismatch alert was raised.
ALTER TABLE audit_digest
  ADD COLUMN alerted_at timestamptz,
  ADD COLUMN checked_rows bigint CHECK (checked_rows IS NULL OR checked_rows >= 0);

-- Privileges (0005 policy: feature migrations grant their own tables).
GRANT SELECT, INSERT ON correction_application, paper_entry_decision TO bkl_app;
GRANT SELECT, INSERT, UPDATE ON paper_incident TO bkl_app;

ALTER TABLE correction_application ENABLE ROW LEVEL SECURITY;
CREATE POLICY correction_application_center_scope ON correction_application FOR ALL TO bkl_app
  USING (bkl_center_visible(center_id)) WITH CHECK (bkl_center_visible(center_id));
ALTER TABLE paper_incident ENABLE ROW LEVEL SECURITY;
CREATE POLICY paper_incident_center_scope ON paper_incident FOR ALL TO bkl_app
  USING (bkl_center_visible(center_id)) WITH CHECK (bkl_center_visible(center_id));
ALTER TABLE paper_entry_decision ENABLE ROW LEVEL SECURITY;
CREATE POLICY paper_entry_decision_center_scope ON paper_entry_decision FOR ALL TO bkl_app
  USING (bkl_center_visible(center_id)) WITH CHECK (bkl_center_visible(center_id));

-- Settings (mirror packages/contracts/src/settings.ts; migrations.test asserts they stay identical).
INSERT INTO configuration (center_id, key, value, effective_from, source, reason)
SELECT NULL, v.key, v.value, '2026-01-01T00:00:00Z'::timestamptz, 'seed', v.reason
  FROM (VALUES
  ('correction_undo_s', '10'::jsonb, 'PROVISIONAL - FR-052 / DOC-027 §4: routine corrections offer a 10-second undo'),
  ('period_lock_reminder_day', '5'::jsonb, 'PROVISIONAL - FR-051 / BR-ATT-027: remind to lock the previous month from this day (reminder day per BKL)')
  ) AS v (key, value, reason);
