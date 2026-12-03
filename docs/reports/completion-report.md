# Project completion report (near-final draft)

BKL Student Attendance System, phase one (standalone). Draft prepared 2026-12-03 for the final
verification pass.

> **For the final verification pass.** Every number that must be re-measured before this report is
> issued is wrapped in `<!-- REFRESH -->` ... `<!-- /REFRESH -->` markers. Search for `REFRESH`,
> re-run the named command or re-read the named file, and replace the value. Numbers outside the
> markers are fixed facts of the registers (for example 437 in-scope requirements) or historical
> measurements that are quoted with their date.

| Item            | Value                                                                                                                                                                    |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Client          | BRAC Kumon Limited (BKL)                                                                                                                                                 |
| Vendor          | Nimikh                                                                                                                                                                   |
| Release         | v1.0.0-rc1 (release candidate, **not tagged**, not approved for pilot or production)                                                                                     |
| Built from      | `main` up to commit <!-- REFRESH -->`7cddda6` (31 commits, starting at `f80382e`)<!-- /REFRESH --> plus uncommitted wave-16 work recorded in `CHANGELOG.md` [Unreleased] |
| Source baseline | v2 documentation package (DOC-000..DOC-054, QA-001, QA-002, REG-001, REG-002), Version 1.0 of 1 Dec 2026, issued for BKL review, not approved                            |
| Data            | Synthetic data only in every environment (SEC-042, IA-06)                                                                                                                |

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
- **Where it stands.** The completeness audit found no in-scope requirement without an implementing
  code path (0 Missing) <!-- REFRESH -->(audit of 2026-12-03, section 4 below)<!-- /REFRESH -->. The
  remaining gaps are evidence and measurement gaps, a small number of partial items, and work that
  only BKL, counsel, hardware, usability rounds or the pilot can close.
- **What is not done.** No green CI run of the release tree is recorded; the 500-scan instant burst
  misses the NFR-003 target in the lab; NFR-004 is not measured; no independent penetration test,
  no SAST/DAST in CI; manual accessibility (NVDA) pass not run; 99% of Bangla strings are drafts
  awaiting a native reviewer (LOC-04); hardware bench, child usability, UAT and the pilot cannot
  start until BKL supplies worksheets, centers, testers and decisions (BLK-01..BLK-11).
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

<!-- REFRESH -->26<!-- /REFRESH --> forward-only, expand-then-contract SQL migrations, last
<!-- REFRESH -->`0170_anonymise_symbol.sql`<!-- /REFRESH -->:

`0001_foundation`, `0002_reference`, `0003_evidence_derived`, `0004_access_ops`,
`0005_privileges_rls`, `0006_seed`, `0010_attendance_core`, `0020_students_credentials`,
`0030_devices_live`, `0031_live_read_paths`, `0040_corrections_audit`, `0041_corrections_paper_idx`,
`0050_reporting`, `0051_reporting_unresolved_idx`, `0060_privacy_ops`, `0061_privacy_request_unique`,
`0080_session_last_closed_idx`, `0100_station_version_gate`, `0120_attention_pending_approval`,
`0130_key_rotation`, `0140_staff_default_locale`, `0141_student_symbol`,
`0142_master_record_metadata`, `0160_audit_center_chains`, `0161_audit_chain_rls`,
`0170_anonymise_symbol`.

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

**To be refreshed by the final verification pass.** Source: `project-memory/COMPLETENESS_AUDIT.md`
section 1 (audit of commit `c1f3dfe`, 2026-12-03, corrected by the section 8 reviewer pass).

| Status                | Count                                | Share of 437                           |
| --------------------- | ------------------------------------ | -------------------------------------- |
| Implemented+tested    | <!-- REFRESH -->287<!-- /REFRESH --> | <!-- REFRESH -->65.7%<!-- /REFRESH --> |
| Implemented, untested | <!-- REFRESH -->41<!-- /REFRESH -->  | <!-- REFRESH -->9.4%<!-- /REFRESH -->  |
| Partial               | <!-- REFRESH -->19<!-- /REFRESH -->  | <!-- REFRESH -->4.3%<!-- /REFRESH -->  |
| Missing               | <!-- REFRESH -->0<!-- /REFRESH -->   | <!-- REFRESH -->0.0%<!-- /REFRESH -->  |
| Blocked-external      | <!-- REFRESH -->35<!-- /REFRESH -->  | <!-- REFRESH -->8.0%<!-- /REFRESH -->  |
| Manual-only           | <!-- REFRESH -->55<!-- /REFRESH -->  | <!-- REFRESH -->12.6%<!-- /REFRESH --> |
| **Total**             | **437**                              | 100%                                   |

