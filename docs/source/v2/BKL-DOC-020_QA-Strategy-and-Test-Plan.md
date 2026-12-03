<!-- SOURCE: BKL-DOC-020_QA-Strategy-and-Test-Plan.docx | Drive ID: 1-O57kUbaaGuCVkFv_jjnMA8H6BdVnitJ | Link: https://drive.google.com/file/d/1-O57kUbaaGuCVkFv_jjnMA8H6BdVnitJ/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**QA Strategy and Test Plan**

BKL-DOC-020

*Defines QA objectives, test levels, specialist testing, UAT, pilot testing, defects and release gates.*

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

| Document ID                        | BKL-DOC-020                                                                                                                                                                                                                 |
|------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | QA Strategy and Test Plan                                                                                                                                                                                                   |
| Version                            | 1.0                                                                                                                                                                                                                         |
| Status                             | Issued for BKL review                                                                                                                                                                                                       |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                                                                                                 |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                                                                                                    |
| Project                            | BKL Student Attendance System                                                                                                                                                                                               |
| Date                               | 1 December 2026                                                                                                                                                                                                             |
| Document owner (role)              | Nimikh QA Architect                                                                                                                                                                                                         |
| Intended audience                  | Nimikh QA and engineering, BKL testers                                                                                                                                                                                      |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                                                                                               |
| Approval status                    | Not yet approved by BKL                                                                                                                                                                                                     |
| Research tracks (required mapping) | Track 3, Track 7, Track 9, Track 10, Track 13, Track 14, Track 15, Track 16, Track 17, Track 18, Track 19, Track 20, Track 21, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict.                        |
| Related documents                  | BKL-DOC-021, BKL-DOC-034, BKL-DOC-035, BKL-DOC-036, BKL-DOC-037, BKL-DOC-038, BKL-DOC-039, BKL-DOC-040, BKL-DOC-041, BKL-DOC-042, BKL-DOC-043, BKL-DOC-044, BKL-DOC-045, BKL-DOC-046, BKL-DOC-047, BKL-DOC-048, BKL-DOC-049 |
| File names                         | BKL-DOC-020_QA-Strategy-and-Test-Plan.docx and BKL-DOC-020_QA-Strategy-and-Test-Plan.pdf                                                                                                                                    |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**  | **Status**                          |
|-----------------------|---------------------|-------------------------------------|
| Nimikh document owner | Nimikh QA Architect | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin           | Pending sign-off                    |
| BKL approver          | Named by BKL        | Not yet approved by BKL             |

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

**2. QA objectives**

**3. Testing scope**

**4. Test strategy**

**5. Test levels**

**6. Functional testing**

**7. Child usability testing**

**8. Staff usability testing**

**9. Scanner testing**

**10. Hardware-in-the-loop testing**

**11. Integration testing**

**12. End-to-end testing**

**13. Performance testing**

**14. Security testing**

**15. Accessibility testing**

**16. Failure/recovery testing**

**17. Backup restoration testing**

**18. UAT**

**19. Pilot testing**

**20. Defect management**

**21. Exit criteria**

**22. QA extension documents**

**23. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Defines QA objectives, test levels, specialist testing, UAT, pilot testing, defects and release gates. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** QA objectives, scope, strategy, levels and every test type the brief lists, plus defect management and exit criteria. This plan is the umbrella for the QA extension documents DOC-034 to DOC-049, which hold the detailed plans, protocols, checklists and templates.

**Audience.** Nimikh QA and engineering, BKL testers. **Owner role.** Nimikh QA Architect.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. QA objectives

| **ID** | **Objective**                                                    | **Evidence**               |
|--------|------------------------------------------------------------------|----------------------------|
| O1     | Every requirement has at least one passing test with evidence    | RTM (DOC-021, BKL-REG-002) |
| O2     | Children aged 4+ check in and out with little or no help         | DOC-041 findings           |
| O3     | Scanners read real BKL worksheets                                | DOC-043 bench results      |
| O4     | No confirmed scan is lost and no lost scan is shown as confirmed | DOC-044 results            |
| O5     | Corrections are restricted, reasoned and audited                 | TC-COR, TC-AUD             |
| O6     | Restore after computer or database loss                          | DOC-045 drill records      |
| O7     | Staff accept the system                                          | DOC-038 sign-off           |
| O8     | The API supports a later IMS link without rebuild                | TC-API, contract tests     |

*\[Source: Track 21, page 5-6, Section Objectives O1-O8\]*

# 3. Testing scope

In scope: station and scan screen, staff UI, backend, database, local storage and sync, scanner hardware, computers, USB, power and network, backups, restore and replacement, phase-one APIs as contracts. Out of scope: IMS, historical record-book import unless BKL approves migration, notifications, billing, grading, load beyond confirmed center counts *\[Source: Track 21, page 5-6, Section Scope\]*.

