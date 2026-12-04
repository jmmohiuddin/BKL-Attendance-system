# Assumptions and Blockers

Three kinds of entries:

1. **External blockers**: things engineering cannot finish without someone outside the team (BKL, counsel, suppliers, Nimikh management).
2. **Implementation assumptions (IA-*)**: assumptions engineering makes to keep building; each names the source that makes it reasonable and how it is reversed.
3. **Package assumptions, dependencies and risks**: DOC-030 registers (generated tables).

Rule: an assumption never becomes a fact by repetition. When evidence arrives, close the row in PROGRESS_TRACKER.md (decision log) and change configuration, not code, where IMP-019 applies.

## 1. External blockers

| ID | Blocker | Blocks (WPs / requirements) | Source | Owner | What we do meanwhile |
|---|---|---|---|---|---|
| BLK-01 | **Hosting region and data residency** undecided | Production environment, backups off-site location, DPA; WP-I2, WP-H4 (NFR-019, NFR-022, SEC-019) | OQ-031, OQ-010, DEC-009, IMP-018 | BKL with counsel | Region-agnostic containers and IaC; local/staging only; no production data anywhere |
| BLK-02 | **Real worksheets** (>= 50 from >= 2 centers, both programs) not supplied | Scanner choice, validation pattern, bench test; WP-HI1 (HW-001, HW-012, HW-013, TEST-005), FR-003 final pattern | DEP-001, OQ-001, OQ-002, RISK-001 | BKL | Configurable pattern; synthetic codes; opaque card codes (FR-068) |
| BLK-03 | **Scanner bench equipment** (candidate scanners, test PCs) not available | Bench phases A-F, approved configuration record (DOC-043) | DEP-006, DOC-043 s.3 | Nimikh procurement / BKL | Bench harness software and record templates only |
| BLK-04 | **BKL approvals** of provisional rules and proposals (B1-B10, OQ-005, OQ-021, OQ-033, OQ-055) | Final expected results of rule tests; pilot gates | QA-002 s.8, DOC-032 | BKL | Configurable defaults; tests of unconfirmed rules marked 'Blocked - BKL decision pending' where the expected result depends on BKL (WP-G1) |
| BLK-05 | **Bangladesh legal counsel review** (PDPA 2026 classification, consent, monitoring/profiling, hosting abroad, retention) | Production go-live; privacy pack (WP-H3: SEC-031, SEC-035..SEC-041, SEC-043, SEC-044); DATA-019 values | OQ-010, OQ-016, OQ-029, OQ-030; DOC-050 s.18 | BKL counsel | Strictest reading implemented (minimum data, center isolation, no station lists); counsel questions listed in DOC-050 s.18 |
| BLK-06 | **Production credentials and secrets** (cloud account, domain/TLS, SMTP if any, backup encryption key custody) | Deployment beyond staging; WP-I2, WP-H4 | OQ-032, OQ-034; DOC-022 s.10 | BKL / Nimikh ops | Secrets only from environment variables (INTEGRATION_CONTRACTS s.1); `.env.example` without values |
| BLK-07 | **Native Bangla reviewer** not commissioned | Bangla strings beyond DOC-052 s.5; production release of the station | OQ-022, QA-001 s.9 | Nimikh | Keys with English text; Bangla marked 'to be written by the native Bangla reviewer' |
| BLK-08 | **Child usability rounds** need centers, guardian permission and child assent | NFR-068, NFR-069, TEST-008, TEST-009; confirmation mode (OQ-021) | DOC-041 s.4, OQ-042 | BKL + Nimikh UX | Defaults from DOC-010/DOC-052; usability protocol prepared (WP-G6) |
| BLK-09 | **Pilot centers, dates and gate signatories** | Pilot readiness (G5), UAT (TEST-014), reconciliation (OPS-028) | OQ-009, OQ-043, OQ-044 | BKL | UAT scripts and reconciliation tooling built against synthetic data |
| BLK-10 | **Center PC/OS/browser/network survey** | Supported configuration matrix (NFR-087), kiosk hardening specifics (WP-HI2) | OQ-023, OQ-024, ASM-001, ASM-006 | BKL | Develop against Chrome/Edge current on Windows 10/11 (DOC-012 s.8-9) |
| BLK-11 | **Load-test tooling** (k6 or Locust) is not among the installed dependencies | Full NFR-010 load test (WP-G3) | INTEGRATION_CONTRACTS s.1 (no new dependencies without the orchestrator) | Orchestrator | WP-G3 records the need in its handoff or builds a Node built-in load driver |

