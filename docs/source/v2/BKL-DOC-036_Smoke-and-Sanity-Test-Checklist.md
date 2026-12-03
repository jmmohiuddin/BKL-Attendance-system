<!-- SOURCE: BKL-DOC-036_Smoke-and-Sanity-Test-Checklist.docx | Drive ID: 1ICTB3BwDN6hX-DZvcCBsK-i_LDCDb0Pb | Link: https://drive.google.com/file/d/1ICTB3BwDN6hX-DZvcCBsK-i_LDCDb0Pb/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Smoke and Sanity Test Checklist**

BKL-DOC-036

*Executable pass/fail checklists for build verification, deployment and daily center checks.*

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

| Document ID                        | BKL-DOC-036                                                                                                                               |
|------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Smoke and Sanity Test Checklist                                                                                                           |
| Version                            | 1.0                                                                                                                                       |
| Status                             | Issued for BKL review                                                                                                                     |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                               |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                  |
| Project                            | BKL Student Attendance System                                                                                                             |
| Date                               | 1 December 2026                                                                                                                           |
| Document owner (role)              | Nimikh QA Lead                                                                                                                            |
| Intended audience                  | Nimikh QA and deployment staff                                                                                                            |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                             |
| Approval status                    | Not yet approved by BKL                                                                                                                   |
| Research tracks (required mapping) | Track 7, Track 9, Track 10, Track 15, Track 16, Track 20, Track 21, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-020, BKL-DOC-021, BKL-DOC-024, BKL-DOC-027, BKL-DOC-037, BKL-DOC-048, BKL-DOC-034                                                 |
| File names                         | BKL-DOC-036_Smoke-and-Sanity-Test-Checklist.docx and BKL-DOC-036_Smoke-and-Sanity-Test-Checklist.pdf                                      |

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

**2. How to use these checklists**

**3. Build verification test (every build, automated in CI)**

**4. Deployment smoke test (staging and production, after every deployment)**

**5. Daily station opening check (center, before the first class)**

**6. Sanity check after a hotfix**

**7. Close-of-day check (center)**

**8. Recording results**

**9. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Executable pass/fail checklists for build verification, deployment and daily center checks. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** Short, executable pass/fail checklists: a build verification test for every build, a deployment smoke test after every staging or production deployment, a daily station opening check for centers, a sanity check after a hotfix, and a close-of-day check. Each row names the requirement and test case it protects. Production checks use only the reserved test card and test accounts, so they never create real attendance.

**Audience.** Nimikh QA and deployment staff. **Owner role.** Nimikh QA Lead.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. How to use these checklists

- Tick Pass or Fail for every row and initial it; any Fail on a row marked Critical stops the deployment or the station and is logged as a defect (DOC-047) or incident (DOC-054).

- Expected results come from approved rules. Where a rule is still a BKL decision (windows, day close), the check uses the provisional values and says so *\[Source: Track 21, page 6-8, Section Rule\]*.

- Smoke means 'is it alive and safe to test further'; sanity means 'does the change work and did it break the core'. Neither replaces the regression suites in DOC-037.

# 3. Build verification test (every build, automated in CI)

| **ID** | **Check**            | **Steps**                                                                                   | **Expected result**                                 | **Result**            | **Evidence / initials** | **Ref**                                                          |
|--------|----------------------|---------------------------------------------------------------------------------------------|-----------------------------------------------------|-----------------------|-------------------------|------------------------------------------------------------------|
| BVT-01 | Build and unit tests | CI builds server and station; runs unit tests                                               | Build artifact created; all unit tests pass         | \[ \] Pass \[ \] Fail |                         | NFR-097                                                          |
| BVT-02 | Core rule suite      | Run arrival, departure, duplicate, unknown, correction, audit, restart and permission tests | All pass                                            | \[ \] Pass \[ \] Fail |                         | TEST-003; *\[Source: Track 21, page 38-40, Section Regression\]* |
| BVT-03 | Migrations           | Apply migrations to an empty and a previous-release database; roll back the last            | Both succeed; previous artifact still runs          | \[ \] Pass \[ \] Fail |                         | OPS-003                                                          |
| BVT-04 | API contract         | Validate running API against openapi.yaml                                                   | No differences; no IMS or external endpoints listed | \[ \] Pass \[ \] Fail |                         | TC-API-001                                                       |
| BVT-05 | Security scans       | Dependency and secret scans                                                                 | No new Critical or High findings                    | \[ \] Pass \[ \] Fail |                         | TC-SEC-013                                                       |
| BVT-06 | Accessibility scan   | axe-core over staff screens                                                                 | Zero A/AA violations                                | \[ \] Pass \[ \] Fail |                         | TC-ACC-001                                                       |
| BVT-07 | Strings              | Check the string catalogue                                                                  | Every key has Bangla and English                    | \[ \] Pass \[ \] Fail |                         | TC-LOC-001                                                       |