These counts predate the two section 9 gap-closure packages of the same day, which reclassified
(additively, without editing section 1): UX-024, FR-012, NFR-002, NFR-082, NFR-084, UX-007, UX-016
(web), NFR-065, NFR-025, DATA-002, DATA-020, NFR-046, FR-076 (API/schema) to Implemented+tested;
DATA-013/SEC-020 strengthened to table-driven tests; FR-034, FR-062, NFR-071 and FR-106 completed in
API and station/web parts. The final pass must recompute section 1 after these and the later waves
13-16.

Automated-evidence view (RTM tool, release notes s.3, run 2026-12-03 20:10 UTC):
<!-- REFRESH -->331 of 437 (75.7%) in-scope requirements have at least one passing automated test; 1 has a failing test (TEST-011, time-of-day test defect); 1 is Blocked - BKL decision pending; 15 are manual/bench only; 89 not yet automated; 437/437 have a REG-002 test case (TEST-001)<!-- /REFRESH -->.

All 36 attendance business rules (BR-ATT) are implemented and tested
<!-- REFRESH -->(36/36)<!-- /REFRESH -->. Acceptance evidence recorded by QA for sign-off:
<!-- REFRESH -->0<!-- /REFRESH --> (PROGRESS_TRACKER.md; G1 not passed).

## 5. Test evidence

**To be refreshed by the final verification pass.** Latest known counts:

| Suite                                                    | Tests                                                                                                                                              | Result                                                                                                                                                  | Command / source                               |
| -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| API unit and integration (vitest, PostgreSQL 16)         | <!-- REFRESH -->911<!-- /REFRESH -->                                                                                                               | <!-- REFRESH -->all passing<!-- /REFRESH -->                                                                                                            | `BKL_TEST_NS=<ns> pnpm --filter @bkl/api test` |
| of which security tests (`apps/api/src/security-tests/`) | <!-- REFRESH -->222<!-- /REFRESH -->                                                                                                               | <!-- REFRESH -->all passing<!-- /REFRESH -->                                                                                                            | `docs/security/security-test-report.md`        |
| Web (vitest, station and staff)                          | <!-- REFRESH -->492<!-- /REFRESH -->                                                                                                               | <!-- REFRESH -->all passing<!-- /REFRESH -->                                                                                                            | `pnpm --filter @bkl/web test`                  |
| Domain rules engine                                      | <!-- REFRESH -->227<!-- /REFRESH -->                                                                                                               | <!-- REFRESH -->all passing<!-- /REFRESH -->                                                                                                            | `packages/domain`                              |
| Contracts                                                | <!-- REFRESH -->9<!-- /REFRESH -->                                                                                                                 | <!-- REFRESH -->all passing<!-- /REFRESH -->                                                                                                            | `packages/contracts`                           |
| Tools (rtm, testdata, pilot, perf)                       | <!-- REFRESH -->102<!-- /REFRESH -->                                                                                                               | <!-- REFRESH -->101 passing, 1 time-of-day failure (TC-TEST-006, scripted day between 00:00 and 04:00 Asia/Dhaka) in the 20:10 UTC run<!-- /REFRESH --> | `tools/`                                       |
| E2E journeys (Playwright, real stack)                    | <!-- REFRESH -->19/19<!-- /REFRESH -->                                                                                                             | <!-- REFRESH -->passed<!-- /REFRESH -->                                                                                                                 | `docs/qa/e2e-report.md`                        |
| Accessibility (Playwright + axe)                         | <!-- REFRESH -->16/16 specs; 0 axe WCAG A/AA violations on 75 screen states (later local run: 139 states, 0 violations)<!-- /REFRESH -->           | passed                                                                                                                                                  | `docs/qa/accessibility-report.md`              |
| Resilience (Playwright, API/DB/station faults)           | <!-- REFRESH -->10/10<!-- /REFRESH -->                                                                                                             | passed (release notes s.3)                                                                                                                              | `docs/qa/resilience-report.md`                 |
| Backup, ops and monitoring checks                        | <!-- REFRESH -->retention 20, job-status 16, ops scripts 15, API-docs gate 4; 53 alert rules and 10 recording rules cross-checked<!-- /REFRESH --> | passed                                                                                                                                                  | COMPLETENESS_AUDIT.md "Evidence used"          |

