<!-- SOURCE: BKL-DOC-013_Database-Design-and-ERD.docx | Drive ID: 1athdDUder9BgRSvv6iun1TrtOmqk_ztn | Link: https://drive.google.com/file/d/1athdDUder9BgRSvv6iun1TrtOmqk_ztn/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Database Design and Entity Relationship Document**

BKL-DOC-013

*Provides the conceptual-to-logical data model, ERD, integrity rules, indexing and retention design.*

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

| Document ID                        | BKL-DOC-013                                                                                                                     |
|------------------------------------|---------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Database Design and Entity Relationship Document                                                                                |
| Version                            | 1.0                                                                                                                             |
| Status                             | Issued for BKL review                                                                                                           |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                     |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                        |
| Project                            | BKL Student Attendance System                                                                                                   |
| Date                               | 1 December 2026                                                                                                                 |
| Document owner (role)              | Nimikh Database Architect                                                                                                       |
| Intended audience                  | Nimikh engineering                                                                                                              |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                   |
| Approval status                    | Not yet approved by BKL                                                                                                         |
| Research tracks (required mapping) | Track 8, Track 9, Track 12, Track 17, Track 18, Track 19, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-005, BKL-DOC-011, BKL-DOC-014, BKL-DOC-015, BKL-DOC-017, BKL-DOC-046                                                    |
| File names                         | BKL-DOC-013_Database-Design-and-ERD.docx and BKL-DOC-013_Database-Design-and-ERD.pdf                                            |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**        | **Status**                          |
|-----------------------|---------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Database Architect | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                 | Pending sign-off                    |
| BKL approver          | Named by BKL              | Not yet approved by BKL             |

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

**2. Data architecture**

**3. Conceptual entities**

**4. Entity relationships**

**5. ERD**

**6. Student identity**

**7. Worksheet identifier**

**8. Center assignment**

**9. Program enrollment**

**10. Staff and roles**

**11. Attendance events**

**12. Attendance sessions**

**13. Manual correction**

**14. Audit history**

**15. Data integrity**

**16. Indexing**

**17. Transactions**

**18. Data retention**

**19. Future external identifiers**

**20. Migration considerations**

**21. Logical tables**

> 21.1 center
>
> 21.2 program
>
> 21.3 student
>
> 21.4 student_center_assignment
>
> 21.5 program_enrollment
>
> 21.6 scan_credential
>
> 21.7 credential_assignment
>
> 21.8 external_identifier
>
> 21.9 staff_user
>
> 21.10 role_assignment
>
> 21.11 device
>
> 21.12 raw_scan_event
>
> 21.13 attendance_event
>
> 21.14 attendance_session
>
> 21.15 correction
>
> 21.16 reporting_period
>
> 21.17 audit_event
>
> 21.18 configuration
>
> 21.19 import_batch
>
> 21.20 export_log
>
> 21.21 monthly_summary
>
> 21.22 outbox
>
> 21.23 idempotency_key
>
> 21.24 station_local_store (IndexedDB)

**22. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Provides the conceptual-to-logical data model, ERD, integrity rules, indexing and retention design. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** Conceptual-to-logical data model for phase one: data architecture, entities, relationships, ERD, identity, credentials, assignment, enrollment, staff and roles, events, sessions, corrections, audit, integrity, indexing, transactions, retention, external identifiers and migration. Fields are limited to those the research justifies; no typical-SIS fields are added *\[Source: Track 8, page 50-51, Section Not yet in DB\]*.

**Audience.** Nimikh engineering. **Owner role.** Nimikh Database Architect.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Data architecture

<img src="media/image1.png" style="width:5.51181in;height:2.36552in" />

*Figure 1. Four data layers.*

Keep every scan as permanent evidence and build sessions, presence and durations from it; corrections add records. This is not full event sourcing: reference data is ordinary versioned rows *\[Source: Track 17, page 1-2, Section Exec\]* *\[Source: Track 17, page 6, Section Not event sourcing\]*.

# 3. Conceptual entities

