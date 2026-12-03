#!/usr/bin/env bash
# Monthly isolated (immutable or offline) copy (NFR-040, SEC-026, OPS-008; DOC-023 §7, DOC-045 RB-F;
# TC-BK-010).
#
#   bkl-backup-isolated-copy.sh                  # newest complete dump set
#
# Targets (at least one must be configured):
#  - BACKUP_ISOLATED_S3 = s3://bucket/prefix of a bucket with S3 Object Lock enabled, in an account the
#    production credentials cannot administer. Each object is written with COMPLIANCE retention until
#    now + BACKUP_ISOLATED_RETAIN_DAYS (default 400, i.e. beyond the 12-month monthly retention), so
#    neither production nor an attacker with production credentials can delete or overwrite it.
#  - BACKUP_ISOLATED_DIR = mount point of an encrypted offline drive that is attached only for this
#    job and stored offline afterwards (the files are already age-encrypted).
# The copy is checked by re-reading its checksum. Metrics kind="isolated_copy".
set -o errexit -o nounset -o pipefail
BKL_SCRIPT_NAME="bkl-backup-isolated-copy"
# shellcheck source=../lib/common.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/../lib" && pwd)/common.sh"

: "${BACKUP_ISOLATED_S3:=}"
: "${BACKUP_ISOLATED_DIR:=}"
retain_days="${BACKUP_ISOLATED_RETAIN_DAYS:-400}"
# From here on every failure (command or bkl_die) is reported: /fail ping + failed-run metric.
bkl_job_start isolated_copy
[[ "$retain_days" =~ ^[1-9][0-9]*$ ]] || bkl_die "BACKUP_ISOLATED_RETAIN_DAYS must be a positive whole number"
[[ -n "$BACKUP_ISOLATED_S3" || -n "$BACKUP_ISOLATED_DIR" ]] ||
  bkl_die "set BACKUP_ISOLATED_S3 (object-lock bucket) and/or BACKUP_ISOLATED_DIR (offline drive)"

manifest="$(find "$BACKUP_REPO_DIR/dumps" -maxdepth 1 -name '*.manifest.json' 2>/dev/null | LC_ALL=C sort | tail -n1)"
[[ -n "$manifest" ]] || bkl_die "no complete dump set found"
dir="$(dirname "$manifest")"
name="$(basename "$manifest" .manifest.json)"
(cd "$dir" && sha256sum --quiet --check "$name.sha256") || bkl_die "source checksum mismatch"
files=("$name.dump.age" "$name.roles.sql.age" "$name.sha256" "$name.manifest.json")
size="$(bkl_size "$dir/$name.dump.age")"

if [[ -n "$BACKUP_ISOLATED_DIR" ]]; then
  [[ -d "$BACKUP_ISOLATED_DIR" ]] || bkl_die "offline drive is not mounted at $BACKUP_ISOLATED_DIR"
  mkdir -p "$BACKUP_ISOLATED_DIR/$name"
  for f in "${files[@]}"; do cp --no-clobber "$dir/$f" "$BACKUP_ISOLATED_DIR/$name/$f"; done
  (cd "$BACKUP_ISOLATED_DIR/$name" && sha256sum --quiet --check "$name.sha256") || bkl_die "offline copy checksum mismatch"
  sync
  bkl_info "isolated copy of $name written to the offline drive; detach and store it offline"
fi

if [[ -n "$BACKUP_ISOLATED_S3" ]]; then
  bkl_require_cmd aws
  extra=()
  [[ -n "$BACKUP_S3_ENDPOINT" ]] && extra+=(--endpoint-url "$BACKUP_S3_ENDPOINT")
  bucket="${BACKUP_ISOLATED_S3#s3://}"
  prefix="${bucket#*/}"
  bucket="${bucket%%/*}"
  [[ "$prefix" == "$bucket" ]] && prefix=""
  until="$(date -u -d "+${retain_days} days" +%Y-%m-%dT%H:%M:%SZ)"
  for f in "${files[@]}"; do
    key="${prefix:+${prefix%/}/}monthly/$name/$f"
    aws "${extra[@]}" s3api put-object --bucket "$bucket" --key "$key" --body "$dir/$f" \
      --object-lock-mode COMPLIANCE --object-lock-retain-until-date "$until" \
      --checksum-algorithm SHA256 >/dev/null
  done
  # Read back the checksum file to prove the copy is readable with the isolated-copy credentials.
  aws "${extra[@]}" s3 cp --only-show-errors "s3://$bucket/${prefix:+${prefix%/}/}monthly/$name/$name.sha256" - |
    cmp -s - "$dir/$name.sha256" || bkl_die "isolated copy read-back mismatch"
  bkl_info "isolated copy of $name locked in object storage until $until"
fi
bkl_job_success "$size"
