<!-- SOURCE: BKL-DOC-005_Business-Rules-and-Attendance-States.docx | Drive ID: 1_ZCsFj76Ji7GdfNA3c6XiDAe9Y3CsW9r | Link: https://drive.google.com/file/d/1_ZCsFj76Ji7GdfNA3c6XiDAe9Y3CsW9r/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Business Rules and Attendance State Specification**

BKL-DOC-005

*Specifies every attendance business rule (BR-ATT) and the session state model.*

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

| Document ID                        | BKL-DOC-005                                                                                                                    |
|------------------------------------|--------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Business Rules and Attendance State Specification                                                                              |
| Version                            | 1.0                                                                                                                            |
| Status                             | Issued for BKL review                                                                                                          |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                    |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                       |
| Project                            | BKL Student Attendance System                                                                                                  |
| Date                               | 1 December 2026                                                                                                                |
| Document owner (role)              | Nimikh Business Analyst                                                                                                        |
| Intended audience                  | BKL operations, Nimikh engineering and QA                                                                                      |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                  |
| Approval status                    | Not yet approved by BKL                                                                                                        |
| Research tracks (required mapping) | Track 7, Track 8, Track 9, Track 10, Track 12, Track 17, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-003, BKL-DOC-004, BKL-DOC-006, BKL-DOC-013, BKL-DOC-019, BKL-DOC-021, BKL-DOC-032                                      |
| File names                         | BKL-DOC-005_Business-Rules-and-Attendance-States.docx and BKL-DOC-005_Business-Rules-and-Attendance-States.pdf                 |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**      | **Status**                          |
|-----------------------|-------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Business Analyst | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin               | Pending sign-off                    |
| BKL approver          | Named by BKL            | Not yet approved by BKL             |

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

**2. Business terminology**

**3. Attendance event definitions**

**4. Session definitions**

**5. Arrival rules**

**6. Departure rules**

**7. Duplicate scan rules**

**8. Unknown identifier rules**

**9. Child feedback rules**

**10. Multiple-visit rules**

**11. Incomplete-session rules**

**12. Stay-duration calculations**

**13. Timestamp rules**

**14. Student-status rules**

**15. Correction rules**

**16. Audit requirements**

**17. State-transition diagrams**

**18. Invalid transitions**

**19. Recovery scenarios**

**20. Acceptance examples**

**21. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Specifies every attendance business rule (BR-ATT) and the session state model. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** Every attendance business rule (BR-ATT-001 to BR-ATT-036), the session state model, invalid transitions, recovery and acceptance examples. Track 9 is the authority for these rules *\[Source: Track 9, page 1, Section Executive summary\]*.

**Audience.** BKL operations, Nimikh engineering and QA. **Owner role.** Nimikh Business Analyst.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Business terminology

| **Term**                            | **Definition**                                                                                                                                                                  | **Source**                                    |
|-------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------|
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                                                                       | Brief Part 7; Track 9 p.3-6                   |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                                                                              | Brief Part 7                                  |
| Attendance Session                  | The attendance period connecting a validated arrival and, at most, one departure for one student at one center on one attendance day. Also called a visit in staff-facing text. | Brief Part 7; Track 9 p.3-6; Track 14 p.30-31 |
| Stay Duration                       | Calculated elapsed time between the arrival and departure of a Closed session; time on premises, not instructional time.                                                        | Brief Part 7; Track 9 p.19                    |
| Unknown Code                        | Identifier that cannot be matched to an eligible student record.                                                                                                                | Brief Part 7                                  |
| Duplicate Scan                      | Repeated scan or event that must not create an incorrect additional attendance event.                                                                                           | Brief Part 7                                  |
| Manual Correction                   | Authorized modification of attendance information that preserves the original evidence and the correction history.                                                              | Brief Part 7                                  |
| Scan event                          | Immutable record of one scan attempt (raw value, capture time, station, unique event ID, outcome).                                                                              | Track 9 p.3-6; Track 17 p.6-10                |
| Attendance event                    | Validated arrival or departure derived from a scan or a staff entry.                                                                                                            | Track 17 p.6-10                               |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                                                                              | Track 9 p.24-26                               |
| Corrected / Needs review            | Session flags. Corrected = changed by a correction record; Needs review = requires staff attention.                                                                             | Track 9 p.24-26                               |
| Ignored repeat                      | Scan within a guard window that creates no attendance event but is logged and visible to staff.                                                                                 | Track 9 p.3-6                                 |
| Debounce                            | Capture-side suppression of the same code at the same station within about 2 seconds (provisional).                                                                             | Track 9 BR-ATT-016; Track 25 s.3              |
| Arrival guard / Departure guard     | Minimum time after an arrival before a scan can count as departure (provisional 5 min) and time after a departure in which a scan is a repeat (provisional 2 min).              | Track 9 BR-ATT-007, BR-ATT-010                |
| Attendance day                      | Center-local date (Asia/Dhaka) of the arrival.                                                                                                                                  | Track 9 BR-ATT-030                            |
| Day close                           | Point (provisional: local midnight) when open sessions become Incomplete and enter the review queue.                                                                            | Track 9 BR-ATT-015                            |
| Period lock                         | Manual lock of a reporting month after the AB Report step; later corrections need approval and are flagged.                                                                     | Track 9 BR-ATT-027                            |