| **Entity**                      | **Layer** | **Purpose**                                                                                                                           | **Owner**                                   |
|---------------------------------|-----------|---------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------|
| center                          | Reference | A BKL center (company-run or franchise) that scopes every business row.                                                               | BKL HQ                                      |
| program                         | Reference | A Kumon program offered by BKL (Math, English).                                                                                       | BKL HQ                                      |
| student                         | Reference | The learner as a person, independent of codes, centers and programs.                                                                  | BKL (data fiduciary); center staff maintain |
| student_center_assignment       | Reference | Effective-dated home-center assignment; transfers are new rows, not a status.                                                         | BKL HQ (transfers); center lead             |
| program_enrollment              | Reference | A student's enrollment in a program at a center.                                                                                      | Center lead                                 |
| scan_credential                 | Reference | A scannable code (worksheet code or opaque student card) that resolves to one student at a time.                                      | BKL (issuance rules); center lead           |
| credential_assignment           | Reference | History of which student a credential belongs to.                                                                                     | Center lead                                 |
| external_identifier             | Reference | Mapping to identifiers in other systems (IMS later); empty and unexposed in phase one.                                                | BKL HQ                                      |
| staff_user                      | Reference | An individual staff or support account; never shared.                                                                                 | BKL HQ administrator                        |
| role_assignment                 | Reference | Role and center scope of a user.                                                                                                      | BKL HQ administrator                        |
| device                          | Reference | A scanning station enrolled to one center.                                                                                            | Center lead / Technical Administrator       |
| raw_scan_event                  | Evidence  | Every scan received, accepted or not; append-only.                                                                                    | System                                      |
| attendance_event                | Evidence  | A validated arrival or departure from a scan, staff entry, paper back-entry or system.                                                | System; staff via corrections               |
| attendance_session              | Derived   | One visit: an arrival and at most one departure for one student at one center on one business date; rebuildable.                      | System                                      |
| correction                      | Evidence  | A staff change expressed as a new record linked to what it changes.                                                                   | Center lead; HQ approver                    |
| reporting_period                | Reference | A center's reporting month and its lock state; corrections to a locked month need approval and are listed as changed after reporting. | Center lead; BKL HQ                         |
| audit_event                     | Audit     | Append-only, hash-chained record of security-relevant and data-changing actions.                                                      | System; read-only for all                   |
| configuration                   | Reference | Versioned per-center and global rule parameters.                                                                                      | BKL (values); Nimikh (mechanism)            |
| import_batch                    | Reference | A student import (dry run or committed).                                                                                              | HQ Administrator                            |
| export_log                      | Audit     | Every export of personal data.                                                                                                        | System                                      |
| monthly_summary                 | Derived   | Per-student monthly figures to help staff fill the AB Report by hand.                                                                 | System                                      |
| outbox                          | Evidence  | Session opened/closed/corrected messages written in the same transaction; not delivered in phase one.                                 | System                                      |
| idempotency_key                 | Technical | Stored results of scan submissions for safe retries.                                                                                  | System                                      |
| station_local_store (IndexedDB) | Edge      | On the station only: outbox of scans not yet acknowledged and the minimal roster.                                                     | System                                      |

# 4. Entity relationships

| **From**           | **To**                    | **Cardinality** | **Rule**                                                |
|--------------------|---------------------------|-----------------|---------------------------------------------------------|
| center             | student_center_assignment | 1 : 0..\*       | Effective-dated                                         |
| student            | student_center_assignment | 1 : 1..\*       | At most one open home center (OQ-019)                   |
| student            | program_enrollment        | 1 : 0..\*       | Concurrent Math and English allowed                     |
| scan_credential    | credential_assignment     | 1 : 1..\*       | No overlapping active assignment; never another student |
| student            | external_identifier       | 1 : 0..\*       | Empty in phase one                                      |
| device             | raw_scan_event            | 1 : 0..\*       | Device's center only                                    |
| raw_scan_event     | attendance_event          | 1 : 0..1        | Only accepted scans create events                       |
| attendance_event   | attendance_session        | 1..2 : 1        | Arrival + optional departure                            |
| attendance_session | correction                | 1 : 0..\*       | Corrections link to targets                             |
| correction         | audit_event               | 1 : 1           | Same transaction                                        |

# 5. ERD

<img src="media/image2.png" style="width:6.29921in;height:4.35913in" />

*Figure 2. Conceptual-to-logical ERD.*

The figure groups credential assignment history inside SCAN_CREDENTIAL and role assignments inside STAFF_USER / ROLE for readability; the logical tables in Section 4 list them separately.

# 6. Student identity

Internal, immutable, system-generated UUIDv7; BKL or IMS numbers are external identifiers; names are never keys; possible duplicates warn and are never auto-merged; logical merge keeps the surviving ID and both histories *\[Source: Track 17, page 1-2, Section Decisions\]* *\[Source: Track 18, page 8-10, Section Identifiers\]*.

# 7. Worksheet identifier

| **Pattern** | **Description**                                    | **Risk**              | **Design response**                            |
|-------------|----------------------------------------------------|-----------------------|------------------------------------------------|
| A           | Student code printed per student                   | Low                   | Resolve directly                               |
| B           | Bundle or sheet code linked to a student at issue  | Medium                | Link at issue; several active credentials      |
| C           | Content code identical for all students at a level | High (design blocker) | Separate opaque student card or label (FR-068) |

*\[Source: Track 17, page 12-13, Section Identifier patterns\]*

Credential states Registered, Active, Suspended, Revoked, Retired; moves Registered-\>Active, Active\<-\>Suspended, Active/Suspended-\>Revoked, Active-\>Retired; never back to Registered and never to a different student *\[Source: Track 17, page 12-13, Section Code states\]*. Opaque cards use at least 64 random bits and encode no name, date of birth, center or sequence *\[Source: Track 19, page 21-22, Section Worksheet identifier\]*.

# 8. Center assignment

Transfers are new effective-dated assignment rows, not a status; the student keeps one internal ID across centers *\[Source: Track 8, page 12-14, Section Status lifecycle\]*.

# 9. Program enrollment

Attendance is per visit in phase one (DEC-018); a visit records which enrollments are active that day; eligibility requires an active credential, Active status and at least one active enrollment at the scanning center *\[Source: Track 8, page 12, Section Attendance unit\]*.

# 10. Staff and roles

Individual accounts; role assignments carry center scope and effective dates; accounts are deactivated, never deleted, so audit history stays meaningful *\[Source: Track 19, page 19-20, Section Roles\]*.

# 11. Attendance events

