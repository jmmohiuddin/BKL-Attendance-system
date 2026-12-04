# Requirements Completeness Audit (P1 / P1P)

Owner: requirements completeness critic (this file). Audited commit: `c1f3dfe` plus the working tree as it was when the test run started (2026-12-03 ~16:51 UTC). Another agent was editing the working tree during the audit (see section 6). Source of requirements: `docs/source/v2/csv/BKL-REG-002_Master-Requirements-Traceability-Matrix__Requirements.csv`, rows with Phase P1 (394) or P1P (43) = **437** requirements. P2/P3 rows (5) and BIZ rows with phase "-" (12) are out of scope.

Reviewed and corrected by an independent reviewer pass on 2026-12-03 ~17:10 UTC (section 8): 5 register rows changed, counts below are the corrected ones.

This audit is adversarial: the generated `project-memory/RTM_EVIDENCE.md` counts a requirement as passing when any test name carries its ID or a linked test-case ID. Here a requirement is only *Implemented+tested* when the code path and a test exercising the acceptance text were found. Reader-facing summary: `docs/qa/requirements-coverage.md`.

## 1. Headline counts (exact)

| Status | Count | Share of 437 |
|---|---|---|
| Implemented+tested | 287 | 65.7% |
| Implemented, untested | 41 | 9.4% |
| Partial | 19 | 4.3% |
| Missing | 0 | 0.0% |
| Blocked-external | 35 | 8.0% |
| Manual-only | 55 | 12.6% |
| **Total** | **437** | 100% |

Software-actionable now (Partial + Missing + Implemented, untested): **60** (63 before the reviewer pass). Section 4 lists 38 gap items; after the reviewer pass item 5 (DATA-013) is reduced to an evidence extension and item 24 (SEC-014) is closed, so 36 items remain open engineering work. The rest of the 60 are CI-only checks that could not run here or documented processes with nothing further to build.

### By requirement type

| Type | Implemented+tested | Implemented, untested | Partial | Missing | Blocked-external | Manual-only | Total |
|---|---|---|---|---|---|---|---|
| BR-ATT | 36 | 0 | 0 | 0 | 0 | 0 | 36 |
| FR | 106 | 0 | 6 | 0 | 1 | 1 | 114 |
| NFR | 47 | 23 | 8 | 0 | 17 | 14 | 109 |
| SEC | 27 | 0 | 0 | 0 | 9 | 6 | 42 |
| UX | 17 | 6 | 3 | 0 | 1 | 3 | 30 |
| OPS | 8 | 7 | 0 | 0 | 5 | 8 | 28 |
| DATA | 20 | 4 | 0 | 0 | 0 | 0 | 24 |
| API | 18 | 1 | 0 | 0 | 0 | 0 | 19 |
| HW | 2 | 0 | 0 | 0 | 0 | 17 | 19 |
| TEST | 6 | 0 | 2 | 0 | 2 | 6 | 16 |
| **All** | **287** | **41** | **19** | **0** | **35** | **55** | **437** |

### By phase

| Phase | Implemented+tested | Implemented, untested | Partial | Missing | Blocked-external | Manual-only | Total |
|---|---|---|---|---|---|---|---|
| P1 | 268 | 37 | 19 | 0 | 24 | 46 | 394 |
| P1P | 19 | 4 | 0 | 0 | 11 | 9 | 43 |
| **All** | **287** | **41** | **19** | **0** | **35** | **55** | **437** |

### By module / area

Area = the module whose test files carry most of the traced evidence; requirements without traced tests are grouped by nature (`hardware/field`, `ops/infra`, `qa`, `security/compliance`, `non-functional`, `web`, `api/db`).

| Module / area (from evidence files) | Implemented+tested | Implemented, untested | Partial | Missing | Blocked-external | Manual-only | Total |
|---|---|---|---|---|---|---|---|
| api/access | 0 | 0 | 1 | 0 | 1 | 0 | 2 |
| api/attendance | 38 | 0 | 3 | 0 | 0 | 1 | 42 |
| api/audit | 7 | 0 | 0 | 0 | 1 | 0 | 8 |
| api/core | 3 | 0 | 0 | 0 | 0 | 0 | 3 |
| api/corrections | 11 | 0 | 0 | 0 | 0 | 0 | 11 |
| api/credentials | 6 | 0 | 0 | 0 | 0 | 0 | 6 |
| api/db | 0 | 4 | 0 | 0 | 0 | 0 | 4 |
| api/devices | 7 | 0 | 0 | 0 | 0 | 1 | 8 |
| api/integration | 13 | 1 | 0 | 0 | 0 | 0 | 14 |
| api/live | 4 | 0 | 2 | 0 | 0 | 1 | 7 |
| api/ops | 5 | 0 | 0 | 0 | 0 | 0 | 5 |
| api/privacy | 6 | 0 | 0 | 0 | 0 | 0 | 6 |
| api/reporting | 20 | 0 | 0 | 0 | 0 | 0 | 20 |
| api/security | 26 | 2 | 0 | 0 | 1 | 0 | 29 |
| api/students | 17 | 0 | 1 | 0 | 0 | 0 | 18 |
| domain | 37 | 0 | 0 | 0 | 0 | 0 | 37 |
| e2e | 1 | 0 | 0 | 0 | 0 | 0 | 1 |
| hardware/field | 2 | 0 | 0 | 0 | 0 | 17 | 19 |
| non-functional | 7 | 19 | 1 | 0 | 13 | 11 | 51 |
| ops/infra | 8 | 7 | 0 | 0 | 5 | 8 | 28 |
| other | 1 | 0 | 0 | 0 | 0 | 1 | 2 |
| qa | 6 | 0 | 2 | 0 | 2 | 6 | 16 |
| security/compliance | 4 | 0 | 0 | 0 | 8 | 5 | 17 |
| tools | 2 | 0 | 1 | 0 | 2 | 0 | 5 |
| web | 0 | 4 | 1 | 0 | 0 | 2 | 7 |
| web/shell | 6 | 1 | 1 | 0 | 0 | 0 | 8 |
| web/staff-corrections | 0 | 0 | 0 | 0 | 0 | 1 | 1 |
| web/staff-devices | 6 | 0 | 0 | 0 | 0 | 0 | 6 |
| web/staff-history | 1 | 0 | 0 | 0 | 0 | 0 | 1 |
| web/staff-ops | 1 | 0 | 0 | 0 | 0 | 0 | 1 |
| web/staff-today | 4 | 0 | 2 | 0 | 0 | 0 | 6 |
| web/staff-users | 1 | 0 | 0 | 0 | 0 | 0 | 1 |
| web/station | 37 | 3 | 4 | 0 | 2 | 1 | 47 |
| **All** | **287** | **41** | **19** | **0** | **35** | **55** | **437** |

## Status definitions

| Status | Meaning |
|---|---|
| Implemented+tested | A code path satisfying the acceptance text exists and at least one passing automated test exercises it (test may be tagged with a linked ID; the note says so). |
| Implemented, untested | Code or configuration exists, but no automated test in this run proves the acceptance text (includes CI-only checks that could not be run here). |
| Partial | Some acceptance clauses are met; at least one software clause is not. |
| Missing | No implementing code path at the audited commit. |
| Blocked-external | The software part is done or cannot proceed; completion needs an external decision/resource (blocker ID from ASSUMPTIONS_AND_BLOCKERS.md). |
| Manual-only | Acceptance needs hardware, site, usability, UAT, pilot, legal or BKL process work; procedure documents are noted where they exist. |

## Evidence used (this audit run, 2026-12-03)

| Evidence | Command | Result |
|---|---|---|
| All vitest projects via the RTM tool (namespace `cmp`) | `BKL_TEST_NS=cmp node tools/rtm/src/cli.ts --reports <scratch>/rtm --out <scratch>/RTM_cmp.md` | exit 0; 1,409 tests, 1,409 passed, 0 failed: packages/contracts 9/9, packages/domain 227/227, apps/api 751/751 (48 files), apps/web 363/363 (33 files), tools 59/59 (7 files) |
| RTM gate on those reports | `node tools/rtm/src/cli.ts --skip-run --gate --reports <scratch>/rtm` | gate problems: none (every in-scope requirement has a REG-002 test case; every core suite passing) |
| Playwright reports already on disk (not re-run by this audit) | `test-results/rtm/playwright.json` (15:54), `e2e/test-results/playwright.json` (16:06), `e2e/test-results/resilience/results.json` (16:28) | 2 + 2 + 5 = 9 passed, 0 failed |
| Backup retention tests | `bash infra/backup/tests/test-retention.sh` | 20 passed, 0 failed |
| Backup job-status / restore-authority tests | `bash infra/backup/tests/test-job-status.sh` | 16 passed, 0 failed |
| Ops script tests | `node --test scripts/ops/tests/*.test.mts` | 15 passed, 0 failed |
| API documentation gate | `node --test docs/api/check-openapi-coverage.test.mjs` | 4 passed, 0 failed |
| Monitoring cross-checks | `python3 infra/monitoring/tests/validate_monitoring.py` | 53 alerts, 10 recording rules, 0 problems |
| OpenAPI drift | `pnpm --filter @bkl/api openapi:check` | **FAILED** (openapi.json out of date) while another agent was editing attendance/corrections routes and contracts in the working tree; not caused by committed HEAD alone (see section 6) |
| Not runnable here | `promtool test rules infra/monitoring/tests/alerts.test.yml`, Docker staging smoke, CI restore drill | promtool and Docker not available in this environment; these are CI-only evidence |

Tracing: a test counts for a requirement when its title carries the requirement ID (**direct**), its describe block carries it (**describe**), or it carries a REG-002 test-case ID linked to the requirement (**linked case**). Of the 437 in-scope requirements, 232 have direct, 32 describe-only and 48 linked-case-only evidence; 125 have no automated trace. Weak traces (describe-only, linked-case-only) were read test by test; where the test did not exercise the acceptance text the status was downgraded (for example NFR-001, NFR-002, NFR-006, UX-012, NFR-071).

## 4. Prioritised gap list (for the follow-up engineering wave)

Priority: P1 = blocks a gate or a Must requirement and is fully in our control; P2 = Must/visible but smaller blast radius, or needs a tool already planned (BLK-11); P3 = test/evidence gap on implemented behaviour; P4 = polish/evidence. Effort: S <= 1 day, M 2-4 days, L > 1 week.

| # | Prio | ID | Status | What is missing | Where it should go | Effort |
|---|---|---|---|---|---|---|
| 1 | P1 | UX-024 | Partial | API side is built and tested (`assisted.test.ts`, 5 tests incl. TC-UX-007, passing; committed only in the unverified WIP checkpoint `f48e2c8`). Still missing: the station staff panel never sends `assisted: true` (no `assisted` in apps/web/src), and history/Today do not show the flag. Add the station and history UI with tests | apps/web/src/station staff panel, apps/web/src/staff history and Today | M |
| 2 | P1 | FR-012 | Partial | Either implement staff sign-in for station staff mode (staff session via POST /auth/sign-in in the station staff panel, no cookie persistence, auto-exit on idle) or obtain BKL acceptance of the PIN deviation (already recorded as 'Deviation awaiting BKL' in docs/product/decision-log.md line 149; auto-exit already exists: `staffModeIdleMs` 2 min in apps/web/src/station/core/config.ts) | apps/web/src/station/ui/StaffPanel.tsx, core/staffPin.ts | M |
| 3 | P1 | NFR-080 | Partial | Commit and wire e2e/a11y axe suite into CI (zero A/AA) and record the manual keyboard/NVDA audit | e2e/a11y, .github/workflows/ci.yml | M |
| 4 | P1 | TEST-010 | Partial | Same as NFR-080 | e2e/a11y, ci.yml | M |
| 5 | P4 | DATA-013 | Implemented+tested | (Reviewer: a DB-level RLS test already exists, apps/api/src/core/db/constraints.test.ts 'row-level security', covering center and device.) Optional: extend it table-driven to all 37 RLS tables | apps/api/src/core/db/constraints.test.ts | S |
| 6 | P2 | FR-034 | Partial | Add a symbol attribute (student + roster item + ChildScreen rendering) or remove 'symbol' from CONFIRMATION_MODES until OQ-021 is decided | packages/contracts/src/enums.ts, students module, devices roster, apps/web/src/station/ui/ChildScreen.tsx | M |
| 7 | P2 | FR-100 | Partial | Add the per-center unsent count to the shell offline/stale banner on every staff screen | apps/web/src/shared/ui/Banner.tsx, apps/web/src/app/layout/StaffLayout.tsx | S |
| 8 | P2 | FR-106 | Partial | Add a center-scoped default staff language setting used when a user has no saved locale | packages/contracts/src/settings.ts (+ settings migration in an assigned range), apps/api/src/modules/access/auth-service.ts, sign-in page | S |
| 9 | P2 | NFR-001 | Partial | k6/Locust station load test with p95/p99 report | tools/perf | L |
| 10 | P2 | NFR-003 | Partial | Load test with APM histograms | tools/perf | L |
| 11 | P2 | NFR-006 | Partial | Same as UX-012 | tools/perf, e2e | M |
| 12 | P2 | UX-012 | Partial | Measure scan-to-dashboard latency (synthetic scan timestamp vs SSE render) under load | tools/perf, e2e | M |
| 13 | P2 | NFR-065 | Implemented, untested | Schema test: every business table (excluding reference/global tables on an allow-list) has center_id NOT NULL | apps/api/src/core/db (new test) | S |
| 14 | P2 | NFR-071 | Implemented, untested | Table-driven test over every ask_teacher outcome asserting an attention item / live event | apps/api/src/modules/live, apps/web/src/station | S |
| 15 | P2 | NFR-097 | Implemented+tested | Add `node tools/rtm/src/cli.ts --gate` step to ci.yml after the test jobs | .github/workflows/ci.yml | S |
| 16 | P3 | FR-062 | Partial | Add incomplete-records (draft) count to GET /centers/{id}/today status strip or needs-attention and show it on Today | apps/api/src/modules/live/today.ts, packages/contracts/src/live.ts, apps/web/src/staff/features/today | S |
| 17 | P3 | FR-076 | Partial | Bundle a breach-derived password list (offline, operator-replaceable file) and test that a known breached password is refused | apps/api/data/common-passwords.txt, apps/api/scripts/generate-common-passwords.ts | S |
| 18 | P3 | NFR-002 | Partial | Station timing measurement (controller timestamps) in a Playwright offline run, p95/p99 over >= 100 scans | apps/web/src/station, e2e | S |
| 19 | P3 | NFR-004 | Partial | Collect commit times under load test | tools/perf | M |
| 20 | P3 | NFR-005 | Partial | Credential lookup benchmark at 50k credentials | tools/perf, tools/testdata | M |
| 21 | P3 | NFR-013 | Partial | Loop the fault-injection resilience specs >= 50 times and record the zero-loss result | e2e/resilience | S |
| 22 | P3 | TEST-013 | Partial | Add SAST (e.g. CodeQL/semgrep) and a DAST baseline (e.g. ZAP baseline against staging) to CI | .github/workflows/ci.yml | M |
| 23 | P3 | NFR-025 | Implemented, untested | Test that the scan transaction runs with synchronous_commit on (SHOW inside tx hook) and a configuration audit check | apps/api/src/modules/attendance | S |
| 24 | closed | SEC-014 | Implemented+tested | (Reviewer: already tested: auth.test.ts 'forces enrolment for roles that require MFA' signs in a center_lead and gets mfa_enrolment_required; permissions.test.ts pins center_lead in roleRequiresMfa.) Nothing to build | - | - |
| 25 | P3 | UX-019 | Implemented, untested | Add target-size assertions to the a11y harness (e2e/a11y) | e2e/a11y | S |
| 26 | P3 | UX-020 | Implemented, untested | Playwright viewport runs of the staff journeys at 1366x768, 800x1280 and 390x844 | e2e/journeys | M |
| 27 | P3 | UX-026 | Implemented, untested | Keyboard-only Playwright journeys with focus-visible checks | e2e/a11y | M |
| 28 | P3 | TEST-003 | Implemented+tested | Automate remaining restart cases (TC-RES-003..006, 008, 013..015 where software-only) and TC-SEC-005 | e2e/resilience, apps/api/src/security-tests | M |
| 29 | P4 | UX-023 | Partial | Add step-count E2E for find present student, history, replace code, unknown code, export month; timings in usability round | e2e/journeys | M |
| 30 | P4 | DATA-002 | Implemented, untested | Test: student_id is UUIDv7 and cannot be updated | apps/api/src/core/db/constraints.test.ts | S |
| 31 | P4 | DATA-020 | Implemented, untested | Schema test for version + updated_at on master tables | apps/api/src/core/db | S |
| 32 | P4 | NFR-007 | Implemented, untested | INP measurement (web-vitals in Playwright with CPU throttling) | e2e | M |
| 33 | P4 | NFR-046 | Implemented, untested | Add an HQ account-audit listing (users with MFA state) or test tagged TC-NFR-014 | apps/api/src/modules/access | S |
| 34 | P4 | NFR-082 | Implemented, untested | Assert >= 44x44 px for station staff-panel controls | apps/web/src/station | S |
| 35 | P4 | NFR-084 | Implemented, untested | Station test with volume 0 asserting identical visual feedback | apps/web/src/station/__tests__ | S |
| 36 | P4 | UX-007 | Implemented, untested | Station component test with reduced motion and an animation inventory check | apps/web/src/station/__tests__ | S |
| 37 | P4 | UX-016 | Implemented, untested | Record a design review (DOC-010 checklist) or add a per-screen single-primary-button component test | apps/web/src/staff | S |
| 38 | P4 | UX-027 | Implemented, untested | Manual 200% zoom + print/PDF check with screenshots (WP-G5) | e2e/a11y, docs/qa | S |

