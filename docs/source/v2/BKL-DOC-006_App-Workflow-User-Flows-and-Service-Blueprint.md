<!-- SOURCE: BKL-DOC-006_App-Workflow-User-Flows-and-Service-Blueprint.docx | Drive ID: 1b7-mjEbCWCir0d7LdeqoPBmuGVpbwD01 | Link: https://drive.google.com/file/d/1b7-mjEbCWCir0d7LdeqoPBmuGVpbwD01/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**App Workflow, User Flows and Service Blueprint**

BKL-DOC-006

*Describes student, instructor, center manager, administrator and technical workflows, swimlanes and the service blueprint.*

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

| Document ID                        | BKL-DOC-006                                                                                                                                       |
|------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | App Workflow, User Flows and Service Blueprint                                                                                                    |
| Version                            | 1.0                                                                                                                                               |
| Status                             | Issued for BKL review                                                                                                                             |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                       |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                          |
| Project                            | BKL Student Attendance System                                                                                                                     |
| Date                               | 1 December 2026                                                                                                                                   |
| Document owner (role)              | Nimikh UX Researcher and Business Analyst                                                                                                         |
| Intended audience                  | BKL operations, Nimikh product and design                                                                                                         |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                     |
| Approval status                    | Not yet approved by BKL                                                                                                                           |
| Research tracks (required mapping) | Track 1, Track 2, Track 8, Track 9, Track 10, Track 13, Track 14, Track 23, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-003, BKL-DOC-005, BKL-DOC-007, BKL-DOC-008, BKL-DOC-009, BKL-DOC-026, BKL-DOC-027, BKL-DOC-046                                            |
| File names                         | BKL-DOC-006_App-Workflow-User-Flows-and-Service-Blueprint.docx and BKL-DOC-006_App-Workflow-User-Flows-and-Service-Blueprint.pdf                  |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**                        | **Status**                          |
|-----------------------|-------------------------------------------|-------------------------------------|
| Nimikh document owner | Nimikh UX Researcher and Business Analyst | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                                 | Pending sign-off                    |
| BKL approver          | Named by BKL                              | Not yet approved by BKL             |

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

**2. User and stakeholder roles**

**3. Student arrival journey**

**4. Student departure journey**

**5. Staff attendance monitoring**

> 5.1 Instructor / center lead flow

**6. Student onboarding**

**7. Student management**

> 7.1 Center manager flow

**8. Manual correction**

**9. Unknown-code handling**

**10. Scanner failure**

**11. Incomplete session**

**12. Reporting workflow**

**13. Administrative workflows**

> 13.1 BKL administrator flow
>
> 13.2 Student import flow

**14. Exception workflows**

**15. System responses**

**16. Alignment with the attendance state model**

**17. Backend/process touchpoints**

**18. Service blueprint**

**19. Swimlane diagrams**

**20. Dependencies**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Describes student, instructor, center manager, administrator and technical workflows, swimlanes and the service blueprint. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** End-to-end workflows for students, instructors, center managers, BKL administrators and technical staff, exception workflows, system responses, backend touchpoints, the service blueprint and swimlane diagrams. This document is the home of the user flows (add-on decision).

**Audience.** BKL operations, Nimikh product and design. **Owner role.** Nimikh UX Researcher and Business Analyst.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. User and stakeholder roles

| **Role**                                  | **Description**                                                                                                     | **Type** | **Source**                                               |
|-------------------------------------------|---------------------------------------------------------------------------------------------------------------------|----------|----------------------------------------------------------|
| Student                                   | Child enrolled at a center who scans the worksheet code at the scanning station; never logs in.                     | Person   | *\[Source: Track 2, page 1, Section Executive summary\]* |
| Scanning Station                          | Device identity of the child-facing station; may only submit scans and report its status for its own center.        | Device   | *\[Source: Track 19, page 16, Section Authentication\]*  |
| Center Staff (Assistant)                  | Assistant who monitors attendance, helps children and records missed scans for today.                               | Person   | *\[Source: Track 14, page 22, Section Role matrix\]*     |
| Center Lead (Instructor / Center Manager) | Owner-instructor or center manager accountable for the center's attendance, corrections, students and exports.      | Person   | *\[Source: Track 19, page 19, Section Roles\]*           |
| HQ Viewer                                 | BKL head-office user who sees aggregates for assigned centers; enabled only if BKL approves.                        | Person   | *\[Source: Track 19, page 19, Section Roles\]*           |
| HQ Administrator                          | BKL head-office administrator for centers, users, credential rules, transfers and approvals of older corrections.   | Person   | *\[Source: Track 19, page 19, Section Roles\]*           |
| Technical Administrator (Nimikh)          | Nimikh support role for system status, devices and backups; no routine attendance edits; break-glass access logged. | Person   | *\[Source: Track 19, page 19, Section Roles\]*           |
| Auditor                                   | Read-only reviewer of reports and the audit log, if BKL appoints one.                                               | Person   | *\[Source: Track 19, page 19, Section Roles\]*           |

