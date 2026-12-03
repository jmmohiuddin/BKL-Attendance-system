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

## How to reproduce

```
BKL_TEST_NS=<ns> node tools/rtm/src/cli.ts --reports <dir> --out <file>   # runs every test suite and writes the RTM
node tools/rtm/src/cli.ts --skip-run --gate --reports <dir>                # RTM gate
bash infra/backup/tests/test-retention.sh && bash infra/backup/tests/test-job-status.sh
node --test scripts/ops/tests/*.test.mts docs/api/check-openapi-coverage.test.mjs
```

The status of each requirement is a reviewed judgement on top of this evidence; see the audit file for the reasons.
