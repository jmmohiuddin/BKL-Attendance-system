#!/usr/bin/env bash
# Shared helpers for the BKL backup tooling (WP-H4: OPS-008, OPS-010, NFR-038..NFR-044, SEC-026).
# Sourced by infra/backup/bin/*.sh. Never prints secrets: connection strings are masked, passwords
# come from PGPASSFILE / PGPASSWORD (never from argv), keys from files.

set -o errexit -o nounset -o pipefail
umask 077

BKL_BACKUP_LIB_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export BKL_BACKUP_LIB_DIR

# ---- logging --------------------------------------------------------------------------------------

# Mask the password part of any postgres URL that might appear in a message.
bkl_mask() {
  sed -E 's#(postgres(ql)?://[^:/@]+):[^@]*@#\1:***@#g'
}

bkl_log() {
  local level="$1"
  shift
  printf '%s level=%s script=%s msg=%q\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$level" \
    "${BKL_SCRIPT_NAME:-bkl-backup}" "$*" | bkl_mask >&2
}
bkl_info() { bkl_log info "$@"; }
bkl_warn() { bkl_log warn "$@"; }
bkl_die() {
  bkl_log error "$@"
  exit 1
}

bkl_require_cmd() {
  local c
  for c in "$@"; do
    command -v "$c" >/dev/null 2>&1 || bkl_die "required command not found: $c"
  done
}

bkl_require_env() {
  local v
  for v in "$@"; do
    [[ -n "${!v:-}" ]] || bkl_die "required environment variable not set: $v"
  done
}

# ---- configuration --------------------------------------------------------------------------------
# BACKUP_ENV            environment label in object names (local|staging|production); default local
# BACKUP_REPO_DIR       local backup repository (mounted volume); default /var/lib/bkl-backup
# BACKUP_REMOTE         optional off-site target: s3://bucket/prefix (aws CLI) - separate account,
#                       write-only credentials (SEC-026); retention there is a bucket lifecycle rule
# BACKUP_S3_ENDPOINT    optional S3-compatible endpoint URL (e.g. Backblaze B2, DigitalOcean Spaces)
# BACKUP_AGE_RECIPIENTS_FILE  age public keys (one per line); the only key material on the DB host
# BACKUP_AGE_IDENTITY_FILE    age private key, ONLY on restore hosts (two named holders, NFR-044)
# BACKUP_METRICS_DIR    node_exporter textfile collector directory (optional)
# BACKUP_HEARTBEAT_URL  dead man's switch ping URL (optional; /start and /fail suffixes are used)
# PGHOST PGPORT PGUSER PGDATABASE PGPASSFILE  standard libpq connection settings

: "${BACKUP_ENV:=local}"
: "${BACKUP_REPO_DIR:=/var/lib/bkl-backup}"
: "${BACKUP_REMOTE:=}"
: "${BACKUP_S3_ENDPOINT:=}"
: "${BACKUP_METRICS_DIR:=}"
: "${BACKUP_HEARTBEAT_URL:=}"

bkl_now_utc() { date -u +%Y%m%dT%H%M%SZ; }
bkl_epoch() { date -u +%s; }

# ---- heartbeat and metrics ------------------------------------------------------------------------

# bkl_heartbeat start|success|fail  - ping the dead man's switch; never fails the job.
bkl_heartbeat() {
  [[ -n "$BACKUP_HEARTBEAT_URL" ]] || return 0
  local suffix=""
  case "$1" in
    start) suffix="/start" ;;
    fail) suffix="/fail" ;;
    success) suffix="" ;;
  esac
  curl -fsS -m 10 --retry 3 -o /dev/null "${BACKUP_HEARTBEAT_URL}${suffix}" ||
    bkl_warn "heartbeat ping failed ($1)"
}

