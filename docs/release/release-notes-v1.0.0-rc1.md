# BKL Student Attendance System v1.0.0-rc1: release notes

| Item         | Value                                                                                                                 |
| ------------ | --------------------------------------------------------------------------------------------------------------------- |
| Version      | 1.0.0-rc1 (first release candidate; pre-release)                                                                      |
| Release type | Release candidate for staging and the pilot go-live decision (DOC-048 s.2: pilot release needs G5 + BKL sponsor)      |
| Built from   | `main` after commit `c75891e` (waves 10-15) plus the wave-16 CI and operations changes in `CHANGELOG.md` [Unreleased] |
| Status       | **Not tagged.** Not approved for pilot or production; see "Blockers" and `go-live-readiness.md`                       |
| Prepared by  | WP-J4 (Release Manager / Technical Writer), 2026-12-03; updated after waves 13-16 the same day                        |
| Requirements | OPS-004 (release notes before deployment), TEST-014 (UAT before go-live)                                              |
| Data         | Synthetic data only in every environment (SEC-042, IA-06). No real student data has been loaded anywhere.             |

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

Staff application (Bangla and English)

- Today screen with live updates over SSE, needs-attention queue and review queue.
- History, session detail, corrections with approvals and undo (original preserved), close the
  day, reporting months, paper back-entry.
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

RTM tool run on 2026-12-03 (20:10 UTC) on the working tree after commit `c75891e`, with the
uncommitted work of the agents still active at that time, plus the Playwright reports of the
suites run locally the same evening (review run of wave 16, namespace `foc`):

```
BKL_TEST_NS=foc node tools/rtm/src/cli.ts --gate --baseline tools/rtm/evidence-baseline.json ...
```

| Measure                                                   | Value                                                                                                   |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| Automated tests (vitest + Playwright reports)             | 1779: 1778 passed, 1 failed, 0 skipped                                                                  |
| Tests carrying a traceable requirement or test-case ID    | 1547                                                                                                    |
| In-scope requirements (P1 + P1P)                          | 437                                                                                                     |
| With at least one passing automated test                  | 331 (75.7%; was 312 in the first version of these notes)                                                |
| With a failing automated test                             | 1 (TEST-011, see below)                                                                                 |
| Blocked - BKL decision pending                            | 1                                                                                                       |
| Manual / bench only (HIL, usability, UAT, pilot)          | 15                                                                                                      |
| Not yet automated                                         | 89                                                                                                      |
| With at least one REG-002 test case (TEST-001)            | 437 (100%)                                                                                              |
| Core regression suites (TEST-003)                         | all eight have passing tests and none fails; restart 14/19 and permission 3/4 catalogue cases           |
| NFR-097 baseline (307 requirements with passing evidence) | 1 lost in this run (TEST-011); 25 newly passing, not yet in the baseline (among them TEST-010, NFR-080) |
| Per project (vitest)                                      | contracts 9/9, domain 227/227, api 912/912, web 497/497, tools 101/102                                  |
| Playwright                                                | journeys 19/19 (8.6 min, 2 workers); resilience 10/10 (6.0 min); accessibility see below                |

The one failure is `TC-TEST-006 D-2 scripted day` in `tools/testdata/src/generate.test.ts`: the
scripted day places arrivals 130-240 minutes before "now", so between about 00:00 and 04:00
Asia/Dhaka (18:00-22:00 UTC) its visits cross the local day close and departures are recorded as
new arrivals. It is a time-of-day defect of the test, not of the product; it passed in the earlier
runs of the day. The nightly CI schedule was moved out of that window; the test needs a fixed clock
(owner WP-E2).

Accessibility (`e2e/a11y`, TEST-010, NFR-080): the full local run audited 139 screen states with
**0 axe WCAG A/AA violations** (zero-violation gate passed); 23 of 24 tests passed. The failing test
(`station.a11y.ts`, an expected arrival recorded as a repeat) is a test-data collision with a new
spec another agent was still writing (`staff-panels.a11y.ts`, uncommitted); the station spec passes
alone (1/1). The RTM row above includes only that isolated station run.

**This run does not pass the release gate** (one failed test, one lost requirement). The candidate
may be tagged only after a CI run in which `a11y`, `journeys`, `resilience` and `rtm-evidence` are
green. No CI run of this tree is recorded yet: the workflow has not been executed on a GitHub runner
from this environment.

