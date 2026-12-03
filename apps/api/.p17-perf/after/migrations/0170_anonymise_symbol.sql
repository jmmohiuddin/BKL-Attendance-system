-- 0170 Anonymisation also removes the personal symbol (FR-113, SEC-037, DOC-014 §13, DOC-017 §17;
-- FR-034 symbol added in 0141). Forward-only.
--
-- The personal symbol is a confirmation cue chosen for one child; together with attendance it can
-- point back to the child, so anonymisation (modules/privacy/anonymise.ts) clears it with the names,
-- and the one-way guard from 0060 now also refuses to put a symbol back on an anonymised record.
-- Clearing (setting NULL) stays allowed so the data fix below and any later clean-up can run.
CREATE OR REPLACE FUNCTION bkl_student_anonymised_guard() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF OLD.anonymised_at IS NULL THEN
    RETURN NEW;
  END IF;
  IF NEW.anonymised_at IS DISTINCT FROM OLD.anonymised_at
     OR NEW.display_name IS DISTINCT FROM OLD.display_name
     OR NEW.display_name_alt IS DISTINCT FROM OLD.display_name_alt
     OR NEW.short_display_name IS DISTINCT FROM OLD.short_display_name
     OR NEW.student_number IS DISTINCT FROM OLD.student_number
     OR NEW.consent_reference IS DISTINCT FROM OLD.consent_reference
     OR (NEW.symbol IS NOT NULL AND NEW.symbol IS DISTINCT FROM OLD.symbol)
     OR (NEW.status = 'active' AND OLD.status <> 'active') THEN
    RAISE EXCEPTION 'student record is anonymised and cannot be re-identified or reactivated'
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END
$$;

-- Records anonymised before this migration may still carry a symbol: remove it. Their codes were
-- revoked by the anonymisation, so no station roster lists them (roster_entry rows are tombstones,
-- which hold no symbol by CHECK roster_entry_symbol_tombstone).
UPDATE student SET symbol = NULL WHERE anonymised_at IS NOT NULL AND symbol IS NOT NULL;