*Automated; a failure blocks the merge \[Source: Track 20, page 28-30, Section MNT\]*

# 4. Deployment smoke test (staging and production, after every deployment)

| **ID** | **Check**                           | **Steps**                                                 | **Expected result**                                                                     | **Result**            | **Evidence / initials** | **Ref**    |
|--------|-------------------------------------|-----------------------------------------------------------|-----------------------------------------------------------------------------------------|-----------------------|-------------------------|------------|
| SMK-01 | Service up                          | Open the health endpoint and the sign-in page             | Healthy; version shown matches the release                                              | \[ \] Pass \[ \] Fail |                         | OPS-007    |
| SMK-02 | Sign-in per role                    | Sign in as Center Lead and HQ Administrator test accounts | Each lands on its home screen; MFA prompted where required                              | \[ \] Pass \[ \] Fail |                         | TC-STF-007 |
| SMK-03 | Station connects                    | Open a test station; check heartbeat in the device list   | Heartbeat seen within 60 s; version current                                             | \[ \] Pass \[ \] Fail |                         | FR-079     |
| SMK-04 | Test card                           | Scan the reserved test card at the test station           | Station shows the test outcome; staff screen records 'test scan'; no attendance created | \[ \] Pass \[ \] Fail |                         | FR-010     |
| SMK-05 | Arrival (staging only)              | Scan TEST-QR-1001                                         | 'You're in' family; one Open session; staff screen updates within 5 s                   | \[ \] Pass \[ \] Fail |                         | TC-ARR-001 |
| SMK-06 | Departure (staging only)            | Scan again after the arrival guard                        | 'Goodbye' family; session Closed; duration on staff screen only                         | \[ \] Pass \[ \] Fail |                         | TC-DEP-001 |
| SMK-07 | Duplicate absorbed                  | Scan twice within 2 s                                     | One event; 'Already done' at most once                                                  | \[ \] Pass \[ \] Fail |                         | TC-DUP-001 |
| SMK-08 | Unknown code                        | Scan an unknown test code                                 | 'Ask your teacher'; no attendance; logged                                               | \[ \] Pass \[ \] Fail |                         | TC-UNK-001 |
| SMK-09 | Live freshness                      | Watch the Today screen header                             | Shows Live; turns Delayed or Stale when the stream is blocked                           | \[ \] Pass \[ \] Fail |                         | TC-STF-002 |
| SMK-10 | Correction and audit (staging only) | Add a missing departure with reason                       | New correction record; original visible; audit row present                              | \[ \] Pass \[ \] Fail |                         | TC-COR-001 |
| SMK-11 | Backups                             | Check backup heartbeat and last WAL archive age           | Last backup within schedule; archive lag under 5 min                                    | \[ \] Pass \[ \] Fail |                         | OPS-010    |
| SMK-12 | Certificates and DNS                | Check certificate expiry                                  | More than 14 days left                                                                  | \[ \] Pass \[ \] Fail |                         | OPS-014    |

*Production runs SMK-01 to SMK-04, SMK-08 (test code), SMK-09, SMK-11 and SMK-12 only \[Source: Track 22, page 6, Section Pre-production tests\] \[Source: Track 22, page 7-8, Section Hosting operations\]*

# 5. Daily station opening check (center, before the first class)

