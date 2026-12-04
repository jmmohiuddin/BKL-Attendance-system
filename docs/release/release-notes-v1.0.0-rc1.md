# BKL Student Attendance System v1.0.0-rc1: release notes

| Item         | Value                                                                                                                                                              |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Version      | 1.0.0-rc1 (first release candidate; pre-release)                                                                                                                   |
| Release type | Release candidate for staging and the pilot go-live decision (DOC-048 s.2: pilot release needs G5 + BKL sponsor)                                                   |
| Built from   | `main` at commit `6894897` plus the uncommitted PRD audit wave (`docs/reports/prd-audit.md`), verified by the PRD audit integration pass of 2026-12-04 (section 3) |
| Status       | **Not tagged.** Not approved for pilot or production; see "Blockers" and `go-live-readiness.md`                                                                    |
| Prepared by  | WP-J4 (Release Manager / Technical Writer), 2026-12-03; updated after waves 13-17, the final verification pass, and the PRD audit wave of 2026-12-04               |
| Requirements | OPS-004 (release notes before deployment), TEST-014 (UAT before go-live)                                                                                           |
| Data         | Synthetic data only in every environment (SEC-042, IA-06). No real student data has been loaded anywhere.                                                          |

## 1. Scope

Phase one, standalone (no IMS connection). In scope are the 437 P1 and P1P requirements of REG-002;
the five P2/P3 requirements (FR-091, API-014, HW-018, SEC-033, SEC-034) are deferred and not built.
The full scope statement is `docs/product/release-scope.md` (baseline status: proposed, awaiting
BKL approval).

## 2. What is in this release

Capture and attendance

- Station kiosk (PWA, Chrome/Edge kiosk mode, keyboard-wedge scanner, Web Serial optional) with a
  durable offline outbox, Bangla-first child feedback, staff panel (entered with the staff member's
  own sign-in, assisted scans, one primary action) and readiness reporting.
- Confirmation modes generic, short name and personal symbol (20 provisional pictures, OQ-021).
- `POST /scans` (single and batch) with idempotency, one scan per transaction, device
  authentication, test card, clock-offset and offline flags; server-side interpretation (arrival,
  departure, duplicate, unknown code, guards, multi-visit policy); offline replay in capture order.
- Day close (Incomplete, never an invented departure), presence sweep, daily integrity checks.
- PRD audit wave (2026-12-04): the station sends its own clock offset with each scan, so a clock
  set back while offline is flagged (FR-028, KI-27 fixed); re-sent duplicates are logged per station
  (FR-013); a Draft student's scan says "record incomplete" (FR-062); optional center closing time
  for "Presence not certain" (BR-ATT-006/014) and a default-off guest-visit switch (BR-ATT-004);
  literal station pictograms (UX-002/003/030); migrations 0200-0202.

Staff application (Bangla and English)

- Today screen with live updates over SSE, needs-attention queue and review queue.
- History, session detail, corrections with approvals and undo (original preserved), close the
  day ("leave for review" recorded with a reason, FR-055), reporting months, paper back-entry;
  the export log flags monthly files changed after export (FR-115); generic logins are refused
  (FR-071); the review queue and the Unresolved Visits report share one definition (FR-085).
- Students, worksheet codes and cards, CSV/XLSX import with dry run and reversible batches,
  consent reference and the consent gate at scan time.
- Centers and settings (including a per-center default staff language), users and roles (seven
  provisional roles, deny by default), TOTP MFA, breached-password check, HQ account review,
  break-glass, stations administration and fleet view.
- Reports (six center reports and the monthly summary export), safe exports, print view, audit
  viewer.

Security and privacy

- Center isolation in the API and in PostgreSQL row-level security; authorization matrix tested
  for every route and eight actors; CSRF; audit hash chains (one per center plus the global chain,
  migrations 0160/0161) with per-chain digests; security event logging; log and error redaction.
- Zero-downtime rotation of the credential pepper and the data encryption key with a resumable
  re-key job (`apps/api/src/cli/rotate-keys.ts`, OPS-012).
- Data-subject requests, anonymisation and retention jobs; dormant integration boundary.

