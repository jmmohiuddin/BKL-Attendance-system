# Project completion report

BKL Student Attendance System, phase one (standalone). Draft prepared 2026-12-03; numbers refreshed
by the PRD audit integration pass of <!-- REFRESH -->2026-12-04 (16:41-17:35 UTC, test namespaces
`prdint` / `prdrtm`) on HEAD `6894897` plus the uncommitted PRD audit wave<!-- /REFRESH -->. The PRD
audit and its closure wave are reported in `docs/reports/prd-audit.md` (section 13).

> **How to refresh.** Every measured number is wrapped in `<!-- REFRESH -->` ... `<!-- /REFRESH -->`
> markers. A later run searches for `REFRESH`, re-runs the named command or re-reads the named file,
> and replaces the value. Numbers outside the markers are fixed facts of the registers (for example
> 437 in-scope requirements) or historical measurements that are quoted with their date.

| Item            | Value                                                                                                                                                                                                                          |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Client          | BRAC Kumon Limited (BKL)                                                                                                                                                                                                       |
| Vendor          | Nimikh                                                                                                                                                                                                                         |
| Release         | v1.0.0-rc1 (release candidate, **not tagged**, not approved for pilot or production)                                                                                                                                           |
| Built from      | `main` up to commit <!-- REFRESH -->`6894897` (2026-12-03; 38 commits, starting at `f80382e`)<!-- /REFRESH --> plus the uncommitted PRD audit wave (code, migrations 0200-0202, tests, docs, regenerated evidence and reports) |
| Verified        | <!-- REFRESH -->2026-12-04, 16:41-17:35 UTC, on HEAD `6894897` plus the PRD audit wave (section 5)<!-- /REFRESH -->                                                                                                            |
| Source baseline | v2 documentation package (DOC-000..DOC-054, QA-001, QA-002, REG-001, REG-002), Version 1.0 of 1 Dec 2026, issued for BKL review, not approved                                                                                  |
| Data            | Synthetic data only in every environment (SEC-042, IA-06)                                                                                                                                                                      |

## 1. Executive summary

- **What was built.** A central TypeScript/Fastify/PostgreSQL modular monolith with a kiosk PWA scan
  station and a bilingual (Bangla-first) staff web application. Children scan a worksheet code or an
  opaque card; the server interprets scans into arrivals, departures and visits; staff see who is
  present live, correct records without overwriting evidence, close the day, and produce reports
  and a monthly per-student summary that supports the manual AB Report. Phase one has no IMS
  connection; a dormant integration boundary (external identifiers, outbox, event contract) is in
  place.
- **Scope.** The 437 P1 and P1P requirements of REG-002 are in scope; the five P2/P3 requirements
  (FR-091, API-014, HW-018, SEC-033, SEC-034) are deferred and not built. The 12 business
  objectives (BIZ-001..BIZ-012) are accepted only through UAT and the pilot.
- **Where it stands.** No in-scope requirement is without an implementing code path (0 Missing).
  <!-- REFRESH -->314 of 437 (71.9%) are Implemented and tested with evidence from the final
  verification run; 21 implemented but untested, 8 partial, 39 blocked by an external party, 55
  manual only (final recount, section 4, after the PRD audit wave)<!-- /REFRESH -->. Every local suite passed on the release
  tree. The remaining gaps are evidence and measurement gaps, a small number of partial items, and
  work that only BKL, counsel, hardware, usability rounds or the pilot can close.
- **What is not done.** No green CI run of the release tree is recorded (all suites were run
  locally); the instant burst misses the NFR-003 target in the lab (500 scans: p95 about 2.5 s; 1,000
  scans over 50 centers: p95 5.2 s, against 200 ms); NFR-004 is met for the COMMIT statement but not
  for the whole scan transaction under the stress load; no independent penetration test, SAST/DAST
  jobs written but never run; manual accessibility (NVDA) pass
  not run; 99% of Bangla strings are drafts awaiting a native reviewer (LOC-04); hardware bench,
  child usability, UAT and the pilot cannot start until BKL supplies worksheets, centers, testers
  and decisions (BLK-01..BLK-10). The release candidate is not tagged and package versions are still
  `0.1.0`.
- **Decisions.** No BKL decision has been recorded (`docs/product/decision-log.md`,
  PROGRESS_TRACKER.md). Every provisional value is configuration with the documented default
  (IMP-019), so BKL answers change settings, not code, in most cases.

## 2. Scope delivered

### 2.1 Backend modules (`apps/api/src/modules/`)

| Module      | Main capabilities                                                                                                                                                                                                              |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| access      | Staff sign-in, server-side sessions, CSRF, TOTP MFA, password policy with breached-password list, users and roles (seven provisional roles, deny by default), break-glass, HQ account audit, per-center default staff language |
| attendance  | `POST /api/v1/scans` (single and batch), idempotency, raw scan ledger, interpretation, sessions, day close, offline replay in capture order, scan transaction ordering                                                         |
| audit       | Audit viewer, hash-chain verification, daily digests, per-center chains (migrations 0160/0161)                                                                                                                                 |
| centers     | Centers and per-center settings                                                                                                                                                                                                |
| corrections | Manual entries, convert repeat, void/replace/move, approvals, undo, reporting periods, paper back-entry                                                                                                                        |
| credentials | Worksheet codes and opaque cards, several per student, revoke/replace, keyed-hash storage                                                                                                                                      |
| devices     | Station enrolment, heartbeat, roster, readiness, silence and unsent alerts, version gate                                                                                                                                       |
| integration | Dormant boundary: external identifiers, transactional outbox, event contract                                                                                                                                                   |
| live        | Today API, present list, activity feed, attention queue, SSE stream                                                                                                                                                            |
| ops         | Health, readiness, metrics, fleet view                                                                                                                                                                                         |
| privacy     | Data-subject requests, anonymisation, retention jobs (purge off by default), consent gate                                                                                                                                      |
| reporting   | History, search, six center reports, monthly summary, safe CSV/XLSX exports, export log                                                                                                                                        |
| students    | Student register, duplicates, status, enrollments, merge, consent reference, import with dry run and reversible batches, personal symbol                                                                                       |

Core (`apps/api/src/core/`): audit, auth, crypto, db (pool, migrations runner, RLS), errors
(problem+json, 503 with Retry-After), health, http, idempotency, jobs, live, logging, rbac,
settings, time. Shared packages: `packages/domain` (pure rules engine, 36 BR-ATT rules) and
`packages/contracts` (types, permissions, i18n catalogue, problem catalogue).

API surface: <!-- REFRESH -->132 operations on 113 paths in `apps/api/openapi.json`, 132/132 documented in `docs/api/`<!-- /REFRESH -->.

### 2.2 Screens (`apps/web/src/`)

- **Station (kiosk PWA)**: child states S0-S12 (ready, processing, arrival, departure, repeat,
  ask your teacher, not saved, staff, and related states), confirmation modes generic / short name /
  personal symbol, staff panel entered with the staff member's own sign-in, assisted scans,
  readiness and diagnostics, keyboard-wedge scanner with optional Web Serial, IndexedDB outbox with
  restart recovery, update prompt.
