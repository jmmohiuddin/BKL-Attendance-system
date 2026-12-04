# Requirements Coverage (phase one: P1 and P1P)

What this page tells you: how many of the 437 phase-one requirements in the master traceability matrix (BKL-REG-002) are built and proven by automated tests, which ones still need engineering, and which ones can only be closed by BKL, counsel, hardware or the pilot. Detailed per-requirement evidence and the executable gap list are in `project-memory/COMPLETENESS_AUDIT.md`.

Audited: 2026-12-03, commit `c1f3dfe`; corrected by an independent review pass the same day (5 requirements re-assessed, see section 8 of the audit file). All 1,409 automated unit and integration tests passed in this run, plus 9 browser end-to-end tests from earlier runs on the same day and 55 infrastructure script tests.

## Summary

| Status                                                                       | Requirements | Share |
| ---------------------------------------------------------------------------- | ------------ | ----- |
| Built and proven by passing automated tests                                  | 287          | 65.7% |
| Built, not yet proven by an automated test                                   | 41           | 9.4%  |
| Partly built                                                                 | 19           | 4.3%  |
| Not built                                                                    | 0            | 0.0%  |
| Waiting on an external decision or resource                                  | 35           | 8.0%  |
| Can only be verified by hand (hardware, site, usability, pilot, BKL process) | 55           | 12.6% |
| **Total**                                                                    | **437**      | 100%  |

All 36 attendance business rules (BR-ATT) are built and tested. The core functional requirements (FR) are 106 of 114 built and tested.

## By requirement type

| Type    | Implemented+tested | Implemented, untested | Partial | Missing | Blocked-external | Manual-only | Total   |
| ------- | ------------------ | --------------------- | ------- | ------- | ---------------- | ----------- | ------- |
| BR-ATT  | 36                 | 0                     | 0       | 0       | 0                | 0           | 36      |
| FR      | 106                | 0                     | 6       | 0       | 1                | 1           | 114     |
| NFR     | 47                 | 23                    | 8       | 0       | 17               | 14          | 109     |
| SEC     | 27                 | 0                     | 0       | 0       | 9                | 6           | 42      |
| UX      | 17                 | 6                     | 3       | 0       | 1                | 3           | 30      |
| OPS     | 8                  | 7                     | 0       | 0       | 5                | 8           | 28      |
| DATA    | 20                 | 4                     | 0       | 0       | 0                | 0           | 24      |
| API     | 18                 | 1                     | 0       | 0       | 0                | 0           | 19      |
| HW      | 2                  | 0                     | 0       | 0       | 0                | 17          | 19      |
| TEST    | 6                  | 0                     | 2       | 0       | 2                | 6           | 16      |
| **All** | **287**            | **41**                | **19**  | **0**   | **35**           | **55**      | **437** |

## What still needs engineering (top items)

1. **UX-024 assisted check-in** - partly built: the server records and tests the assisted flag, but the station does not send it and staff screens do not show it.
2. **FR-012 station staff mode** uses a station PIN instead of staff sign-in (it does exit automatically) - the deviation is recorded and waits for BKL acceptance, or staff sign-in must be built.
3. **Accessibility verification (NFR-080, TEST-010)** - no automated accessibility check of staff screens in CI yet.
4. **FR-100, FR-106, FR-034, FR-062, FR-076** - smaller missing clauses: unsent count on every staff screen, per-center default language, personal-symbol confirmation, draft count on Today, breached-password list.
5. **Performance targets (NFR-001..006, NFR-010, NFR-063, UX-012)** - only smoke timings exist; a load-test tool must be approved first (BLK-11).

## What is waiting on others

| Blocker | What it is                         | Requirements |
| ------- | ---------------------------------- | ------------ |
| BLK-01  | Hosting region and production host | 21           |
| BLK-05  | Legal counsel review               | 5            |
| BLK-07  | Native Bangla reviewer             | 3            |
| BLK-04  | BKL rule approvals                 | 2            |
| BLK-06  | Production credentials and secrets | 2            |
| BLK-11  | Load-test tool                     | 2            |
| BLK-03  | Scanner bench                      | 1            |
| BLK-10  | Center PC survey                   | 1            |

(NFR-062 and SEC-041 depend on both BLK-01 and BLK-05 and are counted under each.)

Hardware, placement, usability, UAT and pilot items (55) need the scanner bench, real worksheets, center visits, child and staff usability rounds and the pilot; procedure documents for them are in `docs/station`, `docs/user`, `docs/ops` and `docs/privacy`.

## User stories (PRD s.9, US-01 to US-14)

The PRD user stories have no tests of their own: each is met through the requirements it maps to,
and those requirements are traced in the RTM. This table links each story to the end-to-end journey
(real stack) or, where no journey covers it, to the integration and component tests that do. Test
titles are not renamed; the story ID is traced here only.

