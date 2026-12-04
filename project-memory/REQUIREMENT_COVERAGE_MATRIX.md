<!-- GENERATED FILE: do not edit by hand. Regenerate with `python3 project-memory/tools/build_all.py` (generator: tools/gen_traceability.py). -->

# Requirement Coverage Matrix

Roll-up of REQUIREMENTS_TRACEABILITY.md: how the 454 REG-002 requirements are covered by work packages, product modules and test cases. Every requirement has exactly one primary work package (validated on every build). Acceptance evidence is pending for all requirements.

## Totals

| Measure | Value |
|---|---|
| Requirements registered (REG-002) | 454 |
| Requirements with a primary work package | 454 |
| Requirements with a source pointer into a v2 document | 454 |
| Requirements with >= 1 documented test case | 454 |
| Requirements without a documented test case | 0 (none) |
| Test cases in catalogue | 355 |
| Test cases referenced by an automated test file (grep) | 202 |
| Requirements referenced by an automated test file (grep, ID or its TCs) | 344 |
| Requirements with recorded acceptance evidence | 0 |

## By requirement type

| Type | Requirements | In scope | Deferred | With TCs | TC links | Automated refs (grep) | Accepted |
|---|---|---|---|---|---|---|---|
| BIZ | 12 | 0 | 0 | 12 | 19 | 9 | 0 |
| FR | 115 | 114 | 1 | 115 | 162 | 114 | 0 |
| BR-ATT | 36 | 36 | 0 | 36 | 40 | 36 | 0 |
| NFR | 109 | 109 | 0 | 109 | 148 | 70 | 0 |
| UX | 30 | 30 | 0 | 30 | 47 | 26 | 0 |
| DATA | 24 | 24 | 0 | 24 | 27 | 22 | 0 |
| API | 20 | 19 | 1 | 20 | 24 | 20 | 0 |
| HW | 20 | 19 | 1 | 20 | 44 | 7 | 0 |
| SEC | 44 | 42 | 2 | 44 | 56 | 26 | 0 |
| OPS | 28 | 28 | 0 | 28 | 29 | 9 | 0 |
| TEST | 16 | 16 | 0 | 16 | 31 | 5 | 0 |

## By work package