Staff-facing words may say 'visit' for session and 'complete' for Closed; the stored states keep Track 9 names (CNF-10) *\[Source: Track 14, page 30-31, Section Plain words\]* *\[Source: Track 12, page 23-26, Section DQ rules\]*.

Track 7 listed twelve rules that the requirements must define before build; each is defined in this document as follows *\[Source: Track 7, page 48-50, Section PRD must define\]*.

| **Track 7 rule to define**                     | **Defined by**                                         | **Value status**         |
|------------------------------------------------|--------------------------------------------------------|--------------------------|
| Meaning of 'arrival'                           | BR-ATT-005 (first valid scan opens a session)          | Baseline                 |
| Toggle or separate In/Out                      | BR-ATT-005, BR-ATT-008 (one scan toggles, with guards) | Proposed                 |
| Duplicate window and minimum stay              | BR-ATT-007, BR-ATT-010, BR-ATT-016                     | Provisional (OQ-006)     |
| Multiple visits per day                        | BR-ATT-011 (P2 default)                                | Provisional (OQ-018)     |
| 'Present' and end-of-day closure               | BR-ATT-006, BR-ATT-015                                 | Provisional              |
| Duration live/final, units, rounding           | BR-ATT-012, BR-ATT-013                                 | Proposed                 |
| Unknown-code cases and messages                | BR-ATT-001, BR-ATT-002, BR-ATT-034, BR-ATT-035         | Message wording proposed |
| Correction types, reasons, approvals, reversal | BR-ATT-024 to BR-ATT-027                               | Proposed (OQ-015)        |
| Effect of deactivation                         | BR-ATT-003                                             | Proposed (OQ-013)        |
| Lost code                                      | BR-ATT-002 (revoke and replace)                        | Proposed (OQ-039)        |
| Paper back-entry                               | BR-ATT-021, BR-ATT-022 with source 'paper'             | Proposed (OQ-045)        |
| Time of record                                 | BR-ATT-029, BR-ATT-031                                 | Nimikh technical rule    |

Track 7 also flags that Kumon students hand in completed worksheets and take new ones home, so the code a child scans may change every visit and 'scan the same worksheet again' may be impossible; pairing therefore uses the student, not the physical item (BR-ATT-009), and the carrier question stays open (OQ-001 to OQ-003) *\[Source: Track 7, page 1-2, Section Key findings\]*.

# 3. Attendance event definitions

Three layers: capture (append-only scan events), interpretation (attendance events), views (sessions, presence, durations, totals; never hand-edited) *\[Source: Track 9, page 6-7, Section Three layers\]*. Scan outcomes: Arrival accepted, Departure accepted, Ignored repeat, Rejected (unknown code, revoked code, inactive student, other center, checked out today), Dropped (duplicate event ID), Suppressed (debounce) *\[Source: Track 9, page 24-26, Section Scan outcomes\]*.

# 4. Session definitions

A session is one arrival plus at most one departure for one student at one center on one attendance day; present = an Open session today at the center *\[Source: Track 9, page 3-6, Section Terms\]*. An attended day is a day with at least one non-voided session with an arrival *\[Source: Track 9, page 45-61, Section BR-ATT-036\]*.

| **ID**     | **Rule**                           | **Statement**                                                                                                                                                                                  | **Parameter** | **Child feedback** | **Staff message**          | **Status**                                           |
|------------|------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------|--------------------|----------------------------|------------------------------------------------------|
| BR-ATT-033 | Program ambiguity                  | In phase one attendance is per visit, not per program.                                                                                                                                         | \-            | \-                 | \-                         | Proposed - awaiting BKL approval (OQ-011)            |
| BR-ATT-036 | Attended day for monthly reporting | An attended day is a day with at least one non-voided session with an arrival. The monthly summary gives attended days, sessions, total time from Closed sessions, and lists unresolved items. | \-            | \-                 | Provisional until resolved | Proposed - awaiting BKL approval (AB fields, OQ-014) |

*Business rules from \[Source: Track 9, page 45-61, Section Business rules BR-ATT-001 to BR-ATT-036\]*

# 5. Arrival rules