## 2. Implementation assumptions (engineering)

| ID | Assumption | Basis | Reversal if wrong |
|---|---|---|---|
| IA-01 | P1 and P1P requirements are built; P2/P3 (FR-091, API-014, HW-018, SEC-033, SEC-034) are not | IMP-019; REG-002 phases | Change request (DOC-031 s.6) |
| IA-02 | Every 'Proposed - awaiting BKL approval' value is a per-center or system setting with the DOC-005/QA-001 s.5.3 default | IMP-019; DEC-005 | Change the setting; no code change |
| IA-03 | Offline capture (option B) is built: durable station queue, provisional local result, server re-interpretation | DEC-001; DOC-018 s.9 says offline is not in BKL's brief and remains an option for BKL to approve (OQ-004) | Switch offline mode off per center (station then shows S9 'Not saved' when the server is unreachable) |
| IA-04 | Attendance per visit, not per program | BR-ATT-033 (proposed), OQ-011 | Enrollment already recorded; add program to session via migration if BKL requires |
| IA-05 | Seven provisional roles; HQ Viewer exists in the role catalogue but no HQ-wide identifiable view is built | FR-072, FR-091 (P2), OQ-012, OQ-037 | Enable role assignments; build FR-091 in phase two |
| IA-06 | Only synthetic data in every environment until production approval | SEC-042, DOC-035 s.11 | None needed |
| IA-07 | Time zone Asia/Dhaka (UTC+6, no DST) for every center, stored per center | BR-ATT-029/030, ASM-027 | Per-center `time_zone` already supports others |
| IA-08 | One scanning station per center at first; design supports several | ASM-026; FR-020 concurrency | None needed |
| IA-09 | The station runs as a PWA in Chrome/Edge kiosk mode; keyboard-wedge baseline, Web Serial optional | IMP-014, IMP-020, DEC-002/003 | Companion agent is HW-018 (P3) |
| IA-10 | Dedupe is permanent by event ID; idempotency-key table only replays responses (24-72 h) | DATA-011, BR-ATT-017, NFR-036 (KB-CNF-08) | None needed |
| IA-11 | Center Lead does not manage staff users or bulk import until BKL allows | DOC-003 s.15, FR-095, OQ-012 | Permission switch |
| IA-12 | Monthly summary is an aid for the manual AB Report, not an AB Report | FR-088, BIZ-009, RISK-021 | Change request once BKL shares the AB format (DEP-013) |
| IA-13 | Exports are CSV (UTF-8 with BOM) in the pilot; XLSX available because the dependency is installed (IMP-017) | DOC-019 s.14 ('CSV in the pilot, xlsx/PDF later'), IMP-017 | XLSX may be hidden by setting during the pilot |
| IA-14 | Correction reason list is the DOC-052 s.6 list (Missed scan, Forgot sheet, Scanner down, Wrong sheet used, Duplicate scan, Staff error, Other with 10-200 character note) | DOC-052 L196-L202; BR-ATT-024 (list per OQ-015) | Reason list is configuration |

## 3. Package assumptions (DOC-030 ASM)

<!-- BEGIN GENERATED:asm -->
Source: DOC-030 workbook (`docs/source/v2/csv/BKL-DOC-030_...__Assumptions.csv`). 30 assumptions.