| WP | Group | Title | Primary reqs | Types | Supporting reqs | Distinct TCs | Automated refs (grep) | Status |
|---|---|---|---|---|---|---|---|---|
| WP-K1 | Product and Requirements | Knowledge base and requirements registers | 0 | - | 13 | 0 | 0 | Done (this delivery) |
| WP-A1 | Product and Requirements | Product acceptance, BKL decision log and change control | 12 | BIZ 12 | 0 | 16 | 9 | Partial (wave 8): docs/product/ done; BIZ-001..012 acceptance needs UAT (OQ-043), pilot (OQ-009), thresholds (OQ-044) and load tests (WP-G3); no open question answered yet |
| WP-A2 | Product and Requirements | Bangla/English content catalogue and formats | 9 | FR 3, NFR 1, UX 5 | 3 | 9 | 9 | Partial (wave 10): glossary, style guide, i18n audit (0 blocking) and TC-UX-003/004/009 conformance tests done; most Bangla strings are drafts awaiting native review (LOC-04); export ISO 8601 test belongs to reporting |
| WP-F1 | Architecture | API core, database foundation, access and centers | 41 | FR 10, NFR 8, DATA 7, API 8, SEC 8 | 3 | 36 | 37 | Partial (wave 13): foundation done; wave 13 added DATA-013/SEC-020 RLS, view and definer-function guards, NFR-065 center_id, DATA-002 immutable UUIDv7 keys, DATA-020 version/updated_at, NFR-025 synchronous commit, FR-076 breached-password list, FR-106 per-center staff default language and the NFR-046 account audit; NFR-046 MFA for hq_viewer not enforced (requirement Proposed, awaits BKL); schema guard fails until migration 0160 (W9) classifies its two audit chain tables |
| WP-F2 | Architecture | Domain rules engine (packages/domain) | 24 | FR 4, BR-ATT 20 | 11 | 25 | 24 | Done (foundation wave) |
| WP-B1 | Architecture | API contract governance (OpenAPI, versioning, resource inventory) | 5 | FR 1, NFR 2, API 2 | 3 | 6 | 3 | Partial (wave 8): docs gate not yet in CI (WP-I1); API-009 Deprecation/Sunset headers not needed until the first deprecation; NFR-088 contract gaps (instant digits, heartbeat detail) need packages/contracts |
| WP-B2 | Architecture | Integration readiness (dormant): external identifiers, outbox, event contract | 9 | FR 3, NFR 1, DATA 1, API 4 | 3 | 5 | 9 | Done (wave 4); API-014 is P2, design only (DORMANT_INTEGRATION_SCOPES) |
| WP-C1 | Backend | Scan ingestion: POST /scans, idempotency, raw scan ledger, rejections | 20 | FR 7, BR-ATT 2, NFR 6, DATA 2, API 2, SEC 1 | 6 | 21 | 20 | Partial (wave 14): every scan path appends its audit row last, after the idempotency record (F-3 fix, wave 14); NFR-003 500-scan burst still fails in the lab (p95 about 2.5 s; limit is one Node process and a pool of 20); NFR-004 commit-time p95 not measured (needs pg_stat_statements); NFR-005 load target needs staging |
| WP-C2 | Backend | Attendance events and sessions (arrival, departure, pairing, multi-visit, present list) | 9 | FR 6, NFR 1, DATA 2 | 6 | 13 | 9 | Partial (wave 1): NFR-015 is measured in the pilot from the scan log |
| WP-C3 | Backend | Day close, long stays and unresolved-visits queue | 4 | FR 4 | 3 | 4 | 4 | Done (wave 1) |
| WP-C4 | Backend | Offline sync (server): batch ingestion, re-interpretation in occurred-at order, reconciliation | 4 | FR 1, BR-ATT 1, NFR 1, OPS 1 | 3 | 6 | 4 | Partial (wave 17): FR-028/BR-ATT-031 offline scans captured before the station's registration are flagged clock_offset/needs_review even without a fresh heartbeat (wave 17); a clock drifting back to a date after registration while offline without a heartbeat is still undetectable (needs a per-scan offset, contract change); NFR-029 heartbeat has no station-sent scan counter; reconciliation uses sequence gaps and queue depth |
| WP-C5 | Backend | Student register: minimum data, duplicates, status, assignments, enrollments, merge, consent reference | 10 | FR 8, DATA 2 | 2 | 9 | 10 | Done (wave 13): wave 13 added the FR-034 student symbol (provisional set, OQ-021) and the FR-062 incomplete-records count; BKL number location (OQ-028) and consent-gate adoption (PRV-002) await BKL; the staff symbol picker was added in wave 15 (WP-D6) |
| WP-C6 | Backend | Scan credentials: link, states, revoke/replace, several per student, opaque cards | 7 | FR 5, DATA 1, SEC 1 | 3 | 6 | 7 | Done (wave 1) |
| WP-C7 | Backend | Student import with dry run, row-level errors and reversible batches | 5 | FR 4, DATA 1 | 2 | 3 | 5 | Done (wave 1) |
| WP-C8 | Backend | Devices: enrolment, heartbeat, roster, readiness, silence and unsent alerts | 14 | FR 5, BR-ATT 1, NFR 5, DATA 1, API 1, SEC 1 | 3 | 12 | 14 | Done (wave 2); TC-HW-013 / TC-E2E-001 on real hardware need the HIL bench and staging; FR-079 push lag up to 30 s after the 60 s read-time threshold (interpretation of TC-FR-010) |
| WP-C9 | Backend | Live presence: Today API, present list, activity feed, attention queue, SSE stream | 9 | FR 5, NFR 2, UX 1, API 1 | 2 | 7 | 9 | Partial (wave 14): Today feed lookup rewritten (F-1, wave 14: lab p95 1,685 to 52 ms); NFR-006 / UX-012 5 s p95 push latency met only in the lab run (TC-PERF-004 on the performance environment open); staff Today UI is WP-D4 |
| WP-C10 | Backend | Corrections: manual entries, convert repeat, void/replace/move, authority and approvals | 18 | FR 8, BR-ATT 6, NFR 3, DATA 1 | 2 | 12 | 18 | Done (wave 3): API complete; correction/history web screens are WP-D work |
| WP-C11 | Backend | Reporting periods, changed-after-reporting and paper fallback back-entry | 5 | FR 3, BR-ATT 1, OPS 1 | 1 | 3 | 5 | Done (wave 3): API complete; paper back-entry and period screens are WP-D work |
| WP-C12 | Backend | Audit viewer and tamper evidence (hash chain, daily digest) | 7 | FR 2, BR-ATT 1, NFR 1, DATA 1, SEC 2 | 1 | 7 | 7 | Partial (wave 14): per-center audit hash chains with per-chain digest heads and RLS (migrations 0160/0161, switched on with the audit-chains enable CLI after a full rollout; wave 14); FR-103/SEC-029 off-system digest copy is a log line only (no object-store/email target configured); audit viewer UI is WP-D8 |
| WP-C13 | Backend | History, search and daily reports (Daily Register, Unresolved, Corrections Log, Rejected Scans) | 11 | FR 9, NFR 1, UX 1 | 2 | 9 | 11 | Done (wave 3): API complete; TC-BK-007/TC-E2E-008 need staging; FR-091 (P2) deferred |
| WP-C14 | Backend | Monthly student summary, attendance-summaries API and safe exports | 9 | FR 3, NFR 1, DATA 2, API 2, SEC 1 | 2 | 7 | 9 | Done (wave 16): FR-108 export instants (incl. monthly generated_at and About sheet) are ISO 8601 with the center offset; TC-BK-007/TC-E2E-008 need staging |
| WP-C15 | Backend | Privacy operations: data-subject requests, anonymisation, retention jobs, consent gate | 8 | FR 1, NFR 4, DATA 1, SEC 1, OPS 1 | 2 | 8 | 8 | Partial (wave 15): FR-113/SEC-037 anonymisation also clears the personal symbol (record and merged duplicates; migration 0170 extends the one-way guard) and the access export includes it (wave 15); DATA-019 / BR-ATT-034 attendance archive is report-only until CNF-27 / OQ-016 decide target and period; purging is off by default (retention_purge_enabled) |
| WP-C16 | Backend | Ops module: health, readiness, metrics and fleet view | 3 | NFR 3 | 2 | 3 | 3 | Done (wave 4); TC-PERF-009 10-hour soak is a staging activity (5xx-ratio instrumentation built and tested) |
| WP-F3 | Frontend | Web foundation: router, shell, API client, i18n hook, UI kit and design tokens | 12 | NFR 6, UX 5, HW 1 | 3 | 9 | 5 | Done (foundation wave) |
| WP-D1 | Frontend | Station capture and child feedback (kiosk PWA states S0-S12) | 31 | FR 13, BR-ATT 2, NFR 6, UX 8, SEC 2 | 4 | 39 | 29 | Partial (wave 17): FR-012 staff mode now needs the staff member's own sign-in (PIN dialog removed); offline staff mode / PIN fallback not built (BKL decision and a migration range needed); FR-034 symbol mode built with 20 provisional pictures (OQ-021 educator review); NFR-071, NFR-082, NFR-084, UX-007, UX-024 assisted scans and NFR-002 timing done (wave 17 evidence: target size, motion safety, sound-off incl. S7/S10, NFR-002 timing on the IndexedDB outbox; real-browser layout is the Playwright run); NFR-002 30 fps check on real hardware manual; stn.* Bangla drafts need native review (LOC-04); HIL and child-usability cases open; UX-016 staff panel keeps exactly one primary action (wave 15) |
| WP-D2 | Frontend | Station durability and offline queue (IndexedDB outbox, roster cache, restart recovery) | 19 | FR 7, BR-ATT 2, NFR 9, DATA 1 | 3 | 26 | 19 | Done (wave 2); power-loss and bench resilience cases (TC-RES-003..007) need the HIL bench |
| WP-D3 | Frontend | Station readiness, scanner modes (keyboard wedge, Web Serial), test card, diagnostics | 7 | FR 1, NFR 1, UX 1, HW 3, OPS 1 | 4 | 12 | 6 | Done (wave 2); scanner programming and symbology cases need the HIL bench (WP-HI1) |
| WP-D4 | Frontend | Staff Today screen (status strip, Needs attention, In the center now, activity) | 5 | FR 1, NFR 1, UX 3 | 8 | 6 | 5 | Partial (wave 13): Today, Close the day, resolve panel, FR-040 pending-approval attention item, FR-100 unsent banner on every staff screen, TC-FR-005 activity link and the FR-062 incomplete-records count (wave 13) done; NFR-073 10 s median needs the DOC-038 usability task; 5 s p95 freshness not measured (TC-PERF-004 needs the performance environment) |
| WP-D5 | Frontend | Staff history and corrections UI (side panel, undo, approvals, close the day) | 6 | FR 1, NFR 1, UX 4 | 15 | 5 | 6 | Partial (wave 16): D-1 correction button label follows the server correction authority (BR-ATT-026/027, wave 16); history (with program filter), corrections panel, undo, approvals, close the day, review queue, periods and paper back-entry done; UX-024/TC-UX-007 done end to end (station PWA sends assisted since wave 13); NFR-074 30 s and UX-023 timings need usability task T3; TC-E2E-002/TC-BK-007 need staging; hist/cor/apr/cday/per/ppr/aud Bangla drafts need native review (LOC-04) |
| WP-D6 | Frontend | Staff students, codes and import UI | 0 | - | 17 | 0 | 0 | Done (wave 15): wave 15 added the FR-034 personal symbol picker in Add student / Edit details and the profile (provisional set, OQ-021; sym.* Bangla drafts LOC-04); UX-023 timings not measured, transfer/merge/program dialogs have no component tests, staff-admin Bangla drafts need native review (LOC-04) |
| WP-D7 | Frontend | Staff reports and exports UI | 0 | - | 8 | 0 | 0 | Partial (wave 11): all six reports, print view, exports, export log, DOC-019 s.12 program filter and FR-090 changed-after-reporting list with student name/number and bounded export done; TC-E2E-008 and TC-COR-006 E2E need staging; rpt.* Bangla drafts need native review (LOC-04) |
| WP-D8 | Frontend | Staff administration UI: center settings, users and roles, devices, audit, privacy | 0 | - | 16 | 0 | 0 | Partial (wave 5): settings, centers, users/roles and break-glass done (FR-069..073, FR-075..077); device screens FR-078..083 done (wave 6, hardware-bench TC-HW-013/TC-STF-006 not run); audit viewer FR-104 (filters, MFA export, chain verification, digests) done (wave 7); privacy screen FR-113 (requests, consent check, retention panel) and the Operations screen done (wave 9); FR-074 left to the app shell; NFR-046 account review tab and the named allowed_student_symbols editor done (wave 15; hq_viewer MFA enforcement awaits BKL, usr.audit.* Bangla drafts LOC-04) |
| WP-D9 | Frontend | Accessibility and responsive conformance (WCAG 2.2 AA, Bangla at 200%) | 2 | NFR 2 | 9 | 5 | 1 | Partial (final verification): axe WCAG A/AA, keyboard, reflow and Bangla shaping automated on 138 screen states (118 staff incl. 62 inner-panel states, 20 station; A11Y-06 closed), 0 violations in the final run; NVDA pass (TC-ACC-007) and manual DOC-042 checks need a person |
| WP-E1 | Database | Data integrity, migrations governance, indexing and capacity review | 3 | NFR 1, DATA 1, OPS 1 | 5 | 4 | 2 | Partial (wave 5): DATA-011 and OPS-003 done (schema-compat check per migration, rollback reads newer schema); NFR-066 thresholds Blocked - BKL decision pending |
| WP-E2 | Database | Synthetic test data and large-scenario data sets | 3 | SEC 1, TEST 2 | 3 | 3 | 1 | Done (wave 5; TC-TEST-006 scripted day made independent of the time of day in 78c29b2, tools 107/107 in the final run); H-1..H-6 volumes hypothetical until BKL confirms them; NFR-010 10-hour soak not run |
| WP-HI1 | Hardware and Integration | Scanner bench test, configuration sheets and approved-configuration record | 8 | NFR 2, HW 5, TEST 1 | 3 | 18 | 2 | Blocked (DEP-001, DEP-006) |
| WP-HI2 | Hardware and Integration | Station PC set-up, kiosk hardening, placement and replacement procedure | 18 | NFR 2, UX 1, HW 10, SEC 3, OPS 2 | 2 | 19 | 4 | Partial (wave 8): procedures written (docs/station/); bench/HIL verification needs scanner model and PCs (DEP-001, DEP-006, OQ-023), drills need a pilot center (OQ-009), SEC-025 at-rest deviation needs BKL acceptance (XB-10) |
| WP-HI3 | Hardware and Integration | Companion device agent (deferred, phase 3 trigger only) | 1 | HW 1 | 0 | 1 | 0 | Deferred (P3) |
| WP-G1 | Quality Assurance | Test strategy, RTM automation and core regression suite | 5 | NFR 1, TEST 4 | 1 | 5 | 3 | Partial (final verification 2026-12-03, re-run on HEAD d7df087): RTM gate rc=0 locally, 1865/1865 tests passing, 342/437 requirements with passing evidence, 0 failing, none lost, baseline refreshed 338 -> 342 IDs (NFR-030, NFR-083, NFR-085, UX-026), 8 core suites passing (restart 16/19, permission 4/4); a11y titles now spell out TC-ACC-001..008 for the RTM; TC-RES-013 backup alert blocked on BLK-01 and TC-RES-001 hardware/-004/-008 need bench or network shaping; no green CI run yet; TEST-004 HIL evidence manual; load-sensitive station tests TC-CHD-012/confirmTimingRun need robust rewrites (KI-25) |
| WP-G2 | Quality Assurance | End-to-end suites (Playwright): station and staff journeys | 0 | - | 9 | 0 | 0 | Partial (final verification): 21 journeys incl. TC-DEP-002 two-codes and D-1 staff-departure (wave 16); 21/21 on HEAD d7df087 (22:45 UTC, 0 skipped; KI-28 resolved, NFR-079 and OPS-007 now tested); --list no longer overwrites the JSON report; keyboard-wedge emulation on Chromium (e2e/journeys); the HIL bench with a real scanner and a Windows power-cycle restart (TC-E2E-001/006/007), two leftover children plus the nightly close job (TC-E2E-004) and a month of history (TC-E2E-008) remain for staging |
| WP-G3 | Quality Assurance | Performance and load testing | 3 | NFR 3 | 7 | 4 | 3 | Partial (wave 17): history list/search rewritten on index 0180 (12-month first page p95 about 15-20 ms, name search about 50 ms; NFR-008 met in lab, 3 years EXPLAIN only); lookup scenario (NFR-005 sequential p95 about 8 ms, 25 concurrent 52-60 ms, staging run open); NFR-004 commit profiler (COMMIT statement met in lab; whole scan transaction under stress p95 147 ms, not met); wave 14: F-1 fixed (Today p95 52 ms), F-2/R-1/R-2 fixed, F-3 fixed; the 500-simultaneous case still fails NFR-003 (p95 about 2.5 s; needs horizontal scaling); NFR-063/TC-PERF-007/008 only 25 centers x 12 months; NFR-007 INP and PERF-10 slow network not measured; soak shortened to 15 min |
| WP-G4 | Quality Assurance | Resilience testing: offline, network, power loss, restart | 1 | TEST 1 | 8 | 2 | 1 | Partial (final verification): e2e/resilience 10/10 on HEAD d7df087 (22:55 UTC; 50 power-cut trials, 30 cut before confirmation, 0 confirmed-but-missing; from-queue confirmation p95 7 ms); hardware power-loss bench (TEST-006 HIL, TC-HW-016) pending; NFR-030 2-hour outage not run (OQ-004); API-002 503+Retry-After on DB loss verified end to end (wave 16) |
| WP-G5 | Quality Assurance | Accessibility testing (automated and manual) | 1 | TEST 1 | 4 | 1 | 0 | Partial (final verification): automated suite 24/24 on HEAD d7df087 (23:01 UTC; 138 screen states, 0 axe A/AA violations, gate script pass, 3,014 keyboard stops), wired into CI job a11y with the zero-violation gate (a11y-gate.mts, TC-ACC-001); no GitHub run yet; NVDA (TC-ACC-007) and manual DOC-042 checklist need a person |
| WP-G6 | Quality Assurance | Child and staff usability study protocols and instrumentation | 5 | NFR 3, TEST 2 | 3 | 17 | 0 | Blocked (needs BKL centers, guardian permission) |
| WP-G7 | Quality Assurance | UAT scripts, pilot reconciliation tooling and parallel paper record | 4 | NFR 1, OPS 1, TEST 2 | 13 | 3 | 0 | Partial (wave 10): UAT scripts, paper register, reconciliation and peak-interval tools ready (tools/pilot); running UAT/pilot (TC-UAT-001, TC-PIL-001, NFR-072/TC-HW-006) needs BKL testers (OQ-043), the pilot month and the HIL bench |
| WP-G8 | Quality Assurance | Smoke/sanity checklists and supported-configuration matrix | 1 | NFR 1 | 2 | 1 | 1 | Partial (wave 10): smoke SMK-01..10 automated, matrix automated rows pass (D-2 phone overflow fixed); NFR-087 needs the 9 pairwise hardware-bench runs and the device survey (OQ-023); SMK-11/12 manual |
| WP-H1 | Security and Reliability | Application security hardening and security test suite | 17 | NFR 6, SEC 10, TEST 1 | 4 | 16 | 10 | Partial (wave 6): suite done (222 tests); SEC-028 alert rules missing (ops, O-06); NFR-052 dependency findings D-01 zod / D-02 uuid need package updates; SEC-032/NFR-054 external pen test; TEST-013 no SAST/DAST tool; SEC-023 edge rate limiting is infrastructure |
| WP-H2 | Security and Reliability | Authorization matrix test (role x endpoint x own/other center) | 1 | TEST 1 | 7 | 1 | 1 | Done (wave 6) |
| WP-H3 | Security and Reliability | Privacy and child-protection compliance pack (DPIA support, notices, consent, hosting approval) | 9 | NFR 1, SEC 8 | 3 | 8 | 1 | Partial (wave 8): docs/privacy/ pack done (DPIA inventory covers every migration table); SEC-031/035/036/040/041/044, NFR-057/062 blocked on counsel/BKL decisions XB-01..XB-11 |
| WP-H4 | Security and Reliability | Backup, PITR and restore drills | 16 | NFR 10, SEC 2, OPS 3, TEST 1 | 1 | 15 | 2 | Partial (wave 4): NFR-039 / OPS-009 off-site bucket and the real-host drill (TC-BK-011, TC-RES-014) wait on OQ-031 (hosting); off-site copy enforced in code |
| WP-H5 | Security and Reliability | Incident response and security event alerting | 1 | NFR 1 | 2 | 1 | 0 | Done (wave 4); tabletop rehearsal and the P1 restore drill are BKL operational activities |
| WP-I1 | DevOps | CI/CD pipeline and release mechanics | 5 | NFR 2, OPS 3 | 2 | 5 | 1 | Partial (wave 16): a11y/journeys/resilience jobs, typed a11y gate and R-2 env-file test (ops job) added (wave 16), actionlint not run locally; docs/OpenAPI/reference and release-notes checks in CI and release.yml, merge_group trigger; OPS-002 hosted deploy step blocked on OQ-031 (no host chosen); rolling deploy/rollback rehearsed in CI |
| WP-I2 | DevOps | Containerisation, environments, hosting portability and infrastructure hardening | 9 | NFR 2, SEC 3, OPS 4 | 2 | 8 | 2 | Done (wave 16): R-2 .env.example lists every envSchema variable, checked in CI (env-files.test.mts); OPS-012 key/pepper rotation tooling (rotate-keys, migration 0130) added; the edge serves the web build from the release image instead of the API (deviation); region-agnostic IaC waits on OQ-031; secrets manager and two named key holders BKL-pending (OQ-034, SEC-022 partial) |
| WP-I3 | DevOps | Monitoring, alerting and synthetic checks | 8 | NFR 4, OPS 4 | 5 | 8 | 2 | Done (wave 4) |
| WP-I4 | DevOps | Station update channel and fleet version control | 3 | NFR 2, OPS 1 | 1 | 3 | 3 | Partial (wave 9): NFR-094 version gate (426 station_outdated, station_min_version) and NFR-092 prompt-mode updater with fleet versions board done; OPS-015 update window and crash-loop recovery done, pilot channel/soak is release process and rollback depends on the server image rollback |
| WP-J1 | Documentation | API documentation and integration guide alignment | 0 | - | 5 | 0 | 0 | Partial (wave 8): docs/api/ done with 10-rule gate; CI wiring is WP-I1; NFR-088 bench measurement and TC-INT-008 staging run are QA |
| WP-J2 | Documentation | User manuals: station card, staff manual (bn/en), quick guide, fallback and opening/closing checks | 3 | UX 1, OPS 2 | 2 | 3 | 0 | Partial (wave 8): English done; Bangla manual and quick guide await native review (LOC-04); OPS-023 sign-off forms become evidence only when signed at centers |
| WP-J3 | Documentation | Admin and operations manuals, deployment guide and runbooks | 4 | NFR 1, OPS 3 | 3 | 4 | 0 | Partial (wave 16): OPS-003 audit-chains enable only after release acceptance, rotate-keys env corrected (wave 16); docs/admin, docs/deployment, docs/runbooks done; OPS-018 tier/targets and helpdesk owner BKL-pending (OQ-035), named owners pending (OQ-049, OQ-034), drills not run; key and pepper rotation runbook + rotate-keys tooling added (wave 12) |
| WP-J4 | Documentation | Release notes, change log and go-live readiness evidence | 0 | - | 2 | 0 | 0 | Partial (wave 16): release notes v1.0.0-rc1 (OPS-003 enable timing updated in wave 16), CHANGELOG and DOC-048 go-live checklist with real evidence, enforced by docs/release/check-release-notes.mjs; BKL approval and go-live gates blocked (BLK-01..BLK-11, UAT BLK-09); package and station manifest version bump pending |

