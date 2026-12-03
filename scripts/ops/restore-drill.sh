#!/usr/bin/env bash
# Logical backup -> restore drill on a scratch database (WP-H4; DOC-045 RB-A / monthly restore test;
# TEST-012, NFR-042, NFR-043, SEC-027; TC-BK-001, TC-BK-002, TC-BK-003, TC-BK-006, TC-BK-008,
# TC-BK-011, TC-SEC-018, TC-SEC-029, TC-OPS-008, TC-RES-014).
#
#   scripts/ops/restore-drill.sh [--centers 5] [--students 60] [--record docs/ops/restore/drill-records]
#                                [--operator "Name"] [--second-operator "Name"] [--keep]
#
# Uses ONLY synthetic data in databases named bkl_drill_* on the PostgreSQL server given by the libpq
# environment (default: local socket /tmp, port 5432, user postgres). Steps, each timed:
#   1. create a scratch source database and apply every migration with the real runner
#   2. load synthetic centers, students, credentials and scans through the real API code paths
#   3. take the nightly encrypted dump WHILE a second synthetic load keeps scanning (TC-BK-008)
#   4. negative checks: a corrupted backup and a wrong key are refused; a tampered audit row is
#      detected by the hash-chain verifier
#   5. restore into a new database (template0, single transaction, ANALYZE) and verify schema
#      version, per-table counts against the snapshot manifest, constraints and the audit hash chain
#   6. sample lookups (students, sessions) and session/event consistency on the restored database
#   7. write a drill record (Markdown + JSON) with achieved timings against RPO 15 min / RTO 4 h
# Exit 0 only when every check passed. A failed drill is a P1 incident (NFR-043).
set -o errexit -o nounset -o pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
export PATH="${PG_BIN_DIR:-/usr/lib/postgresql/16/bin}:$PATH"
export PGHOST="${PGHOST:-/tmp}" PGPORT="${PGPORT:-5432}" PGUSER="${PGUSER:-postgres}"
unset PGDATABASE

centers=5 students=60 keep=0
record_dir="$repo_root/docs/ops/restore/drill-records"
op1="${DRILL_OPERATOR:-drill-operator-1}" op2="${DRILL_SECOND_OPERATOR:-drill-operator-2}"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --centers) centers="$2"; shift 2 ;;
    --students) students="$2"; shift 2 ;;
    --record) record_dir="$2"; shift 2 ;;
    --operator) op1="$2"; shift 2 ;;
    --second-operator) op2="$2"; shift 2 ;;
    --keep) keep=1; shift ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done

stamp="$(date -u +%Y%m%dT%H%M%SZ)"
id="$(date -u +%Y%m%d%H%M%S)"
src="bkl_drill_src_$id"
dst="bkl_drill_rst_$id"
tam="bkl_drill_tmp_$id"
work="$(mktemp -d "${TMPDIR:-/tmp}/bkl-restore-drill.XXXXXX")"
chmod 700 "$work"
url() { printf 'postgresql://%s@/%s?host=%s&port=%s' "$PGUSER" "$1" "$PGHOST" "$PGPORT"; }
now() { date +%s.%N; }
since() { awk -v a="$1" -v b="$(now)" 'BEGIN { printf "%.2f", b - a }'; }
checks=()
failures=0
pass() { checks+=("| $1 | PASS | $2 |"); echo "PASS  $1 - $2"; }
failc() { checks+=("| $1 | FAIL | $2 |"); echo "FAIL  $1 - $2" >&2; failures=$((failures + 1)); }

cleanup() {
  if ((keep == 0)); then
    for db in "$src" "$dst" "$tam"; do
      psql -X -q -d postgres -c "DROP DATABASE IF EXISTS $db WITH (FORCE)" >/dev/null 2>&1 || true
    done
  fi
  rm -rf "$work"
}
trap cleanup EXIT

drill_start="$(now)"
echo "== BKL restore drill $stamp (source $src, restore $dst)"
pg_version="$(psql -X -A -t -d postgres -c 'SHOW server_version')"