| ID | Description | Impact | Priority | Owner | Mitigation / validation | Due point | Status | Affected documents |
|---|---|---|---|---|---|---|---|---|
| ASM-001 | Each center has, or can provide, a PC near the entrance with a free USB port for the scanning station. | High | High | BKL | Validate: Site survey | Phase 0 | Unvalidated | DOC-012, 022 |
| ASM-002 | One student identity spans Math and English. | Medium | Medium | BKL | Validate: Discovery interview | Phase 0 | Unvalidated | DOC-013 |
| ASM-003 | Attendance is recorded per visit, not per program. | Medium | Medium | BKL | Validate: OQ-011 | Before build freeze | Unvalidated | DOC-005 |
| ASM-004 | Students attend about twice a week, about 30 minutes per subject per day. | Low | Low | BKL | Validate: Pilot baseline | Pilot | Unvalidated | DOC-039 |
| ASM-005 | Centers operate in the afternoon and evening; some are closed Thursday and Friday (public listings, unconfirmed). | Medium | Medium | BKL | Validate: OQ-017 | Phase 0 | Unvalidated | DOC-024, 025 |
| ASM-006 | Centers have usable internet most operating hours with occasional outages. | Medium | Medium | BKL | Validate: Site survey and pilot outage log | Pilot | Unvalidated | DOC-011 |
| ASM-007 | Staff can use a simple bilingual admin interface after short training. | Medium | Medium | BKL | Validate: Staff usability round 1 | Design | Unvalidated | DOC-027 |
| ASM-008 | BKL collects guardian consent at enrollment. | High | High | BKL | Validate: OQ-029 | Before production | Unvalidated | DOC-050 |
| ASM-009 | No parent-facing view in phase one. | Low | Low | BKL | Validate: Contract scope | Contract | Unvalidated | DOC-002 |
| ASM-010 | Center PCs run Windows. | Medium | Medium | BKL | Validate: Site survey | Phase 0 | Unvalidated | DOC-012 |
| ASM-011 | BKL is the contracting party and sets common rules for franchised centers. | High | High | BKL | Validate: Contract | Contract | Unvalidated | DOC-001, 017 |
| ASM-012 | The AB Report remains a manual IMS step in phase one. | Low | Low | BKL | Validate: Contract scope | Contract | Unvalidated | DOC-019 |
| ASM-013 | Hardware is bought separately from the development fee. | Low | Low | BKL | Validate: Contract | Contract | Unvalidated | DOC-001, 029 |
| ASM-014 | A paper fallback is acceptable during outages. | Medium | Medium | BKL | Validate: OQ-045 | Before pilot | Unvalidated | DOC-026 |
| ASM-015 | Up to a few hundred active students per center and a few dozen present at once. | Medium | Medium | BKL | Validate: OQ-005 | Phase 0 | Unvalidated | DOC-018, 039 |
| ASM-016 | Individual staff logins are acceptable to BKL. | Low | Low | BKL | Validate: Design review | Design | Unvalidated | DOC-017 |
| ASM-017 | Remote desktop support is acceptable with staff consent. | Low | Low | BKL | Validate: OQ-035 | Before pilot | Unvalidated | DOC-025 |
| ASM-018 | BKL gives approvals within 5 working days. | Medium | Medium | BKL | Validate: Contract | Contract | Unvalidated | DOC-028 |
| ASM-019 | Offshore hosting is acceptable, or Bangladesh VPS hosting costs about the same. | High | High | BKL | Validate: OQ-031 and counsel | End of design | Unvalidated | DOC-022 |
| ASM-020 | Volumes fit one PostgreSQL primary. | Low | Low | Nimikh | Validate: Load test | G1 | Unvalidated | DOC-011 |
| ASM-021 | BKL can provide clean student lists in the template. | High | High | BKL | Validate: Trial import | Before pilot | Unvalidated | DOC-046 |
| ASM-022 | The worksheet code identifies one student and is 2D-readable (unverified). | Critical | Critical | BKL | Validate: OQ-001 worksheet test | Phase 0 | Unvalidated | DOC-016 |
| ASM-023 | Planning day rate of BDT 7,500 per person-day. | High | High | Nimikh | Validate: OQ-038 | Before quotation | Unvalidated | DOC-029 |
| ASM-024 | Exchange rate BDT 124.35 per US$ (Bangladesh Bank weighted average, 8 Nov 2026) plus 15% buffer. | Medium | Medium | Nimikh | Validate: Re-check at quotation | Before quotation | Unvalidated | DOC-029 |
| ASM-025 | Children from about age 4, including pre-readers, use the station. | Low | Low | BKL | Validate: OQ-042 | Phase 0 | Unvalidated | DOC-007 |
| ASM-026 | One scanning station per center in phase one unless queues show a need for more. | Medium | Medium | Joint | Validate: Pilot queue observation | Pilot | Unvalidated | DOC-011, 016 |
| ASM-027 | Bangladesh stays on UTC+6 with no daylight saving. | Low | Low | Nimikh | Validate: Annual check | Ongoing | Unvalidated | DOC-005 |
| ASM-028 | Attendance retention placeholder of 3 years online, then archive. | High | High | BKL | Validate: OQ-016 | Before production | Unvalidated | DOC-014 |
| ASM-029 | The first pilot center has willing staff and typical conditions. | Medium | Medium | BKL | Validate: OQ-009 | RG1 | Unvalidated | DOC-026 |
| ASM-030 | Year-one estimate assumes Basic support for 9 months after the 90-day warranty. | Low | Low | Nimikh | Validate: OQ-008 | Before quotation | Unvalidated | DOC-029 |
<!-- END GENERATED:asm -->

