-- 0002 Reference layer (DOC-013 §21.1-21.11, 21.18): centers, programs, staff, roles, students,
-- center assignments, enrollments, credentials, external identifiers, devices, configuration.
-- Enumerations are text + CHECK (open lists, expand-then-contract friendly, TRD §16).

-- 21.1 center -------------------------------------------------------------------------------------
CREATE TABLE center (
  center_id   uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  center_code text NOT NULL UNIQUE
              CHECK (char_length(center_code) BETWEEN 2 AND 16 AND center_code ~ '^[A-Z0-9]+(-[A-Z0-9]+)*$'),
  name        text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 120),
  time_zone   text NOT NULL DEFAULT 'Asia/Dhaka' CHECK (char_length(time_zone) BETWEEN 1 AND 64),
  status      text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  version     integer NOT NULL DEFAULT 1 CHECK (version >= 1)
);
CREATE TRIGGER center_touch BEFORE UPDATE ON center FOR EACH ROW EXECUTE FUNCTION bkl_touch_row();

-- 21.2 program --------------------------------------------------------------------------------------
CREATE TABLE program (
  program_id   uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  program_code text NOT NULL UNIQUE CHECK (char_length(program_code) BETWEEN 1 AND 16 AND program_code ~ '^[A-Z0-9_]+$'),
  name         text NOT NULL CHECK (char_length(name) BETWEEN 1 AND 60),
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- 21.9 staff_user ---------------------------------------------------------------------------------
-- Individual accounts only (FR-071); deactivated, never deleted (DOC-013 §10).
CREATE TABLE staff_user (
  user_id                 uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  login                   text NOT NULL CHECK (char_length(login) BETWEEN 3 AND 64 AND login = lower(login)),
  display_name            text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 120),
  locale                  text NOT NULL DEFAULT 'bn' CHECK (locale IN ('bn', 'en')),
  password_hash           text NOT NULL,                 -- Argon2id PHC string (FR-076)
  password_changed_at     timestamptz NOT NULL DEFAULT now(),
  must_change_password    boolean NOT NULL DEFAULT false,
  mfa_secret_enc          bytea,                         -- AES-256-GCM encrypted TOTP secret
  mfa_enrolled_at         timestamptz,
  mfa_pending_secret_enc  bytea,                         -- during enrolment, before confirmation
  mfa_last_used_step      bigint,                        -- TOTP replay protection
  status                  text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'deactivated')),
  deactivated_at          timestamptz,
  deactivated_by          uuid REFERENCES staff_user (user_id),
  last_sign_in_at         timestamptz,
  failed_sign_in_count    integer NOT NULL DEFAULT 0 CHECK (failed_sign_in_count >= 0),
  last_failed_sign_in_at  timestamptz,
  locked_until            timestamptz,                   -- temporary lockout (SEC-012)
  created_by              uuid REFERENCES staff_user (user_id),
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now(),
  version                 integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  CONSTRAINT staff_user_login_key UNIQUE (login),
  CONSTRAINT staff_user_mfa_consistent CHECK ((mfa_secret_enc IS NULL) = (mfa_enrolled_at IS NULL)),
  CONSTRAINT staff_user_deactivated_consistent CHECK ((status = 'deactivated') = (deactivated_at IS NOT NULL))
);
-- The version only advances for administrator-visible changes, not for sign-in bookkeeping
-- (counters, last_seen), so optimistic locking on user edits is not disturbed by sign-ins.
CREATE FUNCTION bkl_staff_user_touch() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  IF NEW.version = OLD.version
     AND (NEW.display_name, NEW.locale, NEW.status, NEW.must_change_password, NEW.mfa_enrolled_at, NEW.password_changed_at)
         IS DISTINCT FROM (OLD.display_name, OLD.locale, OLD.status, OLD.must_change_password, OLD.mfa_enrolled_at, OLD.password_changed_at)
  THEN
    NEW.version := OLD.version + 1;
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER staff_user_touch BEFORE UPDATE ON staff_user FOR EACH ROW EXECUTE FUNCTION bkl_staff_user_touch();

