<!-- SOURCE: BKL-DOC-038_UAT-Plan-and-Scripts.docx | Drive ID: 1k-OCbjnPzTliFNn9jkhHRAZujsslg4qW | Link: https://drive.google.com/file/d/1k-OCbjnPzTliFNn9jkhHRAZujsslg4qW/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**User Acceptance Testing (UAT) Plan and Scripts**

BKL-DOC-038

*Gives UAT objectives, participants, step-by-step scripts, criteria and BKL sign-off templates.*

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

| Document ID                        | BKL-DOC-038                                                                                                                                                                               |
|------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | User Acceptance Testing (UAT) Plan and Scripts                                                                                                                                            |
| Version                            | 1.0                                                                                                                                                                                       |
| Status                             | Issued for BKL review                                                                                                                                                                     |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                                                               |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                                                                  |
| Project                            | BKL Student Attendance System                                                                                                                                                             |
| Date                               | 1 December 2026                                                                                                                                                                           |
| Document owner (role)              | Nimikh QA Lead with BKL UAT coordinator                                                                                                                                                   |
| Intended audience                  | BKL testers and approvers                                                                                                                                                                 |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                                                             |
| Approval status                    | Not yet approved by BKL                                                                                                                                                                   |
| Research tracks (required mapping) | Track 1, Track 2, Track 7, Track 9, Track 10, Track 11, Track 12, Track 13, Track 14, Track 20, Track 21, Track 23, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-026, BKL-DOC-027, BKL-DOC-034, BKL-DOC-041, BKL-DOC-047, BKL-DOC-049, BKL-DOC-031, BKL-DOC-003                                                                                    |
| File names                         | BKL-DOC-038_UAT-Plan-and-Scripts.docx and BKL-DOC-038_UAT-Plan-and-Scripts.pdf                                                                                                            |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**                      | **Status**                          |
|-----------------------|-----------------------------------------|-------------------------------------|
| Nimikh document owner | Nimikh QA Lead with BKL UAT coordinator | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                               | Pending sign-off                    |
| BKL approver          | Named by BKL                            | Not yet approved by BKL             |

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

**2. UAT objectives**

**3. Participants**

**4. Environments and schedule**

**5. Entry criteria**

**6. Scenarios**

**7. UAT scripts**

**8. Acceptance criteria**

**9. UAT defects and change requests**

**10. Sign-off templates**

> 10.1 Role approval (one per role)
>
> 10.2 Overall UAT approval (stored with G5 evidence)

**11. After UAT**

**12. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Gives UAT objectives, participants, step-by-step scripts, criteria and BKL sign-off templates. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** How BKL's own people accept the system: objectives, participants, environments, entry criteria, scenarios, step-by-step scripts with expected results, acceptance criteria, how UAT defects and change requests are handled, and the sign-off templates BKL completes per role and overall. UAT is run by BKL people; Nimikh observes and records.

**Audience.** BKL testers and approvers. **Owner role.** Nimikh QA Lead with BKL UAT coordinator.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. UAT objectives

- Confirm the system supports BKL's real center routine: twice-weekly visits of about 30 minutes per subject, afternoon and evening classes, the paper record book and the monthly AB Report step in IMS *\[Source: Track 1, page 1, Section Daily routine\]* *\[Source: Track 1, page 1, Section Schedule\]*.

- Confirm each role can do its daily tasks without help after training *\[Source: Track 21, page 42-43, Section UAT\]*.

- Confirm the attendance rules behave as BKL approved them (DOC-005) *\[Source: Track 9, page 78-80, Section D2-D3\]*.

- Confirm the monthly summary helps the AB Report with zero unexplained differences against paper *\[Source: Track 12, page 1-2, Section Executive summary\]*.

# 3. Participants

| **Role**                                   | **Who (BKL names, OQ-043)**   | **Scripts**                       | **Basis**                                                                                           |
|--------------------------------------------|-------------------------------|-----------------------------------|-----------------------------------------------------------------------------------------------------|
| Instructor (owner-instructor or assistant) | At least one per pilot center | UAT-01 to UAT-05                  | *\[Source: Track 21, page 42-43, Section UAT\]* *\[Source: Track 2, page 21-23, Section Personas\]* |
| Center Lead (Instructor / Center Manager)  | One per pilot center          | UAT-06 to UAT-08                  | *\[Source: Track 14, page 4-5, Section Personas\]*                                                  |
| HQ Administrator                           | One                           | UAT-09, UAT-10                    | *\[Source: Track 21, page 42-43, Section UAT\]*                                                     |
| IT personnel                               | One                           | UAT-11, UAT-12                    | *\[Source: Track 21, page 42-43, Section UAT\]*                                                     |
| Observer / recorder                        | Nimikh QA                     | All (records only; does not help) | *\[Source: Track 21, page 42-43, Section UAT\]*                                                     |