Other checks run for this candidate: API documentation coverage (132/132 operations documented),
generated API, settings and environment-variable references current, release documentation check
(`docs/release/check-release-notes.mjs`), `pnpm -r typecheck` clean, the CI accessibility gate's own
tests (`.github/workflows/scripts/a11y-gate.test.mts`, 6/6; the gate over the local findings: 139
screen states, 0 violations) and the environment-file checks (`infra/compose/tests/env-files.test.mts`,
8/8).

Measured performance after the wave-14 fixes (lab, `docs/qa/performance-report.md` sections 8-9;
not production evidence):

| Measure                                        | Before           | After                                                        |
| ---------------------------------------------- | ---------------- | ------------------------------------------------------------ |
| `GET /centers/{id}/today` p95 (12 months data) | 1,685 ms         | 52 ms                                                        |
| 150 concurrent Today/present reads, pool 20    | 102 x 500        | 150 x 200, p95 842 ms                                        |
| Forced pool exhaustion (pool 2)                | 112 x 500 (10 s) | 38 x 503 `database_busy` with `Retry-After`                  |
| 500 scans at one instant, p95 / p99            | 4,177 / 4,314 ms | 2,524 / 2,606 ms (per-center chains; NFR-003 200 ms not met) |
| Advisory-lock waiters during the burst         | 6.6-8.9          | 0                                                            |
| Sustained 30 scans/s, 630 dashboards, 15 min   | p95 97.5 ms      | (unchanged path)                                             |

## 4. Known limitations

From `project-memory/COMPLETENESS_AUDIT.md` (2026-12-03) and `project-memory/PROGRESS_TRACKER.md`
after waves 13-16. Closed since the first version of these notes: FR-012 (station staff mode now
needs the staff member's own sign-in), FR-034 (personal symbol built with a provisional set),
UX-024 (assisted scans sent and shown), FR-100 (unsent count on every staff screen), FR-106
(per-center default staff language), and the accessibility suite is now a CI gate (TEST-010).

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
    hardware. History over 12 months p95 about 210-220 ms (NFR-003 200 ms; NFR-008 met).
  - NFR-004 (commit time) is not measured directly (needs `pg_stat_statements` on a dedicated
    server); NFR-063 and TC-PERF-007/008 were run with 25 centers x 12 months, not 50 centers x 3
    years; NFR-007 (INP) and PERF-10 (slow network) not measured; the soak ran 15 minutes, not 10
    hours.
- Per-center audit chains are active only after `audit-chains enable` on an upgraded database
  (new installations start with them). After the switch, a rollback below migration 0160 is not
  possible (section 9).
- TEST-013: no SAST/DAST in CI yet; NFR-054 / SEC-032: independent penetration test not done.
- Bangla strings beyond the research-quoted ones are drafts awaiting native review (LOC-04,
  BLK-07).
- Hosted deployment steps are records only: no host is chosen (OQ-031), so the release workflow's
  staging and production jobs print the RB-03 commands instead of deploying.
- The workspace packages are at version `0.1.0`. The release workflow requires the package
  versions to equal the tag, so `package.json`, `apps/api/package.json` and
  `apps/web/package.json` must be set to `1.0.0-rc1` in the commit that is tagged.

## 5. Compatibility and versions (OPS-004)

| Item                    | This release                                                                                                                                                                                                                        |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Server and station      | One semantic version shared by server and station: `1.0.0-rc1` (`docs/ops/release/README.md`)                                                                                                                                       |
| API                     | `/api/v1`; the OpenAPI document (`apps/api/openapi.json`) is checked for drift in CI                                                                                                                                                |
| Station event formats   | First release: there is no earlier station format to accept yet. From the next release on, the server accepts the previous station formats for at least two releases                                                                |
| Station update manifest | `infra/release/station-versions.json` lists `0.1.0` (stable, pilot, `min_supported`); it must list `1.0.0-rc1` on the pilot channel before stations take this build                                                                 |
| Database                | Expand-then-contract migrations (last: `0170`); the previous image runs on the new schema, so rollback is a redeploy of the previous image. One exception: after `audit-chains enable` no release older than migration 0160 can run |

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
| BLK-11 | Load-test tool not installed                                    | NFR-010 load test and related performance evidence                                          |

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
