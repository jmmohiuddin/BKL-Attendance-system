<!-- SOURCE: BKL-DOC-019_Reporting-and-Dashboard-Requirements.docx | Drive ID: 1kOoThvyBGSee__oUUOkevGJrf-KXlPzy | Link: https://drive.google.com/file/d/1kOoThvyBGSee__oUUOkevGJrf-KXlPzy/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Reporting and Dashboard Requirements**

BKL-DOC-019

*Specifies dashboards, reports, metric dictionary, calculations, exports, permissions and privacy.*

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

| Document ID                        | BKL-DOC-019                                                                                                                                       |
|------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Reporting and Dashboard Requirements                                                                                                              |
| Version                            | 1.0                                                                                                                                               |
| Status                             | Issued for BKL review                                                                                                                             |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                       |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                          |
| Project                            | BKL Student Attendance System                                                                                                                     |
| Date                               | 1 December 2026                                                                                                                                   |
| Document owner (role)              | Nimikh Senior Product Manager                                                                                                                     |
| Intended audience                  | BKL operations, Nimikh product and engineering                                                                                                    |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                     |
| Approval status                    | Not yet approved by BKL                                                                                                                           |
| Research tracks (required mapping) | Track 1, Track 2, Track 7, Track 9, Track 11, Track 12, Track 14, Track 17, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-003, BKL-DOC-005, BKL-DOC-009, BKL-DOC-014, BKL-DOC-017                                                                                   |
| File names                         | BKL-DOC-019_Reporting-and-Dashboard-Requirements.docx and BKL-DOC-019_Reporting-and-Dashboard-Requirements.pdf                                    |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**            | **Status**                          |
|-----------------------|-------------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Senior Product Manager | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                     | Pending sign-off                    |
| BKL approver          | Named by BKL                  | Not yet approved by BKL             |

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

**2. Instructor dashboard**

**3. Center manager dashboard**

**4. Head-office reporting, if approved**

**5. Current presence**

**6. Arrivals/departures**

**7. Duration**

**8. Student history**

**9. Incomplete sessions**

**10. Daily reports**

**11. Periodic reports**

**12. Filters**

**13. Search**

**14. Exports**

**15. Metric dictionary**

**16. Calculations**

**17. Permissions**

**18. Privacy**

**19. Data quality**

**20. Acceptance criteria**

**21. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Specifies dashboards, reports, metric dictionary, calculations, exports, permissions and privacy. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** Dashboards and reports for instructors, center managers and (if approved) head office: presence, arrivals and departures, duration, history, incomplete sessions, daily and periodic reports, filters, search, exports, metric dictionary, calculations, permissions, privacy, data quality and acceptance criteria.

**Audience.** BKL operations, Nimikh product and engineering. **Owner role.** Nimikh Senior Product Manager.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

Minimum pilot reporting set: one live center screen, one searchable student history, three daily reports (Daily Register, Unresolved Visits, Corrections Log) plus Rejected Scans, one monthly per-student summary export as an aid to the AB Report (not a reproduction of it), and the audit trail; a head-office dashboard waits for confirmed BKL needs and pilot data (DEC-022) *\[Source: Track 12, page 1-2, Section Exec\]*. Today attendance is written in record books and transferred to the AB Report in IMS the next month *\[Source: BKL brief (Nimikh master brief Part 1), Section 3 Current process\]*.

# 2. Instructor dashboard

The Center Lead (owner-instructor) uses the Today screen: status strip, Needs attention, In the center now, Recent activity; no charts in the MVP; phone-friendly because owner-instructors work phone-first *\[Source: Track 14, page 1-2, Section Exec\]* *\[Source: Track 2, page 21-23, Section Personas\]*. Wireframe W10 (DOC-009).

# 3. Center manager dashboard

Where a center manager or senior assistant role exists it uses the same Today screen with its role's permissions; Track 12 notes the center manager is likely the same person as the instructor in most centers, and Track 1 found only Franchisee/Instructor and Assistants as public roles *\[Source: Track 12, page 26-27, Section Roles matrix\]* *\[Source: Track 1, page 10, Section Roles\]*.

# 4. Head-office reporting, if approved