-- 21.10 role_assignment ---------------------------------------------------------------------------
-- Effective-dated role with center scope; HQ-wide roles have center_id NULL (FR-072).
CREATE TABLE role_assignment (
  role_assignment_id uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  user_id            uuid NOT NULL REFERENCES staff_user (user_id),
  role               text NOT NULL CHECK (role IN ('center_staff', 'center_lead', 'hq_viewer', 'hq_admin', 'technical_admin', 'auditor')),
  center_id          uuid REFERENCES center (center_id),
  valid_from         timestamptz NOT NULL DEFAULT now(),
  valid_to           timestamptz,
  granted_by         uuid REFERENCES staff_user (user_id),   -- NULL only for the bootstrap administrator
  ended_by           uuid REFERENCES staff_user (user_id),
  end_reason         text CHECK (end_reason IS NULL OR char_length(end_reason) <= 200),
  created_at         timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT role_assignment_range CHECK (valid_to IS NULL OR valid_to > valid_from),
  CONSTRAINT role_assignment_scope CHECK (
    (role IN ('center_staff', 'center_lead') AND center_id IS NOT NULL)
    OR (role IN ('hq_admin', 'technical_admin', 'auditor') AND center_id IS NULL)
    OR role = 'hq_viewer'
  ),
  CONSTRAINT role_assignment_no_overlap EXCLUDE USING gist (
    user_id WITH =,
    role WITH =,
    (coalesce(center_id, '00000000-0000-0000-0000-000000000000'::uuid)) WITH =,
    tstzrange(valid_from, valid_to, '[)') WITH &&
  )
);
CREATE INDEX role_assignment_user_idx ON role_assignment (user_id);
CREATE INDEX role_assignment_center_idx ON role_assignment (center_id) WHERE center_id IS NOT NULL;

-- 21.3 student --------------------------------------------------------------------------------------
-- Internal immutable UUIDv7; names are never keys; minimal data only (DATA-002, DATA-003).
CREATE TABLE student (
  student_id          uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  display_name        text NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 120),
  display_name_alt    text CHECK (display_name_alt IS NULL OR char_length(display_name_alt) BETWEEN 1 AND 120),
  short_display_name  text NOT NULL CHECK (char_length(short_display_name) BETWEEN 1 AND 20),
  student_number      text CHECK (student_number IS NULL OR char_length(student_number) BETWEEN 1 AND 32),
  status              text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive', 'withdrawn', 'merged')),
  inactive_reason     text CHECK (inactive_reason IS NULL OR char_length(inactive_reason) <= 60),
  merged_into         uuid REFERENCES student (student_id),
  consent_reference   text CHECK (consent_reference IS NULL OR char_length(consent_reference) <= 80),
  source              text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual', 'import')),
  import_batch_id     uuid,   -- FK added in 0003 (import_batch)
  anonymised_at       timestamptz,  -- privacy: name removed, internal ID kept (DOC-017 §17)
  created_by          uuid NOT NULL REFERENCES staff_user (user_id),
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  version             integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  CONSTRAINT student_merge_consistent CHECK ((status = 'merged') = (merged_into IS NOT NULL)),
  CONSTRAINT student_not_merged_into_self CHECK (merged_into IS NULL OR merged_into <> student_id),
  CONSTRAINT student_import_source CHECK (source <> 'import' OR import_batch_id IS NOT NULL)
);
CREATE TRIGGER student_touch BEFORE UPDATE ON student FOR EACH ROW EXECUTE FUNCTION bkl_touch_row();
-- Trigram search in either script, target < 1 s at 5,000 students (DOC-013 §16, UX-013).
CREATE INDEX student_display_name_trgm ON student USING gin (display_name gin_trgm_ops);
CREATE INDEX student_display_name_alt_trgm ON student USING gin (display_name_alt gin_trgm_ops);
CREATE INDEX student_short_name_trgm ON student USING gin (short_display_name gin_trgm_ops);
-- BKL number unique while the record is in use (not a key, OQ-028).
CREATE UNIQUE INDEX student_number_active_key ON student (student_number)
  WHERE student_number IS NOT NULL AND status IN ('active', 'inactive');

