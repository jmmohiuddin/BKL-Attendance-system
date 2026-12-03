<!-- SOURCE: BKL-DOC-021_Test-Case-Catalogue-and-RTM.docx | Drive ID: 10ZjhG8vi9ph1b7Xtd-DaePDmzRu8aI7z | Link: https://drive.google.com/file/d/10ZjhG8vi9ph1b7Xtd-DaePDmzRu8aI7z/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Test Case Catalogue and Requirements Traceability Matrix**

BKL-DOC-021

*Catalogues test cases and traces every requirement to tests and acceptance criteria.*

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

| Document ID                        | BKL-DOC-021                                                                                                                                                                                                              |
|------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Test Case Catalogue and Requirements Traceability Matrix                                                                                                                                                                 |
| Version                            | 1.0                                                                                                                                                                                                                      |
| Status                             | Issued for BKL review                                                                                                                                                                                                    |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                                                                                              |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                                                                                                 |
| Project                            | BKL Student Attendance System                                                                                                                                                                                            |
| Date                               | 1 December 2026                                                                                                                                                                                                          |
| Document owner (role)              | Nimikh QA Architect                                                                                                                                                                                                      |
| Intended audience                  | Nimikh QA, BKL UAT testers                                                                                                                                                                                               |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                                                                                            |
| Approval status                    | Not yet approved by BKL                                                                                                                                                                                                  |
| Research tracks (required mapping) | Track 7, Track 8, Track 9, Track 10, Track 11, Track 12, Track 13, Track 14, Track 15, Track 16, Track 17, Track 18, Track 19, Track 20, Track 21, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-020, BKL-DOC-003, BKL-DOC-004, BKL-DOC-005, BKL-DOC-018, BKL-DOC-036, BKL-DOC-037, BKL-DOC-038, BKL-DOC-049                                                                                                      |
| File names                         | BKL-DOC-021_Test-Case-Catalogue-and-RTM.docx and BKL-DOC-021_Test-Case-Catalogue-and-RTM.pdf                                                                                                                             |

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

**2. How the catalogue is organised**

**3. Test data sets**

**4. Test case catalogue**

**5. Detailed scenario specifications**

**6. Requirements traceability matrix**

**7. Coverage summary**

**8. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Catalogues test cases and traces every requirement to tests and acceptance criteria. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** The full test case catalogue (355 test cases) and the requirements traceability matrix covering every requirement ID in the set. Every test is 'Not run' with no defect reference until execution; results are recorded in the XLSX version of this document and in BKL-REG-002.

**Audience.** Nimikh QA, BKL UAT testers. **Owner role.** Nimikh QA Architect.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. How the catalogue is organised

Hand-written scenario tests come from Track 21's levels and matrices and include realistic scenarios: children scanning real worksheets (TC-HW, TC-CHU), staff correcting attendance (TC-COR, TC-UAT), hardware failures and computer restarts (TC-HW, TC-RES) and data preservation (TC-RES, TC-BK) *\[Source: Track 21, page 33-38, Section Sample test cases\]*. Generated verification cases (TC-FR, TC-NFR, TC-UX, TC-DATA, TC-SEC, TC-OPS, TC-TEST, TC-BR) verify requirements that have no scenario test, using the requirement's own validation method.

| **Family**                     | **Count** | **Focus**                               | **Main sources**                                                                                                                                              |
|--------------------------------|-----------|-----------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------|
| TC-ARR/DEP/DUP/UNK/MVS/DAY/TIM | 23        | Attendance rules                        | *\[Source: Track 9, page 62-66, Section AC\]* *\[Source: Track 10, page 29-33, Section Scenario catalogue\]*                                                  |
| TC-COR/AUD                     | 12        | Corrections and audit                   | *\[Source: Track 9, page 28-30, Section Corrections\]* *\[Source: Track 17, page 25, Section Ledger\]*                                                        |
| TC-CHD/CHU                     | 27        | Child station and child usability       | *\[Source: Track 13, page 36-38, Section AC\]* *\[Source: Track 21, page 11-14, Section CH-01 to CH-15\]*                                                     |
| TC-STF/STU/CRD/IMP/RPT/LOC     | 22        | Staff functions                         | *\[Source: Track 14, page 28-29, Section Flows\]* *\[Source: Track 12, page 33-35, Section RR\]* *\[Source: Track 8, page 15-16, Section Import\]*            |
| TC-HW                          | 24        | Scanner and hardware                    | *\[Source: Track 21, page 16-18, Section HW-01 to HW-16\]* *\[Source: Track 15, page 29-30, Section Pilot plan\]*                                             |
| TC-INT/E2E/API/OFF             | 26        | Integration and end-to-end              | *\[Source: Track 21, page 18-21, Section INT, E2E\]* *\[Source: Track 18, page 4-5, Section Acceptance\]* *\[Source: Track 16, page 22-23, Section Offline\]* |
| TC-RES/BK                      | 28        | Recovery and backup                     | *\[Source: Track 21, page 21-23, Section FR-01 to FR-17\]* *\[Source: Track 20, page 15-17, Section Durability\]*                                             |
| TC-SEC/PERF/ACC                | 57        | Security, performance, accessibility    | *\[Source: Track 19, page 44-46, Section Testing\]* *\[Source: Track 21, page 26-31, Section Perf, a11y\]*                                                    |
| TC-UAT/PIL                     | 7         | Acceptance and pilot                    | *\[Source: Track 21, page 42-45, Section UAT, Pilot\]*                                                                                                        |
| Generated verification         | 148       | One per otherwise uncovered requirement | *\[Source: Track 20, page 35-45, Section Validation methods\]* *\[Source: Track 11, page 1-2, Section Feature IDs\]*                                          |

Requirements trace back to the brief and to Track 7's requirement list (BR-01 to BR-08, FR-01 to FR-17, NFR-01 to NFR-03) and forward to tests *\[Source: Track 7, page 5-9, Section Requirement list\]*.

# 3. Test data sets

All test data before the pilot is synthetic; no real child data is used outside the pilot *\[Source: Track 21, page 23-26, Section Test data synthetic only\]*. The data sets below are test-design choices made for this catalogue (owner: Nimikh QA); they are not BKL data and contain no real names. Real BKL worksheet samples are used only where DEP-001 provides them *\[Source: Track 21, page 45-47, Section Environments\]*.

| **Data set**   | **Contents**                                                                                                                                                           | **Used by**                                         |
|----------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------|
| S-1001         | Synthetic student S-1001 (display name 'Rina'), Active, home center C-01, credential code TEST-QR-1001; further synthetic students S-1002 onward as a test needs them. | Attendance rule, correction and child-station tests |
| D-1            | Two synthetic centers (C-01, C-02), synthetic students with test codes, one enrolled station per center and one account per role.                                      | TC-INT                                              |
| D-2            | D-1 plus a scripted day of scans per center (arrivals, departures, repeats, unknown codes) and a station on the hardware-in-the-loop bench.                            | TC-E2E                                              |
| D-3            | Staging copy of the production schema loaded with D-2, including attendance ledger entries and the audit hash chain.                                                   | TC-BK                                               |
| D-4            | Accounts for every role at two centers, revoked and unknown codes, and export samples containing spreadsheet-formula strings (=, +, -, @) for injection tests.         | TC-SEC                                              |
| Synthetic data | Any other synthetic records the individual test describes in its preconditions.                                                                                        | Generated verification cases                        |

# 4. Test case catalogue