Include at least two participants with low computer use, as Track 14 recommends for staff usability rounds; only 11.3% of people in Bangladesh use a computer (BSS, April 2026, via Track 14) *\[Source: Track 14, page 33-34, Section Staff usability testing\]* *\[Source: Track 14, page 1-2, Section Executive summary\]*.

# 4. Environments and schedule

UAT round one runs in staging on synthetic data; round two runs in the pilot under BKL's rules (DOC-026). Scripts exist in Bangla and English. Participants record pass/fail, time, difficulty (1-5) and comments; a debrief follows each session *\[Source: Track 21, page 42-43, Section UAT\]*.

# 5. Entry criteria

| **\#** | **Criterion**                                                        | **Evidence**                    |
|--------|----------------------------------------------------------------------|---------------------------------|
| 1      | G1 passed; no open S1                                                | G1 record                       |
| 2      | Staff trained and competence signed off                              | Training records (DOC-026)      |
| 3      | Attendance rule parameters approved or explicitly marked provisional | Decision log (DOC-032)          |
| 4      | UAT data loaded (D-2) and accounts issued                            | Environment checklist (DOC-035) |
| 5      | Scripts translated and reviewed                                      | Bangla and English scripts      |

# 6. Scenarios

Scenarios come from the BKL brief's seven-step process and the gaps Track 7 found (opening, closing, corrections, unknown codes, deactivation, AB export) *\[Source: Track 7, page 15-18, Section Missing items\]*, the Track 10 exceptions that staff resolve *\[Source: Track 10, page 59-60, Section D-01\]*, the staff flows F1-F8 *\[Source: Track 14, page 28-29, Section Flows F1-F8\]*, the minimum pilot reporting set *\[Source: Track 12, page 1-2, Section Executive summary\]*, and the Option B scope *\[Source: Track 11, page 1-2, Section Six parts\]*. Child-facing behaviour is accepted through the child usability rounds (DOC-041), not through UAT; UAT participants watch children's outcomes on the staff screen *\[Source: Track 13, page 1, Section Executive summary\]*.

# 7. UAT scripts

### UAT-01 Instructor: Run an afternoon session's check-ins

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Environment</strong></th>
<th>Staging with D-2, or pilot center</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Steps</strong></td>
<td><p>1. Open the Today screen at the start of class.</p>
<p>2. Let six test students scan in at the station (or scan their test cards).</p>
<p>3. Watch the 'In the center now' list.</p>
<p>4. Ask: is student S-1003 here? Find the answer on screen.</p></td>
</tr>
<tr class="even">
<td><strong>Expected result</strong></td>
<td>Each arrival appears within 5 s; the present count matches the six; finding S-1003 takes under 10 s (provisional)</td>
</tr>
<tr class="odd">
<td><strong>Requirements</strong></td>
<td>FR-036, FR-037, NFR-073</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>[ ] Pass [ ] Fail</td>
</tr>
<tr class="odd">
<td><strong>Time taken</strong></td>
<td></td>
</tr>
<tr class="even">
<td><strong>Difficulty (1 easy - 5 hard)</strong></td>
<td></td>
</tr>
<tr class="odd">
<td><strong>Comments</strong></td>
<td></td>
</tr>
</tbody>
</table>

### UAT-02 Instructor: Fix a missed check-out

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Environment</strong></th>
<th>Staging</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Steps</strong></td>
<td><p>1. Find a student who left without scanning out.</p>
<p>2. Open the correction panel; add a departure at the time the child left.</p>
<p>3. Choose reason 'Missed scan'; save.</p>
<p>4. Open the visit history.</p></td>
</tr>
<tr class="even">
<td><strong>Expected result</strong></td>
<td>Departure saved with reason, actor and time; original 'no departure' visible in history; done in about 30 s and 5 actions or fewer (provisional)</td>
</tr>
<tr class="odd">
<td><strong>Requirements</strong></td>
<td>FR-046, FR-048, NFR-074</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>[ ] Pass [ ] Fail</td>
</tr>
<tr class="odd">
<td><strong>Time taken</strong></td>
<td></td>
</tr>
<tr class="even">
<td><strong>Difficulty (1 easy - 5 hard)</strong></td>
<td></td>
</tr>
<tr class="odd">
<td><strong>Comments</strong></td>
<td></td>
</tr>
</tbody>
</table>

