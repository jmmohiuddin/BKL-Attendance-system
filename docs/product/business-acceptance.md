# Business objectives: acceptance measures and evidence

Requirements: BIZ-001..BIZ-012 (business-level; accepted through E2E, UAT and pilot evidence, not
unit tests). Measures: DOC-002 s.4 (Product Charter objectives table). Test links: DOC-021 test
case catalogue (linked IDs column). Acceptance criterion (WP-A1): each BIZ objective has a named
acceptance measure and linked E2E/UAT evidence.

Status of this page: **measures and links defined; no BIZ objective is accepted yet.** E2E
scenarios TC-E2E-001..010 need the staging stack with a station on the hardware-in-the-loop bench
(WP-G2, WP-HI1 blocked on DEP-001/DEP-006); UAT scripts need BKL testers (OQ-043); pilot measures
need a pilot center (OQ-009) and BKL thresholds (OQ-044). Automated evidence listed below is the
code-level part only: it shows the behaviour exists, it does not accept the objective.

Pilot targets are set by BKL after the first-week baseline and are never invented here
(DOC-002 s.13). Where a measure says "BKL sets", the threshold column stays empty until then.

## Summary

| BIZ     | Objective                                  | Acceptance measure (DOC-002 s.4)                                                                              | Accepted by (DOC-021)                    | Automated evidence in the repository (code level)                                                                                                                                                                                                                             | Blocked by                                                                                                     |
| ------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| BIZ-001 | Replace the manual attendance record book  | Pilot centers run on the digital record with paper retired after the pilot gate                               | TC-ARR-001, TC-PIL-001                   | `apps/api/src/modules/attendance/scans.test.ts`, `packages/domain/test/interpret.test.ts`, `packages/domain/test/session.test.ts` (TC-ARR-001)                                                                                                                                | Pilot (OQ-009), paper retirement date (OQ-045)                                                                 |
| BIZ-002 | Live visibility of who is in the center    | Present list matches the physical head count during pilot spot checks                                         | TC-E2E-001                               | `apps/web/src/staff/features/today/today.test.tsx`, `apps/web/src/staff/features/today/e2e/today-smoke.pw.ts`                                                                                                                                                                 | HIL bench (WP-G2/WP-HI1), pilot                                                                                |
| BIZ-003 | Complete attendance history automatically  | Zero confirmed scans lost; every visit ends Closed, Corrected or explicitly Incomplete                        | TC-UAT-001, TC-PIL-003                   | Day close and review queue tests in `apps/api/src/modules/attendance/sessions.test.ts`; station durability tests `apps/web/src/station/__tests__/pipeline.test.ts`, `controller.test.ts`                                                                                      | UAT testers (OQ-043), pilot                                                                                    |
| BIZ-004 | Operate standalone in phase one            | No network path or credential to IMS exists in the phase-one deployment                                       | TC-E2E-002 (catalogue link)              | Integration module is dormant (`apps/api/src/modules/integration`, API-014 P2); deployment review of network egress                                                                                                                                                           | Production environment (OQ-031) for the deployment review                                                      |
| BIZ-005 | Own the attendance data needed             | Student register and attendance ledger operate without any external data source                               | TC-E2E-004, TC-UAT-002                   | `apps/api/src/modules/attendance/sessions.test.ts` (TC-E2E-004 part), student and import tests in `apps/api/src/modules/students/`                                                                                                                                            | UAT testers                                                                                                    |
| BIZ-006 | API-ready for later integration            | The five API-ready deliverables pass their acceptance tests (DOC-015)                                         | TC-E2E-005, TC-UAT-001                   | `apps/api/openapi.json` (generated), `apps/api/src/modules/integration/`, `apps/api/src/modules/corrections/corrections.test.ts` (TC-E2E-005 part)                                                                                                                            | WP-B1/WP-J1 acceptance of the deliverables                                                                     |
| BIZ-007 | Children check in and out themselves       | Unaided completion rates by age band meet thresholds BKL sets after usability round one                       | TC-PIL-003 (and usability rounds, WP-G6) | Station state and timing tests in `apps/web/src/station/__tests__/`                                                                                                                                                                                                           | Usability rounds need centers and guardian permission (WP-G6 blocked), age range (OQ-042), thresholds (OQ-044) |
| BIZ-008 | Authorized correction, original preserved  | 100% of corrections carry actor, time and reason, and the original remains retrievable                        | TC-E2E-006, TC-E2E-007, TC-UAT-004       | `apps/api/src/modules/corrections/corrections.test.ts`, `apps/api/src/modules/audit/audit.test.ts`                                                                                                                                                                            | HIL bench for E2E-006/007; UAT testers                                                                         |
| BIZ-009 | Reduce AB Report effort and errors         | Pilot instructors complete one real AB Report from the export with zero unexplained differences against paper | TC-E2E-008, TC-PIL-002                   | `apps/api/src/modules/reporting/exports.test.ts` (TC-E2E-008 part)                                                                                                                                                                                                            | AB Report fields (OQ-014), pilot                                                                               |
| BIZ-010 | Protect children's personal data           | DPIA (DOC-050) approved; security acceptance criteria in DOC-017 pass                                         | TC-E2E-010, TC-UAT-003                   | `apps/web/src/staff/features/admin/e2e/admin-smoke.pw.ts`, `apps/web/src/staff/features/users/users.test.tsx` (TC-E2E-010), `apps/api/src/modules/audit/audit.test.ts`, `apps/web/src/staff/features/settings/settings.test.tsx` (TC-UAT-003), `apps/api/src/security-tests/` | Counsel and BKL (`docs/privacy/evidence-pack.md`): DPIA approval cannot be self-certified                      |
| BIZ-011 | Work through power and internet conditions | Zero confirmed scans lost in fault injection and pilot; outage hours recorded (DOC-044)                       | TC-PIL-001 (and resilience tests, WP-G4) | `apps/web/src/station/__tests__/pipeline.test.ts`, `controller.test.ts` (offline queue, restart recovery)                                                                                                                                                                     | Power-loss and network fault injection on the bench (WP-G4), pilot                                             |
| BIZ-012 | Serve a growing multi-center network       | Load tests at 10x the illustrative large scenario pass (NFR-010)                                              | TC-PIL-002 (catalogue link), TC-PERF-*   | Synthetic data sets (WP-E2); `docs/qa/db-capacity-review.md`                                                                                                                                                                                                                  | Load and soak tests not run (WP-G3 planned); network size (OQ-005)                                             |

