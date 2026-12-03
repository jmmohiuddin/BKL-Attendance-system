<!-- SOURCE: BKL-DOC-014_Data-Dictionary-and-Data-Governance.docx | Drive ID: 1Nn81IGTAKKsexpIgCzb0KgEb9_QKOwV5 | Link: https://drive.google.com/file/d/1Nn81IGTAKKsexpIgCzb0KgEb9_QKOwV5/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Data Dictionary and Data Governance**

BKL-DOC-014

*Defines every entity and field, sensitivity, ownership, access, retention, correction and deletion.*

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

| Document ID                        | BKL-DOC-014                                                                                                  |
|------------------------------------|--------------------------------------------------------------------------------------------------------------|
| Title                              | Data Dictionary and Data Governance                                                                          |
| Version                            | 1.0                                                                                                          |
| Status                             | Issued for BKL review                                                                                        |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                  |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                     |
| Project                            | BKL Student Attendance System                                                                                |
| Date                               | 1 December 2026                                                                                              |
| Document owner (role)              | Nimikh Database Architect with BKL data owner                                                                |
| Intended audience                  | Nimikh engineering, BKL data owners                                                                          |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                |
| Approval status                    | Not yet approved by BKL                                                                                      |
| Research tracks (required mapping) | Track 6, Track 8, Track 17, Track 19, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict.  |
| Related documents                  | BKL-DOC-013, BKL-DOC-017, BKL-DOC-046, BKL-DOC-050                                                           |
| File names                         | BKL-DOC-014_Data-Dictionary-and-Data-Governance.docx and BKL-DOC-014_Data-Dictionary-and-Data-Governance.pdf |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**                            | **Status**                          |
|-----------------------|-----------------------------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Database Architect with BKL data owner | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                                     | Pending sign-off                    |
| BKL approver          | Named by BKL                                  | Not yet approved by BKL             |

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

**2. Entity catalogue**

**3. Field definitions**

> 3.1 center
>
> 3.2 program
>
> 3.3 student
>
> 3.4 student_center_assignment
>
> 3.5 program_enrollment
>
> 3.6 scan_credential
>
> 3.7 credential_assignment
>
> 3.8 external_identifier
>
> 3.9 staff_user
>
> 3.10 role_assignment
>
> 3.11 device
>
> 3.12 raw_scan_event
>
> 3.13 attendance_event
>
> 3.14 attendance_session
>
> 3.15 correction
>
> 3.16 reporting_period
>
> 3.17 audit_event
>
> 3.18 configuration
>
> 3.19 import_batch
>
> 3.20 export_log
>
> 3.21 monthly_summary
>
> 3.22 outbox
>
> 3.23 idempotency_key
>
> 3.24 station_local_store (IndexedDB)

**4. Data types**

**5. Required/optional status**

**6. Validation**

> 6.1 Import validation (FR-092 to FR-095)

**7. Relationships**

**8. Data ownership**

**9. Sensitivity classification**

**10. Access permissions**

**11. Retention**

**12. Correction**

**13. Deletion**

**14. Data quality**

**15. External mapping**

**16. Governance responsibilities**

**17. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Defines every entity and field, sensitivity, ownership, access, retention, correction and deletion. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** Entity catalogue and field-level data dictionary (24 entities, 153 field groups), with types, required status, validation, relationships, ownership, sensitivity, access, retention, correction, deletion, data quality, external mapping and governance responsibilities. Each field has a stated purpose.

**Audience.** Nimikh engineering, BKL data owners. **Owner role.** Nimikh Database Architect with BKL data owner.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Entity catalogue