## By product module

A requirement appears under every module of its primary work package.

| Module | Requirements | IDs |
|---|---|---|
| (process / documentation) | 77 | BIZ-001, BIZ-002, BIZ-003, BIZ-004, BIZ-005, BIZ-006, BIZ-007, BIZ-008, BIZ-009, BIZ-010, BIZ-011, BIZ-012, NFR-001, NFR-010, NFR-019, NFR-022, NFR-023, NFR-033, NFR-034, NFR-035, NFR-038, NFR-039, NFR-040, NFR-041, NFR-042, NFR-043, NFR-044, NFR-062, NFR-063, NFR-072, NFR-087, NFR-093, NFR-097, NFR-099, NFR-107, UX-029, HW-018, SEC-019, SEC-021, SEC-022, SEC-026, SEC-027, SEC-031, SEC-035, SEC-036, SEC-039, SEC-040, SEC-041, SEC-042, SEC-043, SEC-044, OPS-001, OPS-002, OPS-004, OPS-005, OPS-008, OPS-009, OPS-010, OPS-012, OPS-013, OPS-014, OPS-017, OPS-018, OPS-019, OPS-023, OPS-026, OPS-028, TEST-001, TEST-002, TEST-003, TEST-004, TEST-007, TEST-011, TEST-012, TEST-014, TEST-015, TEST-016 |
| api:(all modules - contract review) | 5 | FR-109, NFR-088, NFR-098, API-009, API-012 |
| api:(migrations) | 3 | NFR-066, DATA-011, OPS-003 |
| api:(packages/domain used by attendance) | 24 | FR-027, FR-028, FR-029, FR-030, BR-ATT-001, BR-ATT-002, BR-ATT-003, BR-ATT-004, BR-ATT-005, BR-ATT-006, BR-ATT-007, BR-ATT-008, BR-ATT-009, BR-ATT-010, BR-ATT-011, BR-ATT-012, BR-ATT-013, BR-ATT-014, BR-ATT-015, BR-ATT-029, BR-ATT-030, BR-ATT-031, BR-ATT-033, BR-ATT-036 |
| api:access | 41 | FR-069, FR-070, FR-071, FR-072, FR-073, FR-074, FR-075, FR-076, FR-077, FR-102, NFR-025, NFR-045, NFR-046, NFR-047, NFR-049, NFR-051, NFR-065, NFR-095, DATA-001, DATA-002, DATA-010, DATA-012, DATA-013, DATA-016, DATA-020, API-001, API-002, API-005, API-007, API-008, API-011, API-017, API-018, SEC-006, SEC-007, SEC-010, SEC-011, SEC-012, SEC-013, SEC-014, SEC-020 |
| api:attendance | 57 | FR-010, FR-013, FR-014, FR-015, FR-016, FR-017, FR-018, FR-019, FR-020, FR-021, FR-022, FR-024, FR-025, FR-026, FR-036, FR-037, FR-038, FR-039, FR-040, FR-041, FR-042, FR-043, FR-044, FR-054, FR-055, FR-056, FR-084, FR-085, FR-086, FR-087, FR-091, FR-099, BR-ATT-017, BR-ATT-032, BR-ATT-034, NFR-003, NFR-004, NFR-005, NFR-006, NFR-008, NFR-011, NFR-012, NFR-014, NFR-015, NFR-021, NFR-029, UX-012, UX-013, DATA-005, DATA-006, DATA-007, DATA-018, API-003, API-004, API-010, SEC-016, OPS-021 |
| api:attendance (client) | 50 | FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-011, FR-012, FR-023, FR-031, FR-032, FR-033, FR-034, FR-035, FR-096, FR-097, FR-098, BR-ATT-016, BR-ATT-018, BR-ATT-019, BR-ATT-035, NFR-002, NFR-013, NFR-024, NFR-026, NFR-027, NFR-030, NFR-031, NFR-036, NFR-056, NFR-067, NFR-070, NFR-071, NFR-082, NFR-084, NFR-091, UX-001, UX-002, UX-003, UX-004, UX-005, UX-006, UX-007, UX-030, DATA-023, SEC-003, SEC-004 |
| api:audit | 7 | FR-103, FR-104, BR-ATT-028, NFR-050, DATA-009, SEC-015, SEC-029 |
| api:centers | 41 | FR-069, FR-070, FR-071, FR-072, FR-073, FR-074, FR-075, FR-076, FR-077, FR-102, NFR-025, NFR-045, NFR-046, NFR-047, NFR-049, NFR-051, NFR-065, NFR-095, DATA-001, DATA-002, DATA-010, DATA-012, DATA-013, DATA-016, DATA-020, API-001, API-002, API-005, API-007, API-008, API-011, API-017, API-018, SEC-006, SEC-007, SEC-010, SEC-011, SEC-012, SEC-013, SEC-014, SEC-020 |
| api:core | 41 | FR-069, FR-070, FR-071, FR-072, FR-073, FR-074, FR-075, FR-076, FR-077, FR-102, NFR-025, NFR-045, NFR-046, NFR-047, NFR-049, NFR-051, NFR-065, NFR-095, DATA-001, DATA-002, DATA-010, DATA-012, DATA-013, DATA-016, DATA-020, API-001, API-002, API-005, API-007, API-008, API-011, API-017, API-018, SEC-006, SEC-007, SEC-010, SEC-011, SEC-012, SEC-013, SEC-014, SEC-020 |
| api:core (http, logging) | 17 | NFR-052, NFR-053, NFR-054, NFR-058, NFR-059, NFR-100, SEC-008, SEC-017, SEC-018, SEC-023, SEC-028, SEC-030, SEC-032, SEC-033, SEC-034, SEC-038, TEST-013 |
| api:corrections | 23 | FR-045, FR-046, FR-047, FR-048, FR-049, FR-050, FR-051, FR-053, FR-090, FR-101, FR-105, BR-ATT-021, BR-ATT-022, BR-ATT-023, BR-ATT-024, BR-ATT-025, BR-ATT-026, BR-ATT-027, NFR-028, NFR-055, NFR-076, DATA-008, OPS-016 |
| api:credentials | 7 | FR-064, FR-065, FR-066, FR-067, FR-068, DATA-004, SEC-005 |
| api:devices | 17 | FR-078, FR-079, FR-081, FR-082, FR-083, BR-ATT-020, NFR-017, NFR-048, NFR-092, NFR-094, NFR-104, NFR-105, NFR-106, DATA-017, API-006, SEC-002, OPS-015 |
| api:devices (client) | 26 | FR-004, FR-005, FR-006, FR-008, FR-080, FR-096, FR-097, FR-098, BR-ATT-018, BR-ATT-019, NFR-002, NFR-013, NFR-024, NFR-026, NFR-027, NFR-030, NFR-031, NFR-036, NFR-091, NFR-096, UX-011, DATA-023, HW-002, HW-003, HW-017, OPS-020 |
| api:integration | 9 | FR-110, FR-111, FR-112, NFR-032, DATA-014, API-013, API-014, API-015, API-016 |
| api:live | 9 | FR-036, FR-037, FR-038, FR-039, FR-040, NFR-006, NFR-021, UX-012, API-010 |
| api:ops | 11 | NFR-018, NFR-020, NFR-064, NFR-101, NFR-102, NFR-103, NFR-108, OPS-006, OPS-007, OPS-011, OPS-022 |
| api:privacy | 8 | FR-113, NFR-057, NFR-060, NFR-061, NFR-109, DATA-019, SEC-037, OPS-027 |
| api:reporting | 25 | FR-041, FR-042, FR-043, FR-044, FR-051, FR-084, FR-085, FR-086, FR-087, FR-088, FR-089, FR-090, FR-091, FR-105, FR-115, BR-ATT-027, NFR-008, NFR-009, UX-013, DATA-021, DATA-024, API-019, API-020, SEC-009, OPS-016 |
| api:students | 15 | FR-057, FR-058, FR-059, FR-060, FR-061, FR-062, FR-063, FR-092, FR-093, FR-094, FR-095, FR-114, DATA-003, DATA-015, DATA-022 |
| web:(all staff features) | 3 | NFR-080, NFR-086, TEST-010 |
| web:app | 12 | NFR-007, NFR-078, NFR-079, NFR-081, NFR-083, NFR-085, UX-018, UX-019, UX-020, UX-025, UX-026, HW-014 |
| web:app (auth shell) | 41 | FR-069, FR-070, FR-071, FR-072, FR-073, FR-074, FR-075, FR-076, FR-077, FR-102, NFR-025, NFR-045, NFR-046, NFR-047, NFR-049, NFR-051, NFR-065, NFR-095, DATA-001, DATA-002, DATA-010, DATA-012, DATA-013, DATA-016, DATA-020, API-001, API-002, API-005, API-007, API-008, API-011, API-017, API-018, SEC-006, SEC-007, SEC-010, SEC-011, SEC-012, SEC-013, SEC-014, SEC-020 |
| web:audit | 7 | FR-103, FR-104, BR-ATT-028, NFR-050, DATA-009, SEC-015, SEC-029 |
| web:corrections | 29 | FR-045, FR-046, FR-047, FR-048, FR-049, FR-050, FR-051, FR-052, FR-053, FR-090, FR-101, FR-105, BR-ATT-021, BR-ATT-022, BR-ATT-023, BR-ATT-024, BR-ATT-025, BR-ATT-026, BR-ATT-027, NFR-028, NFR-055, NFR-074, NFR-076, UX-014, UX-022, UX-023, UX-024, DATA-008, OPS-016 |
| web:devices | 28 | FR-078, FR-079, FR-080, FR-081, FR-082, FR-083, FR-099, BR-ATT-020, BR-ATT-032, NFR-017, NFR-018, NFR-020, NFR-029, NFR-048, NFR-096, NFR-104, NFR-105, NFR-106, NFR-108, UX-011, DATA-017, API-006, HW-002, HW-003, HW-017, SEC-002, OPS-020, OPS-021 |
| web:history | 48 | FR-018, FR-019, FR-020, FR-021, FR-022, FR-025, FR-026, FR-041, FR-042, FR-043, FR-044, FR-045, FR-046, FR-047, FR-048, FR-049, FR-050, FR-052, FR-053, FR-054, FR-055, FR-056, FR-084, FR-085, FR-086, FR-087, FR-091, FR-101, BR-ATT-021, BR-ATT-022, BR-ATT-023, BR-ATT-024, BR-ATT-025, BR-ATT-026, NFR-008, NFR-015, NFR-028, NFR-055, NFR-074, NFR-076, UX-013, UX-014, UX-022, UX-023, UX-024, DATA-006, DATA-007, DATA-008 |
| web:imports | 5 | FR-092, FR-093, FR-094, FR-095, DATA-015 |
| web:privacy | 8 | FR-113, NFR-057, NFR-060, NFR-061, NFR-109, DATA-019, SEC-037, OPS-027 |
| web:reports | 25 | FR-041, FR-042, FR-043, FR-044, FR-051, FR-084, FR-085, FR-086, FR-087, FR-088, FR-089, FR-090, FR-091, FR-105, FR-115, BR-ATT-027, NFR-008, NFR-009, UX-013, DATA-021, DATA-024, API-019, API-020, SEC-009, OPS-016 |
| web:settings | 41 | FR-069, FR-070, FR-071, FR-072, FR-073, FR-074, FR-075, FR-076, FR-077, FR-102, NFR-025, NFR-045, NFR-046, NFR-047, NFR-049, NFR-051, NFR-065, NFR-095, DATA-001, DATA-002, DATA-010, DATA-012, DATA-013, DATA-016, DATA-020, API-001, API-002, API-005, API-007, API-008, API-011, API-017, API-018, SEC-006, SEC-007, SEC-010, SEC-011, SEC-012, SEC-013, SEC-014, SEC-020 |
| web:shared | 12 | NFR-007, NFR-078, NFR-079, NFR-081, NFR-083, NFR-085, UX-018, UX-019, UX-020, UX-025, UX-026, HW-014 |
| web:shared (i18n) | 9 | FR-106, FR-107, FR-108, NFR-077, UX-009, UX-016, UX-017, UX-027, UX-028 |
| web:station | 141 | FR-001, FR-002, FR-003, FR-004, FR-005, FR-006, FR-007, FR-008, FR-009, FR-010, FR-011, FR-012, FR-013, FR-014, FR-015, FR-016, FR-017, FR-023, FR-024, FR-031, FR-032, FR-033, FR-034, FR-035, FR-078, FR-079, FR-080, FR-081, FR-082, FR-083, FR-096, FR-097, FR-098, FR-099, FR-106, FR-107, FR-108, BR-ATT-016, BR-ATT-017, BR-ATT-018, BR-ATT-019, BR-ATT-020, BR-ATT-032, BR-ATT-034, BR-ATT-035, NFR-002, NFR-003, NFR-004, NFR-005, NFR-011, NFR-012, NFR-013, NFR-014, NFR-016, NFR-017, NFR-024, NFR-026, NFR-027, NFR-029, NFR-030, NFR-031, NFR-036, NFR-037, NFR-048, NFR-056, NFR-067, NFR-068, NFR-069, NFR-070, NFR-071, NFR-075, NFR-077, NFR-080, NFR-082, NFR-084, NFR-086, NFR-089, NFR-090, NFR-091, NFR-092, NFR-094, NFR-096, NFR-104, NFR-105, NFR-106, UX-001, UX-002, UX-003, UX-004, UX-005, UX-006, UX-007, UX-008, UX-009, UX-011, UX-016, UX-017, UX-027, UX-028, UX-030, DATA-005, DATA-017, DATA-018, DATA-023, API-003, API-004, API-006, HW-001, HW-002, HW-003, HW-004, HW-005, HW-006, HW-007, HW-008, HW-009, HW-010, HW-011, HW-012, HW-013, HW-015, HW-016, HW-017, HW-019, HW-020, SEC-001, SEC-002, SEC-003, SEC-004, SEC-016, SEC-024, SEC-025, OPS-015, OPS-020, OPS-021, OPS-024, OPS-025, TEST-005, TEST-006, TEST-008, TEST-009 |
| web:station (provisional offline result) | 24 | FR-027, FR-028, FR-029, FR-030, BR-ATT-001, BR-ATT-002, BR-ATT-003, BR-ATT-004, BR-ATT-005, BR-ATT-006, BR-ATT-007, BR-ATT-008, BR-ATT-009, BR-ATT-010, BR-ATT-011, BR-ATT-012, BR-ATT-013, BR-ATT-014, BR-ATT-015, BR-ATT-029, BR-ATT-030, BR-ATT-031, BR-ATT-033, BR-ATT-036 |
| web:students | 17 | FR-057, FR-058, FR-059, FR-060, FR-061, FR-062, FR-063, FR-064, FR-065, FR-066, FR-067, FR-068, FR-114, DATA-003, DATA-004, DATA-022, SEC-005 |
| web:today | 32 | FR-018, FR-019, FR-020, FR-021, FR-022, FR-025, FR-026, FR-036, FR-037, FR-038, FR-039, FR-040, FR-054, FR-055, FR-056, FR-100, NFR-006, NFR-015, NFR-021, NFR-068, NFR-069, NFR-073, NFR-075, UX-010, UX-012, UX-015, UX-021, DATA-006, DATA-007, API-010, TEST-008, TEST-009 |
| web:users | 41 | FR-069, FR-070, FR-071, FR-072, FR-073, FR-074, FR-075, FR-076, FR-077, FR-102, NFR-025, NFR-045, NFR-046, NFR-047, NFR-049, NFR-051, NFR-065, NFR-095, DATA-001, DATA-002, DATA-010, DATA-012, DATA-013, DATA-016, DATA-020, API-001, API-002, API-005, API-007, API-008, API-011, API-017, API-018, SEC-006, SEC-007, SEC-010, SEC-011, SEC-012, SEC-013, SEC-014, SEC-020 |

