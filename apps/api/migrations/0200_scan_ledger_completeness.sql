-- 0200 Scan ledger completeness (PRD audit, area API). Forward-only, expand-only (OPS-003): new
-- nullable column, a widened CHECK and a function that returns one more column. The previous
-- release keeps working (it names the columns it reads and never writes the new ones).
--
-- 1. FR-028 / BR-ATT-031 (KI-27): the offset the station itself reported with an offline scan
--    (device clock minus server time, seconds, estimated at capture from its last heartbeat and its
--    monotonic clock). Evidence only: clock_offset_s stays the offset the server used to flag the
--    scan; the capture time is never rewritten. NULL = not sent (older station or no estimate).
ALTER TABLE raw_scan_event ADD COLUMN station_clock_offset_s integer;

-- 2. FR-013: a re-sent scan whose event ID is already in the ledger is dropped (BR-ATT-017: never a
--    second raw_scan_event row, which is append-only). The drop is logged per station so authorised
--    staff see every attempt, including dropped duplicates, in the station activity.
ALTER TABLE station_status_log DROP CONSTRAINT station_status_log_event_check;
ALTER TABLE station_status_log ADD CONSTRAINT station_status_log_event_check
  CHECK (event IN ('heartbeat', 'readiness_changed', 'stale', 'recovered', 'enrolled', 'revoked',
                   'self_test', 'station_event', 'duplicate_dropped'));

-- 3. FR-062: a Draft record (record_state 'draft', always status inactive) is refused with the staff
--    reason 'record incomplete' instead of 'student inactive'. The scan lookup returns that fact.
DROP FUNCTION bkl_scan_student_facts(uuid, uuid, date);
CREATE FUNCTION bkl_scan_student_facts(p_student_id uuid, p_center_id uuid, p_date date)
RETURNS TABLE (student_status text, assigned_to_center boolean, enrollment_ids uuid[],
               consent_referenced boolean, record_incomplete boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  -- consent_referenced: FR-114 / PRV-002 consent gate input (a fact, never the reference itself).
  SELECT s.status,
         EXISTS (SELECT 1 FROM student_center_assignment a
                  WHERE a.student_id = s.student_id AND a.center_id = p_center_id
                    AND a.valid_from <= p_date AND (a.valid_to IS NULL OR a.valid_to > p_date)),
         coalesce((SELECT array_agg(e.enrollment_id ORDER BY e.enrollment_id)
                     FROM program_enrollment e
                    WHERE e.student_id = s.student_id AND e.center_id = p_center_id
                      AND e.start_date <= p_date AND (e.end_date IS NULL OR e.end_date >= p_date)
                      AND (e.status = 'active' OR e.end_date IS NOT NULL)), '{}'::uuid[]),
         s.consent_reference IS NOT NULL,
         s.record_state = 'draft'
    FROM student s
   WHERE s.student_id = p_student_id
$$;
REVOKE ALL ON FUNCTION bkl_scan_student_facts(uuid, uuid, date) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION bkl_scan_student_facts(uuid, uuid, date) TO bkl_app;