Notes for executors:
- Items 1, 3/4 overlapped with in-flight work by another agent at audit time (UX-024 assisted path; `e2e/a11y` harness). Re-check `git status` before starting; finish rather than duplicate.
- NFR-001/003/004/005/010/063 all depend on a load tool (k6 or Locust) that is not installed (BLK-11); the orchestrator must approve the dependency first.
- Settings additions (FR-106) need a migration in an assigned number range and must mirror `packages/contracts/src/settings.ts` (core/db migrations test asserts it).

## 5. Blocked-external and manual-only

### Blocked-external by blocker

| Blocker | Requirements |
|---|---|
| BLK-01 | NFR-019, NFR-033, NFR-034, NFR-035, NFR-039, NFR-040, NFR-042, NFR-043, NFR-051, NFR-062, SEC-019, SEC-021, SEC-023, SEC-026, SEC-027, SEC-041, OPS-001, OPS-002, OPS-008, OPS-009, TEST-012 |
| BLK-03 | TEST-004 |
| BLK-04 | NFR-030, NFR-066 |
| BLK-05 | NFR-062, NFR-109, SEC-031, SEC-040, SEC-041 |
| BLK-06 | SEC-022, OPS-012 |
| BLK-07 | FR-107, NFR-077, UX-009 |
| BLK-10 | NFR-087 |
| BLK-11 | NFR-010, NFR-063 |

### Manual-only (55)

FR-033, NFR-015, NFR-016, NFR-022, NFR-037, NFR-053, NFR-054, NFR-068, NFR-069, NFR-072, NFR-073, NFR-074, NFR-075, NFR-089, NFR-090, UX-008, UX-029, UX-030, HW-001, HW-002, HW-003, HW-004, HW-005, HW-006, HW-007, HW-008, HW-009, HW-010, HW-011, HW-012, HW-013, HW-014, HW-015, HW-019, HW-020, SEC-001, SEC-024, SEC-025, SEC-032, SEC-036, SEC-044, OPS-005, OPS-018, OPS-019, OPS-023, OPS-024, OPS-025, OPS-026, OPS-028, TEST-005, TEST-006, TEST-008, TEST-009, TEST-014, TEST-015