Not in the pilot. If BKL approves an HQ Viewer role, HQ sees per-center aggregates (visits, unique students, unresolved count, data freshness) for assigned centers, without identifiable lists unless approved (FR-091, OQ-037). Track 11 lists a multi-center HQ dashboard as basic in the initial release and full only as an option *\[Source: Track 11, page 1-2, Section Recommendation\]* *\[Source: Track 12, page 33, Section View architecture\]*.

# 5. Current presence

Present = an Open session today at the center; count and list with arrival time, 'so far' duration and source; sessions past the long-stay threshold show 'Presence uncertain' *\[Source: Track 9, page 24-26, Section Presence\]*.

# 6. Arrivals/departures

Recent activity feed in real time without refresh; each row shows time, student, outcome and source; ignored repeats and unknown codes appear for staff only (RR-02, RR-09, RR-10) *\[Source: Track 12, page 33-35, Section RR register\]*.

# 7. Duration

Duration = departure minus arrival for Closed sessions, stored in seconds and displayed in whole minutes rounded down; totals sum raw seconds then round once; open sessions show 'so far'; stay duration is time on premises, not instructional time *\[Source: Track 9, page 19, Section Duration\]* *\[Source: Track 9, page 3-6, Section Terms\]*.

# 8. Student history

Searchable history with date, arrival, departure, duration, state, flags and source; original scan evidence beside every correction; 12 months within p95 2 s (NFR-008) *\[Source: Track 12, page 33-35, Section RR-15\]*.

# 9. Incomplete sessions

At day close Open sessions become Incomplete; no departure time is invented; Unresolved Visits report lists them oldest first; a month with unresolved visits is titled 'Provisional' *\[Source: Track 12, page 23-26, Section DQ rules\]*. Whether an incomplete visit counts as an attended day for the AB Report is OQ-020.

# 10. Daily reports

| **Report**           | **Content**                                                        | **Roles**                 |
|----------------------|--------------------------------------------------------------------|---------------------------|
| R2 Daily Register    | Visits and unique students separately; status and source per visit | Center Staff, Center Lead |
| R3 Unresolved Visits | Incomplete and Needs review, oldest first                          | Center Lead               |
| R4 Corrections Log   | Every correction with before/after, reason, actor, approval        | Center Lead, Auditor      |
| Rejected Scans       | Unknown, revoked, inactive, other-center scans with masked value   | Center Lead               |

*\[Source: Track 12, page 36-37, Section Sample reports\]*

# 11. Periodic reports

| **Report**                 | **Content**                                                                                                                                          | **Status**         |
|----------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------|
| R5 Monthly Student Summary | Per student: attended days, sessions, time at center, unresolved; CSV + print; provisional flag; file CENTER_monthly-summary_YYYY-MM_provisional.csv | Phase one          |
| Weekly summary             | Per center                                                                                                                                           | Initial production |
| Changed-after-reporting    | Corrections after the period lock                                                                                                                    | Initial production |
| HQ aggregates              | Per center with freshness                                                                                                                            | Later, if approved |

*\[Source: Track 12, page 33-35, Section RR-19, RR-28, RR-29, RR-32\]*

The monthly export helps instructors fill the AB Report by hand; its columns depend on BKL sharing the AB Report format (DEP-013, OQ-014). An automatic AB Report is not in phase one; Track 7 flagged the risk that BKL expects it (RISK-021) *\[Source: Track 7, page 34-36, Section RK-10\]*.

# 12. Filters

Date range, student, state, source, flags, program, center (multi-center users only); all applied on the server within scope.

# 13. Search

Name in either script, student number, or a scanned code; results within 1 s at 5,000 students *\[Source: Track 14, page 35-37, Section UX-SRC-01\]*.

# 14. Exports

Role-gated (assistants cannot export); minimum fields (no guardian phone, address or date of birth); every export logged (who, when, report, filters, rows); file names carry center, report, period and 'provisional'; CSV in the pilot, xlsx/PDF later; formula-leading characters neutralised *\[Source: Track 12, page 20, Section Safe-export rules\]*.

# 15. Metric dictionary