| Story | As a / I want to                                           | Requirements           | Journey (e2e/journeys)                                                                | Other automated evidence                                                                                                                       |
| ----- | ---------------------------------------------------------- | ---------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| US-01 | student: scan my worksheet code once on arrival            | FR-001, FR-018, FR-031 | `station-day.spec.ts` TC-E2E-001; `student-onboarding.spec.ts` TC-E2E-009             | `apps/web/src/station/__tests__/ui.test.tsx`, `controller.test.ts` (FR-031)                                                                    |
| US-02 | student: see and hear a different result when I leave      | FR-020, FR-031         | `station-day.spec.ts` TC-E2E-001 (departure); `two-codes.spec.ts` TC-DEP-002          | `apps/web/src/station/__tests__/ui.test.tsx`, `soundOff.test.tsx` (FR-031)                                                                     |
| US-03 | student: get a calm message if my code does not work       | FR-014, UX-003         | `station-unknown.spec.ts` TC-E2E-003                                                  | `apps/api/src/modules/attendance/scans.test.ts` (FR-014); `e2e/review/station-display.review.ts` (S6/S7/S10)                                   |
| US-04 | instructor: see who is in the center now                   | FR-036, FR-037         | `station-day.spec.ts` TC-E2E-001; `scripted-day.spec.ts` TC-E2E-001                   | `apps/web/src/staff/features/today/today.test.tsx` (FR-036)                                                                                    |
| US-05 | instructor: fix a missed check-out with a reason           | FR-046, FR-048         | `correction.spec.ts` TC-E2E-005; `staff-departure.spec.ts` (D-1, Center Staff, today) | `apps/api/src/modules/corrections/corrections.test.ts`; `apps/web/src/staff/features/history/history.test.tsx` (FR-048)                        |
| US-06 | instructor: close the day                                  | FR-055                 | `close-day.spec.ts` TC-E2E-004                                                        | `apps/api/src/modules/attendance/sessions.test.ts`; `apps/web/src/staff/features/corrections/corrections.test.tsx` (FR-055)                    |
| US-07 | instructor: export the monthly summary                     | FR-088                 | `reports.spec.ts` TC-E2E-008                                                          | `apps/api/src/modules/reporting/monthly.test.ts`, `exports.test.ts` (FR-088)                                                                   |
| US-08 | center manager: add a student and link a code              | FR-057, FR-064         | `student-onboarding.spec.ts` TC-E2E-009                                               | `apps/web/src/staff/features/students/students.test.tsx`                                                                                       |
| US-09 | center manager: replace a lost code                        | FR-066                 | -                                                                                     | `apps/api/src/modules/credentials/credentials.test.ts`, `apps/api/src/modules/students/scan-e2e.test.ts`; `students.test.tsx` (FR-066)         |
| US-10 | HQ administrator: create users and assign centers          | FR-071, FR-072         | `staff-turnover.spec.ts` TC-E2E-010; `center-isolation.spec.ts` TC-SEC-002            | `apps/api/src/modules/access/authorization.test.ts`; `apps/web/src/staff/features/users/users.test.tsx` (FR-071, FR-072)                       |
| US-11 | HQ administrator: open the audit trail                     | FR-102, FR-104         | -                                                                                     | `apps/api/src/modules/audit/audit.test.ts` (FR-104); `apps/web/src/staff/features/audit/audit.test.tsx` (FR-102, FR-104)                       |
| US-12 | technical administrator: see station health and queues     | FR-079, FR-083         | `smoke.spec.ts` SMK-03 (FR-079)                                                       | `apps/api/src/modules/devices/devices.test.ts`, `apps/api/src/modules/ops/ops.test.ts`; `apps/web/src/staff/features/devices/devices.test.tsx` |
| US-13 | assistant: check a child in by hand when the scanner fails | FR-045                 | `staff-departure.spec.ts` (same correction path, departure side)                      | `apps/api/src/modules/corrections/corrections.test.ts`, `gaps.test.ts`; `apps/web/src/staff/features/history/history.test.tsx` (FR-045)        |
| US-14 | head-office administrator: import a center's students      | FR-092, FR-093         | `student-onboarding.spec.ts` TC-IMP-001 (dry run)                                     | `apps/api/src/modules/students/import.test.ts` (TC-IMP-003 commit and reversal); `apps/web/src/staff/features/imports/imports.test.tsx`        |

The final status appendix (`docs/reports/requirements-status-appendix.md`) and
`project-memory/RTM_EVIDENCE.md` are generated or kept by their owners; they should link this table.

## How to reproduce

```
BKL_TEST_NS=<ns> node tools/rtm/src/cli.ts --reports <dir> --out <file>   # runs every test suite and writes the RTM
node tools/rtm/src/cli.ts --skip-run --gate --reports <dir>                # RTM gate
bash infra/backup/tests/test-retention.sh && bash infra/backup/tests/test-job-status.sh
node --test scripts/ops/tests/*.test.mts docs/api/check-openapi-coverage.test.mjs
```

The status of each requirement is a reviewed judgement on top of this evidence; see the audit file for the reasons.