Operations

- One container image (non-root), compose files for local and staging, rolling deploy and
  rollback rehearsed in CI (NFR-093: rollback timed), backup (encrypted dump, WAL/PITR) and restore
  drills, Prometheus alert rules and runbooks RB-01..RB-15, station update channel.
- Availability under load: an unreachable database or an exhausted pool answers 503 with
  `Retry-After` (stations keep the scan queued) instead of 500, with separate acquire budgets for
  writes and reads (`DATABASE_POOL_ACQUIRE_TIMEOUT_MS`, `DATABASE_POOL_READ_ACQUIRE_TIMEOUT_MS`).
- CI on every push and pull request: lint, format, typecheck, unit, API integration on
  PostgreSQL 16, OpenAPI drift, documentation checks, build, Playwright E2E, the accessibility gate
  (zero axe WCAG 2.2 AA violations, `e2e/a11y`), the end-to-end journeys (`e2e/journeys`) and the
  resilience suite (`e2e/resilience`) against the real stack, RTM evidence with the NFR-097
  regression gate, dependency audit, secret scan, SBOM, image scan, ops checks.

## 3. Test and evidence summary (real run)

PRD audit integration pass on 2026-12-04, 16:41-17:35 UTC, on HEAD `6894897` plus the uncommitted
PRD audit wave (test namespaces `prdint` for direct runs and `prdrtm` for the RTM run), PostgreSQL 16
local. The earlier final verification pass (2026-12-03, `d7df087`, namespace `fin2`) is superseded
by these numbers. Every vitest project was run through the RTM tool, the Playwright reports of the
journeys, accessibility, resilience and review suites of this pass were added, and the evidence
baseline was refreshed:

```
BKL_TEST_NS=prdrtm node tools/rtm/src/cli.ts --baseline tools/rtm/evidence-baseline.json --gate
node tools/rtm/src/cli.ts --skip-run --baseline tools/rtm/evidence-baseline.json --update-baseline
node tools/rtm/src/cli.ts --skip-run --baseline tools/rtm/evidence-baseline.json --gate
```

| Measure                                                                       | Value                                                                                                                                                                                                                                                                                                                          |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Automated tests (vitest + Playwright reports)                                 | 1932: 1932 passed, 0 failed, 0 skipped                                                                                                                                                                                                                                                                                         |
| Tests carrying a traceable requirement or test-case ID                        | 1702                                                                                                                                                                                                                                                                                                                           |
| In-scope requirements (P1 + P1P)                                              | 437                                                                                                                                                                                                                                                                                                                            |
| With at least one passing automated test                                      | 343 (78.5%; 342 at `d7df087`)                                                                                                                                                                                                                                                                                                  |
| With a failing automated test                                                 | 0                                                                                                                                                                                                                                                                                                                              |
| Blocked - BKL decision pending                                                | 1                                                                                                                                                                                                                                                                                                                              |
| Manual / bench only (HIL, usability, UAT, pilot)                              | 15                                                                                                                                                                                                                                                                                                                             |
| Not yet automated                                                             | 78                                                                                                                                                                                                                                                                                                                             |
| With at least one REG-002 test case (TEST-001)                                | 437 (100%)                                                                                                                                                                                                                                                                                                                     |
| Core regression suites (TEST-003)                                             | all eight have passing tests and none fails; restart 16/19 and permission 4/4 catalogue cases                                                                                                                                                                                                                                  |
| NFR-097 baseline (343 requirements, refreshed in the PRD audit pass; was 342) | gate rc=0, none lost; NFR-007 pinned with `--update-baseline`, gate re-run rc=0                                                                                                                                                                                                                                                |
| Per project (vitest)                                                          | contracts 9/9, domain 230/230, api 985/985 (of which security 230/230), web 539/539, tools 110/110                                                                                                                                                                                                                             |
| Playwright                                                                    | journeys 21/21 (9.5 min, 17:20 UTC; the first run was 20/21 until `close-day.spec.ts` followed the recorded leave-for-review flow); accessibility 24/24 (7.6 min, 0 axe violations); resilience 10/10 (6.2 min; 50 power-cut trials, 0 lost, 0 duplicated); review 2/2 (E-23 station display; NFR-007 INP p75 32 ms at 4x CPU) |
| Final requirement recount (`COMPLETENESS_AUDIT.md` s.10)                      | 314 implemented and tested, 21 untested, 8 partial, 0 missing, 39 blocked, 55 manual (`docs/reports/requirements-status-appendix.md`; was 310 / 24 / 10 / 0 / 38 / 55 before the PRD audit wave)                                                                                                                               |