Day moments for staff: before class (scanner check, zero clicks), arrival peak, during class, closing (every child checked out or explained), monthly AB Report export *\[Source: Track 14, page 5, Section Day moments\]*. The global Kumon visit pattern: hand in homework, receive classwork, correct to 100, record times, take new homework home *\[Source: Track 1, page 1, Section Daily routine\]* *\[Source: Track 13, page 2, Section Global Kumon visit\]*.

# 3. Student arrival journey

<img src="media/image1.png" style="width:6.49606in;height:2.53955in" />

*Figure 1. Student arrival swimlane.*

1.  Child enters with worksheet or student code card; poster at child eye level shows the action *\[Source: Track 23, page 14-17, Section Onboarding\]*.

2.  Holds the code under the scanner light at the marked spot; no touch, no buttons *\[Source: Track 13, page 1, Section Executive summary\]*.

3.  Station decodes, debounces, creates the event ID and saves locally *\[Source: Track 16, page 15-16, Section Event processing\]*.

4.  Central service applies rules and commits the arrival; station shows 'You're in' family with short display name for about 3 s, then Ready *\[Source: Track 13, page 12-13, Section S3\]*.

5.  Staff see the arrival in 'In the center now' within 5 s p95 *\[Source: Track 20, page 11-12, Section Freshness\]*.

# 4. Student departure journey

<img src="media/image2.png" style="width:6.49606in;height:2.53955in" />

*Figure 2. Student departure swimlane.*

Departure is the same action; the result looks and sounds different. The departure record is not a safe-handover or pickup confirmation and must not be presented to guardians as one *\[Source: Track 3, page 2, Section Finding 10\]*. Worksheets may go home, so the departure code may come from a different sheet; pairing is by student *\[Source: Track 21, page 3-4, Section C5\]*.

# 5. Staff attendance monitoring

## 5.1 Instructor / center lead flow

<img src="media/image3.png" style="width:6.49606in;height:2.53955in" />

*Figure 3. Instructor daily flow.*

| **Flow**                     | **Steps target**                     | **Source**                                     |
|------------------------------|--------------------------------------|------------------------------------------------|
| F1 Find a present student    | 2                                    | *\[Source: Track 14, page 28-29, Section F1\]* |
| F2 Review history            | 3                                    |                                                |
| F3 Correct missing check-out | 3 + reason, 10 s undo                |                                                |
| F7 Check scanner readiness   | 0-2 (test scan recorded as test)     |                                                |
| F8 Export monthly attendance | 3 (preview warns incomplete/changed) |                                                |
| Close the day                | Per open visit                       |                                                |

# 6. Student onboarding

<img src="media/image4.png" style="width:6.49606in;height:2.53955in" />

*Figure 4. Student onboarding swimlane.*

Seven steps: guardian notice and consent; record and code check; demonstration; practice scan with a practice card; departure reminder; reinforcement over 2-4 visits; independence check logged. Walk-ins whose code is not in the system are checked in manually with reason 'not yet enrolled', never turned away *\[Source: Track 23, page 14-17, Section Onboarding\]*.

# 7. Student management

## 7.1 Center manager flow

<img src="media/image5.png" style="width:6.49606in;height:2.53955in" />

*Figure 5. Center manager flow.*

Add student under 2 minutes with duplicate check; link a code by scanning; replace a lost code in four steps with the old code blocked *\[Source: Track 14, page 28-29, Section F4, F5\]*. Ownership default is hybrid: center staff manage their own students, head office owns centers, programs, code rules, transfers, merges, deletions and bulk exports *\[Source: Track 8, page 1-2, Section Defaults\]*.

# 8. Manual correction

<img src="media/image6.png" style="width:6.49606in;height:2.53955in" />

*Figure 6. Manual correction swimlane.*

Side-panel correction by default; confirmation for move-to-another-student, void and time shift over 60 minutes; approval only for closed periods (and voids if BKL wants) *\[Source: Track 14, page 13-14, Section Correction UX\]*.

# 9. Unknown-code handling