Notes:

- The release-notes run of 2026-12-03 20:10 UTC reported api 912/912, web 497/497 and tools
  101/102; the counts above are the latest supplied to this draft. The final pass must use one run.
- **No green CI run of the release tree is recorded.** The CI workflow (`.github/workflows/ci.yml`:
  static, docs, unit, api-integration, build, e2e, a11y, journeys, resilience, rtm-evidence,
  security, image, ops) has not been executed on a GitHub runner from this environment.
- Smoke checks SMK-01..SMK-10 are automated; SMK-11/12 are manual (`docs/qa/smoke-checklist.md`).
- Restore drills ran on synthetic data on a single local server
  (`docs/ops/restore/drill-records/`), not on a clean machine or production host.
- Test cases in the DOC-021 catalogue: 355; core regression suites (TEST-003): all eight passing,
  <!-- REFRESH -->restart 14/19 and permission 3/4<!-- /REFRESH --> catalogue cases automated.

## 6. Performance results

Source: `docs/qa/performance-report.md`. **Lab only** (4 shared vCPUs, PostgreSQL defaults, load
generator on the same host; 25 centers x 12 months of synthetic data). DOC-039 entry criteria are
not met, so no result is claimed as production evidence. Values after the wave-14 fixes (F-1, F-2,
F-3) where re-measured.

| Target                                           | Requirement          | Lab result                                                                                                                                                  | Met in lab?                                                                           |
| ------------------------------------------------ | -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Station confirm online p95 1.0 s / p99 2.0 s     | NFR-001              | <!-- REFRESH -->p95 95 / 64 ms (two runs)<!-- /REFRESH -->                                                                                                  | Yes (hardware video method still required)                                            |
| Station confirm from queue p95 0.3 s / p99 0.5 s | NFR-002              | <!-- REFRESH -->p95 31 / 26 ms; 120-scan offline run p95 12.2 ms, p99 20.9 ms<!-- /REFRESH -->                                                              | Yes (30 fps check on hardware manual)                                                 |
| Scan API p95 200 ms / p99 500 ms, sustained      | NFR-003              | <!-- REFRESH -->25 centers x 20 arrivals over 120 s: p95 52 ms; 30 scans/s for 15 min with 630 dashboards: p95 97.5 ms, 0 errors in 27,000<!-- /REFRESH --> | Yes                                                                                   |
| Scan API, 500 scans at one instant               | NFR-003              | <!-- REFRESH -->p95 about 2.5 s (2,457-2,590 ms) after per-center audit chains; was about 4.2 s<!-- /REFRESH -->                                            | **No** (limit now the single API process and pool; horizontal scaling to be measured) |
| Today screen read                                | NFR-003              | <!-- REFRESH -->p95 52 ms (was 1,685 ms before F-1)<!-- /REFRESH -->                                                                                        | Yes                                                                                   |
| History 12 months / search by code               | NFR-003 / NFR-008    | <!-- REFRESH -->p95 about 210-220 ms<!-- /REFRESH -->                                                                                                       | NFR-003 **No** (200 ms); NFR-008 Yes (2 s)                                            |
| DB commit p95 50 ms / p99 150 ms                 | NFR-004              | Not measured (needs per-statement timing on a dedicated server)                                                                                             | **Not measured**                                                                      |
| Student/credential lookup p95 50 ms              | NFR-005              | <!-- REFRESH -->p95 11.1 ms<!-- /REFRESH -->                                                                                                                | Yes                                                                                   |
| Scan to dashboard p95 5 s / p99 10 s             | NFR-006              | <!-- REFRESH -->p95 109 ms, 680,400/680,400 events delivered to 630 SSE clients<!-- /REFRESH -->                                                            | Yes (lab)                                                                             |
| Staff interaction INP                            | NFR-007              | Not measured                                                                                                                                                | **Not measured**                                                                      |
| Monthly summary 10 s                             | NFR-009              | <!-- REFRESH -->p95 19.6 ms<!-- /REFRESH -->                                                                                                                | Yes                                                                                   |
| 30 scans/s sustained, no degradation             | NFR-010              | <!-- REFRESH -->15 min soak, no memory or connection growth<!-- /REFRESH -->                                                                                | Yes for 15 min; 10-hour soak not run                                                  |
| 50 centers x 3 years data                        | NFR-063              | Run with 25 centers x 12 months only                                                                                                                        | **Not run** at target size                                                            |
| 150 concurrent staff reads, pool 20              | NFR-003, API-002     | <!-- REFRESH -->150 x 200, p95 842 ms (was 102 x 500)<!-- /REFRESH -->                                                                                      | Errors fixed; p99 500 ms not met at this burst                                        |
| Overload behaviour                               | API-002, DOC-039 s.8 | 503 with Retry-After (`database_busy` / `database_unavailable`) instead of 500                                                                              | Yes                                                                                   |
| Day close for 25 centers                         | BR-ATT-018/019       | <!-- REFRESH -->2,142 open sessions closed in 12.5 s<!-- /REFRESH -->                                                                                       | Yes                                                                                   |