| **Entity**                      | **Layer** | **Owner**                                   | **Retention**                                                                          | **Sources**                                                                                                            |
|---------------------------------|-----------|---------------------------------------------|----------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------|
| center                          | Reference | BKL HQ                                      | Life of system                                                                         | *\[Source: Track 17, page 6-10, Section Entities\]* *\[Source: Track 12, page 45, Section Data entities\]*             |
| program                         | Reference | BKL HQ                                      | Life of system                                                                         | *\[Source: Track 8, page 1, Section Defaults\]*                                                                        |
| student                         | Reference | BKL (data fiduciary); center staff maintain | Per BKL retention (OQ-016); anonymise on approved erasure                              | *\[Source: Track 8, page 6-7, Section Mandatory items\]* *\[Source: Track 17, page 12, Section Student fields\]*       |
| student_center_assignment       | Reference | BKL HQ (transfers); center lead             | As student                                                                             | *\[Source: Track 8, page 12-14, Section Status lifecycle\]* *\[Source: Track 17, page 6-10, Section Assignment\]*      |
| program_enrollment              | Reference | Center lead                                 | As student                                                                             | *\[Source: Track 8, page 6-7, Section Enrolment\]*                                                                     |
| scan_credential                 | Reference | BKL (issuance rules); center lead           | Never deleted while referenced                                                         | *\[Source: Track 17, page 12-13, Section Identifier patterns\]* *\[Source: Track 8, page 50-51, Section Credential\]*  |
| credential_assignment           | Reference | Center lead                                 | As credential                                                                          | *\[Source: Track 17, page 6-10, Section Code assignment history\]*                                                     |
| external_identifier             | Reference | BKL HQ                                      | Mappings never deleted; superseded                                                     | *\[Source: Track 18, page 8-10, Section Identifiers\]* *\[Source: Track 16, page 29-30, Section IMS readiness\]*       |
| staff_user                      | Reference | BKL HQ administrator                        | Retained for audit after deactivation                                                  | *\[Source: Track 19, page 16-19, Section Authentication\]*                                                             |
| role_assignment                 | Reference | BKL HQ administrator                        | Kept for audit                                                                         | *\[Source: Track 19, page 19-20, Section Roles\]*                                                                      |
| device                          | Reference | Center lead / Technical Administrator       | Kept for audit                                                                         | *\[Source: Track 16, page 14, Section Device enrolment\]* *\[Source: Track 17, page 6-10, Section Device\]*            |
| raw_scan_event                  | Evidence  | System                                      | Per BKL; rejected scans shorter (OQ-016)                                               | *\[Source: Track 17, page 6-10, Section Raw scan\]* *\[Source: Track 15, page 19-21, Section Envelope\]*               |
| attendance_event                | Evidence  | System; staff via corrections               | Per BKL (placeholder 3 years online, CNF-27)                                           | *\[Source: Track 17, page 6-10, Section Attendance event\]* *\[Source: Track 9, page 23-24, Section Record contents\]* |
| attendance_session              | Derived   | System                                      | As attendance events                                                                   | *\[Source: Track 17, page 6-10, Section Session\]* *\[Source: Track 9, page 3-6, Section Terms\]*                      |
| correction                      | Evidence  | Center lead; HQ approver                    | As attendance events                                                                   | *\[Source: Track 9, page 28-30, Section Catalogue\]* *\[Source: Track 14, page 13-14, Section Correction data\]*       |
| reporting_period                | Reference | Center lead; BKL HQ                         | Life of system                                                                         | *\[Source: Track 9, page 45-61, Section BR-ATT-027\]* *\[Source: Track 9, page 78-80, Section D9\]*                    |
| audit_event                     | Audit     | System; read-only for all                   | At least as long as the records it explains; 5 years proposed pending counsel (CNF-13) | *\[Source: Track 19, page 53-55, Section Decision F\]* *\[Source: Track 17, page 25, Section Ledger protection\]*      |
| configuration                   | Reference | BKL (values); Nimikh (mechanism)            | All versions kept                                                                      | *\[Source: Track 17, page 6-10, Section System configuration\]*                                                        |
| import_batch                    | Reference | HQ Administrator                            | Batch metadata kept; source file per DOC-046                                           | *\[Source: Track 8, page 15-16, Section Import\]* *\[Source: Track 17, page 6-10, Section Import batch\]*              |
| export_log                      | Audit     | System                                      | At least 1 year (access-log proposal)                                                  | *\[Source: Track 12, page 20, Section Safe-export rules\]*                                                             |
| monthly_summary                 | Derived   | System                                      | As attendance                                                                          | *\[Source: Track 18, page 27-29, Section Attendance summaries\]* *\[Source: Track 12, page 33-35, Section RR-19\]*     |
| outbox                          | Evidence  | System                                      | Short (delivery later)                                                                 | *\[Source: Track 16, page 15-16, Section Event processing\]* *\[Source: Track 18, page 19-21, Section Outbox\]*        |
| idempotency_key                 | Technical | System                                      | 24-72 h (provisional)                                                                  | *\[Source: Track 18, page 19-21, Section Idempotency\]*                                                                |
| station_local_store (IndexedDB) | Edge      | System                                      | Until server acknowledgement (sent events kept 7 days for resend)                      | *\[Source: Track 20, page 17-19, Section Option B\]* *\[Source: Track 16, page 22-23, Section Offline sync\]*          |

# 3. Field definitions

Each table below lists every field with its data type, whether it is required, its validation, its purpose and its sensitivity class.

## 3.1 center

| **Field**                         | **Type**          | **Req.** | **Validation**                                                | **Purpose**                                                    | **Class** |
|-----------------------------------|-------------------|----------|---------------------------------------------------------------|----------------------------------------------------------------|-----------|
| center_id                         | uuid              | Y        | System-generated; immutable                                   | Internal key                                                   | Internal  |
| center_code                       | text(16)          | Y        | Unique; upper-case letters/digits; separate from any IMS code | Human-readable center reference used in exports and file names | Internal  |
| name                              | text(120)         | Y        | 1-120 chars; Bangla or English                                | Name shown to staff                                            | Internal  |
| time_zone                         | text              | Y        | IANA zone; default Asia/Dhaka                                 | Derives business date and local display time                   | Internal  |
| status                            | enum              | Y        | active \| inactive                                            | Inactive centers accept no scans                               | Internal  |
| created_at / updated_at / version | timestamptz / int | Y        | System                                                        | Change metadata (DATA-020)                                     | Internal  |

## 3.2 program

| **Field**    | **Type** | **Req.** | **Validation**             | **Purpose**             | **Class** |
|--------------|----------|----------|----------------------------|-------------------------|-----------|
| program_id   | uuid     | Y        | System                     | Internal key            | Internal  |
| program_code | text(16) | Y        | Unique, e.g. MATH, ENGLISH | Stable code for exports | Internal  |
| name         | text(60) | Y        | \-                         | Display                 | Internal  |

## 3.3 student

| **Field**                                      | **Type**                 | **Req.** | **Validation**                                                                  | **Purpose**                                                 | **Class**            |
|------------------------------------------------|--------------------------|----------|---------------------------------------------------------------------------------|-------------------------------------------------------------|----------------------|
| student_id                                     | uuid (v7)                | Y        | System-generated; never editable, printed, reused or replaced by the IMS number | Permanent internal identity                                 | Confidential - child |
| display_name                                   | text(120)                | Y        | 1-120 chars; Bangla and/or English as entered; no forced transliteration        | Name shown to staff                                         | Confidential - child |
| display_name_alt                               | text(120)                | N        | Second script if BKL records both                                               | Search in either script                                     | Confidential - child |
| short_display_name                             | text(20)                 | Y        | 1-20 chars; approved by center lead                                             | Only personal data the station may show, about 3 s (CNF-09) | Confidential - child |
| student_number                                 | text(32)                 | N        | Format per OQ-028; not a key; unique per issuing system while active            | BKL student number for staff search and exports             | Confidential - child |
| status                                         | enum                     | Y        | Active \| Inactive \| Withdrawn \| Merged (system only)                         | Only Active students can scan (FR-059)                      | Confidential         |
| inactive_reason                                | enum                     | N        | Pick list approved by BKL (OQ-013)                                              | Why a student is inactive                                   | Confidential         |
| merged_into                                    | uuid                     | N        | System only; points to surviving student                                        | Logical merge keeps both histories                          | Confidential         |
| consent_reference                              | text(80)                 | Cond.    | Required before scanning if BKL approves PRV-002                                | Where BKL holds the guardian consent (not a scanned copy)   | Confidential         |
| source                                         | enum                     | Y        | manual \| import:\<batch_id\>                                                   | Record provenance                                           | Internal             |
| created_by / created_at / updated_at / version | uuid / timestamptz / int | Y        | System                                                                          | Provenance and change metadata                              | Internal             |

