# CI/CD, releases and rollback

WP-I1: OPS-002, OPS-003, OPS-004, OPS-005, OPS-013, NFR-091, NFR-093; DOC-022 §11-§15.

## Pipeline

| Workflow                        | Trigger                                                                | What it does                                                                                                                                                                                                                                                                                                |
| ------------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `.github/workflows/ci.yml`      | every push to main, every pull request, tags, nightly 02:17 Asia/Dhaka | see the job list below                                                                                                                                                                                                                                                                                      |
| `.github/workflows/release.yml` | tag `vX.Y.Z` (or `vX.Y.Z-rc.N`)                                        | verify (tag = package versions; lint, typecheck, OpenAPI drift, all tests, audit), build and push to GHCR with SBOM + provenance attestation, trivy scan of the pushed digest, changelog + draft GitHub release, staging deploy record, **manual production approval** (`production` environment reviewers) |
| `.github/dependabot.yml`        | weekly                                                                 | GitHub Actions, npm, base images (OPS-013)                                                                                                                                                                                                                                                                  |

The `ci.yml` jobs:

- `static`: ESLint, Prettier, typecheck, ops-script typecheck, OpenAPI drift, station manifest check
- `unit`: web, contracts and domain tests
- `api-integration`: on a `postgres:16` service
- `build`
- `e2e`: Playwright, Chromium, when `e2e/playwright.config.ts` exists
- `security`:
  - `pnpm audit` at the high level
  - gitleaks
  - CycloneDX SBOM of the source
- `image`:
  - Docker build
  - checks the image runs as non-root and contains the build output
  - trivy (fails on fixable critical/high findings)
  - image SBOM
- `ops`:
  - shell syntax
  - ShellCheck, hadolint, actionlint
  - promtool and amtool
  - monitoring cross-checks
  - backup retention tests
  - compose configuration
  - a restore drill on synthetic data

Settings the repository administrator must make once:

1. **Branch protection on `main`:** require the `ci` checks and one review. Two reviews for hotfixes (DOC-022
   §14).
2. **Environment `production`:** required reviewers (the Nimikh technical lead and a deputy), deployment
   branch rule `v*` tags only.
3. **Environment `staging`:** QA sign-off reviewer.
4. **Pin actions to commit SHAs.** The workflows use major-version tags (`actions/checkout@v4` and so on)
   because the SHAs could not be confirmed from the build environment. Replace each tag with its full SHA
   and a `# vX.Y.Z` comment. Dependabot keeps them current afterwards.

## Release rules (OPS-003, OPS-004, OPS-005)

- One immutable image per version: `ghcr.io/<org>/bkl-attendance:<version>`, deployed **by digest**.
  The server and the station share the version (semantic versioning).
- The version in `package.json`, `apps/api/package.json` and `apps/web/package.json` must equal the tag.
  The release workflow refuses a mismatch.
- Migrations are expand-then-contract:
  - The previous image must run on the new schema.
  - Contract steps (drops, NOT NULL on existing columns) ship one release after the code that stopped using
    them.
  - Applied migrations are never edited.
  - One-way switches are separate, later steps, never part of the deploy. The only one so far is
    `audit-chains enable` (migration 0160, per-center audit chains): run it in a quiet window once
    every instance runs the release and the release is accepted in the release log (OPS-003: the
    previous artifact stays deployable until then); after it, a rollback below 0160 is not possible
    ([deployment guide](../../deployment/README.md#audit-chains-per-center-hash-chains)).
- The server accepts the previous station event formats for at least two releases.
- Release notes go to BKL before the deploy. Generate them with `scripts/ops/release-notes.sh vX.Y.Z`; the
  draft GitHub release has the same text. Workflow-changing releases need BKL approval.
- Production deploys happen outside center hours with 48 hours' notice ([maintenance](../maintenance/README.md)).

## Deploying

[RB-03](../runbooks/README.md#rb-03-deploy-a-release):

1. Take an on-demand backup.
2. Run `scripts/ops/rolling-deploy.sh` (migrations, then the new `api` next to the old one; no downtime, NFR-023).
3. Wait for `/ready` to show the new schema version.
4. Run the smoke test (`synthetic-check.mts --force-scan` + DOC-036).
5. Record the result in the release log.

Station rollout follows the [station update channel](station-update-channel.md).

The deploy jobs do not reach a host yet. The provider is not chosen (OQ-031), so `deploy-staging` and
`deploy-production` record the approved digest and the exact commands. When the host is decided, add the
provider's deploy step to those two jobs (SSH + `BKL_IMAGE=<digest> scripts/ops/rolling-deploy.sh`, or the platform CLI).
The approval gate stays as it is.

## Rollback (≤ 15 minutes, NFR-093)

[RB-04](../runbooks/README.md#rb-04-roll-back-a-release):

1. Redeploy the previous image digest (`BKL_IMAGE=<previous> scripts/ops/rolling-deploy.sh`; about 10 s, no downtime).
   **Exception:** once `audit-chains enable` has run, never roll back to a release older than migration
   0160 (it cannot append audit rows any more); fix forward instead. The release log records the switch.
2. Leave the schema in place.
3. Revert the station channel in `infra/release/station-versions.json`.
4. Notify BKL and open a defect.

Rehearse the rollback on staging for every release that contains a migration. Record the time taken.
CI rehearses release and rollback on every push: `scripts/ops/stack-smoke.sh` deploys a second tag of the
image and back again under continuous `/ready` polling, requires 0 failed requests and a rollback within 15
minutes, and checks that a release that never becomes ready is aborted while the old one keeps serving.

## Release log

Keep one entry per deploy, in the operations log (outside the repository):

| Field                | Example                                                   |
| -------------------- | --------------------------------------------------------- |
| Version / digest     | 1.4.0 / sha256:…                                          |
| Environment          | staging / production                                      |
| Window and notice    | 2026-12-10 21:45-22:15 Asia/Dhaka, notice sent 2026-12-08 |
| Approver             | name (GitHub environment approval)                        |
| Backup before deploy | manifest name                                             |
| Migrations           | 0081_…                                                    |
| Smoke result         | pass / fail with notes                                    |
| One-way switches     | e.g. `audit-chains enable` at time (rollback floor 0160)  |
| Rollback needed?     | no / yes, at time, duration                               |
