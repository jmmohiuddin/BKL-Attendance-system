<!-- SOURCE: BKL-DOC-046_Student-Data-Import-Migration-and-Reconciliation-Plan.docx | Drive ID: 15RW8Kd6zwdQPbtOtu9H71Hjj9VUj4WAY | Link: https://drive.google.com/file/d/15RW8Kd6zwdQPbtOtu9H71Hjj9VUj4WAY/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Student Data Import, Migration and Reconciliation Plan**

BKL-DOC-046

*Procedures for importing, validating, reconciling and rolling back student data (no IMS connection in phase one).*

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

| Document ID                        | BKL-DOC-046                                                                                                                                      |
|------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Student Data Import, Migration and Reconciliation Plan                                                                                           |
| Version                            | 1.0                                                                                                                                              |
| Status                             | Issued for BKL review                                                                                                                            |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                      |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                         |
| Project                            | BKL Student Attendance System                                                                                                                    |
| Date                               | 1 December 2026                                                                                                                                  |
| Document owner (role)              | Nimikh Data Migration Lead                                                                                                                       |
| Intended audience                  | BKL head office and center staff, Nimikh                                                                                                         |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                    |
| Approval status                    | Not yet approved by BKL                                                                                                                          |
| Research tracks (required mapping) | Track 7, Track 8, Track 11, Track 17, Track 19, Track 21, Track 23, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict.        |
| Related documents                  | BKL-DOC-008, BKL-DOC-010, BKL-DOC-014, BKL-DOC-035, BKL-DOC-021, BKL-DOC-026, BKL-DOC-050                                                        |
| File names                         | BKL-DOC-046_Student-Data-Import-Migration-and-Reconciliation-Plan.docx and BKL-DOC-046_Student-Data-Import-Migration-and-Reconciliation-Plan.pdf |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**         | **Status**                          |
|-----------------------|----------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Data Migration Lead | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                  | Pending sign-off                    |
| BKL approver          | Named by BKL               | Not yet approved by BKL             |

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

**2. Why an import is needed**

**3. Sources**

**4. Import template**

**5. Mapping and transformation**

**6. Cleansing and duplicates**

**7. Validation rules and rejects**

**8. Import procedure**

**9. Reconciliation**

**10. Rollback**

**11. Approvals**

**12. Testing**

**13. Security and privacy**

**14. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Procedures for importing, validating, reconciling and rolling back student data (no IMS connection in phase one). This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** How student data gets into the system and stays right: sources, the import template, field mapping, cleansing, duplicate handling, validation rules, row-level rejects, the import procedure, reconciliation with BKL's records, rollback, approvals, testing and security. **Phase one has no IMS connection**: any data from IMS arrives as a file prepared by BKL, never through an interface. Migrating historical attendance from paper record books is out of scope unless BKL asks for it (OQ-048).

**Audience.** BKL head office and center staff, Nimikh. **Owner role.** Nimikh Data Migration Lead.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Why an import is needed

BKL reports 38 centers and over 10,000 learners as of July 2026 *\[Source: Track 25, page 2-3, Section C3 Size\]*. Track 8 estimated about 240-290 students per center and 170-330 staff-hours to type 10,000 records by hand at 1-2 minutes each (Nimikh estimate), so a validated spreadsheet import with admin help is the realistic first load *\[Source: Track 8, page 15-16, Section Import\]*. Track 7 lists bulk import (CSV or Excel) as a production Should and poor import data as a risk (RK-12) *\[Source: Track 7, page 28-30, Section MoSCoW\]* *\[Source: Track 7, page 34-36, Section RK-11\]*. Track 11 limits the register to the minimum fields *\[Source: Track 11, page 1-2, Section Decisions\]*.

# 3. Sources

| **Source**                                                                   | **Use**                                | **Status**                                                              |
|------------------------------------------------------------------------------|----------------------------------------|-------------------------------------------------------------------------|
| BKL spreadsheet in the Nimikh template (.xlsx preferred; CSV UTF-8 accepted) | First load and later batches           | Recommended *\[Source: Track 8, page 50-51, Section Import\]*           |
| Export from IMS prepared by BKL and converted to the template                | First load if BKL can export           | Possible; IMS format unknown (OQ-026, OQ-036)                           |
| Single add or edit in the staff app                                          | Day-to-day changes                     | Phase one (FR-057)                                                      |
| Paper register pages                                                         | Cross-check during reconciliation only | Reconciliation *\[Source: Track 23, page 22-24, Section 11 Readiness\]* |
| Automated IMS sync                                                           | Not in phase one                       | Phase two (DOC-051)                                                     |