# 4. Test strategy

Risk-based: the largest risks are ambiguous scans, unclosed sessions, wrong identification and lost events, not hardware alone *\[Source: Track 10, page 1, Section Executive summary\]*. Techniques: state-transition and decision-table tests on the Track 9 model, boundary values (1 s below/at/above each window, end of day, rounding), equivalence partitions for code formats, pairwise compatibility, 60-90 min exploratory charters *\[Source: Track 21, page 6-8, Section Techniques\]*. Rule: where a rule is unconfirmed, the expected result is 'BKL decision pending' and the test is blocked, never guessed *\[Source: Track 21, page 6-8, Section Rule\]*. Track 7's verification plan (worksheet inspection, observation, prototype tests with youngest and oldest children, parallel paper run, restart durability) is folded into these levels *\[Source: Track 7, page 30-33, Section Verification plan\]*.

<img src="media/image1.png" style="width:5.90551in;height:2.50004in" />

*Figure 1. Quality gates G1-G6 and rollout gates RG1-RG4.*

# 5. Test levels

| **\#** | **Level**                         | **Detail document** |
|--------|-----------------------------------|---------------------|
| 1      | Requirements review               | DOC-034 SQA Plan    |
| 2      | Unit                              | DOC-034, DOC-037    |
| 3      | Component                         | DOC-037             |
| 4      | Integration (INT-01 to INT-08)    | DOC-021             |
| 5      | End-to-end (E2E-01 to E2E-10)     | DOC-021, DOC-036    |
| 6      | Hardware-in-the-loop              | DOC-043, DOC-044    |
| 7      | Human usability (children, staff) | DOC-041, DOC-038    |
| 8      | Accessibility                     | DOC-042             |
| 9      | Security                          | DOC-040             |
| 10     | Performance                       | DOC-039             |
| 11     | Recovery                          | DOC-044, DOC-045    |
| 12     | UAT                               | DOC-038             |

*ISO/IEC/IEEE 29119 levels \[Source: Track 21, page 6-8, Section Test levels\]*

# 6. Functional testing

Decision table D1-D11 for scan outcomes; one open session per student under concurrency (two scanners within a second -\> one arrival); history immutability (no delete, even by an administrator) *\[Source: Track 21, page 8-10, Section Decision table\]*. Business rules BR-ATT-001 to 036 each have a test (TC-ARR, TC-DEP, TC-DUP, TC-UNK, TC-MVS, TC-DAY, TC-TIM, TC-COR, TC-AUD) *\[Source: Track 9, page 62-66, Section AC-01 to AC-33\]*.

