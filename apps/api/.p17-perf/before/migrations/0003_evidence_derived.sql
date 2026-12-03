-- 0003 Evidence, derived and audit layers (DOC-013 §21.12-21.23, §15-17).

-- 21.19 import_batch ------------------------------------------------------------------------------
CREATE TABLE import_batch (
  batch_id        uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  center_id       uuid REFERENCES center (center_id),
  file_name       text NOT NULL CHECK (char_length(file_name) BETWEEN 1 AND 255),
  file_sha256     bytea NOT NULL CHECK (octet_length(file_sha256) = 32),
  rows_total      integer NOT NULL DEFAULT 0 CHECK (rows_total >= 0),
  rows_ok         integer NOT NULL DEFAULT 0 CHECK (rows_ok >= 0),
  rows_error      integer NOT NULL DEFAULT 0 CHECK (rows_error >= 0),
  rows_duplicate  integer NOT NULL DEFAULT 0 CHECK (rows_duplicate >= 0),
  status          text NOT NULL DEFAULT 'dry_run' CHECK (status IN ('dry_run', 'committed', 'reversed')),
  report          jsonb,                 -- row-level validation results (no extra personal data)
  created_by      uuid NOT NULL REFERENCES staff_user (user_id),
  created_at      timestamptz NOT NULL DEFAULT now(),
  committed_by    uuid REFERENCES staff_user (user_id),
  committed_at    timestamptz,
  reversed_by     uuid REFERENCES staff_user (user_id),
  reversed_at     timestamptz,
  updated_at      timestamptz NOT NULL DEFAULT now(),
  version         integer NOT NULL DEFAULT 1 CHECK (version >= 1)
);
CREATE TRIGGER import_batch_touch BEFORE UPDATE ON import_batch FOR EACH ROW EXECUTE FUNCTION bkl_touch_row();
ALTER TABLE student ADD CONSTRAINT student_import_batch_fk FOREIGN KEY (import_batch_id) REFERENCES import_batch (batch_id);

-- 21.12 raw_scan_event (evidence, append-only) ----------------------------------------------------
-- Every scan received, accepted or not. scan_id = station event ID (UNIQUE = processed once).
-- attendance_event_id is assigned by the application before insert (the FK is deferred to commit),
-- so the row never needs an UPDATE.
CREATE TABLE raw_scan_event (
  scan_id             uuid PRIMARY KEY,
  device_id           uuid NOT NULL REFERENCES device (device_id),
  center_id           uuid NOT NULL REFERENCES center (center_id),
  credential_id       uuid REFERENCES scan_credential (credential_id),
  student_id          uuid REFERENCES student (student_id),
  value_masked        text NOT NULL CHECK (char_length(value_masked) <= 8),
  value_hash          bytea CHECK (value_hash IS NULL OR octet_length(value_hash) = 32),
  occurred_at         timestamptz NOT NULL,
  recorded_at         timestamptz NOT NULL DEFAULT now(),   -- database commit (server time of record)
  received_at         timestamptz NOT NULL DEFAULT now(),   -- central receipt
  sequence            bigint NOT NULL CHECK (sequence >= 0),
  outcome             text NOT NULL CHECK (outcome IN ('arrival', 'departure', 'ignored_repeat', 'unknown', 'revoked', 'inactive', 'other_center', 'checked_out_today', 'suppressed', 'error')),
  rule_config_version bigint NOT NULL,
  attendance_event_id uuid,
  offline             boolean NOT NULL DEFAULT false,
  provisional_outcome text CHECK (provisional_outcome IS NULL OR provisional_outcome IN ('arrival', 'departure', 'ignored_repeat', 'unknown', 'revoked', 'inactive', 'other_center', 'checked_out_today', 'suppressed', 'error')),
  clock_offset_s      integer,
  flags               text[] NOT NULL DEFAULT '{}',
  CONSTRAINT raw_scan_event_accepted_has_event CHECK (
    (outcome IN ('arrival', 'departure')) = (attendance_event_id IS NOT NULL)
  )
);
CREATE INDEX raw_scan_event_center_time_idx ON raw_scan_event (center_id, occurred_at);
CREATE INDEX raw_scan_event_device_seq_idx ON raw_scan_event (device_id, sequence);
CREATE INDEX raw_scan_event_credential_idx ON raw_scan_event (credential_id) WHERE credential_id IS NOT NULL;
CREATE INDEX raw_scan_event_student_idx ON raw_scan_event (student_id, occurred_at) WHERE student_id IS NOT NULL;
CREATE INDEX raw_scan_event_value_hash_idx ON raw_scan_event (value_hash) WHERE value_hash IS NOT NULL;

