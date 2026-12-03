#!/usr/bin/env bash
# Nightly encrypted logical dump (OPS-008, NFR-038, NFR-039, SEC-026; DOC-023 §3, TC-BK-001/008/010).
#
#   PGHOST=... PGUSER=bkl_backup PGDATABASE=bkl PGPASSFILE=/run/secrets/pgpass \
#   BACKUP_AGE_RECIPIENTS_FILE=/etc/bkl-backup/recipients.txt BACKUP_REPO_DIR=/var/lib/bkl-backup \
#   [BACKUP_REMOTE=s3://bkl-backups/production] bkl-backup-dump.sh
#
# What it does, in order:
#  1. Opens a REPEATABLE READ transaction and exports its snapshot, counts the rows of every table in
#     that snapshot and runs pg_dump --snapshot on the same snapshot, so the recorded counts match the
#     dump exactly even while stations keep scanning (TC-BK-008).
#  2. Dumps roles without passwords (restore creates roles first, DOC-045 RB-B step 4).
#  3. Encrypts both with age to the configured public keys BEFORE anything leaves the host (SEC-026);
#     the plaintext never touches the repository directory.
#  4. Writes <name>.manifest.json (counts, schema version, checksums) and <name>.sha256.
#  5. Uploads to the off-site bucket (separate provider/account, write-only credentials).
#  6. Pings the heartbeat and writes Prometheus textfile metrics; any failure pings /fail and exits 1
#     so the "backup failed" alert fires within the hour (NFR-038, OPS-010, NFR-107).
set -o errexit -o nounset -o pipefail
BKL_SCRIPT_NAME="bkl-backup-dump"
# shellcheck source=../lib/common.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/../lib" && pwd)/common.sh"

bkl_require_cmd psql pg_dump pg_dumpall age sha256sum flock
bkl_require_env PGDATABASE BACKUP_AGE_RECIPIENTS_FILE

name="bkl-${BACKUP_ENV}-$(bkl_now_utc)"
work="$(mktemp -d "${TMPDIR:-/tmp}/bkl-dump.XXXXXX")"
dest="$BACKUP_REPO_DIR/dumps"

cleanup() { rm -rf "$work"; }
bkl_on_exit cleanup
# From here on every failure (command or bkl_die) is reported: /fail ping + failed-run metric.
bkl_job_start dump
bkl_require_offsite
bkl_lock dump
mkdir -p "$dest"
bkl_info "starting logical dump $name of database $PGDATABASE"

# 1. snapshot-consistent counts + dump -------------------------------------------------------------
cat >"$work/dump.psql" <<'SQL'
BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY;
SELECT pg_export_snapshot() AS snap \gset
\setenv BKL_SNAPSHOT :snap
\o :work/counts.tsv
SQL
{
  echo "$BKL_COUNT_SQL"
  cat <<'SQL'
\o :work/schema.txt
SELECT coalesce(max(version), '') FROM schema_migration;
\o :work/server.txt
SELECT current_setting('server_version');
\o :work/latest_event.txt
SELECT coalesce(to_char(max(recorded_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), '') FROM attendance_event;
\o
\! pg_dump --format=custom --compress=6 --no-sync --snapshot="$BKL_SNAPSHOT" --file="$BKL_WORK/db.dump" && echo ok >"$BKL_WORK/dump.status"
COMMIT;
SQL
} >>"$work/dump.psql"

BKL_WORK="$work" bkl_psql -v work="$work" -f "$work/dump.psql"
[[ -f "$work/dump.status" ]] || bkl_die "pg_dump did not complete"
[[ -s "$work/db.dump" ]] || bkl_die "pg_dump produced an empty file"

# 2. roles (no passwords) --------------------------------------------------------------------------
if ! pg_dumpall --roles-only --no-role-passwords --file="$work/roles.sql" 2>"$work/roles.err"; then
  bkl_warn "role export failed; restore will need roles created from infra/backup/sql/roles.sql"
  : >"$work/roles.sql"
fi

# 3. encrypt ---------------------------------------------------------------------------------------
plain_sha="$(bkl_sha256 "$work/db.dump")"
bkl_encrypt "$work/db.dump" "$work/$name.dump.age"
bkl_encrypt "$work/roles.sql" "$work/$name.roles.sql.age"
rm -f "$work/db.dump" "$work/roles.sql"
enc_sha="$(bkl_sha256 "$work/$name.dump.age")"
size="$(bkl_size "$work/$name.dump.age")"

# 4. manifest --------------------------------------------------------------------------------------
counts_json="$(awk -F'\t' 'NF==2 { printf "%s\"%s\":%s", (n++ ? "," : ""), $1, $2 } END { }' "$work/counts.tsv")"
cat >"$work/$name.manifest.json" <<JSON
{
  "name": "$name",
  "kind": "logical_dump",
  "environment": "$BACKUP_ENV",
  "database": "$PGDATABASE",
  "created_at": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "server_version": "$(tr -d '\n' <"$work/server.txt")",
  "schema_version": "$(tr -d '\n' <"$work/schema.txt")",
  "latest_attendance_event_recorded_at": "$(tr -d '\n' <"$work/latest_event.txt")",
  "format": "pg_dump custom, age-encrypted",
  "encrypted_file": "$name.dump.age",
  "encrypted_sha256": "$enc_sha",
  "plaintext_sha256": "$plain_sha",
  "encrypted_size_bytes": $size,
  "roles_file": "$name.roles.sql.age",
  "row_counts": {$counts_json}
}
JSON
printf '%s  %s\n' "$enc_sha" "$name.dump.age" >"$work/$name.sha256"
printf '%s  %s\n' "$(bkl_sha256 "$work/$name.roles.sql.age")" "$name.roles.sql.age" >>"$work/$name.sha256"

# Publish into the repository atomically (manifest last: a manifest means the set is complete).
for f in "$name.dump.age" "$name.roles.sql.age" "$name.sha256"; do
  mv "$work/$f" "$dest/$f"
done
mv "$work/$name.manifest.json" "$dest/$name.manifest.json"
(cd "$dest" && sha256sum --quiet --check "$name.sha256") || bkl_die "checksum mismatch after write"

# 5. off-site ---------------------------------------------------------------------------------------
for f in "$name.dump.age" "$name.roles.sql.age" "$name.sha256" "$name.manifest.json"; do
  bkl_upload "$dest/$f" "dumps/$f"
done

duration=$(($(bkl_epoch) - BKL_JOB_STARTED))
bkl_job_success "$size"
bkl_info "dump $name complete: ${size} bytes encrypted in ${duration}s"
printf '%s\n' "$dest/$name.manifest.json"
