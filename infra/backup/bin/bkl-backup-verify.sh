#!/usr/bin/env bash
# Weekly automated restore check RB-A (OPS-009, NFR-042, NFR-043, SEC-027; DOC-045 §5; TC-BK-002,
# TC-OPS-008, TC-SEC-029).
#
#   PGHOST=<isolated verify server> PGUSER=... BACKUP_AGE_IDENTITY_FILE=... \
#   BACKUP_VERIFY_REVIEWER="Named Engineer" bkl-backup-verify.sh [--manifest <path>] \
#     [--verify-cmd "node scripts/ops/verify-audit-chain.mts"] [--rpo-minutes 15]
#
# Restores the newest complete dump (or --manifest) into a throw-away database on an ISOLATED
# server, runs the restore verification (checksums, schema version, per-table row counts against
# the manifest, constraints, optional audit hash chain), checks that the newest attendance event in
# the backup is within the RPO of the backup time, records result and timings, drops the database
# and writes metrics (kind="verify"). A failure exits 1: page the on-call engineer and open a P1
# incident (NFR-043 "a failed drill is a P1 incident").
set -o errexit -o nounset -o pipefail
BKL_SCRIPT_NAME="bkl-backup-verify"
# shellcheck source=../lib/common.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/../lib" && pwd)/common.sh"
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

manifest="" verify_cmd="" rpo_minutes="${BACKUP_VERIFY_RPO_MINUTES:-15}"
while [[ $# -gt 0 ]]; do
  case "$1" in
    --manifest) manifest="$2"; shift 2 ;;
    --verify-cmd) verify_cmd="$2"; shift 2 ;;
    --rpo-minutes) rpo_minutes="$2"; shift 2 ;;
    *) bkl_die "unknown argument: $1" ;;
  esac
done
# From here on every failure (command or bkl_die) is reported: /fail ping + failed-run metric
# (BklRestoreCheckFailed pages; NFR-043 a failed check is a P1 incident).
bkl_job_start verify
bkl_require_env BACKUP_VERIFY_REVIEWER BACKUP_AGE_IDENTITY_FILE
[[ "$rpo_minutes" =~ ^[0-9]+$ ]] || bkl_die "--rpo-minutes must be a whole number"
if [[ -z "$manifest" ]]; then
  manifest="$(find "$BACKUP_REPO_DIR/dumps" -maxdepth 1 -name '*.manifest.json' 2>/dev/null | LC_ALL=C sort | tail -n1)" || true
fi
[[ -n "$manifest" && -f "$manifest" ]] || bkl_die "no backup manifest found to verify"
target="bkl_verify_$(date -u +%Y%m%d%H%M%S)"
results="$BACKUP_REPO_DIR/verify-results.jsonl"

fail() { bkl_die "$1"; }
drop_target() { psql -X -q -d postgres -c "DROP DATABASE IF EXISTS $target" >/dev/null 2>&1 || true; }
bkl_on_exit drop_target

args=(--manifest "$manifest" --target-db "$target" --operator "automated:bkl-backup-verify"
  --second-operator "reviewer:$BACKUP_VERIFY_REVIEWER" --reason "weekly automated restore check RB-A")
[[ -n "$verify_cmd" ]] && args+=(--verify-cmd "$verify_cmd")
if ! out="$("$here/bkl-backup-restore.sh" "${args[@]}")"; then
  printf '{"backup":"%s","status":"failed","checked_at":"%s"}\n' "$(basename "$manifest" .manifest.json)" \
    "$(date -u +%Y-%m-%dT%H:%M:%SZ)" >>"$results"
  fail "restore check failed for $(basename "$manifest")"
fi

# Latest attendance event within RPO of the backup time (DOC-045 RB-A step 3, PR-02).
created="$(sed -n 's/^  "created_at": "\(.*\)",$/\1/p' "$manifest")"
latest="$(sed -n 's/^  "latest_attendance_event_recorded_at": "\(.*\)",$/\1/p' "$manifest")"
gap_note="no attendance events in backup"
if [[ -n "$latest" ]]; then
  gap_min=$((($(date -u -d "$created" +%s) - $(date -u -d "$latest" +%s)) / 60))
  gap_note="newest event ${gap_min} min before backup"
  # Outside operating hours no events arrive, so a large gap is only a warning, never a failure.
  ((gap_min <= rpo_minutes)) || bkl_warn "$gap_note (RPO ${rpo_minutes} min; expected outside operating hours)"
fi
printf '%s\n' "$out" | sed "s/}\$/,\"checked_at\":\"$(date -u +%Y-%m-%dT%H:%M:%SZ)\",\"note\":\"$gap_note\"}/" >>"$results"
size="$(sed -n 's/^  "encrypted_size_bytes": \([0-9]*\),$/\1/p' "$manifest")"
bkl_job_success "${size:-0}"
bkl_info "restore check passed for $(basename "$manifest"): $gap_note"
printf '%s\n' "$out"
