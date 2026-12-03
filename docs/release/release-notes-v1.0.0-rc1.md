# BKL Student Attendance System v1.0.0-rc1: release notes

| Item         | Value                                                                                                            |
| ------------ | ---------------------------------------------------------------------------------------------------------------- |
| Version      | 1.0.0-rc1 (first release candidate; pre-release)                                                                 |
| Release type | Release candidate for staging and the pilot go-live decision (DOC-048 s.2: pilot release needs G5 + BKL sponsor) |
| Built from   | `main` after commit `f48e2c8` plus the CI and release-evidence changes listed in `CHANGELOG.md` [Unreleased]     |
| Status       | **Not tagged.** Not approved for pilot or production; see "Blockers" and `go-live-readiness.md`                  |
| Prepared by  | WP-J4 (Release Manager / Technical Writer), 2026-12-03                                                           |
| Requirements | OPS-004 (release notes before deployment), TEST-014 (UAT before go-live)                                         |
| Data         | Synthetic data only in every environment (SEC-042, IA-06). No real student data has been loaded anywhere.        |

## 1. Scope

Phase one, standalone (no IMS connection). In scope are the 437 P1 and P1P requirements of REG-002;
the five P2/P3 requirements (FR-091, API-014, HW-018, SEC-033, SEC-034) are deferred and not built.
The full scope statement is `docs/product/release-scope.md` (baseline status: proposed, awaiting
BKL approval).

## 2. What is in this release

Capture and attendance

- Station kiosk (PWA, Chrome/Edge kiosk mode, keyboard-wedge scanner, Web Serial optional) with a
  durable offline outbox, Bangla-first child feedback, staff panel and readiness reporting.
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
- Centers and settings, users and roles (seven provisional roles, deny by default), TOTP MFA,
  break-glass, stations administration and fleet view.
- Reports (six center reports and the monthly summary export), safe exports, print view, audit
  viewer.

Security and privacy

- Center isolation in the API and in PostgreSQL row-level security; authorization matrix tested
  for every route and eight actors; CSRF; audit hash chain with digest; security event logging;
  log and error redaction.
- Data-subject requests, anonymisation and retention jobs; dormant integration boundary.

Operations

- One container image (non-root), compose files for local and staging, rolling deploy and
  rollback rehearsed in CI (NFR-093: rollback timed), backup (encrypted dump, WAL/PITR) and restore
  drills, Prometheus alert rules and runbooks RB-01..RB-15, station update channel.
- CI on every push and pull request: lint, format, typecheck, unit, API integration on
  PostgreSQL 16, OpenAPI drift, documentation checks, build, Playwright E2E, RTM evidence with the
  NFR-097 regression gate, dependency audit, secret scan, SBOM, image scan, ops checks.

## 3. Test and evidence summary (real run)

RTM tool run on 2026-12-03 (17:20 UTC) at commit `f48e2c8` with the uncommitted working tree of
the agents still active at that time (review run of WP-I1/WP-J4):

```
BKL_TEST_NS=cig node tools/rtm/src/cli.ts --gate --baseline tools/rtm/evidence-baseline.json ...
```

| Measure                                                      | Value                                                                                         |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------- |
| Automated tests (vitest: contracts, domain, api, web, tools) | 1478: 1477 passed, 1 failed, 0 skipped                                                        |
| Tests carrying a traceable requirement or test-case ID       | 1247                                                                                          |
| In-scope requirements (P1 + P1P)                             | 437                                                                                           |
| With at least one passing automated test                     | 312 (71.4%)                                                                                   |
| With a failing automated test                                | 3 (0.7%)                                                                                      |
| Blocked - BKL decision pending                               | 1                                                                                             |
| Manual / bench only (HIL, usability, UAT, pilot)             | 18                                                                                            |
| Not yet automated                                            | 103                                                                                           |
| With at least one REG-002 test case (TEST-001)               | 437 (100%)                                                                                    |
| Core regression suites (TEST-003)                            | all eight have passing tests and none fails; restart 10/19 and permission 3/4 cases automated |
| NFR-097 baseline (requirements that had passing evidence)    | 307; 2 lost in this run (FR-107, NFR-077); 7 newly passing, not yet in the baseline           |
| Per project                                                  | contracts 9/9, domain 227/227, api 778/778, web 375/375, tools 86/87                          |

