# Missing Information Register

What engineering does not know, why it matters, and what is built meanwhile. Nothing here is answered by assumption: an item closes only when BKL (or counsel, or Nimikh management for commercial items) answers in writing. When an answer arrives:

1. Record it in PROGRESS_TRACKER.md (decision log) with date, who answered and the source (email, minutes).
2. Change the configuration default (IMP-019) or raise a change request (DOC-031 s.6) if code must change.
3. Update the affected tests' expected results (TEST-002) and re-run `python3 project-memory/tools/build_all.py`.

Status on 2026-12-03: **no client answers recorded**. The BKL meeting pack for 3 Dec 2026 (`docs/source/brief/BKL Meeting Pack - ...txt`, internal only) lists 12 must-ask questions; no minutes or answers exist in the sources.

## 1. Client decisions blocking approval (B1-B10)

Source: QA-002 s.8 (`docs/source/v2/BKL-QA-002_Project-Readiness-and-Professional-Review-Report.md` L317-L341), DOC-000 s.10, DOC-032. QA-002 s.2 verdict: ready for BKL review; **not** ready to approve as a build baseline; **not** ready to start building until Phase 0 discovery (real worksheets, center survey, BKL rules, legal review).

| Item | Decision needed | Who | Open questions | What it unblocks | Engineering stance meanwhile |
|---|---|---|---|---|---|
| B1 | Worksheet code format, what it identifies, who prints it, permission to use it | BKL | OQ-001, OQ-002 | Scanner model, code parser, identity design | Validation pattern is per-center configuration; opaque card codes (FR-068) built; scanner bench blocked |
| B2 | Whether children take worksheets home; whether a code can be lost, copied or shared | BKL | OQ-003 | Check-in fallback and misuse rules | Pairing by student (BR-ATT-009); several codes per student (FR-067); revoke/replace (FR-066) |
| B3 | Center list, PCs, OS, browser, internet type, power backup | BKL | OQ-023, OQ-024 | Hosting size, offline design, hardware quote | Target Chrome/Edge current on Windows 10/11 (DOC-012); offline queue built |
| B4 | How long a center must keep working without internet | BKL | OQ-004 | Offline depth | Queue >= 7 days with 80% warning (DOC-018 s.9), configurable |
| B5 | Data fiduciary, guardian consent, data class, hosting abroad | BKL with counsel | OQ-010, OQ-029, OQ-031 | Hosting region, consent screens, contract | No production environment; region-agnostic infrastructure; consent gate OFF by default (FR-114) |
| B6 | Duplicate window, min/max stay, end-of-day cutoff, several visits a day | BKL | OQ-006 | Attendance rules and tests | DOC-005 provisional values as per-center settings (PRODUCT_KNOWLEDGE_BASE.md s.3) |
| B7 | Whether a live 'scanner connected' light is mandatory | BKL | OQ-007 | Scanner mode; Web Serial or companion agent | Keyboard-wedge 'last scan received' + test card; optional Web Serial (IMP-020) |
| B8 | Support hours, response times, budget, pilot centers and dates | BKL | OQ-008, OQ-009 | Support quote, timeline | No code impact; pilot tooling is center-agnostic |
| B9 | Nimikh day rate and margin | Nimikh | OQ-038 | Every price | No code impact |
| B10 | IMS documentation for phase two | BKL | OQ-036 | Phase-two discovery | Dormant integration boundary only (API-013, FR-110..FR-112) |

BKL must also approve four Nimikh proposals (QA-002 s.8): OQ-005 (center/student/peak volumes), OQ-021 (what the station shows on success), OQ-033 (RPO 15 min / RTO 4 h, backup retention, drill schedule), OQ-055 (package, budget, decision date).

## 2. Open questions and the default implemented meanwhile

"Impact on build" and "Implemented meanwhile" are engineering's handling (source: `project-memory/tools/gen_registers.py` OQ_HANDLING); every other column is DOC-030 verbatim (citations removed).

