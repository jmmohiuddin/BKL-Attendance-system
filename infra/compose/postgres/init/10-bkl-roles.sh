#!/usr/bin/env bash
# First-start initialisation of the compose PostgreSQL 16 (local/staging; SEC-019 least privilege).
# Runs once, as the bootstrap superuser, from /docker-entrypoint-initdb.d. Passwords come from
# compose secrets (files), never from the image or the repository.
#   bkl_owner  - owns database "bkl" and runs migrations (CREATEROLE so the runner can create the
#                bkl_app group role and grant it to bkl_api); not a superuser
#   bkl_api    - the API's login; gets bkl_app membership from the migration runner; no other rights
#   bkl_backup - nightly dumps: read-only (pg_read_all_data) + BYPASSRLS (pg_dump needs it with RLS)
set -o errexit -o nounset -o pipefail
read_secret() { tr -d '\r\n' <"/run/secrets/$1"; }
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname postgres \
  -v owner_pw="$(read_secret db_owner_password)" \
  -v api_pw="$(read_secret db_api_password)" \
  -v backup_pw="$(read_secret db_backup_password)" <<'SQL'
SELECT format('CREATE ROLE bkl_owner LOGIN CREATEROLE PASSWORD %L', :'owner_pw') \gexec
SELECT format('CREATE ROLE bkl_api LOGIN PASSWORD %L', :'api_pw') \gexec
SELECT format('CREATE ROLE bkl_backup LOGIN BYPASSRLS PASSWORD %L', :'backup_pw') \gexec
GRANT pg_read_all_data TO bkl_backup;
ALTER ROLE bkl_backup SET default_transaction_read_only = on;
CREATE DATABASE bkl OWNER bkl_owner ENCODING 'UTF8' TEMPLATE template0;
REVOKE ALL ON DATABASE bkl FROM PUBLIC;
GRANT CONNECT ON DATABASE bkl TO bkl_api, bkl_backup;
SQL
