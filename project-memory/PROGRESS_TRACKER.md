# Progress Tracker

Initial status as of 2026-12-03. Work-package status is kept in `project-memory/tools/work_packages.py` (field `status`) and the table below is regenerated from it with `python3 project-memory/tools/build_all.py`; edit the decision log, gate table and blockers by hand.

Status values: Planned / In progress / Done / Blocked (reason) / Deferred. "Done" means the WP handoff reported its acceptance criteria met with the exact test commands and pass counts; acceptance evidence for requirements stays 'pending' until QA records it (REQUIREMENTS_TRACEABILITY.md).

## Overall

| Measure | Value | Source |
|---|---|---|
| Requirements registered | 454 (437 in scope, 5 deferred, 12 business-level) | MASTER_REQUIREMENTS.md |
| Requirements with a primary work package | 454 | REQUIREMENT_COVERAGE_MATRIX.md |
| Requirements with recorded acceptance evidence | 0 | REQUIREMENTS_TRACEABILITY.md |
| Test cases in catalogue / documented 'Not run' | 355 / 355 | REG-002, DOC-021 |
| Drive files registered | 224 (GDRIVE-DOC-001..224) | DRIVE_DOCUMENT_REGISTER.md |
| BKL decisions recorded | 0 (B1-B10 open; OQ-001..OQ-055 open) | MISSING_INFORMATION_REGISTER.md |

## Work packages

<!-- BEGIN GENERATED:wp-status -->
Columns: primary requirements; of those, how many are referenced by an automated test file (grep, unverified); how many have accepted evidence.