## 4. Package dependencies (DOC-030 DEP)

<!-- BEGIN GENERATED:dep -->
Source: DOC-030 workbook (`docs/source/v2/csv/BKL-DOC-030_...__Dependencies.csv`). 16 dependencies.

| ID | Description | Owner | Dependency | Due point | Status | Affected documents |
|---|---|---|---|---|---|---|
| DEP-001 | At least 50 real worksheets (both programs, several levels, new and used) from at least two centers | BKL | Scanner choice, parser, identity design | Discovery week 1 | Outstanding | DOC-028 |
| DEP-002 | Observation of a full afternoon session at one or more centers | BKL | Rules, workflows, placement | Phase 0 | Outstanding | DOC-028 |
| DEP-003 | Anonymised sample student export or register page | BKL | Import template | Phase 0 | Outstanding | DOC-028 |
| DEP-004 | Legal opinion on consent, data class and hosting abroad | BKL (counsel) | Hosting, consent gate | Before production data | Outstanding | DOC-028 |
| DEP-005 | Site survey of each pilot center | BKL with Nimikh | Station setup, UPS, network | Phase 0 | Outstanding | DOC-028 |
| DEP-006 | Scanner bench-test results | Nimikh | Hardware BOQ | Before procurement | Outstanding | DOC-028 |
| DEP-007 | Hosting decision | BKL | Deployment | End of design | Outstanding | DOC-028 |
| DEP-008 | Pilot centers nominated and access granted | BKL | Pilot | RG1 | Outstanding | DOC-028 |
| DEP-009 | Clean import files | BKL | Go-live | Before pilot | Outstanding | DOC-028 |
| DEP-010 | Scanners delivered two weeks before pilot | BKL or supplier | Commissioning | Pilot minus 2 weeks | Outstanding | DOC-028 |
| DEP-011 | UAT testers named | BKL | G5 | Before UAT | Outstanding | DOC-028 |
| DEP-012 | BKL sponsor and operations owner named | BKL | Governance | RG1 | Outstanding | DOC-028 |
| DEP-013 | Blank AB Report template and deadline | BKL | Monthly summary | Before build freeze | Outstanding | DOC-028 |
| DEP-014 | Data processing agreement signed | BKL and Nimikh | Legal | Before production data | Outstanding | DOC-028 |
| DEP-015 | Cloud account in BKL's name or re-bill agreement | BKL | Hosting | Before pilot | Outstanding | DOC-028 |
| DEP-016 | Third parties: cloud provider, ISP, scanner suppliers | External | Operations | Ongoing | Outstanding | DOC-028 |
<!-- END GENERATED:dep -->

## 5. Critical and high risks (DOC-030 RISK)

<!-- BEGIN GENERATED:risk -->
Source: DOC-030 workbook (`docs/source/v2/csv/BKL-DOC-030_...__Risks.csv`). 48 risks; the 28 rated Critical or High are listed.