Open performance work: NFR-003 instant burst on production-sized hardware with several API
instances; NFR-004 with statement timings; NFR-007 INP; PERF-10 slow network; 10-hour soak; 50
centers x 3 years. A load tool (k6/Locust) is not installed (BLK-11); the Node harness in
`tools/perf` was used instead.

## 7. Security

Sources: `docs/security/security-test-report.md`, `asvs-checklist.md`, `threat-model.md`.

- <!-- REFRESH -->222<!-- /REFRESH --> automated security tests in 8 files; the authorization matrix
  covers every registered route (<!-- REFRESH -->131<!-- /REFRESH --> API routes at the time of the
  report) for 8 actors in own and other center: zero unexpected allows; a route without a matrix
  rule fails the build.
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

- Automated suite `e2e/a11y`: <!-- REFRESH -->16 passed, 0 failed; 75 screen states (54 staff in
  Bangla and English, 21 station); 0 axe WCAG 2.0/2.1/2.2 A and AA violations; 1,443 keyboard stops
  walked with no trap<!-- /REFRESH -->; reflow at 200% and 400% with no horizontal scroll; token
  contrast pairs pass; Bangla conjunct shaping verified. Since wave 16 it runs in CI with a
  zero-violation gate (TEST-010, NFR-080).
- **Open, needs people**: NVDA screen-reader pass (TC-ACC-007), manual DOC-042 checklist and
  task-based keyboard pass, native font check on center PCs, inner History/Corrections/Paper/Reports
  panels (A11Y-06), Bangla names not marked `lang="bn"` in the English UI (A11Y-02).

## 9. Localisation

Source: `docs/content/catalogue-audit.md`, `glossary.md`, `style-guide.md`.

- Catalogue: <!-- REFRESH -->2,175 keys in English and Bangla; 0 missing, 0 placeholder mismatches,
  0 blocking findings<!-- /REFRESH -->.
- **Bangla drafts need native review (LOC-04).** Only <!-- REFRESH -->7<!-- /REFRESH --> Bangla
  strings are quoted from the research (DOC-052); <!-- REFRESH -->2,161 (99.4%)<!-- /REFRESH --> are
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

| ID     | Blocker                                                                         | Owner                    |
| ------ | ------------------------------------------------------------------------------- | ------------------------ |
| BLK-01 | Hosting region and data residency undecided                                     | BKL with counsel         |
| BLK-02 | Real worksheets (>= 50 from >= 2 centers) not supplied                          | BKL                      |
| BLK-03 | Scanner bench equipment not available                                           | Nimikh procurement / BKL |
| BLK-04 | BKL approvals of provisional rules (B1-B10, OQ-005, OQ-021, OQ-033, OQ-055)     | BKL                      |
| BLK-05 | Bangladesh legal counsel review (PDPA 2026, consent, hosting abroad, retention) | BKL counsel              |
| BLK-06 | Production credentials and secrets                                              | BKL / Nimikh ops         |
| BLK-07 | Native Bangla reviewer not commissioned                                         | Nimikh                   |
| BLK-08 | Child usability rounds (centers, guardian permission, assent)                   | BKL + Nimikh UX          |
| BLK-09 | Pilot centers, dates and gate signatories                                       | BKL                      |
| BLK-10 | Center PC/OS/browser/network survey                                             | BKL                      |
| BLK-11 | Load-test tool (k6 or Locust) not installed                                     | Orchestrator             |

