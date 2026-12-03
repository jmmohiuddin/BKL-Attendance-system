-- 0010 Attendance core (WP-C1..C4): scan ledger reasons, session derivation columns, reserved test
-- cards, offline-sync reinterpretation records, daily integrity checks and least-privilege lookups.
-- Forward-only; owned by the attendance module.

-- Raw scan ledger: the staff-facing reason and the business rule applied (FR-014..FR-017: staff see the
-- real reason; BR-ATT-034). The ledger stays append-only (triggers from 0005 still reject UPDATE).
-- session_id is the session the scan was interpreted against (opened/closed/reopened, or the Open /
-- last Closed session for an ignored repeat), so that staff can convert a repeat into the departure of
-- that session (BR-ATT-023, FR-047) without guessing.
ALTER TABLE raw_scan_event
  ADD COLUMN reason     text CHECK (reason IS NULL OR reason ~ '^[a-z_]{1,40}$'),
  ADD COLUMN rule       text CHECK (rule IS NULL OR char_length(rule) BETWEEN 1 AND 20),
  ADD COLUMN session_id uuid;
ALTER TABLE raw_scan_event
  ADD CONSTRAINT raw_scan_event_session_fk FOREIGN KEY (session_id)
  REFERENCES attendance_session (session_id) DEFERRABLE INITIALLY DEFERRED;
CREATE INDEX raw_scan_event_session_idx ON raw_scan_event (session_id) WHERE session_id IS NOT NULL;

-- Out-of-order detection and per-day replay read a student's scans by center and capture time.
CREATE INDEX raw_scan_event_student_center_time_idx
  ON raw_scan_event (student_id, center_id, occurred_at) WHERE student_id IS NOT NULL;
-- Daily station reconciliation (NFR-029, OPS-021) reads each device's scans of one attendance day.
CREATE INDEX raw_scan_event_device_time_idx ON raw_scan_event (device_id, occurred_at);

-- Every scan checks whether its event ID was a readiness check (test card) already (BR-ATT-017):
-- without this index that lookup reads the device's whole heartbeat history.
CREATE INDEX station_status_log_self_test_scan_idx
  ON station_status_log ((detail ->> 'scan_id')) WHERE event = 'self_test';

-- Derived session: P3 re-entry gaps (BR-ATT-011, Track 9 §9), staff "departure unknown" resolution
-- (FR-056) and the state before a void (BR-ATT-025), so the domain SessionSnapshot round-trips.
ALTER TABLE attendance_session
  ADD COLUMN gaps              jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(gaps) = 'array'),
  ADD COLUMN last_reentry_at   timestamptz,
  ADD COLUMN departure_unknown boolean NOT NULL DEFAULT false,
  ADD COLUMN state_before_void text CHECK (state_before_void IS NULL OR state_before_void IN ('open', 'closed', 'incomplete')),
  ADD CONSTRAINT attendance_session_departure_unknown_incomplete
    CHECK (NOT departure_unknown OR state IN ('incomplete', 'voided'));

-- Present list and day close: open sessions of a center (hot path).
CREATE INDEX attendance_session_open_center_idx
  ON attendance_session (center_id, arrival_time) WHERE state = 'open';
-- Unresolved visits queue (FR-056, FR-085): oldest first.
CREATE INDEX attendance_session_review_idx
  ON attendance_session (center_id, arrival_time, session_id)
  WHERE state <> 'voided' AND 'needs_review' = ANY (flags);

-- Events re-derived by an offline-sync replay are linked to their scan through source_ref.
CREATE INDEX attendance_event_system_ref_idx
  ON attendance_event (source_ref) WHERE source = 'system' AND source_ref IS NOT NULL;
CREATE INDEX attendance_event_supersedes_idx
  ON attendance_event (supersedes) WHERE supersedes IS NOT NULL;

