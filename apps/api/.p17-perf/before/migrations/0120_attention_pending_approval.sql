-- 0120 Needs-attention: pending correction approvals (FR-040, FR-050; staff-UI gap closure).
-- Forward-only. A correction waiting for a decision is derived into the Today queue at read time
-- (kind 'pending_approval', subject = correction_id). Staff may acknowledge it ("I am on it"), which
-- stores an attention_item row with source 'ledger' like the other ledger-derived kinds, so the kind
-- CHECK gains the new value. The item leaves the queue when the correction is approved or rejected;
-- it cannot be dismissed. The existing partial index correction_pending_idx (0003) serves the read.
ALTER TABLE attention_item DROP CONSTRAINT attention_item_kind_check;
ALTER TABLE attention_item ADD CONSTRAINT attention_item_kind_check CHECK (kind IN (
  'station_offline', 'silence', 'unsent', 'station_storage', 'scanner_not_ready',
  'assistance', 'not_saved', 'storage_failed',
  'unknown_code', 'rejected_scan', 'ignored_repeat', 'event_id_conflict',
  'long_stay', 'unresolved_visit',
  'pending_approval'));