## 3.4 student_center_assignment

| **Field**             | **Type** | **Req.** | **Validation**                                               | **Purpose**      | **Class**            |
|-----------------------|----------|----------|--------------------------------------------------------------|------------------|----------------------|
| assignment_id         | uuid     | Y        | System                                                       | Key              | Internal             |
| student_id            | uuid FK  | Y        | \-                                                           | Student          | Confidential - child |
| center_id             | uuid FK  | Y        | \-                                                           | Home center      | Internal             |
| valid_from / valid_to | date     | Y / N    | At most one open assignment per student (to confirm, OQ-019) | Effective dating | Confidential         |
| reason                | text(80) | N        | \-                                                           | Transfer reason  | Confidential         |
| created_by            | uuid FK  | Y        | \-                                                           | Who              | Confidential         |

## 3.5 program_enrollment

| **Field**             | **Type** | **Req.** | **Validation**          | **Purpose**                                                               | **Class**            |
|-----------------------|----------|----------|-------------------------|---------------------------------------------------------------------------|----------------------|
| enrollment_id         | uuid     | Y        | System                  | Key                                                                       | Internal             |
| student_id            | uuid FK  | Y        | \-                      | Student                                                                   | Confidential - child |
| program_id            | uuid FK  | Y        | \-                      | Program                                                                   | Internal             |
| center_id             | uuid FK  | Y        | \-                      | Center                                                                    | Internal             |
| start_date / end_date | date     | Y / N    | end_date \>= start_date | At least one active enrollment at the scanning center is required to scan | Confidential         |
| status                | enum     | Y        | active \| ended         | \-                                                                        | Confidential         |

## 3.6 scan_credential

| **Field**     | **Type**    | **Req.** | **Validation**                                                                   | **Purpose**                               | **Class**    |
|---------------|-------------|----------|----------------------------------------------------------------------------------|-------------------------------------------|--------------|
| credential_id | uuid        | Y        | System                                                                           | Key                                       | Internal     |
| value_hash    | bytea       | Y        | Salted hash; UNIQUE for all time                                                 | Lookup without exposing the value in logs | Restricted   |
| value         | text(64)    | Y        | Configured pattern; stored encrypted at rest; shown masked except to center lead | The code itself (bearer credential)       | Restricted   |
| kind          | enum        | Y        | worksheet_code \| student_card                                                   | Which carrier (OQ-001)                    | Internal     |
| status        | enum        | Y        | Registered \| Active \| Suspended \| Revoked \| Retired (FR-065)                 | Only Active resolves                      | Confidential |
| created_at    | timestamptz | Y        | System                                                                           | \-                                        | Internal     |

## 3.7 credential_assignment

| **Field**             | **Type**    | **Req.** | **Validation**                        | **Purpose**      | **Class**            |
|-----------------------|-------------|----------|---------------------------------------|------------------|----------------------|
| assignment_id         | uuid        | Y        | System                                | Key              | Internal             |
| credential_id         | uuid FK     | Y        | \-                                    | Credential       | Restricted           |
| student_id            | uuid FK     | Y        | Never a different student once used   | Owner            | Confidential - child |
| valid_from / valid_to | timestamptz | Y / N    | No overlapping active assignment      | Effective dating | Confidential         |
| reason                | enum        | N        | Lost \| Damaged \| Replaced \| Issued | Why              | Confidential         |
| assigned_by           | uuid FK     | Y        | \-                                    | Who              | Confidential         |

## 3.8 external_identifier

| **Field**                 | **Type**           | **Req.** | **Validation**                      | **Purpose**               | **Class**            |
|---------------------------|--------------------|----------|-------------------------------------|---------------------------|----------------------|
| ext_id                    | uuid               | Y        | System                              | Key                       | Internal             |
| system                    | text(32)           | Y        | e.g. 'BKL-IMS' (name to confirm)    | Issuing system            | Internal             |
| external_value            | text(64)           | Y        | Unique per system while valid       | Identifier in that system | Confidential         |
| student_id                | uuid FK            | Y        | \-                                  | Student                   | Confidential - child |
| valid_from / valid_to     | date               | Y / N    | \-                                  | Effective dating          | Confidential         |
| verified_by / verified_at | uuid / timestamptz | Y        | Staff confirmation; no auto-linking | Trust                     | Confidential         |

## 3.9 staff_user

| **Field**             | **Type**    | **Req.** | **Validation**                                                                      | **Purpose**                    | **Class**    |
|-----------------------|-------------|----------|-------------------------------------------------------------------------------------|--------------------------------|--------------|
| user_id               | uuid        | Y        | System                                                                              | Key                            | Confidential |
| login                 | text(64)    | Y        | Unique                                                                              | Sign-in name                   | Confidential |
| display_name          | text(120)   | Y        | \-                                                                                  | Shown in audit and corrections | Confidential |
| password_hash         | text        | Y        | Argon2id (bcrypt fallback); 15+ chars without MFA, 8+ with MFA; breached-list check | Authentication                 | Restricted   |
| mfa_secret / passkeys | encrypted   | Cond.    | Required for HQ Admin, Technical Admin, exports                                     | Second factor                  | Restricted   |
| status                | enum        | Y        | active \| deactivated                                                               | Same-day deactivation          | Confidential |
| last_sign_in_at       | timestamptz | N        | \-                                                                                  | Access review                  | Confidential |