| **ID**     | **Rule**                               | **Statement**                                                                                                                                                                                                                  | **Parameter**                  | **Child feedback** | **Staff message**                                         | **Status**                                                   |
|------------|----------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------|--------------------|-----------------------------------------------------------|--------------------------------------------------------------|
| BR-ATT-001 | Identifier resolution and unknown code | A scanned value must resolve, through an Active credential, to exactly one student. No match: no attendance, the scan is logged as 'Rejected: unknown code'. More than one match is a data error that raises an alert.         | \-                             | Ask your teacher   | Unknown code (raw value shown masked to authorized staff) | BKL-confirmed (requirement F); message wording proposed      |
| BR-ATT-003 | Active student validation              | Only a student with status Active and at least one active enrollment at the scanning center can be checked in by scan.                                                                                                         | Statuses per OQ-013            | Ask your teacher   | Student not active - see profile                          | Proposed - awaiting BKL approval (status list)               |
| BR-ATT-004 | Center assignment                      | A scan at a center where the student has no active assignment is rejected by default. Staff may record a guest session manually if BKL allows visiting.                                                                        | Visiting allowed: No (default) | Ask your teacher   | Registered at another center                              | Proposed - awaiting BKL approval                             |
| BR-ATT-005 | Arrival creation                       | With no Open session today and outside the departure guard, a valid scan creates an arrival and opens a session. Under policy P1 a scan after a completed visit is rejected 'Already checked out today'.                       | Policy per BR-ATT-011          | You're in          | Arrived hh:mm                                             | Baseline (BKL seven-step process); policy values provisional |
| BR-ATT-006 | Currently present                      | A student is present when an Open session exists for today at the center. Present list shows display name, arrival time and elapsed time. Past the long-stay threshold or closing time the student shows 'Presence uncertain'. | Long-stay threshold per center | \-                 | Present / Presence uncertain                              | Baseline (BKL staff capability); threshold provisional       |
| BR-ATT-021 | Manual arrival                         | Staff may add an arrival with a reason; the time cannot be in the future, must fall within the attendance day, and no Open session may exist.                                                                                  | \-                             | \-                 | Manual arrival recorded                                   | Baseline (BKL requirement G)                                 |

*Business rules from \[Source: Track 9, page 45-61, Section Business rules BR-ATT-001 to BR-ATT-036\]*

# 6. Departure rules

| **ID**     | **Rule**               | **Statement**                                                                                                                                                               | **Parameter**                     | **Child feedback** | **Staff message**             | **Status**                                                |
|------------|------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------|--------------------|-------------------------------|-----------------------------------------------------------|
| BR-ATT-008 | Departure creation     | A scan past the arrival guard while a session is Open creates a departure and closes the session. If the stay exceeds the maximum stay the session is flagged Needs review. | Max stay per center (example 3 h) | Goodbye            | Departed hh:mm, stay h:mm     | Baseline (BKL seven-step process); thresholds provisional |
| BR-ATT-009 | Pairing by student     | Arrival and departure pair by student, not by identifier or program. A departure with a different worksheet of the same student closes the open session.                    | \-                                | Goodbye            | \-                            | Proposed - awaiting BKL approval                          |
| BR-ATT-022 | Manual departure       | Staff may add a departure for an Open or Incomplete session with a reason; it must be later than the arrival.                                                               | \-                                | \-                 | Manual departure recorded     | Baseline (BKL requirement G)                              |
| BR-ATT-023 | Convert ignored repeat | Staff may convert an ignored repeat into a departure using the repeat's capture time.                                                                                       | \-                                | \-                 | Repeat converted to departure | Proposed - awaiting BKL approval                          |

*Business rules from \[Source: Track 9, page 45-61, Section Business rules BR-ATT-001 to BR-ATT-036\]*

# 7. Duplicate scan rules

Four layers: the scanner's same-symbol timeout, capture-side debounce (about 2 s), state guard windows (arrival guard 5 min, departure guard 2 min) and unique event IDs *\[Source: Track 9, page 1, Section Executive summary\]*. Track 10 suggested 5-10 s and Track 15 60-120 s windows; both are superseded by the Track 9 model as confirmed by Track 25 (CNF-08) *\[Source: Track 25, page 3, Section Not conflicts\]*.

| **ID**     | **Rule**                       | **Statement**                                                                                                                            | **Parameter**                                   | **Child feedback**    | **Staff message**                                       | **Status**                                         |
|------------|--------------------------------|------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------|-----------------------|---------------------------------------------------------|----------------------------------------------------|
| BR-ATT-007 | Arrival guard (ignored repeat) | A scan within the arrival guard after an arrival is an ignored repeat: no departure, logged, shown to staff, convertible to a departure. | Arrival guard 5 min (provisional, per center)   | Already done          | Already checked in at hh:mm - leaving? record departure | Proposed - awaiting BKL approval (window length)   |
| BR-ATT-010 | Departure guard                | A scan within the departure guard after a departure is an ignored repeat. Staff may void an accidental departure.                        | Departure guard 2 min (provisional, per center) | Already done          | Already checked out at hh:mm                            | Proposed - awaiting BKL approval                   |
| BR-ATT-016 | Capture-side debounce          | The same value at the same station within the debounce window is suppressed at capture and logged.                                       | About 2 s (provisional, configurable)           | (no change on screen) | Suppressed                                              | Research-recommended (T25 default); BKL sets final |
| BR-ATT-017 | Event idempotency              | An event ID already processed returns the original outcome. The same ID with different content is rejected and raises an alert.          | Key retention 24-72 h (provisional)             | Original result       | Duplicate event dropped                                 | Nimikh technical rule                              |

