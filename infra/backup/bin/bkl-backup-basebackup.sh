#!/usr/bin/env bash
# Weekly physical base backup for point-in-time recovery (OPS-008; DOC-023 §3 "full base backup
# weekly, completes before center opening"; TC-BK-004).
#
#   PGHOST=... PGUSER=bkl_replication PGPASSFILE=... BACKUP_AGE_RECIPIENTS_FILE=... \
#   bkl-backup-basebackup.sh
#
# Takes pg_basebackup in plain format with WAL streamed and a SHA-256 backup manifest, verifies it
# with pg_verifybackup, then tars + age-encrypts it into $BACKUP_REPO_DIR/base/ and copies it
# off-site. Together with bkl-wal-archive.sh this gives PITR to any moment since the oldest kept
# base backup. On a managed PostgreSQL service (DEC-010) the provider's PITR replaces this script;
# the nightly logical dump still runs.
set -o errexit -o nounset -o pipefail
BKL_SCRIPT_NAME="bkl-backup-basebackup"
# shellcheck source=../lib/common.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/../lib" && pwd)/common.sh"

bkl_require_cmd pg_basebackup pg_verifybackup tar gzip age sha256sum flock
bkl_require_env BACKUP_AGE_RECIPIENTS_FILE

name="bkl-${BACKUP_ENV}-base-$(bkl_now_utc)"
work="$(mktemp -d "${TMPDIR:-/tmp}/bkl-base.XXXXXX")"
dest="$BACKUP_REPO_DIR/base"
cleanup() { rm -rf "$work"; }
bkl_on_exit cleanup
# From here on every failure (command or bkl_die) is reported: /fail ping + failed-run metric.
bkl_job_start basebackup
bkl_require_offsite
bkl_lock basebackup
mkdir -p "$dest"
bkl_info "starting base backup $name"
pg_basebackup --pgdata="$work/data" --format=plain --wal-method=stream --checkpoint=fast \
  --manifest-checksums=SHA256 --label="$name" --no-sync
pg_verifybackup --quiet "$work/data"
start_wal="$(sed -n 's/^START WAL LOCATION: .* (file \([0-9A-F]\{24\}\))$/\1/p' "$work/data/backup_label")"
start_time="$(sed -n 's/^START TIME: //p' "$work/data/backup_label")"

tar -C "$work/data" -cf - . | gzip -6 >"$work/base.tar.gz"
plain_sha="$(bkl_sha256 "$work/base.tar.gz")"
bkl_encrypt "$work/base.tar.gz" "$work/$name.tar.gz.age"
rm -f "$work/base.tar.gz"
enc_sha="$(bkl_sha256 "$work/$name.tar.gz.age")"
size="$(bkl_size "$work/$name.tar.gz.age")"
cat >"$work/$name.manifest.json" <<JSON
{
  "name": "$name",
  "kind": "base_backup",
  "environment": "$BACKUP_ENV",
  "created_at": "$(date -u +%Y-%m-%dT%H:%M:%SZ)",
  "backup_start_time": "$start_time",
  "start_wal_file": "$start_wal",
  "format": "pg_basebackup plain + tar.gz, age-encrypted, verified with pg_verifybackup",
  "encrypted_file": "$name.tar.gz.age",
  "encrypted_sha256": "$enc_sha",
  "plaintext_sha256": "$plain_sha",
  "encrypted_size_bytes": $size
}
JSON
printf '%s  %s\n' "$enc_sha" "$name.tar.gz.age" >"$work/$name.sha256"
mv "$work/$name.tar.gz.age" "$work/$name.sha256" "$dest/"
mv "$work/$name.manifest.json" "$dest/"
for f in "$name.tar.gz.age" "$name.sha256" "$name.manifest.json"; do
  bkl_upload "$dest/$f" "base/$f"
done
duration=$(($(bkl_epoch) - BKL_JOB_STARTED))
bkl_job_success "$size"
bkl_info "base backup $name complete: ${size} bytes in ${duration}s (start WAL $start_wal)"
printf '%s\n' "$dest/$name.manifest.json"
