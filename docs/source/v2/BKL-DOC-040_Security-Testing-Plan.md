<!-- SOURCE: BKL-DOC-040_Security-Testing-Plan.docx | Drive ID: 1u_fces8BquDDB4Gd90BYsC3ys9BVPp8j | Link: https://drive.google.com/file/d/1u_fces8BquDDB4Gd90BYsC3ys9BVPp8j/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Security Testing Plan**

BKL-DOC-040

*Plans authentication, authorization, center isolation, API, audit, backup and child-data security testing.*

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

| Document ID                        | BKL-DOC-040                                                                                                                                                            |
|------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Security Testing Plan                                                                                                                                                  |
| Version                            | 1.0                                                                                                                                                                    |
| Status                             | Issued for BKL review                                                                                                                                                  |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                                            |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                                               |
| Project                            | BKL Student Attendance System                                                                                                                                          |
| Date                               | 1 December 2026                                                                                                                                                        |
| Document owner (role)              | Nimikh Security Tester                                                                                                                                                 |
| Intended audience                  | Nimikh security and QA, BKL IT                                                                                                                                         |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                                          |
| Approval status                    | Not yet approved by BKL                                                                                                                                                |
| Research tracks (required mapping) | Track 3, Track 6, Track 8, Track 15, Track 16, Track 17, Track 18, Track 19, Track 20, Track 21, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-017, BKL-DOC-013, BKL-DOC-020, BKL-DOC-021, BKL-DOC-034, BKL-DOC-050, BKL-DOC-054, BKL-DOC-045                                                                 |
| File names                         | BKL-DOC-040_Security-Testing-Plan.docx and BKL-DOC-040_Security-Testing-Plan.pdf                                                                                       |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**     | **Status**                          |
|-----------------------|------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Security Tester | Prepared - internal review complete |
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

**2. Why security testing is a launch requirement**

**3. Standards and levels**

**4. Threat-driven test areas**

**5. Acceptance criteria**

**6. Schedule**

**7. Finding severity and remediation**

**8. Data handling during testing**

**9. Reporting**

**10. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Plans authentication, authorization, center isolation, API, audit, backup and child-data security testing. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** How the security and privacy controls in DOC-017 are verified: scope, standards, the threat-driven test areas (authentication, authorization, center isolation, station credential, sessions, input validation, exports, corrections, audit integrity, API, offline data, secrets, transport, backups, kiosk, logs, child-data privacy, incident readiness and the independent penetration test), acceptance criteria, schedule, severity handling and reporting. All testing uses synthetic data.

**Audience.** Nimikh security and QA, BKL IT. **Owner role.** Nimikh Security Tester.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Why security testing is a launch requirement

The system holds a live record of where identifiable children are; under PDPA 2026 (Act No. 63 of 2026) a child is under 18 and guardian consent is required, so security and privacy are launch requirements, not later hardening *\[Source: Track 19, page 1-2, Section Executive summary\]* *\[Source: Track 25, page 1-2, Section 2 Legal timeline\]*. The 'currently present' list is the most sensitive view (physical safety) *\[Source: Track 19, page 1-2, Section Executive summary\]*. Track 3 adds that the shared station screen is itself a privacy surface *\[Source: Track 3, page 2, Section Executive summary\]*. Legal section numbers are to verify; this plan tests controls, not legal conclusions.

# 3. Standards and levels

| **Reference**                  | **Use**                                                                                                      | **Source**                                                                                                     |
|--------------------------------|--------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------|
| OWASP ASVS 5.0.0 (May 2025)    | Level 1 for everything; Level 2 for authentication, session management, access control and logging (NFR-053) | *\[Source: Track 21, page 23-26, Section Security tests\]* *\[Source: Track 20, page 35-45, Section SEC-009\]* |
| OWASP WSTG 4.2                 | Test procedures                                                                                              | *\[Source: Track 21, page 23-26, Section Security tests\]*                                                     |
| OWASP Top 10:2025              | A01 Broken Access Control and A10 Mishandling of Exceptional Conditions emphasised                           | *\[Source: Track 21, page 23-26, Section Security tests\]*                                                     |
| OWASP API Security Top 10 2023 | API tests                                                                                                    | *\[Source: Track 18, page 25-27, Section OWASP mapping\]*                                                      |
| NIST SP 800-63B-4              | Authentication rules                                                                                         | *\[Source: Track 19, page 16-19, Section Authentication\]*                                                     |

