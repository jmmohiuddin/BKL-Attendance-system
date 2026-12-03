<!-- SOURCE: BKL-DOC-048_Release-and-Go-Live-Readiness-Checklist.docx | Drive ID: 1psBB3932YYPQy5AZ4XTIIUWoAPnUnnYd | Link: https://drive.google.com/file/d/1psBB3932YYPQy5AZ4XTIIUWoAPnUnnYd/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Release and Go-Live Readiness Checklist**

BKL-DOC-048

*Checklists for release gates, pilot go-live and production go-live.*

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

| Document ID                        | BKL-DOC-048                                                                                                                                |
|------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Release and Go-Live Readiness Checklist                                                                                                    |
| Version                            | 1.0                                                                                                                                        |
| Status                             | Issued for BKL review                                                                                                                      |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                   |
| Project                            | BKL Student Attendance System                                                                                                              |
| Date                               | 1 December 2026                                                                                                                            |
| Document owner (role)              | Nimikh Release Manager                                                                                                                     |
| Intended audience                  | Nimikh and BKL approvers                                                                                                                   |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                              |
| Approval status                    | Not yet approved by BKL                                                                                                                    |
| Research tracks (required mapping) | Track 7, Track 11, Track 20, Track 21, Track 22, Track 23, Track 24, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-022, BKL-DOC-026, BKL-DOC-028, BKL-DOC-034, BKL-DOC-036, BKL-DOC-047, BKL-DOC-049, BKL-DOC-025                                     |
| File names                         | BKL-DOC-048_Release-and-Go-Live-Readiness-Checklist.docx and BKL-DOC-048_Release-and-Go-Live-Readiness-Checklist.pdf                       |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**     | **Status**                          |
|-----------------------|------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Release Manager | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin              | Pending sign-off                    |
| BKL approver          | Named by BKL           | Not yet approved by BKL             |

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

**2. Release types**

**3. Every release**

**4. Pilot go-live (quality gate G5 and rollout gate RG2)**

**5. Production go-live (G6 and RG3)**

**6. Each rollout wave (RG4)**

**7. Go/no-go record**

**8. Rollback**

**9. Hypercare**

**10. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Checklists for release gates, pilot go-live and production go-live. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** Checklists for every release, for pilot go-live, for production go-live and for each rollout wave, with go/no-go records, rollback criteria and the first-week hypercare routine. Each item says who confirms it and where the evidence lives.

**Audience.** Nimikh and BKL approvers. **Owner role.** Nimikh Release Manager.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Release types

| **Type**             | **Description**                                                                                                      | **Approval**                                     | **Source**                                                        |
|----------------------|----------------------------------------------------------------------------------------------------------------------|--------------------------------------------------|-------------------------------------------------------------------|
| Pilot release        | First release to pilot centers through the pilot release channel                                                     | G5 + BKL sponsor                                 | *\[Source: Track 22, page 4-5, Section 4 Environments\]*          |
| Production release   | Release for all centers after the pilot                                                                              | G6 + BKL operational acceptance                  | *\[Source: Track 21, page 40-42, Section G6\]*                    |
| Minor or patch       | Fixes and additive changes (SemVer)                                                                                  | Nimikh engineering lead; BKL if workflow changes | *\[Source: Track 22, page 6-7, Section Release rules\]*           |
| Hotfix               | Urgent fix                                                                                                           | Two-person approval                              | *\[Source: Track 22, page 6-7, Section Release rules\]*           |
| Station update       | Station app update via the pilot channel first, soak, automatic rollback on repeated crash, never in operating hours | Engineering lead                                 | *\[Source: Track 22, page 22-23, Section Station updates\]*       |
| Configuration change | Per-center settings; treated as a release                                                                            | Center Lead request; engineering lead            | *\[Source: Track 22, page 6-7, Section Config change = release\]* |

# 3. Every release