Accessibility (`e2e/a11y`, TEST-010, NFR-080): 138 screen states (118 staff, 20 station),
**0 axe WCAG A/AA violations**; the CI gate script over the 138 findings files passes; 3,014
keyboard stops with no trap.

Journeys (`e2e/journeys`, 21 tests): **21/21 passed on HEAD `d7df087`** (9.3 min, 22:45 UTC, 0
skipped, own scratch database dropped afterwards); this is the report the RTM and the final recount
read, and it moves NFR-079 and OPS-007 to Implemented and tested (KI-28 resolved). The 22:29 UTC
report with all 21 tests "skipped" came from a `--list` invocation that overwrote `results.json`
without running anything; the journeys config now writes no JSON report when listing.

The time-of-day failure of the earlier version of these notes (`TC-TEST-006 D-2 scripted day`,
TEST-011) is fixed in `78c29b2`: the scripted day is placed by business day, and the tools suite
passed 107/107 at 22:19 UTC, inside the old failure window.

**The local run passes the release gate**, but no CI run of this tree is recorded: the workflow has
not been executed on a GitHub runner from this environment. The candidate may be tagged only after a
CI run in which `a11y`, `journeys`, `resilience` and `rtm-evidence` are green.

Other checks run in the same pass (on `78c29b2`; on HEAD re-run `pnpm -r typecheck`, `tsc` for
`e2e/`, `npx prettier --check .`, `check-release-notes.mjs` and the docs gate tests), all passing: `pnpm -r typecheck`, `tsc` for `e2e/` and `tools/`,
`pnpm -r build`, `npx eslint .`, `npx prettier --check .`, `openapi:check`, API documentation
coverage (132/132 operations documented), the generated API, settings and environment-variable
references current, `docs/release/check-release-notes.mjs`, the CI script tests
(`.github/workflows/scripts/*.test.mts`, 6/6), the environment-file checks
(`infra/compose/tests/env-files.test.mts`, 8/8), the ops script tests (15/15) and the docs gate tests
(30/30).

Measured performance (lab, `docs/qa/performance-report.md` sections 8-10; not production evidence;
not re-run in the final pass):

| Measure                                        | Before           | After                                                        |
| ---------------------------------------------- | ---------------- | ------------------------------------------------------------ |
| `GET /centers/{id}/today` p95 (12 months data) | 1,685 ms         | 52 ms                                                        |
| History 12 months, first page p95              | 219.8-276.2 ms   | 15.0-15.5 ms (index 0180, `e9e4f6e`; NFR-003 met)            |
| Search by worksheet code p95                   | 208.1-267.2 ms   | 18.9-20.2 ms                                                 |
| Credential lookup, 50,000 credentials, p95     | -                | sequential 7.5-8.0 ms; 25 at once 52-60 ms (NFR-005 50 ms)   |
| Scan transaction COMMIT p95 / p99 (stress)     | not measured     | 15.4 / 54.1 ms; whole transaction 147 / 200 ms (NFR-004)     |
| 150 concurrent Today/present reads, pool 20    | 102 x 500        | 150 x 200, p95 842 ms                                        |
| Forced pool exhaustion (pool 2)                | 112 x 500 (10 s) | 38 x 503 `database_busy` with `Retry-After`                  |
| 500 scans at one instant, p95 / p99            | 4,177 / 4,314 ms | 2,524 / 2,606 ms (per-center chains; NFR-003 200 ms not met) |
| Advisory-lock waiters during the burst         | 6.6-8.9          | 0                                                            |
| Sustained 30 scans/s, 630 dashboards, 15 min   | p95 97.5 ms      | (unchanged path)                                             |

