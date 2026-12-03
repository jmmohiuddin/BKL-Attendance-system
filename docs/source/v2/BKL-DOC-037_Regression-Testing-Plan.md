<!-- SOURCE: BKL-DOC-037_Regression-Testing-Plan.docx | Drive ID: 199TzfLUjg063QAyVbIM3g0EUHxNErTiv | Link: https://drive.google.com/file/d/199TzfLUjg063QAyVbIM3g0EUHxNErTiv/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Regression Testing Plan**

BKL-DOC-037

*Defines regression scope, suites, selection rules, automation and release triggers.*

| Prepared for    | BRAC Kumon Limited (BKL)      |
|-----------------|-------------------------------|
| Prepared by     | Nimikh                        |
| Version         | 1.0                           |
| Date            | 1 December 2026               |
| Status          | Issued for BKL review         |
| Approval status | Not yet approved by BKL       |
| Confidentiality | Confidential - BKL and Nimikh |

*This document is a proposal-stage specification. Items marked 'Proposed - awaiting BKL approval', 'Provisional', 'Requires validation', 'Quote required' or 'Requires Bangladesh legal counsel review' are not confirmed requirements.*

# Document control

| Document ID                        | BKL-DOC-037                                                                                                                                                                       |
|------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Regression Testing Plan                                                                                                                                                           |
| Version                            | 1.0                                                                                                                                                                               |
| Status                             | Issued for BKL review                                                                                                                                                             |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                                                       |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                                                          |
| Project                            | BKL Student Attendance System                                                                                                                                                     |
| Date                               | 1 December 2026                                                                                                                                                                   |
| Document owner (role)              | Nimikh QA Lead                                                                                                                                                                    |
| Intended audience                  | Nimikh QA and engineering                                                                                                                                                         |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                                                     |
| Approval status                    | Not yet approved by BKL                                                                                                                                                           |
| Research tracks (required mapping) | Track 7, Track 9, Track 10, Track 11, Track 15, Track 16, Track 17, Track 18, Track 19, Track 20, Track 21, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-020, BKL-DOC-021, BKL-DOC-034, BKL-DOC-036, BKL-DOC-043, BKL-DOC-044, BKL-DOC-047, BKL-DOC-048                                                                            |
| File names                         | BKL-DOC-037_Regression-Testing-Plan.docx and BKL-DOC-037_Regression-Testing-Plan.pdf                                                                                              |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role** | **Status**                          |
|-----------------------|--------------------|-------------------------------------|
| Nimikh document owner | Nimikh QA Lead     | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin          | Pending sign-off                    |
| BKL approver          | Named by BKL       | Not yet approved by BKL             |

## Status labels used in this document

| **Label**                                | **Meaning**                                                                                     |
|------------------------------------------|-------------------------------------------------------------------------------------------------|
| Proposed - awaiting BKL approval         | A decision Nimikh recommends that BKL has not approved.                                         |
| Requires validation                      | A technical specification not yet verified by test (for example scanner compatibility).         |
| Quote required                           | A price that needs a written supplier quotation.                                                |
| Not publicly available                   | Information the research could not find in public sources.                                      |
| Requires Bangladesh legal counsel review | A legal conclusion that BKL's counsel must confirm.                                             |
| Provisional                              | A numeric parameter or target set for design and testing, to be confirmed by BKL or pilot data. |
| BKL-confirmed                            | Stated explicitly in BKL's requirement (the brief).                                             |
| Research-recommended                     | Supported by the research tracks but not yet approved by BKL.                                   |

Every statement of fact carries a citation in the form \[Source: Track N, page P, Section X\] or a citation of the BKL brief. Three categories are kept distinct throughout: **BKL-confirmed** requirements (from the brief), **research-recommended** items (supported by the tracks, not yet approved), and **assumptions** (unapproved, listed in DOC-030).

# Table of contents

**1. Purpose, scope and how to read this document**

**2. Regression policy**

**3. Regression suites**

**4. Selection rules**

**5. Dependencies that widen impact**

**6. Attendance-state regression**

**7. Hardware regression**

**8. Database regression**

**9. UI regression**