- **Staff application** (feature folders under `apps/web/src/staff/features/`): Today, History and
  session detail, Corrections, Approvals, Review queue, Close the day, Reporting periods, Paper
  back-entry, Students (with codes, symbol picker, import), Imports, Reports (with print view and
  exports), Devices/Stations, Users and roles, Settings, Audit viewer, Privacy, Operations, Admin;
  plus sign-in, help and the shell (language switch, idle timeout, offline/unsent banner).

### 2.3 Database migrations (`apps/api/migrations/`)

<!-- REFRESH -->30<!-- /REFRESH --> forward-only, expand-then-contract SQL migrations, last
<!-- REFRESH -->`0202_presence_visiting_settings.sql`<!-- /REFRESH -->:

`0001_foundation`, `0002_reference`, `0003_evidence_derived`, `0004_access_ops`,
`0005_privileges_rls`, `0006_seed`, `0010_attendance_core`, `0020_students_credentials`,
`0030_devices_live`, `0031_live_read_paths`, `0040_corrections_audit`, `0041_corrections_paper_idx`,
`0050_reporting`, `0051_reporting_unresolved_idx`, `0060_privacy_ops`, `0061_privacy_request_unique`,
`0080_session_last_closed_idx`, `0100_station_version_gate`, `0120_attention_pending_approval`,
`0130_key_rotation`, `0140_staff_default_locale`, `0141_student_symbol`,
`0142_master_record_metadata`, `0160_audit_center_chains`, `0161_audit_chain_rls`,
`0170_anonymise_symbol`, `0180_session_center_arrival_idx`, `0200_scan_ledger_completeness`,
`0201_raw_scan_offline_recorded_idx`, `0202_presence_visiting_settings`.

### 2.4 Command-line tools

| Tool                                   | Purpose                                                                                                                                        |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `apps/api/src/cli/bootstrap-admin.ts`  | Create the first HQ administrator                                                                                                              |
| `apps/api/src/cli/audit-chains.ts`     | `status` / `enable` per-center audit chains (one-way switch)                                                                                   |
| `apps/api/src/cli/rotate-keys.ts`      | Zero-downtime pepper and data-key rotation with resumable re-key job (OPS-012)                                                                 |
| `apps/api/src/cli/openapi-generate.ts` | Regenerate `openapi.json` (CI checks drift)                                                                                                    |
| `tools/rtm`                            | Requirements traceability from test reports; NFR-097 regression gate                                                                           |
| `tools/testdata`                       | Synthetic data scenarios (D-1, `large`, H-1..H-6), schema-compatibility checks                                                                 |
| `tools/perf`                           | Load, burst, SSE, soak and lock-profile harness                                                                                                |
| `tools/pilot`                          | Pilot paper-register reconciliation and peak-interval tools                                                                                    |
| `tools/i18n-audit.mjs`                 | Bangla/English catalogue audit                                                                                                                 |
| `scripts/ops/*`                        | Rolling deploy, stack smoke, restore and PITR drills, synthetic check, audit-chain verification, station manifest, release notes, ops exporter |
| `docs/*/generate-*.mjs`, `check-*.mjs` | Generated API, settings and environment references; documentation and release-notes gates                                                      |

## 3. Architecture summary

Source: `project-memory/ARCHITECTURE_DECISIONS.md` (IMP-001..IMP-020) and
`project-memory/INTEGRATION_CONTRACTS.md`.

- **Stack**: TypeScript on Node.js 22 (Fastify 5), pnpm monorepo (`apps/api`, `apps/web`,
  `packages/contracts`, `packages/domain`), PostgreSQL 16 via raw SQL (`pg`), zod 4 with generated
  OpenAPI 3.1, React 19 + Vite + React Router (IMP-001..IMP-004, IMP-014).
- **Integrity**: one scan = one database transaction (IMP-010); append-only ledger with triggers
  refusing UPDATE/DELETE (IMP-009); corrections as new records; audit row in the same transaction,
  hash-chained per center with daily digests.
- **Isolation**: center scope enforced in the application and by PostgreSQL row-level security as
  defence in depth; out-of-scope objects return 404 (IMP-008).
- **Station**: per-device bearer credential limited to scans, heartbeat and own-center roster
  (IMP-007); durable offline outbox; the interpretation engine is a pure function shared with the
  station for provisional feedback only (IMP-011).
- **Live**: SSE with replay and LISTEN/NOTIFY fan-out for several API instances (IMP-012).
- **Jobs**: database-backed queue for day close, retention, digests and summaries (IMP-013).
- **Deployment**: one container image, compose for local and staging, Caddy edge serving the web
  build, GitHub Actions CI and release workflows; hosting region open (IMP-018, BLK-01).
- **Configuration**: provisional business values are per-center or system settings (IMP-019).

## 4. Requirement coverage

Source: final recount on the release tree, `project-memory/COMPLETENESS_AUDIT.md` section 10,
generated by `python3 project-memory/tools/final_status.py` (`--check`: up to date). **Per-requirement
status with evidence for all 454 REG-002 requirements: `docs/reports/requirements-status-appendix.md`**
(deliverable 15). Starting point: the section 7 register (437 rows, audit of commit `c1f3dfe` with
the section 8 reviewer corrections) plus the section 9 gap closures and later commits, each change
recorded with its reason and evidence.

Rule: a requirement moves to Implemented and tested only when a test carrying its ID, or a REG-002
test case linked to it, passed in a report of the final verification run (a report counts when its
run started after the HEAD commit at 22:44 UTC). Journeys, accessibility and resilience were re-run
on HEAD; only the shared Playwright report (16:06 UTC, `e2e/tests`) is older and upgrades nothing on
its own. Exception carried over
from section 1: 12 rows keep Implemented and tested on evidence the RTM does not trace (shell tests
NFR-041 and NFR-044; docs-gate tests NFR-088 and FR-109; `openapi:check` NFR-098; unit tests that
do not carry the ID: NFR-076, NFR-095, OPS-017, SEC-014, SEC-035, SEC-043; and TEST-002, whose own
test passes but which the RTM lists as Blocked by design of the marker). In `RTM_EVIDENCE.md` these
12 are Not automated or Blocked, not Pass. Their cited tests passed in the final run or were re-run
by the independent review (`test-retention.sh` 20/20, `test-job-status.sh` 16/16, docs tests 30/30,
`openapi:check` up to date).

| Status                | Count                                | Share of 437                           | Section 1 (audit)                   |
| --------------------- | ------------------------------------ | -------------------------------------- | ----------------------------------- |
| Implemented+tested    | <!-- REFRESH -->314<!-- /REFRESH --> | <!-- REFRESH -->71.9%<!-- /REFRESH --> | 287                                 |
| Implemented, untested | <!-- REFRESH -->21<!-- /REFRESH -->  | <!-- REFRESH -->4.8%<!-- /REFRESH -->  | 41                                  |
| Partial               | <!-- REFRESH -->8<!-- /REFRESH -->   | <!-- REFRESH -->1.8%<!-- /REFRESH -->  | 19                                  |
| Missing               | <!-- REFRESH -->0<!-- /REFRESH -->   | <!-- REFRESH -->0.0%<!-- /REFRESH -->  | 0                                   |
| Blocked-external      | <!-- REFRESH -->39<!-- /REFRESH -->  | <!-- REFRESH -->8.9%<!-- /REFRESH -->  | 35                                  |
| Manual-only           | <!-- REFRESH -->55<!-- /REFRESH -->  | <!-- REFRESH -->12.6%<!-- /REFRESH --> | 55                                  |
| **Total in scope**    | **437**                              | 100%                                   | 437                                 |
| Deferred (P2/P3)      | 5                                    | not counted                            | FR-091, API-014, HW-018, SEC-033/34 |
| Business-level (BIZ)  | 12                                   | not counted                            | accepted through UAT and the pilot  |