*Business rules from \[Source: Track 9, page 45-61, Section Business rules BR-ATT-001 to BR-ATT-036\]*

# 8. Unknown identifier rules

| **ID**     | **Rule**                               | **Statement**                                                                                                                                                                                                          | **Parameter**        | **Child feedback** | **Staff message**                                         | **Status**                                                    |
|------------|----------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------|--------------------|-----------------------------------------------------------|---------------------------------------------------------------|
| BR-ATT-001 | Identifier resolution and unknown code | A scanned value must resolve, through an Active credential, to exactly one student. No match: no attendance, the scan is logged as 'Rejected: unknown code'. More than one match is a data error that raises an alert. | \-                   | Ask your teacher   | Unknown code (raw value shown masked to authorized staff) | BKL-confirmed (requirement F); message wording proposed       |
| BR-ATT-002 | Revoked or replaced identifier         | A Suspended, Revoked or Retired credential is rejected with no attendance and logged with its state.                                                                                                                   | \-                   | Ask your teacher   | This code is no longer valid                              | Proposed - awaiting BKL approval (credential issuance policy) |
| BR-ATT-034 | Rejected-scan logging                  | Every rejected scan is logged with time, station, reason and masked value, with a shorter retention than attendance.                                                                                                   | Retention per OQ-016 | \-                 | Rejected scan                                             | Proposed - awaiting BKL approval (retention)                  |

*Business rules from \[Source: Track 9, page 45-61, Section Business rules BR-ATT-001 to BR-ATT-036\]*

The child sees the same Ask-your-teacher family for unknown, invalid, inactive and other-center cases so no status is disclosed publicly; staff see the real reason *\[Source: Track 13, page 12-13, Section Unknown includes\]*.

# 9. Child feedback rules

| **ID**     | **Rule**       | **Statement**                                                                                                                                                                                                                                                                                                                                 | **Parameter**                    | **Child feedback** | **Staff message** | **Status**                                      |
|------------|----------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------|--------------------|-------------------|-------------------------------------------------|
| BR-ATT-035 | Child feedback | The station uses four feedback families (You're in, Goodbye, Already done, Ask your teacher) and shows only the approved short display name for about 3 s on arrival and departure; never a time, duration, ID or list. (Track 9's original 'first name and time' wording is superseded by Track 13 and Track 25 conflict resolution CNF-09.) | Display mode per center (OQ-021) | Family per outcome | \-                | Proposed - awaiting BKL approval (display rule) |

*Business rules from \[Source: Track 9, page 45-61, Section Business rules BR-ATT-001 to BR-ATT-036\]*

Families, timings and wording are specified in DOC-010 and DOC-052; the station never shows a time, duration, identifier or list to the child *\[Source: Track 13, page 12-13, Section States S0-S12\]* *\[Source: Track 25, page 2-3, Section Not conflicts\]*.

# 10. Multiple-visit rules

| **ID**     | **Rule**                | **Statement**                                                                                                                                                                                                                   | **Parameter**            | **Child feedback**                       | **Staff message**  | **Status**                       |
|------------|-------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------|------------------------------------------|--------------------|----------------------------------|
| BR-ATT-011 | Multiple visits per day | Policy per center: P1 one session per day; P2 several sessions (proposed default); P3 re-entry merge within a gap; P4 new session flagged. One session per visit, never per program. Sessions never carry over to the next day. | Default P2 (provisional) | You're in / Ask your teacher (P1 reject) | Second visit today | Proposed - awaiting BKL approval |

*Business rules from \[Source: Track 9, page 45-61, Section Business rules BR-ATT-001 to BR-ATT-036\]*

| **Policy** | **Behaviour**                                                        | **Use**                        |
|------------|----------------------------------------------------------------------|--------------------------------|
| P1         | One session per day; later scan rejected 'Already checked out today' | If BKL wants one visit per day |
| P2         | Several sessions per day (recommended default)                       | Make-up or return visits       |
| P3         | Re-entry merged within a gap (e.g. 15 min)                           | Short exits                    |
| P4         | New session flagged for review                                       | Unusual patterns               |

*\[Source: Track 9, page 17-19, Section Multiple-visit policies\]*

# 11. Incomplete-session rules

| **ID**     | **Rule**          | **Statement**                                                                                                                                                                                               | **Parameter**                       | **Child feedback** | **Staff message**      | **Status**                       |
|------------|-------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------|--------------------|------------------------|----------------------------------|
| BR-ATT-014 | Long open session | A session open past the long-stay threshold shows 'Presence uncertain' and is flagged; it is never closed with an invented time.                                                                            | Long-stay threshold per center      | \-                 | Presence uncertain     | Proposed - awaiting BKL approval |
| BR-ATT-015 | Day close         | At day close (proposed default local midnight Asia/Dhaka) every Open session becomes Incomplete, flagged Needs review and enters the review queue with 'departure not recorded'. No duration is calculated. | Day close 00:00 local (provisional) | \-                 | Departure not recorded | Proposed - awaiting BKL approval |