## 4. Known limitations

From `project-memory/COMPLETENESS_AUDIT.md` section 10 (final recount), `docs/reports/known-issues-and-accepted-risks.md`
and `project-memory/PROGRESS_TRACKER.md`. Closed since the first version of these notes: FR-012
(station staff mode now needs the staff member's own sign-in), FR-034 (personal symbol built with a
provisional set), UX-024 (assisted scans sent and shown), FR-100 (unsent count on every staff
screen), FR-106 (per-center default staff language), the accessibility suite is a CI gate
(TEST-010), inner staff panels audited (A11Y-06), history and code search meet NFR-003 (KI-02),
NFR-004 is measured, the API-002 resilience test is enabled, and the TC-TEST-006 time-of-day test
defect is fixed (KI-06).

- FR-012: there is no offline staff mode at the station (staff sign-in needs the server); a PIN
  fallback needs a BKL decision.
- FR-034: the 20 symbols are provisional until educators review them (OQ-021).
- NFR-046: MFA for the HQ Viewer role is not enforced (requirement proposed, awaits BKL).
- NFR-080 / TEST-010: the automated suite runs in CI with a zero-violation gate; the manual
  keyboard and NVDA screen-reader audit (DOC-042, TC-ACC-007) is not recorded yet.
- Performance (lab only, `docs/qa/performance-report.md`; DOC-039 entry criteria not met):
  - NFR-003: sustained load meets the targets (30 scans/s with 630 live dashboards: p95 97.5 ms,
    0 errors in 27,000 scans; 25 centers x 20 arrivals over 120 s: p95 52 ms). The 500-scan instant
    burst does **not**: p95 about 2.5 s against 200 ms after the per-center audit chains (was about
    4.2 s; F-3 fixed, 0 advisory-lock waits). The remaining limit is the single API process; the
    planned path is several API instances
    (`docs/ops/environments/README.md`, "Horizontal scaling"), to be measured on production-sized
    hardware. History over 12 months now meets NFR-003 (p95 15-20 ms after index 0180).
  - NFR-004 (commit time): the COMMIT statement meets the target; the whole scan transaction does
    not under the stress run (p95 147, p99 200 ms), for the same single-process reason.
  - NFR-005: credential lookup meets 50 ms sequentially (p95 7.5-8.0 ms) and is borderline with 25
    leads at once (client p95 52-60 ms).
  - NFR-063 and TC-PERF-007/008 were run with 25 centers x 12 months and, in the PRD audit wave,
    50 centers x 6 months (1,000-scan instant burst: p95 5.2 s with 1 API process, 5.4-5.9 s with
    2-3, 0 errors; CPU-bound on the shared 4-vCPU host), not 50 centers x 3 years. NFR-007 (INP)
    measured in the lab only (p75 32 ms at 4x CPU throttling); PERF-10 (slow network) not measured;
    the soak ran 15 minutes, not 10 hours.
- FR-079: with the default 60 s heartbeat and 120 s stale threshold, "Not connected" shows 60-120 s
  after unplugging (plus up to 30 s for the push); settings 30 s / 60 s meet the PRD acceptance
  case. Which reading applies is a BKL decision (AR-04, decision-log section D).
- BR-ATT-004 / OQ-019: guest visits at another center work through the API when `visiting_allowed`
  is switched on (default off); the staff-web picker over other centers' students waits for a BKL
  privacy decision.
- FR-009: the focus-return clause is now tested in software; the physical pop-up case stays a
  bench check (TC-HW-010, KI-29).
- NFR-097 (Implemented, untested): CI runs the suites on every push and pull request, but no CI
  run of the release tree is recorded (KI-05).
- Per-center audit chains are active only after `audit-chains enable` on an upgraded database
  (new installations start with them). After the switch, a rollback below migration 0160 is not
  possible (section 9).
- TEST-013: SAST (CodeQL, Semgrep) and a ZAP baseline DAST job were added to CI on 2026-12-04;
  no CI run of them is recorded yet. NFR-054 / SEC-032: independent penetration test not done.