- By type, Implemented and tested / in scope: <!-- REFRESH -->BR-ATT 36/36, FR 112/114, API 19/19,
  DATA 22/24, SEC 27/42, UX 24/30, NFR 57/109, OPS 9/28, TEST 6/16, HW 2/19<!-- /REFRESH -->. By
  phase: <!-- REFRESH -->P1 295/394, P1P 19/43<!-- /REFRESH -->.
- Status changes against section 1: <!-- REFRESH -->34 (19 untested -> tested, incl. NFR-079 and
  OPS-007 after the journeys re-run and API-009 after the PRD audit wave; 9 partial -> tested; 3
  partial -> blocked: NFR-005, NFR-006, UX-012; 1 untested -> blocked: NFR-007, measured in the lab,
  slowest center PC needed (BLK-10); 1 untested -> partial: NFR-046; 1 tested -> untested: NFR-097.
  The PRD audit wave closed the three other downgrades of the independent evidence review: FR-028
  and BR-ATT-031 (per-scan clock offset, KI-27) and FR-009 (focus guard tests) are Implemented and
  tested again)<!-- /REFRESH -->.
- Software-actionable items left (Partial + Implemented, untested): <!-- REFRESH -->29 (60 in
  section 1)<!-- /REFRESH -->. Many of the 21 untested rows are checks that only run in CI or on a
  host (staging smoke, promtool/amtool, TLS scan) or process rows; the list with reasons is section 2
  of the appendix.

**Not met, and why** (the 8 Partial rows):

| ID                | Why it is not met                                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| NFR-001, NFR-003  | Instant burst: p95 about 2.5 s (500 scans) and 5.2 s (1,000 scans, 50 centers) against 200 ms (KI-01); needs a production-sized host |
| NFR-004           | COMMIT statement meets p95 50 / p99 150 ms; the whole scan transaction under the stress run does not (p95 147, p99 200 ms)           |
| NFR-046           | HQ Viewer accounts are not forced to use MFA (KI-16; requirement "Proposed", BKL decision)                                           |
| NFR-080, TEST-010 | Automated accessibility gate passes; NVDA pass and the DOC-042 manual keyboard checklist are not done (KI-12)                        |
| UX-023            | Remaining step targets need usability task timing (TEST-009, BLK-08)                                                                 |
| TEST-013          | SAST (CodeQL, Semgrep) and DAST (ZAP baseline) jobs are in CI but have never run (KI-09, KI-05); pen test external (KI-10)           |

Independent evidence review (2026-12-03, after the recount): 59 rows were checked against the
REG-002 text and the cited tests (all 27 SEC rows marked Implemented and tested, 13 FR, 10 NFR, 10
DATA/API, plus 12 Blocked/Deferred/Manual rows). Four statuses were downgraded: FR-028 and BR-ATT-031
to Partial (KI-27; closed again in the PRD audit wave, section 14); FR-009 to Implemented, untested (focus loss is reported, but no test
asserts that focus returns to the scan input within 1 s; REG-002 validates it on the HIL bench,
TC-HW-010, BLK-03; the focus-return clause is now tested, section 14); NFR-097 to Implemented, untested (its validation is CI records and no CI run of
the release tree is recorded, KI-05). For SEC-007, SEC-013, SEC-043, NFR-047, FR-112 and API-016 the
status stands, but the appendix had cited REG-002-linked tests that do not prove the requirement; the
evidence cell now names the tests that do. The appendix evidence cell lists the first two traced tests
automatically; a test traced only through a linked REG-002 test case is not by itself proof of the
acceptance text.

Automated-evidence view (RTM tool, PRD audit integration run, `project-memory/RTM_EVIDENCE.md`
generated 2026-12-04 17:32 UTC):
<!-- REFRESH -->343 of 437 (78.5%) in-scope requirements have at least one passing automated test (342 at `d7df087`); 0 have a failing test; 1 is Blocked - BKL decision pending; 15 are manual/bench only; 78 not yet automated; 437/437 have a REG-002 test case (TEST-001). 1,932 automated tests, all passed, 0 skipped; 1,702 carry a traceable ID. NFR-097 gate: rc=0, none lost; baseline refreshed from 342 to 343 requirements (NFR-007 pinned, from the review suite) and the gate re-run: rc=0<!-- /REFRESH -->.

The RTM count is higher than the audit count because the RTM credits any passing test that carries
a requirement ID, while the audit also asks whether the test proves the acceptance text. For example,
the lab performance tests of NFR-001/003/004 pass, but the targets are not met at the instant burst,
so the audit keeps them Partial. The two sets do not nest: 12 audit rows counted as Implemented and
tested are not Pass in the RTM (the exception listed under the rule above).

Of the 36 attendance business rules (BR-ATT), <!-- REFRESH -->36 are implemented and tested
(36/36); BR-ATT-031 closed by the per-scan clock offset (KI-27 fixed)<!-- /REFRESH -->. Acceptance evidence recorded by QA for sign-off:
<!-- REFRESH -->0<!-- /REFRESH --> (PROGRESS_TRACKER.md; G1 not passed).

## 5. Test evidence

PRD audit integration run, 2026-12-04 16:41-17:35 UTC, HEAD `6894897` plus the uncommitted PRD audit
wave, `BKL_TEST_NS=prdint` (direct runs) and `prdrtm` (RTM run), PostgreSQL 16 local (every suite
below re-run on that tree). All commands below exited 0. Logs were kept in the run's private scratch directory; the
Playwright and vitest JSON reports are in `e2e/test-results/` and `test-results/rtm/` (git-ignored).

