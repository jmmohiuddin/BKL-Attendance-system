-- 0006 Seed data: programs (DOC-013 21.2) and global default configuration (DOC-013 21.18).
-- All rule values marked PROVISIONAL await BKL approval (OQ-006, OQ-016, OQ-018, OQ-021); they are
-- configuration, not code (IMP-019). Values mirror packages/contracts/src/settings.ts (a test asserts
-- that they stay identical).

INSERT INTO program (program_code, name) VALUES
  ('MATH', 'Kumon Mathematics'),
  ('ENGLISH', 'Kumon English');

INSERT INTO configuration (center_id, key, value, effective_from, source, reason)
SELECT NULL, v.key, v.value, '2026-01-01T00:00:00Z'::timestamptz, 'seed', v.reason
  FROM (VALUES
  ('arrival_guard_s', '300'::jsonb, 'PROVISIONAL - BR-ATT-007 / DOC-005: arrival guard 5 min'),
  ('departure_guard_s', '120'::jsonb, 'PROVISIONAL - BR-ATT-010 / DOC-005: departure guard 2 min'),
  ('debounce_ms', '2000'::jsonb, 'PROVISIONAL - BR-ATT-016 / DOC-016 §12: about 2 s'),
  ('multi_visit_policy', '"P2"'::jsonb, 'PROVISIONAL - BR-ATT-011: P2 proposed default (OQ-018)'),
  ('reentry_gap_s', '900'::jsonb, 'PROVISIONAL - BR-ATT-011 P3: re-entry merged within a gap (e.g. 15 min)'),
  ('day_close_local', '"00:00"'::jsonb, 'PROVISIONAL - BR-ATT-015: day close at local midnight Asia/Dhaka'),
  ('long_stay_min', '180'::jsonb, 'PROVISIONAL - BR-ATT-014 / FR-026 / TC-DAY-003: long-stay threshold 3 h (example)'),
  ('max_stay_min', '180'::jsonb, 'PROVISIONAL - BR-ATT-008: maximum stay per center (example 3 h)'),
  ('silence_min', '10'::jsonb, 'PROVISIONAL - NFR-105 / BR-ATT-020: silent-station alert after 10 min'),
  ('clock_tolerance_s', '60'::jsonb, 'PROVISIONAL - BR-ATT-031 / DOC-005: clock tolerance 60 s'),
  ('confirmation_mode', '"short_name"'::jsonb, 'PROVISIONAL - FR-034 / DOC-007: short display name, personal symbol or generic (OQ-021)'),
  ('language_order', '"bn,en"'::jsonb, 'PROVISIONAL - FR-034 / DOC-052: Bangla first'),
  ('volume', '60'::jsonb, 'PROVISIONAL - FR-034 / UX-006: volume adjustable to zero per center'),
  ('confirmation_display_ms', '3000'::jsonb, 'PROVISIONAL - DOC-017 §3: short display name for about 3 s'),
  ('scan_pattern', '{"allowed":"^[A-Za-z0-9_-]+$","min_length":4,"max_length":64,"strip_prefix":"","strip_suffix":"","case_rule":"preserve","check_digit":"none"}'::jsonb, 'PROVISIONAL - FR-003 / DOC-016 §11: real pattern set after BKL worksheet samples (OQ-001)'),
  ('scanner_frame_timeout_ms', '100'::jsonb, 'PROVISIONAL - DOC-016 §11: discard partial frames after a timeout (bench-tuned, DOC-043)'),
  ('heartbeat_interval_s', '60'::jsonb, 'DOC-016 §10: heartbeat every 60 s'),
  ('station_stale_after_s', '120'::jsonb, 'PROVISIONAL - NFR-017: warning within 1 min of a missed heartbeat'),
  ('roster_refresh_s', '900'::jsonb, 'SRS-OFF-01 / NFR Option B: roster refreshed at least every 15 min'),
  ('offline_queue_warn_pct', '80'::jsonb, 'SRS-OFF-01: warn at 80%'),
  ('idempotency_ttl_h', '48'::jsonb, 'PROVISIONAL - API-004 / DOC-015 §15: keys retained 24-72 h'),
  ('allowed_confirmation_modes', '["generic","symbol","short_name"]'::jsonb, 'PROVISIONAL - FR-034: confirmation mode within HQ limits'),
  ('volume_max', '100'::jsonb, 'PROVISIONAL - FR-034: volume within HQ limits'),
  ('long_stay_min_range', '{"min":60,"max":480}'::jsonb, 'PROVISIONAL - FR-069: center lead within HQ limits'),
  ('silence_min_range', '{"min":5,"max":60}'::jsonb, 'PROVISIONAL - FR-069: center lead within HQ limits'),
  ('session_idle_timeout_min', '15'::jsonb, 'FR-074 / SEC-007: lock after 15 min idle (may only be shortened)'),
  ('session_absolute_timeout_h', '12'::jsonb, 'FR-074: end after 12 h absolute'),
  ('lockout_threshold', '5'::jsonb, 'PROVISIONAL - SEC-012 / API-007: throttling and lockout (threshold not fixed by the documents)'),
  ('lockout_window_min', '15'::jsonb, 'PROVISIONAL - SEC-012: failed attempts counted within this window'),
  ('lockout_duration_min', '15'::jsonb, 'PROVISIONAL - SEC-012: temporary lockout duration'),
  ('ip_failure_limit', '30'::jsonb, 'PROVISIONAL - SEC-012 / T-16: per-address throttling of failed sign-ins within the lockout window'),
  ('break_glass_max_min', '120'::jsonb, 'PROVISIONAL - FR-077: time-limited break-glass access'),
  ('staff_history_days', '30'::jsonb, 'PROVISIONAL - DOC-017 §9: Center Staff view history of the last 30 days'),
  ('retention_attendance_years', '3'::jsonb, 'PROVISIONAL - DOC-013 §18: 3 years online then archive (CNF-27 placeholder)'),
  ('retention_audit_years', '5'::jsonb, 'PROVISIONAL - DOC-013 §18 / DOC-017 §15: 5 years proposed (OQ-016)'),
  ('retention_rejected_scans_days', '90'::jsonb, 'PROVISIONAL - DOC-013 §18: rejected scans shorter (e.g. 90 days)'),
  ('retention_export_log_days', '365'::jsonb, 'PROVISIONAL - DOC-013 §18: export/access log at least 1 year'),
  ('export_link_ttl_h', '24'::jsonb, 'PROVISIONAL - IMP-017 / API-020: downloads expire (default 24 h)'),
  ('live_feed_retention_h', '24'::jsonb, 'IMP-012: live_feed replay retention 24 h')
  ) AS v (key, value, reason);
