-- 0001 Foundation: extensions, application role, helper functions (IMP-003, IMP-008).
-- Forward-only. Never edit after it has been applied anywhere (the runner refuses changed checksums).

CREATE EXTENSION IF NOT EXISTS pgcrypto;    -- gen_random_bytes, digest
CREATE EXTENSION IF NOT EXISTS btree_gist;  -- exclusion constraints mixing = and && (DOC-013 §15)
CREATE EXTENSION IF NOT EXISTS pg_trgm;     -- trigram search on student names (DOC-013 §16, UX-013)

-- Non-owner group role used by the running API (least privilege, SEC-019). NOLOGIN: the API logs in
-- with its own user that is a member of bkl_app and runs `SET ROLE bkl_app` on every connection.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bkl_app') THEN
    CREATE ROLE bkl_app NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
  END IF;
END
$$;

GRANT USAGE ON SCHEMA public TO bkl_app;

-- UUIDv7 (RFC 9562): 48-bit Unix ms timestamp, version 7, random rest. Time-ordered keys for events.
CREATE OR REPLACE FUNCTION bkl_uuid_v7() RETURNS uuid
LANGUAGE plpgsql VOLATILE PARALLEL SAFE AS $$
DECLARE
  ts bigint := floor(extract(epoch FROM clock_timestamp()) * 1000);
  b  bytea  := gen_random_bytes(16);
BEGIN
  b := overlay(b PLACING substring(int8send(ts) FROM 3) FROM 1 FOR 6);
  b := set_byte(b, 6, (get_byte(b, 6) & 15) | 112);
  b := set_byte(b, 8, (get_byte(b, 8) & 63) | 128);
  RETURN encode(b, 'hex')::uuid;
END
$$;

-- Center scope of the current transaction, set by the API with SET LOCAL (withTransaction).
--   app.all_centers = 'on'  -> every center visible (HQ-wide principals, system jobs)
--   app.center_ids  = 'uuid,uuid' -> explicit list
-- Unset settings mean "no center visible" (fail closed).
CREATE OR REPLACE FUNCTION bkl_scope_all() RETURNS boolean
LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT coalesce(current_setting('app.all_centers', true), '') = 'on'
$$;

CREATE OR REPLACE FUNCTION bkl_scope_center_ids() RETURNS uuid[]
LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT coalesce(string_to_array(nullif(current_setting('app.center_ids', true), ''), ',')::uuid[], '{}'::uuid[])
$$;

CREATE OR REPLACE FUNCTION bkl_center_visible(c uuid) RETURNS boolean
LANGUAGE sql STABLE PARALLEL SAFE AS $$
  SELECT bkl_scope_all() OR (c IS NOT NULL AND c = ANY (bkl_scope_center_ids()))
$$;

-- Generic updated_at / version maintenance for mutable reference rows (DATA-020).
CREATE OR REPLACE FUNCTION bkl_touch_row() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.updated_at := now();
  IF NEW.version = OLD.version THEN
    NEW.version := OLD.version + 1;
  END IF;
  RETURN NEW;
END
$$;

-- Ledger immutability (IMP-009, DATA-012, SEC-015). UPDATE is always rejected. DELETE is rejected
-- except for an owner-role retention purge that explicitly sets bkl.retention_purge = 'on'
-- (never possible for bkl_app, which also lacks the DELETE privilege).
CREATE OR REPLACE FUNCTION bkl_reject_ledger_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE'
     AND current_user <> 'bkl_app'
     AND coalesce(current_setting('bkl.retention_purge', true), '') = 'on' THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'ledger table % is append-only: % rejected', TG_TABLE_NAME, TG_OP
    USING ERRCODE = 'insufficient_privilege';
END
$$;

CREATE OR REPLACE FUNCTION bkl_reject_truncate() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'ledger table % cannot be truncated', TG_TABLE_NAME
    USING ERRCODE = 'insufficient_privilege';
END
$$;