**10. Security regression**

**11. Automation approach**

**12. Release-triggered suites**

**13. Traceability**

**14. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Defines regression scope, suites, selection rules, automation and release triggers. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** What is re-tested when anything changes: regression scope, suites, selection rules, dependencies that widen a change's impact, the regression of attendance states, hardware, database, UI and security, the automation approach and the suites each release or gate triggers. Test case IDs refer to the catalogue in DOC-021.

**Audience.** Nimikh QA and engineering. **Owner role.** Nimikh QA Lead.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Regression policy

Track 21 sets the rule: the core suite (arrival, departure, duplicate, unknown, correction, audit, restart, permission) runs on every build; the full suite including hardware-in-the-loop and recovery runs before every gate; any change to scanning, rules, storage or synchronization runs the full hardware and recovery suites again *\[Source: Track 21, page 38-40, Section Regression\]*. After G2, such a change also repeats G2 and the recovery tests *\[Source: Track 21, page 40-42, Section Post-G2 changes\]*. Every change runs tests, and the core suite runs on every merge (NFR-095, NFR-097) *\[Source: Track 20, page 28-30, Section MNT\]*.

# 3. Regression suites

| **Suite** | **Name**               | **Covers**                                                                                                                                | **Runs**                                              | **Test cases**                                                                 | **Method**                                    |
|-----------|------------------------|-------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------|--------------------------------------------------------------------------------|-----------------------------------------------|
| R-CORE    | Core rules             | Arrival, departure, duplicate, unknown, correction, audit, restart, permission                                                            | Every build (CI)                                      | TC-ARR, TC-DEP, TC-DUP, TC-UNK, TC-COR-001, TC-AUD-001, TC-RES-001, TC-SEC-001 | Automated                                     |
| R-RULES   | Attendance state model | All Track 9 transitions and the Track 21 decision table D1-D11; windows at the boundary (1 s below, at, above); midnight; multiple visits | Any change to rules, configuration or session logic   | TC-ARR, TC-DEP, TC-DUP, TC-MVS, TC-DAY, TC-TIM, TC-BR                          | Automated                                     |
| R-HW      | Hardware-in-the-loop   | Real worksheet read, keyboard layouts, focus loss, USB disconnect, multiple scanners, restart                                             | Before every gate; any scanning or station change     | TC-HW-001 to TC-HW-016                                                         | Semi-automated (keystroke hook) + bench       |
| R-DB      | Database and ledger    | Constraints (one open session, departure after arrival), insert-only ledger, migrations forward and back, rebuild-and-compare of sessions | Any schema or storage change                          | TC-DATA-001 to TC-DATA-012, TC-INT-003, TC-AUD                                 | Automated                                     |
| R-REC     | Recovery               | Restart, power cut during and after write, internet loss, sync interrupts, wrong clock                                                    | Before every gate; any storage or sync change         | TC-RES-001 to TC-RES-017, TC-OFF                                               | Bench + automated                             |
| R-UI      | Staff and station UI   | Today screen zones, freshness states, search, history, correction side panel, Bangla and English, station families and timing             | Any UI change; every release                          | TC-STF, TC-CHD, TC-UX, TC-LOC-001                                              | Automated (Playwright/Cypress) + visual check |
| R-SEC     | Security               | Authorization matrix (role x endpoint x own/other center), station credential scope, sessions, input validation, exports                  | Every build (matrix); full before G4 and each release | TC-SEC-001 to TC-SEC-020                                                       | Automated + DAST                              |
| R-API     | API contract           | OpenAPI match, RFC 9457 errors, idempotency, pagination, schema_version                                                                   | Every build                                           | TC-API-001 to TC-API-004, TC-INT-002, TC-INT-008                               | Automated                                     |
| R-RPT     | Reports and exports    | Daily register, unresolved visits, corrections log, monthly summary, formula-injection neutralisation                                     | Any reporting or correction change                    | TC-RPT-001 to TC-RPT-004, TC-SEC-010                                           | Automated                                     |
| R-IMP     | Import                 | Dry run, Bangla encoding, reversible batches, permissions                                                                                 | Any import change                                     | TC-IMP-001 to TC-IMP-003                                                       | Automated                                     |
| R-PERF    | Performance subset     | Burst arrivals, dashboard latency, search                                                                                                 | Before each gate                                      | TC-PERF-002, TC-PERF-004, TC-PERF-005                                          | Automated (k6/Locust)                         |
| R-ACC     | Accessibility          | axe-core, keyboard paths, contrast, 200% resize                                                                                           | Every build (axe); manual each release                | TC-ACC-001 to TC-ACC-008                                                       | Automated + manual                            |