First step: BKL shares an anonymised sample export and one register page so the template matches reality (DEP-003) *\[Source: Track 8, page 15-16, Section Import\]*. Track 7 asks where the first list comes from and what the column headings are (Q-12) *\[Source: Track 7, page 37-40, Section Q-02\]*.

# 4. Import template

| **Column**            | **Required**         | **Meaning**                                                                 | **Validation**                                                | **Stored in**       |
|-----------------------|----------------------|-----------------------------------------------------------------------------|---------------------------------------------------------------|---------------------|
| center_code           | Yes                  | Center code from the center list (for example C-01)                         | Must exist; importer must have rights for it                  | Center              |
| bkl_student_number    | If BKL has one       | BKL or IMS student number, stored as an external identifier, not as the key | Unique per issuing system while active                        | External identifier |
| name_bangla           | One of the two names | Name in Bangla script, as written by BKL                                    | UTF-8; no '?' replacement characters                          | Student             |
| name_english          | One of the two names | Name in English script                                                      | Trimmed; no forced transliteration                            | Student             |
| display_name          | Yes                  | Short name or nickname shown at the station for about 3 s                   | Max length set in DOC-052; approved by BKL                    | Student             |
| program_math_start    | If enrolled          | Math enrollment start date (YYYY-MM-DD)                                     | Valid date, not in the future beyond policy                   | Program enrollment  |
| program_english_start | If enrolled          | English enrollment start date                                               | As above                                                      | Program enrollment  |
| status                | Yes                  | Active, Inactive or Withdrawn                                               | One of the allowed values                                     | Status history      |
| consent_reference     | If BKL requires      | Where BKL holds the signed guardian consent (for example form number)       | Present for scannable students if BKL adopts the consent flag | Consent reference   |
| code_value            | Optional             | Existing worksheet code or student card code, if known                      | Matches the configured pattern; unique for all time           | Scan credential     |

*\[Source: Track 8, page 6-7, Section Mandatory items\] \[Source: Track 17, page 12, Section Student fields P1\]*

Never in the template in phase one: photographs, biometrics, date of birth, guardian phone or address, government ID numbers, religion, health or disability details, fee status, free-text behaviour notes (DEC-016) *\[Source: Track 8, page 7-8, Section Restricted\]*. The internal student ID (UUID) is generated by the system and never appears in the file *\[Source: Track 8, page 6-7, Section Mandatory items\]*.

# 5. Mapping and transformation

- Map source columns to the template once per source; keep the mapping with the batch record.

- Trim spaces; collapse repeated spaces; keep names exactly as written in either script; no forced transliteration *\[Source: Track 8, page 14-15, Section Enrolment workflow\]*.

- Convert Bangla digits in numbers and dates to Latin digits for storage; display follows the user's language (DOC-052).

- Normalise status words to Active, Inactive or Withdrawn; Transferred is not a status but a center-assignment change *\[Source: Track 8, page 12-14, Section Status lifecycle\]*.

- Codes: strip prefixes and suffixes per the configured pattern; reject values that fail the pattern.

# 6. Cleansing and duplicates

Duplicate checks run within the file and against existing students (same center; and across centers for permitted users) using name in either script, center and BKL number. Possible duplicates are shown to a person to confirm 'different student' or to link; the system never auto-merges *\[Source: Track 17, page 12, Section Student fields P1\]* *\[Source: Track 18, page 8-10, Section Identifiers\]*. A confirmed duplicate in the system is resolved by a logical merge that keeps both histories *\[Source: Track 8, page 50-51, Section Import\]*.

# 7. Validation rules and rejects

| **Rule**                    | **Error shown to the importer (row-level)**                                                   |
|-----------------------------|-----------------------------------------------------------------------------------------------|
| Required field missing      | Row n: 'display_name' is required                                                             |
| Unknown center or no rights | Row n: center 'C-09' not found or not permitted                                               |
| Invalid status              | Row n: status must be Active, Inactive or Withdrawn                                           |
| Invalid date                | Row n: program_math_start is not a valid date                                                 |
| Duplicate BKL number        | Row n: student number already used by another active student                                  |
| Code already used           | Row n: code value already assigned (codes are never reused)                                   |
| Encoding damage             | File rejected: replacement characters ('?') found in Bangla names; save as CSV UTF-8 or .xlsx |
| Possible duplicate          | Row n: may be the same student as S-xxxx; confirm or link                                     |

