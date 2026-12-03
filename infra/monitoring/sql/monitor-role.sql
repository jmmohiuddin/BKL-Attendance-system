-- Monitoring role (WP-I3). Run ONCE per environment by the database owner / admin, connected to the
-- BKL database:   psql -v monitor_password=... -f monitor-role.sql
-- Not a migration: roles are cluster-level and the password differs per environment (secret manager,
-- OPS-012). Re-running is safe.
--
-- bkl_monitor is used by the ops exporter, the audit-chain verifier and postgres_exporter.
--  * SELECT only on the tables the exporters read; no write privilege anywhere; read-only sessions.
--  * BYPASSRLS because the row-level security policies are written for bkl_app only; without it the
--    exporters would see no rows. The audit verifier must read every audit row.
--  * pg_monitor for postgres_exporter (pg_stat_* views, database size, archiver status).
-- On managed services that refuse BYPASSRLS, run the exporters with the owner account over a
-- read-only connection and record the deviation in the environment's configuration record.
\set ON_ERROR_STOP on
SELECT format('CREATE ROLE bkl_monitor LOGIN BYPASSRLS PASSWORD %L', :'monitor_password')
 WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bkl_monitor') \gexec
ALTER ROLE bkl_monitor SET default_transaction_read_only = on;
ALTER ROLE bkl_monitor SET statement_timeout = '600s';
GRANT pg_monitor TO bkl_monitor;
SELECT format('GRANT CONNECT ON DATABASE %I TO bkl_monitor', current_database()) \gexec
GRANT USAGE ON SCHEMA public TO bkl_monitor;
GRANT SELECT ON center, device, attention_item, audit_event, audit_chain_head, audit_digest TO bkl_monitor;