*Business rules from \[Source: Track 9, page 45-61, Section Business rules BR-ATT-001 to BR-ATT-036\]*

Never guessed: day end -\> Incomplete, no duration, excluded from totals until staff add a departure *\[Source: Track 9, page 1, Section Executive summary\]*. Resolutions: known time with source, departure unknown, or void with reason; escalation and month-end freeze are BKL decisions *\[Source: Track 10, page 58, Section Recovery\]*.

# 12. Stay-duration calculations

| **ID**     | **Rule**                        | **Statement**                                                                                                                                                                                                                   | **Parameter**                   | **Child feedback** | **Staff message**      | **Status**                                  |
|------------|---------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------|--------------------|------------------------|---------------------------------------------|
| BR-ATT-012 | Stay duration                   | Duration = departure instant minus arrival instant of a Closed session, stored to at least 1 second, displayed in whole minutes rounded down. Totals sum raw seconds then round once. Open sessions show elapsed time 'so far'. | Rounding: down to whole minutes | \-                 | 1 h 07 min             | Proposed - awaiting BKL approval (rounding) |
| BR-ATT-013 | Impossible or negative duration | Zero, negative or implausible durations are flagged Needs review with 'invalid times' and excluded from totals until resolved.                                                                                                  | \-                              | \-                 | Invalid times - review | Proposed - awaiting BKL approval            |

*Business rules from \[Source: Track 9, page 45-61, Section Business rules BR-ATT-001 to BR-ATT-036\]*

Example: 4:05:10 PM to 5:12:59 PM shows 1 h 07 min (AC-14). Open sessions show 'In center, 0 h 42 min so far' *\[Source: Track 9, page 19, Section Duration\]*.

# 13. Timestamp rules

| **ID**     | **Rule**                  | **Statement**                                                                                                                      | **Parameter**      | **Child feedback** | **Staff message**        | **Status**                       |
|------------|---------------------------|------------------------------------------------------------------------------------------------------------------------------------|--------------------|--------------------|--------------------------|----------------------------------|
| BR-ATT-029 | Time storage              | All instants are stored in UTC and displayed in Asia/Dhaka (UTC+6, no daylight saving). Device time and server time are both kept. | \-                 | \-                 | \-                       | Nimikh technical rule            |
| BR-ATT-030 | Attendance-day assignment | The attendance day is the Asia/Dhaka local date of the arrival.                                                                    | \-                 | \-                 | \-                       | Nimikh technical rule            |
| BR-ATT-031 | Clock discrepancy         | A difference between device and server time above the tolerance flags the event; times are never rewritten automatically.          | 60 s (provisional) | \-                 | Clock difference flagged | Proposed - awaiting BKL approval |

*Business rules from \[Source: Track 9, page 45-61, Section Business rules BR-ATT-001 to BR-ATT-036\]*

Clocks recorded: occurred at (device), captured at, recorded at (database commit), received at (central upload), manual time (flagged), correction time, business date *\[Source: Track 17, page 28-31, Section Timestamps\]*.

# 14. Student-status rules

Only Active students with at least one active enrollment at the scanning center can scan; Inactive, Withdrawn and Merged refuse and log; history stays readable *\[Source: Track 8, page 12-14, Section Status lifecycle\]*. Inactive scans create no attendance (CNF-18) *\[Source: Track 9, page 45-61, Section BR-ATT-003\]*.

# 15. Correction rules

| **ID**     | **Rule**                             | **Statement**                                                                                                                                                                                                                                                            | **Parameter**                          | **Child feedback** | **Staff message**    | **Status**                          |
|------------|--------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------|--------------------|----------------------|-------------------------------------|
| BR-ATT-024 | Corrections added, never overwritten | Every correction is a new record with a mandatory reason code (fixed list) and note; the original remains visible.                                                                                                                                                       | Reason list per OQ-015                 | \-                 | Edited - see history | Baseline (BKL requirements G and H) |
| BR-ATT-025 | Void and replacement                 | Void and replacement are atomic and reversible, including moving an attendance to the correct student.                                                                                                                                                                   | \-                                     | \-                 | Voided / replaced    | Proposed - awaiting BKL approval    |
| BR-ATT-026 | Correction authority and approval    | Authority by role and record age: Center Staff add missing arrivals/departures today; Center Leads correct the current and previous month; older changes need HQ approval by a different person; single-staff centers self-approve with reason, listed on the HQ report. | Windows tied to AB cycle (provisional) | \-                 | Pending approval     | Proposed - awaiting BKL approval    |
| BR-ATT-027 | Reporting-period lock                | A month is locked manually after the AB Report step, with a reminder. Corrections to a locked month need approval and are flagged 'changed after reporting'.                                                                                                             | Lock manual; reminder day per BKL      | \-                 | Month locked         | Proposed - awaiting BKL approval    |

