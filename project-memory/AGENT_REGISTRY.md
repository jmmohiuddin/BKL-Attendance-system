<!-- GENERATED FILE: do not edit by hand. Regenerate with `python3 project-memory/tools/build_all.py` (generator: tools/gen_work_assignments.py (data: tools/work_packages.py)). -->

# Agent Registry

Engineering organisation for the build: ten groups (A-J), each with a lead role, and one agent per work package. Agent IDs are `AG-` + WP ID. Leads review their group's handoffs and resolve cross-WP contract questions; the orchestrator owns package manifests, commits and the integration branch.

## Group leads

| Group | Name | Lead ID | Lead role | Mandate | Work packages |
|---|---|---|---|---|---|
| A | Product and Requirements | LEAD-A | Product Lead (Head of Product) | Owns scope (P1/P1P), requirement registers, BKL decision tracking, change control and the bilingual content catalogue. | WP-K1, WP-A1, WP-A2 |
| B | Architecture | LEAD-B | Principal Architect | Owns the modular-monolith structure, API core and contracts, domain rules engine and the dormant integration boundary. | WP-F1, WP-F2, WP-B1, WP-B2 |
| C | Backend | LEAD-C | Head of Backend Engineering | Owns every API feature module (attendance, students, credentials, devices, live, corrections, reporting, audit, privacy, ops). | WP-C1, WP-C2, WP-C3, WP-C4, WP-C5, WP-C6, WP-C7, WP-C8, WP-C9, WP-C10, WP-C11, WP-C12, WP-C13, WP-C14, WP-C15, WP-C16 |
| D | Frontend | LEAD-D | Head of Frontend Engineering | Owns the kiosk station PWA and the staff web app features, accessibility and responsive behaviour. | WP-F3, WP-D1, WP-D2, WP-D3, WP-D4, WP-D5, WP-D6, WP-D7, WP-D8, WP-D9 |
| E | Database | LEAD-E | Database Architect | Owns schema evolution, integrity constraints, RLS, indexing/capacity and synthetic data sets. | WP-E1, WP-E2 |
| F | Hardware and Integration | LEAD-F | Hardware and Device Integration Lead | Owns scanner selection/configuration evidence, station PC set-up and kiosk hardening, and the deferred companion agent. | WP-HI1, WP-HI2, WP-HI3 |
| G | Quality Assurance | LEAD-G | QA Architect | Owns the RTM, automated suites (unit/integration/E2E), performance, resilience, accessibility, usability and UAT. | WP-G1, WP-G2, WP-G3, WP-G4, WP-G5, WP-G6, WP-G7, WP-G8 |
| H | Security and Reliability | LEAD-H | Security and Reliability Lead | Owns application security, authorization matrix, privacy/child-protection controls, backup/DR and incident response. | WP-H1, WP-H2, WP-H3, WP-H4, WP-H5 |
| I | DevOps | LEAD-I | DevOps and SRE Lead | Owns CI/CD, environments and hosting portability, monitoring/alerting and the station update channel. | WP-I1, WP-I2, WP-I3, WP-I4 |
| J | Documentation | LEAD-J | Technical Writing Lead | Owns API documentation, user/admin manuals, runbooks, release notes and go-live documentation. | WP-J1, WP-J2, WP-J3, WP-J4 |

## Agents

