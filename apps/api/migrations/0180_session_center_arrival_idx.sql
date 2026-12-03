-- migrate:no-transaction
-- WP-G3 follow-up (docs/qa/performance-report.md section 10; NFR-003, NFR-008, TC-PERF-005).
-- GET /history/sessions without a student filter lists a center's visits newest first
-- (arrival_time DESC, session_id DESC) over up to 12 months. The existing indexes lead with
-- business_date or student_id, so the planner joined and sorted every session of the range (about
-- 46,000 per center at the large scenario) to return 51 rows. With this index the page is the first
-- 51 entries of the center's range in index order, and the keyset cursor
-- (arrival_time, session_id) < (k, id) continues from the same position.
-- Expand-only (OPS-003): a new index, built CONCURRENTLY so scans keep committing during the build;
-- no table, column or constraint changes, so the previous release keeps working.
CREATE INDEX CONCURRENTLY IF NOT EXISTS attendance_session_center_arrival_idx
  ON attendance_session (center_id, arrival_time DESC, session_id DESC);