*\[Source: Track 21, page 6-8, Section Techniques\] \[Source: Track 21, page 16-18, Section HW-01 to HW-16\] \[Source: Track 21, page 21-23, Section FR-01 to FR-17\]*

# 4. Selection rules

A change is classified by the area it touches; the union of the mapped suites runs, plus R-CORE always. When in doubt, the wider set runs.

| **Change area**                   | **Examples**                                                         | **Suites to run**                      | **Gate impact**                  |
|-----------------------------------|----------------------------------------------------------------------|----------------------------------------|----------------------------------|
| Attendance rules or configuration | Window values, multiple-visit policy, day close, per-center settings | R-CORE, R-RULES, R-REC, R-RPT, R-HW    | Repeat G2 and recovery after G2  |
| Scan capture or station           | Capture buffer, focus guard, station states, local queue             | R-CORE, R-HW, R-REC, R-UI, R-ACC       | Repeat G2 and recovery after G2  |
| Storage or synchronization        | Schema, ledger, outbox, IndexedDB handling, sync order               | R-CORE, R-DB, R-REC, R-RULES           | Repeat G2 and recovery after G2  |
| Staff UI                          | Today screen, correction panel, history, Bangla strings              | R-CORE, R-UI, R-ACC, R-SEC (matrix)    | \-                               |
| Authorization or sessions         | Roles, center scope, MFA, timeouts                                   | R-CORE, R-SEC, R-API                   | Repeat G4 checks                 |
| Reports and exports               | Monthly summary, export filters                                      | R-CORE, R-RPT, R-SEC (exports)         | \-                               |
| Import                            | Template, validation, batches                                        | R-CORE, R-IMP, R-DB                    | \-                               |
| Dependencies and platform         | Library upgrade, browser version, OS update                          | R-CORE, R-SEC, R-UI, R-HW (if station) | \-                               |
| API                               | New field, new resource                                              | R-CORE, R-API, R-SEC                   | Versioning rules apply (DOC-015) |

# 5. Dependencies that widen impact

- Per-center configuration is versioned and audited; a configuration change is a release and runs the rule suites *\[Source: Track 20, page 28-30, Section Maintainability\]* *\[Source: Track 22, page 6-7, Section Config change = release\]*.

- Scanner configuration (prefix, suffix, timeout) and the station's capture logic must change together; a replacement scanner with factory defaults is a regression risk *\[Source: Track 15, page 28-29, Section Tier 1 baseline\]*.

- Sessions, presence and durations are derived from events; any event-model change re-runs the rebuild-and-compare check *\[Source: Track 17, page 45-47, Section R-17\]*.

- The server must accept the previous station event format for at least two releases; station and server versions are tested in both orders *\[Source: Track 22, page 6-7, Section Release rules\]*.

- API changes inside /api/v1 must be additive; a breaking change needs /api/v2 *\[Source: Track 18, page 14-16, Section Versioning\]*.

- Components that share the attendance write path (scan, manual entry, back-entry, future import) are regressed together because there is one write path *\[Source: Track 18, page 14, Section Design principles\]* *\[Source: Track 16, page 23-24, Section Components\]*.

# 6. Attendance-state regression

The state model is the heart of the product and the area where Track 10 found the largest risk: a second scan that silently checks a child out, a session never closed, a code read against the wrong student *\[Source: Track 10, page 1, Section Executive summary\]*. The R-RULES suite walks every valid and invalid transition in the Track 9 state model and the scan interpretation order (debounce, event ID, unknown or revoked, not active, other center, open session guard, departure guard, policy) *\[Source: Track 9, page 27, Section Interpretation order\]* *\[Source: Track 9, page 24-26, Section Invalid transitions\]*. Boundary values sit 1 s below, at and above each window *\[Source: Track 21, page 6-8, Section Techniques\]*. Rules that BKL has not confirmed stay as 'BKL decision pending' tests (Blocked) until confirmed.