<!-- BEGIN GENERATED:oq -->
Source: DOC-030 workbook (`docs/source/v2/csv/BKL-DOC-030_...__Open questions.csv`). 55 open questions; all status 'Open' (no BKL answers recorded as of 2026-12-03). Impact counts: Blocks 7, Blocks (gates) 1, Blocks (pilot exit) 1, Blocks (usability) 1, Blocks + Parameterises 1, Parameterises 24, Process 16, Process (P2) 3, Process (P3) 1.

| OQ | Priority | Owner | Question | Drives | Due | Status | Impact on build | Implemented meanwhile (configurable default) | WPs |
|---|---|---|---|---|---|---|---|---|---|
| OQ-001 | Critical | BKL | What machine-readable code, if any, is printed on BKL Math and English worksheets: symbology, content, who prints it, and does it identify the student or only the worksheet? | Scanner model (HW-001), validation pattern (FR-003), whether student cards are needed (FR-068) | Phase 0 (discovery week 1) | Open | Blocks + Parameterises | Per-center validation pattern and length bounds are configuration (FR-003, default accepts any printable value 1-64 chars until BKL answers); opaque card codes >= 64 bits available (FR-068). Scanner purchase and bench test blocked (WP-HI1). | WP-HI1, WP-C6, WP-D1 |
| OQ-002 | Critical | BKL | May BKL and the system read and store the worksheet code, and may BKL add a code or issue student cards without Kumon Institute approval? | Identifier source and printing workflow | Phase 0 | Open | Blocks | Credential values stored only as keyed hash + encrypted value (IMP-016); real worksheet codes are not used in any environment until BKL answers. Opaque-card fallback built (FR-068). | WP-C6, WP-A1 |
| OQ-003 | Critical | BKL | Do children take worksheets home; can a code be lost, copied or shared; does the student hold the same item when leaving? | Pairing rule (BR-ATT-009), backup card policy | Phase 0 | Open | Parameterises | Pairing by student, not by identifier (BR-ATT-009); several Active codes per student (FR-067); revoke/replace flow for lost codes (FR-066). | WP-F2, WP-C6 |
| OQ-004 | Critical | BKL | How long must a center keep checking children in without internet (maximum offline duration)? | Offline queue size and duration (FR-096), architecture option | Phase 0 (before design sign-off) | Open | Parameterises | Station durable queue sized for >= 7 days with 80% warning (DOC-016/DOC-018 provisional); maximum offline duration is a setting, not a constant (FR-096). | WP-D2 |
| OQ-005 | Critical | BKL | How many centers operate now and in 12-24 months, how many active students per center, how many check-in points, and how many arrivals in the busiest 15 minutes? | Hosting sizing, hardware BOQ, rollout waves | Phase 0 | Open | Parameterises | Capacity tests use the DOC-039 workload model H-1..H-6 (30 scans/s, 630 dashboards); hosting sizing is configuration in infra. | WP-G3, WP-I2 |
| OQ-006 | High | BKL | What are the debounce, arrival guard, departure guard, minimum stay, maximum stay and day-close time? | BR-ATT-007, 010, 014, 015, 016 | Before build freeze; final after pilot | Open | Parameterises | Debounce ~2 s, arrival guard 5 min, departure guard 2 min, max stay example 3 h, day close local midnight Asia/Dhaka: all per-center settings (DEC-005, QA-001 s.5.3). | WP-F2, WP-F1 |
| OQ-007 | High | BKL | Is a live 'scanner connected' light mandatory, or is 'last scan received' plus a daily test card acceptable? | Scanner mode, scanner model, agent decision | Phase 0 | Open | Parameterises | Keyboard-wedge 'last scan received' + daily test card is the baseline; Web Serial 'connected' mode optional (IMP-020); no local agent (HW-018 P3). | WP-D3 |
| OQ-008 | High | BKL | What support hours, response times and monthly support budget does BKL expect? | Support tier (DOC-025), staffing | Before contract | Open | Process | No code impact; support tier in DOC-025. | WP-A1 |
| OQ-009 | Critical | BKL | Which centers will pilot, from what date, and can one be outside Dhaka? | Pilot plan, timeline | Gate RG1 | Open | Blocks | Pilot plan and pilot reconciliation dates cannot be fixed; software is center-agnostic. | WP-A1, WP-G7 |
| OQ-010 | Critical | BKL | Who is the data fiduciary (BKL, franchisee or both), what guardian consent is needed, how is child attendance data classified, and may it be hosted abroad? | Hosting region, consent gate, DPA | Before production data (Gate RG1) | Open | Blocks | Production data and hosting region blocked; consent gate built OFF by default (FR-114); data minimisation enforced (DATA-003). | WP-H3, WP-I2 |
| OQ-011 | High | BKL | Is attendance recorded per visit or per program (does the AB Report need per-subject attendance)? | BR-ATT-033, monthly summary | Before build freeze | Open | Parameterises | Attendance per visit, not per program (BR-ATT-033); enrollment kept so a per-program report can be added without schema change. | WP-C2, WP-C14 |
| OQ-012 | High | BKL | What staff roles exist at centers and HQ (assistants, center managers, HQ viewers/admins), and may center leads manage their own staff? | Role set (FR-072), training | Before design sign-off | Open | Parameterises | Seven provisional roles (FR-072); role-permission matrix is data in packages/contracts/src/permissions.ts; 'Center Lead manages own staff' is a switch (default off). | WP-F1, WP-H2 |
| OQ-013 | Medium | BKL | Which student statuses does BKL use (active, inactive, withdrawn, suspended) and how should each affect check-in? | Status list (FR-059) | Before build freeze | Open | Parameterises | Statuses Active / Inactive (reason) / Withdrawn + system Merged (FR-059); only Active can scan. | WP-C5 |
| OQ-014 | High | BKL | What fields, format and deadline does the AB Report have, and how are late corrections handled? | Monthly summary columns (FR-088), period lock | Before build freeze | Open | Parameterises | Monthly summary columns per FR-088 (attended days, sessions, total time, unresolved, provisional flag, revision); manual period lock (BR-ATT-027). | WP-C14, WP-C11 |
| OQ-015 | High | BKL | Who may correct attendance, how far back, with which reasons, and who approves; how do single-staff centers handle approval? | BR-ATT-026, 027 | Before build freeze | Open | Parameterises | Authority matrix by role and record age (BR-ATT-026, DEC-021) stored as configuration; single-staff self-approval flagged. | WP-C10 |
| OQ-016 | High | BKL | How long must attendance records, audit logs, rejected scans and backups be kept, and when are they deleted? | Retention jobs (DATA-019), backup retention | Before production | Open | Parameterises | Retention periods per data type are configuration (DATA-019): placeholders attendance 3 y online, audit >= 5 y, rejected scans 90 d; purge jobs disabled in production until BKL sets values. | WP-C15 |
| OQ-017 | High | BKL | What are each center's operating days, class hours and peak times? | Operating-hours settings, support tier | Phase 0 | Open | Parameterises | Operating hours per center are settings used by silence alerts and maintenance windows. | WP-F1, WP-C8 |
| OQ-018 | High | BKL | Are several visits per day allowed, and how should a return visit be recorded? | BR-ATT-011 | Before build freeze | Open | Parameterises | Multi-visit policy per center P1-P4, default P2 several sessions (BR-ATT-011); P3 gap configurable. | WP-F2 |
| OQ-019 | Medium | BKL | May a student attend another center (visit) and how are transfers handled? | BR-ATT-004, FR-060 | Before production | Open | Parameterises | Other-center scans rejected by default (BR-ATT-004); manual guest session behind a switch; effective-dated assignments (FR-060). | WP-C5, WP-C10 |
| OQ-020 | High | BKL | Does a visit with no recorded departure count as an attended day for the AB Report? | BR-ATT-036 | Before build freeze | Open | Parameterises | Attended day = >= 1 non-voided session with an arrival (BR-ATT-036) as a configurable rule; Incomplete sessions listed as unresolved. | WP-F2, WP-C14 |
| OQ-021 | High | BKL | What may the station show on success: generic confirmation, a personal symbol, or the short display name? | BR-ATT-035, FR-034 | After usability round 1 | Open | Parameterises | Confirmation mode per center: generic / personal symbol / short display name (FR-034); default short display name about 3 s (BR-ATT-035), switchable after usability round 1. | WP-D1 |
| OQ-022 | Medium | BKL | Which interface languages and default per center; Bangla digits on screen; Latin digits in exports? | FR-106, DOC-052, cost | Before design sign-off | Open | Parameterises | Bangla and English complete; per-center default and per-user choice (FR-106); exports ISO 8601 with Latin digits; on-screen digit style per DOC-052 s.8. | WP-A2 |
| OQ-023 | High | BKL | What computers do centers have (OS, age, browser, free USB ports, admin rights, ownership)? | HW-005, supported configuration list | Phase 0 | Open | Blocks | Supported-configuration matrix (NFR-087) cannot be finalised; development targets Chrome/Edge current on Windows 10/11 per DOC-012. | WP-HI2, WP-G8 |
| OQ-024 | High | BKL | What internet connection and power backup does each center have (ISP, outages, backup link, IPS/UPS/generator)? | HW-009, HW-015, OQ-004 | Phase 0 | Open | Parameterises | Offline tolerance and UPS assumptions; station behaviour does not depend on the answer. | WP-D2, WP-HI2 |
| OQ-025 | High | BKL | Who buys scanners, UPS and spares (BKL or franchisee), and what budget per center applies? | Hardware BOQ, procurement | Before contract | Open | Process | Procurement; no code impact. | WP-A1 |
| OQ-026 | High | BKL | Where will the first student list come from (IMS export or spreadsheet), and can BKL share an anonymised sample? | DOC-046 mapping | Phase 0 | Open | Parameterises | Import template per DOC-046 s.4 with dry run; IMS export mapping deferred until a sample exists. | WP-C7 |
| OQ-027 | Medium | BKL | Who maintains student data day to day (center staff or HQ), and should new students need HQ approval? | Hybrid ownership switch | Before design sign-off | Open | Parameterises | Hybrid ownership switch: center staff add students, optional HQ approval (default off). | WP-C5 |
| OQ-028 | Medium | BKL | Which student fields does BKL need, which must not be stored, and what is the BKL student number format? | DATA-003, DATA-014 | Before design sign-off | Open | Parameterises | Minimum fields only (DATA-003); optional BKL number held in external_identifier (DATA-014), format unvalidated until known. | WP-C5, WP-B2 |
| OQ-029 | Critical | BKL | Do existing enrollment forms and notices cover digital attendance, and who collects new guardian consent if needed? | Consent reference, notice | Before production | Open | Blocks | Production go-live blocked; consent reference field and gate built (FR-114). | WP-H3 |
| OQ-030 | High | BKL | Is attendance recording 'monitoring' or 'profiling' of children under the law, and is the present list 'precise location' data? | Classification, hosting, display | Before production | Open | Blocks | Legal classification needs counsel; present list access limited to center roles (center isolation). | WP-H3 |
| OQ-031 | Critical | BKL | Does BKL or the BRAC/Kumon group have a hosting policy; must data stay in Bangladesh? | DEC-009, DOC-022 | End of design | Open | Blocks | Hosting region undecided (IMP-018, DEC-009): infrastructure is region-agnostic; no production environment is created. | WP-I2 |
| OQ-032 | Medium | BKL | Will the cloud account be in BKL's name with Nimikh as administrator, or re-billed by Nimikh? | Hosting operations, invoicing | Before pilot | Open | Process | Cloud account ownership; no code impact. | WP-I2 |
| OQ-033 | Medium | BKL | Does BKL approve the proposed RPO 15 min / RTO 4 h, backup retention and drill schedule? | DOC-023 targets | Before production | Open | Parameterises | RPO 15 min / RTO 4 h are drill targets, not commitments (NFR-033/034); backup retention 35/12/12 configurable. | WP-H4 |
| OQ-034 | Medium | BKL | Who at BKL holds the sealed copy of the backup encryption key? | Key custody | Before production | Open | Process | Key custody procedure in DOC-045; no code impact. | WP-H4 |
| OQ-035 | Medium | BKL | Who provides first-line support (BKL coordinator or Nimikh helpdesk); is on-site support needed outside Dhaka; is remote desktop acceptable? | L1 owner, travel costs | Before contract | Open | Process | Support model; no code impact. | WP-A1 |
| OQ-036 | Medium | BKL | Who built and operates IMS, does it have an API or file import, is there a test environment, and what are its student ID formats? | Phase 2 scope and price | Phase 2 discovery | Open | Process (P2) | IMS integration deferred; dormant boundary only (API-013, FR-110..112). | WP-B2 |
| OQ-037 | Medium | BKL | Does head office need live views in phase one, or are monthly summaries enough? | FR-091 | Before design sign-off | Open | Parameterises | HQ aggregate view is P2 (FR-091) and not built; HQ Viewer role exists only if BKL approves (feature flag). | WP-C13 |
| OQ-038 | High | Nimikh | What day rate and margin will Nimikh use (Track 24 uses BDT 7,500 per person-day as an input)? | All price lines | Before quotation | Open | Process | Commercial; no code impact. | WP-A1 |
| OQ-039 | High | BKL | If student cards or labels are needed, who prints, attaches and reissues them? | FR-068, RACI | Phase 0 | Open | Process | Card printing workflow; opaque code generation built (FR-068). | WP-C6 |
| OQ-040 | Medium | BKL | Does BKL accept that a departure record is not a safe-handover or pickup confirmation? | Product scope, messaging | Phase 0 | Open | Process | Departure is not a safe-handover record; UI wording must not imply pickup confirmation. | WP-A2 |
| OQ-041 | Low | BKL | Are parent notifications wanted later? | Phase 3 backlog | Phase 3 planning | Open | Process (P3) | Parent notifications out of scope. | WP-A1 |
| OQ-042 | Medium | BKL | What is the age range of students and which children need accommodations? | HW-007, DOC-041 | Phase 0 | Open | Blocks (usability) | Child usability rounds need the age range; HW-007 placement guidance used meanwhile. | WP-G6, WP-HI2 |
| OQ-043 | High | BKL | Who signs each quality gate and rollout gate, and who are the UAT testers? | Gate records | Before G1 | Open | Blocks (gates) | Gate sign-off names unknown; templates in DOC-049. | WP-A1, WP-G7 |
| OQ-044 | High | Joint | What pilot pass thresholds will BKL set after the first-week baseline? | Pilot exit | Pilot week 1 | Open | Blocks (pilot exit) | Pilot thresholds set after week-1 baseline. | WP-G7 |
| OQ-045 | Medium | BKL | When does the paper record book stop being official, and when may a center return to paper? | Parallel run and rollback | Before pilot | Open | Process | Parallel paper run and fallback; paper back-entry built (FR-105). | WP-G7, WP-C11 |
| OQ-046 | High | BKL | Will franchise owners participate and who pays for center hardware and internet? | Rollout waves, BOQ | Before rollout | Open | Process | Rollout funding; no code impact. | WP-A1 |
| OQ-047 | Medium | BKL | What is the digital literacy and language preference of center staff? | Training plan | Before training | Open | Process | Training plan; Bangla-first UI already planned. | WP-J2 |
| OQ-048 | Low | BKL | Should historical attendance from record books be migrated? | Import scope | Before contract | Open | Process | Historical migration not in scope unless contracted. | WP-C7 |
| OQ-049 | Medium | BKL | Who are BKL's incident contacts and deputies, and who files CERT and Authority notices? | DOC-054 | Before production | Open | Process | Incident contacts for DOC-054. | WP-H5 |
| OQ-050 | Medium | BKL | Who approves for BKL and can approvals be given within 5 working days? | Timeline | Contract | Open | Process | Approval turnaround; timeline risk only. | WP-A1 |
| OQ-051 | Medium | Joint | What procurement steps apply and how should VAT be treated? | Price presentation | Before quotation | Open | Process | Procurement and VAT; no code impact. | WP-A1 |
| OQ-052 | Low | BKL | Do BKL instructors use Kumon's 'My Centre' instructor app? | Phase 2 discovery | Phase 2 discovery | Open | Process (P2) | Phase 2 discovery. | WP-B2 |
| OQ-053 | Low | BKL | Which head-office reports are wanted after the pilot? | Phase 2 backlog | After pilot | Open | Process (P2) | HQ reports after pilot. | WP-C13 |
| OQ-054 | Low | BKL | When may maintenance be done (acceptable windows)? | OPS-005 | Before production | Open | Parameterises | Maintenance window setting (OPS-005 proposal: outside center hours, 48 h notice). | WP-I4 |
| OQ-055 | High | BKL | Which package (A, B or C) and what budget and decision date? | Contract | Contract | Open | Process | Package and budget choice; no code impact. | WP-A1 |
<!-- END GENERATED:oq -->