# bkl_write_metrics <kind> <status 1|0> <duration_s> <size_bytes>
# Writes bkl_backup_<kind>.prom atomically for the node_exporter textfile collector. The last
# success timestamp is preserved across failures so "backup age" alerts keep working (NFR-038).
bkl_write_metrics() {
  [[ -n "$BACKUP_METRICS_DIR" ]] || return 0
  local kind="$1" status="$2" duration="$3" size="$4"
  local file="$BACKUP_METRICS_DIR/bkl_backup_${kind}.prom"
  local now last_success
  now="$(bkl_epoch)"
  last_success=0
  if [[ -f "$file" ]]; then
    last_success="$(awk '/^bkl_backup_last_success_timestamp_seconds/ {print $2}' "$file" | tail -n1)"
    last_success="${last_success:-0}"
  fi
  [[ "$status" == "1" ]] && last_success="$now"
  mkdir -p "$BACKUP_METRICS_DIR"
  local tmp
  tmp="$(mktemp "$BACKUP_METRICS_DIR/.bkl_backup_${kind}.XXXXXX")"
  {
    echo "# HELP bkl_backup_last_success_timestamp_seconds Unix time of the last successful backup job run."
    echo "# TYPE bkl_backup_last_success_timestamp_seconds gauge"
    echo "bkl_backup_last_success_timestamp_seconds{kind=\"$kind\",env=\"$BACKUP_ENV\"} $last_success"
    echo "# HELP bkl_backup_last_attempt_timestamp_seconds Unix time of the last backup job run."
    echo "# TYPE bkl_backup_last_attempt_timestamp_seconds gauge"
    echo "bkl_backup_last_attempt_timestamp_seconds{kind=\"$kind\",env=\"$BACKUP_ENV\"} $now"
    echo "# HELP bkl_backup_last_status 1 when the last run succeeded, 0 when it failed."
    echo "# TYPE bkl_backup_last_status gauge"
    echo "bkl_backup_last_status{kind=\"$kind\",env=\"$BACKUP_ENV\"} $status"
    echo "# HELP bkl_backup_last_duration_seconds Duration of the last run."
    echo "# TYPE bkl_backup_last_duration_seconds gauge"
    echo "bkl_backup_last_duration_seconds{kind=\"$kind\",env=\"$BACKUP_ENV\"} $duration"
    echo "# HELP bkl_backup_last_size_bytes Size of the artefact written by the last successful run."
    echo "# TYPE bkl_backup_last_size_bytes gauge"
    echo "bkl_backup_last_size_bytes{kind=\"$kind\",env=\"$BACKUP_ENV\"} $size"
  } >"$tmp"
  chmod 0644 "$tmp"
  mv -f "$tmp" "$file"
}

# ---- encryption -----------------------------------------------------------------------------------

bkl_encrypt() { # <in> <out>
  bkl_require_env BACKUP_AGE_RECIPIENTS_FILE
  [[ -s "$BACKUP_AGE_RECIPIENTS_FILE" ]] || bkl_die "age recipients file is empty or missing"
  age --encrypt --recipients-file "$BACKUP_AGE_RECIPIENTS_FILE" --output "$2" "$1"
}

bkl_decrypt() { # <in> <out>
  bkl_require_env BACKUP_AGE_IDENTITY_FILE
  [[ -s "$BACKUP_AGE_IDENTITY_FILE" ]] || bkl_die "age identity file is empty or missing"
  age --decrypt --identity "$BACKUP_AGE_IDENTITY_FILE" --output "$2" "$1"
}

bkl_sha256() { sha256sum "$1" | awk '{print $1}'; }

bkl_size() { stat -c %s "$1"; }

# ---- off-site copy --------------------------------------------------------------------------------

# bkl_upload <local file> <object key relative to BACKUP_REMOTE>
# Uses an S3-compatible bucket in a separate provider/account (NFR-039). Production credentials may
# write but not delete (SEC-026): versioning + object lock + lifecycle expiry live in the bucket.
bkl_upload() {
  [[ -n "$BACKUP_REMOTE" ]] || return 0
  bkl_require_cmd aws
  local extra=()
  [[ -n "$BACKUP_S3_ENDPOINT" ]] && extra+=(--endpoint-url "$BACKUP_S3_ENDPOINT")
  aws "${extra[@]}" s3 cp --only-show-errors --no-progress "$1" "${BACKUP_REMOTE%/}/$2"
}

bkl_download() { # <object key> <local file>
  bkl_require_cmd aws
  local extra=()
  [[ -n "$BACKUP_S3_ENDPOINT" ]] && extra+=(--endpoint-url "$BACKUP_S3_ENDPOINT")
  aws "${extra[@]}" s3 cp --only-show-errors --no-progress "${BACKUP_REMOTE%/}/$1" "$2"
}

# ---- PostgreSQL -----------------------------------------------------------------------------------