Keyboard-mode scanners cannot report 'connected', so readiness is proved by a test scan at opening; the staff screen shows 'last scan received' and never a false 'connected' light (DEC-003) *\[Source: Track 15, page 16-18, Section Readiness ladder\]* *\[Source: Track 25, page 2-3, Section C6\]* *\[Source: Track 16, page 14, Section Readiness states\]*.

| **ID** | **Check**       | **Steps**                                 | **Expected result**                                                                  | **Result**            | **Evidence / initials** | **Ref** |
|--------|-----------------|-------------------------------------------|--------------------------------------------------------------------------------------|-----------------------|-------------------------|---------|
| OPN-01 | Station started | Switch on PC; wait                        | Kiosk starts by itself into the station screen; shows Starting then Ready            | \[ \] Pass \[ \] Fail |                         | FR-008  |
| OPN-02 | Test card       | Scan the center's test card               | Test outcome on station; staff screen shows 'Verified' with time                     | \[ \] Pass \[ \] Fail |                         | FR-081  |
| OPN-03 | Sound           | Listen to the test outcome                | Sound audible at the set volume                                                      | \[ \] Pass \[ \] Fail |                         | UX-006  |
| OPN-04 | No backlog      | Read the status strip on the staff screen | Unsent count 0; no offline banner (or offline banner explained)                      | \[ \] Pass \[ \] Fail |                         | FR-100  |
| OPN-05 | Time            | Compare the station clock with a phone    | Within 60 s (provisional tolerance)                                                  | \[ \] Pass \[ \] Fail |                         | FR-028  |
| OPN-06 | Placement       | Look at the station                       | Scanner on stand at the marked spot; screen faces away from the door; cables covered | \[ \] Pass \[ \] Fail |                         | HW-007  |
| OPN-07 | Fallback kit    | Check the drawer                          | Spare scanner (if held), printed paper sheets, station card present                  | \[ \] Pass \[ \] Fail |                         | OPS-016 |

*Track 22 daily opening self-test; Track 10 opening and closing checklists \[Source: Track 22, page 12-13, Section 9 Scanner monitoring\] \[Source: Track 10, page 58, Section Recovery\]*

# 6. Sanity check after a hotfix

| **ID** | **Check**             | **Steps**                                                     | **Expected result**     | **Result**            | **Evidence / initials** | **Ref**  |
|--------|-----------------------|---------------------------------------------------------------|-------------------------|-----------------------|-------------------------|----------|
| SAN-01 | Fixed defect          | Re-run the defect's reproduction steps                        | Defect no longer occurs | \[ \] Pass \[ \] Fail |                         | DOC-047  |
| SAN-02 | Fix test              | Run the new regression test added with the fix                | Passes                  | \[ \] Pass \[ \] Fail |                         | TEST-003 |
| SAN-03 | Core rules            | Run BVT-02                                                    | All pass                | \[ \] Pass \[ \] Fail |                         | TEST-003 |
| SAN-04 | Neighbouring function | Run the regression suite mapped to the changed area (DOC-037) | All pass                | \[ \] Pass \[ \] Fail |                         | DOC-037  |
| SAN-05 | Smoke                 | Run SMK-01 to SMK-04                                          | All pass                | \[ \] Pass \[ \] Fail |                         | DOC-036  |

*Hotfixes need two-person approval \[Source: Track 22, page 6-7, Section Release rules\]*

# 7. Close-of-day check (center)

| **ID** | **Check**                 | **Steps**                               | **Expected result**                                                                             | **Result**            | **Evidence / initials** | **Ref** |
|--------|---------------------------|-----------------------------------------|-------------------------------------------------------------------------------------------------|-----------------------|-------------------------|---------|
| CLS-01 | Everyone out or explained | Open 'Close the day'                    | Every child still marked present is checked out with reason or confirmed as still in the center | \[ \] Pass \[ \] Fail |                         | FR-055  |
| CLS-02 | Unknown codes reviewed    | Open Needs attention                    | Each unknown-code item linked to a student or dismissed with reason                             | \[ \] Pass \[ \] Fail |                         | FR-040  |
| CLS-03 | Paper sheets              | Check for any fallback sheet used today | Entered as back-entry with source 'paper fallback', or scheduled within one working day         | \[ \] Pass \[ \] Fail |                         | FR-105  |
| CLS-04 | Unsent scans              | Read the status strip                   | Unsent count 0 before the PC is switched off                                                    | \[ \] Pass \[ \] Fail |                         | FR-100  |
| CLS-05 | Screen locked             | Sign out of the staff screen            | Staff session closed; station left in station mode or shut down                                 | \[ \] Pass \[ \] Fail |                         | SEC-007 |

