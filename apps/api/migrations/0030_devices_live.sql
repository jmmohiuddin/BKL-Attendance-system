-- 0030 Devices and live presence (WP-C8, WP-C9): station enrolment and heartbeat bookkeeping, the
-- delta-capable station roster, and the needs-attention queue. Forward-only; owned by the devices and
-- live modules. Does not change applied files.

-- DATA-017 device record --------------------------------------------------------------------------
-- Type (phase one: scanning stations only), replacement link, who issued the outstanding pairing code,
-- storage estimate and readiness bookkeeping from the heartbeat, and the station-watch state.
ALTER TABLE device
  ADD COLUMN device_type text NOT NULL DEFAULT 'scanning_station'
    CONSTRAINT device_type_check CHECK (device_type IN ('scanning_station')),
  ADD COLUMN replaced_by uuid REFERENCES device (device_id),
  ADD COLUMN pairing_issued_by uuid REFERENCES staff_user (user_id),
  ADD COLUMN pairing_issued_at timestamptz,
  ADD COLUMN storage_usage_bytes bigint CHECK (storage_usage_bytes IS NULL OR storage_usage_bytes >= 0),
  ADD COLUMN storage_quota_bytes bigint CHECK (storage_quota_bytes IS NULL OR storage_quota_bytes >= 0),
  ADD COLUMN readiness_changed_at timestamptz,
  -- FR-081: the station's own record of its last test-card verification (heartbeat verified_at).
  ADD COLUMN reported_verified_at timestamptz,
  -- Set by the station watch when heartbeats stop (NFR-017); cleared by the next heartbeat.
  ADD COLUMN stale_since timestamptz,
  ADD CONSTRAINT device_pairing_consistent
    CHECK ((pairing_code_hash IS NULL) = (pairing_expires_at IS NULL)),
  ADD CONSTRAINT device_not_replaced_by_itself CHECK (replaced_by IS NULL OR replaced_by <> device_id);

-- Heartbeats update telemetry columns every minute. The generic touch trigger would bump `version`
-- on each of them and make every staff edit (If-Match, FR-053) race the station; only administrative
-- columns advance the version of a device.
CREATE OR REPLACE FUNCTION bkl_device_touch() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  IF NEW.version = OLD.version AND (
       NEW.label, NEW.mode, NEW.status, NEW.center_id, NEW.credential_hash, NEW.pairing_code_hash,
       NEW.revoked_at, NEW.replaced_by
     ) IS DISTINCT FROM (
       OLD.label, OLD.mode, OLD.status, OLD.center_id, OLD.credential_hash, OLD.pairing_code_hash,
       OLD.revoked_at, OLD.replaced_by
     ) THEN
    NEW.version := OLD.version + 1;
  END IF;
  RETURN NEW;
END
$$;
DROP TRIGGER device_touch ON device;
CREATE TRIGGER device_touch BEFORE UPDATE ON device FOR EACH ROW EXECUTE FUNCTION bkl_device_touch();

-- A station belongs to one center for its whole life (FR-078): a move is a new enrolment.
CREATE OR REPLACE FUNCTION bkl_device_center_immutable() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.center_id <> OLD.center_id THEN
    RAISE EXCEPTION 'a device stays in the center it was enrolled to' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.status = 'revoked' AND NEW.status <> 'revoked' THEN
    RAISE EXCEPTION 'a revoked device cannot be reactivated; enrol a new one' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER device_center_immutable BEFORE UPDATE ON device
  FOR EACH ROW EXECUTE FUNCTION bkl_device_center_immutable();

CREATE INDEX device_pairing_pending_idx ON device (pairing_expires_at) WHERE pairing_code_hash IS NOT NULL;

-- Station status history: station-side events reported in the heartbeat (restart, focus lost, partial
-- frame, ...) are logged too.
ALTER TABLE station_status_log DROP CONSTRAINT station_status_log_event_check;
ALTER TABLE station_status_log ADD CONSTRAINT station_status_log_event_check
  CHECK (event IN ('heartbeat', 'readiness_changed', 'stale', 'recovered', 'enrolled', 'revoked',
                   'self_test', 'station_event'));