-- 21.4 student_center_assignment ------------------------------------------------------------------
-- Effective-dated home center; transfers are new rows (DOC-013 §8). At most one open assignment (OQ-019).
CREATE TABLE student_center_assignment (
  assignment_id uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  student_id    uuid NOT NULL REFERENCES student (student_id),
  center_id     uuid NOT NULL REFERENCES center (center_id),
  valid_from    date NOT NULL,
  valid_to      date,
  reason        text CHECK (reason IS NULL OR char_length(reason) <= 80),
  created_by    uuid NOT NULL REFERENCES staff_user (user_id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT sca_range CHECK (valid_to IS NULL OR valid_to >= valid_from),
  CONSTRAINT sca_no_overlap EXCLUDE USING gist (
    student_id WITH =,
    daterange(valid_from, valid_to, '[)') WITH &&
  )
);
CREATE UNIQUE INDEX sca_one_open_per_student ON student_center_assignment (student_id) WHERE valid_to IS NULL;
CREATE INDEX sca_center_idx ON student_center_assignment (center_id, student_id);

-- 21.5 program_enrollment -------------------------------------------------------------------------
CREATE TABLE program_enrollment (
  enrollment_id uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  student_id    uuid NOT NULL REFERENCES student (student_id),
  program_id    uuid NOT NULL REFERENCES program (program_id),
  center_id     uuid NOT NULL REFERENCES center (center_id),
  start_date    date NOT NULL,
  end_date      date,
  status        text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'ended')),
  created_by    uuid NOT NULL REFERENCES staff_user (user_id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  version       integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  CONSTRAINT enrollment_range CHECK (end_date IS NULL OR end_date >= start_date),
  CONSTRAINT enrollment_ended_has_end CHECK (status = 'active' OR end_date IS NOT NULL)
);
CREATE TRIGGER program_enrollment_touch BEFORE UPDATE ON program_enrollment FOR EACH ROW EXECUTE FUNCTION bkl_touch_row();
CREATE UNIQUE INDEX enrollment_one_active ON program_enrollment (student_id, program_id, center_id) WHERE status = 'active';
CREATE INDEX enrollment_center_idx ON program_enrollment (center_id, status);

-- 21.6 scan_credential ----------------------------------------------------------------------------
-- value_hash = HMAC-SHA256(pepper, normalised value): UNIQUE for all time (VR-05, DATA-004).
-- value_enc  = AES-256-GCM ciphertext of the value (key from env, IMP-016). value_masked = last 3 only.
CREATE TABLE scan_credential (
  credential_id     uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  value_hash        bytea NOT NULL CHECK (octet_length(value_hash) = 32),
  value_enc         bytea NOT NULL,
  value_masked      text NOT NULL CHECK (char_length(value_masked) <= 8),
  kind              text NOT NULL CHECK (kind IN ('worksheet_code', 'student_card')),
  status            text NOT NULL DEFAULT 'registered' CHECK (status IN ('registered', 'active', 'suspended', 'revoked', 'retired')),
  status_changed_at timestamptz NOT NULL DEFAULT now(),
  status_reason     text CHECK (status_reason IS NULL OR char_length(status_reason) <= 200),
  created_by        uuid NOT NULL REFERENCES staff_user (user_id),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  version           integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  CONSTRAINT scan_credential_value_hash_key UNIQUE (value_hash)
);
CREATE TRIGGER scan_credential_touch BEFORE UPDATE ON scan_credential FOR EACH ROW EXECUTE FUNCTION bkl_touch_row();

-- Credential lifecycle (DOC-013 §7, FR-065): Registered->Active, Active<->Suspended,
-- Active/Suspended->Revoked, Active->Retired; value never changes.
CREATE OR REPLACE FUNCTION bkl_scan_credential_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.value_hash <> OLD.value_hash OR NEW.value_enc <> OLD.value_enc OR NEW.kind <> OLD.kind THEN
    RAISE EXCEPTION 'credential value and kind are immutable' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.status <> OLD.status AND NOT (
       (OLD.status = 'registered' AND NEW.status = 'active')
    OR (OLD.status = 'active' AND NEW.status IN ('suspended', 'revoked', 'retired'))
    OR (OLD.status = 'suspended' AND NEW.status IN ('active', 'revoked'))
  ) THEN
    RAISE EXCEPTION 'credential transition % -> % is not allowed', OLD.status, NEW.status
      USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.status <> OLD.status THEN
    NEW.status_changed_at := now();
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER scan_credential_guard BEFORE UPDATE ON scan_credential FOR EACH ROW EXECUTE FUNCTION bkl_scan_credential_guard();