| Suite                                                    | Tests                                                                                                                                                    | Result                                                                                                                                                                                                                                                                                                                                                                                                            | Command / source                                                |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| API unit and integration (vitest, PostgreSQL 16)         | <!-- REFRESH -->985 in 82 files<!-- /REFRESH -->                                                                                                         | <!-- REFRESH -->985/985 passed<!-- /REFRESH -->                                                                                                                                                                                                                                                                                                                                                                   | `BKL_TEST_NS=prdint vitest run` in `apps/api`                   |
| of which security tests (`apps/api/src/security-tests/`) | <!-- REFRESH -->230 in 9 files<!-- /REFRESH -->                                                                                                          | <!-- REFRESH -->230/230 passed<!-- /REFRESH -->                                                                                                                                                                                                                                                                                                                                                                   | `test-results/rtm/vitest-apps_api.json`                         |
| Web (vitest, station and staff)                          | <!-- REFRESH -->539 in 46 files<!-- /REFRESH -->                                                                                                         | <!-- REFRESH -->539/539 passed (run inside `tools/rtm`; 536/536 in the direct run before this pass added 3 tests)<!-- /REFRESH -->                                                                                                                                                                                                                                                                                | `vitest run` in `apps/web`                                      |
| Domain rules engine                                      | <!-- REFRESH -->230 in 9 files<!-- /REFRESH -->                                                                                                          | <!-- REFRESH -->230/230 passed<!-- /REFRESH -->                                                                                                                                                                                                                                                                                                                                                                   | `packages/domain`                                               |
| Contracts                                                | <!-- REFRESH -->9 in 1 file<!-- /REFRESH -->                                                                                                             | <!-- REFRESH -->9/9 passed<!-- /REFRESH -->                                                                                                                                                                                                                                                                                                                                                                       | `packages/contracts`                                            |
| Tools (rtm, testdata, pilot, perf)                       | <!-- REFRESH -->110 in 13 files<!-- /REFRESH -->                                                                                                         | <!-- REFRESH -->110/110 passed<!-- /REFRESH -->                                                                                                                                                                                                                                                                                                                                                                   | `BKL_TEST_NS=prdint vitest run --config tools/vitest.config.ts` |
| E2E journeys (Playwright, real stack)                    | <!-- REFRESH -->21<!-- /REFRESH -->                                                                                                                      | <!-- REFRESH -->21/21 passed, 0 skipped (9.5 min, 17:20 UTC; own scratch database, dropped afterwards). The first run of this pass failed 20/21: `close-day.spec.ts` still waited for the old browser-only "leave for review"; the spec now follows the recorded flow (reason, server audit). Review suite (`e2e/review`): 2/2 (E-23 station display 14 states; NFR-007 INP p75 32 ms at 4x CPU)<!-- /REFRESH --> | `docs/qa/e2e-report.md`                                         |
| Accessibility (Playwright + axe)                         | <!-- REFRESH -->24; 138 screen states (118 staff, 20 station)<!-- /REFRESH -->                                                                           | <!-- REFRESH -->24/24 passed (7.6 min, 16:58 UTC); 0 axe WCAG A/AA violations (CI gate script over the findings files: pass)<!-- /REFRESH -->                                                                                                                                                                                                                                                                     | `docs/qa/accessibility-report.md`                               |
| Resilience (Playwright, API/DB/station faults)           | <!-- REFRESH -->10<!-- /REFRESH -->                                                                                                                      | <!-- REFRESH -->10/10 passed (6.2 min, 17:03 UTC; web built from the working tree); power cut 50 trials, 0 confirmed-but-missing, 0 duplicated<!-- /REFRESH -->                                                                                                                                                                                                                                                   | `docs/qa/resilience-report.md`                                  |
| Backup, ops and monitoring checks                        | <!-- REFRESH -->retention 20, job-status 16, ops scripts 15, CI scripts 6, env files 8, docs gates 30; monitoring validation 0 problems<!-- /REFRESH --> | <!-- REFRESH -->all passed<!-- /REFRESH -->                                                                                                                                                                                                                                                                                                                                                                       | `infra/*/tests/`, `scripts/ops/tests/`, `docs/*/*.test.mjs`     |