# 4. Threat-driven test areas

| **Area**                        | **What is tested**                                                                                                                                                                                              | **Test cases**                                 | **Source**                                                                                                               |
|---------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------|
| 1 Authentication                | Password length and breached-password check (NIST SP 800-63B-4), throttling and lockout, MFA for HQ Administrator, Technical Administrator, exports and older corrections, no security questions, paste allowed | TC-SEC-008, TC-STF-007, TC-SEC-021             | *\[Source: Track 19, page 16-19, Section Authentication\]*                                                               |
| 2 Authorization matrix          | Every role x every endpoint x own center / other center; zero unexpected allows; UI and API both                                                                                                                | TC-SEC-001                                     | *\[Source: Track 19, page 44-46, Section Authorization matrix\]*                                                         |
| 3 Center isolation              | Change center, student, session and export IDs in requests; server derives allowed centers from assignments, never from the request; row-level security as defence in depth                                     | TC-SEC-002, TC-SEC-025                         | *\[Source: Track 19, page 13-16, Section T-01\]* *\[Source: Track 18, page 25-27, Section OWASP mapping\]*               |
| 4 Station credential            | Device credential can submit scans and status only (plus the minimal offline roster); cannot read lists, history or student details; revocation effective on next request                                       | TC-SEC-003                                     | *\[Source: Track 19, page 16-19, Section Device auth\]* *\[Source: Track 18, page 16-17, Section Auth\]*                 |
| 5 Sessions                      | Idle 15 min, absolute 12 h; deactivated users' sessions end within 1 minute; cookies Secure, HttpOnly, SameSite                                                                                                 | TC-SEC-006, TC-SEC-007, TC-SEC-011             | *\[Source: Track 20, page 35-45, Section SEC-003\]* *\[Source: Track 19, page 53-55, Section Decision O\]*               |
| 6 Scan input                    | Scanner treated as an untrusted keyboard: fuzz with over-long, control-character, injection and partial frames; strict allow-list and length; unknown codes write no attendance                                 | TC-SEC-004, TC-HW-014, TC-SEC-009              | *\[Source: Track 15, page 24-25, Section Security\]* *\[Source: Track 21, page 23-26, Section Security tests\]*          |
| 7 Web application               | XSS (including via scan values echoed to staff screens), CSRF, output encoding, Content Security Policy                                                                                                         | TC-SEC-009                                     | *\[Source: Track 19, page 39-42, Section MVP controls\]*                                                                 |
| 8 Exports                       | Export is a separate permission, scoped to own center and date range, logged, watermarked; spreadsheet formula injection (=, +, -, @) neutralised                                                               | TC-SEC-010, TC-API-004                         | *\[Source: Track 19, page 13-16, Section T-01\]* *\[Source: Track 12, page 20, Section Safe-export rules\]*              |
| 9 Corrections                   | Correction without permission refused; reason required; no self-approval where two-person approval applies; correction fails if the audit write fails                                                           | TC-SEC-005, TC-INT-005                         | *\[Source: Track 21, page 18-20, Section INT-05\]* *\[Source: Track 19, page 53-55, Section Decision E\]*                |
| 10 Audit and ledger integrity   | Application role cannot UPDATE or DELETE events, corrections or audit rows; hash chain verifies; daily off-system digest; gap alerts; tamper test before launch and quarterly                                   | TC-AUD-001 to TC-AUD-003                       | *\[Source: Track 17, page 25, Section Ledger protection\]* *\[Source: Track 19, page 44-46, Section Audit tamper test\]* |
| 11 API                          | OWASP API Top 10 2023: object-level authorization, rate limits, inventory (no speculative endpoints), schema validation, dormant integration scopes cannot be issued                                            | TC-API-001, TC-API-004, TC-SEC-015, TC-SEC-023 | *\[Source: Track 18, page 25-27, Section OWASP mapping\]*                                                                |
| 12 Offline station data         | Local queue holds codes and times, not names; cached roster holds only code mapping, internal ID, short display name and status; kiosk OS account and disk encryption                                           | TC-OFF-002, TC-SEC-028                         | *\[Source: Track 16, page 19-21, Section Security\]* *\[Source: Track 20, page 17-19, Section Option B requirements\]*   |
| 13 Secrets and dependencies     | No secrets in code; dependency and secret scanning; SAST in CI; DAST before release                                                                                                                             | TC-SEC-013                                     | *\[Source: Track 19, page 44-46, Section Security testing\]*                                                             |
| 14 Transport and hosts          | TLS 1.2 or higher with HSTS; hardened hosts; database on a private network; patching SLA                                                                                                                        | TC-SEC-012, TC-SEC-024                         | *\[Source: Track 20, page 35-45, Section SEC-001,SEC-007\]*                                                              |
| 15 Backups                      | Backups encrypted, stored under separate credentials and account, immutable copy; restore into an isolated network first, verify the audit chain, rotate credentials                                            | TC-SEC-018, TC-BK-011                          | *\[Source: Track 19, page 31-32, Section Backup\]*                                                                       |
| 16 Kiosk and workstation        | Kiosk escape (shortcuts, browser bar, desktop, USB); separate OS accounts for kiosk and staff; staff UI not reachable from the station; supported OS, auto updates, endpoint protection, no admin rights        | TC-SEC-016, TC-CHD-010, TC-SEC-027             | *\[Source: Track 3, page 18-19, Section Kiosk lock\]* *\[Source: Track 19, page 44-46, Section Kiosk escape test\]*      |
| 17 Logs and errors              | No names or full codes in technical logs or error pages; codes masked; stack traces never returned                                                                                                              | TC-SEC-014                                     | *\[Source: Track 15, page 24-25, Section Security\]* *\[Source: Track 20, page 35-45, Section OBS-001 to OBS-010\]*      |
| 18 Child-data privacy           | Station shows only the approved short display name; no lists, IDs, times or history; restricted fields never collected; consent flag blocks scanning (if BKL adopts it)                                         | TC-CHD-002, TC-SEC-032, TC-SEC-039             | *\[Source: Track 3, page 36, Section Acceptance checks\]* *\[Source: Track 8, page 7-8, Section Restricted\]*            |
| 19 Incident readiness           | Tabletop exercise before launch and yearly                                                                                                                                                                      | TC-SEC-019                                     | *\[Source: Track 19, page 44-46, Section Security testing\]*                                                             |
| 20 Independent penetration test | Before national rollout; zero open High or Critical at rollout                                                                                                                                                  | TC-SEC-020                                     | *\[Source: Track 20, page 35-45, Section SEC-010\]*                                                                      |

