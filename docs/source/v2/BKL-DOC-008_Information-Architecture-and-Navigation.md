<!-- SOURCE: BKL-DOC-008_Information-Architecture-and-Navigation.docx | Drive ID: 1FQAfM-wVJgQLq1DCOSAXhC7fxBHyNME6 | Link: https://drive.google.com/file/d/1FQAfM-wVJgQLq1DCOSAXhC7fxBHyNME6/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Information Architecture and Navigation**

BKL-DOC-008

*Defines roles, information hierarchy, modules, navigation, sitemap and information exposure controls.*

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

| Document ID                        | BKL-DOC-008                                                                                                           |
|------------------------------------|-----------------------------------------------------------------------------------------------------------------------|
| Title                              | Information Architecture and Navigation                                                                               |
| Version                            | 1.0                                                                                                                   |
| Status                             | Issued for BKL review                                                                                                 |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                           |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                              |
| Project                            | BKL Student Attendance System                                                                                         |
| Date                               | 1 December 2026                                                                                                       |
| Document owner (role)              | Nimikh UX Designer                                                                                                    |
| Intended audience                  | Nimikh design and engineering                                                                                         |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                         |
| Approval status                    | Not yet approved by BKL                                                                                               |
| Research tracks (required mapping) | Track 2, Track 3, Track 12, Track 13, Track 14, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-006, BKL-DOC-007, BKL-DOC-009, BKL-DOC-017, BKL-DOC-046, BKL-DOC-052                                          |
| File names                         | BKL-DOC-008_Information-Architecture-and-Navigation.docx and BKL-DOC-008_Information-Architecture-and-Navigation.pdf  |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role** | **Status**                          |
|-----------------------|--------------------|-------------------------------------|
| Nimikh document owner | Nimikh UX Designer | Prepared - internal review complete |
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

**2. User roles**

**3. Information hierarchy**

**4. Application modules**

**5. Navigation structure**

**6. Student-facing architecture**

**7. Staff-facing architecture**

**8. Role-dependent views**

**9. Screen relationships**

**10. Search and filter architecture**

**11. Information exposure controls**

**12. Sitemap**

**13. Navigation flows**

**14. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Defines roles, information hierarchy, modules, navigation, sitemap and information exposure controls. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** Roles, information hierarchy, modules, navigation, role-dependent views, screen relationships, search and filters, information exposure controls, sitemap and navigation flows for the station and the staff web app.

**Audience.** Nimikh design and engineering. **Owner role.** Nimikh UX Designer.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. User roles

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

Roles are provisional (CNF-21): Track 19's seven roles mapped to Track 14's names; HQ Viewer is enabled only if BKL approves *\[Source: Track 14, page 22-24, Section Role matrix\]* *\[Source: Track 25, page 4, Section Open items\]*.

# 3. Information hierarchy

| **Level**          | **Station**         | **Staff app**                                         | **Source**                                           |
|--------------------|---------------------|-------------------------------------------------------|------------------------------------------------------|
| 1 (always visible) | Current result only | Status strip: scanner, system freshness, unsent count | *\[Source: Track 14, page 1-2, Section Four zones\]* |
| 2                  | \-                  | Needs attention (oldest first)                        | *\[Source: Track 14, page 1-2, Section Four zones\]* |
| 3                  | \-                  | In the center now (count and list)                    | *\[Source: Track 12, page 33-35, Section RR-01\]*    |
| 4                  | \-                  | Recent activity                                       | *\[Source: Track 12, page 33-35, Section RR-02\]*    |
| 5 (on demand)      | \-                  | Student, history, reports, settings                   | *\[Source: Track 14, page 24-26, Section IA\]*       |

The station shows only the current state; there is no clock, ticker or list on the child view *\[Source: Track 3, page 8, Section Only current state\]*. The reporting view architecture is one app with role- and permission-scoped views; the pilot uses center scope only and HQ scope comes later *\[Source: Track 12, page 33, Section Option C\]*.

# 4. Application modules