## 3.10 role_assignment

| **Field**             | **Type**    | **Req.** | **Validation**                                                                                     | **Purpose**                 | **Class**    |
|-----------------------|-------------|----------|----------------------------------------------------------------------------------------------------|-----------------------------|--------------|
| role_assignment_id    | uuid        | Y        | System                                                                                             | Key                         | Internal     |
| user_id               | uuid FK     | Y        | \-                                                                                                 | User                        | Confidential |
| role                  | enum        | Y        | Center Staff \| Center Lead \| HQ Viewer \| HQ Administrator \| Technical Administrator \| Auditor | Permissions (DEC-007)       | Confidential |
| center_id             | uuid FK     | Cond.    | Null only for HQ-wide roles                                                                        | Scope derived on the server | Confidential |
| valid_from / valid_to | timestamptz | Y / N    | \-                                                                                                 | Effective dating            | Confidential |
| granted_by            | uuid FK     | Y        | \-                                                                                                 | Who                         | Confidential |

## 3.11 device

| **Field**                                                      | **Type**                       | **Req.** | **Validation**                                    | **Purpose**           | **Class**  |
|----------------------------------------------------------------|--------------------------------|----------|---------------------------------------------------|-----------------------|------------|
| device_id                                                      | uuid                           | Y        | System                                            | Key                   | Internal   |
| center_id                                                      | uuid FK                        | Y        | One center only                                   | Scope                 | Internal   |
| label                                                          | text(40)                       | Y        | \-                                                | e.g. 'Front desk'     | Internal   |
| credential_hash                                                | text                           | Y        | Shown once at enrolment; stored hashed; revocable | Device authentication | Restricted |
| mode                                                           | enum                           | Y        | keyboard_wedge \| web_serial                      | Readiness semantics   | Internal   |
| status                                                         | enum                           | Y        | active \| revoked                                 | \-                    | Internal   |
| last_seen_at / last_clock_offset_s / app_version / queue_depth | timestamptz / int / text / int | N        | From heartbeat                                    | Fleet health          | Internal   |

## 3.12 raw_scan_event

| **Field**                 | **Type**    | **Req.** | **Validation**                                                                                                                       | **Purpose**                             | **Class**            |
|---------------------------|-------------|----------|--------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------|----------------------|
| scan_id                   | uuid (v7)   | Y        | Created at capture; UNIQUE (idempotency)                                                                                             | Event identity reused on retries        | Internal             |
| device_id / center_id     | uuid FK     | Y        | Must match the device's center                                                                                                       | Origin                                  | Internal             |
| credential_id             | uuid FK     | N        | Null when unknown                                                                                                                    | Resolved credential                     | Restricted           |
| value_masked              | text(8)     | Y        | Last 3 characters or salted hash only                                                                                                | Investigation without exposing the code | Restricted           |
| occurred_at               | timestamptz | Y        | Device clock with offset                                                                                                             | When the child scanned                  | Confidential - child |
| recorded_at / received_at | timestamptz | Y        | Station commit / server receipt                                                                                                      | Durability and sync evidence            | Confidential - child |
| sequence                  | bigint      | Y        | Per-station monotonic                                                                                                                | Ordering offline batches                | Internal             |
| outcome                   | enum        | Y        | arrival \| departure \| ignored_repeat \| unknown \| revoked \| inactive \| other_center \| checked_out_today \| suppressed \| error | Scan outcome (T9)                       | Confidential         |
| rule_config_version       | int         | Y        | \-                                                                                                                                   | Which settings decided the outcome      | Internal             |
| attendance_event_id       | uuid FK     | N        | Set when an event was created                                                                                                        | Link to interpretation                  | Confidential - child |

## 3.13 attendance_event

| **Field**              | **Type**    | **Req.** | **Validation**                                                  | **Purpose**                          | **Class**            |
|------------------------|-------------|----------|-----------------------------------------------------------------|--------------------------------------|----------------------|
| attendance_event_id    | uuid        | Y        | System                                                          | Key                                  | Internal             |
| student_id / center_id | uuid FK     | Y        | \-                                                              | Who and where                        | Confidential - child |
| type                   | enum        | Y        | arrival \| departure                                            | \-                                   | Confidential - child |
| effective_time         | timestamptz | Y        | Not in the future; within the attendance day for manual entries | Time used for sessions and durations | Confidential - child |
| source                 | enum        | Y        | scan \| staff \| paper \| system                                | Provenance shown on every view       | Confidential         |
| source_ref             | text(40)    | N        | Paper sheet or incident number for paper back-entry             | Traceability                         | Confidential         |
| status                 | enum        | Y        | effective \| voided \| superseded                               | Never deleted                        | Confidential         |
| scan_id                | uuid FK     | N        | Set for scans                                                   | Evidence link                        | Internal             |
| created_by             | uuid FK     | N        | Staff for manual entries                                        | Accountability                       | Confidential         |
| flags                  | text\[\]    | N        | manual, assisted, late_sync, clock_offset                       | Data quality                         | Confidential         |

## 3.14 attendance_session