| Agent | Work package | Group | Role | Status | Owned files / modules | Reports to |
|---|---|---|---|---|---|---|
| AG-WP-K1 | WP-K1 Knowledge base and requirements registers | A | Requirements Engineer / Documentation | Done (this delivery) | `project-memory/` | LEAD-A |
| AG-WP-A1 | WP-A1 Product acceptance, BKL decision log and change control | A | Product Manager | Partial (wave 8): docs/product/ done; BIZ-001..012 acceptance needs UAT (OQ-043), pilot (OQ-009), thresholds (OQ-044) and load tests (WP-G3); no open question answered yet | `project-memory/PROGRESS_TRACKER.md`<br>`project-memory/MISSING_INFORMATION_REGISTER.md`<br>`docs/product/` | LEAD-A |
| AG-WP-A2 | WP-A2 Bangla/English content catalogue and formats | A | UX Writer / Localisation Engineer | Partial (wave 10): glossary, style guide, i18n audit (0 blocking) and TC-UX-003/004/009 conformance tests done; most Bangla strings are drafts awaiting native review (LOC-04); export ISO 8601 test belongs to reporting | `packages/contracts/src/i18n/`<br>`apps/web/src/shared/i18n/`<br>`apps/web/src/shared/format/` | LEAD-A |
| AG-WP-F1 | WP-F1 API core, database foundation, access and centers | B | Backend Platform Engineer | Partial (wave 13): foundation done; wave 13 added DATA-013/SEC-020 RLS, view and definer-function guards, NFR-065 center_id, DATA-002 immutable UUIDv7 keys, DATA-020 version/updated_at, NFR-025 synchronous commit, FR-076 breached-password list, FR-106 per-center staff default language and the NFR-046 account audit; NFR-046 MFA for hq_viewer not enforced (requirement Proposed, awaits BKL); schema guard fails until migration 0160 (W9) classifies its two audit chain tables | `apps/api/src/server.ts`<br>`apps/api/src/app.ts`<br>`apps/api/src/config.ts`<br>`apps/api/src/core/`<br>`apps/api/migrations/0001-0006`<br>`apps/api/src/modules/access/`<br>`apps/api/src/modules/centers/`<br>`apps/api/src/modules/registry.ts`<br>`packages/contracts/src/ (core schemas, permissions, problems)` | LEAD-B |
| AG-WP-F2 | WP-F2 Domain rules engine (packages/domain) | B | Domain Engineer | Done (foundation wave) | `packages/domain/src/`<br>`packages/domain/test/` | LEAD-B |
| AG-WP-B1 | WP-B1 API contract governance (OpenAPI, versioning, resource inventory) | B | API Architect | Partial (wave 8): docs gate not yet in CI (WP-I1); API-009 Deprecation/Sunset headers not needed until the first deprecation; NFR-088 contract gaps (instant digits, heartbeat detail) need packages/contracts | `apps/api/openapi.json (review gate)`<br>`packages/contracts/src/problems.ts (catalogue review)`<br>`apps/api/src/core/http/ (contract test)` | LEAD-B |
| AG-WP-B2 | WP-B2 Integration readiness (dormant): external identifiers, outbox, event contract | B | Integration Architect | Done (wave 4); API-014 is P2, design only (DORMANT_INTEGRATION_SCOPES) | `apps/api/src/modules/integration/`<br>`packages/contracts/src/events.ts (attendance.event.v1)` | LEAD-B |
| AG-WP-C1 | WP-C1 Scan ingestion: POST /scans, idempotency, raw scan ledger, rejections | C | Backend Engineer (attendance) | Partial (wave 14): every scan path appends its audit row last, after the idempotency record (F-3 fix, wave 14); NFR-003 500-scan burst still fails in the lab (p95 about 2.5 s; limit is one Node process and a pool of 20); NFR-004 commit-time p95 not measured (needs pg_stat_statements); NFR-005 load target needs staging | `apps/api/src/modules/attendance/ (scans.*, ingestion.*)` | LEAD-C |
| AG-WP-C2 | WP-C2 Attendance events and sessions (arrival, departure, pairing, multi-visit, present list) | C | Backend Engineer (attendance) | Partial (wave 1): NFR-015 is measured in the pilot from the scan log | `apps/api/src/modules/attendance/ (sessions.*, present.*)` | LEAD-C |
| AG-WP-C3 | WP-C3 Day close, long stays and unresolved-visits queue | C | Backend Engineer (attendance jobs) | Done (wave 1) | `apps/api/src/modules/attendance/ (day-close.*, jobs.ts)` | LEAD-C |
| AG-WP-C4 | WP-C4 Offline sync (server): batch ingestion, re-interpretation in occurred-at order, reconciliation | C | Backend Engineer (sync) | Partial (wave 1): NFR-029 heartbeat has no station-sent scan counter; reconciliation uses sequence gaps and queue depth | `apps/api/src/modules/attendance/ (sync.*, reconciliation.*)` | LEAD-C |
| AG-WP-C5 | WP-C5 Student register: minimum data, duplicates, status, assignments, enrollments, merge, consent reference | C | Backend Engineer (students) | Done (wave 13): wave 13 added the FR-034 student symbol (provisional set, OQ-021) and the FR-062 incomplete-records count; BKL number location (OQ-028) and consent-gate adoption (PRV-002) await BKL; the staff symbol picker was added in wave 15 (WP-D6) | `apps/api/src/modules/students/` | LEAD-C |
| AG-WP-C6 | WP-C6 Scan credentials: link, states, revoke/replace, several per student, opaque cards | C | Backend Engineer (credentials) | Done (wave 1) | `apps/api/src/modules/credentials/` | LEAD-C |
| AG-WP-C7 | WP-C7 Student import with dry run, row-level errors and reversible batches | C | Backend Engineer (import) | Done (wave 1) | `apps/api/src/modules/students/ (import.*)` | LEAD-C |
| AG-WP-C8 | WP-C8 Devices: enrolment, heartbeat, roster, readiness, silence and unsent alerts | C | Backend Engineer (devices) | Done (wave 2); TC-HW-013 / TC-E2E-001 on real hardware need the HIL bench and staging; FR-079 push lag up to 30 s after the 60 s read-time threshold (interpretation of TC-FR-010) | `apps/api/src/modules/devices/` | LEAD-C |
| AG-WP-C9 | WP-C9 Live presence: Today API, present list, activity feed, attention queue, SSE stream | C | Backend Engineer (live) | Partial (wave 14): Today feed lookup rewritten (F-1, wave 14: lab p95 1,685 to 52 ms); NFR-006 / UX-012 5 s p95 push latency met only in the lab run (TC-PERF-004 on the performance environment open); staff Today UI is WP-D4 | `apps/api/src/modules/live/`<br>`apps/api/src/modules/attendance/ (present.*)` | LEAD-C |
| AG-WP-C10 | WP-C10 Corrections: manual entries, convert repeat, void/replace/move, authority and approvals | C | Backend Engineer (corrections) | Done (wave 3): API complete; correction/history web screens are WP-D work | `apps/api/src/modules/corrections/` | LEAD-C |
| AG-WP-C11 | WP-C11 Reporting periods, changed-after-reporting and paper fallback back-entry | C | Backend Engineer (corrections) | Done (wave 3): API complete; paper back-entry and period screens are WP-D work | `apps/api/src/modules/corrections/ (periods.*, paper.*)` | LEAD-C |
| AG-WP-C12 | WP-C12 Audit viewer and tamper evidence (hash chain, daily digest) | C | Backend Engineer (audit) | Partial (wave 14): per-center audit hash chains with per-chain digest heads and RLS (migrations 0160/0161, switched on with the audit-chains enable CLI after a full rollout; wave 14); FR-103/SEC-029 off-system digest copy is a log line only (no object-store/email target configured); audit viewer UI is WP-D8 | `apps/api/src/modules/audit/` | LEAD-C |
| AG-WP-C13 | WP-C13 History, search and daily reports (Daily Register, Unresolved, Corrections Log, Rejected Scans) | C | Backend Engineer (reporting) | Done (wave 3): API complete; TC-BK-007/TC-E2E-008 need staging; FR-091 (P2) deferred | `apps/api/src/modules/reporting/ (reports.*, history.*)` | LEAD-C |
| AG-WP-C14 | WP-C14 Monthly student summary, attendance-summaries API and safe exports | C | Backend Engineer (reporting) | Done (wave 16): FR-108 export instants (incl. monthly generated_at and About sheet) are ISO 8601 with the center offset; TC-BK-007/TC-E2E-008 need staging | `apps/api/src/modules/reporting/ (monthly.*, exports.*)` | LEAD-C |
| AG-WP-C15 | WP-C15 Privacy operations: data-subject requests, anonymisation, retention jobs, consent gate | C | Backend Engineer (privacy) | Partial (wave 15): FR-113/SEC-037 anonymisation also clears the personal symbol (record and merged duplicates; migration 0170 extends the one-way guard) and the access export includes it (wave 15); DATA-019 / BR-ATT-034 attendance archive is report-only until CNF-27 / OQ-016 decide target and period; purging is off by default (retention_purge_enabled) | `apps/api/src/modules/privacy/` | LEAD-C |
| AG-WP-C16 | WP-C16 Ops module: health, readiness, metrics and fleet view | C | Backend Engineer (ops) | Done (wave 4); TC-PERF-009 10-hour soak is a staging activity (5xx-ratio instrumentation built and tested) | `apps/api/src/modules/ops/` | LEAD-C |
| AG-WP-F3 | WP-F3 Web foundation: router, shell, API client, i18n hook, UI kit and design tokens | D | Frontend Platform Engineer | Done (foundation wave) | `apps/web/src/main.tsx`<br>`apps/web/src/app/`<br>`apps/web/src/shared/`<br>`apps/web/src/staff/routes.tsx` | LEAD-D |
| AG-WP-D1 | WP-D1 Station capture and child feedback (kiosk PWA states S0-S12) | D | Frontend Engineer (station) | Partial (wave 13): FR-012 staff mode now needs the staff member's own sign-in (PIN dialog removed); offline staff mode / PIN fallback not built (BKL decision and a migration range needed); FR-034 symbol mode built with 20 provisional pictures (OQ-021 educator review); NFR-071, NFR-082, NFR-084, UX-007, UX-024 assisted scans and NFR-002 timing done; NFR-002 30 fps check on real hardware manual; stn.* Bangla drafts need native review (LOC-04); HIL and child-usability cases open; UX-016 staff panel keeps exactly one primary action (wave 15) | `apps/web/src/station/ (capture, feedback, screens)` | LEAD-D |
| AG-WP-D2 | WP-D2 Station durability and offline queue (IndexedDB outbox, roster cache, restart recovery) | D | Frontend Engineer (station offline) | Done (wave 2); power-loss and bench resilience cases (TC-RES-003..007) need the HIL bench | `apps/web/src/station/ (outbox, roster, sync)`<br>`apps/web/src/shared/storage/` | LEAD-D |
| AG-WP-D3 | WP-D3 Station readiness, scanner modes (keyboard wedge, Web Serial), test card, diagnostics | D | Frontend Engineer (station devices) | Done (wave 2); scanner programming and symbology cases need the HIL bench (WP-HI1) | `apps/web/src/station/ (readiness, web-serial, diagnostics)` | LEAD-D |
| AG-WP-D4 | WP-D4 Staff Today screen (status strip, Needs attention, In the center now, activity) | D | Frontend Engineer (staff) | Partial (wave 13): Today, Close the day, resolve panel, FR-040 pending-approval attention item, FR-100 unsent banner on every staff screen, TC-FR-005 activity link and the FR-062 incomplete-records count (wave 13) done; NFR-073 10 s median needs the DOC-038 usability task; 5 s p95 freshness not measured (TC-PERF-004 needs the performance environment) | `apps/web/src/staff/features/today/` | LEAD-D |
| AG-WP-D5 | WP-D5 Staff history and corrections UI (side panel, undo, approvals, close the day) | D | Frontend Engineer (staff) | Partial (wave 16): D-1 correction button label follows the server correction authority (BR-ATT-026/027, wave 16); history (with program filter), corrections panel, undo, approvals, close the day, review queue, periods and paper back-entry done; UX-024/TC-UX-007 done end to end (station PWA sends assisted since wave 13); NFR-074 30 s and UX-023 timings need usability task T3; TC-E2E-002/TC-BK-007 need staging; hist/cor/apr/cday/per/ppr/aud Bangla drafts need native review (LOC-04) | `apps/web/src/staff/features/history/`<br>`apps/web/src/staff/features/corrections/` | LEAD-D |
| AG-WP-D6 | WP-D6 Staff students, codes and import UI | D | Frontend Engineer (staff) | Done (wave 15): wave 15 added the FR-034 personal symbol picker in Add student / Edit details and the profile (provisional set, OQ-021; sym.* Bangla drafts LOC-04); UX-023 timings not measured, transfer/merge/program dialogs have no component tests, staff-admin Bangla drafts need native review (LOC-04) | `apps/web/src/staff/features/students/`<br>`apps/web/src/staff/features/imports/` | LEAD-D |
| AG-WP-D7 | WP-D7 Staff reports and exports UI | D | Frontend Engineer (staff) | Partial (wave 11): all six reports, print view, exports, export log, DOC-019 s.12 program filter and FR-090 changed-after-reporting list with student name/number and bounded export done; TC-E2E-008 and TC-COR-006 E2E need staging; rpt.* Bangla drafts need native review (LOC-04) | `apps/web/src/staff/features/reports/` | LEAD-D |
| AG-WP-D8 | WP-D8 Staff administration UI: center settings, users and roles, devices, audit, privacy | D | Frontend Engineer (staff admin) | Partial (wave 5): settings, centers, users/roles and break-glass done (FR-069..073, FR-075..077); device screens FR-078..083 done (wave 6, hardware-bench TC-HW-013/TC-STF-006 not run); audit viewer FR-104 (filters, MFA export, chain verification, digests) done (wave 7); privacy screen FR-113 (requests, consent check, retention panel) and the Operations screen done (wave 9); FR-074 left to the app shell; NFR-046 account review tab and the named allowed_student_symbols editor done (wave 15; hq_viewer MFA enforcement awaits BKL, usr.audit.* Bangla drafts LOC-04) | `apps/web/src/staff/features/settings/`<br>`apps/web/src/staff/features/users/`<br>`apps/web/src/staff/features/devices/`<br>`apps/web/src/staff/features/audit/`<br>`apps/web/src/staff/features/privacy/` | LEAD-D |
| AG-WP-D9 | WP-D9 Accessibility and responsive conformance (WCAG 2.2 AA, Bangla at 200%) | D | Frontend Accessibility Engineer | Partial (wave 16): axe WCAG A/AA, keyboard, reflow and Bangla shaping automated on 75 screen states plus 62 inner-panel states (A11Y-06 closed, staff-panels.a11y.ts), 0 violations; NVDA pass (TC-ACC-007) and manual DOC-042 checks need a person | `apps/web/src/shared/ui/ (a11y fixes, with WP-F3)` | LEAD-D |
| AG-WP-E1 | WP-E1 Data integrity, migrations governance, indexing and capacity review | E | Database Engineer | Partial (wave 5): DATA-011 and OPS-003 done (schema-compat check per migration, rollback reads newer schema); NFR-066 thresholds Blocked - BKL decision pending | `apps/api/migrations/ (review of new numbered files)`<br>`apps/api/src/core/db/ (with WP-F1)` | LEAD-E |
| AG-WP-E2 | WP-E2 Synthetic test data and large-scenario data sets | E | Test Data Engineer | Done (wave 5); H-1..H-6 volumes hypothetical until BKL confirms them; NFR-010 soak not run | `apps/api/src/core/testing/ (factories, with WP-F1)`<br>`e2e/fixtures/`<br>`apps/api/scripts/synthetic-data/` | LEAD-E |
| AG-WP-HI1 | WP-HI1 Scanner bench test, configuration sheets and approved-configuration record | F | Hardware Integration Engineer | Blocked (DEP-001, DEP-006) | `docs/hardware/`<br>`e2e/hardware/ (bench harness)` | LEAD-F |
| AG-WP-HI2 | WP-HI2 Station PC set-up, kiosk hardening, placement and replacement procedure | F | Field Integration Engineer | Partial (wave 8): procedures written (docs/station/); bench/HIL verification needs scanner model and PCs (DEP-001, DEP-006, OQ-023), drills need a pilot center (OQ-009), SEC-025 at-rest deviation needs BKL acceptance (XB-10) | `docs/ops/station-setup/`<br>`infra/kiosk/` | LEAD-F |
| AG-WP-HI3 | WP-HI3 Companion device agent (deferred, phase 3 trigger only) | F | Hardware Integration Engineer | Deferred (P3) | - | LEAD-F |
| AG-WP-G1 | WP-G1 Test strategy, RTM automation and core regression suite | G | QA Lead (automation) | Partial (wave 12): NFR-097 gate wired in ci.yml (rtm-evidence job, merge_group trigger, validated baseline) and passing locally (1534/1534 tests, 0 lost IDs); no green CI run yet; TEST-003 restart 10/19 and permission 3/4 core cases; TEST-004 HIL evidence manual | `e2e/ (structure, helpers)`<br>`project-memory/tools/ (RTM grep, with WP-K1)` | LEAD-G |
| AG-WP-G2 | WP-G2 End-to-end suites (Playwright): station and staff journeys | G | QA Engineer (E2E) | Partial (wave 16): TC-DEP-002 two-codes and D-1 staff-departure journeys added (wave 16); 19 journeys pass on CI Chromium with keyboard-wedge emulation (e2e/journeys); the HIL bench with a real scanner and a Windows power-cycle restart (TC-E2E-001/006/007), two leftover children plus the nightly close job (TC-E2E-004) and a month of history (TC-E2E-008) remain for staging | `e2e/station/`<br>`e2e/staff/` | LEAD-G |
| AG-WP-G3 | WP-G3 Performance and load testing | G | Performance Engineer | Partial (wave 14): F-1 fixed (Today p95 52 ms), F-2/R-1/R-2 fixed (503 database_unavailable/database_busy with Retry-After, read acquire budget), F-3 fixed (per-center audit chains; advisory-lock waits 0); the 500-simultaneous case still fails NFR-003 (p95 about 2.5 s), history 12 months p95 about 210-220 ms (target 200); NFR-004 needs pg_stat_statements on a separate cluster; NFR-063/TC-PERF-007/008 only 25 centers x 12 months; NFR-007 INP and PERF-10 slow network not measured; soak shortened to 15 min | `e2e/perf/` | LEAD-G |
| AG-WP-G4 | WP-G4 Resilience testing: offline, network, power loss, restart | G | QA Engineer (resilience) | Partial (wave 16): e2e/resilience suite done in lab (50 power-cut trials, 30 cut before confirmation, 0 confirmed-but-missing); hardware power-loss bench (TEST-006 HIL, TC-HW-016) pending; NFR-030 2-hour outage not run (OQ-004); API-002 503+Retry-After on DB loss verified end to end (wave 16) | `e2e/resilience/` | LEAD-G |
| AG-WP-G5 | WP-G5 Accessibility testing (automated and manual) | G | QA Engineer (accessibility) | Partial (wave 16): automated suite (17 specs incl. inner panels) wired into CI job a11y with the zero-violation gate (a11y-gate.mts, TC-ACC-001); no GitHub run yet; NVDA (TC-ACC-007) and manual DOC-042 checklist need a person | `e2e/a11y/` | LEAD-G |
| AG-WP-G6 | WP-G6 Child and staff usability study protocols and instrumentation | G | UX Researcher | Blocked (needs BKL centers, guardian permission) | `docs/qa/usability/` | LEAD-G |
| AG-WP-G7 | WP-G7 UAT scripts, pilot reconciliation tooling and parallel paper record | G | QA Lead (UAT) | Partial (wave 10): UAT scripts, paper register, reconciliation and peak-interval tools ready (tools/pilot); running UAT/pilot (TC-UAT-001, TC-PIL-001, NFR-072/TC-HW-006) needs BKL testers (OQ-043), the pilot month and the HIL bench | `docs/qa/uat/`<br>`apps/api/scripts/reconciliation/` | LEAD-G |
| AG-WP-G8 | WP-G8 Smoke/sanity checklists and supported-configuration matrix | G | QA Engineer (release) | Partial (wave 10): smoke SMK-01..10 automated, matrix automated rows pass (D-2 phone overflow fixed); NFR-087 needs the 9 pairwise hardware-bench runs and the device survey (OQ-023); SMK-11/12 manual | `e2e/smoke/`<br>`docs/qa/smoke/` | LEAD-G |
| AG-WP-H1 | WP-H1 Application security hardening and security test suite | H | Application Security Engineer | Partial (wave 6): suite done (222 tests); SEC-028 alert rules missing (ops, O-06); NFR-052 dependency findings D-01 zod / D-02 uuid need package updates; SEC-032/NFR-054 external pen test; TEST-013 no SAST/DAST tool; SEC-023 edge rate limiting is infrastructure | `e2e/security/`<br>`apps/api/src/core/http/ (headers/CSP, with WP-F1)` | LEAD-H |
| AG-WP-H2 | WP-H2 Authorization matrix test (role x endpoint x own/other center) | H | Security Test Engineer | Done (wave 6) | `apps/api/src/core/testing/authz-matrix/ (with WP-F1)`<br>`e2e/security/authz/` | LEAD-H |
| AG-WP-H3 | WP-H3 Privacy and child-protection compliance pack (DPIA support, notices, consent, hosting approval) | H | Privacy Engineer | Partial (wave 8): docs/privacy/ pack done (DPIA inventory covers every migration table); SEC-031/035/036/040/041/044, NFR-057/062 blocked on counsel/BKL decisions XB-01..XB-11 | `docs/privacy/` | LEAD-H |
| AG-WP-H4 | WP-H4 Backup, PITR and restore drills | H | Site Reliability Engineer (data) | Partial (wave 4): NFR-039 / OPS-009 off-site bucket and the real-host drill (TC-BK-011, TC-RES-014) wait on OQ-031 (hosting); off-site copy enforced in code | `infra/backup/`<br>`docs/ops/restore/` | LEAD-H |
| AG-WP-H5 | WP-H5 Incident response and security event alerting | H | Security Operations Engineer | Done (wave 4); tabletop rehearsal and the P1 restore drill are BKL operational activities | `docs/ops/incident/` | LEAD-H |
| AG-WP-I1 | WP-I1 CI/CD pipeline and release mechanics | I | DevOps Engineer | Partial (wave 16): a11y/journeys/resilience jobs, typed a11y gate and R-2 env-file test (ops job) added (wave 16), actionlint not run locally; docs/OpenAPI/reference and release-notes checks in CI and release.yml, merge_group trigger; OPS-002 hosted deploy step blocked on OQ-031 (no host chosen); rolling deploy/rollback rehearsed in CI | `.github/workflows/`<br>`infra/ci/` | LEAD-I |
| AG-WP-I2 | WP-I2 Containerisation, environments, hosting portability and infrastructure hardening | I | Infrastructure Engineer | Done (wave 16): R-2 .env.example lists every envSchema variable, checked in CI (env-files.test.mts); OPS-012 key/pepper rotation tooling (rotate-keys, migration 0130) added; the edge serves the web build from the release image instead of the API (deviation); region-agnostic IaC waits on OQ-031; secrets manager and two named key holders BKL-pending (OQ-034, SEC-022 partial) | `infra/Dockerfile`<br>`infra/compose/`<br>`infra/iac/` | LEAD-I |
| AG-WP-I3 | WP-I3 Monitoring, alerting and synthetic checks | I | Site Reliability Engineer | Done (wave 4) | `infra/monitoring/` | LEAD-I |
| AG-WP-I4 | WP-I4 Station update channel and fleet version control | I | DevOps Engineer (station releases) | Partial (wave 9): NFR-094 version gate (426 station_outdated, station_min_version) and NFR-092 prompt-mode updater with fleet versions board done; OPS-015 update window and crash-loop recovery done, pilot channel/soak is release process and rollback depends on the server image rollback | `apps/web/ (service-worker update flow, with WP-D2)`<br>`infra/release/` | LEAD-I |
| AG-WP-J1 | WP-J1 API documentation and integration guide alignment | J | Technical Writer (API) | Partial (wave 8): docs/api/ done with 10-rule gate; CI wiring is WP-I1; NFR-088 bench measurement and TC-INT-008 staging run are QA | `docs/api/` | LEAD-J |
| AG-WP-J2 | WP-J2 User manuals: station card, staff manual (bn/en), quick guide, fallback and opening/closing checks | J | Technical Writer (users) | Partial (wave 8): English done; Bangla manual and quick guide await native review (LOC-04); OPS-023 sign-off forms become evidence only when signed at centers | `docs/user/` | LEAD-J |
| AG-WP-J3 | WP-J3 Admin and operations manuals, deployment guide and runbooks | J | Technical Writer (operations) | Partial (wave 16): OPS-003 audit-chains enable only after release acceptance, rotate-keys env corrected (wave 16); docs/admin, docs/deployment, docs/runbooks done; OPS-018 tier/targets and helpdesk owner BKL-pending (OQ-035), named owners pending (OQ-049, OQ-034), drills not run; key and pepper rotation runbook + rotate-keys tooling added (wave 12) | `docs/admin/`<br>`docs/ops/` | LEAD-J |
| AG-WP-J4 | WP-J4 Release notes, change log and go-live readiness evidence | J | Release Manager / Technical Writer | Partial (wave 16): release notes v1.0.0-rc1 (OPS-003 enable timing updated in wave 16), CHANGELOG and DOC-048 go-live checklist with real evidence, enforced by docs/release/check-release-notes.mjs; BKL approval and go-live gates blocked (BLK-01..BLK-11, UAT BLK-09); package and station manifest version bump pending | `docs/release/` | LEAD-J |