*Business rules from \[Source: Track 9, page 45-61, Section Business rules BR-ATT-001 to BR-ATT-036\]*

| **Correction**                                   | **Approval same day**                                     | **Approval after lock / other**   | **Source**                                           |
|--------------------------------------------------|-----------------------------------------------------------|-----------------------------------|------------------------------------------------------|
| Missing arrival                                  | No                                                        | Yes after period lock             | *\[Source: Track 9, page 28-30, Section Catalogue\]* |
| Missing departure                                | No                                                        | Yes after lock                    |                                                      |
| Accidental check-out (void departure)            | No                                                        | Yes after lock                    |                                                      |
| Ignored repeat was a departure (convert)         | No                                                        | Yes after lock                    |                                                      |
| Wrong student / sibling's worksheet (void + add) | Instructor                                                | Instructor + lock rule            |                                                      |
| Incorrect timestamp                              | Instructor if change \> 30 min (BKL to confirm threshold) | Yes after lock                    |                                                      |
| Duplicate session (void)                         | Instructor                                                | Yes after lock                    |                                                      |
| Incorrect center                                 | HQ or both instructors                                    | HQ                                |                                                      |
| Late correction after AB period                  | Always                                                    | Flagged 'changed after reporting' |                                                      |

# 16. Audit requirements

| **ID**     | **Rule**                | **Statement**                                                                                | **Parameter**        | **Child feedback** | **Staff message** | **Status**                                          |
|------------|-------------------------|----------------------------------------------------------------------------------------------|----------------------|--------------------|-------------------|-----------------------------------------------------|
| BR-ATT-028 | Historical preservation | Nothing in the attendance ledger or audit trail is hard-deleted within the retention period. | Retention per OQ-016 | \-                 | \-                | Baseline (BKL requirement H); retention period open |

*Business rules from \[Source: Track 9, page 45-61, Section Business rules BR-ATT-001 to BR-ATT-036\]*

Each correction records reason code, note, actor's own login, correction time and business time, before and after values, and approval *\[Source: Track 9, page 28-30, Section Audit\]*. Record contents per event: event ID, identifier, capture point, capture and receipt times, clock offset, source, outcome, rule and configuration version, session reference, effective and captured times, duration, flags, staff involvement, reason, before/after, approval, reporting period and lock state *\[Source: Track 9, page 23-24, Section Record contents\]*.

# 17. State-transition diagrams

<img src="media/image1.png" style="width:5.90551in;height:3.5702in" />

*Figure 1. Session states and transitions.*

| **From**               | **Event**                        | **To**                        | **Rule**         |
|------------------------|----------------------------------|-------------------------------|------------------|
| Not present            | Valid scan / staff arrival       | Open                          | BR-ATT-005 / 021 |
| Open                   | Scan within arrival guard        | Open (ignored repeat)         | BR-ATT-007       |
| Open                   | Scan past guard                  | Closed                        | BR-ATT-008       |
| Open                   | Staff departure / convert repeat | Closed (Corrected)            | BR-ATT-022 / 023 |
| Open                   | Day close                        | Incomplete                    | BR-ATT-015       |
| Incomplete             | Staff departure                  | Closed (Corrected)            | BR-ATT-022       |
| Closed                 | Scan within departure guard      | Closed (ignored)              | BR-ATT-010       |
| Closed                 | Later scan                       | New Open (P2) / rejected (P1) | BR-ATT-011       |
| Closed                 | Void departure                   | Open (Corrected)              | BR-ATT-025       |
| Open/Closed/Incomplete | Void                             | Voided                        | BR-ATT-025 / 026 |
| Voided                 | Reversal                         | Previous state                | BR-ATT-025       |

*\[Source: Track 9, page 28, Section Valid transitions\]*

# 18. Invalid transitions

- Closed -\> Open by scan; Incomplete -\> Open; any state -\> deleted; Voided -\> Closed by scan *\[Source: Track 9, page 24-26, Section Invalid transitions\]*.

- An Open session crossing midnight; two Open sessions for one student at one center; a departure without an arrival.

- A new day's first scan never closes the previous day's session *\[Source: Track 10, page 58, Section Recovery\]*.

# 19. Recovery scenarios

