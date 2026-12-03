-- 0041 Paper back-entry lookups (WP-C11; FR-105). Every sheet row checks whether it was entered before
-- (correction.source = 'paper' AND source_ref = incident number), and every incident read counts its
-- entered rows; without this index both scanned all corrections of the center.
-- Forward-only; owned by the corrections module.
CREATE INDEX correction_paper_ref_idx ON correction (center_id, source_ref)
  WHERE source = 'paper';