Note on catalogue links: DOC-021 links some BIZ objectives to E2E scenarios that do not test the
DOC-002 measure directly (for example TC-E2E-002 "rush hour" for BIZ-004, TC-PIL-002 for BIZ-012).
Both the catalogue link and the measure-specific evidence are listed; acceptance uses the
measure.

## Evidence required at each gate

| Gate (DEC-024; DOC-020 quality gates, DOC-048 go-live checklist) | BIZ evidence to file                                                                                                                                                                          |
| ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| G-quality before pilot                                           | TC-E2E-001..010 run on staging with the HIL bench, reconciled against the script; TC-ARR-001 passing; security acceptance (DOC-017) report                                                    |
| UAT sign-off                                                     | TC-UAT-001..004 executed by BKL people with pass/fail, time, difficulty 1-5 and comments (DOC-038)                                                                                            |
| Pilot exit                                                       | TC-PIL-001 daily reconciliation log (2 weeks daily, then weekly); TC-PIL-002 one real AB Report from the export; TC-PIL-003 zero confirmed scans lost and complete audit for every correction |
| Production acceptance                                            | All twelve rows above have evidence filed and a BKL decision recorded in `decision-log.md`                                                                                                    |

## Record of acceptance

| BIZ     | Evidence filed (reference) | Result | Accepted by (BKL name) | Date |
| ------- | -------------------------- | ------ | ---------------------- | ---- |
| BIZ-001 |                            |        |                        |      |
| BIZ-002 |                            |        |                        |      |
| BIZ-003 |                            |        |                        |      |
| BIZ-004 |                            |        |                        |      |
| BIZ-005 |                            |        |                        |      |
| BIZ-006 |                            |        |                        |      |
| BIZ-007 |                            |        |                        |      |
| BIZ-008 |                            |        |                        |      |
| BIZ-009 |                            |        |                        |      |
| BIZ-010 |                            |        |                        |      |
| BIZ-011 |                            |        |                        |      |
| BIZ-012 |                            |        |                        |      |