Three records per accepted scan: raw scan event, attendance event, session reference. Raw scans keep every outcome (accepted, duplicate, unknown, revoked, inactive, error) *\[Source: Track 17, page 6-10, Section Raw scan\]*. Record contents follow Track 9: event ID, identifier, capture point, capture and receipt times, clock offset, source, outcome, rule and configuration version, session reference *\[Source: Track 9, page 23-24, Section Record contents\]*.

# 12. Attendance sessions

Derived and rebuildable; one Open session per student per center enforced by a partial unique index; duration stored in seconds for Closed sessions only and shown in whole minutes rounded down; reports read sessions and corrections, not raw scans *\[Source: Track 12, page 45, Section Data entities\]* *\[Source: Track 17, page 28-31, Section Duration\]*.

# 13. Manual correction

Types: add arrival, add departure, void, replace time, move to another student, convert ignored repeat, reopen. Each correction records reason code, note, actor, before/after, approval and period state; originals are voided or superseded, never updated *\[Source: Track 9, page 28-30, Section Catalogue\]* *\[Source: Track 17, page 6-10, Section Correction\]*.

# 14. Audit history

Insert-only audit table written in the same transaction as the change; hash chain with a daily digest copied off the database; separate restricted account; read-only for everyone *\[Source: Track 17, page 25, Section Ledger protection\]* *\[Source: Track 19, page 53-55, Section Decision F\]*.

# 15. Data integrity

| **Rule**                                | **Mechanism**                                            |
|-----------------------------------------|----------------------------------------------------------|
| One Open session per student per center | Partial UNIQUE index WHERE state='Open'                  |
| Departure after arrival                 | CHECK constraint                                         |
| Event processed once                    | UNIQUE scan_id; idempotency store                        |
| Credential value unique for all time    | UNIQUE value_hash                                        |
| No overlapping credential assignment    | Exclusion constraint on valid range                      |
| Ledger immutable                        | INSERT/SELECT grants only; triggers reject UPDATE/DELETE |
| Center isolation                        | center_id NOT NULL + row-level security                  |
| Sessions match events                   | Periodic rebuild-and-compare job (R-17)                  |

*\[Source: Track 17, page 31-33, Section Duplicates\] \[Source: Track 17, page 45, Section Integrity rules\]*

# 16. Indexing

- raw_scan_event (center_id, occurred_at); (scan_id) unique.

- attendance_session (center_id, business_date); partial unique (student_id, center_id) WHERE state='Open'; (student_id, business_date).

- scan_credential (value_hash) unique; credential_assignment (credential_id, valid range).

- audit_event (center_id, occurred_at); (object_type, object_id).

- student: trigram index on display names for search in either script (target \< 1 s at 5,000 students, UX-013).

- Partitioning only for the larger scenario, by month, to support retention *\[Source: Track 17, page 38-39, Section Volumes\]*.

# 17. Transactions

One scan = one transaction: insert raw scan; look up credential; lock the student row; decide; insert attendance event; open or close session; insert outbox and audit rows; commit. Concurrency cases (two stations, buffered scan after a manual arrival) keep both records, one effective and the other held for staff *\[Source: Track 17, page 31-33, Section One scan one transaction\]*.

# 18. Data retention

| **Data**                       | **Proposal**                                                | **Status**                            |
|--------------------------------|-------------------------------------------------------------|---------------------------------------|
| Attendance events and sessions | 3 years online, then archive                                | Placeholder (CNF-27); BKL and counsel |
| Audit events                   | At least as long as the records explained; 5 years proposed | Open (CNF-13, OQ-016)                 |
| Rejected scans                 | Shorter (e.g. 90 days)                                      | BKL to set                            |
| Application logs               | 30-90 days                                                  | Proposal                              |
| Export log / access log        | At least 1 year                                             | Proposal                              |
| Backups                        | 35 daily, 12 weekly, 12 monthly                             | DEC-011                               |

*PDPA 2026 requires retention no longer than the purpose (section numbers to verify) \[Source: Track 17, page 34-36, Section Law\] \[Source: Track 25, page 1-2, Section 2 Legal timeline\]*

# 19. Future external identifiers

external_identifier (system, external value, student, valid from/to, verified by/at) exists but is empty and unexposed; first links are proposed by the system and confirmed by staff; mappings are superseded, never deleted *\[Source: Track 18, page 8-10, Section Identifiers\]*.

# 20. Migration considerations

First load by template import with dry run (DOC-046); forward-only, expand-then-contract schema migrations; the application refuses an unknown schema version; historical paper attendance is not migrated unless BKL decides otherwise (OQ-048) *\[Source: Track 17, page 39-41, Section Version upgrade\]*.

# 21. Logical tables

## 21.1 center

| **Field**                         | **Type**          | **Req.** | **Validation / constraint**                                   |
|-----------------------------------|-------------------|----------|---------------------------------------------------------------|
| center_id                         | uuid              | Y        | System-generated; immutable                                   |
| center_code                       | text(16)          | Y        | Unique; upper-case letters/digits; separate from any IMS code |
| name                              | text(120)         | Y        | 1-120 chars; Bangla or English                                |
| time_zone                         | text              | Y        | IANA zone; default Asia/Dhaka                                 |
| status                            | enum              | Y        | active \| inactive                                            |
| created_at / updated_at / version | timestamptz / int | Y        | System                                                        |