Track 6 reaches the same baseline from the infrastructure side: center-scoped access, MFA for central accounts, immutable audit of corrections and minimal data on any public screen *\[Source: Track 6, page 23-24, Section Decisions\]*. The threat register (T-01 to T-23) ranks cross-center ID tampering (T-01), an open staff session or kiosk escape (T-02), shared passwords (T-04), shared exports (T-03) and edits to records (T-05) as the highest threats *\[Source: Track 19, page 13-16, Section Threat register T-01 to T-23\]*.

# 5. Acceptance criteria

| **\#** | **Given**                           | **When**                                                           | **Then**                                                                                                              | **Source**                                                                                                                 |
|--------|-------------------------------------|--------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------|
| AC-S1  | A Center Lead at C-01               | requests any C-02 student, session or export by ID                 | the API returns 403 or 404 and nothing from C-02                                                                      | *\[Source: Track 19, page 44-46, Section Acceptance criteria\]*                                                            |
| AC-S2  | A station's device credential       | calls any endpoint other than scan submission, heartbeat or roster | the call is refused                                                                                                   | *\[Source: Track 19, page 44-46, Section Acceptance criteria\]*                                                            |
| AC-S3  | An unknown or revoked code          | is scanned                                                         | no attendance is created; the station shows 'Ask your teacher'; a rejected-scan record holds a masked or hashed value | *\[Source: Track 19, page 21-22, Section Worksheet identifier\]*                                                           |
| AC-S4  | A correction                        | is saved                                                           | a new record holds actor, time, reason, before and after; the original is unchanged                                   | *\[Source: Track 19, page 44-46, Section Acceptance criteria\]*                                                            |
| AC-S5  | A staff session idle for 15 minutes | the user returns                                                   | the session is locked and re-authentication is required                                                               | *\[Source: Track 19, page 44-46, Section Acceptance criteria\]*                                                            |
| AC-S6  | The application database role       | attempts UPDATE or DELETE on attendance or audit tables            | the database refuses                                                                                                  | *\[Source: Track 19, page 44-46, Section Acceptance criteria\]* *\[Source: Track 17, page 25, Section Ledger protection\]* |
| AC-S7  | A restore drill                     | completes                                                          | it finishes within RTO and the audit hash chain verifies                                                              | *\[Source: Track 19, page 44-46, Section Restore drills\]*                                                                 |
| AC-S8  | A deactivated user                  | has an open session                                                | the session ends within 1 minute                                                                                      | *\[Source: Track 19, page 53-55, Section Decision O\]*                                                                     |
| AC-S9  | An export                           | is downloaded                                                      | an export-log row records who, when, report, filters and row count                                                    | *\[Source: Track 12, page 20, Section Safe-export rules\]*                                                                 |

