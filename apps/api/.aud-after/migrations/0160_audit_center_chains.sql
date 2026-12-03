-- 0160 Per-center audit hash chains (finding F-3; NFR-003, NFR-004, NFR-010; FR-102, FR-103, DATA-009,
-- SEC-029). Forward-only; owned by core/audit.
--
-- Until now every audit_event row extended ONE global chain whose head (audit_chain_head, id = 1) was
-- locked from the append until COMMIT. Every scan writes `scan.recorded`, so scan transactions of all
-- centers committed one at a time (measured: docs/qa/performance-report.md, section F-3).
--
-- From this migration on, each center has its own chain and rows without a center (HQ-wide and system
-- actions) extend the existing global chain:
--
--  * chain key  = center_id of the row (NULL = the global chain). Rows written before this migration
--    (chain_seq IS NULL) all stay in the global chain at position = seq, exactly as they were hashed.
--  * chain_seq  = gapless position inside the chain (1, 2, 3 ...). The global chain continues from its
--    current head (position last_seq + 1, prev_hash = the current head hash), so old and new rows form
--    one unbroken global chain. A center chain starts at position 1 with the genesis prev_hash.
--  * seq        = still globally UNIQUE and increasing inside every chain (taken from audit_event_seq
--    while the chain head is locked); it orders the viewer, cursors, digests, anchors and the retention
--    prefix purge as before. It is no longer gapless across the table (a rolled-back append consumes a
--    number); gaps are detected per chain on chain_seq instead.
--  * hash       = SHA-256(prev_hash || canonical row) where the canonical row of a chained row also
--    includes chain_seq (core/audit/writer.ts, auditHashV2). Old rows keep the version-1 canonical form.
--
-- The append still happens in the same transaction as the change (DOC-013 §14), the table stays
-- INSERT/SELECT only for bkl_app, and the trigger below still re-checks every link, so a row inserted
-- without the writer breaks its chain visibly. Only appends to the SAME chain wait for each other.

-- 1. Global ordering sequence, continuing after the highest existing seq.
CREATE SEQUENCE audit_event_seq AS bigint MINVALUE 1;
SELECT CASE
         WHEN m.max_seq IS NULL THEN setval('audit_event_seq', 1, false)
         ELSE setval('audit_event_seq', m.max_seq, true)
       END
  FROM (SELECT greatest((SELECT max(seq) FROM audit_event),
                        nullif((SELECT last_seq FROM audit_chain_head WHERE id = 1), 0)) AS max_seq) m;
REVOKE ALL ON SEQUENCE audit_event_seq FROM PUBLIC, bkl_app;

-- 2. Position inside the chain (NULL only for rows written before this migration).
ALTER TABLE audit_event ADD COLUMN chain_seq bigint CHECK (chain_seq IS NULL OR chain_seq >= 1);

-- Chain key of a row: the global chain is the all-zero uuid (old rows and rows without a center).
CREATE FUNCTION bkl_audit_chain_key(p_center_id uuid, p_chain_seq bigint) RETURNS uuid
LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT CASE WHEN p_chain_seq IS NULL OR p_center_id IS NULL
              THEN '00000000-0000-0000-0000-000000000000'::uuid
              ELSE p_center_id END
$$;

-- One row per chain position; also the walk order of verification and of the daily digest.
CREATE UNIQUE INDEX audit_event_chain_position_idx
  ON audit_event (bkl_audit_chain_key(center_id, chain_seq), (coalesce(chain_seq, seq)));

-- 3. Chain heads. The global head keeps its row (id = 1); last_global_seq is the seq of its newest row.
ALTER TABLE audit_chain_head ADD COLUMN last_global_seq bigint;
UPDATE audit_chain_head SET last_global_seq = last_seq WHERE id = 1;
ALTER TABLE audit_chain_head ALTER COLUMN last_global_seq SET NOT NULL;

CREATE TABLE audit_center_chain_head (
  center_id       uuid PRIMARY KEY REFERENCES center (center_id),
  last_seq        bigint NOT NULL CHECK (last_seq >= 0),
  last_global_seq bigint NOT NULL CHECK (last_global_seq >= 0),
  last_hash       bytea NOT NULL CHECK (octet_length(last_hash) = 32),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
-- Read by verification and the digest; written only by the SECURITY DEFINER functions below.
GRANT SELECT ON audit_center_chain_head TO bkl_app;

-- 4. Reserve the next position(s) of a chain: locks that chain's head row until COMMIT (creating it at
--    genesis on first use) and returns, for each of p_count rows to append in order, the global seq
--    and the chain position, plus (on the first row) the prev_hash to link to. One round trip; a
--    concurrent append to the same chain waits here, appends to other chains do not.
CREATE FUNCTION bkl_audit_chain_reserve(p_center_id uuid, p_count integer DEFAULT 1)
RETURNS TABLE (seq bigint, chain_seq bigint, prev_hash bytea)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_seq  bigint;
  v_hash bytea;
BEGIN
  IF p_count IS NULL OR p_count < 1 OR p_count > 100000 THEN
    RAISE EXCEPTION 'p_count must be between 1 and 100000' USING ERRCODE = 'invalid_parameter_value';
  END IF;
  IF p_center_id IS NULL THEN
    SELECT h.last_seq, h.last_hash INTO v_seq, v_hash FROM audit_chain_head h WHERE h.id = 1 FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'audit_chain_head missing';
    END IF;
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

-- 5. The append trigger now checks and advances the head of the row's own chain. Rows without
--    chain_seq (the version-1 form) are refused: every writer must use the per-chain protocol.
CREATE OR REPLACE FUNCTION bkl_audit_chain_append() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp AS $$
DECLARE
  v_seq    bigint;
  v_global bigint;
  v_hash   bytea;
BEGIN
  IF NEW.chain_seq IS NULL THEN
    RAISE EXCEPTION 'audit chain broken: chain_seq is required (per-center chains, migration 0160)'
      USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.center_id IS NULL THEN
    SELECT h.last_seq, h.last_global_seq, h.last_hash INTO v_seq, v_global, v_hash
      FROM audit_chain_head h WHERE h.id = 1 FOR UPDATE;
  ELSE
    INSERT INTO audit_center_chain_head (center_id, last_seq, last_global_seq, last_hash)
    VALUES (NEW.center_id, 0, 0, decode(repeat('00', 32), 'hex'))
    ON CONFLICT (center_id) DO NOTHING;
    SELECT h.last_seq, h.last_global_seq, h.last_hash INTO v_seq, v_global, v_hash
      FROM audit_center_chain_head h WHERE h.center_id = NEW.center_id FOR UPDATE;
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

-- 6. Daily digest covers every chain head (FR-103): audit_digest keeps the global chain head (as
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