*Open sessions become Incomplete at local midnight; no departure is invented (DEC-020) \[Source: Track 9, page 45-61, Section BR-ATT-015\] \[Source: Track 14, page 28-29, Section Close the day\]*

# 8. Recording results

Completed checklists are kept with the release record (BVT and smoke) or in the center's station log (opening and closing). Repeated opening-check failures at a center are a support ticket; a failed Critical smoke row in production triggers rollback per DOC-022 *\[Source: Track 22, page 6-7, Section Rollback in four steps\]*. Track 7 lists opening-check-type controls among items missing from the brief, which is why they are written down here *\[Source: Track 7, page 15-18, Section Missing items\]*.

# 9. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                 | **Priority** | **Owner** | **Due**                                |
|--------|--------------------------------------------------------------------------------------------------------------|--------------|-----------|----------------------------------------|
| OQ-006 | What are the debounce, arrival guard, departure guard, minimum stay, maximum stay and day-close time?        | High         | BKL       | Before build freeze; final after pilot |
| OQ-007 | Is a live 'scanner connected' light mandatory, or is 'last scan received' plus a daily test card acceptable? | High         | BKL       | Phase 0                                |
| OQ-017 | What are each center's operating days, class hours and peak times?                                           | High         | BKL       | Phase 0                                |

**Related documents:** BKL-DOC-020 QA Strategy and Test Plan; BKL-DOC-021 Test Case Catalogue and Requirements Traceability Matrix; BKL-DOC-024 DevOps, Monitoring, Maintenance and Operations Runbook; BKL-DOC-027 User Training and Operating Manuals; BKL-DOC-037 Regression Testing Plan.

# References

| **Source** | **Title**                                                                                          | **Pages cited**    | **Sections cited**                                                                                    |
|------------|----------------------------------------------------------------------------------------------------|--------------------|-------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                 | 2 Phase one scope                                                                                     |
| Track 7    | Requirement Gap and Assumption Analysis (Claude, 1 Dec 2026, 52 pp)                                | 15-18              | Missing items                                                                                         |
| Track 9    | Attendance Workflow and Business Rules Research (Claude, 1 Dec 2026, 81 pp)                        | 45-61              | BR-ATT-015                                                                                            |
| Track 10   | Exception, Edge-Case and Failure-Mode Research (Claude, 1 Dec 2026, 60 pp)                         | 58                 | Recovery                                                                                              |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 28-29              | Close the day                                                                                         |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 16-18              | Readiness ladder                                                                                      |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 14                 | Readiness states                                                                                      |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 28-30         | Executive summary; MNT                                                                                |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 6-8, 38-40         | Rule; Regression                                                                                      |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 6, 6-7, 7-8, 12-13 | Pre-production tests; Hosting operations; 9 Scanner monitoring; Release rules; Rollback in four steps |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4, 2-3             | 6 Rules for the documents; C6; 5 Open items                                                           |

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
| Debounce                            | Capture-side suppression of the same code at the same station within about 2 seconds (provisional).                                                                | Track 9 BR-ATT-016; Track 25 s.3   |
| Arrival guard / Departure guard     | Minimum time after an arrival before a scan can count as departure (provisional 5 min) and time after a departure in which a scan is a repeat (provisional 2 min). | Track 9 BR-ATT-007, BR-ATT-010     |
| Day close                           | Point (provisional: local midnight) when open sessions become Incomplete and enter the review queue.                                                               | Track 9 BR-ATT-015                 |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                                                        | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).                                                 | Track 22 p.34 (NIST)               |
| HQ                                  | BKL head office.                                                                                                                                                   | Track 19 p.19                      |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                                                      | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                                                   | Track 16 p.17                      |