| **ID**     | **Rule**                         | **Statement**                                                                                                                                                                                                         | **Parameter**                                     | **Child feedback**                 | **Staff message**                 | **Status**                                        |
|------------|----------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------|------------------------------------|-----------------------------------|---------------------------------------------------|
| BR-ATT-018 | Durable save before confirmation | Feedback is shown only after the event is durably saved (server commit or durable local queue). Otherwise the child sees 'Not saved - ask your teacher'.                                                              | Server wait 3 s; screen timeout 5 s (provisional) | Ask your teacher (not saved)       | Scan not saved - check station    | Baseline (BKL requirement I); timing provisional  |
| BR-ATT-019 | State recovery after restart     | After restart the station shows 'Starting, please wait', rebuilds present state from saved events, and records the downtime period.                                                                                   | \-                                                | Please wait                        | Station restarted at hh:mm        | Baseline (BKL requirement I)                      |
| BR-ATT-020 | Scanner readiness                | Readiness states: Ready, Not detected, Not ready (focus lost), Unknown. Staff test scans verify readiness; status changes are logged. In keyboard mode readiness is shown as 'last scan received', never 'connected'. | Silence threshold per center                      | Station resting - ask your teacher | Scan input ready, last scan hh:mm | Baseline (BKL requirement D) as limited by T25 C6 |
| BR-ATT-032 | Offline capture and sync         | Offline scans keep their original event IDs and capture times. On sync the server drops duplicates, re-applies the rules in capture order and flags changed sessions.                                                 | Max offline duration per OQ-004                   | Normal result (provisional)        | Synced late                       | Proposed - awaiting BKL approval (offline depth)  |

*Business rules from \[Source: Track 9, page 45-61, Section Business rules BR-ATT-001 to BR-ATT-036\]*

Server recalculates in capture order after offline periods and flags changed sessions; sessions can always be rebuilt from events *\[Source: Track 9, page 24-26, Section Recovery\]* *\[Source: Track 17, page 45-47, Section R-17\]*.

# 20. Acceptance examples

Provisional parameters: arrival guard 5 min, departure guard 2 min, debounce 2 s, clock tolerance 60 s, day end midnight *\[Source: Track 9, page 62-66, Section AC-01 to AC-33\]*.

| **AC** | **Given / When**                                 | **Then**                                         |
|--------|--------------------------------------------------|--------------------------------------------------|
| AC-01  | No session; scan at 4:05 PM                      | Arrival 4:05 PM; Open                            |
| AC-03  | Arrived 4:05:00; rescan 4:05:40                  | Ignored repeat                                   |
| AC-04  | Open since 4:05; scan 4:52                       | Departure; 47 min                                |
| AC-05  | Code X123 unknown                                | No record; rejected logged                       |
| AC-10  | Math code in, English code out                   | Pairs by student                                 |
| AC-12  | P2; second scan 6:10 PM after closing first      | Second session; day counted once                 |
| AC-14  | 4:05:10 to 5:12:59                               | Shows 1 h 07 min                                 |
| AC-16  | Open at day end                                  | Incomplete, no duration                          |
| AC-17  | Same value at 4:05:00.0 and 4:05:00.8            | Second suppressed                                |
| AC-18  | Retry with same event ID                         | Original outcome; no duplicate                   |
| AC-19  | Save fails                                       | 'Not saved'; no success                          |
| AC-20  | 14 present; restart                              | 14 present after restart                         |
| AC-23  | Assistant manual arrival 4:20 'scanner not used' | Flagged manual                                   |
| AC-24  | Instructor adds departure 5:15                   | Closed (Corrected); original visible             |
| AC-31  | Device clock 5 min off                           | Flag; both times kept                            |
| AC-32  | Offline scans sync                               | Recalculated; changed sessions flagged           |
| AC-33  | Month end                                        | Attended days, sessions, time, unresolved listed |