<img src="media/image7.png" style="width:6.49606in;height:2.53955in" />

*Figure 7. Unknown-code swimlane.*

F6: find the student and link, or dismiss with reason; optional arrival at the original scan time *\[Source: Track 14, page 28-29, Section F6\]*. After two failures for the same code within 60 s the station shows Assistance required *\[Source: Track 13, page 12-13, Section S10\]*.

# 10. Scanner failure

<img src="media/image8.png" style="width:6.49606in;height:2.53955in" />

*Figure 8. Scanner or station failure swimlane.*

<img src="media/image9.png" style="width:5.90551in;height:2.30046in" />

*Figure 9. Fallback ladder.*

Fallback order: spare scanner, staff-assisted entry, alternative workstation, paper sheet; paper rows back-entered as corrections with source 'paper fallback' within a deadline BKL sets (proposal: one working day) *\[Source: Track 10, page 58, Section Recovery\]* *\[Source: Track 22, page 20-22, Section Fallback\]* *\[Source: Track 23, page 26-29, Section Fallback ladder\]*.

# 11. Incomplete session

<img src="media/image10.png" style="width:6.49606in;height:2.53955in" />

*Figure 10. Day close and incomplete sessions.*

1.  Before leaving, staff open Close the day, which lists every child still marked present *\[Source: Track 14, page 24-26, Section IA\]*.

2.  For each child, staff add a departure with a known time and its source, or leave the visit unresolved; no time is guessed *\[Source: Track 9, page 1, Section Executive summary\]*.

3.  At local midnight (Asia/Dhaka) the service turns any Open session into Incomplete with Needs review; it has no duration and is excluded from totals *\[Source: Track 9, page 45-61, Section BR-ATT-015\]*.

4.  Incomplete visits appear in the Unresolved Visits queue, oldest first, and the Center Lead resolves them before the month is locked *\[Source: Track 12, page 1-2, Section Executive summary\]* *\[Source: Track 9, page 45-61, Section BR-ATT-027\]*.

# 12. Reporting workflow

<img src="media/image11.png" style="width:6.49606in;height:2.53955in" />

*Figure 11. Reporting and month-end.*

During the pilot the AB Report is filled from the paper book; after the pilot gate it is filled from the system summary, with the instructor confirming the first month *\[Source: Track 23, page 29-30, Section Transition\]*.

# 13. Administrative workflows

## 13.1 BKL administrator flow

<img src="media/image12.png" style="width:6.49606in;height:2.53955in" />

*Figure 12. BKL administrator flow.*

1.  A center or staff account is requested; the HQ Administrator creates the center with its hours and rule parameters (provisional values from DOC-005) *\[Source: Track 9, page 62-66, Section AC parameters\]*.

2.  Each person gets a named account with one role and a center scope; shared accounts are not allowed *\[Source: Track 19, page 16-19, Section Authentication\]*.

3.  The service enforces MFA for administrator roles and audits every role change *\[Source: Track 19, page 19-20, Section Roles\]*.

4.  HQ runs a quarterly access review and opens the audit trail when a record is disputed *\[Source: Track 22, page 7-8, Section Access\]*.

5.  Nimikh's Technical Administrator reaches personal data only by logged, time-limited break-glass access on request *\[Source: Track 19, page 16-19, Section Authentication\]*.

## 13.2 Student import flow

<img src="media/image13.png" style="width:6.49606in;height:2.53955in" />

*Figure 13. Import flow (procedures in DOC-046).*

1.  BKL head office provides an anonymised sample first, then the full list in .xlsx or CSV UTF-8 *\[Source: Track 8, page 15-16, Section Import\]*.

2.  Nimikh maps the columns to the template and cleanses the data; the dry run shows row-level errors, duplicates and encoding problems before anything is saved *\[Source: Track 8, page 50-51, Section Import decisions\]*.

3.  BKL fixes rejected rows at the source; the batch is committed with a batch ID and can be reversed *\[Source: Track 14, page 35-37, Section UX-STU-04\]*.

4.  Counts are reconciled and the Center Lead compares the system list with the paper register before the center starts scanning (DOC-046) *\[Source: Track 23, page 22-24, Section 11 Readiness\]*.

# 14. Exception workflows

