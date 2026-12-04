-- 0202 Settings added by the PRD audit (area API). Forward-only, expand-only: two new global default
-- rows; nothing changes until BKL sets a value (IMP-019). Values mirror packages/contracts/src/
-- settings.ts (core/db/migrations.test.ts asserts they match).
--
--  - closing_time_local (BR-ATT-006 / BR-ATT-014 / FR-026): past the center's closing time an Open
--    visit shows 'Presence uncertain'. Null = no closing time (long-stay threshold only).
--  - visiting_allowed (BR-ATT-004 / FR-017 / OQ-019): manual guest visits for students of another
--    center. Default No; scans of other-center students stay rejected either way.
INSERT INTO configuration (center_id, key, value, effective_from, source, reason)
SELECT NULL, v.key, v.value, '2026-01-01T00:00:00Z'::timestamptz, 'seed', v.reason
  FROM (VALUES
  ('closing_time_local', 'null'::jsonb, 'PROVISIONAL - BR-ATT-006 / BR-ATT-014: presence uncertain after the center closing time; closing time is a BKL input (OQ-017)'),
  ('visiting_allowed', 'false'::jsonb, 'PROVISIONAL - BR-ATT-004 / FR-017: Visiting allowed: No (default) until BKL decides (OQ-019)')
  ) AS v (key, value, reason);