| **Field**                             | **Type** | **Req.** | **Validation**                                                            | **Purpose**                                | **Class**            |
|---------------------------------------|----------|----------|---------------------------------------------------------------------------|--------------------------------------------|----------------------|
| session_id                            | uuid     | Y        | System                                                                    | Key                                        | Internal             |
| student_id / center_id                | uuid FK  | Y        | Partial UNIQUE: one Open session per student per center                   | \-                                         | Confidential - child |
| business_date                         | date     | Y        | Asia/Dhaka date of arrival                                                | Attendance day                             | Confidential - child |
| arrival_event_id / departure_event_id | uuid FK  | Y / N    | CHECK departure after arrival                                             | Pairing by student                         | Confidential - child |
| state                                 | enum     | Y        | Open \| Closed \| Incomplete \| Voided                                    | T9 states (UI may say 'visit', 'complete') | Confidential         |
| flags                                 | text\[\] | N        | corrected, manual, late_sync, presence_uncertain, changed_after_reporting | \-                                         | Confidential         |
| duration_seconds                      | int      | N        | \> 0; null unless Closed; shown in whole minutes rounded down             | Stay duration                              | Confidential - child |
| version                               | int      | Y        | Optimistic locking                                                        | Concurrent edits                           | Internal             |

## 3.15 correction

| **Field**                                   | **Type**                  | **Req.** | **Validation**                                                                                                              | **Purpose**             | **Class**            |
|---------------------------------------------|---------------------------|----------|-----------------------------------------------------------------------------------------------------------------------------|-------------------------|----------------------|
| correction_id                               | uuid                      | Y        | System                                                                                                                      | Key                     | Internal             |
| type                                        | enum                      | Y        | add_arrival \| add_departure \| void \| replace_time \| move_student \| convert_repeat \| reopen                            | Correction catalogue    | Confidential         |
| target_ids                                  | uuid\[\]                  | Y        | Existing events/sessions                                                                                                    | What is corrected       | Confidential         |
| before_value / after_value                  | jsonb                     | Y        | Server-copied original                                                                                                      | Before/after evidence   | Confidential - child |
| reason_code                                 | enum                      | Y        | Missed scan \| Forgot sheet \| Scanner down \| Wrong sheet used \| Duplicate scan \| Staff error \| Other (list per OQ-015) | Why                     | Confidential         |
| note                                        | text(200)                 | Cond.    | 10-200 chars; required for Other                                                                                            | Explanation             | Confidential         |
| actor_id                                    | uuid FK                   | Y        | Own login                                                                                                                   | Who                     | Confidential         |
| approval_status / approver_id / approved_at | enum / uuid / timestamptz | Y        | Not required \| Pending \| Approved \| Rejected; approver differs from actor                                                | Control                 | Confidential         |
| period_state                                | enum                      | Y        | open \| locked                                                                                                              | Changed after reporting | Confidential         |

## 3.16 reporting_period

| **Field**             | **Type**              | **Req.** | **Validation**                               | **Purpose**                                               | **Class**    |
|-----------------------|-----------------------|----------|----------------------------------------------|-----------------------------------------------------------|--------------|
| period_id             | uuid                  | Y        | System                                       | Key                                                       | Internal     |
| center_id / month     | uuid FK / char(7)     | Y        | Unique per center and month (YYYY-MM)        | Scope                                                     | Internal     |
| state                 | enum                  | Y        | open \| locked                               | Routes corrections to a locked month to approval (FR-051) | Internal     |
| locked_by / locked_at | uuid FK / timestamptz | N        | Set when a Center Lead or HQ locks the month | Accountability                                            | Confidential |

## 3.17 audit_event

| **Field**                           | **Type**      | **Req.** | **Validation**                         | **Purpose**     | **Class**    |
|-------------------------------------|---------------|----------|----------------------------------------|-----------------|--------------|
| audit_id / seq                      | uuid / bigint | Y        | Monotonic sequence                     | Order           | Internal     |
| actor_type / actor_id               | enum / uuid   | Y        | user \| device \| system               | Who             | Confidential |
| action                              | text(40)      | Y        | Catalogue of audited actions (FR-102)  | What            | Confidential |
| object_type / object_id / center_id | text / uuid   | Y        | \-                                     | On what         | Confidential |
| before_summary / after_summary      | jsonb         | N        | No secrets; minimal personal data      | Change          | Confidential |
| reason                              | text(200)     | N        | \-                                     | Why             | Confidential |
| occurred_at                         | timestamptz   | Y        | Server time                            | When            | Confidential |
| ip_or_device                        | text          | N        | \-                                     | Where from      | Confidential |
| prev_hash / hash                    | bytea         | Y        | SHA-256 chain; daily digest off-system | Tamper evidence | Internal     |

## 3.18 configuration

| **Field**      | **Type**    | **Req.** | **Validation**                                                                                                                                                   | **Purpose** | **Class**    |
|----------------|-------------|----------|------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------|--------------|
| config_id      | uuid        | Y        | System                                                                                                                                                           | Key         | Internal     |
| center_id      | uuid FK     | N        | Null = global default                                                                                                                                            | Scope       | Internal     |
| key            | text(60)    | Y        | e.g. arrival_guard_s, departure_guard_s, debounce_ms, multi_visit_policy, day_close_local, long_stay_min, silence_min, confirmation_mode, language_order, volume | Parameter   | Internal     |
| value          | jsonb       | Y        | Range-checked                                                                                                                                                    | Value       | Internal     |
| effective_from | timestamptz | Y        | \-                                                                                                                                                               | Versioning  | Internal     |
| changed_by     | uuid FK     | Y        | \-                                                                                                                                                               | Audit       | Confidential |

## 3.19 import_batch