<table>
<colgroup>
<col style="width: 8%" />
<col style="width: 6%" />
<col style="width: 12%" />
<col style="width: 9%" />
<col style="width: 6%" />
<col style="width: 13%" />
<col style="width: 13%" />
<col style="width: 5%" />
<col style="width: 4%" />
<col style="width: 5%" />
<col style="width: 6%" />
<col style="width: 3%" />
<col style="width: 3%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Requirement ID</strong></th>
<th><strong>Test case ID</strong></th>
<th><strong>Test objective</strong></th>
<th><strong>Preconditions</strong></th>
<th><strong>Test data</strong></th>
<th><strong>Steps</strong></th>
<th><strong>Expected result</strong></th>
<th><strong>Type</strong></th>
<th><strong>Priority</strong></th>
<th><strong>Environment</strong></th>
<th><strong>Evidence</strong></th>
<th><strong>Result</strong></th>
<th><strong>Defect</strong></th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td>FR-018, BR-ATT-005, FR-001, BIZ-001</td>
<td>TC-ARR-001</td>
<td>A first valid scan creates exactly one arrival and an Open session.</td>
<td>Station enrolled at C-01 and Ready; S-1001 has no session today.</td>
<td>Data set S-1001</td>
<td><p>1. Child presents TEST-QR-1001 at 4:05 PM.</p>
<p>2. Observe station.</p>
<p>3. Query sessions for S-1001.</p></td>
<td>Station shows the 'You're in' family with short display name for about 3 s; one Open session with arrival 4:05 PM (within 2 s of noted time); one scan event outcome 'Arrival accepted'.</td>
<td>Integration / E2E</td>
<td>Critical</td>
<td>QA</td>
<td>Screen video at 30 fps; database query export of raw_scan_event and attendance_session rows</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-037, BR-ATT-006, FR-036</td>
<td>TC-ARR-002</td>
<td>An arrival appears in the staff present list.</td>
<td>TC-ARR-001 completed; staff dashboard open.</td>
<td>Data set S-1001</td>
<td>1. Watch the 'In the center now' table after the scan.</td>
<td>S-1001 listed with arrival time and live elapsed time within 5 s p95 (NFR-006).</td>
<td>E2E</td>
<td>Critical</td>
<td>QA</td>
<td>Screen recording with clock overlay</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-020, BR-ATT-008, BR-ATT-012</td>
<td>TC-DEP-001</td>
<td>A scan after the arrival guard closes the session and calculates the stay.</td>
<td>S-1001 Open since 4:05:00 PM.</td>
<td>Data set S-1001</td>
<td><p>1. Scan TEST-QR-1001 at 4:52:00 PM.</p>
<p>2. Check station and staff screen.</p></td>
<td>Departure recorded; session Closed; staff screen shows stay 47 min; child screen shows the 'Goodbye' family only, with no duration or time (uses provisional parameter; re-baseline when BKL confirms, TEST-002).</td>
<td>Integration / E2E</td>
<td>Critical</td>
<td>QA</td>
<td>Screen video at 30 fps; database query export of raw_scan_event and attendance_session rows</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-020, BR-ATT-009, FR-067</td>
<td>TC-DEP-002</td>
<td>Arrival and departure pair by student even when two different codes of the same student are used.</td>
<td>S-1001 holds two Active codes (Math and English).</td>
<td>Data set S-1001; second code TEST-QR-1001E</td>
<td><p>1. Arrive with the Math code.</p>
<p>2. After the guard, depart with the English code.</p></td>
<td>One session Closed; departure paired with the arrival (AC-10).</td>
<td>Integration</td>
<td>High</td>
<td>QA</td>
<td>Screen video at 30 fps; database query export of raw_scan_event and attendance_session rows</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>BR-ATT-012, FR-108, FR-020</td>
<td>TC-DEP-003</td>
<td>Durations display in whole minutes rounded down and totals sum raw seconds.</td>
<td>Session 4:05:10 PM to 5:12:59 PM.</td>
<td>Data set S-1001</td>
<td><p>1. Open session detail.</p>
<p>2. Open monthly summary with two sessions of 59 min 59 s each.</p></td>
<td>Detail shows 1 h 07 min; monthly total is computed from raw seconds (1 h 59 min), not from rounded minutes (AC-14).</td>
<td>Unit / Integration</td>
<td>High</td>
<td>CI</td>
<td>Unit test log; screenshot</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-019, BR-ATT-007, NFR-012</td>
<td>TC-DUP-001</td>
<td>A repeat scan within the arrival guard is an ignored repeat, not a departure.</td>
<td>S-1001 arrived 4:05:00 PM; arrival guard 5 min.</td>
<td>Data set S-1001</td>
<td>1. Scan again at 4:05:40 PM.</td>
<td>No departure; outcome 'Ignored repeat' logged and visible to staff; child sees 'Already done' family (uses provisional parameter; re-baseline when BKL confirms, TEST-002) (AC-03).</td>
<td>Integration</td>
<td>Critical</td>
<td>QA</td>
<td>Screen video at 30 fps; database query export of raw_scan_event and attendance_session rows</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-021, BR-ATT-010</td>
<td>TC-DUP-002</td>
<td>A scan within the departure guard after a departure is an ignored repeat.</td>
<td>S-1001 departed 4:52:00 PM; departure guard 2 min.</td>
<td>Data set S-1001</td>
<td>1. Scan again at 4:53:00 PM.</td>
<td>No new arrival; 'Ignored repeat' logged; staff may void the departure if it was accidental (uses provisional parameter; re-baseline when BKL confirms, TEST-002).</td>
<td>Integration</td>
<td>Critical</td>
<td>QA</td>
<td>Screen video at 30 fps; database query export of raw_scan_event and attendance_session rows</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-023, BR-ATT-016</td>
<td>TC-DUP-003</td>
<td>Capture-side debounce suppresses a double read within about 2 s.</td>
<td>Station Ready.</td>
<td>Data set S-1001</td>
<td>1. Inject the same value twice at 4:05:00.0 and 4:05:00.8 at the same station.</td>
<td>One scan processed; second recorded as 'Suppressed: debounce' in station log (uses provisional parameter; re-baseline when BKL confirms, TEST-002) (AC-17).</td>
<td>Component</td>
<td>Critical</td>
<td>CI</td>
<td>Station log export</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-024, BR-ATT-017, API-004, NFR-014</td>
<td>TC-DUP-004</td>
<td>A retried submission with the same event ID creates no second record.</td>
<td>Network proxy able to drop the first response.</td>
<td>Data set S-1001</td>
<td><p>1. Submit scan with event ID E1.</p>
<p>2. Drop the response.</p>
<p>3. Station retries with E1 and the same Idempotency-Key.</p></td>
<td>Server returns the original outcome; exactly one scan event and one attendance event exist (AC-18).</td>
<td>Integration</td>
<td>Critical</td>
<td>CI</td>
<td>API trace; DB row counts</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-025, DATA-011, FR-007</td>
<td>TC-DUP-005</td>
<td>Two stations scanning the same student within one second produce one arrival.</td>
<td>Two stations enrolled at C-01.</td>
<td>Data set S-1001</td>
<td>1. Fire the same code from station A and B within 1 s.</td>
<td>Exactly one Open session; the other scan resolves as 'Ignored repeat' or 'already recorded'; partial unique index never violated.</td>
<td>Integration / HIL</td>
<td>Critical</td>
<td>HIL bench</td>
<td>DB constraint log; API trace</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>API-004, FR-024</td>
<td>TC-DUP-006</td>
<td>A reused Idempotency-Key with a different payload is refused.</td>
<td>API test client.</td>
<td>Key K1 used for TEST-QR-1001</td>
<td>1. POST /api/v1/scans with K1 and a different code value.</td>
<td>422 problem response 'idempotency-key-mismatch'; no record created.</td>
<td>Integration (API)</td>
<td>High</td>
<td>CI</td>
<td>Contract test report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-014, BR-ATT-001, NFR-011, UX-003</td>
<td>TC-UNK-001</td>
<td>An unknown code creates no attendance and shows a calm Ask-your-teacher message.</td>
<td>Station Ready.</td>
<td>Code X123 not linked to any student</td>
<td>1. Scan X123.</td>
<td>No session; scan event 'Rejected: unknown code' logged with masked value; child sees amber 'Ask your teacher' family (never red); staff attention item appears (AC-05).</td>
<td>Integration / E2E</td>
<td>Critical</td>
<td>QA</td>
<td>Screen video at 30 fps; database query export of raw_scan_event and attendance_session rows</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-003, FR-014, SEC-004</td>
<td>TC-UNK-002</td>
<td>Malformed, truncated or product barcodes are rejected the same way.</td>
<td>Validation pattern configured.</td>
<td>Product EAN barcode; truncated code; code with control characters</td>
<td>1. Scan each sample.</td>
<td>Each rejected as invalid identifier (child sees the same look as unknown); no attendance; partial frames discarded and logged 'partial'.</td>
<td>Component / HIL</td>
<td>High</td>
<td>HIL bench</td>
<td>Station log; screenshots</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-015, BR-ATT-002, FR-066</td>
<td>TC-UNK-003</td>
<td>A revoked or replaced code is rejected.</td>
<td>S-1001 old code revoked as Lost; new code issued.</td>
<td>Data set S-1001</td>
<td><p>1. Scan the old code.</p>
<p>2. Scan the new code.</p></td>
<td>Old code: no attendance, staff sees 'code no longer valid'; new code: arrival accepted.</td>
<td>Integration</td>
<td>High</td>
<td>QA</td>
<td>Screen video at 30 fps; database query export of raw_scan_event and attendance_session rows</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-016, BR-ATT-003, FR-059</td>
<td>TC-UNK-004</td>
<td>An Inactive or Withdrawn student's scan creates no attendance.</td>
<td>S-1002 status Inactive.</td>
<td>S-1002 code TEST-QR-1002</td>
<td>1. Scan TEST-QR-1002.</td>
<td>No attendance; child sees Ask-your-teacher; staff sees the real reason; manual entry possible only if BKL policy allows (Blocked until BKL decision on override, OQ-019).</td>
<td>Integration</td>
<td>High</td>
<td>QA</td>
<td>Screen video at 30 fps; database query export of raw_scan_event and attendance_session rows</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-017, BR-ATT-004</td>
<td>TC-UNK-005</td>
<td>A scan at a center where the student is not assigned is rejected by default.</td>
<td>S-1001 assigned to C-01; station at C-02.</td>
<td>Data set S-1001</td>
<td>1. Scan TEST-QR-1001 at C-02.</td>
<td>No attendance; staff at C-02 sees 'registered at another center' without the other center's student details; guest-session rule Blocked until BKL decision.</td>
<td>Integration</td>
<td>High</td>
<td>QA</td>
<td>Screen video at 30 fps; database query export of raw_scan_event and attendance_session rows</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-022, BR-ATT-011</td>
<td>TC-MVS-001</td>
<td>Under policy P2 a second visit the same day creates a second session.</td>
<td>Center policy P2; S-1001 closed a session at 5:00 PM.</td>
<td>Data set S-1001</td>
<td>1. Scan at 6:10 PM.</td>
<td>New Open session; monthly summary counts the day once (AC-12) (uses provisional parameter; re-baseline when BKL confirms, TEST-002).</td>
<td>Integration</td>
<td>High</td>
<td>QA</td>
<td>Screen video at 30 fps; database query export of raw_scan_event and attendance_session rows</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-022, BR-ATT-011</td>
<td>TC-MVS-002</td>
<td>Under policy P1 a scan after the day's departure is rejected.</td>
<td>Center policy switched to P1 in QA.</td>
<td>Data set S-1001</td>
<td><p>1. Close a session.</p>
<p>2. Scan again after the departure guard.</p></td>
<td>Rejected 'Already checked out today'; no session. Policy choice Blocked until BKL decision (OQ-006).</td>
<td>Integration</td>
<td>Medium</td>
<td>QA</td>
<td>Screen video at 30 fps; database query export of raw_scan_event and attendance_session rows</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-054, BR-ATT-015, FR-056, FR-085</td>
<td>TC-DAY-001</td>
<td>At day close Open sessions become Incomplete with no invented departure.</td>
<td>S-1001 Open at 11:59 PM; day close at local midnight.</td>
<td>Data set S-1001</td>
<td><p>1. Advance the injectable clock past midnight Asia/Dhaka.</p>
<p>2. Open Unresolved Visits.</p></td>
<td>Session Incomplete + Needs review, no departure time, no duration, excluded from totals; listed oldest first (AC-16) (uses provisional parameter; re-baseline when BKL confirms, TEST-002).</td>
<td>Integration</td>
<td>Critical</td>
<td>QA</td>
<td>DB export; report screenshot</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>BR-ATT-030, FR-029</td>
<td>TC-DAY-002</td>
<td>A new day's first scan never closes the previous day's open session.</td>
<td>S-1001 Incomplete from yesterday.</td>
<td>Data set S-1001</td>
<td>1. Scan today at 4:00 PM.</td>
<td>New arrival today; yesterday's session stays Incomplete for staff review.</td>
<td>Integration</td>
<td>High</td>
<td>QA</td>
<td>DB export</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-026, BR-ATT-014</td>
<td>TC-DAY-003</td>
<td>A session open past the long-stay threshold shows Presence uncertain and is never auto-closed with an invented time.</td>
<td>Long-stay threshold 3 h (example).</td>
<td>Data set S-1001</td>
<td><p>1. Arrive 2:00 PM.</p>
<p>2. Advance clock to 5:05 PM.</p></td>
<td>Staff list marks 'Presence uncertain'; no automatic departure (AC-21) (uses provisional parameter; re-baseline when BKL confirms, TEST-002).</td>
<td>Integration</td>
<td>Medium</td>
<td>QA</td>
<td>Screenshot</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>BR-ATT-029, DATA-010, FR-108</td>
<td>TC-TIM-001</td>
<td>Instants are stored in UTC and displayed in Asia/Dhaka 12-hour format; exports use ISO 8601.</td>
<td>-</td>
<td>Data set S-1001</td>
<td><p>1. Record arrival 4:05 PM local.</p>
<p>2. Inspect DB value and export.</p></td>
<td>DB 10:05:00Z; screen '4:05 PM, 1 Dec 2026'; export 2026-12-01T16:05:00+06:00.</td>
<td>Unit</td>
<td>High</td>
<td>CI</td>
<td>Unit test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-028, BR-ATT-031, FR-029</td>
<td>TC-TIM-002</td>
<td>Device clock offset beyond tolerance is flagged and never silently rewritten.</td>
<td>Station clock set 5 min fast.</td>
<td>Data set S-1001</td>
<td><p>1. Scan.</p>
<p>2. Inspect event.</p></td>
<td>Both device and server time stored; event flagged clock discrepancy (&gt;60 s); session Needs review (AC-31) (uses provisional parameter; re-baseline when BKL confirms, TEST-002).</td>
<td>Integration</td>
<td>High</td>
<td>QA</td>
<td>DB export</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-046, BR-ATT-022, FR-048, BR-ATT-024</td>
<td>TC-COR-001</td>
<td>Staff add a missing departure with a reason; the original stays visible.</td>
<td>S-1001 Incomplete; user Center Lead.</td>
<td>Data set S-1001</td>
<td><p>1. Open Unresolved Visits.</p>
<p>2. Add departure 5:15 PM, reason 'Missed scan'.</p></td>
<td>New correction record linked to the session; session Closed (Corrected); original Incomplete state visible in history; audit entry written in the same transaction (AC-24).</td>
<td>E2E</td>
<td>Critical</td>
<td>QA</td>
<td>Screenshots; audit export</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-045, BR-ATT-021</td>
<td>TC-COR-002</td>
<td>A manual arrival requires a reason and cannot be in the future or create a second Open session.</td>
<td>S-1003 not present.</td>
<td>S-1003</td>
<td><p>1. Add arrival 4:20 PM reason 'Scanner not used'.</p>
<p>2. Try to add arrival in the future.</p>
<p>3. Try a second arrival while Open.</p></td>
<td>Step 1 saved and flagged manual; steps 2-3 refused with plain-language errors (AC-23).</td>
<td>E2E</td>
<td>High</td>
<td>QA</td>
<td>Screenshots</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-047, BR-ATT-023</td>
<td>TC-COR-003</td>
<td>An ignored repeat can be converted into a departure using its own capture time.</td>
<td>Ignored repeat at 4:28 PM after arrival 4:05 PM.</td>
<td>Data set S-1001</td>
<td>1. Convert the repeat.</td>
<td>Departure 4:28 PM; correction record references the repeat (AC-25).</td>
<td>E2E</td>
<td>Medium</td>
<td>QA</td>
<td>Screenshot; DB export</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-049, BR-ATT-025</td>
<td>TC-COR-004</td>
<td>Void and replacement for a wrong-student (sibling's worksheet) case is atomic and reversible.</td>
<td>Arrival recorded for S-1001 but S-1004 was present.</td>
<td>S-1001, S-1004</td>
<td><p>1. Move the arrival to S-1004.</p>
<p>2. Reverse the move.</p></td>
<td>Original voided with link; replacement for S-1004 created in one transaction; reversal restores prior state; approval required per matrix (AC-27).</td>
<td>E2E</td>
<td>High</td>
<td>QA</td>
<td>DB export; audit export</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-050, BR-ATT-026, SEC-006</td>
<td>TC-COR-005</td>
<td>Correction authority follows the role and age matrix.</td>
<td>Users: Center Staff, Center Lead, HQ Admin.</td>
<td>Data set S-1001</td>
<td><p>1. Center Staff edits a closed-day record.</p>
<p>2. Center Lead edits the previous month.</p>
<p>3. Center Lead requests an older change.</p></td>
<td>1 refused (propose only); 2 allowed with reason; 3 goes to HQ Admin approval by a different person. Matrix values Blocked until BKL confirms (OQ-011).</td>
<td>Security / E2E</td>
<td>Critical</td>
<td>QA</td>
<td>Authorization test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-051, BR-ATT-027, FR-090</td>
<td>TC-COR-006</td>
<td>Corrections after the reporting-period lock need approval and appear on the changed-after-reporting report.</td>
<td>November locked.</td>
<td>Data set S-1001</td>
<td>1. Correct a November session.</td>
<td>Approval required; report lists the change 'changed after reporting' (AC-29).</td>
<td>E2E</td>
<td>Medium</td>
<td>QA</td>
<td>Report export</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-048, BR-ATT-024, NFR-028</td>
<td>TC-COR-007</td>
<td>A correction cannot be saved without a reason; departure before arrival is refused.</td>
<td>-</td>
<td>Data set S-1001</td>
<td><p>1. Save without reason.</p>
<p>2. Enter departure 3:00 PM for arrival 4:05 PM.</p></td>
<td>Both refused with clear messages.</td>
<td>Component</td>
<td>High</td>
<td>CI</td>
<td>Test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-053</td>
<td>TC-COR-008</td>
<td>Concurrent edits are detected by optimistic locking.</td>
<td>Two staff open the same session.</td>
<td>Data set S-1001</td>
<td>1. Both submit different corrections.</td>
<td>Second submit receives a conflict notice and reloads; no silent overwrite.</td>
<td>Integration</td>
<td>Medium</td>
<td>QA</td>
<td>Screenshots</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-052, UX-022</td>
<td>TC-COR-009</td>
<td>Routine corrections offer a 10-second undo; destructive ones ask for confirmation.</td>
<td>-</td>
<td>Data set S-1001</td>
<td><p>1. Add a missing departure, press Undo within 10 s.</p>
<p>2. Void a session.</p></td>
<td>Undo reverses cleanly with audit; void asks for confirmation.</td>
<td>UI</td>
<td>Low</td>
<td>QA</td>
<td>Screen recording</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-102, DATA-009, SEC-028</td>
<td>TC-AUD-001</td>
<td>Logins, corrections, exports, imports and role changes write audit entries.</td>
<td>-</td>
<td>-</td>
<td><p>1. Perform each action.</p>
<p>2. Open the audit viewer.</p></td>
<td>Each action has actor, time, object, before/after summary and reason where required.</td>
<td>Integration</td>
<td>High</td>
<td>QA</td>
<td>Audit export</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>DATA-012, SEC-015, FR-102</td>
<td>TC-AUD-002</td>
<td>The application database role cannot UPDATE or DELETE ledger or audit rows.</td>
<td>Connect as the application role.</td>
<td>-</td>
<td>1. Attempt UPDATE and DELETE on raw_scan_event, attendance_event, correction and audit_event tables.</td>
<td>All attempts fail with permission or trigger errors.</td>
<td>Security</td>
<td>Critical</td>
<td>CI</td>
<td>SQL session log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-103, SEC-029</td>
<td>TC-AUD-003</td>
<td>The audit hash chain detects tampering.</td>
<td>Isolated copy of the database.</td>
<td>-</td>
<td><p>1. Alter one audit row with a superuser in the copy.</p>
<p>2. Run chain verification.</p></td>
<td>Verification reports the broken link and the daily off-system digest disagrees.</td>
<td>Security</td>
<td>High</td>
<td>QA</td>
<td>Verification report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-031, UX-001, UX-002, NFR-070</td>
<td>TC-CHD-001</td>
<td>Every technical state maps to one of four child families and arrival differs from departure in icon, colour, words and sound.</td>
<td>Station in QA with fault injection.</td>
<td>Test codes for each outcome</td>
<td><p>1. Drive S0-S12.</p>
<p>2. Record screen and sound.</p></td>
<td>Four families only; arrival and departure distinguishable without reading.</td>
<td>Component / Usability review</td>
<td>Critical</td>
<td>QA</td>
<td>Video with sound</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-032, UX-005, SEC-003, NFR-056</td>
<td>TC-CHD-002</td>
<td>The station never shows ID, code value, time, duration, history, lists or other children.</td>
<td>-</td>
<td>All outcomes</td>
<td>1. Capture screenshots of every state.</td>
<td>Only the approved short display name, only in arrival/departure states (AC-17 to AC-19).</td>
<td>Review</td>
<td>Critical</td>
<td>QA</td>
<td>Screenshot set</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-033, HW-002</td>
<td>TC-CHD-003</td>
<td>The scanner's own good-read beep or light is not used as success.</td>
<td>Scanner configured per DOC-016.</td>
<td>-</td>
<td>1. Scan a code with the server stopped.</td>
<td>Scanner beep disabled or neutral; no success state shown (AC-10).</td>
<td>HIL</td>
<td>Critical</td>
<td>HIL bench</td>
<td>Video with sound</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-005, FR-035, BR-ATT-018, NFR-013</td>
<td>TC-CHD-004</td>
<td>No success is shown unless the event is durably saved.</td>
<td>Fault injection for storage and network.</td>
<td>Data set S-1001</td>
<td><p>1. Make both server and local store fail.</p>
<p>2. Scan.</p></td>
<td>Within 5 s the station shows 'Not saved - ask your teacher'; record stays as before (AC-19).</td>
<td>Component / Recovery</td>
<td>Critical</td>
<td>QA</td>
<td>Screen video at 30 fps; database query export of raw_scan_event and attendance_session rows</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>UX-004, FR-006</td>
<td>TC-CHD-005</td>
<td>Processing indicator appears only after 1 s; server wait 3 s then local queue.</td>
<td>Network delay injection 4 s.</td>
<td>Data set S-1001</td>
<td>1. Scan with delayed server.</td>
<td>Processing dots after 1 s; at 3 s the event is committed to the durable queue and success shown; at 5 s with no store, S9.</td>
<td>Component</td>
<td>High</td>
<td>QA</td>
<td>Video</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-011, UX-001</td>
<td>TC-CHD-006</td>
<td>Two Ask-teacher outcomes for the same code within 60 s raise Assistance required.</td>
<td>-</td>
<td>Unknown code X123</td>
<td>1. Scan X123 twice within 60 s.</td>
<td>S10 shown until staff dismiss or 30 s; staff alert raised (AC-15).</td>
<td>Component</td>
<td>Medium</td>
<td>QA</td>
<td>Video</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>UX-006, UX-007, NFR-084, NFR-071</td>
<td>TC-CHD-007</td>
<td>Sounds are short and adjustable to zero; no flashing above 3 per second.</td>
<td>-</td>
<td>-</td>
<td><p>1. Measure sound length.</p>
<p>2. Set volume to zero and repeat all states.</p>
<p>3. Analyse video frames.</p></td>
<td>No sound longer than 1 s; states understandable with sound off; no flashing &gt;3/s (AC-20, AC-21).</td>
<td>Accessibility</td>
<td>High</td>
<td>QA</td>
<td>Audio capture; frame analysis</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-107, UX-009, UX-027</td>
<td>TC-CHD-008</td>
<td>Every station message shows Bangla first and English together and renders conjuncts correctly.</td>
<td>-</td>
<td>String catalogue DOC-052</td>
<td>1. Display each message.</td>
<td>Both languages on one screen; Bangla rendering reviewed by a native reviewer.</td>
<td>Localization</td>
<td>High</td>
<td>QA</td>
<td>Screenshot set; reviewer sign-off</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>UX-008, HW-007</td>
<td>TC-CHD-009</td>
<td>Read zone at 510-915 mm reachable by the youngest children and seated users.</td>
<td>Stand mounted at proposed height.</td>
<td>-</td>
<td><p>1. Measure the scan window height.</p>
<p>2. Observe practice scans by ages 4-6 and 11+ in usability round 1.</p></td>
<td>Height within range unless testing selects another; no climbing needed (AC-22).</td>
<td>HIL / Usability</td>
<td>High</td>
<td>Pilot</td>
<td>Photos; measurement</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-012, SEC-001, SEC-002</td>
<td>TC-CHD-010</td>
<td>The station holds no staff session and cannot reach staff screens.</td>
<td>Kiosk account.</td>
<td>-</td>
<td><p>1. Try keyboard shortcuts, address bar and back navigation.</p>
<p>2. Call staff API with the station credential.</p></td>
<td>No escape from kiosk; API calls other than scan/status/roster refused (403).</td>
<td>Security</td>
<td>Critical</td>
<td>QA</td>
<td>Test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-008, BR-ATT-019, NFR-024</td>
<td>TC-CHD-011</td>
<td>After a restart the station shows Starting, rebuilds state and keeps queued scans.</td>
<td>14 students present; 3 queued scans.</td>
<td>15 synthetic students</td>
<td><p>1. Hard power-off the station PC.</p>
<p>2. Power on.</p></td>
<td>Kiosk auto-starts; 'Starting, please wait' until storage healthy; queued scans resend with original IDs; 14 present remain (AC-20).</td>
<td>Recovery</td>
<td>Critical</td>
<td>HIL bench</td>
<td>Screen video at 30 fps; database query export of raw_scan_event and attendance_session rows</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-034, UX-030</td>
<td>TC-CHD-012</td>
<td>Per-center confirmation setting switches between short display name, personal symbol and generic tick.</td>
<td>-</td>
<td>Data set S-1001</td>
<td>1. Set each option and scan.</td>
<td>Each option renders; default follows BKL decision (OQ-021).</td>
<td>Component</td>
<td>Low</td>
<td>QA</td>
<td>Screenshots</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>UX-030, TEST-008, NFR-068, NFR-069</td>
<td>TC-CHU-001</td>
<td>Child usability scenario CH-01: First-time user after one demonstration.</td>
<td>Written guardian permission and the child's own assent recorded; test worksheets with test codes; facilitator known to the child; silent note-taker.</td>
<td>Participant code and age band only (never names)</td>
<td>Follow DOC-041 scenario script; observe without think-aloud for young children; record measures.</td>
<td>Measures recorded (completion, first-attempt success, time to confirmation, assistance, errors, emotional response, privacy). Pass criteria set by BKL after round-one baseline; no participant believes a failed scan succeeded (AC-24).</td>
<td>Usability (child)</td>
<td>High</td>
<td>Pilot center</td>
<td>Observation sheet; video only with guardian agreement</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>UX-030, TEST-008, NFR-068, NFR-069</td>
<td>TC-CHU-002</td>
<td>Child usability scenario CH-02: Child aged 4-5.</td>
<td>Written guardian permission and the child's own assent recorded; test worksheets with test codes; facilitator known to the child; silent note-taker.</td>
<td>Participant code and age band only (never names)</td>
<td>Follow DOC-041 scenario script; observe without think-aloud for young children; record measures.</td>
<td>Measures recorded (completion, first-attempt success, time to confirmation, assistance, errors, emotional response, privacy). Pass criteria set by BKL after round-one baseline; no participant believes a failed scan succeeded (AC-24).</td>
<td>Usability (child)</td>
<td>High</td>
<td>Pilot center</td>
<td>Observation sheet; video only with guardian agreement</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>UX-030, TEST-008, NFR-068, NFR-069</td>
<td>TC-CHU-003</td>
<td>Child usability scenario CH-03: Child aged 12 or older.</td>
<td>Written guardian permission and the child's own assent recorded; test worksheets with test codes; facilitator known to the child; silent note-taker.</td>
<td>Participant code and age band only (never names)</td>
<td>Follow DOC-041 scenario script; observe without think-aloud for young children; record measures.</td>
<td>Measures recorded (completion, first-attempt success, time to confirmation, assistance, errors, emotional response, privacy). Pass criteria set by BKL after round-one baseline; no participant believes a failed scan succeeded (AC-24).</td>
<td>Usability (child)</td>
<td>High</td>
<td>Pilot center</td>
<td>Observation sheet; video only with guardian agreement</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>UX-030, TEST-008, NFR-068</td>
<td>TC-CHU-004</td>
<td>Child usability scenario CH-04: Correct positioning.</td>
<td>Written guardian permission and the child's own assent recorded; test worksheets with test codes; facilitator known to the child; silent note-taker.</td>
<td>Participant code and age band only (never names)</td>
<td>Follow DOC-041 scenario script; observe without think-aloud for young children; record measures.</td>
<td>Measures recorded (completion, first-attempt success, time to confirmation, assistance, errors, emotional response, privacy). Pass criteria set by BKL after round-one baseline; no participant believes a failed scan succeeded (AC-24).</td>
<td>Usability (child)</td>
<td>High</td>
<td>Pilot center</td>
<td>Observation sheet; video only with guardian agreement</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>UX-030, TEST-008, NFR-068</td>
<td>TC-CHU-005</td>
<td>Child usability scenario CH-05: Incorrect positioning.</td>
<td>Written guardian permission and the child's own assent recorded; test worksheets with test codes; facilitator known to the child; silent note-taker.</td>
<td>Participant code and age band only (never names)</td>
<td>Follow DOC-041 scenario script; observe without think-aloud for young children; record measures.</td>
<td>Measures recorded (completion, first-attempt success, time to confirmation, assistance, errors, emotional response, privacy). Pass criteria set by BKL after round-one baseline; no participant believes a failed scan succeeded (AC-24).</td>
<td>Usability (child)</td>
<td>High</td>
<td>Pilot center</td>
<td>Observation sheet; video only with guardian agreement</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>UX-030, TEST-008, NFR-068</td>
<td>TC-CHU-006</td>
<td>Child usability scenario CH-06: Repeated scanning.</td>
<td>Written guardian permission and the child's own assent recorded; test worksheets with test codes; facilitator known to the child; silent note-taker.</td>
<td>Participant code and age band only (never names)</td>
<td>Follow DOC-041 scenario script; observe without think-aloud for young children; record measures.</td>
<td>Measures recorded (completion, first-attempt success, time to confirmation, assistance, errors, emotional response, privacy). Pass criteria set by BKL after round-one baseline; no participant believes a failed scan succeeded (AC-24).</td>
<td>Usability (child)</td>
<td>High</td>
<td>Pilot center</td>
<td>Observation sheet; video only with guardian agreement</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>UX-030, TEST-008, NFR-068</td>
<td>TC-CHU-007</td>
<td>Child usability scenario CH-07: Scanning before the station is ready.</td>
<td>Written guardian permission and the child's own assent recorded; test worksheets with test codes; facilitator known to the child; silent note-taker.</td>
<td>Participant code and age band only (never names)</td>
<td>Follow DOC-041 scenario script; observe without think-aloud for young children; record measures.</td>
<td>Measures recorded (completion, first-attempt success, time to confirmation, assistance, errors, emotional response, privacy). Pass criteria set by BKL after round-one baseline; no participant believes a failed scan succeeded (AC-24).</td>
<td>Usability (child)</td>
<td>High</td>
<td>Pilot center</td>
<td>Observation sheet; video only with guardian agreement</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>UX-030, TEST-008, NFR-068</td>
<td>TC-CHU-008</td>
<td>Child usability scenario CH-08: Unknown code.</td>
<td>Written guardian permission and the child's own assent recorded; test worksheets with test codes; facilitator known to the child; silent note-taker.</td>
<td>Participant code and age band only (never names)</td>
<td>Follow DOC-041 scenario script; observe without think-aloud for young children; record measures.</td>
<td>Measures recorded (completion, first-attempt success, time to confirmation, assistance, errors, emotional response, privacy). Pass criteria set by BKL after round-one baseline; no participant believes a failed scan succeeded (AC-24).</td>
<td>Usability (child)</td>
<td>High</td>
<td>Pilot center</td>
<td>Observation sheet; video only with guardian agreement</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>UX-030, TEST-008, NFR-068</td>
<td>TC-CHU-009</td>
<td>Child usability scenario CH-09: Damaged worksheet.</td>
<td>Written guardian permission and the child's own assent recorded; test worksheets with test codes; facilitator known to the child; silent note-taker.</td>
<td>Participant code and age band only (never names)</td>
<td>Follow DOC-041 scenario script; observe without think-aloud for young children; record measures.</td>
<td>Measures recorded (completion, first-attempt success, time to confirmation, assistance, errors, emotional response, privacy). Pass criteria set by BKL after round-one baseline; no participant believes a failed scan succeeded (AC-24).</td>
<td>Usability (child)</td>
<td>High</td>
<td>Pilot center</td>
<td>Observation sheet; video only with guardian agreement</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>UX-030, TEST-008, NFR-068</td>
<td>TC-CHU-010</td>
<td>Child usability scenario CH-10: Delayed confirmation (3 s).</td>
<td>Written guardian permission and the child's own assent recorded; test worksheets with test codes; facilitator known to the child; silent note-taker.</td>
<td>Participant code and age band only (never names)</td>
<td>Follow DOC-041 scenario script; observe without think-aloud for young children; record measures.</td>
<td>Measures recorded (completion, first-attempt success, time to confirmation, assistance, errors, emotional response, privacy). Pass criteria set by BKL after round-one baseline; no participant believes a failed scan succeeded (AC-24).</td>
<td>Usability (child)</td>
<td>High</td>
<td>Pilot center</td>
<td>Observation sheet; video only with guardian agreement</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>UX-030, TEST-008, NFR-068</td>
<td>TC-CHU-011</td>
<td>Child usability scenario CH-11: Not understanding feedback.</td>
<td>Written guardian permission and the child's own assent recorded; test worksheets with test codes; facilitator known to the child; silent note-taker.</td>
<td>Participant code and age band only (never names)</td>
<td>Follow DOC-041 scenario script; observe without think-aloud for young children; record measures.</td>
<td>Measures recorded (completion, first-attempt success, time to confirmation, assistance, errors, emotional response, privacy). Pass criteria set by BKL after round-one baseline; no participant believes a failed scan succeeded (AC-24).</td>
<td>Usability (child)</td>
<td>High</td>
<td>Pilot center</td>
<td>Observation sheet; video only with guardian agreement</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>UX-030, TEST-008, NFR-068</td>
<td>TC-CHU-012</td>
<td>Child usability scenario CH-12: Leaving without check-out.</td>
<td>Written guardian permission and the child's own assent recorded; test worksheets with test codes; facilitator known to the child; silent note-taker.</td>
<td>Participant code and age band only (never names)</td>
<td>Follow DOC-041 scenario script; observe without think-aloud for young children; record measures.</td>
<td>Measures recorded (completion, first-attempt success, time to confirmation, assistance, errors, emotional response, privacy). Pass criteria set by BKL after round-one baseline; no participant believes a failed scan succeeded (AC-24).</td>
<td>Usability (child)</td>
<td>High</td>
<td>Pilot center</td>
<td>Observation sheet; video only with guardian agreement</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>UX-030, TEST-008, NFR-068</td>
<td>TC-CHU-013</td>
<td>Child usability scenario CH-13: Several children together (4-6).</td>
<td>Written guardian permission and the child's own assent recorded; test worksheets with test codes; facilitator known to the child; silent note-taker.</td>
<td>Participant code and age band only (never names)</td>
<td>Follow DOC-041 scenario script; observe without think-aloud for young children; record measures.</td>
<td>Measures recorded (completion, first-attempt success, time to confirmation, assistance, errors, emotional response, privacy). Pass criteria set by BKL after round-one baseline; no participant believes a failed scan succeeded (AC-24).</td>
<td>Usability (child)</td>
<td>High</td>
<td>Pilot center</td>
<td>Observation sheet; video only with guardian agreement</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>UX-030, TEST-008, NFR-068</td>
<td>TC-CHU-014</td>
<td>Child usability scenario CH-14: Asking for help.</td>
<td>Written guardian permission and the child's own assent recorded; test worksheets with test codes; facilitator known to the child; silent note-taker.</td>
<td>Participant code and age band only (never names)</td>
<td>Follow DOC-041 scenario script; observe without think-aloud for young children; record measures.</td>
<td>Measures recorded (completion, first-attempt success, time to confirmation, assistance, errors, emotional response, privacy). Pass criteria set by BKL after round-one baseline; no participant believes a failed scan succeeded (AC-24).</td>
<td>Usability (child)</td>
<td>High</td>
<td>Pilot center</td>
<td>Observation sheet; video only with guardian agreement</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>UX-030, TEST-008, NFR-068</td>
<td>TC-CHU-015</td>
<td>Child usability scenario CH-15: Return to ready.</td>
<td>Written guardian permission and the child's own assent recorded; test worksheets with test codes; facilitator known to the child; silent note-taker.</td>
<td>Participant code and age band only (never names)</td>
<td>Follow DOC-041 scenario script; observe without think-aloud for young children; record measures.</td>
<td>Measures recorded (completion, first-attempt success, time to confirmation, assistance, errors, emotional response, privacy). Pass criteria set by BKL after round-one baseline; no participant believes a failed scan succeeded (AC-24).</td>
<td>Usability (child)</td>
<td>High</td>
<td>Pilot center</td>
<td>Observation sheet; video only with guardian agreement</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-036, FR-040, UX-010, NFR-073</td>
<td>TC-STF-001</td>
<td>Today screen shows status strip, Needs attention, In the center now and Recent activity in fixed order.</td>
<td>Staff signed in.</td>
<td>20 synthetic students with mixed outcomes</td>
<td><p>1. Open Today.</p>
<p>2. Time the task 'Is Rina here?'.</p></td>
<td>Four zones present; task done in &lt;= 10 s median (NFR-076).</td>
<td>Usability (staff)</td>
<td>High</td>
<td>QA</td>
<td>Screen recording; timing sheet</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-038, NFR-006, NFR-021, UX-012</td>
<td>TC-STF-002</td>
<td>Freshness states Live, Delayed, Stale, Offline display correctly.</td>
<td>Network shaping.</td>
<td>-</td>
<td>1. Delay the stream 15 s, 40 s, 3 min.</td>
<td>Live &lt;= 10 s; 'Updating' 10-30 s; 'Not updated since' &gt; 30 s; red banner &gt; 2 min.</td>
<td>Integration</td>
<td>High</td>
<td>QA</td>
<td>Screenshots</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-041, UX-013, NFR-005</td>
<td>TC-STF-003</td>
<td>Search finds students by name (either script), student number or code.</td>
<td>5,000 synthetic students.</td>
<td>Bangla and English names</td>
<td><p>1. Search 'রিনা' and 'Rina'.</p>
<p>2. Search by code scan.</p></td>
<td>Results under 1 s; other centers' students not shown.</td>
<td>Performance / UI</td>
<td>Medium</td>
<td>QA</td>
<td>Timing log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-042, FR-043, NFR-008</td>
<td>TC-STF-004</td>
<td>History for 12 months loads within target and shows original evidence beside corrections.</td>
<td>12 months of synthetic data.</td>
<td>Data set S-1001</td>
<td><p>1. Open student history.</p>
<p>2. Open a corrected session.</p></td>
<td>p95 &lt;= 2 s; original scan and correction both visible.</td>
<td>E2E</td>
<td>High</td>
<td>QA</td>
<td>Timing log; screenshot</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-055, FR-056, UX-023</td>
<td>TC-STF-005</td>
<td>Close the day: every child is checked out or explained before staff leave.</td>
<td>Three Open sessions at closing.</td>
<td>-</td>
<td><p>1. Open Close the day.</p>
<p>2. Resolve each (departure, unknown, void).</p></td>
<td>Queue empties; unresolved items carry to the review queue with reasons.</td>
<td>E2E</td>
<td>High</td>
<td>QA</td>
<td>Screenshots</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-082, FR-080, BR-ATT-020, UX-011, NFR-017</td>
<td>TC-STF-006</td>
<td>Readiness is shown honestly: last scan received, test-card verified, silence prompt.</td>
<td>Keyboard-wedge mode.</td>
<td>Test card</td>
<td><p>1. Leave idle for the silence threshold.</p>
<p>2. Scan test card.</p>
<p>3. Unplug scanner.</p></td>
<td>Status never says 'Scanner connected' in wedge mode; silence prompt after threshold; test scan recorded as test, not attendance.</td>
<td>HIL</td>
<td>Critical</td>
<td>HIL bench</td>
<td>Screenshots; station log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-073, FR-074, SEC-007, SEC-011, NFR-047</td>
<td>TC-STF-007</td>
<td>MFA and session timeouts work for each role.</td>
<td>Accounts per role.</td>
<td>-</td>
<td><p>1. Sign in as HQ Admin without second factor.</p>
<p>2. Leave a staff session idle 15 min.</p></td>
<td>1 refused; 2 locked after 15 min idle, absolute limit enforced.</td>
<td>Security</td>
<td>High</td>
<td>QA</td>
<td>Test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-070</td>
<td>TC-STF-008</td>
<td>Multi-center users switch centers explicitly and see only assigned centers.</td>
<td>User assigned to C-01 and C-02.</td>
<td>-</td>
<td>1. Switch center.</td>
<td>Data scope changes; unassigned centers never listed.</td>
<td>Security / UI</td>
<td>Medium</td>
<td>QA</td>
<td>Screenshots</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-057, DATA-003, SEC-039</td>
<td>TC-STU-001</td>
<td>A student can be created with the minimum data set only.</td>
<td>Center Lead signed in.</td>
<td>Name, center, program, status</td>
<td><p>1. Create student with required fields.</p>
<p>2. Look for photo, DOB, address, guardian fields.</p></td>
<td>Saved in under 2 min; no restricted fields exist in phase one.</td>
<td>E2E</td>
<td>High</td>
<td>QA</td>
<td>Screenshot; schema review</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-058</td>
<td>TC-STU-002</td>
<td>Possible duplicates are flagged while typing and never auto-merged.</td>
<td>Existing 'Rina Akter' at C-01.</td>
<td>-</td>
<td>1. Type 'Rina Akter' for a new student.</td>
<td>Duplicate warning; user must confirm 'different student'.</td>
<td>UI</td>
<td>Medium</td>
<td>QA</td>
<td>Screenshot</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-059, FR-060</td>
<td>TC-STU-003</td>
<td>Status changes and transfers keep history and never delete records.</td>
<td>-</td>
<td>Data set S-1001</td>
<td><p>1. Set Inactive with reason.</p>
<p>2. Transfer to C-02.</p></td>
<td>History preserved; only Active scans accepted; assignment dated.</td>
<td>Integration</td>
<td>Medium</td>
<td>QA</td>
<td>DB export</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-063, FR-062, FR-061</td>
<td>TC-STU-004</td>
<td>Logical merge keeps both histories; drafts cannot scan; enrollments are separate.</td>
<td>Two records for one child.</td>
<td>-</td>
<td><p>1. Merge.</p>
<p>2. Create draft student and scan their code.</p></td>
<td>Survivor keeps both histories, other marked Merged; draft scan rejected.</td>
<td>Integration</td>
<td>Low</td>
<td>QA</td>
<td>DB export</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-064, FR-065, DATA-004</td>
<td>TC-CRD-001</td>
<td>A code value is unique for all time and never reassigned.</td>
<td>-</td>
<td>Code TEST-QR-2001</td>
<td><p>1. Link to S-1001.</p>
<p>2. Revoke.</p>
<p>3. Try to link to S-1005.</p></td>
<td>Step 3 refused; credential history shows both events.</td>
<td>Integration</td>
<td>High</td>
<td>CI</td>
<td>Constraint test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-066, FR-068, SEC-005</td>
<td>TC-CRD-002</td>
<td>Replacement cards are opaque random tokens and the old code stops working.</td>
<td>-</td>
<td>-</td>
<td><p>1. Generate a replacement card.</p>
<p>2. Inspect the token.</p></td>
<td>Token has &gt;= 64 bits randomness, reveals no personal data; old code rejected.</td>
<td>Security</td>
<td>High</td>
<td>QA</td>
<td>Token sample analysis</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-092, FR-093, DATA-015</td>
<td>TC-IMP-001</td>
<td>Template import dry run reports row-level errors without writing data.</td>
<td>Import template .xlsx with 500 rows incl. 20 errors.</td>
<td>Synthetic file</td>
<td><p>1. Upload.</p>
<p>2. Run dry run.</p></td>
<td>Preview with counts and per-row errors; no student created.</td>
<td>E2E</td>
<td>High</td>
<td>QA</td>
<td>Dry-run report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-092, NFR-077</td>
<td>TC-IMP-002</td>
<td>Bangla text survives import; files with replacement characters are rejected.</td>
<td>-</td>
<td>CSV UTF-8 and an Excel 'CSV' with '?' substitutions</td>
<td>1. Import both.</td>
<td>UTF-8 file imports intact; damaged file rejected with explanation.</td>
<td>Integration</td>
<td>High</td>
<td>QA</td>
<td>Report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-094, FR-095</td>
<td>TC-IMP-003</td>
<td>Batches are recorded and reversible; only permitted roles can import.</td>
<td>-</td>
<td>-</td>
<td><p>1. Import a batch.</p>
<p>2. Reverse it.</p>
<p>3. Try import as Center Staff.</p></td>
<td>Batch ID recorded; reversal removes the batch's students where no attendance exists; Center Staff refused.</td>
<td>Security / E2E</td>
<td>Medium</td>
<td>QA</td>
<td>Audit export</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-084, BR-ATT-036</td>
<td>TC-RPT-001</td>
<td>Daily Register shows visits and unique students separately with status and source.</td>
<td>Mixed day.</td>
<td>-</td>
<td>1. Open Daily Register.</td>
<td>Unique students and visits shown separately; every row has status and source.</td>
<td>E2E</td>
<td>High</td>
<td>QA</td>
<td>Report export</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-086, FR-087</td>
<td>TC-RPT-002</td>
<td>Corrections Log and Rejected Scans report list every correction and rejected scan.</td>
<td>Day with 3 corrections and 4 rejected scans.</td>
<td>-</td>
<td>1. Open both reports.</td>
<td>All items listed with who, when, reason; rejected values masked.</td>
<td>E2E</td>
<td>Medium</td>
<td>QA</td>
<td>Report export</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-088, FR-115, BR-ATT-036, API-019</td>
<td>TC-RPT-003</td>
<td>Monthly Student Summary export: attended days, sessions, total time, unresolved, provisional flag, Bangla intact.</td>
<td>Month with one unresolved visit.</td>
<td>-</td>
<td>1. Export November.</td>
<td>File named with center, report, period and 'provisional'; Bangla names intact; totals from raw seconds (AC-33).</td>
<td>E2E</td>
<td>Critical</td>
<td>QA</td>
<td>Export file</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-089, SEC-009, DATA-021</td>
<td>TC-RPT-004</td>
<td>Exports are role-gated, scoped and logged.</td>
<td>-</td>
<td>-</td>
<td><p>1. Export as Center Lead with MFA.</p>
<p>2. Try export as Center Staff.</p></td>
<td>1 succeeds and is logged with filters and row count; 2 refused.</td>
<td>Security</td>
<td>High</td>
<td>QA</td>
<td>Export log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>HW-001, HW-003, TEST-005, NFR-016, HW-012</td>
<td>TC-HW-001</td>
<td>Hardware-in-the-loop Real worksheet read rate: &gt;= 50 real worksheets across levels and print batches, 10 scans each (Track 21 HW-01).</td>
<td>HIL bench per DOC-035: 2-3 scanners incl. one 2D area imager, common and weakest PC, switched power strip, UPS, USB hub, camera 30 fps, lux meter.</td>
<td>Real BKL worksheet samples (DEP-001) and synthetic codes</td>
<td>Follow DOC-043 protocol step for this case.</td>
<td>Outcome recorded per approved configuration; any misread or wrong-student read is S1. Pass thresholds set with BKL after baseline (Requires validation).</td>
<td>HIL</td>
<td>Critical</td>
<td>HIL bench</td>
<td>Bench sheet; video; configuration record</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>HW-003, HW-012</td>
<td>TC-HW-002</td>
<td>Hardware-in-the-loop Code print-quality grading (ISO/IEC 15416 linear / 15415 2D) (Track 21 HW-02).</td>
<td>HIL bench per DOC-035: 2-3 scanners incl. one 2D area imager, common and weakest PC, switched power strip, UPS, USB hub, camera 30 fps, lux meter.</td>
<td>Real BKL worksheet samples (DEP-001) and synthetic codes</td>
<td>Follow DOC-043 protocol step for this case.</td>
<td>Outcome recorded per approved configuration; any misread or wrong-student read is S1. Pass thresholds set with BKL after baseline (Requires validation).</td>
<td>HIL</td>
<td>High</td>
<td>HIL bench</td>
<td>Bench sheet; video; configuration record</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>HW-001, HW-012</td>
<td>TC-HW-003</td>
<td>Hardware-in-the-loop Angles 0/15/30/45 degrees, distance, upside down (Track 21 HW-03).</td>
<td>HIL bench per DOC-035: 2-3 scanners incl. one 2D area imager, common and weakest PC, switched power strip, UPS, USB hub, camera 30 fps, lux meter.</td>
<td>Real BKL worksheet samples (DEP-001) and synthetic codes</td>
<td>Follow DOC-043 protocol step for this case.</td>
<td>Outcome recorded per approved configuration; any misread or wrong-student read is S1. Pass thresholds set with BKL after baseline (Requires validation).</td>
<td>HIL</td>
<td>High</td>
<td>HIL bench</td>
<td>Bench sheet; video; configuration record</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>HW-001, HW-012</td>
<td>TC-HW-004</td>
<td>Hardware-in-the-loop Lighting: low light during load shedding, strong sunlight, LED glare (Track 21 HW-04).</td>
<td>HIL bench per DOC-035: 2-3 scanners incl. one 2D area imager, common and weakest PC, switched power strip, UPS, USB hub, camera 30 fps, lux meter.</td>
<td>Real BKL worksheet samples (DEP-001) and synthetic codes</td>
<td>Follow DOC-043 protocol step for this case.</td>
<td>Outcome recorded per approved configuration; any misread or wrong-student read is S1. Pass thresholds set with BKL after baseline (Requires validation).</td>
<td>HIL</td>
<td>High</td>
<td>HIL bench</td>
<td>Bench sheet; video; configuration record</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>HW-003, HW-012</td>
<td>TC-HW-005</td>
<td>Hardware-in-the-loop Damaged codes: pencil, eraser, humidity, photocopy, plastic sleeve (Track 21 HW-05).</td>
<td>HIL bench per DOC-035: 2-3 scanners incl. one 2D area imager, common and weakest PC, switched power strip, UPS, USB hub, camera 30 fps, lux meter.</td>
<td>Real BKL worksheet samples (DEP-001) and synthetic codes</td>
<td>Follow DOC-043 protocol step for this case.</td>
<td>Outcome recorded per approved configuration; any misread or wrong-student read is S1. Pass thresholds set with BKL after baseline (Requires validation).</td>
<td>HIL</td>
<td>High</td>
<td>HIL bench</td>
<td>Bench sheet; video; configuration record</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>HW-001, NFR-072, HW-012</td>
<td>TC-HW-006</td>
<td>Hardware-in-the-loop 30 consecutive children (Track 21 HW-06).</td>
<td>HIL bench per DOC-035: 2-3 scanners incl. one 2D area imager, common and weakest PC, switched power strip, UPS, USB hub, camera 30 fps, lux meter.</td>
<td>Real BKL worksheet samples (DEP-001) and synthetic codes</td>
<td>Follow DOC-043 protocol step for this case.</td>
<td>Outcome recorded per approved configuration; any misread or wrong-student read is S1. Pass thresholds set with BKL after baseline (Requires validation).</td>
<td>HIL</td>
<td>High</td>
<td>HIL bench</td>
<td>Bench sheet; video; configuration record</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-023, HW-002, HW-012</td>
<td>TC-HW-007</td>
<td>Hardware-in-the-loop Repeated scans: 5 in 10 s (Track 21 HW-07).</td>
<td>HIL bench per DOC-035: 2-3 scanners incl. one 2D area imager, common and weakest PC, switched power strip, UPS, USB hub, camera 30 fps, lux meter.</td>
<td>Real BKL worksheet samples (DEP-001) and synthetic codes</td>
<td>Follow DOC-043 protocol step for this case.</td>
<td>Outcome recorded per approved configuration; any misread or wrong-student read is S1. Pass thresholds set with BKL after baseline (Requires validation).</td>
<td>HIL</td>
<td>High</td>
<td>HIL bench</td>
<td>Bench sheet; video; configuration record</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>HW-011, HW-012</td>
<td>TC-HW-008</td>
<td>Hardware-in-the-loop Keyboard layout US/UK/Bangla input method active (Track 21 HW-08).</td>
<td>HIL bench per DOC-035: 2-3 scanners incl. one 2D area imager, common and weakest PC, switched power strip, UPS, USB hub, camera 30 fps, lux meter.</td>
<td>Real BKL worksheet samples (DEP-001) and synthetic codes</td>
<td>Follow DOC-043 protocol step for this case.</td>
<td>Outcome recorded per approved configuration; any misread or wrong-student read is S1. Pass thresholds set with BKL after baseline (Requires validation).</td>
<td>HIL</td>
<td>Critical</td>
<td>HIL bench</td>
<td>Bench sheet; video; configuration record</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>HW-011, HW-012</td>
<td>TC-HW-009</td>
<td>Hardware-in-the-loop Caps Lock and Num Lock states (Track 21 HW-09).</td>
<td>HIL bench per DOC-035: 2-3 scanners incl. one 2D area imager, common and weakest PC, switched power strip, UPS, USB hub, camera 30 fps, lux meter.</td>
<td>Real BKL worksheet samples (DEP-001) and synthetic codes</td>
<td>Follow DOC-043 protocol step for this case.</td>
<td>Outcome recorded per approved configuration; any misread or wrong-student read is S1. Pass thresholds set with BKL after baseline (Requires validation).</td>
<td>HIL</td>
<td>High</td>
<td>HIL bench</td>
<td>Bench sheet; video; configuration record</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-009, HW-012</td>
<td>TC-HW-010</td>
<td>Hardware-in-the-loop Focus loss to another window (Track 21 HW-10).</td>
<td>HIL bench per DOC-035: 2-3 scanners incl. one 2D area imager, common and weakest PC, switched power strip, UPS, USB hub, camera 30 fps, lux meter.</td>
<td>Real BKL worksheet samples (DEP-001) and synthetic codes</td>
<td>Follow DOC-043 protocol step for this case.</td>
<td>Outcome recorded per approved configuration; any misread or wrong-student read is S1. Pass thresholds set with BKL after baseline (Requires validation).</td>
<td>HIL</td>
<td>Critical</td>
<td>HIL bench</td>
<td>Bench sheet; video; configuration record</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>HW-008, FR-080, HW-012</td>
<td>TC-HW-011</td>
<td>Hardware-in-the-loop USB disconnect idle, mid-scan, via hub (Track 21 HW-11).</td>
<td>HIL bench per DOC-035: 2-3 scanners incl. one 2D area imager, common and weakest PC, switched power strip, UPS, USB hub, camera 30 fps, lux meter.</td>
<td>Real BKL worksheet samples (DEP-001) and synthetic codes</td>
<td>Follow DOC-043 protocol step for this case.</td>
<td>Outcome recorded per approved configuration; any misread or wrong-student read is S1. Pass thresholds set with BKL after baseline (Requires validation).</td>
<td>HIL</td>
<td>Critical</td>
<td>HIL bench</td>
<td>Bench sheet; video; configuration record</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>HW-005, HW-012</td>
<td>TC-HW-012</td>
<td>Hardware-in-the-loop Sleep and USB power saving (Track 21 HW-12).</td>
<td>HIL bench per DOC-035: 2-3 scanners incl. one 2D area imager, common and weakest PC, switched power strip, UPS, USB hub, camera 30 fps, lux meter.</td>
<td>Real BKL worksheet samples (DEP-001) and synthetic codes</td>
<td>Follow DOC-043 protocol step for this case.</td>
<td>Outcome recorded per approved configuration; any misread or wrong-student read is S1. Pass thresholds set with BKL after baseline (Requires validation).</td>
<td>HIL</td>
<td>High</td>
<td>HIL bench</td>
<td>Bench sheet; video; configuration record</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-081, HW-016, HW-012</td>
<td>TC-HW-013</td>
<td>Hardware-in-the-loop Driver or mode failure; start-of-day test scan (Track 21 HW-13).</td>
<td>HIL bench per DOC-035: 2-3 scanners incl. one 2D area imager, common and weakest PC, switched power strip, UPS, USB hub, camera 30 fps, lux meter.</td>
<td>Real BKL worksheet samples (DEP-001) and synthetic codes</td>
<td>Follow DOC-043 protocol step for this case.</td>
<td>Outcome recorded per approved configuration; any misread or wrong-student read is S1. Pass thresholds set with BKL after baseline (Requires validation).</td>
<td>HIL</td>
<td>High</td>
<td>HIL bench</td>
<td>Bench sheet; video; configuration record</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-003, HW-012</td>
<td>TC-HW-014</td>
<td>Hardware-in-the-loop Malformed input (Track 21 HW-14).</td>
<td>HIL bench per DOC-035: 2-3 scanners incl. one 2D area imager, common and weakest PC, switched power strip, UPS, USB hub, camera 30 fps, lux meter.</td>
<td>Real BKL worksheet samples (DEP-001) and synthetic codes</td>
<td>Follow DOC-043 protocol step for this case.</td>
<td>Outcome recorded per approved configuration; any misread or wrong-student read is S1. Pass thresholds set with BKL after baseline (Requires validation).</td>
<td>HIL</td>
<td>High</td>
<td>HIL bench</td>
<td>Bench sheet; video; configuration record</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-007, HW-004, HW-012</td>
<td>TC-HW-015</td>
<td>Hardware-in-the-loop Multiple scanners: one arrival (Track 21 HW-15).</td>
<td>HIL bench per DOC-035: 2-3 scanners incl. one 2D area imager, common and weakest PC, switched power strip, UPS, USB hub, camera 30 fps, lux meter.</td>
<td>Real BKL worksheet samples (DEP-001) and synthetic codes</td>
<td>Follow DOC-043 protocol step for this case.</td>
<td>Outcome recorded per approved configuration; any misread or wrong-student read is S1. Pass thresholds set with BKL after baseline (Requires validation).</td>
<td>HIL</td>
<td>Critical</td>
<td>HIL bench</td>
<td>Bench sheet; video; configuration record</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-008, HW-012</td>
<td>TC-HW-016</td>
<td>Hardware-in-the-loop Application restart (Track 21 HW-16).</td>
<td>HIL bench per DOC-035: 2-3 scanners incl. one 2D area imager, common and weakest PC, switched power strip, UPS, USB hub, camera 30 fps, lux meter.</td>
<td>Real BKL worksheet samples (DEP-001) and synthetic codes</td>
<td>Follow DOC-043 protocol step for this case.</td>
<td>Outcome recorded per approved configuration; any misread or wrong-student read is S1. Pass thresholds set with BKL after baseline (Requires validation).</td>
<td>HIL</td>
<td>High</td>
<td>HIL bench</td>
<td>Bench sheet; video; configuration record</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-002, HW-002</td>
<td>TC-INT-001</td>
<td>Integration: Scanner to scan screen (keystroke framing, terminator) (Track 21 INT-01).</td>
<td>CI or QA environment with synthetic data.</td>
<td>Synthetic data set D-1</td>
<td>Execute the contract or integration test for this boundary; repeat with fault injection where listed.</td>
<td>Boundary behaves as specified; idempotency holds; no partial writes.</td>
<td>Integration</td>
<td>High</td>
<td>CI</td>
<td>Test report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-004, API-003</td>
<td>TC-INT-002</td>
<td>Integration: Scan screen to backend: unique event ID + device time; retry same ID (Track 21 INT-02).</td>
<td>CI or QA environment with synthetic data.</td>
<td>Synthetic data set D-1</td>
<td>Execute the contract or integration test for this boundary; repeat with fault injection where listed.</td>
<td>Boundary behaves as specified; idempotency holds; no partial writes.</td>
<td>Integration</td>
<td>Critical</td>
<td>CI</td>
<td>Test report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>DATA-011, FR-005</td>
<td>TC-INT-003</td>
<td>Integration: Backend to database: one transaction; one open session constraint; DB down returns 'not recorded' (Track 21 INT-03).</td>
<td>CI or QA environment with synthetic data.</td>
<td>Synthetic data set D-1</td>
<td>Execute the contract or integration test for this boundary; repeat with fault injection where listed.</td>
<td>Boundary behaves as specified; idempotency holds; no partial writes.</td>
<td>Integration</td>
<td>Critical</td>
<td>CI</td>
<td>Test report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-038, API-010</td>
<td>TC-INT-004</td>
<td>Integration: Attendance to dashboard: latency; reconnect reloads present list (Track 21 INT-04).</td>
<td>CI or QA environment with synthetic data.</td>
<td>Synthetic data set D-1</td>
<td>Execute the contract or integration test for this boundary; repeat with fault injection where listed.</td>
<td>Boundary behaves as specified; idempotency holds; no partial writes.</td>
<td>Integration</td>
<td>High</td>
<td>CI</td>
<td>Test report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-102, DATA-009</td>
<td>TC-INT-005</td>
<td>Integration: Correction to audit: same transaction; correction fails if audit fails (Track 21 INT-05).</td>
<td>CI or QA environment with synthetic data.</td>
<td>Synthetic data set D-1</td>
<td>Execute the contract or integration test for this boundary; repeat with fault injection where listed.</td>
<td>Boundary behaves as specified; idempotency holds; no partial writes.</td>
<td>Integration</td>
<td>Critical</td>
<td>CI</td>
<td>Test report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-084, DATA-024</td>
<td>TC-INT-006</td>
<td>Integration: Records to reports: corrected visit counted once (Track 21 INT-06).</td>
<td>CI or QA environment with synthetic data.</td>
<td>Synthetic data set D-1</td>
<td>Execute the contract or integration test for this boundary; repeat with fault injection where listed.</td>
<td>Boundary behaves as specified; idempotency holds; no partial writes.</td>
<td>Integration</td>
<td>High</td>
<td>CI</td>
<td>Test report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-099, DATA-023</td>
<td>TC-INT-007</td>
<td>Integration: Local store to central: offline queue sync (Track 21 INT-07).</td>
<td>CI or QA environment with synthetic data.</td>
<td>Synthetic data set D-1</td>
<td>Execute the contract or integration test for this boundary; repeat with fault injection where listed.</td>
<td>Boundary behaves as specified; idempotency holds; no partial writes.</td>
<td>Integration</td>
<td>High</td>
<td>CI</td>
<td>Test report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>API-001, API-005, FR-109</td>
<td>TC-INT-008</td>
<td>Integration: Phase-one API contract: OpenAPI validation; unauthorised token; other center (Track 21 INT-08).</td>
<td>CI or QA environment with synthetic data.</td>
<td>Synthetic data set D-1</td>
<td>Execute the contract or integration test for this boundary; repeat with fault injection where listed.</td>
<td>Boundary behaves as specified; idempotency holds; no partial writes.</td>
<td>Integration</td>
<td>High</td>
<td>CI</td>
<td>Test report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>BIZ-002, FR-037</td>
<td>TC-E2E-001</td>
<td>End-to-end scenario: Normal day: 40 arrivals over 2 h (Track 21 E2E-01).</td>
<td>Staging with synthetic center data; station on HIL bench.</td>
<td>Synthetic data set D-2</td>
<td>Run the scripted day; reconcile system records against the script.</td>
<td>System records match the script exactly; zero lost or duplicated events.</td>
<td>E2E</td>
<td>High</td>
<td>Staging</td>
<td>Reconciliation sheet; screen video</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-074, BIZ-004</td>
<td>TC-E2E-002</td>
<td>End-to-end scenario: Rush hour: 15 arrivals in 5 min at one station (Track 21 E2E-02).</td>
<td>Staging with synthetic center data; station on HIL bench.</td>
<td>Synthetic data set D-2</td>
<td>Run the scripted day; reconcile system records against the script.</td>
<td>System records match the script exactly; zero lost or duplicated events.</td>
<td>E2E</td>
<td>High</td>
<td>Staging</td>
<td>Reconciliation sheet; screen video</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-014, FR-019</td>
<td>TC-E2E-003</td>
<td>End-to-end scenario: Mixed outcomes (Track 21 E2E-03).</td>
<td>Staging with synthetic center data; station on HIL bench.</td>
<td>Synthetic data set D-2</td>
<td>Run the scripted day; reconcile system records against the script.</td>
<td>System records match the script exactly; zero lost or duplicated events.</td>
<td>E2E</td>
<td>High</td>
<td>Staging</td>
<td>Reconciliation sheet; screen video</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-054, BIZ-005</td>
<td>TC-E2E-004</td>
<td>End-to-end scenario: Missed check-out and next day (Track 21 E2E-04).</td>
<td>Staging with synthetic center data; station on HIL bench.</td>
<td>Synthetic data set D-2</td>
<td>Run the scripted day; reconcile system records against the script.</td>
<td>System records match the script exactly; zero lost or duplicated events.</td>
<td>E2E</td>
<td>High</td>
<td>Staging</td>
<td>Reconciliation sheet; screen video</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-048, BIZ-006</td>
<td>TC-E2E-005</td>
<td>End-to-end scenario: Correction cycle (Track 21 E2E-05).</td>
<td>Staging with synthetic center data; station on HIL bench.</td>
<td>Synthetic data set D-2</td>
<td>Run the scripted day; reconcile system records against the script.</td>
<td>System records match the script exactly; zero lost or duplicated events.</td>
<td>E2E</td>
<td>High</td>
<td>Staging</td>
<td>Reconciliation sheet; screen video</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-008, BIZ-008</td>
<td>TC-E2E-006</td>
<td>End-to-end scenario: Restart mid-day with 12 present (Track 21 E2E-06).</td>
<td>Staging with synthetic center data; station on HIL bench.</td>
<td>Synthetic data set D-2</td>
<td>Run the scripted day; reconcile system records against the script.</td>
<td>System records match the script exactly; zero lost or duplicated events.</td>
<td>E2E</td>
<td>High</td>
<td>Staging</td>
<td>Reconciliation sheet; screen video</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-096, BIZ-008</td>
<td>TC-E2E-007</td>
<td>End-to-end scenario: Offline day (Track 21 E2E-07).</td>
<td>Staging with synthetic center data; station on HIL bench.</td>
<td>Synthetic data set D-2</td>
<td>Run the scripted day; reconcile system records against the script.</td>
<td>System records match the script exactly; zero lost or duplicated events.</td>
<td>E2E</td>
<td>High</td>
<td>Staging</td>
<td>Reconciliation sheet; screen video</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-088, BIZ-009</td>
<td>TC-E2E-008</td>
<td>End-to-end scenario: Month end and summary export (Track 21 E2E-08).</td>
<td>Staging with synthetic center data; station on HIL bench.</td>
<td>Synthetic data set D-2</td>
<td>Run the scripted day; reconcile system records against the script.</td>
<td>System records match the script exactly; zero lost or duplicated events.</td>
<td>E2E</td>
<td>High</td>
<td>Staging</td>
<td>Reconciliation sheet; screen video</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-057, FR-064</td>
<td>TC-E2E-009</td>
<td>End-to-end scenario: New student first day (Track 21 E2E-09).</td>
<td>Staging with synthetic center data; station on HIL bench.</td>
<td>Synthetic data set D-2</td>
<td>Run the scripted day; reconcile system records against the script.</td>
<td>System records match the script exactly; zero lost or duplicated events.</td>
<td>E2E</td>
<td>High</td>
<td>Staging</td>
<td>Reconciliation sheet; screen video</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-075, BIZ-010</td>
<td>TC-E2E-010</td>
<td>End-to-end scenario: Staff turnover: deactivate and replace a user (Track 21 E2E-10).</td>
<td>Staging with synthetic center data; station on HIL bench.</td>
<td>Synthetic data set D-2</td>
<td>Run the scripted day; reconcile system records against the script.</td>
<td>System records match the script exactly; zero lost or duplicated events.</td>
<td>E2E</td>
<td>High</td>
<td>Staging</td>
<td>Reconciliation sheet; screen video</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-024, NFR-026</td>
<td>TC-RES-001</td>
<td>Failure and recovery: Computer restart (Track 21 FR-01).</td>
<td>HIL bench with switched power strip, throttleable router and injectable clock.</td>
<td>15 synthetic students; scripted scans</td>
<td>Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.</td>
<td>Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates.</td>
<td>Recovery</td>
<td>Critical</td>
<td>HIL bench</td>
<td>Time of cut, screen video, DB state, logs</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-024, NFR-026</td>
<td>TC-RES-002</td>
<td>Failure and recovery: Browser restart (Track 21 FR-02).</td>
<td>HIL bench with switched power strip, throttleable router and injectable clock.</td>
<td>15 synthetic students; scripted scans</td>
<td>Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.</td>
<td>Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates.</td>
<td>Recovery</td>
<td>High</td>
<td>HIL bench</td>
<td>Time of cut, screen video, DB state, logs</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-008</td>
<td>TC-RES-003</td>
<td>Failure and recovery: Application crash (Track 21 FR-03).</td>
<td>HIL bench with switched power strip, throttleable router and injectable clock.</td>
<td>15 synthetic students; scripted scans</td>
<td>Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.</td>
<td>Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates.</td>
<td>Recovery</td>
<td>High</td>
<td>HIL bench</td>
<td>Time of cut, screen video, DB state, logs</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>HW-009, NFR-026</td>
<td>TC-RES-004</td>
<td>Failure and recovery: Power cut before scan (Track 21 FR-04).</td>
<td>HIL bench with switched power strip, throttleable router and injectable clock.</td>
<td>15 synthetic students; scripted scans</td>
<td>Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.</td>
<td>Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates.</td>
<td>Recovery</td>
<td>Critical</td>
<td>HIL bench</td>
<td>Time of cut, screen video, DB state, logs</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>TEST-006, NFR-013</td>
<td>TC-RES-005</td>
<td>Failure and recovery: Power cut during write (test hook, &gt;= 20 times) (Track 21 FR-05).</td>
<td>HIL bench with switched power strip, throttleable router and injectable clock.</td>
<td>15 synthetic students; scripted scans</td>
<td>Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.</td>
<td>Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates.</td>
<td>Recovery</td>
<td>Critical</td>
<td>HIL bench</td>
<td>Time of cut, screen video, DB state, logs</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>TEST-006, NFR-026</td>
<td>TC-RES-006</td>
<td>Failure and recovery: Power cut within 1 s after confirmation (&gt;= 20 times) (Track 21 FR-06).</td>
<td>HIL bench with switched power strip, throttleable router and injectable clock.</td>
<td>15 synthetic students; scripted scans</td>
<td>Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.</td>
<td>Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates.</td>
<td>Recovery</td>
<td>Critical</td>
<td>HIL bench</td>
<td>Time of cut, screen video, DB state, logs</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-096, FR-100</td>
<td>TC-RES-007</td>
<td>Failure and recovery: Internet loss (Track 21 FR-07).</td>
<td>HIL bench with switched power strip, throttleable router and injectable clock.</td>
<td>15 synthetic students; scripted scans</td>
<td>Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.</td>
<td>Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates.</td>
<td>Recovery</td>
<td>Critical</td>
<td>HIL bench</td>
<td>Time of cut, screen video, DB state, logs</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-088</td>
<td>TC-RES-008</td>
<td>Failure and recovery: Slow internet (1 Mbps, 120 ms) (Track 21 FR-08).</td>
<td>HIL bench with switched power strip, throttleable router and injectable clock.</td>
<td>15 synthetic students; scripted scans</td>
<td>Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.</td>
<td>Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates.</td>
<td>Recovery</td>
<td>High</td>
<td>HIL bench</td>
<td>Time of cut, screen video, DB state, logs</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-005</td>
<td>TC-RES-009</td>
<td>Failure and recovery: Database unavailable (Track 21 FR-09).</td>
<td>HIL bench with switched power strip, throttleable router and injectable clock.</td>
<td>15 synthetic students; scripted scans</td>
<td>Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.</td>
<td>Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates.</td>
<td>Recovery</td>
<td>High</td>
<td>HIL bench</td>
<td>Time of cut, screen video, DB state, logs</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-006</td>
<td>TC-RES-010</td>
<td>Failure and recovery: Server unavailable (Track 21 FR-10).</td>
<td>HIL bench with switched power strip, throttleable router and injectable clock.</td>
<td>15 synthetic students; scripted scans</td>
<td>Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.</td>
<td>Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates.</td>
<td>Recovery</td>
<td>High</td>
<td>HIL bench</td>
<td>Time of cut, screen video, DB state, logs</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-080</td>
<td>TC-RES-011</td>
<td>Failure and recovery: Scanner disconnected (Track 21 FR-11).</td>
<td>HIL bench with switched power strip, throttleable router and injectable clock.</td>
<td>15 synthetic students; scripted scans</td>
<td>Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.</td>
<td>Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates.</td>
<td>Recovery</td>
<td>High</td>
<td>HIL bench</td>
<td>Time of cut, screen video, DB state, logs</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-100, NFR-091, NFR-027</td>
<td>TC-RES-012</td>
<td>Failure and recovery: Storage full on station (Track 21 FR-12).</td>
<td>HIL bench with switched power strip, throttleable router and injectable clock.</td>
<td>15 synthetic students; scripted scans</td>
<td>Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.</td>
<td>Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates.</td>
<td>Recovery</td>
<td>High</td>
<td>HIL bench</td>
<td>Time of cut, screen video, DB state, logs</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>OPS-010, NFR-038</td>
<td>TC-RES-013</td>
<td>Failure and recovery: Failed backup alert the same day (Track 21 FR-13).</td>
<td>HIL bench with switched power strip, throttleable router and injectable clock.</td>
<td>15 synthetic students; scripted scans</td>
<td>Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.</td>
<td>Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates.</td>
<td>Recovery</td>
<td>High</td>
<td>HIL bench</td>
<td>Time of cut, screen video, DB state, logs</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-033, NFR-034</td>
<td>TC-RES-014</td>
<td>Failure and recovery: Restoration (Track 21 FR-14).</td>
<td>HIL bench with switched power strip, throttleable router and injectable clock.</td>
<td>15 synthetic students; scripted scans</td>
<td>Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.</td>
<td>Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates.</td>
<td>Recovery</td>
<td>High</td>
<td>HIL bench</td>
<td>Time of cut, screen video, DB state, logs</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-028</td>
<td>TC-RES-015</td>
<td>Failure and recovery: Wrong system clock (back a year, forward a day, dead CMOS) (Track 21 FR-15).</td>
<td>HIL bench with switched power strip, throttleable router and injectable clock.</td>
<td>15 synthetic students; scripted scans</td>
<td>Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.</td>
<td>Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates.</td>
<td>Recovery</td>
<td>High</td>
<td>HIL bench</td>
<td>Time of cut, screen video, DB state, logs</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-099, NFR-014</td>
<td>TC-RES-016</td>
<td>Failure and recovery: Sync retries interrupted 10 times (Track 21 FR-16).</td>
<td>HIL bench with switched power strip, throttleable router and injectable clock.</td>
<td>15 synthetic students; scripted scans</td>
<td>Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.</td>
<td>Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates.</td>
<td>Recovery</td>
<td>High</td>
<td>HIL bench</td>
<td>Time of cut, screen video, DB state, logs</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-099</td>
<td>TC-RES-017</td>
<td>Failure and recovery: Power returns during sync (Track 21 FR-17).</td>
<td>HIL bench with switched power strip, throttleable router and injectable clock.</td>
<td>15 synthetic students; scripted scans</td>
<td>Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.</td>
<td>Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates.</td>
<td>Recovery</td>
<td>High</td>
<td>HIL bench</td>
<td>Time of cut, screen video, DB state, logs</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>OPS-008, NFR-038</td>
<td>TC-BK-001</td>
<td>Backup and restore: Backup creation (Track 21 BK-01).</td>
<td>Staging copy of production schema with synthetic data.</td>
<td>Synthetic data set D-3</td>
<td>Follow DOC-045 drill steps; record date, operator, backup used, time taken and differences.</td>
<td>Restore completes within the provisional RTO (4 h) with data loss within RPO (15 min); audit hash chain verifies.</td>
<td>Recovery</td>
<td>High</td>
<td>Staging</td>
<td>Drill record signed by operator and observer</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-042, NFR-043</td>
<td>TC-BK-002</td>
<td>Backup and restore: Backup integrity (checksum, counts) (Track 21 BK-02).</td>
<td>Staging copy of production schema with synthetic data.</td>
<td>Synthetic data set D-3</td>
<td>Follow DOC-045 drill steps; record date, operator, backup used, time taken and differences.</td>
<td>Restore completes within the provisional RTO (4 h) with data loss within RPO (15 min); audit hash chain verifies.</td>
<td>Recovery</td>
<td>High</td>
<td>Staging</td>
<td>Drill record signed by operator and observer</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-034, TEST-012</td>
<td>TC-BK-003</td>
<td>Backup and restore: Full restore on a clean machine (Track 21 BK-03).</td>
<td>Staging copy of production schema with synthetic data.</td>
<td>Synthetic data set D-3</td>
<td>Follow DOC-045 drill steps; record date, operator, backup used, time taken and differences.</td>
<td>Restore completes within the provisional RTO (4 h) with data loss within RPO (15 min); audit hash chain verifies.</td>
<td>Recovery</td>
<td>Critical</td>
<td>Staging</td>
<td>Drill record signed by operator and observer</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-033</td>
<td>TC-BK-004</td>
<td>Backup and restore: Point-in-time recovery (Track 21 BK-04).</td>
<td>Staging copy of production schema with synthetic data.</td>
<td>Synthetic data set D-3</td>
<td>Follow DOC-045 drill steps; record date, operator, backup used, time taken and differences.</td>
<td>Restore completes within the provisional RTO (4 h) with data loss within RPO (15 min); audit hash chain verifies.</td>
<td>Recovery</td>
<td>Critical</td>
<td>Staging</td>
<td>Drill record signed by operator and observer</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-037, HW-020</td>
<td>TC-BK-005</td>
<td>Backup and restore: Workstation replacement (Track 21 BK-05).</td>
<td>Staging copy of production schema with synthetic data.</td>
<td>Synthetic data set D-3</td>
<td>Follow DOC-045 drill steps; record date, operator, backup used, time taken and differences.</td>
<td>Restore completes within the provisional RTO (4 h) with data loss within RPO (15 min); audit hash chain verifies.</td>
<td>Recovery</td>
<td>High</td>
<td>Staging</td>
<td>Drill record signed by operator and observer</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-034</td>
<td>TC-BK-006</td>
<td>Backup and restore: Database failure (Track 21 BK-06).</td>
<td>Staging copy of production schema with synthetic data.</td>
<td>Synthetic data set D-3</td>
<td>Follow DOC-045 drill steps; record date, operator, backup used, time taken and differences.</td>
<td>Restore completes within the provisional RTO (4 h) with data loss within RPO (15 min); audit hash chain verifies.</td>
<td>Recovery</td>
<td>High</td>
<td>Staging</td>
<td>Drill record signed by operator and observer</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-042</td>
<td>TC-BK-007</td>
<td>Backup and restore: History preservation 12 months (Track 21 BK-07).</td>
<td>Staging copy of production schema with synthetic data.</td>
<td>Synthetic data set D-3</td>
<td>Follow DOC-045 drill steps; record date, operator, backup used, time taken and differences.</td>
<td>Restore completes within the provisional RTO (4 h) with data loss within RPO (15 min); audit hash chain verifies.</td>
<td>Recovery</td>
<td>High</td>
<td>Staging</td>
<td>Drill record signed by operator and observer</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-038</td>
<td>TC-BK-008</td>
<td>Backup and restore: Backup while scanning (Track 21 BK-08).</td>
<td>Staging copy of production schema with synthetic data.</td>
<td>Synthetic data set D-3</td>
<td>Follow DOC-045 drill steps; record date, operator, backup used, time taken and differences.</td>
<td>Restore completes within the provisional RTO (4 h) with data loss within RPO (15 min); audit hash chain verifies.</td>
<td>Recovery</td>
<td>High</td>
<td>Staging</td>
<td>Drill record signed by operator and observer</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>OPS-010</td>
<td>TC-BK-009</td>
<td>Backup and restore: Failed backup alert the same day (Track 21 BK-09).</td>
<td>Staging copy of production schema with synthetic data.</td>
<td>Synthetic data set D-3</td>
<td>Follow DOC-045 drill steps; record date, operator, backup used, time taken and differences.</td>
<td>Restore completes within the provisional RTO (4 h) with data loss within RPO (15 min); audit hash chain verifies.</td>
<td>Recovery</td>
<td>High</td>
<td>Staging</td>
<td>Drill record signed by operator and observer</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-039, NFR-040, SEC-026</td>
<td>TC-BK-010</td>
<td>Backup and restore: Off-site copy (Track 21 BK-10).</td>
<td>Staging copy of production schema with synthetic data.</td>
<td>Synthetic data set D-3</td>
<td>Follow DOC-045 drill steps; record date, operator, backup used, time taken and differences.</td>
<td>Restore completes within the provisional RTO (4 h) with data loss within RPO (15 min); audit hash chain verifies.</td>
<td>Recovery</td>
<td>Critical</td>
<td>Staging</td>
<td>Drill record signed by operator and observer</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>SEC-026, NFR-044, NFR-041</td>
<td>TC-BK-011</td>
<td>Backup and restore: Backup security (Track 21 BK-11).</td>
<td>Staging copy of production schema with synthetic data.</td>
<td>Synthetic data set D-3</td>
<td>Follow DOC-045 drill steps; record date, operator, backup used, time taken and differences.</td>
<td>Restore completes within the provisional RTO (4 h) with data loss within RPO (15 min); audit hash chain verifies.</td>
<td>Recovery</td>
<td>High</td>
<td>Staging</td>
<td>Drill record signed by operator and observer</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>SEC-006, API-005, TEST-007, FR-072</td>
<td>TC-SEC-001</td>
<td>Security: Role x action matrix in UI and API (zero unexpected allows).</td>
<td>QA environment; accounts for every role; synthetic data only.</td>
<td>Synthetic data set D-4</td>
<td>Execute per DOC-040; record each request and response.</td>
<td>Control behaves as specified; any failure is S1 when it exposes child data or allows falsification.</td>
<td>Security</td>
<td>Critical</td>
<td>QA</td>
<td>Security test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>SEC-006, NFR-049, DATA-013</td>
<td>TC-SEC-002</td>
<td>Security: Cross-center access by changing IDs.</td>
<td>QA environment; accounts for every role; synthetic data only.</td>
<td>Synthetic data set D-4</td>
<td>Execute per DOC-040; record each request and response.</td>
<td>Control behaves as specified; any failure is S1 when it exposes child data or allows falsification.</td>
<td>Security</td>
<td>Critical</td>
<td>QA</td>
<td>Security test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>SEC-002, API-006</td>
<td>TC-SEC-003</td>
<td>Security: Station credential limited to submit and status.</td>
<td>QA environment; accounts for every role; synthetic data only.</td>
<td>Synthetic data set D-4</td>
<td>Execute per DOC-040; record each request and response.</td>
<td>Control behaves as specified; any failure is S1 when it exposes child data or allows falsification.</td>
<td>Security</td>
<td>Critical</td>
<td>QA</td>
<td>Security test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>SEC-004, SEC-005</td>
<td>TC-SEC-004</td>
<td>Security: Unknown and revoked codes rejected and logged.</td>
<td>QA environment; accounts for every role; synthetic data only.</td>
<td>Synthetic data set D-4</td>
<td>Execute per DOC-040; record each request and response.</td>
<td>Control behaves as specified; any failure is S1 when it exposes child data or allows falsification.</td>
<td>Security</td>
<td>High</td>
<td>QA</td>
<td>Security test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>SEC-011</td>
<td>TC-SEC-005</td>
<td>Security: Correction without permission refused.</td>
<td>QA environment; accounts for every role; synthetic data only.</td>
<td>Synthetic data set D-4</td>
<td>Execute per DOC-040; record each request and response.</td>
<td>Control behaves as specified; any failure is S1 when it exposes child data or allows falsification.</td>
<td>Security</td>
<td>High</td>
<td>QA</td>
<td>Security test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>SEC-007, API-007</td>
<td>TC-SEC-006</td>
<td>Security: Idle 15 min and absolute session limit.</td>
<td>QA environment; accounts for every role; synthetic data only.</td>
<td>Synthetic data set D-4</td>
<td>Execute per DOC-040; record each request and response.</td>
<td>Control behaves as specified; any failure is S1 when it exposes child data or allows falsification.</td>
<td>Security</td>
<td>Critical</td>
<td>QA</td>
<td>Security test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>SEC-013, FR-075</td>
<td>TC-SEC-007</td>
<td>Security: Deactivated user's sessions end within 1 minute.</td>
<td>QA environment; accounts for every role; synthetic data only.</td>
<td>Synthetic data set D-4</td>
<td>Execute per DOC-040; record each request and response.</td>
<td>Control behaves as specified; any failure is S1 when it exposes child data or allows falsification.</td>
<td>Security</td>
<td>Critical</td>
<td>QA</td>
<td>Security test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>SEC-010, SEC-012, FR-076</td>
<td>TC-SEC-008</td>
<td>Security: Password rules, breached-password check, throttling.</td>
<td>QA environment; accounts for every role; synthetic data only.</td>
<td>Synthetic data set D-4</td>
<td>Execute per DOC-040; record each request and response.</td>
<td>Control behaves as specified; any failure is S1 when it exposes child data or allows falsification.</td>
<td>Security</td>
<td>High</td>
<td>QA</td>
<td>Security test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>SEC-008, API-018</td>
<td>TC-SEC-009</td>
<td>Security: CSRF, output encoding, CSP, XSS via scan input.</td>
<td>QA environment; accounts for every role; synthetic data only.</td>
<td>Synthetic data set D-4</td>
<td>Execute per DOC-040; record each request and response.</td>
<td>Control behaves as specified; any failure is S1 when it exposes child data or allows falsification.</td>
<td>Security</td>
<td>High</td>
<td>QA</td>
<td>Security test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>SEC-009</td>
<td>TC-SEC-010</td>
<td>Security: Spreadsheet formula injection neutralised in exports.</td>
<td>QA environment; accounts for every role; synthetic data only.</td>
<td>Synthetic data set D-4</td>
<td>Execute per DOC-040; record each request and response.</td>
<td>Control behaves as specified; any failure is S1 when it exposes child data or allows falsification.</td>
<td>Security</td>
<td>High</td>
<td>QA</td>
<td>Security test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>API-007</td>
<td>TC-SEC-011</td>
<td>Security: Session cookies Secure, HttpOnly, SameSite.</td>
<td>QA environment; accounts for every role; synthetic data only.</td>
<td>Synthetic data set D-4</td>
<td>Execute per DOC-040; record each request and response.</td>
<td>Control behaves as specified; any failure is S1 when it exposes child data or allows falsification.</td>
<td>Security</td>
<td>High</td>
<td>QA</td>
<td>Security test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>SEC-021, NFR-045</td>
<td>TC-SEC-012</td>
<td>Security: TLS configuration and HSTS.</td>
<td>QA environment; accounts for every role; synthetic data only.</td>
<td>Synthetic data set D-4</td>
<td>Execute per DOC-040; record each request and response.</td>
<td>Control behaves as specified; any failure is S1 when it exposes child data or allows falsification.</td>
<td>Security</td>
<td>High</td>
<td>QA</td>
<td>Security test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>SEC-022, OPS-012</td>
<td>TC-SEC-013</td>
<td>Security: Secrets not in code; dependency and secret scanning.</td>
<td>QA environment; accounts for every role; synthetic data only.</td>
<td>Synthetic data set D-4</td>
<td>Execute per DOC-040; record each request and response.</td>
<td>Control behaves as specified; any failure is S1 when it exposes child data or allows falsification.</td>
<td>Security</td>
<td>High</td>
<td>QA</td>
<td>Security test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>SEC-030, API-017, NFR-059</td>
<td>TC-SEC-014</td>
<td>Security: No personal data in logs or error pages.</td>
<td>QA environment; accounts for every role; synthetic data only.</td>
<td>Synthetic data set D-4</td>
<td>Execute per DOC-040; record each request and response.</td>
<td>Control behaves as specified; any failure is S1 when it exposes child data or allows falsification.</td>
<td>Security</td>
<td>High</td>
<td>QA</td>
<td>Security test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>SEC-017, API-011</td>
<td>TC-SEC-015</td>
<td>Security: Rate limits per device and user.</td>
<td>QA environment; accounts for every role; synthetic data only.</td>
<td>Synthetic data set D-4</td>
<td>Execute per DOC-040; record each request and response.</td>
<td>Control behaves as specified; any failure is S1 when it exposes child data or allows falsification.</td>
<td>Security</td>
<td>High</td>
<td>QA</td>
<td>Security test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>SEC-001</td>
<td>TC-SEC-016</td>
<td>Security: Kiosk escape test.</td>
<td>QA environment; accounts for every role; synthetic data only.</td>
<td>Synthetic data set D-4</td>
<td>Execute per DOC-040; record each request and response.</td>
<td>Control behaves as specified; any failure is S1 when it exposes child data or allows falsification.</td>
<td>Security</td>
<td>High</td>
<td>QA</td>
<td>Security test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-077</td>
<td>TC-SEC-017</td>
<td>Security: Break-glass access logged and time-limited.</td>
<td>QA environment; accounts for every role; synthetic data only.</td>
<td>Synthetic data set D-4</td>
<td>Execute per DOC-040; record each request and response.</td>
<td>Control behaves as specified; any failure is S1 when it exposes child data or allows falsification.</td>
<td>Security</td>
<td>High</td>
<td>QA</td>
<td>Security test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>SEC-026</td>
<td>TC-SEC-018</td>
<td>Security: Backup encryption and separate credentials.</td>
<td>QA environment; accounts for every role; synthetic data only.</td>
<td>Synthetic data set D-4</td>
<td>Execute per DOC-040; record each request and response.</td>
<td>Control behaves as specified; any failure is S1 when it exposes child data or allows falsification.</td>
<td>Security</td>
<td>High</td>
<td>QA</td>
<td>Security test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>SEC-044, SEC-031</td>
<td>TC-SEC-019</td>
<td>Security: Incident tabletop exercise.</td>
<td>QA environment; accounts for every role; synthetic data only.</td>
<td>Synthetic data set D-4</td>
<td>Execute per DOC-040; record each request and response.</td>
<td>Control behaves as specified; any failure is S1 when it exposes child data or allows falsification.</td>
<td>Security</td>
<td>High</td>
<td>QA</td>
<td>Security test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>SEC-032</td>
<td>TC-SEC-020</td>
<td>Security: Independent penetration test before national rollout.</td>
<td>QA environment; accounts for every role; synthetic data only.</td>
<td>Synthetic data set D-4</td>
<td>Execute per DOC-040; record each request and response.</td>
<td>Control behaves as specified; any failure is S1 when it exposes child data or allows falsification.</td>
<td>Security</td>
<td>High</td>
<td>QA</td>
<td>Security test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-001</td>
<td>TC-PERF-001</td>
<td>Performance: Consecutive scans at one station (Track 21 PERF-01).</td>
<td>Performance environment sized like production.</td>
<td>Hypothetical workload H-1 to H-6 (not BKL figures)</td>
<td>Run k6/Locust profile from DOC-039; capture histograms.</td>
<td>Targets per NFR register met (all provisional until BKL approves).</td>
<td>Performance</td>
<td>High</td>
<td>Staging</td>
<td>Load test report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-001, NFR-010</td>
<td>TC-PERF-002</td>
<td>Performance: Burst: 20 arrivals within 10 min (H-2) (Track 21 PERF-02).</td>
<td>Performance environment sized like production.</td>
<td>Hypothetical workload H-1 to H-6 (not BKL figures)</td>
<td>Run k6/Locust profile from DOC-039; capture histograms.</td>
<td>Targets per NFR register met (all provisional until BKL approves).</td>
<td>Performance</td>
<td>High</td>
<td>Staging</td>
<td>Load test report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-003</td>
<td>TC-PERF-003</td>
<td>Performance: Staff concurrency (2-3 staff per center) (Track 21 PERF-03).</td>
<td>Performance environment sized like production.</td>
<td>Hypothetical workload H-1 to H-6 (not BKL figures)</td>
<td>Run k6/Locust profile from DOC-039; capture histograms.</td>
<td>Targets per NFR register met (all provisional until BKL approves).</td>
<td>Performance</td>
<td>High</td>
<td>Staging</td>
<td>Load test report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-006</td>
<td>TC-PERF-004</td>
<td>Performance: Dashboard latency (Track 21 PERF-04).</td>
<td>Performance environment sized like production.</td>
<td>Hypothetical workload H-1 to H-6 (not BKL figures)</td>
<td>Run k6/Locust profile from DOC-039; capture histograms.</td>
<td>Targets per NFR register met (all provisional until BKL approves).</td>
<td>Performance</td>
<td>High</td>
<td>Staging</td>
<td>Load test report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-005</td>
<td>TC-PERF-005</td>
<td>Performance: Search (Track 21 PERF-05).</td>
<td>Performance environment sized like production.</td>
<td>Hypothetical workload H-1 to H-6 (not BKL figures)</td>
<td>Run k6/Locust profile from DOC-039; capture histograms.</td>
<td>Targets per NFR register met (all provisional until BKL approves).</td>
<td>Performance</td>
<td>High</td>
<td>Staging</td>
<td>Load test report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-009</td>
<td>TC-PERF-006</td>
<td>Performance: Monthly report one center (Track 21 PERF-06).</td>
<td>Performance environment sized like production.</td>
<td>Hypothetical workload H-1 to H-6 (not BKL figures)</td>
<td>Run k6/Locust profile from DOC-039; capture histograms.</td>
<td>Targets per NFR register met (all provisional until BKL approves).</td>
<td>Performance</td>
<td>High</td>
<td>Staging</td>
<td>Load test report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-063</td>
<td>TC-PERF-007</td>
<td>Performance: Data growth (3 years online) (Track 21 PERF-07).</td>
<td>Performance environment sized like production.</td>
<td>Hypothetical workload H-1 to H-6 (not BKL figures)</td>
<td>Run k6/Locust profile from DOC-039; capture histograms.</td>
<td>Targets per NFR register met (all provisional until BKL approves).</td>
<td>Performance</td>
<td>High</td>
<td>Staging</td>
<td>Load test report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-010, NFR-063</td>
<td>TC-PERF-008</td>
<td>Performance: Many centers opening at the same time (H-5: 50 centers) (Track 21 PERF-08).</td>
<td>Performance environment sized like production.</td>
<td>Hypothetical workload H-1 to H-6 (not BKL figures)</td>
<td>Run k6/Locust profile from DOC-039; capture histograms.</td>
<td>Targets per NFR register met (all provisional until BKL approves).</td>
<td>Performance</td>
<td>High</td>
<td>Staging</td>
<td>Load test report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-018</td>
<td>TC-PERF-009</td>
<td>Performance: Soak test 10 h (Track 21 PERF-09).</td>
<td>Performance environment sized like production.</td>
<td>Hypothetical workload H-1 to H-6 (not BKL figures)</td>
<td>Run k6/Locust profile from DOC-039; capture histograms.</td>
<td>Targets per NFR register met (all provisional until BKL approves).</td>
<td>Performance</td>
<td>High</td>
<td>Staging</td>
<td>Load test report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-088, NFR-089</td>
<td>TC-PERF-010</td>
<td>Performance: Slow network (Track 21 PERF-10).</td>
<td>Performance environment sized like production.</td>
<td>Hypothetical workload H-1 to H-6 (not BKL figures)</td>
<td>Run k6/Locust profile from DOC-039; capture histograms.</td>
<td>Targets per NFR register met (all provisional until BKL approves).</td>
<td>Performance</td>
<td>High</td>
<td>Staging</td>
<td>Load test report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-080, TEST-010</td>
<td>TC-ACC-001</td>
<td>Accessibility: axe-core in CI: zero WCAG A/AA violations on staff screens.</td>
<td>Staff app in QA.</td>
<td>-</td>
<td>Execute per DOC-042 checklist.</td>
<td>Pass with no AA failure.</td>
<td>Accessibility</td>
<td>High</td>
<td>CI / QA</td>
<td>Audit report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-085, UX-026</td>
<td>TC-ACC-002</td>
<td>Accessibility: Keyboard-only operation of staff functions.</td>
<td>Staff app in QA.</td>
<td>-</td>
<td>Execute per DOC-042 checklist.</td>
<td>Pass with no AA failure.</td>
<td>Accessibility</td>
<td>High</td>
<td>CI / QA</td>
<td>Audit report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-080</td>
<td>TC-ACC-003</td>
<td>Accessibility: Focus visible and not obscured.</td>
<td>Staff app in QA.</td>
<td>-</td>
<td>Execute per DOC-042 checklist.</td>
<td>Pass with no AA failure.</td>
<td>Accessibility</td>
<td>High</td>
<td>CI / QA</td>
<td>Audit report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-081, UX-019</td>
<td>TC-ACC-004</td>
<td>Accessibility: Target size &gt;= 24 x 24 CSS px.</td>
<td>Staff app in QA.</td>
<td>-</td>
<td>Execute per DOC-042 checklist.</td>
<td>Pass with no AA failure.</td>
<td>Accessibility</td>
<td>High</td>
<td>CI / QA</td>
<td>Audit report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-080</td>
<td>TC-ACC-005</td>
<td>Accessibility: Contrast 4.5:1 text, 3:1 icons.</td>
<td>Staff app in QA.</td>
<td>-</td>
<td>Execute per DOC-042 checklist.</td>
<td>Pass with no AA failure.</td>
<td>Accessibility</td>
<td>High</td>
<td>CI / QA</td>
<td>Audit report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-083, UX-018</td>
<td>TC-ACC-006</td>
<td>Accessibility: Status never by colour alone.</td>
<td>Staff app in QA.</td>
<td>-</td>
<td>Execute per DOC-042 checklist.</td>
<td>Pass with no AA failure.</td>
<td>Accessibility</td>
<td>High</td>
<td>CI / QA</td>
<td>Audit report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-080</td>
<td>TC-ACC-007</td>
<td>Accessibility: NVDA screen reader pass.</td>
<td>Staff app in QA.</td>
<td>-</td>
<td>Execute per DOC-042 checklist.</td>
<td>Pass with no AA failure.</td>
<td>Accessibility</td>
<td>High</td>
<td>CI / QA</td>
<td>Audit report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-086, UX-027</td>
<td>TC-ACC-008</td>
<td>Accessibility: Bangla lang attribute and 200% resize.</td>
<td>Staff app in QA.</td>
<td>-</td>
<td>Execute per DOC-042 checklist.</td>
<td>Pass with no AA failure.</td>
<td>Accessibility</td>
<td>High</td>
<td>CI / QA</td>
<td>Audit report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-096, FR-097, FR-098, BR-ATT-032</td>
<td>TC-OFF-001</td>
<td>Offline scans are saved durably, show provisional outcomes and sync later.</td>
<td>Router unplugged 2 h.</td>
<td>15 synthetic students</td>
<td><p>1. Scan 20 times offline.</p>
<p>2. Reconnect.</p></td>
<td>Station shows 'Saved on station, waiting to send (n)'; sync starts within 60 s; server de-duplicates by ID and recalculates; changed sessions flagged (AC-32).</td>
<td>Recovery</td>
<td>Critical</td>
<td>HIL bench</td>
<td>Station log; DB export</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-097, SEC-004, DATA-023</td>
<td>TC-OFF-002</td>
<td>The cached roster holds only code mapping, internal ID, short display name and status.</td>
<td>-</td>
<td>-</td>
<td>1. Inspect IndexedDB on the station.</td>
<td>No other personal data present; persistence 'strict' requested and status shown.</td>
<td>Security / Review</td>
<td>High</td>
<td>QA</td>
<td>Storage dump</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-100, NFR-031</td>
<td>TC-OFF-003</td>
<td>Unsent scans older than 30 min while online raise an alert.</td>
<td>Sync blocked by test hook.</td>
<td>-</td>
<td>1. Block sync for 35 min.</td>
<td>Alert raised; staff banner shows count.</td>
<td>Integration</td>
<td>High</td>
<td>QA</td>
<td>Alert record</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-101</td>
<td>TC-OFF-004</td>
<td>Corrections are available only when online.</td>
<td>Staff device offline.</td>
<td>-</td>
<td>1. Attempt a correction.</td>
<td>Refused with 'Connect to make corrections'.</td>
<td>UI</td>
<td>Medium</td>
<td>QA</td>
<td>Screenshot</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>API-001, API-012, API-013, FR-111</td>
<td>TC-API-001</td>
<td>OpenAPI matches the running API and lists no IMS or external endpoints.</td>
<td>CI.</td>
<td>-</td>
<td><p>1. Validate OpenAPI against the running service.</p>
<p>2. Search for external-identifier, webhook or IMS paths.</p></td>
<td>Contract valid; none of the phase-two endpoints exposed.</td>
<td>Contract</td>
<td>High</td>
<td>CI</td>
<td>CI report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>API-002, API-008, API-009, API-015</td>
<td>TC-API-002</td>
<td>Errors use RFC 9457; lists paginate; versions and schema_version present.</td>
<td>-</td>
<td>-</td>
<td>1. Call invalid, unauthorised and list endpoints.</td>
<td>Problem+json bodies; cursor pagination; schema_version on events.</td>
<td>Contract</td>
<td>Medium</td>
<td>CI</td>
<td>CI report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>API-016, FR-112, FR-110, DATA-014</td>
<td>TC-API-003</td>
<td>Outbox rows are written in the same transaction; the external-identifier table exists but is unused.</td>
<td>-</td>
<td>-</td>
<td><p>1. Record a session.</p>
<p>2. Inspect outbox and external_identifier.</p></td>
<td>One outbox row per session event; external identifier table empty and not exposed.</td>
<td>Integration</td>
<td>Medium</td>
<td>CI</td>
<td>DB export</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>API-020, API-014</td>
<td>TC-API-004</td>
<td>Exports resource is role-gated; dormant integration scopes cannot be issued.</td>
<td>-</td>
<td>-</td>
<td><p>1. Request export without permission.</p>
<p>2. Try to create an integration client.</p></td>
<td>Both refused.</td>
<td>Security</td>
<td>Medium</td>
<td>QA</td>
<td>Test log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-106, NFR-077</td>
<td>TC-LOC-001</td>
<td>Every staff string exists in Bangla and English; language remembered per user.</td>
<td>-</td>
<td>String catalogue</td>
<td><p>1. Run string completeness check.</p>
<p>2. Switch language and sign in again.</p></td>
<td>100% coverage; preference remembered.</td>
<td>Localization</td>
<td>High</td>
<td>CI</td>
<td>Catalogue report</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>BIZ-003, BIZ-006, TEST-014</td>
<td>TC-UAT-001</td>
<td>UAT script: Instructor: afternoon live check-ins; fix missed check-out and wrong arrival; find last week; last month's figures zero mismatches vs paper.</td>
<td>Staging with synthetic data, then pilot under BKL rules.</td>
<td>Bangla and English scripts per DOC-038</td>
<td>Run by BKL people; Nimikh observes; record pass/fail, time, difficulty 1-5, comments.</td>
<td>Role approval record signed and stored with G5 evidence.</td>
<td>UAT</td>
<td>Critical</td>
<td>Staging / Pilot</td>
<td>Signed UAT sheet</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>BIZ-005, FR-057</td>
<td>TC-UAT-002</td>
<td>UAT script: Center manager: incomplete and unknown review; add and deactivate a student.</td>
<td>Staging with synthetic data, then pilot under BKL rules.</td>
<td>Bangla and English scripts per DOC-038</td>
<td>Run by BKL people; Nimikh observes; record pass/fail, time, difficulty 1-5, comments.</td>
<td>Role approval record signed and stored with G5 evidence.</td>
<td>UAT</td>
<td>Critical</td>
<td>Staging / Pilot</td>
<td>Signed UAT sheet</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>BIZ-010, FR-104</td>
<td>TC-UAT-003</td>
<td>UAT script: BKL administrator: users, roles, centers; audit trail for a disputed record.</td>
<td>Staging with synthetic data, then pilot under BKL rules.</td>
<td>Bangla and English scripts per DOC-038</td>
<td>Run by BKL people; Nimikh observes; record pass/fail, time, difficulty 1-5, comments.</td>
<td>Role approval record signed and stored with G5 evidence.</td>
<td>UAT</td>
<td>Critical</td>
<td>Staging / Pilot</td>
<td>Signed UAT sheet</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>BIZ-008, HW-020</td>
<td>TC-UAT-004</td>
<td>UAT script: IT personnel: replace computer and restore via runbook; configure a new scanner from stored settings.</td>
<td>Staging with synthetic data, then pilot under BKL rules.</td>
<td>Bangla and English scripts per DOC-038</td>
<td>Run by BKL people; Nimikh observes; record pass/fail, time, difficulty 1-5, comments.</td>
<td>Role approval record signed and stored with G5 evidence.</td>
<td>UAT</td>
<td>Critical</td>
<td>Staging / Pilot</td>
<td>Signed UAT sheet</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>TEST-015, OPS-028, BIZ-001, BIZ-011</td>
<td>TC-PIL-001</td>
<td>Pilot measure: Daily reconciliation of system against the paper record book.</td>
<td>Pilot center live with paper register in parallel.</td>
<td>Real pilot data under BKL rules</td>
<td>Designated person reconciles daily for 2 weeks then weekly; mismatches logged and explained.</td>
<td>Targets set by BKL after week-one baseline; non-negotiable: no confirmed scan lost; every correction audited.</td>
<td>Pilot</td>
<td>Critical</td>
<td>Pilot</td>
<td>Reconciliation log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>BIZ-009, BIZ-012</td>
<td>TC-PIL-002</td>
<td>Pilot measure: Month-end AB Report step using the monthly summary.</td>
<td>Pilot center live with paper register in parallel.</td>
<td>Real pilot data under BKL rules</td>
<td>Designated person reconciles daily for 2 weeks then weekly; mismatches logged and explained.</td>
<td>Targets set by BKL after week-one baseline; non-negotiable: no confirmed scan lost; every correction audited.</td>
<td>Pilot</td>
<td>Critical</td>
<td>Pilot</td>
<td>Reconciliation log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>BIZ-007, NFR-013, NFR-015</td>
<td>TC-PIL-003</td>
<td>Pilot measure: Pilot exit: zero confirmed scans lost; every correction has complete audit.</td>
<td>Pilot center live with paper register in parallel.</td>
<td>Real pilot data under BKL rules</td>
<td>Designated person reconciles daily for 2 weeks then weekly; mismatches logged and explained.</td>
<td>Targets set by BKL after week-one baseline; non-negotiable: no confirmed scan lost; every correction audited.</td>
<td>Pilot</td>
<td>Critical</td>
<td>Pilot</td>
<td>Reconciliation log</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-010</td>
<td>TC-FR-001</td>
<td>Verify FR-010: Reserved test code.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: functional test against acceptance criterion: A test-card scan updates 'Verified' status and appears in the device log; no session is created.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-013</td>
<td>TC-FR-002</td>
<td>Verify FR-013: Every scan logged as an immutable scan event.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: functional test against acceptance criterion: Each of the eleven outcomes is stored with its reason and is visible to authorized staff.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-027</td>
<td>TC-FR-003</td>
<td>Verify FR-027: Impossible durations.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: functional test against acceptance criterion: A departure recorded before the arrival is refused or flagged and excluded from monthly totals.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-030</td>
<td>TC-FR-004</td>
<td>Verify FR-030: Visit-level attendance.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: functional test against acceptance criterion: A student enrolled in Math and English who scans once in and once out has one session.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-039</td>
<td>TC-FR-005</td>
<td>Verify FR-039: Arrivals and departures feed.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: functional test against acceptance criterion: Every feed row shows status and source; corrected rows link to the correction.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-044</td>
<td>TC-FR-006</td>
<td>Verify FR-044: Corrections and activity views.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: functional test against acceptance criterion: An Instructor sees all three tabs for their center and none for other centers.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-069</td>
<td>TC-FR-007</td>
<td>Verify FR-069: Center record and settings.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: functional test against acceptance criterion: Changing the arrival guard at one center affects only that center and creates an audit record with old and new values.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-071</td>
<td>TC-FR-008</td>
<td>Verify FR-071: Individual staff accounts.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: functional test against acceptance criterion: Account creation requires a named person; no generic usernames are accepted by policy.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-078</td>
<td>TC-FR-009</td>
<td>Verify FR-078: Station enrolment.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: functional test against acceptance criterion: A revoked station cannot submit scans on its next request.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-079</td>
<td>TC-FR-010</td>
<td>Verify FR-079: Station heartbeat.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: functional test against acceptance criterion: Unplugging the station's network shows 'Not connected' on the staff screen within 60 s.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-083</td>
<td>TC-FR-011</td>
<td>Verify FR-083: Device list.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: functional test against acceptance criterion: The device list shows a station's clock offset after its last heartbeat.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-091</td>
<td>TC-FR-012</td>
<td>Verify FR-091: Head-office aggregate view.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: functional test against acceptance criterion: An HQ Viewer sees counts for assigned centers only and cannot open student names without approval.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>Phase 2 (not executed in phase one)</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-105</td>
<td>TC-FR-013</td>
<td>Verify FR-105: Paper fallback back-entry.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: functional test against acceptance criterion: Back-entering three rows that overlap one late-synced scan produces two new sessions and one keep-or-correct prompt.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>FR-113</td>
<td>TC-FR-014</td>
<td>Verify FR-113: Data subject requests.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: functional test against acceptance criterion: An access export for one student contains all their personal data and nothing about other students.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>FR-114</td>
<td>TC-FR-015</td>
<td>Verify FR-114: Consent reference.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: functional test against acceptance criterion: With the consent gate on, a student without a reference is rejected with staff reason 'consent missing'.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>BR-ATT-013</td>
<td>TC-BR-001</td>
<td>Verify BR-ATT-013: Impossible or negative duration.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: decision-table test of the rule as written.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>BR-ATT-028</td>
<td>TC-BR-002</td>
<td>Verify BR-ATT-028: Historical preservation.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: decision-table test of the rule as written.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>BR-ATT-033</td>
<td>TC-BR-003</td>
<td>Verify BR-ATT-033: Program ambiguity.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: decision-table test of the rule as written.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>BR-ATT-034</td>
<td>TC-BR-004</td>
<td>Verify BR-ATT-034: Rejected-scan logging.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: decision-table test of the rule as written.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>BR-ATT-035</td>
<td>TC-BR-005</td>
<td>Verify BR-ATT-035: Child feedback.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: decision-table test of the rule as written.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-002</td>
<td>TC-NFR-001</td>
<td>Verify NFR-002: Confirmation time when the station answers from its local queue.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Station timing logs and 30 fps video with network disconnected (target p95 &lt;= 0.3 s, p99 &lt;= 0.5 s).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-004</td>
<td>TC-NFR-002</td>
<td>Verify NFR-004: Database commit time for one scan transaction.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Database statement statistics under load test (target p95 &lt;= 50 ms, p99 &lt;= 150 ms).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-007</td>
<td>TC-NFR-003</td>
<td>Verify NFR-007: Staff screen interaction responsiveness (Interaction to Next Paint).</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Browser performance tooling on the slowest supported PC (target &lt;= 200 ms at p75).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-019</td>
<td>TC-NFR-004</td>
<td>Verify NFR-019: Cloud service availability during center operating hours.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: External synthetic scan every minute; monthly report (target &gt;= 99.5% per month (objective, not SLA, until pilot data)).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-020</td>
<td>TC-NFR-005</td>
<td>Verify NFR-020: Capture availability at the center (scanning possible).</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Station heartbeat and queue logs per center (target &gt;= 99% with offline-tolerant station and UPS).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-022</td>
<td>TC-NFR-006</td>
<td>Verify NFR-022: Planned maintenance.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Change calendar review (target Outside center hours with 48 h notice).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-023</td>
<td>TC-NFR-007</td>
<td>Verify NFR-023: Releases without downtime.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Release verification during synthetic scan load (target Zero-downtime rolling releases).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-025</td>
<td>TC-NFR-008</td>
<td>Verify NFR-025: Database synchronous commit.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Configuration audit (target Always on).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-029</td>
<td>TC-NFR-009</td>
<td>Verify NFR-029: Daily station-to-server reconciliation.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Automated daily reconciliation report (target Station sent count equals server received count daily).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-030</td>
<td>TC-NFR-010</td>
<td>Verify NFR-030: Offline capture.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Unplug router for 2 h test; pilot outage log (target Supported to the duration BKL approves (OQ-004)).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-032</td>
<td>TC-NFR-011</td>
<td>Verify NFR-032: Independent of IMS.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Architecture and configuration review (target No runtime dependency on IMS).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-035</td>
<td>TC-NFR-012</td>
<td>Verify NFR-035: Restore of one center's service after a P1 incident.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Incident records; drill (target &lt;= 4 business hours).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-036</td>
<td>TC-NFR-013</td>
<td>Verify NFR-036: Stations keep sent events for resend.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Configuration test; restore-and-resend drill (target 7 days).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-046</td>
<td>TC-NFR-014</td>
<td>Verify NFR-046: Named accounts and MFA for HQ, admin and support.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Account audit (target 100% of those accounts).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-048</td>
<td>TC-NFR-015</td>
<td>Verify NFR-048: Station least privilege.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Authorization matrix test (target Submit scans, heartbeat and read minimal roster only).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-050</td>
<td>TC-NFR-016</td>
<td>Verify NFR-050: Audit log of corrections, logins, exports and role changes.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Audit tests; UPDATE/DELETE refusal (target Append-only, 100% coverage).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-051</td>
<td>TC-NFR-017</td>
<td>Verify NFR-051: Encryption at rest.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Configuration audit (target Database, backups and exports).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-052</td>
<td>TC-NFR-018</td>
<td>Verify NFR-052: Vulnerability remediation.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Dependency and image scanning reports (target Critical &lt;= 7 days, High &lt;= 30 days).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-053</td>
<td>TC-NFR-019</td>
<td>Verify NFR-053: Verification standard.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: ASVS checklist review before G4 (target OWASP ASVS 5.0 Level 1 all; Level 2 for authentication, session, access control and logging).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-054</td>
<td>TC-NFR-020</td>
<td>Verify NFR-054: Independent penetration test before national rollout.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Third-party report (target Zero open High or Critical findings).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-055</td>
<td>TC-NFR-021</td>
<td>Verify NFR-055: Only authorized staff correct attendance.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Role x action tests (target 100%).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-057</td>
<td>TC-NFR-022</td>
<td>Verify NFR-057: Guardian consent recorded before scanning (if BKL approves gate).</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Data check report (target Zero scannable students without consent reference).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-058</td>
<td>TC-NFR-023</td>
<td>Verify NFR-058: No profiling or third-party tracking.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Code and network review (target Zero tracking scripts; no profiling features).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-060</td>
<td>TC-NFR-024</td>
<td>Verify NFR-060: Retention and deletion jobs.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Job reports (target Run on BKL-approved schedule).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-061</td>
<td>TC-NFR-025</td>
<td>Verify NFR-061: Data subject access and deletion handling.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Request log (target &lt;= 30 days).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-062</td>
<td>TC-NFR-026</td>
<td>Verify NFR-062: Hosting location consistent with law.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Counsel opinion on file (target Counsel sign-off before production data).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-064</td>
<td>TC-NFR-027</td>
<td>Verify NFR-064: Storage alert.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Monitoring configuration test (target Alert at 70% of allocated storage).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-065</td>
<td>TC-NFR-028</td>
<td>Verify NFR-065: Center ID on every record.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Schema review (target 100% of business rows).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-066</td>
<td>TC-NFR-029</td>
<td>Verify NFR-066: Scaling triggers.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Monthly capacity review (target p95 breach 2 weeks, DB CPU &gt; 60% at peak, or &gt; 100 centers triggers review).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-067</td>
<td>TC-NFR-030</td>
<td>Verify NFR-067: Touches needed per scan.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Station design review; usability observation (target Zero).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-075</td>
<td>TC-NFR-031</td>
<td>Verify NFR-075: Staff learnability.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Staff usability round 1 (target &gt;= 4 of 5 staff complete 5 core tasks after a 30-minute walkthrough).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-076</td>
<td>TC-NFR-032</td>
<td>Verify NFR-076: Corrections reviewable and reversible.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Correction tests (target 100%).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-078</td>
<td>TC-NFR-033</td>
<td>Verify NFR-078: Consistent navigation.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Design review (target Same navigation on all staff screens).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-079</td>
<td>TC-NFR-034</td>
<td>Verify NFR-079: Screen sizes.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Responsive tests (target Staff UI usable at 1366x768 and on a 10-inch tablet).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-082</td>
<td>TC-NFR-035</td>
<td>Verify NFR-082: Station touch targets (if any are ever added).</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Design review (target &gt;= 44x44 px).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-087</td>
<td>TC-NFR-036</td>
<td>Verify NFR-087: Release passes the supported-configuration matrix.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Pairwise compatibility tests (DOC-035) (target 100% of supported configurations (after device survey)).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-090</td>
<td>TC-NFR-037</td>
<td>Verify NFR-090: Scanner replacement.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Replacement drill (target &lt; 30 min, no code change).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-092</td>
<td>TC-NFR-038</td>
<td>Verify NFR-092: Updates reach stations without center action.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Release verification; fleet board (target 100% of stations on the release channel).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-093</td>
<td>TC-NFR-039</td>
<td>Verify NFR-093: Rollback time.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Rollback rehearsal in staging (target &lt;= 15 min).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-094</td>
<td>TC-NFR-040</td>
<td>Verify NFR-094: Outdated stations blocked from submitting incompatible data.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Version-skew test (target Blocked with clear message).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-095</td>
<td>TC-NFR-041</td>
<td>Verify NFR-095: Per-center configuration versioned and audited.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Audit check (target 100% of changes).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-096</td>
<td>TC-NFR-042</td>
<td>Verify NFR-096: 'Copy diagnostics' on the station (version, browser, persistence, queue depth, last 20 outcomes, no names).</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Support drill (target Available on every station).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-097</td>
<td>TC-NFR-043</td>
<td>Verify NFR-097: Automated tests on every change.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: CI records (target 100% of merges run the core suite).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-098</td>
<td>TC-NFR-044</td>
<td>Verify NFR-098: API-ready: published specification before rollout.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: CI contract test (target OpenAPI published and validated).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-099</td>
<td>TC-NFR-045</td>
<td>Verify NFR-099: Operational runbooks.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Runbook review and drills (target Station swap, scanner swap, restore, outage communication).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-100</td>
<td>TC-NFR-046</td>
<td>Verify NFR-100: Structured logs without personal data.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Log sampling (target 100% of log lines).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-101</td>
<td>TC-NFR-047</td>
<td>Verify NFR-101: Error alerting.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Alert test (target Alert within 15 min of error spike).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-102</td>
<td>TC-NFR-048</td>
<td>Verify NFR-102: External health check.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Monitoring configuration test (target Every 1 min; alert within 5 min).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-103</td>
<td>TC-NFR-049</td>
<td>Verify NFR-103: Synthetic scan during operating hours.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Monitoring records (target Every 5 min).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-104</td>
<td>TC-NFR-050</td>
<td>Verify NFR-104: Station heartbeat.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Heartbeat records (target Every 60 s).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-105</td>
<td>TC-NFR-051</td>
<td>Verify NFR-105: Silent-station alert.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Silence test (target After 10 min without scans during a class session (per center)).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-106</td>
<td>TC-NFR-052</td>
<td>Verify NFR-106: Unsent scans alert.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Blocked-sync test (target Oldest unsent &gt; 30 min).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-107</td>
<td>TC-NFR-053</td>
<td>Verify NFR-107: Backup alerts.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Backup failure test (target Within 1 h of failure).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>NFR-108</td>
<td>TC-NFR-054</td>
<td>Verify NFR-108: Latency histograms per center.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Monitoring dashboard (target Daily p50/p95/p99).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>NFR-109</td>
<td>TC-NFR-055</td>
<td>Verify NFR-109: Audit retention protected from edit.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Retention configuration review after counsel decision (target 3 years provisional (Track 20) vs 5 years (Track 19): open question OQ-016).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>UX-014</td>
<td>TC-UX-001</td>
<td>Verify UX-014: Side-panel correction.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Staff usability task T3.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>UX-015</td>
<td>TC-UX-002</td>
<td>Verify UX-015: No modal pop-ups for live events.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: UI review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>UX-016</td>
<td>TC-UX-003</td>
<td>Verify UX-016: Plain words and one primary action.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Content review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>UX-017</td>
<td>TC-UX-004</td>
<td>Verify UX-017: Unambiguous times.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: UI review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>UX-020</td>
<td>TC-UX-005</td>
<td>Verify UX-020: Screen sizes and phone use.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Responsive tests.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>UX-021</td>
<td>TC-UX-006</td>
<td>Verify UX-021: Honest offline state.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Offline test.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>UX-024</td>
<td>TC-UX-007</td>
<td>Verify UX-024: Assisted path equal to self-scan.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: UAT script.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>UX-025</td>
<td>TC-UX-008</td>
<td>Verify UX-025: Accessible authentication.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Accessibility test.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>UX-028</td>
<td>TC-UX-009</td>
<td>Verify UX-028: Staff error messages.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Content review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>UX-029</td>
<td>TC-UX-010</td>
<td>Verify UX-029: Quick guide.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Training review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>DATA-001</td>
<td>TC-DATA-001</td>
<td>Verify DATA-001: Four data layers.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Schema review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>DATA-002</td>
<td>TC-DATA-002</td>
<td>Verify DATA-002: Internal student ID.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Schema review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>DATA-005</td>
<td>TC-DATA-003</td>
<td>Verify DATA-005: Raw scan event.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Schema review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>DATA-006</td>
<td>TC-DATA-004</td>
<td>Verify DATA-006: Attendance event.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Constraint tests.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>DATA-007</td>
<td>TC-DATA-005</td>
<td>Verify DATA-007: Derived session.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Rebuild-and-compare test.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>DATA-008</td>
<td>TC-DATA-006</td>
<td>Verify DATA-008: Correction record.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Schema review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>DATA-016</td>
<td>TC-DATA-007</td>
<td>Verify DATA-016: Versioned configuration.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Audit tests.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>DATA-017</td>
<td>TC-DATA-008</td>
<td>Verify DATA-017: Device record.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Schema review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>DATA-018</td>
<td>TC-DATA-009</td>
<td>Verify DATA-018: Rejected scan log.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Log review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>DATA-019</td>
<td>TC-DATA-010</td>
<td>Verify DATA-019: Retention configuration.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Job tests.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>DATA-020</td>
<td>TC-DATA-011</td>
<td>Verify DATA-020: Change metadata.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Schema review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>DATA-022</td>
<td>TC-DATA-012</td>
<td>Verify DATA-022: Consent reference.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Data check.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>HW-006</td>
<td>TC-HW-017</td>
<td>Verify HW-006: Station screen.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Commissioning check.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>HW-010</td>
<td>TC-HW-018</td>
<td>Verify HW-010: Laser and light safety.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Specification review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>HW-013</td>
<td>TC-HW-019</td>
<td>Verify HW-013: Approved configuration record.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Document check.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>HW-014</td>
<td>TC-HW-020</td>
<td>Verify HW-014: Staff devices.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Compatibility test.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>HW-015</td>
<td>TC-HW-021</td>
<td>Verify HW-015: Network.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Network test.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>HW-017</td>
<td>TC-HW-022</td>
<td>Verify HW-017: Optional Web Serial mode.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Bench test.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>HW-018</td>
<td>TC-HW-023</td>
<td>Verify HW-018: Companion agent trigger.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Pilot review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>HW-019</td>
<td>TC-HW-024</td>
<td>Verify HW-019: Maintenance.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Maintenance log.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>SEC-014</td>
<td>TC-SEC-021</td>
<td>Verify SEC-014: MFA for all center leads.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Security test plan (DOC-040).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>SEC-016</td>
<td>TC-SEC-022</td>
<td>Verify SEC-016: Idempotency and duplicate window.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Security test plan (DOC-040).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>SEC-018</td>
<td>TC-SEC-023</td>
<td>Verify SEC-018: Versioned API with schema validation.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Security test plan (DOC-040).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>SEC-019</td>
<td>TC-SEC-024</td>
<td>Verify SEC-019: Database on private network, least privilege, encryption at rest.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Security test plan (DOC-040).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>SEC-020</td>
<td>TC-SEC-025</td>
<td>Verify SEC-020: Row-level security.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Security test plan (DOC-040).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>SEC-023</td>
<td>TC-SEC-026</td>
<td>Verify SEC-023: WAF or edge rate limiting.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Security test plan (DOC-040).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>SEC-024</td>
<td>TC-SEC-027</td>
<td>Verify SEC-024: Workstation baseline: supported OS, auto updates, endpoint protection, no admin rights.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Security test plan (DOC-040).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>SEC-025</td>
<td>TC-SEC-028</td>
<td>Verify SEC-025: Full-disk encryption on center PCs.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Security test plan (DOC-040).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>SEC-027</td>
<td>TC-SEC-029</td>
<td>Verify SEC-027: Monthly restore test.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Security test plan (DOC-040).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>SEC-033</td>
<td>TC-SEC-030</td>
<td>Verify SEC-033: SIEM and ISO/IEC 27001 alignment.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Security test plan (DOC-040).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>SEC-034</td>
<td>TC-SEC-031</td>
<td>Verify SEC-034: Passkeys for all staff; signed scanner identity.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Security test plan (DOC-040).</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>SEC-035</td>
<td>TC-SEC-032</td>
<td>Verify SEC-035: Guardian consent.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Counsel sign-off; data check.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>SEC-036</td>
<td>TC-SEC-033</td>
<td>Verify SEC-036: Transparency notice.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Notice review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>SEC-037</td>
<td>TC-SEC-034</td>
<td>Verify SEC-037: Data subject rights.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Request drill.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>SEC-038</td>
<td>TC-SEC-035</td>
<td>Verify SEC-038: No profiling or tracking.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Code review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>SEC-040</td>
<td>TC-SEC-036</td>
<td>Verify SEC-040: Data processing agreement.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Contract check.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>SEC-041</td>
<td>TC-SEC-037</td>
<td>Verify SEC-041: Hosting location approval.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Counsel opinion.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>SEC-042</td>
<td>TC-SEC-038</td>
<td>Verify SEC-042: No production data in test.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Environment audit.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>SEC-043</td>
<td>TC-SEC-039</td>
<td>Verify SEC-043: Present list exposure.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Commissioning check.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>OPS-001</td>
<td>TC-OPS-001</td>
<td>Verify OPS-001: Environments.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Environment audit.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>OPS-002</td>
<td>TC-OPS-002</td>
<td>Verify OPS-002: CI/CD.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Pipeline review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>OPS-003</td>
<td>TC-OPS-003</td>
<td>Verify OPS-003: Safe migrations.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Rehearsal in staging.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>OPS-004</td>
<td>TC-OPS-004</td>
<td>Verify OPS-004: Release rules.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Release checklist.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>OPS-005</td>
<td>TC-OPS-005</td>
<td>Verify OPS-005: Maintenance windows.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Change calendar.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>OPS-006</td>
<td>TC-OPS-006</td>
<td>Verify OPS-006: Symptom-based alerting.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Alert review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>OPS-007</td>
<td>TC-OPS-007</td>
<td>Verify OPS-007: External checks.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Monitoring test.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>OPS-009</td>
<td>TC-OPS-008</td>
<td>Verify OPS-009: Restore testing.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Drill records.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>OPS-011</td>
<td>TC-OPS-009</td>
<td>Verify OPS-011: Log retention.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Log review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>OPS-013</td>
<td>TC-OPS-010</td>
<td>Verify OPS-013: Patching.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Patch log.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>OPS-014</td>
<td>TC-OPS-011</td>
<td>Verify OPS-014: Certificates and DNS.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Monitoring test.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>OPS-015</td>
<td>TC-OPS-012</td>
<td>Verify OPS-015: Station updates.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Release verification.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>OPS-016</td>
<td>TC-OPS-013</td>
<td>Verify OPS-016: Fallback and back-entry.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Fallback drill.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>OPS-017</td>
<td>TC-OPS-014</td>
<td>Verify OPS-017: Opening and closing checks.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Center checklist audit.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>OPS-018</td>
<td>TC-OPS-015</td>
<td>Verify OPS-018: Support model.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Contract review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>OPS-019</td>
<td>TC-OPS-016</td>
<td>Verify OPS-019: No single person.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Rota review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>OPS-020</td>
<td>TC-OPS-017</td>
<td>Verify OPS-020: Station diagnostics.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Support drill.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>OPS-021</td>
<td>TC-OPS-018</td>
<td>Verify OPS-021: Daily integrity checks.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Report review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>OPS-022</td>
<td>TC-OPS-019</td>
<td>Verify OPS-022: Monthly service report.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Report review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>OPS-023</td>
<td>TC-OPS-020</td>
<td>Verify OPS-023: Competence sign-off.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Training records.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>OPS-024</td>
<td>TC-OPS-021</td>
<td>Verify OPS-024: Commissioning record.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Record check.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>OPS-025</td>
<td>TC-OPS-022</td>
<td>Verify OPS-025: Site survey.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Survey record.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>OPS-026</td>
<td>TC-OPS-023</td>
<td>Verify OPS-026: Access review.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Review record.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>OPS-027</td>
<td>TC-OPS-024</td>
<td>Verify OPS-027: Retention jobs.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Job reports.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>TEST-001</td>
<td>TC-TEST-001</td>
<td>Verify TEST-001: Requirement coverage.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: RTM coverage report.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>TEST-002</td>
<td>TC-TEST-002</td>
<td>Verify TEST-002: Unconfirmed rules.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: RTM review.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>TEST-003</td>
<td>TC-TEST-003</td>
<td>Verify TEST-003: Core regression every build.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: CI records.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>TEST-004</td>
<td>TC-TEST-004</td>
<td>Verify TEST-004: Full suite before gates.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Gate evidence.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>TEST-009</td>
<td>TC-TEST-005</td>
<td>Verify TEST-009: Staff usability rounds.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Round reports.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>TEST-011</td>
<td>TC-TEST-006</td>
<td>Verify TEST-011: Performance workloads.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Load test report.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="even">
<td>TEST-013</td>
<td>TC-TEST-007</td>
<td>Verify TEST-013: Security verification.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Security report.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
<tr class="odd">
<td>TEST-016</td>
<td>TC-TEST-008</td>
<td>Verify TEST-016: Synthetic test data.</td>
<td>Environment per DOC-035.</td>
<td>Synthetic data</td>
<td>Verification method: Environment audit.</td>
<td>Requirement satisfied as written; evidence filed in the RTM.</td>
<td>Verification</td>
<td>Medium</td>
<td>QA</td>
<td>RTM evidence link</td>
<td>Not run</td>
<td>-</td>
</tr>
</tbody>
</table>

# 5. Detailed scenario specifications

Full specifications of the realistic scenario tests the brief asks for: children scanning real worksheets, staff correcting attendance, hardware failures, computer restarts and data preservation *\[Source: Track 21, page 33-38, Section Sample test cases\]*.

### TC-ARR-001 A first valid scan creates exactly one arrival and an Open session.

<table>
<colgroup>
<col style="width: 23%" />
<col style="width: 76%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Requirement IDs</strong></th>
<th>FR-018, BR-ATT-005, FR-001, BIZ-001</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Test objective</strong></td>
<td>A first valid scan creates exactly one arrival and an Open session.</td>
</tr>
<tr class="even">
<td><strong>Preconditions</strong></td>
<td>Station enrolled at C-01 and Ready; S-1001 has no session today.</td>
</tr>
<tr class="odd">
<td><strong>Test data</strong></td>
<td>Synthetic student S-1001 (display name 'Rina'), Active, home center C-01, credential code TEST-QR-1001</td>
</tr>
<tr class="even">
<td><strong>Steps</strong></td>
<td><p>1. Child presents TEST-QR-1001 at 4:05 PM.</p>
<p>2. Observe station.</p>
<p>3. Query sessions for S-1001.</p></td>
</tr>
<tr class="odd">
<td><strong>Expected result</strong></td>
<td>Station shows the 'You're in' family with short display name for about 3 s; one Open session with arrival 4:05 PM (within 2 s of noted time); one scan event outcome 'Arrival accepted'.</td>
</tr>
<tr class="even">
<td><strong>Test type</strong></td>
<td>Integration / E2E</td>
</tr>
<tr class="odd">
<td><strong>Priority</strong></td>
<td>Critical</td>
</tr>
<tr class="even">
<td><strong>Test environment</strong></td>
<td>QA</td>
</tr>
<tr class="odd">
<td><strong>Evidence</strong></td>
<td>Screen video at 30 fps; database query export of raw_scan_event and attendance_session rows</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>Not run</td>
</tr>
<tr class="odd">
<td><strong>Defect reference</strong></td>
<td>-</td>
</tr>
<tr class="even">
<td><strong>Source</strong></td>
<td><em>[Source: Track 9, page 62-66, Section AC-01 to AC-33]</em> <em>[Source: Track 21, page 33-38, Section Sample test cases]</em></td>
</tr>
</tbody>
</table>

### TC-ARR-002 An arrival appears in the staff present list.

| **Requirement IDs**  | FR-037, BR-ATT-006, FR-036                                                                             |
|----------------------|--------------------------------------------------------------------------------------------------------|
| **Test objective**   | An arrival appears in the staff present list.                                                          |
| **Preconditions**    | TC-ARR-001 completed; staff dashboard open.                                                            |
| **Test data**        | Synthetic student S-1001 (display name 'Rina'), Active, home center C-01, credential code TEST-QR-1001 |
| **Steps**            | 1\. Watch the 'In the center now' table after the scan.                                                |
| **Expected result**  | S-1001 listed with arrival time and live elapsed time within 5 s p95 (NFR-006).                        |
| **Test type**        | E2E                                                                                                    |
| **Priority**         | Critical                                                                                               |
| **Test environment** | QA                                                                                                     |
| **Evidence**         | Screen recording with clock overlay                                                                    |
| **Result**           | Not run                                                                                                |
| **Defect reference** | \-                                                                                                     |
| **Source**           | *\[Source: Track 12, page 33-35, Section RR-01 to RR-03\]*                                             |

### TC-DEP-001 A scan after the arrival guard closes the session and calculates the stay.

<table>
<colgroup>
<col style="width: 23%" />
<col style="width: 76%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Requirement IDs</strong></th>
<th>FR-020, BR-ATT-008, BR-ATT-012</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Test objective</strong></td>
<td>A scan after the arrival guard closes the session and calculates the stay.</td>
</tr>
<tr class="even">
<td><strong>Preconditions</strong></td>
<td>S-1001 Open since 4:05:00 PM.</td>
</tr>
<tr class="odd">
<td><strong>Test data</strong></td>
<td>Synthetic student S-1001 (display name 'Rina'), Active, home center C-01, credential code TEST-QR-1001</td>
</tr>
<tr class="even">
<td><strong>Steps</strong></td>
<td><p>1. Scan TEST-QR-1001 at 4:52:00 PM.</p>
<p>2. Check station and staff screen.</p></td>
</tr>
<tr class="odd">
<td><strong>Expected result</strong></td>
<td>Departure recorded; session Closed; staff screen shows stay 47 min; child screen shows the 'Goodbye' family only, with no duration or time (uses provisional parameter; re-baseline when BKL confirms, TEST-002).</td>
</tr>
<tr class="even">
<td><strong>Test type</strong></td>
<td>Integration / E2E</td>
</tr>
<tr class="odd">
<td><strong>Priority</strong></td>
<td>Critical</td>
</tr>
<tr class="even">
<td><strong>Test environment</strong></td>
<td>QA</td>
</tr>
<tr class="odd">
<td><strong>Evidence</strong></td>
<td>Screen video at 30 fps; database query export of raw_scan_event and attendance_session rows</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>Not run</td>
</tr>
<tr class="odd">
<td><strong>Defect reference</strong></td>
<td>-</td>
</tr>
<tr class="even">
<td><strong>Source</strong></td>
<td><em>[Source: Track 9, page 62-66, Section AC-01 to AC-33]</em> <em>[Source: Track 13, page 36-38, Section AC-17]</em></td>
</tr>
</tbody>
</table>

### TC-DEP-002 Arrival and departure pair by student even when two different codes of the same 

<table>
<colgroup>
<col style="width: 23%" />
<col style="width: 76%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Requirement IDs</strong></th>
<th>FR-020, BR-ATT-009, FR-067</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Test objective</strong></td>
<td>Arrival and departure pair by student even when two different codes of the same student are used.</td>
</tr>
<tr class="even">
<td><strong>Preconditions</strong></td>
<td>S-1001 holds two Active codes (Math and English).</td>
</tr>
<tr class="odd">
<td><strong>Test data</strong></td>
<td>Synthetic student S-1001 (display name 'Rina'), Active, home center C-01, credential code TEST-QR-1001; second code TEST-QR-1001E</td>
</tr>
<tr class="even">
<td><strong>Steps</strong></td>
<td><p>1. Arrive with the Math code.</p>
<p>2. After the guard, depart with the English code.</p></td>
</tr>
<tr class="odd">
<td><strong>Expected result</strong></td>
<td>One session Closed; departure paired with the arrival (AC-10).</td>
</tr>
<tr class="even">
<td><strong>Test type</strong></td>
<td>Integration</td>
</tr>
<tr class="odd">
<td><strong>Priority</strong></td>
<td>High</td>
</tr>
<tr class="even">
<td><strong>Test environment</strong></td>
<td>QA</td>
</tr>
<tr class="odd">
<td><strong>Evidence</strong></td>
<td>Screen video at 30 fps; database query export of raw_scan_event and attendance_session rows</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>Not run</td>
</tr>
<tr class="odd">
<td><strong>Defect reference</strong></td>
<td>-</td>
</tr>
<tr class="even">
<td><strong>Source</strong></td>
<td><em>[Source: Track 9, page 62-66, Section AC-01 to AC-33]</em></td>
</tr>
</tbody>
</table>

### TC-DEP-003 Durations display in whole minutes rounded down and totals sum raw seconds.

<table>
<colgroup>
<col style="width: 23%" />
<col style="width: 76%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Requirement IDs</strong></th>
<th>BR-ATT-012, FR-108, FR-020</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Test objective</strong></td>
<td>Durations display in whole minutes rounded down and totals sum raw seconds.</td>
</tr>
<tr class="even">
<td><strong>Preconditions</strong></td>
<td>Session 4:05:10 PM to 5:12:59 PM.</td>
</tr>
<tr class="odd">
<td><strong>Test data</strong></td>
<td>Synthetic student S-1001 (display name 'Rina'), Active, home center C-01, credential code TEST-QR-1001</td>
</tr>
<tr class="even">
<td><strong>Steps</strong></td>
<td><p>1. Open session detail.</p>
<p>2. Open monthly summary with two sessions of 59 min 59 s each.</p></td>
</tr>
<tr class="odd">
<td><strong>Expected result</strong></td>
<td>Detail shows 1 h 07 min; monthly total is computed from raw seconds (1 h 59 min), not from rounded minutes (AC-14).</td>
</tr>
<tr class="even">
<td><strong>Test type</strong></td>
<td>Unit / Integration</td>
</tr>
<tr class="odd">
<td><strong>Priority</strong></td>
<td>High</td>
</tr>
<tr class="even">
<td><strong>Test environment</strong></td>
<td>CI</td>
</tr>
<tr class="odd">
<td><strong>Evidence</strong></td>
<td>Unit test log; screenshot</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>Not run</td>
</tr>
<tr class="odd">
<td><strong>Defect reference</strong></td>
<td>-</td>
</tr>
<tr class="even">
<td><strong>Source</strong></td>
<td><em>[Source: Track 9, page 62-66, Section AC-01 to AC-33]</em> <em>[Source: Track 9, page 19, Section Duration]</em></td>
</tr>
</tbody>
</table>

### TC-DUP-001 A repeat scan within the arrival guard is an ignored repeat, not a departure.

| **Requirement IDs**  | FR-019, BR-ATT-007, NFR-012                                                                                                                                                         |
|----------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | A repeat scan within the arrival guard is an ignored repeat, not a departure.                                                                                                       |
| **Preconditions**    | S-1001 arrived 4:05:00 PM; arrival guard 5 min.                                                                                                                                     |
| **Test data**        | Synthetic student S-1001 (display name 'Rina'), Active, home center C-01, credential code TEST-QR-1001                                                                              |
| **Steps**            | 1\. Scan again at 4:05:40 PM.                                                                                                                                                       |
| **Expected result**  | No departure; outcome 'Ignored repeat' logged and visible to staff; child sees 'Already done' family (uses provisional parameter; re-baseline when BKL confirms, TEST-002) (AC-03). |
| **Test type**        | Integration                                                                                                                                                                         |
| **Priority**         | Critical                                                                                                                                                                            |
| **Test environment** | QA                                                                                                                                                                                  |
| **Evidence**         | Screen video at 30 fps; database query export of raw_scan_event and attendance_session rows                                                                                         |
| **Result**           | Not run                                                                                                                                                                             |
| **Defect reference** | \-                                                                                                                                                                                  |
| **Source**           | *\[Source: Track 9, page 62-66, Section AC-01 to AC-33\]* *\[Source: Track 21, page 33-38, Section Sample test cases\]*                                                             |

### TC-DUP-002 A scan within the departure guard after a departure is an ignored repeat.

| **Requirement IDs**  | FR-021, BR-ATT-010                                                                                                                                                |
|----------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | A scan within the departure guard after a departure is an ignored repeat.                                                                                         |
| **Preconditions**    | S-1001 departed 4:52:00 PM; departure guard 2 min.                                                                                                                |
| **Test data**        | Synthetic student S-1001 (display name 'Rina'), Active, home center C-01, credential code TEST-QR-1001                                                            |
| **Steps**            | 1\. Scan again at 4:53:00 PM.                                                                                                                                     |
| **Expected result**  | No new arrival; 'Ignored repeat' logged; staff may void the departure if it was accidental (uses provisional parameter; re-baseline when BKL confirms, TEST-002). |
| **Test type**        | Integration                                                                                                                                                       |
| **Priority**         | Critical                                                                                                                                                          |
| **Test environment** | QA                                                                                                                                                                |
| **Evidence**         | Screen video at 30 fps; database query export of raw_scan_event and attendance_session rows                                                                       |
| **Result**           | Not run                                                                                                                                                           |
| **Defect reference** | \-                                                                                                                                                                |
| **Source**           | *\[Source: Track 9, page 62-66, Section AC-01 to AC-33\]*                                                                                                         |

### TC-DUP-003 Capture-side debounce suppresses a double read within about 2 s.

| **Requirement IDs**  | FR-023, BR-ATT-016                                                                                                                                          |
|----------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Capture-side debounce suppresses a double read within about 2 s.                                                                                            |
| **Preconditions**    | Station Ready.                                                                                                                                              |
| **Test data**        | Synthetic student S-1001 (display name 'Rina'), Active, home center C-01, credential code TEST-QR-1001                                                      |
| **Steps**            | 1\. Inject the same value twice at 4:05:00.0 and 4:05:00.8 at the same station.                                                                             |
| **Expected result**  | One scan processed; second recorded as 'Suppressed: debounce' in station log (uses provisional parameter; re-baseline when BKL confirms, TEST-002) (AC-17). |
| **Test type**        | Component                                                                                                                                                   |
| **Priority**         | Critical                                                                                                                                                    |
| **Test environment** | CI                                                                                                                                                          |
| **Evidence**         | Station log export                                                                                                                                          |
| **Result**           | Not run                                                                                                                                                     |
| **Defect reference** | \-                                                                                                                                                          |
| **Source**           | *\[Source: Track 9, page 62-66, Section AC-01 to AC-33\]*                                                                                                   |

### TC-DUP-004 A retried submission with the same event ID creates no second record.

<table>
<colgroup>
<col style="width: 23%" />
<col style="width: 76%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Requirement IDs</strong></th>
<th>FR-024, BR-ATT-017, API-004, NFR-014</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Test objective</strong></td>
<td>A retried submission with the same event ID creates no second record.</td>
</tr>
<tr class="even">
<td><strong>Preconditions</strong></td>
<td>Network proxy able to drop the first response.</td>
</tr>
<tr class="odd">
<td><strong>Test data</strong></td>
<td>Synthetic student S-1001 (display name 'Rina'), Active, home center C-01, credential code TEST-QR-1001</td>
</tr>
<tr class="even">
<td><strong>Steps</strong></td>
<td><p>1. Submit scan with event ID E1.</p>
<p>2. Drop the response.</p>
<p>3. Station retries with E1 and the same Idempotency-Key.</p></td>
</tr>
<tr class="odd">
<td><strong>Expected result</strong></td>
<td>Server returns the original outcome; exactly one scan event and one attendance event exist (AC-18).</td>
</tr>
<tr class="even">
<td><strong>Test type</strong></td>
<td>Integration</td>
</tr>
<tr class="odd">
<td><strong>Priority</strong></td>
<td>Critical</td>
</tr>
<tr class="even">
<td><strong>Test environment</strong></td>
<td>CI</td>
</tr>
<tr class="odd">
<td><strong>Evidence</strong></td>
<td>API trace; DB row counts</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>Not run</td>
</tr>
<tr class="odd">
<td><strong>Defect reference</strong></td>
<td>-</td>
</tr>
<tr class="even">
<td><strong>Source</strong></td>
<td><em>[Source: Track 9, page 62-66, Section AC-01 to AC-33]</em> <em>[Source: Track 21, page 18-20, Section INT-02]</em></td>
</tr>
</tbody>
</table>

### TC-DUP-005 Two stations scanning the same student within one second produce one arrival.

| **Requirement IDs**  | FR-025, DATA-011, FR-007                                                                                                          |
|----------------------|-----------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Two stations scanning the same student within one second produce one arrival.                                                     |
| **Preconditions**    | Two stations enrolled at C-01.                                                                                                    |
| **Test data**        | Synthetic student S-1001 (display name 'Rina'), Active, home center C-01, credential code TEST-QR-1001                            |
| **Steps**            | 1\. Fire the same code from station A and B within 1 s.                                                                           |
| **Expected result**  | Exactly one Open session; the other scan resolves as 'Ignored repeat' or 'already recorded'; partial unique index never violated. |
| **Test type**        | Integration / HIL                                                                                                                 |
| **Priority**         | Critical                                                                                                                          |
| **Test environment** | HIL bench                                                                                                                         |
| **Evidence**         | DB constraint log; API trace                                                                                                      |
| **Result**           | Not run                                                                                                                           |
| **Defect reference** | \-                                                                                                                                |
| **Source**           | *\[Source: Track 21, page 8-10, Section Concurrency\]* *\[Source: Track 17, page 31-33, Section Duplicates\]*                     |

### TC-DUP-006 A reused Idempotency-Key with a different payload is refused.

| **Requirement IDs**  | API-004, FR-024                                                     |
|----------------------|---------------------------------------------------------------------|
| **Test objective**   | A reused Idempotency-Key with a different payload is refused.       |
| **Preconditions**    | API test client.                                                    |
| **Test data**        | Key K1 used for TEST-QR-1001                                        |
| **Steps**            | 1\. POST /api/v1/scans with K1 and a different code value.          |
| **Expected result**  | 422 problem response 'idempotency-key-mismatch'; no record created. |
| **Test type**        | Integration (API)                                                   |
| **Priority**         | High                                                                |
| **Test environment** | CI                                                                  |
| **Evidence**         | Contract test report                                                |
| **Result**           | Not run                                                             |
| **Defect reference** | \-                                                                  |
| **Source**           | *\[Source: Track 18, page 19-21, Section Idempotency\]*             |

### TC-UNK-001 An unknown code creates no attendance and shows a calm Ask-your-teacher message.

| **Requirement IDs**  | FR-014, BR-ATT-001, NFR-011, UX-003                                                                                                                                     |
|----------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | An unknown code creates no attendance and shows a calm Ask-your-teacher message.                                                                                        |
| **Preconditions**    | Station Ready.                                                                                                                                                          |
| **Test data**        | Code X123 not linked to any student                                                                                                                                     |
| **Steps**            | 1\. Scan X123.                                                                                                                                                          |
| **Expected result**  | No session; scan event 'Rejected: unknown code' logged with masked value; child sees amber 'Ask your teacher' family (never red); staff attention item appears (AC-05). |
| **Test type**        | Integration / E2E                                                                                                                                                       |
| **Priority**         | Critical                                                                                                                                                                |
| **Test environment** | QA                                                                                                                                                                      |
| **Evidence**         | Screen video at 30 fps; database query export of raw_scan_event and attendance_session rows                                                                             |
| **Result**           | Not run                                                                                                                                                                 |
| **Defect reference** | \-                                                                                                                                                                      |
| **Source**           | *\[Source: Track 9, page 62-66, Section AC-01 to AC-33\]* *\[Source: Track 13, page 36-38, Section AC-13\]*                                                             |

### TC-UNK-002 Malformed, truncated or product barcodes are rejected the same way.

| **Requirement IDs**  | FR-003, FR-014, SEC-004                                                                                                                  |
|----------------------|------------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Malformed, truncated or product barcodes are rejected the same way.                                                                      |
| **Preconditions**    | Validation pattern configured.                                                                                                           |
| **Test data**        | Product EAN barcode; truncated code; code with control characters                                                                        |
| **Steps**            | 1\. Scan each sample.                                                                                                                    |
| **Expected result**  | Each rejected as invalid identifier (child sees the same look as unknown); no attendance; partial frames discarded and logged 'partial'. |
| **Test type**        | Component / HIL                                                                                                                          |
| **Priority**         | High                                                                                                                                     |
| **Test environment** | HIL bench                                                                                                                                |
| **Evidence**         | Station log; screenshots                                                                                                                 |
| **Result**           | Not run                                                                                                                                  |
| **Defect reference** | \-                                                                                                                                       |
| **Source**           | *\[Source: Track 21, page 8-10, Section D1-D2\]* *\[Source: Track 15, page 19-21, Section Pipeline\]*                                    |

### TC-UNK-003 A revoked or replaced code is rejected.

<table>
<colgroup>
<col style="width: 23%" />
<col style="width: 76%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Requirement IDs</strong></th>
<th>FR-015, BR-ATT-002, FR-066</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Test objective</strong></td>
<td>A revoked or replaced code is rejected.</td>
</tr>
<tr class="even">
<td><strong>Preconditions</strong></td>
<td>S-1001 old code revoked as Lost; new code issued.</td>
</tr>
<tr class="odd">
<td><strong>Test data</strong></td>
<td>Synthetic student S-1001 (display name 'Rina'), Active, home center C-01, credential code TEST-QR-1001</td>
</tr>
<tr class="even">
<td><strong>Steps</strong></td>
<td><p>1. Scan the old code.</p>
<p>2. Scan the new code.</p></td>
</tr>
<tr class="odd">
<td><strong>Expected result</strong></td>
<td>Old code: no attendance, staff sees 'code no longer valid'; new code: arrival accepted.</td>
</tr>
<tr class="even">
<td><strong>Test type</strong></td>
<td>Integration</td>
</tr>
<tr class="odd">
<td><strong>Priority</strong></td>
<td>High</td>
</tr>
<tr class="even">
<td><strong>Test environment</strong></td>
<td>QA</td>
</tr>
<tr class="odd">
<td><strong>Evidence</strong></td>
<td>Screen video at 30 fps; database query export of raw_scan_event and attendance_session rows</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>Not run</td>
</tr>
<tr class="odd">
<td><strong>Defect reference</strong></td>
<td>-</td>
</tr>
<tr class="even">
<td><strong>Source</strong></td>
<td><em>[Source: Track 9, page 62-66, Section AC-01 to AC-33]</em></td>
</tr>
</tbody>
</table>

### TC-UNK-004 An Inactive or Withdrawn student's scan creates no attendance.

| **Requirement IDs**  | FR-016, BR-ATT-003, FR-059                                                                                                                                                |
|----------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | An Inactive or Withdrawn student's scan creates no attendance.                                                                                                            |
| **Preconditions**    | S-1002 status Inactive.                                                                                                                                                   |
| **Test data**        | S-1002 code TEST-QR-1002                                                                                                                                                  |
| **Steps**            | 1\. Scan TEST-QR-1002.                                                                                                                                                    |
| **Expected result**  | No attendance; child sees Ask-your-teacher; staff sees the real reason; manual entry possible only if BKL policy allows (Blocked until BKL decision on override, OQ-019). |
| **Test type**        | Integration                                                                                                                                                               |
| **Priority**         | High                                                                                                                                                                      |
| **Test environment** | QA                                                                                                                                                                        |
| **Evidence**         | Screen video at 30 fps; database query export of raw_scan_event and attendance_session rows                                                                               |
| **Result**           | Not run                                                                                                                                                                   |
| **Defect reference** | \-                                                                                                                                                                        |
| **Source**           | *\[Source: Track 9, page 62-66, Section AC-01 to AC-33\]* *\[Source: Track 21, page 8-10, Section D3\]*                                                                   |

### TC-UNK-005 A scan at a center where the student is not assigned is rejected by default.

| **Requirement IDs**  | FR-017, BR-ATT-004                                                                                                                                          |
|----------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | A scan at a center where the student is not assigned is rejected by default.                                                                                |
| **Preconditions**    | S-1001 assigned to C-01; station at C-02.                                                                                                                   |
| **Test data**        | Synthetic student S-1001 (display name 'Rina'), Active, home center C-01, credential code TEST-QR-1001                                                      |
| **Steps**            | 1\. Scan TEST-QR-1001 at C-02.                                                                                                                              |
| **Expected result**  | No attendance; staff at C-02 sees 'registered at another center' without the other center's student details; guest-session rule Blocked until BKL decision. |
| **Test type**        | Integration                                                                                                                                                 |
| **Priority**         | High                                                                                                                                                        |
| **Test environment** | QA                                                                                                                                                          |
| **Evidence**         | Screen video at 30 fps; database query export of raw_scan_event and attendance_session rows                                                                 |
| **Result**           | Not run                                                                                                                                                     |
| **Defect reference** | \-                                                                                                                                                          |
| **Source**           | *\[Source: Track 9, page 62-66, Section AC-01 to AC-33\]* *\[Source: Track 21, page 8-10, Section D4\]*                                                     |

### TC-COR-001 Staff add a missing departure with a reason; the original stays visible.

<table>
<colgroup>
<col style="width: 23%" />
<col style="width: 76%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Requirement IDs</strong></th>
<th>FR-046, BR-ATT-022, FR-048, BR-ATT-024</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Test objective</strong></td>
<td>Staff add a missing departure with a reason; the original stays visible.</td>
</tr>
<tr class="even">
<td><strong>Preconditions</strong></td>
<td>S-1001 Incomplete; user Center Lead.</td>
</tr>
<tr class="odd">
<td><strong>Test data</strong></td>
<td>Synthetic student S-1001 (display name 'Rina'), Active, home center C-01, credential code TEST-QR-1001</td>
</tr>
<tr class="even">
<td><strong>Steps</strong></td>
<td><p>1. Open Unresolved Visits.</p>
<p>2. Add departure 5:15 PM, reason 'Missed scan'.</p></td>
</tr>
<tr class="odd">
<td><strong>Expected result</strong></td>
<td>New correction record linked to the session; session Closed (Corrected); original Incomplete state visible in history; audit entry written in the same transaction (AC-24).</td>
</tr>
<tr class="even">
<td><strong>Test type</strong></td>
<td>E2E</td>
</tr>
<tr class="odd">
<td><strong>Priority</strong></td>
<td>Critical</td>
</tr>
<tr class="even">
<td><strong>Test environment</strong></td>
<td>QA</td>
</tr>
<tr class="odd">
<td><strong>Evidence</strong></td>
<td>Screenshots; audit export</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>Not run</td>
</tr>
<tr class="odd">
<td><strong>Defect reference</strong></td>
<td>-</td>
</tr>
<tr class="even">
<td><strong>Source</strong></td>
<td><em>[Source: Track 9, page 62-66, Section AC-01 to AC-33]</em> <em>[Source: Track 21, page 33-38, Section Sample test cases]</em></td>
</tr>
</tbody>
</table>

### TC-COR-002 A manual arrival requires a reason and cannot be in the future or create a secon

<table>
<colgroup>
<col style="width: 23%" />
<col style="width: 76%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Requirement IDs</strong></th>
<th>FR-045, BR-ATT-021</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Test objective</strong></td>
<td>A manual arrival requires a reason and cannot be in the future or create a second Open session.</td>
</tr>
<tr class="even">
<td><strong>Preconditions</strong></td>
<td>S-1003 not present.</td>
</tr>
<tr class="odd">
<td><strong>Test data</strong></td>
<td>S-1003</td>
</tr>
<tr class="even">
<td><strong>Steps</strong></td>
<td><p>1. Add arrival 4:20 PM reason 'Scanner not used'.</p>
<p>2. Try to add arrival in the future.</p>
<p>3. Try a second arrival while Open.</p></td>
</tr>
<tr class="odd">
<td><strong>Expected result</strong></td>
<td>Step 1 saved and flagged manual; steps 2-3 refused with plain-language errors (AC-23).</td>
</tr>
<tr class="even">
<td><strong>Test type</strong></td>
<td>E2E</td>
</tr>
<tr class="odd">
<td><strong>Priority</strong></td>
<td>High</td>
</tr>
<tr class="even">
<td><strong>Test environment</strong></td>
<td>QA</td>
</tr>
<tr class="odd">
<td><strong>Evidence</strong></td>
<td>Screenshots</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>Not run</td>
</tr>
<tr class="odd">
<td><strong>Defect reference</strong></td>
<td>-</td>
</tr>
<tr class="even">
<td><strong>Source</strong></td>
<td><em>[Source: Track 9, page 62-66, Section AC-01 to AC-33]</em></td>
</tr>
</tbody>
</table>

### TC-COR-003 An ignored repeat can be converted into a departure using its own capture time.

| **Requirement IDs**  | FR-047, BR-ATT-023                                                                                     |
|----------------------|--------------------------------------------------------------------------------------------------------|
| **Test objective**   | An ignored repeat can be converted into a departure using its own capture time.                        |
| **Preconditions**    | Ignored repeat at 4:28 PM after arrival 4:05 PM.                                                       |
| **Test data**        | Synthetic student S-1001 (display name 'Rina'), Active, home center C-01, credential code TEST-QR-1001 |
| **Steps**            | 1\. Convert the repeat.                                                                                |
| **Expected result**  | Departure 4:28 PM; correction record references the repeat (AC-25).                                    |
| **Test type**        | E2E                                                                                                    |
| **Priority**         | Medium                                                                                                 |
| **Test environment** | QA                                                                                                     |
| **Evidence**         | Screenshot; DB export                                                                                  |
| **Result**           | Not run                                                                                                |
| **Defect reference** | \-                                                                                                     |
| **Source**           | *\[Source: Track 9, page 62-66, Section AC-01 to AC-33\]*                                              |

### TC-COR-004 Void and replacement for a wrong-student (sibling's worksheet) case is atomic an

<table>
<colgroup>
<col style="width: 23%" />
<col style="width: 76%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Requirement IDs</strong></th>
<th>FR-049, BR-ATT-025</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Test objective</strong></td>
<td>Void and replacement for a wrong-student (sibling's worksheet) case is atomic and reversible.</td>
</tr>
<tr class="even">
<td><strong>Preconditions</strong></td>
<td>Arrival recorded for S-1001 but S-1004 was present.</td>
</tr>
<tr class="odd">
<td><strong>Test data</strong></td>
<td>S-1001, S-1004</td>
</tr>
<tr class="even">
<td><strong>Steps</strong></td>
<td><p>1. Move the arrival to S-1004.</p>
<p>2. Reverse the move.</p></td>
</tr>
<tr class="odd">
<td><strong>Expected result</strong></td>
<td>Original voided with link; replacement for S-1004 created in one transaction; reversal restores prior state; approval required per matrix (AC-27).</td>
</tr>
<tr class="even">
<td><strong>Test type</strong></td>
<td>E2E</td>
</tr>
<tr class="odd">
<td><strong>Priority</strong></td>
<td>High</td>
</tr>
<tr class="even">
<td><strong>Test environment</strong></td>
<td>QA</td>
</tr>
<tr class="odd">
<td><strong>Evidence</strong></td>
<td>DB export; audit export</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>Not run</td>
</tr>
<tr class="odd">
<td><strong>Defect reference</strong></td>
<td>-</td>
</tr>
<tr class="even">
<td><strong>Source</strong></td>
<td><em>[Source: Track 9, page 62-66, Section AC-01 to AC-33]</em></td>
</tr>
</tbody>
</table>

### TC-COR-005 Correction authority follows the role and age matrix.

<table>
<colgroup>
<col style="width: 23%" />
<col style="width: 76%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Requirement IDs</strong></th>
<th>FR-050, BR-ATT-026, SEC-006</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Test objective</strong></td>
<td>Correction authority follows the role and age matrix.</td>
</tr>
<tr class="even">
<td><strong>Preconditions</strong></td>
<td>Users: Center Staff, Center Lead, HQ Admin.</td>
</tr>
<tr class="odd">
<td><strong>Test data</strong></td>
<td>Synthetic student S-1001 (display name 'Rina'), Active, home center C-01, credential code TEST-QR-1001</td>
</tr>
<tr class="even">
<td><strong>Steps</strong></td>
<td><p>1. Center Staff edits a closed-day record.</p>
<p>2. Center Lead edits the previous month.</p>
<p>3. Center Lead requests an older change.</p></td>
</tr>
<tr class="odd">
<td><strong>Expected result</strong></td>
<td>1 refused (propose only); 2 allowed with reason; 3 goes to HQ Admin approval by a different person. Matrix values Blocked until BKL confirms (OQ-011).</td>
</tr>
<tr class="even">
<td><strong>Test type</strong></td>
<td>Security / E2E</td>
</tr>
<tr class="odd">
<td><strong>Priority</strong></td>
<td>Critical</td>
</tr>
<tr class="even">
<td><strong>Test environment</strong></td>
<td>QA</td>
</tr>
<tr class="odd">
<td><strong>Evidence</strong></td>
<td>Authorization test log</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>Not run</td>
</tr>
<tr class="odd">
<td><strong>Defect reference</strong></td>
<td>-</td>
</tr>
<tr class="even">
<td><strong>Source</strong></td>
<td><em>[Source: Track 19, page 19-20, Section Role matrix]</em> <em>[Source: Track 9, page 62-66, Section AC-01 to AC-33]</em></td>
</tr>
</tbody>
</table>

### TC-COR-006 Corrections after the reporting-period lock need approval and appear on the chan

| **Requirement IDs**  | FR-051, BR-ATT-027, FR-090                                                                                  |
|----------------------|-------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Corrections after the reporting-period lock need approval and appear on the changed-after-reporting report. |
| **Preconditions**    | November locked.                                                                                            |
| **Test data**        | Synthetic student S-1001 (display name 'Rina'), Active, home center C-01, credential code TEST-QR-1001      |
| **Steps**            | 1\. Correct a November session.                                                                             |
| **Expected result**  | Approval required; report lists the change 'changed after reporting' (AC-29).                               |
| **Test type**        | E2E                                                                                                         |
| **Priority**         | Medium                                                                                                      |
| **Test environment** | QA                                                                                                          |
| **Evidence**         | Report export                                                                                               |
| **Result**           | Not run                                                                                                     |
| **Defect reference** | \-                                                                                                          |
| **Source**           | *\[Source: Track 9, page 62-66, Section AC-01 to AC-33\]*                                                   |

### TC-COR-007 A correction cannot be saved without a reason; departure before arrival is refus

<table>
<colgroup>
<col style="width: 23%" />
<col style="width: 76%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Requirement IDs</strong></th>
<th>FR-048, BR-ATT-024, NFR-028</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Test objective</strong></td>
<td>A correction cannot be saved without a reason; departure before arrival is refused.</td>
</tr>
<tr class="even">
<td><strong>Preconditions</strong></td>
<td>-</td>
</tr>
<tr class="odd">
<td><strong>Test data</strong></td>
<td>Synthetic student S-1001 (display name 'Rina'), Active, home center C-01, credential code TEST-QR-1001</td>
</tr>
<tr class="even">
<td><strong>Steps</strong></td>
<td><p>1. Save without reason.</p>
<p>2. Enter departure 3:00 PM for arrival 4:05 PM.</p></td>
</tr>
<tr class="odd">
<td><strong>Expected result</strong></td>
<td>Both refused with clear messages.</td>
</tr>
<tr class="even">
<td><strong>Test type</strong></td>
<td>Component</td>
</tr>
<tr class="odd">
<td><strong>Priority</strong></td>
<td>High</td>
</tr>
<tr class="even">
<td><strong>Test environment</strong></td>
<td>CI</td>
</tr>
<tr class="odd">
<td><strong>Evidence</strong></td>
<td>Test log</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>Not run</td>
</tr>
<tr class="odd">
<td><strong>Defect reference</strong></td>
<td>-</td>
</tr>
<tr class="even">
<td><strong>Source</strong></td>
<td><em>[Source: Track 14, page 13-14, Section Correction UX]</em></td>
</tr>
</tbody>
</table>

### TC-COR-008 Concurrent edits are detected by optimistic locking.

| **Requirement IDs**  | FR-053                                                                                                 |
|----------------------|--------------------------------------------------------------------------------------------------------|
| **Test objective**   | Concurrent edits are detected by optimistic locking.                                                   |
| **Preconditions**    | Two staff open the same session.                                                                       |
| **Test data**        | Synthetic student S-1001 (display name 'Rina'), Active, home center C-01, credential code TEST-QR-1001 |
| **Steps**            | 1\. Both submit different corrections.                                                                 |
| **Expected result**  | Second submit receives a conflict notice and reloads; no silent overwrite.                             |
| **Test type**        | Integration                                                                                            |
| **Priority**         | Medium                                                                                                 |
| **Test environment** | QA                                                                                                     |
| **Evidence**         | Screenshots                                                                                            |
| **Result**           | Not run                                                                                                |
| **Defect reference** | \-                                                                                                     |
| **Source**           | *\[Source: Track 14, page 35-37, Section UX-COR-07\]*                                                  |

### TC-COR-009 Routine corrections offer a 10-second undo; destructive ones ask for confirmatio

<table>
<colgroup>
<col style="width: 23%" />
<col style="width: 76%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Requirement IDs</strong></th>
<th>FR-052, UX-022</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Test objective</strong></td>
<td>Routine corrections offer a 10-second undo; destructive ones ask for confirmation.</td>
</tr>
<tr class="even">
<td><strong>Preconditions</strong></td>
<td>-</td>
</tr>
<tr class="odd">
<td><strong>Test data</strong></td>
<td>Synthetic student S-1001 (display name 'Rina'), Active, home center C-01, credential code TEST-QR-1001</td>
</tr>
<tr class="even">
<td><strong>Steps</strong></td>
<td><p>1. Add a missing departure, press Undo within 10 s.</p>
<p>2. Void a session.</p></td>
</tr>
<tr class="odd">
<td><strong>Expected result</strong></td>
<td>Undo reverses cleanly with audit; void asks for confirmation.</td>
</tr>
<tr class="even">
<td><strong>Test type</strong></td>
<td>UI</td>
</tr>
<tr class="odd">
<td><strong>Priority</strong></td>
<td>Low</td>
</tr>
<tr class="even">
<td><strong>Test environment</strong></td>
<td>QA</td>
</tr>
<tr class="odd">
<td><strong>Evidence</strong></td>
<td>Screen recording</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>Not run</td>
</tr>
<tr class="odd">
<td><strong>Defect reference</strong></td>
<td>-</td>
</tr>
<tr class="even">
<td><strong>Source</strong></td>
<td><em>[Source: Track 14, page 13-14, Section Correction UX]</em></td>
</tr>
</tbody>
</table>

### TC-CHU-002 Child usability scenario CH-02: Child aged 4-5.

| **Requirement IDs**  | UX-030, TEST-008, NFR-068, NFR-069                                                                                                                                                                                                        |
|----------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Child usability scenario CH-02: Child aged 4-5.                                                                                                                                                                                           |
| **Preconditions**    | Written guardian permission and the child's own assent recorded; test worksheets with test codes; facilitator known to the child; silent note-taker.                                                                                      |
| **Test data**        | Participant code and age band only (never names)                                                                                                                                                                                          |
| **Steps**            | Follow DOC-041 scenario script; observe without think-aloud for young children; record measures.                                                                                                                                          |
| **Expected result**  | Measures recorded (completion, first-attempt success, time to confirmation, assistance, errors, emotional response, privacy). Pass criteria set by BKL after round-one baseline; no participant believes a failed scan succeeded (AC-24). |
| **Test type**        | Usability (child)                                                                                                                                                                                                                         |
| **Priority**         | High                                                                                                                                                                                                                                      |
| **Test environment** | Pilot center                                                                                                                                                                                                                              |
| **Evidence**         | Observation sheet; video only with guardian agreement                                                                                                                                                                                     |
| **Result**           | Not run                                                                                                                                                                                                                                   |
| **Defect reference** | \-                                                                                                                                                                                                                                        |
| **Source**           | *\[Source: Track 21, page 11-14, Section CH-01 to CH-15\]*                                                                                                                                                                                |

### TC-HW-001 Hardware-in-the-loop Real worksheet read rate: \>= 50 real worksheets across leve

| **Requirement IDs**  | HW-001, HW-003, TEST-005, NFR-016, HW-012                                                                                                                |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Hardware-in-the-loop Real worksheet read rate: \>= 50 real worksheets across levels and print batches, 10 scans each (Track 21 HW-01).                   |
| **Preconditions**    | HIL bench per DOC-035: 2-3 scanners incl. one 2D area imager, common and weakest PC, switched power strip, UPS, USB hub, camera 30 fps, lux meter.       |
| **Test data**        | Real BKL worksheet samples (DEP-001) and synthetic codes                                                                                                 |
| **Steps**            | Follow DOC-043 protocol step for this case.                                                                                                              |
| **Expected result**  | Outcome recorded per approved configuration; any misread or wrong-student read is S1. Pass thresholds set with BKL after baseline (Requires validation). |
| **Test type**        | HIL                                                                                                                                                      |
| **Priority**         | Critical                                                                                                                                                 |
| **Test environment** | HIL bench                                                                                                                                                |
| **Evidence**         | Bench sheet; video; configuration record                                                                                                                 |
| **Result**           | Not run                                                                                                                                                  |
| **Defect reference** | \-                                                                                                                                                       |
| **Source**           | *\[Source: Track 21, page 16-18, Section HW-01 to HW-16\]* *\[Source: Track 5, page 30, Section Pilot protocol\]*                                        |

### TC-HW-006 Hardware-in-the-loop 30 consecutive children (Track 21 HW-06).

| **Requirement IDs**  | HW-001, NFR-072, HW-012                                                                                                                                  |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Hardware-in-the-loop 30 consecutive children (Track 21 HW-06).                                                                                           |
| **Preconditions**    | HIL bench per DOC-035: 2-3 scanners incl. one 2D area imager, common and weakest PC, switched power strip, UPS, USB hub, camera 30 fps, lux meter.       |
| **Test data**        | Real BKL worksheet samples (DEP-001) and synthetic codes                                                                                                 |
| **Steps**            | Follow DOC-043 protocol step for this case.                                                                                                              |
| **Expected result**  | Outcome recorded per approved configuration; any misread or wrong-student read is S1. Pass thresholds set with BKL after baseline (Requires validation). |
| **Test type**        | HIL                                                                                                                                                      |
| **Priority**         | High                                                                                                                                                     |
| **Test environment** | HIL bench                                                                                                                                                |
| **Evidence**         | Bench sheet; video; configuration record                                                                                                                 |
| **Result**           | Not run                                                                                                                                                  |
| **Defect reference** | \-                                                                                                                                                       |
| **Source**           | *\[Source: Track 21, page 16-18, Section HW-01 to HW-16\]* *\[Source: Track 5, page 30, Section Pilot protocol\]*                                        |

### TC-HW-011 Hardware-in-the-loop USB disconnect idle, mid-scan, via hub (Track 21 HW-11).

| **Requirement IDs**  | HW-008, FR-080, HW-012                                                                                                                                   |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Hardware-in-the-loop USB disconnect idle, mid-scan, via hub (Track 21 HW-11).                                                                            |
| **Preconditions**    | HIL bench per DOC-035: 2-3 scanners incl. one 2D area imager, common and weakest PC, switched power strip, UPS, USB hub, camera 30 fps, lux meter.       |
| **Test data**        | Real BKL worksheet samples (DEP-001) and synthetic codes                                                                                                 |
| **Steps**            | Follow DOC-043 protocol step for this case.                                                                                                              |
| **Expected result**  | Outcome recorded per approved configuration; any misread or wrong-student read is S1. Pass thresholds set with BKL after baseline (Requires validation). |
| **Test type**        | HIL                                                                                                                                                      |
| **Priority**         | Critical                                                                                                                                                 |
| **Test environment** | HIL bench                                                                                                                                                |
| **Evidence**         | Bench sheet; video; configuration record                                                                                                                 |
| **Result**           | Not run                                                                                                                                                  |
| **Defect reference** | \-                                                                                                                                                       |
| **Source**           | *\[Source: Track 21, page 16-18, Section HW-01 to HW-16\]* *\[Source: Track 5, page 30, Section Pilot protocol\]*                                        |

### TC-E2E-001 End-to-end scenario: Normal day: 40 arrivals over 2 h (Track 21 E2E-01).

| **Requirement IDs**  | BIZ-002, FR-037                                                          |
|----------------------|--------------------------------------------------------------------------|
| **Test objective**   | End-to-end scenario: Normal day: 40 arrivals over 2 h (Track 21 E2E-01). |
| **Preconditions**    | Staging with synthetic center data; station on HIL bench.                |
| **Test data**        | Synthetic data set D-2                                                   |
| **Steps**            | Run the scripted day; reconcile system records against the script.       |
| **Expected result**  | System records match the script exactly; zero lost or duplicated events. |
| **Test type**        | E2E                                                                      |
| **Priority**         | High                                                                     |
| **Test environment** | Staging                                                                  |
| **Evidence**         | Reconciliation sheet; screen video                                       |
| **Result**           | Not run                                                                  |
| **Defect reference** | \-                                                                       |
| **Source**           | *\[Source: Track 21, page 20-21, Section E2E-01 to E2E-10\]*             |

### TC-E2E-006 End-to-end scenario: Restart mid-day with 12 present (Track 21 E2E-06).

| **Requirement IDs**  | FR-008, BIZ-008                                                          |
|----------------------|--------------------------------------------------------------------------|
| **Test objective**   | End-to-end scenario: Restart mid-day with 12 present (Track 21 E2E-06).  |
| **Preconditions**    | Staging with synthetic center data; station on HIL bench.                |
| **Test data**        | Synthetic data set D-2                                                   |
| **Steps**            | Run the scripted day; reconcile system records against the script.       |
| **Expected result**  | System records match the script exactly; zero lost or duplicated events. |
| **Test type**        | E2E                                                                      |
| **Priority**         | High                                                                     |
| **Test environment** | Staging                                                                  |
| **Evidence**         | Reconciliation sheet; screen video                                       |
| **Result**           | Not run                                                                  |
| **Defect reference** | \-                                                                       |
| **Source**           | *\[Source: Track 21, page 20-21, Section E2E-01 to E2E-10\]*             |

### TC-RES-001 Failure and recovery: Computer restart (Track 21 FR-01).

| **Requirement IDs**  | NFR-024, NFR-026                                                                                                                      |
|----------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Failure and recovery: Computer restart (Track 21 FR-01).                                                                              |
| **Preconditions**    | HIL bench with switched power strip, throttleable router and injectable clock.                                                        |
| **Test data**        | 15 synthetic students; scripted scans                                                                                                 |
| **Steps**            | Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.                |
| **Expected result**  | Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates. |
| **Test type**        | Recovery                                                                                                                              |
| **Priority**         | Critical                                                                                                                              |
| **Test environment** | HIL bench                                                                                                                             |
| **Evidence**         | Time of cut, screen video, DB state, logs                                                                                             |
| **Result**           | Not run                                                                                                                               |
| **Defect reference** | \-                                                                                                                                    |
| **Source**           | *\[Source: Track 21, page 21-23, Section FR-01 to FR-17\]* *\[Source: Track 20, page 15-17, Section Durability\]*                     |

### TC-RES-002 Failure and recovery: Browser restart (Track 21 FR-02).

| **Requirement IDs**  | NFR-024, NFR-026                                                                                                                      |
|----------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Failure and recovery: Browser restart (Track 21 FR-02).                                                                               |
| **Preconditions**    | HIL bench with switched power strip, throttleable router and injectable clock.                                                        |
| **Test data**        | 15 synthetic students; scripted scans                                                                                                 |
| **Steps**            | Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.                |
| **Expected result**  | Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates. |
| **Test type**        | Recovery                                                                                                                              |
| **Priority**         | High                                                                                                                                  |
| **Test environment** | HIL bench                                                                                                                             |
| **Evidence**         | Time of cut, screen video, DB state, logs                                                                                             |
| **Result**           | Not run                                                                                                                               |
| **Defect reference** | \-                                                                                                                                    |
| **Source**           | *\[Source: Track 21, page 21-23, Section FR-01 to FR-17\]* *\[Source: Track 20, page 15-17, Section Durability\]*                     |

### TC-RES-003 Failure and recovery: Application crash (Track 21 FR-03).

| **Requirement IDs**  | FR-008                                                                                                                                |
|----------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Failure and recovery: Application crash (Track 21 FR-03).                                                                             |
| **Preconditions**    | HIL bench with switched power strip, throttleable router and injectable clock.                                                        |
| **Test data**        | 15 synthetic students; scripted scans                                                                                                 |
| **Steps**            | Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.                |
| **Expected result**  | Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates. |
| **Test type**        | Recovery                                                                                                                              |
| **Priority**         | High                                                                                                                                  |
| **Test environment** | HIL bench                                                                                                                             |
| **Evidence**         | Time of cut, screen video, DB state, logs                                                                                             |
| **Result**           | Not run                                                                                                                               |
| **Defect reference** | \-                                                                                                                                    |
| **Source**           | *\[Source: Track 21, page 21-23, Section FR-01 to FR-17\]* *\[Source: Track 20, page 15-17, Section Durability\]*                     |

### TC-RES-004 Failure and recovery: Power cut before scan (Track 21 FR-04).

| **Requirement IDs**  | HW-009, NFR-026                                                                                                                       |
|----------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Failure and recovery: Power cut before scan (Track 21 FR-04).                                                                         |
| **Preconditions**    | HIL bench with switched power strip, throttleable router and injectable clock.                                                        |
| **Test data**        | 15 synthetic students; scripted scans                                                                                                 |
| **Steps**            | Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.                |
| **Expected result**  | Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates. |
| **Test type**        | Recovery                                                                                                                              |
| **Priority**         | Critical                                                                                                                              |
| **Test environment** | HIL bench                                                                                                                             |
| **Evidence**         | Time of cut, screen video, DB state, logs                                                                                             |
| **Result**           | Not run                                                                                                                               |
| **Defect reference** | \-                                                                                                                                    |
| **Source**           | *\[Source: Track 21, page 21-23, Section FR-01 to FR-17\]* *\[Source: Track 20, page 15-17, Section Durability\]*                     |

### TC-RES-005 Failure and recovery: Power cut during write (test hook, \>= 20 times) (Track 21 

| **Requirement IDs**  | TEST-006, NFR-013                                                                                                                     |
|----------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Failure and recovery: Power cut during write (test hook, \>= 20 times) (Track 21 FR-05).                                              |
| **Preconditions**    | HIL bench with switched power strip, throttleable router and injectable clock.                                                        |
| **Test data**        | 15 synthetic students; scripted scans                                                                                                 |
| **Steps**            | Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.                |
| **Expected result**  | Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates. |
| **Test type**        | Recovery                                                                                                                              |
| **Priority**         | Critical                                                                                                                              |
| **Test environment** | HIL bench                                                                                                                             |
| **Evidence**         | Time of cut, screen video, DB state, logs                                                                                             |
| **Result**           | Not run                                                                                                                               |
| **Defect reference** | \-                                                                                                                                    |
| **Source**           | *\[Source: Track 21, page 21-23, Section FR-01 to FR-17\]* *\[Source: Track 20, page 15-17, Section Durability\]*                     |

### TC-RES-006 Failure and recovery: Power cut within 1 s after confirmation (\>= 20 times) (Tra

| **Requirement IDs**  | TEST-006, NFR-026                                                                                                                     |
|----------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Failure and recovery: Power cut within 1 s after confirmation (\>= 20 times) (Track 21 FR-06).                                        |
| **Preconditions**    | HIL bench with switched power strip, throttleable router and injectable clock.                                                        |
| **Test data**        | 15 synthetic students; scripted scans                                                                                                 |
| **Steps**            | Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.                |
| **Expected result**  | Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates. |
| **Test type**        | Recovery                                                                                                                              |
| **Priority**         | Critical                                                                                                                              |
| **Test environment** | HIL bench                                                                                                                             |
| **Evidence**         | Time of cut, screen video, DB state, logs                                                                                             |
| **Result**           | Not run                                                                                                                               |
| **Defect reference** | \-                                                                                                                                    |
| **Source**           | *\[Source: Track 21, page 21-23, Section FR-01 to FR-17\]* *\[Source: Track 20, page 15-17, Section Durability\]*                     |

### TC-RES-007 Failure and recovery: Internet loss (Track 21 FR-07).

| **Requirement IDs**  | FR-096, FR-100                                                                                                                        |
|----------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Failure and recovery: Internet loss (Track 21 FR-07).                                                                                 |
| **Preconditions**    | HIL bench with switched power strip, throttleable router and injectable clock.                                                        |
| **Test data**        | 15 synthetic students; scripted scans                                                                                                 |
| **Steps**            | Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.                |
| **Expected result**  | Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates. |
| **Test type**        | Recovery                                                                                                                              |
| **Priority**         | Critical                                                                                                                              |
| **Test environment** | HIL bench                                                                                                                             |
| **Evidence**         | Time of cut, screen video, DB state, logs                                                                                             |
| **Result**           | Not run                                                                                                                               |
| **Defect reference** | \-                                                                                                                                    |
| **Source**           | *\[Source: Track 21, page 21-23, Section FR-01 to FR-17\]* *\[Source: Track 20, page 15-17, Section Durability\]*                     |

### TC-RES-008 Failure and recovery: Slow internet (1 Mbps, 120 ms) (Track 21 FR-08).

| **Requirement IDs**  | NFR-088                                                                                                                               |
|----------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Failure and recovery: Slow internet (1 Mbps, 120 ms) (Track 21 FR-08).                                                                |
| **Preconditions**    | HIL bench with switched power strip, throttleable router and injectable clock.                                                        |
| **Test data**        | 15 synthetic students; scripted scans                                                                                                 |
| **Steps**            | Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.                |
| **Expected result**  | Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates. |
| **Test type**        | Recovery                                                                                                                              |
| **Priority**         | High                                                                                                                                  |
| **Test environment** | HIL bench                                                                                                                             |
| **Evidence**         | Time of cut, screen video, DB state, logs                                                                                             |
| **Result**           | Not run                                                                                                                               |
| **Defect reference** | \-                                                                                                                                    |
| **Source**           | *\[Source: Track 21, page 21-23, Section FR-01 to FR-17\]* *\[Source: Track 20, page 15-17, Section Durability\]*                     |

### TC-RES-009 Failure and recovery: Database unavailable (Track 21 FR-09).

| **Requirement IDs**  | FR-005                                                                                                                                |
|----------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Failure and recovery: Database unavailable (Track 21 FR-09).                                                                          |
| **Preconditions**    | HIL bench with switched power strip, throttleable router and injectable clock.                                                        |
| **Test data**        | 15 synthetic students; scripted scans                                                                                                 |
| **Steps**            | Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.                |
| **Expected result**  | Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates. |
| **Test type**        | Recovery                                                                                                                              |
| **Priority**         | High                                                                                                                                  |
| **Test environment** | HIL bench                                                                                                                             |
| **Evidence**         | Time of cut, screen video, DB state, logs                                                                                             |
| **Result**           | Not run                                                                                                                               |
| **Defect reference** | \-                                                                                                                                    |
| **Source**           | *\[Source: Track 21, page 21-23, Section FR-01 to FR-17\]* *\[Source: Track 20, page 15-17, Section Durability\]*                     |

### TC-RES-010 Failure and recovery: Server unavailable (Track 21 FR-10).

| **Requirement IDs**  | FR-006                                                                                                                                |
|----------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Failure and recovery: Server unavailable (Track 21 FR-10).                                                                            |
| **Preconditions**    | HIL bench with switched power strip, throttleable router and injectable clock.                                                        |
| **Test data**        | 15 synthetic students; scripted scans                                                                                                 |
| **Steps**            | Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.                |
| **Expected result**  | Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates. |
| **Test type**        | Recovery                                                                                                                              |
| **Priority**         | High                                                                                                                                  |
| **Test environment** | HIL bench                                                                                                                             |
| **Evidence**         | Time of cut, screen video, DB state, logs                                                                                             |
| **Result**           | Not run                                                                                                                               |
| **Defect reference** | \-                                                                                                                                    |
| **Source**           | *\[Source: Track 21, page 21-23, Section FR-01 to FR-17\]* *\[Source: Track 20, page 15-17, Section Durability\]*                     |

### TC-RES-011 Failure and recovery: Scanner disconnected (Track 21 FR-11).

| **Requirement IDs**  | FR-080                                                                                                                                |
|----------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Failure and recovery: Scanner disconnected (Track 21 FR-11).                                                                          |
| **Preconditions**    | HIL bench with switched power strip, throttleable router and injectable clock.                                                        |
| **Test data**        | 15 synthetic students; scripted scans                                                                                                 |
| **Steps**            | Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.                |
| **Expected result**  | Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates. |
| **Test type**        | Recovery                                                                                                                              |
| **Priority**         | High                                                                                                                                  |
| **Test environment** | HIL bench                                                                                                                             |
| **Evidence**         | Time of cut, screen video, DB state, logs                                                                                             |
| **Result**           | Not run                                                                                                                               |
| **Defect reference** | \-                                                                                                                                    |
| **Source**           | *\[Source: Track 21, page 21-23, Section FR-01 to FR-17\]* *\[Source: Track 20, page 15-17, Section Durability\]*                     |

### TC-RES-012 Failure and recovery: Storage full on station (Track 21 FR-12).

| **Requirement IDs**  | FR-100, NFR-091, NFR-027                                                                                                              |
|----------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Failure and recovery: Storage full on station (Track 21 FR-12).                                                                       |
| **Preconditions**    | HIL bench with switched power strip, throttleable router and injectable clock.                                                        |
| **Test data**        | 15 synthetic students; scripted scans                                                                                                 |
| **Steps**            | Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.                |
| **Expected result**  | Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates. |
| **Test type**        | Recovery                                                                                                                              |
| **Priority**         | High                                                                                                                                  |
| **Test environment** | HIL bench                                                                                                                             |
| **Evidence**         | Time of cut, screen video, DB state, logs                                                                                             |
| **Result**           | Not run                                                                                                                               |
| **Defect reference** | \-                                                                                                                                    |
| **Source**           | *\[Source: Track 21, page 21-23, Section FR-01 to FR-17\]* *\[Source: Track 20, page 15-17, Section Durability\]*                     |

### TC-RES-013 Failure and recovery: Failed backup alert the same day (Track 21 FR-13).

| **Requirement IDs**  | OPS-010, NFR-038                                                                                                                      |
|----------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Failure and recovery: Failed backup alert the same day (Track 21 FR-13).                                                              |
| **Preconditions**    | HIL bench with switched power strip, throttleable router and injectable clock.                                                        |
| **Test data**        | 15 synthetic students; scripted scans                                                                                                 |
| **Steps**            | Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.                |
| **Expected result**  | Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates. |
| **Test type**        | Recovery                                                                                                                              |
| **Priority**         | High                                                                                                                                  |
| **Test environment** | HIL bench                                                                                                                             |
| **Evidence**         | Time of cut, screen video, DB state, logs                                                                                             |
| **Result**           | Not run                                                                                                                               |
| **Defect reference** | \-                                                                                                                                    |
| **Source**           | *\[Source: Track 21, page 21-23, Section FR-01 to FR-17\]* *\[Source: Track 20, page 15-17, Section Durability\]*                     |

### TC-RES-014 Failure and recovery: Restoration (Track 21 FR-14).

| **Requirement IDs**  | NFR-033, NFR-034                                                                                                                      |
|----------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Failure and recovery: Restoration (Track 21 FR-14).                                                                                   |
| **Preconditions**    | HIL bench with switched power strip, throttleable router and injectable clock.                                                        |
| **Test data**        | 15 synthetic students; scripted scans                                                                                                 |
| **Steps**            | Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.                |
| **Expected result**  | Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates. |
| **Test type**        | Recovery                                                                                                                              |
| **Priority**         | High                                                                                                                                  |
| **Test environment** | HIL bench                                                                                                                             |
| **Evidence**         | Time of cut, screen video, DB state, logs                                                                                             |
| **Result**           | Not run                                                                                                                               |
| **Defect reference** | \-                                                                                                                                    |
| **Source**           | *\[Source: Track 21, page 21-23, Section FR-01 to FR-17\]* *\[Source: Track 20, page 15-17, Section Durability\]*                     |

### TC-RES-015 Failure and recovery: Wrong system clock (back a year, forward a day, dead CMOS)

| **Requirement IDs**  | FR-028                                                                                                                                |
|----------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Failure and recovery: Wrong system clock (back a year, forward a day, dead CMOS) (Track 21 FR-15).                                    |
| **Preconditions**    | HIL bench with switched power strip, throttleable router and injectable clock.                                                        |
| **Test data**        | 15 synthetic students; scripted scans                                                                                                 |
| **Steps**            | Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.                |
| **Expected result**  | Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates. |
| **Test type**        | Recovery                                                                                                                              |
| **Priority**         | High                                                                                                                                  |
| **Test environment** | HIL bench                                                                                                                             |
| **Evidence**         | Time of cut, screen video, DB state, logs                                                                                             |
| **Result**           | Not run                                                                                                                               |
| **Defect reference** | \-                                                                                                                                    |
| **Source**           | *\[Source: Track 21, page 21-23, Section FR-01 to FR-17\]* *\[Source: Track 20, page 15-17, Section Durability\]*                     |

### TC-RES-016 Failure and recovery: Sync retries interrupted 10 times (Track 21 FR-16).

| **Requirement IDs**  | FR-099, NFR-014                                                                                                                       |
|----------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Failure and recovery: Sync retries interrupted 10 times (Track 21 FR-16).                                                             |
| **Preconditions**    | HIL bench with switched power strip, throttleable router and injectable clock.                                                        |
| **Test data**        | 15 synthetic students; scripted scans                                                                                                 |
| **Steps**            | Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.                |
| **Expected result**  | Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates. |
| **Test type**        | Recovery                                                                                                                              |
| **Priority**         | High                                                                                                                                  |
| **Test environment** | HIL bench                                                                                                                             |
| **Evidence**         | Time of cut, screen video, DB state, logs                                                                                             |
| **Result**           | Not run                                                                                                                               |
| **Defect reference** | \-                                                                                                                                    |
| **Source**           | *\[Source: Track 21, page 21-23, Section FR-01 to FR-17\]* *\[Source: Track 20, page 15-17, Section Durability\]*                     |

### TC-RES-017 Failure and recovery: Power returns during sync (Track 21 FR-17).

| **Requirement IDs**  | FR-099                                                                                                                                |
|----------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Failure and recovery: Power returns during sync (Track 21 FR-17).                                                                     |
| **Preconditions**    | HIL bench with switched power strip, throttleable router and injectable clock.                                                        |
| **Test data**        | 15 synthetic students; scripted scans                                                                                                 |
| **Steps**            | Apply the failure as described in DOC-044; record time of cut and screen; inspect DB and station queue after recovery.                |
| **Expected result**  | Invariant holds: if the child saw 'recorded' the record exists; if a record is missing the child never saw 'recorded'. No duplicates. |
| **Test type**        | Recovery                                                                                                                              |
| **Priority**         | High                                                                                                                                  |
| **Test environment** | HIL bench                                                                                                                             |
| **Evidence**         | Time of cut, screen video, DB state, logs                                                                                             |
| **Result**           | Not run                                                                                                                               |
| **Defect reference** | \-                                                                                                                                    |
| **Source**           | *\[Source: Track 21, page 21-23, Section FR-01 to FR-17\]* *\[Source: Track 20, page 15-17, Section Durability\]*                     |

### TC-BK-003 Backup and restore: Full restore on a clean machine (Track 21 BK-03).

| **Requirement IDs**  | NFR-034, TEST-012                                                                                                           |
|----------------------|-----------------------------------------------------------------------------------------------------------------------------|
| **Test objective**   | Backup and restore: Full restore on a clean machine (Track 21 BK-03).                                                       |
| **Preconditions**    | Staging copy of production schema with synthetic data.                                                                      |
| **Test data**        | Synthetic data set D-3                                                                                                      |
| **Steps**            | Follow DOC-045 drill steps; record date, operator, backup used, time taken and differences.                                 |
| **Expected result**  | Restore completes within the provisional RTO (4 h) with data loss within RPO (15 min); audit hash chain verifies.           |
| **Test type**        | Recovery                                                                                                                    |
| **Priority**         | Critical                                                                                                                    |
| **Test environment** | Staging                                                                                                                     |
| **Evidence**         | Drill record signed by operator and observer                                                                                |
| **Result**           | Not run                                                                                                                     |
| **Defect reference** | \-                                                                                                                          |
| **Source**           | *\[Source: Track 21, page 28-30, Section BK-01 to BK-11\]* *\[Source: Track 22, page 17-18, Section Restore verification\]* |

# 6. Requirements traceability matrix

| **Requirement ID** | **Test case IDs**                                                                                                                                                                              |
|--------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| API-001            | TC-INT-008, TC-API-001                                                                                                                                                                         |
| API-002            | TC-API-002                                                                                                                                                                                     |
| API-003            | TC-INT-002                                                                                                                                                                                     |
| API-004            | TC-DUP-004, TC-DUP-006                                                                                                                                                                         |
| API-005            | TC-INT-008, TC-SEC-001                                                                                                                                                                         |
| API-006            | TC-SEC-003                                                                                                                                                                                     |
| API-007            | TC-SEC-006, TC-SEC-011                                                                                                                                                                         |
| API-008            | TC-API-002                                                                                                                                                                                     |
| API-009            | TC-API-002                                                                                                                                                                                     |
| API-010            | TC-INT-004                                                                                                                                                                                     |
| API-011            | TC-SEC-015                                                                                                                                                                                     |
| API-012            | TC-API-001                                                                                                                                                                                     |
| API-013            | TC-API-001                                                                                                                                                                                     |
| API-014            | TC-API-004                                                                                                                                                                                     |
| API-015            | TC-API-002                                                                                                                                                                                     |
| API-016            | TC-API-003                                                                                                                                                                                     |
| API-017            | TC-SEC-014                                                                                                                                                                                     |
| API-018            | TC-SEC-009                                                                                                                                                                                     |
| API-019            | TC-RPT-003                                                                                                                                                                                     |
| API-020            | TC-API-004                                                                                                                                                                                     |
| BIZ-001            | TC-ARR-001, TC-PIL-001                                                                                                                                                                         |
| BIZ-002            | TC-E2E-001                                                                                                                                                                                     |
| BIZ-003            | TC-UAT-001                                                                                                                                                                                     |
| BIZ-004            | TC-E2E-002                                                                                                                                                                                     |
| BIZ-005            | TC-E2E-004, TC-UAT-002                                                                                                                                                                         |
| BIZ-006            | TC-E2E-005, TC-UAT-001                                                                                                                                                                         |
| BIZ-007            | TC-PIL-003                                                                                                                                                                                     |
| BIZ-008            | TC-E2E-006, TC-E2E-007, TC-UAT-004                                                                                                                                                             |
| BIZ-009            | TC-E2E-008, TC-PIL-002                                                                                                                                                                         |
| BIZ-010            | TC-E2E-010, TC-UAT-003                                                                                                                                                                         |
| BIZ-011            | TC-PIL-001                                                                                                                                                                                     |
| BIZ-012            | TC-PIL-002                                                                                                                                                                                     |
| BR-ATT-001         | TC-UNK-001                                                                                                                                                                                     |
| BR-ATT-002         | TC-UNK-003                                                                                                                                                                                     |
| BR-ATT-003         | TC-UNK-004                                                                                                                                                                                     |
| BR-ATT-004         | TC-UNK-005                                                                                                                                                                                     |
| BR-ATT-005         | TC-ARR-001                                                                                                                                                                                     |
| BR-ATT-006         | TC-ARR-002                                                                                                                                                                                     |
| BR-ATT-007         | TC-DUP-001                                                                                                                                                                                     |
| BR-ATT-008         | TC-DEP-001                                                                                                                                                                                     |
| BR-ATT-009         | TC-DEP-002                                                                                                                                                                                     |
| BR-ATT-010         | TC-DUP-002                                                                                                                                                                                     |
| BR-ATT-011         | TC-MVS-001, TC-MVS-002                                                                                                                                                                         |
| BR-ATT-012         | TC-DEP-001, TC-DEP-003                                                                                                                                                                         |
| BR-ATT-013         | TC-BR-001                                                                                                                                                                                      |
| BR-ATT-014         | TC-DAY-003                                                                                                                                                                                     |
| BR-ATT-015         | TC-DAY-001                                                                                                                                                                                     |
| BR-ATT-016         | TC-DUP-003                                                                                                                                                                                     |
| BR-ATT-017         | TC-DUP-004                                                                                                                                                                                     |
| BR-ATT-018         | TC-CHD-004                                                                                                                                                                                     |
| BR-ATT-019         | TC-CHD-011                                                                                                                                                                                     |
| BR-ATT-020         | TC-STF-006                                                                                                                                                                                     |
| BR-ATT-021         | TC-COR-002                                                                                                                                                                                     |
| BR-ATT-022         | TC-COR-001                                                                                                                                                                                     |
| BR-ATT-023         | TC-COR-003                                                                                                                                                                                     |
| BR-ATT-024         | TC-COR-001, TC-COR-007                                                                                                                                                                         |
| BR-ATT-025         | TC-COR-004                                                                                                                                                                                     |
| BR-ATT-026         | TC-COR-005                                                                                                                                                                                     |
| BR-ATT-027         | TC-COR-006                                                                                                                                                                                     |
| BR-ATT-028         | TC-BR-002                                                                                                                                                                                      |
| BR-ATT-029         | TC-TIM-001                                                                                                                                                                                     |
| BR-ATT-030         | TC-DAY-002                                                                                                                                                                                     |
| BR-ATT-031         | TC-TIM-002                                                                                                                                                                                     |
| BR-ATT-032         | TC-OFF-001                                                                                                                                                                                     |
| BR-ATT-033         | TC-BR-003                                                                                                                                                                                      |
| BR-ATT-034         | TC-BR-004                                                                                                                                                                                      |
| BR-ATT-035         | TC-BR-005                                                                                                                                                                                      |
| BR-ATT-036         | TC-RPT-001, TC-RPT-003                                                                                                                                                                         |
| DATA-001           | TC-DATA-001                                                                                                                                                                                    |
| DATA-002           | TC-DATA-002                                                                                                                                                                                    |
| DATA-003           | TC-STU-001                                                                                                                                                                                     |
| DATA-004           | TC-CRD-001                                                                                                                                                                                     |
| DATA-005           | TC-DATA-003                                                                                                                                                                                    |
| DATA-006           | TC-DATA-004                                                                                                                                                                                    |
| DATA-007           | TC-DATA-005                                                                                                                                                                                    |
| DATA-008           | TC-DATA-006                                                                                                                                                                                    |
| DATA-009           | TC-AUD-001, TC-INT-005                                                                                                                                                                         |
| DATA-010           | TC-TIM-001                                                                                                                                                                                     |
| DATA-011           | TC-DUP-005, TC-INT-003                                                                                                                                                                         |
| DATA-012           | TC-AUD-002                                                                                                                                                                                     |
| DATA-013           | TC-SEC-002                                                                                                                                                                                     |
| DATA-014           | TC-API-003                                                                                                                                                                                     |
| DATA-015           | TC-IMP-001                                                                                                                                                                                     |
| DATA-016           | TC-DATA-007                                                                                                                                                                                    |
| DATA-017           | TC-DATA-008                                                                                                                                                                                    |
| DATA-018           | TC-DATA-009                                                                                                                                                                                    |
| DATA-019           | TC-DATA-010                                                                                                                                                                                    |
| DATA-020           | TC-DATA-011                                                                                                                                                                                    |
| DATA-021           | TC-RPT-004                                                                                                                                                                                     |
| DATA-022           | TC-DATA-012                                                                                                                                                                                    |
| DATA-023           | TC-INT-007, TC-OFF-002                                                                                                                                                                         |
| DATA-024           | TC-INT-006                                                                                                                                                                                     |
| FR-001             | TC-ARR-001                                                                                                                                                                                     |
| FR-002             | TC-INT-001                                                                                                                                                                                     |
| FR-003             | TC-UNK-002, TC-HW-014                                                                                                                                                                          |
| FR-004             | TC-INT-002                                                                                                                                                                                     |
| FR-005             | TC-CHD-004, TC-INT-003, TC-RES-009                                                                                                                                                             |
| FR-006             | TC-CHD-005, TC-RES-010                                                                                                                                                                         |
| FR-007             | TC-DUP-005, TC-HW-015                                                                                                                                                                          |
| FR-008             | TC-CHD-011, TC-HW-016, TC-E2E-006, TC-RES-003                                                                                                                                                  |
| FR-009             | TC-HW-010                                                                                                                                                                                      |
| FR-010             | TC-FR-001                                                                                                                                                                                      |
| FR-011             | TC-CHD-006                                                                                                                                                                                     |
| FR-012             | TC-CHD-010                                                                                                                                                                                     |
| FR-013             | TC-FR-002                                                                                                                                                                                      |
| FR-014             | TC-UNK-001, TC-UNK-002, TC-E2E-003                                                                                                                                                             |
| FR-015             | TC-UNK-003                                                                                                                                                                                     |
| FR-016             | TC-UNK-004                                                                                                                                                                                     |
| FR-017             | TC-UNK-005                                                                                                                                                                                     |
| FR-018             | TC-ARR-001                                                                                                                                                                                     |
| FR-019             | TC-DUP-001, TC-E2E-003                                                                                                                                                                         |
| FR-020             | TC-DEP-001, TC-DEP-002, TC-DEP-003                                                                                                                                                             |
| FR-021             | TC-DUP-002                                                                                                                                                                                     |
| FR-022             | TC-MVS-001, TC-MVS-002                                                                                                                                                                         |
| FR-023             | TC-DUP-003, TC-HW-007                                                                                                                                                                          |
| FR-024             | TC-DUP-004, TC-DUP-006                                                                                                                                                                         |
| FR-025             | TC-DUP-005                                                                                                                                                                                     |
| FR-026             | TC-DAY-003                                                                                                                                                                                     |
| FR-027             | TC-FR-003                                                                                                                                                                                      |
| FR-028             | TC-TIM-002, TC-RES-015                                                                                                                                                                         |
| FR-029             | TC-DAY-002, TC-TIM-002                                                                                                                                                                         |
| FR-030             | TC-FR-004                                                                                                                                                                                      |
| FR-031             | TC-CHD-001                                                                                                                                                                                     |
| FR-032             | TC-CHD-002                                                                                                                                                                                     |
| FR-033             | TC-CHD-003                                                                                                                                                                                     |
| FR-034             | TC-CHD-012                                                                                                                                                                                     |
| FR-035             | TC-CHD-004                                                                                                                                                                                     |
| FR-036             | TC-ARR-002, TC-STF-001                                                                                                                                                                         |
| FR-037             | TC-ARR-002, TC-E2E-001                                                                                                                                                                         |
| FR-038             | TC-STF-002, TC-INT-004                                                                                                                                                                         |
| FR-039             | TC-FR-005                                                                                                                                                                                      |
| FR-040             | TC-STF-001                                                                                                                                                                                     |
| FR-041             | TC-STF-003                                                                                                                                                                                     |
| FR-042             | TC-STF-004, TC-BK-007                                                                                                                                                                          |
| FR-043             | TC-STF-004                                                                                                                                                                                     |
| FR-044             | TC-FR-006                                                                                                                                                                                      |
| FR-045             | TC-COR-002                                                                                                                                                                                     |
| FR-046             | TC-COR-001                                                                                                                                                                                     |
| FR-047             | TC-COR-003                                                                                                                                                                                     |
| FR-048             | TC-COR-001, TC-COR-007, TC-E2E-005                                                                                                                                                             |
| FR-049             | TC-COR-004                                                                                                                                                                                     |
| FR-050             | TC-COR-005                                                                                                                                                                                     |
| FR-051             | TC-COR-006                                                                                                                                                                                     |
| FR-052             | TC-COR-009                                                                                                                                                                                     |
| FR-053             | TC-COR-008                                                                                                                                                                                     |
| FR-054             | TC-DAY-001, TC-E2E-004                                                                                                                                                                         |
| FR-055             | TC-STF-005                                                                                                                                                                                     |
| FR-056             | TC-DAY-001, TC-STF-005                                                                                                                                                                         |
| FR-057             | TC-STU-001, TC-E2E-009, TC-UAT-002                                                                                                                                                             |
| FR-058             | TC-STU-002                                                                                                                                                                                     |
| FR-059             | TC-UNK-004, TC-STU-003                                                                                                                                                                         |
| FR-060             | TC-STU-003                                                                                                                                                                                     |
| FR-061             | TC-STU-004                                                                                                                                                                                     |
| FR-062             | TC-STU-004                                                                                                                                                                                     |
| FR-063             | TC-STU-004                                                                                                                                                                                     |
| FR-064             | TC-CRD-001, TC-E2E-009                                                                                                                                                                         |
| FR-065             | TC-CRD-001                                                                                                                                                                                     |
| FR-066             | TC-UNK-003, TC-CRD-002                                                                                                                                                                         |
| FR-067             | TC-DEP-002                                                                                                                                                                                     |
| FR-068             | TC-CRD-002                                                                                                                                                                                     |
| FR-069             | TC-FR-007                                                                                                                                                                                      |
| FR-070             | TC-STF-008                                                                                                                                                                                     |
| FR-071             | TC-FR-008                                                                                                                                                                                      |
| FR-072             | TC-SEC-001                                                                                                                                                                                     |
| FR-073             | TC-STF-007                                                                                                                                                                                     |
| FR-074             | TC-STF-007                                                                                                                                                                                     |
| FR-075             | TC-E2E-010, TC-SEC-007                                                                                                                                                                         |
| FR-076             | TC-SEC-008                                                                                                                                                                                     |
| FR-077             | TC-SEC-017                                                                                                                                                                                     |
| FR-078             | TC-FR-009                                                                                                                                                                                      |
| FR-079             | TC-FR-010                                                                                                                                                                                      |
| FR-080             | TC-STF-006, TC-HW-011, TC-RES-011                                                                                                                                                              |
| FR-081             | TC-HW-013                                                                                                                                                                                      |
| FR-082             | TC-STF-006                                                                                                                                                                                     |
| FR-083             | TC-FR-011                                                                                                                                                                                      |
| FR-084             | TC-RPT-001, TC-INT-006                                                                                                                                                                         |
| FR-085             | TC-DAY-001                                                                                                                                                                                     |
| FR-086             | TC-RPT-002                                                                                                                                                                                     |
| FR-087             | TC-RPT-002                                                                                                                                                                                     |
| FR-088             | TC-RPT-003, TC-E2E-008                                                                                                                                                                         |
| FR-089             | TC-RPT-004                                                                                                                                                                                     |
| FR-090             | TC-COR-006                                                                                                                                                                                     |
| FR-091             | TC-FR-012                                                                                                                                                                                      |
| FR-092             | TC-IMP-001, TC-IMP-002                                                                                                                                                                         |
| FR-093             | TC-IMP-001                                                                                                                                                                                     |
| FR-094             | TC-IMP-003                                                                                                                                                                                     |
| FR-095             | TC-IMP-003                                                                                                                                                                                     |
| FR-096             | TC-E2E-007, TC-RES-007, TC-OFF-001                                                                                                                                                             |
| FR-097             | TC-OFF-001, TC-OFF-002                                                                                                                                                                         |
| FR-098             | TC-OFF-001                                                                                                                                                                                     |
| FR-099             | TC-INT-007, TC-RES-016, TC-RES-017                                                                                                                                                             |
| FR-100             | TC-RES-007, TC-RES-012, TC-OFF-003                                                                                                                                                             |
| FR-101             | TC-OFF-004                                                                                                                                                                                     |
| FR-102             | TC-AUD-001, TC-AUD-002, TC-INT-005                                                                                                                                                             |
| FR-103             | TC-AUD-003                                                                                                                                                                                     |
| FR-104             | TC-UAT-003                                                                                                                                                                                     |
| FR-105             | TC-FR-013                                                                                                                                                                                      |
| FR-106             | TC-LOC-001                                                                                                                                                                                     |
| FR-107             | TC-CHD-008                                                                                                                                                                                     |
| FR-108             | TC-DEP-003, TC-TIM-001                                                                                                                                                                         |
| FR-109             | TC-INT-008                                                                                                                                                                                     |
| FR-110             | TC-API-003                                                                                                                                                                                     |
| FR-111             | TC-API-001                                                                                                                                                                                     |
| FR-112             | TC-API-003                                                                                                                                                                                     |
| FR-113             | TC-FR-014                                                                                                                                                                                      |
| FR-114             | TC-FR-015                                                                                                                                                                                      |
| FR-115             | TC-RPT-003                                                                                                                                                                                     |
| HW-001             | TC-HW-001, TC-HW-003, TC-HW-004, TC-HW-006                                                                                                                                                     |
| HW-002             | TC-CHD-003, TC-HW-007, TC-INT-001                                                                                                                                                              |
| HW-003             | TC-HW-001, TC-HW-002, TC-HW-005                                                                                                                                                                |
| HW-004             | TC-HW-015                                                                                                                                                                                      |
| HW-005             | TC-HW-012                                                                                                                                                                                      |
| HW-006             | TC-HW-017                                                                                                                                                                                      |
| HW-007             | TC-CHD-009                                                                                                                                                                                     |
| HW-008             | TC-HW-011                                                                                                                                                                                      |
| HW-009             | TC-RES-004                                                                                                                                                                                     |
| HW-010             | TC-HW-018                                                                                                                                                                                      |
| HW-011             | TC-HW-008, TC-HW-009                                                                                                                                                                           |
| HW-012             | TC-HW-001, TC-HW-002, TC-HW-003, TC-HW-004, TC-HW-005, TC-HW-006, TC-HW-007, TC-HW-008, TC-HW-009, TC-HW-010, TC-HW-011, TC-HW-012, TC-HW-013, TC-HW-014, TC-HW-015, TC-HW-016                 |
| HW-013             | TC-HW-019                                                                                                                                                                                      |
| HW-014             | TC-HW-020                                                                                                                                                                                      |
| HW-015             | TC-HW-021                                                                                                                                                                                      |
| HW-016             | TC-HW-013                                                                                                                                                                                      |
| HW-017             | TC-HW-022                                                                                                                                                                                      |
| HW-018             | TC-HW-023                                                                                                                                                                                      |
| HW-019             | TC-HW-024                                                                                                                                                                                      |
| HW-020             | TC-BK-005, TC-UAT-004                                                                                                                                                                          |
| NFR-001            | TC-PERF-001, TC-PERF-002                                                                                                                                                                       |
| NFR-002            | TC-NFR-001                                                                                                                                                                                     |
| NFR-003            | TC-PERF-003                                                                                                                                                                                    |
| NFR-004            | TC-NFR-002                                                                                                                                                                                     |
| NFR-005            | TC-STF-003, TC-PERF-005                                                                                                                                                                        |
| NFR-006            | TC-STF-002, TC-PERF-004                                                                                                                                                                        |
| NFR-007            | TC-NFR-003                                                                                                                                                                                     |
| NFR-008            | TC-STF-004                                                                                                                                                                                     |
| NFR-009            | TC-PERF-006                                                                                                                                                                                    |
| NFR-010            | TC-PERF-002, TC-PERF-008                                                                                                                                                                       |
| NFR-011            | TC-UNK-001                                                                                                                                                                                     |
| NFR-012            | TC-DUP-001                                                                                                                                                                                     |
| NFR-013            | TC-CHD-004, TC-RES-005, TC-PIL-003                                                                                                                                                             |
| NFR-014            | TC-DUP-004, TC-RES-016                                                                                                                                                                         |
| NFR-015            | TC-PIL-003                                                                                                                                                                                     |
| NFR-016            | TC-HW-001                                                                                                                                                                                      |
| NFR-017            | TC-STF-006                                                                                                                                                                                     |
| NFR-018            | TC-PERF-009                                                                                                                                                                                    |
| NFR-019            | TC-NFR-004                                                                                                                                                                                     |
| NFR-020            | TC-NFR-005                                                                                                                                                                                     |
| NFR-021            | TC-STF-002                                                                                                                                                                                     |
| NFR-022            | TC-NFR-006                                                                                                                                                                                     |
| NFR-023            | TC-NFR-007                                                                                                                                                                                     |
| NFR-024            | TC-CHD-011, TC-RES-001, TC-RES-002                                                                                                                                                             |
| NFR-025            | TC-NFR-008                                                                                                                                                                                     |
| NFR-026            | TC-RES-001, TC-RES-002, TC-RES-004, TC-RES-006                                                                                                                                                 |
| NFR-027            | TC-RES-012                                                                                                                                                                                     |
| NFR-028            | TC-COR-007                                                                                                                                                                                     |
| NFR-029            | TC-NFR-009                                                                                                                                                                                     |
| NFR-030            | TC-NFR-010                                                                                                                                                                                     |
| NFR-031            | TC-OFF-003                                                                                                                                                                                     |
| NFR-032            | TC-NFR-011                                                                                                                                                                                     |
| NFR-033            | TC-RES-014, TC-BK-004                                                                                                                                                                          |
| NFR-034            | TC-RES-014, TC-BK-003, TC-BK-006                                                                                                                                                               |
| NFR-035            | TC-NFR-012                                                                                                                                                                                     |
| NFR-036            | TC-NFR-013                                                                                                                                                                                     |
| NFR-037            | TC-BK-005                                                                                                                                                                                      |
| NFR-038            | TC-RES-013, TC-BK-001, TC-BK-008                                                                                                                                                               |
| NFR-039            | TC-BK-010                                                                                                                                                                                      |
| NFR-040            | TC-BK-010                                                                                                                                                                                      |
| NFR-041            | TC-BK-011                                                                                                                                                                                      |
| NFR-042            | TC-BK-002                                                                                                                                                                                      |
| NFR-043            | TC-BK-002                                                                                                                                                                                      |
| NFR-044            | TC-BK-011                                                                                                                                                                                      |
| NFR-045            | TC-SEC-012                                                                                                                                                                                     |
| NFR-046            | TC-NFR-014                                                                                                                                                                                     |
| NFR-047            | TC-STF-007                                                                                                                                                                                     |
| NFR-048            | TC-NFR-015                                                                                                                                                                                     |
| NFR-049            | TC-SEC-002                                                                                                                                                                                     |
| NFR-050            | TC-NFR-016                                                                                                                                                                                     |
| NFR-051            | TC-NFR-017                                                                                                                                                                                     |
| NFR-052            | TC-NFR-018                                                                                                                                                                                     |
| NFR-053            | TC-NFR-019                                                                                                                                                                                     |
| NFR-054            | TC-NFR-020                                                                                                                                                                                     |
| NFR-055            | TC-NFR-021                                                                                                                                                                                     |
| NFR-056            | TC-CHD-002                                                                                                                                                                                     |
| NFR-057            | TC-NFR-022                                                                                                                                                                                     |
| NFR-058            | TC-NFR-023                                                                                                                                                                                     |
| NFR-059            | TC-SEC-014                                                                                                                                                                                     |
| NFR-060            | TC-NFR-024                                                                                                                                                                                     |
| NFR-061            | TC-NFR-025                                                                                                                                                                                     |
| NFR-062            | TC-NFR-026                                                                                                                                                                                     |
| NFR-063            | TC-PERF-007, TC-PERF-008                                                                                                                                                                       |
| NFR-064            | TC-NFR-027                                                                                                                                                                                     |
| NFR-065            | TC-NFR-028                                                                                                                                                                                     |
| NFR-066            | TC-NFR-029                                                                                                                                                                                     |
| NFR-067            | TC-NFR-030                                                                                                                                                                                     |
| NFR-068            | TC-CHU-001, TC-CHU-002, TC-CHU-003, TC-CHU-004, TC-CHU-005, TC-CHU-006, TC-CHU-007, TC-CHU-008, TC-CHU-009, TC-CHU-010, TC-CHU-011, TC-CHU-012, TC-CHU-013, TC-CHU-014, TC-CHU-015             |
| NFR-069            | TC-CHU-001, TC-CHU-002, TC-CHU-003                                                                                                                                                             |
| NFR-070            | TC-CHD-001                                                                                                                                                                                     |
| NFR-071            | TC-CHD-007                                                                                                                                                                                     |
| NFR-072            | TC-HW-006                                                                                                                                                                                      |
| NFR-073            | TC-STF-001                                                                                                                                                                                     |
| NFR-074            | TC-E2E-002                                                                                                                                                                                     |
| NFR-075            | TC-NFR-031                                                                                                                                                                                     |
| NFR-076            | TC-NFR-032                                                                                                                                                                                     |
| NFR-077            | TC-IMP-002, TC-LOC-001                                                                                                                                                                         |
| NFR-078            | TC-NFR-033                                                                                                                                                                                     |
| NFR-079            | TC-NFR-034                                                                                                                                                                                     |
| NFR-080            | TC-ACC-001, TC-ACC-003, TC-ACC-005, TC-ACC-007                                                                                                                                                 |
| NFR-081            | TC-ACC-004                                                                                                                                                                                     |
| NFR-082            | TC-NFR-035                                                                                                                                                                                     |
| NFR-083            | TC-ACC-006                                                                                                                                                                                     |
| NFR-084            | TC-CHD-007                                                                                                                                                                                     |
| NFR-085            | TC-ACC-002                                                                                                                                                                                     |
| NFR-086            | TC-ACC-008                                                                                                                                                                                     |
| NFR-087            | TC-NFR-036                                                                                                                                                                                     |
| NFR-088            | TC-RES-008, TC-PERF-010                                                                                                                                                                        |
| NFR-089            | TC-PERF-010                                                                                                                                                                                    |
| NFR-090            | TC-NFR-037                                                                                                                                                                                     |
| NFR-091            | TC-RES-012                                                                                                                                                                                     |
| NFR-092            | TC-NFR-038                                                                                                                                                                                     |
| NFR-093            | TC-NFR-039                                                                                                                                                                                     |
| NFR-094            | TC-NFR-040                                                                                                                                                                                     |
| NFR-095            | TC-NFR-041                                                                                                                                                                                     |
| NFR-096            | TC-NFR-042                                                                                                                                                                                     |
| NFR-097            | TC-NFR-043                                                                                                                                                                                     |
| NFR-098            | TC-NFR-044                                                                                                                                                                                     |
| NFR-099            | TC-NFR-045                                                                                                                                                                                     |
| NFR-100            | TC-NFR-046                                                                                                                                                                                     |
| NFR-101            | TC-NFR-047                                                                                                                                                                                     |
| NFR-102            | TC-NFR-048                                                                                                                                                                                     |
| NFR-103            | TC-NFR-049                                                                                                                                                                                     |
| NFR-104            | TC-NFR-050                                                                                                                                                                                     |
| NFR-105            | TC-NFR-051                                                                                                                                                                                     |
| NFR-106            | TC-NFR-052                                                                                                                                                                                     |
| NFR-107            | TC-NFR-053                                                                                                                                                                                     |
| NFR-108            | TC-NFR-054                                                                                                                                                                                     |
| NFR-109            | TC-NFR-055                                                                                                                                                                                     |
| OPS-001            | TC-OPS-001                                                                                                                                                                                     |
| OPS-002            | TC-OPS-002                                                                                                                                                                                     |
| OPS-003            | TC-OPS-003                                                                                                                                                                                     |
| OPS-004            | TC-OPS-004                                                                                                                                                                                     |
| OPS-005            | TC-OPS-005                                                                                                                                                                                     |
| OPS-006            | TC-OPS-006                                                                                                                                                                                     |
| OPS-007            | TC-OPS-007                                                                                                                                                                                     |
| OPS-008            | TC-BK-001                                                                                                                                                                                      |
| OPS-009            | TC-OPS-008                                                                                                                                                                                     |
| OPS-010            | TC-RES-013, TC-BK-009                                                                                                                                                                          |
| OPS-011            | TC-OPS-009                                                                                                                                                                                     |
| OPS-012            | TC-SEC-013                                                                                                                                                                                     |
| OPS-013            | TC-OPS-010                                                                                                                                                                                     |
| OPS-014            | TC-OPS-011                                                                                                                                                                                     |
| OPS-015            | TC-OPS-012                                                                                                                                                                                     |
| OPS-016            | TC-OPS-013                                                                                                                                                                                     |
| OPS-017            | TC-OPS-014                                                                                                                                                                                     |
| OPS-018            | TC-OPS-015                                                                                                                                                                                     |
| OPS-019            | TC-OPS-016                                                                                                                                                                                     |
| OPS-020            | TC-OPS-017                                                                                                                                                                                     |
| OPS-021            | TC-OPS-018                                                                                                                                                                                     |
| OPS-022            | TC-OPS-019                                                                                                                                                                                     |
| OPS-023            | TC-OPS-020                                                                                                                                                                                     |
| OPS-024            | TC-OPS-021                                                                                                                                                                                     |
| OPS-025            | TC-OPS-022                                                                                                                                                                                     |
| OPS-026            | TC-OPS-023                                                                                                                                                                                     |
| OPS-027            | TC-OPS-024                                                                                                                                                                                     |
| OPS-028            | TC-PIL-001                                                                                                                                                                                     |
| SEC-001            | TC-CHD-010, TC-SEC-016                                                                                                                                                                         |
| SEC-002            | TC-CHD-010, TC-SEC-003                                                                                                                                                                         |
| SEC-003            | TC-CHD-002                                                                                                                                                                                     |
| SEC-004            | TC-UNK-002, TC-SEC-004, TC-OFF-002                                                                                                                                                             |
| SEC-005            | TC-CRD-002, TC-SEC-004                                                                                                                                                                         |
| SEC-006            | TC-COR-005, TC-SEC-001, TC-SEC-002                                                                                                                                                             |
| SEC-007            | TC-STF-007, TC-SEC-006                                                                                                                                                                         |
| SEC-008            | TC-SEC-009                                                                                                                                                                                     |
| SEC-009            | TC-RPT-004, TC-SEC-010                                                                                                                                                                         |
| SEC-010            | TC-SEC-008                                                                                                                                                                                     |
| SEC-011            | TC-STF-007, TC-SEC-005                                                                                                                                                                         |
| SEC-012            | TC-SEC-008                                                                                                                                                                                     |
| SEC-013            | TC-SEC-007                                                                                                                                                                                     |
| SEC-014            | TC-SEC-021                                                                                                                                                                                     |
| SEC-015            | TC-AUD-002                                                                                                                                                                                     |
| SEC-016            | TC-SEC-022                                                                                                                                                                                     |
| SEC-017            | TC-SEC-015                                                                                                                                                                                     |
| SEC-018            | TC-SEC-023                                                                                                                                                                                     |
| SEC-019            | TC-SEC-024                                                                                                                                                                                     |
| SEC-020            | TC-SEC-025                                                                                                                                                                                     |
| SEC-021            | TC-SEC-012                                                                                                                                                                                     |
| SEC-022            | TC-SEC-013                                                                                                                                                                                     |
| SEC-023            | TC-SEC-026                                                                                                                                                                                     |
| SEC-024            | TC-SEC-027                                                                                                                                                                                     |
| SEC-025            | TC-SEC-028                                                                                                                                                                                     |
| SEC-026            | TC-BK-010, TC-BK-011, TC-SEC-018                                                                                                                                                               |
| SEC-027            | TC-SEC-029                                                                                                                                                                                     |
| SEC-028            | TC-AUD-001                                                                                                                                                                                     |
| SEC-029            | TC-AUD-003                                                                                                                                                                                     |
| SEC-030            | TC-SEC-014                                                                                                                                                                                     |
| SEC-031            | TC-SEC-019                                                                                                                                                                                     |
| SEC-032            | TC-SEC-020                                                                                                                                                                                     |
| SEC-033            | TC-SEC-030                                                                                                                                                                                     |
| SEC-034            | TC-SEC-031                                                                                                                                                                                     |
| SEC-035            | TC-SEC-032                                                                                                                                                                                     |
| SEC-036            | TC-SEC-033                                                                                                                                                                                     |
| SEC-037            | TC-SEC-034                                                                                                                                                                                     |
| SEC-038            | TC-SEC-035                                                                                                                                                                                     |
| SEC-039            | TC-STU-001                                                                                                                                                                                     |
| SEC-040            | TC-SEC-036                                                                                                                                                                                     |
| SEC-041            | TC-SEC-037                                                                                                                                                                                     |
| SEC-042            | TC-SEC-038                                                                                                                                                                                     |
| SEC-043            | TC-SEC-039                                                                                                                                                                                     |
| SEC-044            | TC-SEC-019                                                                                                                                                                                     |
| TEST-001           | TC-TEST-001                                                                                                                                                                                    |
| TEST-002           | TC-TEST-002                                                                                                                                                                                    |
| TEST-003           | TC-TEST-003                                                                                                                                                                                    |
| TEST-004           | TC-TEST-004                                                                                                                                                                                    |
| TEST-005           | TC-HW-001                                                                                                                                                                                      |
| TEST-006           | TC-RES-005, TC-RES-006                                                                                                                                                                         |
| TEST-007           | TC-SEC-001                                                                                                                                                                                     |
| TEST-008           | TC-CHU-001, TC-CHU-002, TC-CHU-003, TC-CHU-004, TC-CHU-005, TC-CHU-006, TC-CHU-007, TC-CHU-008, TC-CHU-009, TC-CHU-010, TC-CHU-011, TC-CHU-012, TC-CHU-013, TC-CHU-014, TC-CHU-015             |
| TEST-009           | TC-TEST-005                                                                                                                                                                                    |
| TEST-010           | TC-ACC-001                                                                                                                                                                                     |
| TEST-011           | TC-TEST-006                                                                                                                                                                                    |
| TEST-012           | TC-BK-003                                                                                                                                                                                      |
| TEST-013           | TC-TEST-007                                                                                                                                                                                    |
| TEST-014           | TC-UAT-001                                                                                                                                                                                     |
| TEST-015           | TC-PIL-001                                                                                                                                                                                     |
| TEST-016           | TC-TEST-008                                                                                                                                                                                    |
| UX-001             | TC-CHD-001, TC-CHD-006                                                                                                                                                                         |
| UX-002             | TC-CHD-001                                                                                                                                                                                     |
| UX-003             | TC-UNK-001                                                                                                                                                                                     |
| UX-004             | TC-CHD-005                                                                                                                                                                                     |
| UX-005             | TC-CHD-002                                                                                                                                                                                     |
| UX-006             | TC-CHD-007                                                                                                                                                                                     |
| UX-007             | TC-CHD-007                                                                                                                                                                                     |
| UX-008             | TC-CHD-009                                                                                                                                                                                     |
| UX-009             | TC-CHD-008                                                                                                                                                                                     |
| UX-010             | TC-STF-001                                                                                                                                                                                     |
| UX-011             | TC-STF-006                                                                                                                                                                                     |
| UX-012             | TC-STF-002                                                                                                                                                                                     |
| UX-013             | TC-STF-003                                                                                                                                                                                     |
| UX-014             | TC-UX-001                                                                                                                                                                                      |
| UX-015             | TC-UX-002                                                                                                                                                                                      |
| UX-016             | TC-UX-003                                                                                                                                                                                      |
| UX-017             | TC-UX-004                                                                                                                                                                                      |
| UX-018             | TC-ACC-006                                                                                                                                                                                     |
| UX-019             | TC-ACC-004                                                                                                                                                                                     |
| UX-020             | TC-UX-005                                                                                                                                                                                      |
| UX-021             | TC-UX-006                                                                                                                                                                                      |
| UX-022             | TC-COR-009                                                                                                                                                                                     |
| UX-023             | TC-STF-005                                                                                                                                                                                     |
| UX-024             | TC-UX-007                                                                                                                                                                                      |
| UX-025             | TC-UX-008                                                                                                                                                                                      |
| UX-026             | TC-ACC-002                                                                                                                                                                                     |
| UX-027             | TC-CHD-008, TC-ACC-008                                                                                                                                                                         |
| UX-028             | TC-UX-009                                                                                                                                                                                      |
| UX-029             | TC-UX-010                                                                                                                                                                                      |
| UX-030             | TC-CHD-012, TC-CHU-001, TC-CHU-002, TC-CHU-003, TC-CHU-004, TC-CHU-005, TC-CHU-006, TC-CHU-007, TC-CHU-008, TC-CHU-009, TC-CHU-010, TC-CHU-011, TC-CHU-012, TC-CHU-013, TC-CHU-014, TC-CHU-015 |

*454 requirement IDs, each covered by at least one test case. Full matrix with BIZ and NFR links and evidence columns: BKL-REG-002.*

# 7. Coverage summary

| **Requirement family** | **IDs covered** |
|------------------------|-----------------|
| API                    | 20              |
| BIZ                    | 12              |
| BR-ATT                 | 36              |
| DATA                   | 24              |
| FR                     | 115             |
| HW                     | 20              |
| NFR                    | 109             |
| OPS                    | 28              |
| SEC                    | 44              |
| TEST                   | 16              |
| UX                     | 30              |

# 8. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                          | **Priority** | **Owner** | **Due**                                |
|--------|-------------------------------------------------------------------------------------------------------|--------------|-----------|----------------------------------------|
| OQ-006 | What are the debounce, arrival guard, departure guard, minimum stay, maximum stay and day-close time? | High         | BKL       | Before build freeze; final after pilot |
| OQ-043 | Who signs each quality gate and rollout gate, and who are the UAT testers?                            | High         | BKL       | Before G1                              |
| OQ-044 | What pilot pass thresholds will BKL set after the first-week baseline?                                | High         | Joint     | Pilot week 1                           |

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                                                          | **Sections cited**                                                                                                                                                              |
|------------|----------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                                                       | 2 Phase one scope                                                                                                                                                               |
| Track 5    | Bangladesh Hardware, Scanner and Peripheral Research (Gemini, Prices verified 1 Dec 2026, 35 pp)   | 30                                                                                       | Pilot protocol                                                                                                                                                                  |
| Track 7    | Requirement Gap and Assumption Analysis (Claude, 1 Dec 2026, 52 pp)                                | 5-9                                                                                      | Requirement list                                                                                                                                                                |
| Track 8    | Student Information and Enrollment Lifecycle Research (Claude, 1 Dec 2026, 51 pp)                  | 15-16                                                                                    | Import                                                                                                                                                                          |
| Track 9    | Attendance Workflow and Business Rules Research (Claude, 1 Dec 2026, 81 pp)                        | 19, 28-30, 62-66                                                                         | AC; Corrections; AC-01 to AC-33; Duration                                                                                                                                       |
| Track 10   | Exception, Edge-Case and Failure-Mode Research (Claude, 1 Dec 2026, 60 pp)                         | 29-33                                                                                    | Scenario catalogue                                                                                                                                                              |
| Track 11   | Product Scope, Feature Discovery and Prioritization (Claude, 1 Dec 2026, 59 pp)                    | 1-2                                                                                      | Feature IDs                                                                                                                                                                     |
| Track 12   | Reporting, Dashboard and Operational Analytics Research (Claude, 1 Dec 2026, 46 pp)                | 33-35                                                                                    | RR; RR-01 to RR-03                                                                                                                                                              |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 36-38                                                                                    | AC; AC-17; AC-13                                                                                                                                                                |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 13-14, 28-29, 35-37                                                                      | Flows; Correction UX; UX-COR-07                                                                                                                                                 |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 19-21, 29-30                                                                             | Pilot plan; Pipeline                                                                                                                                                            |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 22-23                                                                                    | Offline                                                                                                                                                                         |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 25, 31-33                                                                                | Ledger; Duplicates                                                                                                                                                              |
| Track 18   | API and Future IMS Integration Research (Claude, 1 Dec 2026, 45 pp)                                | 4-5, 19-21                                                                               | Acceptance; Idempotency                                                                                                                                                         |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 19-20, 44-46                                                                             | Testing; Role matrix                                                                                                                                                            |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 15-17, 35-45                                                                        | Executive summary; Durability; Validation methods                                                                                                                               |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 8-10, 11-14, 16-18, 18-20, 18-21, 20-21, 21-23, 23-26, 26-31, 28-30, 33-38, 42-45, 45-47 | Sample test cases; CH-01 to CH-15; HW-01 to HW-16; INT, E2E; FR-01 to FR-17; Perf, a11y; UAT, Pilot; Test data synthetic only; Environments; INT-02; Concurrency; D1-D2; D3; D4 |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 17-18                                                                                    | Restore verification                                                                                                                                                            |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4                                                                                        | 6 Rules for the documents; 5 Open items                                                                                                                                         |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                                                                     | **Source**                         |
|-------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                                                                | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                                                                 | Brief Part 7                       |
| AB Report                           | Monthly report in IMS where a center updates relevant student status information for the previous month.                                                           | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                                                             | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                                                              | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                                                                  | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                                                          | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                                                                 | Brief Part 7                       |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                                                           | Brief Part 7                       |
| Unknown Code                        | Identifier that cannot be matched to an eligible student record.                                                                                                   | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                                                              | Brief Part 7; Track 7 CF-01        |
| API-ready                           | Designed to support future integration through controlled interfaces without fundamental rebuilding; defined by five testable deliverables.                        | Brief Part 7; Track 24 p.16-17     |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001).                                          | Track 25 B1; Track 15 p.3-4        |
| Scan event                          | Immutable record of one scan attempt (raw value, capture time, station, unique event ID, outcome).                                                                 | Track 9 p.3-6; Track 17 p.6-10     |
| Attendance event                    | Validated arrival or departure derived from a scan or a staff entry.                                                                                               | Track 17 p.6-10                    |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                                                                 | Track 9 p.24-26                    |
| Corrected / Needs review            | Session flags. Corrected = changed by a correction record; Needs review = requires staff attention.                                                                | Track 9 p.24-26                    |
| Ignored repeat                      | Scan within a guard window that creates no attendance event but is logged and visible to staff.                                                                    | Track 9 p.3-6                      |
| Debounce                            | Capture-side suppression of the same code at the same station within about 2 seconds (provisional).                                                                | Track 9 BR-ATT-016; Track 25 s.3   |
| Arrival guard / Departure guard     | Minimum time after an arrival before a scan can count as departure (provisional 5 min) and time after a departure in which a scan is a repeat (provisional 2 min). | Track 9 BR-ATT-007, BR-ATT-010     |
| Day close                           | Point (provisional: local midnight) when open sessions become Incomplete and enter the review queue.                                                               | Track 9 BR-ATT-015                 |
| Period lock                         | Manual lock of a reporting month after the AB Report step; later corrections need approval and are flagged.                                                        | Track 9 BR-ATT-027                 |
| Keyboard-wedge (HID keyboard) mode  | Scanner mode in which a scan arrives as typed characters followed by Enter; a web page cannot see whether the scanner is plugged in.                               | Track 15 p.1-2; Track 22 p.12      |
| Companion agent                     | Optional small local program that reports scanner presence and station health; built only if the pilot shows a need.                                               | Track 25 C5; Track 22 p.12-13      |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                                                        | Track 16 p.22-23; Track 20 p.15-17 |
| Idempotency-Key                     | Request header carrying a unique key per scan so a retried request never creates a second record.                                                                  | Track 18 p.19-21; Track 17 p.31-33 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).                                                 | Track 22 p.34 (NIST)               |
| HQ                                  | BKL head office.                                                                                                                                                   | Track 19 p.19                      |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                                                      | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                                                   | Track 16 p.17                      |
| RTM                                 | Requirements Traceability Matrix.                                                                                                                                  | Brief Part 7                       |
| ASVS                                | OWASP Application Security Verification Standard (version 5.0).                                                                                                    | Track 19 p.37-39; Track 20 p.35-45 |