-- Raw scan center must be the device's center (DOC-013 21.12).
CREATE OR REPLACE FUNCTION bkl_raw_scan_center_check() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM device d WHERE d.device_id = NEW.device_id AND d.center_id = NEW.center_id) THEN
    RAISE EXCEPTION 'raw scan center must match the device center' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER raw_scan_event_center_check BEFORE INSERT ON raw_scan_event
  FOR EACH ROW EXECUTE FUNCTION bkl_raw_scan_center_check();

-- 21.15 correction (evidence, append-only) --------------------------------------------------------
-- Staff changes as new records linked to their targets; approval decisions are separate insert-only
-- rows (correction_approval) so that neither table is ever updated.
CREATE TABLE correction (
  correction_id   uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  center_id       uuid NOT NULL REFERENCES center (center_id),
  type            text NOT NULL CHECK (type IN ('add_arrival', 'add_departure', 'void', 'replace_time', 'move_student', 'convert_repeat', 'reopen')),
  target_ids      uuid[] NOT NULL DEFAULT '{}',
  student_id      uuid REFERENCES student (student_id),
  session_id      uuid,                    -- FK below (attendance_session)
  business_date   date,
  before_value    jsonb NOT NULL DEFAULT '{}'::jsonb,
  after_value     jsonb NOT NULL DEFAULT '{}'::jsonb,
  reason_code     text NOT NULL CHECK (reason_code IN ('missed_scan', 'forgot_sheet', 'scanner_down', 'wrong_sheet_used', 'duplicate_scan', 'staff_error', 'paper_fallback', 'other')),
  note            text CHECK (note IS NULL OR char_length(note) BETWEEN 10 AND 200),
  source          text NOT NULL DEFAULT 'staff' CHECK (source IN ('staff', 'paper')),
  source_ref      text CHECK (source_ref IS NULL OR char_length(source_ref) <= 40),
  actor_id        uuid NOT NULL REFERENCES staff_user (user_id),
  approval_status text NOT NULL CHECK (approval_status IN ('not_required', 'pending')),
  period_state    text NOT NULL CHECK (period_state IN ('open', 'locked')),
  period_month    char(7) CHECK (period_month IS NULL OR period_month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  created_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT correction_note_for_other CHECK (reason_code <> 'other' OR note IS NOT NULL),
  CONSTRAINT correction_paper_has_ref CHECK (source <> 'paper' OR source_ref IS NOT NULL)
);
CREATE INDEX correction_center_time_idx ON correction (center_id, created_at);
CREATE INDEX correction_pending_idx ON correction (center_id) WHERE approval_status = 'pending';
CREATE INDEX correction_targets_idx ON correction USING gin (target_ids);
CREATE INDEX correction_student_idx ON correction (student_id, business_date);

CREATE TABLE correction_approval (
  approval_id   uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  correction_id uuid NOT NULL UNIQUE REFERENCES correction (correction_id),
  center_id     uuid NOT NULL REFERENCES center (center_id),
  decision      text NOT NULL CHECK (decision IN ('approved', 'rejected')),
  approver_id   uuid NOT NULL REFERENCES staff_user (user_id),
  self_approval boolean NOT NULL DEFAULT false,   -- single-staff center, with reason (BR-ATT-026)
  note          text CHECK (note IS NULL OR char_length(note) BETWEEN 3 AND 200),
  decided_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT correction_approval_self_needs_note CHECK (NOT self_approval OR note IS NOT NULL)
);

-- Approver differs from actor unless an explicit, reasoned single-staff self-approval (BR-ATT-026).
CREATE OR REPLACE FUNCTION bkl_correction_approval_check() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  c correction%ROWTYPE;
BEGIN
  SELECT * INTO c FROM correction WHERE correction_id = NEW.correction_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'correction % not found', NEW.correction_id USING ERRCODE = 'foreign_key_violation';
  END IF;
  IF c.approval_status <> 'pending' THEN
    RAISE EXCEPTION 'correction does not require approval' USING ERRCODE = 'check_violation';
  END IF;
  IF c.center_id <> NEW.center_id THEN
    RAISE EXCEPTION 'approval center must match the correction center' USING ERRCODE = 'check_violation';
  END IF;
  IF c.actor_id = NEW.approver_id AND NOT NEW.self_approval THEN
    RAISE EXCEPTION 'approver must differ from the person who made the correction' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER correction_approval_check BEFORE INSERT ON correction_approval
  FOR EACH ROW EXECUTE FUNCTION bkl_correction_approval_check();

-- Effective approval status of a correction.
CREATE VIEW correction_status AS
  SELECT c.correction_id,
         c.center_id,
         coalesce(a.decision, c.approval_status) AS approval_status,
         a.approver_id,
         a.decided_at AS approved_at,
         a.self_approval
    FROM correction c
    LEFT JOIN correction_approval a ON a.correction_id = c.correction_id;
ALTER VIEW correction_status SET (security_invoker = true);

-- 21.13 attendance_event (evidence) ---------------------------------------------------------------
-- Only status may change, and only effective -> voided | superseded (IMP-009, BR-ATT-028).
CREATE TABLE attendance_event (
  attendance_event_id  uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  student_id           uuid NOT NULL REFERENCES student (student_id),
  center_id            uuid NOT NULL REFERENCES center (center_id),
  type                 text NOT NULL CHECK (type IN ('arrival', 'departure')),
  effective_time       timestamptz NOT NULL,
  business_date        date NOT NULL,
  recorded_at          timestamptz NOT NULL DEFAULT now(),
  source               text NOT NULL CHECK (source IN ('scan', 'staff', 'paper', 'system')),
  source_ref           text CHECK (source_ref IS NULL OR char_length(source_ref) <= 40),
  status               text NOT NULL DEFAULT 'effective' CHECK (status IN ('effective', 'voided', 'superseded')),
  scan_id              uuid UNIQUE REFERENCES raw_scan_event (scan_id),
  correction_id        uuid REFERENCES correction (correction_id),
  supersedes           uuid REFERENCES attendance_event (attendance_event_id),
  created_by           uuid REFERENCES staff_user (user_id),
  flags                text[] NOT NULL DEFAULT '{}',
  rule_config_version  bigint,
  status_changed_at    timestamptz,
  status_correction_id uuid REFERENCES correction (correction_id),
  CONSTRAINT attendance_event_scan_source CHECK ((source = 'scan') = (scan_id IS NOT NULL)),
  CONSTRAINT attendance_event_manual_actor CHECK (source NOT IN ('staff', 'paper') OR created_by IS NOT NULL),
  CONSTRAINT attendance_event_paper_ref CHECK (source <> 'paper' OR source_ref IS NOT NULL),
  CONSTRAINT attendance_event_status_meta CHECK ((status = 'effective') = (status_changed_at IS NULL))
);
CREATE INDEX attendance_event_center_time_idx ON attendance_event (center_id, effective_time);
CREATE INDEX attendance_event_student_date_idx ON attendance_event (student_id, business_date);

ALTER TABLE raw_scan_event
  ADD CONSTRAINT raw_scan_event_attendance_event_fk FOREIGN KEY (attendance_event_id)
  REFERENCES attendance_event (attendance_event_id) DEFERRABLE INITIALLY DEFERRED;

CREATE OR REPLACE FUNCTION bkl_attendance_event_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    IF current_user <> 'bkl_app' AND coalesce(current_setting('bkl.retention_purge', true), '') = 'on' THEN
      RETURN OLD;
    END IF;
    RAISE EXCEPTION 'attendance_event rows are never deleted' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF OLD.status <> 'effective' OR NEW.status NOT IN ('voided', 'superseded') THEN
    RAISE EXCEPTION 'attendance_event status may only change effective -> voided|superseded (% -> %)', OLD.status, NEW.status
      USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF (to_jsonb(NEW) - 'status' - 'status_changed_at' - 'status_correction_id')
     IS DISTINCT FROM (to_jsonb(OLD) - 'status' - 'status_changed_at' - 'status_correction_id') THEN
    RAISE EXCEPTION 'attendance_event columns other than status are immutable' USING ERRCODE = 'insufficient_privilege';
  END IF;
  IF NEW.status_changed_at IS NULL THEN
    NEW.status_changed_at := now();
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER attendance_event_guard BEFORE UPDATE OR DELETE ON attendance_event
  FOR EACH ROW EXECUTE FUNCTION bkl_attendance_event_guard();
CREATE TRIGGER attendance_event_no_truncate BEFORE TRUNCATE ON attendance_event
  FOR EACH STATEMENT EXECUTE FUNCTION bkl_reject_truncate();

-- 21.14 attendance_session (derived, rebuildable) -------------------------------------------------
CREATE TABLE attendance_session (
  session_id         uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  student_id         uuid NOT NULL REFERENCES student (student_id),
  center_id          uuid NOT NULL REFERENCES center (center_id),
  business_date      date NOT NULL,
  arrival_event_id   uuid NOT NULL UNIQUE REFERENCES attendance_event (attendance_event_id),
  departure_event_id uuid UNIQUE REFERENCES attendance_event (attendance_event_id),
  arrival_time       timestamptz NOT NULL,
  departure_time     timestamptz,
  state              text NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'closed', 'incomplete', 'voided')),
  flags              text[] NOT NULL DEFAULT '{}',
  duration_seconds   integer,
  enrollment_ids     uuid[] NOT NULL DEFAULT '{}',   -- enrollments active that day (DOC-013 §9)
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now(),
  version            integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  -- VR-02 / DOC-013 §15: departure after arrival
  CONSTRAINT attendance_session_departure_after_arrival CHECK (departure_time IS NULL OR departure_time > arrival_time),
  CONSTRAINT attendance_session_departure_pair CHECK ((departure_event_id IS NULL) = (departure_time IS NULL)),
  CONSTRAINT attendance_session_closed_has_departure CHECK (state <> 'closed' OR departure_event_id IS NOT NULL),
  CONSTRAINT attendance_session_open_no_departure CHECK (state <> 'open' OR departure_event_id IS NULL),
  -- duration > 0, null unless Closed
  CONSTRAINT attendance_session_duration CHECK (
    (duration_seconds IS NULL OR duration_seconds > 0)
    AND (state = 'closed' OR duration_seconds IS NULL)
  )
);
CREATE TRIGGER attendance_session_touch BEFORE UPDATE ON attendance_session FOR EACH ROW EXECUTE FUNCTION bkl_touch_row();
-- VR-03 / DOC-013 §15: one Open session per student per center.
CREATE UNIQUE INDEX attendance_session_one_open ON attendance_session (student_id, center_id) WHERE state = 'open';
CREATE INDEX attendance_session_center_date_idx ON attendance_session (center_id, business_date);
CREATE INDEX attendance_session_student_date_idx ON attendance_session (student_id, business_date);