# 6. Schedule

| **When**                 | **Activity**                                                                                                                          |
|--------------------------|---------------------------------------------------------------------------------------------------------------------------------------|
| Every build              | Authorization matrix; dependency and secret scanning; SAST                                                                            |
| Each release candidate   | DAST (OWASP ZAP); session and input tests; export tests                                                                               |
| Before G4                | Full area list 1-18; ASVS level verification; audit tamper test; kiosk escape test; backup security                                   |
| Before launch and yearly | Incident tabletop (DOC-054)                                                                                                           |
| Monthly / quarterly      | Restore test monthly and full drill quarterly with chain verification (DOC-045); audit tamper test quarterly; access review quarterly |
| Before national rollout  | Independent penetration test (Quote required)                                                                                         |

*\[Source: Track 19, page 44-46, Section Security testing\]*

# 7. Finding severity and remediation

Findings are rated Critical, High, Medium or Low. Remediation targets (provisional, NFR-052): Critical within 7 days, High within 30 days; G4 cannot pass with an open Critical or High finding, and national rollout needs zero open High or Critical findings from the independent test (NFR-054) *\[Source: Track 20, page 35-45, Section SEC-008\]* *\[Source: Track 21, page 40-42, Section Release gates\]*. Security defects also carry an S1-S4 severity in the tracker (DOC-047); any finding that exposes children's data or weakens the audit trail is S1 and cannot be waived *\[Source: Track 21, page 38-40, Section Defects\]*.

# 8. Data handling during testing

Only synthetic data is used (data set D-4) *\[Source: Track 21, page 23-26, Section Test data synthetic only\]*; production data never enters test environments *\[Source: Track 19, page 31-32, Section No production data in test\]*. The penetration tester signs a confidentiality agreement and tests staging, or production only by written BKL approval with a rollback plan.

# 9. Reporting

Each run produces a findings list (ID, area, severity, evidence, reproduction, fix owner, due date, retest result) and a G4 summary for the BKL IT representative. Child-data privacy checks are summarised for the DPIA (DOC-050).

# 10. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                                                | **Priority** | **Owner** | **Due**                           |
|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|-----------------------------------|
| OQ-010 | Who is the data fiduciary (BKL, franchisee or both), what guardian consent is needed, how is child attendance data classified, and may it be hosted abroad? | Critical     | BKL       | Before production data (Gate RG1) |
| OQ-012 | What staff roles exist at centers and HQ (assistants, center managers, HQ viewers/admins), and may center leads manage their own staff?                     | High         | BKL       | Before design sign-off            |
| OQ-030 | Is attendance recording 'monitoring' or 'profiling' of children under the law, and is the present list 'precise location' data?                             | High         | BKL       | Before production                 |
| OQ-049 | Who are BKL's incident contacts and deputies, and who files CERT and Authority notices?                                                                     | Medium       | BKL       | Before production                 |