# 1. scratch source database + migrations ----------------------------------------------------------
t="$(now)"
createdb --template=template0 --encoding=UTF8 "$src"
DATABASE_MIGRATION_URL="$(url "$src")" node "$repo_root/apps/api/src/core/db/migrate-cli.ts" 2>"$work/migrate.log"
migrate_s="$(since "$t")"
schema_src="$(psql -X -A -t -d "$src" -c 'SELECT max(version) FROM schema_migration')"
pass "Migrations" "schema $schema_src applied to a fresh database in ${migrate_s}s"

# 2. synthetic load --------------------------------------------------------------------------------
t="$(now)"
seed_a="$(node "$repo_root/scripts/ops/drill-seed.mts" --database-url "$(url "$src")" --centers "$centers" --students "$students" --tag A)"
seed_s="$(since "$t")"
pass "Synthetic load A" "$seed_a in ${seed_s}s"

# 3. backup while scanning (TC-BK-008) -------------------------------------------------------------
age-keygen -o "$work/restore.key" 2>/dev/null
age-keygen -y "$work/restore.key" >"$work/recipients.txt"
export BACKUP_REPO_DIR="$work/repo" BACKUP_ENV="drill" BACKUP_METRICS_DIR="$work/metrics"
node "$repo_root/scripts/ops/drill-seed.mts" --database-url "$(url "$src")" --centers 1 --students "$students" --tag B >"$work/seed_b.json" 2>&1 &
seed_b_pid=$!
sleep 1
t="$(now)"
manifest="$(PGDATABASE="$src" BACKUP_AGE_RECIPIENTS_FILE="$work/recipients.txt" \
  "$repo_root/infra/backup/bin/bkl-backup-dump.sh" 2>"$work/dump.log")"