-- 21.7 credential_assignment ----------------------------------------------------------------------
-- No overlapping active assignment (exclusion constraint); never a different student once used.
-- center_id = issuing center (scope for roster and RLS).
CREATE TABLE credential_assignment (
  assignment_id uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  credential_id uuid NOT NULL REFERENCES scan_credential (credential_id),
  student_id    uuid NOT NULL REFERENCES student (student_id),
  center_id     uuid NOT NULL REFERENCES center (center_id),
  valid_from    timestamptz NOT NULL DEFAULT now(),
  valid_to      timestamptz,
  reason        text CHECK (reason IS NULL OR reason IN ('issued', 'lost', 'damaged', 'replaced')),
  assigned_by   uuid NOT NULL REFERENCES staff_user (user_id),
  ended_by      uuid REFERENCES staff_user (user_id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT credential_assignment_range CHECK (valid_to IS NULL OR valid_to > valid_from),
  CONSTRAINT credential_assignment_no_overlap EXCLUDE USING gist (
    credential_id WITH =,
    tstzrange(valid_from, valid_to, '[)') WITH &&
  )
);
CREATE INDEX credential_assignment_student_idx ON credential_assignment (student_id);
CREATE INDEX credential_assignment_center_idx ON credential_assignment (center_id) WHERE valid_to IS NULL;

CREATE OR REPLACE FUNCTION bkl_credential_same_student() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM credential_assignment ca
     WHERE ca.credential_id = NEW.credential_id
       AND ca.student_id <> NEW.student_id
       AND ca.assignment_id <> NEW.assignment_id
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
CREATE TRIGGER credential_assignment_same_student BEFORE INSERT OR UPDATE ON credential_assignment
  FOR EACH ROW EXECUTE FUNCTION bkl_credential_same_student();

-- 21.8 external_identifier (empty and unexposed in phase one, DATA-014, API-013) ------------------
CREATE TABLE external_identifier (
  ext_id         uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  system         text NOT NULL CHECK (char_length(system) BETWEEN 1 AND 32),
  external_value text NOT NULL CHECK (char_length(external_value) BETWEEN 1 AND 64),
  student_id     uuid NOT NULL REFERENCES student (student_id),
  valid_from     date NOT NULL,
  valid_to       date,
  verified_by    uuid NOT NULL REFERENCES staff_user (user_id),
  verified_at    timestamptz NOT NULL,
  superseded_by  uuid REFERENCES external_identifier (ext_id),
  created_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT external_identifier_range CHECK (valid_to IS NULL OR valid_to >= valid_from)
);
CREATE UNIQUE INDEX external_identifier_current_key ON external_identifier (system, external_value) WHERE valid_to IS NULL;
CREATE INDEX external_identifier_student_idx ON external_identifier (student_id);

-- 21.11 device ----------------------------------------------------------------------------------------
-- A station enrolled to one center (FR-078). credential_hash = SHA-256 of the bearer credential shown
-- once at enrolment (IMP-007); pairing_code_hash = SHA-256 of the one-time pairing code.
CREATE TABLE device (
  device_id           uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  center_id           uuid NOT NULL REFERENCES center (center_id),
  label               text NOT NULL CHECK (char_length(label) BETWEEN 1 AND 40),
  credential_hash     bytea CHECK (credential_hash IS NULL OR octet_length(credential_hash) = 32),
  pairing_code_hash   bytea CHECK (pairing_code_hash IS NULL OR octet_length(pairing_code_hash) = 32),
  pairing_expires_at  timestamptz,
  mode                text NOT NULL DEFAULT 'keyboard_wedge' CHECK (mode IN ('keyboard_wedge', 'web_serial')),
  status              text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'revoked')),
  registered_at       timestamptz,
  enrolled_by         uuid REFERENCES staff_user (user_id),
  revoked_at          timestamptz,
  revoked_by          uuid REFERENCES staff_user (user_id),
  revoke_reason       text CHECK (revoke_reason IS NULL OR char_length(revoke_reason) <= 200),
  last_seen_at        timestamptz,
  last_clock_offset_s integer,
  app_version         text CHECK (app_version IS NULL OR char_length(app_version) <= 40),
  queue_depth         integer CHECK (queue_depth IS NULL OR queue_depth >= 0),
  oldest_queued_at    timestamptz,
  persistence_granted boolean,
  scanner_mode        text CHECK (scanner_mode IS NULL OR scanner_mode IN ('keyboard_wedge', 'web_serial')),
  scanner_readiness   text CHECK (scanner_readiness IS NULL OR scanner_readiness IN ('ready', 'not_detected', 'not_ready', 'unknown', 'degraded')),
  last_scan_at        timestamptz,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  version             integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  CONSTRAINT device_credential_hash_key UNIQUE (credential_hash),
  CONSTRAINT device_pairing_code_hash_key UNIQUE (pairing_code_hash),
  CONSTRAINT device_active_has_credential CHECK (status <> 'active' OR credential_hash IS NOT NULL),
  CONSTRAINT device_revoked_consistent CHECK ((status = 'revoked') = (revoked_at IS NOT NULL))
);
CREATE TRIGGER device_touch BEFORE UPDATE ON device FOR EACH ROW EXECUTE FUNCTION bkl_touch_row();
CREATE INDEX device_center_idx ON device (center_id, status);