| **Module**                | **Screens**      | **Components (DOC-011)**           | **Key requirements**               |
|---------------------------|------------------|------------------------------------|------------------------------------|
| Station                   | S0-S12 (W01-W08) | COMP-15, COMP-05, COMP-06          | FR-001 to FR-012, FR-031 to FR-035 |
| Today                     | S-02, S-03       | COMP-08, COMP-07                   | FR-036 to FR-040, FR-054 to FR-056 |
| Students                  | S-04 to S-08     | COMP-03, COMP-04                   | FR-057 to FR-068, FR-092 to FR-095 |
| History                   | S-09 to S-12     | COMP-09, COMP-10                   | FR-042 to FR-053, FR-102 to FR-104 |
| Reports                   | S-13             | COMP-11                            | FR-084 to FR-090                   |
| Settings                  | S-15 to S-18     | COMP-01, COMP-02, COMP-05, COMP-13 | FR-069 to FR-083                   |
| Centers (HQ, if approved) | S-14             | COMP-11                            | FR-091                             |
| Help                      | S-19             | \-                                 | UX-029                             |

# 5. Navigation structure

Five sidebar items (Today, Students, History, Reports, Settings) plus a conditional Centers item for HQ; Help is reachable from every screen and the language switch sits in the header *\[Source: Track 14, page 24-26, Section IA\]*. On a phone the sidebar collapses to a bottom bar with the same five items.

| **ID** | **Screen**                                    | **Who sees it**                                                    | **Wireframe** |
|--------|-----------------------------------------------|--------------------------------------------------------------------|---------------|
| S-01   | Sign in                                       | All staff roles                                                    | W09           |
| S-02   | Today (live)                                  | Center Staff, Center Lead, HQ Admin                                | W10, W11      |
| S-03   | Close the day                                 | Center Staff, Center Lead                                          | W23           |
| S-04   | Students list and search                      | Center Staff (read), Center Lead, HQ Admin                         | W12           |
| S-05   | Student profile                               | Center Staff (read), Center Lead, HQ Admin                         | W13           |
| S-06   | Student form panel                            | Center Lead, HQ Admin                                              | W17           |
| S-07   | Link or replace code                          | Center Lead, HQ Admin                                              | W13           |
| S-08   | Import students                               | HQ Admin; Center Lead if BKL allows                                | W18           |
| S-09   | History (Sessions, Corrections, Activity log) | Center Staff (last 30 days), Center Lead, HQ Admin, Auditor        | W14, W16      |
| S-10   | Session detail                                | Center Staff, Center Lead, HQ Admin, Auditor                       | W14           |
| S-11   | Correction panel                              | Center Staff (today, flagged), Center Lead                         | W15           |
| S-12   | Approvals                                     | Center Lead, HQ Admin                                              | W16           |
| S-13   | Reports                                       | Center Staff (Daily Register only), Center Lead, HQ Admin, Auditor | W19           |
| S-14   | Centers overview                              | HQ Viewer and HQ Admin, only if BKL approves                       | \-            |
| S-15   | Settings: Center                              | Center Lead (within limits), HQ Admin                              | W22           |
| S-16   | Settings: Users                               | HQ Admin; Center Lead for own staff if BKL allows                  | W20           |
| S-17   | Settings: Scanner                             | All center staff (view), Center Lead (rename, revoke)              | W21           |
| S-18   | System status                                 | Technical Administrator, HQ Admin                                  | W21           |
| S-19   | Help                                          | All staff roles                                                    | \-            |

# 6. Student-facing architecture

The station is a separate kiosk account with a device credential. It has no navigation and no route to staff screens; it cycles Ready -\> result -\> Ready *\[Source: Track 3, page 36-38, Section Implications\]* *\[Source: Track 13, page 12-13, Section States\]*.

| **State**                    | **Family**       | **Child message (English; Bangla first on screen)** | **Return**                                       |
|------------------------------|------------------|-----------------------------------------------------|--------------------------------------------------|
| S0 Starting / not ready      | Resting          | Please wait                                         | -\> S1 when scanner path and storage are healthy |
| S1 Ready                     | \-               | Show your code here                                 | \-                                               |
| S2 Processing                | \-               | Checking (after 1 s)                                | -\> result; 5 s -\> S9                           |
| S3 Arrival recorded          | You're in        | Welcome! You're checked in                          | 3 s                                              |
| S4 Departure recorded        | Goodbye          | See you next time!                                  | 3 s                                              |
| S5 Already done              | Already done     | You already scanned                                 | 3 s                                              |
| S6 Unknown code / S7 Invalid | Ask your teacher | Please ask your teacher                             | 6-8 s                                            |
| S8 Scanner unavailable       | Ask your teacher | Please wait and tell your teacher                   | On reconnect                                     |
| S9 Temporary problem         | Ask your teacher | Not saved - ask your teacher                        | 8 s                                              |
| S10 Assistance required      | Ask your teacher | Please ask your teacher                             | Staff dismiss or 30 s                            |
| S11 Staff mode               | Not for students | \-                                                  | Staff exit                                       |
| S12 Idle dimmed              | \-               | \-                                                  | Any scan processed                               |

