#!/usr/bin/env bash
# PostgreSQL restore_command for point-in-time recovery (NFR-033; DOC-045 RB-B, TC-BK-004).
#
#   restore_command = '/usr/local/bin/bkl-wal-restore.sh %f %p'
#
# Fetches one archived segment from $BACKUP_REPO_DIR/wal (or, when missing locally, from the off-site
# bucket), decrypts it with the restore key (BACKUP_AGE_IDENTITY_FILE, restore hosts only), checks the
# plaintext SHA-256 and writes it to %p. A missing segment exits 1, which PostgreSQL treats as "end
# of archive" - that is how recovery normally finishes.
set -o errexit -o nounset -o pipefail
BKL_SCRIPT_NAME="bkl-wal-restore"
env_file="${BKL_BACKUP_ENV_FILE:-/etc/bkl-backup/env}"
# shellcheck disable=SC1090
[[ -r "$env_file" ]] && source "$env_file"
# shellcheck source=../lib/common.sh
source "$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/../lib" && pwd)/common.sh"

[[ $# -eq 2 ]] || bkl_die "usage: bkl-wal-restore.sh <file %f> <path %p>"
seg="$1"
out="$2"
src="$BACKUP_REPO_DIR/wal"
[[ "$seg" =~ ^[0-9A-F]{24}(\.partial|\.backup|\.history)?$|^[0-9A-F]{8}\.history$|^[0-9A-F]{24}\.[0-9A-F]{8}\.backup$ ]] ||
  bkl_die "unexpected WAL file name: $seg"
work="$(mktemp -d "${TMPDIR:-/tmp}/bkl-walr.XXXXXX")"
remove_work() { rm -rf "$work"; }
bkl_on_exit remove_work

if [[ ! -f "$src/$seg.gz.age" ]]; then
  [[ -n "$BACKUP_REMOTE" ]] || exit 1
  bkl_download "wal/$seg.gz.age" "$work/$seg.gz.age" 2>/dev/null || exit 1
  bkl_download "wal/$seg.sha256" "$work/$seg.sha256" 2>/dev/null || exit 1
  src="$work"
fi
bkl_decrypt "$src/$seg.gz.age" "$work/$seg.gz"
gzip -dc "$work/$seg.gz" >"$work/$seg"
if [[ -f "$src/$seg.sha256" ]]; then
  [[ "$(bkl_sha256 "$work/$seg")" == "$(cat "$src/$seg.sha256")" ]] || bkl_die "checksum mismatch for $seg"
fi
mv "$work/$seg" "$out"