bkl_psql() { psql -X -v ON_ERROR_STOP=1 -A -t -q "$@"; }

# Exact row counts of every base table in schema public, "table<TAB>count" sorted by table. Runs in
# the caller's transaction (pass the same session) so counts match a dump taken from that snapshot.
BKL_COUNT_SQL="SELECT table_name || E'\t' || (xpath('/row/c/text()', query_to_xml(format('SELECT count(*) AS c FROM %I.%I', table_schema, table_name), false, true, '')))[1]::text FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' ORDER BY table_name;"

# ---- exit handling and job status -----------------------------------------------------------------
# One EXIT trap for every script. Scripts register cleanup with bkl_on_exit (never their own
# `trap ... EXIT`, which would replace this one). After bkl_job_start <kind>, ANY non-zero exit - a
# failed command under errexit OR an explicit bkl_die - pings the heartbeat's /fail URL and writes a
# failed-run metric, so the "backup failed" alert (NFR-038, OPS-010, NFR-107) fires whatever the
# failing code path was. (An ERR trap alone misses bkl_die, which exits without a failing command.)
BKL_JOB_KIND=""
BKL_JOB_STARTED=0
BKL_EXIT_HOOKS=()
bkl_on_exit() { BKL_EXIT_HOOKS+=("$1"); }
bkl_exit_trap() {
  local rc=$? hook
  trap - EXIT
  set +o errexit
  if ((rc != 0)) && [[ -n "$BKL_JOB_KIND" ]]; then
    bkl_warn "$BKL_JOB_KIND job failed (exit $rc)"
    bkl_heartbeat fail
    bkl_write_metrics "$BKL_JOB_KIND" 0 "$(($(bkl_epoch) - BKL_JOB_STARTED))" 0
  fi
  for hook in "${BKL_EXIT_HOOKS[@]}"; do "$hook"; done
  exit "$rc"
}
trap bkl_exit_trap EXIT
bkl_job_start() { # <metrics kind>
  BKL_JOB_KIND="$1"
  BKL_JOB_STARTED="$(bkl_epoch)"
  bkl_heartbeat start
}
# A successful job: write the success metric and ping the heartbeat. Clears the job so a later
# non-zero exit status of the caller is not reported as a failed backup.
bkl_job_success() { # <size bytes>
  bkl_write_metrics "$BKL_JOB_KIND" 1 "$(($(bkl_epoch) - BKL_JOB_STARTED))" "${1:-0}"
  bkl_heartbeat success
  BKL_JOB_KIND=""
}

# libpq ignores a password file that others can read. Compose secrets cannot be mounted 0600 for a
# non-root container user, so use a private copy when the mounted file is group/world readable. The
# copy holds a password: it is removed when the script exits.
if [[ -n "${PGPASSFILE:-}" && -r "$PGPASSFILE" && "$(stat -c %a "$PGPASSFILE")" != "600" ]]; then
  BKL_PRIVATE_PGPASS="$(mktemp "${TMPDIR:-/tmp}/bkl-pgpass.XXXXXX")"
  cat "$PGPASSFILE" >"$BKL_PRIVATE_PGPASS"
  export PGPASSFILE="$BKL_PRIVATE_PGPASS"
  bkl_remove_private_pgpass() { rm -f "$BKL_PRIVATE_PGPASS"; }
  bkl_on_exit bkl_remove_private_pgpass
fi

# Off-site copies are mandatory in production (NFR-039: 100% of backups stored off the production
# host and account). Jobs call this before doing any work, so a production job without BACKUP_REMOTE
# is a failed backup that alerts, never a silently local-only one. Other environments (local, CI,
# staging with synthetic data until the bucket exists, OQ-031) only log a warning.
bkl_require_offsite() {
  [[ -z "$BACKUP_REMOTE" ]] || return 0
  [[ "$BACKUP_ENV" != "production" ]] ||
    bkl_die "BACKUP_REMOTE is not set; production backups must be copied off-site (NFR-039)"
  bkl_warn "BACKUP_REMOTE is not set: this $BACKUP_ENV backup stays on this host only"
}

# Single lock so two backup jobs of the same kind never overlap.
bkl_lock() { # <name>
  mkdir -p "$BACKUP_REPO_DIR"
  exec 9>"$BACKUP_REPO_DIR/.${1}.lock"
  flock -n 9 || bkl_die "another $1 job is running"
}