*\[Source: Track 13, page 12-13, Section States S0-S12\]*

# 7. Staff-facing architecture

<img src="media/image1.png" style="width:6.29921in;height:3.68864in" />

*Figure 1. Sitemap of the staff web app and the station.*

Dashed boxes are shown only if BKL approves HQ views. Bracketed role names show where a screen or action is limited to a role.

Day moments drive the order of screens: before class (scanner check, zero clicks), arrival peak, during class, closing (every child checked out or explained) and the monthly AB Report export *\[Source: Track 14, page 5, Section Day moments\]*.

# 8. Role-dependent views

| **Screen / action**                    | **Center Staff** | **Center Lead**            | **HQ Viewer\*** | **HQ Admin**  | **Technical Admin** | **Auditor**    |
|----------------------------------------|------------------|----------------------------|-----------------|---------------|---------------------|----------------|
| Today, present list                    | Own center       | Own center(s)              | Aggregates only | Yes           | Status only         | \-             |
| Add missing arrival/departure          | Today, flagged   | Yes                        | \-              | \-            | \-                  | \-             |
| Edit / void                            | Propose          | Current and previous month | \-              | Approve older | \-                  | \-             |
| Students: view                         | Yes              | Yes                        | \-              | Yes           | Break-glass only    | \-             |
| Students: add, edit, deactivate, codes | \-               | Yes                        | \-              | Yes           | \-                  | \-             |
| Import students                        | \-               | If BKL allows              | \-              | Yes           | Assist              | \-             |
| History                                | Last 30 days     | Yes                        | \-              | Yes           | \-                  | Read           |
| Reports                                | Daily Register   | All, own center            | Aggregates      | All           | \-                  | All (read)     |
| Export                                 | \-               | Own center (MFA)           | \-              | Yes (MFA)     | \-                  | Audit log only |
| Audit log                              | \-               | Own center                 | \-              | Yes           | Read                | All (read)     |
| Users                                  | \-               | Own staff if BKL allows    | \-              | Yes           | \-                  | \-             |
| Devices                                | View             | Rename, revoke             | \-              | Yes           | Enrol, diagnose     | \-             |
| Settings                               | \-               | Within limits              | \-              | Yes           | System              | \-             |

*\*HQ Viewer only if BKL approves (OQ-012, OQ-037). \[Source: Track 14, page 22-24, Section Role matrix\] \[Source: Track 12, page 26-27, Section Roles matrix\]*

# 9. Screen relationships

| **From**                    | **To**                                              | **Trigger**   |
|-----------------------------|-----------------------------------------------------|---------------|
| Today: attention item       | Correction panel (S-11) or Investigate unknown code | One-click fix |
| Today: present row          | Student profile (S-05)                              | Open          |
| Student profile             | Link/replace code (S-07); History (S-09)            | Buttons       |
| History row                 | Session detail (S-10) -\> Correction panel (S-11)   | Click         |
| Correction needing approval | Approvals (S-12)                                    | Submission    |
| Reports row                 | Session detail                                      | Click         |
| Close the day (S-03)        | Correction panel; Unresolved Visits report          | Resolve       |
| Import (S-08)               | Students list filtered by batch                     | Commit        |

# 10. Search and filter architecture

- One search box accepts a name in Bangla or English script, a BKL student number or a scanned code (from a staff-side scanner) *\[Source: Track 12, page 33-35, Section RR-07\]*.

- Results within 1 s at 5,000 students *\[Source: Track 14, page 35-37, Section UX-SRC-01\]*; filters by status (Active, Inactive, Withdrawn) and program.