| **ID** | **Check**            | **Steps**                                | **Expected result**                                        | **Result**            | **Evidence / initials** | **Ref**  |
|--------|----------------------|------------------------------------------|------------------------------------------------------------|-----------------------|-------------------------|----------|
| REL-01 | Tests                | Check the test summary                   | Release suites passed (DOC-037); no open S1; S2 list known | \[ \] Pass \[ \] Fail |                         | DOC-049  |
| REL-02 | Quality report       | Publish the one-page report              | Tests by NFR ID, exceptions, measured objectives           | \[ \] Pass \[ \] Fail |                         | TEST-001 |
| REL-03 | Release notes        | Send to BKL                              | Received before deployment                                 | \[ \] Pass \[ \] Fail |                         | OPS-004  |
| REL-04 | Workflow change      | Check if center workflow changes         | BKL approval recorded if yes                               | \[ \] Pass \[ \] Fail |                         | OPS-004  |
| REL-05 | Migration rehearsed  | Run in staging from the previous release | Forward and rollback succeed                               | \[ \] Pass \[ \] Fail |                         | OPS-003  |
| REL-06 | Backup before deploy | Confirm a fresh backup and archive lag   | Backup within the last hour                                | \[ \] Pass \[ \] Fail |                         | OPS-008  |
| REL-07 | Window               | Check schedule                           | Outside center hours; 48 h notice given (provisional)      | \[ \] Pass \[ \] Fail |                         | NFR-022  |
| REL-08 | Rollback ready       | Previous artifact available              | Redeploy tested                                            | \[ \] Pass \[ \] Fail |                         | OPS-004  |
| REL-09 | Smoke after deploy   | Run DOC-036                              | Pass                                                       | \[ \] Pass \[ \] Fail |                         | DOC-036  |

*\[Source: Track 22, page 6-7, Section Release rules\] \[Source: Track 20, page 45-47, Section Verification\] \[Source: Track 17, page 39-41, Section Version upgrade\]*

# 4. Pilot go-live (quality gate G5 and rollout gate RG2)

| **ID** | **Check**            | **Steps**                         | **Expected result**                                                                          | **Result**            | **Evidence / initials** | **Ref**  |
|--------|----------------------|-----------------------------------|----------------------------------------------------------------------------------------------|-----------------------|-------------------------|----------|
| PGL-01 | Quality gates        | Check records                     | G1-G4 signed                                                                                 | \[ \] Pass \[ \] Fail |                         | DOC-049  |
| PGL-02 | Recovery and restore | Check DOC-044 and DOC-045 records | Recovery tests passed; restore drill passed with measured time                               | \[ \] Pass \[ \] Fail |                         | TEST-012 |
| PGL-03 | UAT                  | Check role approvals              | All signed (DOC-038)                                                                         | \[ \] Pass \[ \] Fail |                         | TEST-014 |
| PGL-04 | Staff trained        | Check competence sign-offs        | Every staff member on duty signed off                                                        | \[ \] Pass \[ \] Fail |                         | OPS-023  |
| PGL-05 | Fallback             | Check kit and drill               | Paper sheets, station card, spare scanner policy in place; drill done                        | \[ \] Pass \[ \] Fail |                         | OPS-016  |
| PGL-06 | Commissioning        | Check record                      | Signed by center owner and Nimikh installer                                                  | \[ \] Pass \[ \] Fail |                         | OPS-024  |
| PGL-07 | Roster and consent   | Check reconciliation              | Roster signed off; consent references checked                                                | \[ \] Pass \[ \] Fail |                         | DOC-046  |
| PGL-08 | Legal                | Check counsel note                | Consent approach, data class and hosting reviewed before real data                           | \[ \] Pass \[ \] Fail |                         | NFR-062  |
| PGL-09 | DPA                  | Check contract                    | Data processing agreement signed                                                             | \[ \] Pass \[ \] Fail |                         | DEP-014  |
| PGL-10 | Support              | Check contacts                    | Named contacts, phone/WhatsApp, on-site support booked for week one                          | \[ \] Pass \[ \] Fail |                         | OPS-018  |
| PGL-11 | Monitoring           | Check alert routing               | Alerts reach two named people; runbook per alert; certificate and backup heartbeats verified | \[ \] Pass \[ \] Fail |                         | OPS-006  |
| PGL-12 | Paper book           | Confirm policy                    | Paper record book remains official in parallel                                               | \[ \] Pass \[ \] Fail |                         | OPS-028  |

