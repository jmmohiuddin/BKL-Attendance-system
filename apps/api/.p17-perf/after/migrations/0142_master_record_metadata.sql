-- 0142 Change metadata on every master record and immutable internal keys (DATA-020, TC-DATA-011;
-- DATA-002, TC-DATA-002; completeness audit gaps 30 and 31). Forward-only.
--
-- Master records (DOC-013 §21): center, program, student, staff_user, scan_credential, device and the
-- program enrollment. All but program already carry version + updated_at maintained by a touch
-- trigger; program (reference data maintained by migrations) gains them here.
ALTER TABLE program
  ADD COLUMN updated_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN version integer NOT NULL DEFAULT 1 CONSTRAINT program_version_check CHECK (version >= 1);
CREATE TRIGGER program_touch BEFORE UPDATE ON program FOR EACH ROW EXECUTE FUNCTION bkl_touch_row();

-- Internal identifiers are system-generated UUIDv7 values that never change and are never reused
-- (DATA-002). A primary key change is rejected for every role, including the owner.
CREATE OR REPLACE FUNCTION bkl_reject_key_change() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF (to_jsonb(NEW) -> TG_ARGV[0]) IS DISTINCT FROM (to_jsonb(OLD) -> TG_ARGV[0]) THEN
    RAISE EXCEPTION 'the internal identifier %.% is immutable', TG_TABLE_NAME, TG_ARGV[0]
      USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END
$$;

CREATE TRIGGER student_id_immutable BEFORE UPDATE OF student_id ON student
  FOR EACH ROW EXECUTE FUNCTION bkl_reject_key_change('student_id');
CREATE TRIGGER center_id_immutable BEFORE UPDATE OF center_id ON center
  FOR EACH ROW EXECUTE FUNCTION bkl_reject_key_change('center_id');
CREATE TRIGGER program_id_immutable BEFORE UPDATE OF program_id ON program
  FOR EACH ROW EXECUTE FUNCTION bkl_reject_key_change('program_id');
CREATE TRIGGER staff_user_id_immutable BEFORE UPDATE OF user_id ON staff_user
  FOR EACH ROW EXECUTE FUNCTION bkl_reject_key_change('user_id');
CREATE TRIGGER scan_credential_id_immutable BEFORE UPDATE OF credential_id ON scan_credential
  FOR EACH ROW EXECUTE FUNCTION bkl_reject_key_change('credential_id');
CREATE TRIGGER device_id_immutable BEFORE UPDATE OF device_id ON device
  FOR EACH ROW EXECUTE FUNCTION bkl_reject_key_change('device_id');
CREATE TRIGGER program_enrollment_id_immutable BEFORE UPDATE OF enrollment_id ON program_enrollment
  FOR EACH ROW EXECUTE FUNCTION bkl_reject_key_change('enrollment_id');