| **Exception**                           | **Who acts**     | **Workflow**                                          | **Source**                                                   |
|-----------------------------------------|------------------|-------------------------------------------------------|--------------------------------------------------------------|
| Sibling's or friend's worksheet scanned | Center lead      | Void and add for the right student (approval)         | *\[Source: Track 9, page 28-30, Section Catalogue\]*         |
| Child leaves without scanning out       | Staff at closing | Close the day; Incomplete if unknown                  | *\[Source: Track 23, page 40-42, Section Risk 3\]*           |
| Inactive or other-center student scans  | Staff            | Explain privately; manual entry only if policy allows | *\[Source: Track 9, page 45-61, Section BR-ATT-003/004\]*    |
| Power cut                               | Staff            | Station keeps queue on UPS; else paper                | *\[Source: Track 22, page 18-20, Section DR scenarios\]*     |
| Internet outage                         | None at first    | Keep scanning; banner shows queue                     | *\[Source: Track 20, page 17-19, Section Option B\]*         |
| Clock wrong on station                  | Technical admin  | Flag; both times kept; fix clock                      | *\[Source: Track 9, page 45-61, Section BR-ATT-031\]*        |
| Lost or shared code                     | Center manager   | Revoke and reissue                                    | *\[Source: Track 3, page 18-19, Section Lost/shared codes\]* |

# 15. System responses

<img src="media/image14.png" style="width:6.10236in;height:3.63002in" />

*Figure 14. Station states and child feedback families.*

# 16. Alignment with the attendance state model

Each workflow step changes a session only through a rule in DOC-005, so the flows and the state model cannot drift apart *\[Source: Track 9, page 24-26, Section States\]*.

| **Workflow step**                                    | **Session state before** | **Session state after**                              | **Rule**               |
|------------------------------------------------------|--------------------------|------------------------------------------------------|------------------------|
| First valid scan (arrival journey)                   | Not present              | Open                                                 | BR-ATT-005             |
| Repeat scan within the arrival guard                 | Open                     | Open (ignored repeat)                                | BR-ATT-007             |
| Scan after the guard (departure journey)             | Open                     | Closed                                               | BR-ATT-008             |
| Unknown or inactive code                             | Any                      | Unchanged; rejected scan logged                      | BR-ATT-001, BR-ATT-003 |
| Staff manual arrival (scanner failure, unknown code) | Not present              | Open (source staff)                                  | BR-ATT-021             |
| Close the day: departure added                       | Open                     | Closed (Corrected)                                   | BR-ATT-022             |
| Local midnight with no departure                     | Open                     | Incomplete (Needs review)                            | BR-ATT-015             |
| Unresolved visit resolved                            | Incomplete               | Closed (Corrected)                                   | BR-ATT-022             |
| Sibling's worksheet: void and add                    | Open or Closed           | Voided; new session for the right child              | BR-ATT-025             |
| Paper rows back-entered                              | Not present              | Closed (Corrected, source paper)                     | BR-ATT-021, BR-ATT-022 |
| Correction to a locked month                         | Any                      | Pending until approved; then changed after reporting | BR-ATT-027             |

# 17. Backend/process touchpoints

| **Touchpoint**            | **Component**                 | **Trigger**                           |
|---------------------------|-------------------------------|---------------------------------------|
| Scan intake and rules     | COMP-06 Attendance processing | Each scan                             |
| Session derivation        | COMP-07 Session management    | Each event; day close                 |
| Live push                 | COMP-08 Live dashboard (SSE)  | Each event                            |
| Correction write + audit  | COMP-09, COMP-10              | Staff action                          |
| Exports                   | COMP-11                       | Staff action, logged                  |
| Heartbeat, readiness      | COMP-05                       | Every 60 s                            |
| Backups, integrity checks | COMP-13                       | Scheduled                             |
| Outbox rows               | COMP-14                       | Each session event (dormant consumer) |

# 18. Service blueprint

<img src="media/image15.png" style="width:6.69291in;height:4.32087in" />

*Figure 15. Service blueprint.*

# 19. Swimlane diagrams

Thirteen swimlanes are included above: arrival, departure, instructor, onboarding, center manager, correction, unknown code, scanner failure, day close, reporting, administrator and import. Each separates the student, staff, system and support lanes so responsibilities are visible *\[Source: Track 23, page 36-38, Section RACI\]*.

# 20. Dependencies

- Worksheet code identifies the student (OQ-001); otherwise code cards change onboarding *\[Source: Track 25, page 4, Section B1\]*.

- Attendance rules confirmed (OQ-006, OQ-015, OQ-018).

- Consent procedure (OQ-029) before onboarding step 1.

- Paper fallback sheet design approved by BKL *\[Source: Track 10, page 58, Section Recovery\]*.

# References