| WP | Group | Title | Wave | Status | Primary reqs | Auto refs (grep) | Accepted | Depends on |
|---|---|---|---|---|---|---|---|---|
| WP-K1 | A | Knowledge base and requirements registers | 0 (foundation) | Done (this delivery) | 0 | 0 | 0 | - |
| WP-A1 | A | Product acceptance, BKL decision log and change control | 1 | Partial (wave 8): docs/product/ done; BIZ-001..012 acceptance needs UAT (OQ-043), pilot (OQ-009), thresholds (OQ-044) and load tests (WP-G3); no open question answered yet | 12 | 8 | 0 | WP-K1 |
| WP-A2 | A | Bangla/English content catalogue and formats | 1 | Partial (wave 10): glossary, style guide, i18n audit (0 blocking) and TC-UX-003/004/009 conformance tests done; most Bangla strings are drafts awaiting native review (LOC-04); export ISO 8601 test belongs to reporting | 9 | 9 | 0 | WP-F3 |
| WP-F1 | B | API core, database foundation, access and centers | 0 (foundation) | Partial (wave 13): foundation done; wave 13 added DATA-013/SEC-020 RLS, view and definer-function guards, NFR-065 center_id, DATA-002 immutable UUIDv7 keys, DATA-020 version/updated_at, NFR-025 synchronous commit, FR-076 breached-password list, FR-106 per-center staff default language and the NFR-046 account audit; NFR-046 MFA for hq_viewer not enforced (requirement Proposed, awaits BKL); schema guard fails until migration 0160 (W9) classifies its two audit chain tables | 41 | 37 | 0 | - |
| WP-F2 | B | Domain rules engine (packages/domain) | 0 (foundation) | Done (foundation wave) | 24 | 24 | 0 | - |
| WP-B1 | B | API contract governance (OpenAPI, versioning, resource inventory) | 1 | Partial (wave 8): docs gate not yet in CI (WP-I1); API-009 Deprecation/Sunset headers not needed until the first deprecation; NFR-088 contract gaps (instant digits, heartbeat detail) need packages/contracts | 5 | 3 | 0 | WP-F1 |
| WP-B2 | B | Integration readiness (dormant): external identifiers, outbox, event contract | 1 | Done (wave 4); API-014 is P2, design only (DORMANT_INTEGRATION_SCOPES) | 9 | 9 | 0 | WP-F1, WP-C2 |
| WP-C1 | C | Scan ingestion: POST /scans, idempotency, raw scan ledger, rejections | 1 | Partial (wave 14): every scan path appends its audit row last, after the idempotency record (F-3 fix, wave 14); NFR-003 500-scan burst still fails in the lab (p95 about 2.5 s; limit is one Node process and a pool of 20); NFR-004 commit-time p95 not measured (needs pg_stat_statements); NFR-005 load target needs staging | 20 | 20 | 0 | WP-F1, WP-F2 |
| WP-C2 | C | Attendance events and sessions (arrival, departure, pairing, multi-visit, present list) | 1 | Partial (wave 1): NFR-015 is measured in the pilot from the scan log | 9 | 9 | 0 | WP-C1, WP-F2 |
| WP-C3 | C | Day close, long stays and unresolved-visits queue | 2 | Done (wave 1) | 4 | 4 | 0 | WP-C2, WP-F1 |
| WP-C4 | C | Offline sync (server): batch ingestion, re-interpretation in occurred-at order, reconciliation | 2 | Partial (wave 1): NFR-029 heartbeat has no station-sent scan counter; reconciliation uses sequence gaps and queue depth | 4 | 4 | 0 | WP-C1, WP-C2 |
| WP-C5 | C | Student register: minimum data, duplicates, status, assignments, enrollments, merge, consent reference | 1 | Done (wave 13): wave 13 added the FR-034 student symbol (provisional set, OQ-021) and the FR-062 incomplete-records count; BKL number location (OQ-028) and consent-gate adoption (PRV-002) await BKL; the staff symbol picker was added in wave 15 (WP-D6) | 10 | 10 | 0 | WP-F1 |
| WP-C6 | C | Scan credentials: link, states, revoke/replace, several per student, opaque cards | 1 | Done (wave 1) | 7 | 7 | 0 | WP-C5 |
| WP-C7 | C | Student import with dry run, row-level errors and reversible batches | 2 | Done (wave 1) | 5 | 5 | 0 | WP-C5, WP-C6 |
| WP-C8 | C | Devices: enrolment, heartbeat, roster, readiness, silence and unsent alerts | 1 | Done (wave 2); TC-HW-013 / TC-E2E-001 on real hardware need the HIL bench and staging; FR-079 push lag up to 30 s after the 60 s read-time threshold (interpretation of TC-FR-010) | 14 | 14 | 0 | WP-F1, WP-C6 |
| WP-C9 | C | Live presence: Today API, present list, activity feed, attention queue, SSE stream | 2 | Partial (wave 14): Today feed lookup rewritten (F-1, wave 14: lab p95 1,685 to 52 ms); NFR-006 / UX-012 5 s p95 push latency met only in the lab run (TC-PERF-004 on the performance environment open); staff Today UI is WP-D4 | 9 | 9 | 0 | WP-C2, WP-C8 |
| WP-C10 | C | Corrections: manual entries, convert repeat, void/replace/move, authority and approvals | 2 | Done (wave 3): API complete; correction/history web screens are WP-D work | 18 | 18 | 0 | WP-C2, WP-F1 |
| WP-C11 | C | Reporting periods, changed-after-reporting and paper fallback back-entry | 3 | Done (wave 3): API complete; paper back-entry and period screens are WP-D work | 5 | 5 | 0 | WP-C10 |
| WP-C12 | C | Audit viewer and tamper evidence (hash chain, daily digest) | 2 | Partial (wave 14): per-center audit hash chains with per-chain digest heads and RLS (migrations 0160/0161, switched on with the audit-chains enable CLI after a full rollout; wave 14); FR-103/SEC-029 off-system digest copy is a log line only (no object-store/email target configured); audit viewer UI is WP-D8 | 7 | 7 | 0 | WP-F1 |
| WP-C13 | C | History, search and daily reports (Daily Register, Unresolved, Corrections Log, Rejected Scans) | 3 | Done (wave 3): API complete; TC-BK-007/TC-E2E-008 need staging; FR-091 (P2) deferred | 11 | 11 | 0 | WP-C2, WP-C10 |
| WP-C14 | C | Monthly student summary, attendance-summaries API and safe exports | 3 | Done (wave 16): FR-108 export instants (incl. monthly generated_at and About sheet) are ISO 8601 with the center offset; TC-BK-007/TC-E2E-008 need staging | 9 | 9 | 0 | WP-C13 |
| WP-C15 | C | Privacy operations: data-subject requests, anonymisation, retention jobs, consent gate | 3 | Partial (wave 15): FR-113/SEC-037 anonymisation also clears the personal symbol (record and merged duplicates; migration 0170 extends the one-way guard) and the access export includes it (wave 15); DATA-019 / BR-ATT-034 attendance archive is report-only until CNF-27 / OQ-016 decide target and period; purging is off by default (retention_purge_enabled) | 8 | 8 | 0 | WP-C5, WP-C12 |
| WP-C16 | C | Ops module: health, readiness, metrics and fleet view | 3 | Done (wave 4); TC-PERF-009 10-hour soak is a staging activity (5xx-ratio instrumentation built and tested) | 3 | 3 | 0 | WP-C8 |
| WP-F3 | D | Web foundation: router, shell, API client, i18n hook, UI kit and design tokens | 0 (foundation) | Done (foundation wave) | 12 | 5 | 0 | - |
| WP-D1 | D | Station capture and child feedback (kiosk PWA states S0-S12) | 1 | Partial (wave 13): FR-012 staff mode now needs the staff member's own sign-in (PIN dialog removed); offline staff mode / PIN fallback not built (BKL decision and a migration range needed); FR-034 symbol mode built with 20 provisional pictures (OQ-021 educator review); NFR-071, NFR-082, NFR-084, UX-007, UX-024 assisted scans and NFR-002 timing done; NFR-002 30 fps check on real hardware manual; stn.* Bangla drafts need native review (LOC-04); HIL and child-usability cases open; UX-016 staff panel keeps exactly one primary action (wave 15) | 31 | 29 | 0 | WP-F3, WP-A2 |
| WP-D2 | D | Station durability and offline queue (IndexedDB outbox, roster cache, restart recovery) | 1 | Done (wave 2); power-loss and bench resilience cases (TC-RES-003..007) need the HIL bench | 19 | 19 | 0 | WP-D1, WP-C1, WP-C8 |
| WP-D3 | D | Station readiness, scanner modes (keyboard wedge, Web Serial), test card, diagnostics | 2 | Done (wave 2); scanner programming and symbology cases need the HIL bench (WP-HI1) | 7 | 6 | 0 | WP-D1, WP-C8 |
| WP-D4 | D | Staff Today screen (status strip, Needs attention, In the center now, activity) | 2 | Partial (wave 13): Today, Close the day, resolve panel, FR-040 pending-approval attention item, FR-100 unsent banner on every staff screen, TC-FR-005 activity link and the FR-062 incomplete-records count (wave 13) done; NFR-073 10 s median needs the DOC-038 usability task; 5 s p95 freshness not measured (TC-PERF-004 needs the performance environment) | 5 | 5 | 0 | WP-F3, WP-C9 |
| WP-D5 | D | Staff history and corrections UI (side panel, undo, approvals, close the day) | 2 | Partial (wave 16): D-1 correction button label follows the server correction authority (BR-ATT-026/027, wave 16); history (with program filter), corrections panel, undo, approvals, close the day, review queue, periods and paper back-entry done; UX-024/TC-UX-007 done end to end (station PWA sends assisted since wave 13); NFR-074 30 s and UX-023 timings need usability task T3; TC-E2E-002/TC-BK-007 need staging; hist/cor/apr/cday/per/ppr/aud Bangla drafts need native review (LOC-04) | 6 | 6 | 0 | WP-F3, WP-C10, WP-C13 |
| WP-D6 | D | Staff students, codes and import UI | 2 | Done (wave 15): wave 15 added the FR-034 personal symbol picker in Add student / Edit details and the profile (provisional set, OQ-021; sym.* Bangla drafts LOC-04); UX-023 timings not measured, transfer/merge/program dialogs have no component tests, staff-admin Bangla drafts need native review (LOC-04) | 0 | 0 | 0 | WP-F3, WP-C5, WP-C6, WP-C7 |
| WP-D7 | D | Staff reports and exports UI | 3 | Partial (wave 11): all six reports, print view, exports, export log, DOC-019 s.12 program filter and FR-090 changed-after-reporting list with student name/number and bounded export done; TC-E2E-008 and TC-COR-006 E2E need staging; rpt.* Bangla drafts need native review (LOC-04) | 0 | 0 | 0 | WP-F3, WP-C13, WP-C14 |
| WP-D8 | D | Staff administration UI: center settings, users and roles, devices, audit, privacy | 2 | Partial (wave 5): settings, centers, users/roles and break-glass done (FR-069..073, FR-075..077); device screens FR-078..083 done (wave 6, hardware-bench TC-HW-013/TC-STF-006 not run); audit viewer FR-104 (filters, MFA export, chain verification, digests) done (wave 7); privacy screen FR-113 (requests, consent check, retention panel) and the Operations screen done (wave 9); FR-074 left to the app shell; NFR-046 account review tab and the named allowed_student_symbols editor done (wave 15; hq_viewer MFA enforcement awaits BKL, usr.audit.* Bangla drafts LOC-04) | 0 | 0 | 0 | WP-F3, WP-F1, WP-C8, WP-C12, WP-C15 |
| WP-D9 | D | Accessibility and responsive conformance (WCAG 2.2 AA, Bangla at 200%) | 3 | Partial (wave 16): axe WCAG A/AA, keyboard, reflow and Bangla shaping automated on 75 screen states plus 62 inner-panel states (A11Y-06 closed, staff-panels.a11y.ts), 0 violations; NVDA pass (TC-ACC-007) and manual DOC-042 checks need a person | 2 | 1 | 0 | WP-F3 |
| WP-E1 | E | Data integrity, migrations governance, indexing and capacity review | 2 | Partial (wave 5): DATA-011 and OPS-003 done (schema-compat check per migration, rollback reads newer schema); NFR-066 thresholds Blocked - BKL decision pending | 3 | 2 | 0 | WP-F1 |
| WP-E2 | E | Synthetic test data and large-scenario data sets | 1 | Done (wave 5); H-1..H-6 volumes hypothetical until BKL confirms them; NFR-010 soak not run | 3 | 1 | 0 | WP-F1 |
| WP-HI1 | F | Scanner bench test, configuration sheets and approved-configuration record | 2 | Blocked (DEP-001, DEP-006) | 8 | 2 | 0 | WP-D1, WP-D3 |
| WP-HI2 | F | Station PC set-up, kiosk hardening, placement and replacement procedure | 2 | Partial (wave 8): procedures written (docs/station/); bench/HIL verification needs scanner model and PCs (DEP-001, DEP-006, OQ-023), drills need a pilot center (OQ-009), SEC-025 at-rest deviation needs BKL acceptance (XB-10) | 18 | 4 | 0 | WP-D1, WP-D2 |
| WP-HI3 | F | Companion device agent (deferred, phase 3 trigger only) | Deferred | Deferred (P3) | 1 | 0 | 0 | WP-HI1 |
| WP-G1 | G | Test strategy, RTM automation and core regression suite | 1 | Partial (wave 12): NFR-097 gate wired in ci.yml (rtm-evidence job, merge_group trigger, validated baseline) and passing locally (1534/1534 tests, 0 lost IDs); no green CI run yet; TEST-003 restart 10/19 and permission 3/4 core cases; TEST-004 HIL evidence manual | 5 | 3 | 0 | WP-K1, WP-F1 |
| WP-G2 | G | End-to-end suites (Playwright): station and staff journeys | 3 | Partial (wave 16): TC-DEP-002 two-codes and D-1 staff-departure journeys added (wave 16); 19 journeys pass on CI Chromium with keyboard-wedge emulation (e2e/journeys); the HIL bench with a real scanner and a Windows power-cycle restart (TC-E2E-001/006/007), two leftover children plus the nightly close job (TC-E2E-004) and a month of history (TC-E2E-008) remain for staging | 0 | 0 | 0 | WP-D1, WP-D2, WP-D4, WP-D5 |
| WP-G3 | G | Performance and load testing | 3 | Partial (wave 14): F-1 fixed (Today p95 52 ms), F-2/R-1/R-2 fixed (503 database_unavailable/database_busy with Retry-After, read acquire budget), F-3 fixed (per-center audit chains; advisory-lock waits 0); the 500-simultaneous case still fails NFR-003 (p95 about 2.5 s), history 12 months p95 about 210-220 ms (target 200); NFR-004 needs pg_stat_statements on a separate cluster; NFR-063/TC-PERF-007/008 only 25 centers x 12 months; NFR-007 INP and PERF-10 slow network not measured; soak shortened to 15 min | 3 | 3 | 0 | WP-E2, WP-C1, WP-C9 |
| WP-G4 | G | Resilience testing: offline, network, power loss, restart | 3 | Partial (wave 16): e2e/resilience suite done in lab (50 power-cut trials, 30 cut before confirmation, 0 confirmed-but-missing); hardware power-loss bench (TEST-006 HIL, TC-HW-016) pending; NFR-030 2-hour outage not run (OQ-004); API-002 503+Retry-After on DB loss verified end to end (wave 16) | 1 | 1 | 0 | WP-D2, WP-C4 |
| WP-G5 | G | Accessibility testing (automated and manual) | 3 | Partial (wave 16): automated suite (17 specs incl. inner panels) wired into CI job a11y with the zero-violation gate (a11y-gate.mts, TC-ACC-001); no GitHub run yet; NVDA (TC-ACC-007) and manual DOC-042 checklist need a person | 1 | 0 | 0 | WP-D9 |
| WP-G6 | G | Child and staff usability study protocols and instrumentation | 4 | Blocked (needs BKL centers, guardian permission) | 5 | 0 | 0 | WP-D1, WP-D4 |
| WP-G7 | G | UAT scripts, pilot reconciliation tooling and parallel paper record | 4 | Partial (wave 10): UAT scripts, paper register, reconciliation and peak-interval tools ready (tools/pilot); running UAT/pilot (TC-UAT-001, TC-PIL-001, NFR-072/TC-HW-006) needs BKL testers (OQ-043), the pilot month and the HIL bench | 4 | 0 | 0 | WP-C13, WP-C14 |
| WP-G8 | G | Smoke/sanity checklists and supported-configuration matrix | 4 | Partial (wave 10): smoke SMK-01..10 automated, matrix automated rows pass (D-2 phone overflow fixed); NFR-087 needs the 9 pairwise hardware-bench runs and the device survey (OQ-023); SMK-11/12 manual | 1 | 1 | 0 | WP-I1, WP-HI2 |
| WP-H1 | H | Application security hardening and security test suite | 3 | Partial (wave 6): suite done (222 tests); SEC-028 alert rules missing (ops, O-06); NFR-052 dependency findings D-01 zod / D-02 uuid need package updates; SEC-032/NFR-054 external pen test; TEST-013 no SAST/DAST tool; SEC-023 edge rate limiting is infrastructure | 17 | 10 | 0 | WP-F1 |
| WP-H2 | H | Authorization matrix test (role x endpoint x own/other center) | 2 | Done (wave 6) | 1 | 1 | 0 | WP-F1, WP-C8 |
| WP-H3 | H | Privacy and child-protection compliance pack (DPIA support, notices, consent, hosting approval) | 3 | Partial (wave 8): docs/privacy/ pack done (DPIA inventory covers every migration table); SEC-031/035/036/040/041/044, NFR-057/062 blocked on counsel/BKL decisions XB-01..XB-11 | 9 | 1 | 0 | WP-C15 |
| WP-H4 | H | Backup, PITR and restore drills | 3 | Partial (wave 4): NFR-039 / OPS-009 off-site bucket and the real-host drill (TC-BK-011, TC-RES-014) wait on OQ-031 (hosting); off-site copy enforced in code | 16 | 2 | 0 | WP-I2 |
| WP-H5 | H | Incident response and security event alerting | 4 | Done (wave 4); tabletop rehearsal and the P1 restore drill are BKL operational activities | 1 | 0 | 0 | WP-I3 |
| WP-I1 | I | CI/CD pipeline and release mechanics | 1 | Partial (wave 16): a11y/journeys/resilience jobs, typed a11y gate and R-2 env-file test (ops job) added (wave 16), actionlint not run locally; docs/OpenAPI/reference and release-notes checks in CI and release.yml, merge_group trigger; OPS-002 hosted deploy step blocked on OQ-031 (no host chosen); rolling deploy/rollback rehearsed in CI | 5 | 1 | 0 | WP-F1, WP-F3 |
| WP-I2 | I | Containerisation, environments, hosting portability and infrastructure hardening | 2 | Done (wave 16): R-2 .env.example lists every envSchema variable, checked in CI (env-files.test.mts); OPS-012 key/pepper rotation tooling (rotate-keys, migration 0130) added; the edge serves the web build from the release image instead of the API (deviation); region-agnostic IaC waits on OQ-031; secrets manager and two named key holders BKL-pending (OQ-034, SEC-022 partial) | 9 | 2 | 0 | WP-I1 |
| WP-I3 | I | Monitoring, alerting and synthetic checks | 3 | Done (wave 4) | 8 | 2 | 0 | WP-C16, WP-I2 |
| WP-I4 | I | Station update channel and fleet version control | 3 | Partial (wave 9): NFR-094 version gate (426 station_outdated, station_min_version) and NFR-092 prompt-mode updater with fleet versions board done; OPS-015 update window and crash-loop recovery done, pilot channel/soak is release process and rollback depends on the server image rollback | 3 | 3 | 0 | WP-D2, WP-I1 |
| WP-J1 | J | API documentation and integration guide alignment | 3 | Partial (wave 8): docs/api/ done with 10-rule gate; CI wiring is WP-I1; NFR-088 bench measurement and TC-INT-008 staging run are QA | 0 | 0 | 0 | WP-B1 |
| WP-J2 | J | User manuals: station card, staff manual (bn/en), quick guide, fallback and opening/closing checks | 4 | Partial (wave 8): English done; Bangla manual and quick guide await native review (LOC-04); OPS-023 sign-off forms become evidence only when signed at centers | 3 | 0 | 0 | WP-D4, WP-D5 |
| WP-J3 | J | Admin and operations manuals, deployment guide and runbooks | 4 | Partial (wave 16): OPS-003 audit-chains enable only after release acceptance, rotate-keys env corrected (wave 16); docs/admin, docs/deployment, docs/runbooks done; OPS-018 tier/targets and helpdesk owner BKL-pending (OQ-035), named owners pending (OQ-049, OQ-034), drills not run; key and pepper rotation runbook + rotate-keys tooling added (wave 12) | 4 | 0 | 0 | WP-I2, WP-H4 |
| WP-J4 | J | Release notes, change log and go-live readiness evidence | 4 | Partial (wave 16): release notes v1.0.0-rc1 (OPS-003 enable timing updated in wave 16), CHANGELOG and DOC-048 go-live checklist with real evidence, enforced by docs/release/check-release-notes.mjs; BKL approval and go-live gates blocked (BLK-01..BLK-11, UAT BLK-09); package and station manifest version bump pending | 0 | 0 | 0 | WP-G8, WP-G7 |
<!-- END GENERATED:wp-status -->

