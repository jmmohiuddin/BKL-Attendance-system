-- 0050 Reporting (WP-C13, WP-C14): monthly summary revisions, stored export files, report indexes and
-- the reporting setting. Forward-only; owned by the reporting module.

-- Monthly summary run (FR-115, DATA-024, API-019): one row per generated revision of a center month.
-- monthly_summary rows of the revision reference it. A revision is written only when the figures
-- differ from the previous one; `source_fingerprint` records the session data it was computed from so
-- that readers can detect late changes cheaply.
CREATE TABLE monthly_summary_run (
  run_id                       uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  center_id                    uuid NOT NULL REFERENCES center (center_id),
  month                        char(7) NOT NULL CHECK (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  revision                     integer NOT NULL CHECK (revision >= 1),
  generated_at                 timestamptz NOT NULL DEFAULT now(),
  source_fingerprint           text NOT NULL CHECK (char_length(source_fingerprint) <= 200),
  content_sha256               bytea NOT NULL CHECK (octet_length(content_sha256) = 32),
  count_incomplete_as_attended boolean NOT NULL,
  students                     integer NOT NULL CHECK (students >= 0),
  sessions                     integer NOT NULL CHECK (sessions >= 0),
  total_seconds                bigint NOT NULL CHECK (total_seconds >= 0),
  unresolved                   integer NOT NULL CHECK (unresolved >= 0),
  trigger                      text NOT NULL CHECK (trigger IN ('schedule', 'read', 'manual', 'export')),
  triggered_by                 uuid REFERENCES staff_user (user_id),
  schema_version               text NOT NULL DEFAULT 'attendance.summary.v1',
  CONSTRAINT monthly_summary_run_revision_key UNIQUE (center_id, month, revision)
);
CREATE INDEX monthly_summary_run_latest_idx ON monthly_summary_run (center_id, month, revision DESC);

-- Last fingerprint for which the figures were recomputed (the run is immutable, so a recompute that
-- found no change is remembered here instead of writing a new revision).
CREATE TABLE monthly_summary_check (
  center_id   uuid NOT NULL REFERENCES center (center_id),
  month       char(7) NOT NULL CHECK (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  fingerprint text NOT NULL CHECK (char_length(fingerprint) <= 200),
  checked_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (center_id, month)
);

ALTER TABLE monthly_summary
  ADD COLUMN run_id              uuid REFERENCES monthly_summary_run (run_id),
  ADD COLUMN total_seconds        bigint NOT NULL DEFAULT 0 CHECK (total_seconds >= 0),
  ADD COLUMN excluded_from_totals integer NOT NULL DEFAULT 0 CHECK (excluded_from_totals >= 0),
  ADD COLUMN provisional          boolean NOT NULL DEFAULT false;
CREATE INDEX monthly_summary_run_rows_idx ON monthly_summary (run_id, student_id);

-- Stored export files (FR-089, API-020, IMP-017). The file is personal data: it is kept encrypted
-- (AES-256-GCM, key from the environment) and only until the export expires; the purge job removes
-- the content and marks export_log.purged_at. export_log stays as the access log (DATA-021).
CREATE TABLE export_file (
  export_id    uuid PRIMARY KEY REFERENCES export_log (export_id),
  center_id    uuid REFERENCES center (center_id),
  content_type text NOT NULL CHECK (char_length(content_type) BETWEEN 1 AND 100),
  byte_size    integer NOT NULL CHECK (byte_size >= 0),
  content_enc  bytea NOT NULL,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX export_log_expiry_idx ON export_log (expires_at) WHERE purged_at IS NULL;
CREATE INDEX export_log_report_idx ON export_log (center_id, report, created_at);

-- Least privilege (0005 grants nothing by default to new tables).
GRANT SELECT, INSERT ON monthly_summary_run TO bkl_app;
GRANT SELECT, INSERT, DELETE ON export_file TO bkl_app;
GRANT SELECT, INSERT, UPDATE ON monthly_summary_check TO bkl_app;

ALTER TABLE monthly_summary_run ENABLE ROW LEVEL SECURITY;
CREATE POLICY monthly_summary_run_center_scope ON monthly_summary_run FOR ALL TO bkl_app
  USING (bkl_center_visible(center_id)) WITH CHECK (bkl_center_visible(center_id));
ALTER TABLE monthly_summary_check ENABLE ROW LEVEL SECURITY;
CREATE POLICY monthly_summary_check_center_scope ON monthly_summary_check FOR ALL TO bkl_app
  USING (bkl_center_visible(center_id)) WITH CHECK (bkl_center_visible(center_id));
ALTER TABLE export_file ENABLE ROW LEVEL SECURITY;
CREATE POLICY export_file_scope ON export_file FOR ALL TO bkl_app
  USING (bkl_center_visible(center_id)) WITH CHECK (bkl_center_visible(center_id));

-- Revisions are evidence of what was reported: never changed once written.
CREATE TRIGGER monthly_summary_run_immutable BEFORE UPDATE OR DELETE ON monthly_summary_run
  FOR EACH ROW EXECUTE FUNCTION bkl_reject_ledger_change();

-- Merge resolution (FR-063, INTEGRATION_CONTRACTS §10): attendance rows keep their original
-- student_id; reports follow merged_into to the surviving record.
CREATE OR REPLACE FUNCTION bkl_student_survivor(p_student uuid) RETURNS uuid
LANGUAGE sql STABLE AS $$
  WITH RECURSIVE chain (id, depth) AS (
    SELECT p_student, 0
    UNION ALL
    SELECT s.merged_into, c.depth + 1
      FROM student s JOIN chain c ON s.student_id = c.id
     WHERE s.merged_into IS NOT NULL AND c.depth < 32
  )
  SELECT id FROM chain ORDER BY depth DESC LIMIT 1
$$;
GRANT EXECUTE ON FUNCTION bkl_student_survivor(uuid) TO bkl_app;

-- Report and history indexes (NFR-008 history p95 <= 2 s, NFR-009 monthly report p95 <= 10 s).
-- Student history over a date range at one center.
CREATE INDEX attendance_session_student_center_date_idx
  ON attendance_session (student_id, center_id, business_date, arrival_time);
-- Daily Register / history pages in arrival order within a day.
CREATE INDEX attendance_session_center_date_arrival_idx
  ON attendance_session (center_id, business_date, arrival_time, session_id);
-- Monthly summary sweep: sessions changed recently (late corrections to older months).
CREATE INDEX attendance_session_updated_idx ON attendance_session (center_id, updated_at);
-- Rejected Scans report: rejected outcomes of a center by time.
CREATE INDEX raw_scan_event_rejected_idx
  ON raw_scan_event (center_id, occurred_at, scan_id)
  WHERE outcome IN ('unknown', 'revoked', 'inactive', 'other_center');

-- Setting (mirrors packages/contracts/src/settings.ts; migrations.test asserts they stay identical).
INSERT INTO configuration (center_id, key, value, effective_from, source, reason)
SELECT NULL, v.key, v.value, '2026-01-01T00:00:00Z'::timestamptz, 'seed', v.reason
  FROM (VALUES
  ('summary_incomplete_counts_as_attended', 'true'::jsonb, 'PROVISIONAL - BR-ATT-036 / FR-056 / DOC-019 §16: Incomplete visit counts as attended (OQ-020)')
  ) AS v (key, value, reason);