Static and documentation checks (re-run in the PRD audit integration pass; docs tests 30/30, CI
script tests 6/6): `pnpm -r typecheck`, `tsc` for `e2e/` and `tools/`,
`pnpm -r build`, `npx eslint .`, `npx prettier --check .`, `openapi:check` ("openapi.json is up to
date"), `docs/api/check-openapi-coverage.mjs` (<!-- REFRESH -->132/132 operations documented<!-- /REFRESH -->),
`docs/release/check-release-notes.mjs`, and the `--check` mode of the three generated references
(environment, settings, API): all passed. RTM gate
(`node tools/rtm/src/cli.ts --baseline tools/rtm/evidence-baseline.json --gate`): rc=0, no gate
problems, no baseline requirement lost.

Notes:

- **No green CI run of the release tree is recorded.** The CI workflow (`.github/workflows/ci.yml`:
  static, docs, unit, api-integration, build, e2e, a11y, journeys, resilience, rtm-evidence,
  security, image, ops) has not been executed on a GitHub runner from this environment. Every result
  above is a local run.
- The earlier final pass changed test names only (committed in `d7df087`): 8 a11y test titles (16
  of the 24 tests in the run, one per language) now spell out `TC-ACC-001` ... `TC-ACC-008` instead
  of the range `TC-ACC-001..008`, which the RTM ID matcher read as TC-ACC-001 only; and the journeys
  `JRN_DIR` path handling (`e2e/journeys/support/env.ts`). This re-run on HEAD changed only the
  journeys harness: `--list` no longer writes the JSON report (`e2e/journeys/playwright.config.ts`).
- Load-sensitive station tests: `controller.test.ts` TC-CHD-012 failed once on a loaded machine
  (21:47 UTC run, 519/520) and `confirmTimingRun.test.ts` measures wall-clock timing (NFR-002). Both
  passed in the final run on HEAD (and twice on `78c29b2`). Both were rewritten to wait on the
  condition in the PRD audit wave (KI-25 fixed).
- Smoke checks SMK-01..SMK-10 are automated; SMK-11/12 are manual (`docs/qa/smoke-checklist.md`).
- Restore drills ran on synthetic data on a single local server
  (`docs/ops/restore/drill-records/`), not on a clean machine or production host.
- Test cases in the DOC-021 catalogue: 355; core regression suites (TEST-003): all eight passing,
  <!-- REFRESH -->restart 16/19 and permission 4/4<!-- /REFRESH --> catalogue cases automated.

## 6. Performance results

Source: `docs/qa/performance-report.md`, latest section 10 (2026-12-03, 20:56-21:36 UTC, history
fix `e9e4f6e` with index 0180, NFR-005 lookup benchmark, NFR-004 commit profiler) and sections 8-9
(wave-14 fixes F-1, F-2, F-3). The station figures come from the final resilience run (22:03 UTC,
`TC-PERF-001` annotation). **Lab only** (4 shared vCPUs, PostgreSQL defaults, load generator on the
same host; 25 centers x 12 months of synthetic data). DOC-039 entry criteria are not met, so no
result is claimed as production evidence. The performance runs were not repeated in the final
verification pass.

| Target                                           | Requirement          | Lab result                                                                                                                                                                                                                                                                | Met in lab?                                                                        |
| ------------------------------------------------ | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Station confirm online p95 1.0 s / p99 2.0 s     | NFR-001              | <!-- REFRESH -->final resilience run, 30 scans: p95 33 ms, p99 39 ms<!-- /REFRESH -->                                                                                                                                                                                     | Yes for one station (hardware video method still required); burst row below is not |
| Station confirm from queue p95 0.3 s / p99 0.5 s | NFR-002              | <!-- REFRESH -->final resilience run, 30 scans: p95 7 ms, p99 12 ms (recorded, not asserted)<!-- /REFRESH -->                                                                                                                                                             | Yes (30 fps check on hardware manual)                                              |
| Scan API p95 200 ms / p99 500 ms, sustained      | NFR-003              | <!-- REFRESH -->25 centers x 20 arrivals over 120 s: p95 52 ms; 30 scans/s for 15 min with 630 dashboards: p95 97.5 ms, 0 errors in 27,000<!-- /REFRESH -->                                                                                                               | Yes                                                                                |
| Scan API, 500 scans at one instant               | NFR-003              | <!-- REFRESH -->p95 about 2.5 s (2,457-2,590 ms in s.9; 2,558 ms in s.10) after per-center audit chains; was about 4.2 s. 1,000 scans over 50 centers (s.12): p95 5.2 s with 1 process, 5.4-5.9 s with 2-3 processes on the shared 4-vCPU host, 0 errors<!-- /REFRESH --> | **No** (CPU-bound on the lab host; more API processes need a bigger host, BLK-01)  |
| Today screen read                                | NFR-003              | <!-- REFRESH -->p95 52 ms (was 1,685 ms before F-1)<!-- /REFRESH -->                                                                                                                                                                                                      | Yes                                                                                |
| History 12 months / search by code               | NFR-003 / NFR-008    | <!-- REFRESH -->first page p95 15.0-15.5 ms, next page 14.0-14.8 ms, code search 18.9-20.2 ms, name search 46.6-53.6 ms (was 208-277 ms)<!-- /REFRESH -->                                                                                                                 | **Yes** (NFR-003 now met for history; NFR-008 met; 3-year check EXPLAIN only)      |
| DB commit p95 50 ms / p99 150 ms                 | NFR-004              | <!-- REFRESH -->COMMIT statement p95 3.1-15.4 ms, p99 6.6-54.1 ms; whole scan transaction: burst p95 33 / p99 55 ms, stress p95 147 / p99 200 ms<!-- /REFRESH -->                                                                                                         | COMMIT **yes**; whole transaction at the burst yes, **under stress no**            |
| Student/credential lookup p95 50 ms              | NFR-005              | <!-- REFRESH -->50,000 credentials: sequential p95 7.5-8.0 ms; 25 leads at once client p95 52.3-59.7 ms, server 97.8-98% <= 50 ms<!-- /REFRESH -->                                                                                                                        | Sequential yes; **borderline at 25 concurrent** (client side)                      |
| Scan to dashboard p95 5 s / p99 10 s             | NFR-006              | <!-- REFRESH -->p95 109 ms, 680,400/680,400 events delivered to 630 SSE clients<!-- /REFRESH -->                                                                                                                                                                          | Yes (lab)                                                                          |
| Staff interaction INP                            | NFR-007              | Not measured                                                                                                                                                                                                                                                              | **Not measured**                                                                   |
| Monthly summary 10 s                             | NFR-009              | <!-- REFRESH -->p95 19.6 ms<!-- /REFRESH -->                                                                                                                                                                                                                              | Yes                                                                                |
| 30 scans/s sustained, no degradation             | NFR-010              | <!-- REFRESH -->15 min soak, no memory or connection growth<!-- /REFRESH -->                                                                                                                                                                                              | Yes for 15 min; 10-hour soak not run                                               |
| 50 centers x 3 years data                        | NFR-063              | Run with 25 centers x 12 months only                                                                                                                                                                                                                                      | **Not run** at target size                                                         |
| 150 concurrent staff reads, pool 20              | NFR-003, API-002     | <!-- REFRESH -->150 x 200, p95 842 ms (was 102 x 500)<!-- /REFRESH -->                                                                                                                                                                                                    | Errors fixed; p99 500 ms not met at this burst                                     |
| Overload behaviour                               | API-002, DOC-039 s.8 | 503 with Retry-After (`database_busy` / `database_unavailable`) instead of 500                                                                                                                                                                                            | Yes                                                                                |
| Day close for 25 centers                         | BR-ATT-018/019       | <!-- REFRESH -->2,142 open sessions closed in 12.5 s<!-- /REFRESH -->                                                                                                                                                                                                     | Yes                                                                                |

**Not met, and why.** (1) NFR-003 at the 500-scan instant burst: p95 about 2.5 s (2,558 ms in the
section 10 run) against 200 ms; the limit is the single API process and its pool of 20
(`Client:ClientRead` 12-15 of 20 backends, database work about 10 ms per scan); it needs several API
instances, measured on production-sized hardware (KI-01). (2) NFR-004 read as the whole scan
transaction under the stress run (500 at once, then up to 200 scans/s): p95 147 / p99 200 ms, for
the same reason plus the commit-time NOTIFY lock (KI-03). (3) NFR-005 under 25 simultaneous
lookups: client p95 52-60 ms, again waiting for the single Node process; met sequentially and at the
server (KI-26).

Open performance work: the three items above on production-sized hardware; NFR-007 INP; PERF-10
slow network; 10-hour soak; 50 centers x 3 years (NFR-063; 3-year history check was EXPLAIN only).
k6/Locust are not installed; the Node harness in `tools/perf` replaces them for lab runs, so BLK-11
no longer blocks lab measurements (staging runs need BLK-01).

### Resilience (final run)

Source: `docs/qa/resilience-report.md`; report `e2e/test-results/resilience/results.json`
(2026-12-03 22:55 UTC, HEAD `d7df087`, API built from the same sources). <!-- REFRESH -->10/10 passed in 6.0 min,
with the API-002 test enabled (database unreachable answers 503 with `Retry-After`). API crash
mid-batch and lost sync answers: every scan recorded exactly once after replay; database link refused
and black-holed: 503 problem, recovery without loss; station clock 10 minutes fast measured by the
heartbeat; offline scans confirmed from the queue, kept across a restart and synced once; power-cut
fault injection 50 trials (30 during the write, 20 after confirmation): 50 recorded on the server,
0 confirmed-but-missing, 0 duplicated<!-- /REFRESH -->. The power cut is simulated in the browser;
the hardware power-loss bench (TEST-006 HIL, TC-HW-016) is still required.

## 7. Security

Sources: `docs/security/security-test-report.md`, `asvs-checklist.md`, `threat-model.md`.

- <!-- REFRESH -->230<!-- /REFRESH --> automated security tests in <!-- REFRESH -->9<!-- /REFRESH -->
  files, all passing in the final run (the security test report still quotes 222 in 8 files); the
  authorization matrix covers every registered route (<!-- REFRESH -->131<!-- /REFRESH --> API routes
  at the time of the report) for 8 actors in own and other center: zero unexpected allows; a route
  without a matrix rule fails the build.
- Six findings fixed in core code with regression tests (F-01..F-06). Dependency advisories D-01
  (zod, high) and D-02 (uuid via exceljs, moderate) were fixed in commit `8400ebd`.
- Controls in place: center isolation in the API and PostgreSQL RLS (35 RLS tables at migration 0142,
  table-driven test), append-only ledger and audit, per-center audit hash chains with digests,
  Argon2id passwords, TOTP MFA for privileged roles, breached-password list, CSRF, idle and absolute
  session limits, log and error redaction, keyed-hash plus encrypted credential storage, key and
  pepper rotation, security event logging and alert rules.
- CI security jobs: dependency audit, secret scan (gitleaks), SBOMs, container image scan (trivy).
- **Not done**: independent penetration test (NFR-054, SEC-032; DOC-048 PRD-08, external, quote
  required); SAST/DAST in CI (TEST-013: no CodeQL/semgrep/ZAP job in `ci.yml`); edge rate limiting
  and WAF (SEC-023, O-01, infrastructure, needs a host).
- **Off-system audit digest storage** (FR-103, SEC-029): the daily digest is stored in the database
  and its off-system copy is written as a structured log line only; no object store or e-mail
  target is configured. Needs a host and a BKL-approved destination (BLK-01).

## 8. Accessibility

Source: `docs/qa/accessibility-report.md`. Target WCAG 2.2 AA (DOC-042).

- Automated suite `e2e/a11y`, final run 2026-12-03 23:01 UTC on HEAD `d7df087`:
  <!-- REFRESH -->24 passed, 0 failed (7.0 min); 138 screen states (118 staff in Bangla and English,
  of which 62 inner-panel states, and 20 station); 0 axe WCAG 2.0/2.1/2.2 A and AA violations (CI
  gate script `a11y-gate.mts` over the 138 findings files: pass); 3,014 keyboard stops walked with
  no trap<!-- /REFRESH -->; reflow at 200% and 400% with no horizontal scroll; token contrast pairs
  pass; Bangla conjunct shaping verified. It runs in CI with a zero-violation gate (TEST-010,
  NFR-080). Six defects found by the suite were fixed (accessibility report s.5).
- Inner History/Corrections/Paper/Reports panels (A11Y-06) are now covered by
  `staff-panels.a11y.ts`.
- **Open, needs people**: NVDA screen-reader pass (TC-ACC-007), manual DOC-042 checklist and
  task-based keyboard pass, native font check on center PCs (A11Y-05). Header center name truncated
  at 320 px and Bangla names not marked `lang="bn"` in the English UI (A11Y-01, A11Y-02, KI-13).
  NFR-080 and TEST-010 therefore stay Partial.

## 9. Localisation

Source: `docs/content/catalogue-audit.md`, `glossary.md`, `style-guide.md`.

- Catalogue (`node tools/i18n-audit.mjs --json`, final pass, catalogue version `2026-12-03.3`, re-run in the PRD audit pass):
  <!-- REFRESH -->2,271 keys in English and Bangla; 0 missing, 0 placeholder mismatches, 0 blocking
  findings<!-- /REFRESH -->. The written audit `docs/content/catalogue-audit.md` was regenerated
  with `--write` on the release tree and shows the same figures.
- **Bangla drafts need native review (LOC-04).** Only <!-- REFRESH -->7<!-- /REFRESH --> Bangla
  strings are quoted from the research (DOC-052); <!-- REFRESH -->2,257 (99.4%)<!-- /REFRESH --> are
  drafts. The catalogue status is Draft until a native Bangla reviewer (BLK-07, OQ-022) reviews them
  and, for child-facing text, until the child usability round. The Bangla staff manual and quick
  guide are drafts for the same reason.
- Formats: times stored in UTC, displayed in Asia/Dhaka; Bangla AM/PM and month names must come from
  the reviewer (MI-002).

## 10. Operations and deployment readiness

- **Built**: one non-root container image; compose for local, staging and monitoring; Caddy edge;
  rolling deploy and rollback rehearsed and timed in CI (NFR-093); release workflow with immutable
  image tag and digest, release-notes gate and manual production approval; backup (encrypted dumps,
  WAL/PITR, retention 35/12/12, monthly isolated copy) with restore and PITR drill scripts; Prometheus
  alert rules with a runbook per alert (RB-01..RB-15); station update channel and version gate;
  key rotation tooling.
- **Documentation**: `docs/deployment/` (guide and environment-variable reference), `docs/ops/`
  (environments, backup, restore, monitoring, incident, maintenance, release, security, service
  report), `docs/runbooks/`, `docs/admin/` (settings reference), `docs/station/` (PC set-up, kiosk
  hardening, scanner configuration, commissioning, replacement).
- **Not ready**: no host is chosen (OQ-031, BLK-01), so the staging and production deploy jobs print
  the RB-03 commands instead of deploying; no production credentials or key holders (BLK-06,
  OQ-034); support tier and helpdesk owner open (OQ-008, OQ-035); package versions still `0.1.0` and
  the station manifest must list `1.0.0-rc1` before tagging; no defect tracker (DOC-047, PRD-03).
- **Go-live gates** (`docs/release/go-live-readiness.md`): G1 Partial, G2 Blocked (BLK-02/03/10),
  G3 Blocked (BLK-08), G4 Partial, G5 and G6 Blocked (BLK-01, BLK-09); RG1-RG4 Blocked. No row is
  ticked Pass; gate signatories are not named (OQ-043).

## 11. External blockers, open questions and decisions awaiting BKL

### 11.1 External blockers (ASSUMPTIONS_AND_BLOCKERS.md s.1)

| ID     | Blocker                                                                                                                             | Owner                    |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------- | ------------------------ |
| BLK-01 | Hosting region and data residency undecided                                                                                         | BKL with counsel         |
| BLK-02 | Real worksheets (>= 50 from >= 2 centers) not supplied                                                                              | BKL                      |
| BLK-03 | Scanner bench equipment not available                                                                                               | Nimikh procurement / BKL |
| BLK-04 | BKL approvals of provisional rules (B1-B10, OQ-005, OQ-021, OQ-033, OQ-055)                                                         | BKL                      |
| BLK-05 | Bangladesh legal counsel review (PDPA 2026, consent, hosting abroad, retention)                                                     | BKL counsel              |
| BLK-06 | Production credentials and secrets                                                                                                  | BKL / Nimikh ops         |
| BLK-07 | Native Bangla reviewer not commissioned                                                                                             | Nimikh                   |
| BLK-08 | Child usability rounds (centers, guardian permission, assent)                                                                       | BKL + Nimikh UX          |
| BLK-09 | Pilot centers, dates and gate signatories                                                                                           | BKL                      |
| BLK-10 | Center PC/OS/browser/network survey                                                                                                 | BKL                      |
| BLK-11 | Load-test tool (k6 or Locust) not installed; lab runs use the Node harness in `tools/perf`, so it no longer blocks lab measurements | Orchestrator             |

Requirements Blocked (external) in the final recount (appendix; a row can name more than one
blocker): <!-- REFRESH -->38 requirements in total. Blockers named: BLK-01 26, BLK-05 5, BLK-07 3,
BLK-04 2, BLK-06 2, BLK-09 2, BLK-03 1, BLK-10 1. BLK-11 is named only as resolved for lab runs
(NFR-005, NFR-006, NFR-010 now wait for a production-sized host, BLK-01)<!-- /REFRESH -->. The 55
Manual-only requirements also need BLK-02, BLK-03, BLK-08, BLK-09 or BLK-10 (KI-21).

### 11.2 Open questions with the default built meanwhile

All 55 open questions are still open (MISSING_INFORMATION_REGISTER.md s.2). Those that most affect
the build:

| OQ               | Question                                                                          | Default implemented meanwhile                                                                                                   |
| ---------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| OQ-016           | Retention of attendance, audit, rejected scans and backups                        | Configurable placeholders (attendance 3 y online, audit >= 5 y, rejected scans 90 d); purge jobs disabled until BKL sets values |
| OQ-021           | What the station shows on success                                                 | Per-center confirmation mode; default short display name about 3 s; 20 provisional personal symbols awaiting educator review    |
| OQ-028           | Student fields and BKL student-number format                                      | Minimum fields only; optional BKL number in `external_identifier`, format unvalidated                                           |
| OQ-013           | Student statuses and their effect on check-in                                     | Active / Inactive (reason) / Withdrawn + system Merged; only Active can scan                                                    |
| OQ-029 / PRV-002 | Guardian consent coverage; whether a student without a consent reference may scan | Consent reference field and scan-time consent gate built, gate OFF by default (FR-114); production go-live blocked              |
| OQ-017           | Center operating days, hours and peaks                                            | Per-center operating-hours settings used by silence alerts and maintenance windows                                              |
| OQ-031           | Hosting policy; must data stay in Bangladesh                                      | Region-agnostic infrastructure; no production environment created                                                               |
| OQ-023           | Center PCs (OS, browser, USB, admin rights)                                       | Development targets current Chrome/Edge on Windows 10/11; supported-configuration matrix (NFR-087) not final                    |

### 11.3 Decisions awaiting BKL raised by engineering

| Item                                  | Current state                                                                                                                             | Decision needed                                                                                        |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| FR-012 station staff PIN fallback     | Staff mode needs the staff member's own sign-in (online); the PIN is no longer an entry path, kept only as a station-local hash           | Whether an offline staff mode with a PIN fallback is wanted; it needs a center setting and a migration |
| NFR-046 MFA for HQ Viewer             | Not enforced (requirement "Proposed - awaiting BKL approval"); HQ account audit lists MFA state                                           | Whether HQ Viewer must use MFA                                                                         |
| FR-079 station "Not connected" timing | Defaults heartbeat 60 s / stale 120 s meet the PRD text; the acceptance case (60 s after unplugging) needs 30 s / 60 s (settings, tested) | Which reading applies (decision-log section D, AR-04)                                                  |
| `hq_admin` and `corrections.create`   | HQ Administrator has no `corrections.create`; corrections are made by center roles (INTEGRATION_CONTRACTS.md)                             | Whether HQ should be able to create corrections                                                        |
| OQ-019 guest visits at another center | `visiting_allowed` setting (default off) and API guest visits built; no staff-web picker over other centers' students                     | Whether staff may search other centers' students (privacy)                                             |
| Penetration test                      | Not done; SAST (CodeQL, Semgrep) and DAST (ZAP baseline) jobs are in CI but have not run (KI-09, KI-05)                                   | Commission an independent test (quote required)                                                        |
| Off-system audit digest storage       | Log line only                                                                                                                             | Approve a destination (object store or e-mail) once the host is chosen                                 |

Client decisions B1-B10 (worksheet code, take-home sheets, center survey, offline duration,
consent and hosting, rule values, scanner light, support and pilot, day rate, IMS documentation)
and the four Nimikh proposals (OQ-005, OQ-021, OQ-033, OQ-055) remain open.

## 12. Final deliverables and Definition of Done

The 15 final deliverables below are quoted verbatim from the client master brief, §15 "Final
deliverables" (list supplied by the coordinator on 2026-12-03; not yet recorded in `project-memory/PROJECT_CONTEXT.md`).

| #   | Deliverable (verbatim)                                                                                                             | File(s) that satisfy it                                                                                                                                                                                                                                                                                                                                                                                                         | Status                                                                                                                                                                                                                     |
| --- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Complete integrated source code.                                                                                                   | `apps/api/`, `apps/web/`, `packages/domain/`, `packages/contracts/`, `tools/`, `scripts/`, `infra/`; workspace `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`                                                                                                                                                                                                                                                          | Present; release candidate not tagged (KI-05, KI-19)                                                                                                                                                                       |
| 2   | Database schema and migrations.                                                                                                    | `apps/api/migrations/` (<!-- REFRESH -->27 migrations, `0001`..`0180`<!-- /REFRESH -->); `docs/qa/db-capacity-review.md`; schema guarantees in `apps/api/src/core/db/schema-guarantees.test.ts`                                                                                                                                                                                                                                 | Present                                                                                                                                                                                                                    |
| 3   | Implemented APIs and API documentation.                                                                                            | `apps/api/src/modules/` (13 modules), `apps/api/openapi.json` (<!-- REFRESH -->132 operations<!-- /REFRESH -->); `docs/api/` (README, reference, conventions, authentication, SSE, station integration, governance, endpoints/); `docs/integration/events.md`                                                                                                                                                                   | Present; documentation coverage gate in CI (`docs/api/check-openapi-coverage.mjs`)                                                                                                                                         |
| 4   | Complete frontend and backend functionality.                                                                                       | Backend: `apps/api/`; frontend: `apps/web/src/station/` (kiosk PWA) and `apps/web/src/staff/` (staff app); summary in sections 2 and 4 of this report                                                                                                                                                                                                                                                                           | Functionally complete for P1/P1P with the partial and blocked items in section 4 and `known-issues-and-accepted-risks.md`                                                                                                  |
| 5   | Automated test suites.                                                                                                             | Unit and integration tests beside the code (`apps/*/src/**/*.test.ts(x)`, `packages/*/src/**/*.test.ts`, `tools/*/src/*.test.ts`), `apps/api/src/security-tests/`, `e2e/journeys/`, `e2e/a11y/`, `e2e/resilience/`, `infra/*/tests/`, `scripts/ops/tests/`; CI `.github/workflows/ci.yml`                                                                                                                                       | Present; no green CI run recorded (KI-05)                                                                                                                                                                                  |
| 6   | Test execution and QA summary.                                                                                                     | Section 5 of this report; `docs/qa/test-strategy.md`, `e2e-report.md`, `accessibility-report.md`, `performance-report.md`, `resilience-report.md`, `smoke-checklist.md`, `supported-configurations.md`, `docs/qa/uat/`; `docs/security/security-test-report.md`                                                                                                                                                                 | Present (lab evidence); bench, UAT and pilot execution pending                                                                                                                                                             |
| 7   | Requirements traceability matrix.                                                                                                  | `project-memory/REQUIREMENTS_TRACEABILITY.md`, `REQUIREMENT_COVERAGE_MATRIX.md`, `RTM_EVIDENCE.md` (generated by `tools/rtm`); `docs/qa/requirements-coverage.md`                                                                                                                                                                                                                                                               | Present; `RTM_EVIDENCE.md` regenerated <!-- REFRESH -->2026-12-03 23:10 UTC at `d7df087` (342/437 with passing automated evidence, gate rc=0, baseline 342)<!-- /REFRESH -->; not yet committed                            |
| 8   | Known issues and accepted-risk register.                                                                                           | **No such file existed.** Created for this report: `docs/reports/known-issues-and-accepted-risks.md` (<!-- REFRESH -->28 known issues, of which 5 fixed, and 10 risks proposed for acceptance<!-- /REFRESH -->), compiled from release notes s.4, go-live readiness, COMPLETENESS_AUDIT, ASSUMPTIONS_AND_BLOCKERS and the QA, security and privacy reports. Package risk register DOC-030 (RISK-*) remains in `docs/source/v2/` | Present (new); no risk accepted by BKL yet                                                                                                                                                                                 |
| 9   | Deployment and environment setup guide.                                                                                            | `docs/deployment/README.md`, `docs/deployment/environment-variables.md`; `docs/ops/environments/README.md`; `.env.example`; `Dockerfile`, `docker-compose.yml`, `docker-compose.staging.yml`, `infra/compose/`; `docs/station/pc-setup-and-kiosk.md`, `enrolment.md`                                                                                                                                                            | Present; hosted deployment blocked (BLK-01, BLK-06)                                                                                                                                                                        |
| 10  | Backup and restoration guide.                                                                                                      | `docs/ops/backup/README.md`, `docs/ops/restore/README.md` (with `drill-records/`); `infra/backup/`; `scripts/ops/restore-drill.sh`, `pitr-drill.sh`                                                                                                                                                                                                                                                                             | Present; drills on synthetic data, single local server                                                                                                                                                                     |
| 11  | Monitoring and incident response guide.                                                                                            | `docs/ops/monitoring/README.md`, `docs/ops/incident/README.md`, `docs/runbooks/README.md`, `docs/ops/runbooks/README.md`; `infra/monitoring/` (alert rules and their tests), `docker-compose.monitoring.yml`                                                                                                                                                                                                                    | Present; named contacts open (OQ-049)                                                                                                                                                                                      |
| 12  | User and administrator manuals.                                                                                                    | Users: `docs/user/` (staff manual en and bn, quick guide, station card, paper fallback, corrections and approvals, reports guide, opening/closing checks, competence sign-off); administrators: `docs/admin/README.md`, `settings-reference.md`; station: `docs/station/`; content: `docs/content/`                                                                                                                             | Present; Bangla versions are drafts (LOC-04, BLK-07)                                                                                                                                                                       |
| 13  | Release notes and go-live checklist.                                                                                               | `docs/release/release-notes-v1.0.0-rc1.md`, `docs/release/go-live-readiness.md`, `docs/release/check-release-notes.mjs`; `CHANGELOG.md`; `docs/ops/release/`                                                                                                                                                                                                                                                                    | Present; candidate not tagged, BKL approval not recorded                                                                                                                                                                   |
| 14  | Final architecture and implementation documentation.                                                                               | `project-memory/ARCHITECTURE_DECISIONS.md` (IMP-001..IMP-020), `INTEGRATION_CONTRACTS.md`, `ENGINEERING_HANDOFF.md`, `PRODUCT_KNOWLEDGE_BASE.md`; section 3 of this report; `docs/product/` (release scope, decision log, change control, acceptance)                                                                                                                                                                           | Present; no single consolidated architecture document outside `project-memory/`                                                                                                                                            |
| 15  | A final completion report showing each requirement as implemented, tested, deferred by approved scope, or blocked — with evidence. | This report (summary, section 4) and **`docs/reports/requirements-status-appendix.md`** (per-requirement status and evidence: 454 rows = 437 in scope, 5 deferred by approved scope, 12 business-level; generated by `project-memory/tools/final_status.py`, `--check` up to date); `project-memory/COMPLETENESS_AUDIT.md` s.10                                                                                                 | **Met.** The appendix lists every REG-002 requirement once (454 of 454 IDs checked against `MASTER_REQUIREMENTS.md`) with its final status and evidence (test file and test name, document, or blocker). Not yet committed |

### Definition of Done status (summary)

| Criterion                                                                                    | State                                                                                                                                                                                                                      |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Every in-scope requirement has an implementing code path                                     | <!-- REFRESH -->Yes (0 Missing in the final recount)<!-- /REFRESH -->                                                                                                                                                      |
| Every in-scope requirement has a REG-002 test case                                           | Yes (437/437, TEST-001)                                                                                                                                                                                                    |
| Every in-scope requirement has passing automated evidence or is documented as manual/blocked | <!-- REFRESH -->Not yet: 343/437 with passing automated evidence (RTM); audit: 314 implemented and tested, 39 blocked and 55 manual documented, 29 software-actionable rows left (8 partial, 21 untested)<!-- /REFRESH --> |
| Green CI on the release commit                                                               | **No run recorded**                                                                                                                                                                                                        |
| Performance targets met on production-sized hardware                                         | **No** (lab only; NFR-003 instant burst and NFR-004 whole-transaction under stress not met; NFR-005 borderline at 25 concurrent)                                                                                           |
| Security: independent pen test, SAST/DAST                                                    | **No**                                                                                                                                                                                                                     |
| Accessibility: automated gate and manual NVDA pass                                           | Automated yes; manual **no**                                                                                                                                                                                               |
| Bangla reviewed by a native speaker                                                          | **No** (LOC-04, BLK-07)                                                                                                                                                                                                    |
| Quality gates G1-G6 and rollout gates signed                                                 | **No** (signatories not named)                                                                                                                                                                                             |
| Per-requirement status with evidence in the completion report (deliverable 15)               | **Yes** (`docs/reports/requirements-status-appendix.md`, 454 rows)                                                                                                                                                         |
| Known issues and accepted-risk register (deliverable 8)                                      | Yes (`docs/reports/known-issues-and-accepted-risks.md`); no risk accepted by BKL yet                                                                                                                                       |

## 13. Evidence pointers for the final verification pass

| To refresh                | How                                                                                                                                                      |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Requirement status counts | `python3 project-memory/tools/final_status.py` (writes COMPLETENESS_AUDIT.md s.10 and the appendix; `--check` to verify) after the RTM run               |
| RTM coverage              | `BKL_TEST_NS=<ns> node tools/rtm/src/cli.ts --gate --baseline tools/rtm/evidence-baseline.json`                                                          |
| Suite counts              | `pnpm -r test`; `npx playwright test -c e2e/journeys/playwright.config.ts`; `-c e2e/a11y/playwright.config.ts`; `-c e2e/resilience/playwright.config.ts` |
| CI                        | Link to the green `ci` run of the tagged commit                                                                                                          |
| API surface               | Count operations in `apps/api/openapi.json`; `node docs/api/check-openapi-coverage.mjs`                                                                  |
| Migrations                | `ls apps/api/migrations`                                                                                                                                 |
| Localisation              | `node tools/i18n-audit.mjs --write`                                                                                                                      |
| Performance               | `node tools/perf/src/cli.ts run` on production-sized hardware                                                                                            |
| Commit                    | `git log --oneline -1`                                                                                                                                   |

## 14. PRD audit (2026-12-04)

The whole PRD (BKL-DOC-003, §1-§31) was audited statement by statement against the code, tests and
docs by eight section auditors, each finding re-checked by an independent verifier, then the
confirmed buildable gaps were closed by four builder groups with a reviewer-fixer each and an
integration pass. Full report: [`docs/reports/prd-audit.md`](prd-audit.md).

- <!-- REFRESH -->487 statements checked; 91 gaps reported, 10 refuted, 81 confirmed (39 buildable,
  40 blocked-external, 2 deferred). Of the 39 buildable: 34 done, 4 still partial (BIZ-012 sizing,
  BR-ATT-004 staff picker, TEST-013 SAST/DAST not yet run, §26 "all P1 in the pilot"), 1 moved to
  blocked-external (FR-079 reading, a BKL decision)<!-- /REFRESH -->.
- Code changes: per-scan clock offset (KI-27 fixed; FR-028, BR-ATT-031 back to Implemented and
  tested), focus-guard tests (FR-009), logged duplicate drops (FR-013), recorded "leave for review"
  (FR-055), draft scan reason (FR-062), generic-login refusal (FR-071), one "unresolved" definition
  (FR-085), late revoked scans in Attention (FR-098), "changed after export" (FR-115), closing-time
  presence (BR-ATT-006/014), default-off guest visits (BR-ATT-004), API versioning tests and
  deprecation helper (API-009), literal station pictograms (UX-002/003/030); migrations 0200-0202.
- Docs and CI: user-story traceability, student and code procedures, center switcher, child
  onboarding, printable scan target, SAST/DAST jobs, E-23 station display review, INP measurement,
  50-center burst, decision-log interpretations (FR-079, FR-094, Technical Administrator "Assist").
- <!-- REFRESH -->Final recount moved from 310 / 24 / 10 / 0 / 38 / 55 to 314 / 21 / 8 / 0 / 39 / 55
  (implemented and tested / untested / partial / missing / blocked / manual); RTM 342 -> 343<!-- /REFRESH -->.