## Gates

| Gate | Status | Evidence | Notes |
|---|---|---|---|
| Phase 0 discovery (worksheets, site survey, rule decisions) | Not started | - | BKL meeting 3 Dec 2026; no minutes in sources |
| G1 Internal QA | Not started | - | Requires every requirement to have a passing test with evidence (DOC-034 O1) |
| G2 Hardware validated | Blocked | - | BLK-02, BLK-03 |
| G3 Child usability | Blocked | - | BLK-08 |
| G4 Security ready | Not started | - | Penetration test is external (Quote required) |
| G5 Pilot ready | Not started | - | UAT signers unknown (OQ-043) |
| G6 Production ready | Blocked | - | BLK-01, BLK-05 |

## Decision log

Record every BKL / counsel / Nimikh-management answer here first, then propagate (MISSING_INFORMATION_REGISTER.md, configuration defaults, tests).

| Date | Decision / answer | Closes | Given by | Evidence | Propagated to |
|---|---|---|---|---|---|
| 2026-12-03 | No client decisions recorded yet. Engineering proceeds with configurable defaults (IMP-019) | - | - | QA-002 s.2, s.8 | - |

## Open blockers

See ASSUMPTIONS_AND_BLOCKERS.md s.1 (BLK-01..BLK-11). Highest impact: hosting region (BLK-01), real worksheets and scanner bench (BLK-02, BLK-03), counsel review (BLK-05).