| ID | Description | Probability | Impact | Priority | Owner | Mitigation / validation | Dependency | Status |
|---|---|---|---|---|---|---|---|---|
| RISK-001 | Worksheet code identifies the worksheet not the student, is not machine-readable, or prints poorly. | Unknown | High | Critical | BKL | Phase 0 worksheet test; fallback opaque student cards (FR-068); bench test before procurement. | OQ-001, DEP-001 | Open |
| RISK-002 | Attendance rules differ from real center practice. | High | Medium | High | BKL | Configurable rules; observation in discovery; pilot tuning. | OQ-006 | Open |
| RISK-003 | Internet outages stop check-in. | High | Medium | High | Joint | Offline-tolerant station; paper fallback; backup link. | OQ-004 | Open |
| RISK-004 | Power cuts at centers (load shedding 2026). | High | High | Critical | BKL | UPS for PC and router; durable queue; paper fallback drill. | OQ-024 | Open |
| RISK-005 | Lawful basis for children's attendance data unclear; possible 'monitoring' restrictions. | Unknown | High | Critical | BKL | Counsel review before production; DPIA; minimisation. | OQ-010, OQ-030 | Open |
| RISK-006 | Hosting abroad restricted for this data class. | Medium | High | High | Joint | Portable hosting; priced Bangladesh fallback. | OQ-031 | Open |
| RISK-010 | Children forget to scan out. | High | Medium | High | BKL | Day close Incomplete; closing review; reminders; onboarding. | OQ-020 | Open |
| RISK-013 | Cross-center data leakage by ID tampering. | Medium | High | High | Nimikh | Server-side scoping; RLS; authorization matrix every build. | - | Open |
| RISK-014 | Shared or phished staff passwords. | Medium | High | High | Joint | Individual accounts; MFA; breached-password checks. | - | Open |
| RISK-016 | Exports shared through messaging apps or USB. | High | Medium | High | BKL | Export permission; scoped exports; logging; guidance sheet. | - | Open |
| RISK-018 | Backups silently stop or are deleted by an attacker. | Medium | High | High | Nimikh | Heartbeat alerts; production cannot delete backups; isolated copy; drills. | - | Open |
| RISK-019 | Single Nimikh key person. | High | High | Critical | Nimikh | Two people per runbook task; documentation; two secret holders. | - | Open |
| RISK-022 | AB Report needs a figure the system does not hold. | Medium | High | High | BKL | Obtain AB template in Phase 0; adjust summary. | OQ-014 | Open |
| RISK-023 | Poor student import data and clean-up effort. | High | Medium | High | BKL | Template; dry run; BKL owns clean-up; data entry excluded from price. | OQ-026 | Open |
| RISK-024 | Unknown center count and volumes make a fixed price unsafe. | High | High | Critical | Joint | Indicative ranges; paid discovery; price review clause. | OQ-005 | Open |
| RISK-025 | Support expectations exceed the purchased tier. | High | High | Critical | Joint | Clear tiers; no 24/7; response not resolution. | OQ-008 | Open |
| RISK-026 | Provisional targets copied into contracts as guarantees. | Medium | High | High | Nimikh | Label as objectives until pilot data; review after 3 months. | - | Open |
| RISK-027 | Offline depth decision not made. | High | High | Critical | BKL | Decision pack item OQ-004; default bounded offline. | OQ-004 | Open |
| RISK-029 | Cloud bill payment fails (foreign card limits) or exchange rate moves. | Medium | High | High | Joint | BKL-owned account; 15% buffer; FX clause. | OQ-032 | Open |
| RISK-030 | Franchise owners decline to participate or pay. | Unknown | High | Critical | BKL | BKL-led change management; hardware funding decision. | OQ-046 | Open |
| RISK-034 | Station clock wrong. | High | Medium | High | Nimikh | Clock check at start and sync; offset stored; flag > 60 s. | - | Open |
| RISK-036 | Slow BKL approvals delay the schedule. | High | Medium | High | BKL | Approval turnaround in contract; decision log. | OQ-050 | Open |
| RISK-037 | Keyboard layout or Bangla input method corrupts scanned values. | Medium | High | High | Nimikh | Layout lock; strict format; HIL tests HW-08. | - | Open |
| RISK-040 | Hardware unavailable or without warranty. | Unknown | Medium | High | BKL | Two suppliers; written warranty; spare pool. | OQ-025 | Open |
| RISK-041 | Excess child data collected. | Medium | High | High | Joint | Minimum fields; DPIA; data dictionary review. | OQ-028 | Open |
| RISK-043 | Bangla-first bilingual scope not included in Track 24 effort. | High | Medium | High | Nimikh | Re-estimate localization in DOC-029; confirm in OQ-022. | OQ-022 | Open |
| RISK-044 | Longer pilot than Track 24 assumed extends the calendar. | High | Medium | High | Joint | Plan the Track 24 range (15-22 weeks) plus a derived pilot extension of about 2-7 weeks; state it in the proposal. | OQ-009 | Open |
| RISK-045 | Legal section numbers unverified. | High | Medium | High | BKL | Mark 'to verify'; counsel review. | OQ-010 | Open |
<!-- END GENERATED:risk -->

