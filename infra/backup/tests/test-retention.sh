#!/usr/bin/env bash
# Tests for bkl-backup-retention.sh (NFR-041 35 daily / 12 weekly / 12 monthly; TC-BK-011).
# Run: infra/backup/tests/test-retention.sh   (exit 0 = all passed)
set -o errexit -o nounset -o pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
script="$here/../bin/bkl-backup-retention.sh"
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

# 400 consecutive nightly backups at 02:30 UTC ending 2026-12-03, plus a second same-day run.
names="$(for i in $(seq 0 399); do
  echo "bkl-production-$(date -u -d "2026-12-03 02:30:00 UTC - $i day" +%Y%m%dT%H%M%SZ)"
done)
bkl-production-20261203T091500Z"
plan="$(printf '%s\n' "$names" | "$script" --plan)"

check "NFR-041 newest backup is kept" "KEEP bkl-production-20261203T091500Z newest daily weekly monthly" \
  "$(echo "$plan" | head -n1)"
check "NFR-041 an older same-day backup is deleted" "DELETE bkl-production-20261203T023000Z" \
  "$(echo "$plan" | grep 20261203T023000Z)"
daily_count="$(echo "$plan" | grep -c ' daily')"
check "NFR-041 exactly 35 daily backups are kept" "35" "$daily_count"
weekly_count="$(echo "$plan" | grep -c ' weekly')"
check "NFR-041 exactly 12 weekly backups are kept" "12" "$weekly_count"
monthly_count="$(echo "$plan" | grep -c ' monthly')"
check "NFR-041 exactly 12 monthly backups are kept" "12" "$monthly_count"
total_keep="$(echo "$plan" | grep -c '^KEEP')"
# Daily keeps 2026-10-30..12-03; 6 of the 12 week-newest and 3 of the 12 month-newest backups fall
# inside that range, so the union is 35 + 6 + 9 = 50.
check "NFR-041 union of daily, weekly and monthly sets" "50" "$total_keep"
check "NFR-041 a 13-month-old backup is deleted" "DELETE bkl-production-20251101T023000Z" \
  "$(echo "$plan" | grep 20251101T023000Z)"
check "NFR-041 the newest backup of the 12th month back is kept" \
  "KEEP bkl-production-20260131T023000Z monthly" "$(echo "$plan" | grep 20260131T023000Z)"

custom="$(printf '%s\n' "$names" | BACKUP_RETENTION_DAILY=7 BACKUP_RETENTION_WEEKLY=4 BACKUP_RETENTION_MONTHLY=3 "$script" --plan | grep -c '^KEEP')"
# 7 daily (11-27..12-03) + weeks of 11-22 and 11-15 + month-end 10-31 = 10.
check "NFR-041 retention counts are configurable (7/4/3)" "10" "$custom"

check "invalid names are ignored" "" "$(printf 'not-a-backup\n' | "$script" --plan)"

# Repository mode: deletes every file of a pruned set, keeps incomplete sets (no manifest).
repo="$(mktemp -d)"
trap 'rm -rf "$repo"' EXIT
mkdir -p "$repo/dumps"
for n in bkl-local-20261201T023000Z bkl-local-20261202T023000Z bkl-local-20261203T023000Z; do
  for ext in dump.age roles.sql.age sha256 manifest.json; do : >"$repo/dumps/$n.$ext"; done
done
: >"$repo/dumps/bkl-local-20261130T023000Z.dump.age" # incomplete set
BACKUP_REPO_DIR="$repo" "$script" --daily 2 --weekly 0 --monthly 0 2>/dev/null
check "repository mode deletes all files of the pruned set" "0" \
  "$(find "$repo/dumps" -name 'bkl-local-20261201T023000Z*' | wc -l | tr -d ' ')"
check "repository mode keeps the two newest sets" "8" \
  "$(find "$repo/dumps" -name 'bkl-local-2026120[23]*' | wc -l | tr -d ' ')"
check "repository mode never touches an incomplete set" "1" \
  "$(find "$repo/dumps" -name 'bkl-local-20261130T023000Z*' | wc -l | tr -d ' ')"
