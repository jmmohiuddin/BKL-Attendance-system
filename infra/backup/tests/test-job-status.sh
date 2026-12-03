#!/usr/bin/env bash
# Tests for the backup jobs' failure reporting and restore logging (NFR-038, NFR-107, OPS-010,
# NFR-039, NFR-044; TC-BK-009, TC-RES-013, TC-NFR-053, TC-BK-011). No database needed: every case
# fails before the first connection, which is exactly what must still be reported.
# Run: infra/backup/tests/test-job-status.sh   (exit 0 = all passed)
set -o errexit -o nounset -o pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
bin="$here/../bin"
pass=0
fail=0
check() { # <description> <expected> <actual>
  if [[ "$2" == "$3" ]]; then
    pass=$((pass + 1))
    echo "ok   - $1"
  else
    fail=$((fail + 1))
    echo "FAIL - $1: expected [$2] got [$3]"
  fi
}
metric() { # <file> <metric name> -> value
  awk -v m="$2" '$1 ~ "^"m"[{]" {print $2}' "$1" 2>/dev/null | tail -n1
}

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/repo" "$tmp/metrics" "$tmp/t"
: >"$tmp/recipients"
# A world-readable password file makes common.sh use a private copy, which must not outlive the job.
printf 'db:5432:bkl:bkl_backup:not-a-real-password\n' >"$tmp/pgpass"
chmod 0644 "$tmp/pgpass"
base_env=(BACKUP_REPO_DIR="$tmp/repo" BACKUP_METRICS_DIR="$tmp/metrics" TMPDIR="$tmp/t"
  PGPASSFILE="$tmp/pgpass" BACKUP_HEARTBEAT_URL="" BACKUP_REMOTE="")

# 1. A production dump without an off-site target is refused AND reported as a failed backup.
rc=0
env "${base_env[@]}" BACKUP_ENV=production PGDATABASE=bkl BACKUP_AGE_RECIPIENTS_FILE="$tmp/recipients" \
  "$bin/bkl-backup-dump.sh" 2>"$tmp/dump.err" || rc=$?
check "NFR-039 production dump without BACKUP_REMOTE exits non-zero" "1" "$rc"
check "NFR-039 the refusal names the requirement" "1" "$(grep -c 'NFR-039' "$tmp/dump.err")"
check "NFR-038 a refused dump writes last_status 0 (BklBackupFailed pages)" "0" \
  "$(metric "$tmp/metrics/bkl_backup_dump.prom" bkl_backup_last_status)"
check "NFR-038 a refused dump keeps last_success at 0 (never faked)" "0" \
  "$(metric "$tmp/metrics/bkl_backup_dump.prom" bkl_backup_last_success_timestamp_seconds)"
check "SEC-022 the private pgpass copy is removed on exit" "0" \
  "$(find "$tmp/t" -name 'bkl-pgpass.*' | wc -l | tr -d ' ')"

# 2. A failure through bkl_die (not a failing command) in the isolated copy is still reported.
rc=0
env "${base_env[@]}" BACKUP_ENV=staging BACKUP_ISOLATED_S3="" BACKUP_ISOLATED_DIR="" \
  "$bin/bkl-backup-isolated-copy.sh" 2>/dev/null || rc=$?
check "NFR-040 isolated copy without a target exits non-zero" "1" "$rc"
check "NFR-040 isolated copy without a target writes last_status 0" "0" \
  "$(metric "$tmp/metrics/bkl_backup_isolated_copy.prom" bkl_backup_last_status)"
rc=0
env "${base_env[@]}" BACKUP_ENV=staging BACKUP_ISOLATED_DIR="$tmp/not-mounted" \
  "$bin/bkl-backup-isolated-copy.sh" 2>/dev/null || rc=$?
check "NFR-040 isolated copy with no dump to copy fails and is reported" "1:0" \
  "$rc:$(metric "$tmp/metrics/bkl_backup_isolated_copy.prom" bkl_backup_last_status)"

# 3. The weekly restore check reports a missing configuration as a failed check (pages, NFR-043).
rc=0
env "${base_env[@]}" BACKUP_ENV=staging "$bin/bkl-backup-verify.sh" 2>/dev/null || rc=$?
check "NFR-043 restore check without reviewer/key fails and writes last_status 0" "1:0" \
  "$rc:$(metric "$tmp/metrics/bkl_backup_verify.prom" bkl_backup_last_status)"

# 4. A previous success timestamp survives a later failure (BklBackupTooOld keeps working).
printf 'bkl_backup_last_success_timestamp_seconds{kind="dump",env="production"} 1700000000\n' \
  >"$tmp/metrics/bkl_backup_dump.prom"
env "${base_env[@]}" BACKUP_ENV=production PGDATABASE=bkl BACKUP_AGE_RECIPIENTS_FILE="$tmp/recipients" \
  "$bin/bkl-backup-dump.sh" 2>/dev/null || true
check "NFR-038 last success timestamp is preserved across a failed run" "1700000000" \
  "$(metric "$tmp/metrics/bkl_backup_dump.prom" bkl_backup_last_success_timestamp_seconds)"

# 5. NFR-044: refused restore attempts are logged too (single operator, same operator twice).
printf '{\n  "name": "bkl-staging-20261203T023000Z",\n}\n' >"$tmp/repo/m.manifest.json"
log="$tmp/repo/restore-log.jsonl"
rc=0
env "${base_env[@]}" BACKUP_RESTORE_LOG="$log" "$bin/bkl-backup-restore.sh" \
  --manifest "$tmp/repo/m.manifest.json" --target-db bkl_restore_t --operator "Only One" \
  --reason "test" 2>/dev/null || rc=$?
check "NFR-044 a single-operator restore is refused" "1" "$rc"
rc=0
env "${base_env[@]}" BACKUP_RESTORE_LOG="$log" "$bin/bkl-backup-restore.sh" \
  --manifest "$tmp/repo/m.manifest.json" --target-db bkl_restore_t --operator "Same" \
  --second-operator "Same" --reason "test" 2>/dev/null || rc=$?
check "NFR-044 the same operator twice is refused" "1" "$rc"
check "NFR-044 both refused attempts are in the restore log" "2" \
  "$(grep -c '"status":"refused"' "$log")"
check "NFR-044 the log names the operator" "1" "$(grep -c '"operator":"Only One"' "$log")"
rc=0
env "${base_env[@]}" BACKUP_RESTORE_LOG="$log" "$bin/bkl-pitr-restore.sh" \
  --manifest "$tmp/repo/m.manifest.json" --pgdata "$tmp/pgdata" --operator "A" --second-operator "B" \
  --reason "test" --target-time "now'; archive_command='x" 2>/dev/null || rc=$?
check "NFR-044 a PITR target time that is not a timestamp is refused and logged" "1:1" \
  "$rc:$(grep -c '"kind":"pitr_prepare".*"status":"refused"' "$log")"
check "the refused PITR request created no data directory" "no" \
  "$([[ -e "$tmp/pgdata" ]] && echo yes || echo no)"

echo "job status tests: $pass passed, $fail failed"
((fail == 0))