# 21. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                 | **Priority** | **Owner** | **Due**                                |
|--------|------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|----------------------------------------|
| OQ-006 | What are the debounce, arrival guard, departure guard, minimum stay, maximum stay and day-close time?                        | High         | BKL       | Before build freeze; final after pilot |
| OQ-011 | Is attendance recorded per visit or per program (does the AB Report need per-subject attendance)?                            | High         | BKL       | Before build freeze                    |
| OQ-013 | Which student statuses does BKL use (active, inactive, withdrawn, suspended) and how should each affect check-in?            | Medium       | BKL       | Before build freeze                    |
| OQ-015 | Who may correct attendance, how far back, with which reasons, and who approves; how do single-staff centers handle approval? | High         | BKL       | Before build freeze                    |
| OQ-018 | Are several visits per day allowed, and how should a return visit be recorded?                                               | High         | BKL       | Before build freeze                    |
| OQ-019 | May a student attend another center (visit) and how are transfers handled?                                                   | Medium       | BKL       | Before production                      |
| OQ-020 | Does a visit with no recorded departure count as an attended day for the AB Report?                                          | High         | BKL       | Before build freeze                    |

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                               | **Sections cited**                                                                                                                                                                                                                   |
|------------|----------------------------------------------------------------------------------------------------|---------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                            | 2 Phase one scope                                                                                                                                                                                                                    |
| Track 7    | Requirement Gap and Assumption Analysis (Claude, 1 Dec 2026, 52 pp)                                | 1-2, 48-50                                                    | PRD must define; Key findings                                                                                                                                                                                                        |
| Track 8    | Student Information and Enrollment Lifecycle Research (Claude, 1 Dec 2026, 51 pp)                  | 12-14                                                         | Status lifecycle                                                                                                                                                                                                                     |
| Track 9    | Attendance Workflow and Business Rules Research (Claude, 1 Dec 2026, 81 pp)                        | 1, 19, 28, 3-6, 6-7, 17-19, 23-24, 24-26, 28-30, 45-61, 62-66 | Executive summary; Three layers; Scan outcomes; Terms; BR-ATT-036; Business rules BR-ATT-001 to BR-ATT-036; Multiple-visit policies; Duration; BR-ATT-003; Catalogue; Audit; Record contents; Valid transitions; Invalid transitions |
| Track 10   | Exception, Edge-Case and Failure-Mode Research (Claude, 1 Dec 2026, 60 pp)                         | 58                                                            | Recovery                                                                                                                                                                                                                             |
| Track 12   | Reporting, Dashboard and Operational Analytics Research (Claude, 1 Dec 2026, 46 pp)                | 23-26                                                         | DQ rules                                                                                                                                                                                                                             |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 12-13                                                         | Unknown includes; States S0-S12                                                                                                                                                                                                      |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 30-31                                                         | Plain words                                                                                                                                                                                                                          |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 28-31, 45-47                                                  | Timestamps; R-17                                                                                                                                                                                                                     |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2                                                           | Executive summary                                                                                                                                                                                                                    |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 3, 4, 2-3                                                     | 6 Rules for the documents; Not conflicts; 5 Open items                                                                                                                                                                               |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                                                                                  | **Source**                                    |
|-------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                                                                             | Brief Part 7                                  |
| IMS                                 | BKL's existing internal student management system.                                                                                                                              | Brief Part 7                                  |
| AB Report                           | Monthly report in IMS where a center updates relevant student status information for the previous month.                                                                        | Brief Part 7                                  |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                                                                          | Brief Part 7                                  |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                                                                           | Brief Part 7                                  |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                                                                               | Brief Part 7; Track 25 s.6                    |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                                                                       | Brief Part 7; Track 9 p.3-6                   |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                                                                              | Brief Part 7                                  |
| Attendance Session                  | The attendance period connecting a validated arrival and, at most, one departure for one student at one center on one attendance day. Also called a visit in staff-facing text. | Brief Part 7; Track 9 p.3-6; Track 14 p.30-31 |
| Stay Duration                       | Calculated elapsed time between the arrival and departure of a Closed session; time on premises, not instructional time.                                                        | Brief Part 7; Track 9 p.19                    |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                                                                        | Brief Part 7                                  |
| Unknown Code                        | Identifier that cannot be matched to an eligible student record.                                                                                                                | Brief Part 7                                  |
| Duplicate Scan                      | Repeated scan or event that must not create an incorrect additional attendance event.                                                                                           | Brief Part 7                                  |
| Manual Correction                   | Authorized modification of attendance information that preserves the original evidence and the correction history.                                                              | Brief Part 7                                  |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                                                                           | Brief Part 7; Track 7 CF-01                   |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001).                                                       | Track 25 B1; Track 15 p.3-4                   |
| Scan event                          | Immutable record of one scan attempt (raw value, capture time, station, unique event ID, outcome).                                                                              | Track 9 p.3-6; Track 17 p.6-10                |
| Attendance event                    | Validated arrival or departure derived from a scan or a staff entry.                                                                                                            | Track 17 p.6-10                               |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                                                                              | Track 9 p.24-26                               |
| Corrected / Needs review            | Session flags. Corrected = changed by a correction record; Needs review = requires staff attention.                                                                             | Track 9 p.24-26                               |
| Ignored repeat                      | Scan within a guard window that creates no attendance event but is logged and visible to staff.                                                                                 | Track 9 p.3-6                                 |
| Debounce                            | Capture-side suppression of the same code at the same station within about 2 seconds (provisional).                                                                             | Track 9 BR-ATT-016; Track 25 s.3              |
| Arrival guard / Departure guard     | Minimum time after an arrival before a scan can count as departure (provisional 5 min) and time after a departure in which a scan is a repeat (provisional 2 min).              | Track 9 BR-ATT-007, BR-ATT-010                |
| Attendance day                      | Center-local date (Asia/Dhaka) of the arrival.                                                                                                                                  | Track 9 BR-ATT-030                            |
| Day close                           | Point (provisional: local midnight) when open sessions become Incomplete and enter the review queue.                                                                            | Track 9 BR-ATT-015                            |
| Period lock                         | Manual lock of a reporting month after the AB Report step; later corrections need approval and are flagged.                                                                     | Track 9 BR-ATT-027                            |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                                                                     | Track 16 p.22-23; Track 20 p.15-17            |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).                                                              | Track 22 p.34 (NIST)                          |
| HQ                                  | BKL head office.                                                                                                                                                                | Track 19 p.19                                 |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                                                                   | Track 23 p.10-11; Track 21 p.44-45            |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                                                                | Track 16 p.17                                 |