-- Reserved test card per center (FR-010, HW-016): scanning it records a readiness check and never
-- attendance. value_hash uses the same peppered HMAC as scan_credential.value_hash; the value is kept
-- encrypted so that the card can be reprinted. At most one current card per center.
CREATE TABLE center_test_card (
  test_card_id uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  center_id    uuid NOT NULL REFERENCES center (center_id),
  value_hash   bytea NOT NULL CHECK (octet_length(value_hash) = 32),
  value_enc    bytea NOT NULL,
  value_masked text NOT NULL CHECK (char_length(value_masked) <= 8),
  created_by   uuid NOT NULL REFERENCES staff_user (user_id),
  created_at   timestamptz NOT NULL DEFAULT now(),
  retired_at   timestamptz,
  retired_by   uuid REFERENCES staff_user (user_id),
  CONSTRAINT center_test_card_value_hash_key UNIQUE (value_hash),
  CONSTRAINT center_test_card_retired_consistent CHECK ((retired_at IS NULL) = (retired_by IS NULL))
);
CREATE UNIQUE INDEX center_test_card_one_current ON center_test_card (center_id) WHERE retired_at IS NULL;

-- A test code can never be a student credential and vice versa (both directions checked).
CREATE OR REPLACE FUNCTION bkl_test_card_not_credential() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM scan_credential c WHERE c.value_hash = NEW.value_hash) THEN
    RAISE EXCEPTION 'test card value is already a student credential' USING ERRCODE = 'unique_violation';
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER center_test_card_not_credential BEFORE INSERT ON center_test_card
  FOR EACH ROW EXECUTE FUNCTION bkl_test_card_not_credential();

CREATE OR REPLACE FUNCTION bkl_credential_not_test_card() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM center_test_card t WHERE t.value_hash = NEW.value_hash) THEN
    RAISE EXCEPTION 'credential value is reserved as a center test card' USING ERRCODE = 'unique_violation';
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER scan_credential_not_test_card BEFORE INSERT ON scan_credential
  FOR EACH ROW EXECUTE FUNCTION bkl_credential_not_test_card();