| **ID** | **Metric**                         | **Definition**                                                     | **Calculation**                              | **Frequency**  |
|--------|------------------------------------|--------------------------------------------------------------------|----------------------------------------------|----------------|
| M01    | Accepted events                    | Count of arrival and departure events accepted                     | Event count by day/center                    | Live, daily    |
| M02    | Unique students attended           | Distinct students with \>= 1 non-voided session                    | Distinct student_id                          | Daily, monthly |
| M03    | Present now                        | Open sessions today at the center                                  | Count of state = Open                        | Live           |
| M04    | Visits                             | Sessions (non-voided)                                              | Count of sessions                            | Daily, monthly |
| M06    | Median stay                        | Median duration of Closed sessions (n \>= 10), plus P90            | Median of duration_seconds, shown in minutes | Monthly        |
| M07    | Longest complete visit             | Data-quality check                                                 | Max duration                                 | Daily          |
| M08    | Unresolved visits                  | Incomplete or Needs review                                         | Count                                        | Daily          |
| M09    | Record completeness                | Closed or Corrected / all sessions, with numerator and denominator | Ratio                                        | Daily, monthly |
| M10    | Missed check-outs                  | Sessions closed by staff or left Incomplete                        | Count                                        | Daily          |
| M11    | Manual and corrected visit rate    | Sessions with manual or corrected flags / all                      | Ratio with n                                 | Monthly        |
| M12    | Unknown-code scans                 | Rejected unknown or invalid                                        | Count                                        | Daily          |
| M13    | Duplicate scans blocked            | Ignored repeats + suppressed                                       | Count                                        | Daily          |
| M14    | Successful scan rate               | Accepted / all scans                                               | Ratio with n                                 | Daily          |
| M15    | Scanner availability (class hours) | Minutes with readiness Receiving or Verified / class minutes       | Ratio                                        | Monthly        |
| M16    | Dashboard update delay             | Scan-to-screen median and P95                                      | Measured in pilot                            | Pilot          |
| M17    | System availability (class hours)  | Synthetic check good minutes / class minutes                       | Ratio                                        | Monthly        |

*\[Source: Track 12, page 20-23, Section KPI dictionary M01-M17\]*

M05 mean stay is not in the MVP (median used). Excluded on purpose: attendance rate (no expected-attendance baseline), learning time, punctuality, per-student ranking and any link between duration and progress *\[Source: Track 12, page 23, Section Excluded metrics\]*.

# 16. Calculations

- Attended day: a day with at least one non-voided session with an arrival (BR-ATT-036), subject to OQ-020 for incomplete sessions *\[Source: Track 9, page 45-61, Section BR-ATT-036\]*.

- Local date from the arrival in Asia/Dhaka; times stored in UTC *\[Source: Track 17, page 28-31, Section Timestamps\]*.

- Durations only for Closed sessions; '- no data' differs from zero; percentages with numerator and denominator.

- Monthly summaries carry a revision number and regenerate after late corrections (FR-115).

# 17. Permissions

Assistant: live screen, history read, manual arrival/departure with reason, Daily Register only, no export. Instructor: edit/void, all reports, export own center. HQ viewer: aggregates for assigned centers. Scope enforced server-side for every query and export *\[Source: Track 12, page 26-27, Section Roles matrix\]*.

# 18. Privacy

No report or dashboard is visible to children or visitors. Track 1 suggested a rolling banner of the last scanned names at the station; it is not adopted because the child-UX authorities (Tracks 3 and 13) and Track 25 limit the station to a short display name (CNF-09) *\[Source: Track 1, page 31, Section Recommendations\]* *\[Source: Track 25, page 4, Section Rules\]*. Counsel must confirm whether attendance reporting counts as 'monitoring' of children (OQ-030) *\[Source: Track 7, page 18-20, Section CF-12\]*.

# 19. Data quality