## 3. Information missing inside the documents

Gaps the package itself declares (not contradictions). Each is "not found in the research" or explicitly left to a named person; engineering must not fill them by invention.

| ID | Missing item | Where declared | Consequence for engineering | Owner |
|---|---|---|---|---|
| MI-001 | Bangla text for all station strings except S1, S3 (first line), S4, S5, S6, S8, S9 and the term 'চেক-ইন' | DOC-052 s.5 (L158-L177), s.6 (L178-L202); QA-001 s.5.4 | Catalogue keys exist with English text; Bangla values marked 'to be written by the native Bangla reviewer'; a test fails if any other Bangla is added without review evidence (WP-A2) | Nimikh + native reviewer (OQ-022) |
| MI-002 | Bangla AM/PM and month names | DOC-052 s.8 (L226) | Bangla AM/PM and month-name strings must come from the reviewer; the formatter must not invent Bangla terms. Until supplied, WP-A2 records the interim display choice in its handoff and flags the catalogue entries | Native reviewer |
| MI-003 | Font point sizes for station and staff UI | DOC-052 s.7 (L213): 'Not found in the research; set during the pilot' | Sizes are design tokens (WP-F3) with provisional values, adjustable after child usability round 1 | Nimikh UX + pilot |
| MI-004 | AB Report format and fields | DOC-019 s.11 (L189), DEP-013, OQ-014 | Monthly summary columns per FR-088 only; no automatic AB Report (RISK-021) | BKL |
| MI-005 | Real worksheet samples and scanner models | DEP-001, DOC-043 s.3 | Bench test cannot run; software harness only (WP-HI1) | BKL |
| MI-006 | IMS interfaces, data model, ID formats | DOC-051 s.9.1, OQ-036 | No IMS code; `external_identifier` table empty and unexposed | BKL (phase two) |
| MI-007 | Child usability and UAT findings | DOC-041 s.10, DOC-053 s.8, DOC-049 | Findings sections stay empty until studies run; never invented | Nimikh + BKL |
| MI-008 | Incident contacts and deputies | DOC-054, OQ-049 | Playbook contact table empty until BKL names people | BKL |
| MI-009 | Retention periods | DOC-013 s.18 (L320-L329), DOC-014 s.11, OQ-016 | Retention values are configuration; purge jobs disabled by default | BKL + counsel |
| MI-010 | Penetration test and lab equipment prices | QA-001 s.9 | No code impact | Nimikh (quotes) |
| MI-011 | S-14 Centers overview wireframe | DOC-009 s.5 (L673) | Not built (FR-091 is P2) | BKL (only if HQ Viewer approved) |
| MI-012 | PDPA 2026 section numbers, data class, hosting abroad | QA-001 s.9; DOC-017 s.19; DOC-050 s.18 | Legal references in UI/docs stay generic; privacy controls built to the stricter reading | BKL counsel |