*A BKL center (company-run or franchise) that scopes every business row. \[Source: Track 17, page 6-10, Section Entities\] \[Source: Track 12, page 45, Section Data entities\]*

## 21.2 program

| **Field**    | **Type** | **Req.** | **Validation / constraint** |
|--------------|----------|----------|-----------------------------|
| program_id   | uuid     | Y        | System                      |
| program_code | text(16) | Y        | Unique, e.g. MATH, ENGLISH  |
| name         | text(60) | Y        | \-                          |

*A Kumon program offered by BKL (Math, English). \[Source: Track 8, page 1, Section Defaults\]*

## 21.3 student

| **Field**                                      | **Type**                 | **Req.** | **Validation / constraint**                                                     |
|------------------------------------------------|--------------------------|----------|---------------------------------------------------------------------------------|
| student_id                                     | uuid (v7)                | Y        | System-generated; never editable, printed, reused or replaced by the IMS number |
| display_name                                   | text(120)                | Y        | 1-120 chars; Bangla and/or English as entered; no forced transliteration        |
| display_name_alt                               | text(120)                | N        | Second script if BKL records both                                               |
| short_display_name                             | text(20)                 | Y        | 1-20 chars; approved by center lead                                             |
| student_number                                 | text(32)                 | N        | Format per OQ-028; not a key; unique per issuing system while active            |
| status                                         | enum                     | Y        | Active \| Inactive \| Withdrawn \| Merged (system only)                         |
| inactive_reason                                | enum                     | N        | Pick list approved by BKL (OQ-013)                                              |
| merged_into                                    | uuid                     | N        | System only; points to surviving student                                        |
| consent_reference                              | text(80)                 | Cond.    | Required before scanning if BKL approves PRV-002                                |
| source                                         | enum                     | Y        | manual \| import:\<batch_id\>                                                   |
| created_by / created_at / updated_at / version | uuid / timestamptz / int | Y        | System                                                                          |

*The learner as a person, independent of codes, centers and programs. \[Source: Track 8, page 6-7, Section Mandatory items\] \[Source: Track 17, page 12, Section Student fields\]*

## 21.4 student_center_assignment

| **Field**             | **Type** | **Req.** | **Validation / constraint**                                  |
|-----------------------|----------|----------|--------------------------------------------------------------|
| assignment_id         | uuid     | Y        | System                                                       |
| student_id            | uuid FK  | Y        | \-                                                           |
| center_id             | uuid FK  | Y        | \-                                                           |
| valid_from / valid_to | date     | Y / N    | At most one open assignment per student (to confirm, OQ-019) |
| reason                | text(80) | N        | \-                                                           |
| created_by            | uuid FK  | Y        | \-                                                           |

*Effective-dated home-center assignment; transfers are new rows, not a status. \[Source: Track 8, page 12-14, Section Status lifecycle\] \[Source: Track 17, page 6-10, Section Assignment\]*

## 21.5 program_enrollment

| **Field**             | **Type** | **Req.** | **Validation / constraint** |
|-----------------------|----------|----------|-----------------------------|
| enrollment_id         | uuid     | Y        | System                      |
| student_id            | uuid FK  | Y        | \-                          |
| program_id            | uuid FK  | Y        | \-                          |
| center_id             | uuid FK  | Y        | \-                          |
| start_date / end_date | date     | Y / N    | end_date \>= start_date     |
| status                | enum     | Y        | active \| ended             |

*A student's enrollment in a program at a center. \[Source: Track 8, page 6-7, Section Enrolment\]*

## 21.6 scan_credential

| **Field**     | **Type**    | **Req.** | **Validation / constraint**                                                      |
|---------------|-------------|----------|----------------------------------------------------------------------------------|
| credential_id | uuid        | Y        | System                                                                           |
| value_hash    | bytea       | Y        | Salted hash; UNIQUE for all time                                                 |
| value         | text(64)    | Y        | Configured pattern; stored encrypted at rest; shown masked except to center lead |
| kind          | enum        | Y        | worksheet_code \| student_card                                                   |
| status        | enum        | Y        | Registered \| Active \| Suspended \| Revoked \| Retired (FR-065)                 |
| created_at    | timestamptz | Y        | System                                                                           |

*A scannable code (worksheet code or opaque student card) that resolves to one student at a time. \[Source: Track 17, page 12-13, Section Identifier patterns\] \[Source: Track 8, page 50-51, Section Credential\]*

## 21.7 credential_assignment

| **Field**             | **Type**    | **Req.** | **Validation / constraint**           |
|-----------------------|-------------|----------|---------------------------------------|
| assignment_id         | uuid        | Y        | System                                |
| credential_id         | uuid FK     | Y        | \-                                    |
| student_id            | uuid FK     | Y        | Never a different student once used   |
| valid_from / valid_to | timestamptz | Y / N    | No overlapping active assignment      |
| reason                | enum        | N        | Lost \| Damaged \| Replaced \| Issued |
| assigned_by           | uuid FK     | Y        | \-                                    |

*History of which student a credential belongs to. \[Source: Track 17, page 6-10, Section Code assignment history\]*

## 21.8 external_identifier

