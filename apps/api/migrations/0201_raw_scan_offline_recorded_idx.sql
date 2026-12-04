-- migrate:no-transaction
-- 0201 FR-098 / BR-ATT-032 (PRD audit): the staff attention queue also lists a refused offline scan
-- on the day it reached the server (recorded_at), not only on its capture day, so a code revoked
-- while the station was offline and synced after midnight is still surfaced for review.
-- Expand-only (OPS-003): a partial index built CONCURRENTLY; no table or constraint changes.
CREATE INDEX CONCURRENTLY IF NOT EXISTS raw_scan_event_offline_recorded_idx
  ON raw_scan_event (center_id, recorded_at) WHERE offline;