BACKUP_REPO_DIR="$repo" "$script" --dry-run --daily 1 --weekly 0 --monthly 0 2>/dev/null
check "dry run deletes nothing" "8" \
  "$(find "$repo/dumps" -name 'bkl-local-2026120[23]*' | wc -l | tr -d ' ')"

# Archived WAL pruning (OPS-008: the WAL archive must not grow without bound; only WAL older than the
# oldest kept base backup is removed, timeline history files never).
wal_files="000000010000000000000010.gz.age
000000010000000000000010.sha256
00000001000000000000000F.gz.age
00000001000000000000000F.sha256
00000002000000000000000E.gz.age
00000001000000000000000E.00000028.backup.gz.age
000000010000000000000011.gz.age
000000010000000100000000.gz.age
00000002.history.gz.age
00000002.history.sha256
not-a-wal-file.gz.age"
wal_plan="$(printf '%s\n' "$wal_files" | "$script" --plan-wal 000000010000000000000010 | LC_ALL=C sort | tr '\n' ' ')"
check "OPS-008 WAL older than the oldest base backup is selected (timeline ignored, history kept)" \
  "00000001000000000000000E.00000028.backup.gz.age 00000001000000000000000F.gz.age 00000001000000000000000F.sha256 00000002000000000000000E.gz.age " \
  "$wal_plan"
check "OPS-008 an invalid start WAL is refused" "1" \
  "$(printf 'x\n' | "$script" --plan-wal 'bad' >/dev/null 2>&1 && echo 0 || echo 1)"

mkdir -p "$repo/base" "$repo/wal"
for pair in "20261122T033000Z 000000010000000000000005" "20261129T033000Z 000000010000000000000010"; do
  read -r ts start <<<"$pair"
  n="bkl-local-base-$ts"
  for ext in tar.gz.age sha256; do : >"$repo/base/$n.$ext"; done
  printf '{\n  "name": "%s",\n  "start_wal_file": "%s",\n  "kind": "base_backup"\n}\n' "$n" "$start" >"$repo/base/$n.manifest.json"
done
for seg in 000000010000000000000004 000000010000000000000005 00000001000000000000000F 000000010000000000000010 000000010000000000000011; do
  : >"$repo/wal/$seg.gz.age"
  : >"$repo/wal/$seg.sha256"
done
: >"$repo/wal/00000002.history.gz.age"
BACKUP_REPO_DIR="$repo" "$script" --kind base --dry-run --daily 2 --weekly 0 --monthly 0 2>/dev/null
check "OPS-008 dry run deletes no WAL" "11" "$(find "$repo/wal" -type f | wc -l | tr -d ' ')"
BACKUP_REPO_DIR="$repo" "$script" --kind base --daily 2 --weekly 0 --monthly 0 2>/dev/null
check "OPS-008 WAL before the oldest kept base backup (two kept) is deleted" \
  "000000010000000000000005.gz.age 000000010000000000000005.sha256 00000001000000000000000F.gz.age 00000001000000000000000F.sha256 000000010000000000000010.gz.age 000000010000000000000010.sha256 000000010000000000000011.gz.age 000000010000000000000011.sha256 00000002.history.gz.age " \
  "$(find "$repo/wal" -type f -printf '%f\n' | LC_ALL=C sort | tr '\n' ' ')"
BACKUP_REPO_DIR="$repo" "$script" --kind base --daily 1 --weekly 0 --monthly 0 2>/dev/null
check "OPS-008 pruning the older base backup also prunes its WAL" \
  "000000010000000000000010.gz.age 000000010000000000000010.sha256 000000010000000000000011.gz.age 000000010000000000000011.sha256 00000002.history.gz.age " \
  "$(find "$repo/wal" -type f -printf '%f\n' | LC_ALL=C sort | tr '\n' ' ')"
check "OPS-008 the pruned base backup set is gone" "0" \
  "$(find "$repo/base" -name 'bkl-local-base-20261122*' | wc -l | tr -d ' ')"

echo "retention tests: $pass passed, $fail failed"
((fail == 0))