-- Latest test-card verification per station (FR-081) without reading its heartbeat history.
CREATE INDEX station_status_log_self_test_idx ON station_status_log (device_id, at)
  WHERE event = 'self_test';
-- Diagnostics list newest first.
CREATE INDEX station_status_log_device_id_idx ON station_status_log (device_id, id);

-- Needs-attention queue (FR-040, FR-082, FR-100, NFR-105, NFR-106) ---------------------------------
-- source:
--   station_watch : a station condition raised and cleared by the station watch / heartbeat
--                   (one current row per center, kind and device; a later episode is a new row);
--   station_event : an event the station reported in its heartbeat (one row per event, forever);
--   ledger        : a staff decision (acknowledged / dismissed) about an item derived from the day's
--                   attendance ledger (one row per scan or session, forever).
CREATE TABLE attention_item (
  item_id          uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  center_id        uuid NOT NULL REFERENCES center (center_id),
  kind             text NOT NULL CHECK (kind IN (
                     'station_offline', 'silence', 'unsent', 'station_storage', 'scanner_not_ready',
                     'assistance', 'not_saved', 'storage_failed',
                     'unknown_code', 'rejected_scan', 'ignored_repeat', 'event_id_conflict',
                     'long_stay', 'unresolved_visit')),
  source           text NOT NULL CHECK (source IN ('station_watch', 'station_event', 'ledger')),
  subject_id       uuid NOT NULL,
  device_id        uuid REFERENCES device (device_id),
  status           text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'acknowledged', 'resolved')),
  raised_at        timestamptz NOT NULL DEFAULT now(),
  detail           jsonb NOT NULL DEFAULT '{}'::jsonb CHECK (jsonb_typeof(detail) = 'object'),
  acknowledged_at  timestamptz,
  acknowledged_by  uuid REFERENCES staff_user (user_id),
  resolved_at      timestamptz,
  resolved_by      uuid REFERENCES staff_user (user_id),
  resolution       text CHECK (resolution IS NULL OR resolution IN ('cleared', 'dismissed')),
  note             text CHECK (note IS NULL OR char_length(note) BETWEEN 3 AND 200),
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  version          integer NOT NULL DEFAULT 1 CHECK (version >= 1),
  CONSTRAINT attention_item_ack_consistent
    CHECK ((acknowledged_at IS NULL) = (acknowledged_by IS NULL)),
  CONSTRAINT attention_item_resolved_consistent
    CHECK ((status = 'resolved') = (resolved_at IS NOT NULL) AND (status = 'resolved') = (resolution IS NOT NULL)),
  -- Station conditions clear by themselves (resolution 'cleared', no person); staff dismiss others.
  CONSTRAINT attention_item_cleared_by_system
    CHECK (resolution IS DISTINCT FROM 'cleared' OR resolved_by IS NULL),
  CONSTRAINT attention_item_dismissed_by_staff
    CHECK (resolution IS DISTINCT FROM 'dismissed' OR resolved_by IS NOT NULL),
  CONSTRAINT attention_item_watch_has_device
    CHECK (source = 'ledger' OR device_id IS NOT NULL)
);
CREATE TRIGGER attention_item_touch BEFORE UPDATE ON attention_item
  FOR EACH ROW EXECUTE FUNCTION bkl_touch_row();
CREATE UNIQUE INDEX attention_item_condition_key ON attention_item (center_id, kind, subject_id)
  WHERE source = 'station_watch' AND status <> 'resolved';
CREATE UNIQUE INDEX attention_item_subject_key ON attention_item (center_id, kind, subject_id)
  WHERE source <> 'station_watch';
CREATE INDEX attention_item_queue_idx ON attention_item (center_id, raised_at)
  WHERE status <> 'resolved';
CREATE INDEX attention_item_device_idx ON attention_item (device_id) WHERE status <> 'resolved';