# 7. Hardware regression

Hardware regression uses the bench (DOC-035) and the approved-configuration record; it runs before every gate and whenever scanner settings, station capture or browser versions change. A new scanner model is not a regression: it goes through the full bench protocol (DOC-043) *\[Source: Track 21, page 16-18, Section Hardware testing\]*.

# 8. Database regression

Constraints are tested directly: partial unique index on open sessions, departure later than arrival, unique credential value for all time, insert-only ledger (UPDATE and DELETE fail for the application role) *\[Source: Track 17, page 31-33, Section Constraints\]* *\[Source: Track 17, page 25, Section Ledger protection\]*. Migrations are tested forward and back on a copy of the previous release's data *\[Source: Track 22, page 4-5, Section Migrations\]*.

# 9. UI regression

Staff screens are regressed through scripted flows (F1-F8 and Close the day) in both languages; the station is regressed state by state with timing checks (success about 3 s, Ask-teacher 6-8 s, provisional) *\[Source: Track 14, page 28-29, Section Flows F1-F8\]* *\[Source: Track 13, page 36-38, Section AC-01 to AC-24\]*. A visual check confirms Bangla conjuncts render without clipping.

# 10. Security regression

The authorization matrix (role x endpoint x own/other center) runs on every build and must show zero unexpected allows *\[Source: Track 19, page 44-46, Section Authorization matrix\]*. Full security regression, including dynamic scanning, runs before G4 and each release (DOC-040).

# 11. Automation approach

| **Layer**          | **Tool (Track 21 list)**                 | **Notes**                                               |
|--------------------|------------------------------------------|---------------------------------------------------------|
| Rules and services | Unit and component tests                 | Injectable clock for windows, midnight and month-end    |
| Scanner input      | Keystroke-injection hook                 | Simulates keyboard-mode bursts, partial frames, layouts |
| UI flows           | Playwright or Cypress                    | Bangla and English runs                                 |
| API                | OpenAPI validation and contract tests    | Runs in CI                                              |
| Load               | k6 or Locust                             | R-PERF subset                                           |
| Security           | OWASP ZAP, dependency audit              | DAST before release                                     |
| Accessibility      | axe-core; NVDA manual                    | Automated in CI, manual per release                     |
| Bench              | Switched power, throttled router, camera | Semi-automated with logged runs                         |

*\[Source: Track 21, page 45-47, Section Environments\]*

What stays manual: child-facing behaviour, real worksheet reading, power cuts at the wall, and Bangla wording quality. Track 11's recommended scope (Option B, Operationally Complete MVP) defines what features exist to regress in phase one *\[Source: Track 11, page 1-2, Section Recommendation\]*.

# 12. Release-triggered suites

| **Trigger**                               | **Suites**                               | **Record**              |
|-------------------------------------------|------------------------------------------|-------------------------|
| Every merge                               | R-CORE, R-API, R-SEC matrix, R-ACC (axe) | CI log                  |
| Release candidate                         | All automated suites + R-UI manual pass  | Test summary (DOC-049)  |
| Before G1                                 | All suites except bench                  | G1 record               |
| Before G2-G5                              | All suites including R-HW and R-REC      | Gate record             |
| Hotfix                                    | Sanity (DOC-036) + mapped suites         | Hotfix record           |
| Configuration change at a center          | R-RULES for that configuration           | Change record (DOC-031) |
| Browser or OS update on the station image | R-HW subset + R-REC subset               | Compatibility note      |

# 13. Traceability

Each suite maps to requirement IDs through DOC-021; the requirements review in Track 7 is why each test traces back to a stated or implied requirement, assumption or ambiguity *\[Source: Track 7, page 5-9, Section Requirement list\]*.

