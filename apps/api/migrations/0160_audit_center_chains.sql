-- 0160 Per-center audit hash chains (finding F-3; NFR-003, NFR-004, NFR-010; FR-102, FR-103, DATA-009,
-- SEC-029). Forward-only and expand-only (OPS-003); owned by core/audit.
--
-- Until now every audit_event row extended ONE global chain whose head was locked (advisory lock
-- 7420042103 + the audit_chain_head row) from the append until COMMIT. Every scan writes
-- `scan.recorded`, so scan transactions of all centers committed one at a time. Measured on the lab
-- stack: 100 % of lock waits were on that lock (docs/qa/performance-report.md, section F-3).
--
-- Chain modes (audit_chain_head.chain_mode):
--
--  * 'global'     the previous behaviour: one chain, seq = position (gapless), version-1 hashes. The
--                 previous release keeps working against this schema (rolling release, rollback
--                 without a schema rollback, OPS-003), and this release writes the same rows.
--  * 'per_center' every center has its own chain and rows without a center extend the global chain,
--                 which also holds every row written in 'global' mode:
--                   - chain key  = center_id of the row (NULL = global chain);
--                   - chain_seq  = gapless position inside the chain; the global chain continues from
--                                  its head (position last_seq + 1, prev_hash = head hash), a center chain
--                                  starts at position 1 with the genesis prev_hash;
--                   - seq        = still globally UNIQUE and increasing along every chain (audit_event_seq,
--                                  taken while the chain head is locked); it orders the viewer, cursors,
--                                  digests, anchors and the retention prefix purge as before, but may now
--                                  have gaps (a rolled-back append consumes a number);
--                   - hash       = SHA-256(prev_hash || canonical row incl. chain_seq) (version 2).
--                 Only appends to the SAME chain wait for each other.
--
-- A database with audit rows starts in 'global' mode; a fresh database (no audit row yet, so no older
-- release can be running on it) starts in 'per_center' mode. An upgraded installation switches with
-- bkl_audit_enable_center_chains() (CLI: apps/api/src/cli/audit-chains.ts enable) once no instance of an
-- older release is left; after that, a rollback below this release is refused by the trigger (its
-- appends would fork the global chain) - forward-fix only.
--
-- In both modes the append happens in the same transaction as the change (DOC-013 §14), the table stays
-- INSERT/SELECT only for bkl_app, and the trigger re-checks every link, so a row inserted without the
-- writer breaks its chain visibly.

-- 1. Global ordering sequence for 'per_center' mode (positioned when the mode is switched on).
CREATE SEQUENCE audit_event_seq AS bigint MINVALUE 1;
REVOKE ALL ON SEQUENCE audit_event_seq FROM PUBLIC, bkl_app;

-- 2. Position inside the chain (NULL for rows written in 'global' mode, whose position is their seq).
ALTER TABLE audit_event ADD COLUMN chain_seq bigint CHECK (chain_seq IS NULL OR chain_seq >= 1);

-- Chain key of a row: the global chain is the all-zero uuid.
CREATE FUNCTION bkl_audit_chain_key(p_center_id uuid, p_chain_seq bigint) RETURNS uuid
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN p_chain_seq IS NULL OR p_center_id IS NULL
              THEN '00000000-0000-0000-0000-000000000000'::uuid
              ELSE p_center_id END
$$;

-- One row per chain position; also the walk order of verification and of the daily digest.
CREATE UNIQUE INDEX audit_event_chain_position_idx
  ON audit_event (bkl_audit_chain_key(center_id, chain_seq), (coalesce(chain_seq, seq)));

-- 3. Chain heads. The global head keeps its row (id = 1): last_seq = position of its newest row,
--    last_global_seq = seq of that row, chain_mode as above.
ALTER TABLE audit_chain_head
  ADD COLUMN last_global_seq bigint NOT NULL DEFAULT 0,
  ADD COLUMN chain_mode text NOT NULL DEFAULT 'global' CHECK (chain_mode IN ('global', 'per_center')),
  ADD COLUMN chain_mode_changed_at timestamptz;
UPDATE audit_chain_head
   SET last_global_seq = last_seq,
       chain_mode = CASE WHEN EXISTS (SELECT 1 FROM audit_event) THEN 'global' ELSE 'per_center' END,
       chain_mode_changed_at = CASE WHEN EXISTS (SELECT 1 FROM audit_event) THEN NULL ELSE now() END
 WHERE id = 1;
SELECT setval('audit_event_seq', h.last_seq, true) FROM audit_chain_head h WHERE h.id = 1 AND h.last_seq > 0;

