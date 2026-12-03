-- migrate:no-transaction
-- WP-E1 capacity review (docs/qa/db-capacity-review.md, finding F-1; NFR-004, NFR-005, NFR-066).
-- Every eligible scan locks the student's last Closed session at the center (ingestion.ts, P2
-- "checked out today"; sync.ts reads the same row across midnight). Without this index the planner
-- reads ALL of the student's sessions (about 450 heap pages after three years) and sorts them inside
-- the scan transaction; with it the newest closed session is the first index entry.
-- Measured on the 25 x 300 x 36-month synthetic data set: 7.6 ms / 526 buffers -> 0.08 ms / 7 buffers.
-- Expand-only (OPS-003): a new partial index, built CONCURRENTLY so writes continue during the
-- build; no table, column or constraint changes, so the previous release keeps working.
CREATE INDEX CONCURRENTLY IF NOT EXISTS attendance_session_last_closed_idx
  ON attendance_session (student_id, center_id, departure_time DESC, session_id DESC)
  WHERE state = 'closed';