| **Field**                                          | **Type**           | **Req.** | **Validation**                   | **Purpose**           | **Class**    |
|----------------------------------------------------|--------------------|----------|----------------------------------|-----------------------|--------------|
| batch_id                                           | uuid               | Y        | System                           | Key                   | Internal     |
| file_name / file_sha256                            | text / bytea       | Y        | \-                               | Which file            | Confidential |
| rows_total / rows_ok / rows_error / rows_duplicate | int                | Y        | \-                               | Reconciliation counts | Internal     |
| status                                             | enum               | Y        | dry_run \| committed \| reversed | Reversible batches    | Internal     |
| created_by / created_at                            | uuid / timestamptz | Y        | \-                               | Accountability        | Confidential |

## 3.20 export_log

| **Field**               | **Type**     | **Req.** | **Validation**                                                  | **Purpose**  | **Class**    |
|-------------------------|--------------|----------|-----------------------------------------------------------------|--------------|--------------|
| export_id               | uuid         | Y        | System                                                          | Key          | Internal     |
| user_id                 | uuid FK      | Y        | \-                                                              | Who          | Confidential |
| report / filters        | text / jsonb | Y        | \-                                                              | What         | Confidential |
| row_count               | int          | Y        | \-                                                              | How much     | Internal     |
| file_name               | text         | Y        | Carries center, report, period and 'provisional' where relevant | Traceability | Internal     |
| created_at / expires_at | timestamptz  | Y        | Download expires                                                | \-           | Internal     |

## 3.21 monthly_summary

| **Field**                                             | **Type**              | **Req.** | **Validation**                         | **Purpose**     | **Class**            |
|-------------------------------------------------------|-----------------------|----------|----------------------------------------|-----------------|----------------------|
| summary_id                                            | uuid                  | Y        | System                                 | Key             | Internal             |
| center_id / student_id / month                        | uuid / uuid / char(7) | Y        | \-                                     | Scope           | Confidential - child |
| attended_days / sessions / total_minutes / unresolved | int                   | Y        | Attended day per BR-ATT-036 (OQ-020)   | Figures         | Confidential - child |
| revision / generated_at                               | int / timestamptz     | Y        | Higher revision after late corrections | Change tracking | Internal             |
| schema_version                                        | text                  | Y        | e.g. attendance.summary.v1             | Contract        | Internal             |

## 3.22 outbox

| **Field**                   | **Type**    | **Req.** | **Validation**                 | **Purpose** | **Class**            |
|-----------------------------|-------------|----------|--------------------------------|-------------|----------------------|
| outbox_id                   | uuid        | Y        | System                         | Key         | Internal             |
| event_type / schema_version | text        | Y        | attendance.event.v1            | Contract    | Internal             |
| payload                     | jsonb       | Y        | IDs and times only             | Body        | Confidential - child |
| created_at / delivered_at   | timestamptz | Y / N    | delivered_at null in phase one | \-          | Internal             |

## 3.23 idempotency_key

| **Field**                        | **Type**            | **Req.** | **Validation**          | **Purpose**              | **Class** |
|----------------------------------|---------------------|----------|-------------------------|--------------------------|-----------|
| key                              | uuid                | Y        | Equals station event ID | Retry identity           | Internal  |
| principal                        | uuid                | Y        | Device or user          | Scope                    | Internal  |
| fingerprint                      | bytea               | Y        | Hash of payload         | Mismatch detection (422) | Internal  |
| result / created_at / expires_at | jsonb / timestamptz | Y        | \-                      | Original response        | Internal  |

## 3.24 station_local_store (IndexedDB)

| **Field**                                                    | **Type** | **Req.** | **Validation**                                    | **Purpose**        | **Class**            |
|--------------------------------------------------------------|----------|----------|---------------------------------------------------|--------------------|----------------------|
| outbox\[scan envelope\]                                      | object   | Y        | Written with durability 'strict' before feedback  | Durable queue      | Confidential - child |
| roster\[value_hash, student_id, short_display_name, status\] | object   | Y        | Own center only; refreshed every 15 min online    | Offline resolution | Confidential - child |
| persistence_granted                                          | boolean  | Y        | navigator.storage.persist() result shown to staff | Eviction risk      | Internal             |

# 4. Data types

uuid (v7 where time-ordered), text(n) with maximum length, enum (documented open lists), date, timestamptz (UTC stored, Asia/Dhaka displayed), int/bigint, jsonb for before/after snapshots and configuration values, bytea for hashes. All text is UTF-8; Bangla is stored as entered *\[Source: Track 17, page 28-31, Section Timestamps\]*.

# 5. Required/optional status

Required fields are the minimum set: internal ID, display name, short display name, home center, at least one enrollment, status, and a consent reference if BKL activates the consent gate. Guardian contact, date of birth, photo, address, religion, health and fee data are not collected in phase one *\[Source: Track 8, page 7-8, Section Restricted\]* *\[Source: Track 19, page 21-22, Section Child privacy\]*.

# 6. Validation

- Names 1-120 characters in Bangla or English; short display name 1-20 characters.

- Import rejects files containing replacement characters ('?') and asks for CSV UTF-8 or .xlsx *\[Source: Track 8, page 15-16, Section Bangla encoding\]*.

- Credential value matches the configured pattern; uniqueness for all time.

- Correction note 10-200 characters; required for Other.

- Manual times not in the future and within the attendance day.

## 6.1 Import validation (FR-092 to FR-095)

Student import is a phase-one function. The data rules below apply to every import batch; the step-by-step procedure, column mapping, cleansing, duplicate handling, reconciliation and rollback are in DOC-046 *\[Source: Track 8, page 15-16, Section Import\]* *\[Source: Track 17, page 6-10, Section Import batch\]*.

