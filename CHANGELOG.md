# Changelog

All notable changes to the BKL Student Attendance System. Built from the git history
(`git log`), grouped by feature area. Versions follow semantic versioning (OPS-004). Release notes
per version, with scope, known limitations and blockers, are in [`docs/release/`](docs/release/).

No version has been tagged yet: every commit so far is on the way to the first release candidate,
`v1.0.0-rc1` ([release notes](docs/release/release-notes-v1.0.0-rc1.md)). At the time of writing
the workspace packages still carry version `0.1.0`; the release workflow refuses a tag whose version
does not match the package versions, so the version bump is part of cutting the tag.

Commit hashes are abbreviated. Commits titled "wip: checkpoint" hold work of agents that were still
running when the checkpoint was taken and were not verified when committed; the work in them is
verified when a later wave commit includes it. Every checkpoint up to `3e679ad` is followed by a
reviewed wave commit. They are listed at the end for completeness. Because agents worked in one
working tree at the same time, a wave's files sometimes landed in a neighbouring commit; the commit
named is the one that contains the change.

## [Unreleased]

### PRD audit wave (2026-12-04, on `6894897`, not yet committed)

- Audit of the PRD and its companion documents against the code (`docs/reports/prd-audit.md`):
  487 statements checked, 91 gaps reported, 10 refuted, 81 confirmed (39 buildable, 40 blocked by
  an external dependency, 2 deferred scope). Of the 39 buildable gaps 34 are done, 4 remain
  partial (BIZ-012, BR-ATT-004, TEST-013, PRD s.26) and 1 is now blocked on a BKL decision (FR-079).
- Station: a per-scan clock offset detects a clock set back while offline (FR-028, BR-ATT-031,
  KI-27); re-sent duplicates are logged per station (FR-013); the focus-return clause of FR-009 is
  tested; literal pictograms (UX-002, UX-003, UX-030); a 2-hour outage (1,440 scans) drains in
  order across a dropped connection (FR-099).
- API and data: migrations `0200` (scan ledger completeness), `0201` (offline-recorded index) and
  `0202` (center closing time and `visiting_allowed`, default off); "Presence not certain" after the
  closing time (BR-ATT-006, BR-ATT-014); guest visits when allowed (BR-ATT-004, API only, OQ-019);
  Draft students' scans say "record incomplete" (FR-062); generic logins refused (FR-071); review
  queue and Unresolved Visits report share one definition (FR-085); export revisions flag months
  changed after export (FR-115); closing events in the outbox (FR-112); deprecation headers helper
  (API-009).
- Staff web: "Leave for review" records a reason (FR-055); the export log shows "changed after
  export"; station activity names dropped repeats.
- CI and tools: CodeQL, Semgrep and a ZAP baseline job (TEST-013; not yet run); the perf tool runs
  several API processes behind a balancer (NFR-003 burst 1,000 scans p95 5.2-5.9 s, KI-01);
  station unit tests KI-25 rewritten on fake timers; `e2e/review` suite (E-23, NFR-007 INP lab
  measurement).
- Integration: every suite re-run (`BKL_TEST_NS=prdint`, RTM `prdrtm`): contracts 9/9, domain
  230/230, api 985/985, web 539/539, tools 110/110, journeys 21/21, accessibility 24/24, resilience
  10/10, review 2/2. RTM 1,932 tests, 343/437 requirements with passing evidence, gate rc=0,
  baseline 342 -> 343 (NFR-007). Recount 310/24/10/0/38/55 -> 314/21/8/0/39/55.

### Final verification re-run on HEAD (2026-12-03, on `d7df087`, not yet committed)

- Every suite re-run on HEAD `d7df087` (`BKL_TEST_NS=fin2`): contracts 9/9, domain 227/227, api
  945/945, web 520/520, tools 107/107, journeys 21/21 (0 skipped), resilience 10/10, accessibility
  24/24 (138 screen states, 0 axe WCAG A/AA violations). RTM: 1,865 tests passed, 342/437
  requirements with passing automated evidence, 0 failing, gate rc=0; evidence baseline 338 -> 342
  requirement IDs (NFR-030, NFR-083, NFR-085, UX-026 pinned), gate re-run rc=0.
- Journeys: `--list` no longer writes the JSON report (`e2e/journeys/playwright.config.ts`); a
  listing at 22:29 UTC had overwritten `results.json` with all 21 tests "skipped".