The one failure is `TC-LOC-001` in `tools/i18n-audit/audit.test.ts`, a new test of another work
package that was uncommitted and still in progress during the run; FR-107 and NFR-077 are the
requirements it traces to, so the gate reports them as lost evidence. An earlier run the same day
(before the web work of another package was finished) had 43 failing web tests and 59 lost
requirements; those web tests now pass.
**This run does not pass the release gate.** The candidate may be tagged only after a CI run in
which the `rtm-evidence` job is green (no failed test, all eight core suites passing, no lost
evidence). The Playwright E2E report was not part of this local run; CI adds it.

Other checks run for this candidate: API documentation coverage (131/131 operations documented),
generated API, settings and environment-variable references current, release documentation check
(`docs/release/check-release-notes.mjs`), `pnpm audit --prod`: no known vulnerabilities.

## 4. Known limitations

From `project-memory/COMPLETENESS_AUDIT.md` (2026-12-03; 287 implemented and tested, 41
implemented but untested, 19 partial, 0 missing, 35 blocked externally, 55 manual-only):

- FR-012: station staff mode uses a PIN rather than a staff sign-in (deviation awaiting BKL).
- FR-034: confirmation mode "symbol" is accepted as a setting but no per-student symbol exists yet
  (OQ-021).
- UX-024: the assisted-scan path is built in the API but not yet sent by the station staff panel.
- NFR-080 / TEST-010: the automated accessibility suite (`e2e/a11y`) is not yet wired into CI and
  the manual keyboard/screen-reader audit is not recorded.
- NFR-001, NFR-003, NFR-004, NFR-005, NFR-010, NFR-063: no load test yet (no load tool installed,
  BLK-11); only burst smoke and query-plan reviews exist.
- TEST-013: no SAST/DAST in CI yet; NFR-054 / SEC-032: independent penetration test not done.
- Bangla strings beyond the research-quoted ones are drafts awaiting native review (LOC-04,
  BLK-07).
- Hosted deployment steps are records only: no host is chosen (OQ-031), so the release workflow's
  staging and production jobs print the RB-03 commands instead of deploying.
- The workspace packages are at version `0.1.0`. The release workflow requires the package
  versions to equal the tag, so `package.json`, `apps/api/package.json` and
  `apps/web/package.json` must be set to `1.0.0-rc1` in the commit that is tagged.

## 5. Compatibility and versions (OPS-004)

| Item                    | This release                                                                                                                                                         |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Server and station      | One semantic version shared by server and station: `1.0.0-rc1` (`docs/ops/release/README.md`)                                                                        |
| API                     | `/api/v1`; the OpenAPI document (`apps/api/openapi.json`) is checked for drift in CI                                                                                 |
| Station event formats   | First release: there is no earlier station format to accept yet. From the next release on, the server accepts the previous station formats for at least two releases |
| Station update manifest | `infra/release/station-versions.json` lists `0.1.0` (stable, pilot, `min_supported`); it must list `1.0.0-rc1` on the pilot channel before stations take this build  |
| Database                | Expand-then-contract migrations; the previous image runs on the new schema, so rollback is a redeploy of the previous image                                          |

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
- Deploy outside center hours with 48 hours' notice (OPS-005, NFR-022; provisional, OQ-054).
- Smoke after deploy: DOC-036 checks and `scripts/ops/synthetic-check.mts` (RB-03).
- The release workflow does not wait for `ci.yml`. Before approving the `production` environment,
  check that the `ci` run of the tagged commit is green, including `e2e` and `rtm-evidence`.