| **ID** | **Title**                       | **Requirement**                                                                                                                                                                                                                                                                        | **Phase** | **Priority** |
|--------|---------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------|--------------|
| FR-092 | Template import                 | HQ shall import students from the Nimikh template in .xlsx or CSV UTF-8. Files whose encoding replaces Bangla characters are rejected. *\[Source: Track 8, page 15-16, Section Import\]* *\[Source: Track 8, page 50-51, Section Import decisions\]*                                   | P1        | Must         |
| FR-093 | Dry run and row-level errors    | Every import shall first run as a dry run showing row-level errors, duplicates and counts (preview of at least 500 rows) before commit. *\[Source: Track 8, page 50-51, Section Import decisions\]* *\[Source: Track 14, page 35-37, Section UX-STU-04\]*                              | P1        | Must         |
| FR-094 | Recorded and reversible batches | Each import shall be a batch with file name, hash, counts and errors, reversible as a whole; conflicting rows are rejected, never partially and silently imported. *\[Source: Track 17, page 6-10, Section Import batch\]* *\[Source: Track 8, page 50-51, Section Import decisions\]* | P1        | Must         |
| FR-095 | Import permissions              | Bulk import shall be limited to HQ Administrators (and Center Leads if BKL allows); center staff use single add and edit. *\[Source: Track 8, page 1-2, Section Defaults: hybrid ownership\]* *\[Source: Track 14, page 22-24, Section Role matrix\]*                                  | P1        | Must         |

# 7. Relationships

Relationships and cardinalities are defined in DOC-013 Section 3; every foreign key is enforced by the database.

# 8. Data ownership

| **Data**                            | **Owner (accountable)**            | **Maintainer**                                          | **Source**                                                      |
|-------------------------------------|------------------------------------|---------------------------------------------------------|-----------------------------------------------------------------|
| Centers, programs, credential rules | BKL HQ                             | BKL HQ                                                  | *\[Source: Track 8, page 1-2, Section Model C\]*                |
| Students and enrollments            | BKL (data fiduciary)               | Center staff in own center; HQ for transfers and merges | *\[Source: Track 8, page 1-2, Section Model C\]*                |
| Attendance evidence                 | BKL                                | System; staff by correction                             | *\[Source: Track 17, page 34-36, Section Fiduciary/processor\]* |
| Platform, backups, logs             | Nimikh as processor under contract | Nimikh                                                  | *\[Source: Track 19, page 47-48, Section RACI\]*                |

Nimikh is a data processor; BKL (and possibly franchisees) is the data fiduciary; a written data-processing agreement is required (OQ-010) *\[Source: Track 17, page 34-36, Section Law\]*.

# 9. Sensitivity classification

| **Class**            | **Examples**                                                    | **Handling**                                 |
|----------------------|-----------------------------------------------------------------|----------------------------------------------|
| Restricted           | Credentials, secrets, keys, backups, the database, code values  | Encrypted; named holders; never in logs      |
| Confidential - child | Student identity, attendance events, timestamps, present list   | Center scope; minimal display; export logged |
| Confidential         | Corrections, audit, staff accounts                              | Role-limited; read-only audit                |
| Internal             | Scanner status, configuration without secrets, aggregate counts | Staff of the center                          |

*Provisional mapping to the PDPA 2026 classification (section to verify); counsel to confirm \[Source: Track 19, page 4-5, Section Classification\] \[Source: Track 25, page 1-2, Section Legal timeline\]*

# 10. Access permissions

Role and center scope derived on the server; station credential reads only the minimal roster for its center; HQ Viewer aggregates only if approved; Technical Administrator reaches personal data only through logged, time-limited break-glass access *\[Source: Track 19, page 19-20, Section Roles\]*. Role matrix: DOC-008 and DOC-017.

# 11. Retention

Retention per entity is listed in the catalogue; numbers are placeholders until BKL and counsel decide (OQ-016). Track 6 noted that retention policy for raw scans and history must be set early *\[Source: Track 6, page 23-24, Section Decisions\]*.

# 12. Correction

Attendance data is corrected only through the correction workflow (DOC-005); student master data edits create audit entries with before/after values; access-request corrections are completed within 30 days *\[Source: Track 19, page 21-22, Section Rights\]*.

# 13. Deletion

No hard delete of students with attendance; approved erasure anonymises (name removed, internal ID kept) unless counsel requires full deletion; deletion propagates to replicas, caches and, on expiry, backups *\[Source: Track 17, page 34-36, Section Retention\]* *\[Source: Track 19, page 21-22, Section Erasure\]*.

# 14. Data quality

| **Rule**                                         | **Check**                                  |
|--------------------------------------------------|--------------------------------------------|
| Every visit has a state and a source             | Report columns; daily digest               |
| Missing times never filled                       | Incomplete state; Unresolved Visits report |
| Zero differs from no data                        | UI and exports                             |
| Percentages with numerator and denominator       | Report templates                           |
| Months with unresolved visits marked Provisional | Monthly summary                            |
| Duplicates in students                           | Duplicate check at entry and import        |

*\[Source: Track 12, page 23-26, Section DQ rules\]*

# 15. External mapping

Phase one stores no IMS mapping; the external_identifier table is designed and empty. The first realistic exchange is the monthly summary file (UC7) produced by the attendance system and used by staff *\[Source: Track 18, page 7-8, Section Use cases\]*.

# 16. Governance responsibilities

| **Activity**                         | **BKL HQ** | **Center**  | **Nimikh**             |
|--------------------------------------|------------|-------------|------------------------|
| Approve data fields and retention    | A, R       | I           | C                      |
| Collect consent and give notice      | A          | R           | I                      |
| Maintain students                    | A          | R           | I                      |
| Run imports                          | A, R       | C           | R (assist)             |
| Quarterly access review              | A, R       | C           | C                      |
| Execute deletion and retention jobs  | A          | \-          | R                      |
| Respond to data-subject requests     | A          | R (receive) | R (system)             |
| Breach notification to the Authority | A, R       | I           | R (inform within 24 h) |

*\[Source: Track 19, page 47-48, Section RACI\]*