## 4. Embedded figures not extracted

<!-- BEGIN GENERATED:img -->
89 embedded figures in 22 converted v2 documents are referenced as `<img src="media/...">` but the image files were not extracted. Each figure has a caption and, for wireframes, a text specification table that is authoritative.

| Document | Figures | File | Lines and captions |
|---|---|---|---|
| DOC-001 | 4 | `docs/source/v2/BKL-DOC-001_Client-Facing-Proposal.md` | L206 Figure 1. System context in phase one: standalone, with IMS not connected.<br>L216 Figure 2. Student arrival journey (detailed flows for every role are in DOC-006).<br>L239 Figure 3. Deployment view (hosting provisional).<br>L300 Figure 4. Indicative timeline for Package B with the extended pilot. |
| DOC-003 | 3 | `docs/source/v2/BKL-DOC-003_Product-Requirements-Document-PRD.md` | L202 Figure 1. Product components.<br>L509 Figure 2. Scan interpretation order.<br>L571 Figure 3. Today screen wireframe (DOC-009 W10). |
| DOC-004 | 2 | `docs/source/v2/BKL-DOC-004_Software-Requirements-Specification-SRS.md` | L129 Figure 1. System context.<br>L226 Figure 2. Session state model. |
| DOC-005 | 1 | `docs/source/v2/BKL-DOC-005_Business-Rules-and-Attendance-States.md` | L340 Figure 1. Session states and transitions. |
| DOC-006 | 15 | `docs/source/v2/BKL-DOC-006_App-Workflow-User-Flows-and-Service-Blueprint.md` | L156 Figure 1. Student arrival swimlane.<br>L172 Figure 2. Student departure swimlane.<br>L182 Figure 3. Instructor daily flow.<br>L197 Figure 4. Student onboarding swimlane.<br>L207 Figure 5. Center manager flow.<br>L215 Figure 6. Manual correction swimlane.<br>L223 Figure 7. Unknown-code swimlane.<br>L231 Figure 8. Scanner or station failure swimlane.<br>L235 Figure 9. Fallback ladder.<br>L243 Figure 10. Day close and incomplete sessions.<br>L257 Figure 11. Reporting and month-end.<br>L267 Figure 12. BKL administrator flow.<br>L283 Figure 13. Import flow (procedures in DOC-046).<br>L309 Figure 14. Station states and child feedback families.<br>L346 Figure 15. Service blueprint. |
| DOC-007 | 1 | `docs/source/v2/BKL-DOC-007_Product-and-UX-Design-Document-PDD.md` | L204 Figure 1. Child station states grouped into four families. |
| DOC-008 | 1 | `docs/source/v2/BKL-DOC-008_Information-Architecture-and-Navigation.md` | L208 Figure 1. Sitemap of the staff web app and the station. |
| DOC-009 | 23 | `docs/source/v2/BKL-DOC-009_Wireframes.md` | L193<br>L213<br>L233<br>L253<br>L273<br>L293<br>L313<br>L333<br>L355<br>L375<br>L395<br>L415<br>L435<br>L455<br>L475<br>L495<br>L515<br>L535<br>L555<br>L575<br>L595<br>L615<br>L635 |
| DOC-010 | 1 | `docs/source/v2/BKL-DOC-010_UI-Design-System-and-Interaction-Spec.md` | L171 Figure 1. Provisional colour tokens with computed contrast. |
| DOC-011 | 11 | `docs/source/v2/BKL-DOC-011_System-Design-Document-SDD.md` | L155 Figure 1. System context.<br>L201 Figure 2. Deployment view (provisional hosting).<br>L211 Figure 3. Components COMP-01 to COMP-15.<br>L263 Figure 4. Readiness ladder.<br>L271 Figure 5. Scan pipeline sequence.<br>L287 Figure 6. Session state model.<br>L299 Figure 7. Four data layers.<br>L307 Figure 8. API boundary: phase-one API versus future integration.<br>L323 Figure 9. Security zones.<br>L335 Figure 10. Offline capture and synchronization.<br>L353 Figure 11. Backup architecture. |
| DOC-013 | 2 | `docs/source/v2/BKL-DOC-013_Database-Design-and-ERD.md` | L185 Figure 1. Four data layers.<br>L237 Figure 2. Conceptual-to-logical ERD. |
| DOC-015 | 1 | `docs/source/v2/BKL-DOC-015_API-Specification.md` | L300 Figure 1. Phase-one API and future integration boundary. |
| DOC-016 | 2 | `docs/source/v2/BKL-DOC-016_Scanner-and-Hardware-Integration-Spec.md` | L191 Figure 1. Readiness ladder.<br>L275 Figure 2. Fallback ladder. |
| DOC-020 | 2 | `docs/source/v2/BKL-DOC-020_QA-Strategy-and-Test-Plan.md` | L160 Figure 1. Quality gates G1-G6 and rollout gates RG1-RG4.<br>L321 Figure 2. Defect lifecycle. |
| DOC-022 | 1 | `docs/source/v2/BKL-DOC-022_Deployment-and-Infrastructure-Plan.md` | L133 Figure 1. Deployment view: cloud tier, center tier and backup destinations. |
| DOC-023 | 1 | `docs/source/v2/BKL-DOC-023_Backup-and-Disaster-Recovery-Plan.md` | L140 Figure 1. Backup and recovery architecture (proposal). |
| DOC-026 | 3 | `docs/source/v2/BKL-DOC-026_Pilot-Rollout-and-Change-Management-Plan.md` | L147 Figure 1. Quality gates and rollout gates.<br>L172 Figure 2. Rollout path.<br>L286 Figure 3. Fallback ladder. |
| DOC-027 | 10 | `docs/source/v2/BKL-DOC-027_User-Training-and-Operating-Manuals.md` | L217<br>L223<br>L307<br>L313<br>L319<br>L409<br>L415<br>L492<br>L498<br>L572 |
| DOC-028 | 1 | `docs/source/v2/BKL-DOC-028_Project-Implementation-Plan.md` | L241 Figure 1. Indicative timeline (Package B, extended pilot). |
| DOC-047 | 1 | `docs/source/v2/BKL-DOC-047_Defect-Management-and-Severity-Policy.md` | L142 Figure 1. Defect lifecycle. |
| DOC-050 | 1 | `docs/source/v2/BKL-DOC-050_Privacy-Impact-Assessment-Child-DPIA.md` | L207 Figure 1. Personal-data flows in phase one. |
| DOC-054 | 2 | `docs/source/v2/BKL-DOC-054_Incident-Response-and-Security-Incident-Playbook.md` | L176 Figure 1. Incident response flow.<br>L226 Figure 2. Fallback ladder used by playbooks PB-07, PB-11 and PB-12. |
<!-- END GENERATED:img -->

## 5. Inaccessible or unconverted sources

**No source is inaccessible.** Evidence (DRIVE_DOCUMENT_REGISTER.md, generated from DRIVE_SOURCE_INDEX.md):

- 245 Drive items were listed (21 folders, 224 files). Every file has a GDRIVE-DOC entry with its Drive link.
- 91 files have local conversions under `docs/source/`: 63 v2 Word/PPTX/XLSX conversions (`docs/source/v2/*.md`, plus 35 sheet CSVs under `docs/source/v2/csv/`), the v2 '00 - INDEX' file, the client brief, the meeting pack and 25 research tracks.
- The 133 files without a local conversion are all accounted for: 57 v2 PDFs that are renderings of converted DOCX/PPTX files, 3 research PDFs (Tracks 1, 5, 6) whose Google Doc versions were converted, and 73 v1 files superseded by v2. Their authority is `duplicate` or `superseded`, so nothing authoritative is missing.
- Limitation: the conversions are mechanical (pandoc docx->gfm and sheet exports). Embedded images are not extracted (section 4). Cell formatting such as REG-001 colour coding is not preserved; REG-001 states its colour meaning in its README sheet.
