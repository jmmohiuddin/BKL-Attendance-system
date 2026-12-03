#!/usr/bin/env bash
# Restore an encrypted logical dump into a NEW database and verify it (DOC-023 §9/§12, DOC-045 §12,
# NFR-034, NFR-042..NFR-044, TEST-012; TC-BK-002, TC-BK-003, TC-BK-006).
#
#   BACKUP_AGE_IDENTITY_FILE=/secure/restore.key PGHOST=... PGUSER=bkl_owner \
#   bkl-backup-restore.sh --manifest /var/lib/bkl-backup/dumps/<name>.manifest.json \
#     --target-db bkl_restore_20261203 --operator "Name One" --second-operator "Name Two" \
#     --reason "quarterly drill RB-B" [--with-roles] [--verify-cmd "node scripts/ops/verify-audit-chain.mts"]
#
# Rules enforced here:
#  - Two named operators and a reason are mandatory; every attempt (success or failure) is appended
#    to the restore log (NFR-044 "only two named roles; every restore logged").
#  - Restores only into a database that does not exist yet, created from template0, in a single
#    transaction, followed by ANALYZE (Track 22 PostgreSQL restore notes). Never overwrites production.
#  - Checksums of the encrypted file and of the decrypted dump must match the manifest.
#  - After restore: schema version and every table's row count must equal the manifest (PR-01), no
#    invalid constraints (PR-03), and, with --verify-cmd, the audit hash chain must verify (PR-04).
# Output: one JSON line with timings and results on stdout. Exit 1 on any failed check.
set -o errexit -o nounset -o pipefail
BKL_SCRIPT_NAME="bkl-backup-restore"
# shellcheck source=../lib/common.sh
source "$(cd "$(dirname "${BASH_SOURCE[0]}")/../lib" && pwd)/common.sh"

usage() {
  sed -n '2,20p' "${BASH_SOURCE[0]}" >&2
  exit 2
}

manifest="" target="" op1="" op2="" reason="" with_roles=0 verify_cmd=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --manifest) manifest="$2"; shift 2 ;;
    --target-db) target="$2"; shift 2 ;;
    --operator) op1="$2"; shift 2 ;;
    --second-operator) op2="$2"; shift 2 ;;
    --reason) reason="$2"; shift 2 ;;
    --with-roles) with_roles=1; shift ;;
    --verify-cmd) verify_cmd="$2"; shift 2 ;;
    -h | --help) usage ;;
    *) bkl_die "unknown argument: $1" ;;
  esac
done
[[ -n "$manifest" && -n "$target" ]] || usage

# Every attempt is logged from here on, including refused ones (NFR-044 "every restore logged"):
# status is "refused" until the request passes validation, then "failed" until verified.
restore_log="${BACKUP_RESTORE_LOG:-$BACKUP_REPO_DIR/restore-log.jsonl}"
name="$(basename "$manifest" .manifest.json)"
work=""
t0="$(date +%s.%N)"
status="refused"
problems=()