- Final requirement recount: 310 of 437 implemented and tested (NFR-079 and OPS-007 closed by the
  journeys run on HEAD), 24 untested, 10 partial, 0 missing, 38 blocked, 55 manual; KI-28 resolved.
- `docs/content/catalogue-audit.md` regenerated (2,251 keys in English and Bangla).

### Final verification pass (2026-12-03, on `78c29b2`, committed in `d7df087`)

- Every local suite passed on HEAD `78c29b2` (`BKL_TEST_NS=fin`): contracts 9/9, domain 227/227,
  api 945/945 (security 230/230), web 520/520, tools 107/107, resilience 10/10, accessibility 24/24
  (138 screen states, 0 axe WCAG A/AA violations); typecheck, build, lint, format, OpenAPI and
  documentation checks clean. RTM: 1,863 tests passed, 342/437 requirements with passing automated
  evidence (was 289 in the committed `RTM_EVIDENCE.md`), 0 failing, gate rc=0, no baseline loss.
  No CI run on a GitHub runner is recorded.
- Accessibility test titles spell out `TC-ACC-001` ... `TC-ACC-008` (`e2e/a11y/staff*.a11y.ts`), so
  the RTM credits all eight test cases instead of the first of the range.
- Journeys: a relative `JRN_DIR` is resolved to an absolute path (`e2e/journeys/support/env.ts`), so
  the API started by the Playwright config uses the same run directory.
- Final requirement recount: `project-memory/tools/final_status.py` writes `COMPLETENESS_AUDIT.md`
  section 10 and `docs/reports/requirements-status-appendix.md` (454 rows with status and
  evidence): 308 of 437 implemented and tested, 26 untested, 10 partial, 0 missing, 38 blocked, 55
  manual, after an independent evidence review downgraded FR-028 and BR-ATT-031 (Partial, KI-27),
  FR-009 (untested, KI-29) and NFR-097 (untested, no CI run recorded) and corrected the evidence
  cited for SEC-007, SEC-013, SEC-043, NFR-047, FR-112 and API-016.
- Reports refreshed with the final numbers: completion report, known issues (KI-02 and KI-06 fixed,
  KI-03 measured, KI-25..KI-28 new), release notes, go-live readiness.

### Tests, performance and evidence (wave 17, `e9e4f6e`, `78c29b2`)

- History list and code search rewritten with per-center keyset lookups and migration
  `0180_session_center_arrival_idx.sql` (`CREATE INDEX CONCURRENTLY`): lab 12-month first page p95
  about 220 ms -> 15-20 ms, code search about 210 ms -> 19-20 ms; NFR-003 met for history (KI-02).
  The code alternative of the search is limited to centers where the caller may read credentials.
- `tools/perf`: credential `lookup` scenario at 50,000 credentials (NFR-005), `history` scenario,
  `history-explain.ts`, and the scan commit-time profiler `--commit-profile` (NFR-004).
- API evidence tests: `center_id NOT NULL`, table-driven RLS, UUIDv7 immutability, version
  metadata, `synchronous_commit`, ask-teacher attention, station clock offset (FR-028, BR-ATT-031).
- Station evidence tests: target size, sound off, reduced motion, confirmation timing (NFR-082,
  NFR-084, UX-007, NFR-002).
- TC-TEST-006 scripted day placed by business day, so it passes at any time of day (KI-06);
  namespaced test cleanup matches its own prefix only; a11y specs use separate centers (24/24 with
  one and two workers); RTM evidence baseline 307 -> 338 requirement IDs.

### Final web/QA and ops wave (wave 16, `e38490c`)

- Inner-panel accessibility audit (62 screen states, 3 defects fixed); the correction button
  follows the server's authority; export instants in ISO 8601; two-codes (TC-DEP-002) and
  staff-departure journeys (21 journeys in all); the API-002 resilience test enabled (503 with
  `Retry-After` on database loss).

### Operations, CI gates and deployment documentation (wave 16, `e38490c`)