| **Test case** | **Requirements**                       | **Objective**                                                                                                        | **Type**           | **Priority** | **Environment** |
|---------------|----------------------------------------|----------------------------------------------------------------------------------------------------------------------|--------------------|--------------|-----------------|
| TC-ARR-001    | FR-018, BR-ATT-005, FR-001, BIZ-001    | A first valid scan creates exactly one arrival and an Open session.                                                  | Integration / E2E  | Critical     | QA              |
| TC-ARR-002    | FR-037, BR-ATT-006, FR-036             | An arrival appears in the staff present list.                                                                        | E2E                | Critical     | QA              |
| TC-DEP-001    | FR-020, BR-ATT-008, BR-ATT-012         | A scan after the arrival guard closes the session and calculates the stay.                                           | Integration / E2E  | Critical     | QA              |
| TC-DEP-002    | FR-020, BR-ATT-009, FR-067             | Arrival and departure pair by student even when two different codes of the same student are used.                    | Integration        | High         | QA              |
| TC-DEP-003    | BR-ATT-012, FR-108, FR-020             | Durations display in whole minutes rounded down and totals sum raw seconds.                                          | Unit / Integration | High         | CI              |
| TC-DUP-001    | FR-019, BR-ATT-007, NFR-012            | A repeat scan within the arrival guard is an ignored repeat, not a departure.                                        | Integration        | Critical     | QA              |
| TC-DUP-002    | FR-021, BR-ATT-010                     | A scan within the departure guard after a departure is an ignored repeat.                                            | Integration        | Critical     | QA              |
| TC-DUP-003    | FR-023, BR-ATT-016                     | Capture-side debounce suppresses a double read within about 2 s.                                                     | Component          | Critical     | CI              |
| TC-DUP-004    | FR-024, BR-ATT-017, API-004, NFR-014   | A retried submission with the same event ID creates no second record.                                                | Integration        | Critical     | CI              |
| TC-DUP-005    | FR-025, DATA-011, FR-007               | Two stations scanning the same student within one second produce one arrival.                                        | Integration / HIL  | Critical     | HIL bench       |
| TC-DUP-006    | API-004, FR-024                        | A reused Idempotency-Key with a different payload is refused.                                                        | Integration (API)  | High         | CI              |
| TC-UNK-001    | FR-014, BR-ATT-001, NFR-011, UX-003    | An unknown code creates no attendance and shows a calm Ask-your-teacher message.                                     | Integration / E2E  | Critical     | QA              |
| TC-UNK-002    | FR-003, FR-014, SEC-004                | Malformed, truncated or product barcodes are rejected the same way.                                                  | Component / HIL    | High         | HIL bench       |
| TC-UNK-003    | FR-015, BR-ATT-002, FR-066             | A revoked or replaced code is rejected.                                                                              | Integration        | High         | QA              |
| TC-UNK-004    | FR-016, BR-ATT-003, FR-059             | An Inactive or Withdrawn student's scan creates no attendance.                                                       | Integration        | High         | QA              |
| TC-UNK-005    | FR-017, BR-ATT-004                     | A scan at a center where the student is not assigned is rejected by default.                                         | Integration        | High         | QA              |
| TC-MVS-001    | FR-022, BR-ATT-011                     | Under policy P2 a second visit the same day creates a second session.                                                | Integration        | High         | QA              |
| TC-MVS-002    | FR-022, BR-ATT-011                     | Under policy P1 a scan after the day's departure is rejected.                                                        | Integration        | Medium       | QA              |
| TC-DAY-001    | FR-054, BR-ATT-015, FR-056, FR-085     | At day close Open sessions become Incomplete with no invented departure.                                             | Integration        | Critical     | QA              |
| TC-DAY-002    | BR-ATT-030, FR-029                     | A new day's first scan never closes the previous day's open session.                                                 | Integration        | High         | QA              |
| TC-DAY-003    | FR-026, BR-ATT-014                     | A session open past the long-stay threshold shows Presence uncertain and is never auto-closed with an invented time. | Integration        | Medium       | QA              |
| TC-TIM-001    | BR-ATT-029, DATA-010, FR-108           | Instants are stored in UTC and displayed in Asia/Dhaka 12-hour format; exports use ISO 8601.                         | Unit               | High         | CI              |
| TC-TIM-002    | FR-028, BR-ATT-031, FR-029             | Device clock offset beyond tolerance is flagged and never silently rewritten.                                        | Integration        | High         | QA              |
| TC-COR-001    | FR-046, BR-ATT-022, FR-048, BR-ATT-024 | Staff add a missing departure with a reason; the original stays visible.                                             | E2E                | Critical     | QA              |
| TC-COR-002    | FR-045, BR-ATT-021                     | A manual arrival requires a reason and cannot be in the future or create a second Open session.                      | E2E                | High         | QA              |
| TC-COR-003    | FR-047, BR-ATT-023                     | An ignored repeat can be converted into a departure using its own capture time.                                      | E2E                | Medium       | QA              |
| TC-COR-004    | FR-049, BR-ATT-025                     | Void and replacement for a wrong-student (sibling's worksheet) case is atomic and reversible.                        | E2E                | High         | QA              |
| TC-COR-005    | FR-050, BR-ATT-026, SEC-006            | Correction authority follows the role and age matrix.                                                                | Security / E2E     | Critical     | QA              |
| TC-COR-006    | FR-051, BR-ATT-027, FR-090             | Corrections after the reporting-period lock need approval and appear on the changed-after-reporting report.          | E2E                | Medium       | QA              |
| TC-COR-007    | FR-048, BR-ATT-024, NFR-028            | A correction cannot be saved without a reason; departure before arrival is refused.                                  | Component          | High         | CI              |
| TC-COR-008    | FR-053                                 | Concurrent edits are detected by optimistic locking.                                                                 | Integration        | Medium       | QA              |
| TC-COR-009    | FR-052, UX-022                         | Routine corrections offer a 10-second undo; destructive ones ask for confirmation.                                   | UI                 | Low          | QA              |
| TC-AUD-001    | FR-102, DATA-009, SEC-028              | Logins, corrections, exports, imports and role changes write audit entries.                                          | Integration        | High         | QA              |
| TC-AUD-002    | DATA-012, SEC-015, FR-102              | The application database role cannot UPDATE or DELETE ledger or audit rows.                                          | Security           | Critical     | CI              |
| TC-AUD-003    | FR-103, SEC-029                        | The audit hash chain detects tampering.                                                                              | Security           | High         | QA              |

# 7. Child usability testing

At a BKL center during normal hours; age groups 4-5, 6-8, 9-12, 12+; no think-aloud for young children; at least two rounds (prototype before build freeze, release candidate); facilitator ideally a known instructor; written guardian permission in Bangla and English and the child's own assent; participant codes, never names *\[Source: Track 21, page 11-14, Section Child-facing QA\]*. Child UX acceptance: AC-23 and AC-24 *\[Source: Track 13, page 36-38, Section AC-23, AC-24\]*. Station acceptance checks: arrival/departure differ, no surname/ID/photo/time on screen, repeats never departures *\[Source: Track 3, page 36, Section Acceptance checks\]*. Plan and templates: DOC-041.

# 8. Staff usability testing

Two rounds with 3 instructors, 4-5 assistants, 1 company-run lead and 1-2 HQ users, including at least two low-computer-use participants; tasks T1-T10; exit: 90% success on T1-T9, T3 median under 45 s, no critical errors *\[Source: Track 14, page 33-34, Section Staff testing\]*. SUS in Bangla *\[Source: Track 21, page 14-16, Section Staff workflow testing\]*.

# 9. Scanner testing

Matrix HW-01 to HW-16: at least 50 real worksheets x 10 scans; angles 0/15/30/45; lighting incl. load-shedding low light and doorway sun; damaged codes; 30 consecutive children; repeats; keyboard layouts US/UK/Bangla; Caps/Num Lock; focus loss; USB disconnect; sleep; malformed input; multiple scanners; application restart *\[Source: Track 21, page 16-18, Section Hardware testing\]* *\[Source: Track 15, page 29-30, Section Bench test\]*. Protocol: DOC-043.

# 10. Hardware-in-the-loop testing

HIL bench: 2-3 scanners (at least one 2D area imager), the most common and the weakest PC, switched power strip and UPS, USB hub, throttleable router, worksheet set incl. damaged copies, 30 fps camera, lux meter *\[Source: Track 21, page 45-47, Section Environments\]*.

# 11. Integration testing

| **Test case** | **Requirements**         | **Objective**                                                                                                                     | **Type**    | **Priority** | **Environment** |
|---------------|--------------------------|-----------------------------------------------------------------------------------------------------------------------------------|-------------|--------------|-----------------|
| TC-INT-001    | FR-002, HW-002           | Integration: Scanner to scan screen (keystroke framing, terminator) (Track 21 INT-01).                                            | Integration | High         | CI              |
| TC-INT-002    | FR-004, API-003          | Integration: Scan screen to backend: unique event ID + device time; retry same ID (Track 21 INT-02).                              | Integration | Critical     | CI              |
| TC-INT-003    | DATA-011, FR-005         | Integration: Backend to database: one transaction; one open session constraint; DB down returns 'not recorded' (Track 21 INT-03). | Integration | Critical     | CI              |
| TC-INT-004    | FR-038, API-010          | Integration: Attendance to dashboard: latency; reconnect reloads present list (Track 21 INT-04).                                  | Integration | High         | CI              |
| TC-INT-005    | FR-102, DATA-009         | Integration: Correction to audit: same transaction; correction fails if audit fails (Track 21 INT-05).                            | Integration | Critical     | CI              |
| TC-INT-006    | FR-084, DATA-024         | Integration: Records to reports: corrected visit counted once (Track 21 INT-06).                                                  | Integration | High         | CI              |
| TC-INT-007    | FR-099, DATA-023         | Integration: Local store to central: offline queue sync (Track 21 INT-07).                                                        | Integration | High         | CI              |
| TC-INT-008    | API-001, API-005, FR-109 | Integration: Phase-one API contract: OpenAPI validation; unauthorised token; other center (Track 21 INT-08).                      | Integration | High         | CI              |

Idempotency is a release blocker; contract tests run in CI *\[Source: Track 21, page 18-20, Section INT-01 to INT-08\]* *\[Source: Track 18, page 4-5, Section Acceptance\]*.

# 12. End-to-end testing

| **Test case** | **Requirements** | **Objective**                                                                          | **Type** | **Priority** | **Environment** |
|---------------|------------------|----------------------------------------------------------------------------------------|----------|--------------|-----------------|
| TC-E2E-001    | BIZ-002, FR-037  | End-to-end scenario: Normal day: 40 arrivals over 2 h (Track 21 E2E-01).               | E2E      | High         | Staging         |
| TC-E2E-002    | NFR-074, BIZ-004 | End-to-end scenario: Rush hour: 15 arrivals in 5 min at one station (Track 21 E2E-02). | E2E      | High         | Staging         |
| TC-E2E-003    | FR-014, FR-019   | End-to-end scenario: Mixed outcomes (Track 21 E2E-03).                                 | E2E      | High         | Staging         |
| TC-E2E-004    | FR-054, BIZ-005  | End-to-end scenario: Missed check-out and next day (Track 21 E2E-04).                  | E2E      | High         | Staging         |
| TC-E2E-005    | FR-048, BIZ-006  | End-to-end scenario: Correction cycle (Track 21 E2E-05).                               | E2E      | High         | Staging         |
| TC-E2E-006    | FR-008, BIZ-008  | End-to-end scenario: Restart mid-day with 12 present (Track 21 E2E-06).                | E2E      | High         | Staging         |
| TC-E2E-007    | FR-096, BIZ-008  | End-to-end scenario: Offline day (Track 21 E2E-07).                                    | E2E      | High         | Staging         |
| TC-E2E-008    | FR-088, BIZ-009  | End-to-end scenario: Month end and summary export (Track 21 E2E-08).                   | E2E      | High         | Staging         |
| TC-E2E-009    | FR-057, FR-064   | End-to-end scenario: New student first day (Track 21 E2E-09).                          | E2E      | High         | Staging         |
| TC-E2E-010    | FR-075, BIZ-010  | End-to-end scenario: Staff turnover: deactivate and replace a user (Track 21 E2E-10).  | E2E      | High         | Staging         |

# 13. Performance testing

Hypothetical workloads H-1 to H-6 (60 visits/center/day; 20 arrivals in 10 min; 1-2 stations; 2-3 staff; 50 centers on one server; 3 years online); child experience measured with 30 fps video; dashboard target follows the NFR (5 s p95) *\[Source: Track 21, page 26-27, Section Performance\]* *\[Source: Track 20, page 35-45, Section PERF-006\]*. Plan: DOC-039.

# 14. Security testing

ASVS 5.0 L1 minimum, L2 for personal-data areas; WSTG 4.2; authorization matrix every build; cross-center ID tampering; unauthorized correction; audit protection; insecure exports and formula injection; session handling; synthetic data only *\[Source: Track 21, page 23-26, Section Security tests\]* *\[Source: Track 19, page 44-46, Section Security testing\]*. Plan: DOC-040.

# 15. Accessibility testing

Staff: axe-core in CI with zero A/AA violations, keyboard-only, focus visible, 24x24 targets, contrast, status not by colour, NVDA, Bangla lang attribute, 200% resize. Station: non-readers identify outcomes; colour-blind safe; reach; sound-off clarity *\[Source: Track 21, page 30-31, Section Accessibility\]*. Plan: DOC-042.

# 16. Failure/recovery testing

Invariant: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. FR-01 to FR-17 include power cut during write and within 1 s after confirmation (at least 20 times each), wrong clock, storage full, sync interruptions *\[Source: Track 21, page 21-23, Section Failure tests\]* *\[Source: Track 16, page 30, Section Risks\]* *\[Source: Track 15, page 21-23, Section Failure modes\]* *\[Source: Track 17, page 39-41, Section Scenarios\]*. Plan: DOC-044.

| **Test case** | **Requirements**         | **Objective**                                                                                      | **Type** | **Priority** | **Environment** |
|---------------|--------------------------|----------------------------------------------------------------------------------------------------|----------|--------------|-----------------|
| TC-RES-001    | NFR-024, NFR-026         | Failure and recovery: Computer restart (Track 21 FR-01).                                           | Recovery | Critical     | HIL bench       |
| TC-RES-002    | NFR-024, NFR-026         | Failure and recovery: Browser restart (Track 21 FR-02).                                            | Recovery | High         | HIL bench       |
| TC-RES-003    | FR-008                   | Failure and recovery: Application crash (Track 21 FR-03).                                          | Recovery | High         | HIL bench       |
| TC-RES-004    | HW-009, NFR-026          | Failure and recovery: Power cut before scan (Track 21 FR-04).                                      | Recovery | Critical     | HIL bench       |
| TC-RES-005    | TEST-006, NFR-013        | Failure and recovery: Power cut during write (test hook, \>= 20 times) (Track 21 FR-05).           | Recovery | Critical     | HIL bench       |
| TC-RES-006    | TEST-006, NFR-026        | Failure and recovery: Power cut within 1 s after confirmation (\>= 20 times) (Track 21 FR-06).     | Recovery | Critical     | HIL bench       |
| TC-RES-007    | FR-096, FR-100           | Failure and recovery: Internet loss (Track 21 FR-07).                                              | Recovery | Critical     | HIL bench       |
| TC-RES-008    | NFR-088                  | Failure and recovery: Slow internet (1 Mbps, 120 ms) (Track 21 FR-08).                             | Recovery | High         | HIL bench       |
| TC-RES-009    | FR-005                   | Failure and recovery: Database unavailable (Track 21 FR-09).                                       | Recovery | High         | HIL bench       |
| TC-RES-010    | FR-006                   | Failure and recovery: Server unavailable (Track 21 FR-10).                                         | Recovery | High         | HIL bench       |
| TC-RES-011    | FR-080                   | Failure and recovery: Scanner disconnected (Track 21 FR-11).                                       | Recovery | High         | HIL bench       |
| TC-RES-012    | FR-100, NFR-091, NFR-027 | Failure and recovery: Storage full on station (Track 21 FR-12).                                    | Recovery | High         | HIL bench       |
| TC-RES-013    | OPS-010, NFR-038         | Failure and recovery: Failed backup alert the same day (Track 21 FR-13).                           | Recovery | High         | HIL bench       |
| TC-RES-014    | NFR-033, NFR-034         | Failure and recovery: Restoration (Track 21 FR-14).                                                | Recovery | High         | HIL bench       |
| TC-RES-015    | FR-028                   | Failure and recovery: Wrong system clock (back a year, forward a day, dead CMOS) (Track 21 FR-15). | Recovery | High         | HIL bench       |
| TC-RES-016    | FR-099, NFR-014          | Failure and recovery: Sync retries interrupted 10 times (Track 21 FR-16).                          | Recovery | High         | HIL bench       |
| TC-RES-017    | FR-099                   | Failure and recovery: Power returns during sync (Track 21 FR-17).                                  | Recovery | High         | HIL bench       |

# 17. Backup restoration testing

BK-01 to BK-11; BK-03 full restore before the pilot and before production, then on the approved schedule; record date, operator, backup used, time and differences *\[Source: Track 21, page 28-30, Section Backup tests\]* *\[Source: Track 20, page 30-32, Section BAK\]*. Runbook: DOC-045.

# 18. UAT

Run by BKL people with role scripts (Instructor, Center manager, BKL administrator, IT personnel); Nimikh observes; approval record per role stored with G5 evidence *\[Source: Track 21, page 42-43, Section UAT\]*. Plan and scripts: DOC-038.

# 19. Pilot testing

Two centers (one Dhaka, one outside if BKL agrees), at least one full month including the month-end AB step, paper register in parallel, daily reconciliation for two weeks then weekly; non-negotiable: no confirmed scan lost and every correction fully audited *\[Source: Track 21, page 44-45, Section Pilot\]*. Plan: DOC-026.

# 20. Defect management

<img src="media/image2.png" style="width:5.51181in;height:2.04021in" />

*Figure 2. Defect lifecycle.*

Severity S1-S4 and priority P1-P4 are separate; any open S1 blocks every gate; open S2 blocks pilot and production unless BKL waives in writing *\[Source: Track 21, page 38-40, Section Defects\]*. Policy: DOC-047.

# 21. Exit criteria

| **Gate**              | **Exit criteria**                                                               | **Signers**                       |
|-----------------------|---------------------------------------------------------------------------------|-----------------------------------|
| G1 Internal QA        | Core and full suites pass; RTM coverage 100% of phase-one IDs; no open S1       | Nimikh QA lead + engineering lead |
| G2 Hardware validated | Bench test passed; supported-config list published                              | QA lead + BKL IT                  |
| G3 Child usability    | Two rounds; AC-23/24 met or redesigned; no privacy concern open                 | BKL program lead + Nimikh UX lead |
| G4 Security ready     | ASVS level met; no open critical/high; audit protection; backup encryption      | Security tester + BKL IT          |
| G5 Pilot ready        | Recovery tests, restore drill, UAT passed, staff trained, paper fallback agreed | BKL project sponsor               |
| G6 Production ready   | Pilot criteria met; S1 closed; S2 closed or waived; restore drill on production | BKL sponsor + Nimikh CEO          |

*\[Source: Track 21, page 40-42, Section Release gates G1-G6\]*

# 22. QA extension documents

| **Document** | **What it adds**                                              |
|--------------|---------------------------------------------------------------|
| BKL-DOC-034  | Software Quality Assurance (SQA) Plan                         |
| BKL-DOC-035  | Test Environment and Test Data Management Plan                |
| BKL-DOC-036  | Smoke and Sanity Test Checklist                               |
| BKL-DOC-037  | Regression Testing Plan                                       |
| BKL-DOC-038  | User Acceptance Testing (UAT) Plan and Scripts                |
| BKL-DOC-039  | Performance and Load Testing Plan                             |
| BKL-DOC-040  | Security Testing Plan                                         |
| BKL-DOC-041  | Child Usability Testing Plan and Findings Template            |
| BKL-DOC-042  | Accessibility Testing Plan                                    |
| BKL-DOC-043  | Scanner Hardware Bench-Test Protocol                          |
| BKL-DOC-044  | Offline, Network, Power-Loss and Restart Resilience Test Plan |
| BKL-DOC-045  | Backup Restoration and Disaster-Recovery Drill Runbook        |
| BKL-DOC-046  | Student Data Import, Migration and Reconciliation Plan        |
| BKL-DOC-047  | Defect Management and Severity Policy                         |
| BKL-DOC-048  | Release and Go-Live Readiness Checklist                       |
| BKL-DOC-049  | Test Execution, Test Summary and QA Sign-Off Templates        |

| **ID**   | **Title**                                  | **Requirement**                                                                                                                                                                                                                                                        | **Phase** | **Basis**            | **Related** | **Verification**     |
|----------|--------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------|----------------------|-------------|----------------------|
| TEST-001 | Requirement coverage                       | Every requirement has at least one test case in the RTM before gate G1. *\[Source: Track 21, page 31-33, Section RTM format\]*                                                                                                                                         | P1        | Research-recommended | \-          | RTM coverage report  |
| TEST-002 | Unconfirmed rules                          | Tests of rules BKL has not confirmed are marked 'Blocked - BKL decision pending'; expected results are never guessed. *\[Source: Track 21, page 6-8, Section Rule\]*                                                                                                   | P1        | Research-recommended | \-          | RTM review           |
| TEST-003 | Core regression every build                | Arrival, departure, duplicate, unknown, correction, audit, restart and permission suites run on every build. *\[Source: Track 21, page 38-40, Section Regression\]*                                                                                                    | P1        | Research-recommended | \-          | CI records           |
| TEST-004 | Full suite before gates                    | Full suite including hardware-in-the-loop and recovery before every gate; any change to scanning, rules, storage or sync repeats hardware and recovery tests. *\[Source: Track 21, page 38-40, Section Regression\]* *\[Source: Track 21, page 40-42, Section Gates\]* | P1        | Research-recommended | \-          | Gate evidence        |
| TEST-005 | Real worksheets                            | Hardware tests use at least 50 real worksheets across levels and print batches, scanned 10 times each. *\[Source: Track 21, page 16-18, Section HW-01\]*                                                                                                               | P1        | Research-recommended | \-          | Bench record         |
| TEST-006 | Power-cut repetitions                      | Power cut during write and within 1 s after confirmation, each at least 20 times. *\[Source: Track 21, page 21-23, Section FR-05, FR-06\]*                                                                                                                             | P1        | Research-recommended | \-          | Test record          |
| TEST-007 | Authorization matrix                       | Role x endpoint x own/other center matrix runs on every build with zero unexpected allows. *\[Source: Track 19, page 44-46, Section Security testing\]*                                                                                                                | P1        | Research-recommended | \-          | CI records           |
| TEST-008 | Child usability rounds                     | At least two rounds (prototype and release candidate) with written guardian permission and child assent. *\[Source: Track 21, page 11-14, Section Child-facing QA\]* *\[Source: Track 3, page 36, Section Acceptance checks\]*                                         | P1        | Research-recommended | \-          | Round reports        |
| TEST-009 | Staff usability rounds                     | Two rounds: prototype tasks T1-T10 and pilot week. *\[Source: Track 14, page 33-34, Section Staff usability testing\]*                                                                                                                                                 | P1        | Research-recommended | \-          | Round reports        |
| TEST-010 | Accessibility checks                       | axe-core in CI with zero A/AA violations plus manual keyboard and screen reader review. *\[Source: Track 21, page 30-31, Section Accessibility\]*                                                                                                                      | P1        | Research-recommended | \-          | CI and audit records |
| TEST-011 | Performance workloads                      | Hypothetical workloads H-1 to H-6 used until BKL provides volumes, then re-run. *\[Source: Track 21, page 26-27, Section Performance\]*                                                                                                                                | P1        | Research-recommended | \-          | Load test report     |
| TEST-012 | Restore drills before pilot and production | Full restore to a clean machine before pilot and before production. *\[Source: Track 21, page 28-30, Section BK-03\]*                                                                                                                                                  | P1        | Research-recommended | \-          | Drill record         |
| TEST-013 | Security verification                      | ASVS L1 and selected L2, SAST, DAST, dependency and secret scanning; independent penetration test before national rollout. *\[Source: Track 21, page 23-26, Section Security tests\]* *\[Source: Track 19, page 44-46, Section Security testing\]*                     | P1        | Research-recommended | \-          | Security report      |
| TEST-014 | UAT by BKL                                 | UAT executed by BKL users with signed approval per role, stored with gate G5 evidence. *\[Source: Track 21, page 42-43, Section UAT\]*                                                                                                                                 | P1        | Research-recommended | \-          | Signed UAT records   |
| TEST-015 | Pilot reconciliation                       | System versus paper register reconciled daily for two weeks, then weekly and at month-end. *\[Source: Track 21, page 44-45, Section Pilot\]* *\[Source: Track 23, page 10-11, Section Evaluation\]*                                                                    | P1        | Research-recommended | \-          | Reconciliation log   |
| TEST-016 | Synthetic test data                        | Only synthetic data outside pilot and production; participant codes, never children's names, in usability records. *\[Source: Track 21, page 11-14, Section Ethics\]* *\[Source: Track 21, page 23-26, Section Synthetic only\]*                                       | P1        | Research-recommended | \-          | Environment audit    |

# 23. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                          | **Priority** | **Owner** | **Due**                                |
|--------|-------------------------------------------------------------------------------------------------------|--------------|-----------|----------------------------------------|
| OQ-006 | What are the debounce, arrival guard, departure guard, minimum stay, maximum stay and day-close time? | High         | BKL       | Before build freeze; final after pilot |
| OQ-042 | What is the age range of students and which children need accommodations?                             | Medium       | BKL       | Phase 0                                |
| OQ-043 | Who signs each quality gate and rollout gate, and who are the UAT testers?                            | High         | BKL       | Before G1                              |
| OQ-044 | What pilot pass thresholds will BKL set after the first-week baseline?                                | High         | Joint     | Pilot week 1                           |

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                                                                                         | **Sections cited**                                                                                                                                                                                            |
|------------|----------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                                                                                      | 2 Phase one scope                                                                                                                                                                                             |
| Track 3    | Child-Centric UX, Accessibility and Safeguarding Research (Claude, 1 Dec 2026, 43 pp)              | 36                                                                                                                      | Acceptance checks                                                                                                                                                                                             |
| Track 7    | Requirement Gap and Assumption Analysis (Claude, 1 Dec 2026, 52 pp)                                | 30-33                                                                                                                   | Verification plan                                                                                                                                                                                             |
| Track 9    | Attendance Workflow and Business Rules Research (Claude, 1 Dec 2026, 81 pp)                        | 62-66                                                                                                                   | AC-01 to AC-33                                                                                                                                                                                                |
| Track 10   | Exception, Edge-Case and Failure-Mode Research (Claude, 1 Dec 2026, 60 pp)                         | 1                                                                                                                       | Executive summary                                                                                                                                                                                             |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 36-38                                                                                                                   | AC-23, AC-24                                                                                                                                                                                                  |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 33-34                                                                                                                   | Staff testing; Staff usability testing                                                                                                                                                                        |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 21-23, 29-30                                                                                                            | Bench test; Failure modes                                                                                                                                                                                     |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 30                                                                                                                      | Risks                                                                                                                                                                                                         |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 39-41                                                                                                                   | Scenarios                                                                                                                                                                                                     |
| Track 18   | API and Future IMS Integration Research (Claude, 1 Dec 2026, 45 pp)                                | 4-5                                                                                                                     | Acceptance                                                                                                                                                                                                    |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 44-46                                                                                                                   | Security testing                                                                                                                                                                                              |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 30-32, 35-45                                                                                                       | Executive summary; PERF-006; BAK                                                                                                                                                                              |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 5-6, 6-8, 8-10, 11-14, 14-16, 16-18, 18-20, 21-23, 23-26, 26-27, 28-30, 30-31, 31-33, 38-40, 40-42, 42-43, 44-45, 45-47 | Objectives O1-O8; Scope; Techniques; Rule; Test levels; Decision table; Child-facing QA; Staff workflow testing; Hardware testing; Environments; INT-01 to INT-08; Performance; Security tests; Accessibility |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 10-11                                                                                                                   | Evaluation                                                                                                                                                                                                    |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4                                                                                                                       | 6 Rules for the documents; 5 Open items                                                                                                                                                                       |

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
| Unknown Code                        | Identifier that cannot be matched to an eligible student record.                                                                                                   | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                                                              | Brief Part 7; Track 7 CF-01        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                                                                 | Track 9 p.24-26                    |
| Corrected / Needs review            | Session flags. Corrected = changed by a correction record; Needs review = requires staff attention.                                                                | Track 9 p.24-26                    |
| Ignored repeat                      | Scan within a guard window that creates no attendance event but is logged and visible to staff.                                                                    | Track 9 p.3-6                      |
| Debounce                            | Capture-side suppression of the same code at the same station within about 2 seconds (provisional).                                                                | Track 9 BR-ATT-016; Track 25 s.3   |
| Arrival guard / Departure guard     | Minimum time after an arrival before a scan can count as departure (provisional 5 min) and time after a departure in which a scan is a repeat (provisional 2 min). | Track 9 BR-ATT-007, BR-ATT-010     |
| Day close                           | Point (provisional: local midnight) when open sessions become Incomplete and enter the review queue.                                                               | Track 9 BR-ATT-015                 |
| Period lock                         | Manual lock of a reporting month after the AB Report step; later corrections need approval and are flagged.                                                        | Track 9 BR-ATT-027                 |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                                                        | Track 16 p.22-23; Track 20 p.15-17 |
| Idempotency-Key                     | Request header carrying a unique key per scan so a retried request never creates a second record.                                                                  | Track 18 p.19-21; Track 17 p.31-33 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).                                                 | Track 22 p.34 (NIST)               |
| HQ                                  | BKL head office.                                                                                                                                                   | Track 19 p.19                      |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                                                      | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                                                   | Track 16 p.17                      |
| RTM                                 | Requirements Traceability Matrix.                                                                                                                                  | Brief Part 7                       |
| ASVS                                | OWASP Application Security Verification Standard (version 5.0).                                                                                                    | Track 19 p.37-39; Track 20 p.35-45 |
