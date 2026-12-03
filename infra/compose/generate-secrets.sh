#!/usr/bin/env bash
# Generate every secret and env file a compose environment needs (OPS-012, SEC-022).
#
#   infra/compose/generate-secrets.sh local
#   infra/compose/generate-secrets.sh staging --domain staging-attendance.example.org --acme-email ops@example.org
#
# Writes infra/compose/secrets/<env>/ (git-ignored, mode 600): database passwords, the API's
# session secret, credential pepper and data key, and the env files api.env / migrate.env /
# backup.env / edge.env, plus the monitoring files used by docker-compose.monitoring.yml
# (monitor.env, metrics_token, db_monitor_password, alertmanager/*_webhook_url, targets/).
# migrate.env (schema owner) is also the environment of the one-off job `audit-chains status|enable`;
# `rotate-keys` runs with api.env plus DATABASE_MIGRATION_URL from migrate.env (it needs the keys),
# see docs/deployment/README.md and docs/runbooks/README.md.
# Refuses to overwrite an existing environment (rotating secrets is a deliberate procedure, docs/ops/environments/README.md). For production, put the same values in
# the secret manager instead of files on disk.
set -o errexit -o nounset -o pipefail
umask 077
env="${1:-}"
shift || true
domain="" acme=""
while [[ $# -gt 0 ]]; do
  case "$1" in
    --domain) domain="$2"; shift 2 ;;
    --acme-email) acme="$2"; shift 2 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done
[[ "$env" == "local" || "$env" == "staging" ]] || { echo "usage: generate-secrets.sh local|staging [--domain d --acme-email e]" >&2; exit 2; }
command -v openssl >/dev/null || { echo "openssl is required" >&2; exit 1; }
dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/secrets/$env"
[[ ! -e "$dir" ]] || { echo "$dir exists; refusing to overwrite secrets" >&2; exit 1; }
mkdir -p "$dir"

pw() { openssl rand -hex 24; }      # URL-safe database passwords
b64() { openssl rand -base64 32; }  # 32-byte secrets for the API
superuser_pw="$(pw)" owner_pw="$(pw)" api_pw="$(pw)" backup_pw="$(pw)" monitor_pw="$(pw)"
metrics_token="$(openssl rand -hex 32)"
printf '%s' "$superuser_pw" >"$dir/db_superuser_password"
printf '%s' "$owner_pw" >"$dir/db_owner_password"
printf '%s' "$api_pw" >"$dir/db_api_password"
printf '%s' "$backup_pw" >"$dir/db_backup_password"
printf 'db:5432:bkl:bkl_backup:%s\n' "$backup_pw" >"$dir/pgpass_backup"
printf '%s' "$monitor_pw" >"$dir/db_monitor_password"
printf '%s' "$metrics_token" >"$dir/metrics_token"

if [[ "$env" == "staging" ]]; then
  [[ -n "$domain" && -n "$acme" ]] || { echo "staging needs --domain and --acme-email" >&2; rm -rf "$dir"; exit 2; }
  base_url="https://$domain" node_env="production" trust_proxy="1"
else
  base_url="http://localhost:3000" node_env="development" trust_proxy="false"
fi

cat >"$dir/api.env" <<ENV
NODE_ENV=$node_env
LOG_LEVEL=info
BASE_URL=$base_url
TRUST_PROXY=$trust_proxy
DATABASE_URL=postgres://bkl_api:$api_pw@db:5432/bkl
DATABASE_APP_ROLE=bkl_app
DATABASE_POOL_MAX=20
# Pool waits before 503 + Retry-After (writes/scans/jobs; GET/HEAD reads, capped at the first).
DATABASE_POOL_ACQUIRE_TIMEOUT_MS=10000
DATABASE_POOL_READ_ACQUIRE_TIMEOUT_MS=3000
SESSION_SECRET=$(b64)
CREDENTIAL_PEPPER=$(b64)
DATA_ENCRYPTION_KEY=$(b64)
# Key rotation window only (docs/runbooks/README.md "Key and pepper rotation"): the OLD values.
#CREDENTIAL_PEPPER_PREVIOUS=
#DATA_ENCRYPTION_KEY_PREVIOUS=
# Owner connection: add DATABASE_MIGRATION_URL (from migrate.env) here only once the setting
# retention_purge_enabled is turned on; the API opens it for retention purges and nothing else.
API_DOCS_IN_PRODUCTION=false
JOBS_ENABLED=true
OPS_METRICS_TOKEN=$metrics_token
ENV
cat >"$dir/migrate.env" <<ENV
DATABASE_MIGRATION_URL=postgres://bkl_owner:$owner_pw@db:5432/bkl
DATABASE_URL=postgres://bkl_owner:$owner_pw@db:5432/bkl
DATABASE_APP_LOGIN_USER=bkl_api
ENV
cat >"$dir/backup.env" <<ENV
BACKUP_ENV=$env
PGHOST=db
PGPORT=5432
PGDATABASE=bkl
PGUSER=bkl_backup
PGPASSFILE=/run/secrets/pgpass_backup
BACKUP_AGE_RECIPIENTS_FILE=/run/secrets/backup_recipients
BACKUP_REMOTE=
BACKUP_S3_ENDPOINT=
BACKUP_HEARTBEAT_URL=
BACKUP_DAILY_AT=02:30
BACKUP_SCHEDULE_TZ=Asia/Dhaka
ENV
cat >"$dir/monitor.env" <<ENV
BKL_MONITOR_DATABASE_URL=postgres://bkl_monitor@db:5432/bkl
PGPASSWORD=$monitor_pw
ENV
mkdir -p "$dir/alertmanager" "$dir/targets"
for r in oncall_webhook_url ops_ticket_webhook_url security_webhook_url digest_webhook_url; do
  : >"$dir/alertmanager/$r"
done
cat >"$dir/targets/public-health.yml" <<YML
- targets: ["${base_url}/health"]
  labels:
    env: $env
YML
cat >"$dir/edge.env" <<ENV
BKL_DOMAIN=${domain:-localhost}
ACME_EMAIL=${acme:-ops@localhost}
ENV
: >"$dir/backup_recipients"
# Files mounted as compose secrets must be readable by the container users (postgres uid 999,
# bkl-backup uid 10001); compose (non-swarm) cannot change their owner. The directory stays 0700 so
# nobody else on the host can reach them; env files are read only by the compose CLI and stay 0600.
chmod 700 "$dir"
chmod 644 "$dir"/db_*_password "$dir/pgpass_backup" "$dir/backup_recipients" "$dir/metrics_token"
chmod 755 "$dir/alertmanager" "$dir/targets"
chmod 644 "$dir"/alertmanager/* "$dir/targets/public-health.yml"
echo "secrets written to $dir"
echo "next: put the age PUBLIC keys of the two backup key holders into $dir/backup_recipients"
echo "      (age-keygen -y <private key file>); private keys never go on this host."
echo "monitoring: write the alert receiver URLs into $dir/alertmanager/*_webhook_url before"
echo "      starting docker-compose.monitoring.yml (empty files make Alertmanager refuse to start)."
