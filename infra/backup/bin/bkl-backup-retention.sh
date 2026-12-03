#!/usr/bin/env bash
# Grandfather-father-son retention for the LOCAL backup repository (NFR-041, OPS-008; DOC-023 §6).
#
#   bkl-backup-retention.sh [--dry-run] [--kind dumps|base] [--daily 35] [--weekly 12] [--monthly 12]
#   bkl-backup-retention.sh --plan < names.txt      # pure planner: prints KEEP/DELETE per name
#   bkl-backup-retention.sh --plan-wal <start WAL> < files.txt   # pure planner for archived WAL
#
# Keeps the newest backup of each of the most recent N days, ISO weeks and months (defaults 35/12/12,
# proposal awaiting BKL, OQ-016 / OQ-033 - set BACKUP_RETENTION_DAILY/WEEKLY/MONTHLY). Everything else
# is deleted so approved erasures reach backups on schedule. The newest backup is always kept.
#
# With --kind base, archived WAL ($BACKUP_REPO_DIR/wal) older than the START WAL of the oldest base
# backup still kept is deleted too (the same rule as pg_archivecleanup; timeline history files are
# always kept). Without this the WAL archive grows until the backup disk is full. The PITR window is
# therefore "since the oldest kept base backup" (OPS-008 asks for at least 7 days: keep >= 2 weekly).
#
# The OFF-SITE bucket is NOT pruned by this script: production credentials there are write-only
# (SEC-026). Configure the same 35/12/12 policy as bucket lifecycle rules on the daily/, weekly/ and
# monthly/ prefixes and object lock for the isolated copy (see docs/ops/backup/README.md).
set -o errexit -o nounset -o pipefail
BKL_SCRIPT_NAME="bkl-backup-retention"
# shellcheck source=../lib/common.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/../lib" && pwd)/common.sh"

daily="${BACKUP_RETENTION_DAILY:-35}"
weekly="${BACKUP_RETENTION_WEEKLY:-12}"
monthly="${BACKUP_RETENTION_MONTHLY:-12}"
kind="dumps"
dry_run=0
plan_only=0
plan_wal=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --dry-run) dry_run=1; shift ;;
    --plan) plan_only=1; shift ;;
    --plan-wal) plan_wal="$2"; shift 2 ;;
    --kind) kind="$2"; shift 2 ;;
    --daily) daily="$2"; shift 2 ;;
    --weekly) weekly="$2"; shift 2 ;;
    --monthly) monthly="$2"; shift 2 ;;
    *) bkl_die "unknown argument: $1" ;;
  esac
done
for n in "$daily" "$weekly" "$monthly"; do
  [[ "$n" =~ ^[0-9]+$ ]] || bkl_die "retention counts must be whole numbers"
done
((daily >= 1)) || bkl_die "at least one daily backup must be kept"