| **Source** | **Title**                                                                                          | **Pages cited**                          | **Sections cited**                                                                                      |
|------------|----------------------------------------------------------------------------------------------------|------------------------------------------|---------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                       | 2 Phase one scope                                                                                       |
| Track 1    | BKL, Kumon and Center Operations Research (Gemini, Undated (press cited to Apr 2026), 40 pp)       | 1                                        | Daily routine                                                                                           |
| Track 2    | Stakeholder, User and Child Behaviour Research (Claude, 1 Dec 2026, 52 pp)                         | 1                                        | Executive summary                                                                                       |
| Track 3    | Child-Centric UX, Accessibility and Safeguarding Research (Claude, 1 Dec 2026, 43 pp)              | 2, 18-19                                 | Finding 10; Lost/shared codes                                                                           |
| Track 8    | Student Information and Enrollment Lifecycle Research (Claude, 1 Dec 2026, 51 pp)                  | 1-2, 15-16, 50-51                        | Defaults; Import; Import decisions                                                                      |
| Track 9    | Attendance Workflow and Business Rules Research (Claude, 1 Dec 2026, 81 pp)                        | 1, 24-26, 28-30, 45-61, 62-66            | Executive summary; BR-ATT-015; BR-ATT-027; AC parameters; Catalogue; BR-ATT-003/004; BR-ATT-031; States |
| Track 10   | Exception, Edge-Case and Failure-Mode Research (Claude, 1 Dec 2026, 60 pp)                         | 58                                       | Recovery                                                                                                |
| Track 12   | Reporting, Dashboard and Operational Analytics Research (Claude, 1 Dec 2026, 46 pp)                | 1-2                                      | Executive summary                                                                                       |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 1, 2, 12-13                              | Global Kumon visit; Executive summary; S3; S10                                                          |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 5, 22, 13-14, 24-26, 28-29, 35-37        | Role matrix; Day moments; F1; F4, F5; Correction UX; F6; IA; UX-STU-04                                  |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 15-16                                    | Event processing                                                                                        |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 16, 19, 16-19, 19-20                     | Authentication; Roles                                                                                   |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 11-12, 17-19                        | Executive summary; Freshness; Option B                                                                  |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 3-4                                      | C5                                                                                                      |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 7-8, 18-20, 20-22                        | Fallback; Access; DR scenarios                                                                          |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 14-17, 22-24, 26-29, 29-30, 36-38, 40-42 | Onboarding; Fallback ladder; Transition; 11 Readiness; Risk 3; RACI                                     |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4                                        | 6 Rules for the documents; B1                                                                           |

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
| Manual Correction                   | Authorized modification of attendance information that preserves the original evidence and the correction history.                                                 | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                                                              | Brief Part 7; Track 7 CF-01        |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001).                                          | Track 25 B1; Track 15 p.3-4        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                                                                 | Track 9 p.24-26                    |
| Corrected / Needs review            | Session flags. Corrected = changed by a correction record; Needs review = requires staff attention.                                                                | Track 9 p.24-26                    |
| Ignored repeat                      | Scan within a guard window that creates no attendance event but is logged and visible to staff.                                                                    | Track 9 p.3-6                      |
| Debounce                            | Capture-side suppression of the same code at the same station within about 2 seconds (provisional).                                                                | Track 9 BR-ATT-016; Track 25 s.3   |
| Arrival guard / Departure guard     | Minimum time after an arrival before a scan can count as departure (provisional 5 min) and time after a departure in which a scan is a repeat (provisional 2 min). | Track 9 BR-ATT-007, BR-ATT-010     |
| Day close                           | Point (provisional: local midnight) when open sessions become Incomplete and enter the review queue.                                                               | Track 9 BR-ATT-015                 |
| Scanning station                    | Child-facing kiosk: a Chromium browser app in full-screen kiosk mode on a center PC with a USB scanner.                                                            | Track 16 p.14; Track 13 p.1        |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                                                        | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).                                                 | Track 22 p.34 (NIST)               |
| HQ                                  | BKL head office.                                                                                                                                                   | Track 19 p.19                      |
| Franchisee / owner-instructor       | Owner who runs a franchised center day to day and usually acts as instructor.                                                                                      | Track 23 p.3; Track 8 p.2          |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                                                      | Track 23 p.10-11; Track 21 p.44-45 |
| Paper fallback sheet                | Pre-printed sheet used when the station cannot record; back-entered later as corrections with source 'paper fallback'.                                             | Track 23 p.28; Track 22 p.20-22    |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                                                   | Track 16 p.17                      |