| **Field**                 | **Type**           | **Req.** | **Validation / constraint**         |
|---------------------------|--------------------|----------|-------------------------------------|
| ext_id                    | uuid               | Y        | System                              |
| system                    | text(32)           | Y        | e.g. 'BKL-IMS' (name to confirm)    |
| external_value            | text(64)           | Y        | Unique per system while valid       |
| student_id                | uuid FK            | Y        | \-                                  |
| valid_from / valid_to     | date               | Y / N    | \-                                  |
| verified_by / verified_at | uuid / timestamptz | Y        | Staff confirmation; no auto-linking |

*Mapping to identifiers in other systems (IMS later); empty and unexposed in phase one. \[Source: Track 18, page 8-10, Section Identifiers\] \[Source: Track 16, page 29-30, Section IMS readiness\]*

## 21.9 staff_user

| **Field**             | **Type**    | **Req.** | **Validation / constraint**                                                         |
|-----------------------|-------------|----------|-------------------------------------------------------------------------------------|
| user_id               | uuid        | Y        | System                                                                              |
| login                 | text(64)    | Y        | Unique                                                                              |
| display_name          | text(120)   | Y        | \-                                                                                  |
| password_hash         | text        | Y        | Argon2id (bcrypt fallback); 15+ chars without MFA, 8+ with MFA; breached-list check |
| mfa_secret / passkeys | encrypted   | Cond.    | Required for HQ Admin, Technical Admin, exports                                     |
| status                | enum        | Y        | active \| deactivated                                                               |
| last_sign_in_at       | timestamptz | N        | \-                                                                                  |

*An individual staff or support account; never shared. \[Source: Track 19, page 16-19, Section Authentication\]*

## 21.10 role_assignment

| **Field**             | **Type**    | **Req.** | **Validation / constraint**                                                                        |
|-----------------------|-------------|----------|----------------------------------------------------------------------------------------------------|
| role_assignment_id    | uuid        | Y        | System                                                                                             |
| user_id               | uuid FK     | Y        | \-                                                                                                 |
| role                  | enum        | Y        | Center Staff \| Center Lead \| HQ Viewer \| HQ Administrator \| Technical Administrator \| Auditor |
| center_id             | uuid FK     | Cond.    | Null only for HQ-wide roles                                                                        |
| valid_from / valid_to | timestamptz | Y / N    | \-                                                                                                 |
| granted_by            | uuid FK     | Y        | \-                                                                                                 |

*Role and center scope of a user. \[Source: Track 19, page 19-20, Section Roles\]*

## 21.11 device

| **Field**                                                      | **Type**                       | **Req.** | **Validation / constraint**                       |
|----------------------------------------------------------------|--------------------------------|----------|---------------------------------------------------|
| device_id                                                      | uuid                           | Y        | System                                            |
| center_id                                                      | uuid FK                        | Y        | One center only                                   |
| label                                                          | text(40)                       | Y        | \-                                                |
| credential_hash                                                | text                           | Y        | Shown once at enrolment; stored hashed; revocable |
| mode                                                           | enum                           | Y        | keyboard_wedge \| web_serial                      |
| status                                                         | enum                           | Y        | active \| revoked                                 |
| last_seen_at / last_clock_offset_s / app_version / queue_depth | timestamptz / int / text / int | N        | From heartbeat                                    |

*A scanning station enrolled to one center. \[Source: Track 16, page 14, Section Device enrolment\] \[Source: Track 17, page 6-10, Section Device\]*

## 21.12 raw_scan_event

| **Field**                 | **Type**    | **Req.** | **Validation / constraint**                                                                                                          |
|---------------------------|-------------|----------|--------------------------------------------------------------------------------------------------------------------------------------|
| scan_id                   | uuid (v7)   | Y        | Created at capture; UNIQUE (idempotency)                                                                                             |
| device_id / center_id     | uuid FK     | Y        | Must match the device's center                                                                                                       |
| credential_id             | uuid FK     | N        | Null when unknown                                                                                                                    |
| value_masked              | text(8)     | Y        | Last 3 characters or salted hash only                                                                                                |
| occurred_at               | timestamptz | Y        | Device clock with offset                                                                                                             |
| recorded_at / received_at | timestamptz | Y        | Station commit / server receipt                                                                                                      |
| sequence                  | bigint      | Y        | Per-station monotonic                                                                                                                |
| outcome                   | enum        | Y        | arrival \| departure \| ignored_repeat \| unknown \| revoked \| inactive \| other_center \| checked_out_today \| suppressed \| error |
| rule_config_version       | int         | Y        | \-                                                                                                                                   |
| attendance_event_id       | uuid FK     | N        | Set when an event was created                                                                                                        |

*Every scan received, accepted or not; append-only. \[Source: Track 17, page 6-10, Section Raw scan\] \[Source: Track 15, page 19-21, Section Envelope\]*

## 21.13 attendance_event

| **Field**              | **Type**    | **Req.** | **Validation / constraint**                                     |
|------------------------|-------------|----------|-----------------------------------------------------------------|
| attendance_event_id    | uuid        | Y        | System                                                          |
| student_id / center_id | uuid FK     | Y        | \-                                                              |
| type                   | enum        | Y        | arrival \| departure                                            |
| effective_time         | timestamptz | Y        | Not in the future; within the attendance day for manual entries |
| source                 | enum        | Y        | scan \| staff \| paper \| system                                |
| source_ref             | text(40)    | N        | Paper sheet or incident number for paper back-entry             |
| status                 | enum        | Y        | effective \| voided \| superseded                               |
| scan_id                | uuid FK     | N        | Set for scans                                                   |
| created_by             | uuid FK     | N        | Staff for manual entries                                        |
| flags                  | text\[\]    | N        | manual, assisted, late_sync, clock_offset                       |