- Bangla strings beyond the research-quoted ones are drafts awaiting native review (LOC-04,
  BLK-07).
- Hosted deployment steps are records only: no host is chosen (OQ-031), so the release workflow's
  staging and production jobs print the RB-03 commands instead of deploying.
- The workspace packages are at version `0.1.0`. The release workflow requires the package
  versions to equal the tag, so `package.json`, `apps/api/package.json` and
  `apps/web/package.json` must be set to `1.0.0-rc1` in the commit that is tagged.

## 5. Compatibility and versions (OPS-004)

| Item                    | This release                                                                                                                                                                                                                                                                                                                  |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Server and station      | One semantic version shared by server and station: `1.0.0-rc1` (`docs/ops/release/README.md`)                                                                                                                                                                                                                                 |
| API                     | `/api/v1`; the OpenAPI document (`apps/api/openapi.json`) is checked for drift in CI                                                                                                                                                                                                                                          |
| Station event formats   | First release: there is no earlier station format to accept yet. From the next release on, the server accepts the previous station formats for at least two releases                                                                                                                                                          |
| Station update manifest | `infra/release/station-versions.json` lists `0.1.0` (stable, pilot, `min_supported`); it must list `1.0.0-rc1` on the pilot channel before stations take this build                                                                                                                                                           |
| Database                | Expand-then-contract migrations (last: `0202`; 0200-0202 are expand-only: a nullable column, a widened CHECK, an index and two settings); the previous image runs on the new schema, so rollback is a redeploy of the previous image. One exception: after `audit-chains enable` no release older than migration 0160 can run |

## 6. BKL approval (workflow change)

This is the first release: it introduces the whole attendance workflow at the centers, so it is a
workflow-changing release and needs BKL approval before it is deployed to a pilot center (OPS-004,
DOC-048 REL-04, `docs/product/change-control.md`). **No approval is recorded yet**; the approvers
are not named (OQ-043, BLK-09). These notes go to BKL before any deployment (DOC-048 REL-03).

## 7. BKL-pending decisions and the defaults this release uses

No BKL decision has been recorded yet (`docs/product/decision-log.md`). Every provisional value is
a setting with the default below and changes without a code release.

| Decision               | Default in this release                                                                                      | Where it changes                                                                                  |
| ---------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| DEC-005 interpretation | Debounce 2 s, arrival guard 5 min, departure guard 2 min, day close 00:00 local                              | Settings `debounce_ms`, `arrival_guard_s`, `departure_guard_s`, `day_close_local`, `max_stay_min` |
| DEC-006 child feedback | Bangla first, short name shown about 3 s                                                                     | Settings `confirmation_mode`, `confirmation_display_ms`, `language_order`                         |
| DEC-007 roles          | Seven provisional roles, deny by default                                                                     | `packages/contracts/src/permissions.ts`                                                           |
| DEC-008 MFA            | MFA for HQ Admin, Technical Admin, Center Lead, Auditor, exports and approvals                               | `permissions.ts` (`requiresMfa`)                                                                  |
| DEC-009 hosting        | No production environment; infrastructure region-agnostic                                                    | Infra; OQ-031 and counsel                                                                         |
| DEC-011/012 backup     | PITR 7 days, nightly encrypted dump (35/12/12), monthly isolated copy; RPO 15 min / RTO 4 h as drill targets | Infra                                                                                             |
| DEC-017 codes          | Opaque random card codes (>= 64 bits) where worksheets carry no student code                                 | Process (OQ-001, OQ-039)                                                                          |
| DEC-019 multi-visit    | Policy P2                                                                                                    | Setting `multi_visit_policy`, `reentry_gap_s`                                                     |
| DEC-020 day close      | Local midnight; Incomplete; no invented departure                                                            | Setting `day_close_local`                                                                         |
| DEC-021 corrections    | Authority by role and age of the record                                                                      | `packages/domain/src/corrections.ts`; settings `correction_undo_s`, `staff_history_days`          |
| OQ-004 offline         | Offline capture with a durable outbox kept for >= 7 days, warning at 80% of storage; server re-interprets    | Setting `offline_queue_warn_pct`; keep-time in `apps/web/src/station/core/config.ts`              |
| Others                 | All DEC-* and OQ-001..OQ-055 with their defaults                                                             | `docs/product/decision-log.md`, `docs/admin/settings-reference.md`                                |

