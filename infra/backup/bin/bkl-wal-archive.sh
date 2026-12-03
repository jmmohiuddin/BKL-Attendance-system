#!/usr/bin/env bash
# PostgreSQL archive_command for continuous WAL archiving (OPS-008, NFR-033 RPO 15 min; DOC-023 §3).
#
#   archive_command = '/usr/local/bin/bkl-wal-archive.sh %p %f'
#
# Compresses and age-encrypts one WAL segment into $BACKUP_REPO_DIR/wal/ and copies it off-site.
# Never overwrites an archived segment with different content (PostgreSQL archiving rule): an
# identical re-archive (same plaintext SHA-256) succeeds, a different one fails loudly. A non-zero
# exit makes PostgreSQL keep the segment and retry, and the archiver-failure alert fires
# (BklWalArchiveFailing / BklWalArchiveLagHigh). Settings may come from BKL_BACKUP_ENV_FILE
# (default /etc/bkl-backup/env) because archive_command inherits only the server's environment.
set -o errexit -o nounset -o pipefail
BKL_SCRIPT_NAME="bkl-wal-archive"
env_file="${BKL_BACKUP_ENV_FILE:-/etc/bkl-backup/env}"
# shellcheck disable=SC1090
[[ -r "$env_file" ]] && source "$env_file"
# shellcheck source=../lib/common.sh
source "$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")/../lib" && pwd)/common.sh"

[[ $# -eq 2 ]] || bkl_die "usage: bkl-wal-archive.sh <path %p> <file %f>"
src="$1"
seg="$2"
[[ "$seg" =~ ^[0-9A-F]{24}(\.partial|\.backup|\.history)?$|^[0-9A-F]{8}\.history$|^[0-9A-F]{24}\.[0-9A-F]{8}\.backup$ ]] ||
  bkl_die "unexpected WAL file name: $seg"
[[ -f "$src" ]] || bkl_die "WAL file not found: $src"
bkl_require_cmd age gzip sha256sum

dest="$BACKUP_REPO_DIR/wal"
mkdir -p "$dest"
plain_sha="$(bkl_sha256 "$src")"
if [[ -f "$dest/$seg.sha256" ]]; then
  if [[ "$(cat "$dest/$seg.sha256")" == "$plain_sha" && -s "$dest/$seg.gz.age" ]]; then
    bkl_upload "$dest/$seg.gz.age" "wal/$seg.gz.age"
    bkl_upload "$dest/$seg.sha256" "wal/$seg.sha256"
    exit 0
  fi
  bkl_die "refusing to overwrite archived $seg with different content"
fi
tmp="$(mktemp "$dest/.$seg.XXXXXX")"
remove_tmp() { rm -f "$tmp" "$tmp.gz"; }
bkl_on_exit remove_tmp
gzip -c -6 "$src" >"$tmp.gz"
bkl_encrypt "$tmp.gz" "$tmp"
sync -f "$tmp" 2>/dev/null || sync
mv "$tmp" "$dest/$seg.gz.age"
printf '%s' "$plain_sha" >"$dest/$seg.sha256"
bkl_upload "$dest/$seg.gz.age" "wal/$seg.gz.age"
bkl_upload "$dest/$seg.sha256" "wal/$seg.sha256"