## Requirement matrix

| ID | Type | Phase | Scope | Defined in | Primary WP | Supporting WPs | TCs | Automated ref | Acceptance |
|---|---|---|---|---|---|---|---|---|---|
| BIZ-001 | BIZ | - | Business-level (BIZ) | DOC-002 | WP-A1 | WP-K1, WP-G2, WP-G7 | 2 | yes | pending |
| BIZ-002 | BIZ | - | Business-level (BIZ) | DOC-002 | WP-A1 | WP-K1, WP-G2, WP-G7 | 1 | yes | pending |
| BIZ-003 | BIZ | - | Business-level (BIZ) | DOC-002 | WP-A1 | WP-K1, WP-G2, WP-G7 | 1 | yes | pending |
| BIZ-004 | BIZ | - | Business-level (BIZ) | DOC-002 | WP-A1 | WP-K1, WP-B2, WP-G7 | 1 | yes | pending |
| BIZ-005 | BIZ | - | Business-level (BIZ) | DOC-002 | WP-A1 | WP-K1, WP-G7 | 2 | yes | pending |
| BIZ-006 | BIZ | - | Business-level (BIZ) | DOC-002 | WP-A1 | WP-K1, WP-B2, WP-G7 | 2 | yes | pending |
| BIZ-007 | BIZ | - | Business-level (BIZ) | DOC-002 | WP-A1 | WP-K1, WP-G7 | 1 | no | pending |
| BIZ-008 | BIZ | - | Business-level (BIZ) | DOC-002 | WP-A1 | WP-K1, WP-G2, WP-G7 | 3 | yes | pending |
| BIZ-009 | BIZ | - | Business-level (BIZ) | DOC-002 | WP-A1 | WP-K1, WP-G7 | 2 | yes | pending |
| BIZ-010 | BIZ | - | Business-level (BIZ) | DOC-002 | WP-A1 | WP-K1, WP-G7 | 2 | yes | pending |
| BIZ-011 | BIZ | - | Business-level (BIZ) | DOC-002 | WP-A1 | WP-K1, WP-G7 | 1 | no | pending |
| BIZ-012 | BIZ | - | Business-level (BIZ) | DOC-002 | WP-A1 | WP-K1, WP-G7 | 1 | no | pending |
| FR-001 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-D1 | WP-G2 | 1 | yes | pending |
| FR-002 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-D1 | - | 1 | yes | pending |
| FR-003 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-D1 | WP-C6 | 2 | yes | pending |
| FR-004 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-D2 | - | 1 | yes | pending |
| FR-005 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-D2 | - | 3 | yes | pending |
| FR-006 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-D2 | - | 2 | yes | pending |
| FR-007 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-D1 | - | 2 | yes | pending |
| FR-008 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-D2 | WP-G4 | 4 | yes | pending |
| FR-009 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-D1 | WP-D3 | 1 | yes | pending |
| FR-010 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C1 | WP-D1, WP-D3 | 1 | yes | pending |
| FR-011 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-D1 | - | 1 | yes | pending |
| FR-012 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-D1 | - | 1 | yes | pending |
| FR-013 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C1 | - | 1 | yes | pending |
| FR-014 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C1 | - | 3 | yes | pending |
| FR-015 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C1 | - | 1 | yes | pending |
| FR-016 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C1 | - | 1 | yes | pending |
| FR-017 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C1 | - | 1 | yes | pending |
| FR-018 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C2 | WP-F2, WP-G2 | 1 | yes | pending |
| FR-019 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C2 | WP-F2 | 2 | yes | pending |
| FR-020 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C2 | WP-F2, WP-G2 | 3 | yes | pending |
| FR-021 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C2 | WP-F2 | 1 | yes | pending |
| FR-022 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C2 | WP-F2 | 2 | yes | pending |
| FR-023 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-D1 | - | 2 | yes | pending |
| FR-024 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C1 | - | 2 | yes | pending |
| FR-025 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C2 | WP-F2 | 1 | yes | pending |
| FR-026 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C3 | WP-F2 | 1 | yes | pending |
| FR-027 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-F2 | - | 1 | yes | pending |
| FR-028 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-F2 | - | 2 | yes | pending |
| FR-029 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-F2 | - | 2 | yes | pending |
| FR-030 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-F2 | - | 1 | yes | pending |
| FR-031 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-D1 | WP-A2 | 1 | yes | pending |
| FR-032 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-D1 | - | 1 | yes | pending |
| FR-033 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-D1 | - | 1 | no | pending |
| FR-034 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-D1 | - | 1 | yes | pending |
| FR-035 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-D1 | - | 1 | yes | pending |
| FR-036 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C9 | WP-D4, WP-G2 | 2 | yes | pending |
| FR-037 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C9 | WP-D4, WP-G2 | 2 | yes | pending |
| FR-038 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C9 | WP-D4 | 2 | yes | pending |
| FR-039 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C9 | WP-D4 | 1 | yes | pending |
| FR-040 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C9 | WP-D4 | 1 | yes | pending |
| FR-041 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C13 | - | 1 | yes | pending |
| FR-042 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C13 | WP-D5 | 2 | yes | pending |
| FR-043 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C13 | WP-D5 | 1 | yes | pending |
| FR-044 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C13 | WP-D5 | 1 | yes | pending |
| FR-045 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C10 | WP-D5 | 1 | yes | pending |
| FR-046 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C10 | WP-D5 | 1 | yes | pending |
| FR-047 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C10 | WP-D5 | 1 | yes | pending |
| FR-048 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C10 | WP-D5 | 3 | yes | pending |
| FR-049 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C10 | WP-D5 | 1 | yes | pending |
| FR-050 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C10 | WP-C11, WP-D5 | 1 | yes | pending |
| FR-051 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C11 | WP-D5 | 1 | yes | pending |
| FR-052 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-D5 | WP-C10 | 1 | yes | pending |
| FR-053 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C10 | WP-D5 | 1 | yes | pending |
| FR-054 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C3 | WP-F2, WP-D5 | 2 | yes | pending |
| FR-055 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C3 | WP-D4, WP-D5 | 1 | yes | pending |
| FR-056 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C3 | WP-D5 | 2 | yes | pending |
| FR-057 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C5 | WP-D6 | 3 | yes | pending |
| FR-058 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C5 | WP-C7, WP-D6 | 1 | yes | pending |
| FR-059 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C5 | WP-D6 | 2 | yes | pending |
| FR-060 | FR | P1P | In scope (P1/P1P) | DOC-003 | WP-C5 | WP-D6 | 1 | yes | pending |
| FR-061 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C5 | WP-D6 | 1 | yes | pending |
| FR-062 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C5 | WP-D6 | 1 | yes | pending |
| FR-063 | FR | P1P | In scope (P1/P1P) | DOC-003 | WP-C5 | WP-D6 | 1 | yes | pending |
| FR-064 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C6 | WP-D6 | 2 | yes | pending |
| FR-065 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C6 | WP-D6 | 1 | yes | pending |
| FR-066 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C6 | WP-D6 | 2 | yes | pending |
| FR-067 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C6 | WP-D6 | 1 | yes | pending |
| FR-068 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C6 | WP-D6 | 1 | yes | pending |
| FR-069 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-F1 | WP-D8 | 1 | yes | pending |
| FR-070 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-F1 | WP-D8 | 1 | yes | pending |
| FR-071 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-F1 | WP-D8 | 1 | yes | pending |
| FR-072 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-F1 | WP-D8, WP-H2 | 1 | yes | pending |
| FR-073 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-F1 | WP-D8 | 1 | yes | pending |
| FR-074 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-F1 | WP-D8 | 1 | yes | pending |
| FR-075 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-F1 | WP-D8 | 2 | yes | pending |
| FR-076 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-F1 | WP-D8 | 1 | yes | pending |
| FR-077 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-F1 | WP-D8 | 1 | yes | pending |
| FR-078 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C8 | WP-D8 | 1 | yes | pending |
| FR-079 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C8 | WP-D8 | 1 | yes | pending |
| FR-080 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-D3 | WP-C8 | 3 | yes | pending |
| FR-081 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C8 | WP-D3, WP-D8 | 1 | yes | pending |
| FR-082 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C8 | WP-D8 | 1 | yes | pending |
| FR-083 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C8 | WP-D8 | 1 | yes | pending |
| FR-084 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C13 | WP-D7 | 2 | yes | pending |
| FR-085 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C13 | WP-D7 | 1 | yes | pending |
| FR-086 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C13 | WP-D7 | 1 | yes | pending |
| FR-087 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C13 | WP-D7 | 1 | yes | pending |
| FR-088 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C14 | WP-D7 | 2 | yes | pending |
| FR-089 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C14 | WP-D7 | 1 | yes | pending |
| FR-090 | FR | P1P | In scope (P1/P1P) | DOC-003 | WP-C11 | WP-D7 | 1 | yes | pending |
| FR-091 | FR | P2 | Deferred (P2/P3) | DOC-003 | WP-C13 | - | 1 | yes | pending |
| FR-092 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C7 | WP-D6 | 2 | yes | pending |
| FR-093 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C7 | WP-D6 | 1 | yes | pending |
| FR-094 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C7 | WP-D6 | 1 | yes | pending |
| FR-095 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C7 | WP-D6 | 1 | yes | pending |
| FR-096 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-D2 | WP-G4 | 3 | yes | pending |
| FR-097 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-D2 | WP-C8 | 2 | yes | pending |
| FR-098 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-D2 | WP-F2, WP-C4 | 1 | yes | pending |
| FR-099 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C4 | WP-C1, WP-D2, WP-G4 | 3 | yes | pending |
| FR-100 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-D4 | WP-C9, WP-D2 | 3 | yes | pending |
| FR-101 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C10 | - | 1 | yes | pending |
| FR-102 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-F1 | WP-C12 | 3 | yes | pending |
| FR-103 | FR | P1P | In scope (P1/P1P) | DOC-003 | WP-C12 | - | 1 | yes | pending |
| FR-104 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C12 | WP-D8 | 1 | yes | pending |
| FR-105 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C11 | WP-D5, WP-J2 | 1 | yes | pending |
| FR-106 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-A2 | - | 1 | yes | pending |
| FR-107 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-A2 | - | 1 | yes | pending |
| FR-108 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-A2 | - | 2 | yes | pending |
| FR-109 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-B1 | WP-I1, WP-J1 | 1 | yes | pending |
| FR-110 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-B2 | - | 1 | yes | pending |
| FR-111 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-B2 | - | 1 | yes | pending |
| FR-112 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-B2 | - | 1 | yes | pending |
| FR-113 | FR | P1P | In scope (P1/P1P) | DOC-003 | WP-C15 | WP-D8 | 1 | yes | pending |
| FR-114 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C5 | WP-C15 | 1 | yes | pending |
| FR-115 | FR | P1 | In scope (P1/P1P) | DOC-003 | WP-C14 | WP-B2 | 1 | yes | pending |
| BR-ATT-001 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-F2 | WP-C1, WP-C6 | 1 | yes | pending |
| BR-ATT-002 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-F2 | WP-C1, WP-C6 | 1 | yes | pending |
| BR-ATT-003 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-F2 | WP-C1, WP-C5 | 1 | yes | pending |
| BR-ATT-004 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-F2 | WP-C1, WP-C5 | 1 | yes | pending |
| BR-ATT-005 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-F2 | WP-C2 | 1 | yes | pending |
| BR-ATT-006 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-F2 | WP-C2, WP-C9 | 1 | yes | pending |
| BR-ATT-007 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-F2 | - | 1 | yes | pending |
| BR-ATT-008 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-F2 | WP-C2 | 1 | yes | pending |
| BR-ATT-009 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-F2 | WP-C2 | 1 | yes | pending |
| BR-ATT-010 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-F2 | - | 1 | yes | pending |
| BR-ATT-011 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-F2 | WP-C2 | 2 | yes | pending |
| BR-ATT-012 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-F2 | WP-C13 | 2 | yes | pending |
| BR-ATT-013 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-F2 | WP-C3 | 1 | yes | pending |
| BR-ATT-014 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-F2 | WP-C3 | 1 | yes | pending |
| BR-ATT-015 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-F2 | WP-C3 | 1 | yes | pending |
| BR-ATT-016 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-D1 | WP-F2 | 1 | yes | pending |
| BR-ATT-017 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-C1 | - | 1 | yes | pending |
| BR-ATT-018 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-D2 | WP-G4 | 1 | yes | pending |
| BR-ATT-019 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-D2 | WP-G4 | 1 | yes | pending |
| BR-ATT-020 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-C8 | WP-D3 | 1 | yes | pending |
| BR-ATT-021 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-C10 | - | 1 | yes | pending |
| BR-ATT-022 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-C10 | - | 1 | yes | pending |
| BR-ATT-023 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-C10 | - | 1 | yes | pending |
| BR-ATT-024 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-C10 | - | 2 | yes | pending |
| BR-ATT-025 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-C10 | - | 1 | yes | pending |
| BR-ATT-026 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-C10 | - | 1 | yes | pending |
| BR-ATT-027 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-C11 | - | 1 | yes | pending |
| BR-ATT-028 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-C12 | WP-F1, WP-C10 | 1 | yes | pending |
| BR-ATT-029 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-F2 | - | 1 | yes | pending |
| BR-ATT-030 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-F2 | - | 1 | yes | pending |
| BR-ATT-031 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-F2 | - | 1 | yes | pending |
| BR-ATT-032 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-C4 | WP-F2, WP-D2 | 1 | yes | pending |
| BR-ATT-033 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-F2 | - | 1 | yes | pending |
| BR-ATT-034 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-C1 | WP-C15 | 1 | yes | pending |
| BR-ATT-035 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-D1 | WP-A2 | 1 | yes | pending |
| BR-ATT-036 | BR-ATT | P1 | In scope (P1/P1P) | DOC-005 | WP-F2 | WP-C13, WP-C14 | 2 | yes | pending |
| NFR-001 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-G3 | WP-C1 | 2 | yes | pending |
| NFR-002 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-D2 | - | 1 | yes | pending |
| NFR-003 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C1 | WP-G3 | 1 | yes | pending |
| NFR-004 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C1 | WP-G3 | 1 | yes | pending |
| NFR-005 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C1 | WP-E1, WP-E2, WP-G3 | 2 | yes | pending |
| NFR-006 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C9 | WP-G3 | 2 | yes | pending |
| NFR-007 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-F3 | WP-G3 | 1 | no | pending |
| NFR-008 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C13 | WP-E1, WP-E2, WP-G3 | 1 | yes | pending |
| NFR-009 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C14 | WP-D7, WP-G3 | 1 | yes | pending |
| NFR-010 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-G3 | WP-E2 | 2 | yes | pending |
| NFR-011 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C1 | - | 1 | yes | pending |
| NFR-012 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C1 | - | 1 | yes | pending |
| NFR-013 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-D2 | WP-C4, WP-G4 | 3 | yes | pending |
| NFR-014 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C1 | - | 2 | yes | pending |
| NFR-015 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C2 | WP-G7 | 1 | yes | pending |
| NFR-016 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-HI1 | - | 1 | no | pending |
| NFR-017 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C8 | - | 1 | yes | pending |
| NFR-018 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C16 | - | 1 | yes | pending |
| NFR-019 | NFR | P1P | In scope (P1/P1P) | DOC-018 | WP-I2 | - | 1 | no | pending |
| NFR-020 | NFR | P1P | In scope (P1/P1P) | DOC-018 | WP-C16 | - | 1 | yes | pending |
| NFR-021 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C9 | WP-D4 | 1 | yes | pending |
| NFR-022 | NFR | P1P | In scope (P1/P1P) | DOC-018 | WP-I2 | - | 1 | no | pending |
| NFR-023 | NFR | P1P | In scope (P1/P1P) | DOC-018 | WP-I1 | - | 1 | no | pending |
| NFR-024 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-D2 | WP-G4 | 3 | yes | pending |
| NFR-025 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-F1 | - | 1 | yes | pending |
| NFR-026 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-D2 | - | 4 | yes | pending |
| NFR-027 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-D2 | - | 1 | yes | pending |
| NFR-028 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C10 | - | 1 | yes | pending |
| NFR-029 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C4 | - | 1 | yes | pending |
| NFR-030 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-D2 | WP-G4 | 1 | yes | pending |
| NFR-031 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-D2 | WP-C8 | 1 | yes | pending |
| NFR-032 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-B2 | - | 1 | yes | pending |
| NFR-033 | NFR | P1P | In scope (P1/P1P) | DOC-018 | WP-H4 | - | 2 | yes | pending |
| NFR-034 | NFR | P1P | In scope (P1/P1P) | DOC-018 | WP-H4 | - | 3 | yes | pending |
| NFR-035 | NFR | P1P | In scope (P1/P1P) | DOC-018 | WP-H5 | WP-H4 | 1 | no | pending |
| NFR-036 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-D2 | WP-C4 | 1 | yes | pending |
| NFR-037 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-HI2 | WP-J3 | 1 | no | pending |
| NFR-038 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-H4 | - | 3 | no | pending |
| NFR-039 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-H4 | - | 1 | no | pending |
| NFR-040 | NFR | P1P | In scope (P1/P1P) | DOC-018 | WP-H4 | - | 1 | no | pending |
| NFR-041 | NFR | P1P | In scope (P1/P1P) | DOC-018 | WP-H4 | - | 1 | no | pending |
| NFR-042 | NFR | P1P | In scope (P1/P1P) | DOC-018 | WP-H4 | - | 1 | no | pending |
| NFR-043 | NFR | P1P | In scope (P1/P1P) | DOC-018 | WP-H4 | - | 1 | no | pending |
| NFR-044 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-H4 | - | 1 | no | pending |
| NFR-045 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-F1 | WP-I2 | 1 | yes | pending |
| NFR-046 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-F1 | - | 1 | yes | pending |
| NFR-047 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-F1 | - | 1 | yes | pending |
| NFR-048 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C8 | WP-H2 | 1 | yes | pending |
| NFR-049 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-F1 | WP-H2 | 1 | yes | pending |
| NFR-050 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C12 | - | 1 | yes | pending |
| NFR-051 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-F1 | WP-I2 | 1 | no | pending |
| NFR-052 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-H1 | - | 1 | yes | pending |
| NFR-053 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-H1 | - | 1 | no | pending |
| NFR-054 | NFR | P1P | In scope (P1/P1P) | DOC-018 | WP-H1 | - | 1 | no | pending |
| NFR-055 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C10 | WP-H2 | 1 | yes | pending |
| NFR-056 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-D1 | WP-H3 | 1 | yes | pending |
| NFR-057 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C15 | WP-H3 | 1 | yes | pending |
| NFR-058 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-H1 | - | 1 | yes | pending |
| NFR-059 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-H1 | - | 1 | yes | pending |
| NFR-060 | NFR | P1P | In scope (P1/P1P) | DOC-018 | WP-C15 | - | 1 | yes | pending |
| NFR-061 | NFR | P1P | In scope (P1/P1P) | DOC-018 | WP-C15 | - | 1 | yes | pending |
| NFR-062 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-H3 | - | 1 | no | pending |
| NFR-063 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-G3 | - | 2 | yes | pending |
| NFR-064 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-I3 | - | 1 | no | pending |
| NFR-065 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-F1 | - | 1 | yes | pending |
| NFR-066 | NFR | P1P | In scope (P1/P1P) | DOC-018 | WP-E1 | - | 1 | no | pending |
| NFR-067 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-D1 | - | 1 | no | pending |
| NFR-068 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-G6 | WP-D1 | 15 | no | pending |
| NFR-069 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-G6 | WP-D1 | 3 | no | pending |
| NFR-070 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-D1 | - | 1 | yes | pending |
| NFR-071 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-D1 | - | 1 | yes | pending |
| NFR-072 | NFR | P1P | In scope (P1/P1P) | DOC-018 | WP-G7 | WP-G6 | 1 | no | pending |
| NFR-073 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-D4 | WP-G6 | 1 | yes | pending |
| NFR-074 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-D5 | WP-G6 | 1 | yes | pending |
| NFR-075 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-G6 | - | 1 | no | pending |
| NFR-076 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C10 | - | 1 | yes | pending |
| NFR-077 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-A2 | WP-F3 | 2 | yes | pending |
| NFR-078 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-F3 | - | 1 | no | pending |
| NFR-079 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-F3 | WP-D9 | 1 | yes | pending |
| NFR-080 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-D9 | WP-G5 | 4 | yes | pending |
| NFR-081 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-F3 | WP-D9 | 1 | yes | pending |
| NFR-082 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-D1 | - | 1 | yes | pending |
| NFR-083 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-F3 | WP-D9, WP-G5 | 1 | no | pending |
| NFR-084 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-D1 | - | 1 | yes | pending |
| NFR-085 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-F3 | WP-D9, WP-G5 | 1 | no | pending |
| NFR-086 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-D9 | WP-G5 | 1 | no | pending |
| NFR-087 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-G8 | WP-HI2 | 1 | yes | pending |
| NFR-088 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-B1 | - | 2 | no | pending |
| NFR-089 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-HI1 | - | 1 | no | pending |
| NFR-090 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-HI2 | - | 1 | no | pending |
| NFR-091 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-D2 | - | 1 | yes | pending |
| NFR-092 | NFR | P1P | In scope (P1/P1P) | DOC-018 | WP-I4 | WP-G8 | 1 | yes | pending |
| NFR-093 | NFR | P1P | In scope (P1/P1P) | DOC-018 | WP-I1 | - | 1 | no | pending |
| NFR-094 | NFR | P1P | In scope (P1/P1P) | DOC-018 | WP-I4 | WP-G8 | 1 | yes | pending |
| NFR-095 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-F1 | - | 1 | no | pending |
| NFR-096 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-D3 | - | 1 | yes | pending |
| NFR-097 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-G1 | WP-I1 | 1 | yes | pending |
| NFR-098 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-B1 | WP-J1 | 1 | no | pending |
| NFR-099 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-J3 | - | 1 | no | pending |
| NFR-100 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-H1 | - | 1 | yes | pending |
| NFR-101 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-I3 | - | 1 | no | pending |
| NFR-102 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-I3 | WP-C16 | 1 | yes | pending |
| NFR-103 | NFR | P1P | In scope (P1/P1P) | DOC-018 | WP-I3 | WP-C16 | 1 | no | pending |
| NFR-104 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C8 | WP-I3 | 1 | yes | pending |
| NFR-105 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C8 | WP-I3 | 1 | yes | pending |
| NFR-106 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C8 | WP-I3 | 1 | yes | pending |
| NFR-107 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-H4 | WP-I3 | 1 | no | pending |
| NFR-108 | NFR | P1 | In scope (P1/P1P) | DOC-018 | WP-C16 | WP-I3 | 1 | yes | pending |
| NFR-109 | NFR | P1P | In scope (P1/P1P) | DOC-018 | WP-C15 | - | 1 | yes | pending |
| UX-001 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-D1 | - | 2 | yes | pending |
| UX-002 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-D1 | - | 1 | yes | pending |
| UX-003 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-D1 | - | 1 | yes | pending |
| UX-004 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-D1 | - | 1 | yes | pending |
| UX-005 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-D1 | - | 1 | yes | pending |
| UX-006 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-D1 | - | 1 | yes | pending |
| UX-007 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-D1 | - | 1 | yes | pending |
| UX-008 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-HI2 | - | 1 | no | pending |
| UX-009 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-A2 | WP-D1 | 1 | yes | pending |
| UX-010 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-D4 | - | 1 | yes | pending |
| UX-011 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-D3 | - | 1 | yes | pending |
| UX-012 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-C9 | WP-D4 | 1 | yes | pending |
| UX-013 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-C13 | - | 1 | yes | pending |
| UX-014 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-D5 | - | 1 | yes | pending |
| UX-015 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-D4 | - | 1 | yes | pending |
| UX-016 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-A2 | WP-F3 | 1 | yes | pending |
| UX-017 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-A2 | WP-F3 | 1 | yes | pending |
| UX-018 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-F3 | WP-D9 | 1 | yes | pending |
| UX-019 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-F3 | WP-D9 | 1 | yes | pending |
| UX-020 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-F3 | WP-D9 | 1 | no | pending |
| UX-021 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-D4 | - | 1 | yes | pending |
| UX-022 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-D5 | - | 1 | yes | pending |
| UX-023 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-D5 | WP-C7, WP-D6 | 1 | yes | pending |
| UX-024 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-D5 | - | 1 | yes | pending |
| UX-025 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-F3 | - | 1 | yes | pending |
| UX-026 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-F3 | WP-D9 | 1 | no | pending |
| UX-027 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-A2 | WP-D9 | 2 | yes | pending |
| UX-028 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-A2 | - | 1 | yes | pending |
| UX-029 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-J2 | WP-A2 | 1 | no | pending |
| UX-030 | UX | P1 | In scope (P1/P1P) | DOC-007 | WP-D1 | - | 16 | yes | pending |
| DATA-001 | DATA | P1 | In scope (P1/P1P) | DOC-004 | WP-F1 | - | 1 | no | pending |
| DATA-002 | DATA | P1 | In scope (P1/P1P) | DOC-004 | WP-F1 | - | 1 | yes | pending |
| DATA-003 | DATA | P1 | In scope (P1/P1P) | DOC-004 | WP-C5 | - | 1 | yes | pending |
| DATA-004 | DATA | P1 | In scope (P1/P1P) | DOC-004 | WP-C6 | - | 1 | yes | pending |
| DATA-005 | DATA | P1 | In scope (P1/P1P) | DOC-004 | WP-C1 | - | 1 | yes | pending |
| DATA-006 | DATA | P1 | In scope (P1/P1P) | DOC-004 | WP-C2 | - | 1 | yes | pending |
| DATA-007 | DATA | P1 | In scope (P1/P1P) | DOC-004 | WP-C2 | - | 1 | yes | pending |
| DATA-008 | DATA | P1 | In scope (P1/P1P) | DOC-004 | WP-C10 | - | 1 | yes | pending |
| DATA-009 | DATA | P1 | In scope (P1/P1P) | DOC-004 | WP-C12 | - | 2 | yes | pending |
| DATA-010 | DATA | P1 | In scope (P1/P1P) | DOC-004 | WP-F1 | - | 1 | yes | pending |
| DATA-011 | DATA | P1 | In scope (P1/P1P) | DOC-004 | WP-E1 | WP-C2 | 2 | yes | pending |
| DATA-012 | DATA | P1 | In scope (P1/P1P) | DOC-004 | WP-F1 | WP-E1 | 1 | yes | pending |
| DATA-013 | DATA | P1 | In scope (P1/P1P) | DOC-004 | WP-F1 | WP-E1 | 1 | yes | pending |
| DATA-014 | DATA | P1 | In scope (P1/P1P) | DOC-004 | WP-B2 | - | 1 | yes | pending |
| DATA-015 | DATA | P1 | In scope (P1/P1P) | DOC-004 | WP-C7 | - | 1 | yes | pending |
| DATA-016 | DATA | P1 | In scope (P1/P1P) | DOC-004 | WP-F1 | - | 1 | no | pending |
| DATA-017 | DATA | P1 | In scope (P1/P1P) | DOC-004 | WP-C8 | - | 1 | yes | pending |
| DATA-018 | DATA | P1 | In scope (P1/P1P) | DOC-004 | WP-C1 | - | 1 | yes | pending |
| DATA-019 | DATA | P1P | In scope (P1/P1P) | DOC-004 | WP-C15 | - | 1 | yes | pending |
| DATA-020 | DATA | P1 | In scope (P1/P1P) | DOC-004 | WP-F1 | - | 1 | yes | pending |
| DATA-021 | DATA | P1 | In scope (P1/P1P) | DOC-004 | WP-C14 | - | 1 | yes | pending |
| DATA-022 | DATA | P1 | In scope (P1/P1P) | DOC-004 | WP-C5 | - | 1 | yes | pending |
| DATA-023 | DATA | P1 | In scope (P1/P1P) | DOC-004 | WP-D2 | - | 2 | yes | pending |
| DATA-024 | DATA | P1 | In scope (P1/P1P) | DOC-004 | WP-C14 | - | 1 | yes | pending |
| API-001 | API | P1 | In scope (P1/P1P) | DOC-015 | WP-F1 | WP-B1, WP-J1 | 2 | yes | pending |
| API-002 | API | P1 | In scope (P1/P1P) | DOC-015 | WP-F1 | WP-B1, WP-J1 | 1 | yes | pending |
| API-003 | API | P1 | In scope (P1/P1P) | DOC-015 | WP-C1 | - | 1 | yes | pending |
| API-004 | API | P1 | In scope (P1/P1P) | DOC-015 | WP-C1 | - | 2 | yes | pending |
| API-005 | API | P1 | In scope (P1/P1P) | DOC-015 | WP-F1 | WP-H2 | 2 | yes | pending |
| API-006 | API | P1 | In scope (P1/P1P) | DOC-015 | WP-C8 | WP-H2 | 1 | yes | pending |
| API-007 | API | P1 | In scope (P1/P1P) | DOC-015 | WP-F1 | - | 2 | yes | pending |
| API-008 | API | P1 | In scope (P1/P1P) | DOC-015 | WP-F1 | - | 1 | yes | pending |
| API-009 | API | P1 | In scope (P1/P1P) | DOC-015 | WP-B1 | - | 1 | yes | pending |
| API-010 | API | P1 | In scope (P1/P1P) | DOC-015 | WP-C9 | - | 1 | yes | pending |
| API-011 | API | P1 | In scope (P1/P1P) | DOC-015 | WP-F1 | WP-H1 | 1 | yes | pending |
| API-012 | API | P1 | In scope (P1/P1P) | DOC-015 | WP-B1 | - | 1 | yes | pending |
| API-013 | API | P1 | In scope (P1/P1P) | DOC-015 | WP-B2 | - | 1 | yes | pending |
| API-014 | API | P2 | Deferred (P2/P3) | DOC-015 | WP-B2 | - | 1 | yes | pending |
| API-015 | API | P1 | In scope (P1/P1P) | DOC-015 | WP-B2 | WP-B1, WP-C14, WP-J1 | 1 | yes | pending |
| API-016 | API | P1 | In scope (P1/P1P) | DOC-015 | WP-B2 | - | 1 | yes | pending |
| API-017 | API | P1 | In scope (P1/P1P) | DOC-015 | WP-F1 | WP-H1 | 1 | yes | pending |
| API-018 | API | P1 | In scope (P1/P1P) | DOC-015 | WP-F1 | WP-H1 | 1 | yes | pending |
| API-019 | API | P1 | In scope (P1/P1P) | DOC-015 | WP-C14 | - | 1 | yes | pending |
| API-020 | API | P1 | In scope (P1/P1P) | DOC-015 | WP-C14 | - | 1 | yes | pending |
| HW-001 | HW | P1 | In scope (P1/P1P) | DOC-012 | WP-HI1 | - | 4 | no | pending |
| HW-002 | HW | P1 | In scope (P1/P1P) | DOC-016 | WP-D3 | WP-HI1 | 3 | yes | pending |
| HW-003 | HW | P1 | In scope (P1/P1P) | DOC-016 | WP-D3 | WP-HI1 | 3 | no | pending |
| HW-004 | HW | P1 | In scope (P1/P1P) | DOC-021 | WP-HI1 | - | 1 | no | pending |
| HW-005 | HW | P1 | In scope (P1/P1P) | DOC-012 | WP-HI2 | - | 1 | no | pending |
| HW-006 | HW | P1 | In scope (P1/P1P) | DOC-012 | WP-HI2 | - | 1 | yes | pending |
| HW-007 | HW | P1 | In scope (P1/P1P) | DOC-021 | WP-HI2 | - | 1 | no | pending |
| HW-008 | HW | P1 | In scope (P1/P1P) | DOC-021 | WP-HI2 | - | 1 | no | pending |
| HW-009 | HW | P1 | In scope (P1/P1P) | DOC-012 | WP-HI2 | - | 1 | yes | pending |
| HW-010 | HW | P1 | In scope (P1/P1P) | DOC-021 | WP-HI2 | - | 1 | no | pending |
| HW-011 | HW | P1 | In scope (P1/P1P) | DOC-016 | WP-HI2 | - | 2 | no | pending |
| HW-012 | HW | P1 | In scope (P1/P1P) | DOC-021 | WP-HI1 | - | 16 | yes | pending |
| HW-013 | HW | P1 | In scope (P1/P1P) | DOC-016 | WP-HI1 | - | 1 | no | pending |
| HW-014 | HW | P1 | In scope (P1/P1P) | DOC-012 | WP-F3 | WP-HI2 | 1 | no | pending |
| HW-015 | HW | P1 | In scope (P1/P1P) | DOC-021 | WP-HI2 | - | 1 | no | pending |
| HW-016 | HW | P1 | In scope (P1/P1P) | DOC-016 | WP-HI1 | - | 1 | yes | pending |
| HW-017 | HW | P1 | In scope (P1/P1P) | DOC-016 | WP-D3 | WP-HI1 | 1 | yes | pending |
| HW-018 | HW | P3 | Deferred (P2/P3) | DOC-021 | WP-HI3 | - | 1 | no | pending |
| HW-019 | HW | P1P | In scope (P1/P1P) | DOC-016 | WP-HI2 | - | 1 | no | pending |
| HW-020 | HW | P1 | In scope (P1/P1P) | DOC-021 | WP-HI2 | - | 2 | yes | pending |
| SEC-001 | SEC | P1 | In scope (P1/P1P) | DOC-017 | WP-HI2 | - | 2 | yes | pending |
| SEC-002 | SEC | P1 | In scope (P1/P1P) | DOC-017 | WP-C8 | - | 2 | yes | pending |
| SEC-003 | SEC | P1 | In scope (P1/P1P) | DOC-004 | WP-D1 | WP-H3 | 1 | yes | pending |
| SEC-004 | SEC | P1 | In scope (P1/P1P) | DOC-017 | WP-D1 | WP-H1 | 3 | yes | pending |
| SEC-005 | SEC | P1 | In scope (P1/P1P) | DOC-004 | WP-C6 | - | 2 | yes | pending |
| SEC-006 | SEC | P1 | In scope (P1/P1P) | DOC-004 | WP-F1 | WP-H2 | 3 | yes | pending |
| SEC-007 | SEC | P1 | In scope (P1/P1P) | DOC-004 | WP-F1 | - | 2 | yes | pending |
| SEC-008 | SEC | P1 | In scope (P1/P1P) | DOC-004 | WP-H1 | WP-F1 | 1 | yes | pending |
| SEC-009 | SEC | P1 | In scope (P1/P1P) | DOC-004 | WP-C14 | - | 2 | yes | pending |
| SEC-010 | SEC | P1 | In scope (P1/P1P) | DOC-004 | WP-F1 | - | 1 | yes | pending |
| SEC-011 | SEC | P1 | In scope (P1/P1P) | DOC-004 | WP-F1 | - | 2 | yes | pending |
| SEC-012 | SEC | P1 | In scope (P1/P1P) | DOC-004 | WP-F1 | - | 1 | yes | pending |
| SEC-013 | SEC | P1 | In scope (P1/P1P) | DOC-004 | WP-F1 | - | 1 | yes | pending |
| SEC-014 | SEC | P1P | In scope (P1/P1P) | DOC-004 | WP-F1 | - | 1 | yes | pending |
| SEC-015 | SEC | P1 | In scope (P1/P1P) | DOC-004 | WP-C12 | - | 1 | yes | pending |
| SEC-016 | SEC | P1 | In scope (P1/P1P) | DOC-004 | WP-C1 | - | 1 | yes | pending |
| SEC-017 | SEC | P1P | In scope (P1/P1P) | DOC-021 | WP-H1 | - | 1 | yes | pending |
| SEC-018 | SEC | P1P | In scope (P1/P1P) | DOC-021 | WP-H1 | - | 1 | yes | pending |
| SEC-019 | SEC | P1 | In scope (P1/P1P) | DOC-021 | WP-I2 | - | 1 | no | pending |
| SEC-020 | SEC | P1P | In scope (P1/P1P) | DOC-021 | WP-F1 | - | 1 | yes | pending |
| SEC-021 | SEC | P1 | In scope (P1/P1P) | DOC-021 | WP-I2 | - | 1 | no | pending |
| SEC-022 | SEC | P1 | In scope (P1/P1P) | DOC-021 | WP-I2 | - | 1 | yes | pending |
| SEC-023 | SEC | P1P | In scope (P1/P1P) | DOC-021 | WP-H1 | - | 1 | no | pending |
| SEC-024 | SEC | P1 | In scope (P1/P1P) | DOC-017 | WP-HI2 | - | 1 | no | pending |
| SEC-025 | SEC | P1P | In scope (P1/P1P) | DOC-017 | WP-HI2 | - | 1 | no | pending |
| SEC-026 | SEC | P1 | In scope (P1/P1P) | DOC-021 | WP-H4 | - | 3 | no | pending |
| SEC-027 | SEC | P1 | In scope (P1/P1P) | DOC-021 | WP-H4 | - | 1 | no | pending |
| SEC-028 | SEC | P1 | In scope (P1/P1P) | DOC-021 | WP-H1 | WP-H5 | 1 | yes | pending |
| SEC-029 | SEC | P1P | In scope (P1/P1P) | DOC-021 | WP-C12 | - | 1 | yes | pending |
| SEC-030 | SEC | P1 | In scope (P1/P1P) | DOC-021 | WP-H1 | - | 1 | yes | pending |
| SEC-031 | SEC | P1 | In scope (P1/P1P) | DOC-021 | WP-H3 | - | 1 | no | pending |
| SEC-032 | SEC | P1P | In scope (P1/P1P) | DOC-021 | WP-H1 | - | 1 | no | pending |
| SEC-033 | SEC | P3 | Deferred (P2/P3) | DOC-021 | WP-H1 | - | 1 | no | pending |
| SEC-034 | SEC | P3 | Deferred (P2/P3) | DOC-021 | WP-H1 | - | 1 | no | pending |
| SEC-035 | SEC | P1 | In scope (P1/P1P) | DOC-017 | WP-H3 | - | 1 | no | pending |
| SEC-036 | SEC | P1 | In scope (P1/P1P) | DOC-017 | WP-H3 | - | 1 | no | pending |
| SEC-037 | SEC | P1P | In scope (P1/P1P) | DOC-017 | WP-C15 | - | 1 | yes | pending |
| SEC-038 | SEC | P1 | In scope (P1/P1P) | DOC-017 | WP-H1 | - | 1 | yes | pending |
| SEC-039 | SEC | P1 | In scope (P1/P1P) | DOC-017 | WP-H3 | - | 1 | yes | pending |
| SEC-040 | SEC | P1 | In scope (P1/P1P) | DOC-017 | WP-H3 | - | 1 | no | pending |
| SEC-041 | SEC | P1 | In scope (P1/P1P) | DOC-017 | WP-H3 | - | 1 | no | pending |
| SEC-042 | SEC | P1 | In scope (P1/P1P) | DOC-017 | WP-E2 | - | 1 | no | pending |
| SEC-043 | SEC | P1 | In scope (P1/P1P) | DOC-017 | WP-H3 | - | 1 | no | pending |
| SEC-044 | SEC | P1 | In scope (P1/P1P) | DOC-017 | WP-H3 | WP-H5 | 1 | no | pending |
| OPS-001 | OPS | P1 | In scope (P1/P1P) | DOC-021 | WP-I1 | - | 1 | no | pending |
| OPS-002 | OPS | P1 | In scope (P1/P1P) | DOC-021 | WP-I1 | - | 1 | no | pending |
| OPS-003 | OPS | P1 | In scope (P1/P1P) | DOC-021 | WP-E1 | WP-F1 | 1 | yes | pending |
| OPS-004 | OPS | P1 | In scope (P1/P1P) | DOC-021 | WP-I1 | WP-I4, WP-J4 | 1 | yes | pending |
| OPS-005 | OPS | P1P | In scope (P1/P1P) | DOC-021 | WP-I2 | - | 1 | no | pending |
| OPS-006 | OPS | P1 | In scope (P1/P1P) | DOC-021 | WP-I3 | - | 1 | no | pending |
| OPS-007 | OPS | P1 | In scope (P1/P1P) | DOC-021 | WP-I3 | - | 1 | yes | pending |
| OPS-008 | OPS | P1 | In scope (P1/P1P) | DOC-021 | WP-H4 | WP-J3 | 1 | no | pending |
| OPS-009 | OPS | P1P | In scope (P1/P1P) | DOC-021 | WP-H4 | WP-J3 | 1 | no | pending |
| OPS-010 | OPS | P1 | In scope (P1/P1P) | DOC-021 | WP-H4 | - | 2 | no | pending |
| OPS-011 | OPS | P1 | In scope (P1/P1P) | DOC-021 | WP-I3 | - | 1 | no | pending |
| OPS-012 | OPS | P1 | In scope (P1/P1P) | DOC-021 | WP-I2 | - | 1 | yes | pending |
| OPS-013 | OPS | P1 | In scope (P1/P1P) | DOC-021 | WP-I2 | - | 1 | no | pending |
| OPS-014 | OPS | P1 | In scope (P1/P1P) | DOC-021 | WP-I2 | - | 1 | no | pending |
| OPS-015 | OPS | P1 | In scope (P1/P1P) | DOC-021 | WP-I4 | - | 1 | yes | pending |
| OPS-016 | OPS | P1 | In scope (P1/P1P) | DOC-021 | WP-C11 | WP-J2 | 1 | yes | pending |
| OPS-017 | OPS | P1 | In scope (P1/P1P) | DOC-021 | WP-J2 | - | 1 | no | pending |
| OPS-018 | OPS | P1P | In scope (P1/P1P) | DOC-021 | WP-J3 | - | 1 | no | pending |
| OPS-019 | OPS | P1 | In scope (P1/P1P) | DOC-021 | WP-J3 | - | 1 | no | pending |
| OPS-020 | OPS | P1 | In scope (P1/P1P) | DOC-021 | WP-D3 | - | 1 | yes | pending |
| OPS-021 | OPS | P1 | In scope (P1/P1P) | DOC-021 | WP-C4 | WP-E1 | 1 | yes | pending |
| OPS-022 | OPS | P1P | In scope (P1/P1P) | DOC-021 | WP-I3 | - | 1 | no | pending |
| OPS-023 | OPS | P1 | In scope (P1/P1P) | DOC-021 | WP-J2 | - | 1 | no | pending |
| OPS-024 | OPS | P1 | In scope (P1/P1P) | DOC-021 | WP-HI2 | - | 1 | no | pending |
| OPS-025 | OPS | P1 | In scope (P1/P1P) | DOC-021 | WP-HI2 | - | 1 | no | pending |
| OPS-026 | OPS | P1P | In scope (P1/P1P) | DOC-021 | WP-J3 | - | 1 | no | pending |
| OPS-027 | OPS | P1P | In scope (P1/P1P) | DOC-021 | WP-C15 | - | 1 | yes | pending |
| OPS-028 | OPS | P1 | In scope (P1/P1P) | DOC-021 | WP-G7 | - | 1 | no | pending |
| TEST-001 | TEST | P1 | In scope (P1/P1P) | DOC-020 | WP-G1 | WP-K1 | 1 | yes | pending |
| TEST-002 | TEST | P1 | In scope (P1/P1P) | DOC-020 | WP-G1 | WP-G1 | 1 | no | pending |
| TEST-003 | TEST | P1 | In scope (P1/P1P) | DOC-020 | WP-G1 | - | 1 | yes | pending |
| TEST-004 | TEST | P1 | In scope (P1/P1P) | DOC-020 | WP-G1 | - | 1 | no | pending |
| TEST-005 | TEST | P1 | In scope (P1/P1P) | DOC-020 | WP-HI1 | - | 1 | no | pending |
| TEST-006 | TEST | P1 | In scope (P1/P1P) | DOC-020 | WP-G4 | - | 2 | yes | pending |
| TEST-007 | TEST | P1 | In scope (P1/P1P) | DOC-020 | WP-H2 | - | 1 | yes | pending |
| TEST-008 | TEST | P1 | In scope (P1/P1P) | DOC-020 | WP-G6 | - | 15 | no | pending |
| TEST-009 | TEST | P1 | In scope (P1/P1P) | DOC-020 | WP-G6 | - | 1 | no | pending |
| TEST-010 | TEST | P1 | In scope (P1/P1P) | DOC-020 | WP-G5 | - | 1 | no | pending |
| TEST-011 | TEST | P1 | In scope (P1/P1P) | DOC-020 | WP-E2 | - | 1 | no | pending |
| TEST-012 | TEST | P1 | In scope (P1/P1P) | DOC-020 | WP-H4 | - | 1 | no | pending |
| TEST-013 | TEST | P1 | In scope (P1/P1P) | DOC-020 | WP-H1 | - | 1 | no | pending |
| TEST-014 | TEST | P1 | In scope (P1/P1P) | DOC-020 | WP-G7 | WP-J4 | 1 | no | pending |
| TEST-015 | TEST | P1 | In scope (P1/P1P) | DOC-020 | WP-G7 | - | 1 | no | pending |
| TEST-016 | TEST | P1 | In scope (P1/P1P) | DOC-020 | WP-E2 | - | 1 | yes | pending |