- History filters: date range, student, state, source, flags; Reports filters: period and center (multi-center users only).

- All filters are applied on the server inside the user's center scope; no client-side filtering of out-of-scope data *\[Source: Track 12, page 33-35, Section RR-23\]*.

# 11. Information exposure controls

| **Data item**                      | **Station**                                    | **Center Staff** | **Center Lead** | **Export**      |
|------------------------------------|------------------------------------------------|------------------|-----------------|-----------------|
| Short display name                 | About 3 s on success only (per center setting) | Yes              | Yes             | No              |
| Full name                          | Never                                          | Yes              | Yes             | Monthly summary |
| Student number                     | Never                                          | Yes              | Yes             | Yes             |
| Code value                         | Never echoed                                   | Masked           | Full            | No              |
| Arrival/departure times, durations | Never                                          | Yes              | Yes             | Yes             |
| Present list                       | Never                                          | Yes              | Yes             | Daily Register  |
| Correction reasons and notes       | Never                                          | Own entries      | Yes             | Corrections Log |
| Guardian data, photo, DOB          | Not collected in phase one                     | \-               | \-              | \-              |

*\[Source: Track 3, page 18-19, Section Exposures and controls\] \[Source: Track 13, page 36-38, Section AC-17 to AC-19\]*

# 12. Sitemap

See Figure 1. Every screen in the sitemap has a wireframe in DOC-009 except S-14 Centers overview and S-19 Help, which wait for BKL decisions (OQ-037) and pilot content respectively.

# 13. Navigation flows

| **Flow**                     | **Path**                                                                         | **Step target**       | **Source**                                        |
|------------------------------|----------------------------------------------------------------------------------|-----------------------|---------------------------------------------------|
| F1 Find a present student    | Today -\> search or list                                                         | 2 steps               | *\[Source: Track 14, page 28-29, Section F1-F8\]* |
| F2 Review history            | Students -\> profile -\> history                                                 | 3                     |                                                   |
| F3 Correct missing check-out | Today attention -\> panel -\> reason -\> save                                    | 3 + reason; 10 s undo |                                                   |
| F4 Add student               | Students -\> Add -\> save and link code                                          | Under 2 min           |                                                   |
| F5 Replace identifier        | Profile -\> Replace -\> reason -\> scan new                                      | 4                     |                                                   |
| F6 Investigate unknown code  | Attention -\> find student -\> link or dismiss                                   | 3                     |                                                   |
| F7 Check scanner readiness   | Status strip or Settings \> Scanner                                              | 0-2                   |                                                   |
| F8 Export monthly attendance | Reports -\> Monthly -\> preview -\> export                                       | 3                     |                                                   |
| F9 Import students           | Students -\> Import -\> template -\> upload -\> dry run -\> commit -\> reconcile | 5 steps               | *\[Source: Track 8, page 15-16, Section Import\]* |

Student data import is a phase-one function (FR-092 to FR-095): template import, dry run with row-level errors, recorded and reversible batches, and permissions limited to HQ Administrators (and Center Leads if BKL allows). The step-by-step procedure, mapping, cleansing and reconciliation are in DOC-046 *\[Source: Track 2, page 49-52, Section Decisions\]*.

| **ID** | **Title**                       | **Requirement**                                                                                                                                                                                                                                                                        | **Phase** | **Priority** |
|--------|---------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------|--------------|
| FR-092 | Template import                 | HQ shall import students from the Nimikh template in .xlsx or CSV UTF-8. Files whose encoding replaces Bangla characters are rejected. *\[Source: Track 8, page 15-16, Section Import\]* *\[Source: Track 8, page 50-51, Section Import decisions\]*                                   | P1        | Must         |
| FR-093 | Dry run and row-level errors    | Every import shall first run as a dry run showing row-level errors, duplicates and counts (preview of at least 500 rows) before commit. *\[Source: Track 8, page 50-51, Section Import decisions\]* *\[Source: Track 14, page 35-37, Section UX-STU-04\]*                              | P1        | Must         |
| FR-094 | Recorded and reversible batches | Each import shall be a batch with file name, hash, counts and errors, reversible as a whole; conflicting rows are rejected, never partially and silently imported. *\[Source: Track 17, page 6-10, Section Import batch\]* *\[Source: Track 8, page 50-51, Section Import decisions\]* | P1        | Must         |
| FR-095 | Import permissions              | Bulk import shall be limited to HQ Administrators (and Center Leads if BKL allows); center staff use single add and edit. *\[Source: Track 8, page 1-2, Section Defaults: hybrid ownership\]* *\[Source: Track 14, page 22-24, Section Role matrix\]*                                  | P1        | Must         |

