<!-- GENERATED FILE: do not edit by hand. Regenerate with `python3 project-memory/tools/build_all.py` (generator: tools/gen_work_assignments.py (data: tools/work_packages.py)). -->

# Work Assignments

Work packages (WPs) for the BKL Student Attendance System build, grouped A-J. Every one of the 454 REG-002 requirements has exactly one **primary** WP (owner of implementation and evidence); *supporting* WPs contribute (UI for an API feature, tests, docs). Requirement scope (In scope / Deferred) is in MASTER_REQUIREMENTS.md. Edit assignments only in `project-memory/tools/work_packages.py`, then run `python3 project-memory/tools/build_all.py`.

Rules for every WP (from INTEGRATION_CONTRACTS.md and ARCHITECTURE_DECISIONS.md):

1. Stay inside the owned files/modules; add new numbered migrations only; never edit applied migrations or package manifests.
2. Name tests with TC and requirement IDs (e.g. `it('TC-ARR-001 FR-018 ...')`) so traceability finds them.
3. 'Proposed - awaiting BKL approval' values are configuration with the documented default, never constants (IMP-019).
4. Do not invent requirements, Bangla strings, BKL answers or test results; record gaps in MISSING_INFORMATION_REGISTER.md via the handoff.
5. Handoff lists requirement IDs implemented, files, exact test commands with pass/fail counts, deviations and blockers.

## Summary

| WP | Group | Title | Owner role | Wave | Status | Primary reqs | TCs | Depends on |
|---|---|---|---|---|---|---|---|---|
| WP-K1 | A | Knowledge base and requirements registers | Requirements Engineer / Documentation | 0 (foundation) | Done (this delivery) | 0 | 0 | - |
| WP-A1 | A | Product acceptance, BKL decision log and change control | Product Manager | 1 | Partial (wave 8): docs/product/ done; BIZ-001..012 acceptance needs UAT (OQ-043), pilot (OQ-009), thresholds (OQ-044) and load tests (WP-G3); no open question answered yet | 12 | 16 | WP-K1 |
| WP-A2 | A | Bangla/English content catalogue and formats | UX Writer / Localisation Engineer | 1 | Partial (wave 10): glossary, style guide, i18n audit (0 blocking) and TC-UX-003/004/009 conformance tests done; most Bangla strings are drafts awaiting native review (LOC-04); export ISO 8601 test belongs to reporting | 9 | 9 | WP-F3 |
| WP-F1 | B | API core, database foundation, access and centers | Backend Platform Engineer | 0 (foundation) | Partial (wave 13): foundation done; wave 13 added DATA-013/SEC-020 RLS, view and definer-function guards, NFR-065 center_id, DATA-002 immutable UUIDv7 keys, DATA-020 version/updated_at, NFR-025 synchronous commit, FR-076 breached-password list, FR-106 per-center staff default language and the NFR-046 account audit; NFR-046 MFA for hq_viewer not enforced (requirement Proposed, awaits BKL); schema guard fails until migration 0160 (W9) classifies its two audit chain tables | 41 | 36 | - |
| WP-F2 | B | Domain rules engine (packages/domain) | Domain Engineer | 0 (foundation) | Done (foundation wave) | 24 | 25 | - |
| WP-B1 | B | API contract governance (OpenAPI, versioning, resource inventory) | API Architect | 1 | Partial (wave 8): docs gate not yet in CI (WP-I1); API-009 Deprecation/Sunset headers not needed until the first deprecation; NFR-088 contract gaps (instant digits, heartbeat detail) need packages/contracts | 5 | 6 | WP-F1 |
| WP-B2 | B | Integration readiness (dormant): external identifiers, outbox, event contract | Integration Architect | 1 | Done (wave 4); API-014 is P2, design only (DORMANT_INTEGRATION_SCOPES) | 9 | 5 | WP-F1, WP-C2 |
| WP-C1 | C | Scan ingestion: POST /scans, idempotency, raw scan ledger, rejections | Backend Engineer (attendance) | 1 | Partial (wave 14): every scan path appends its audit row last, after the idempotency record (F-3 fix, wave 14); NFR-003 500-scan burst still fails in the lab (p95 about 2.5 s; limit is one Node process and a pool of 20); NFR-004 commit-time p95 not measured (needs pg_stat_statements); NFR-005 load target needs staging | 20 | 21 | WP-F1, WP-F2 |
| WP-C2 | C | Attendance events and sessions (arrival, departure, pairing, multi-visit, present list) | Backend Engineer (attendance) | 1 | Partial (wave 1): NFR-015 is measured in the pilot from the scan log | 9 | 13 | WP-C1, WP-F2 |
| WP-C3 | C | Day close, long stays and unresolved-visits queue | Backend Engineer (attendance jobs) | 2 | Done (wave 1) | 4 | 4 | WP-C2, WP-F1 |
| WP-C4 | C | Offline sync (server): batch ingestion, re-interpretation in occurred-at order, reconciliation | Backend Engineer (sync) | 2 | Partial (wave 17): FR-028/BR-ATT-031 offline scans captured before the station's registration are flagged clock_offset/needs_review even without a fresh heartbeat (wave 17); a clock drifting back to a date after registration while offline without a heartbeat is still undetectable (needs a per-scan offset, contract change); NFR-029 heartbeat has no station-sent scan counter; reconciliation uses sequence gaps and queue depth | 4 | 6 | WP-C1, WP-C2 |
| WP-C5 | C | Student register: minimum data, duplicates, status, assignments, enrollments, merge, consent reference | Backend Engineer (students) | 1 | Done (wave 13): wave 13 added the FR-034 student symbol (provisional set, OQ-021) and the FR-062 incomplete-records count; BKL number location (OQ-028) and consent-gate adoption (PRV-002) await BKL; the staff symbol picker was added in wave 15 (WP-D6) | 10 | 9 | WP-F1 |
| WP-C6 | C | Scan credentials: link, states, revoke/replace, several per student, opaque cards | Backend Engineer (credentials) | 1 | Done (wave 1) | 7 | 6 | WP-C5 |
| WP-C7 | C | Student import with dry run, row-level errors and reversible batches | Backend Engineer (import) | 2 | Done (wave 1) | 5 | 3 | WP-C5, WP-C6 |
| WP-C8 | C | Devices: enrolment, heartbeat, roster, readiness, silence and unsent alerts | Backend Engineer (devices) | 1 | Done (wave 2); TC-HW-013 / TC-E2E-001 on real hardware need the HIL bench and staging; FR-079 push lag up to 30 s after the 60 s read-time threshold (interpretation of TC-FR-010) | 14 | 12 | WP-F1, WP-C6 |
| WP-C9 | C | Live presence: Today API, present list, activity feed, attention queue, SSE stream | Backend Engineer (live) | 2 | Partial (wave 14): Today feed lookup rewritten (F-1, wave 14: lab p95 1,685 to 52 ms); NFR-006 / UX-012 5 s p95 push latency met only in the lab run (TC-PERF-004 on the performance environment open); staff Today UI is WP-D4 | 9 | 7 | WP-C2, WP-C8 |
| WP-C10 | C | Corrections: manual entries, convert repeat, void/replace/move, authority and approvals | Backend Engineer (corrections) | 2 | Done (wave 3): API complete; correction/history web screens are WP-D work | 18 | 12 | WP-C2, WP-F1 |
| WP-C11 | C | Reporting periods, changed-after-reporting and paper fallback back-entry | Backend Engineer (corrections) | 3 | Done (wave 3): API complete; paper back-entry and period screens are WP-D work | 5 | 3 | WP-C10 |
| WP-C12 | C | Audit viewer and tamper evidence (hash chain, daily digest) | Backend Engineer (audit) | 2 | Partial (wave 14): per-center audit hash chains with per-chain digest heads and RLS (migrations 0160/0161, switched on with the audit-chains enable CLI after a full rollout; wave 14); FR-103/SEC-029 off-system digest copy is a log line only (no object-store/email target configured); audit viewer UI is WP-D8 | 7 | 7 | WP-F1 |
| WP-C13 | C | History, search and daily reports (Daily Register, Unresolved, Corrections Log, Rejected Scans) | Backend Engineer (reporting) | 3 | Done (wave 3): API complete; TC-BK-007/TC-E2E-008 need staging; FR-091 (P2) deferred | 11 | 9 | WP-C2, WP-C10 |
| WP-C14 | C | Monthly student summary, attendance-summaries API and safe exports | Backend Engineer (reporting) | 3 | Done (wave 16): FR-108 export instants (incl. monthly generated_at and About sheet) are ISO 8601 with the center offset; TC-BK-007/TC-E2E-008 need staging | 9 | 7 | WP-C13 |
| WP-C15 | C | Privacy operations: data-subject requests, anonymisation, retention jobs, consent gate | Backend Engineer (privacy) | 3 | Partial (wave 15): FR-113/SEC-037 anonymisation also clears the personal symbol (record and merged duplicates; migration 0170 extends the one-way guard) and the access export includes it (wave 15); DATA-019 / BR-ATT-034 attendance archive is report-only until CNF-27 / OQ-016 decide target and period; purging is off by default (retention_purge_enabled) | 8 | 8 | WP-C5, WP-C12 |
| WP-C16 | C | Ops module: health, readiness, metrics and fleet view | Backend Engineer (ops) | 3 | Done (wave 4); TC-PERF-009 10-hour soak is a staging activity (5xx-ratio instrumentation built and tested) | 3 | 3 | WP-C8 |
| WP-F3 | D | Web foundation: router, shell, API client, i18n hook, UI kit and design tokens | Frontend Platform Engineer | 0 (foundation) | Done (foundation wave) | 12 | 9 | - |
| WP-D1 | D | Station capture and child feedback (kiosk PWA states S0-S12) | Frontend Engineer (station) | 1 | Partial (wave 17): FR-012 staff mode now needs the staff member's own sign-in (PIN dialog removed); offline staff mode / PIN fallback not built (BKL decision and a migration range needed); FR-034 symbol mode built with 20 provisional pictures (OQ-021 educator review); NFR-071, NFR-082, NFR-084, UX-007, UX-024 assisted scans and NFR-002 timing done (wave 17 evidence: target size, motion safety, sound-off incl. S7/S10, NFR-002 timing on the IndexedDB outbox; real-browser layout is the Playwright run); NFR-002 30 fps check on real hardware manual; stn.* Bangla drafts need native review (LOC-04); HIL and child-usability cases open; UX-016 staff panel keeps exactly one primary action (wave 15) | 31 | 39 | WP-F3, WP-A2 |
| WP-D2 | D | Station durability and offline queue (IndexedDB outbox, roster cache, restart recovery) | Frontend Engineer (station offline) | 1 | Done (wave 2); power-loss and bench resilience cases (TC-RES-003..007) need the HIL bench | 19 | 26 | WP-D1, WP-C1, WP-C8 |
| WP-D3 | D | Station readiness, scanner modes (keyboard wedge, Web Serial), test card, diagnostics | Frontend Engineer (station devices) | 2 | Done (wave 2); scanner programming and symbology cases need the HIL bench (WP-HI1) | 7 | 12 | WP-D1, WP-C8 |
| WP-D4 | D | Staff Today screen (status strip, Needs attention, In the center now, activity) | Frontend Engineer (staff) | 2 | Partial (wave 13): Today, Close the day, resolve panel, FR-040 pending-approval attention item, FR-100 unsent banner on every staff screen, TC-FR-005 activity link and the FR-062 incomplete-records count (wave 13) done; NFR-073 10 s median needs the DOC-038 usability task; 5 s p95 freshness not measured (TC-PERF-004 needs the performance environment) | 5 | 6 | WP-F3, WP-C9 |
| WP-D5 | D | Staff history and corrections UI (side panel, undo, approvals, close the day) | Frontend Engineer (staff) | 2 | Partial (wave 16): D-1 correction button label follows the server correction authority (BR-ATT-026/027, wave 16); history (with program filter), corrections panel, undo, approvals, close the day, review queue, periods and paper back-entry done; UX-024/TC-UX-007 done end to end (station PWA sends assisted since wave 13); NFR-074 30 s and UX-023 timings need usability task T3; TC-E2E-002/TC-BK-007 need staging; hist/cor/apr/cday/per/ppr/aud Bangla drafts need native review (LOC-04) | 6 | 5 | WP-F3, WP-C10, WP-C13 |
| WP-D6 | D | Staff students, codes and import UI | Frontend Engineer (staff) | 2 | Done (wave 15): wave 15 added the FR-034 personal symbol picker in Add student / Edit details and the profile (provisional set, OQ-021; sym.* Bangla drafts LOC-04); UX-023 timings not measured, transfer/merge/program dialogs have no component tests, staff-admin Bangla drafts need native review (LOC-04) | 0 | 0 | WP-F3, WP-C5, WP-C6, WP-C7 |
| WP-D7 | D | Staff reports and exports UI | Frontend Engineer (staff) | 3 | Partial (wave 11): all six reports, print view, exports, export log, DOC-019 s.12 program filter and FR-090 changed-after-reporting list with student name/number and bounded export done; TC-E2E-008 and TC-COR-006 E2E need staging; rpt.* Bangla drafts need native review (LOC-04) | 0 | 0 | WP-F3, WP-C13, WP-C14 |
| WP-D8 | D | Staff administration UI: center settings, users and roles, devices, audit, privacy | Frontend Engineer (staff admin) | 2 | Partial (wave 5): settings, centers, users/roles and break-glass done (FR-069..073, FR-075..077); device screens FR-078..083 done (wave 6, hardware-bench TC-HW-013/TC-STF-006 not run); audit viewer FR-104 (filters, MFA export, chain verification, digests) done (wave 7); privacy screen FR-113 (requests, consent check, retention panel) and the Operations screen done (wave 9); FR-074 left to the app shell; NFR-046 account review tab and the named allowed_student_symbols editor done (wave 15; hq_viewer MFA enforcement awaits BKL, usr.audit.* Bangla drafts LOC-04) | 0 | 0 | WP-F3, WP-F1, WP-C8, WP-C12, WP-C15 |
| WP-D9 | D | Accessibility and responsive conformance (WCAG 2.2 AA, Bangla at 200%) | Frontend Accessibility Engineer | 3 | Partial (final verification): axe WCAG A/AA, keyboard, reflow and Bangla shaping automated on 138 screen states (118 staff incl. 62 inner-panel states, 20 station; A11Y-06 closed), 0 violations in the final run; NVDA pass (TC-ACC-007) and manual DOC-042 checks need a person | 2 | 5 | WP-F3 |
| WP-E1 | E | Data integrity, migrations governance, indexing and capacity review | Database Engineer | 2 | Partial (wave 5): DATA-011 and OPS-003 done (schema-compat check per migration, rollback reads newer schema); NFR-066 thresholds Blocked - BKL decision pending | 3 | 4 | WP-F1 |
| WP-E2 | E | Synthetic test data and large-scenario data sets | Test Data Engineer | 1 | Done (wave 5; TC-TEST-006 scripted day made independent of the time of day in 78c29b2, tools 107/107 in the final run); H-1..H-6 volumes hypothetical until BKL confirms them; NFR-010 10-hour soak not run | 3 | 3 | WP-F1 |
| WP-HI1 | F | Scanner bench test, configuration sheets and approved-configuration record | Hardware Integration Engineer | 2 | Blocked (DEP-001, DEP-006) | 8 | 18 | WP-D1, WP-D3 |
| WP-HI2 | F | Station PC set-up, kiosk hardening, placement and replacement procedure | Field Integration Engineer | 2 | Partial (wave 8): procedures written (docs/station/); bench/HIL verification needs scanner model and PCs (DEP-001, DEP-006, OQ-023), drills need a pilot center (OQ-009), SEC-025 at-rest deviation needs BKL acceptance (XB-10) | 18 | 19 | WP-D1, WP-D2 |
| WP-HI3 | F | Companion device agent (deferred, phase 3 trigger only) | Hardware Integration Engineer | Deferred | Deferred (P3) | 1 | 1 | WP-HI1 |
| WP-G1 | G | Test strategy, RTM automation and core regression suite | QA Lead (automation) | 1 | Partial (final verification 2026-12-03, re-run on HEAD d7df087): RTM gate rc=0 locally, 1865/1865 tests passing, 342/437 requirements with passing evidence, 0 failing, none lost, baseline refreshed 338 -> 342 IDs (NFR-030, NFR-083, NFR-085, UX-026), 8 core suites passing (restart 16/19, permission 4/4); a11y titles now spell out TC-ACC-001..008 for the RTM; TC-RES-013 backup alert blocked on BLK-01 and TC-RES-001 hardware/-004/-008 need bench or network shaping; no green CI run yet; TEST-004 HIL evidence manual; load-sensitive station tests TC-CHD-012/confirmTimingRun need robust rewrites (KI-25) | 5 | 5 | WP-K1, WP-F1 |
| WP-G2 | G | End-to-end suites (Playwright): station and staff journeys | QA Engineer (E2E) | 3 | Partial (final verification): 21 journeys incl. TC-DEP-002 two-codes and D-1 staff-departure (wave 16); 21/21 on HEAD d7df087 (22:45 UTC, 0 skipped; KI-28 resolved, NFR-079 and OPS-007 now tested); --list no longer overwrites the JSON report; keyboard-wedge emulation on Chromium (e2e/journeys); the HIL bench with a real scanner and a Windows power-cycle restart (TC-E2E-001/006/007), two leftover children plus the nightly close job (TC-E2E-004) and a month of history (TC-E2E-008) remain for staging | 0 | 0 | WP-D1, WP-D2, WP-D4, WP-D5 |
| WP-G3 | G | Performance and load testing | Performance Engineer | 3 | Partial (wave 17): history list/search rewritten on index 0180 (12-month first page p95 about 15-20 ms, name search about 50 ms; NFR-008 met in lab, 3 years EXPLAIN only); lookup scenario (NFR-005 sequential p95 about 8 ms, 25 concurrent 52-60 ms, staging run open); NFR-004 commit profiler (COMMIT statement met in lab; whole scan transaction under stress p95 147 ms, not met); wave 14: F-1 fixed (Today p95 52 ms), F-2/R-1/R-2 fixed, F-3 fixed; the 500-simultaneous case still fails NFR-003 (p95 about 2.5 s; needs horizontal scaling); NFR-063/TC-PERF-007/008 only 25 centers x 12 months; NFR-007 INP and PERF-10 slow network not measured; soak shortened to 15 min | 3 | 4 | WP-E2, WP-C1, WP-C9 |
| WP-G4 | G | Resilience testing: offline, network, power loss, restart | QA Engineer (resilience) | 3 | Partial (final verification): e2e/resilience 10/10 on HEAD d7df087 (22:55 UTC; 50 power-cut trials, 30 cut before confirmation, 0 confirmed-but-missing; from-queue confirmation p95 7 ms); hardware power-loss bench (TEST-006 HIL, TC-HW-016) pending; NFR-030 2-hour outage not run (OQ-004); API-002 503+Retry-After on DB loss verified end to end (wave 16) | 1 | 2 | WP-D2, WP-C4 |
| WP-G5 | G | Accessibility testing (automated and manual) | QA Engineer (accessibility) | 3 | Partial (final verification): automated suite 24/24 on HEAD d7df087 (23:01 UTC; 138 screen states, 0 axe A/AA violations, gate script pass, 3,014 keyboard stops), wired into CI job a11y with the zero-violation gate (a11y-gate.mts, TC-ACC-001); no GitHub run yet; NVDA (TC-ACC-007) and manual DOC-042 checklist need a person | 1 | 1 | WP-D9 |
| WP-G6 | G | Child and staff usability study protocols and instrumentation | UX Researcher | 4 | Blocked (needs BKL centers, guardian permission) | 5 | 17 | WP-D1, WP-D4 |
| WP-G7 | G | UAT scripts, pilot reconciliation tooling and parallel paper record | QA Lead (UAT) | 4 | Partial (wave 10): UAT scripts, paper register, reconciliation and peak-interval tools ready (tools/pilot); running UAT/pilot (TC-UAT-001, TC-PIL-001, NFR-072/TC-HW-006) needs BKL testers (OQ-043), the pilot month and the HIL bench | 4 | 3 | WP-C13, WP-C14 |
| WP-G8 | G | Smoke/sanity checklists and supported-configuration matrix | QA Engineer (release) | 4 | Partial (wave 10): smoke SMK-01..10 automated, matrix automated rows pass (D-2 phone overflow fixed); NFR-087 needs the 9 pairwise hardware-bench runs and the device survey (OQ-023); SMK-11/12 manual | 1 | 1 | WP-I1, WP-HI2 |
| WP-H1 | H | Application security hardening and security test suite | Application Security Engineer | 3 | Partial (wave 6): suite done (222 tests); SEC-028 alert rules missing (ops, O-06); NFR-052 dependency findings D-01 zod / D-02 uuid need package updates; SEC-032/NFR-054 external pen test; TEST-013 no SAST/DAST tool; SEC-023 edge rate limiting is infrastructure | 17 | 16 | WP-F1 |
| WP-H2 | H | Authorization matrix test (role x endpoint x own/other center) | Security Test Engineer | 2 | Done (wave 6) | 1 | 1 | WP-F1, WP-C8 |
| WP-H3 | H | Privacy and child-protection compliance pack (DPIA support, notices, consent, hosting approval) | Privacy Engineer | 3 | Partial (wave 8): docs/privacy/ pack done (DPIA inventory covers every migration table); SEC-031/035/036/040/041/044, NFR-057/062 blocked on counsel/BKL decisions XB-01..XB-11 | 9 | 8 | WP-C15 |
| WP-H4 | H | Backup, PITR and restore drills | Site Reliability Engineer (data) | 3 | Partial (wave 4): NFR-039 / OPS-009 off-site bucket and the real-host drill (TC-BK-011, TC-RES-014) wait on OQ-031 (hosting); off-site copy enforced in code | 16 | 15 | WP-I2 |
| WP-H5 | H | Incident response and security event alerting | Security Operations Engineer | 4 | Done (wave 4); tabletop rehearsal and the P1 restore drill are BKL operational activities | 1 | 1 | WP-I3 |
| WP-I1 | I | CI/CD pipeline and release mechanics | DevOps Engineer | 1 | Partial (wave 16): a11y/journeys/resilience jobs, typed a11y gate and R-2 env-file test (ops job) added (wave 16), actionlint not run locally; docs/OpenAPI/reference and release-notes checks in CI and release.yml, merge_group trigger; OPS-002 hosted deploy step blocked on OQ-031 (no host chosen); rolling deploy/rollback rehearsed in CI | 5 | 5 | WP-F1, WP-F3 |
| WP-I2 | I | Containerisation, environments, hosting portability and infrastructure hardening | Infrastructure Engineer | 2 | Done (wave 16): R-2 .env.example lists every envSchema variable, checked in CI (env-files.test.mts); OPS-012 key/pepper rotation tooling (rotate-keys, migration 0130) added; the edge serves the web build from the release image instead of the API (deviation); region-agnostic IaC waits on OQ-031; secrets manager and two named key holders BKL-pending (OQ-034, SEC-022 partial) | 9 | 8 | WP-I1 |
| WP-I3 | I | Monitoring, alerting and synthetic checks | Site Reliability Engineer | 3 | Done (wave 4) | 8 | 8 | WP-C16, WP-I2 |
| WP-I4 | I | Station update channel and fleet version control | DevOps Engineer (station releases) | 3 | Partial (wave 9): NFR-094 version gate (426 station_outdated, station_min_version) and NFR-092 prompt-mode updater with fleet versions board done; OPS-015 update window and crash-loop recovery done, pilot channel/soak is release process and rollback depends on the server image rollback | 3 | 3 | WP-D2, WP-I1 |
| WP-J1 | J | API documentation and integration guide alignment | Technical Writer (API) | 3 | Partial (wave 8): docs/api/ done with 10-rule gate; CI wiring is WP-I1; NFR-088 bench measurement and TC-INT-008 staging run are QA | 0 | 0 | WP-B1 |
| WP-J2 | J | User manuals: station card, staff manual (bn/en), quick guide, fallback and opening/closing checks | Technical Writer (users) | 4 | Partial (wave 8): English done; Bangla manual and quick guide await native review (LOC-04); OPS-023 sign-off forms become evidence only when signed at centers | 3 | 3 | WP-D4, WP-D5 |
| WP-J3 | J | Admin and operations manuals, deployment guide and runbooks | Technical Writer (operations) | 4 | Partial (wave 16): OPS-003 audit-chains enable only after release acceptance, rotate-keys env corrected (wave 16); docs/admin, docs/deployment, docs/runbooks done; OPS-018 tier/targets and helpdesk owner BKL-pending (OQ-035), named owners pending (OQ-049, OQ-034), drills not run; key and pepper rotation runbook + rotate-keys tooling added (wave 12) | 4 | 4 | WP-I2, WP-H4 |
| WP-J4 | J | Release notes, change log and go-live readiness evidence | Release Manager / Technical Writer | 4 | Partial (wave 16): release notes v1.0.0-rc1 (OPS-003 enable timing updated in wave 16), CHANGELOG and DOC-048 go-live checklist with real evidence, enforced by docs/release/check-release-notes.mjs; BKL approval and go-live gates blocked (BLK-01..BLK-11, UAT BLK-09); package and station manifest version bump pending | 0 | 0 | WP-G8, WP-G7 |