### UAT-03 Instructor: Fix a wrong arrival (sibling's worksheet)

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Environment</strong></th>
<th>Staging</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Steps</strong></td>
<td><p>1. Find the arrival recorded for the wrong child.</p>
<p>2. Move the arrival to the correct child.</p>
<p>3. Confirm the move.</p></td>
</tr>
<tr class="even">
<td><strong>Expected result</strong></td>
<td>Original voided with a link; new arrival on the right child; approval requested if BKL requires it</td>
</tr>
<tr class="odd">
<td><strong>Requirements</strong></td>
<td>FR-049, FR-050</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>[ ] Pass [ ] Fail</td>
</tr>
<tr class="odd">
<td><strong>Time taken</strong></td>
<td></td>
</tr>
<tr class="even">
<td><strong>Difficulty (1 easy - 5 hard)</strong></td>
<td></td>
</tr>
<tr class="odd">
<td><strong>Comments</strong></td>
<td></td>
</tr>
</tbody>
</table>

### UAT-04 Instructor: Find last week's attendance for a child

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Environment</strong></th>
<th>Staging</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Steps</strong></td>
<td><p>1. Search the child by name in Bangla, then in English.</p>
<p>2. Open history; filter to last week.</p></td>
</tr>
<tr class="even">
<td><strong>Expected result</strong></td>
<td>Visits with arrival, departure, duration and corrections shown; original evidence beside corrections</td>
</tr>
<tr class="odd">
<td><strong>Requirements</strong></td>
<td>FR-041, FR-042, FR-043</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>[ ] Pass [ ] Fail</td>
</tr>
<tr class="odd">
<td><strong>Time taken</strong></td>
<td></td>
</tr>
<tr class="even">
<td><strong>Difficulty (1 easy - 5 hard)</strong></td>
<td></td>
</tr>
<tr class="odd">
<td><strong>Comments</strong></td>
<td></td>
</tr>
</tbody>
</table>

### UAT-05 Instructor: Check last month's AB Report figures

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Environment</strong></th>
<th>Pilot month-end</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Steps</strong></td>
<td><p>1. Export the Monthly Student Summary for last month.</p>
<p>2. Compare each child's attended days with the paper record book.</p></td>
</tr>
<tr class="even">
<td><strong>Expected result</strong></td>
<td>Zero unexplained mismatches; unresolved visits listed; file marked provisional if any are open</td>
</tr>
<tr class="odd">
<td><strong>Requirements</strong></td>
<td>FR-088, BIZ-009, TC-PIL-002</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>[ ] Pass [ ] Fail</td>
</tr>
<tr class="odd">
<td><strong>Time taken</strong></td>
<td></td>
</tr>
<tr class="even">
<td><strong>Difficulty (1 easy - 5 hard)</strong></td>
<td></td>
</tr>
<tr class="odd">
<td><strong>Comments</strong></td>
<td></td>
</tr>
</tbody>
</table>

### UAT-06 Center Lead: Review incomplete visits and unknown codes

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Environment</strong></th>
<th>Staging</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Steps</strong></td>
<td><p>1. Open Needs attention.</p>
<p>2. Resolve each incomplete visit (known time with source, departure unknown, or void with reason).</p>
<p>3. Resolve each unknown-code item (link to a student or dismiss with reason).</p></td>
</tr>
<tr class="even">
<td><strong>Expected result</strong></td>
<td>Queue empties; each resolution has a reason; no departure time is invented</td>
</tr>
<tr class="odd">
<td><strong>Requirements</strong></td>
<td>FR-040, FR-056, FR-055</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>[ ] Pass [ ] Fail</td>
</tr>
<tr class="odd">
<td><strong>Time taken</strong></td>
<td></td>
</tr>
<tr class="even">
<td><strong>Difficulty (1 easy - 5 hard)</strong></td>
<td></td>
</tr>
<tr class="odd">
<td><strong>Comments</strong></td>
<td></td>
</tr>
</tbody>
</table>