*\[Source: Track 8, page 15-16, Section Bangla encoding\] \[Source: Track 17, page 6-10, Section Import batch\]*

Conflicting rows are rejected rather than partly imported; nothing is imported silently *\[Source: Track 17, page 6-10, Section Import batch\]*.

# 8. Import procedure

| **Step** | **Action**                                                                                      | **Who**                 |
|----------|-------------------------------------------------------------------------------------------------|-------------------------|
| 1        | Agree the template and mapping from the anonymised sample                                       | BKL data owner + Nimikh |
| 2        | BKL fills the template per center                                                               | BKL HQ or Center Lead   |
| 3        | Transfer the file through the approved secure channel (not messaging apps or email attachments) | BKL                     |
| 4        | Upload as a dry run: no data written; row-level report produced (TC-IMP-001)                    | HQ Administrator        |
| 5        | Fix errors in the source and repeat the dry run until clean                                     | BKL                     |
| 6        | Commit as a batch: batch ID, file name and hash, row counts, importer, time (FR-094)            | HQ Administrator        |
| 7        | Reconcile (below) and confirm duplicates                                                        | Center Lead             |
| 8        | Link codes by scanning, or issue student cards if worksheets do not identify the student        | Center Staff            |
| 9        | Sign off the center's roster before go-live                                                     | BKL data owner          |
| 10       | Delete the source file from transfer locations                                                  | BKL + Nimikh            |

Imports are restricted to HQ roles in phase one (Track 8 recommends HQ-only imports and network exports) *\[Source: Track 8, page 50-51, Section Privacy\]*. Track 23 starts the pilot with a bulk import of the roster plus single add or edit, with consent recorded *\[Source: Track 23, page 8-10, Section 5 Pilot scope\]*.

# 9. Reconciliation

| **Check**       | **Method**                                                                          | **Pass**                                                                                                |
|-----------------|-------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------|
| Counts          | Rows in file = imported + rejected; per center                                      | Exact                                                                                                   |
| Roster vs paper | Center Lead compares the system list with the paper register and current enrolments | All active students present; no leavers active *\[Source: Track 23, page 22-24, Section 11 Readiness\]* |
| Consent         | Students without a consent reference listed                                         | List reviewed by BKL                                                                                    |
| Codes           | Each active student has a working code or card                                      | Test scan per student at onboarding                                                                     |
| First month     | Daily reconciliation in the pilot then month-end against the paper book             | Zero unexplained differences *\[Source: Track 21, page 44-45, Section Pilot\]*                          |

# 10. Rollback

Each batch is reversible: a batch with no attendance yet can be reversed as a whole; once students in the batch have attendance, affected students are deactivated or corrected individually with a reason, never deleted, because attendance history is never hard-deleted within retention *\[Source: Track 8, page 50-51, Section Import\]* *\[Source: Track 9, page 45-61, Section BR-ATT-001\]*. Reversal is logged in the audit trail.

# 11. Approvals

| **Role**                            | **Name** | **Organisation** | **Decision (approve / approve with conditions / reject)** | **Conditions or waivers** | **Signature** | **Date** |
|-------------------------------------|----------|------------------|-----------------------------------------------------------|---------------------------|---------------|----------|
| BKL data owner (per center roster)  |          |                  |                                                           |                           |               |          |
| BKL HQ Administrator (batch commit) |          |                  |                                                           |                           |               |          |
| Nimikh QA lead (test evidence)      |          |                  |                                                           |                           |               |          |

*Roster sign-off before a center goes live*

# 12. Testing

Tests TC-IMP-001 to TC-IMP-003 use data set D-5 (valid files, damaged encoding, duplicates, missing fields, 500-row preview) *\[Source: Track 21, page 31-33, Section RTM format\]*; the staff UX register expects a 500-row preview *\[Source: Track 14, page 35-37, Section UX-STU-04\]*.

# 13. Security and privacy