Requirements blocked by them (COMPLETENESS_AUDIT.md s.5): BLK-01 21, BLK-03 1, BLK-04 2, BLK-05 5,
BLK-06 2, BLK-07 3, BLK-10 1, BLK-11 2 <!-- REFRESH -->(35 requirements in total; NFR-062 and SEC-041
are listed under both BLK-01 and BLK-05)<!-- /REFRESH -->.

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

| Item                                       | Current state                                                                                                                   | Decision needed                                                                                        |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| FR-012 station staff PIN fallback          | Staff mode needs the staff member's own sign-in (online); the PIN is no longer an entry path, kept only as a station-local hash | Whether an offline staff mode with a PIN fallback is wanted; it needs a center setting and a migration |
| NFR-046 MFA for HQ Viewer                  | Not enforced (requirement "Proposed - awaiting BKL approval"); HQ account audit lists MFA state                                 | Whether HQ Viewer must use MFA                                                                         |
| `hq_admin` and `corrections.create`        | HQ Administrator has no `corrections.create`; corrections are made by center roles (INTEGRATION_CONTRACTS.md)                   | Whether HQ should be able to create corrections                                                        |
| Correction panel wording (E2E finding D-1) | Center Staff "Send for approval" button applies today's add-check-out at once (domain rule)                                     | Whether the change applies directly or waits for approval                                              |
| Penetration test, SAST/DAST                | Not done / not in CI                                                                                                            | Commission an independent test (quote required); approve SAST/DAST tooling                             |
| Off-system audit digest storage            | Log line only                                                                                                                   | Approve a destination (object store or e-mail) once the host is chosen                                 |

Client decisions B1-B10 (worksheet code, take-home sheets, center survey, offline duration,
consent and hosting, rule values, scanner light, support and pilot, day rate, IMS documentation)
and the four Nimikh proposals (OQ-005, OQ-021, OQ-033, OQ-055) remain open.

## 12. Final deliverables and Definition of Done

The 15 final deliverables below are quoted verbatim from the client master brief, §15 "Final
deliverables" (list supplied by the coordinator on 2026-12-03; not yet recorded in `project-memory/PROJECT_CONTEXT.md`).