json_escape() { printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g' | tr -d '\000-\037'; }
elapsed() { awk -v a="$1" -v b="$(date +%s.%N)" 'BEGIN { printf "%.2f", b - a }'; }

log_attempt() {
  local p=""
  if ((${#problems[@]})); then p="$(json_escape "$(IFS='; '; echo "${problems[*]}")")"; fi
  mkdir -p "$(dirname "$restore_log")"
  printf '{"at":"%s","backup":"%s","target_db":"%s","operator":"%s","second_operator":"%s","reason":"%s","status":"%s","total_s":%s,"problems":"%s","host":"%s"}\n' \
    "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$(json_escape "$name")" "$(json_escape "$target")" "$(json_escape "$op1")" \
    "$(json_escape "$op2")" "$(json_escape "$reason")" "$status" "$(elapsed "$t0")" "$p" "$(hostname)" >>"$restore_log"
}
finish() {
  [[ -z "$work" ]] || rm -rf "$work"
  log_attempt
}
bkl_on_exit finish

[[ -n "$op1" && -n "$op2" && "$op1" != "$op2" ]] || bkl_die "two different named operators are required (NFR-044)"
[[ -n "$reason" ]] || bkl_die "a reason is required"
[[ "$target" =~ ^[a-z_][a-z0-9_]{0,62}$ ]] || bkl_die "target database name must be a lowercase identifier"
[[ -f "$manifest" ]] || bkl_die "manifest not found: $manifest"
bkl_require_cmd psql pg_restore createdb age sha256sum

dir="$(cd "$(dirname "$manifest")" && pwd)"
name="$(sed -n 's/^  "name": "\(.*\)",$/\1/p' "$manifest")"
[[ -n "$name" ]] || bkl_die "manifest has no name"
[[ "$name" =~ ^[A-Za-z0-9._-]+$ ]] || bkl_die "manifest name has unexpected characters"
work="$(mktemp -d "${TMPDIR:-/tmp}/bkl-restore.XXXXXX")"
status="failed"

bkl_info "restore of $name into $target requested by two operators; reason: $reason"

# 1. integrity of the encrypted files --------------------------------------------------------------
(cd "$dir" && sha256sum --quiet --check "$name.sha256") || bkl_die "encrypted backup checksum mismatch"
expected_plain="$(sed -n 's/^  "plaintext_sha256": "\(.*\)",$/\1/p' "$manifest")"
expected_schema="$(sed -n 's/^  "schema_version": "\(.*\)",$/\1/p' "$manifest")"

# 2. decrypt ---------------------------------------------------------------------------------------
t_dec="$(date +%s.%N)"
bkl_decrypt "$dir/$name.dump.age" "$work/db.dump"
[[ "$(bkl_sha256 "$work/db.dump")" == "$expected_plain" ]] || bkl_die "decrypted dump checksum mismatch"
decrypt_s="$(elapsed "$t_dec")"

# 3. roles first (optional; existing roles are left as they are) -----------------------------------
if ((with_roles)) && [[ -f "$dir/$name.roles.sql.age" ]]; then
  bkl_decrypt "$dir/$name.roles.sql.age" "$work/roles.sql"
  # CREATE ROLE fails for roles that already exist; ALTER ROLE lines still apply attributes.
  psql -X -q -d postgres -f "$work/roles.sql" >/dev/null 2>"$work/roles.err" || true
fi

# 4. restore into a new database (template0, single transaction) -----------------------------------
exists="$(bkl_psql -d postgres -c "SELECT 1 FROM pg_database WHERE datname = '$target'")"
[[ -z "$exists" ]] || bkl_die "target database $target already exists; restores never overwrite"
t_res="$(date +%s.%N)"
createdb --template=template0 --encoding=UTF8 "$target"
pg_restore --single-transaction --exit-on-error --dbname="$target" "$work/db.dump"
bkl_psql -d "$target" -c "ANALYZE;"
restore_s="$(elapsed "$t_res")"
rm -f "$work/db.dump"

# 5. verification ----------------------------------------------------------------------------------
t_ver="$(date +%s.%N)"
schema="$(bkl_psql -d "$target" -c "SELECT coalesce(max(version), '') FROM schema_migration")"
[[ "$schema" == "$expected_schema" ]] || problems+=("schema version $schema differs from manifest $expected_schema")

bkl_psql -d "$target" -c "$BKL_COUNT_SQL" | LC_ALL=C sort >"$work/restored.tsv"
sed -n 's/^  "row_counts": {\(.*\)}$/\1/p' "$manifest" | tr ',' '\n' |
  sed -E 's/^"([^"]+)":([0-9]+)$/\1\t\2/' | LC_ALL=C sort >"$work/expected.tsv"
if ! diff -u "$work/expected.tsv" "$work/restored.tsv" >"$work/counts.diff"; then
  problems+=("row counts differ: $(grep -c '^[-+][a-z]' "$work/counts.diff") lines")
fi
tables="$(wc -l <"$work/restored.tsv" | tr -d ' ')"
rows="$(awk -F'\t' '{ s += $2 } END { print s + 0 }' "$work/restored.tsv")"

invalid="$(bkl_psql -d "$target" -c "SELECT count(*) FROM pg_constraint c JOIN pg_namespace n ON n.oid = c.connamespace WHERE n.nspname = 'public' AND NOT c.convalidated")"
[[ "$invalid" == "0" ]] || problems+=("$invalid constraints are not validated")

chain="not_run"
if [[ -n "$verify_cmd" ]]; then
  if [[ "${PGHOST:-}" == /* || -z "${PGHOST:-}" ]]; then
    url="postgresql://${PGUSER:-postgres}@/${target}?host=${PGHOST:-/var/run/postgresql}&port=${PGPORT:-5432}"
  else
    url="postgresql://${PGUSER:-postgres}@${PGHOST}:${PGPORT:-5432}/${target}"
  fi
  # shellcheck disable=SC2086 # verify_cmd is a command line chosen by the operator
  if $verify_cmd --database-url "$url" --json >"$work/chain.json"; then
    chain="ok"
  else
    chain="failed"
    problems+=("audit hash chain verification failed: $(bkl_mask <"$work/chain.json")")
  fi
fi
verify_s="$(elapsed "$t_ver")"

if ((${#problems[@]})); then
  status="failed"
  cat "$work/counts.diff" >&2 || true
else
  status="success"
fi
printf '{"backup":"%s","target_db":"%s","status":"%s","schema_version":"%s","tables":%s,"rows":%s,"audit_chain":"%s","decrypt_s":%s,"restore_s":%s,"verify_s":%s,"total_s":%s}\n' \
  "$name" "$target" "$status" "$schema" "$tables" "$rows" "$chain" "$decrypt_s" "$restore_s" "$verify_s" "$(elapsed "$t0")"
[[ "$status" == "success" ]] || bkl_die "restore verification failed: ${problems[*]}"
bkl_info "restore of $name into $target verified"