*A validated arrival or departure from a scan, staff entry, paper back-entry or system. \[Source: Track 17, page 6-10, Section Attendance event\] \[Source: Track 9, page 23-24, Section Record contents\]*

## 21.14 attendance_session

| **Field**                             | **Type** | **Req.** | **Validation / constraint**                                               |
|---------------------------------------|----------|----------|---------------------------------------------------------------------------|
| session_id                            | uuid     | Y        | System                                                                    |
| student_id / center_id                | uuid FK  | Y        | Partial UNIQUE: one Open session per student per center                   |
| business_date                         | date     | Y        | Asia/Dhaka date of arrival                                                |
| arrival_event_id / departure_event_id | uuid FK  | Y / N    | CHECK departure after arrival                                             |
| state                                 | enum     | Y        | Open \| Closed \| Incomplete \| Voided                                    |
| flags                                 | text\[\] | N        | corrected, manual, late_sync, presence_uncertain, changed_after_reporting |
| duration_seconds                      | int      | N        | \> 0; null unless Closed; shown in whole minutes rounded down             |
| version                               | int      | Y        | Optimistic locking                                                        |

*One visit: an arrival and at most one departure for one student at one center on one business date; rebuildable. \[Source: Track 17, page 6-10, Section Session\] \[Source: Track 9, page 3-6, Section Terms\]*

## 21.15 correction

| **Field**                                   | **Type**                  | **Req.** | **Validation / constraint**                                                                                                 |
|---------------------------------------------|---------------------------|----------|-----------------------------------------------------------------------------------------------------------------------------|
| correction_id                               | uuid                      | Y        | System                                                                                                                      |
| type                                        | enum                      | Y        | add_arrival \| add_departure \| void \| replace_time \| move_student \| convert_repeat \| reopen                            |
| target_ids                                  | uuid\[\]                  | Y        | Existing events/sessions                                                                                                    |
| before_value / after_value                  | jsonb                     | Y        | Server-copied original                                                                                                      |
| reason_code                                 | enum                      | Y        | Missed scan \| Forgot sheet \| Scanner down \| Wrong sheet used \| Duplicate scan \| Staff error \| Other (list per OQ-015) |
| note                                        | text(200)                 | Cond.    | 10-200 chars; required for Other                                                                                            |
| actor_id                                    | uuid FK                   | Y        | Own login                                                                                                                   |
| approval_status / approver_id / approved_at | enum / uuid / timestamptz | Y        | Not required \| Pending \| Approved \| Rejected; approver differs from actor                                                |
| period_state                                | enum                      | Y        | open \| locked                                                                                                              |

*A staff change expressed as a new record linked to what it changes. \[Source: Track 9, page 28-30, Section Catalogue\] \[Source: Track 14, page 13-14, Section Correction data\]*

## 21.16 reporting_period

| **Field**             | **Type**              | **Req.** | **Validation / constraint**                  |
|-----------------------|-----------------------|----------|----------------------------------------------|
| period_id             | uuid                  | Y        | System                                       |
| center_id / month     | uuid FK / char(7)     | Y        | Unique per center and month (YYYY-MM)        |
| state                 | enum                  | Y        | open \| locked                               |
| locked_by / locked_at | uuid FK / timestamptz | N        | Set when a Center Lead or HQ locks the month |

*A center's reporting month and its lock state; corrections to a locked month need approval and are listed as changed after reporting. \[Source: Track 9, page 45-61, Section BR-ATT-027\] \[Source: Track 9, page 78-80, Section D9\]*

## 21.17 audit_event

| **Field**                           | **Type**      | **Req.** | **Validation / constraint**            |
|-------------------------------------|---------------|----------|----------------------------------------|
| audit_id / seq                      | uuid / bigint | Y        | Monotonic sequence                     |
| actor_type / actor_id               | enum / uuid   | Y        | user \| device \| system               |
| action                              | text(40)      | Y        | Catalogue of audited actions (FR-102)  |
| object_type / object_id / center_id | text / uuid   | Y        | \-                                     |
| before_summary / after_summary      | jsonb         | N        | No secrets; minimal personal data      |
| reason                              | text(200)     | N        | \-                                     |
| occurred_at                         | timestamptz   | Y        | Server time                            |
| ip_or_device                        | text          | N        | \-                                     |
| prev_hash / hash                    | bytea         | Y        | SHA-256 chain; daily digest off-system |

*Append-only, hash-chained record of security-relevant and data-changing actions. \[Source: Track 19, page 53-55, Section Decision F\] \[Source: Track 17, page 25, Section Ledger protection\]*

## 21.18 configuration

| **Field**      | **Type**    | **Req.** | **Validation / constraint**                                                                                                                                      |
|----------------|-------------|----------|------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| config_id      | uuid        | Y        | System                                                                                                                                                           |
| center_id      | uuid FK     | N        | Null = global default                                                                                                                                            |
| key            | text(60)    | Y        | e.g. arrival_guard_s, departure_guard_s, debounce_ms, multi_visit_policy, day_close_local, long_stay_min, silence_min, confirmation_mode, language_order, volume |
| value          | jsonb       | Y        | Range-checked                                                                                                                                                    |
| effective_from | timestamptz | Y        | \-                                                                                                                                                               |
| changed_by     | uuid FK     | Y        | \-                                                                                                                                                               |