### UAT-07 Center Lead: Add and deactivate a student

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Environment</strong></th>
<th>Staging</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Steps</strong></td>
<td><p>1. Add a new student with the minimum fields.</p>
<p>2. Confirm the duplicate check; link a code by scanning it.</p>
<p>3. Deactivate another student with a reason.</p></td>
</tr>
<tr class="even">
<td><strong>Expected result</strong></td>
<td>New student can scan; deactivated student's scan is refused with 'Ask your teacher' and staff see the reason; history kept</td>
</tr>
<tr class="odd">
<td><strong>Requirements</strong></td>
<td>FR-057, FR-058, FR-059, FR-064</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>[ ] Pass [ ] Fail</td>
</tr>
<tr class="odd">
<td><strong>Time taken</strong></td>
<td></td>
</tr>
<tr class="even">
<td><strong>Difficulty (1 easy - 5 hard)</strong></td>
<td></td>
</tr>
<tr class="odd">
<td><strong>Comments</strong></td>
<td></td>
</tr>
</tbody>
</table>

### UAT-08 Center Lead: Replace a lost code

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Environment</strong></th>
<th>Staging</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Steps</strong></td>
<td><p>1. Open the student; choose Replace code; reason 'Lost'.</p>
<p>2. Scan the new code.</p>
<p>3. Scan the old code at the station.</p></td>
</tr>
<tr class="even">
<td><strong>Expected result</strong></td>
<td>Old code refused and logged; new code works</td>
</tr>
<tr class="odd">
<td><strong>Requirements</strong></td>
<td>FR-066</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>[ ] Pass [ ] Fail</td>
</tr>
<tr class="odd">
<td><strong>Time taken</strong></td>
<td></td>
</tr>
<tr class="even">
<td><strong>Difficulty (1 easy - 5 hard)</strong></td>
<td></td>
</tr>
<tr class="odd">
<td><strong>Comments</strong></td>
<td></td>
</tr>
</tbody>
</table>

### UAT-09 HQ Administrator: Manage users, roles and centers

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Environment</strong></th>
<th>Staging</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Steps</strong></td>
<td><p>1. Create a staff account for C-02 with role Center Staff.</p>
<p>2. Change a Center Lead's center assignment.</p>
<p>3. Deactivate a departed staff member.</p></td>
</tr>
<tr class="even">
<td><strong>Expected result</strong></td>
<td>Changes take effect; deactivated sessions end within 1 minute; role changes appear in the audit log</td>
</tr>
<tr class="odd">
<td><strong>Requirements</strong></td>
<td>FR-071, FR-072, FR-075</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>[ ] Pass [ ] Fail</td>
</tr>
<tr class="odd">
<td><strong>Time taken</strong></td>
<td></td>
</tr>
<tr class="even">
<td><strong>Difficulty (1 easy - 5 hard)</strong></td>
<td></td>
</tr>
<tr class="odd">
<td><strong>Comments</strong></td>
<td></td>
</tr>
</tbody>
</table>

### UAT-10 HQ Administrator: Answer a dispute from the audit trail

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Environment</strong></th>
<th>Staging</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Steps</strong></td>
<td><p>1. Open a corrected visit.</p>
<p>2. Read who changed what, when and why, and the original scan.</p></td>
</tr>
<tr class="even">
<td><strong>Expected result</strong></td>
<td>Complete chain visible; nothing editable</td>
</tr>
<tr class="odd">
<td><strong>Requirements</strong></td>
<td>FR-102, FR-104</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>[ ] Pass [ ] Fail</td>
</tr>
<tr class="odd">
<td><strong>Time taken</strong></td>
<td></td>
</tr>
<tr class="even">
<td><strong>Difficulty (1 easy - 5 hard)</strong></td>
<td></td>
</tr>
<tr class="odd">
<td><strong>Comments</strong></td>
<td></td>
</tr>
</tbody>
</table>

### UAT-11 IT personnel: Replace the station computer and restore

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Environment</strong></th>
<th>Staging + bench</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Steps</strong></td>
<td><p>1. Follow the station-swap runbook on a spare PC.</p>
<p>2. Enrol the station with a one-time code.</p>
<p>3. Scan the test card.</p></td>
</tr>
<tr class="even">
<td><strong>Expected result</strong></td>
<td>Station working within 30 min (provisional); no queued scan lost</td>
</tr>
<tr class="odd">
<td><strong>Requirements</strong></td>
<td>NFR-037, TC-BK-005</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>[ ] Pass [ ] Fail</td>
</tr>
<tr class="odd">
<td><strong>Time taken</strong></td>
<td></td>
</tr>
<tr class="even">
<td><strong>Difficulty (1 easy - 5 hard)</strong></td>
<td></td>
</tr>
<tr class="odd">
<td><strong>Comments</strong></td>
<td></td>
</tr>
</tbody>
</table>