-- Station roster (FR-097, API-006, INTEGRATION_CONTRACTS §5) ------------------------------------
-- The roster a center's stations cache: one row per scannable credential, keyed by credential, with
-- the value hashed with the center's roster salt (never the storage pepper). roster_snapshot.version
-- is the version stations see; each rebuild that changes anything stamps the changed rows with a new
-- version, so `since_version` deltas only carry what changed. Rows that stop being scannable stay as
-- tombstones (name cleared) until they age out; `delta_floor` is the oldest version a delta can
-- start from.
CREATE TABLE roster_snapshot (
  center_id      uuid PRIMARY KEY REFERENCES center (center_id),
  version        bigint NOT NULL DEFAULT 0 CHECK (version >= 0),
  source_version bigint NOT NULL DEFAULT -1,
  built_for      date,
  salt_id        uuid REFERENCES roster_secret (salt_id),
  consent_gate   boolean,
  delta_floor    bigint NOT NULL DEFAULT 0 CHECK (delta_floor >= 0),
  built_at       timestamptz
);

CREATE TABLE roster_entry (
  center_id          uuid NOT NULL REFERENCES center (center_id),
  credential_id      uuid NOT NULL REFERENCES scan_credential (credential_id),
  value_hash         text NOT NULL CHECK (value_hash ~ '^[0-9a-f]{64}$'),
  student_id         uuid NOT NULL REFERENCES student (student_id),
  short_display_name text NOT NULL CHECK (char_length(short_display_name) <= 40),
  removed            boolean NOT NULL DEFAULT false,
  changed_version    bigint NOT NULL CHECK (changed_version >= 1),
  changed_at         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (center_id, credential_id),
  -- A tombstone keeps only what the station needs to delete its copy (DATA-023 minimal roster).
  CONSTRAINT roster_entry_tombstone_minimal CHECK (NOT removed OR short_display_name = '')
);
CREATE INDEX roster_entry_changed_idx ON roster_entry (center_id, changed_version);
CREATE INDEX roster_entry_student_idx ON roster_entry (student_id);

-- Privileges (0005 policy: feature migrations grant their own tables) and center isolation (RLS).
GRANT SELECT, INSERT, UPDATE ON attention_item TO bkl_app;
GRANT SELECT, INSERT, UPDATE ON roster_snapshot TO bkl_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON roster_entry TO bkl_app;

ALTER TABLE attention_item ENABLE ROW LEVEL SECURITY;
CREATE POLICY attention_item_center_scope ON attention_item FOR ALL TO bkl_app
  USING (bkl_center_visible(center_id)) WITH CHECK (bkl_center_visible(center_id));
ALTER TABLE roster_snapshot ENABLE ROW LEVEL SECURITY;
CREATE POLICY roster_snapshot_center_scope ON roster_snapshot FOR ALL TO bkl_app
  USING (bkl_center_visible(center_id)) WITH CHECK (bkl_center_visible(center_id));
ALTER TABLE roster_entry ENABLE ROW LEVEL SECURITY;
CREATE POLICY roster_entry_center_scope ON roster_entry FOR ALL TO bkl_app
  USING (bkl_center_visible(center_id)) WITH CHECK (bkl_center_visible(center_id));

-- Settings (mirror packages/contracts/src/settings.ts; migrations.test asserts they stay identical).
INSERT INTO configuration (center_id, key, value, effective_from, source, reason)
SELECT NULL, v.key, v.value, '2026-01-01T00:00:00Z'::timestamptz, 'seed', v.reason
  FROM (VALUES
  ('class_hours', 'null'::jsonb, 'PROVISIONAL - FR-082 / NFR-105: class hours per center are a BKL input (OQ-017); unset = while children are present'),
  ('unsent_alert_min', '30'::jsonb, 'FR-100 / NFR-031 / NFR-106: alert when the oldest unsent scan is older than 30 min'),
  ('test_card_valid_min', '240'::jsonb, 'PROVISIONAL - FR-081 / DOC-016 §9: readiness Verified for the configured window after a test-card scan')
  ) AS v (key, value, reason);