Procedure documents exist for most of these (docs/station/*, docs/user/*, docs/ops/*, docs/privacy/*); they still need bench, site, usability, UAT, pilot or BKL execution and sign-off.

## 6. Findings that contradict other project-memory records

1. `PROGRESS_TRACKER.md` WP-I4 says "NFR-094 station/API version gate not built"; it is built (`apps/api/src/core/http/station-version.ts`, migration `0100_station_version_gate.sql`) and has 30 passing traced tests (426 `station-outdated`). The tracker row is stale.
2. `RTM_EVIDENCE.md` (generated 15:56 at `a8aacc0`) shows FR-106 FAIL (10/11); in this run every FR-106 test passed.
3. `RTM_EVIDENCE.md` reports 289 "passing" requirements; the fresh RTM run reports 311; this audit accepts 284 as Implemented+tested. The difference (27) is requirements whose only traces are weak, measure-free or only partially exercise the acceptance (e.g. performance targets, native review, BKL-pending thresholds, hardware).
4. OpenAPI drift: during the audit `openapi:check` failed. A regenerated spec differed from `apps/api/openapi.json` by `assisted` fields and new attention kinds `pending_approval` / `review_approval`, which come from uncommitted work by another agent (migration `0120_attention_pending_approval.sql`, edits in `modules/attendance`, `modules/corrections`, `packages/contracts`). Whoever commits that work must run `pnpm --filter @bkl/api openapi:generate`, or CI (API-001, NFR-098) fails.
5. `RTM --gate` passes, but it is not invoked by `.github/workflows/ci.yml` (NFR-097, TEST-001 evidence relies on a manual run).

## 7. Per-requirement register (437 rows)

| ID | Phase | Title | Status | Area | Evidence / reason |
|---|---|---|---|---|---|
| BR-ATT-001 | P1 | Identifier resolution and unknown code | Implemented+tested | domain | 6 passing traced tests (direct ID in test title); e.g. TC-UNK-001 FR-014 BR-ATT-001 NFR-011 an unknown code is "unknown" (ask teacher) |
| BR-ATT-002 | P1 | Revoked or replaced identifier | Implemented+tested | api/attendance | 7 passing traced tests (direct ID in test title); e.g. TC-CRD-001 / TC-UNK-003 revoke blocks the code immediately; the history shows both students |
| BR-ATT-003 | P1 | Active student validation | Implemented+tested | api/students | 8 passing traced tests (direct ID in test title); e.g. TC-UNK-004 FR-059 Inactive and Withdrawn students create no attendance |
| BR-ATT-004 | P1 | Center assignment | Implemented+tested | api/attendance | 3 passing traced tests (direct ID in test title); e.g. TC-UNK-005 FR-017 BR-ATT-004 a student of another center is "other_center" |
| BR-ATT-005 | P1 | Arrival creation | Implemented+tested | domain | 7 passing traced tests (direct ID in test title); e.g. FR-029 BR-ATT-030 an arrival at 23:50 local on 30 Nov belongs to 30 Nov although it is 17:50 UTC |
| BR-ATT-006 | P1 | Currently present | Implemented+tested | api/attendance | 9 passing traced tests (direct ID in test title); e.g. TC-DAY-003 FR-026 with a 3 h threshold, open since 2:00 PM: present at 4:59, uncertain at 5:00 and 5:05 |
| BR-ATT-007 | P1 | Arrival guard (ignored repeat) | Implemented+tested | api/attendance | 16 passing traced tests (direct ID in test title); e.g. TC-DEP-001 FR-020 BR-ATT-008 AC-04 open since 4:05, scan 4:52: departure, 47 min |
| BR-ATT-008 | P1 | Departure creation | Implemented+tested | domain | 15 passing traced tests (direct ID in test title); e.g. TC-DEP-001 Open -> Closed by a departure scan with the stay in seconds |
| BR-ATT-009 | P1 | Pairing by student | Implemented+tested | api/attendance | 3 passing traced tests (direct ID in test title); e.g. TC-DEP-002 FR-067 arrival with one code and departure with the other code of the same student pair up |
| BR-ATT-010 | P1 | Departure guard | Implemented+tested | domain | 11 passing traced tests (direct ID in test title); e.g. TC-COR-004 void is reversible to the exact previous state |
| BR-ATT-011 | P1 | Multiple visits per day | Implemented+tested | domain | 22 passing traced tests (direct ID in test title); e.g. TC-MVS-001 FR-022 P2 a second visit at 6:10 PM opens a new session (Second visit today) |
| BR-ATT-012 | P1 | Stay duration | Implemented+tested | domain | 24 passing traced tests (direct ID in test title); e.g. shows '1 h 07 min' |
| BR-ATT-013 | P1 | Impossible or negative duration | Implemented+tested | domain | 16 passing traced tests (direct ID in test title); e.g. TC-DEP-001 Open -> Closed by a departure scan with the stay in seconds |
| BR-ATT-014 | P1 | Long open session | Implemented+tested | domain | 11 passing traced tests (direct ID in test title); e.g. TC-DAY-001 FR-054 at day close Open sessions become Incomplete + Needs review with no invented departure |
| BR-ATT-015 | P1 | Day close | Implemented+tested | domain | 27 passing traced tests (direct ID in test title); e.g. TC-DAY-001 FR-054 at day close Open sessions become Incomplete + Needs review with no invented departure |
| BR-ATT-016 | P1 | Capture-side debounce | Implemented+tested | domain | 9 passing traced tests (direct ID in test title); e.g. TC-DUP-003 AC-17 same value at 4:05:00.0 and 4:05:00.8 at the same station: second suppressed |
| BR-ATT-017 | P1 | Event idempotency | Implemented+tested | api/attendance | 11 passing traced tests (direct ID in test title); e.g. TC-DUP-004 TC-INT-002 FR-024 API-004 NFR-014 the same key and payload returns the original result without a second r |
| BR-ATT-018 | P1 | Durable save before confirmation | Implemented+tested | web/station | 15 passing traced tests (ID in describe block); e.g. TC-CHD-004: server acknowledges within 3 s -> server result, record marked sent |
| BR-ATT-019 | P1 | State recovery after restart | Implemented+tested | web/station | 1 passing traced tests (linked REG-002 test case); e.g. TC-CHD-011 / TC-RES-001 / TC-RES-002: restart keeps the queue, the sequence and today’s presence |
| BR-ATT-020 | P1 | Scanner readiness | Implemented+tested | web/staff-devices | 15 passing traced tests (direct ID in test title); e.g. TC-STF-006: keyboard mode never reports connected; it reports last scan received |
| BR-ATT-021 | P1 | Manual arrival | Implemented+tested | domain | 12 passing traced tests (direct ID in test title); e.g. TC-COR-001 TC-DATA-006 FR-046 DATA-008 staff add a missing departure; the original stays visible, audit + outbox + l |
| BR-ATT-022 | P1 | Manual departure | Implemented+tested | domain | 16 passing traced tests (direct ID in test title); e.g. TC-COR-001 TC-DATA-006 FR-046 DATA-008 staff add a missing departure; the original stays visible, audit + outbox + l |
| BR-ATT-023 | P1 | Convert ignored repeat | Implemented+tested | domain | 11 passing traced tests (direct ID in test title); e.g. TC-COR-003 AC-25 the 4:28 PM repeat becomes a departure at its own capture time |
| BR-ATT-024 | P1 | Corrections added, never overwritten | Implemented+tested | domain | 13 passing traced tests (ID in describe block); e.g. TC-COR-007 VR-04 a correction cannot be saved without a reason |
| BR-ATT-025 | P1 | Void and replacement | Implemented+tested | api/corrections | 13 passing traced tests (direct ID in test title); e.g. TC-COR-004 TC-COR-009 FR-049 FR-052 a wrong-student visit is moved atomically after confirmation and can be reversed |
| BR-ATT-026 | P1 | Correction authority and approval | Implemented+tested | domain | 28 passing traced tests (direct ID in test title); e.g. TC-COR-005 TC-NFR-021 TC-E2E-005 staff propose a void; the lead approves it; live attention events follow |
| BR-ATT-027 | P1 | Reporting-period lock | Implemented+tested | domain | 8 passing traced tests (direct ID in test title); e.g. TC-COR-006 TC-BR-002 a locked month needs approval, is flagged changed-after-reporting and listed; reopening is HQ-o |
| BR-ATT-028 | P1 | Historical preservation | Implemented+tested | api/attendance | 3 passing traced tests (direct ID in test title); e.g. TC-COR-006 TC-BR-002 a locked month needs approval, is flagged changed-after-reporting and listed; reopening is HQ-o |
| BR-ATT-029 | P1 | Time storage | Implemented+tested | domain | 6 passing traced tests (direct ID in test title); e.g. test environment runs in a host zone other than Asia/Dhaka (rules must not depend on it) |
| BR-ATT-030 | P1 | Attendance-day assignment | Implemented+tested | domain | 14 passing traced tests (direct ID in test title); e.g. DOC-005 §18 midnight in Asia/Dhaka: 23:58 arrival, scan at 00:01 (inside the guard) is a new arrival |
| BR-ATT-031 | P1 | Clock discrepancy | Implemented+tested | domain | 14 passing traced tests (direct ID in test title); e.g. FR-028 a station 3 minutes fast produces a flagged event |
| BR-ATT-032 | P1 | Offline capture and sync | Implemented+tested | web/station | 43 passing traced tests (direct ID in test title); e.g. TC-INT-007: sends oldest first, at most 100 per request, with the original event IDs |
| BR-ATT-033 | P1 | Program ambiguity | Implemented+tested | domain | 1 passing traced tests (direct ID in test title); e.g. TC-FR-004 FR-030 BR-ATT-033 one visit is one session whatever the programs: in then out gives one session |
| BR-ATT-034 | P1 | Rejected-scan logging | Implemented+tested | api/attendance | 8 passing traced tests (direct ID in test title); e.g. TC-BR-004 refuses while the student is still active (409 student_active) |
| BR-ATT-035 | P1 | Child feedback | Implemented+tested | api/core | 5 passing traced tests (direct ID in test title); e.g. FR-032 the short display name is shown only on arrival and departure |
| BR-ATT-036 | P1 | Attended day for monthly reporting | Implemented+tested | api/reporting | 18 passing traced tests (direct ID in test title); e.g. OQ-020 FR-056 an Incomplete visit counts as attended by default and can be excluded by configuration |
| FR-001 | P1 | Scan-only station | Implemented+tested | domain | 4 passing traced tests (direct ID in test title); e.g. TC-ARR-001 TC-DATA-003 FR-018 BR-ATT-005 DATA-005 API-003 first scan records an arrival, opens a session and audits  |
| FR-002 | P1 | Page-level scan capture | Implemented+tested | web/station | 18 passing traced tests (direct ID in test title); e.g. TC-INT-001: a fast burst ending with Enter is one frame, captured at page level |
| FR-003 | P1 | Configurable identifier validation | Implemented+tested | web/station | 31 passing traced tests (direct ID in test title); e.g. uses provisional defaults and falls back per key on invalid values |
| FR-004 | P1 | Event envelope created at capture | Implemented+tested | web/station | 11 passing traced tests (direct ID in test title); e.g. FR-005: an event and the persisted sequence are written in one transaction and survive reopening |
| FR-005 | P1 | No success without durable save | Implemented+tested | web/station | 26 passing traced tests (direct ID in test title); e.g. TC-CHD-004: server acknowledges within 3 s -> server result, record marked sent |
| FR-006 | P1 | Scan submission and timeout handling | Implemented+tested | web/station | 10 passing traced tests (direct ID in test title); e.g. TC-CHD-004: server acknowledges within 3 s -> server result, record marked sent |
| FR-007 | P1 | Serialised processing per station | Implemented+tested | api/attendance | 4 passing traced tests (direct ID in test title); e.g. TC-DUP-005 FR-025 DATA-011 concurrent scans of the same student never open two sessions |
| FR-008 | P1 | Automatic start and state recovery after restart | Implemented+tested | web/station | 5 passing traced tests (direct ID in test title); e.g. TC-CHD-011 / TC-RES-001 / TC-RES-002: restart keeps the queue, the sequence and today’s presence |
| FR-009 | P1 | Focus guard | Implemented+tested | web/station | 4 passing traced tests (direct ID in test title); e.g. FR-009: lost focus reports "input not ready" and is sent once in the heartbeat |
| FR-010 | P1 | Reserved test code | Implemented+tested | api/attendance | 2 passing traced tests (direct ID in test title); e.g. TC-FR-001 RBAC center staff cannot issue a test card (403); another center is 404 |
| FR-011 | P1 | Assistance trigger | Implemented+tested | web/station | 4 passing traced tests (direct ID in test title); e.g. TC-CHD-006 / FR-011: the same unknown code twice in 60 s -> Assistance required and staff alerted |
| FR-012 | P1 | No staff session on the station | Partial | web/station | Station staff mode is entered with a local PBKDF2 PIN (apps/web/src/station/core/staffPin.ts), not an authenticated staff sign-in. Automatic exit is implemented (staffModeIdleMs = 2 min, apps/web/src/station/core/config.ts:79; controller staffIdleTimer). Device credential side is tested (TC-CHD-010). Deviation recorded in docs/product/decision-log.md:149, awaiting BKL. |
| FR-013 | P1 | Every scan logged as an immutable scan event | Implemented+tested | api/attendance | 13 passing traced tests (direct ID in test title); e.g. TC-UNK-001 FR-014 BR-ATT-001 NFR-011 an unknown code is "unknown" (ask teacher) |
| FR-014 | P1 | Identifier resolution and unknown code | Implemented+tested | domain | 20 passing traced tests (direct ID in test title); e.g. script, control-character and over-long values never create attendance and are never echoed raw |
| FR-015 | P1 | Revoked or retired credential | Implemented+tested | api/attendance | 6 passing traced tests (direct ID in test title); e.g. TC-CRD-001 / TC-UNK-003 revoke blocks the code immediately; the history shows both students |
| FR-016 | P1 | Student not active | Implemented+tested | api/attendance | 6 passing traced tests (direct ID in test title); e.g. TC-UNK-004 FR-059 Inactive and Withdrawn students create no attendance |
| FR-017 | P1 | Other-center scan | Implemented+tested | api/attendance | 7 passing traced tests (direct ID in test title); e.g. TC-UNK-001 FR-014 BR-ATT-001 NFR-011 an unknown code is "unknown" (ask teacher) |
| FR-018 | P1 | Arrival creation | Implemented+tested | api/attendance | 10 passing traced tests (direct ID in test title); e.g. FR-037 BR-ATT-006 the present list shows Open sessions of today with elapsed minutes |
| FR-019 | P1 | Repeat within the arrival guard | Implemented+tested | api/attendance | 4 passing traced tests (direct ID in test title); e.g. TC-DUP-001 NFR-012 a burst of five scans in ten seconds records one arrival only |
| FR-020 | P1 | Departure creation and pairing | Implemented+tested | domain | 16 passing traced tests (direct ID in test title); e.g. TC-DEP-003 BR-ATT-012 DATA-007 durations are stored in seconds and shown as whole minutes rounded down |
| FR-021 | P1 | Repeat within the departure guard | Implemented+tested | api/attendance | 2 passing traced tests (direct ID in test title); e.g. TC-DUP-002 FR-021 BR-ATT-010 a repeat inside the departure guard is ignored |
| FR-022 | P1 | Multiple visits per day | Implemented+tested | api/attendance | 20 passing traced tests (direct ID in test title); e.g. FR-037 BR-ATT-006 the present list shows Open sessions of today with elapsed minutes |
| FR-023 | P1 | Capture-side debounce | Implemented+tested | web/station | 7 passing traced tests (ID in describe block); e.g. TC-DUP-003 AC-17 same value at 4:05:00.0 and 4:05:00.8 at the same station: second suppressed |
| FR-024 | P1 | Idempotent event processing | Implemented+tested | api/attendance | 6 passing traced tests (direct ID in test title); e.g. TC-DUP-004 NFR-014 API-004 concurrent duplicates of one event ID produce one record (replay or 409) |
| FR-025 | P1 | One open session per student | Implemented+tested | api/attendance | 6 passing traced tests (direct ID in test title); e.g. NFR-003 NFR-004 TC-INT-003 50 concurrent scans of different students each open exactly one session |
| FR-026 | P1 | Long open sessions | Implemented+tested | api/attendance | 8 passing traced tests (direct ID in test title); e.g. TC-DAY-001 FR-054 at day close Open sessions become Incomplete + Needs review with no invented departure |
| FR-027 | P1 | Impossible durations | Implemented+tested | domain | 1 passing traced tests (direct ID in test title); e.g. TC-FR-003 FR-027 BR-ATT-013 sessions with invalid times are excluded from totals until resolved |
| FR-028 | P1 | Clock discrepancy | Implemented+tested | domain | 10 passing traced tests (direct ID in test title); e.g. BR-ATT-031 boundary: exactly 60 s difference is within tolerance, 61 s is flagged |
| FR-029 | P1 | Attendance day and time zone | Implemented+tested | domain | 9 passing traced tests (direct ID in test title); e.g. BR-ATT-030 midnight boundary in Asia/Dhaka: 17:59:59.999Z is the old day, 18:00:00Z the new day |
| FR-030 | P1 | Visit-level attendance | Implemented+tested | domain | 1 passing traced tests (direct ID in test title); e.g. TC-FR-004 FR-030 BR-ATT-033 one visit is one session whatever the programs: in then out gives one session |
| FR-031 | P1 | Four feedback families | Implemented+tested | web/station | 13 passing traced tests (direct ID in test title); e.g. TC-CHD-001 / FR-107: Ready shows Bangla first, then English, with lang attributes |
| FR-032 | P1 | Minimal personal display | Implemented+tested | web/station | 11 passing traced tests (direct ID in test title); e.g. maps outcomes to S3/S4/S5/S6/S7 families |
| FR-033 | P1 | Scanner beep is not success | Manual-only | other | Scanner beep/light configuration is a scanner programming step (docs/station/scanner-configuration.md); needs bench (BLK-03). Software side: success only after durable save (FR-005, tested). |
| FR-034 | P1 | Per-center confirmation settings | Partial | web/station | Settings accept confirmation_mode 'symbol' (packages/contracts/src/settings.ts) but there is no per-student symbol in the student record or roster and the station renders nothing symbol-specific (no 'symbol' handling in apps/web/src/station). Language order and volume are implemented and tested. OQ-021 / BLK-04. |
| FR-035 | P1 | Not-saved state | Implemented+tested | web/station | 11 passing traced tests (direct ID in test title); e.g. TC-CHD-001 / FR-107: Ready shows Bangla first, then English, with lang attributes |
| FR-036 | P1 | Today screen | Implemented+tested | api/live | 12 passing traced tests (direct ID in test title); e.g. TC-UX-006 TC-RES-007 TC-OFF-003 FR-100 shows unsent scans in the strip and as an attention item with a fix route |
| FR-037 | P1 | Currently present list | Implemented+tested | api/attendance | 10 passing traced tests (direct ID in test title); e.g. TC-DATA-005 DATA-007 FR-020 sessions of a day are listed with states and paginated by cursor |
| FR-038 | P1 | Live updates and freshness | Implemented+tested | api/core | 16 passing traced tests (direct ID in test title); e.g. anonymous 401, station 403, other center 404, own center 200 |
| FR-039 | P1 | Arrivals and departures feed | Implemented+tested | web/staff-today | 4 passing traced tests (direct ID in test title); e.g. TC-FR-005 FR-039 manual and corrected rows carry their source mark and link the correction |
| FR-040 | P1 | Needs-attention queue | Implemented+tested | api/live | 12 passing traced tests (direct ID in test title); e.g. TC-STF-001 FR-036 shows the four zones in fixed order with the status strip first |
| FR-041 | P1 | Student search | Implemented+tested | api/reporting | 4 passing traced tests (direct ID in test title); e.g. SEC-006 search never returns another center (HQ without a center filter sees both) |
| FR-042 | P1 | Attendance history | Implemented+tested | api/reporting | 14 passing traced tests (direct ID in test title); e.g. API-008 history pages with a stable cursor and no duplicates |
| FR-043 | P1 | Session detail with original evidence | Implemented+tested | api/reporting | 5 passing traced tests (direct ID in test title); e.g. IMP-008 a session of another center is 404; Center Staff outside the window are 403 |
| FR-044 | P1 | Corrections and activity views | Implemented+tested | api/reporting | 4 passing traced tests (direct ID in test title); e.g. TC-FR-006: loads visits of the selected center for the last 7 days, then corrections and activity tabs |
| FR-045 | P1 | Manual arrival | Implemented+tested | domain | 21 passing traced tests (direct ID in test title); e.g. TC-COR-001 TC-DATA-006 FR-046 DATA-008 staff add a missing departure; the original stays visible, audit + outbox + l |
| FR-046 | P1 | Manual departure | Implemented+tested | domain | 11 passing traced tests (direct ID in test title); e.g. TC-COR-002 FR-045 BR-ATT-021 a manual arrival needs a reason, cannot be in the future and never creates a second Ope |
| FR-047 | P1 | Convert ignored repeat to departure | Implemented+tested | domain | 7 passing traced tests (direct ID in test title); e.g. TC-COR-003 AC-25 the 4:28 PM repeat becomes a departure at its own capture time |
| FR-048 | P1 | Corrections as new records | Implemented+tested | domain | 13 passing traced tests (direct ID in test title); e.g. TC-COR-001 TC-DATA-006 FR-046 DATA-008 staff add a missing departure; the original stays visible, audit + outbox + l |
| FR-049 | P1 | Void, replace and move | Implemented+tested | api/corrections | 8 passing traced tests (direct ID in test title); e.g. TC-COR-009 FR-052 a routine correction can be undone by its actor within the window, not by another person |
| FR-050 | P1 | Correction authority and approval | Implemented+tested | api/corrections | 24 passing traced tests (direct ID in test title); e.g. TC-COR-005 TC-NFR-021 TC-E2E-005 staff propose a void; the lead approves it; live attention events follow |
| FR-051 | P1 | Reporting-period lock | Implemented+tested | api/corrections | 7 passing traced tests (direct ID in test title); e.g. TC-COR-006 TC-BR-002 a locked month needs approval, is flagged changed-after-reporting and listed; reopening is HQ-o |
| FR-052 | P1 | Undo and confirmation | Implemented+tested | api/corrections | 7 passing traced tests (direct ID in test title); e.g. TC-COR-008 FR-053 concurrent edits are detected by optimistic locking |
| FR-053 | P1 | Concurrent edit protection | Implemented+tested | api/students | 36 passing traced tests (direct ID in test title); e.g. TC-UX-001 / TC-STF-004 / TC-COR-001: shows the original values, validates, sends add_departure with version and idem |
| FR-054 | P1 | Day close | Implemented+tested | domain | 16 passing traced tests (direct ID in test title); e.g. TC-DAY-003 FR-026 BR-ATT-014 past the long-stay threshold a visit shows Presence uncertain and stays Open |
| FR-055 | P1 | Close-the-day review | Implemented+tested | web/staff-today | 18 passing traced tests (direct ID in test title); e.g. TC-DAY-001 FR-056 FR-085 the unresolved queue lists visits oldest first |
| FR-056 | P1 | Unresolved visits queue | Implemented+tested | domain | 35 passing traced tests (direct ID in test title); e.g. TC-STF-005 FR-055 close the day: every child still present is checked out or explained |
| FR-057 | P1 | Create student with minimum data | Implemented+tested | api/students | 11 passing traced tests (direct ID in test title); e.g. TC-STU-001 creates a student with the minimum fields only, home center and enrollment |
| FR-058 | P1 | Duplicate check | Implemented+tested | api/students | 9 passing traced tests (direct ID in test title); e.g. TC-STU-002 an existing Rina Akter is flagged and the user must confirm "different student" |
| FR-059 | P1 | Student status lifecycle | Implemented+tested | api/students | 33 passing traced tests (direct ID in test title); e.g. FR-053 a PATCH without a version is refused (400 version_required) |
| FR-060 | P1P | Center assignment and transfer | Implemented+tested | api/students | 23 passing traced tests (direct ID in test title); e.g. TC-STU-003 transfer dates the assignment, moves enrollments and codes, and bumps both rosters |
| FR-061 | P1 | Program enrollments | Implemented+tested | api/students | 10 passing traced tests (direct ID in test title); e.g. FR-063 merge is HQ only (Center Lead 403) and needs a reason |
| FR-062 | P1 | Draft records | Partial | api/students | Drafts are stored (status inactive + record_state draft) and cannot scan (TC-STU-004 tested), but the Today screen does not count them as "incomplete records" (no draft count in modules/live or staff/features/today). |
| FR-063 | P1P | Logical merge | Implemented+tested | api/students | 16 passing traced tests (direct ID in test title); e.g. FR-060 a Center Lead cannot transfer (HQ action) |
| FR-064 | P1 | Link a code to a student | Implemented+tested | api/credentials | 13 passing traced tests (direct ID in test title); e.g. TC-CRD-001 linking the same code to another student is refused (unique for all time) |
| FR-065 | P1 | Credential states and uniqueness | Implemented+tested | api/credentials | 13 passing traced tests (direct ID in test title); e.g. FR-064 links a scanned code: stored hashed and encrypted, listed masked, roster bumped |
| FR-066 | P1 | Replace or revoke a code | Implemented+tested | api/attendance | 13 passing traced tests (direct ID in test title); e.g. TC-CRD-002 a generated card is opaque (>= 64 bits) and the old code is rejected |
| FR-067 | P1 | Several codes per student | Implemented+tested | api/attendance | 4 passing traced tests (direct ID in test title); e.g. TC-DEP-002 FR-020 BR-ATT-009 arrival and departure pair by student across two codes |
| FR-068 | P1 | Opaque student code cards if worksheets do not identify the student | Implemented+tested | api/credentials | 5 passing traced tests (direct ID in test title); e.g. TC-CRD-002 a generated card is opaque (>= 64 bits) and the old code is rejected |
| FR-069 | P1 | Center record and settings | Implemented+tested | domain | 19 passing traced tests (direct ID in test title); e.g. seeded setting defaults equal the domain provisional defaults (DOC-005 §20) |
| FR-070 | P1 | Center switcher | Implemented+tested | web/shell | 3 passing traced tests (direct ID in test title); e.g. lets a multi-center user switch and remembers the choice |
| FR-071 | P1 | Individual staff accounts | Implemented+tested | web/shell | 12 passing traced tests (direct ID in test title); e.g. redirects a deep link to sign-in, signs in and returns to the page |
| FR-072 | P1 | Role-based access with center scope | Implemented+tested | api/security | 155 passing traced tests (direct ID in test title); e.g. shows center staff only the pages their role allows and lands on Today |
| FR-073 | P1 | Multi-factor authentication | Implemented+tested | api/security | 17 passing traced tests (direct ID in test title); e.g. a password-only session is refused on every staff route (401 mfa-required) |
| FR-074 | P1 | Session timeouts | Implemented+tested | api/security | 5 passing traced tests (direct ID in test title); e.g. warns 60 s before a 15 minute limit and expires at the limit |
| FR-075 | P1 | Same-day deactivation | Implemented+tested | api/security | 4 passing traced tests (direct ID in test title); e.g. TC-SEC-007 AC-S5 FR-074 a session idle for 15 minutes is refused (idle_timeout) |
| FR-076 | P1 | Password policy | Partial | api/access | Length rules, Argon2id, paste allowed, no forced change: implemented and tested. The blocklist (apps/api/data/common-passwords.txt, 92,232 lines) is generated from weak base words and mutations and its generator states it is NOT a breach corpus, so "checked against breached lists" is not met. |
| FR-077 | P1 | Break-glass support access | Implemented+tested | api/security | 10 passing traced tests (direct ID in test title); e.g. FR-077 without a grant a technical administrator cannot read student data |
| FR-078 | P1 | Station enrolment | Implemented+tested | web/staff-devices | 23 passing traced tests (direct ID in test title); e.g. pairing code helpers format and normalise |
| FR-079 | P1 | Station heartbeat | Implemented+tested | api/devices | 7 passing traced tests (direct ID in test title); e.g. TC-NFR-091 refused persistent storage raises a storage item |
| FR-080 | P1 | Honest scanner readiness | Implemented+tested | web/staff-devices | 17 passing traced tests (direct ID in test title); e.g. TC-STF-006 / BR-ATT-020: keyboard mode says "ready to receive" and last scan, never connected |
| FR-081 | P1 | Opening test-card check | Implemented+tested | web/station | 8 passing traced tests (direct ID in test title); e.g. TC-STF-006: keyboard mode never reports connected; it reports last scan received |
| FR-082 | P1 | Silence prompt | Implemented+tested | web/staff-devices | 20 passing traced tests (direct ID in test title); e.g. TC-FR-010 TC-NFR-052 TC-OFF-003 FR-079 NFR-017 NFR-031 a station without heartbeat is marked not connected and recov |
| FR-083 | P1 | Device list | Implemented+tested | api/ops | 20 passing traced tests (direct ID in test title); e.g. lists stations per scope; out-of-scope station is 404 |
| FR-084 | P1 | Daily Register | Implemented+tested | api/reporting | 11 passing traced tests (direct ID in test title); e.g. DOC-017 Center Staff may read the Daily Register of their center, not another |
| FR-085 | P1 | Unresolved Visits report | Implemented+tested | domain | 19 passing traced tests (direct ID in test title); e.g. TC-RPT-002 FR-086 corrections log shows before/after, actor, reason and approval |
| FR-086 | P1 | Corrections Log | Implemented+tested | api/reporting | 5 passing traced tests (direct ID in test title); e.g. TC-RPT-002 FR-087 counts and lists rejected scans by outcome with masked values only |
| FR-087 | P1 | Rejected Scans report | Implemented+tested | api/reporting | 5 passing traced tests (direct ID in test title); e.g. TC-RPT-002 FR-086 corrections log shows before/after, actor, reason and approval; filters by status |
| FR-088 | P1 | Monthly Student Summary export | Implemented+tested | api/reporting | 18 passing traced tests (direct ID in test title); e.g. TC-RPT-003 AC-33 attended days, sessions, total time from Closed sessions, unresolved listed, provisional |
| FR-089 | P1 | Safe exports | Implemented+tested | api/reporting | 15 passing traced tests (direct ID in test title); e.g. SEC-009 server refusals: mfa-required, forbidden and too large are explained |
| FR-090 | P1P | Changed-after-reporting report | Implemented+tested | api/corrections | GET /reporting-periods/changes lists corrections to locked months with the student name and exports as `changed_after_reporting` (tested TC-COR-006; the earlier limitation was closed, confirmed by the PRD audit 2026-12-04). |
| FR-092 | P1 | Template import | Implemented+tested | api/students | 11 passing traced tests (direct ID in test title); e.g. TC-IMP-001 dry run shows row problems and imports valid rows plus confirmed duplicates |
| FR-093 | P1 | Dry run and row-level errors | Implemented+tested | api/students | 6 passing traced tests (direct ID in test title); e.g. TC-IMP-001 500 rows with 20 errors: preview, counts and row-level errors; no student created |
| FR-094 | P1 | Recorded and reversible batches | Implemented+tested | api/students | 7 passing traced tests (direct ID in test title); e.g. TC-IMP-003 Center Staff and Center Lead are refused (HQ only). Reversal removes created students with no history and deactivates those with history (DOC-046), recorded as an interpretation in decision-log section D |
| FR-095 | P1 | Import permissions | Implemented+tested | api/students | 10 passing traced tests (ID in describe block); e.g. TC-IMP-003 Center Staff and Center Lead are refused (HQ only) |
| FR-096 | P1 | Durable local queue at the station | Implemented+tested | web/station | 21 passing traced tests (linked REG-002 test case); e.g. TC-OFF-001 FR-099 an offline batch is applied in capture order and flagged late_sync |
| FR-097 | P1 | Cached minimal roster | Implemented+tested | web/station | 24 passing traced tests (direct ID in test title); e.g. TC-OFF-001: an offline scan of a cached student is a provisional arrival, then a departure |
| FR-098 | P1 | Provisional offline interpretation | Implemented+tested | web/station | 20 passing traced tests (ID in describe block); e.g. TC-OFF-001: an offline scan of a cached student is a provisional arrival, then a departure |
| FR-099 | P1 | Synchronization | Implemented+tested | api/attendance | 22 passing traced tests (direct ID in test title); e.g. TC-INT-002 API-003 a batch returns one result per envelope in request order with per-item errors |
| FR-100 | P1 | Offline visibility and alerts | Partial | web/staff-today | Unsent count is shown in the Today status strip and as a Needs-attention item; the >30 min unsent alert is implemented and tested. The app-shell offline banner (shared/ui/Banner.tsx FreshnessBanner) carries no unsent count, so staff screens other than Today do not show "Saved on station, waiting to send (n)". |
| FR-101 | P1 | Corrections online only | Implemented+tested | api/corrections | 1 passing traced tests (direct ID in test title); e.g. TC-NFR-021 TC-OFF-004 FR-101 SEC-006 stations, read-only roles and other centers cannot correct (404 outside scope) |
| FR-102 | P1 | Audit trail | Implemented+tested | api/security | 18 passing traced tests (direct ID in test title); e.g. TC-INT-005 a correction is not saved when its audit entry fails |
| FR-103 | P1P | Tamper-evident audit | Implemented+tested | api/audit | 10 passing traced tests (direct ID in test title); e.g. TC-AUD-003: verification with anchors reports an intact chain |
| FR-104 | P1 | Audit viewer | Implemented+tested | api/audit | 8 passing traced tests (direct ID in test title); e.g. TC-AUD-001 / FR-102: lists entries with filters and masks secret values in the detail |
| FR-105 | P1 | Paper fallback back-entry | Implemented+tested | api/corrections | 5 passing traced tests (direct ID in test title); e.g. TC-FR-013: registers a sheet and opens it |
| FR-106 | P1 | Bangla and English staff interface | Partial | web/shell | Complete bn/en catalogue (catalogue completeness test), switch at sign-in and header, remembered per user (PATCH /users/me): tested. No per-center default language exists (no locale setting in packages/contracts/src/settings.ts). |
| FR-107 | P1 | Bangla-first station messages | Blocked-external | web/station | Bangla-first station messages implemented and tested (research-quoted keys); acceptance requires native-speaker review of draft strings: BLK-07. |
| FR-108 | P1 | Formats | Implemented+tested | domain | 14 passing traced tests (ID in describe block); e.g. formats 12-hour time with AM/PM in Asia/Dhaka (English) |
| FR-109 | P1 | API-first internal architecture | Implemented+tested | other | docs/api/check-openapi-coverage.test.mjs rule 6 (web calls only documented /api/v1 routes) passed; CI step openapi:check. NOTE: openapi:check failed during this audit because another agent was editing routes (working tree), see Integration notes. |
| FR-110 | P1 | External identifier mapping (dormant) | Implemented+tested | api/integration | 1 passing traced tests (linked REG-002 test case); e.g. TC-API-003 external identifiers are empty and the application role cannot change or delete them |
| FR-111 | P1 | No IMS connection in phase one | Implemented+tested | api/integration | 2 passing traced tests (linked REG-002 test case); e.g. TC-API-001 no integration, external-identifier, webhook or IMS route is registered |
| FR-112 | P1 | Event contract and outbox | Implemented+tested | api/integration | 1 passing traced tests (linked REG-002 test case); e.g. TC-API-003 external identifiers are empty and the application role cannot change or delete them |
| FR-113 | P1P | Data subject requests | Implemented+tested | api/privacy | 26 passing traced tests (direct ID in test title); e.g. TC-NFR-025 registers a request with a due date 30 days after receipt and audits it |
| FR-114 | P1 | Consent reference | Implemented+tested | api/students | 9 passing traced tests (direct ID in test title); e.g. TC-NFR-022 counts active students without consent reference who can still scan |
| FR-115 | P1 | Monthly summary data contract | Implemented+tested | api/reporting | 18 passing traced tests (direct ID in test title); e.g. TC-RPT-003 FR-088 FR-089 monthly summary CSV keeps Bangla, carries schema version and a provisional file name |
| NFR-001 | P1 | Online scan confirmation time, from end of scanner input to result on the station screen | Partial | tools | Only a burst harness smoke (TC-PERF-002) exists; no load test and no 30 fps pilot video. Load tooling missing (BLK-11), pilot (BLK-09). |
| NFR-002 | P1 | Confirmation time when the station answers from its local queue | Partial | web/station | Local-queue confirmation is functionally tested (TC-OFF-001 / NFR-002) but the p95 0.3 s / p99 0.5 s timing is not measured. |
| NFR-003 | P1 | API response time for scan and staff endpoints | Partial | api/attendance | Single-scan latency smoke within p95 target; no load-test histogram (BLK-11). |
| NFR-004 | P1 | Database commit time for one scan transaction | Partial | api/attendance | Commit-time smoke only; no pg_stat_statements under load (BLK-11). |
| NFR-005 | P1 | Student lookup by credential | Partial | api/attendance | Lookup smoke only; no 50,000-credential load test (BLK-11). |
| NFR-006 | P1 | Staff dashboard shows a new event | Partial | api/live | Freshness states tested; 5 s p95 dashboard latency not measured. |
| NFR-007 | P1 | Staff screen interaction responsiveness (Interaction to Next Paint) | Implemented, untested | non-functional | No INP measurement on the slowest supported PC. |
| NFR-008 | P1 | History search over 12 months | Implemented+tested | api/reporting | 8 passing traced tests (direct ID in test title); e.g. TC-STF-004 FR-042 per-student history shows state, source, times and whole-minute duration |
| NFR-009 | P1 | Monthly report generation for one center | Implemented+tested | api/reporting | 4 passing traced tests (direct ID in test title); e.g. TC-PERF-006 NFR-008 FR-041 search by Bangla name, English name and number answers in under 1 s |
| NFR-010 | P1 | Sustained capacity headroom | Blocked-external | tools | Soak test 30 scans/s for 15 min with 630 dashboards not runnable: no k6/Locust (BLK-11). |
| NFR-011 | P1 | Unknown codes create no attendance record | Implemented+tested | api/attendance | 2 passing traced tests (direct ID in test title); e.g. TC-UNK-001 FR-014 BR-ATT-001 AC-05 unknown code: no attendance, ask-your-teacher family |
| NFR-012 | P1 | Accidental repeated scans create no incorrect attendance record | Implemented+tested | api/attendance | 3 passing traced tests (direct ID in test title); e.g. TC-DUP-001 FR-019 BR-ATT-007 a repeat inside the arrival guard is an ignored repeat linked to the session |
| NFR-013 | P1 | No false success: a result is shown only after durable save | Partial | web/station | Fault injection exists (DB refused/black-holed, API crash mid-batch, station tests) but not the required >= 50 trials; power-cut trials are HIL (TEST-006). |
| NFR-014 | P1 | Retries of one scan create exactly one event | Implemented+tested | api/attendance | 11 passing traced tests (direct ID in test title); e.g. NFR-003 NFR-004 TC-INT-003 50 concurrent scans of different students each open exactly one session |
| NFR-015 | P1 | Correct outcome rate against the paper register | Manual-only | api/attendance | Pilot reconciliation against paper register (BLK-09). |
| NFR-016 | P1 | First-pass read rate on real worksheets | Manual-only | non-functional | Bench test with >= 50 real worksheets (BLK-02, BLK-03). |
| NFR-017 | P1 | Scanner/station readiness visible to staff | Implemented+tested | web/staff-devices | 16 passing traced tests (direct ID in test title); e.g. TC-STF-006 BR-ATT-020 FR-080 readiness changes are logged and audited; keyboard mode never "connected" |
| NFR-018 | P1 | Server error rate | Implemented+tested | api/ops | 4 passing traced tests (ID in describe block); e.g. requires ops.read or the scrape token |
| NFR-019 | P1P | Cloud service availability during center operating hours | Blocked-external | non-functional | Synthetic check and alerts exist; availability can only be measured in production (BLK-01). |
| NFR-020 | P1P | Capture availability at the center (scanning possible) | Implemented+tested | api/ops | 4 passing traced tests (direct ID in test title); e.g. TC-NFR-005 computes capture time over the operating span and compares with the 99% target |
| NFR-021 | P1 | Freshness state shown to staff is correct | Implemented+tested | api/live | 7 passing traced tests (direct ID in test title); e.g. Live <= 10 s, Delayed 10-30 s, Stale 30 s-2 min, Offline > 2 min |
| NFR-022 | P1P | Planned maintenance | Manual-only | non-functional | Process (docs/ops/maintenance/README.md). |
| NFR-023 | P1P | Releases without downtime | Implemented, untested | non-functional | CI step "Staging stack smoke (zero-downtime release, rollback)" in .github/workflows/ci.yml; not run in this audit (needs Docker). |
| NFR-024 | P1 | Saved records survive center computer restart | Implemented+tested | web/station | 1 passing traced tests (linked REG-002 test case); e.g. TC-CHD-011 / TC-RES-001 / TC-RES-002: restart keeps the queue, the sequence and today’s presence |
| NFR-025 | P1 | Database synchronous commit | Implemented, untested | non-functional | ingestion.ts sets SET LOCAL synchronous_commit = on per scan transaction; no test asserts it. |
| NFR-026 | P1 | Station local storage durability | Implemented+tested | web/station | 1 passing traced tests (linked REG-002 test case); e.g. TC-CHD-011 / TC-RES-001 / TC-RES-002: restart keeps the queue, the sequence and today’s presence |
| NFR-027 | P1 | Saved versus waiting labels | Implemented+tested | web/station | 6 passing traced tests (direct ID in test title); e.g. TC-STF-006 / BR-ATT-020: keyboard mode says "ready to receive" and last scan, never connected |
| NFR-028 | P1 | Corrections preserve the original | Implemented+tested | domain | 10 passing traced tests (direct ID in test title); e.g. TC-COR-007 / FR-048: problem+json field errors are shown next to the field |
| NFR-029 | P1 | Daily station-to-server reconciliation | Implemented+tested | api/attendance | 1 passing traced tests (direct ID in test title); e.g. TC-OPS-018 TC-NFR-009 NFR-029 OPS-021 the daily reconciliation reports station sequence gaps |
| NFR-030 | P1 | Offline capture | Blocked-external | non-functional | Offline queue implemented and tested; maximum offline duration is a BKL decision (OQ-004, BLK-04). |
| NFR-031 | P1 | Unsent scan alert | Implemented+tested | web/station | 8 passing traced tests (direct ID in test title); e.g. lists only codes the server would accept here; hashes use the roster salt, not the pepper |
| NFR-032 | P1 | Independent of IMS | Implemented+tested | api/integration | 1 passing traced tests (linked REG-002 test case); e.g. TC-NFR-011 there are no IMS / integration configuration keys |
| NFR-033 | P1P | Recovery point objective for the central database | Blocked-external | non-functional | WAL archive and PITR scripts exist (infra/backup/bin); RPO only provable on the real host (BLK-01). |
| NFR-034 | P1P | Recovery time objective for the central service | Blocked-external | non-functional | Restore scripts exist; RTO drill needs the real host (BLK-01). |
| NFR-035 | P1P | Restore of one center's service after a P1 incident | Blocked-external | non-functional | Needs incident/drill records on the real service (BLK-01). |
| NFR-036 | P1 | Stations keep sent events for resend | Implemented+tested | web/station | 6 passing traced tests (direct ID in test title); e.g. FR-005: an event and the persisted sequence are written in one transaction and survive reopening |
| NFR-037 | P1 | Station hardware swap | Manual-only | non-functional | Replacement drill (docs/station/replacement.md). |
| NFR-038 | P1 | Backups succeed | Implemented, untested | non-functional | Failure status writing tested (infra/backup/tests/test-job-status.sh 16/16 passed); alert timing test is promtool in CI only (not run here). |
| NFR-039 | P1 | Backups encrypted and stored off the production host and account | Blocked-external | non-functional | Production dump refuses to run without BACKUP_REMOTE (tested); the off-site/off-account bucket needs the host decision (BLK-01). |
| NFR-040 | P1P | Immutable or offline copy | Blocked-external | non-functional | Isolated-copy script refuses without a target (tested); immutable target needs BLK-01. |
| NFR-041 | P1P | Backup retention | Implemented+tested | non-functional | infra/backup/tests/test-retention.sh: 35 daily / 12 weekly / 12 monthly kept (20/20 passed). |
| NFR-042 | P1P | Timed restore drill reconciled to production counts | Blocked-external | non-functional | CI restore drill on synthetic data; quarterly production drill needs BLK-01. |
| NFR-043 | P1P | Restore drill success | Blocked-external | non-functional | Restore check failure reporting tested; drill records need BLK-01. |
| NFR-044 | P1 | Restore authority | Implemented+tested | non-functional | Two-person restore and restore log tested (test-job-status.sh, 16/16). |
| NFR-045 | P1 | Transport security | Implemented, untested | api/security | HSTS/security headers tested on every response class; TLS 1.2+ is Caddy edge config validated only in CI (caddy validate); TLS scan needs the host (BLK-01). |
| NFR-046 | P1 | Named accounts and MFA for HQ, admin and support | Implemented, untested | non-functional | Individual accounts and MFA enforcement tested under FR-071/FR-073; no account-audit report by this ID. |
| NFR-047 | P1 | Session timeouts | Implemented+tested | web/staff-users | 1 passing traced tests (linked REG-002 test case); e.g. TC-SEC-001 TC-STF-007 FR-072 FR-073 ends a role and resets two-step sign-in with reason and version |
| NFR-048 | P1 | Station least privilege | Implemented+tested | api/devices | 2 passing traced tests (direct ID in test title); e.g. TC-NFR-015 TC-CHD-010 station credentials cannot call staff endpoints and vice versa |
| NFR-049 | P1 | Center isolation | Implemented+tested | api/security | 2 passing traced tests (direct ID in test title); e.g. SEC-028 TC-SEC-002 a request naming another center is denied with 404 and logged as an alert |
| NFR-050 | P1 | Audit log of corrections, logins, exports and role changes | Implemented+tested | api/audit | 4 passing traced tests (direct ID in test title); e.g. TC-AUD-003 NFR-050 a prefix removed outside the retention path is reported as a broken chain |
| NFR-051 | P1 | Encryption at rest | Blocked-external | non-functional | Credential values AES-256-GCM and backups age-encrypted; database disk encryption depends on the host (BLK-01). |
| NFR-052 | P1 | Vulnerability remediation | Implemented, untested | api/security | CI runs pnpm audit (high), trivy and gitleaks nightly; remediation SLA is a process. |
| NFR-053 | P1 | Verification standard | Manual-only | non-functional | docs/security/asvs-checklist.md; formal review before G4. |
| NFR-054 | P1P | Independent penetration test before national rollout | Manual-only | non-functional | Independent penetration test (external, quote required). |
| NFR-055 | P1 | Only authorized staff correct attendance | Implemented+tested | api/corrections | 4 passing traced tests (ID in describe block); e.g. TC-COR-005 TC-NFR-021 TC-E2E-005 staff propose a void; the lead approves it; live attention events follow |
| NFR-056 | P1 | Station data minimisation | Implemented+tested | web/station | 1 passing traced tests (linked REG-002 test case); e.g. TC-CHD-002 / WCAG 1.4.1: each family has its own colour, an icon and text |
| NFR-057 | P1 | Guardian consent recorded before scanning (if BKL approves gate) | Implemented+tested | api/privacy | 4 passing traced tests (ID in describe block); e.g. TC-NFR-022 counts active students without consent reference who can still scan |
| NFR-058 | P1 | No profiling or third-party tracking | Implemented+tested | api/security | 1 passing traced tests (direct ID in test title); e.g. TC-NFR-023 TC-SEC-035 NFR-058 the web app embeds no third-party scripts, fonts or trackers |
| NFR-059 | P1 | No personal data in logs | Implemented+tested | api/security | 5 passing traced tests (direct ID in test title); e.g. TC-SEC-014 values echoed by PostgreSQL are redacted, constraint names kept |
| NFR-060 | P1P | Retention and deletion jobs | Implemented+tested | api/audit | Retention jobs implemented and tested; purge disabled (report mode) until BKL/counsel set periods (BLK-05). |
| NFR-061 | P1P | Data subject access and deletion handling | Implemented+tested | api/privacy | 14 passing traced tests (direct ID in test title); e.g. TC-NFR-025 registers a request with a due date 30 days after receipt and audits it |
| NFR-062 | P1 | Hosting location consistent with law | Blocked-external | non-functional | Counsel sign-off (BLK-05, BLK-01). |
| NFR-063 | P1 | Capacity headroom | Blocked-external | non-functional | Needs the NFR-010 load test (BLK-11). |
| NFR-064 | P1 | Storage alert | Implemented, untested | non-functional | BklDatabaseStorageHigh / BklDiskUsageHigh alert rules; promtool timing tests CI-only (not run here); validate_monitoring.py passed. |
| NFR-065 | P1 | Center ID on every record | Implemented, untested | non-functional | center_id present on business tables in migrations; no schema test asserts 100%. Reviewer catalogue query (migrated cmp template DB): 30 tables have center_id NOT NULL; audit_event, configuration, export_file, export_log, import_batch, job, role_assignment, break_glass_grant allow NULL (global/HQ rows by design); student, scan_credential, staff_user have none (DOC-013 §21.3 defines the learner independent of centers). 'Every business row' therefore needs a documented allow-list in the schema test. |
| NFR-066 | P1P | Scaling triggers | Blocked-external | tools | Capacity review tool tested; thresholds Blocked - BKL decision pending (BLK-04). |
| NFR-067 | P1 | Touches needed per scan | Implemented, untested | non-functional | Scan-only station (FR-001 tested); no test tagged for zero touches. |
| NFR-068 | P1 | Outcome understood without reading | Manual-only | non-functional | Child usability rounds (BLK-08). |
| NFR-069 | P1 | Unaided scanning | Manual-only | non-functional | Pilot assistance log (BLK-08, BLK-09). |
| NFR-070 | P1 | Distinct outcomes | Implemented+tested | web/station | 1 passing traced tests (linked REG-002 test case); e.g. TC-CHD-001 / FR-107: Ready shows Bangla first, then English, with lang attributes |
| NFR-071 | P1 | Errors raise a staff alert | Implemented, untested | web/station | Unknown/revoked/inactive/other-center scans create attention items (tested per case); no test proves 100% of Ask-teacher outcomes (incl. station-local not_saved) raise a staff alert. |
| NFR-072 | P1P | Interval between children at peak | Manual-only | non-functional | Pilot video timing (BLK-09). |
| NFR-073 | P1 | 'Is this student here?' answered | Manual-only | api/live | Staff usability task T2 (TEST-009); Today screen implemented and tested. |
| NFR-074 | P1 | Missed scan corrected | Manual-only | web/staff-corrections | UI step count (<= 5 actions) tested; the 30 s target needs usability task T3. |
| NFR-075 | P1 | Staff learnability | Manual-only | non-functional | Staff usability round. |
| NFR-076 | P1 | Corrections reviewable and reversible | Implemented+tested | non-functional | Evidence via TC-COR-004 / TC-COR-009 correction, void/replace and undo tests (not tagged NFR-076). |
| NFR-077 | P1 | Full Bangla and English | Blocked-external | api/access | Catalogue completeness test passes (every key in bn and en); Bangla drafts need native review (BLK-07). |
| NFR-078 | P1 | Consistent navigation | Implemented, untested | non-functional | Single StaffLayout navigation (StaffLayout.test.tsx); no cross-screen consistency check. |
| NFR-079 | P1 | Screen sizes | Implemented, untested | non-functional | See UX-020. |
| NFR-080 | P1 | Staff screens conform to WCAG 2.2 AA | Partial | non-functional | No axe-core run of staff screens in CI; axe is used only in apps/web/src/station/e2e/station.pw.ts. An e2e/a11y harness was being added by another agent (uncommitted) during the audit. No manual NVDA audit. |
| NFR-081 | P1 | Staff touch/click targets | Implemented, untested | non-functional | See UX-019. |
| NFR-082 | P1 | Station touch targets (if any are ever added) | Implemented, untested | non-functional | Station has no child touch targets; the station staff panel (PIN dialog, buttons) has no 44 px check. |
| NFR-083 | P1 | Colour never the only cue | Implemented+tested | non-functional | Evidence via UX-018 tests (badges, freshness indicator carry words; station families have icon + text). |
| NFR-084 | P1 | Sound always paired with visual feedback | Implemented, untested | web/station | Every family has visual + text (tested); no explicit sound-off test. |
| NFR-085 | P1 | Keyboard-only operation of staff functions | Implemented, untested | non-functional | See UX-026. |
| NFR-086 | P1 | Bangla text correct at 200% zoom | Implemented, untested | non-functional | See UX-027. |
| NFR-087 | P1 | Release passes the supported-configuration matrix | Blocked-external | non-functional | Supported-configuration matrix needs the center survey (BLK-10). |
| NFR-088 | P1 | Payload sizes | Implemented+tested | non-functional | docs/api/check-openapi-coverage.test.mjs rules 8-9 payload bounds passed; body limits in app.ts. |
| NFR-089 | P1 | Scanner compatibility | Manual-only | non-functional | Bench test of >= 2 local scanner models (BLK-03). |
| NFR-090 | P1 | Scanner replacement | Manual-only | non-functional | Replacement drill. |
| NFR-091 | P1 | Unsupported storage modes detected | Implemented+tested | web/station | 8 passing traced tests (direct ID in test title); e.g. TC-STF-006 / BR-ATT-020: keyboard mode says "ready to receive" and last scan, never connected |
| NFR-092 | P1P | Updates reach stations without center action | Implemented+tested | web/staff-ops | 8 passing traced tests (ID in describe block); e.g. TC-OPS-012 an optional update applies only inside the window, when quiet and fully sent |
| NFR-093 | P1P | Rollback time | Implemented, untested | non-functional | Rollback rehearsed in the CI staging smoke step; not run here. |
| NFR-094 | P1P | Outdated stations blocked from submitting incompatible data | Implemented+tested | web/station | 30 passing traced tests (direct ID in test title); e.g. OPS-015 update window may span midnight and is evaluated in the local time zone |
| NFR-095 | P1 | Per-center configuration versioned and audited | Implemented+tested | non-functional | Evidence via FR-069 / TC-FR-007 settings tests (versioned, audited). |
| NFR-096 | P1 | 'Copy diagnostics' on the station (version, browser, persistence, queue depth, last 20 outcomes, no names) | Implemented+tested | web/station | 1 passing traced tests (linked REG-002 test case); e.g. TC-NFR-042: copy diagnostics has version, persistence and queue but no names, values or credential |
| NFR-097 | P1 | Automated tests on every change | Implemented+tested | e2e | CI runs every suite on push/PR; RTM --gate passes on this run but is not wired into ci.yml. |
| NFR-098 | P1 | API-ready: published specification before rollout | Implemented+tested | non-functional | OpenAPI committed and CI drift check exists. Working-tree drift observed during audit (concurrent edits). |
| NFR-099 | P1 | Operational runbooks | Implemented, untested | non-functional | Runbooks exist (docs/ops/runbooks, docs/station/replacement.md, docs/ops/restore, docs/ops/incident); drills not run. |
| NFR-100 | P1 | Structured logs without personal data | Implemented+tested | api/security | 1 passing traced tests (ID in describe block); e.g. TC-SEC-014 NFR-059 no sensitive value reaches the log stream |
| NFR-101 | P1 | Error alerting | Implemented, untested | non-functional | BklErrorSpike / BklErrorRateHigh rules; promtool test CI-only. |
| NFR-102 | P1 | External health check | Implemented+tested | api/ops | 4 passing traced tests (direct ID in test title); e.g. TC-NFR-048 /ops/ready is public, carries no personal data and reports the job scheduler |
| NFR-103 | P1P | Synthetic scan during operating hours | Implemented, untested | non-functional | bkl-synthetic-check service + BklSyntheticScanFailing; not exercised here. |
| NFR-104 | P1 | Station heartbeat | Implemented+tested | api/devices | 1 passing traced tests (direct ID in test title); e.g. TC-FR-011 TC-NFR-050 FR-083 NFR-104 returns server time, clock offset, versions and station settings; logs it |
| NFR-105 | P1 | Silent-station alert | Implemented+tested | api/devices | 1 passing traced tests (linked REG-002 test case); e.g. TC-FR-082 TC-NFR-051 silence in a class session asks for the test card |
| NFR-106 | P1 | Unsent scans alert | Implemented+tested | api/devices | 1 passing traced tests (linked REG-002 test case); e.g. TC-FR-010 TC-NFR-052 TC-OFF-003 FR-079 NFR-017 NFR-031 a station without heartbeat is marked not connected and recov |
| NFR-107 | P1 | Backup alerts | Implemented, untested | non-functional | BklBackupFailed rule + tested status writing; alert timing test CI-only. |
| NFR-108 | P1 | Latency histograms per center | Implemented+tested | api/ops | 6 passing traced tests (direct ID in test title); e.g. requires ops.read or the scrape token |
| NFR-109 | P1P | Audit retention protected from edit | Blocked-external | api/audit | Audit append-only and protected (tested); retention period undecided OQ-016 (BLK-05). |
| SEC-001 | P1 | Kiosk mode in a separate OS account | Manual-only | api/devices | Kiosk OS account (docs/station/pc-setup-and-kiosk.md, hardening-checklist.md); BLK-10. |
| SEC-002 | P1 | Device credential limited to submit scan and status | Implemented+tested | api/devices | 10 passing traced tests (direct ID in test title); e.g. TC-SEC-003 an unknown or malformed station credential is 401 and creates no evidence |
| SEC-003 | P1 | Minimal child display | Implemented+tested | web/station | 2 passing traced tests (direct ID in test title); e.g. TC-CHD-002 / WCAG 1.4.1: each family has its own colour, an icon and text |
| SEC-004 | P1 | Strict scan input validation | Implemented+tested | web/station | 24 passing traced tests (direct ID in test title); e.g. script, control-character and over-long values never create attendance and are never echoed raw |
| SEC-005 | P1 | Opaque, revocable codes | Implemented+tested | api/credentials | 13 passing traced tests (direct ID in test title); e.g. Center Staff cannot link or list codes |
| SEC-006 | P1 | Server-side role and center checks | Implemented+tested | api/reporting | 193 passing traced tests (direct ID in test title); e.g. FR-077 without a grant a technical administrator cannot read student data |
| SEC-007 | P1 | Idle timeout 15 min plus absolute limit | Implemented+tested | api/security | 2 passing traced tests (linked REG-002 test case); e.g. TC-SEC-006 sign-out ends the session on the server; replaying the cookie fails |
| SEC-008 | P1 | CSRF protection, output encoding, Content Security Policy | Implemented+tested | api/security | 15 passing traced tests (direct ID in test title); e.g. JSON, problem (401/403/404/400), and health responses all carry the headers |
| SEC-009 | P1 | Export as a separate, scoped, logged permission | Implemented+tested | api/reporting | 10 passing traced tests (direct ID in test title); e.g. TC-SEC-010 neutralises cells that start with = + - @ tab or carriage return |
| SEC-010 | P1 | Individual accounts and NIST password rules | Implemented+tested | api/security | 4 passing traced tests (linked REG-002 test case); e.g. TC-SEC-008 ASVS V6.3 unknown login and wrong password give the same 401 problem |
| SEC-011 | P1 | MFA for HQ admin, technical admin and exports | Implemented+tested | api/security | 7 passing traced tests (ID in describe block); e.g. a password-only session is refused on every staff route (401 mfa-required) |
| SEC-012 | P1 | Throttling and lockout | Implemented+tested | api/security | 4 passing traced tests (linked REG-002 test case); e.g. TC-SEC-008 ASVS V6.3 unknown login and wrong password give the same 401 problem |
| SEC-013 | P1 | Same-day deactivation and session revocation | Implemented+tested | api/security | 3 passing traced tests (linked REG-002 test case); e.g. TC-SEC-007 AC-S5 FR-074 a session idle for 15 minutes is refused (idle_timeout) |
| SEC-014 | P1P | MFA for all center leads | Implemented+tested | security/compliance | Reviewer: apps/api/src/modules/access/auth.test.ts:195 'forces enrolment for roles that require MFA' (center_lead -> mfa_enrolment_required, passing) and packages/contracts/src/permissions.test.ts:24 (center_lead in roleRequiresMfa, passing). Not tagged SEC-014 / TC-SEC-021. |
| SEC-015 | P1 | Append-only attendance events | Implemented+tested | api/audit | 3 passing traced tests (direct ID in test title); e.g. TC-AUD-002 / FR-102: export downloads the server CSV (MFA-gated permission) |
| SEC-016 | P1 | Idempotency and duplicate window | Implemented+tested | api/attendance | 2 passing traced tests (direct ID in test title); e.g. TC-SEC-022 SEC-016 API-004 a missing Idempotency-Key is 400; a key different from event_id is 400 |
| SEC-017 | P1P | Rate limits | Implemented+tested | api/security | 4 passing traced tests (ID in describe block); e.g. per user: the 6th request in a minute is 429 problem+json with Retry-After; another user is unaffected |
| SEC-018 | P1P | Versioned API with schema validation | Implemented+tested | api/security | 5 passing traced tests (ID in describe block); e.g. TC-SEC-023 API-018 JSON bodies over 1 MiB are refused with 413 before any processing |
| SEC-019 | P1 | Database on private network, least privilege, encryption at rest | Blocked-external | security/compliance | Least-privilege bkl_app role tested (cannot change ledger); private network and encryption at rest are host (BLK-01). |
| SEC-020 | P1P | Row-level security | Implemented+tested | security/compliance | See DATA-013 (DB-level RLS tests in apps/api/src/core/db/constraints.test.ts, passing). |
| SEC-021 | P1 | TLS, hardened hosts, patching SLA | Blocked-external | security/compliance | Caddy TLS + headers; host hardening and patch SLA need the host (BLK-01). |
| SEC-022 | P1 | Secrets vault and MFA on cloud consoles | Blocked-external | api/security | Secrets only from env (tested no secrets committed); vault and console MFA need production accounts (BLK-06). |
| SEC-023 | P1P | WAF or edge rate limiting | Blocked-external | security/compliance | App-level rate limits tested; WAF/edge limiting is infrastructure (BLK-01). |
| SEC-024 | P1 | Workstation baseline: supported OS, auto updates, endpoint protection, no admin rights | Manual-only | security/compliance | Workstation baseline (BLK-10). |
| SEC-025 | P1P | Full-disk encryption on center PCs | Manual-only | security/compliance | Full-disk encryption on center PCs (BLK-10). |
| SEC-026 | P1 | Encrypted, separate-credential, immutable backups | Blocked-external | security/compliance | age-encrypted dumps and separate credentials; immutable copy target needs BLK-01. |
| SEC-027 | P1 | Monthly restore test | Blocked-external | security/compliance | Restore check script + BklRestoreCheckTooOld; monthly test on real backups needs BLK-01. |
| SEC-028 | P1 | Security event log with alerts | Implemented+tested | api/security | 14 passing traced tests (direct ID in test title); e.g. AC-S6 the API database role cannot change or delete audit or raw scan evidence |
| SEC-029 | P1P | Hash-chained audit with daily off-system digest | Implemented+tested | api/audit | Hash chain + digest verification tested (API audit tests; scripts/ops/tests SEC-029 5/5). Off-system digest destination depends on BLK-01. |
| SEC-030 | P1 | No personal data in logs or error pages | Implemented+tested | api/security | 7 passing traced tests (direct ID in test title); e.g. a 500 carries no stack trace, SQL, error message or personal data |
| SEC-031 | P1 | Data processing agreement, incident procedure, staff guidance sheet | Blocked-external | security/compliance | Incident procedure docs/ops/incident; DPA and staff guidance need BKL/counsel (BLK-05). |
| SEC-032 | P1P | Independent penetration test before national rollout | Manual-only | security/compliance | External penetration test. |
| SEC-035 | P1 | Guardian consent | Implemented+tested | security/compliance | Consent reference stored and gate enforced (TC-FR-015, DATA-022 tests); collection is BKL (BLK-05). |
| SEC-036 | P1 | Transparency notice | Manual-only | security/compliance | Notices are BKL responsibility (drafts in docs/privacy). |
| SEC-037 | P1P | Data subject rights | Implemented+tested | api/privacy | 5 passing traced tests (ID in describe block); e.g. TC-FR-014 completing as exported before an export exists is refused (409 export_missing) |
| SEC-038 | P1 | No profiling or tracking | Implemented+tested | api/security | 1 passing traced tests (linked REG-002 test case); e.g. TC-NFR-023 TC-SEC-035 NFR-058 the web app embeds no third-party scripts, fonts or trackers |
| SEC-039 | P1 | No biometrics or photos | Implemented+tested | api/students | 8 passing traced tests (linked REG-002 test case); e.g. TC-STU-001 creates a student with the minimum fields only, home center and enrollment |
| SEC-040 | P1 | Data processing agreement | Blocked-external | security/compliance | Signed DPA (DEP-014, BLK-05). |
| SEC-041 | P1 | Hosting location approval | Blocked-external | security/compliance | Hosting region approval (BLK-01, BLK-05). |
| SEC-042 | P1 | No production data in test | Implemented+tested | tools | 26 passing traced tests (direct ID in test title); e.g. refuses postgres://u:p@db.internal:5432/bkl |
| SEC-043 | P1 | Present list exposure | Implemented+tested | security/compliance | Present list visible only to own-center staff (isolation tests). Screen placement / no printed lists is a BKL procedure (docs/station/placement.md). |
| SEC-044 | P1 | Incident notification | Manual-only | security/compliance | Incident notification process (docs/ops/incident). |
| UX-001 | P1 | Station state set | Implemented+tested | web/station | 15 passing traced tests (direct ID in test title); e.g. TC-CHD-001 / FR-107: Ready shows Bangla first, then English, with lang attributes |
| UX-002 | P1 | Arrival differs from departure | Implemented+tested | web/station | 1 passing traced tests (linked REG-002 test case); e.g. TC-CHD-001 / FR-107: Ready shows Bangla first, then English, with lang attributes |
| UX-003 | P1 | Calm, blame-free attention state | Implemented+tested | api/attendance | 2 passing traced tests (linked REG-002 test case); e.g. TC-UNK-001 FR-014 BR-ATT-001 NFR-011 an unknown code is "unknown" (ask teacher) |
| UX-004 | P1 | Processing indicator | Implemented+tested | web/station | 2 passing traced tests (direct ID in test title); e.g. TC-CHD-005 / TC-RES-009: no answer in 3 s -> local confirmation after the durable write |
| UX-005 | P1 | No lists on the station | Implemented+tested | web/station | 2 passing traced tests (direct ID in test title); e.g. TC-CHD-002 / WCAG 1.4.1: each family has its own colour, an icon and text |
| UX-006 | P1 | Sound rules | Implemented+tested | web/station | 2 passing traced tests (direct ID in test title); e.g. TC-CHD-007: every tone is shorter than 1 s |
| UX-007 | P1 | Motion safety | Implemented, untested | web/station | prefers-reduced-motion honoured in station.css/base.css; no flash-rate or reduced-motion test. |
| UX-008 | P1 | Physical scan target | Manual-only | web | Physical target and floor marker; docs/station/placement.md; needs site and child testing (BLK-08). |
| UX-009 | P1 | Bilingual wording | Blocked-external | web/station | Bilingual station and staff wording implemented and tested; native review of draft Bangla outstanding (BLK-07). |
| UX-010 | P1 | Exceptions-first Today screen | Implemented+tested | api/live | 3 passing traced tests (linked REG-002 test case); e.g. TC-STF-001 Today has the four zones; no station yet |
| UX-011 | P1 | Readiness and connection visible | Implemented+tested | web/staff-devices | 15 passing traced tests (direct ID in test title); e.g. TC-STF-006 BR-ATT-020 FR-080 readiness changes are logged and audited; keyboard mode never "connected" |
| UX-012 | P1 | Live update latency | Partial | api/live | Freshness logic and SSE path tested; the 5 s p95 scan-to-screen latency has never been measured. |
| UX-013 | P1 | Fast search | Implemented+tested | api/reporting | 9 passing traced tests (direct ID in test title); e.g. TC-STF-003 FR-041 finds sessions by Bangla name, English name and student number |
| UX-014 | P1 | Side-panel correction | Implemented+tested | web/staff-history | 12 passing traced tests (ID in describe block); e.g. TC-UX-001 / TC-STF-004 / TC-COR-001: shows the original values, validates, sends add_departure with version and idem |
| UX-015 | P1 | No modal pop-ups for live events | Implemented+tested | web/staff-today | 1 passing traced tests (linked REG-002 test case); e.g. TC-ARR-002 TC-UX-002 FR-039 refreshes on a live scan event, announces it politely and never opens a dialog |
| UX-016 | P1 | Plain words and one primary action | Implemented, untested | web | Design-system components with one primary action; no automated check or design-review record. |
| UX-017 | P1 | Unambiguous times | Implemented+tested | web/shell | 8 passing traced tests (ID in describe block); e.g. formats 12-hour time with AM/PM in Asia/Dhaka (English) |
| UX-018 | P1 | Status not by colour alone | Implemented+tested | web/shell | 4 passing traced tests (ID in describe block); e.g. badges carry words |
| UX-019 | P1 | Target size | Implemented, untested | web | Target-size tokens (--target-min, --target-row in shared/ui/components.css); no automated target-size check. |
| UX-020 | P1 | Screen sizes and phone use | Implemented, untested | web | Responsive CSS exists; no viewport tests at 1366x768, 10-inch tablet or phone. |
| UX-021 | P1 | Honest offline state | Implemented+tested | web/staff-today | 4 passing traced tests (direct ID in test title); e.g. TC-UX-006 a connected station with nothing waiting still says "All scans sent" |
| UX-022 | P1 | Undo | Implemented+tested | api/corrections | 8 passing traced tests (ID in describe block); e.g. offers Undo, runs it and confirms politely |
| UX-023 | P1 | Task step targets | Partial | web/staff-today | Step counts tested for close-the-day and correct-missing-check-out (NFR-074 UI part, TC-STF-005); other task step targets and "add student < 2 min" need usability task timing (TEST-009). |
| UX-024 | P1 | Assisted path equal to self-scan | Partial | web | At HEAD c1f3dfe the 'assisted' flag exists only as a vocabulary value (packages/contracts/src/enums.ts, packages/domain/src/types.ts); no API sets it and no screen shows it. During the audit another agent started adding it (uncommitted edits in modules/attendance/repo.ts, sync.ts, ingestion.ts, contracts station.ts); that work was not in the tested snapshot. Reviewer re-check 17:10: the working tree now has apps/api/src/modules/attendance/assisted.test.ts (TC-UX-007 + 4 UX-024 tests, 5/5 passing with BKL_TEST_NS=cmp), so the API clause is met (committed in WIP checkpoint f48e2c8 during the review); no station UI sends `assisted` and no staff screen shows it. |
| UX-025 | P1 | Accessible authentication | Implemented+tested | web/shell | 9 passing traced tests (ID in describe block); e.g. redirects a deep link to sign-in, signs in and returns to the page |
| UX-026 | P1 | Keyboard operation | Implemented, untested | web | Components are keyboard operable by construction; no keyboard-only test of staff functions. |
| UX-027 | P1 | Bangla rendering | Implemented, untested | web/shell | lang attributes tested; conjunct shaping in tables/buttons/PDF and 200% zoom not tested. |
| UX-028 | P1 | Staff error messages | Implemented+tested | web/shell | 1 passing traced tests (direct ID in test title); e.g. has a plain-language message for every problem type (UX-028) |
| UX-029 | P1 | Quick guide | Manual-only | web | docs/user/quick-guide.md exists; printing/lamination per center is BKL. |
| UX-030 | P1 | Reading-free child journey | Manual-only | web/station | Reading-free journey validated only by child usability rounds (BLK-08); icons/positions implemented. |
| OPS-001 | P1 | Environments | Blocked-external | ops/infra | Dev, CI and compose staging exist; pilot channel and production need the host (BLK-01). |
| OPS-002 | P1 | CI/CD | Blocked-external | ops/infra | CI pipeline and release workflow exist; hosted deploy step blocked on hosting (BLK-01 / OQ-031). |
| OPS-003 | P1 | Safe migrations | Implemented+tested | ops/infra | 5 passing traced tests (direct ID in test title); e.g. TC-OPS-003 OPS-003 0080-0089 only add indexes or constraints, never drop or rewrite |
| OPS-004 | P1 | Release rules | Implemented+tested | ops/infra | Semver ordering and station version manifest tested (scripts/ops/tests 15/15, station-version tests). BKL approval of workflow-changing releases is process (docs/product/change-control.md). |
| OPS-005 | P1P | Maintenance windows | Manual-only | ops/infra | Process (docs/ops/maintenance). |
| OPS-006 | P1 | Symptom-based alerting | Implemented, untested | ops/infra | Severity routing in Alertmanager config; amtool/promtool checks CI-only. |
| OPS-007 | P1 | External checks | Implemented, untested | ops/infra | Blackbox probe every minute + synthetic scan service (infra/monitoring); not exercised here. |
| OPS-008 | P1 | Backup schedule | Blocked-external | ops/infra | Schedules and GFS/WAL retention tested (test-retention.sh 20/20); managed PITR and off-site storage need BLK-01. |
| OPS-009 | P1P | Restore testing | Blocked-external | ops/infra | Restore check/drill scripts; scheduled drills on real backups need BLK-01. |
| OPS-010 | P1 | Backup monitoring | Implemented, untested | ops/infra | Backup heartbeat metrics + alerts; same-day resolution is process. |
| OPS-011 | P1 | Log retention | Implemented, untested | ops/infra | Log retention documented (docs/ops/monitoring/README.md); enforcement is logging-stack/host config (BLK-01). |
| OPS-012 | P1 | Secrets | Blocked-external | ops/infra | Secrets manager and named holders need production accounts (BLK-06). |
| OPS-013 | P1 | Patching | Implemented, untested | ops/infra | Nightly dependency audit and image scan in CI; SLA is process. |
| OPS-014 | P1 | Certificates and DNS | Implemented, untested | ops/infra | Caddy automatic TLS + BklCertificateExpiringSoon (14 days); DNS ownership is BKL. |
| OPS-015 | P1 | Station updates | Implemented+tested | ops/infra | 18 passing traced tests (direct ID in test title); e.g. TC-OPS-012 the third start without a healthy run recovers instead of starting the controller |
| OPS-016 | P1 | Fallback and back-entry | Implemented+tested | ops/infra | 1 passing traced tests (ID in describe block); e.g. TC-FR-013 TC-OPS-013 FR-105 sheet rows are entered once; existing records are kept or corrected, never duplicated |
| OPS-017 | P1 | Opening and closing checks | Implemented+tested | ops/infra | Opening test card (TC-HW-013), readiness, unsent count and close-the-day review (TC-STF-005) implemented and tested; checklist docs/user/opening-closing-checks.md. |
| OPS-018 | P1P | Support model | Manual-only | ops/infra | Support tiers (BKL). |
| OPS-019 | P1 | No single person | Manual-only | ops/infra | Staffing rule. |
| OPS-020 | P1 | Station diagnostics | Implemented+tested | ops/infra | 1 passing traced tests (ID in describe block); e.g. TC-NFR-042: copy diagnostics has version, persistence and queue but no names, values or credential |
| OPS-021 | P1 | Daily integrity checks | Implemented+tested | ops/infra | 2 passing traced tests (direct ID in test title); e.g. TC-INT-007 DATA-007 OPS-021 after a P3 replay the sessions rebuild exactly from events |
| OPS-022 | P1P | Monthly service report | Implemented, untested | ops/infra | docs/ops/service-report/README.md defines the report; production data needed. |
| OPS-023 | P1 | Competence sign-off | Manual-only | ops/infra | docs/user/competence-sign-off.md. |
| OPS-024 | P1 | Commissioning record | Manual-only | ops/infra | docs/station/commissioning-record.md. |
| OPS-025 | P1 | Site survey | Manual-only | ops/infra | docs/station/site-survey.md (BLK-10). |
| OPS-026 | P1P | Access review | Manual-only | ops/infra | Quarterly BKL access review. |
| OPS-027 | P1P | Retention jobs | Implemented+tested | ops/infra | Retention jobs tested in report mode; periods pending BKL/counsel (BLK-05). |
| OPS-028 | P1 | Pilot parallel record | Manual-only | ops/infra | Pilot parallel paper record (BLK-09). |
| DATA-001 | P1 | Four data layers | Implemented, untested | api/db | Separate tables per layer (migrations 0002/0003/0004); no test by ID. |
| DATA-002 | P1 | Internal student ID | Implemented, untested | api/db | student_id DEFAULT bkl_uuid_v7(); no test asserts v7 / immutability. |
| DATA-003 | P1 | Minimum student data | Implemented+tested | api/students | 8 passing traced tests (direct ID in test title); e.g. TC-STU-001 creates a student with the minimum fields only, home center and enrollment |
| DATA-004 | P1 | Credential entity | Implemented+tested | api/credentials | 9 passing traced tests (direct ID in test title); e.g. FR-064 links a scanned code: stored hashed and encrypted, listed masked, roster bumped |
| DATA-005 | P1 | Raw scan event | Implemented+tested | api/attendance | 8 passing traced tests (direct ID in test title); e.g. TC-DEP-002 FR-020 BR-ATT-009 arrival and departure pair by student across two codes |
| DATA-006 | P1 | Attendance event | Implemented+tested | api/attendance | 1 passing traced tests (direct ID in test title); e.g. TC-DEP-001 TC-DATA-004 FR-020 BR-ATT-008 DATA-006 a scan after the guard closes the session with floor minutes |
| DATA-007 | P1 | Derived session | Implemented+tested | api/attendance | 3 passing traced tests (direct ID in test title); e.g. TC-DEP-003 BR-ATT-012 DATA-007 durations are stored in seconds and shown as whole minutes rounded down |
| DATA-008 | P1 | Correction record | Implemented+tested | api/corrections | 1 passing traced tests (direct ID in test title); e.g. TC-COR-001 TC-DATA-006 FR-046 DATA-008 staff add a missing departure; the original stays visible, audit + outbox + l |
| DATA-009 | P1 | Audit record | Implemented+tested | api/security | 14 passing traced tests (ID in describe block); e.g. TC-INT-005 a correction is not saved when its audit entry fails |
| DATA-010 | P1 | Timestamps | Implemented+tested | api/privacy | 8 passing traced tests (ID in describe block); e.g. TC-BR-004 refuses while the student is still active (409 student_active) |
| DATA-011 | P1 | Integrity constraints | Implemented+tested | tools | 13 passing traced tests (direct ID in test title); e.g. TC-INT-003 FR-005 a scan while the database is down is not recorded (5xx, no outcome, no leak) |
| DATA-012 | P1 | Insert-only ledger | Implemented+tested | api/audit | 3 passing traced tests (direct ID in test title); e.g. TC-AUD-002 / FR-102: export downloads the server CSV (MFA-gated permission) |
| DATA-013 | P1 | Center scoping in data | Implemented+tested | api/security | Reviewer: DB-level RLS IS tested: apps/api/src/core/db/constraints.test.ts:206-240 ('shows only rows of centers in scope and fails closed without a scope', 'rejects writes into a center outside the scope', both passing as bkl_app). 37 center-scoped tables have RLS (not FORCE; bkl_app is not owner, so it applies). student, scan_credential, staff_user have no center_id by DOC-013 §21.3 design (center link via student_center_assignment / credential_assignment / role_assignment); role_assignment and break_glass_grant have nullable center_id and no RLS. |
| DATA-014 | P1 | External identifier table | Implemented+tested | api/integration | 1 passing traced tests (linked REG-002 test case); e.g. TC-API-003 external identifiers are empty and the application role cannot change or delete them |
| DATA-015 | P1 | Import batch | Implemented+tested | api/students | 7 passing traced tests (direct ID in test title); e.g. TC-IMP-001 500 rows with 20 errors: preview, counts and row-level errors; no student created |
| DATA-016 | P1 | Versioned configuration | Implemented, untested | api/db | configuration table (key, value, center, effective_from, changed_by) + audit; tested under FR-069 but not by ID. |
| DATA-017 | P1 | Device record | Implemented+tested | api/devices | 3 passing traced tests (linked REG-002 test case); e.g. lists only codes the server would accept here; hashes use the roster salt, not the pepper |
| DATA-018 | P1 | Rejected scan log | Implemented+tested | api/attendance | 1 passing traced tests (direct ID in test title); e.g. TC-BR-004 TC-DATA-009 BR-ATT-034 DATA-018 FR-016 BR-ATT-003 a student without an active enrollment at the center is  |
| DATA-019 | P1P | Retention configuration | Implemented+tested | api/privacy | 16 passing traced tests (ID in describe block); e.g. TC-NFR-024 the retention schedule is listed with its settings (privacy.manage or ops.read) |
| DATA-020 | P1 | Change metadata | Implemented, untested | api/db | version/updated_at on master records; optimistic locking tested (FR-053); no schema check that every master table has them. |
| DATA-021 | P1 | Export log | Implemented+tested | api/reporting | 8 passing traced tests (direct ID in test title); e.g. TC-RPT-004 Center Staff, HQ viewer and auditor cannot export (403) |
| DATA-022 | P1 | Consent reference | Implemented+tested | api/students | 2 passing traced tests (direct ID in test title); e.g. TC-FR-015 with the consent gate on, a student without a reference cannot be active |
| DATA-023 | P1 | Station local data | Implemented+tested | web/station | 23 passing traced tests (direct ID in test title); e.g. FR-005: an event and the persisted sequence are written in one transaction and survive reopening |
| DATA-024 | P1 | Summary revisions | Implemented+tested | api/reporting | 2 passing traced tests (direct ID in test title); e.g. TC-INT-006 FR-084 a corrected visit is counted once (the voided original is not a visit) |
| API-001 | P1 | REST over HTTPS with OpenAPI | Implemented+tested | api/integration | 2 passing traced tests (linked REG-002 test case); e.g. TC-API-001 no integration, external-identifier, webhook or IMS route is registered |
| API-002 | P1 | Problem details errors | Implemented+tested | api/integration | 7 passing traced tests (ID in describe block); e.g. parses a problem into a typed error with slug, field errors, request id and message key |
| API-003 | P1 | Scan submission | Implemented+tested | api/attendance | 5 passing traced tests (direct ID in test title); e.g. API-004 FR-024 a repeated event ID with different content inside a batch is refused |
| API-004 | P1 | Idempotency semantics | Implemented+tested | api/attendance | 11 passing traced tests (direct ID in test title); e.g. TC-DUP-004 FR-024 BR-ATT-017 duplicates are dropped by event ID for all time (after the key expired) |
| API-005 | P1 | Object-level authorization | Implemented+tested | api/credentials | 158 passing traced tests (direct ID in test title); e.g. Center Staff cannot link or list codes |
| API-006 | P1 | Station credential scope | Implemented+tested | api/attendance | 10 passing traced tests (direct ID in test title); e.g. TC-SEC-003 an unknown or malformed station credential is 401 and creates no evidence |
| API-007 | P1 | Staff session security | Implemented+tested | api/security | 2 passing traced tests (linked REG-002 test case); e.g. TC-SEC-011 SEC-008 session cookie is HttpOnly, Secure, SameSite=Strict, Path=/, host-only |
| API-008 | P1 | Pagination and filtering | Implemented+tested | api/integration | 8 passing traced tests (direct ID in test title); e.g. passes limit and cursor and validates items |
| API-009 | P1 | Versioning policy | Implemented, untested | api/integration | Policy in docs/api/governance.md; Deprecation/Sunset header code deliberately not written until the first deprecation. |
| API-010 | P1 | Live stream | Implemented+tested | api/core | 5 passing traced tests (direct ID in test title); e.g. TC-INT-004 last_event_id stays behind events that may still be committing |
| API-011 | P1 | Rate limits | Implemented+tested | api/security | 4 passing traced tests (ID in describe block); e.g. per user: the 6th request in a minute is 429 problem+json with Retry-After; another user is unaffected |
| API-012 | P1 | Phase-one resources | Implemented+tested | api/integration | 2 passing traced tests (linked REG-002 test case); e.g. TC-API-001 no integration, external-identifier, webhook or IMS route is registered |
| API-013 | P1 | Not exposed in phase one | Implemented+tested | api/integration | 2 passing traced tests (linked REG-002 test case); e.g. TC-API-001 no integration, external-identifier, webhook or IMS route is registered |
| API-015 | P1 | Schema versions on events and files | Implemented+tested | api/integration | 2 passing traced tests (linked REG-002 test case); e.g. TC-API-002 every outbox payload validates against attendance.event.v1 and stays undelivered |
| API-016 | P1 | Outbox in the same transaction | Implemented+tested | api/integration | 1 passing traced tests (linked REG-002 test case); e.g. TC-API-003 external identifiers are empty and the application role cannot change or delete them |
| API-017 | P1 | Minimal logging | Implemented+tested | api/security | 6 passing traced tests (direct ID in test title); e.g. a 500 carries no stack trace, SQL, error message or personal data |
| API-018 | P1 | Strict input validation | Implemented+tested | api/reporting | 24 passing traced tests (direct ID in test title); e.g. TC-SEC-023 import files over the 5 MB limit are refused (schema 400, transport 413) |
| API-019 | P1 | Attendance summary resource | Implemented+tested | api/reporting | 14 passing traced tests (direct ID in test title); e.g. TC-RPT-003 FR-088 FR-089 monthly summary CSV keeps Bangla, carries schema version and a provisional file name |
| API-020 | P1 | Exports resource | Implemented+tested | api/integration | 5 passing traced tests (direct ID in test title); e.g. TC-API-004 creating an integration client is not possible (404) and no permission grants it |
| HW-001 | P1 | Scanner category | Manual-only | hardware/field | Scanner model selection (BLK-02, BLK-03). |
| HW-002 | P1 | Scanner configuration | Manual-only | hardware/field | Scanner programming (BLK-03). Software side (Enter terminator, prefix strip, inter-key timeout, Web Serial) tested in station capture tests. |
| HW-003 | P1 | Symbologies | Manual-only | hardware/field | Symbology configuration (BLK-02). |
| HW-004 | P1 | Quantity and spares | Manual-only | hardware/field | Procurement quantity (BKL). |
| HW-005 | P1 | Station PC | Manual-only | hardware/field | Station PC spec and kiosk setup (BLK-10); docs/station/pc-setup-and-kiosk.md. |
| HW-006 | P1 | Station screen | Manual-only | hardware/field | Screen placement (docs/station/placement.md). |
| HW-007 | P1 | Placement and height | Manual-only | hardware/field | Placement/height with youngest children (BLK-08). |
| HW-008 | P1 | Cable and electrical safety | Manual-only | hardware/field | Electrical safety (site). |
| HW-009 | P1 | Power protection | Manual-only | hardware/field | UPS / power protection (load survey, quote). |
| HW-010 | P1 | Laser and light safety | Manual-only | hardware/field | Laser class selection (bench). |
| HW-011 | P1 | Keyboard layout risk | Manual-only | hardware/field | Kiosk keyboard layout lock (BLK-10); wedge capture tests cover the software side. |
| HW-012 | P1 | Procurement acceptance | Manual-only | hardware/field | Procurement acceptance after bench (BLK-03). |
| HW-013 | P1 | Approved configuration record | Manual-only | hardware/field | Approved configuration record (template in docs/station/scanner-configuration.md; BLK-03). |
| HW-014 | P1 | Staff devices | Manual-only | hardware/field | Staff device check (BLK-10). |
| HW-015 | P1 | Network | Manual-only | hardware/field | Network conditions (site survey; 1 Mbps not measured). |
| HW-016 | P1 | Test card | Implemented+tested | hardware/field | 3 passing traced tests (direct ID in test title); e.g. TC-FR-081 TC-HW-013 a test-card scan marks the scanner Verified until readiness changes |
| HW-017 | P1 | Optional Web Serial mode | Implemented+tested | hardware/field | Web Serial mode implemented and tested in station capture tests; per-model validation is bench work (BLK-03). |
| HW-019 | P1P | Maintenance | Manual-only | hardware/field | Maintenance routine (docs/station/maintenance-log.md). |
| HW-020 | P1 | Replacement | Manual-only | hardware/field | Replacement drill (docs/station/replacement.md). |
| TEST-001 | P1 | Requirement coverage | Implemented+tested | qa | 5 passing traced tests (direct ID in test title); e.g. TC-TEST-001 TC-TEST-003 TC-NFR-043 --gate fails on a missing core suite, a failure or an untested requirement |
| TEST-002 | P1 | Unconfirmed rules | Implemented+tested | qa | 1 passing traced tests (direct ID in test title); e.g. TC-TEST-002 TEST-002 tests marked "Blocked - BKL decision pending" never count as passing |
| TEST-003 | P1 | Core regression every build | Implemented+tested | qa | All eight core suites have passing tests; restart suite automates 10 of 19 catalogue cases, permission 3 of 4. |
| TEST-004 | P1 | Full suite before gates | Blocked-external | qa | Full suite including HIL and recovery before gates needs the bench (BLK-03). |
| TEST-005 | P1 | Real worksheets | Manual-only | qa | Real worksheets (BLK-02). |
| TEST-006 | P1 | Power-cut repetitions | Manual-only | qa | Power-cut repetitions on the HIL bench (BLK-03). |
| TEST-007 | P1 | Authorization matrix | Implemented+tested | qa | 144 passing traced tests (ID in describe block); e.g. every registered route is classified in the expectation table (new routes fail CI) |
| TEST-008 | P1 | Child usability rounds | Manual-only | qa | Child usability rounds (BLK-08). |
| TEST-009 | P1 | Staff usability rounds | Manual-only | qa | Staff usability rounds. |
| TEST-010 | P1 | Accessibility checks | Partial | qa | axe used in the station Playwright spec only; no staff-screen axe in CI; manual review not done. |
| TEST-011 | P1 | Performance workloads | Implemented+tested | qa | 4 passing traced tests (direct ID in test title); e.g. names are reproducible from the seed and cover both scripts |
| TEST-012 | P1 | Restore drills before pilot and production | Blocked-external | qa | Clean-machine restore before pilot/production needs the host (BLK-01); CI drill on synthetic data exists. |
| TEST-013 | P1 | Security verification | Partial | qa | Dependency audit, gitleaks secret scan, trivy and ASVS checklist exist; no SAST or DAST tool; pen test external. |
| TEST-014 | P1 | UAT by BKL | Manual-only | qa | UAT by BKL (BLK-09). |
| TEST-015 | P1 | Pilot reconciliation | Manual-only | qa | Pilot reconciliation (BLK-09). |
| TEST-016 | P1 | Synthetic test data | Implemented+tested | qa | 5 passing traced tests (direct ID in test title); e.g. names are reproducible from the seed and cover both scripts |

## 8. Reviewer corrections (independent review pass, 2026-12-03 ~17:10 UTC)

The builder's register was re-checked: all 437 P1/P1P IDs from REG-002 are present exactly once (scripted comparison against the CSV). Spot checks re-opened the code and tests for every Missing/Partial row, every security/data row marked Implemented, untested, and the headline gaps. Corrections:

| ID | Builder status | Corrected status | Evidence |
|---|---|---|---|
| DATA-013 | Implemented, untested ("RLS not tested at the DB level") | Implemented+tested | apps/api/src/core/db/constraints.test.ts:206-240, 2 tests run as bkl_app, passing. Independently probed: with app.center_ids = A, bkl_app sees only A, UPDATE of B touches 0 rows, INSERT into another center fails with an RLS violation, no scope sees 0 rows, app.all_centers=on sees all. |
| SEC-020 | Implemented, untested | Implemented+tested | Same as DATA-013. |
| SEC-014 | Implemented, untested | Implemented+tested | auth.test.ts:195 (center_lead forced to MFA enrolment) and permissions.test.ts:24, both passing. Gap item 24 closed. |
| UX-024 | Missing | Partial | API clause built and tested (assisted.test.ts 5/5 passing; in WIP checkpoint f48e2c8); station UI and history display still absent. |
| FR-012 | Partial (gap: "record BKL acceptance") | Partial (unchanged) | The deviation is already recorded (docs/product/decision-log.md:149); automatic exit already exists (staffModeIdleMs). Only BKL acceptance or a staff sign-in build remains. |

Other review findings (no status change):
- The builder reported `pnpm -r typecheck` failing on 1 error; at 17:05 it fails on 4 errors in apps/web, all in the other agent's in-progress files: src/staff/features/reports/catalog.ts(240,7) TS2741 (missing `changed_after_reporting`), catalog.ts(281,67) TS2454, src/staff/features/today/model.ts(60,14) TS2741 (missing `review_approval`), src/staff/features/today/testing.tsx(157,3) TS2322 (`assisted`). packages/contracts, packages/domain and apps/api typecheck clean.
- `BKL_TEST_NS=cmp pnpm --filter @bkl/api test` at 17:03: 51/52 files, 767 passed, 6 skipped, 1 failed file: src/modules/reporting/program-filter.test.ts (`column "code" does not exist` at line 46), a test file the other agent is editing (uncommitted diff). Not an issue in committed code.
- Concurrency/idempotency re-checked: per-student row lock (`lockStudent`, SELECT ... FOR NO KEY UPDATE) plus the partial unique index `attendance_session_one_open`, tested by TC-DUP-005 (concurrent scans of one student) and TC-DUP-004 (concurrent duplicate event IDs). No gap.
- Hot-query indexes re-checked in the migrated schema (raw_scan_event, attendance_session, attendance_event, audit_event, attention_item, credential_assignment, scan_credential): every list/filter path in DOC-013 §16 has an index. No gap.
- Business-date handling re-checked: remaining `toISOString().slice(0, 10)` uses are pure calendar arithmetic on 'YYYY-MM-DD' at UTC midnight or file-name stamps; the business date itself comes from `toBusinessDate(now, center time zone)`. No gap.
- Design note (not a defect against DOC-013): `student`, `scan_credential` and `staff_user` carry personal data but have no center_id and therefore no RLS; isolation for them rests on application joins through the scoped assignment tables. Every `FROM student` query read in modules/* is reached only after a scoped lookup or permission check (e.g. privacy routes resolve the student's center and return 404 outside scope).
- HEAD moved during the review: the orchestrator committed WIP checkpoint `f48e2c8` (includes this file, migration 0120 and assisted.test.ts). At 17:15 the working tree also has an uncommitted `.github/workflows/ci.yml` edit by another agent that adds an "RTM evidence with the NFR-097 regression gate" job; once committed and green, gap item 15 (NFR-097) is closed.


## 9. Gap closure: station and staff web (follow-up wave, 2026-12-03 ~18:10 UTC, test namespace gpw)

Additive record of the §4 items closed in apps/web/src/station and apps/web/src/staff/features/{today,history}. The §4 and §7 rows above are left as audited; this table supersedes them for the IDs listed.

| §4 # | ID | New status | What was built | Evidence (all passing) |
|---|---|---|---|---|
| 1 | UX-024 | Implemented+tested | Station staff mode "Help a student scan" (assisted scanning): child screen shown with a staff bar, every scan sent as a normal scan with `assisted: true` (also when saved offline and sent later); history/Today marks already existed | controller.test.ts "UX-024 assisted scanning" (3 tests, TC-UX-007); staffMode.test.tsx (assist bar, panel button); station.pw.ts "UX-024 / TC-UX-007" (Playwright, envelope carries `assisted: true`) |
| 2 | FR-012 | Implemented+tested | Staff mode is reached only through real staff sign-in (POST /auth/sign-in, POST /auth/mfa/verify when the account uses MFA); needs `stations.status` for the station's center (or all centers); session held in memory only (CSRF token), POST /auth/sign-out on exit, on the 2-minute idle exit, on de-enrolment and on a half-finished MFA step; a session left by a reload is ended at start-up. Accounts needing MFA enrolment or a password change are sent to the staff app. De-enrolment offered only with `devices.revoke`. The PIN is no longer an entry path (kept as a station-local hash for a possible BKL-approved offline fallback; a center setting + migration would be needed and is not in this wave's range) | controller.test.ts "FR-012 staff sign-in at the station" (10 tests, TC-CHD-010) + updated FR-012/FR-078/TC-CHD-010 tests; staffMode.test.tsx sign-in dialog (13 tests); station.pw.ts "FR-012 / TC-CHD-010" |
| 6 (station) | FR-034 | Implemented+tested (station part) | ChildScreen shows the personal symbol picture (20 provisional line pictures, one per STUDENT_SYMBOLS code) beside the family icon on arrival/departure in 'symbol' mode, from `display.symbol` online or the roster `symbol` offline | controller.test.ts "FR-034 personal symbol confirmation" (4 tests, TC-CHD-012); staffMode.test.tsx (3 tests) |
| 14 (station) | NFR-071 | Implemented+tested (station part) | Table-driven: every Ask-teacher outcome (unknown, revoked, inactive, other_center, checked_out_today, error) shows Ask your teacher and reaches the server; an offline Ask-teacher is queued and sent with its provisional outcome; Not saved raises an immediate heartbeat alert | controller.test.ts "NFR-071 every Ask-teacher state reaches staff" (9 tests, TC-CHD-007) |
| 16 (UI) | FR-062 | Implemented+tested (UI part) | Today status strip shows "{n} incomplete student records" from `status_strip.incomplete_records_count` with a link to /staff/students?status=draft (needs `students.read`) | today/completeness.test.tsx (4 tests, TC-STU-004) |
| 18 | NFR-002 | Implemented+tested (automated run) | Controller records a User Timing measure `bkl-station-confirm` (capture to result screen) for every result; Playwright offline run over 120 scans: p50 3.2 ms, p95 12.2 ms, p99 20.9 ms, max 63.8 ms (headless Chromium, network off; earlier run p95 9.1 / p99 10.9). The 30 fps video check on station hardware stays manual | station.pw.ts "NFR-002 / TC-NFR-001" |
| 34 | NFR-082 | Implemented+tested | Staff controls raised to 44 px minimum (buttons min-width, radio rows); Playwright measures every control of the sign-in dialog, the staff panel (1280x800 and 800x1280) and the assist bar | station.pw.ts "NFR-082 / TC-NFR-035" |
| 35 | NFR-084 | Implemented+tested | Volume 0 vs 70: identical screen sequence, same sound families requested, volume 0 opens no audio | controller.test.ts "NFR-084" ; staffMode.test.tsx (2 tests) |
| 36 | UX-007 | Implemented+tested | Animation inventory (exactly stn-appear once + stn-spin rotation; no transitions/flash), reduced-motion block covers both; Playwright computed style `animation-name: none` under reduced motion | staffMode.test.tsx (3 tests); station.pw.ts "UX-007" |
| 37 | UX-016 | Implemented+tested (station, Today, History) | One primary per screen asserted on station staff panel (exit / "Set up again" when re-pairing), sign-in dialog (both steps), enrolment, child screens (no buttons), Today, Today resolve panel, History list, visit detail | staffMode.test.tsx (4 tests); today/completeness.test.tsx (2); history/primary.test.tsx (3). Not covered: other staff features (owned elsewhere); station panel with a ready update shows two primaries (UpdateSection, W9) |
| - | DOC-019 §12 | Already done | History program filter existed at b131f7f (history.test.tsx "History program filter") | - |

Reviewer pass (gpw, 2026-12-03 ~18:20 UTC) fixed in apps/web/src/station: (1) a sign-in answer arriving after the dialog closed (Cancel, Escape or its 1-minute auto-close) could still open staff mode or leave a password-only session open; now discarded and signed out (attempt counter); (2) staff rights were taken from `Me.permissions` (union over all centers), so Center Lead elsewhere + Center Staff here was offered "Remove this station"; now decided per station center from role assignments / break-glass like core/rbac; (3) closing the station screen (dispose) did not sign the staff member out; (4) a left-over staff session was only ended if the station started online; now also on the first reconnection; (5) the unusable-frame "Ask your teacher" result was not timed (NFR-002). Evidence: controller.test.ts "FR-012 staff sign-in: reviewer fixes" (9 tests), timing.test.ts (6 tests).

## 9. Gap items closed by the "API, schema and evidence tests" package (gpa, 2026-12-03 ~18:10 UTC)

Additive status log for §4 items 5, 6 (API), 8, 13, 14 (API), 16 (API), 17, 23, 30, 31, 33. Rows in §4 and §7 above are left as written; the status below supersedes them. Test commands: `BKL_TEST_NS=gpa npx vitest run <file>` in apps/api.

| §4 item | ID | New status | Evidence |
|---|---|---|---|
| 5 | DATA-013 / SEC-020 | Implemented+tested (table-driven) | apps/api/src/core/db/schema-guarantees.test.ts (TC-SEC-002): every table with center_id has RLS except a documented allow-list (role_assignment, break_glass_grant); every policy is TO bkl_app with bkl_center_visible(center_id); cross-center INSERT refused (42501) and read/update/delete isolation for every RLS table. Correction to §7/§8: the migrated schema has 35 RLS tables at migration 0142, not 37. |
| 6 | FR-034 | Partial -> API done; station rendering pending (web) | Contracts: STUDENT_SYMBOLS (enums.ts), student `symbol`, roster item `symbol`, scan `display.symbol` (station.ts), HQ setting `allowed_student_symbols`; migration 0141. apps/api/src/modules/students/symbol.test.ts (TC-CHD-012, 8 tests). The symbol set is provisional pending educator review (OQ-021). |
| 8 | FR-106 | Partial -> API done | Center setting `staff_default_locale` (Center Lead editable), staff_user.locale_saved (migration 0140); Me/sign-in use the center (single-center user) or global default until the user saves a language. apps/api/src/modules/access/locale-default.test.ts (TC-LOC-001, 6 tests). |
| 13 | NFR-065 | Implemented+tested | schema-guarantees.test.ts (TC-NFR-028): center_id NOT NULL on every business table, with documented allow-lists (no-center tables, nullable-center tables). |
| 14 | NFR-071 | Implemented+tested (API) | apps/api/src/modules/live/ask-teacher-alerts.test.ts (TC-CHD-007): table-driven over every server ask_teacher outcome (unknown, revoked, inactive, other_center, checked_out_today; 'error' is never server-produced) plus station-local not_saved, assistance_required and event_id_conflict; each yields a live event and an attention/Today item. Coverage test fails if a new ask_teacher outcome is added without a case. |
| 16 | FR-062 | Partial -> API done; Today UI pending (web) | `status_strip.incomplete_records_count` (live.ts, today.ts). apps/api/src/modules/live/today-incomplete.test.ts (TC-STU-004, 2 tests). |
| 17 | FR-076 | Implemented+tested | apps/api/data/breached-passwords.txt (142,493 entries from the NCSC PwnedPasswordsTop100k and xato top-100k lists via SecLists, MIT; sha256 recorded in the header), loaded together with common-passwords.txt; regenerate with `scripts/generate-common-passwords.ts --breach ncsc=<file> --breach xato=<file>`. password-policy.test.ts (TC-SEC-008): 'password123', 'qwerty123456' and variants refused. |
| 23 | NFR-025 | Implemented+tested | apps/api/src/modules/attendance/durability.test.ts: synchronous_commit observed 'on' inside the scan transaction even when the database default is 'off'; configuration audit (bkl_app, role/database settings, fsync). |
| 30 | DATA-002 | Implemented+tested | schema-guarantees.test.ts: student_id (and other master keys) are UUIDv7 by default and immutable (trigger bkl_reject_key_change, migration 0142, 23514 for app and owner). |
| 31 | DATA-020 | Implemented+tested | schema-guarantees.test.ts: version + updated_at + touch trigger on every master table (program gained them in migration 0142). |
| 33 | NFR-046 | Implemented+tested | GET /api/v1/users/account-audit (users.read for all centers): roles, MFA state, last sign-in and findings per privileged account. apps/api/src/modules/access/account-audit.test.ts (TC-NFR-014, 5 tests); authz-matrix entry added. |

Open at this point: schema-guarantees.test.ts reports two tables from the in-progress migration 0160 (another agent) that are not yet classified: audit_center_chain_head (center_id, no RLS) and audit_digest_chain (nullable center_id, no RLS, INSERT granted to bkl_app). The 0160 owner must enable RLS or add a documented allow-list entry.

Reviewer pass on the gpa package (independent review, 2026-12-03 ~18:30 UTC): statuses above confirmed against the code and the full API suite (`BKL_TEST_NS=gpa pnpm --filter @bkl/api test`: 881 tests, 875 passed; the 6 failures are the 2 unclassified 0160 tables and 4 audit-chain tests of the in-progress 0160/core-audit work). Fixes: an administrator setting the stored language of an account that still follows the center default now saves it (`locale_saved`) and audits it (locale-default.test.ts, new test); schema-guarantees.test.ts gained a check that every view readable by bkl_app is security_invoker and every callable SECURITY DEFINER function is on a reviewed allow-list (TC-SEC-025 tags added). Open: NFR-046 is reported (account audit) but not enforced for hq_viewer, whose role does not require MFA (permissions.ts, `privileged_without_mfa` finding); privacy anonymisation and the access export do not yet handle `student.symbol`.

<!-- final-status:begin -->

## 10. Final recount on the release tree (2026-12-04)

Generated by `python3 project-memory/tools/final_status.py` (do not edit between the markers). Tree: HEAD `6894897` plus the uncommitted PRD audit wave (`docs/reports/prd-audit.md`; BKL_TEST_NS=prdint / prdrtm: contracts 9/9, domain 230/230, api 985/985, web 539/539, tools 110/110, journeys 21/21, resilience 10/10, a11y 24/24, review 2/2, RTM gate rc=0 with baseline 343). Re-checked in this recount: `infra/backup/tests/test-retention.sh` 20/20, `test-job-status.sh` 16/16, `validate_monitoring.py` 0 problems. Per-requirement rows: `docs/reports/requirements-status-appendix.md`.

Rule applied: a requirement moves to Implemented and tested only when a test carrying its ID (or a linked REG-002 test case) passed in a report of the final verification run. Journeys, accessibility, resilience and the review suite were re-run on the PRD audit tree; only the shared Playwright report (2026-12-03 16:06, `e2e/tests`) predates HEAD and was not re-run, so it upgrades nothing. The PRD audit wave overrides (FR-028, BR-ATT-031, FR-009 back to Implemented and tested; API-009 untested -> tested; NFR-007 untested -> Blocked (external) after the lab INP measurement) are listed with their evidence in `project-memory/tools/final_status.py`.

### Headline counts

| Status | Section 1 (audit) | Final (release tree) | Share of 437 |
|---|---|---|---|
| Implemented and tested | 287 | 314 | 71.9% |
| Implemented, untested | 41 | 21 | 4.8% |
| Partial | 19 | 8 | 1.8% |
| Missing | 0 | 0 | 0.0% |
| Blocked (external) | 35 | 39 | 8.9% |
| Manual only | 55 | 55 | 12.6% |
| **In scope (P1/P1P)** | **437** | **437** | 100% |
| Deferred (approved scope) (P2/P3, not counted) | - | 5 | - |
| Business-level (UAT/pilot) (BIZ, not counted) | - | 12 | - |
| **All REG-002 requirements** | - | **454** | - |

Software-actionable now (Partial + Missing + Implemented, untested): **29** (60 in section 1).

### Status changes against section 1 (34)

Moves: Implemented, untested -> Implemented and tested: 19; Partial -> Implemented and tested: 9; Partial -> Blocked (external): 3; Implemented and tested -> Implemented, untested: 1; Implemented, untested -> Partial: 1; Implemented, untested -> Blocked (external): 1.

| ID | Section 1 status | Final status | Reason |
|---|---|---|---|
| NFR-097 | Implemented and tested | Implemented, untested | CI runs the suites on every push and pull request (.github/workflows/ci.yml). The validation is CI records, and no CI run of the release tree is recorded (every final result is a local run; go-live G1/REL-01). The traced tests prove the RTM baseline gate tooling, not that merges run the core suite. |
| API-009 | Implemented, untested | Implemented and tested | Versioning policy now has code and tests: every registered route except /health, /ready and /api/docs is under /api/v1; /ops/version reports api_version v1; the Deprecation / Sunset / Link helper (core/http/deprecation.ts) validates its (empty) route list at startup. |
| DATA-002 | Implemented, untested | Implemented and tested | s9 gpa item 30. |
| DATA-020 | Implemented, untested | Implemented and tested | s9 gpa item 31. |
| NFR-025 | Implemented, untested | Implemented and tested | s9 gpa item 23. |
| NFR-065 | Implemented, untested | Implemented and tested | s9 gpa item 13. |
| NFR-071 | Implemented, untested | Implemented and tested | s9 gpa item 14 (API) + s9 gpw (station). |
| NFR-079 | Implemented, untested | Implemented and tested | Journeys suite re-run on the release tree (21/21): configurations.spec.ts 'staff screens at the supported sizes have no horizontal scroll' passed at 1366x768 and 800x1280; the a11y suite adds reflow at 1280/640/320 px. |
| NFR-081 | Implemented, untested | Implemented and tested | Same evidence as UX-019 (TC-ACC-004: axe target-size on all 118 staff screen states). |
| NFR-082 | Implemented, untested | Implemented and tested | s9 gpw item 34; now also a vitest test of every station staff control. |
| NFR-084 | Implemented, untested | Implemented and tested | s9 gpw item 35. |
| NFR-085 | Implemented, untested | Implemented and tested | Same evidence as UX-026 (TC-ACC-002). |
| NFR-086 | Implemented, untested | Implemented and tested | TC-ACC-008: no clipping or horizontal scroll at 640 px (200 %) and 320 px (400 %) on every Bangla screen. |
| OPS-007 | Implemented, untested | Implemented and tested | Journeys smoke SMK-01 (health, readiness, version, sign-in page) passed in the journeys re-run on the release tree (21/21). The blackbox probe + synthetic scan service (infra/monitoring) run only on a host; validate_monitoring.py checks their configuration. |
| UX-007 | Implemented, untested | Implemented and tested | s9 gpw item 36. |
| UX-016 | Implemented, untested | Implemented and tested | s9 gpw item 37: one primary per screen asserted on station panel (incl. update states), sign-in, enrolment, Today, History; plain words over the whole catalogue. |
| UX-019 | Implemented, untested | Implemented and tested | Gap item 25 closed: target size checked automatically (axe WCAG 2.5.8 in the a11y suite, TC-ACC-004) and station staff controls >= 44 px. |
| UX-020 | Implemented, untested | Implemented and tested | Gap item 26 partly closed: phone width test (TC-UX-005, 390x844) and reflow at 1280/640/320 px on every staff screen in the final a11y run. |
| UX-026 | Implemented, untested | Implemented and tested | Gap item 27 closed by the a11y suite: Tab / Shift+Tab traversal of every staff screen state (3,014 stops), visible and unobscured focus, no trap (TC-ACC-002/003). |
| UX-027 | Implemented, untested | Implemented and tested | Gap item 38: lang attributes, conjunct shaping ('ক্ষ' measured) and 200 % reflow checked on every Bangla screen, including the print view (PDFs come from the browser print view; there is no server PDF format). |
| NFR-046 | Implemented, untested | Partial | s9 gpa item 33 built the account audit (GET /users/account-audit, TC-NFR-014, tested), but the target is MFA on 100 % of HQ, admin and support accounts and the hq_viewer role does not require MFA (reported as a 'privileged_without_mfa' finding, not enforced). Requirement is 'Proposed'; BKL decision pending. |
| NFR-007 | Implemented, untested | Blocked (external) | Measured in the lab: staff interactions INP p75 32 ms / p98 64-80 ms at 4x CPU throttling and p75 48 ms at 6x on the production build (65 interactions, Event Timing API). The validation on the slowest supported center PC needs the PC survey / hardware list (BLK-10). |
| FR-012 | Partial | Implemented and tested | s9 gpw item 2: staff mode only through real staff sign-in (POST /auth/sign-in, MFA), session in memory, sign-out on exit/idle/de-enrolment; reviewer fixes in s9. |
| FR-034 | Partial | Implemented and tested | s9 gpa item 6 (API, contracts, migration 0141) + s9 gpw (station symbol rendering) + e71c632 (symbol picker, cleared on anonymisation, in access export). |
| FR-062 | Partial | Implemented and tested | s9 gpa item 16 (status_strip.incomplete_records_count) + s9 gpw (Today status strip). PRD audit: a Draft student's scan is now rejected with reason student_record_incomplete (domain and SQL), not 'inactive'. |
| FR-076 | Partial | Implemented and tested | s9 gpa item 17: offline breach-derived list (NCSC + xato, 142,493 entries) loaded with the common-password list. |
| FR-100 | Partial | Implemented and tested | Gap item 7 closed in b131f7f: unsent count in the staff shell banner on every staff screen. |
| FR-106 | Partial | Implemented and tested | s9 gpa item 8: per-center default staff language (staff_default_locale, migration 0140). |
| NFR-002 | Partial | Implemented and tested | s9 gpw item 18: station records capture-to-result timing; final resilience run measured from-queue p50 4 / p95 7 / p99 12 ms over 30 scans (target 300 / 500 ms). |
| NFR-013 | Partial | Implemented and tested | Gap item 21 closed: fault injection now runs 50 trials (30 power cuts during the write, 20 within 1 s after confirmation). |
| UX-024 | Partial | Implemented and tested | s9 gpw item 1: station 'Help a student scan' sends assisted: true (also offline); history/Today show the flag. |
| NFR-005 | Partial | Blocked (external) | BLK-11 resolved (Node load harness in tools/perf). 50,000-credential lookup measured in the lab: sequential p95 7.5-8.0 ms, server histogram 98 % <= 50 ms; client p95 52-60 ms only under 25-way concurrency on 4 shared vCPUs. The specified validation is a staging load test: needs a production-sized host (BLK-01). |
| NFR-006 | Partial | Blocked (external) | BLK-11 resolved. Lab soak PERF-04: 630 SSE dashboards, scan-to-screen p50 33 / p95 109 / p99 277 ms (target 5 s / 10 s), 680,400 of 680,400 events delivered. Staging run and pilot measurement (T12 M16) need the host (BLK-01) and the pilot (BLK-09). |
| UX-012 | Partial | Blocked (external) | Same measurement as NFR-006 (lab p95 109 ms against 5 s). Remaining: staging/pilot measurement (BLK-01, BLK-09). |

### Reasons updated without a status change

| ID | Status (unchanged) | Updated reason |
|---|---|---|
| FR-009 | Implemented and tested | Both clauses now tested in software: focus loss reports 'Input not ready' (heartbeat), and window.focus() is called again within 1 s while focus is lost (500 ms guard; blur takes it back at once; not in staff mode or Web Serial mode). The physical pop-up / foreground-app case stays a bench check (TC-HW-010, BLK-03). |
| FR-013 | Implemented and tested | Duplicates dropped by event ID are now logged: a re-sent scan writes duplicate_dropped to station_status_log in the same transaction on both paths (idempotency replay and already in the ledger), shown in the station's activity log; no second raw_scan_event row. |
| FR-028 | Implemented and tested | KI-27 closed: the scan envelope carries the station's own clock offset at capture (optional clock_offset_s, stored in raw_scan_event.station_clock_offset_s, migration 0200; not part of the idempotency fingerprint). An offline scan is judged by the largest of the station's estimate, the heartbeat / registration offset and the offset proven by the station's previous scan, so a clock set back while offline with no heartbeat in between is flagged. The station applies only backward wall-clock moves (device sleep is not a clock jump). |
| FR-055 | Implemented and tested | Every still-present child is resolved individually: known departure, departure unknown, or 'leave for review', which is now recorded server side with a reason (audit session.left_for_review, needs_review flag) and survives a reload; system-flagged children stay listed. |
| FR-068 | Implemented and tested | Opaque card values: uniqueness, >= 64 bits per value, chi-square per character position, no personal data, all three schemes (incl. digits with check digit) tested. |
| FR-069 | Implemented and tested | Settings change in one center leaves other centers' value and origin untouched; the audit row holds the before and after values. |
| FR-071 | Implemented and tested | Generic logins (admin, center1, hq.admin ...) are refused at creation: API 422 generic_login with a field error, and the bootstrap-admin CLI exits 1. The account audit still flags existing ones. |
| FR-079 | Implemented and tested | Built and tested: heartbeat contents, configurable interval and stale threshold, read-time 'Not connected'. PRD text ('within 1 minute of a missed heartbeat') is met by the defaults (60 s / 120 s); the acceptance case ('within 60 s of unplugging') needs heartbeat_interval_s 30 and station_stale_after_s 60. Which reading applies is a BKL decision (decision-log section D, AR-04). |
| FR-085 | Implemented and tested | The review queue, the Attention list and the Unresolved Visits report now share one definition (UNRESOLVED_SQL / isUnresolvedRow); 'confirm' on an Incomplete visit without departure_unknown is refused (409 departure_required), so the counts agree. |
| FR-090 | Implemented and tested | Changed-after-reporting report lists corrections to locked months with the student name and exports as changed_after_reporting (the earlier limitation note is stale). |
| FR-098 | Implemented and tested | A code revoked while the station was offline: the late-synced scan is refused and shows in Attention on the day it reached the server (recorded_at window), with provisional_outcome / provisional_overturned (migration 0201). |
| FR-099 | Implemented and tested | Sync oldest first in batches of <= 100 with backoff and server-side duplicate removal, now also at the acceptance scale: 1,440 queued scans (2-hour outage) through a failed reconnect and a dropped batch, no loss, no duplicate. |
| FR-112 | Implemented and tested | Exactly one closing outbox row (attendance.event.v1) per closed session on every path: live departure, offline replay, staff departure, day close (Incomplete); later changes add .corrected rows only. Mapping documented in docs/integration/events.md. |
| FR-115 | Implemented and tested | Monthly summary revisions; exports of a month now carry latest_revision and changed_after_export, and the export log shows 'Changed after export (now revision n)'. |
| BR-ATT-004 | Implemented and tested | Other-center scans rejected (default). New default-off center setting visiting_allowed (OQ-019): when on, staff can add a guest visit for an active student of another center through the API (note required; flagged guest, manual, needs_review). A staff-web picker over other centers' students waits for the BKL privacy decision. |
| BR-ATT-006 | Implemented and tested | Closing-time clause now applied: center setting closing_time_local (default not set, provisional) marks a child still checked in after that time 'Presence not certain' in the session view, present list, Attention and sweep (migration 0202). |
| BR-ATT-014 | Implemented and tested | Same closing_time_local setting as BR-ATT-006; day close still turns open visits Incomplete + Needs review with no invented departure. |
| BR-ATT-031 | Implemented and tested | Same change as FR-028: the KI-27 case (clock set back while offline, no heartbeat) is now flagged clock_offset and sent to review; 60/61 s boundary unchanged. |
| NFR-001 | Partial | Lab: single station p95 33 ms online (final resilience run, asserted <= 1.0 s); but the 500-scan instant burst (PERF-08) gives p95 about 2.5 s (KI-01). Needs horizontal scaling of the API, then a staging run; 30 fps pilot video manual. |
| NFR-003 | Partial | Sustained load and history now meet p95 <= 200 ms in the lab (history p95 ~15-20 ms after index 0180, e9e4f6e); the 500-scan instant burst does not (p95 about 2.5 s, KI-01). Needs several API processes and a staging run. |
| NFR-004 | Partial | Measured with the commit profiler (tools/perf --commit-profile): the COMMIT statement meets p95 <= 50 / p99 <= 150 ms under burst and stress; the whole scan transaction does not under the 500-instant / 200 per s stress (p95 147, p99 200 ms). Lab only. |
| NFR-010 | Blocked (external) | BLK-11 resolved by the Node load harness (tools/perf). Lab PERF-11: 30 scans/s for 15 min with 630 dashboards, 0 errors, p95 97.5 ms. The specified validation is a soak in staging (and PERF-09 10 h): needs a production-sized host (BLK-01). |
| NFR-030 | Blocked (external) | Offline queue tested end to end (final resilience run: offline scans confirmed from the queue, survive a restart, sync once); the supported offline duration is a BKL decision (OQ-004, BLK-04). |
| NFR-047 | Implemented and tested | 15 min idle and 12 h absolute limits tested (the REG-002-linked TC-STF-007 tests listed after this are role and sign-in tests). |
| NFR-063 | Blocked (external) | Load tool now exists; lab data was 25 centers x 12 months, not 10x large / 50 centers x 3 years. Needs production-sized staging (BLK-01). |
| NFR-080 | Partial | Automated part done and in CI: axe-core 0 A/AA violations on 138 screen states in bn and en, keyboard traversal, reflow, contrast (final a11y run 24/24). Still open: NVDA pass (TC-ACC-007, A11Y-03) and the DOC-042 manual checklist (A11Y-04) - needs a person. |
| UX-002 | Implemented and tested | Station pictograms are now literal pictures (door with tick / door with waving hand / tick with clock badge / teacher figure) per DOC-010 s.5; educator and child review pending (BLK-08, decision-log section C). |
| UX-003 | Implemented and tested | Same pictogram change as UX-002 (departure: door with waving hand). |
| UX-008 | Manual only | Printable artwork now exists (A4 SVG scan target, floor marker and staff caption in docs/station/print, linked from placement.md and the commissioning record); placement at 510-915 mm and child testing need sites and children (BLK-08). |
| UX-023 | Partial | Unchanged: step counts tested for close-the-day, correct missing check-out, void, link code; other step targets and 'add student < 2 min' need usability task timing (TEST-009, BLK-08). |
| UX-030 | Manual only | Reading-free journey: literal pictograms built and tested (ui.test.tsx TC-CHD-002 UX-030); validation is child usability round 1 (BLK-08). |
| API-016 | Implemented and tested | Same evidence as FR-112 (the REG-002-linked TC-API-003 test listed after this is about external identifiers). |
| SEC-007 | Implemented and tested | Idle 15 min and absolute limit enforced server side and in the staff shell (the first REG-002-linked tests, TC-SEC-006 / TC-STF-007, are sign-out and role tests and do not prove the timeout). |
| SEC-013 | Implemented and tested | Deactivation ends the user's sessions at once (the REG-002-linked TC-SEC-007 tests are idle/absolute timeout tests and do not prove deactivation). |
| TEST-010 | Partial | Same as NFR-080: automated accessibility checks run in CI (a11y job + zero-violation gate); the manual review (NVDA, keyboard checklist) has not been done. |
| TEST-013 | Partial | SAST (CodeQL, Semgrep) and DAST (ZAP baseline against the staging stack) jobs now exist in .github/workflows/ci.yml with the dependency audit, gitleaks, SBOM and trivy, but none has run (no Docker here; no CI run of the release tree, KI-05); pen test external (KI-10). |

<!-- final-status:end -->
