# Test strategy (implementation)

How the BKL Student Attendance System is tested in this repository, and how the tests prove the
requirements in BKL-REG-002. This document is the executable view of:

- **BKL-DOC-020** QA Strategy and Test Plan (test levels, regression, exit criteria)
- **BKL-DOC-021** Test Case Catalogue and RTM (test case IDs `TC-…`, data sets D-1 to D-6)
- **BKL-DOC-035** Test Environment and Test Data Management Plan (synthetic data only)
- **BKL-DOC-039** Performance and Load Testing Plan (workloads H-1 to H-6)
- **BKL-QA-001 / BKL-QA-002**: their audits show 454 of 454 requirements traced to at least one of
  355 test cases on paper, with 0 tests run. This repository closes that gap: test names carry
  the IDs and the RTM tool records which ones actually ran and passed.

Requirements covered here: TEST-001, TEST-002, TEST-003, TEST-004, NFR-097 (TC-TEST-001 to TC-TEST-004,
TC-NFR-043), TEST-011, TEST-016 and SEC-042 (TC-TEST-006, TC-TEST-008, TC-SEC-038).

## 1. Test levels in the repository

| DOC-020 level                | Where                                           | Runner                            | Database                        |
| ---------------------------- | ----------------------------------------------- | --------------------------------- | ------------------------------- |
| Unit (domain rules)          | `packages/domain/src/**/*.test.ts`              | Vitest                            | none (pure)                     |
| Unit (contracts)             | `packages/contracts/src/**/*.test.ts`           | Vitest                            | none                            |
| Component (web)              | `apps/web/src/**/*.test.tsx`                    | Vitest + Testing Library + jsdom  | none (API mocked at fetch)      |
| Integration (INT-01..INT-08) | `apps/api/src/**/*.test.ts`                     | Vitest, real Fastify `inject`     | real PostgreSQL 16, one DB/file |
| Data / capacity (WP-E1/E2)   | `tools/testdata/src/*.test.ts`                  | Vitest (`tools/vitest.config.ts`) | real PostgreSQL, generated data |
| RTM automation (WP-G1)       | `tools/rtm/src/*.test.ts`                       | Vitest                            | none                            |
| End-to-end (E2E-01..E2E-10)  | `e2e/tests/**/*.spec.ts`                        | Playwright (Chromium)             | scratch DB, re-created per run  |
| Performance (DOC-039)        | `tools/testdata` CLI `burst`, `day`, `capacity` | Node CLI against real API / DB    | staging/scratch with D-6 volume |
| Hardware, usability, UAT     | DOC-043/044/041/038 protocols (manual)          | people + lab kit                  | staging                         |

Integration tests never mock the database: every API test file gets its own database cloned from
a migrated template (`apps/api/src/core/testing/global-setup.ts`). All runs that touch PostgreSQL
**must** set a namespace so parallel work does not share databases:

```sh
BKL_TEST_NS=qa pnpm -r test
BKL_TEST_NS=qa npx vitest run --config tools/vitest.config.ts
```

## 2. Naming tests: traceability IDs (TEST-001)

Every test name starts with the DOC-021 test-case ID(s) it implements and, where useful, the
requirement IDs it proves, e.g.

```ts
it('TC-DUP-005 FR-025 two stations scanning the same student within one second produce one arrival', …)
```

- `TC-<AREA>-<nnn>`: test-case IDs from DOC-021 / REG-002 `Tests.csv`.
- `FR-`, `BR-ATT-`, `NFR-`, `SEC-`, `UX-`, `OPS-`, `DATA-`, `API-`, `HW-`, `TEST-`, `BIZ-` + 3 digits:
  requirement IDs from REG-002 `Requirements.csv`.
- A requirement ID that is part of a TC ID (`TC-FR-015`) is not counted as a requirement mention.
- A `describe` title counts for all tests inside it.

A requirement is **covered** when at least one test names it directly or names one of its REG-002 test
cases. Unknown IDs (typos, IDs not in REG-002) are listed by the RTM report so they get fixed.

## 3. Rules BKL has not confirmed (TEST-002)

When a rule is still a proposal (REG-002 basis "Proposed - awaiting BKL approval", or an open
question/decision), the test still exists but its title carries the exact marker
**`Blocked - BKL decision pending`** and its expected result is not guessed:

```ts
it.skip('TC-ARR-009 BR-ATT-014 Blocked - BKL decision pending: same-day re-entry after departure', …)
```

The RTM reports such tests as `blocked-bkl`, separately from failures and from tests that are simply
missing. Tests of provisional _parameters_ (guards, max stay) that BKL may change run with the
configured value and assert behaviour relative to that value, so a later BKL decision changes
configuration, not tests.

## 4. Core regression on every build (TEST-003, NFR-097)

The core suites must run on every merge. The RTM tool (`CORE_SUITES` in `tools/rtm/src/rtm.ts`)
groups the DOC-021 test cases into the eight TEST-003 suites:

| Suite      | DOC-021 test cases                             |
| ---------- | ---------------------------------------------- |
| arrival    | `TC-ARR-*`                                     |
| departure  | `TC-DEP-*`                                     |
| duplicate  | `TC-DUP-*`                                     |
| unknown    | `TC-UNK-*`                                     |
| correction | `TC-COR-*`                                     |
| audit      | `TC-AUD-*`                                     |
| restart    | `TC-RES-*`, TC-CHD-011, TC-E2E-006             |
| permission | TC-SEC-001, TC-SEC-005, TC-COR-005, TC-STF-007 |

For each suite `tools/rtm` reports how many catalogue cases are automated and whether every
automated test in it passed in the current run. CI (orchestrator-owned) should run, in order:

```sh
pnpm -r typecheck
npx eslint . && npx prettier --check .
BKL_TEST_NS=ci node tools/rtm/src/cli.ts         # runs every workspace's Vitest with JSON output + tools
npx playwright test -c e2e/playwright.config.ts  # E2E (needs PostgreSQL and Chromium)
node tools/rtm/src/cli.ts --skip-run --gate      # re-join with Playwright results; fail the build on a gap
```

`--gate` exits 1 unless every in-scope requirement has a REG-002 test case (TEST-001), every core
suite has at least one passing test and none failing (TEST-003), and no automated test failed. Each
run deletes a project's previous JSON report before running it, and a project that writes no report
(crash before reporting) fails the run, so stale results never count as evidence; the evidence file
lists every report with its timestamp.

Package-script hooks (`"test:rtm"`, `"test:e2e"`) are intentionally not added here: `package.json`
is orchestrator-owned. Suggested entries: `"rtm": "node tools/rtm/src/cli.ts"`,
`"e2e": "playwright test -c e2e/playwright.config.ts"`.

## 5. Full suite before gates (TEST-004)

Before every gate (G1, RG1, pilot start) the full suite runs: everything in §4 plus

- E2E journeys (`e2e/`), performance (`tools/testdata burst/day/capacity` on the D-6 data set),
- hardware-in-the-loop and recovery protocols (DOC-043, DOC-044, DOC-045), recorded manually in the
  RTM as `manual` evidence (REG-002 environment "Lab"/"Pilot").

Any change to scanning, rules, storage or sync repeats the hardware and recovery tests. The RTM marks
REG-002 test cases whose environment is hardware or pilot as `manual` so the gate review can see
which evidence still has to come from the lab.

## 6. RTM evidence (TEST-001, NFR-097)

```sh
BKL_TEST_NS=qa node tools/rtm/src/cli.ts                       # run all suites, write the RTM
node tools/rtm/src/cli.ts --skip-run                           # rebuild from existing JSON reports
node tools/rtm/src/cli.ts --only apps/api,packages/domain      # subset
```

It writes `project-memory/RTM_EVIDENCE.md` with:

1. coverage summary: in-scope (P1/P1P) requirements with a passing test, failing, blocked (BKL),
   not automated, manual-only;
2. per requirement type, the core-suite check (§4), and the per-requirement table with evidence
   (test file and name);
3. quality checks: unknown IDs in test names and tests that carry no ID.

Raw reports stay in `test-results/rtm/` (git-ignored by the orchestrator's root config; do not
commit them). P2/P3 requirements are listed as deferred, not as gaps.

## 7. Synthetic test data (TEST-011, TEST-016, SEC-042)

Only synthetic data exists outside pilot and production. The generator is `tools/testdata`:

