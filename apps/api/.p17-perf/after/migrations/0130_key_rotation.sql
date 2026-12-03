-- Key and pepper rotation (OPS-012, DOC-017 section 11, runbook "Key and pepper rotation").
--
-- The re-key job (apps/api/src/cli/rotate-keys.ts) re-encrypts every stored ciphertext with the
-- current DATA_ENCRYPTION_KEY and recomputes every credential value hash with the current
-- CREDENTIAL_PEPPER, in small committed batches, while the application keeps running with the current
-- and the previous key configured. Key ids (HMAC-derived, never the key) are stored in each ciphertext
-- envelope and in the run table below.

-- 1. scan_credential: the value never changes (FR-065), but its hash and ciphertext must be
--    re-keyed. Only the table owner (never bkl_app, never the API login) may change them, and only
--    inside a transaction that explicitly sets bkl.key_rotation = 'on'. The job checks before commit
--    that the new hash and ciphertext belong to the same value.
CREATE OR REPLACE FUNCTION bkl_scan_credential_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.kind <> OLD.kind THEN
    RAISE EXCEPTION 'credential value and kind are immutable' USING ERRCODE = 'check_violation';
  END IF;
  IF (NEW.value_hash <> OLD.value_hash OR NEW.value_enc <> OLD.value_enc) AND NOT (
       current_user <> 'bkl_app'
   AND coalesce(current_setting('bkl.key_rotation', true), '') = 'on'
   AND pg_has_role(current_user, (SELECT relowner FROM pg_class WHERE oid = TG_RELID), 'USAGE')
  ) THEN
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

-- 2. One row per re-key run: the key ids it re-keys to, the targets, and a resumable cursor per
--    target. At most one run is open at a time. Owner-only: bkl_app has no privilege on it.
CREATE TABLE key_rotation_run (
  run_id               uuid PRIMARY KEY DEFAULT bkl_uuid_v7(),
  status               text NOT NULL DEFAULT 'running'
                         CHECK (status IN ('running', 'completed', 'abandoned')),
  data_key_id          text NOT NULL CHECK (data_key_id ~ '^[0-9a-f]{16}$'),
  pepper_id            text NOT NULL CHECK (pepper_id ~ '^[0-9a-f]{16}$'),
  previous_data_key_id text CHECK (previous_data_key_id ~ '^[0-9a-f]{16}$'),
  previous_pepper_id   text CHECK (previous_pepper_id ~ '^[0-9a-f]{16}$'),
  targets              text[] NOT NULL CHECK (cardinality(targets) >= 1),
  -- { "<target>": { "cursor": "<last primary key>" | null, "done": bool, "scanned": n,
  --                 "reencrypted": n, "rehashed": n, "batches": n } }
  progress             jsonb NOT NULL DEFAULT '{}'::jsonb,
  actor                text NOT NULL CHECK (char_length(actor) BETWEEN 1 AND 120),
  started_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  finished_at          timestamptz,
  verified_at          timestamptz,
  CONSTRAINT key_rotation_run_finished CHECK ((status = 'running') = (finished_at IS NULL))
);
CREATE UNIQUE INDEX key_rotation_run_one_open ON key_rotation_run ((true)) WHERE status = 'running';
REVOKE ALL ON key_rotation_run FROM PUBLIC;