**Related documents:** BKL-DOC-017 Security, Privacy and Child Protection Specification; BKL-DOC-013 Database Design and Entity Relationship Document; BKL-DOC-021 Test Case Catalogue and Requirements Traceability Matrix; BKL-DOC-050 Privacy Impact Assessment and Child Data Protection Impact Assessment; BKL-DOC-054 Incident Response and Security Incident Playbook.

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                      | **Sections cited**                                                                                                                                                                                                                  |
|------------|----------------------------------------------------------------------------------------------------|------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                   | 2 Phase one scope                                                                                                                                                                                                                   |
| Track 3    | Child-Centric UX, Accessibility and Safeguarding Research (Claude, 1 Dec 2026, 43 pp)              | 2, 36, 18-19                                         | Executive summary; Kiosk lock; Acceptance checks                                                                                                                                                                                    |
| Track 6    | Bangladesh Infrastructure, Hosting, Database and Compliance Research (Gemini, 31 Mar 2026, 24 pp)  | 23-24                                                | Decisions                                                                                                                                                                                                                           |
| Track 8    | Student Information and Enrollment Lifecycle Research (Claude, 1 Dec 2026, 51 pp)                  | 7-8                                                  | Restricted                                                                                                                                                                                                                          |
| Track 12   | Reporting, Dashboard and Operational Analytics Research (Claude, 1 Dec 2026, 46 pp)                | 20                                                   | Safe-export rules                                                                                                                                                                                                                   |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 24-25                                                | Security                                                                                                                                                                                                                            |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 19-21                                                | Security                                                                                                                                                                                                                            |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 25                                                   | Ledger protection                                                                                                                                                                                                                   |
| Track 18   | API and Future IMS Integration Research (Claude, 1 Dec 2026, 45 pp)                                | 16-17, 25-27                                         | OWASP mapping; Auth                                                                                                                                                                                                                 |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 1-2, 13-16, 16-19, 21-22, 31-32, 39-42, 44-46, 53-55 | Executive summary; Authentication; Authorization matrix; T-01; Device auth; Decision O; MVP controls; Decision E; Audit tamper test; Security testing; Backup; Kiosk escape test; Threat register T-01 to T-23; Acceptance criteria |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 17-19, 35-45                                    | Executive summary; SEC-009; SEC-003; Option B requirements; SEC-001,SEC-007; OBS-001 to OBS-010; SEC-010; SEC-008                                                                                                                   |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 18-20, 23-26, 38-40, 40-42                           | Security tests; INT-05; Release gates; Defects; Test data synthetic only                                                                                                                                                            |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4, 1-2                                               | 6 Rules for the documents; 2 Legal timeline; 5 Open items                                                                                                                                                                           |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                                   | **Source**                         |
|-------------------------------------|----------------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                              | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                               | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                           | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                            | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                                | Brief Part 7; Track 25 s.6         |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                         | Brief Part 7                       |
| Unknown Code                        | Identifier that cannot be matched to an eligible student record.                                                                 | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                            | Brief Part 7; Track 7 CF-01        |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001).        | Track 25 B1; Track 15 p.3-4        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                               | Track 9 p.24-26                    |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                      | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).               | Track 22 p.34 (NIST)               |
| PDPA 2026                           | Personal Data Protection Act 2026 (Act No. 63 of 2026), Bangladesh. Section numbers are 'to verify' and require counsel review.  | Track 25 s.2 and s.6               |
| Data fiduciary / processor          | Under PDPA 2026, the controller of personal data (likely BKL and/or franchisee) and the party processing on its behalf (Nimikh). | Track 19 p.32-37; Track 17 p.34-36 |
| HQ                                  | BKL head office.                                                                                                                 | Track 19 p.19                      |
| Franchisee / owner-instructor       | Owner who runs a franchised center day to day and usually acts as instructor.                                                    | Track 23 p.3; Track 8 p.2          |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                    | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                 | Track 16 p.17                      |
| ASVS                                | OWASP Application Security Verification Standard (version 5.0).                                                                  | Track 19 p.37-39; Track 20 p.35-45 |
