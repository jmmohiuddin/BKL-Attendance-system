-- 0100 Station version compatibility gate and update window (NFR-094, OPS-015, NFR-092; WP-I4 with
-- the privacy/ops staff UI package). Forward-only; adds settings rows only (no schema change).
--
-- station_min_version: oldest station build still allowed to submit scans. Stations below it get 426
--   `station-outdated` on scans and keep the scans queued until they have updated (NFR-094). The
--   value reaches the stations in every heartbeat response (station setting). Raise it only when the
--   fleet view shows every active station on a newer version (docs/ops/release/station-update-channel.md).
-- station_update_from / station_update_to: local window (may span midnight) in which a station may
--   apply an optional update, never during operating hours (OPS-015). Mirrors update_windows in
--   infra/release/station-versions.json.
--
-- Values mirror packages/contracts/src/settings.ts (core/db/migrations.test.ts asserts they match).
INSERT INTO configuration (center_id, key, value, effective_from, source, reason)
SELECT NULL, v.key, v.value, '2026-01-01T00:00:00Z'::timestamptz, 'seed', v.reason
  FROM (VALUES
  ('station_min_version', '"0.1.0"'::jsonb, 'NFR-094 / OPS-015 / Track 20 NFR-MNT-002: a station older than the minimum supported version cannot submit scans'),
  ('station_update_from', '"21:30"'::jsonb, 'PROVISIONAL - OPS-015: stations apply optional updates only inside the update window, never during operating hours'),
  ('station_update_to', '"07:30"'::jsonb, 'PROVISIONAL - OPS-015: end of the station update window (local time; may span midnight)')
  ) AS v (key, value, reason);