*Versioned per-center and global rule parameters. \[Source: Track 17, page 6-10, Section System configuration\]*

## 21.19 import_batch

| **Field**                                          | **Type**           | **Req.** | **Validation / constraint**      |
|----------------------------------------------------|--------------------|----------|----------------------------------|
| batch_id                                           | uuid               | Y        | System                           |
| file_name / file_sha256                            | text / bytea       | Y        | \-                               |
| rows_total / rows_ok / rows_error / rows_duplicate | int                | Y        | \-                               |
| status                                             | enum               | Y        | dry_run \| committed \| reversed |
| created_by / created_at                            | uuid / timestamptz | Y        | \-                               |

*A student import (dry run or committed). \[Source: Track 8, page 15-16, Section Import\] \[Source: Track 17, page 6-10, Section Import batch\]*

## 21.20 export_log

| **Field**               | **Type**     | **Req.** | **Validation / constraint**                                     |
|-------------------------|--------------|----------|-----------------------------------------------------------------|
| export_id               | uuid         | Y        | System                                                          |
| user_id                 | uuid FK      | Y        | \-                                                              |
| report / filters        | text / jsonb | Y        | \-                                                              |
| row_count               | int          | Y        | \-                                                              |
| file_name               | text         | Y        | Carries center, report, period and 'provisional' where relevant |
| created_at / expires_at | timestamptz  | Y        | Download expires                                                |

*Every export of personal data. \[Source: Track 12, page 20, Section Safe-export rules\]*

## 21.21 monthly_summary

| **Field**                                             | **Type**              | **Req.** | **Validation / constraint**            |
|-------------------------------------------------------|-----------------------|----------|----------------------------------------|
| summary_id                                            | uuid                  | Y        | System                                 |
| center_id / student_id / month                        | uuid / uuid / char(7) | Y        | \-                                     |
| attended_days / sessions / total_minutes / unresolved | int                   | Y        | Attended day per BR-ATT-036 (OQ-020)   |
| revision / generated_at                               | int / timestamptz     | Y        | Higher revision after late corrections |
| schema_version                                        | text                  | Y        | e.g. attendance.summary.v1             |

*Per-student monthly figures to help staff fill the AB Report by hand. \[Source: Track 18, page 27-29, Section Attendance summaries\] \[Source: Track 12, page 33-35, Section RR-19\]*

## 21.22 outbox

| **Field**                   | **Type**    | **Req.** | **Validation / constraint**    |
|-----------------------------|-------------|----------|--------------------------------|
| outbox_id                   | uuid        | Y        | System                         |
| event_type / schema_version | text        | Y        | attendance.event.v1            |
| payload                     | jsonb       | Y        | IDs and times only             |
| created_at / delivered_at   | timestamptz | Y / N    | delivered_at null in phase one |

*Session opened/closed/corrected messages written in the same transaction; not delivered in phase one. \[Source: Track 16, page 15-16, Section Event processing\] \[Source: Track 18, page 19-21, Section Outbox\]*

## 21.23 idempotency_key

| **Field**                        | **Type**            | **Req.** | **Validation / constraint** |
|----------------------------------|---------------------|----------|-----------------------------|
| key                              | uuid                | Y        | Equals station event ID     |
| principal                        | uuid                | Y        | Device or user              |
| fingerprint                      | bytea               | Y        | Hash of payload             |
| result / created_at / expires_at | jsonb / timestamptz | Y        | \-                          |

*Stored results of scan submissions for safe retries. \[Source: Track 18, page 19-21, Section Idempotency\]*

## 21.24 station_local_store (IndexedDB)

| **Field**                                                    | **Type** | **Req.** | **Validation / constraint**                       |
|--------------------------------------------------------------|----------|----------|---------------------------------------------------|
| outbox\[scan envelope\]                                      | object   | Y        | Written with durability 'strict' before feedback  |
| roster\[value_hash, student_id, short_display_name, status\] | object   | Y        | Own center only; refreshed every 15 min online    |
| persistence_granted                                          | boolean  | Y        | navigator.storage.persist() result shown to staff |

*On the station only: outbox of scans not yet acknowledged and the minimal roster. \[Source: Track 20, page 17-19, Section Option B\] \[Source: Track 16, page 22-23, Section Offline sync\]*