| #   | Deliverable (verbatim)                                                                                                             | File(s) that satisfy it                                                                                                                                                                                                                                                                                                                                                  | Status                                                                                                                                                                                                                                                  |
| --- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Complete integrated source code.                                                                                                   | `apps/api/`, `apps/web/`, `packages/domain/`, `packages/contracts/`, `tools/`, `scripts/`, `infra/`; workspace `package.json`, `pnpm-workspace.yaml`, `pnpm-lock.yaml`                                                                                                                                                                                                   | Present; release candidate not tagged (KI-05, KI-19)                                                                                                                                                                                                    |
| 2   | Database schema and migrations.                                                                                                    | `apps/api/migrations/` (<!-- REFRESH -->26 migrations, `0001`..`0170`<!-- /REFRESH -->); `docs/qa/db-capacity-review.md`; schema guarantees in `apps/api/src/core/db/schema-guarantees.test.ts`                                                                                                                                                                          | Present                                                                                                                                                                                                                                                 |
| 3   | Implemented APIs and API documentation.                                                                                            | `apps/api/src/modules/` (13 modules), `apps/api/openapi.json` (<!-- REFRESH -->132 operations<!-- /REFRESH -->); `docs/api/` (README, reference, conventions, authentication, SSE, station integration, governance, endpoints/); `docs/integration/events.md`                                                                                                            | Present; documentation coverage gate in CI (`docs/api/check-openapi-coverage.mjs`)                                                                                                                                                                      |
| 4   | Complete frontend and backend functionality.                                                                                       | Backend: `apps/api/`; frontend: `apps/web/src/station/` (kiosk PWA) and `apps/web/src/staff/` (staff app); summary in sections 2 and 4 of this report                                                                                                                                                                                                                    | Functionally complete for P1/P1P with the partial and blocked items in section 4 and `known-issues-and-accepted-risks.md`                                                                                                                               |
| 5   | Automated test suites.                                                                                                             | Unit and integration tests beside the code (`apps/*/src/**/*.test.ts(x)`, `packages/*/src/**/*.test.ts`, `tools/*/src/*.test.ts`), `apps/api/src/security-tests/`, `e2e/journeys/`, `e2e/a11y/`, `e2e/resilience/`, `infra/*/tests/`, `scripts/ops/tests/`; CI `.github/workflows/ci.yml`                                                                                | Present; no green CI run recorded (KI-05)                                                                                                                                                                                                               |
| 6   | Test execution and QA summary.                                                                                                     | Section 5 of this report; `docs/qa/test-strategy.md`, `e2e-report.md`, `accessibility-report.md`, `performance-report.md`, `resilience-report.md`, `smoke-checklist.md`, `supported-configurations.md`, `docs/qa/uat/`; `docs/security/security-test-report.md`                                                                                                          | Present (lab evidence); bench, UAT and pilot execution pending                                                                                                                                                                                          |
| 7   | Requirements traceability matrix.                                                                                                  | `project-memory/REQUIREMENTS_TRACEABILITY.md`, `REQUIREMENT_COVERAGE_MATRIX.md`, `RTM_EVIDENCE.md` (generated by `tools/rtm`); `docs/qa/requirements-coverage.md`                                                                                                                                                                                                        | Present; `RTM_EVIDENCE.md` dated <!-- REFRESH -->2026-12-03 15:56 UTC at `a8aacc0`<!-- /REFRESH --> must be regenerated on the release commit                                                                                                           |
| 8   | Known issues and accepted-risk register.                                                                                           | **No such file existed.** Created for this report: `docs/reports/known-issues-and-accepted-risks.md` (24 known issues, 10 risks proposed for acceptance), compiled from release notes s.4, go-live readiness, COMPLETENESS_AUDIT, ASSUMPTIONS_AND_BLOCKERS and the QA, security and privacy reports. Package risk register DOC-030 (RISK-*) remains in `docs/source/v2/` | Present (new); no risk accepted by BKL yet                                                                                                                                                                                                              |
| 9   | Deployment and environment setup guide.                                                                                            | `docs/deployment/README.md`, `docs/deployment/environment-variables.md`; `docs/ops/environments/README.md`; `.env.example`; `Dockerfile`, `docker-compose.yml`, `docker-compose.staging.yml`, `infra/compose/`; `docs/station/pc-setup-and-kiosk.md`, `enrolment.md`                                                                                                     | Present; hosted deployment blocked (BLK-01, BLK-06)                                                                                                                                                                                                     |
| 10  | Backup and restoration guide.                                                                                                      | `docs/ops/backup/README.md`, `docs/ops/restore/README.md` (with `drill-records/`); `infra/backup/`; `scripts/ops/restore-drill.sh`, `pitr-drill.sh`                                                                                                                                                                                                                      | Present; drills on synthetic data, single local server                                                                                                                                                                                                  |
| 11  | Monitoring and incident response guide.                                                                                            | `docs/ops/monitoring/README.md`, `docs/ops/incident/README.md`, `docs/runbooks/README.md`, `docs/ops/runbooks/README.md`; `infra/monitoring/` (alert rules and their tests), `docker-compose.monitoring.yml`                                                                                                                                                             | Present; named contacts open (OQ-049)                                                                                                                                                                                                                   |
| 12  | User and administrator manuals.                                                                                                    | Users: `docs/user/` (staff manual en and bn, quick guide, station card, paper fallback, corrections and approvals, reports guide, opening/closing checks, competence sign-off); administrators: `docs/admin/README.md`, `settings-reference.md`; station: `docs/station/`; content: `docs/content/`                                                                      | Present; Bangla versions are drafts (LOC-04, BLK-07)                                                                                                                                                                                                    |
| 13  | Release notes and go-live checklist.                                                                                               | `docs/release/release-notes-v1.0.0-rc1.md`, `docs/release/go-live-readiness.md`, `docs/release/check-release-notes.mjs`; `CHANGELOG.md`; `docs/ops/release/`                                                                                                                                                                                                             | Present; candidate not tagged, BKL approval not recorded                                                                                                                                                                                                |
| 14  | Final architecture and implementation documentation.                                                                               | `project-memory/ARCHITECTURE_DECISIONS.md` (IMP-001..IMP-020), `INTEGRATION_CONTRACTS.md`, `ENGINEERING_HANDOFF.md`, `PRODUCT_KNOWLEDGE_BASE.md`; section 3 of this report; `docs/product/` (release scope, decision log, change control, acceptance)                                                                                                                    | Present; no single consolidated architecture document outside `project-memory/`                                                                                                                                                                         |
| 15  | A final completion report showing each requirement as implemented, tested, deferred by approved scope, or blocked — with evidence. | This report (summary); per-requirement register with evidence: `project-memory/COMPLETENESS_AUDIT.md` s.7 (437 in-scope rows) with s.8/s.9 corrections; deferred P2/P3 and BIZ rows: `project-memory/MASTER_REQUIREMENTS.md`                                                                                                                                             | **Partly met.** This report shows counts, not each requirement. The final pass must add a per-requirement appendix (454 rows: 437 in scope with status and evidence, 5 deferred by approved scope, 12 business-level) regenerated on the release commit |

