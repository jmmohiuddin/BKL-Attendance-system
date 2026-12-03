#!/usr/bin/env bash
# Release notes / changelog for a tag (WP-I1: OPS-004 "release notes before deploy").
#
#   scripts/ops/release-notes.sh v1.4.0 > release-notes.md
#
# Lists the commits since the previous release tag grouped by conventional-commit type, the database
# migrations added (deploy order: migrations run before the new API starts; expand-then-contract,
# OPS-003), the station channel versions from infra/release/station-versions.json, and the image
# reference when IMAGE / DIGEST are set (release workflow). Uses only git and node.
set -o errexit -o nounset -o pipefail
tag="${1:?usage: release-notes.sh <tag>}"
git rev-parse -q --verify "refs/tags/$tag" >/dev/null || { echo "unknown tag $tag" >&2; exit 2; }
prev="$(git describe --tags --abbrev=0 --match 'v[0-9]*' "$tag^" 2>/dev/null || true)"
range="${prev:+$prev..}$tag"

section() { # <title> <grep pattern>
  local lines
  lines="$(git log --no-merges --format='- %s (%h)' "$range" | grep -E "$2" || true)"
  [[ -n "$lines" ]] && printf '### %s\n\n%s\n\n' "$1" "$lines"
  return 0
}

echo "## BKL Attendance ${tag}"
echo
echo "Released from \`$(git rev-parse --short "$tag^{commit}")\`; previous release: ${prev:-none}."
if [[ -n "${IMAGE:-}" ]]; then
  echo
  echo "Image: \`${IMAGE}:${VERSION:-${tag#v}}\`${DIGEST:+ (digest \`$DIGEST\`)}"
fi
echo
section "Features" '^- feat(\(|:|!)'
section "Fixes" '^- fix(\(|:|!)'
section "Security" '^- (sec|security)(\(|:|!)'
section "Operations" '^- (ops|ci|build|chore\(deps\))(\(|:|!)'
other="$(git log --no-merges --format='- %s (%h)' "$range" | grep -vE '^- (feat|fix|sec|security|ops|ci|build|chore\(deps\))(\(|:|!)' || true)"
[[ -n "$other" ]] && printf '### Other changes\n\n%s\n\n' "$other"

migrations="$(git diff --name-only --diff-filter=A "${prev:-$(git hash-object -t tree /dev/null)}" "$tag" -- apps/api/migrations | sed 's#.*/#- #' || true)"
echo "### Database migrations"
echo
if [[ -n "$migrations" ]]; then
  echo "$migrations"
  echo
  echo "Migrations run before the new API starts (\`migrate\` service). They are expand-then-contract: the previous release keeps working on the new schema, so rollback is redeploying the previous image (RB-04)."
else
  echo "None."
fi
echo
if [[ -f infra/release/station-versions.json ]]; then
  echo "### Station channels"
  echo
  node -e '
    const m = JSON.parse(require("node:fs").readFileSync("infra/release/station-versions.json", "utf8"));
    console.log(`- stable: ${m.channels.stable.version}; pilot: ${m.channels.pilot.version}; minimum supported: ${m.min_supported}`);
    console.log("- Stations update only inside the update windows (outside center hours, OPS-015).");
  '
fi