ALTER TABLE correction ADD CONSTRAINT correction_session_fk FOREIGN KEY (session_id) REFERENCES attendance_session (session_id);

-- 21.16 reporting_period --------------------------------------------------------------------------
CREATE TABLE reporting_period (
  period_id   uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  center_id   uuid NOT NULL REFERENCES center (center_id),
  month       char(7) NOT NULL CHECK (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  state       text NOT NULL DEFAULT 'open' CHECK (state IN ('open', 'locked')),
  locked_by   uuid REFERENCES staff_user (user_id),
  locked_at   timestamptz,
  unlocked_by uuid REFERENCES staff_user (user_id),
  unlocked_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  version     integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  CONSTRAINT reporting_period_center_month_key UNIQUE (center_id, month),
  CONSTRAINT reporting_period_locked_consistent CHECK (state <> 'locked' OR (locked_by IS NOT NULL AND locked_at IS NOT NULL))
);
CREATE TRIGGER reporting_period_touch BEFORE UPDATE ON reporting_period FOR EACH ROW EXECUTE FUNCTION bkl_touch_row();

-- 21.17 audit_event (append-only, hash-chained; FR-102, FR-103) ------------------------------------
CREATE TABLE audit_event (
  audit_id       uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  seq            bigint NOT NULL UNIQUE CHECK (seq >= 1),
  actor_type     text NOT NULL CHECK (actor_type IN ('user', 'device', 'system')),
  actor_id       uuid,
  action         text NOT NULL CHECK (char_length(action) BETWEEN 1 AND 60),
  object_type    text NOT NULL CHECK (char_length(object_type) BETWEEN 1 AND 40),
  object_id      uuid,
  object_ref     text CHECK (object_ref IS NULL OR char_length(object_ref) <= 120),
  center_id      uuid REFERENCES center (center_id),
  before_summary jsonb,
  after_summary  jsonb,
  reason         text CHECK (reason IS NULL OR char_length(reason) <= 500),
  occurred_at    timestamptz NOT NULL,
  ip_or_device   text CHECK (ip_or_device IS NULL OR char_length(ip_or_device) <= 64),
  request_id     text CHECK (request_id IS NULL OR char_length(request_id) <= 64),
  prev_hash      bytea NOT NULL CHECK (octet_length(prev_hash) = 32),
  hash           bytea NOT NULL UNIQUE CHECK (octet_length(hash) = 32),
  CONSTRAINT audit_event_actor CHECK (actor_type = 'system' OR actor_id IS NOT NULL)
);
CREATE INDEX audit_event_center_time_idx ON audit_event (center_id, occurred_at);
CREATE INDEX audit_event_object_idx ON audit_event (object_type, object_id);
CREATE INDEX audit_event_actor_idx ON audit_event (actor_id, occurred_at);
CREATE INDEX audit_event_time_idx ON audit_event (occurred_at);

-- Chain head: one row, maintained only by the insert trigger (SECURITY DEFINER), never by the app.
CREATE TABLE audit_chain_head (
  id         smallint PRIMARY KEY CHECK (id = 1),
  last_seq   bigint NOT NULL,
  last_hash  bytea NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
-- Genesis: seq 0, hash = 32 zero bytes.
INSERT INTO audit_chain_head (id, last_seq, last_hash) VALUES (1, 0, decode(repeat('00', 32), 'hex'));

CREATE OR REPLACE FUNCTION bkl_audit_chain_append() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  h audit_chain_head%ROWTYPE;
BEGIN
  SELECT * INTO h FROM audit_chain_head WHERE id = 1 FOR UPDATE;
  IF NEW.seq <> h.last_seq + 1 OR NEW.prev_hash <> h.last_hash THEN
    RAISE EXCEPTION 'audit chain broken: expected seq % after head', h.last_seq + 1
      USING ERRCODE = 'serialization_failure';
  END IF;
  UPDATE audit_chain_head SET last_seq = NEW.seq, last_hash = NEW.hash, updated_at = now() WHERE id = 1;
  RETURN NEW;
END
$$;
CREATE TRIGGER audit_event_chain BEFORE INSERT ON audit_event FOR EACH ROW EXECUTE FUNCTION bkl_audit_chain_append();

-- Daily digest of the chain (copied off the database by the audit module, FR-103, SEC-029).
CREATE TABLE audit_digest (
  digest_date  date PRIMARY KEY,
  first_seq    bigint,
  last_seq     bigint NOT NULL,
  last_hash    bytea NOT NULL,
  row_count    bigint NOT NULL,
  verified     boolean NOT NULL,
  verify_error text,
  created_at   timestamptz NOT NULL DEFAULT now(),
  exported_at  timestamptz,
  export_ref   text
);

-- 21.20 export_log ----------------------------------------------------------------------------------
CREATE TABLE export_log (
  export_id      uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  user_id        uuid NOT NULL REFERENCES staff_user (user_id),
  center_id      uuid REFERENCES center (center_id),
  report         text NOT NULL CHECK (char_length(report) BETWEEN 1 AND 60),
  filters        jsonb NOT NULL DEFAULT '{}'::jsonb,
  format         text NOT NULL DEFAULT 'csv' CHECK (format IN ('csv', 'xlsx')),
  schema_version text NOT NULL DEFAULT 'export.v1',
  row_count      integer NOT NULL CHECK (row_count >= 0),
  file_name      text NOT NULL CHECK (char_length(file_name) BETWEEN 1 AND 255),
  file_sha256    bytea,
  storage_ref    text,
  provisional    boolean NOT NULL DEFAULT false,
  created_at     timestamptz NOT NULL DEFAULT now(),
  expires_at     timestamptz NOT NULL,
  download_count integer NOT NULL DEFAULT 0 CHECK (download_count >= 0),
  last_downloaded_at timestamptz,
  purged_at      timestamptz,
  CONSTRAINT export_log_expiry CHECK (expires_at > created_at)
);
CREATE INDEX export_log_user_idx ON export_log (user_id, created_at);
CREATE INDEX export_log_center_idx ON export_log (center_id, created_at);

-- 21.21 monthly_summary (derived) -----------------------------------------------------------------
CREATE TABLE monthly_summary (
  summary_id     uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  center_id      uuid NOT NULL REFERENCES center (center_id),
  student_id     uuid NOT NULL REFERENCES student (student_id),
  month          char(7) NOT NULL CHECK (month ~ '^\d{4}-(0[1-9]|1[0-2])$'),
  attended_days  integer NOT NULL CHECK (attended_days >= 0),
  sessions       integer NOT NULL CHECK (sessions >= 0),
  total_minutes  integer NOT NULL CHECK (total_minutes >= 0),
  unresolved     integer NOT NULL CHECK (unresolved >= 0),
  revision       integer NOT NULL CHECK (revision >= 1),
  generated_at   timestamptz NOT NULL DEFAULT now(),
  schema_version text NOT NULL DEFAULT 'attendance.summary.v1',
  CONSTRAINT monthly_summary_revision_key UNIQUE (center_id, student_id, month, revision)
);
CREATE INDEX monthly_summary_center_month_idx ON monthly_summary (center_id, month);

-- 21.22 outbox (written in the same transaction; no delivery in phase one, API-016) --------------
CREATE TABLE outbox (
  outbox_id      uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  event_type     text NOT NULL CHECK (char_length(event_type) BETWEEN 1 AND 60),
  schema_version text NOT NULL DEFAULT 'attendance.event.v1',
  center_id      uuid NOT NULL REFERENCES center (center_id),
  aggregate_id   uuid,
  payload        jsonb NOT NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  delivered_at   timestamptz
);
CREATE INDEX outbox_undelivered_idx ON outbox (created_at) WHERE delivered_at IS NULL;
CREATE INDEX outbox_center_idx ON outbox (center_id, created_at);

-- 21.23 idempotency_key -----------------------------------------------------------------------------
CREATE TABLE idempotency_key (
  principal_type  text NOT NULL CHECK (principal_type IN ('device', 'user')),
  principal       uuid NOT NULL,
  key             text NOT NULL CHECK (char_length(key) BETWEEN 1 AND 128),
  fingerprint     bytea NOT NULL CHECK (octet_length(fingerprint) = 32),
  state           text NOT NULL DEFAULT 'in_progress' CHECK (state IN ('in_progress', 'completed')),
  response_status integer,
  result          jsonb,
  created_at      timestamptz NOT NULL DEFAULT now(),
  completed_at    timestamptz,
  expires_at      timestamptz NOT NULL,
  PRIMARY KEY (principal_type, principal, key),
  CONSTRAINT idempotency_completed_has_result CHECK (state <> 'completed' OR (result IS NOT NULL AND response_status IS NOT NULL))
);
CREATE INDEX idempotency_key_expiry_idx ON idempotency_key (expires_at);
