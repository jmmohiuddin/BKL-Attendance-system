-- 0031 Live presence follow-up (WP-C9): read-path index. Forward-only; owned by the live module.

-- FR-039 arrivals and departures feed / Today "recent activity": events of one center and attendance
-- day. The existing (center_id, effective_time) index cannot answer a business_date filter, so every
-- Today refresh scanned all of a center's events since go-live (TC-PERF-004, NFR-006).
CREATE INDEX attendance_event_center_date_idx ON attendance_event (center_id, business_date);