Import files contain children's personal data (Confidential-child class) and are handled like exports: limited access, secure transfer, logged, deleted after use *\[Source: Track 19, page 4-5, Section Classification\]* *\[Source: Track 19, page 13-16, Section T-01\]*. Track 19 rates exports shared through messaging or USB as a High threat (T-03) *\[Source: Track 19, page 13-16, Section Threat register T-01 to T-23\]*.

# 14. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                        | **Priority** | **Owner** | **Due**                |
|--------|---------------------------------------------------------------------------------------------------------------------|--------------|-----------|------------------------|
| OQ-013 | Which student statuses does BKL use (active, inactive, withdrawn, suspended) and how should each affect check-in?   | Medium       | BKL       | Before build freeze    |
| OQ-026 | Where will the first student list come from (IMS export or spreadsheet), and can BKL share an anonymised sample?    | High         | BKL       | Phase 0                |
| OQ-027 | Who maintains student data day to day (center staff or HQ), and should new students need HQ approval?               | Medium       | BKL       | Before design sign-off |
| OQ-028 | Which student fields does BKL need, which must not be stored, and what is the BKL student number format?            | Medium       | BKL       | Before design sign-off |
| OQ-029 | Do existing enrollment forms and notices cover digital attendance, and who collects new guardian consent if needed? | Critical     | BKL       | Before production      |
| OQ-048 | Should historical attendance from record books be migrated?                                                         | Low          | BKL       | Before contract        |

**Related documents:** BKL-DOC-008 Information Architecture and Navigation; BKL-DOC-010 UI Design System and Interaction Specification; BKL-DOC-014 Data Dictionary and Data Governance; BKL-DOC-026 Pilot, Rollout and Change-Management Plan; BKL-DOC-050 Privacy Impact Assessment and Child Data Protection Impact Assessment.

# References

| **Source** | **Title**                                                                                          | **Pages cited**                      | **Sections cited**                                                                                  |
|------------|----------------------------------------------------------------------------------------------------|--------------------------------------|-----------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                   | 2 Phase one scope                                                                                   |
| Track 7    | Requirement Gap and Assumption Analysis (Claude, 1 Dec 2026, 52 pp)                                | 28-30, 34-36, 37-40                  | MoSCoW; RK-11; Q-02                                                                                 |
| Track 8    | Student Information and Enrollment Lifecycle Research (Claude, 1 Dec 2026, 51 pp)                  | 6-7, 7-8, 12-14, 14-15, 15-16, 50-51 | Import; Mandatory items; Restricted; Enrolment workflow; Status lifecycle; Bangla encoding; Privacy |
| Track 9    | Attendance Workflow and Business Rules Research (Claude, 1 Dec 2026, 81 pp)                        | 45-61                                | BR-ATT-001                                                                                          |
| Track 11   | Product Scope, Feature Discovery and Prioritization (Claude, 1 Dec 2026, 59 pp)                    | 1-2                                  | Decisions                                                                                           |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 35-37                                | UX-STU-04                                                                                           |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 12, 6-10                             | Student fields P1; Import batch                                                                     |
| Track 18   | API and Future IMS Integration Research (Claude, 1 Dec 2026, 45 pp)                                | 8-10                                 | Identifiers                                                                                         |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 4-5, 13-16                           | Classification; T-01; Threat register T-01 to T-23                                                  |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2                                  | Executive summary                                                                                   |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 31-33, 44-45                         | Pilot; RTM format                                                                                   |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 8-10, 22-24                          | 11 Readiness; 5 Pilot scope                                                                         |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4, 2-3                               | 6 Rules for the documents; C3 Size; 5 Open items                                                    |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                            | **Source**                         |
|-------------------------------------|---------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                       | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                        | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                    | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                     | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                         | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                 | Brief Part 7; Track 9 p.3-6        |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                     | Brief Part 7; Track 7 CF-01        |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001). | Track 25 B1; Track 15 p.3-4        |
| Scan credential                     | System record that maps one worksheet code value to one student while Active; a student may hold several.                 | Track 8 p.50-51; Track 17 p.12-13  |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                        | Track 9 p.24-26                    |
| Corrected / Needs review            | Session flags. Corrected = changed by a correction record; Needs review = requires staff attention.                       | Track 9 p.24-26                    |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                               | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).        | Track 22 p.34 (NIST)               |
| HQ                                  | BKL head office.                                                                                                          | Track 19 p.19                      |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.             | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                          | Track 16 p.17                      |
| RTM                                 | Requirements Traceability Matrix.                                                                                         | Brief Part 7                       |