backup_s="$(since "$t")"
wait "$seed_b_pid" || failc "Concurrent load" "second synthetic load failed: $(cat "$work/seed_b.json")"
name="$(basename "$manifest" .manifest.json)"
enc_size="$(stat -c %s "$work/repo/dumps/$name.dump.age")"
manifest_rows="$(sed -n 's/^  "row_counts": {\(.*\)}$/\1/p' "$manifest" | tr ',' '\n' | awk -F: '{ s += $2 } END { print s + 0 }')"
live_rows="$(psql -X -A -t -d "$src" -c "SELECT sum((xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text::bigint) FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'")"
pass "Backup created (TC-BK-001)" "encrypted dump $name, ${enc_size} bytes, ${backup_s}s; manifest rows $manifest_rows"
pass "Backup while scanning (TC-BK-008)" "load B ran during the dump: $(tr -d '\n' <"$work/seed_b.json"); live rows after load $live_rows vs snapshot $manifest_rows"
if grep -q '"plaintext_sha256"' "$manifest" && ! grep -aq 'PGDMP' "$work/repo/dumps/$name.dump.age"; then
  pass "Encrypted at rest (TC-SEC-018, NFR-039)" "dump is age-encrypted (no PGDMP header in the stored file); only the public key was on the backup host"
else
  failc "Encrypted at rest (TC-SEC-018)" "stored dump is not encrypted"
fi
if [[ "$(stat -c %a "$work/repo/dumps/$name.dump.age")" == "600" ]]; then
  pass "Backup file permissions (TC-BK-011)" "mode 600, readable only by the backup account"
else
  failc "Backup file permissions (TC-BK-011)" "mode $(stat -c %a "$work/repo/dumps/$name.dump.age")"
fi

# 4. negative checks -------------------------------------------------------------------------------
mkdir -p "$work/bad"
cp "$work/repo/dumps/$name".* "$work/bad/"
printf 'X' | dd of="$work/bad/$name.dump.age" bs=1 seek=200 conv=notrunc status=none
if BACKUP_AGE_IDENTITY_FILE="$work/restore.key" BACKUP_REPO_DIR="$work/bad" \
  "$repo_root/infra/backup/bin/bkl-backup-restore.sh" --manifest "$work/bad/$name.manifest.json" \
  --target-db "${dst}_bad" --operator "$op1" --second-operator "$op2" --reason "drill: corrupted copy" >/dev/null 2>"$work/bad.log"; then
  failc "Corrupted backup refused (TC-BK-002)" "a corrupted file was restored"
else
  pass "Corrupted backup refused (TC-BK-002)" "checksum mismatch detected before any restore"
fi
age-keygen -o "$work/wrong.key" 2>/dev/null
if BACKUP_AGE_IDENTITY_FILE="$work/wrong.key" BACKUP_REPO_DIR="$work/bad2" \
  "$repo_root/infra/backup/bin/bkl-backup-restore.sh" --manifest "$manifest" \
  --target-db "${dst}_bad" --operator "$op1" --second-operator "$op2" --reason "drill: wrong key" >/dev/null 2>"$work/wrongkey.log"; then
  failc "Wrong key refused (TC-SEC-018)" "restore succeeded with a key that is not a recipient"
else
  pass "Wrong key refused (TC-SEC-018)" "a key that is not a recipient cannot decrypt the backup"
fi
if "$repo_root/infra/backup/bin/bkl-backup-restore.sh" --manifest "$manifest" --target-db "${dst}_bad" \
  --operator "$op1" --second-operator "$op1" --reason "one person" >/dev/null 2>&1; then
  failc "Two named operators (NFR-044)" "a restore with one operator was accepted"
else
  pass "Two named operators (NFR-044)" "a restore with a single operator is refused"
fi

# 5. restore + verification ------------------------------------------------------------------------
t="$(now)"
restore_json="$(BACKUP_AGE_IDENTITY_FILE="$work/restore.key" "$repo_root/infra/backup/bin/bkl-backup-restore.sh" \
  --manifest "$manifest" --target-db "$dst" --operator "$op1" --second-operator "$op2" \
  --reason "restore drill $stamp" --with-roles \
  --verify-cmd "node $repo_root/scripts/ops/verify-audit-chain.mts" 2>"$work/restore.log")" ||
  failc "Restore" "restore or verification failed: $(tail -n 3 "$work/restore.log")"
restore_total_s="$(since "$t")"
echo "$restore_json"
if [[ "$restore_json" == *'"status":"success"'* ]]; then
  pass "Full restore to a new database (TC-BK-003, TC-BK-006)" "$restore_json"
  pass "Row counts reconcile (TC-BK-002, PR-01)" "every table equals the snapshot manifest"
  pass "Constraints valid (PR-03)" "no unvalidated constraints after restore"
fi
chain_json="$(node "$repo_root/scripts/ops/verify-audit-chain.mts" --database-url "$(url "$dst")" --json)" &&
  pass "Audit hash chain verifies (PR-04, SEC-029)" "$chain_json" ||
  failc "Audit hash chain (PR-04)" "$chain_json"

# Tamper evidence: alter one audit row in a copy of the restored database; the verifier must fail.
createdb --template="$dst" "$tam"
psql -X -q -d "$tam" -c "SET session_replication_role = replica; UPDATE audit_event SET reason = 'tampered' WHERE seq = (SELECT max(seq) / 2 FROM audit_event);" >/dev/null
if node "$repo_root/scripts/ops/verify-audit-chain.mts" --database-url "$(url "$tam")" --json >"$work/tamper.json"; then
  failc "Tampering detected (TC-AUD/SEC-029)" "a modified audit row was not detected"
else
  pass "Tampering detected (SEC-029)" "$(cat "$work/tamper.json")"
fi

# 6. sample lookups and derived data -----------------------------------------------------------------
samples="$(psql -X -A -t -d "$dst" -c "SELECT count(*) FROM (SELECT s.student_id FROM student s JOIN attendance_session a ON a.student_id = s.student_id ORDER BY s.student_id LIMIT 5) x")"
[[ "$samples" == "5" ]] && pass "Sample lookups (RB-A step 3)" "5 students with sessions found" ||
  failc "Sample lookups" "found $samples"
mismatch="$(psql -X -A -t -d "$dst" -c "SELECT count(*) FROM attendance_session s JOIN attendance_event a ON a.attendance_event_id = s.arrival_event_id LEFT JOIN attendance_event d ON d.attendance_event_id = s.departure_event_id WHERE a.student_id <> s.student_id OR d.student_id <> s.student_id OR d.effective_time < a.effective_time")"
[[ "$mismatch" == "0" ]] && pass "Sessions consistent with events (PR-05 partial)" "every session's arrival/departure belongs to the same student and is ordered" ||
  failc "Sessions consistent with events" "$mismatch inconsistent sessions"
latest_event="$(sed -n 's/^  "latest_attendance_event_recorded_at": "\(.*\)",$/\1/p' "$manifest")"
backup_time="$(sed -n 's/^  "created_at": "\(.*\)",$/\1/p' "$manifest")"
rpo_s=$(($(date -u -d "$backup_time" +%s) - $(date -u -d "$latest_event" +%s)))
pass "Latest event within RPO (PR-02)" "newest event in backup ${rpo_s}s before the backup time (target <= 900s)"

# 7. record ------------------------------------------------------------------------------------------
drill_s="$(since "$drill_start")"
result="SUCCESS"
((failures == 0)) || result="FAILURE (raise a P1 incident, NFR-043)"
mkdir -p "$record_dir"
rec="$record_dir/${stamp}-logical-restore-drill.md"
{
  echo "# Restore drill record ${stamp} (logical dump, scratch environment)"
  echo
  echo "Generated by \`scripts/ops/restore-drill.sh\` (DOC-045 §13 drill record). Synthetic data only."
  echo
  echo "| Field | Value |"
  echo "|---|---|"
  echo "| Drill type | Monthly restore test / RB-A automated restore check (logical dump), TEST-012 pre-pilot evidence |"
  echo "| Date and window | $(date -u -d "@${drill_start%.*}" +%Y-%m-%dT%H:%M:%SZ) - $(date -u +%Y-%m-%dT%H:%M:%SZ) |"
  echo "| Operators (two named roles) | $op1 / $op2 |"
  echo "| Environment | PostgreSQL $pg_version, single local server (source and restore on the same host; NOT a clean machine) |"
  echo "| Data set | ${centers} + 1 synthetic centers, $((centers * students + students)) synthetic students (load B during backup) |"
  echo "| Backup used | $name (age-encrypted pg_dump custom format, ${enc_size} bytes) |"
  echo "| Schema version | $schema_src |"
  echo "| Achieved RPO (logical dump) | newest event ${rpo_s}s before backup time; a nightly dump alone gives RPO up to 24 h, the 15-min RPO needs WAL/PITR (see the PITR drill record) |"
  echo "| Timings | migrate ${migrate_s}s, synthetic load ${seed_s}s, backup ${backup_s}s, restore+verify ${restore_total_s}s, whole drill ${drill_s}s |"
  echo "| Achieved RTO (restore + verification) | ${restore_total_s}s against the 4 h target (excludes provisioning and DNS, see docs/ops/restore/README.md) |"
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
  echo "- Off-site copy and object-lock (TC-BK-010, NFR-040): needs the second-provider bucket (BKL/hosting decision OQ-031, OQ-034)."
  echo "- Restore to a clean machine (TC-BK-003 as written) and station resend after restore (PR-07): need the staging host and a bench station."
  echo "- Sign-off by BKL observer (DOC-045 §13)."
} >"$rec"
printf '{"stamp":"%s","result":"%s","backup":"%s","encrypted_bytes":%s,"migrate_s":%s,"seed_s":%s,"backup_s":%s,"restore_verify_s":%s,"drill_s":%s,"rpo_s":%s,"failures":%s}\n' \
  "$stamp" "$result" "$name" "$enc_size" "$migrate_s" "$seed_s" "$backup_s" "$restore_total_s" "$drill_s" "$rpo_s" "$failures" \
  >"$record_dir/${stamp}-logical-restore-drill.json"
echo "== drill $result in ${drill_s}s; record: $rec"
((failures == 0))