-- Offline sync reinterpretation records (BR-ATT-032, FR-098, WP-C4). When a late batch is re-applied in
-- capture order, the immutable raw scan keeps the outcome it was first given; the new interpretation
-- and the attendance events it superseded or created are recorded here (insert-only evidence).
CREATE TABLE scan_reinterpretation (
  reinterpretation_id uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  replay_id           uuid NOT NULL,
  center_id           uuid NOT NULL REFERENCES center (center_id),
  student_id          uuid NOT NULL REFERENCES student (student_id),
  business_date       date NOT NULL,
  scan_id             uuid NOT NULL REFERENCES raw_scan_event (scan_id),
  trigger_scan_id     uuid NOT NULL REFERENCES raw_scan_event (scan_id) DEFERRABLE INITIALLY DEFERRED,
  previous_outcome    text NOT NULL,
  new_outcome         text NOT NULL,
  previous_event_id   uuid REFERENCES attendance_event (attendance_event_id),
  new_event_id        uuid REFERENCES attendance_event (attendance_event_id) DEFERRABLE INITIALLY DEFERRED,
  session_id          uuid REFERENCES attendance_session (session_id) DEFERRABLE INITIALLY DEFERRED,
  created_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX scan_reinterpretation_scan_idx ON scan_reinterpretation (scan_id);
CREATE INDEX scan_reinterpretation_center_date_idx ON scan_reinterpretation (center_id, business_date);
CREATE TRIGGER scan_reinterpretation_immutable BEFORE UPDATE OR DELETE ON scan_reinterpretation
  FOR EACH ROW EXECUTE FUNCTION bkl_reject_ledger_change();
CREATE TRIGGER scan_reinterpretation_no_truncate BEFORE TRUNCATE ON scan_reinterpretation
  FOR EACH STATEMENT EXECUTE FUNCTION bkl_reject_truncate();

-- Daily integrity checks (NFR-029, OPS-021): station-sent vs server-received reconciliation and the
-- session rebuild-and-compare. One row per center, attendance day and kind; re-runs replace the row.
CREATE TABLE attendance_integrity_check (
  check_id      uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  center_id     uuid NOT NULL REFERENCES center (center_id),
  business_date date NOT NULL,
  kind          text NOT NULL CHECK (kind IN ('station_reconciliation', 'session_rebuild')),
  status        text NOT NULL CHECK (status IN ('ok', 'mismatch')),
  detail        jsonb NOT NULL DEFAULT '{}'::jsonb,
  checked_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT attendance_integrity_check_key UNIQUE (center_id, business_date, kind)
);
CREATE INDEX attendance_integrity_check_status_idx ON attendance_integrity_check (status, checked_at);

-- Least-privilege lookups for scan processing. A station transaction is scoped (RLS) to its own center,
-- but the credential may have been issued at another center (transfer) and other-center detection
-- (BR-ATT-004) needs to know that the student exists elsewhere. These functions return only the
-- minimal facts the rules engine needs, never names or other centers' data.
CREATE OR REPLACE FUNCTION bkl_scan_credential_facts(p_value_hash bytea, p_at timestamptz)
RETURNS TABLE (credential_id uuid, credential_status text, student_id uuid)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  -- A credential is never reassigned to another student (0002 trigger), so the student is the one of
  -- the assignment valid at capture time, else of the latest assignment (a capture clock slightly
  -- behind the issue time must not turn a new card into an unknown code; status gates validity).
  SELECT c.credential_id, c.status,
         (SELECT ca.student_id
            FROM credential_assignment ca
           WHERE ca.credential_id = c.credential_id
           ORDER BY (ca.valid_from <= p_at AND (ca.valid_to IS NULL OR ca.valid_to > p_at)) DESC,
                    ca.valid_from DESC
           LIMIT 1)
    FROM scan_credential c
   WHERE c.value_hash = p_value_hash
$$;

CREATE OR REPLACE FUNCTION bkl_scan_student_facts(p_student_id uuid, p_center_id uuid, p_date date)
RETURNS TABLE (student_status text, assigned_to_center boolean, enrollment_ids uuid[],
               consent_referenced boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  -- consent_referenced: FR-114 / PRV-002 consent gate input (a fact, never the reference itself).
  SELECT s.status,
         EXISTS (SELECT 1 FROM student_center_assignment a
                  WHERE a.student_id = s.student_id AND a.center_id = p_center_id
                    AND a.valid_from <= p_date AND (a.valid_to IS NULL OR a.valid_to > p_date)),
         coalesce((SELECT array_agg(e.enrollment_id ORDER BY e.enrollment_id)
                     FROM program_enrollment e
                    WHERE e.student_id = s.student_id AND e.center_id = p_center_id
                      AND e.start_date <= p_date AND (e.end_date IS NULL OR e.end_date >= p_date)
                      AND (e.status = 'active' OR e.end_date IS NOT NULL)), '{}'::uuid[]),
         s.consent_reference IS NOT NULL
    FROM student s
   WHERE s.student_id = p_student_id
$$;

REVOKE ALL ON FUNCTION bkl_scan_credential_facts(bytea, timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION bkl_scan_student_facts(uuid, uuid, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION bkl_scan_credential_facts(bytea, timestamptz) TO bkl_app;
GRANT EXECUTE ON FUNCTION bkl_scan_student_facts(uuid, uuid, date) TO bkl_app;

-- Privileges (0005 policy: feature migrations grant their own tables).
GRANT SELECT, INSERT ON center_test_card TO bkl_app;
GRANT UPDATE (retired_at, retired_by) ON center_test_card TO bkl_app;
GRANT SELECT, INSERT ON scan_reinterpretation TO bkl_app;
GRANT SELECT, INSERT, UPDATE ON attendance_integrity_check TO bkl_app;

ALTER TABLE center_test_card ENABLE ROW LEVEL SECURITY;
CREATE POLICY center_test_card_center_scope ON center_test_card FOR ALL TO bkl_app
  USING (bkl_center_visible(center_id)) WITH CHECK (bkl_center_visible(center_id));
ALTER TABLE scan_reinterpretation ENABLE ROW LEVEL SECURITY;
CREATE POLICY scan_reinterpretation_center_scope ON scan_reinterpretation FOR ALL TO bkl_app
  USING (bkl_center_visible(center_id)) WITH CHECK (bkl_center_visible(center_id));
ALTER TABLE attendance_integrity_check ENABLE ROW LEVEL SECURITY;
CREATE POLICY attendance_integrity_check_center_scope ON attendance_integrity_check FOR ALL TO bkl_app
  USING (bkl_center_visible(center_id)) WITH CHECK (bkl_center_visible(center_id));