# 14. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                 | **Priority** | **Owner** | **Due**                                |
|--------|--------------------------------------------------------------------------------------------------------------|--------------|-----------|----------------------------------------|
| OQ-004 | How long must a center keep checking children in without internet (maximum offline duration)?                | Critical     | BKL       | Phase 0 (before design sign-off)       |
| OQ-006 | What are the debounce, arrival guard, departure guard, minimum stay, maximum stay and day-close time?        | High         | BKL       | Before build freeze; final after pilot |
| OQ-007 | Is a live 'scanner connected' light mandatory, or is 'last scan received' plus a daily test card acceptable? | High         | BKL       | Phase 0                                |
| OQ-018 | Are several visits per day allowed, and how should a return visit be recorded?                               | High         | BKL       | Before build freeze                    |

**Related documents:** BKL-DOC-020 QA Strategy and Test Plan; BKL-DOC-021 Test Case Catalogue and Requirements Traceability Matrix; BKL-DOC-036 Smoke and Sanity Test Checklist; BKL-DOC-043 Scanner Hardware Bench-Test Protocol; BKL-DOC-044 Offline, Network, Power-Loss and Restart Resilience Test Plan.

# References

| **Source** | **Title**                                                                                          | **Pages cited**                        | **Sections cited**                                                                                      |
|------------|----------------------------------------------------------------------------------------------------|----------------------------------------|---------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                     | 2 Phase one scope                                                                                       |
| Track 7    | Requirement Gap and Assumption Analysis (Claude, 1 Dec 2026, 52 pp)                                | 5-9                                    | Requirement list                                                                                        |
| Track 9    | Attendance Workflow and Business Rules Research (Claude, 1 Dec 2026, 81 pp)                        | 27, 24-26                              | Interpretation order; Invalid transitions                                                               |
| Track 10   | Exception, Edge-Case and Failure-Mode Research (Claude, 1 Dec 2026, 60 pp)                         | 1                                      | Executive summary                                                                                       |
| Track 11   | Product Scope, Feature Discovery and Prioritization (Claude, 1 Dec 2026, 59 pp)                    | 1-2                                    | Recommendation                                                                                          |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 36-38                                  | AC-01 to AC-24                                                                                          |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 28-29                                  | Flows F1-F8                                                                                             |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 28-29                                  | Tier 1 baseline                                                                                         |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 23-24                                  | Components                                                                                              |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 25, 31-33, 45-47                       | R-17; Constraints; Ledger protection                                                                    |
| Track 18   | API and Future IMS Integration Research (Claude, 1 Dec 2026, 45 pp)                                | 14, 14-16                              | Versioning; Design principles                                                                           |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 44-46                                  | Authorization matrix                                                                                    |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 28-30                             | Executive summary; MNT; Maintainability                                                                 |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 6-8, 16-18, 21-23, 38-40, 40-42, 45-47 | Regression; Post-G2 changes; Techniques; HW-01 to HW-16; FR-01 to FR-17; Hardware testing; Environments |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 4-5, 6-7                               | Config change = release; Release rules; Migrations                                                      |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4                                      | 6 Rules for the documents; 5 Open items                                                                 |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                                                                     | **Source**                         |
|-------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                                                                | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                                                                 | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                                                             | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                                                              | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                                                                  | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                                                          | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                                                                 | Brief Part 7                       |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                                                           | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                                                              | Brief Part 7; Track 7 CF-01        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                                                                 | Track 9 p.24-26                    |
| Debounce                            | Capture-side suppression of the same code at the same station within about 2 seconds (provisional).                                                                | Track 9 BR-ATT-016; Track 25 s.3   |
| Arrival guard / Departure guard     | Minimum time after an arrival before a scan can count as departure (provisional 5 min) and time after a departure in which a scan is a repeat (provisional 2 min). | Track 9 BR-ATT-007, BR-ATT-010     |
| Day close                           | Point (provisional: local midnight) when open sessions become Incomplete and enter the review queue.                                                               | Track 9 BR-ATT-015                 |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                                                        | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).                                                 | Track 22 p.34 (NIST)               |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                                                      | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                                                   | Track 16 p.17                      |