Waves: 0 = foundation (running now); 1 = core capture path and registers; 2 = staff operations; 3 = reporting, hardening and quality; 4 = pilot readiness. A WP may start when its dependencies have delivered their contracts (not necessarily finished).

## Group A - Product and Requirements

Lead: **LEAD-A** (Product Lead (Head of Product)). Owns scope (P1/P1P), requirement registers, BKL decision tracking, change control and the bilingual content catalogue.

### WP-K1 - Knowledge base and requirements registers

| Field | Value |
|---|---|
| Owner role | Requirements Engineer / Documentation |
| Group lead | LEAD-A (Product Lead (Head of Product)) |
| Wave / status | 0 (foundation) / Done (this delivery) |
| Primary requirements | - (coordination package) |
| Deferred among them | - |
| Supporting requirements | BIZ-001, BIZ-002, BIZ-003, BIZ-004, BIZ-005, BIZ-006, BIZ-007, BIZ-008, BIZ-009, BIZ-010, BIZ-011, BIZ-012, TEST-001 |
| Product modules | (process / documentation) |
| Owned files / modules | `project-memory/` |
| Depends on | - |
| Test cases (primary) | - |
| Test cases (supporting) | TC-ARR-001, TC-E2E-001, TC-E2E-002, TC-E2E-004, TC-E2E-005, TC-E2E-006, TC-E2E-007, TC-E2E-008, TC-E2E-010, TC-PIL-001, TC-PIL-002, TC-PIL-003, TC-TEST-001, TC-UAT-001, TC-UAT-002, TC-UAT-003, TC-UAT-004 |
| Acceptance criteria | 1. All registers regenerate from project-memory/tools/build_all.py without errors<br>2. 454 requirements registered with scope classification; every requirement has a primary WP<br>3. Every Drive file in DRIVE_SOURCE_INDEX.md has a GDRIVE-DOC register entry |
| Notes | Maintains the registers; re-run build_all.py whenever WP assignments or tests change. |

Reading list:

- BRIEF - Client documents brief (BKL requirements and precedence rules) (`docs/source/brief/00 - Documents brief (ChatGPT master prompt) - BKL Student Attendance System.md`)
- MEETING - BKL meeting pack (internal) (`docs/source/brief/BKL Meeting Pack - Student Attendance System Script, Questions and Cheat Sheet.txt`)
- DOC-000 - Document Register and Delivery Index (`docs/source/v2/BKL-DOC-000_Document-Register-and-Delivery-Index.md`)
- QA-001 - Cross-Document Consistency Audit Report (`docs/source/v2/BKL-QA-001_Cross-Document-Consistency-Audit-Report.md`)
- QA-002 - Project Readiness and Professional Review Report (`docs/source/v2/BKL-QA-002_Project-Readiness-and-Professional-Review-Report.md`)
- DOC-030 - Master Risk, Assumption, Dependency, Decision and Open-Question Register (`docs/source/v2/BKL-DOC-030_Master-Risk-Assumption-Dependency-Decision-OQ-Register.md`)
- DOC-031 - Scope and Change-Control Plan (`docs/source/v2/BKL-DOC-031_Scope-and-Change-Control-Plan.md`)
- DOC-032 - BKL Requirement Clarification and Client Decision Pack (`docs/source/v2/BKL-DOC-032_BKL-Clarification-and-Client-Decision-Pack.md`)
- REG-002 - Master Requirements Traceability Matrix (`docs/source/v2/csv/BKL-REG-002_Master-Requirements-Traceability-Matrix__Requirements.csv`)
- DOC-021 - Test Case Catalogue and Requirements Traceability Matrix (`docs/source/v2/BKL-DOC-021_Test-Case-Catalogue-and-RTM.md`)
- T25 - Research Track 25: Audit Conflicts and Gap Research (`docs/source/research/25-Audit-Conflicts-and-Gap-Research.txt`)
- REG-001 - Research Coverage Matrix (`docs/source/v2/BKL-REG-001_Research-Coverage-Matrix-25-Tracks-x-54-Documents.xlsx.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-A1 - Product acceptance, BKL decision log and change control

| Field | Value |
|---|---|
| Owner role | Product Manager |
| Group lead | LEAD-A (Product Lead (Head of Product)) |
| Wave / status | 1 / Partial (wave 8): docs/product/ done; BIZ-001..012 acceptance needs UAT (OQ-043), pilot (OQ-009), thresholds (OQ-044) and load tests (WP-G3); no open question answered yet |
| Primary requirements | BIZ-001, BIZ-002, BIZ-003, BIZ-004, BIZ-005, BIZ-006, BIZ-007, BIZ-008, BIZ-009, BIZ-010, BIZ-011, BIZ-012 |
| Deferred among them | - |
| Supporting requirements | - |
| Product modules | (process / documentation) |
| Owned files / modules | `project-memory/PROGRESS_TRACKER.md`<br>`project-memory/MISSING_INFORMATION_REGISTER.md`<br>`docs/product/` |
| Depends on | WP-K1 |
| Test cases (primary) | TC-ARR-001, TC-E2E-001, TC-E2E-002, TC-E2E-004, TC-E2E-005, TC-E2E-006, TC-E2E-007, TC-E2E-008, TC-E2E-010, TC-PIL-001, TC-PIL-002, TC-PIL-003, TC-UAT-001, TC-UAT-002, TC-UAT-003, TC-UAT-004 |
| Test cases (supporting) | - |
| Acceptance criteria | 1. Each BIZ objective has a named acceptance measure (DOC-002 s.4) and linked E2E/UAT evidence<br>2. Every OQ answered by BKL is propagated to configuration defaults and the affected tests (TEST-002)<br>3. Change requests logged CR-### per DOC-031 s.6 with impact analysis |
| Notes | Business-level IDs are accepted through UAT/pilot evidence, not unit tests. |

Reading list:

- BRIEF - Client documents brief (BKL requirements and precedence rules) (`docs/source/brief/00 - Documents brief (ChatGPT master prompt) - BKL Student Attendance System.md`)
- MEETING - BKL meeting pack (internal) (`docs/source/brief/BKL Meeting Pack - Student Attendance System Script, Questions and Cheat Sheet.txt`)
- DOC-002 - Product Charter and Product Strategy (`docs/source/v2/BKL-DOC-002_Product-Charter-and-Strategy.md`)
- DOC-003 - Product Requirements Document (PRD) (`docs/source/v2/BKL-DOC-003_Product-Requirements-Document-PRD.md`)
- DOC-030 - Master Risk, Assumption, Dependency, Decision and Open-Question Register (`docs/source/v2/BKL-DOC-030_Master-Risk-Assumption-Dependency-Decision-OQ-Register.md`)
- DOC-031 - Scope and Change-Control Plan (`docs/source/v2/BKL-DOC-031_Scope-and-Change-Control-Plan.md`)
- DOC-032 - BKL Requirement Clarification and Client Decision Pack (`docs/source/v2/BKL-DOC-032_BKL-Clarification-and-Client-Decision-Pack.md`)
- DOC-033 - Client Executive Presentation (`docs/source/v2/BKL-DOC-033_Client-Executive-Presentation.pptx.md`)
- QA-002 - Project Readiness and Professional Review Report (`docs/source/v2/BKL-QA-002_Project-Readiness-and-Professional-Review-Report.md`)
- DOC-001 - Client-Facing Technical and Commercial Proposal (`docs/source/v2/BKL-DOC-001_Client-Facing-Proposal.md`)
- DOC-028 - Project Implementation Plan (`docs/source/v2/BKL-DOC-028_Project-Implementation-Plan.md`)
- T01 - Research Track 1: BKL, Kumon and Center Operations Research (`docs/source/research/01 - BKL, Kumon and Center Operations Research - BKL Student Attendance System.md`)
- T04 - Research Track 4: Competitors and Existing Solutions (`docs/source/research/04-Competitors-and-Existing-Solutions.txt`)
- T07 - Research Track 7: Requirement Gap and Assumption Analysis (`docs/source/research/07-Requirement-Gap-and-Assumption-Analysis.txt`)
- T11 - Research Track 11: Product Scope Feature Discovery and Prioritization (`docs/source/research/11-Product-Scope-Feature-Discovery-and-Prioritization.txt`)
- T24 - Research Track 24: Commercial Feasibility Cost and Proposal Strategy (`docs/source/research/24-Commercial-Feasibility-Cost-and-Proposal-Strategy.txt`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-A2 - Bangla/English content catalogue and formats

| Field | Value |
|---|---|
| Owner role | UX Writer / Localisation Engineer |
| Group lead | LEAD-A (Product Lead (Head of Product)) |
| Wave / status | 1 / Partial (wave 10): glossary, style guide, i18n audit (0 blocking) and TC-UX-003/004/009 conformance tests done; most Bangla strings are drafts awaiting native review (LOC-04); export ISO 8601 test belongs to reporting |
| Primary requirements | FR-106, FR-107, FR-108, UX-009, UX-016, UX-017, UX-027, UX-028, NFR-077 |
| Deferred among them | - |
| Supporting requirements | BR-ATT-035, FR-031, UX-029 |
| Product modules | web:shared (i18n), web:station |
| Owned files / modules | `packages/contracts/src/i18n/`<br>`apps/web/src/shared/i18n/`<br>`apps/web/src/shared/format/` |
| Depends on | WP-F3 |
| Test cases (primary) | TC-ACC-008, TC-CHD-008, TC-DEP-003, TC-IMP-002, TC-LOC-001, TC-TIM-001, TC-UX-003, TC-UX-004, TC-UX-009 |
| Test cases (supporting) | TC-BR-005, TC-CHD-001, TC-UX-010 |
| Acceptance criteria | 1. 100% of user-facing keys present in bn and en catalogues (catalogue test)<br>2. Only Bangla strings given by DOC-052 s.5 are used; others marked 'to be written by native reviewer' (no invented Bangla)<br>3. Times 12-hour 'h:mm AM/PM, D Mon YYYY' Asia/Dhaka; durations '1 h 07 min'; exports ISO 8601 with Latin digits |
| Notes | - |

Reading list:

- DOC-052 - Bangla Localization and UX Content Specification (`docs/source/v2/BKL-DOC-052_Bangla-Localization-and-UX-Content-Spec.md`)
- DOC-010 - UI Design System and Interaction Specification (`docs/source/v2/BKL-DOC-010_UI-Design-System-and-Interaction-Spec.md`)
- DOC-007 - Product and UX Design Document (PDD) (`docs/source/v2/BKL-DOC-007_Product-and-UX-Design-Document-PDD.md`)
- DOC-027 - User Training and Operating Manuals (`docs/source/v2/BKL-DOC-027_User-Training-and-Operating-Manuals.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

## Group B - Architecture

Lead: **LEAD-B** (Principal Architect). Owns the modular-monolith structure, API core and contracts, domain rules engine and the dormant integration boundary.

### WP-F1 - API core, database foundation, access and centers

| Field | Value |
|---|---|
| Owner role | Backend Platform Engineer |
| Group lead | LEAD-B (Principal Architect) |
| Wave / status | 0 (foundation) / Partial (wave 13): foundation done; wave 13 added DATA-013/SEC-020 RLS, view and definer-function guards, NFR-065 center_id, DATA-002 immutable UUIDv7 keys, DATA-020 version/updated_at, NFR-025 synchronous commit, FR-076 breached-password list, FR-106 per-center staff default language and the NFR-046 account audit; NFR-046 MFA for hq_viewer not enforced (requirement Proposed, awaits BKL); schema guard fails until migration 0160 (W9) classifies its two audit chain tables |
| Primary requirements | FR-069, FR-070, FR-071, FR-072, FR-073, FR-074, FR-075, FR-076, FR-077, FR-102, API-001, API-002, API-005, API-007, API-008, API-011, API-017, API-018, DATA-001, DATA-002, DATA-010, DATA-012, DATA-013, DATA-016, DATA-020, NFR-025, NFR-045, NFR-046, NFR-047, NFR-049, NFR-051, NFR-065, NFR-095, SEC-006, SEC-007, SEC-010, SEC-011, SEC-012, SEC-013, SEC-014, SEC-020 |
| Deferred among them | - |
| Supporting requirements | BR-ATT-028, OPS-003, SEC-008 |
| Product modules | api:access, api:centers, api:core, web:app (auth shell), web:settings, web:users |
| Owned files / modules | `apps/api/src/server.ts`<br>`apps/api/src/app.ts`<br>`apps/api/src/config.ts`<br>`apps/api/src/core/`<br>`apps/api/migrations/0001-0006`<br>`apps/api/src/modules/access/`<br>`apps/api/src/modules/centers/`<br>`apps/api/src/modules/registry.ts`<br>`packages/contracts/src/ (core schemas, permissions, problems)` |
| Depends on | - |
| Test cases (primary) | TC-API-001, TC-API-002, TC-AUD-001, TC-AUD-002, TC-COR-005, TC-DATA-001, TC-DATA-002, TC-DATA-007, TC-DATA-011, TC-E2E-010, TC-FR-007, TC-FR-008, TC-INT-005, TC-INT-008, TC-NFR-008, TC-NFR-014, TC-NFR-017, TC-NFR-028, TC-NFR-041, TC-SEC-001, TC-SEC-002, TC-SEC-005, TC-SEC-006, TC-SEC-007, TC-SEC-008, TC-SEC-009, TC-SEC-011, TC-SEC-012, TC-SEC-014, TC-SEC-015, TC-SEC-017, TC-SEC-021, TC-SEC-025, TC-STF-007, TC-STF-008, TC-TIM-001 |
| Test cases (supporting) | TC-BR-002, TC-OPS-003 |
| Acceptance criteria | 1. Center isolation: role x endpoint x own/other center returns 404 for out-of-scope objects (SAC-01)<br>2. Ledger tables reject UPDATE/DELETE for the application role (SAC-06)<br>3. MFA, idle 15 min / absolute 12 h, same-day deactivation within 1 minute (SAC-05, SAC-07)<br>4. Audit entry written in the same transaction as every state change (SAC-04) |
| Notes | - |

Reading list:

- DOC-011 - System Design Document (SDD) (`docs/source/v2/BKL-DOC-011_System-Design-Document-SDD.md`)
- DOC-012 - Technical Requirements Document (TRD) (`docs/source/v2/BKL-DOC-012_Technical-Requirements-Document-TRD.md`)
- DOC-013 - Database Design and Entity Relationship Document (`docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md`)
- DOC-014 - Data Dictionary and Data Governance (`docs/source/v2/BKL-DOC-014_Data-Dictionary-and-Data-Governance.md`)
- DOC-015 - API Specification (`docs/source/v2/BKL-DOC-015_API-Specification.md`)
- DOC-017 - Security, Privacy and Child Protection Specification (`docs/source/v2/BKL-DOC-017_Security-Privacy-and-Child-Protection.md`)
- DOC-004 - Software Requirements Specification (SRS) (`docs/source/v2/BKL-DOC-004_Software-Requirements-Specification-SRS.md`)
- T16 - Research Track 16: System Architecture and Deployment (`docs/source/research/16-System-Architecture-and-Deployment.txt`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-F2 - Domain rules engine (packages/domain)

| Field | Value |
|---|---|
| Owner role | Domain Engineer |
| Group lead | LEAD-B (Principal Architect) |
| Wave / status | 0 (foundation) / Done (foundation wave) |
| Primary requirements | BR-ATT-001, BR-ATT-002, BR-ATT-003, BR-ATT-004, BR-ATT-005, BR-ATT-006, BR-ATT-007, BR-ATT-008, BR-ATT-009, BR-ATT-010, BR-ATT-011, BR-ATT-012, BR-ATT-013, BR-ATT-014, BR-ATT-015, BR-ATT-029, BR-ATT-030, BR-ATT-031, BR-ATT-033, BR-ATT-036, FR-027, FR-028, FR-029, FR-030 |
| Deferred among them | - |
| Supporting requirements | FR-018, FR-019, FR-020, FR-021, FR-022, FR-025, FR-026, FR-054, FR-098, BR-ATT-016, BR-ATT-032 |
| Product modules | api:(packages/domain used by attendance), web:station (provisional offline result) |
| Owned files / modules | `packages/domain/src/`<br>`packages/domain/test/` |
| Depends on | - |
| Test cases (primary) | TC-ARR-001, TC-ARR-002, TC-BR-001, TC-BR-003, TC-DAY-001, TC-DAY-002, TC-DAY-003, TC-DEP-001, TC-DEP-002, TC-DEP-003, TC-DUP-001, TC-DUP-002, TC-FR-003, TC-FR-004, TC-MVS-001, TC-MVS-002, TC-RES-015, TC-RPT-001, TC-RPT-003, TC-TIM-001, TC-TIM-002, TC-UNK-001, TC-UNK-003, TC-UNK-004, TC-UNK-005 |
| Test cases (supporting) | TC-DUP-003, TC-DUP-005, TC-E2E-003, TC-E2E-004, TC-OFF-001 |
| Acceptance criteria | 1. Pure functions per INTEGRATION_CONTRACTS s.7 with all parameters passed as configuration (no constants)<br>2. Acceptance examples AC-01..AC-33 (DOC-005 s.20) encoded as unit tests and passing<br>3. Track 9 interpretation order (debounce, idempotency, code, student status, center, guard windows, open session) honoured |
| Notes | - |

Reading list:

- DOC-005 - Business Rules and Attendance State Specification (`docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md`)
- DOC-004 - Software Requirements Specification (SRS) (`docs/source/v2/BKL-DOC-004_Software-Requirements-Specification-SRS.md`)
- DOC-021 - Test Case Catalogue and Requirements Traceability Matrix (`docs/source/v2/BKL-DOC-021_Test-Case-Catalogue-and-RTM.md`)
- DOC-003 - Product Requirements Document (PRD) (`docs/source/v2/BKL-DOC-003_Product-Requirements-Document-PRD.md`)
- QA-001 - Cross-Document Consistency Audit Report (`docs/source/v2/BKL-QA-001_Cross-Document-Consistency-Audit-Report.md`)
- T09 - Research Track 9: Attendance Workflow and Business Rules (`docs/source/research/09-Attendance-Workflow-and-Business-Rules.txt`)
- T10 - Research Track 10: Exception Edge Case and Failure Mode (`docs/source/research/10-Exception-Edge-Case-and-Failure-Mode.txt`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-B1 - API contract governance (OpenAPI, versioning, resource inventory)

| Field | Value |
|---|---|
| Owner role | API Architect |
| Group lead | LEAD-B (Principal Architect) |
| Wave / status | 1 / Partial (wave 8): docs gate not yet in CI (WP-I1); API-009 Deprecation/Sunset headers not needed until the first deprecation; NFR-088 contract gaps (instant digits, heartbeat detail) need packages/contracts |
| Primary requirements | FR-109, API-009, API-012, NFR-088, NFR-098 |
| Deferred among them | - |
| Supporting requirements | API-001, API-002, API-015 |
| Product modules | api:(all modules - contract review) |
| Owned files / modules | `apps/api/openapi.json (review gate)`<br>`packages/contracts/src/problems.ts (catalogue review)`<br>`apps/api/src/core/http/ (contract test)` |
| Depends on | WP-F1 |
| Test cases (primary) | TC-API-001, TC-API-002, TC-INT-008, TC-NFR-044, TC-PERF-010, TC-RES-008 |
| Test cases (supporting) | - |
| Acceptance criteria | 1. CI fails when the running API differs from openapi.json or a UI calls an undocumented endpoint (FR-109)<br>2. Every phase-one resource of API-012 present; nothing listed in API-013 exposed<br>3. Scan request < 2 KB and heartbeat < 10 KB measured (NFR-088) |
| Notes | - |

Reading list:

- DOC-015 - API Specification (`docs/source/v2/BKL-DOC-015_API-Specification.md`)
- DOC-051 - API Consumer and Future IMS Integration Guide (`docs/source/v2/BKL-DOC-051_API-Consumer-and-Future-IMS-Integration-Guide.md`)
- DOC-011 - System Design Document (SDD) (`docs/source/v2/BKL-DOC-011_System-Design-Document-SDD.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-B2 - Integration readiness (dormant): external identifiers, outbox, event contract

| Field | Value |
|---|---|
| Owner role | Integration Architect |
| Group lead | LEAD-B (Principal Architect) |
| Wave / status | 1 / Done (wave 4); API-014 is P2, design only (DORMANT_INTEGRATION_SCOPES) |
| Primary requirements | FR-110, FR-111, FR-112, API-013, API-014, API-015, API-016, DATA-014, NFR-032 |
| Deferred among them | API-014 |
| Supporting requirements | BIZ-004, BIZ-006, FR-115 |
| Product modules | api:integration |
| Owned files / modules | `apps/api/src/modules/integration/`<br>`packages/contracts/src/events.ts (attendance.event.v1)` |
| Depends on | WP-F1, WP-C2 |
| Test cases (primary) | TC-API-001, TC-API-002, TC-API-003, TC-API-004, TC-NFR-011 |
| Test cases (supporting) | TC-E2E-002, TC-E2E-005, TC-RPT-003, TC-UAT-001 |
| Acceptance criteria | 1. Exactly one outbox row (schema_version attendance.event.v1) per session opened/closed/corrected, same transaction<br>2. external_identifier table exists, empty and unexposed; no IMS host, credential, job or endpoint (code/config review)<br>3. API-014 scopes designed only (P2) - not issued |
| Notes | API-014 is phase P2 (deferred): design note only. |

Reading list:

- DOC-015 - API Specification (`docs/source/v2/BKL-DOC-015_API-Specification.md`)
- DOC-051 - API Consumer and Future IMS Integration Guide (`docs/source/v2/BKL-DOC-051_API-Consumer-and-Future-IMS-Integration-Guide.md`)
- DOC-013 - Database Design and Entity Relationship Document (`docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md`)
- DOC-011 - System Design Document (SDD) (`docs/source/v2/BKL-DOC-011_System-Design-Document-SDD.md`)
- T18 - Research Track 18: API and Future IMS Integration (`docs/source/research/18-API-and-Future-IMS-Integration.txt`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

## Group C - Backend

Lead: **LEAD-C** (Head of Backend Engineering). Owns every API feature module (attendance, students, credentials, devices, live, corrections, reporting, audit, privacy, ops).

### WP-C1 - Scan ingestion: POST /scans, idempotency, raw scan ledger, rejections

| Field | Value |
|---|---|
| Owner role | Backend Engineer (attendance) |
| Group lead | LEAD-C (Head of Backend Engineering) |
| Wave / status | 1 / Partial (wave 14): every scan path appends its audit row last, after the idempotency record (F-3 fix, wave 14); NFR-003 500-scan burst still fails in the lab (p95 about 2.5 s; limit is one Node process and a pool of 20); NFR-004 commit-time p95 not measured (needs pg_stat_statements); NFR-005 load target needs staging |
| Primary requirements | FR-010, FR-013, FR-014, FR-015, FR-016, FR-017, FR-024, API-003, API-004, BR-ATT-017, BR-ATT-034, DATA-005, DATA-018, NFR-003, NFR-004, NFR-005, NFR-011, NFR-012, NFR-014, SEC-016 |
| Deferred among them | - |
| Supporting requirements | BR-ATT-001, BR-ATT-002, BR-ATT-003, BR-ATT-004, FR-099, NFR-001 |
| Product modules | api:attendance, web:station |
| Owned files / modules | `apps/api/src/modules/attendance/ (scans.*, ingestion.*)` |
| Depends on | WP-F1, WP-F2 |
| Test cases (primary) | TC-BR-004, TC-DATA-003, TC-DATA-009, TC-DUP-001, TC-DUP-004, TC-DUP-006, TC-E2E-003, TC-FR-001, TC-FR-002, TC-INT-002, TC-NFR-002, TC-PERF-003, TC-PERF-005, TC-RES-016, TC-SEC-022, TC-STF-003, TC-UNK-001, TC-UNK-002, TC-UNK-003, TC-UNK-004, TC-UNK-005 |
| Test cases (supporting) | TC-INT-007, TC-PERF-001, TC-PERF-002, TC-RES-017 |
| Acceptance criteria | 1. One scan = one transaction in the IMP-010 order; synchronous_commit on<br>2. Same Idempotency-Key + payload returns original; different payload 422; in-flight 409; missing 400 (API-004)<br>3. Unknown/revoked/inactive/other-center scans create no attendance and are logged with masked value |
| Notes | - |

Reading list:

- DOC-005 - Business Rules and Attendance State Specification (`docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md`)
- DOC-011 - System Design Document (SDD) (`docs/source/v2/BKL-DOC-011_System-Design-Document-SDD.md`)
- DOC-013 - Database Design and Entity Relationship Document (`docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md`)
- DOC-015 - API Specification (`docs/source/v2/BKL-DOC-015_API-Specification.md`)
- DOC-004 - Software Requirements Specification (SRS) (`docs/source/v2/BKL-DOC-004_Software-Requirements-Specification-SRS.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-C2 - Attendance events and sessions (arrival, departure, pairing, multi-visit, present list)

| Field | Value |
|---|---|
| Owner role | Backend Engineer (attendance) |
| Group lead | LEAD-C (Head of Backend Engineering) |
| Wave / status | 1 / Partial (wave 1): NFR-015 is measured in the pilot from the scan log |
| Primary requirements | FR-018, FR-019, FR-020, FR-021, FR-022, FR-025, DATA-006, DATA-007, NFR-015 |
| Deferred among them | - |
| Supporting requirements | BR-ATT-005, BR-ATT-006, BR-ATT-008, BR-ATT-009, BR-ATT-011, DATA-011 |
| Product modules | api:attendance, web:today, web:history |
| Owned files / modules | `apps/api/src/modules/attendance/ (sessions.*, present.*)` |
| Depends on | WP-C1, WP-F2 |
| Test cases (primary) | TC-ARR-001, TC-DATA-004, TC-DATA-005, TC-DEP-001, TC-DEP-002, TC-DEP-003, TC-DUP-001, TC-DUP-002, TC-DUP-005, TC-E2E-003, TC-MVS-001, TC-MVS-002, TC-PIL-003 |
| Test cases (supporting) | TC-ARR-002, TC-INT-003 |
| Acceptance criteria | 1. At most one Open session per student per center (partial unique index) under concurrent stations<br>2. Sessions are rebuildable from events and the rebuild equals the live table<br>3. Session resource returns duration_minutes for Closed sessions only (floor of seconds/60) |
| Notes | - |

Reading list:

- DOC-005 - Business Rules and Attendance State Specification (`docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md`)
- DOC-013 - Database Design and Entity Relationship Document (`docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md`)
- DOC-015 - API Specification (`docs/source/v2/BKL-DOC-015_API-Specification.md`)
- DOC-011 - System Design Document (SDD) (`docs/source/v2/BKL-DOC-011_System-Design-Document-SDD.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-C3 - Day close, long stays and unresolved-visits queue

| Field | Value |
|---|---|
| Owner role | Backend Engineer (attendance jobs) |
| Group lead | LEAD-C (Head of Backend Engineering) |
| Wave / status | 2 / Done (wave 1) |
| Primary requirements | FR-026, FR-054, FR-055, FR-056 |
| Deferred among them | - |
| Supporting requirements | BR-ATT-014, BR-ATT-015, BR-ATT-013 |
| Product modules | api:attendance, web:today, web:history |
| Owned files / modules | `apps/api/src/modules/attendance/ (day-close.*, jobs.ts)` |
| Depends on | WP-C2, WP-F1 |
| Test cases (primary) | TC-DAY-001, TC-DAY-003, TC-E2E-004, TC-STF-005 |
| Test cases (supporting) | TC-BR-001 |
| Acceptance criteria | 1. At the center's day-close time every Open session becomes Incomplete + Needs review with no invented departure<br>2. Review queue oldest first; resolutions: known departure with source, departure unknown, void with reason<br>3. Long-stay threshold shows 'Presence uncertain' without closing the session |
| Notes | - |

Reading list:

- DOC-005 - Business Rules and Attendance State Specification (`docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md`)
- DOC-006 - App Workflow, User Flows and Service Blueprint (`docs/source/v2/BKL-DOC-006_App-Workflow-User-Flows-and-Service-Blueprint.md`)
- DOC-019 - Reporting and Dashboard Requirements (`docs/source/v2/BKL-DOC-019_Reporting-and-Dashboard-Requirements.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-C4 - Offline sync (server): batch ingestion, re-interpretation in occurred-at order, reconciliation

| Field | Value |
|---|---|
| Owner role | Backend Engineer (sync) |
| Group lead | LEAD-C (Head of Backend Engineering) |
| Wave / status | 2 / Partial (wave 17): FR-028/BR-ATT-031 offline scans captured before the station's registration are flagged clock_offset/needs_review even without a fresh heartbeat (wave 17); a clock drifting back to a date after registration while offline without a heartbeat is still undetectable (needs a per-scan offset, contract change); NFR-029 heartbeat has no station-sent scan counter; reconciliation uses sequence gaps and queue depth |
| Primary requirements | FR-099, BR-ATT-032, NFR-029, OPS-021 |
| Deferred among them | - |
| Supporting requirements | FR-098, NFR-013, NFR-036 |
| Product modules | api:attendance, web:station, web:devices |
| Owned files / modules | `apps/api/src/modules/attendance/ (sync.*, reconciliation.*)` |
| Depends on | WP-C1, WP-C2 |
| Test cases (primary) | TC-INT-007, TC-NFR-009, TC-OFF-001, TC-OPS-018, TC-RES-016, TC-RES-017 |
| Test cases (supporting) | TC-CHD-004, TC-NFR-013, TC-PIL-003, TC-RES-005 |
| Acceptance criteria | 1. Late batches re-applied in occurred_at + sequence order; changed sessions flagged 'synced late'<br>2. Duplicates dropped by event ID for all time (UNIQUE event_id), not only within the idempotency-key retention<br>3. Daily station-sent vs server-received reconciliation and session rebuild-and-compare job |
| Notes | - |

Reading list:

- DOC-005 - Business Rules and Attendance State Specification (`docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md`)
- DOC-011 - System Design Document (SDD) (`docs/source/v2/BKL-DOC-011_System-Design-Document-SDD.md`)
- DOC-044 - Offline, Network, Power-Loss and Restart Resilience Test Plan (`docs/source/v2/BKL-DOC-044_Resilience-Test-Plan-Offline-Network-Power-Restart.md`)
- DOC-016 - Scanner and Hardware Integration Specification (`docs/source/v2/BKL-DOC-016_Scanner-and-Hardware-Integration-Spec.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-C5 - Student register: minimum data, duplicates, status, assignments, enrollments, merge, consent reference

| Field | Value |
|---|---|
| Owner role | Backend Engineer (students) |
| Group lead | LEAD-C (Head of Backend Engineering) |
| Wave / status | 1 / Done (wave 13): wave 13 added the FR-034 student symbol (provisional set, OQ-021) and the FR-062 incomplete-records count; BKL number location (OQ-028) and consent-gate adoption (PRV-002) await BKL; the staff symbol picker was added in wave 15 (WP-D6) |
| Primary requirements | FR-057, FR-058, FR-059, FR-060, FR-061, FR-062, FR-063, FR-114, DATA-003, DATA-022 |
| Deferred among them | - |
| Supporting requirements | BR-ATT-003, BR-ATT-004 |
| Product modules | api:students, web:students |
| Owned files / modules | `apps/api/src/modules/students/` |
| Depends on | WP-F1 |
| Test cases (primary) | TC-DATA-012, TC-E2E-009, TC-FR-015, TC-STU-001, TC-STU-002, TC-STU-003, TC-STU-004, TC-UAT-002, TC-UNK-004 |
| Test cases (supporting) | TC-UNK-005 |
| Acceptance criteria | 1. Only minimum fields stored (DEC-016); optional BKL number goes to external_identifier, not the student table<br>2. No status change deletes history; Merged is system-only and preserves both histories<br>3. Consent gate configurable (FR-114); default OFF until BKL approves PRV-002 |
| Notes | - |

Reading list:

- DOC-013 - Database Design and Entity Relationship Document (`docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md`)
- DOC-014 - Data Dictionary and Data Governance (`docs/source/v2/BKL-DOC-014_Data-Dictionary-and-Data-Governance.md`)
- DOC-008 - Information Architecture and Navigation (`docs/source/v2/BKL-DOC-008_Information-Architecture-and-Navigation.md`)
- DOC-046 - Student Data Import, Migration and Reconciliation Plan (`docs/source/v2/BKL-DOC-046_Student-Data-Import-Migration-and-Reconciliation-Plan.md`)
- DOC-003 - Product Requirements Document (PRD) (`docs/source/v2/BKL-DOC-003_Product-Requirements-Document-PRD.md`)
- T08 - Research Track 8: Student Information and Enrollment Lifecycle (`docs/source/research/08-Student-Information-and-Enrollment-Lifecycle.txt`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-C6 - Scan credentials: link, states, revoke/replace, several per student, opaque cards

| Field | Value |
|---|---|
| Owner role | Backend Engineer (credentials) |
| Group lead | LEAD-C (Head of Backend Engineering) |
| Wave / status | 1 / Done (wave 1) |
| Primary requirements | FR-064, FR-065, FR-066, FR-067, FR-068, DATA-004, SEC-005 |
| Deferred among them | - |
| Supporting requirements | BR-ATT-001, BR-ATT-002, FR-003 |
| Product modules | api:credentials, web:students |
| Owned files / modules | `apps/api/src/modules/credentials/` |
| Depends on | WP-C5 |
| Test cases (primary) | TC-CRD-001, TC-CRD-002, TC-DEP-002, TC-E2E-009, TC-SEC-004, TC-UNK-003 |
| Test cases (supporting) | TC-HW-014, TC-UNK-001, TC-UNK-002 |
| Acceptance criteria | 1. Value unique for all time (hash) and never reassigned; states Registered/Active/Suspended/Revoked/Retired<br>2. Opaque generated codes >= 64 bits with no embedded personal data (FR-068)<br>3. Conflicting value names its student only to authorized staff |
| Notes | - |

Reading list:

- DOC-013 - Database Design and Entity Relationship Document (`docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md`)
- DOC-016 - Scanner and Hardware Integration Specification (`docs/source/v2/BKL-DOC-016_Scanner-and-Hardware-Integration-Spec.md`)
- DOC-014 - Data Dictionary and Data Governance (`docs/source/v2/BKL-DOC-014_Data-Dictionary-and-Data-Governance.md`)
- DOC-005 - Business Rules and Attendance State Specification (`docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-C7 - Student import with dry run, row-level errors and reversible batches

| Field | Value |
|---|---|
| Owner role | Backend Engineer (import) |
| Group lead | LEAD-C (Head of Backend Engineering) |
| Wave / status | 2 / Done (wave 1) |
| Primary requirements | FR-092, FR-093, FR-094, FR-095, DATA-015 |
| Deferred among them | - |
| Supporting requirements | FR-058, UX-023 |
| Product modules | api:students, web:imports |
| Owned files / modules | `apps/api/src/modules/students/ (import.*)` |
| Depends on | WP-C5, WP-C6 |
| Test cases (primary) | TC-IMP-001, TC-IMP-002, TC-IMP-003 |
| Test cases (supporting) | TC-STF-005, TC-STU-002 |
| Acceptance criteria | 1. Rejects files with replacement characters; accepts .xlsx and CSV UTF-8<br>2. Dry run shows row-level errors, duplicates and counts before commit; whole-batch reversal<br>3. Bulk import limited to HQ Administrator (Center Lead only if BKL allows) |
| Notes | - |

Reading list:

- DOC-046 - Student Data Import, Migration and Reconciliation Plan (`docs/source/v2/BKL-DOC-046_Student-Data-Import-Migration-and-Reconciliation-Plan.md`)
- DOC-014 - Data Dictionary and Data Governance (`docs/source/v2/BKL-DOC-014_Data-Dictionary-and-Data-Governance.md`)
- DOC-052 - Bangla Localization and UX Content Specification (`docs/source/v2/BKL-DOC-052_Bangla-Localization-and-UX-Content-Spec.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-C8 - Devices: enrolment, heartbeat, roster, readiness, silence and unsent alerts

| Field | Value |
|---|---|
| Owner role | Backend Engineer (devices) |
| Group lead | LEAD-C (Head of Backend Engineering) |
| Wave / status | 1 / Done (wave 2); TC-HW-013 / TC-E2E-001 on real hardware need the HIL bench and staging; FR-079 push lag up to 30 s after the 60 s read-time threshold (interpretation of TC-FR-010) |
| Primary requirements | FR-078, FR-079, FR-081, FR-082, FR-083, API-006, DATA-017, NFR-017, NFR-048, NFR-104, NFR-105, NFR-106, SEC-002, BR-ATT-020 |
| Deferred among them | - |
| Supporting requirements | FR-097, FR-080, NFR-031 |
| Product modules | api:devices, web:devices, web:station |
| Owned files / modules | `apps/api/src/modules/devices/` |
| Depends on | WP-F1, WP-C6 |
| Test cases (primary) | TC-CHD-010, TC-DATA-008, TC-FR-009, TC-FR-010, TC-FR-011, TC-HW-013, TC-NFR-015, TC-NFR-050, TC-NFR-051, TC-NFR-052, TC-SEC-003, TC-STF-006 |
| Test cases (supporting) | TC-HW-011, TC-OFF-001, TC-OFF-002, TC-OFF-003, TC-RES-011 |
| Acceptance criteria | 1. Station credential can only submit scans, heartbeat and read its own center's minimal roster (403 elsewhere)<br>2. Missed heartbeat warning within 1 minute; silence prompt after configured minutes in class hours<br>3. Roster versioned; values exposed only as salted hashes |
| Notes | - |

Reading list:

- DOC-016 - Scanner and Hardware Integration Specification (`docs/source/v2/BKL-DOC-016_Scanner-and-Hardware-Integration-Spec.md`)
- DOC-015 - API Specification (`docs/source/v2/BKL-DOC-015_API-Specification.md`)
- DOC-011 - System Design Document (SDD) (`docs/source/v2/BKL-DOC-011_System-Design-Document-SDD.md`)
- DOC-024 - DevOps, Monitoring, Maintenance and Operations Runbook (`docs/source/v2/BKL-DOC-024_DevOps-Monitoring-Maintenance-and-Operations-Runbook.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-C9 - Live presence: Today API, present list, activity feed, attention queue, SSE stream

| Field | Value |
|---|---|
| Owner role | Backend Engineer (live) |
| Group lead | LEAD-C (Head of Backend Engineering) |
| Wave / status | 2 / Partial (wave 14): Today feed lookup rewritten (F-1, wave 14: lab p95 1,685 to 52 ms); NFR-006 / UX-012 5 s p95 push latency met only in the lab run (TC-PERF-004 on the performance environment open); staff Today UI is WP-D4 |
| Primary requirements | FR-036, FR-037, FR-038, FR-039, FR-040, API-010, NFR-006, NFR-021, UX-012 |
| Deferred among them | - |
| Supporting requirements | BR-ATT-006, FR-100 |
| Product modules | api:live, api:attendance, web:today |
| Owned files / modules | `apps/api/src/modules/live/`<br>`apps/api/src/modules/attendance/ (present.*)` |
| Depends on | WP-C2, WP-C8 |
| Test cases (primary) | TC-ARR-002, TC-E2E-001, TC-FR-005, TC-INT-004, TC-PERF-004, TC-STF-001, TC-STF-002 |
| Test cases (supporting) | TC-OFF-003, TC-RES-007, TC-RES-012 |
| Acceptance criteria | 1. New event visible to staff within 5 s p95 (NFR-006) with Last-Event-ID replay<br>2. Freshness Live/Delayed/Stale/Offline correct under throttling (NFR-021)<br>3. Attention queue covers unknown codes, ignored repeats, long stays, incomplete, unsent, silence, assistance |
| Notes | - |

Reading list:

- DOC-019 - Reporting and Dashboard Requirements (`docs/source/v2/BKL-DOC-019_Reporting-and-Dashboard-Requirements.md`)
- DOC-015 - API Specification (`docs/source/v2/BKL-DOC-015_API-Specification.md`)
- DOC-011 - System Design Document (SDD) (`docs/source/v2/BKL-DOC-011_System-Design-Document-SDD.md`)
- DOC-009 - Wireframing Document (Wireframes) (`docs/source/v2/BKL-DOC-009_Wireframes.md`)
- DOC-008 - Information Architecture and Navigation (`docs/source/v2/BKL-DOC-008_Information-Architecture-and-Navigation.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-C10 - Corrections: manual entries, convert repeat, void/replace/move, authority and approvals

| Field | Value |
|---|---|
| Owner role | Backend Engineer (corrections) |
| Group lead | LEAD-C (Head of Backend Engineering) |
| Wave / status | 2 / Done (wave 3): API complete; correction/history web screens are WP-D work |
| Primary requirements | FR-045, FR-046, FR-047, FR-048, FR-049, FR-050, FR-053, FR-101, BR-ATT-021, BR-ATT-022, BR-ATT-023, BR-ATT-024, BR-ATT-025, BR-ATT-026, DATA-008, NFR-028, NFR-055, NFR-076 |
| Deferred among them | - |
| Supporting requirements | FR-052, BR-ATT-028 |
| Product modules | api:corrections, web:corrections, web:history |
| Owned files / modules | `apps/api/src/modules/corrections/` |
| Depends on | WP-C2, WP-F1 |
| Test cases (primary) | TC-COR-001, TC-COR-002, TC-COR-003, TC-COR-004, TC-COR-005, TC-COR-007, TC-COR-008, TC-DATA-006, TC-E2E-005, TC-NFR-021, TC-NFR-032, TC-OFF-004 |
| Test cases (supporting) | TC-BR-002, TC-COR-009 |
| Acceptance criteria | 1. Every correction is a new linked record with reason code and note; originals never overwritten<br>2. Authority matrix by role and record age (DEC-021) with different-person approval; single-staff self-approval flagged<br>3. Optimistic locking conflict on concurrent edits (409) |
| Notes | - |

Reading list:

- DOC-005 - Business Rules and Attendance State Specification (`docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md`)
- DOC-017 - Security, Privacy and Child Protection Specification (`docs/source/v2/BKL-DOC-017_Security-Privacy-and-Child-Protection.md`)
- DOC-006 - App Workflow, User Flows and Service Blueprint (`docs/source/v2/BKL-DOC-006_App-Workflow-User-Flows-and-Service-Blueprint.md`)
- DOC-015 - API Specification (`docs/source/v2/BKL-DOC-015_API-Specification.md`)
- DOC-027 - User Training and Operating Manuals (`docs/source/v2/BKL-DOC-027_User-Training-and-Operating-Manuals.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-C11 - Reporting periods, changed-after-reporting and paper fallback back-entry

| Field | Value |
|---|---|
| Owner role | Backend Engineer (corrections) |
| Group lead | LEAD-C (Head of Backend Engineering) |
| Wave / status | 3 / Done (wave 3): API complete; paper back-entry and period screens are WP-D work |
| Primary requirements | FR-051, FR-090, FR-105, BR-ATT-027, OPS-016 |
| Deferred among them | - |
| Supporting requirements | FR-050 |
| Product modules | api:corrections, api:reporting, web:corrections, web:reports |
| Owned files / modules | `apps/api/src/modules/corrections/ (periods.*, paper.*)` |
| Depends on | WP-C10 |
| Test cases (primary) | TC-COR-006, TC-FR-013, TC-OPS-013 |
| Test cases (supporting) | TC-COR-005 |
| Acceptance criteria | 1. Manual month lock; later corrections need approval and appear on the changed-after-reporting report<br>2. Paper back-entry checks for existing records and never silently creates a second record |
| Notes | - |

Reading list:

- DOC-005 - Business Rules and Attendance State Specification (`docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md`)
- DOC-019 - Reporting and Dashboard Requirements (`docs/source/v2/BKL-DOC-019_Reporting-and-Dashboard-Requirements.md`)
- DOC-026 - Pilot, Rollout and Change-Management Plan (`docs/source/v2/BKL-DOC-026_Pilot-Rollout-and-Change-Management-Plan.md`)
- DOC-027 - User Training and Operating Manuals (`docs/source/v2/BKL-DOC-027_User-Training-and-Operating-Manuals.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-C12 - Audit viewer and tamper evidence (hash chain, daily digest)

| Field | Value |
|---|---|
| Owner role | Backend Engineer (audit) |
| Group lead | LEAD-C (Head of Backend Engineering) |
| Wave / status | 2 / Partial (wave 14): per-center audit hash chains with per-chain digest heads and RLS (migrations 0160/0161, switched on with the audit-chains enable CLI after a full rollout; wave 14); FR-103/SEC-029 off-system digest copy is a log line only (no object-store/email target configured); audit viewer UI is WP-D8 |
| Primary requirements | FR-103, FR-104, DATA-009, NFR-050, SEC-015, SEC-029, BR-ATT-028 |
| Deferred among them | - |
| Supporting requirements | FR-102 |
| Product modules | api:audit, web:audit |
| Owned files / modules | `apps/api/src/modules/audit/` |
| Depends on | WP-F1 |
| Test cases (primary) | TC-AUD-001, TC-AUD-002, TC-AUD-003, TC-BR-002, TC-INT-005, TC-NFR-016, TC-UAT-003 |
| Test cases (supporting) | - |
| Acceptance criteria | 1. Hash chain verifies; daily digest stored off-database; gap/tamper detected in tests<br>2. Center Lead sees own center; Auditor all, read-only, may export only the audit log |
| Notes | - |

Reading list:

- DOC-017 - Security, Privacy and Child Protection Specification (`docs/source/v2/BKL-DOC-017_Security-Privacy-and-Child-Protection.md`)
- DOC-013 - Database Design and Entity Relationship Document (`docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md`)
- DOC-014 - Data Dictionary and Data Governance (`docs/source/v2/BKL-DOC-014_Data-Dictionary-and-Data-Governance.md`)
- DOC-045 - Backup Restoration and Disaster-Recovery Drill Runbook (`docs/source/v2/BKL-DOC-045_Backup-Restoration-and-DR-Drill-Runbook.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-C13 - History, search and daily reports (Daily Register, Unresolved, Corrections Log, Rejected Scans)

| Field | Value |
|---|---|
| Owner role | Backend Engineer (reporting) |
| Group lead | LEAD-C (Head of Backend Engineering) |
| Wave / status | 3 / Done (wave 3): API complete; TC-BK-007/TC-E2E-008 need staging; FR-091 (P2) deferred |
| Primary requirements | FR-041, FR-042, FR-043, FR-044, FR-084, FR-085, FR-086, FR-087, FR-091, NFR-008, UX-013 |
| Deferred among them | FR-091 |
| Supporting requirements | BR-ATT-012, BR-ATT-036 |
| Product modules | api:reporting, api:attendance, web:history, web:reports |
| Owned files / modules | `apps/api/src/modules/reporting/ (reports.*, history.*)` |
| Depends on | WP-C2, WP-C10 |
| Test cases (primary) | TC-BK-007, TC-DAY-001, TC-FR-006, TC-FR-012, TC-INT-006, TC-RPT-001, TC-RPT-002, TC-STF-003, TC-STF-004 |
| Test cases (supporting) | TC-DEP-001, TC-DEP-003, TC-RPT-003 |
| Acceptance criteria | 1. Visits and unique students shown separately; status and source per visit<br>2. 12-month history p95 <= 2 s; search < 1 s at 5,000 students in either script<br>3. FR-091 HQ aggregate view is P2 - not built (deferred) |
| Notes | FR-091 is phase P2 (deferred). |

Reading list:

- DOC-019 - Reporting and Dashboard Requirements (`docs/source/v2/BKL-DOC-019_Reporting-and-Dashboard-Requirements.md`)
- DOC-005 - Business Rules and Attendance State Specification (`docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md`)
- DOC-009 - Wireframing Document (Wireframes) (`docs/source/v2/BKL-DOC-009_Wireframes.md`)
- DOC-015 - API Specification (`docs/source/v2/BKL-DOC-015_API-Specification.md`)
- T12 - Research Track 12: Reporting Dashboard and Operational Analytics (`docs/source/research/12-Reporting-Dashboard-and-Operational-Analytics.txt`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-C14 - Monthly student summary, attendance-summaries API and safe exports

| Field | Value |
|---|---|
| Owner role | Backend Engineer (reporting) |
| Group lead | LEAD-C (Head of Backend Engineering) |
| Wave / status | 3 / Done (wave 16): FR-108 export instants (incl. monthly generated_at and About sheet) are ISO 8601 with the center offset; TC-BK-007/TC-E2E-008 need staging |
| Primary requirements | FR-088, FR-089, FR-115, API-019, API-020, DATA-021, DATA-024, NFR-009, SEC-009 |
| Deferred among them | - |
| Supporting requirements | BR-ATT-036, API-015 |
| Product modules | api:reporting, web:reports |
| Owned files / modules | `apps/api/src/modules/reporting/ (monthly.*, exports.*)` |
| Depends on | WP-C13 |
| Test cases (primary) | TC-API-004, TC-E2E-008, TC-INT-006, TC-PERF-006, TC-RPT-003, TC-RPT-004, TC-SEC-010 |
| Test cases (supporting) | TC-API-002, TC-RPT-001 |
| Acceptance criteria | 1. Monthly summary: attended days, sessions, total time from Closed sessions, unresolved, 'Provisional' flag, revision<br>2. Exports role-gated (MFA), logged, expiring, CSV UTF-8 with Bangla intact and formula injection neutralised |
| Notes | - |

Reading list:

- DOC-019 - Reporting and Dashboard Requirements (`docs/source/v2/BKL-DOC-019_Reporting-and-Dashboard-Requirements.md`)
- DOC-015 - API Specification (`docs/source/v2/BKL-DOC-015_API-Specification.md`)
- DOC-014 - Data Dictionary and Data Governance (`docs/source/v2/BKL-DOC-014_Data-Dictionary-and-Data-Governance.md`)
- DOC-052 - Bangla Localization and UX Content Specification (`docs/source/v2/BKL-DOC-052_Bangla-Localization-and-UX-Content-Spec.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-C15 - Privacy operations: data-subject requests, anonymisation, retention jobs, consent gate

| Field | Value |
|---|---|
| Owner role | Backend Engineer (privacy) |
| Group lead | LEAD-C (Head of Backend Engineering) |
| Wave / status | 3 / Partial (wave 15): FR-113/SEC-037 anonymisation also clears the personal symbol (record and merged duplicates; migration 0170 extends the one-way guard) and the access export includes it (wave 15); DATA-019 / BR-ATT-034 attendance archive is report-only until CNF-27 / OQ-016 decide target and period; purging is off by default (retention_purge_enabled) |
| Primary requirements | FR-113, DATA-019, NFR-057, NFR-060, NFR-061, NFR-109, OPS-027, SEC-037 |
| Deferred among them | - |
| Supporting requirements | FR-114, BR-ATT-034 |
| Product modules | api:privacy, web:privacy |
| Owned files / modules | `apps/api/src/modules/privacy/` |
| Depends on | WP-C5, WP-C12 |
| Test cases (primary) | TC-DATA-010, TC-FR-014, TC-NFR-022, TC-NFR-024, TC-NFR-025, TC-NFR-055, TC-OPS-024, TC-SEC-034 |
| Test cases (supporting) | TC-BR-004, TC-FR-015 |
| Acceptance criteria | 1. Access export for one student contains all their data and nothing about others<br>2. Retention periods configurable per data type; placeholders (attendance 3 y, audit 5 y, rejected scans 90 d) not hard-coded<br>3. Anonymisation removes name, keeps internal ID; no hard delete of students with attendance |
| Notes | - |

Reading list:

- DOC-050 - Privacy Impact Assessment and Child Data Protection Impact Assessment (`docs/source/v2/BKL-DOC-050_Privacy-Impact-Assessment-Child-DPIA.md`)
- DOC-014 - Data Dictionary and Data Governance (`docs/source/v2/BKL-DOC-014_Data-Dictionary-and-Data-Governance.md`)
- DOC-017 - Security, Privacy and Child Protection Specification (`docs/source/v2/BKL-DOC-017_Security-Privacy-and-Child-Protection.md`)
- DOC-013 - Database Design and Entity Relationship Document (`docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-C16 - Ops module: health, readiness, metrics and fleet view

| Field | Value |
|---|---|
| Owner role | Backend Engineer (ops) |
| Group lead | LEAD-C (Head of Backend Engineering) |
| Wave / status | 3 / Done (wave 4); TC-PERF-009 10-hour soak is a staging activity (5xx-ratio instrumentation built and tested) |
| Primary requirements | NFR-018, NFR-020, NFR-108 |
| Deferred among them | - |
| Supporting requirements | NFR-102, NFR-103 |
| Product modules | api:ops, web:devices |
| Owned files / modules | `apps/api/src/modules/ops/` |
| Depends on | WP-C8 |
| Test cases (primary) | TC-NFR-005, TC-NFR-054, TC-PERF-009 |
| Test cases (supporting) | TC-NFR-048, TC-NFR-049 |
| Acceptance criteria | 1. /health and /ready endpoints without personal data; per-center latency histograms p50/p95/p99<br>2. Capture availability computed from heartbeat and queue logs per center |
| Notes | - |

Reading list:

- DOC-024 - DevOps, Monitoring, Maintenance and Operations Runbook (`docs/source/v2/BKL-DOC-024_DevOps-Monitoring-Maintenance-and-Operations-Runbook.md`)
- DOC-018 - Non-Functional Requirements Specification (`docs/source/v2/BKL-DOC-018_Non-Functional-Requirements-NFR.md`)
- DOC-022 - Deployment and Infrastructure Plan (`docs/source/v2/BKL-DOC-022_Deployment-and-Infrastructure-Plan.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

## Group D - Frontend

Lead: **LEAD-D** (Head of Frontend Engineering). Owns the kiosk station PWA and the staff web app features, accessibility and responsive behaviour.

### WP-F3 - Web foundation: router, shell, API client, i18n hook, UI kit and design tokens

| Field | Value |
|---|---|
| Owner role | Frontend Platform Engineer |
| Group lead | LEAD-D (Head of Frontend Engineering) |
| Wave / status | 0 (foundation) / Done (foundation wave) |
| Primary requirements | UX-018, UX-019, UX-020, UX-025, UX-026, NFR-007, NFR-078, NFR-079, NFR-081, NFR-083, NFR-085, HW-014 |
| Deferred among them | - |
| Supporting requirements | UX-016, UX-017, NFR-077 |
| Product modules | web:app, web:shared |
| Owned files / modules | `apps/web/src/main.tsx`<br>`apps/web/src/app/`<br>`apps/web/src/shared/`<br>`apps/web/src/staff/routes.tsx` |
| Depends on | - |
| Test cases (primary) | TC-ACC-002, TC-ACC-004, TC-ACC-006, TC-HW-020, TC-NFR-003, TC-NFR-033, TC-NFR-034, TC-UX-005, TC-UX-008 |
| Test cases (supporting) | TC-IMP-002, TC-LOC-001, TC-UX-003, TC-UX-004 |
| Acceptance criteria | 1. Design tokens from DOC-010 s.4 with WCAG contrast; status never by colour alone<br>2. Staff UI usable at 1366x768, 10-inch tablet and phone; keyboard operable with visible focus |
| Notes | - |

Reading list:

- DOC-010 - UI Design System and Interaction Specification (`docs/source/v2/BKL-DOC-010_UI-Design-System-and-Interaction-Spec.md`)
- DOC-008 - Information Architecture and Navigation (`docs/source/v2/BKL-DOC-008_Information-Architecture-and-Navigation.md`)
- DOC-007 - Product and UX Design Document (PDD) (`docs/source/v2/BKL-DOC-007_Product-and-UX-Design-Document-PDD.md`)
- DOC-052 - Bangla Localization and UX Content Specification (`docs/source/v2/BKL-DOC-052_Bangla-Localization-and-UX-Content-Spec.md`)
- DOC-042 - Accessibility Testing Plan (`docs/source/v2/BKL-DOC-042_Accessibility-Testing-Plan.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-D1 - Station capture and child feedback (kiosk PWA states S0-S12)

| Field | Value |
|---|---|
| Owner role | Frontend Engineer (station) |
| Group lead | LEAD-D (Head of Frontend Engineering) |
| Wave / status | 1 / Partial (wave 17): FR-012 staff mode now needs the staff member's own sign-in (PIN dialog removed); offline staff mode / PIN fallback not built (BKL decision and a migration range needed); FR-034 symbol mode built with 20 provisional pictures (OQ-021 educator review); NFR-071, NFR-082, NFR-084, UX-007, UX-024 assisted scans and NFR-002 timing done (wave 17 evidence: target size, motion safety, sound-off incl. S7/S10, NFR-002 timing on the IndexedDB outbox; real-browser layout is the Playwright run); NFR-002 30 fps check on real hardware manual; stn.* Bangla drafts need native review (LOC-04); HIL and child-usability cases open; UX-016 staff panel keeps exactly one primary action (wave 15) |
| Primary requirements | FR-001, FR-002, FR-003, FR-007, FR-009, FR-011, FR-012, FR-023, FR-031, FR-032, FR-033, FR-034, FR-035, BR-ATT-016, BR-ATT-035, UX-001, UX-002, UX-003, UX-004, UX-005, UX-006, UX-007, UX-030, NFR-056, NFR-067, NFR-070, NFR-071, NFR-082, NFR-084, SEC-003, SEC-004 |
| Deferred among them | - |
| Supporting requirements | FR-010, UX-009, NFR-068, NFR-069 |
| Product modules | api:attendance (client), web:station |
| Owned files / modules | `apps/web/src/station/ (capture, feedback, screens)` |
| Depends on | WP-F3, WP-A2 |
| Test cases (primary) | TC-ARR-001, TC-BR-005, TC-CHD-001, TC-CHD-002, TC-CHD-003, TC-CHD-004, TC-CHD-005, TC-CHD-006, TC-CHD-007, TC-CHD-010, TC-CHD-012, TC-CHU-001, TC-CHU-002, TC-CHU-003, TC-CHU-004, TC-CHU-005, TC-CHU-006, TC-CHU-007, TC-CHU-008, TC-CHU-009, TC-CHU-010, TC-CHU-011, TC-CHU-012, TC-CHU-013, TC-CHU-014, TC-CHU-015, TC-DUP-003, TC-DUP-005, TC-HW-007, TC-HW-010, TC-HW-014, TC-HW-015, TC-INT-001, TC-NFR-030, TC-NFR-035, TC-OFF-002, TC-SEC-004, TC-UNK-001, TC-UNK-002 |
| Test cases (supporting) | TC-CHD-008, TC-FR-001 |
| Acceptance criteria | 1. Four feedback families only; short display name about 3 s in S3/S4 only; never time, duration, ID or list<br>2. Keyboard-wedge capture at page level with terminator, prefix/suffix strip, timeout, pattern validation, ~2 s debounce<br>3. Amber not red; sound < 1 s and optional; reduced motion honoured |
| Notes | - |

Reading list:

- DOC-007 - Product and UX Design Document (PDD) (`docs/source/v2/BKL-DOC-007_Product-and-UX-Design-Document-PDD.md`)
- DOC-009 - Wireframing Document (Wireframes) (`docs/source/v2/BKL-DOC-009_Wireframes.md`)
- DOC-010 - UI Design System and Interaction Specification (`docs/source/v2/BKL-DOC-010_UI-Design-System-and-Interaction-Spec.md`)
- DOC-052 - Bangla Localization and UX Content Specification (`docs/source/v2/BKL-DOC-052_Bangla-Localization-and-UX-Content-Spec.md`)
- DOC-016 - Scanner and Hardware Integration Specification (`docs/source/v2/BKL-DOC-016_Scanner-and-Hardware-Integration-Spec.md`)
- DOC-005 - Business Rules and Attendance State Specification (`docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md`)
- T13 - Research Track 13: Student Facing UX and Interaction Design (`docs/source/research/13-Student-Facing-UX-and-Interaction-Design.txt`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-D2 - Station durability and offline queue (IndexedDB outbox, roster cache, restart recovery)

| Field | Value |
|---|---|
| Owner role | Frontend Engineer (station offline) |
| Group lead | LEAD-D (Head of Frontend Engineering) |
| Wave / status | 1 / Done (wave 2); power-loss and bench resilience cases (TC-RES-003..007) need the HIL bench |
| Primary requirements | FR-004, FR-005, FR-006, FR-008, FR-096, FR-097, FR-098, BR-ATT-018, BR-ATT-019, DATA-023, NFR-002, NFR-013, NFR-024, NFR-026, NFR-027, NFR-030, NFR-031, NFR-036, NFR-091 |
| Deferred among them | - |
| Supporting requirements | FR-099, FR-100, BR-ATT-032 |
| Product modules | api:attendance (client), api:devices (client), web:station |
| Owned files / modules | `apps/web/src/station/ (outbox, roster, sync)`<br>`apps/web/src/shared/storage/` |
| Depends on | WP-D1, WP-C1, WP-C8 |
| Test cases (primary) | TC-CHD-004, TC-CHD-005, TC-CHD-011, TC-E2E-006, TC-E2E-007, TC-HW-016, TC-INT-002, TC-INT-003, TC-INT-007, TC-NFR-001, TC-NFR-010, TC-NFR-013, TC-OFF-001, TC-OFF-002, TC-OFF-003, TC-PIL-003, TC-RES-001, TC-RES-002, TC-RES-003, TC-RES-004, TC-RES-005, TC-RES-006, TC-RES-007, TC-RES-009, TC-RES-010, TC-RES-012 |
| Test cases (supporting) | TC-RES-016, TC-RES-017 |
| Acceptance criteria | 1. Success shown only after server commit or IndexedDB strict-durability write; else S9 'Not saved'<br>2. 3 s server wait then local confirm; 5 s without durable store -> S9 (CNF-30)<br>3. Queue survives browser/PC restart; sent events kept 7 days for resend; persistence requested and shown |
| Notes | - |

Reading list:

- DOC-011 - System Design Document (SDD) (`docs/source/v2/BKL-DOC-011_System-Design-Document-SDD.md`)
- DOC-016 - Scanner and Hardware Integration Specification (`docs/source/v2/BKL-DOC-016_Scanner-and-Hardware-Integration-Spec.md`)
- DOC-044 - Offline, Network, Power-Loss and Restart Resilience Test Plan (`docs/source/v2/BKL-DOC-044_Resilience-Test-Plan-Offline-Network-Power-Restart.md`)
- DOC-005 - Business Rules and Attendance State Specification (`docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md`)
- DOC-018 - Non-Functional Requirements Specification (`docs/source/v2/BKL-DOC-018_Non-Functional-Requirements-NFR.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-D3 - Station readiness, scanner modes (keyboard wedge, Web Serial), test card, diagnostics

| Field | Value |
|---|---|
| Owner role | Frontend Engineer (station devices) |
| Group lead | LEAD-D (Head of Frontend Engineering) |
| Wave / status | 2 / Done (wave 2); scanner programming and symbology cases need the HIL bench (WP-HI1) |
| Primary requirements | FR-080, HW-002, HW-003, HW-017, UX-011, NFR-096, OPS-020 |
| Deferred among them | - |
| Supporting requirements | FR-010, FR-081, BR-ATT-020, FR-009 |
| Product modules | api:devices (client), web:station, web:devices |
| Owned files / modules | `apps/web/src/station/ (readiness, web-serial, diagnostics)` |
| Depends on | WP-D1, WP-C8 |
| Test cases (primary) | TC-CHD-003, TC-HW-001, TC-HW-002, TC-HW-005, TC-HW-007, TC-HW-011, TC-HW-022, TC-INT-001, TC-NFR-042, TC-OPS-017, TC-RES-011, TC-STF-006 |
| Test cases (supporting) | TC-FR-001, TC-HW-010, TC-HW-013 |
| Acceptance criteria | 1. Keyboard mode shows 'Scan input ready / Last scan received hh:mm', never 'connected'<br>2. Web Serial mode (Chrome/Edge) shows true connect/disconnect; 'Copy diagnostics' contains no names |
| Notes | - |

Reading list:

- DOC-016 - Scanner and Hardware Integration Specification (`docs/source/v2/BKL-DOC-016_Scanner-and-Hardware-Integration-Spec.md`)
- DOC-043 - Scanner Hardware Bench-Test Protocol (`docs/source/v2/BKL-DOC-043_Scanner-Hardware-Bench-Test-Protocol.md`)
- DOC-024 - DevOps, Monitoring, Maintenance and Operations Runbook (`docs/source/v2/BKL-DOC-024_DevOps-Monitoring-Maintenance-and-Operations-Runbook.md`)
- DOC-009 - Wireframing Document (Wireframes) (`docs/source/v2/BKL-DOC-009_Wireframes.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-D4 - Staff Today screen (status strip, Needs attention, In the center now, activity)

| Field | Value |
|---|---|
| Owner role | Frontend Engineer (staff) |
| Group lead | LEAD-D (Head of Frontend Engineering) |
| Wave / status | 2 / Partial (wave 13): Today, Close the day, resolve panel, FR-040 pending-approval attention item, FR-100 unsent banner on every staff screen, TC-FR-005 activity link and the FR-062 incomplete-records count (wave 13) done; NFR-073 10 s median needs the DOC-038 usability task; 5 s p95 freshness not measured (TC-PERF-004 needs the performance environment) |
| Primary requirements | UX-010, UX-015, UX-021, FR-100, NFR-073 |
| Deferred among them | - |
| Supporting requirements | FR-036, FR-037, FR-038, FR-039, FR-040, UX-012, NFR-021, FR-055 |
| Product modules | web:today |
| Owned files / modules | `apps/web/src/staff/features/today/` |
| Depends on | WP-F3, WP-C9 |
| Test cases (primary) | TC-OFF-003, TC-RES-007, TC-RES-012, TC-STF-001, TC-UX-002, TC-UX-006 |
| Test cases (supporting) | TC-ARR-002, TC-E2E-001, TC-FR-005, TC-INT-004, TC-STF-002, TC-STF-005 |
| Acceptance criteria | 1. Four zones in fixed order; no modal pop-ups for live events; offline banner with unsent count<br>2. 'Is this student here?' answered in <= 10 s median |
| Notes | - |

Reading list:

- DOC-009 - Wireframing Document (Wireframes) (`docs/source/v2/BKL-DOC-009_Wireframes.md`)
- DOC-008 - Information Architecture and Navigation (`docs/source/v2/BKL-DOC-008_Information-Architecture-and-Navigation.md`)
- DOC-019 - Reporting and Dashboard Requirements (`docs/source/v2/BKL-DOC-019_Reporting-and-Dashboard-Requirements.md`)
- DOC-010 - UI Design System and Interaction Specification (`docs/source/v2/BKL-DOC-010_UI-Design-System-and-Interaction-Spec.md`)
- DOC-027 - User Training and Operating Manuals (`docs/source/v2/BKL-DOC-027_User-Training-and-Operating-Manuals.md`)
- T14 - Research Track 14: Staff and Administrative UX (`docs/source/research/14-Staff-and-Administrative-UX.txt`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-D5 - Staff history and corrections UI (side panel, undo, approvals, close the day)

| Field | Value |
|---|---|
| Owner role | Frontend Engineer (staff) |
| Group lead | LEAD-D (Head of Frontend Engineering) |
| Wave / status | 2 / Partial (wave 16): D-1 correction button label follows the server correction authority (BR-ATT-026/027, wave 16); history (with program filter), corrections panel, undo, approvals, close the day, review queue, periods and paper back-entry done; UX-024/TC-UX-007 done end to end (station PWA sends assisted since wave 13); NFR-074 30 s and UX-023 timings need usability task T3; TC-E2E-002/TC-BK-007 need staging; hist/cor/apr/cday/per/ppr/aud Bangla drafts need native review (LOC-04) |
| Primary requirements | FR-052, UX-014, UX-022, UX-023, UX-024, NFR-074 |
| Deferred among them | - |
| Supporting requirements | FR-042, FR-043, FR-044, FR-045, FR-046, FR-047, FR-048, FR-049, FR-050, FR-051, FR-053, FR-054, FR-055, FR-056, FR-105 |
| Product modules | web:history, web:corrections |
| Owned files / modules | `apps/web/src/staff/features/history/`<br>`apps/web/src/staff/features/corrections/` |
| Depends on | WP-F3, WP-C10, WP-C13 |
| Test cases (primary) | TC-COR-009, TC-E2E-002, TC-STF-005, TC-UX-001, TC-UX-007 |
| Test cases (supporting) | TC-BK-007, TC-COR-001, TC-COR-002, TC-COR-003, TC-COR-004, TC-COR-005, TC-COR-006, TC-COR-007, TC-COR-008, TC-DAY-001, TC-E2E-004, TC-E2E-005, TC-FR-006, TC-FR-013, TC-STF-004 |
| Acceptance criteria | 1. Missed scan corrected in <= 30 s and <= 5 actions; 10 s undo; confirmations for risky changes<br>2. Original evidence shown beside every correction |
| Notes | - |

Reading list:

- DOC-009 - Wireframing Document (Wireframes) (`docs/source/v2/BKL-DOC-009_Wireframes.md`)
- DOC-006 - App Workflow, User Flows and Service Blueprint (`docs/source/v2/BKL-DOC-006_App-Workflow-User-Flows-and-Service-Blueprint.md`)
- DOC-005 - Business Rules and Attendance State Specification (`docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md`)
- DOC-010 - UI Design System and Interaction Specification (`docs/source/v2/BKL-DOC-010_UI-Design-System-and-Interaction-Spec.md`)
- DOC-027 - User Training and Operating Manuals (`docs/source/v2/BKL-DOC-027_User-Training-and-Operating-Manuals.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-D6 - Staff students, codes and import UI

| Field | Value |
|---|---|
| Owner role | Frontend Engineer (staff) |
| Group lead | LEAD-D (Head of Frontend Engineering) |
| Wave / status | 2 / Done (wave 15): wave 15 added the FR-034 personal symbol picker in Add student / Edit details and the profile (provisional set, OQ-021; sym.* Bangla drafts LOC-04); UX-023 timings not measured, transfer/merge/program dialogs have no component tests, staff-admin Bangla drafts need native review (LOC-04) |
| Primary requirements | - (coordination package) |
| Deferred among them | - |
| Supporting requirements | FR-057, FR-058, FR-059, FR-060, FR-061, FR-062, FR-063, FR-064, FR-065, FR-066, FR-067, FR-068, FR-092, FR-093, FR-094, FR-095, UX-023 |
| Product modules | web:students, web:imports |
| Owned files / modules | `apps/web/src/staff/features/students/`<br>`apps/web/src/staff/features/imports/` |
| Depends on | WP-F3, WP-C5, WP-C6, WP-C7 |
| Test cases (primary) | - |
| Test cases (supporting) | TC-CRD-001, TC-CRD-002, TC-DEP-002, TC-E2E-009, TC-IMP-001, TC-IMP-002, TC-IMP-003, TC-STF-005, TC-STU-001, TC-STU-002, TC-STU-003, TC-STU-004, TC-UAT-002, TC-UNK-003, TC-UNK-004 |
| Acceptance criteria | 1. Add student in < 2 min with duplicate warning; link code by scanning in staff mode<br>2. Import dry-run preview of >= 500 rows with downloadable error report |
| Notes | - |

Reading list:

- DOC-009 - Wireframing Document (Wireframes) (`docs/source/v2/BKL-DOC-009_Wireframes.md`)
- DOC-046 - Student Data Import, Migration and Reconciliation Plan (`docs/source/v2/BKL-DOC-046_Student-Data-Import-Migration-and-Reconciliation-Plan.md`)
- DOC-008 - Information Architecture and Navigation (`docs/source/v2/BKL-DOC-008_Information-Architecture-and-Navigation.md`)
- DOC-052 - Bangla Localization and UX Content Specification (`docs/source/v2/BKL-DOC-052_Bangla-Localization-and-UX-Content-Spec.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-D7 - Staff reports and exports UI

| Field | Value |
|---|---|
| Owner role | Frontend Engineer (staff) |
| Group lead | LEAD-D (Head of Frontend Engineering) |
| Wave / status | 3 / Partial (wave 11): all six reports, print view, exports, export log, DOC-019 s.12 program filter and FR-090 changed-after-reporting list with student name/number and bounded export done; TC-E2E-008 and TC-COR-006 E2E need staging; rpt.* Bangla drafts need native review (LOC-04) |
| Primary requirements | - (coordination package) |
| Deferred among them | - |
| Supporting requirements | FR-084, FR-085, FR-086, FR-087, FR-088, FR-089, FR-090, NFR-009 |
| Product modules | web:reports |
| Owned files / modules | `apps/web/src/staff/features/reports/` |
| Depends on | WP-F3, WP-C13, WP-C14 |
| Test cases (primary) | - |
| Test cases (supporting) | TC-COR-006, TC-DAY-001, TC-E2E-008, TC-INT-006, TC-PERF-006, TC-RPT-001, TC-RPT-002, TC-RPT-003, TC-RPT-004 |
| Acceptance criteria | 1. Each report shows numerator/denominator, 'Provisional' flag and filters within scope; export MFA step-up |
| Notes | - |

Reading list:

- DOC-019 - Reporting and Dashboard Requirements (`docs/source/v2/BKL-DOC-019_Reporting-and-Dashboard-Requirements.md`)
- DOC-009 - Wireframing Document (Wireframes) (`docs/source/v2/BKL-DOC-009_Wireframes.md`)
- DOC-052 - Bangla Localization and UX Content Specification (`docs/source/v2/BKL-DOC-052_Bangla-Localization-and-UX-Content-Spec.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-D8 - Staff administration UI: center settings, users and roles, devices, audit, privacy

| Field | Value |
|---|---|
| Owner role | Frontend Engineer (staff admin) |
| Group lead | LEAD-D (Head of Frontend Engineering) |
| Wave / status | 2 / Partial (wave 5): settings, centers, users/roles and break-glass done (FR-069..073, FR-075..077); device screens FR-078..083 done (wave 6, hardware-bench TC-HW-013/TC-STF-006 not run); audit viewer FR-104 (filters, MFA export, chain verification, digests) done (wave 7); privacy screen FR-113 (requests, consent check, retention panel) and the Operations screen done (wave 9); FR-074 left to the app shell; NFR-046 account review tab and the named allowed_student_symbols editor done (wave 15; hq_viewer MFA enforcement awaits BKL, usr.audit.* Bangla drafts LOC-04) |
| Primary requirements | - (coordination package) |
| Deferred among them | - |
| Supporting requirements | FR-069, FR-070, FR-071, FR-072, FR-073, FR-074, FR-075, FR-076, FR-077, FR-078, FR-079, FR-081, FR-082, FR-083, FR-104, FR-113 |
| Product modules | web:settings, web:users, web:devices, web:audit, web:privacy |
| Owned files / modules | `apps/web/src/staff/features/settings/`<br>`apps/web/src/staff/features/users/`<br>`apps/web/src/staff/features/devices/`<br>`apps/web/src/staff/features/audit/`<br>`apps/web/src/staff/features/privacy/` |
| Depends on | WP-F3, WP-F1, WP-C8, WP-C12, WP-C15 |
| Test cases (primary) | - |
| Test cases (supporting) | TC-E2E-010, TC-FR-007, TC-FR-008, TC-FR-009, TC-FR-010, TC-FR-011, TC-FR-014, TC-HW-013, TC-SEC-001, TC-SEC-007, TC-SEC-008, TC-SEC-017, TC-STF-006, TC-STF-007, TC-STF-008, TC-UAT-003 |
| Acceptance criteria | 1. Per-center settings edit within HQ limits, versioned; device enrolment shows pairing code once |
| Notes | - |

Reading list:

- DOC-008 - Information Architecture and Navigation (`docs/source/v2/BKL-DOC-008_Information-Architecture-and-Navigation.md`)
- DOC-009 - Wireframing Document (Wireframes) (`docs/source/v2/BKL-DOC-009_Wireframes.md`)
- DOC-017 - Security, Privacy and Child Protection Specification (`docs/source/v2/BKL-DOC-017_Security-Privacy-and-Child-Protection.md`)
- DOC-016 - Scanner and Hardware Integration Specification (`docs/source/v2/BKL-DOC-016_Scanner-and-Hardware-Integration-Spec.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-D9 - Accessibility and responsive conformance (WCAG 2.2 AA, Bangla at 200%)

| Field | Value |
|---|---|
| Owner role | Frontend Accessibility Engineer |
| Group lead | LEAD-D (Head of Frontend Engineering) |
| Wave / status | 3 / Partial (final verification): axe WCAG A/AA, keyboard, reflow and Bangla shaping automated on 138 screen states (118 staff incl. 62 inner-panel states, 20 station; A11Y-06 closed), 0 violations in the final run; NVDA pass (TC-ACC-007) and manual DOC-042 checks need a person |
| Primary requirements | NFR-080, NFR-086 |
| Deferred among them | - |
| Supporting requirements | UX-018, UX-019, UX-020, UX-026, UX-027, NFR-079, NFR-081, NFR-083, NFR-085 |
| Product modules | web:(all staff features), web:station |
| Owned files / modules | `apps/web/src/shared/ui/ (a11y fixes, with WP-F3)` |
| Depends on | WP-F3 |
| Test cases (primary) | TC-ACC-001, TC-ACC-003, TC-ACC-005, TC-ACC-007, TC-ACC-008 |
| Test cases (supporting) | TC-ACC-002, TC-ACC-004, TC-ACC-006, TC-CHD-008, TC-NFR-034, TC-UX-005 |
| Acceptance criteria | 1. axe-core zero A/AA violations; manual keyboard and NVDA review; Bangla correct at 200% zoom |
| Notes | - |

Reading list:

- DOC-042 - Accessibility Testing Plan (`docs/source/v2/BKL-DOC-042_Accessibility-Testing-Plan.md`)
- DOC-010 - UI Design System and Interaction Specification (`docs/source/v2/BKL-DOC-010_UI-Design-System-and-Interaction-Spec.md`)
- DOC-052 - Bangla Localization and UX Content Specification (`docs/source/v2/BKL-DOC-052_Bangla-Localization-and-UX-Content-Spec.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

## Group E - Database

Lead: **LEAD-E** (Database Architect). Owns schema evolution, integrity constraints, RLS, indexing/capacity and synthetic data sets.

### WP-E1 - Data integrity, migrations governance, indexing and capacity review

| Field | Value |
|---|---|
| Owner role | Database Engineer |
| Group lead | LEAD-E (Database Architect) |
| Wave / status | 2 / Partial (wave 5): DATA-011 and OPS-003 done (schema-compat check per migration, rollback reads newer schema); NFR-066 thresholds Blocked - BKL decision pending |
| Primary requirements | DATA-011, OPS-003, NFR-066 |
| Deferred among them | - |
| Supporting requirements | DATA-012, DATA-013, NFR-005, NFR-008, OPS-021 |
| Product modules | api:(migrations) |
| Owned files / modules | `apps/api/migrations/ (review of new numbered files)`<br>`apps/api/src/core/db/ (with WP-F1)` |
| Depends on | WP-F1 |
| Test cases (primary) | TC-DUP-005, TC-INT-003, TC-NFR-029, TC-OPS-003 |
| Test cases (supporting) | TC-AUD-002, TC-OPS-018, TC-PERF-005, TC-SEC-002, TC-STF-003, TC-STF-004 |
| Acceptance criteria | 1. Integrity constraints (one Open session, departure after arrival, unique event ID) proven by tests<br>2. Expand-then-contract policy enforced; previous artifact deployable against new schema<br>3. Index plan meets NFR-005/NFR-008 at the large scenario |
| Notes | - |

Reading list:

- DOC-013 - Database Design and Entity Relationship Document (`docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md`)
- DOC-014 - Data Dictionary and Data Governance (`docs/source/v2/BKL-DOC-014_Data-Dictionary-and-Data-Governance.md`)
- DOC-012 - Technical Requirements Document (TRD) (`docs/source/v2/BKL-DOC-012_Technical-Requirements-Document-TRD.md`)
- DOC-039 - Performance and Load Testing Plan (`docs/source/v2/BKL-DOC-039_Performance-and-Load-Testing-Plan.md`)
- T17 - Research Track 17: Database Data Architecture and Attendance Integrity (`docs/source/research/17-Database-Data-Architecture-and-Attendance-Integrity.txt`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-E2 - Synthetic test data and large-scenario data sets

| Field | Value |
|---|---|
| Owner role | Test Data Engineer |
| Group lead | LEAD-E (Database Architect) |
| Wave / status | 1 / Done (wave 5; TC-TEST-006 scripted day made independent of the time of day in 78c29b2, tools 107/107 in the final run); H-1..H-6 volumes hypothetical until BKL confirms them; NFR-010 10-hour soak not run |
| Primary requirements | TEST-011, TEST-016, SEC-042 |
| Deferred among them | - |
| Supporting requirements | NFR-005, NFR-008, NFR-010 |
| Product modules | (process / documentation) |
| Owned files / modules | `apps/api/src/core/testing/ (factories, with WP-F1)`<br>`e2e/fixtures/`<br>`apps/api/scripts/synthetic-data/` |
| Depends on | WP-F1 |
| Test cases (primary) | TC-SEC-038, TC-TEST-006, TC-TEST-008 |
| Test cases (supporting) | TC-PERF-002, TC-PERF-005, TC-PERF-008, TC-STF-003, TC-STF-004 |
| Acceptance criteria | 1. Only synthetic data outside pilot/production; workloads H-1..H-6 reproducible from a seed<br>2. 50,000 synthetic credentials and 12 months of synthetic attendance for performance tests |
| Notes | - |

Reading list:

- DOC-035 - Test Environment and Test Data Management Plan (`docs/source/v2/BKL-DOC-035_Test-Environment-and-Test-Data-Management-Plan.md`)
- DOC-039 - Performance and Load Testing Plan (`docs/source/v2/BKL-DOC-039_Performance-and-Load-Testing-Plan.md`)
- DOC-046 - Student Data Import, Migration and Reconciliation Plan (`docs/source/v2/BKL-DOC-046_Student-Data-Import-Migration-and-Reconciliation-Plan.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

## Group F - Hardware and Integration

Lead: **LEAD-F** (Hardware and Device Integration Lead). Owns scanner selection/configuration evidence, station PC set-up and kiosk hardening, and the deferred companion agent.

### WP-HI1 - Scanner bench test, configuration sheets and approved-configuration record

| Field | Value |
|---|---|
| Owner role | Hardware Integration Engineer |
| Group lead | LEAD-F (Hardware and Device Integration Lead) |
| Wave / status | 2 / Blocked (DEP-001, DEP-006) |
| Primary requirements | HW-001, HW-004, HW-012, HW-013, HW-016, NFR-016, NFR-089, TEST-005 |
| Deferred among them | - |
| Supporting requirements | HW-002, HW-003, HW-017 |
| Product modules | web:station |
| Owned files / modules | `docs/hardware/`<br>`e2e/hardware/ (bench harness)` |
| Depends on | WP-D1, WP-D3 |
| Test cases (primary) | TC-HW-001, TC-HW-002, TC-HW-003, TC-HW-004, TC-HW-005, TC-HW-006, TC-HW-007, TC-HW-008, TC-HW-009, TC-HW-010, TC-HW-011, TC-HW-012, TC-HW-013, TC-HW-014, TC-HW-015, TC-HW-016, TC-HW-019, TC-PERF-010 |
| Test cases (supporting) | TC-CHD-003, TC-HW-022, TC-INT-001 |
| Acceptance criteria | 1. Bench test with >= 50 real worksheets x 10 scans; first-pass read rate recorded (target >= 98%)<br>2. Approved configuration record per model (firmware, mode, suffix, keyboard country, PC, OS, browser) |
| Notes | Cannot complete without real worksheets (DEP-001) and physical scanners; software harness can be built now. |

Reading list:

- DOC-016 - Scanner and Hardware Integration Specification (`docs/source/v2/BKL-DOC-016_Scanner-and-Hardware-Integration-Spec.md`)
- DOC-043 - Scanner Hardware Bench-Test Protocol (`docs/source/v2/BKL-DOC-043_Scanner-Hardware-Bench-Test-Protocol.md`)
- DOC-029 - Internal Cost Model and Bill of Quantities (BOQ) (`docs/source/v2/BKL-DOC-029_Internal-Cost-Model-and-BOQ.md`)
- DOC-005 - Business Rules and Attendance State Specification (`docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md`)
- T05 - Research Track 5: Bangladesh Hardware, Scanner and Peripheral Research (`docs/source/research/05 - Bangladesh Hardware, Scanner and Peripheral Research - BKL Student Attendance System.md`)
- T15 - Research Track 15: Scanner and Device Integration (`docs/source/research/15-Scanner-and-Device-Integration.txt`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-HI2 - Station PC set-up, kiosk hardening, placement and replacement procedure

| Field | Value |
|---|---|
| Owner role | Field Integration Engineer |
| Group lead | LEAD-F (Hardware and Device Integration Lead) |
| Wave / status | 2 / Partial (wave 8): procedures written (docs/station/); bench/HIL verification needs scanner model and PCs (DEP-001, DEP-006, OQ-023), drills need a pilot center (OQ-009), SEC-025 at-rest deviation needs BKL acceptance (XB-10) |
| Primary requirements | HW-005, HW-006, HW-007, HW-008, HW-009, HW-010, HW-011, HW-015, HW-019, HW-020, SEC-001, SEC-024, SEC-025, NFR-037, NFR-090, OPS-024, OPS-025, UX-008 |
| Deferred among them | - |
| Supporting requirements | HW-014, NFR-087 |
| Product modules | web:station |
| Owned files / modules | `docs/ops/station-setup/`<br>`infra/kiosk/` |
| Depends on | WP-D1, WP-D2 |
| Test cases (primary) | TC-BK-005, TC-CHD-009, TC-CHD-010, TC-HW-008, TC-HW-009, TC-HW-011, TC-HW-012, TC-HW-017, TC-HW-018, TC-HW-021, TC-HW-024, TC-NFR-037, TC-OPS-021, TC-OPS-022, TC-RES-004, TC-SEC-016, TC-SEC-027, TC-SEC-028, TC-UAT-004 |
| Test cases (supporting) | TC-HW-020, TC-NFR-036 |
| Acceptance criteria | 1. Kiosk OS account separate from staff account, English keyboard layout locked, no admin rights<br>2. Station or scanner swap in <= 30 min with spare and setup sheet, no code change |
| Notes | - |

Reading list:

- DOC-016 - Scanner and Hardware Integration Specification (`docs/source/v2/BKL-DOC-016_Scanner-and-Hardware-Integration-Spec.md`)
- DOC-022 - Deployment and Infrastructure Plan (`docs/source/v2/BKL-DOC-022_Deployment-and-Infrastructure-Plan.md`)
- DOC-017 - Security, Privacy and Child Protection Specification (`docs/source/v2/BKL-DOC-017_Security-Privacy-and-Child-Protection.md`)
- DOC-027 - User Training and Operating Manuals (`docs/source/v2/BKL-DOC-027_User-Training-and-Operating-Manuals.md`)
- DOC-026 - Pilot, Rollout and Change-Management Plan (`docs/source/v2/BKL-DOC-026_Pilot-Rollout-and-Change-Management-Plan.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-HI3 - Companion device agent (deferred, phase 3 trigger only)

| Field | Value |
|---|---|
| Owner role | Hardware Integration Engineer |
| Group lead | LEAD-F (Hardware and Device Integration Lead) |
| Wave / status | Deferred / Deferred (P3) |
| Primary requirements | HW-018 |
| Deferred among them | HW-018 |
| Supporting requirements | - |
| Product modules | (process / documentation) |
| Owned files / modules | - |
| Depends on | WP-HI1 |
| Test cases (primary) | TC-HW-023 |
| Test cases (supporting) | - |
| Acceptance criteria | 1. Built only if the pilot shows a trigger listed in HW-018 |
| Notes | Not in phase-one scope (IMP-020). |

Reading list:

- DOC-016 - Scanner and Hardware Integration Specification (`docs/source/v2/BKL-DOC-016_Scanner-and-Hardware-Integration-Spec.md`)
- DOC-011 - System Design Document (SDD) (`docs/source/v2/BKL-DOC-011_System-Design-Document-SDD.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

## Group G - Quality Assurance

Lead: **LEAD-G** (QA Architect). Owns the RTM, automated suites (unit/integration/E2E), performance, resilience, accessibility, usability and UAT.

### WP-G1 - Test strategy, RTM automation and core regression suite

| Field | Value |
|---|---|
| Owner role | QA Lead (automation) |
| Group lead | LEAD-G (QA Architect) |
| Wave / status | 1 / Partial (final verification 2026-12-03, re-run on HEAD d7df087): RTM gate rc=0 locally, 1865/1865 tests passing, 342/437 requirements with passing evidence, 0 failing, none lost, baseline refreshed 338 -> 342 IDs (NFR-030, NFR-083, NFR-085, UX-026), 8 core suites passing (restart 16/19, permission 4/4); a11y titles now spell out TC-ACC-001..008 for the RTM; TC-RES-013 backup alert blocked on BLK-01 and TC-RES-001 hardware/-004/-008 need bench or network shaping; no green CI run yet; TEST-004 HIL evidence manual; load-sensitive station tests TC-CHD-012/confirmTimingRun need robust rewrites (KI-25) |
| Primary requirements | TEST-001, TEST-002, TEST-003, TEST-004, NFR-097 |
| Deferred among them | - |
| Supporting requirements | TEST-002 |
| Product modules | (process / documentation) |
| Owned files / modules | `e2e/ (structure, helpers)`<br>`project-memory/tools/ (RTM grep, with WP-K1)` |
| Depends on | WP-K1, WP-F1 |
| Test cases (primary) | TC-NFR-043, TC-TEST-001, TC-TEST-002, TC-TEST-003, TC-TEST-004 |
| Test cases (supporting) | - |
| Acceptance criteria | 1. Every requirement has >= 1 test before G1; test names carry TC/requirement IDs<br>2. Core suites (arrival, departure, duplicate, unknown, correction, audit, restart, permission) on every build<br>3. Tests of unconfirmed rules marked 'Blocked - BKL decision pending' where expected results depend on BKL |
| Notes | - |

Reading list:

- DOC-020 - QA Strategy and Test Plan (`docs/source/v2/BKL-DOC-020_QA-Strategy-and-Test-Plan.md`)
- DOC-021 - Test Case Catalogue and Requirements Traceability Matrix (`docs/source/v2/BKL-DOC-021_Test-Case-Catalogue-and-RTM.md`)
- DOC-034 - Software Quality Assurance (SQA) Plan (`docs/source/v2/BKL-DOC-034_SQA-Plan.md`)
- DOC-037 - Regression Testing Plan (`docs/source/v2/BKL-DOC-037_Regression-Testing-Plan.md`)
- DOC-036 - Smoke and Sanity Test Checklist (`docs/source/v2/BKL-DOC-036_Smoke-and-Sanity-Test-Checklist.md`)
- T21 - Research Track 21: QA Testing and Product Validation (`docs/source/research/21-QA-Testing-and-Product-Validation.txt`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-G2 - End-to-end suites (Playwright): station and staff journeys

| Field | Value |
|---|---|
| Owner role | QA Engineer (E2E) |
| Group lead | LEAD-G (QA Architect) |
| Wave / status | 3 / Partial (final verification): 21 journeys incl. TC-DEP-002 two-codes and D-1 staff-departure (wave 16); 21/21 on HEAD d7df087 (22:45 UTC, 0 skipped; KI-28 resolved, NFR-079 and OPS-007 now tested); --list no longer overwrites the JSON report; keyboard-wedge emulation on Chromium (e2e/journeys); the HIL bench with a real scanner and a Windows power-cycle restart (TC-E2E-001/006/007), two leftover children plus the nightly close job (TC-E2E-004) and a month of history (TC-E2E-008) remain for staging |
| Primary requirements | - (coordination package) |
| Deferred among them | - |
| Supporting requirements | BIZ-001, BIZ-002, BIZ-003, BIZ-008, FR-001, FR-018, FR-020, FR-036, FR-037 |
| Product modules | web:station, web:today, web:history, web:corrections, web:reports |
| Owned files / modules | `e2e/station/`<br>`e2e/staff/` |
| Depends on | WP-D1, WP-D2, WP-D4, WP-D5 |
| Test cases (primary) | - |
| Test cases (supporting) | TC-ARR-001, TC-ARR-002, TC-DEP-001, TC-DEP-002, TC-DEP-003, TC-E2E-001, TC-E2E-006, TC-E2E-007, TC-PIL-001, TC-STF-001, TC-UAT-001, TC-UAT-004 |
| Acceptance criteria | 1. TC-E2E-* and journey TCs (ARR, DEP, DUP, UNK, COR) automated against a real API + PostgreSQL |
| Notes | - |

Reading list:

- DOC-021 - Test Case Catalogue and Requirements Traceability Matrix (`docs/source/v2/BKL-DOC-021_Test-Case-Catalogue-and-RTM.md`)
- DOC-020 - QA Strategy and Test Plan (`docs/source/v2/BKL-DOC-020_QA-Strategy-and-Test-Plan.md`)
- DOC-038 - User Acceptance Testing (UAT) Plan and Scripts (`docs/source/v2/BKL-DOC-038_UAT-Plan-and-Scripts.md`)
- DOC-009 - Wireframing Document (Wireframes) (`docs/source/v2/BKL-DOC-009_Wireframes.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-G3 - Performance and load testing

| Field | Value |
|---|---|
| Owner role | Performance Engineer |
| Group lead | LEAD-G (QA Architect) |
| Wave / status | 3 / Partial (wave 17): history list/search rewritten on index 0180 (12-month first page p95 about 15-20 ms, name search about 50 ms; NFR-008 met in lab, 3 years EXPLAIN only); lookup scenario (NFR-005 sequential p95 about 8 ms, 25 concurrent 52-60 ms, staging run open); NFR-004 commit profiler (COMMIT statement met in lab; whole scan transaction under stress p95 147 ms, not met); wave 14: F-1 fixed (Today p95 52 ms), F-2/R-1/R-2 fixed, F-3 fixed; the 500-simultaneous case still fails NFR-003 (p95 about 2.5 s; needs horizontal scaling); NFR-063/TC-PERF-007/008 only 25 centers x 12 months; NFR-007 INP and PERF-10 slow network not measured; soak shortened to 15 min |
| Primary requirements | NFR-001, NFR-010, NFR-063 |
| Deferred among them | - |
| Supporting requirements | NFR-003, NFR-004, NFR-005, NFR-006, NFR-007, NFR-008, NFR-009 |
| Product modules | (process / documentation) |
| Owned files / modules | `e2e/perf/` |
| Depends on | WP-E2, WP-C1, WP-C9 |
| Test cases (primary) | TC-PERF-001, TC-PERF-002, TC-PERF-007, TC-PERF-008 |
| Test cases (supporting) | TC-NFR-002, TC-NFR-003, TC-PERF-003, TC-PERF-004, TC-PERF-005, TC-PERF-006, TC-STF-002, TC-STF-003, TC-STF-004 |
| Acceptance criteria | 1. 30 scans/s for 15 min with 630 open dashboards; p95/p99 targets of NFR-001..NFR-009 reported |
| Notes | Load tool (k6/Locust) is not in the installed dependencies; record need or implement with Node built-ins. |

Reading list:

- DOC-039 - Performance and Load Testing Plan (`docs/source/v2/BKL-DOC-039_Performance-and-Load-Testing-Plan.md`)
- DOC-018 - Non-Functional Requirements Specification (`docs/source/v2/BKL-DOC-018_Non-Functional-Requirements-NFR.md`)
- DOC-021 - Test Case Catalogue and Requirements Traceability Matrix (`docs/source/v2/BKL-DOC-021_Test-Case-Catalogue-and-RTM.md`)
- T20 - Research Track 20: NFR and Reliability (`docs/source/research/20-NFR-and-Reliability.txt`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-G4 - Resilience testing: offline, network, power loss, restart

| Field | Value |
|---|---|
| Owner role | QA Engineer (resilience) |
| Group lead | LEAD-G (QA Architect) |
| Wave / status | 3 / Partial (final verification): e2e/resilience 10/10 on HEAD d7df087 (22:55 UTC; 50 power-cut trials, 30 cut before confirmation, 0 confirmed-but-missing; from-queue confirmation p95 7 ms); hardware power-loss bench (TEST-006 HIL, TC-HW-016) pending; NFR-030 2-hour outage not run (OQ-004); API-002 503+Retry-After on DB loss verified end to end (wave 16) |
| Primary requirements | TEST-006 |
| Deferred among them | - |
| Supporting requirements | NFR-013, NFR-024, NFR-030, BR-ATT-018, BR-ATT-019, FR-008, FR-096, FR-099 |
| Product modules | web:station |
| Owned files / modules | `e2e/resilience/` |
| Depends on | WP-D2, WP-C4 |
| Test cases (primary) | TC-RES-005, TC-RES-006 |
| Test cases (supporting) | TC-CHD-004, TC-CHD-011, TC-E2E-006, TC-E2E-007, TC-HW-016, TC-INT-007, TC-NFR-010, TC-OFF-001, TC-PIL-003, TC-RES-001, TC-RES-002, TC-RES-003, TC-RES-007, TC-RES-016, TC-RES-017 |
| Acceptance criteria | 1. Power cut during write and within 1 s after confirmation, each >= 20 times; zero confirmed-but-missing events |
| Notes | - |

Reading list:

- DOC-044 - Offline, Network, Power-Loss and Restart Resilience Test Plan (`docs/source/v2/BKL-DOC-044_Resilience-Test-Plan-Offline-Network-Power-Restart.md`)
- DOC-018 - Non-Functional Requirements Specification (`docs/source/v2/BKL-DOC-018_Non-Functional-Requirements-NFR.md`)
- DOC-021 - Test Case Catalogue and Requirements Traceability Matrix (`docs/source/v2/BKL-DOC-021_Test-Case-Catalogue-and-RTM.md`)
- T10 - Research Track 10: Exception Edge Case and Failure Mode (`docs/source/research/10-Exception-Edge-Case-and-Failure-Mode.txt`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-G5 - Accessibility testing (automated and manual)

| Field | Value |
|---|---|
| Owner role | QA Engineer (accessibility) |
| Group lead | LEAD-G (QA Architect) |
| Wave / status | 3 / Partial (final verification): automated suite 24/24 on HEAD d7df087 (23:01 UTC; 138 screen states, 0 axe A/AA violations, gate script pass, 3,014 keyboard stops), wired into CI job a11y with the zero-violation gate (a11y-gate.mts, TC-ACC-001); no GitHub run yet; NVDA (TC-ACC-007) and manual DOC-042 checklist need a person |
| Primary requirements | TEST-010 |
| Deferred among them | - |
| Supporting requirements | NFR-080, NFR-083, NFR-085, NFR-086 |
| Product modules | web:(all staff features) |
| Owned files / modules | `e2e/a11y/` |
| Depends on | WP-D9 |
| Test cases (primary) | TC-ACC-001 |
| Test cases (supporting) | TC-ACC-002, TC-ACC-003, TC-ACC-005, TC-ACC-006, TC-ACC-007, TC-ACC-008 |
| Acceptance criteria | 1. axe-core (@axe-core/playwright) in CI with zero A/AA violations; manual checklist recorded |
| Notes | - |

Reading list:

- DOC-042 - Accessibility Testing Plan (`docs/source/v2/BKL-DOC-042_Accessibility-Testing-Plan.md`)
- DOC-021 - Test Case Catalogue and Requirements Traceability Matrix (`docs/source/v2/BKL-DOC-021_Test-Case-Catalogue-and-RTM.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-G6 - Child and staff usability study protocols and instrumentation

| Field | Value |
|---|---|
| Owner role | UX Researcher |
| Group lead | LEAD-G (QA Architect) |
| Wave / status | 4 / Blocked (needs BKL centers, guardian permission) |
| Primary requirements | TEST-008, TEST-009, NFR-068, NFR-069, NFR-075 |
| Deferred among them | - |
| Supporting requirements | NFR-072, NFR-073, NFR-074 |
| Product modules | web:station, web:today |
| Owned files / modules | `docs/qa/usability/` |
| Depends on | WP-D1, WP-D4 |
| Test cases (primary) | TC-CHU-001, TC-CHU-002, TC-CHU-003, TC-CHU-004, TC-CHU-005, TC-CHU-006, TC-CHU-007, TC-CHU-008, TC-CHU-009, TC-CHU-010, TC-CHU-011, TC-CHU-012, TC-CHU-013, TC-CHU-014, TC-CHU-015, TC-NFR-031, TC-TEST-005 |
| Test cases (supporting) | TC-E2E-002, TC-HW-006, TC-STF-001 |
| Acceptance criteria | 1. Two rounds each with written guardian permission and child assent; findings never invented (DOC-041/053 empty until run) |
| Notes | - |

Reading list:

- DOC-041 - Child Usability Testing Plan and Findings Template (`docs/source/v2/BKL-DOC-041_Child-Usability-Testing-Plan-and-Findings-Template.md`)
- DOC-053 - UX Research Synthesis and Usability Findings Report (`docs/source/v2/BKL-DOC-053_UX-Research-Synthesis-and-Usability-Findings-Report.md`)
- DOC-038 - User Acceptance Testing (UAT) Plan and Scripts (`docs/source/v2/BKL-DOC-038_UAT-Plan-and-Scripts.md`)
- DOC-042 - Accessibility Testing Plan (`docs/source/v2/BKL-DOC-042_Accessibility-Testing-Plan.md`)
- T02 - Research Track 2: Stakeholder User and Child Behaviour (`docs/source/research/02-Stakeholder-User-and-Child-Behaviour.txt`)
- T03 - Research Track 3: Child Centric UX Accessibility and Safeguarding (`docs/source/research/03-Child-Centric-UX-Accessibility-and-Safeguarding.txt`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-G7 - UAT scripts, pilot reconciliation tooling and parallel paper record

| Field | Value |
|---|---|
| Owner role | QA Lead (UAT) |
| Group lead | LEAD-G (QA Architect) |
| Wave / status | 4 / Partial (wave 10): UAT scripts, paper register, reconciliation and peak-interval tools ready (tools/pilot); running UAT/pilot (TC-UAT-001, TC-PIL-001, NFR-072/TC-HW-006) needs BKL testers (OQ-043), the pilot month and the HIL bench |
| Primary requirements | TEST-014, TEST-015, OPS-028, NFR-072 |
| Deferred among them | - |
| Supporting requirements | NFR-015, BIZ-001, BIZ-002, BIZ-003, BIZ-004, BIZ-005, BIZ-006, BIZ-007, BIZ-008, BIZ-009, BIZ-010, BIZ-011, BIZ-012 |
| Product modules | (process / documentation) |
| Owned files / modules | `docs/qa/uat/`<br>`apps/api/scripts/reconciliation/` |
| Depends on | WP-C13, WP-C14 |
| Test cases (primary) | TC-HW-006, TC-PIL-001, TC-UAT-001 |
| Test cases (supporting) | TC-ARR-001, TC-E2E-001, TC-E2E-002, TC-E2E-004, TC-E2E-005, TC-E2E-006, TC-E2E-007, TC-E2E-008, TC-E2E-010, TC-PIL-002, TC-PIL-003, TC-UAT-002, TC-UAT-003, TC-UAT-004 |
| Acceptance criteria | 1. UAT executed by BKL users with signed approval per role (G5 evidence)<br>2. Daily system-vs-paper reconciliation for two weeks, then weekly and at month end |
| Notes | - |

Reading list:

- DOC-038 - User Acceptance Testing (UAT) Plan and Scripts (`docs/source/v2/BKL-DOC-038_UAT-Plan-and-Scripts.md`)
- DOC-026 - Pilot, Rollout and Change-Management Plan (`docs/source/v2/BKL-DOC-026_Pilot-Rollout-and-Change-Management-Plan.md`)
- DOC-049 - Test Execution, Test Summary and QA Sign-Off Templates (`docs/source/v2/BKL-DOC-049_Test-Execution-Summary-and-QA-Sign-Off-Templates.md`)
- DOC-047 - Defect Management and Severity Policy (`docs/source/v2/BKL-DOC-047_Defect-Management-and-Severity-Policy.md`)
- DOC-028 - Project Implementation Plan (`docs/source/v2/BKL-DOC-028_Project-Implementation-Plan.md`)
- T23 - Research Track 23: Pilot Rollout and Change Management (`docs/source/research/23-Pilot-Rollout-and-Change-Management.txt`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-G8 - Smoke/sanity checklists and supported-configuration matrix

| Field | Value |
|---|---|
| Owner role | QA Engineer (release) |
| Group lead | LEAD-G (QA Architect) |
| Wave / status | 4 / Partial (wave 10): smoke SMK-01..10 automated, matrix automated rows pass (D-2 phone overflow fixed); NFR-087 needs the 9 pairwise hardware-bench runs and the device survey (OQ-023); SMK-11/12 manual |
| Primary requirements | NFR-087 |
| Deferred among them | - |
| Supporting requirements | NFR-092, NFR-094 |
| Product modules | (process / documentation) |
| Owned files / modules | `e2e/smoke/`<br>`docs/qa/smoke/` |
| Depends on | WP-I1, WP-HI2 |
| Test cases (primary) | TC-NFR-036 |
| Test cases (supporting) | TC-NFR-038, TC-NFR-040 |
| Acceptance criteria | 1. Smoke suite runs after every deployment; compatibility matrix after device survey (OQ-023) |
| Notes | - |

Reading list:

- DOC-036 - Smoke and Sanity Test Checklist (`docs/source/v2/BKL-DOC-036_Smoke-and-Sanity-Test-Checklist.md`)
- DOC-035 - Test Environment and Test Data Management Plan (`docs/source/v2/BKL-DOC-035_Test-Environment-and-Test-Data-Management-Plan.md`)
- DOC-048 - Release and Go-Live Readiness Checklist (`docs/source/v2/BKL-DOC-048_Release-and-Go-Live-Readiness-Checklist.md`)
- DOC-037 - Regression Testing Plan (`docs/source/v2/BKL-DOC-037_Regression-Testing-Plan.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

## Group H - Security and Reliability

Lead: **LEAD-H** (Security and Reliability Lead). Owns application security, authorization matrix, privacy/child-protection controls, backup/DR and incident response.

### WP-H1 - Application security hardening and security test suite

| Field | Value |
|---|---|
| Owner role | Application Security Engineer |
| Group lead | LEAD-H (Security and Reliability Lead) |
| Wave / status | 3 / Partial (wave 6): suite done (222 tests); SEC-028 alert rules missing (ops, O-06); NFR-052 dependency findings D-01 zod / D-02 uuid need package updates; SEC-032/NFR-054 external pen test; TEST-013 no SAST/DAST tool; SEC-023 edge rate limiting is infrastructure |
| Primary requirements | SEC-008, SEC-017, SEC-018, SEC-023, SEC-028, SEC-030, SEC-032, SEC-033, SEC-034, SEC-038, NFR-052, NFR-053, NFR-054, NFR-058, NFR-059, NFR-100, TEST-013 |
| Deferred among them | SEC-033, SEC-034 |
| Supporting requirements | API-011, API-017, API-018, SEC-004 |
| Product modules | api:core (http, logging) |
| Owned files / modules | `e2e/security/`<br>`apps/api/src/core/http/ (headers/CSP, with WP-F1)` |
| Depends on | WP-F1 |
| Test cases (primary) | TC-AUD-001, TC-NFR-018, TC-NFR-019, TC-NFR-020, TC-NFR-023, TC-NFR-046, TC-SEC-009, TC-SEC-014, TC-SEC-015, TC-SEC-020, TC-SEC-023, TC-SEC-026, TC-SEC-030, TC-SEC-031, TC-SEC-035, TC-TEST-007 |
| Test cases (supporting) | TC-OFF-002, TC-SEC-004, TC-UNK-002 |
| Acceptance criteria | 1. ASVS 5.0 L1 + selected L2 checklist; SAST/dependency/secret scanning in CI; CSP and CSRF verified<br>2. No names or full codes in logs or error pages (log sampling test)<br>3. SEC-033/SEC-034 are P3 (deferred); penetration test before national rollout (P1P) is external |
| Notes | - |

Reading list:

- DOC-017 - Security, Privacy and Child Protection Specification (`docs/source/v2/BKL-DOC-017_Security-Privacy-and-Child-Protection.md`)
- DOC-040 - Security Testing Plan (`docs/source/v2/BKL-DOC-040_Security-Testing-Plan.md`)
- DOC-015 - API Specification (`docs/source/v2/BKL-DOC-015_API-Specification.md`)
- DOC-050 - Privacy Impact Assessment and Child Data Protection Impact Assessment (`docs/source/v2/BKL-DOC-050_Privacy-Impact-Assessment-Child-DPIA.md`)
- T19 - Research Track 19: Security Privacy and Threat Model (`docs/source/research/19-Security-Privacy-and-Threat-Model.txt`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-H2 - Authorization matrix test (role x endpoint x own/other center)

| Field | Value |
|---|---|
| Owner role | Security Test Engineer |
| Group lead | LEAD-H (Security and Reliability Lead) |
| Wave / status | 2 / Done (wave 6) |
| Primary requirements | TEST-007 |
| Deferred among them | - |
| Supporting requirements | NFR-049, NFR-055, SEC-006, API-005, API-006, FR-072, NFR-048 |
| Product modules | (process / documentation) |
| Owned files / modules | `apps/api/src/core/testing/authz-matrix/ (with WP-F1)`<br>`e2e/security/authz/` |
| Depends on | WP-F1, WP-C8 |
| Test cases (primary) | TC-SEC-001 |
| Test cases (supporting) | TC-COR-005, TC-INT-008, TC-NFR-015, TC-NFR-021, TC-SEC-002, TC-SEC-003 |
| Acceptance criteria | 1. Matrix runs on every build with zero unexpected allows; new endpoints fail CI until listed |
| Notes | - |

Reading list:

- DOC-017 - Security, Privacy and Child Protection Specification (`docs/source/v2/BKL-DOC-017_Security-Privacy-and-Child-Protection.md`)
- DOC-040 - Security Testing Plan (`docs/source/v2/BKL-DOC-040_Security-Testing-Plan.md`)
- DOC-008 - Information Architecture and Navigation (`docs/source/v2/BKL-DOC-008_Information-Architecture-and-Navigation.md`)
- DOC-015 - API Specification (`docs/source/v2/BKL-DOC-015_API-Specification.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-H3 - Privacy and child-protection compliance pack (DPIA support, notices, consent, hosting approval)

| Field | Value |
|---|---|
| Owner role | Privacy Engineer |
| Group lead | LEAD-H (Security and Reliability Lead) |
| Wave / status | 3 / Partial (wave 8): docs/privacy/ pack done (DPIA inventory covers every migration table); SEC-031/035/036/040/041/044, NFR-057/062 blocked on counsel/BKL decisions XB-01..XB-11 |
| Primary requirements | SEC-031, SEC-035, SEC-036, SEC-039, SEC-040, SEC-041, SEC-043, SEC-044, NFR-062 |
| Deferred among them | - |
| Supporting requirements | NFR-056, NFR-057, SEC-003 |
| Product modules | (process / documentation) |
| Owned files / modules | `docs/privacy/` |
| Depends on | WP-C15 |
| Test cases (primary) | TC-NFR-026, TC-SEC-019, TC-SEC-032, TC-SEC-033, TC-SEC-036, TC-SEC-037, TC-SEC-039, TC-STU-001 |
| Test cases (supporting) | TC-CHD-002, TC-NFR-022 |
| Acceptance criteria | 1. Evidence pack per control; items needing counsel/BKL tracked as external blockers, never self-certified |
| Notes | - |

Reading list:

- DOC-050 - Privacy Impact Assessment and Child Data Protection Impact Assessment (`docs/source/v2/BKL-DOC-050_Privacy-Impact-Assessment-Child-DPIA.md`)
- DOC-017 - Security, Privacy and Child Protection Specification (`docs/source/v2/BKL-DOC-017_Security-Privacy-and-Child-Protection.md`)
- DOC-054 - Incident Response and Security Incident Playbook (`docs/source/v2/BKL-DOC-054_Incident-Response-and-Security-Incident-Playbook.md`)
- DOC-014 - Data Dictionary and Data Governance (`docs/source/v2/BKL-DOC-014_Data-Dictionary-and-Data-Governance.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-H4 - Backup, PITR and restore drills

| Field | Value |
|---|---|
| Owner role | Site Reliability Engineer (data) |
| Group lead | LEAD-H (Security and Reliability Lead) |
| Wave / status | 3 / Partial (wave 4): NFR-039 / OPS-009 off-site bucket and the real-host drill (TC-BK-011, TC-RES-014) wait on OQ-031 (hosting); off-site copy enforced in code |
| Primary requirements | NFR-033, NFR-034, NFR-038, NFR-039, NFR-040, NFR-041, NFR-042, NFR-043, NFR-044, NFR-107, OPS-008, OPS-009, OPS-010, SEC-026, SEC-027, TEST-012 |
| Deferred among them | - |
| Supporting requirements | NFR-035 |
| Product modules | (process / documentation) |
| Owned files / modules | `infra/backup/`<br>`docs/ops/restore/` |
| Depends on | WP-I2 |
| Test cases (primary) | TC-BK-001, TC-BK-002, TC-BK-003, TC-BK-004, TC-BK-006, TC-BK-008, TC-BK-009, TC-BK-010, TC-BK-011, TC-NFR-053, TC-OPS-008, TC-RES-013, TC-RES-014, TC-SEC-018, TC-SEC-029 |
| Test cases (supporting) | TC-NFR-012 |
| Acceptance criteria | 1. Nightly encrypted dump off-host, 35/12/12 retention configurable; restore drill reconciles counts and verifies hash chain<br>2. RPO 15 min / RTO 4 h proposals measured in drills (not guaranteed until BKL approves OQ-033) |
| Notes | - |

Reading list:

- DOC-023 - Backup and Disaster Recovery Plan (`docs/source/v2/BKL-DOC-023_Backup-and-Disaster-Recovery-Plan.md`)
- DOC-045 - Backup Restoration and Disaster-Recovery Drill Runbook (`docs/source/v2/BKL-DOC-045_Backup-Restoration-and-DR-Drill-Runbook.md`)
- DOC-022 - Deployment and Infrastructure Plan (`docs/source/v2/BKL-DOC-022_Deployment-and-Infrastructure-Plan.md`)
- DOC-024 - DevOps, Monitoring, Maintenance and Operations Runbook (`docs/source/v2/BKL-DOC-024_DevOps-Monitoring-Maintenance-and-Operations-Runbook.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-H5 - Incident response and security event alerting

| Field | Value |
|---|---|
| Owner role | Security Operations Engineer |
| Group lead | LEAD-H (Security and Reliability Lead) |
| Wave / status | 4 / Done (wave 4); tabletop rehearsal and the P1 restore drill are BKL operational activities |
| Primary requirements | NFR-035 |
| Deferred among them | - |
| Supporting requirements | SEC-028, SEC-044 |
| Product modules | (process / documentation) |
| Owned files / modules | `docs/ops/incident/` |
| Depends on | WP-I3 |
| Test cases (primary) | TC-NFR-012 |
| Test cases (supporting) | TC-AUD-001, TC-SEC-019 |
| Acceptance criteria | 1. Playbook steps rehearsed in a tabletop; P1 center restore within 4 business hours in drill |
| Notes | - |

Reading list:

- DOC-054 - Incident Response and Security Incident Playbook (`docs/source/v2/BKL-DOC-054_Incident-Response-and-Security-Incident-Playbook.md`)
- DOC-024 - DevOps, Monitoring, Maintenance and Operations Runbook (`docs/source/v2/BKL-DOC-024_DevOps-Monitoring-Maintenance-and-Operations-Runbook.md`)
- DOC-025 - Support Model, SLA and Responsibility Matrix (`docs/source/v2/BKL-DOC-025_Support-Model-SLA-and-Responsibility-Matrix.md`)
- DOC-047 - Defect Management and Severity Policy (`docs/source/v2/BKL-DOC-047_Defect-Management-and-Severity-Policy.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

## Group I - DevOps

Lead: **LEAD-I** (DevOps and SRE Lead). Owns CI/CD, environments and hosting portability, monitoring/alerting and the station update channel.

### WP-I1 - CI/CD pipeline and release mechanics

| Field | Value |
|---|---|
| Owner role | DevOps Engineer |
| Group lead | LEAD-I (DevOps and SRE Lead) |
| Wave / status | 1 / Partial (wave 16): a11y/journeys/resilience jobs, typed a11y gate and R-2 env-file test (ops job) added (wave 16), actionlint not run locally; docs/OpenAPI/reference and release-notes checks in CI and release.yml, merge_group trigger; OPS-002 hosted deploy step blocked on OQ-031 (no host chosen); rolling deploy/rollback rehearsed in CI |
| Primary requirements | OPS-001, OPS-002, OPS-004, NFR-023, NFR-093 |
| Deferred among them | - |
| Supporting requirements | NFR-097, FR-109 |
| Product modules | (process / documentation) |
| Owned files / modules | `.github/workflows/`<br>`infra/ci/` |
| Depends on | WP-F1, WP-F3 |
| Test cases (primary) | TC-NFR-007, TC-NFR-039, TC-OPS-001, TC-OPS-002, TC-OPS-004 |
| Test cases (supporting) | TC-INT-008, TC-NFR-043 |
| Acceptance criteria | 1. Pipeline: lint, typecheck, unit, integration against PostgreSQL, OpenAPI drift, build, E2E; manual production approval; rollback <= 15 min |
| Notes | - |

Reading list:

- DOC-022 - Deployment and Infrastructure Plan (`docs/source/v2/BKL-DOC-022_Deployment-and-Infrastructure-Plan.md`)
- DOC-024 - DevOps, Monitoring, Maintenance and Operations Runbook (`docs/source/v2/BKL-DOC-024_DevOps-Monitoring-Maintenance-and-Operations-Runbook.md`)
- DOC-012 - Technical Requirements Document (TRD) (`docs/source/v2/BKL-DOC-012_Technical-Requirements-Document-TRD.md`)
- DOC-037 - Regression Testing Plan (`docs/source/v2/BKL-DOC-037_Regression-Testing-Plan.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-I2 - Containerisation, environments, hosting portability and infrastructure hardening

| Field | Value |
|---|---|
| Owner role | Infrastructure Engineer |
| Group lead | LEAD-I (DevOps and SRE Lead) |
| Wave / status | 2 / Done (wave 16): R-2 .env.example lists every envSchema variable, checked in CI (env-files.test.mts); OPS-012 key/pepper rotation tooling (rotate-keys, migration 0130) added; the edge serves the web build from the release image instead of the API (deviation); region-agnostic IaC waits on OQ-031; secrets manager and two named key holders BKL-pending (OQ-034, SEC-022 partial) |
| Primary requirements | SEC-019, SEC-021, SEC-022, OPS-012, OPS-013, OPS-014, NFR-019, NFR-022, OPS-005 |
| Deferred among them | - |
| Supporting requirements | NFR-045, NFR-051 |
| Product modules | (process / documentation) |
| Owned files / modules | `infra/Dockerfile`<br>`infra/compose/`<br>`infra/iac/` |
| Depends on | WP-I1 |
| Test cases (primary) | TC-NFR-004, TC-NFR-006, TC-OPS-005, TC-OPS-010, TC-OPS-011, TC-SEC-012, TC-SEC-013, TC-SEC-024 |
| Test cases (supporting) | TC-NFR-017 |
| Acceptance criteria | 1. One Docker image (API serves web assets); compose for local/staging; region-agnostic IaC (hosting region is a BKL decision, OQ-031) |
| Notes | - |

Reading list:

- DOC-022 - Deployment and Infrastructure Plan (`docs/source/v2/BKL-DOC-022_Deployment-and-Infrastructure-Plan.md`)
- DOC-012 - Technical Requirements Document (TRD) (`docs/source/v2/BKL-DOC-012_Technical-Requirements-Document-TRD.md`)
- DOC-023 - Backup and Disaster Recovery Plan (`docs/source/v2/BKL-DOC-023_Backup-and-Disaster-Recovery-Plan.md`)
- DOC-017 - Security, Privacy and Child Protection Specification (`docs/source/v2/BKL-DOC-017_Security-Privacy-and-Child-Protection.md`)
- T06 - Research Track 6: Bangladesh Infrastructure, Hosting, Database and Compliance Research (`docs/source/research/06 - Bangladesh Infrastructure, Hosting, Database and Compliance Research - BKL Student Attendance System.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-I3 - Monitoring, alerting and synthetic checks

| Field | Value |
|---|---|
| Owner role | Site Reliability Engineer |
| Group lead | LEAD-I (DevOps and SRE Lead) |
| Wave / status | 3 / Done (wave 4) |
| Primary requirements | OPS-006, OPS-007, OPS-011, OPS-022, NFR-064, NFR-101, NFR-102, NFR-103 |
| Deferred among them | - |
| Supporting requirements | NFR-104, NFR-105, NFR-106, NFR-107, NFR-108 |
| Product modules | api:ops |
| Owned files / modules | `infra/monitoring/` |
| Depends on | WP-C16, WP-I2 |
| Test cases (primary) | TC-NFR-027, TC-NFR-047, TC-NFR-048, TC-NFR-049, TC-OPS-006, TC-OPS-007, TC-OPS-009, TC-OPS-019 |
| Test cases (supporting) | TC-NFR-050, TC-NFR-051, TC-NFR-052, TC-NFR-053, TC-NFR-054 |
| Acceptance criteria | 1. External health check every minute; synthetic scan every 5 min in operating hours; symptom-based paging |
| Notes | - |

Reading list:

- DOC-024 - DevOps, Monitoring, Maintenance and Operations Runbook (`docs/source/v2/BKL-DOC-024_DevOps-Monitoring-Maintenance-and-Operations-Runbook.md`)
- DOC-018 - Non-Functional Requirements Specification (`docs/source/v2/BKL-DOC-018_Non-Functional-Requirements-NFR.md`)
- DOC-025 - Support Model, SLA and Responsibility Matrix (`docs/source/v2/BKL-DOC-025_Support-Model-SLA-and-Responsibility-Matrix.md`)
- T22 - Research Track 22: DevOps Monitoring Backup and Support (`docs/source/research/22-DevOps-Monitoring-Backup-and-Support.txt`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-I4 - Station update channel and fleet version control

| Field | Value |
|---|---|
| Owner role | DevOps Engineer (station releases) |
| Group lead | LEAD-I (DevOps and SRE Lead) |
| Wave / status | 3 / Partial (wave 9): NFR-094 version gate (426 station_outdated, station_min_version) and NFR-092 prompt-mode updater with fleet versions board done; OPS-015 update window and crash-loop recovery done, pilot channel/soak is release process and rollback depends on the server image rollback |
| Primary requirements | OPS-015, NFR-092, NFR-094 |
| Deferred among them | - |
| Supporting requirements | OPS-004 |
| Product modules | api:devices, web:station |
| Owned files / modules | `apps/web/ (service-worker update flow, with WP-D2)`<br>`infra/release/` |
| Depends on | WP-D2, WP-I1 |
| Test cases (primary) | TC-NFR-038, TC-NFR-040, TC-OPS-012 |
| Test cases (supporting) | TC-OPS-004 |
| Acceptance criteria | 1. Pilot channel first; never during operating hours; outdated stations blocked with a clear message |
| Notes | - |

Reading list:

- DOC-024 - DevOps, Monitoring, Maintenance and Operations Runbook (`docs/source/v2/BKL-DOC-024_DevOps-Monitoring-Maintenance-and-Operations-Runbook.md`)
- DOC-022 - Deployment and Infrastructure Plan (`docs/source/v2/BKL-DOC-022_Deployment-and-Infrastructure-Plan.md`)
- DOC-037 - Regression Testing Plan (`docs/source/v2/BKL-DOC-037_Regression-Testing-Plan.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

## Group J - Documentation

Lead: **LEAD-J** (Technical Writing Lead). Owns API documentation, user/admin manuals, runbooks, release notes and go-live documentation.

### WP-J1 - API documentation and integration guide alignment

| Field | Value |
|---|---|
| Owner role | Technical Writer (API) |
| Group lead | LEAD-J (Technical Writing Lead) |
| Wave / status | 3 / Partial (wave 8): docs/api/ done with 10-rule gate; CI wiring is WP-I1; NFR-088 bench measurement and TC-INT-008 staging run are QA |
| Primary requirements | - (coordination package) |
| Deferred among them | - |
| Supporting requirements | NFR-098, API-001, API-002, API-015, FR-109 |
| Product modules | (process / documentation) |
| Owned files / modules | `docs/api/` |
| Depends on | WP-B1 |
| Test cases (primary) | - |
| Test cases (supporting) | TC-API-001, TC-API-002, TC-INT-008, TC-NFR-044 |
| Acceptance criteria | 1. Published API reference generated from openapi.json; problem catalogue documented |
| Notes | - |

Reading list:

- DOC-015 - API Specification (`docs/source/v2/BKL-DOC-015_API-Specification.md`)
- DOC-051 - API Consumer and Future IMS Integration Guide (`docs/source/v2/BKL-DOC-051_API-Consumer-and-Future-IMS-Integration-Guide.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-J2 - User manuals: station card, staff manual (bn/en), quick guide, fallback and opening/closing checks

| Field | Value |
|---|---|
| Owner role | Technical Writer (users) |
| Group lead | LEAD-J (Technical Writing Lead) |
| Wave / status | 4 / Partial (wave 8): English done; Bangla manual and quick guide await native review (LOC-04); OPS-023 sign-off forms become evidence only when signed at centers |
| Primary requirements | UX-029, OPS-017, OPS-023 |
| Deferred among them | - |
| Supporting requirements | OPS-016, FR-105 |
| Product modules | (process / documentation) |
| Owned files / modules | `docs/user/` |
| Depends on | WP-D4, WP-D5 |
| Test cases (primary) | TC-OPS-014, TC-OPS-020, TC-UX-010 |
| Test cases (supporting) | TC-FR-013, TC-OPS-013 |
| Acceptance criteria | 1. One-page quick guide per center; competence sign-off sheet; Bangla text only from approved catalogue |
| Notes | - |

Reading list:

- DOC-027 - User Training and Operating Manuals (`docs/source/v2/BKL-DOC-027_User-Training-and-Operating-Manuals.md`)
- DOC-026 - Pilot, Rollout and Change-Management Plan (`docs/source/v2/BKL-DOC-026_Pilot-Rollout-and-Change-Management-Plan.md`)
- DOC-052 - Bangla Localization and UX Content Specification (`docs/source/v2/BKL-DOC-052_Bangla-Localization-and-UX-Content-Spec.md`)
- DOC-006 - App Workflow, User Flows and Service Blueprint (`docs/source/v2/BKL-DOC-006_App-Workflow-User-Flows-and-Service-Blueprint.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-J3 - Admin and operations manuals, deployment guide and runbooks

| Field | Value |
|---|---|
| Owner role | Technical Writer (operations) |
| Group lead | LEAD-J (Technical Writing Lead) |
| Wave / status | 4 / Partial (wave 16): OPS-003 audit-chains enable only after release acceptance, rotate-keys env corrected (wave 16); docs/admin, docs/deployment, docs/runbooks done; OPS-018 tier/targets and helpdesk owner BKL-pending (OQ-035), named owners pending (OQ-049, OQ-034), drills not run; key and pepper rotation runbook + rotate-keys tooling added (wave 12) |
| Primary requirements | NFR-099, OPS-018, OPS-019, OPS-026 |
| Deferred among them | - |
| Supporting requirements | OPS-008, OPS-009, NFR-037 |
| Product modules | (process / documentation) |
| Owned files / modules | `docs/admin/`<br>`docs/ops/` |
| Depends on | WP-I2, WP-H4 |
| Test cases (primary) | TC-NFR-045, TC-OPS-015, TC-OPS-016, TC-OPS-023 |
| Test cases (supporting) | TC-BK-001, TC-BK-005, TC-OPS-008 |
| Acceptance criteria | 1. Runbooks for station swap, scanner swap, restore, outage communication; every task doable by two people |
| Notes | - |

Reading list:

- DOC-024 - DevOps, Monitoring, Maintenance and Operations Runbook (`docs/source/v2/BKL-DOC-024_DevOps-Monitoring-Maintenance-and-Operations-Runbook.md`)
- DOC-022 - Deployment and Infrastructure Plan (`docs/source/v2/BKL-DOC-022_Deployment-and-Infrastructure-Plan.md`)
- DOC-025 - Support Model, SLA and Responsibility Matrix (`docs/source/v2/BKL-DOC-025_Support-Model-SLA-and-Responsibility-Matrix.md`)
- DOC-045 - Backup Restoration and Disaster-Recovery Drill Runbook (`docs/source/v2/BKL-DOC-045_Backup-Restoration-and-DR-Drill-Runbook.md`)
- DOC-054 - Incident Response and Security Incident Playbook (`docs/source/v2/BKL-DOC-054_Incident-Response-and-Security-Incident-Playbook.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`

### WP-J4 - Release notes, change log and go-live readiness evidence

| Field | Value |
|---|---|
| Owner role | Release Manager / Technical Writer |
| Group lead | LEAD-J (Technical Writing Lead) |
| Wave / status | 4 / Partial (wave 16): release notes v1.0.0-rc1 (OPS-003 enable timing updated in wave 16), CHANGELOG and DOC-048 go-live checklist with real evidence, enforced by docs/release/check-release-notes.mjs; BKL approval and go-live gates blocked (BLK-01..BLK-11, UAT BLK-09); package and station manifest version bump pending |
| Primary requirements | - (coordination package) |
| Deferred among them | - |
| Supporting requirements | OPS-004, TEST-014 |
| Product modules | (process / documentation) |
| Owned files / modules | `docs/release/` |
| Depends on | WP-G8, WP-G7 |
| Test cases (primary) | - |
| Test cases (supporting) | TC-OPS-004, TC-UAT-001 |
| Acceptance criteria | 1. Release notes per version; DOC-048 checklist completed with real evidence only |
| Notes | - |

Reading list:

- DOC-048 - Release and Go-Live Readiness Checklist (`docs/source/v2/BKL-DOC-048_Release-and-Go-Live-Readiness-Checklist.md`)
- DOC-049 - Test Execution, Test Summary and QA Sign-Off Templates (`docs/source/v2/BKL-DOC-049_Test-Execution-Summary-and-QA-Sign-Off-Templates.md`)
- DOC-047 - Defect Management and Severity Policy (`docs/source/v2/BKL-DOC-047_Defect-Management-and-Severity-Policy.md`)
- DOC-031 - Scope and Change-Control Plan (`docs/source/v2/BKL-DOC-031_Scope-and-Change-Control-Plan.md`)
- Always: `project-memory/ARCHITECTURE_DECISIONS.md`, `project-memory/INTEGRATION_CONTRACTS.md`, `project-memory/ENGINEERING_HANDOFF.md`, the WP's rows in `project-memory/REQUIREMENTS_TRACEABILITY.md`