Every visit has a status (Open, Complete, Incomplete, Voided; Track 9's 'Closed' is shown as 'Complete') and a source (Scanned, Manual, Corrected); missing times are never filled; zero and 'no data' are distinct *\[Source: Track 12, page 23-26, Section DQ rules\]* *\[Source: Track 17, page 45, Section Integrity rules\]*.

# 20. Acceptance criteria

| **Report**                       | **Criterion**                                                               | **Test**               |
|----------------------------------|-----------------------------------------------------------------------------|------------------------|
| Today                            | Present list matches physical head count at spot checks (O1)                | TC-STF-001, TC-PIL-001 |
| Daily Register                   | Visits and unique students separate; status and source shown                | TC-RPT-001             |
| Corrections Log / Rejected Scans | Every correction and rejected scan listed                                   | TC-RPT-002             |
| Monthly summary                  | Attended days, sessions, total time, unresolved, provisional flag, revision | TC-RPT-003             |
| Exports                          | Role-gated, scoped, logged                                                  | TC-RPT-004             |

*\[Source: Track 12, page 2, Section Objectives O1-O2\]*

| **ID** | **Title**                      | **Requirement**                                                                                                                                                                                                                                                                                                                                                                              | **Phase** | **Priority** |
|--------|--------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------|--------------|
| FR-084 | Daily Register                 | The Daily Register shall list each student's sessions for a day with times, duration, status and source, and show unique students separately from visits. *\[Source: Track 12, page 33-35, Section RR-16\]* *\[Source: Track 12, page 36-37, Section R2 Daily Register\]*                                                                                                                    | P1        | Must         |
| FR-085 | Unresolved Visits report       | The Unresolved Visits report shall list Incomplete and Needs-review sessions oldest first with age and reason. *\[Source: Track 12, page 33-35, Section RR-17\]* *\[Source: Track 12, page 36-37, Section R3\]*                                                                                                                                                                              | P1        | Must         |
| FR-086 | Corrections Log                | The Corrections Log shall list all corrections for a period with before and after values, actor, reason and approval state. *\[Source: Track 12, page 33-35, Section RR-18\]* *\[Source: Track 12, page 36-37, Section R4\]*                                                                                                                                                                 | P1        | Must         |
| FR-087 | Rejected Scans report          | The Rejected Scans report shall list unknown, invalid, revoked, inactive and other-center scans with time, station, reason and a masked value. *\[Source: Track 12, page 1-2, Section Executive summary\]* *\[Source: Track 15, page 24-25, Section Security\]*                                                                                                                              | P1        | Should       |
| FR-088 | Monthly Student Summary export | The Monthly Student Summary shall give, per student, attended days, sessions, total time from Closed sessions and unresolved items, marked 'Provisional' while unresolved items remain, as CSV (UTF-8) and print. It helps the manual AB Report and is not an IMS connection. *\[Source: Track 9, page 45-61, Section BR-ATT-036\]* *\[Source: Track 12, page 33-35, Section RR-19, RR-20\]* | P1        | Must         |
| FR-089 | Safe exports                   | Only roles with export permission may export; every export is logged (who, when, report, filters, row count); file names carry center, report, period and 'provisional' where relevant; spreadsheet formula injection is neutralised. *\[Source: Track 12, page 20, Section Safe-export rules\]* *\[Source: Track 21, page 23-26, Section Security tests\]*                                  | P1        | Must         |
| FR-090 | Changed-after-reporting report | After a period lock, the system shall report every approved change to the locked month. *\[Source: Track 12, page 33-35, Section RR-28\]* *\[Source: Track 9, page 45-61, Section BR-ATT-027\]*                                                                                                                                                                                              | P1P       | Should       |
| FR-091 | Head-office aggregate view     | If BKL approves an HQ Viewer role, HQ shall see per-center aggregates (visits, unique students, unresolved count, data freshness) for assigned centers, without identifiable lists unless approved. *\[Source: Track 12, page 33-35, Section RR-32\]* *\[Source: Track 19, page 19-20, Section HQ viewer\]*                                                                                  | P2        | Could        |

# 21. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                    | **Priority** | **Owner** | **Due**                |
|--------|-------------------------------------------------------------------------------------------------|--------------|-----------|------------------------|
| OQ-014 | What fields, format and deadline does the AB Report have, and how are late corrections handled? | High         | BKL       | Before build freeze    |
| OQ-020 | Does a visit with no recorded departure count as an attended day for the AB Report?             | High         | BKL       | Before build freeze    |
| OQ-037 | Does head office need live views in phase one, or are monthly summaries enough?                 | Medium       | BKL       | Before design sign-off |
| OQ-053 | Which head-office reports are wanted after the pilot?                                           | Low          | BKL       | After pilot            |

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                       | **Sections cited**                                                                                                                                                                                                       |
|------------|----------------------------------------------------------------------------------------------------|-------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                    | 2 Phase one scope; 3 Current process                                                                                                                                                                                     |
| Track 1    | BKL, Kumon and Center Operations Research (Gemini, Undated (press cited to Apr 2026), 40 pp)       | 10, 31                                                | Roles; Recommendations                                                                                                                                                                                                   |
| Track 2    | Stakeholder, User and Child Behaviour Research (Claude, 1 Dec 2026, 52 pp)                         | 21-23                                                 | Personas                                                                                                                                                                                                                 |
| Track 7    | Requirement Gap and Assumption Analysis (Claude, 1 Dec 2026, 52 pp)                                | 18-20, 34-36                                          | RK-10; CF-12                                                                                                                                                                                                             |
| Track 9    | Attendance Workflow and Business Rules Research (Claude, 1 Dec 2026, 81 pp)                        | 19, 3-6, 24-26, 45-61                                 | Presence; Duration; Terms; BR-ATT-036; BR-ATT-027                                                                                                                                                                        |
| Track 11   | Product Scope, Feature Discovery and Prioritization (Claude, 1 Dec 2026, 59 pp)                    | 1-2                                                   | Recommendation                                                                                                                                                                                                           |
| Track 12   | Reporting, Dashboard and Operational Analytics Research (Claude, 1 Dec 2026, 46 pp)                | 2, 20, 23, 33, 1-2, 20-23, 23-26, 26-27, 33-35, 36-37 | Exec; Roles matrix; View architecture; RR register; RR-15; DQ rules; Sample reports; RR-19, RR-28, RR-29, RR-32; Safe-export rules; KPI dictionary M01-M17; Excluded metrics; Objectives O1-O2; RR-16; R2 Daily Register |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 1-2, 35-37                                            | Exec; UX-SRC-01                                                                                                                                                                                                          |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 24-25                                                 | Security                                                                                                                                                                                                                 |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 45, 28-31                                             | Timestamps; Integrity rules                                                                                                                                                                                              |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 19-20                                                 | HQ viewer                                                                                                                                                                                                                |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2                                                   | Executive summary                                                                                                                                                                                                        |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 23-26                                                 | Security tests                                                                                                                                                                                                           |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4                                                     | 6 Rules for the documents; Rules; 5 Open items                                                                                                                                                                           |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                           | **Source**                         |
|-------------------------------------|--------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                      | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                       | Brief Part 7                       |
| AB Report                           | Monthly report in IMS where a center updates relevant student status information for the previous month.                 | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                   | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                    | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                        | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                       | Brief Part 7                       |
| Stay Duration                       | Calculated elapsed time between the arrival and departure of a Closed session; time on premises, not instructional time. | Brief Part 7; Track 9 p.19         |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                 | Brief Part 7                       |
| Unknown Code                        | Identifier that cannot be matched to an eligible student record.                                                         | Brief Part 7                       |
| Duplicate Scan                      | Repeated scan or event that must not create an incorrect additional attendance event.                                    | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                    | Brief Part 7; Track 7 CF-01        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                       | Track 9 p.24-26                    |
| Corrected / Needs review            | Session flags. Corrected = changed by a correction record; Needs review = requires staff attention.                      | Track 9 p.24-26                    |
| Ignored repeat                      | Scan within a guard window that creates no attendance event but is logged and visible to staff.                          | Track 9 p.3-6                      |
| Day close                           | Point (provisional: local midnight) when open sessions become Incomplete and enter the review queue.                     | Track 9 BR-ATT-015                 |
| Period lock                         | Manual lock of a reporting month after the AB Report step; later corrections need approval and are flagged.              | Track 9 BR-ATT-027                 |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                              | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).       | Track 22 p.34 (NIST)               |
| HQ                                  | BKL head office.                                                                                                         | Track 19 p.19                      |
| Franchisee / owner-instructor       | Owner who runs a franchised center day to day and usually acts as instructor.                                            | Track 23 p.3; Track 8 p.2          |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.            | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                         | Track 16 p.17                      |
