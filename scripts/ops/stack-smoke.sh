#!/usr/bin/env bash
# Staging-stack smoke and release test on a Docker host (WP-I1 / WP-I2: NFR-023, NFR-093, NFR-045,
# NFR-092; TC-NFR-007, TC-NFR-039, TC-SEC-012, TC-OPS-002). Runs in CI after the image build.
#
#   BKL_IMAGE=bkl-attendance:ci scripts/ops/stack-smoke.sh [--keep]
#
# Needs infra/compose/secrets/staging (generate-secrets.sh staging --domain localhost ...). Starts db,
# migrate, api, web-assets and edge from docker-compose.staging.yml (Caddy serves "localhost" with its
# internal CA) and checks:
#   1. edge routing: /health and /ready through the proxy; the station and staff single-page routes
#      fall back to index.html with no-cache; hashed bundles are immutable; a missing bundle is a 404
#      without a cache header; source maps are not published; HSTS and the CSP are present
#   2. zero-downtime release (NFR-023): a rolling deploy to a second tag of the same image while a
#      client polls /ready continuously - every response must be 200
#   3. rollback (NFR-093): a rolling deploy back to the first tag under the same load, timed (<= 15 min)
#   4. a release whose API never becomes ready is aborted and the previous release keeps serving
# Exit 0 when every check passed. The stack is removed at the end unless --keep is given.
set -o errexit -o nounset -o pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
keep=0
[[ "${1:-}" == "--keep" ]] && keep=1
[[ -n "${BKL_IMAGE:-}" ]] || { echo "set BKL_IMAGE to the image under test" >&2; exit 2; }
[[ -d infra/compose/secrets/staging ]] || { echo "run infra/compose/generate-secrets.sh staging --domain localhost --acme-email ops@localhost first" >&2; exit 2; }
image="$BKL_IMAGE"
files=(-f docker-compose.staging.yml)
dc() { docker compose "${files[@]}" "$@"; }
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
req() { curl -sk --noproxy '*' -m 20 "$@"; }
teardown() {
  ((keep)) && return 0
  BKL_IMAGE="$image" dc down --volumes --remove-orphans >/dev/null 2>&1 || true
  docker image rm "${image%%:*}:smoke-b" "${image%%:*}:smoke-broken" >/dev/null 2>&1 || true
}
trap teardown EXIT

BKL_IMAGE="$image" dc up -d db migrate api web-assets edge
for _ in $(seq 1 60); do
  [[ "$(req -o /dev/null -w '%{http_code}' https://localhost/ready || true)" == "200" ]] && break
  sleep 2
done

# 1. edge routing ----------------------------------------------------------------------------------
check "NFR-102 /health through the edge" "200" "$(req -o /dev/null -w '%{http_code}' https://localhost/health)"
check "NFR-102 /ready through the edge" "200" "$(req -o /dev/null -w '%{http_code}' https://localhost/ready)"
for route in /station/ /staff/students/123; do
  check "single-page route $route serves index.html without caching" "200 no-cache text/html" \
    "$(req -o /dev/null -w '%{http_code} %header{cache-control} %{content_type}' "https://localhost$route" | sed 's/;.*//')"
done
bundle="$(req https://localhost/station/ | grep -o '/assets/index-[^"]*\.js' | head -n1)"
check "hashed bundle is cached for a year" "200 public, max-age=31536000, immutable" \
  "$(req -o /dev/null -w '%{http_code} %header{cache-control}' "https://localhost$bundle")"
check "a missing bundle is a 404 that is not cached (never the HTML fallback)" "404 " \
  "$(req -o /dev/null -w '%{http_code} %header{cache-control}' https://localhost/assets/missing-0000.js)"
check "station service worker is revalidated on every load (NFR-092)" "200 no-cache" \
  "$(req -o /dev/null -w '%{http_code} %header{cache-control}' https://localhost/station-sw.js)"
check "source maps are not published" "404" "$(req -o /dev/null -w '%{http_code}' "https://localhost$bundle.map")"
headers="$(req -D - -o /dev/null https://localhost/station/)"
check "TC-SEC-012 HSTS on the web app" "1" "$(grep -ci '^strict-transport-security: max-age=31536000' <<<"$headers")"
check "CSP on the web app" "1" "$(grep -ci "^content-security-policy: default-src 'self'" <<<"$headers")"
check "TC-SEC-012 HTTP is redirected to HTTPS" "308" \
  "$(curl -s --noproxy '*' -o /dev/null -w '%{http_code}' http://localhost/station/)"

# 2./3. zero-downtime release and rollback under load ----------------------------------------------
docker tag "$image" "${image%%:*}:smoke-b"
under_load() { # <target image> -> prints "<deploy rc> <non-200 count> <total> <seconds>"
  local out rc=0 t
  out="$(mktemp)"
  (
    end=$((SECONDS + 600))
    while [[ $SECONDS -lt $end && ! -f "$out.stop" ]]; do
      req -o /dev/null -w '%{http_code}\n' https://localhost/ready || echo 000
    done >"$out"
  ) &
  local poller=$!
  sleep 2
  t="$(date +%s)"
  BKL_IMAGE="$1" scripts/ops/rolling-deploy.sh "${files[@]}" --no-pull >/dev/null 2>&1 || rc=$?
  t=$(($(date +%s) - t))
  sleep 3
  : >"$out.stop"
  wait "$poller"
  echo "$rc $(grep -vc '^200$' "$out" || true) $(wc -l <"$out" | tr -d ' ') $t"
  rm -f "$out" "$out.stop"
}
read -r rc errors total secs <<<"$(under_load "${image%%:*}:smoke-b")"
check "NFR-023 rolling release succeeds" "0" "$rc"
check "NFR-023 no failed request during the release ($total requests)" "0" "$errors"
check "NFR-023 exactly one API container runs the new image" "${image%%:*}:smoke-b" \
  "$(BKL_IMAGE="$image" dc ps --format '{{.Image}}' api)"
read -r rc errors total secs <<<"$(under_load "$image")"
check "NFR-093 rollback succeeds" "0" "$rc"
check "NFR-093 no failed request during the rollback ($total requests)" "0" "$errors"
check "NFR-093 rollback completes within 15 minutes (${secs}s)" "yes" "$( ((secs <= 900)) && echo yes || echo no)"

# 4. a broken release is aborted ---------------------------------------------------------------------
printf 'FROM %s\nCMD ["node","-e","setTimeout(()=>process.exit(1),3000)"]\n' "$image" |
  docker build -q -t "${image%%:*}:smoke-broken" - >/dev/null
rc=0
BKL_IMAGE="${image%%:*}:smoke-broken" scripts/ops/rolling-deploy.sh "${files[@]}" --no-pull --health-timeout 90 >/dev/null 2>&1 || rc=$?
check "a release that never becomes ready is aborted" "1" "$rc"
check "the previous release keeps serving after the abort" "200 $image" \
  "$(req -o /dev/null -w '%{http_code}' https://localhost/ready) $(BKL_IMAGE="$image" dc ps --format '{{.Image}}' api)"

echo "stack smoke: $pass passed, $fail failed"
((fail == 0))
