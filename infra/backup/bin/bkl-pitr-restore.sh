#!/usr/bin/env bash
# Prepare a point-in-time recovery from a base backup + archived WAL (NFR-033, NFR-034, NFR-044;
# DOC-023 §12, DOC-045 RB-B, TC-BK-004, TC-BK-006).
#
#   BACKUP_AGE_IDENTITY_FILE=/secure/restore.key bkl-pitr-restore.sh \
#     --manifest /var/lib/bkl-backup/base/<name>.manifest.json --pgdata /srv/pg-restore/16/data \
#     --target-time "2026-12-03 10:05:00+06" --operator "Name One" --second-operator "Name Two" \
#     --reason "quarterly PITR drill"
#
# Decrypts and unpacks the base backup into an EMPTY new data directory on an isolated host, writes
# restore_command / recovery_target_time / recovery_target_action=promote and recovery.signal. Start
# the server yourself (pg_ctl -D <pgdata> start) on a port that production clients do not use, wait
# for "database system is ready", then run the post-restore checklist (docs/ops/restore/README.md).
# Omit --target-time to recover to the end of the archive. Every attempt is logged (NFR-044).
set -o errexit -o nounset -o pipefail
BKL_SCRIPT_NAME="bkl-pitr-restore"
# shellcheck source=../lib/common.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/../lib" && pwd)/common.sh"

manifest="" pgdata="" target_time="" op1="" op2="" reason=""
wal_restore_cmd="${BKL_WAL_RESTORE_CMD:-$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/bkl-wal-restore.sh}"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --manifest) manifest="$2"; shift 2 ;;
    --pgdata) pgdata="$2"; shift 2 ;;
    --target-time) target_time="$2"; shift 2 ;;
    --operator) op1="$2"; shift 2 ;;
    --second-operator) op2="$2"; shift 2 ;;
    --reason) reason="$2"; shift 2 ;;
    *) bkl_die "unknown argument: $1" ;;
  esac
done
# Every attempt is logged from here on, including refused ones (NFR-044 "every restore logged").
restore_log="${BACKUP_RESTORE_LOG:-$BACKUP_REPO_DIR/restore-log.jsonl}"
name="$(basename "${manifest:-unknown}" .manifest.json)"
status="refused"
work=""
json_escape() { printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g' | tr -d '\000-\037'; }
finish() {
  [[ -z "$work" ]] || rm -rf "$work"
  mkdir -p "$(dirname "$restore_log")"
  printf '{"at":"%s","backup":"%s","kind":"pitr_prepare","pgdata":"%s","target_time":"%s","operator":"%s","second_operator":"%s","reason":"%s","status":"%s","host":"%s"}\n' \
    "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$(json_escape "$name")" "$(json_escape "$pgdata")" "$(json_escape "$target_time")" \
    "$(json_escape "$op1")" "$(json_escape "$op2")" "$(json_escape "$reason")" "$status" "$(hostname)" >>"$restore_log"
}
bkl_on_exit finish

[[ -n "$manifest" && -n "$pgdata" ]] || bkl_die "--manifest and --pgdata are required"
[[ -n "$op1" && -n "$op2" && "$op1" != "$op2" ]] || bkl_die "two different named operators are required (NFR-044)"
[[ -n "$reason" ]] || bkl_die "a reason is required"
[[ -f "$manifest" ]] || bkl_die "manifest not found: $manifest"
[[ ! -e "$pgdata" || -z "$(ls -A "$pgdata" 2>/dev/null)" ]] || bkl_die "target data directory is not empty"
# recovery_target_time is written into postgresql.auto.conf: refuse anything but a timestamp.
[[ -z "$target_time" || "$target_time" =~ ^[0-9]{4}-[0-9]{2}-[0-9]{2}[\ T][0-9]{2}:[0-9]{2}(:[0-9]{2}(\.[0-9]+)?)?([+-][0-9]{2}(:?[0-9]{2})?|Z|\ UTC)?$ ]] ||
  bkl_die "--target-time must look like 2026-12-03 10:05:00+06"
bkl_require_cmd age tar gzip sha256sum

dir="$(cd "$(dirname "$manifest")" && pwd)"
name="$(sed -n 's/^  "name": "\(.*\)",$/\1/p' "$manifest")"
[[ "$name" =~ ^[A-Za-z0-9._-]+$ ]] || bkl_die "manifest has no valid name"
expected_plain="$(sed -n 's/^  "plaintext_sha256": "\(.*\)",$/\1/p' "$manifest")"
status="failed"
work="$(mktemp -d "${TMPDIR:-/tmp}/bkl-pitr.XXXXXX")"

(cd "$dir" && sha256sum --quiet --check "$name.sha256") || bkl_die "encrypted base backup checksum mismatch"
bkl_decrypt "$dir/$name.tar.gz.age" "$work/base.tar.gz"
[[ "$(bkl_sha256 "$work/base.tar.gz")" == "$expected_plain" ]] || bkl_die "decrypted base backup checksum mismatch"
mkdir -p "$pgdata"
chmod 700 "$pgdata"
tar -C "$pgdata" -xzf "$work/base.tar.gz"
rm -f "$work/base.tar.gz"
# WAL streamed into the base backup stays; archived WAL is fetched by restore_command.
{
  echo "# --- added by bkl-pitr-restore.sh for $name ($(date -u +%Y-%m-%dT%H:%M:%SZ)) ---"
  echo "restore_command = '$wal_restore_cmd %f %p'"
  if [[ -n "$target_time" ]]; then
    echo "recovery_target_time = '$target_time'"
    echo "recovery_target_inclusive = true"
  fi
  echo "recovery_target_action = 'promote'"
  echo "archive_mode = 'off'"
} >>"$pgdata/postgresql.auto.conf"
: >"$pgdata/recovery.signal"
status="prepared"
bkl_info "data directory $pgdata prepared from $name; start it on an isolated port and verify"