### Definition of Done status (summary)

| Criterion                                                                                    | State                                                                                              |
| -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Every in-scope requirement has an implementing code path                                     | <!-- REFRESH -->Yes (0 Missing)<!-- /REFRESH -->                                                   |
| Every in-scope requirement has a REG-002 test case                                           | Yes (437/437, TEST-001)                                                                            |
| Every in-scope requirement has passing automated evidence or is documented as manual/blocked | <!-- REFRESH -->Not yet: 331/437 with passing automated evidence<!-- /REFRESH -->                  |
| Green CI on the release commit                                                               | **No run recorded**                                                                                |
| Performance targets met on production-sized hardware                                         | **No** (lab only; NFR-003 burst and NFR-004 open)                                                  |
| Security: independent pen test, SAST/DAST                                                    | **No**                                                                                             |
| Accessibility: automated gate and manual NVDA pass                                           | Automated yes; manual **no**                                                                       |
| Bangla reviewed by a native speaker                                                          | **No** (LOC-04, BLK-07)                                                                            |
| Quality gates G1-G6 and rollout gates signed                                                 | **No** (signatories not named)                                                                     |
| Per-requirement status with evidence in the completion report (deliverable 15)               | **Not yet** (register is in COMPLETENESS_AUDIT.md s.7; appendix to be generated by the final pass) |
| Known issues and accepted-risk register (deliverable 8)                                      | Yes (`docs/reports/known-issues-and-accepted-risks.md`); no risk accepted by BKL yet               |

## 13. Evidence pointers for the final verification pass

| To refresh                | How                                                                                                                                                      |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Requirement status counts | Re-run the completeness audit procedure in `project-memory/COMPLETENESS_AUDIT.md` (sections 1, 8, 9) against the final commit                            |
| RTM coverage              | `BKL_TEST_NS=<ns> node tools/rtm/src/cli.ts --gate --baseline tools/rtm/evidence-baseline.json`                                                          |
| Suite counts              | `pnpm -r test`; `npx playwright test -c e2e/journeys/playwright.config.ts`; `-c e2e/a11y/playwright.config.ts`; `-c e2e/resilience/playwright.config.ts` |
| CI                        | Link to the green `ci` run of the tagged commit                                                                                                          |
| API surface               | Count operations in `apps/api/openapi.json`; `node docs/api/check-openapi-coverage.mjs`                                                                  |
| Migrations                | `ls apps/api/migrations`                                                                                                                                 |
| Localisation              | `node tools/i18n-audit.mjs --write`                                                                                                                      |
| Performance               | `node tools/perf/src/cli.ts run` on production-sized hardware                                                                                            |
| Commit                    | `git log --oneline -1`                                                                                                                                   |