## Document-to-agent matrix

Which work packages must read which documents (cells list WP IDs without the `WP-` prefix). Every agent also reads ARCHITECTURE_DECISIONS.md, INTEGRATION_CONTRACTS.md, ENGINEERING_HANDOFF.md. Documents with an empty row are reference-only (consult via the reference indexes).

| Document | Name | A Product and Requirements | B Architecture | C Backend | D Frontend | E Database | F Hardware and Integration | G Quality Assurance | H Security and Reliability | I DevOps | J Documentation |
|---|---|---|---|---|---|---|---|---|---|---|---|
| BRIEF | Client documents brief (BKL requirements and precedence rules) | K1, A1 |  |  |  |  |  |  |  |  |  |
| MEETING | BKL meeting pack (internal) | K1, A1 |  |  |  |  |  |  |  |  |  |
| DOC-000 | Document Register and Delivery Index | K1 |  |  |  |  |  |  |  |  |  |
| DOC-001 | Client-Facing Technical and Commercial Proposal | A1 |  |  |  |  |  |  |  |  |  |
| DOC-002 | Product Charter and Product Strategy | A1 |  |  |  |  |  |  |  |  |  |
| DOC-003 | Product Requirements Document (PRD) | A1 | F2 | C5 |  |  |  |  |  |  |  |
| DOC-004 | Software Requirements Specification (SRS) |  | F1, F2 | C1 |  |  |  |  |  |  |  |
| DOC-005 | Business Rules and Attendance State Specification |  | F2 | C1, C2, C3, C4, C6, C10, C11, C13 | D1, D2, D5 |  | HI1 |  |  |  |  |
| DOC-006 | App Workflow, User Flows and Service Blueprint |  |  | C3, C10 | D5 |  |  |  |  |  | J2 |
| DOC-007 | Product and UX Design Document (PDD) | A2 |  |  | F3, D1 |  |  |  |  |  |  |
| DOC-008 | Information Architecture and Navigation |  |  | C5, C9 | F3, D4, D6, D8 |  |  |  | H2 |  |  |
| DOC-009 | Wireframing Document (Wireframes) |  |  | C9, C13 | D1, D3, D4, D5, D6, D7, D8 |  |  | G2 |  |  |  |
| DOC-010 | UI Design System and Interaction Specification | A2 |  |  | F3, D1, D4, D5, D9 |  |  |  |  |  |  |
| DOC-011 | System Design Document (SDD) |  | F1, B1, B2 | C1, C2, C4, C8, C9 | D2 |  | HI3 |  |  |  |  |
| DOC-012 | Technical Requirements Document (TRD) |  | F1 |  |  | E1 |  |  |  | I1, I2 |  |
| DOC-013 | Database Design and Entity Relationship Document |  | F1, B2 | C1, C2, C5, C6, C12, C15 |  | E1 |  |  |  |  |  |
| DOC-014 | Data Dictionary and Data Governance |  | F1 | C5, C6, C7, C12, C14, C15 |  | E1 |  |  | H3 |  |  |
| DOC-015 | API Specification |  | F1, B1, B2 | C1, C2, C8, C9, C10, C13, C14 |  |  |  |  | H1, H2 |  | J1 |
| DOC-016 | Scanner and Hardware Integration Specification |  |  | C4, C6, C8 | D1, D2, D3, D8 |  | HI1, HI2, HI3 |  |  |  |  |
| DOC-017 | Security, Privacy and Child Protection Specification |  | F1 | C10, C12, C15 | D8 |  | HI2 |  | H1, H2, H3 | I2 |  |
| DOC-018 | Non-Functional Requirements Specification |  |  | C16 | D2 |  |  | G3, G4 |  | I3 |  |
| DOC-019 | Reporting and Dashboard Requirements |  |  | C3, C9, C11, C13, C14 | D4, D7 |  |  |  |  |  |  |
| DOC-020 | QA Strategy and Test Plan |  |  |  |  |  |  | G1, G2 |  |  |  |
| DOC-021 | Test Case Catalogue and Requirements Traceability Matrix | K1 | F2 |  |  |  |  | G1, G2, G3, G4, G5 |  |  |  |
| DOC-022 | Deployment and Infrastructure Plan |  |  | C16 |  |  | HI2 |  | H4 | I1, I2, I4 | J3 |
| DOC-023 | Backup and Disaster Recovery Plan |  |  |  |  |  |  |  | H4 | I2 |  |
| DOC-024 | DevOps, Monitoring, Maintenance and Operations Runbook |  |  | C8, C16 | D3 |  |  |  | H4, H5 | I1, I3, I4 | J3 |
| DOC-025 | Support Model, SLA and Responsibility Matrix |  |  |  |  |  |  |  | H5 | I3 | J3 |
| DOC-026 | Pilot, Rollout and Change-Management Plan |  |  | C11 |  |  | HI2 | G7 |  |  | J2 |
| DOC-027 | User Training and Operating Manuals | A2 |  | C10, C11 | D4, D5 |  | HI2 |  |  |  | J2 |
| DOC-028 | Project Implementation Plan | A1 |  |  |  |  |  | G7 |  |  |  |
| DOC-029 | Internal Cost Model and Bill of Quantities (BOQ) |  |  |  |  |  | HI1 |  |  |  |  |
| DOC-030 | Master Risk, Assumption, Dependency, Decision and Open-Question Register | K1, A1 |  |  |  |  |  |  |  |  |  |
| DOC-031 | Scope and Change-Control Plan | K1, A1 |  |  |  |  |  |  |  |  | J4 |
| DOC-032 | BKL Requirement Clarification and Client Decision Pack | K1, A1 |  |  |  |  |  |  |  |  |  |
| DOC-033 | Client Executive Presentation | A1 |  |  |  |  |  |  |  |  |  |
| DOC-034 | Software Quality Assurance (SQA) Plan |  |  |  |  |  |  | G1 |  |  |  |
| DOC-035 | Test Environment and Test Data Management Plan |  |  |  |  | E2 |  | G8 |  |  |  |
| DOC-036 | Smoke and Sanity Test Checklist |  |  |  |  |  |  | G1, G8 |  |  |  |
| DOC-037 | Regression Testing Plan |  |  |  |  |  |  | G1, G8 |  | I1, I4 |  |
| DOC-038 | User Acceptance Testing (UAT) Plan and Scripts |  |  |  |  |  |  | G2, G6, G7 |  |  |  |
| DOC-039 | Performance and Load Testing Plan |  |  |  |  | E1, E2 |  | G3 |  |  |  |
| DOC-040 | Security Testing Plan |  |  |  |  |  |  |  | H1, H2 |  |  |
| DOC-041 | Child Usability Testing Plan and Findings Template |  |  |  |  |  |  | G6 |  |  |  |
| DOC-042 | Accessibility Testing Plan |  |  |  | F3, D9 |  |  | G5, G6 |  |  |  |
| DOC-043 | Scanner Hardware Bench-Test Protocol |  |  |  | D3 |  | HI1 |  |  |  |  |
| DOC-044 | Offline, Network, Power-Loss and Restart Resilience Test Plan |  |  | C4 | D2 |  |  | G4 |  |  |  |
| DOC-045 | Backup Restoration and Disaster-Recovery Drill Runbook |  |  | C12 |  |  |  |  | H4 |  | J3 |
| DOC-046 | Student Data Import, Migration and Reconciliation Plan |  |  | C5, C7 | D6 | E2 |  |  |  |  |  |
| DOC-047 | Defect Management and Severity Policy |  |  |  |  |  |  | G7 | H5 |  | J4 |
| DOC-048 | Release and Go-Live Readiness Checklist |  |  |  |  |  |  | G8 |  |  | J4 |
| DOC-049 | Test Execution, Test Summary and QA Sign-Off Templates |  |  |  |  |  |  | G7 |  |  | J4 |
| DOC-050 | Privacy Impact Assessment and Child Data Protection Impact Assessment |  |  | C15 |  |  |  |  | H1, H3 |  |  |
| DOC-051 | API Consumer and Future IMS Integration Guide |  | B1, B2 |  |  |  |  |  |  |  | J1 |
| DOC-052 | Bangla Localization and UX Content Specification | A2 |  | C7, C14 | F3, D1, D6, D7, D9 |  |  |  |  |  | J2 |
| DOC-053 | UX Research Synthesis and Usability Findings Report |  |  |  |  |  |  | G6 |  |  |  |
| DOC-054 | Incident Response and Security Incident Playbook |  |  |  |  |  |  |  | H3, H5 |  | J3 |
| QA-001 | Cross-Document Consistency Audit Report | K1 | F2 |  |  |  |  |  |  |  |  |
| QA-002 | Project Readiness and Professional Review Report | K1, A1 |  |  |  |  |  |  |  |  |  |
| REG-001 | Research Coverage Matrix | K1 |  |  |  |  |  |  |  |  |  |
| REG-002 | Master Requirements Traceability Matrix | K1 |  |  |  |  |  |  |  |  |  |
| T01 | Research Track 1: BKL, Kumon and Center Operations Research | A1 |  |  |  |  |  |  |  |  |  |
| T02 | Research Track 2: Stakeholder User and Child Behaviour |  |  |  |  |  |  | G6 |  |  |  |
| T03 | Research Track 3: Child Centric UX Accessibility and Safeguarding |  |  |  |  |  |  | G6 |  |  |  |
| T04 | Research Track 4: Competitors and Existing Solutions | A1 |  |  |  |  |  |  |  |  |  |
| T05 | Research Track 5: Bangladesh Hardware, Scanner and Peripheral Research |  |  |  |  |  | HI1 |  |  |  |  |
| T06 | Research Track 6: Bangladesh Infrastructure, Hosting, Database and Compliance Research |  |  |  |  |  |  |  |  | I2 |  |
| T07 | Research Track 7: Requirement Gap and Assumption Analysis | A1 |  |  |  |  |  |  |  |  |  |
| T08 | Research Track 8: Student Information and Enrollment Lifecycle |  |  | C5 |  |  |  |  |  |  |  |
| T09 | Research Track 9: Attendance Workflow and Business Rules |  | F2 |  |  |  |  |  |  |  |  |
| T10 | Research Track 10: Exception Edge Case and Failure Mode |  | F2 |  |  |  |  | G4 |  |  |  |
| T11 | Research Track 11: Product Scope Feature Discovery and Prioritization | A1 |  |  |  |  |  |  |  |  |  |
| T12 | Research Track 12: Reporting Dashboard and Operational Analytics |  |  | C13 |  |  |  |  |  |  |  |
| T13 | Research Track 13: Student Facing UX and Interaction Design |  |  |  | D1 |  |  |  |  |  |  |
| T14 | Research Track 14: Staff and Administrative UX |  |  |  | D4 |  |  |  |  |  |  |
| T15 | Research Track 15: Scanner and Device Integration |  |  |  |  |  | HI1 |  |  |  |  |
| T16 | Research Track 16: System Architecture and Deployment |  | F1 |  |  |  |  |  |  |  |  |
| T17 | Research Track 17: Database Data Architecture and Attendance Integrity |  |  |  |  | E1 |  |  |  |  |  |
| T18 | Research Track 18: API and Future IMS Integration |  | B2 |  |  |  |  |  |  |  |  |
| T19 | Research Track 19: Security Privacy and Threat Model |  |  |  |  |  |  |  | H1 |  |  |
| T20 | Research Track 20: NFR and Reliability |  |  |  |  |  |  | G3 |  |  |  |
| T21 | Research Track 21: QA Testing and Product Validation |  |  |  |  |  |  | G1 |  |  |  |
| T22 | Research Track 22: DevOps Monitoring Backup and Support |  |  |  |  |  |  |  |  | I3 |  |
| T23 | Research Track 23: Pilot Rollout and Change Management |  |  |  |  |  |  | G7 |  |  |  |
| T24 | Research Track 24: Commercial Feasibility Cost and Proposal Strategy | A1 |  |  |  |  |  |  |  |  |  |
| T25 | Research Track 25: Audit Conflicts and Gap Research | K1 |  |  |  |  |  |  |  |  |  |

Documents not on any reading list (0): .