*\[Source: Track 21, page 40-42, Section G5\] \[Source: Track 23, page 32-36, Section Gates 1-4\] \[Source: Track 22, page 38-40, Section Decision M Operational acceptance\]*

# 5. Production go-live (G6 and RG3)

| **ID** | **Check**                   | **Steps**                   | **Expected result**                                                                                                    | **Result**            | **Evidence / initials** | **Ref**    |
|--------|-----------------------------|-----------------------------|------------------------------------------------------------------------------------------------------------------------|-----------------------|-------------------------|------------|
| PRD-01 | Pilot criteria              | Check the pilot exit report | Targets BKL set after baseline met over the final two weeks; zero confirmed scans lost; every correction fully audited | \[ \] Pass \[ \] Fail |                         | TC-PIL-003 |
| PRD-02 | Reconciliation              | Check month-end             | At least one full AB Report month reconciled with zero unexplained differences                                         | \[ \] Pass \[ \] Fail |                         | TC-PIL-002 |
| PRD-03 | Defects                     | Check tracker               | All S1 closed; S2 closed or waived                                                                                     | \[ \] Pass \[ \] Fail |                         | DOC-047    |
| PRD-04 | Restore on production       | Check drill record          | Restore drill on the production setup passed                                                                           | \[ \] Pass \[ \] Fail |                         | TC-BK-003  |
| PRD-05 | Rollout plan                | Check plan                  | Wave order and capacity approved                                                                                       | \[ \] Pass \[ \] Fail |                         | DOC-026    |
| PRD-06 | Support and backup schedule | Check contract              | Support tier chosen; backup and drill schedule approved                                                                | \[ \] Pass \[ \] Fail |                         | DOC-025    |
| PRD-07 | Staff sign-off              | Check pilot review          | Staff at both pilot centers signed the pilot review                                                                    | \[ \] Pass \[ \] Fail |                         | TC-PIL-003 |
| PRD-08 | Penetration test            | Check report                | Independent test done before national rollout; no open High/Critical                                                   | \[ \] Pass \[ \] Fail |                         | TC-SEC-020 |
| PRD-09 | Commercial                  | Check milestones            | Pilot acceptance and production acceptance recorded (payment milestones and warranty start)                            | \[ \] Pass \[ \] Fail |                         | DEC-028    |

*\[Source: Track 21, page 40-42, Section G6\] \[Source: Track 21, page 44-45, Section Exit\] \[Source: Track 20, page 45-47, Section Pilot exit\] \[Source: Track 24, page 28-30, Section 17 Packages\]*

Commercial context: the proposed payment schedule ties 20% to pilot acceptance and 15% to production acceptance, and the warranty runs 90 days from production acceptance (DEC-027, DEC-028); these are proposals *\[Source: Track 24, page 33, Section 19 Warranty\]*. Track 11 recommends the operationally complete MVP delivered through a pilot gate *\[Source: Track 11, page 1-2, Section Recommendation\]*, and Track 7's pilot Must list (privacy and authentication, live view, enrolment and codes, accounts with at least two roles and audit, states and closure, error handling with paper fallback and kiosk lock, consent) must be met before the pilot *\[Source: Track 7, page 28-30, Section MoSCoW\]*.

# 6. Each rollout wave (RG4)

| **ID** | **Check**        | **Steps**        | **Expected result**                                      | **Result**            | **Evidence / initials** | **Ref** |
|--------|------------------|------------------|----------------------------------------------------------|-----------------------|-------------------------|---------|
| WAV-01 | Site survey      | Check per center | PC, browser, USB, internet, power recorded               | \[ \] Pass \[ \] Fail |                         | OPS-025 |
| WAV-02 | Hardware         | Check delivery   | Approved scanner, stand, UPS (if bought), spares         | \[ \] Pass \[ \] Fail |                         | HW-013  |
| WAV-03 | Commissioning    | Check records    | Each center commissioned and signed                      | \[ \] Pass \[ \] Fail |                         | OPS-024 |
| WAV-04 | Roster           | Check import     | Imported, reconciled, signed off                         | \[ \] Pass \[ \] Fail |                         | DOC-046 |
| WAV-05 | Training         | Check sign-offs  | All staff on duty signed off                             | \[ \] Pass \[ \] Fail |                         | OPS-023 |
| WAV-06 | Support capacity | Check rota       | On-site capacity for the wave size measured in the pilot | \[ \] Pass \[ \] Fail |                         | OPS-018 |