# 22. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                                                                  | **Priority** | **Owner** | **Due**                    |
|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|----------------------------|
| OQ-001 | What machine-readable code, if any, is printed on BKL Math and English worksheets: symbology, content, who prints it, and does it identify the student or only the worksheet? | Critical     | BKL       | Phase 0 (discovery week 1) |
| OQ-011 | Is attendance recorded per visit or per program (does the AB Report need per-subject attendance)?                                                                             | High         | BKL       | Before build freeze        |
| OQ-013 | Which student statuses does BKL use (active, inactive, withdrawn, suspended) and how should each affect check-in?                                                             | Medium       | BKL       | Before build freeze        |
| OQ-016 | How long must attendance records, audit logs, rejected scans and backups be kept, and when are they deleted?                                                                  | High         | BKL       | Before production          |
| OQ-019 | May a student attend another center (visit) and how are transfers handled?                                                                                                    | Medium       | BKL       | Before production          |
| OQ-026 | Where will the first student list come from (IMS export or spreadsheet), and can BKL share an anonymised sample?                                                              | High         | BKL       | Phase 0                    |
| OQ-028 | Which student fields does BKL need, which must not be stored, and what is the BKL student number format?                                                                      | Medium       | BKL       | Before design sign-off     |
| OQ-048 | Should historical attendance from record books be migrated?                                                                                                                   | Low          | BKL       | Before contract            |

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                                    | **Sections cited**                                                                                                                                                                            |
|------------|----------------------------------------------------------------------------------------------------|--------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                                 | 2 Phase one scope                                                                                                                                                                             |
| Track 8    | Student Information and Enrollment Lifecycle Research (Claude, 1 Dec 2026, 51 pp)                  | 1, 12, 6-7, 12-14, 15-16, 50-51                                    | Not yet in DB; Status lifecycle; Attendance unit; Defaults; Mandatory items; Enrolment; Credential; Import                                                                                    |
| Track 9    | Attendance Workflow and Business Rules Research (Claude, 1 Dec 2026, 81 pp)                        | 3-6, 23-24, 28-30, 45-61, 78-80                                    | Record contents; Catalogue; Terms; BR-ATT-027; D9                                                                                                                                             |
| Track 12   | Reporting, Dashboard and Operational Analytics Research (Claude, 1 Dec 2026, 46 pp)                | 20, 45, 33-35                                                      | Data entities; Safe-export rules; RR-19                                                                                                                                                       |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 13-14                                                              | Correction data                                                                                                                                                                               |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 19-21                                                              | Envelope                                                                                                                                                                                      |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 14, 15-16, 22-23, 29-30                                            | IMS readiness; Device enrolment; Event processing; Offline sync                                                                                                                               |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 6, 12, 25, 45, 1-2, 6-10, 12-13, 28-31, 31-33, 34-36, 38-39, 39-41 | Exec; Not event sourcing; Decisions; Identifier patterns; Code states; Raw scan; Duration; Correction; Ledger protection; Duplicates; Integrity rules; Volumes; One scan one transaction; Law |
| Track 18   | API and Future IMS Integration Research (Claude, 1 Dec 2026, 45 pp)                                | 8-10, 19-21, 27-29                                                 | Identifiers; Attendance summaries; Outbox; Idempotency                                                                                                                                        |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 16-19, 19-20, 21-22, 53-55                                         | Worksheet identifier; Roles; Decision F; Authentication                                                                                                                                       |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 17-19                                                         | Executive summary; Option B                                                                                                                                                                   |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4, 1-2                                                             | 6 Rules for the documents; 2 Legal timeline; 5 Open items                                                                                                                                     |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                                   | **Source**                         |
|-------------------------------------|----------------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                              | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                               | Brief Part 7                       |
| AB Report                           | Monthly report in IMS where a center updates relevant student status information for the previous month.                         | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                           | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                            | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                                | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                        | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                               | Brief Part 7                       |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                         | Brief Part 7                       |
| Duplicate Scan                      | Repeated scan or event that must not create an incorrect additional attendance event.                                            | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                            | Brief Part 7; Track 7 CF-01        |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001).        | Track 25 B1; Track 15 p.3-4        |
| Scan event                          | Immutable record of one scan attempt (raw value, capture time, station, unique event ID, outcome).                               | Track 9 p.3-6; Track 17 p.6-10     |
| Attendance event                    | Validated arrival or departure derived from a scan or a staff entry.                                                             | Track 17 p.6-10                    |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                               | Track 9 p.24-26                    |
| Corrected / Needs review            | Session flags. Corrected = changed by a correction record; Needs review = requires staff attention.                              | Track 9 p.24-26                    |
| Ignored repeat                      | Scan within a guard window that creates no attendance event but is logged and visible to staff.                                  | Track 9 p.3-6                      |
| Debounce                            | Capture-side suppression of the same code at the same station within about 2 seconds (provisional).                              | Track 9 BR-ATT-016; Track 25 s.3   |
| Attendance day                      | Center-local date (Asia/Dhaka) of the arrival.                                                                                   | Track 9 BR-ATT-030                 |
| Scanning station                    | Child-facing kiosk: a Chromium browser app in full-screen kiosk mode on a center PC with a USB scanner.                          | Track 16 p.14; Track 13 p.1        |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                      | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).               | Track 22 p.34 (NIST)               |
| PDPA 2026                           | Personal Data Protection Act 2026 (Act No. 63 of 2026), Bangladesh. Section numbers are 'to verify' and require counsel review.  | Track 25 s.2 and s.6               |
| Data fiduciary / processor          | Under PDPA 2026, the controller of personal data (likely BKL and/or franchisee) and the party processing on its behalf (Nimikh). | Track 19 p.32-37; Track 17 p.34-36 |
| HQ                                  | BKL head office.                                                                                                                 | Track 19 p.19                      |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                    | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                 | Track 16 p.17                      |
| UUIDv7                              | Time-ordered universally unique identifier used for internal IDs and event IDs.                                                  | Track 18 p.1-2; Track 17 p.31-33   |