-- Roster hashing secret per center (station offline resolution; roster salt != storage pepper).
CREATE TABLE roster_secret (
  salt_id    uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  center_id  uuid NOT NULL REFERENCES center (center_id),
  salt       bytea NOT NULL DEFAULT gen_random_bytes(32) CHECK (octet_length(salt) >= 16),
  created_at timestamptz NOT NULL DEFAULT now(),
  retired_at timestamptz
);
CREATE UNIQUE INDEX roster_secret_one_current ON roster_secret (center_id) WHERE retired_at IS NULL;

-- Monotonic roster version per center; bumped by the credentials/students modules on any change that
-- affects the station roster (INTEGRATION_CONTRACTS §5 since_version).
CREATE TABLE roster_version (
  center_id  uuid PRIMARY KEY REFERENCES center (center_id),
  version    bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

-- New centers get a roster secret and a roster version row automatically.
CREATE OR REPLACE FUNCTION bkl_center_init() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
BEGIN
  INSERT INTO roster_secret (center_id) VALUES (NEW.center_id);
  INSERT INTO roster_version (center_id) VALUES (NEW.center_id);
  RETURN NEW;
END
$$;
CREATE TRIGGER center_init AFTER INSERT ON center FOR EACH ROW EXECUTE FUNCTION bkl_center_init();

-- 21.18 configuration -----------------------------------------------------------------------------
-- Versioned, insert-only rows (DATA-016). center_id NULL = global default. A center row with
-- value NULL ends a center override (falls back to global). seq is the configuration version.
CREATE TABLE configuration (
  config_id      uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  seq            bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  center_id      uuid REFERENCES center (center_id),
  key            text NOT NULL CHECK (char_length(key) BETWEEN 1 AND 60 AND key ~ '^[a-z][a-z0-9_]*$'),
  value          jsonb,
  effective_from timestamptz NOT NULL DEFAULT now(),
  changed_by     uuid REFERENCES staff_user (user_id),
  source         text NOT NULL DEFAULT 'user' CHECK (source IN ('seed', 'user')),
  reason         text CHECK (reason IS NULL OR char_length(reason) <= 200),
  created_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT configuration_changed_by_required CHECK (source = 'seed' OR changed_by IS NOT NULL),
  CONSTRAINT configuration_global_has_value CHECK (center_id IS NOT NULL OR value IS NOT NULL)
);
CREATE INDEX configuration_lookup_idx ON configuration (key, center_id, effective_from DESC, seq DESC);
CREATE INDEX configuration_center_idx ON configuration (center_id, seq);