# plan: reads backup names (bkl-<env>-YYYYMMDDTHHMMSSZ) on stdin, prints "KEEP <name> <reasons>" or
# "DELETE <name>", newest first.
plan() {
  local name ts day week month
  declare -A seen_day=() seen_week=() seen_month=()
  local n_day=0 n_week=0 n_month=0 first=1
  while read -r name; do
    [[ "$name" =~ -([0-9]{8})T([0-9]{6})Z$ ]] || continue
    ts="${BASH_REMATCH[1]}"
    day="$ts"
    week="$(date -u -d "${ts:0:4}-${ts:4:2}-${ts:6:2}" +%G-W%V)"
    month="${ts:0:6}"
    local reasons=()
    if ((first)); then
      reasons+=(newest)
      first=0
    fi
    if [[ -z "${seen_day[$day]:-}" ]]; then
      seen_day[$day]=1
      if ((n_day < daily)); then reasons+=(daily); fi
      n_day=$((n_day + 1))
    fi
    if [[ -z "${seen_week[$week]:-}" ]]; then
      seen_week[$week]=1
      if ((n_week < weekly)); then reasons+=(weekly); fi
      n_week=$((n_week + 1))
    fi
    if [[ -z "${seen_month[$month]:-}" ]]; then
      seen_month[$month]=1
      if ((n_month < monthly)); then reasons+=(monthly); fi
      n_month=$((n_month + 1))
    fi
    if ((${#reasons[@]})); then
      echo "KEEP $name ${reasons[*]}"
    else
      echo "DELETE $name"
    fi
  done < <(sort -r -u)
}

# wal_plan <start WAL of the oldest kept base backup>: reads archived WAL file names on stdin and
# prints the ones that are no longer needed by any kept base backup. Compares log/segment numbers
# (characters 9-24) and ignores the timeline, like pg_archivecleanup; never selects .history files
# or names it does not recognise.
wal_plan() {
  local cutoff="$1" f seg
  [[ "$cutoff" =~ ^[0-9A-F]{24}$ ]] || bkl_die "start WAL must be a 24-character WAL file name: $cutoff"
  while read -r f; do
    [[ "$f" =~ ^([0-9A-F]{24})(\.partial|\.[0-9A-F]{8}\.backup)?\.(gz\.age|sha256)$ ]] || continue
    seg="${BASH_REMATCH[1]}"
    [[ "${seg:8:16}" < "${cutoff:8:16}" ]] && echo "$f"
  done
  return 0
}

if ((plan_only)); then
  plan
  exit 0
fi
if [[ -n "$plan_wal" ]]; then
  wal_plan "$plan_wal"
  exit 0
fi
[[ "$kind" == "dumps" || "$kind" == "base" ]] || bkl_die "--kind must be dumps or base"

dir="$BACKUP_REPO_DIR/$kind"
[[ -d "$dir" ]] || bkl_die "backup directory not found: $dir"
bkl_lock "retention-$kind"
# Only complete sets (a manifest exists) take part; incomplete sets are left for inspection.
mapfile -t plan_lines < <(find "$dir" -maxdepth 1 -name '*.manifest.json' -printf '%f\n' |
  sed 's/\.manifest\.json$//' | plan)
kept=0
deleted=0
for line in "${plan_lines[@]}"; do
  read -r action name _ <<<"$line"
  if [[ "$action" == "KEEP" ]]; then
    kept=$((kept + 1))
    continue
  fi
  deleted=$((deleted + 1))
  if ((dry_run)); then
    bkl_info "would delete $name"
  else
    # Manifest first, so an interrupted run never leaves a manifest pointing at missing files.
    rm -f -- "$dir/$name.manifest.json"
    rm -f -- "$dir/$name".*
    bkl_info "deleted $name"
  fi
done
bkl_info "retention ($daily daily / $weekly weekly / $monthly monthly) on $kind: kept $kept, $( ((dry_run)) && echo 'would delete' || echo deleted) $deleted"

# Archived WAL older than the oldest kept base backup is no longer restorable to anything.
if [[ "$kind" == "base" && -d "$BACKUP_REPO_DIR/wal" ]]; then
  oldest="$(find "$dir" -maxdepth 1 -name '*.manifest.json' -printf '%f\n' | LC_ALL=C sort |
    sed -n 's/\.manifest\.json$//p' | head -n1)"
  if [[ -z "$oldest" ]]; then
    bkl_warn "no complete base backup is kept; archived WAL is left untouched"
  else
    start_wal="$(sed -n 's/^  "start_wal_file": "\([0-9A-F]\{24\}\)",$/\1/p' "$dir/$oldest.manifest.json")"
    if [[ -z "$start_wal" ]]; then
      bkl_warn "base backup $oldest has no start_wal_file; archived WAL is left untouched"
    else
      wal_deleted=0
      while read -r f; do
        wal_deleted=$((wal_deleted + 1))
        if ((dry_run)); then bkl_info "would delete WAL $f"; else rm -f -- "$BACKUP_REPO_DIR/wal/$f"; fi
      done < <(find "$BACKUP_REPO_DIR/wal" -maxdepth 1 -type f -printf '%f\n' | LC_ALL=C sort | wal_plan "$start_wal")
      bkl_info "WAL older than $start_wal (oldest kept base backup $oldest): $( ((dry_run)) && echo 'would delete' || echo deleted) $wal_deleted files"
    fi
  fi
fi