CREATE TABLE audit_center_chain_head (
  center_id       uuid PRIMARY KEY REFERENCES center (center_id),
  last_seq        bigint NOT NULL CHECK (last_seq >= 0),
  last_global_seq bigint NOT NULL CHECK (last_global_seq >= 0),
  last_hash       bytea NOT NULL CHECK (octet_length(last_hash) = 32),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
-- Read by verification and the digest; written only by the SECURITY DEFINER functions below.
GRANT SELECT ON audit_center_chain_head TO bkl_app;

-- 4. Reserve the next position(s) for `p_count` rows appended in order by one transaction. Locks the
--    head row of the chain until COMMIT (in 'global' mode: the global chain, also under the previous
--    release's advisory lock so both releases queue on the same lock) and returns per row the seq, the
--    chain_seq (NULL in 'global' mode: version-1 row) and, on the first row, the prev_hash to link to.
CREATE FUNCTION bkl_audit_chain_reserve(p_center_id uuid, p_count integer DEFAULT 1)
RETURNS TABLE (seq bigint, chain_seq bigint, prev_hash bytea)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_mode text;
  v_seq  bigint;
  v_hash bytea;
BEGIN
  IF p_count IS NULL OR p_count < 1 OR p_count > 100000 THEN
    RAISE EXCEPTION 'p_count must be between 1 and 100000' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  SELECT h.chain_mode INTO v_mode FROM audit_chain_head h WHERE h.id = 1;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'audit_chain_head missing';
  END IF;
  IF v_mode = 'global' THEN
    PERFORM pg_advisory_xact_lock(7420042103);
    SELECT h.last_seq, h.last_hash, h.chain_mode INTO v_seq, v_hash, v_mode
      FROM audit_chain_head h WHERE h.id = 1 FOR UPDATE;
  END IF;
  IF v_mode = 'global' THEN
    FOR i IN 1 .. p_count LOOP
      seq := v_seq + i;
      chain_seq := NULL;
      prev_hash := CASE WHEN i = 1 THEN v_hash END;
      RETURN NEXT;
    END LOOP;
    RETURN;
  END IF;
  IF p_center_id IS NULL THEN
    SELECT h.last_seq, h.last_hash INTO v_seq, v_hash FROM audit_chain_head h WHERE h.id = 1 FOR UPDATE;
  ELSE
    INSERT INTO audit_center_chain_head (center_id, last_seq, last_global_seq, last_hash)
    VALUES (p_center_id, 0, 0, decode(repeat('00', 32), 'hex'))
    ON CONFLICT (center_id) DO NOTHING;
    SELECT h.last_seq, h.last_hash INTO v_seq, v_hash
      FROM audit_center_chain_head h WHERE h.center_id = p_center_id FOR UPDATE;
  END IF;
  FOR i IN 1 .. p_count LOOP
    seq := nextval('audit_event_seq');
    chain_seq := v_seq + i;
    prev_hash := CASE WHEN i = 1 THEN v_hash END;
    RETURN NEXT;
  END LOOP;
END
$$;
REVOKE ALL ON FUNCTION bkl_audit_chain_reserve(uuid, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION bkl_audit_chain_reserve(uuid, integer) TO bkl_app;

-- 5. The append trigger checks and advances the head of the row's chain.
--    'global' mode:     version-1 rows only (chain_seq NULL), exactly the previous check.
--    'per_center' mode: chained rows only; a version-1 row (an older release after the switch) is refused.
CREATE OR REPLACE FUNCTION bkl_audit_chain_append() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  h        audit_chain_head%ROWTYPE;
  v_mode   text;
  v_seq    bigint;
  v_global bigint;
  v_hash   bytea;
BEGIN
  -- 'per_center' never goes back to 'global', so only a 'global' answer needs the locked re-read
  -- (the switch may have happened while waiting). A center row never locks the global head.
  SELECT chain_mode INTO v_mode FROM audit_chain_head WHERE id = 1;
  IF v_mode = 'global' THEN
    SELECT * INTO h FROM audit_chain_head WHERE id = 1 FOR UPDATE;
    v_mode := h.chain_mode;
  END IF;
  IF v_mode = 'global' THEN
    IF NEW.chain_seq IS NOT NULL THEN
      RAISE EXCEPTION 'audit chain broken: per-center chains are not enabled'
        USING ERRCODE = 'serialization_failure';
    END IF;
    IF NEW.seq <> h.last_seq + 1 OR NEW.prev_hash <> h.last_hash THEN
      RAISE EXCEPTION 'audit chain broken: expected seq % after head', h.last_seq + 1
        USING ERRCODE = 'serialization_failure';
    END IF;
    UPDATE audit_chain_head
       SET last_seq = NEW.seq, last_global_seq = NEW.seq, last_hash = NEW.hash, updated_at = now()
     WHERE id = 1;
    RETURN NEW;
  END IF;
  IF NEW.chain_seq IS NULL THEN
    RAISE EXCEPTION 'audit chain broken: chain_seq is required (per-center chains are enabled; a release older than migration 0160 cannot append)'
      USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.center_id IS NULL THEN
    SELECT g.last_seq, g.last_global_seq, g.last_hash INTO v_seq, v_global, v_hash
      FROM audit_chain_head g WHERE g.id = 1 FOR UPDATE;
  ELSE
    INSERT INTO audit_center_chain_head (center_id, last_seq, last_global_seq, last_hash)
    VALUES (NEW.center_id, 0, 0, decode(repeat('00', 32), 'hex'))
    ON CONFLICT (center_id) DO NOTHING;
    SELECT c.last_seq, c.last_global_seq, c.last_hash INTO v_seq, v_global, v_hash
      FROM audit_center_chain_head c WHERE c.center_id = NEW.center_id FOR UPDATE;
  END IF;
  IF NEW.chain_seq <> v_seq + 1 OR NEW.prev_hash <> v_hash OR NEW.seq <= v_global THEN
    RAISE EXCEPTION 'audit chain broken: expected position % after the head of chain %',
      v_seq + 1, coalesce(NEW.center_id::text, 'global')
      USING ERRCODE = 'serialization_failure';
  END IF;
  IF NEW.center_id IS NULL THEN
    UPDATE audit_chain_head
       SET last_seq = NEW.chain_seq, last_global_seq = NEW.seq, last_hash = NEW.hash, updated_at = now()
     WHERE id = 1;
  ELSE
    UPDATE audit_center_chain_head
       SET last_seq = NEW.chain_seq, last_global_seq = NEW.seq, last_hash = NEW.hash, updated_at = now()
     WHERE center_id = NEW.center_id;
  END IF;
  RETURN NEW;
END
$$;

-- 6. Switch an upgraded installation to per-center chains (owner only; the CLI audits the switch in
--    the same transaction). Waits for in-flight appends of both releases, positions the sequence after
--    the highest seq and flips the mode. Returns the mode before the call.
CREATE FUNCTION bkl_audit_enable_center_chains() RETURNS text
LANGUAGE plpgsql SET search_path = public, pg_temp AS $$
DECLARE
  h audit_chain_head%ROWTYPE;
  v_max bigint;
BEGIN
  PERFORM pg_advisory_xact_lock(7420042103);
  SELECT * INTO h FROM audit_chain_head WHERE id = 1 FOR UPDATE;
  IF h.chain_mode = 'per_center' THEN
    RETURN 'per_center';
  END IF;
  SELECT greatest(coalesce(max(seq), 0), h.last_seq) INTO v_max FROM audit_event;
  IF v_max > 0 THEN
    PERFORM setval('audit_event_seq', v_max, true);
  END IF;
  UPDATE audit_chain_head
     SET chain_mode = 'per_center', last_global_seq = h.last_seq, chain_mode_changed_at = now()
   WHERE id = 1;
  RETURN 'global';
END
$$;
REVOKE ALL ON FUNCTION bkl_audit_enable_center_chains() FROM PUBLIC;

-- 7. Daily digest covers every chain head (FR-103): audit_digest keeps the global chain head (as
--    before) plus a hash over all chain heads; audit_digest_chain keeps each chain's head of the day.
ALTER TABLE audit_digest
  ADD COLUMN chains_hash bytea CHECK (chains_hash IS NULL OR octet_length(chains_hash) = 32),
  ADD COLUMN chain_count integer CHECK (chain_count IS NULL OR chain_count >= 0);

CREATE TABLE audit_digest_chain (
  digest_date date NOT NULL REFERENCES audit_digest (digest_date),
  center_id   uuid REFERENCES center (center_id),
  last_seq    bigint NOT NULL CHECK (last_seq >= 1),
  chain_seq   bigint NOT NULL CHECK (chain_seq >= 1),
  last_hash   bytea NOT NULL CHECK (octet_length(last_hash) = 32),
  row_count   bigint NOT NULL CHECK (row_count >= 0),
  CONSTRAINT audit_digest_chain_key UNIQUE NULLS NOT DISTINCT (digest_date, center_id)
);
GRANT SELECT, INSERT ON audit_digest_chain TO bkl_app;
