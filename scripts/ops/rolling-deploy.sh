#!/usr/bin/env bash
# Zero-downtime release or rollback of the API on a single-host compose stack (NFR-023 "releases
# without downtime", NFR-093 rollback <= 15 min; RB-03 / RB-04 in docs/ops/runbooks/README.md).
#
#   BKL_IMAGE=ghcr.io/<org>/bkl-attendance@sha256:<digest> scripts/ops/rolling-deploy.sh \
#     [-f docker-compose.staging.yml] [-f docker-compose.monitoring.yml] [--health-timeout 180] [--no-pull]
#
# Rollback is the same command with the PREVIOUS digest: migrations are expand-then-contract, so the
# previous release runs on the newer schema.
#
# Steps (each logged with its duration):
#   1. pull the image and run the migrations (`migrate` must exit 0; the old API keeps serving)
#   2. start ONE additional API container on the new image next to the running one
#      (`up --no-recreate --scale api=2`); the edge proxy balances over every healthy `api` address
#   3. wait until the new container is healthy AND /ready answers 200 (schema current, jobs running);
#      if it never does, the new container is removed and the old one keeps serving: nothing changed
#   4. publish the new web build (`web-assets`, additive: old hashed bundles stay available)
#   5. stop the OLD container with SIGTERM: it stops accepting connections and finishes in-flight
#      requests (stop_grace_period); the edge retries dial failures on the remaining container
#   6. remove it, so exactly one API container (the new image) remains
# Job workers on both containers claim jobs with FOR UPDATE SKIP LOCKED, so the short overlap is safe.
# Exit 0 = the new release serves all traffic; 1 = aborted (old release still serving); 2 = usage.
set -o errexit -o nounset -o pipefail

files=()
health_timeout=180
pull=1
while [[ $# -gt 0 ]]; do
  case "$1" in
    -f) files+=(-f "$2"); shift 2 ;;
    --health-timeout) health_timeout="$2"; shift 2 ;;
    --no-pull) pull=0; shift ;;
    -h | --help) sed -n '2,25p' "${BASH_SOURCE[0]}"; exit 0 ;;
    *) echo "unknown argument: $1" >&2; exit 2 ;;
  esac
done
((${#files[@]})) || files=(-f docker-compose.staging.yml)
[[ -n "${BKL_IMAGE:-}" ]] || { echo "set BKL_IMAGE to the release image (prefer @sha256 digest)" >&2; exit 2; }
[[ "$health_timeout" =~ ^[1-9][0-9]*$ ]] || { echo "--health-timeout must be seconds" >&2; exit 2; }
command -v docker >/dev/null || { echo "docker is required" >&2; exit 2; }

dc() { docker compose "${files[@]}" "$@"; }
t0="$(date +%s)"
log() { printf '%s rolling-deploy +%ss %s\n' "$(date -u +%H:%M:%SZ)" "$(($(date +%s) - t0))" "$*" >&2; }
die() { log "ABORTED: $*"; exit 1; }

# 1. image + migrations ----------------------------------------------------------------------------
if ((pull)); then
  log "pulling $BKL_IMAGE"
  dc pull --quiet api migrate web-assets
fi
log "running migrations"
dc run --rm --no-deps migrate >/dev/null || die "migrations failed; the running release was not touched"

# 2. one more API container on the new image -------------------------------------------------------
mapfile -t old < <(dc ps -q api)
if ((${#old[@]} == 0)); then
  log "no API container is running: first deploy, starting normally"
  dc up -d --no-deps web-assets api
  dc up -d edge
  log "done"
  exit 0
fi
((${#old[@]} == 1)) || die "expected one running API container, found ${#old[@]}; resolve that first"
log "starting a second API container on the new image next to ${old[0]:0:12}"
dc up -d --no-deps --no-recreate --scale api=2 api
new=""
for id in $(dc ps -q api); do [[ "$id" == "${old[0]}" ]] || new="$id"; done
[[ -n "$new" ]] || die "the new API container did not start"

cleanup_new() {
  log "removing the new container ${new:0:12}; the previous release keeps serving"
  docker stop -t 30 "$new" >/dev/null 2>&1 || true
  docker rm "$new" >/dev/null 2>&1 || true
}

# 3. healthy and ready -----------------------------------------------------------------------------
deadline=$(($(date +%s) + health_timeout))
while :; do
  status="$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$new" 2>/dev/null || echo gone)"
  if [[ "$status" == "healthy" ]] &&
    docker exec "$new" node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/ready').then(r=>process.exit(r.status===200?0:1),()=>process.exit(1))"; then
    break
  fi
  if [[ "$status" == "unhealthy" || "$status" == "exited" || "$status" == "gone" ]] || (($(date +%s) > deadline)); then
    docker logs --tail 50 "$new" >&2 || true
    cleanup_new
    die "the new API container did not become ready (last status: $status)"
  fi
  sleep 2
done
log "new container ${new:0:12} is healthy and ready"

# 4. web build of the new release ------------------------------------------------------------------
if dc config --services | grep -qx web-assets; then
  dc up -d --no-deps web-assets
  log "web build published"
fi

# 5./6. retire the old container -------------------------------------------------------------------
log "stopping the previous API container ${old[0]:0:12} (graceful, in-flight requests finish)"
docker stop -t 30 "${old[0]}" >/dev/null
docker rm "${old[0]}" >/dev/null
remaining="$(dc ps -q api | wc -l | tr -d ' ')"
[[ "$remaining" == "1" ]] || die "expected one API container after the switch, found $remaining"
version="$(docker exec "$new" node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/v1/ops/version').then(r=>r.json()).then(b=>console.log(b.version+' '+(b.commit||'')))" 2>/dev/null || echo unknown)"
log "done: API now runs $version from $BKL_IMAGE"
