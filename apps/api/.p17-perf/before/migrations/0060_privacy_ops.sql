-- 0060 Privacy operations, retention and operations support (WP-C15, WP-C16, WP-B2).
-- Forward-only; adds to the applied baseline without changing earlier files.

-- Data-subject request log (FR-113, SEC-037, NFR-061: answered within 30 days) -----------------------
-- One row per request received by BKL about one student. The row holds references only: who asked is
-- recorded as a relationship and a pointer to where BKL keeps the original request (no contact data,
-- DOC-017 §4 data minimisation). center_id = the student's home center when the request was logged
-- (center scope for RLS); the request itself is handled by HQ (privacy.manage).
CREATE TABLE privacy_request (
  request_id         uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  student_id         uuid NOT NULL REFERENCES student (student_id),
  center_id          uuid NOT NULL REFERENCES center (center_id),
  type               text NOT NULL CHECK (type IN ('access', 'rectification', 'erasure')),
  status             text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'completed', 'rejected')),
  requester          text NOT NULL CHECK (requester IN ('guardian', 'student', 'authority', 'other')),
  request_reference  text NOT NULL CHECK (char_length(request_reference) BETWEEN 1 AND 80),
  received_at        timestamptz NOT NULL,
  due_at             timestamptz NOT NULL,
  note               text CHECK (note IS NULL OR char_length(note) BETWEEN 3 AND 500),
  counsel_reference  text CHECK (counsel_reference IS NULL OR char_length(counsel_reference) BETWEEN 1 AND 80),
  outcome            text CHECK (outcome IS NULL OR outcome IN ('exported', 'rectified', 'anonymised', 'no_change', 'rejected')),
  outcome_note       text CHECK (outcome_note IS NULL OR char_length(outcome_note) BETWEEN 3 AND 500),
  last_exported_at   timestamptz,
  export_count       integer NOT NULL DEFAULT 0 CHECK (export_count >= 0),
  closed_at          timestamptz,
  closed_by          uuid REFERENCES staff_user (user_id),
  created_by         uuid NOT NULL REFERENCES staff_user (user_id),
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  version            integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  CONSTRAINT privacy_request_due_after_receipt CHECK (due_at > received_at),
  CONSTRAINT privacy_request_closed_consistent
    CHECK ((status = 'open') = (closed_at IS NULL) AND (status = 'open') = (closed_by IS NULL)
           AND (status = 'open') = (outcome IS NULL)),
  CONSTRAINT privacy_request_rejected_outcome CHECK ((status = 'rejected') = (outcome IS NOT DISTINCT FROM 'rejected')),
  CONSTRAINT privacy_request_rejected_reason CHECK (status <> 'rejected' OR outcome_note IS NOT NULL),
  CONSTRAINT privacy_request_anonymised_needs_counsel
    CHECK (outcome IS DISTINCT FROM 'anonymised' OR (type = 'erasure' AND counsel_reference IS NOT NULL))
);
CREATE TRIGGER privacy_request_touch BEFORE UPDATE ON privacy_request
  FOR EACH ROW EXECUTE FUNCTION bkl_touch_row();
CREATE INDEX privacy_request_order_idx ON privacy_request (received_at, request_id);
CREATE INDEX privacy_request_open_due_idx ON privacy_request (due_at) WHERE status = 'open';
CREATE INDEX privacy_request_student_idx ON privacy_request (student_id);

GRANT SELECT, INSERT, UPDATE ON privacy_request TO bkl_app;
ALTER TABLE privacy_request ENABLE ROW LEVEL SECURITY;
CREATE POLICY privacy_request_center_scope ON privacy_request FOR ALL TO bkl_app
  USING (bkl_center_visible(center_id)) WITH CHECK (bkl_center_visible(center_id));

-- Anonymisation is one-way (DOC-014 §13, DOC-017 §17: name removed, internal ID kept) -------------
-- Once student.anonymised_at is set, no code path may put a name, BKL number or consent reference
-- back on the record, clear the marker, or make the record scannable again.
CREATE OR REPLACE FUNCTION bkl_student_anonymised_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.anonymised_at IS NULL THEN
    RETURN NEW;
  END IF;
  IF NEW.anonymised_at IS DISTINCT FROM OLD.anonymised_at
     OR NEW.display_name IS DISTINCT FROM OLD.display_name
     OR NEW.display_name_alt IS DISTINCT FROM OLD.display_name_alt
     OR NEW.short_display_name IS DISTINCT FROM OLD.short_display_name
     OR NEW.student_number IS DISTINCT FROM OLD.student_number
     OR NEW.consent_reference IS DISTINCT FROM OLD.consent_reference
     OR (NEW.status = 'active' AND OLD.status <> 'active') THEN
    RAISE EXCEPTION 'student record is anonymised and cannot be re-identified or reactivated'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER student_anonymised_guard BEFORE UPDATE ON student
  FOR EACH ROW EXECUTE FUNCTION bkl_student_anonymised_guard();
CREATE INDEX student_anonymised_idx ON student (anonymised_at) WHERE anonymised_at IS NOT NULL;

-- Access-request copies are logged as exports in JSON (FR-113 access export, IMP-017 export log) ---
ALTER TABLE export_log DROP CONSTRAINT export_log_format_check;
ALTER TABLE export_log
  ADD CONSTRAINT export_log_format_check CHECK (format IN ('csv', 'xlsx', 'json'));

-- Retention bookkeeping look-ups (NFR-060 job reports) -------------------------------------------
CREATE INDEX retention_run_started_idx ON retention_run (started_at, run_id);
-- Rejected-scan retention (BR-ATT-034) reads non-attendance scans by age.
CREATE INDEX raw_scan_event_rejected_age_idx ON raw_scan_event (recorded_at)
  WHERE outcome NOT IN ('arrival', 'departure');
-- Ops: capture latency per center and day (NFR-108) and availability (NFR-020) read by time.
CREATE INDEX raw_scan_event_center_recorded_idx ON raw_scan_event (center_id, recorded_at);
CREATE INDEX station_status_log_heartbeat_idx ON station_status_log (center_id, at)
  WHERE event = 'heartbeat';
CREATE INDEX station_status_log_age_idx ON station_status_log (at);
CREATE INDEX export_log_age_idx ON export_log (created_at);

-- Settings (mirror packages/contracts/src/settings.ts; migrations.test asserts they stay identical).
INSERT INTO configuration (center_id, key, value, effective_from, source, reason)
SELECT NULL, v.key, v.value, '2026-01-01T00:00:00Z'::timestamptz, 'seed', v.reason
  FROM (VALUES
  ('retention_purge_enabled', 'false'::jsonb, 'PROVISIONAL - OPS-027 / NFR-060: purge jobs delete only after BKL sets the periods (OQ-016); until then they report'),
  ('retention_station_log_days', '90'::jsonb, 'PROVISIONAL - DOC-013 §18: application and station logs 30-90 days'),
  ('dsr_response_days', '30'::jsonb, 'PROVISIONAL - NFR-061 / PRV-006 / DOC-050 §13: data-subject requests answered within 30 days')
  ) AS v (key, value, reason);