## 8. Blockers (external)

From `project-memory/ASSUMPTIONS_AND_BLOCKERS.md`; none can be closed by engineering.

| ID     | Blocker                                                         | Blocks                                                                                      |
| ------ | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| BLK-01 | Hosting region and data residency undecided (OQ-031)            | Production and staging hosts, off-site backups, production restore drill, availability, DPA |
| BLK-02 | Real worksheets (>= 50 from >= 2 centers) not supplied          | Scanner choice, final code pattern, bench test (G2)                                         |
| BLK-03 | Scanner bench equipment not available                           | Bench phases A-F, TEST-004 (G2)                                                             |
| BLK-04 | BKL approvals of provisional rules (B1-B10, OQ-005/021/033/055) | Final expected results of rule tests; pilot gates                                           |
| BLK-05 | Bangladesh legal counsel review                                 | Consent approach, data class, hosting abroad, retention; PGL-08                             |
| BLK-06 | Production credentials and secrets                              | Any deployment beyond staging                                                               |
| BLK-07 | Native Bangla reviewer not commissioned                         | Bangla beyond research-quoted strings; station production release                           |
| BLK-08 | Child usability rounds (centers, guardian permission, assent)   | G3, NFR-068/069, TEST-008/009                                                               |
| BLK-09 | Pilot centers, dates and gate signatories (OQ-009/043/044)      | G5, UAT (TEST-014), reconciliation (OPS-028)                                                |
| BLK-10 | Center PC/OS/browser/network survey                             | Supported configuration matrix (NFR-087)                                                    |
| BLK-11 | Load-test tool not installed                                    | Nothing in the lab any more (Node harness in `tools/perf`); staging load tests need BLK-01  |

## 9. Deployment notes

- Database migrations run before the new API starts and are expand-then-contract; rollback is
  redeploying the previous image (RB-04, rollback rehearsed in CI within 15 minutes, NFR-093).
- **Per-center audit chains.** A new installation starts with them. On an upgraded database (with
  audit rows) run `audit-chains status`, then `audit-chains enable` with the owner connection
  (`DATABASE_MIGRATION_URL`; compose: the `migrate` service), **after** migrating and once every API
  instance runs this release and the release is accepted in the release log (OPS-003: the previous
  image stays deployable until then; never in the deploy window itself), in a quiet window. The
  switch is one-way: from then on there is no rollback below migration 0160 (fix forward). Record it
  in the release log
  (`docs/deployment/README.md`, "Audit chains"; `docs/runbooks/README.md`, "Per-center audit
  chains").
- New or newly documented variables (`docs/deployment/environment-variables.md`, `.env.example`):
  `DATABASE_POOL_ACQUIRE_TIMEOUT_MS` (default 10000) and `DATABASE_POOL_READ_ACQUIRE_TIMEOUT_MS`
  (default 3000); `OPS_METRICS_TOKEN` for the Prometheus scrape; `CREDENTIAL_PEPPER_PREVIOUS` /
  `DATA_ENCRYPTION_KEY_PREVIOUS` only during a key rotation (`rotate-keys`); `DATABASE_MIGRATION_URL`
  on the API only once `retention_purge_enabled` is on; `JOBS_ENABLED` (now also in `.env.example`)
  `true` on exactly one instance when several run. `infra/compose/generate-secrets.sh` writes
  the defaults for new compose environments; existing `api.env` files need the two pool lines added
  by hand if other values than the defaults are wanted.
- Deploy outside center hours with 48 hours' notice (OPS-005, NFR-022; provisional, OQ-054).
- Smoke after deploy: DOC-036 checks and `scripts/ops/synthetic-check.mts` (RB-03).
- The release workflow does not wait for `ci.yml`. Before approving the `production` environment,
  check that the `ci` run of the tagged commit is green, including `e2e`, `a11y`, `journeys`,
  `resilience` and `rtm-evidence`.