*\[Source: Track 23, page 30-32, Section Recommendation\] \[Source: Track 23, page 32-36, Section Gates 1-4\]*

# 7. Go/no-go record

| **Release or wave**                  |                                               |
|--------------------------------------|-----------------------------------------------|
| **Date and time of meeting**         |                                               |
| **Attendees**                        |                                               |
| **Checklist results (open items)**   |                                               |
| **Risks accepted**                   |                                               |
| **Decision**                         | \[ \] Go \[ \] Go with conditions \[ \] No-go |
| **Conditions and owners**            |                                               |
| **Signatures (BKL sponsor; Nimikh)** |                                               |

# 8. Rollback

Software rollback follows four steps: redeploy the previous artifact; leave the schema in place and fix forward; restore data only for corruption; roll stations back through the release channel *\[Source: Track 22, page 6-7, Section Rollback in four steps\]*. Operational rollback: BKL may return a center to the paper record book as the official record if the system fails it *\[Source: Track 23, page 29-30, Section Transition\]*.

# 9. Hypercare

In the first week Nimikh is on site, then remote with daily checks; the first month-end is attended *\[Source: Track 23, page 4-6, Section Pilot design\]*. Daily: opening check results, unsent counts, Needs-attention queue, alerts. Weekly: issue log review with BKL.

# 10. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                | **Priority** | **Owner** | **Due**           |
|--------|---------------------------------------------------------------------------------------------|--------------|-----------|-------------------|
| OQ-043 | Who signs each quality gate and rollout gate, and who are the UAT testers?                  | High         | BKL       | Before G1         |
| OQ-044 | What pilot pass thresholds will BKL set after the first-week baseline?                      | High         | Joint     | Pilot week 1      |
| OQ-045 | When does the paper record book stop being official, and when may a center return to paper? | Medium       | BKL       | Before pilot      |
| OQ-054 | When may maintenance be done (acceptable windows)?                                          | Low          | BKL       | Before production |

**Related documents:** BKL-DOC-022 Deployment and Infrastructure Plan; BKL-DOC-026 Pilot, Rollout and Change-Management Plan; BKL-DOC-028 Project Implementation Plan; BKL-DOC-047 Defect Management and Severity Policy; BKL-DOC-049 Test Execution, Test Summary and QA Sign-Off Templates.

# References

| **Source** | **Title**                                                                                          | **Pages cited**          | **Sections cited**                                                                                                                 |
|------------|----------------------------------------------------------------------------------------------------|--------------------------|------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                       | 2 Phase one scope                                                                                                                  |
| Track 7    | Requirement Gap and Assumption Analysis (Claude, 1 Dec 2026, 52 pp)                                | 28-30                    | MoSCoW                                                                                                                             |
| Track 11   | Product Scope, Feature Discovery and Prioritization (Claude, 1 Dec 2026, 59 pp)                    | 1-2                      | Recommendation                                                                                                                     |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 39-41                    | Version upgrade                                                                                                                    |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 45-47               | Executive summary; Verification; Pilot exit                                                                                        |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 40-42, 44-45             | G6; G5; Exit                                                                                                                       |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 4-5, 6-7, 22-23, 38-40   | 4 Environments; Release rules; Station updates; Config change = release; Decision M Operational acceptance; Rollback in four steps |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 4-6, 29-30, 30-32, 32-36 | Gates 1-4; Recommendation; Transition; Pilot design                                                                                |
| Track 24   | Commercial Feasibility, Cost and Proposal Strategy (Claude, 1 Dec 2026 (prices checked), 48 pp)    | 33, 28-30                | 17 Packages; 19 Warranty                                                                                                           |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4                        | 6 Rules for the documents; 5 Open items                                                                                            |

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
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                           | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.              | Brief Part 7; Track 7 CF-01        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                 | Track 9 p.24-26                    |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                        | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns). | Track 22 p.34 (NIST)               |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.      | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                   | Track 16 p.17                      |
