-- Backup roles (OPS-008, SEC-026, NFR-044). Run ONCE per environment by the database owner / admin
-- (psql -v backup_password=... -v replication_password=... -f backup-roles.sql). Not a migration:
-- roles are cluster-level and their passwords differ per environment; they live in the secret
-- manager (OPS-012), never in the repository.
--
-- bkl_backup      : nightly logical dump. Reads every table; BYPASSRLS is required because
--                   pg_dump refuses to dump tables whose RLS policies would hide rows. It has NO
--                   write privilege on any table and cannot log in to anything but the database.
-- bkl_replication : weekly pg_basebackup on self-hosted servers (REPLICATION attribute only).
-- On managed services that do not allow BYPASSRLS, run the dump as the owner account instead and
-- record the deviation in the environment's configuration record.
\set ON_ERROR_STOP on
SELECT format('CREATE ROLE bkl_backup LOGIN BYPASSRLS PASSWORD %L', :'backup_password')
 WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bkl_backup') \gexec
GRANT pg_read_all_data TO bkl_backup;
ALTER ROLE bkl_backup SET default_transaction_read_only = on;
ALTER ROLE bkl_backup SET statement_timeout = 0;
SELECT format('CREATE ROLE bkl_replication LOGIN REPLICATION PASSWORD %L', :'replication_password')
 WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'bkl_replication') \gexec