# 17. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                                                | **Priority** | **Owner** | **Due**                           |
|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|-----------------------------------|
| OQ-010 | Who is the data fiduciary (BKL, franchisee or both), what guardian consent is needed, how is child attendance data classified, and may it be hosted abroad? | Critical     | BKL       | Before production data (Gate RG1) |
| OQ-013 | Which student statuses does BKL use (active, inactive, withdrawn, suspended) and how should each affect check-in?                                           | Medium       | BKL       | Before build freeze               |
| OQ-016 | How long must attendance records, audit logs, rejected scans and backups be kept, and when are they deleted?                                                | High         | BKL       | Before production                 |
| OQ-027 | Who maintains student data day to day (center staff or HQ), and should new students need HQ approval?                                                       | Medium       | BKL       | Before design sign-off            |
| OQ-028 | Which student fields does BKL need, which must not be stored, and what is the BKL student number format?                                                    | Medium       | BKL       | Before design sign-off            |
| OQ-029 | Do existing enrollment forms and notices cover digital attendance, and who collects new guardian consent if needed?                                         | Critical     | BKL       | Before production                 |

# References

| **Source** | **Title**                                                                                          | **Pages cited**                        | **Sections cited**                                                                                                                                                                                                      |
|------------|----------------------------------------------------------------------------------------------------|----------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                     | 2 Phase one scope                                                                                                                                                                                                       |
| Track 6    | Bangladesh Infrastructure, Hosting, Database and Compliance Research (Gemini, 31 Mar 2026, 24 pp)  | 23-24                                  | Decisions                                                                                                                                                                                                               |
| Track 8    | Student Information and Enrollment Lifecycle Research (Claude, 1 Dec 2026, 51 pp)                  | 1, 1-2, 6-7, 7-8, 12-14, 15-16, 50-51  | Defaults; Mandatory items; Status lifecycle; Enrolment; Credential; Import; Restricted; Bangla encoding; Import decisions; Defaults: hybrid ownership; Model C                                                          |
| Track 9    | Attendance Workflow and Business Rules Research (Claude, 1 Dec 2026, 81 pp)                        | 3-6, 23-24, 28-30, 45-61, 78-80        | Record contents; Terms; Catalogue; BR-ATT-027; D9                                                                                                                                                                       |
| Track 12   | Reporting, Dashboard and Operational Analytics Research (Claude, 1 Dec 2026, 46 pp)                | 20, 45, 23-26, 33-35                   | Data entities; Safe-export rules; RR-19; DQ rules                                                                                                                                                                       |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 13-14, 22-24, 35-37                    | Correction data; UX-STU-04; Role matrix                                                                                                                                                                                 |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 19-21                                  | Envelope                                                                                                                                                                                                                |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 14, 15-16, 22-23, 29-30                | IMS readiness; Device enrolment; Event processing; Offline sync                                                                                                                                                         |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 12, 25, 6-10, 12-13, 28-31, 34-36      | Entities; Student fields; Assignment; Identifier patterns; Code assignment history; Device; Raw scan; Attendance event; Session; Ledger protection; System configuration; Import batch; Timestamps; Fiduciary/processor |
| Track 18   | API and Future IMS Integration Research (Claude, 1 Dec 2026, 45 pp)                                | 7-8, 8-10, 19-21, 27-29                | Identifiers; Attendance summaries; Outbox; Idempotency; Use cases                                                                                                                                                       |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 4-5, 16-19, 19-20, 21-22, 47-48, 53-55 | Authentication; Roles; Decision F; Child privacy; RACI; Classification; Rights; Erasure                                                                                                                                 |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 17-19                             | Executive summary; Option B                                                                                                                                                                                             |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4, 1-2                                 | 6 Rules for the documents; Legal timeline; 5 Open items                                                                                                                                                                 |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                                   | **Source**                         |
|-------------------------------------|----------------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                              | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                               | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                           | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                            | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                                | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                        | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                               | Brief Part 7                       |
| Stay Duration                       | Calculated elapsed time between the arrival and departure of a Closed session; time on premises, not instructional time.         | Brief Part 7; Track 9 p.19         |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                         | Brief Part 7                       |
| Duplicate Scan                      | Repeated scan or event that must not create an incorrect additional attendance event.                                            | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                            | Brief Part 7; Track 7 CF-01        |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001).        | Track 25 B1; Track 15 p.3-4        |
| Attendance event                    | Validated arrival or departure derived from a scan or a staff entry.                                                             | Track 17 p.6-10                    |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                               | Track 9 p.24-26                    |
| Corrected / Needs review            | Session flags. Corrected = changed by a correction record; Needs review = requires staff attention.                              | Track 9 p.24-26                    |
| Debounce                            | Capture-side suppression of the same code at the same station within about 2 seconds (provisional).                              | Track 9 BR-ATT-016; Track 25 s.3   |
| Attendance day                      | Center-local date (Asia/Dhaka) of the arrival.                                                                                   | Track 9 BR-ATT-030                 |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                      | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).               | Track 22 p.34 (NIST)               |
| PDPA 2026                           | Personal Data Protection Act 2026 (Act No. 63 of 2026), Bangladesh. Section numbers are 'to verify' and require counsel review.  | Track 25 s.2 and s.6               |
| Data fiduciary / processor          | Under PDPA 2026, the controller of personal data (likely BKL and/or franchisee) and the party processing on its behalf (Nimikh). | Track 19 p.32-37; Track 17 p.34-36 |
| HQ                                  | BKL head office.                                                                                                                 | Track 19 p.19                      |
| Franchisee / owner-instructor       | Owner who runs a franchised center day to day and usually acts as instructor.                                                    | Track 23 p.3; Track 8 p.2          |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                    | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                 | Track 16 p.17                      |