## 6. Final verification pass: what is still open (2026-12-03, HEAD `d7df087`; updated 2026-12-04 after the PRD audit wave)

Recorded after the final verification pass (local run 22:00-22:20 UTC on `78c29b2`, every suite
re-run 22:45-23:10 UTC on HEAD `d7df087`) and updated after the PRD audit integration pass
(2026-12-04 16:41-17:35 UTC, HEAD `6894897` plus the uncommitted PRD audit wave, every suite passing
including journeys 21/21; recount in COMPLETENESS_AUDIT.md section 10: 314 of 437 implemented and
tested, 21 untested, 8 partial, 39 Blocked (external), 55 Manual only; was 310/24/10/38/55). Nothing below can be closed by engineering alone.

- **External blockers still open: BLK-01 to BLK-10, all of them.** BLK-01 (hosting region) is named
  by 26 of the 38 blocked requirements; it now also holds the staging load and soak runs (NFR-005,
  NFR-006, NFR-010, NFR-063) that BLK-11 used to hold. BLK-02, BLK-03, BLK-08, BLK-09 and BLK-10 hold
  the 55 manual-only requirements (bench, usability, UAT, pilot). BLK-05 (counsel) 5, BLK-07 (Bangla
  reviewer) 3, BLK-04 (BKL rule approvals) 2, BLK-06 (production credentials) 2.
- **BLK-11 (load-test tool):** no longer blocks lab measurements; the Node harness in `tools/perf`
  replaces k6/Locust. k6/Locust are still not installed. Keep the row until staging runs exist.
- **Open questions:** all 55 (OQ-001..OQ-055) are still open; no BKL answer is recorded in the
  decision log.
- **Decisions awaiting BKL:** B1-B10 and the Nimikh proposals OQ-005, OQ-021, OQ-033, OQ-055;
  offline duration (OQ-004, NFR-030); FR-012 offline staff mode with a PIN fallback (KI-15);
  NFR-046 MFA for HQ Viewer (KI-16); `corrections.create` for HQ Administrator (AR-09); which
  reading of FR-079 applies (PRD text, met by the 60 s / 120 s defaults, or the 60 s-after-unplug
  acceptance case, met by 30 s / 60 s; decision-log section D, AR-04); the OQ-019 staff picker over
  other centers' students for guest visits (`visiting_allowed` is built, default off); the
  `closing_time_local` value per center (BR-ATT-006); destination for the off-system audit digest
  (KI-08); commissioning an independent penetration test (KI-10); acceptance of AR-01..AR-10; gate
  signatories (OQ-043). KI-07 (fixed in code, confirmed by the PRD audit) and KI-27 (per-scan clock
  offset built in the PRD audit wave) are closed.
- **Engineering items (not external), for the record:** green CI run on the tagged commit (KI-05),
  package versions and station manifest at `1.0.0-rc1` (KI-19), first run and triage of the new
  SAST/DAST CI jobs (KI-09), horizontal scaling for the instant burst on production-sized hardware
  (KI-01, KI-03). KI-25 (load-sensitive station tests) was fixed in the PRD audit wave. Register: `docs/reports/known-issues-and-accepted-risks.md`.