### UAT-12 IT personnel: Configure a new scanner from stored settings

<table>
<colgroup>
<col style="width: 19%" />
<col style="width: 80%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Environment</strong></th>
<th>Bench</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Steps</strong></td>
<td><p>1. Scan the stored configuration barcodes into a new scanner.</p>
<p>2. Scan the test card and three test codes.</p></td>
</tr>
<tr class="even">
<td><strong>Expected result</strong></td>
<td>Scanner behaves as the approved configuration; no code change needed</td>
</tr>
<tr class="odd">
<td><strong>Requirements</strong></td>
<td>HW-013, NFR-090</td>
</tr>
<tr class="even">
<td><strong>Result</strong></td>
<td>[ ] Pass [ ] Fail</td>
</tr>
<tr class="odd">
<td><strong>Time taken</strong></td>
<td></td>
</tr>
<tr class="even">
<td><strong>Difficulty (1 easy - 5 hard)</strong></td>
<td></td>
</tr>
<tr class="odd">
<td><strong>Comments</strong></td>
<td></td>
</tr>
</tbody>
</table>

Script expectations use provisional numbers from Track 20 (find a present child: median 10 s or less; correct a missed scan: 30 s or less and 5 actions or fewer) *\[Source: Track 20, page 35-45, Section USE-009\]*. BKL approves the final thresholds after the first round *\[Source: Track 21, page 14-16, Section Staff workflow testing\]*.

# 8. Acceptance criteria

| **\#** | **Criterion**                                                                      | **Status**                                                             |
|--------|------------------------------------------------------------------------------------|------------------------------------------------------------------------|
| 1      | Every script run by its role; each step marked pass or fail                        | Required                                                               |
| 2      | No open S1 defect; S2 defects closed or waived by BKL with a workaround and a date | Required *\[Source: Track 21, page 38-40, Section Defects\]*           |
| 3      | Monthly summary reconciles with paper with zero unexplained differences            | Required *\[Source: Track 23, page 12-14, Section 7 Success metrics\]* |
| 4      | Task-time and difficulty results meet the thresholds BKL sets after round one      | Proposed - awaiting BKL approval                                       |
| 5      | Each role's approval record signed                                                 | Required                                                               |

# 9. UAT defects and change requests

UAT findings go to the shared tracker tagged 'UAT' and are triaged under DOC-047. Requests for new behaviour are change requests under DOC-031, not defects *\[Source: Track 21, page 42-43, Section UAT\]*. Track 23's scope rule applies: log, do not build, unless the request fixes a blocking defect *\[Source: Track 23, page 8-10, Section Scope rule\]*.

# 10. Sign-off templates

## 10.1 Role approval (one per role)

| **Role**                                         |                                                                                     |
|--------------------------------------------------|-------------------------------------------------------------------------------------|
| **Center**                                       |                                                                                     |
| **Scripts run**                                  |                                                                                     |
| **Scripts passed / failed / blocked**            |                                                                                     |
| **Open defects accepted (IDs, with workaround)** |                                                                                     |
| **Statement**                                    | I have run the scripts for my role and the system supports my daily work as tested. |
| **Name and signature**                           |                                                                                     |
| **Date**                                         |                                                                                     |

## 10.2 Overall UAT approval (stored with G5 evidence)

| **Role**                 | **Name** | **Organisation** | **Decision (approve / approve with conditions / reject)** | **Conditions or waivers** | **Signature** | **Date** |
|--------------------------|----------|------------------|-----------------------------------------------------------|---------------------------|---------------|----------|
| BKL project sponsor      |          |                  |                                                           |                           |               |          |
| BKL operations lead      |          |                  |                                                           |                           |               |          |
| BKL IT representative    |          |                  |                                                           |                           |               |          |
| Nimikh QA lead (records) |          |                  |                                                           |                           |               |          |

*Approval records per role are signed and stored with the G5 evidence \[Source: Track 21, page 42-43, Section UAT\] \[Source: Track 21, page 40-42, Section G5\]*

