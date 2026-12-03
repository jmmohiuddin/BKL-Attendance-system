-- 0005 Least privilege, ledger immutability and row-level security (IMP-008, IMP-009, DATA-012,
-- DATA-013, SEC-015, SEC-019, SEC-020). Feature migrations that add tables MUST add their own GRANTs
-- (no default table privileges are granted to bkl_app).

-- Mutable reference / derived / operational tables: full DML.
GRANT SELECT, INSERT, UPDATE, DELETE ON
  center, staff_user, role_assignment, student, student_center_assignment, program_enrollment,
  scan_credential, credential_assignment, device, roster_secret, roster_version,
  import_batch, attendance_session, reporting_period, export_log, monthly_summary, outbox,
  idempotency_key, staff_session, login_attempt, break_glass_grant, job, live_feed,
  station_status_log, retention_run, audit_digest
TO bkl_app;

-- Reference data maintained by migrations only.
GRANT SELECT ON program, audit_chain_head TO bkl_app;
-- Readiness and the start-up schema check read the migration ledger (DOC-013 §20).
GRANT SELECT ON schema_migration TO bkl_app;
GRANT SELECT, INSERT ON external_identifier TO bkl_app;

-- Versioned configuration: insert-only.
GRANT SELECT, INSERT ON configuration TO bkl_app;

-- Ledger tables: INSERT and SELECT only.
GRANT SELECT, INSERT ON raw_scan_event, audit_event, correction, correction_approval TO bkl_app;
GRANT SELECT ON correction_status TO bkl_app;

-- attendance_event: insert, read, and the status transition columns only.
GRANT SELECT, INSERT ON attendance_event TO bkl_app;
GRANT UPDATE (status, status_changed_at, status_correction_id) ON attendance_event TO bkl_app;

GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO bkl_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT ON SEQUENCES TO bkl_app;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO bkl_app;

-- Ledger triggers: reject UPDATE/DELETE/TRUNCATE for everyone (DELETE only by an explicit owner-role
-- retention purge, see bkl_reject_ledger_change).
CREATE TRIGGER raw_scan_event_immutable BEFORE UPDATE OR DELETE ON raw_scan_event
  FOR EACH ROW EXECUTE FUNCTION bkl_reject_ledger_change();
CREATE TRIGGER raw_scan_event_no_truncate BEFORE TRUNCATE ON raw_scan_event
  FOR EACH STATEMENT EXECUTE FUNCTION bkl_reject_truncate();
CREATE TRIGGER audit_event_immutable BEFORE UPDATE OR DELETE ON audit_event
  FOR EACH ROW EXECUTE FUNCTION bkl_reject_ledger_change();
CREATE TRIGGER audit_event_no_truncate BEFORE TRUNCATE ON audit_event
  FOR EACH STATEMENT EXECUTE FUNCTION bkl_reject_truncate();
CREATE TRIGGER correction_immutable BEFORE UPDATE OR DELETE ON correction
  FOR EACH ROW EXECUTE FUNCTION bkl_reject_ledger_change();
CREATE TRIGGER correction_no_truncate BEFORE TRUNCATE ON correction
  FOR EACH STATEMENT EXECUTE FUNCTION bkl_reject_truncate();
CREATE TRIGGER correction_approval_immutable BEFORE UPDATE OR DELETE ON correction_approval
  FOR EACH ROW EXECUTE FUNCTION bkl_reject_ledger_change();
CREATE TRIGGER correction_approval_no_truncate BEFORE TRUNCATE ON correction_approval
  FOR EACH STATEMENT EXECUTE FUNCTION bkl_reject_truncate();
CREATE TRIGGER configuration_immutable BEFORE UPDATE OR DELETE ON configuration
  FOR EACH ROW EXECUTE FUNCTION bkl_reject_ledger_change();

-- Row-level security on center-scoped tables (defence in depth; the application already filters by
-- allowed centers). Policies apply to bkl_app; the owner role is used only by migrations/purges.
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'center', 'student_center_assignment', 'program_enrollment', 'credential_assignment', 'device',
    'roster_secret', 'roster_version', 'raw_scan_event', 'attendance_event', 'attendance_session',
    'correction', 'correction_approval', 'reporting_period', 'monthly_summary', 'outbox', 'live_feed',
    'station_status_log'
  ] LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format(
      'CREATE POLICY %I ON %I FOR ALL TO bkl_app USING (bkl_center_visible(center_id)) WITH CHECK (bkl_center_visible(center_id))',
      t || '_center_scope', t);
  END LOOP;
END
$$;

-- Tables whose center_id may be NULL (global rows): global rows need the all-centers scope, except
-- configuration where global defaults are readable by everyone.
ALTER TABLE configuration ENABLE ROW LEVEL SECURITY;
CREATE POLICY configuration_read ON configuration FOR SELECT TO bkl_app
  USING (center_id IS NULL OR bkl_center_visible(center_id));
CREATE POLICY configuration_write ON configuration FOR INSERT TO bkl_app
  WITH CHECK (bkl_center_visible(center_id));

ALTER TABLE audit_event ENABLE ROW LEVEL SECURITY;
CREATE POLICY audit_event_read ON audit_event FOR SELECT TO bkl_app
  USING (bkl_center_visible(center_id));
-- Any principal may append (e.g. failed sign-in before a scope exists); the chain trigger orders rows.
CREATE POLICY audit_event_append ON audit_event FOR INSERT TO bkl_app WITH CHECK (true);

ALTER TABLE export_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY export_log_scope ON export_log FOR ALL TO bkl_app
  USING (bkl_center_visible(center_id)) WITH CHECK (bkl_center_visible(center_id));

ALTER TABLE import_batch ENABLE ROW LEVEL SECURITY;
CREATE POLICY import_batch_scope ON import_batch FOR ALL TO bkl_app
  USING (bkl_center_visible(center_id)) WITH CHECK (bkl_center_visible(center_id));

ALTER TABLE job ENABLE ROW LEVEL SECURITY;
CREATE POLICY job_scope ON job FOR ALL TO bkl_app
  USING (center_id IS NULL OR bkl_center_visible(center_id))
  WITH CHECK (center_id IS NULL OR bkl_center_visible(center_id));
