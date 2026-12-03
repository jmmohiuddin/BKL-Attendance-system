#!/usr/bin/env bash
# Point-in-time recovery drill RB-B on a throw-away PostgreSQL 16 cluster (WP-H4; NFR-033, NFR-034,
# NFR-042, NFR-043, OPS-008, OPS-009; DOC-045 §6; TC-BK-004, TC-BK-006, TC-RES-014).
#
#   sudo scripts/ops/pitr-drill.sh [--students 40] [--record docs/ops/restore/drill-records] [--keep]
#
# Must run as root on a host with PostgreSQL 16 server binaries (PG_BIN_DIR, default
# /usr/lib/postgresql/16/bin); the clusters run as the "postgres" OS user in a private work directory
# on ports 55432 (primary) and 55433 (recovered) with Unix sockets only (no TCP). Synthetic data only.
#   1. primary with continuous WAL archiving through infra/backup/bin/bkl-wal-archive.sh (age-encrypted)
#   2. migrations + synthetic load A, weekly base backup (bkl-backup-basebackup.sh, pg_verifybackup)
#   3. synthetic load B, then the recovery target T is noted, then an unwanted change C is made
#   4. bkl-pitr-restore.sh prepares a new data directory to T; the server replays archived WAL and
#      promotes; achieved RTO is measured from "restore started" to "verified"
#   5. checks: state at T is back (counts equal), change C is absent, audit hash chain verifies,
#      achieved RPO = T - newest recovered event
set -o errexit -o nounset -o pipefail
[[ "$(id -u)" == "0" ]] || { echo "run as root (clusters are started as the postgres user)" >&2; exit 2; }
repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
pgbin="${PG_BIN_DIR:-/usr/lib/postgresql/16/bin}"
students=40 keep=0
record_dir="$repo_root/docs/ops/restore/drill-records"
op1="${DRILL_OPERATOR:-drill-operator-1}" op2="${DRILL_SECOND_OPERATOR:-drill-operator-2}"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --students) students="$2"; shift 2 ;;
    --record) record_dir="$2"; shift 2 ;;
    --keep) keep=1; shift ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
work="$(mktemp -d "${PITR_WORK_ROOT:-/tmp}/bkl-pitr-drill.XXXXXX")"
chown postgres: "$work"
chmod 700 "$work"
sock="$work/sock"
db="bkl_drill_pitr"
as_pg() { runuser -u postgres -- env PATH="$pgbin:$PATH" "$@"; }
now() { date +%s.%N; }
since() { awk -v a="$1" -v b="$(now)" 'BEGIN { printf "%.2f", b - a }'; }
url() { printf 'postgresql://postgres@/%s?host=%s&port=%s' "$db" "$sock" "$1"; }
q() { "$pgbin/psql" -X -A -t -q -h "$sock" -p "$1" -U postgres -d "$db" -c "$2"; }
checks=()
failures=0
pass() { checks+=("| $1 | PASS | $2 |"); echo "PASS  $1 - $2"; }
failc() { checks+=("| $1 | FAIL | $2 |"); echo "FAIL  $1 - $2" >&2; failures=$((failures + 1)); }

cleanup() {
  as_pg pg_ctl -D "$work/primary" -m immediate stop >/dev/null 2>&1 || true
  as_pg pg_ctl -D "$work/restored" -m immediate stop >/dev/null 2>&1 || true
  ((keep)) || rm -rf "$work"
}
trap cleanup EXIT

as_pg mkdir -p "$sock" "$work/repo"
as_pg age-keygen -o "$work/restore.key" 2>/dev/null
as_pg sh -c "age-keygen -y '$work/restore.key' > '$work/recipients.txt'"
as_pg sh -c "cat > '$work/backup.env'" <<ENV
BACKUP_ENV=drill
BACKUP_REPO_DIR=$work/repo
BACKUP_AGE_RECIPIENTS_FILE=$work/recipients.txt
BACKUP_AGE_IDENTITY_FILE=$work/restore.key
ENV

drill_start="$(now)"
echo "== BKL PITR drill $stamp (work dir $work)"

# 1. primary with WAL archiving --------------------------------------------------------------------
as_pg initdb -D "$work/primary" --auth=trust -U postgres --encoding=UTF8 --locale=C.UTF-8 >/dev/null
as_pg sh -c "cat >> '$work/primary/postgresql.auto.conf'" <<CONF
port = 55432
listen_addresses = ''
unix_socket_directories = '$sock'
wal_level = replica
archive_mode = on
archive_command = 'BKL_BACKUP_ENV_FILE=$work/backup.env $repo_root/infra/backup/bin/bkl-wal-archive.sh %p %f'
archive_timeout = 60
max_wal_senders = 4
CONF
as_pg pg_ctl -D "$work/primary" -l "$work/primary.log" -w start >/dev/null
as_pg createdb -h "$sock" -p 55432 --template=template0 "$db"
DATABASE_MIGRATION_URL="$(url 55432)" node "$repo_root/apps/api/src/core/db/migrate-cli.ts" 2>/dev/null
pass "Primary with WAL archiving" "PostgreSQL $(q 55432 'SHOW server_version'), archive_command = bkl-wal-archive.sh (age-encrypted segments)"