- CI `a11y` job (TEST-010, NFR-080, NFR-083, NFR-085, NFR-086): runs the accessibility suite
  `e2e/a11y` (axe-core WCAG 2.0/2.1/2.2 A and AA, keyboard, structure, reflow, Bangla shaping, in
  Bangla and English) against the real API on a PostgreSQL 16 service, then an independent
  zero-violation gate over the findings files that fails on any axe WCAG violation (also one on the
  known-defect list), on a run that audited no screen and on an unreadable findings file. The gate
  is a unit-tested script (`.github/workflows/scripts/a11y-gate.mts`; inline JavaScript in a
  single-quoted `run:` string would have failed `actionlint`'s shellcheck pass, SC2016). The manual
  NVDA / DOC-042 checklist stays manual.
- CI `journeys` job (WP-G2): the end-to-end journeys `e2e/journeys` against the real stack (API +
  PostgreSQL scratch database + station and staff app on Vite), Chromium, two workers, traces off.
- CI `resilience` job (WP-G4, TEST-006): builds the API and runs `e2e/resilience` (API restart,
  database loss through a breakable TCP link, station offline and power cut).
- The nightly CI run moved from 20:17 to 23:17 UTC (05:17 Asia/Dhaka), out of the window in which
  the scripted-day test crosses the Asia/Dhaka day close (TC-TEST-006, time-of-day test defect).
- The `rtm-evidence` job waits for these three jobs and adds their Playwright reports to the RTM
  (`playwright-a11y.json`, `playwright-journeys.json`, `playwright-resilience.json`).
- Deployment guide: new sections "Audit chains (per-center hash chains)" (`audit-chains
status|enable` with the owner connection, when to enable, one-way switch and no rollback below
  migration 0160 once enabled), "Scaling out" and "Key and pepper rotation" (the `rotate-keys`
  command); recommended API variables (pool acquire budgets, `OPS_METRICS_TOKEN`,
  `DATABASE_MIGRATION_URL` for retention purges); production checklist items for the chain switch,
  pool budgets and pool sizing.
- Runbooks: new runbook "Per-center audit chains (`audit-chains enable`)"; audit chain alert and
  restore steps cover chain modes; RB-04 rollback and the release rules name the rollback floor
  after the switch; the release log records one-way switches.
- Environments: configuration matrix rows for `DATABASE_POOL_ACQUIRE_TIMEOUT_MS`,
  `DATABASE_POOL_READ_ACQUIRE_TIMEOUT_MS` and the `*_PREVIOUS` rotation variables; new section
  "Horizontal scaling (NFR-003 burst targets)": several API instances share the live feed through
  PostgreSQL `LISTEN/NOTIFY`, audit chains are per center, pool sizing and per-process rate limits.
- `.env.example`: `OPS_METRICS_TOKEN` (empty), the owner connection's uses, the format of the
  rotation variables. `infra/compose/generate-secrets.sh` writes the pool acquire budgets and the
  commented rotation variables into `api.env`.
- Environment-variable reference: `DATABASE_MIGRATION_URL` is also read by the API for retention
  purges (it said "migrate job only").
- `.env.example` now names every `envSchema` variable (`JOBS_ENABLED`, `HOST` were missing). CI
  `ops` job: `infra/compose/tests/env-files.test.mts` (R-2) runs a copy of
  `generate-secrets.sh` and checks that `.env.example` and the generated `api.env`/`migrate.env`
  agree with `envSchema` (both environments load through `loadConfig`, pool budgets and scrape
  token present, rotation variables unset, no owner connection in `api.env`).
- Corrected: `rotate-keys` does not run with `migrate.env` alone (it validates the API environment
  and needs the keys); it runs with `api.env` plus `DATABASE_MIGRATION_URL`. `audit-chains enable`
  runs only after the release is accepted in the release log, never in the deploy window (OPS-003:
  the previous artifact stays deployable for at least one release).

### Performance, availability and audit chains (wave 14, `58723dd`, `9d9d1b2`, `e71c632`)

- Today activity feed: the raw-scan lookup is a `LATERAL ... LIMIT 1` primary-key probe instead of a
  hash join over a sequential scan; lab Today p95 1,685 ms -> 52 ms, feed query 1,033 ms -> 1.6 ms
  (F-1).
- Database unavailability answers 503 + `Retry-After` (`database_unavailable`, 5 s) instead of 500;
  an exhausted pool answers 503 `database_busy` (2 s); connection-level errors, SQLSTATE class 08
  and 53300, 53400, 57P01, 57P02, 57P03, 57P05 are mapped (F-2, R-1). Every pooled client has an
  error listener, so a connection terminated while checked out no longer stops the process.
- Pool acquire budgets `DATABASE_POOL_ACQUIRE_TIMEOUT_MS` (10 s, writes/scans/jobs) and
  `DATABASE_POOL_READ_ACQUIRE_TIMEOUT_MS` (3 s, GET/HEAD) (R-2).
- Per-center audit hash chains: migrations `0160_audit_center_chains.sql` and
  `0161_audit_chain_rls.sql`, `chain_mode` (`global` / `per_center`), per-chain digest heads,
  verification of every chain, the one-way switch `apps/api/src/cli/audit-chains.ts enable`; every
  scan path appends its audit row last (F-3). Lab 500-scan instant burst p95 -40 % (4,177 ->
  2,524 ms), advisory-lock waits 0.
- Migration `0170_anonymise_symbol.sql`: anonymisation also clears the personal symbol; the access
  export includes it (FR-113, SEC-037).

### Completeness gaps (wave 13, `9d9d1b2`, `93d31cb`, `8353ca5`)

- RLS and schema guarantee tests (DATA-013, SEC-020, NFR-065, DATA-002, DATA-020, NFR-025).
- Station staff mode needs the staff member's own sign-in (FR-012; the PIN dialog is removed);
  assisted scans sent by the station staff panel and shown in history (UX-024); station timing and
  accessibility tests (NFR-002, NFR-071, NFR-082, NFR-084, UX-007).
- Student symbol for the "symbol" confirmation mode with 20 provisional pictures (FR-034, OQ-021;
  migration `0141_student_symbol.sql`), per-center default staff language (FR-106, migration
  `0140_staff_default_locale.sql`), master-record metadata (`0142_master_record_metadata.sql`).
- Breached-password list for staff passwords (FR-076), account audit listing (NFR-046), history
  program filter.

### Staff application additions (wave 15, `e71c632`)

- Student symbol picker and labels in Add student, Edit details and the profile (FR-034).
- Station staff panel keeps exactly one primary action (UX-016).
- HQ account review screen (NFR-046) and the named `allowed_student_symbols` editor in settings.

### Test suites and QA documents (wave 10, `c75891e`, `b131f7f`, `e71c632`)

- End-to-end journeys against the real stack (`e2e/journeys`, 19 tests), smoke checklist
  SMK-01..10 automated, supported-configuration matrix.
- Accessibility harness and fixes (`e2e/a11y`; 0 violations on 75 screen states in the wave-10
  run).
- Content glossary, style guide and catalogue audit (`docs/content/`, `tools/i18n-audit.mjs`).
- UAT scripts and the pilot paper register (`docs/qa/uat/`), pilot reconciliation and
  peak-interval tools (`tools/pilot`).
- Load and lock-profile harness (`tools/perf`, Node built-in; resolves the BLK-11 tooling gap for
  lab runs) and the performance and resilience reports (`docs/qa/`).

### Staff UI gaps and key rotation (wave 11/12, `b131f7f`, `8353ca5`)

- Assisted flag, changed-after-reporting names and export, program filter, pending approvals in
  Needs attention, unsent count in the offline banner on every staff screen (FR-100), activity
  correction links.
- Zero-downtime key and pepper rotation: migration `0130_key_rotation.sql`, resumable re-key job
  `apps/api/src/cli/rotate-keys.ts` (`status`, `rotate`, `verify`), `CREDENTIAL_PEPPER_PREVIOUS` /
  `DATA_ENCRYPTION_KEY_PREVIOUS` (OPS-012).

### Continuous integration and release evidence (WP-I1 follow-up, NFR-097, WP-J4)

- CI `docs` job: API documentation coverage check (`docs/api/check-openapi-coverage.mjs`) and its
  rule tests, and staleness checks of the generated API, settings and environment-variable
  references (`--check`).
- CI `rtm-evidence` job: runs every vitest project and joins the results, plus the Playwright
  report of the e2e job, with REG-002 (`tools/rtm`). Publishes `RTM_EVIDENCE.md` and a JSON summary
  as the `rtm-evidence` artifact. Fails on any failed test, a core regression suite without a
  passing test, an in-scope requirement without a REG-002 test case, a missing E2E report, or an
  in-scope requirement that had passing automated evidence and lost it (NFR-097 regression gate,
  baseline `tools/rtm/evidence-baseline.json`).
- RTM tool: `--baseline`, `--update-baseline` and `--summary` options. A malformed baseline fails
  the run, and `--update-baseline` still compares against the existing baseline first, so a
  refresh cannot hide lost evidence.
- CI also runs on `merge_group`, so merges through a merge queue run the core suite (NFR-097).
- Release workflow: documentation checks, and the release notes for the tagged version must be
  committed under `docs/release/` before the release can be built. `docs/release/check-release-notes.mjs`
  (CI `docs` job and release `verify` job) checks the version, the OPS-004/DOC-048 sections
  (compatibility, BKL approval, limitations, blockers, deployment) and that quoted evidence paths
  exist.
- Release documentation: this changelog, release notes for `v1.0.0-rc1`, and the go-live readiness
  checklist with its evidence map (`docs/release/go-live-readiness.md`).

## Pre-release history (2026-12-03)

### Source documents and project memory

- Repository initialised with the Drive source index (`f80382e`).
- Mechanical conversion of the 91 Drive source files: documentation set v2 (DOC-000..DOC-054,
  QA-001/002, REG-001/002), the brief and the 25 research tracks (`b3b467b`, `dad7801`).
- pnpm monorepo scaffold with pinned dependencies; architecture decisions and integration
  contracts recorded in `project-memory/` (`812a639`).
- Knowledge base, requirement coverage, conflict and missing-information registers and the
  59 work packages (`a9d222e`).

### Foundation

- Six SQL migrations: every DOC-013 table plus support tables, row-level security per center,
  append-only ledgers, audit hash chain, seed programs and default settings (`a9d222e`).
- API core: configuration, scoped RLS transactions, problem+json errors, log redaction,
  helmet/CSP, rate limits, CSRF, OpenAPI, idempotency store, SSE hub, job queue (`a9d222e`).
- Access: Argon2id passwords, TOTP MFA, sessions, lockout, users and roles, break-glass; centers
  and settings; remembered language (`a9d222e`).
- Domain rules engine (`packages/domain`): interpretation, guards, multi-visit policies,
  durations, day close, correction authority, replay, wire converters (`a9d222e`).
- Web shell: router, staff shell, station shell, API client, Bangla/English i18n, design tokens and
  UI kit (`a9d222e`).

### Attendance capture and student register

- `POST /scans` single and batch with idempotency, one scan per transaction, device bearer
  authentication, reserved test card, clock-offset and offline flags (`eab1494`).
- Present list, sessions, raw scan log, unresolved visits and resolutions; day-close and
  presence-sweep jobs; daily integrity checks; offline replay in capture order with
  reinterpretation records (`eab1494`).
- Student register (duplicates, status, assignments, enrollments, transfer, merge, consent
  reference); credential lifecycle; CSV/XLSX import with dry run and reversible batches; consent
  gate at scan time (`eab1494`).

### Devices, live view and station

- Station enrolment, heartbeat, roster, readiness alerts (`2b8a139`).
- Today screen data, needs-attention queue and live updates over SSE (`2b8a139`).
- Station kiosk PWA with a durable offline outbox (`2b8a139`).

### Corrections, audit and reporting

- Corrections with approvals and undo, reporting periods, paper back-entry (`3c5afeb`).
- Audit viewer and audit digest (`3c5afeb`).
- Reports, monthly summaries and safe exports (`3c5afeb`).

### Staff application

- Students, codes, import, settings, users and roles, break-glass screens (`8a60649`).
- Today screen, close the day, stations administration (`ada0401`).
- History, session detail, corrections with undo and approvals, review queue, reporting months,
  paper back-entry, audit viewer; reports, exports and print view (`c1f3dfe`).

### Privacy, security and operations

- Data-subject requests, anonymisation, retention, metrics, readiness, fleet view, dormant
  integration contract (`c8b25f2`).
- Authorization matrix and security test suites, security event logging, error redaction, threat
  model and ASVS checklist (`ada0401`).
- Dockerfile, compose files, CI pipeline, backup and restore drill, alert rules, station update
  channel (`c8b25f2`).

### Fixes

- Dependencies: zod upgraded to 4.6.7 and exceljs's uuid overridden to 11.1.1; `pnpm audit`
  reports no known vulnerabilities (resolves D-01 high, D-02 moderate) (`8400ebd`).

### Quality assurance tooling

- Namespaced test databases (`BKL_TEST_NS`) so concurrent runs do not drop each other's
  databases (`338b9e5`).
- Synthetic data generator, RTM evidence tool, Playwright base, database capacity review
  (`8a60649`).

### Documentation

- API guide with the coverage check; admin manual; generated settings and environment-variable
  references; deployment guide; runbooks; user and station manuals; BKL decision log; privacy pack
  (`73e56c2`).

### Checkpoint commits (unverified at the time they were taken)

`36c6ee2`, `83a00e9`, `a8aacc0`, `1be21ea`, `d74f62c`, `a9f6894`, `f48e2c8`, `586f8a5`,
`93d31cb`, `7cddda6`, `400d8be`, `3e679ad`.