```sh
# reference data + history straight into a scratch/test/staging database (bulk, reproducible)
node tools/testdata/src/cli.ts generate --scenario small --seed demo-1 \
     --database-url postgres://…/bkl_scratch_demo
node tools/testdata/src/cli.ts verify   --database-url …   # fails if records without synthetic markers exist
# through the real API (station contract)
node tools/testdata/src/cli.ts day      --secrets <out>/secrets-TAG.json --api-url http://localhost:3000
node tools/testdata/src/cli.ts burst    --secrets <out>/secrets-TAG.json --api-url http://localhost:3000
node tools/testdata/src/cli.ts capacity --database-url …   # EXPLAIN ANALYZE of the hot queries
```

Safety (SEC-042, TC-SEC-038):

- the database URL must carry an environment marker (`test`, `staging`, `local` or `scratch` in the
  database name or a host label); names with `prod`/`production`/`live` and `NODE_ENV=production`
  are refused; the API URL must be loopback or carry a marker;
- a database that already holds students, centers or staff without synthetic markers is refused;
- generated records are recognisable: student numbers `SYN-…`, center codes `SYN…`, credentials
  `TEST-QR-…`, logins `syn-…`, import batches `synthetic-…`; names are synthetic Bangladeshi-style
  names in Latin and Bangla script, including conjuncts (they are test data, not UI wording);
- staff passwords, TOTP seeds, device tokens and scannable codes are written only to
  `secrets-TAG.json` (mode 0600) in the output directory, never to the manifest, logs or this repo.

Reproducibility (TEST-011, TC-TEST-006): the same `--seed`, `--scenario` and `--as-of` produce the
same rows (digest-compared in `generate.test.ts`).

| Scenario   | Centers × students | History   | Purpose                                               |
| ---------- | ------------------ | --------- | ----------------------------------------------------- |
| `d1`       | 2 × 12             | none      | D-1 functional base set, every role (E2E default)     |
| `small`    | 1 × 60             | 1 month   | developer data, D-2/D-4 edge cases                    |
| `uat`      | 3 × 120            | 3 months  | UAT rehearsal (DOC-038)                               |
| `large`    | 25 × 300           | 12 months | D-6 / NFR-005, NFR-008: 50,000 credentials, 12 months |
| `capacity` | 25 × 300           | 36 months | H-6: three years online, capacity review (WP-E1)      |
| `h5`       | 50 × 300           | 1 month   | H-5: 50 centers on one server                         |

Workloads H-1 to H-6 (DOC-039) map onto these: H-1 (≤ 60 visits/center/day) and H-3 (1-2 stations)
are generation parameters; H-2 (20 arrivals in 10 minutes) is `burst --arrivals 20 --window-s 600`;
H-4 (2-3 staff screens) is exercised by the E2E harness; H-5 is the `h5` scenario; H-6 is `capacity`.

## 8. End-to-end harness

`e2e/playwright.config.ts` starts two servers:

1. `e2e/fixtures/start-api.ts`: refuses an unmarked database, drops and re-creates the scratch
   database (`E2E_DATABASE_URL`, default `bkl_e2e_scratch`), applies all migrations, seeds the `d1`
   scenario and runs the real API (`apps/api/src/server.ts`) on port 3000 with per-run secrets;
2. the Vite dev server on port 5173, which proxies `/api` to the API.

Fixtures (`e2e/fixtures/index.ts`): `signIn(role)` (UI sign-in with password and TOTP, waiting for a
fresh TOTP step because the API rejects a replayed step), `staffApi(role)` (session cookie + CSRF),
`scan(value)` (station contract with a seeded device token) and `seed` (codes and test cards).
Traces, videos and screenshots are off so no personal data or secrets end up in artefacts. One worker
runs at a time (shared database).

```sh
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers npx playwright test -c e2e/playwright.config.ts
```

## 9. Exit criteria (DOC-020 §21) as checks

| Criterion                                     | Check                                                           |
| --------------------------------------------- | --------------------------------------------------------------- |
| every P1/P1P requirement has ≥ 1 test         | RTM "Coverage summary": not automated = 0 or manual evidence    |
| core suites pass on the build                 | RTM "Core suites" all ✓                                         |
| no unexplained failing test                   | RTM failing = 0                                                 |
| unconfirmed rules visible                     | RTM blocked-bkl list reviewed with BKL                          |
| performance targets (NFR-003/004/005/008/009) | `capacity` and `burst` reports, `docs/qa/db-capacity-review.md` |
| integrity constraints proven                  | `TC-INT-003` tests in `tools/testdata/src/integrity.test.ts`    |