# 11. After UAT

UAT is followed by the pilot, which tests the same tasks under real conditions with the paper book in parallel for at least one AB Report month (DEC-023) *\[Source: Track 23, page 29-30, Section Transition\]*. Track 23 lists the operational acceptance criteria BKL signs after the pilot *\[Source: Track 23, page 52-56, Section Handoff M\]*.

# 12. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                 | **Priority** | **Owner** | **Due**             |
|--------|------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|---------------------|
| OQ-014 | What fields, format and deadline does the AB Report have, and how are late corrections handled?                              | High         | BKL       | Before build freeze |
| OQ-015 | Who may correct attendance, how far back, with which reasons, and who approves; how do single-staff centers handle approval? | High         | BKL       | Before build freeze |
| OQ-043 | Who signs each quality gate and rollout gate, and who are the UAT testers?                                                   | High         | BKL       | Before G1           |
| OQ-044 | What pilot pass thresholds will BKL set after the first-week baseline?                                                       | High         | Joint     | Pilot week 1        |
| OQ-047 | What is the digital literacy and language preference of center staff?                                                        | Medium       | BKL       | Before training     |

**Related documents:** BKL-DOC-026 Pilot, Rollout and Change-Management Plan; BKL-DOC-027 User Training and Operating Manuals; BKL-DOC-041 Child Usability Testing Plan and Findings Template; BKL-DOC-047 Defect Management and Severity Policy; BKL-DOC-049 Test Execution, Test Summary and QA Sign-Off Templates.

# References

| **Source** | **Title**                                                                                          | **Pages cited**            | **Sections cited**                                                |
|------------|----------------------------------------------------------------------------------------------------|----------------------------|-------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                         | 2 Phase one scope                                                 |
| Track 1    | BKL, Kumon and Center Operations Research (Gemini, Undated (press cited to Apr 2026), 40 pp)       | 1                          | Daily routine; Schedule                                           |
| Track 2    | Stakeholder, User and Child Behaviour Research (Claude, 1 Dec 2026, 52 pp)                         | 21-23                      | Personas                                                          |
| Track 7    | Requirement Gap and Assumption Analysis (Claude, 1 Dec 2026, 52 pp)                                | 15-18                      | Missing items                                                     |
| Track 9    | Attendance Workflow and Business Rules Research (Claude, 1 Dec 2026, 81 pp)                        | 78-80                      | D2-D3                                                             |
| Track 10   | Exception, Edge-Case and Failure-Mode Research (Claude, 1 Dec 2026, 60 pp)                         | 59-60                      | D-01                                                              |
| Track 11   | Product Scope, Feature Discovery and Prioritization (Claude, 1 Dec 2026, 59 pp)                    | 1-2                        | Six parts                                                         |
| Track 12   | Reporting, Dashboard and Operational Analytics Research (Claude, 1 Dec 2026, 46 pp)                | 1-2                        | Executive summary                                                 |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 1                          | Executive summary                                                 |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 1-2, 4-5, 28-29, 33-34     | Personas; Staff usability testing; Executive summary; Flows F1-F8 |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 35-45                 | Executive summary; USE-009                                        |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 14-16, 38-40, 40-42, 42-43 | UAT; Staff workflow testing; Defects; G5                          |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 8-10, 12-14, 29-30, 52-56  | 7 Success metrics; Scope rule; Transition; Handoff M              |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4                          | 6 Rules for the documents; 5 Open items                           |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                     | **Source**                         |
|-------------------------------------|--------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                 | Brief Part 7                       |
| AB Report                           | Monthly report in IMS where a center updates relevant student status information for the previous month.           | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                             | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                              | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                  | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.          | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                 | Brief Part 7                       |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                           | Brief Part 7                       |
| Unknown Code                        | Identifier that cannot be matched to an eligible student record.                                                   | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.              | Brief Part 7; Track 7 CF-01        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                 | Track 9 p.24-26                    |
| Corrected / Needs review            | Session flags. Corrected = changed by a correction record; Needs review = requires staff attention.                | Track 9 p.24-26                    |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                        | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns). | Track 22 p.34 (NIST)               |
| HQ                                  | BKL head office.                                                                                                   | Track 19 p.19                      |
| Franchisee / owner-instructor       | Owner who runs a franchised center day to day and usually acts as instructor.                                      | Track 23 p.3; Track 8 p.2          |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.      | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                   | Track 16 p.17                      |