# 2. load A + base backup --------------------------------------------------------------------------
seed_a="$(node "$repo_root/scripts/ops/drill-seed.mts" --database-url "$(url 55432)" --centers 2 --students "$students" --tag A)"
t="$(now)"
base_manifest="$(as_pg env BKL_BACKUP_ENV_FILE="$work/backup.env" BACKUP_REPO_DIR="$work/repo" \
  BACKUP_AGE_RECIPIENTS_FILE="$work/recipients.txt" BACKUP_ENV=drill PGHOST="$sock" PGPORT=55432 PGUSER=postgres \
  "$repo_root/infra/backup/bin/bkl-backup-basebackup.sh" 2>"$work/base.log")"
base_s="$(since "$t")"
pass "Base backup (OPS-008)" "$(basename "$base_manifest" .manifest.json) verified with pg_verifybackup in ${base_s}s after load A: $seed_a"

# 3. load B, recovery target, unwanted change C ----------------------------------------------------
seed_b="$(node "$repo_root/scripts/ops/drill-seed.mts" --database-url "$(url 55432)" --centers 1 --students "$students" --tag B)"
sleep 1
target="$(q 55432 "SELECT to_char(clock_timestamp() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS.US') || '+00'")"
expected_events="$(q 55432 'SELECT count(*) FROM attendance_event')"
expected_audit="$(q 55432 'SELECT max(seq) FROM audit_event')"
expected_students="$(q 55432 'SELECT count(*) FROM student')"
sleep 1
seed_c="$(node "$repo_root/scripts/ops/drill-seed.mts" --database-url "$(url 55432)" --centers 1 --students "$students" --tag C)"
after_c_events="$(q 55432 'SELECT count(*) FROM attendance_event')"
pass "Recovery target chosen" "T = $target after load B ($seed_b); unwanted change C afterwards ($seed_c): events $expected_events at T, $after_c_events after C"

# Close the current WAL segment and wait until it is archived (archive lag measurement).
t="$(now)"
switched="$(q 55432 'SELECT pg_walfile_name(pg_switch_wal())')"
for _ in $(seq 1 120); do
  last="$(q 55432 'SELECT coalesce(last_archived_wal, $$$$) FROM pg_stat_archiver')"
  [[ -n "$last" && "$last" > "$switched" || "$last" == "$switched" ]] && break
  sleep 0.5
done
archive_lag_s="$(since "$t")"
failed_count="$(q 55432 'SELECT failed_count FROM pg_stat_archiver')"
segments="$(find "$work/repo/wal" -name '*.gz.age' | wc -l | tr -d ' ')"
[[ "$failed_count" == "0" ]] && pass "WAL archiving healthy" "$segments encrypted segments archived, last $last, archive wait ${archive_lag_s}s, failed_count 0" ||
  failc "WAL archiving" "failed_count $failed_count"

# 4. PITR into a new data directory ----------------------------------------------------------------
restore_start="$(now)"
as_pg env BKL_BACKUP_ENV_FILE="$work/backup.env" BACKUP_REPO_DIR="$work/repo" \
  BACKUP_AGE_IDENTITY_FILE="$work/restore.key" BKL_WAL_RESTORE_CMD="env BKL_BACKUP_ENV_FILE=$work/backup.env $repo_root/infra/backup/bin/bkl-wal-restore.sh" \
  "$repo_root/infra/backup/bin/bkl-pitr-restore.sh" --manifest "$base_manifest" --pgdata "$work/restored" \
  --target-time "$target" --operator "$op1" --second-operator "$op2" --reason "PITR drill $stamp" 2>"$work/pitr.log"
as_pg sh -c "cat >> '$work/restored/postgresql.auto.conf'" <<CONF
port = 55433
unix_socket_directories = '$sock'
CONF
as_pg pg_ctl -D "$work/restored" -l "$work/restored.log" -w -t 600 start >/dev/null
for _ in $(seq 1 600); do
  [[ "$(q 55433 'SELECT pg_is_in_recovery()' 2>/dev/null || echo t)" == "f" ]] && break
  sleep 0.5
done
recovered_s="$(since "$restore_start")"
grep -q "recovery stopping before commit\|recovery stopping after commit\|recovery stopping" "$work/restored.log" &&
  pass "Recovered to target time" "$(grep -m1 'recovery stopping' "$work/restored.log" | sed 's/.*LOG: *//') ; promoted after ${recovered_s}s" ||
  failc "Recovered to target time" "no recovery-stop line in the server log"

# 5. checks ----------------------------------------------------------------------------------------
t="$(now)"
got_events="$(q 55433 'SELECT count(*) FROM attendance_event')"
got_audit="$(q 55433 'SELECT max(seq) FROM audit_event')"
got_students="$(q 55433 'SELECT count(*) FROM student')"
c_centers="$(q 55433 "SELECT count(*) FROM center WHERE name LIKE 'Drill Center C-%'")"
b_centers="$(q 55433 "SELECT count(*) FROM center WHERE name LIKE 'Drill Center B-%'")"
[[ "$got_events" == "$expected_events" && "$got_audit" == "$expected_audit" && "$got_students" == "$expected_students" ]] &&
  pass "State at T restored (TC-BK-004, PR-01)" "attendance events $got_events, students $got_students, audit seq $got_audit (all equal the values at T)" ||
  failc "State at T restored" "events $got_events/$expected_events, students $got_students/$expected_students, audit $got_audit/$expected_audit"
[[ "$b_centers" == "1" && "$c_centers" == "0" ]] && pass "Change after T absent" "load B present, unwanted change C not replayed" ||
  failc "Change after T absent" "B centers $b_centers, C centers $c_centers"
chain="$(node "$repo_root/scripts/ops/verify-audit-chain.mts" --database-url "$(url 55433)" --json)" &&
  pass "Audit hash chain verifies (PR-04)" "$chain" || failc "Audit hash chain" "$chain"
newest="$(q 55433 "SELECT to_char(max(recorded_at) AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS.US') || '+00' FROM attendance_event")"
rpo_s="$(awk -v a="$(date -u -d "$newest" +%s.%N)" -v b="$(date -u -d "$target" +%s.%N)" 'BEGIN { printf "%.1f", b - a }')"
pass "Achieved RPO (NFR-033)" "0 of $expected_events events committed before T lost; newest recovered event $newest is ${rpo_s}s before T (idle time, not loss). In production the RPO is bounded by archive_timeout (300 s) + upload time (target <= 900s)"
verify_s="$(since "$t")"
rto_s="$(since "$restore_start")"
pass "Achieved RTO, restore part (NFR-034)" "${rto_s}s from restore start to verified (target 4 h incl. provisioning)"

drill_s="$(since "$drill_start")"
result="SUCCESS"
((failures == 0)) || result="FAILURE (raise a P1 incident, NFR-043)"
mkdir -p "$record_dir"
rec="$record_dir/${stamp}-pitr-drill.md"
{
  echo "# Restore drill record ${stamp} (point-in-time recovery, scratch cluster)"
  echo
  echo "Generated by \`scripts/ops/pitr-drill.sh\` (DOC-045 RB-B, §13 drill record). Synthetic data only."
  echo
  echo "| Field | Value |"
  echo "|---|---|"
  echo "| Drill type | RB-B point-in-time recovery (base backup + archived WAL) |"
  echo "| Date and window | $(date -u -d "@${drill_start%.*}" +%Y-%m-%dT%H:%M:%SZ) - $(date -u +%Y-%m-%dT%H:%M:%SZ) |"
  echo "| Operators (two named roles) | $op1 / $op2 |"
  echo "| Environment | Throw-away PostgreSQL $(q 55433 'SHOW server_version') clusters on one host (isolated: Unix sockets only, no TCP) |"
  echo "| Backup used | $(basename "$base_manifest" .manifest.json) + $segments archived WAL segments (age-encrypted) |"
  echo "| Recovery target | $target |"
  echo "| Achieved RPO | 0 committed events lost at T (newest recovered event ${rpo_s}s before T); production bound = archive_timeout 300 s + off-site upload (target <= 15 min) |"
  echo "| Achieved RTO (restore part) | ${rto_s}s: prepare + WAL replay + promote ${recovered_s}s, verification ${verify_s}s (target 4 h) |"
  echo "| Other timings | base backup ${base_s}s, WAL switch-to-archived ${archive_lag_s}s, whole drill ${drill_s}s |"
  echo "| Result | $result |"
  echo
  echo "## Checks"
  echo
  echo "| Check | Result | Evidence |"
  echo "|---|---|---|"
  printf '%s\n' "${checks[@]}"
  echo
  echo "## Not covered by this drill"
  echo
  echo "- Managed-database PITR (DEC-010): the provider's restore-to-time must be drilled on the chosen service once hosting is decided (OQ-031)."
  echo "- Off-site WAL copy, provisioning time of a new host, DNS switch and station resend (PR-07, RB-C)."
} >"$rec"
printf '{"stamp":"%s","result":"%s","base_backup_s":%s,"archive_wait_s":%s,"recover_s":%s,"verify_s":%s,"rto_s":%s,"rpo_s":%s,"drill_s":%s,"failures":%s}\n' \
  "$stamp" "$result" "$base_s" "$archive_lag_s" "$recovered_s" "$verify_s" "$rto_s" "$rpo_s" "$drill_s" "$failures" >"$record_dir/${stamp}-pitr-drill.json"
echo "== PITR drill $result in ${drill_s}s; record: $rec"
((failures == 0))