*Import functional requirements (from DOC-003).*

# 14. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                            | **Priority** | **Owner** | **Due**                 |
|--------|-----------------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|-------------------------|
| OQ-012 | What staff roles exist at centers and HQ (assistants, center managers, HQ viewers/admins), and may center leads manage their own staff? | High         | BKL       | Before design sign-off  |
| OQ-021 | What may the station show on success: generic confirmation, a personal symbol, or the short display name?                               | High         | BKL       | After usability round 1 |
| OQ-022 | Which interface languages and default per center; Bangla digits on screen; Latin digits in exports?                                     | Medium       | BKL       | Before design sign-off  |
| OQ-026 | Where will the first student list come from (IMS export or spreadsheet), and can BKL share an anonymised sample?                        | High         | BKL       | Phase 0                 |
| OQ-027 | Who maintains student data day to day (center staff or HQ), and should new students need HQ approval?                                   | Medium       | BKL       | Before design sign-off  |
| OQ-037 | Does head office need live views in phase one, or are monthly summaries enough?                                                         | Medium       | BKL       | Before design sign-off  |

# References

| **Source** | **Title**                                                                                          | **Pages cited**                        | **Sections cited**                                                    |
|------------|----------------------------------------------------------------------------------------------------|----------------------------------------|-----------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                     | 2 Phase one scope                                                     |
| Track 2    | Stakeholder, User and Child Behaviour Research (Claude, 1 Dec 2026, 52 pp)                         | 1, 49-52                               | Executive summary; Decisions                                          |
| Track 3    | Child-Centric UX, Accessibility and Safeguarding Research (Claude, 1 Dec 2026, 43 pp)              | 8, 18-19, 36-38                        | Only current state; Implications; Exposures and controls              |
| Track 8    | Student Information and Enrollment Lifecycle Research (Claude, 1 Dec 2026, 51 pp)                  | 1-2, 15-16, 50-51                      | Import; Import decisions; Defaults: hybrid ownership                  |
| Track 12   | Reporting, Dashboard and Operational Analytics Research (Claude, 1 Dec 2026, 46 pp)                | 33, 26-27, 33-35                       | RR-01; RR-02; Option C; Roles matrix; RR-07; RR-23                    |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 12-13, 36-38                           | States; States S0-S12; AC-17 to AC-19                                 |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 5, 22, 1-2, 22-24, 24-26, 28-29, 35-37 | Role matrix; Four zones; IA; Day moments; UX-SRC-01; F1-F8; UX-STU-04 |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 6-10                                   | Import batch                                                          |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 16, 19                                 | Authentication; Roles                                                 |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2                                    | Executive summary                                                     |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4                                      | 6 Rules for the documents; Open items; 5 Open items                   |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                            | **Source**                         |
|-------------------------------------|---------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                       | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                        | Brief Part 7                       |
| AB Report                           | Monthly report in IMS where a center updates relevant student status information for the previous month.                  | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                    | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                     | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                         | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                 | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                        | Brief Part 7                       |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                  | Brief Part 7                       |
| Unknown Code                        | Identifier that cannot be matched to an eligible student record.                                                          | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                     | Brief Part 7; Track 7 CF-01        |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001). | Track 25 B1; Track 15 p.3-4        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                        | Track 9 p.24-26                    |
| Scanning station                    | Child-facing kiosk: a Chromium browser app in full-screen kiosk mode on a center PC with a USB scanner.                   | Track 16 p.14; Track 13 p.1        |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                               | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).        | Track 22 p.34 (NIST)               |
| HQ                                  | BKL head office.                                                                                                          | Track 19 p.19                      |
| Franchisee / owner-instructor       | Owner who runs a franchised center day to day and usually acts as instructor.                                             | Track 23 p.3; Track 8 p.2          |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.             | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                          | Track 16 p.17                      |
