-- 0051 Reporting (WP-C13): index for the Unresolved Visits report (FR-085) and its count.
-- The predicate is the report's own filter (reporting/common.ts UNRESOLVED_SQL) so the planner can use
-- it for both the oldest-first list and the total: Needs-review visits and Incomplete visits without a
-- "departure unknown" resolution (FR-056). 0010's review index covers Needs-review visits only.
CREATE INDEX attendance_session_unresolved_idx
  ON attendance_session (center_id, arrival_time, session_id)
  WHERE (state <> 'voided' AND ('needs_review' = ANY (flags) OR (state = 'incomplete' AND NOT departure_unknown)));
