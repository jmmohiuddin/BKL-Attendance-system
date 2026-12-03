<!-- SOURCE: BKL-DOC-004_Software-Requirements-Specification-SRS.docx | Drive ID: 1RDqHFF2N9ozQxb_RPImy6xF0WWEPusYv | Link: https://drive.google.com/file/d/1RDqHFF2N9ozQxb_RPImy6xF0WWEPusYv/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Software Requirements Specification (SRS)**

BKL-DOC-004

*Translates the PRD into implementable and testable software specifications.*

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

| Document ID                        | BKL-DOC-004                                                                                                                                                                      |
|------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Software Requirements Specification (SRS)                                                                                                                                        |
| Version                            | 1.0                                                                                                                                                                              |
| Status                             | Issued for BKL review                                                                                                                                                            |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                                                      |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                                                         |
| Project                            | BKL Student Attendance System                                                                                                                                                    |
| Date                               | 1 December 2026                                                                                                                                                                  |
| Document owner (role)              | Nimikh Requirements Engineer                                                                                                                                                     |
| Intended audience                  | Nimikh engineering and QA, BKL IT                                                                                                                                                |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                                                    |
| Approval status                    | Not yet approved by BKL                                                                                                                                                          |
| Research tracks (required mapping) | Track 7, Track 8, Track 9, Track 10, Track 12, Track 15, Track 17, Track 18, Track 19, Track 20, Track 21, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-003, BKL-DOC-005, BKL-DOC-013, BKL-DOC-014, BKL-DOC-015, BKL-DOC-016, BKL-DOC-018, BKL-DOC-021                                                                           |
| File names                         | BKL-DOC-004_Software-Requirements-Specification-SRS.docx and BKL-DOC-004_Software-Requirements-Specification-SRS.pdf                                                             |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**           | **Status**                          |
|-----------------------|------------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Requirements Engineer | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                    | Pending sign-off                    |
| BKL approver          | Named by BKL                 | Not yet approved by BKL             |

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

**2. Scope and system context**

**3. User classes**

**4. System interfaces**

**5. Functional requirements**

**6. Business rules**

**7. Input/output requirements**

**8. Validation rules**

**9. State transitions**

**10. Data requirements**

**11. Error handling**

**12. Security requirements**

**13. Non-functional references**

**14. External interface requirements**

**15. System constraints**

**16. Acceptance criteria**

**17. Requirements traceability**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Translates the PRD into implementable and testable software specifications. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** Implementable and testable software specifications derived from DOC-003; this SRS does not repeat the PRD but adds interfaces, inputs, validation, states, data and error handling.

**Audience.** Nimikh engineering and QA, BKL IT. **Owner role.** Nimikh Requirements Engineer.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Scope and system context

The software comprises the station PWA (COMP-15), the staff web app and the central service (COMP-01 to COMP-14) with one PostgreSQL database *\[Source: Track 16, page 23-24, Section Components\]*. External actors: students (via scanner), staff, BKL HQ, Nimikh operations, off-site backup storage. IMS is outside the boundary in phase one *\[Source: Track 18, page 1-2, Section Executive summary\]*.

<img src="media/image1.png" style="width:5.51181in;height:3.43907in" />

*Figure 1. System context.*

Why this SRS exists: Track 7 judged the brief ready for a phased proposal but not for a PRD or SDD until worksheet inspection, a center observation and decisions on offline operation, head-office visibility and data classification are made; it counted 44 stated or implied requirements, 30 ambiguities (23 of them priority one) and 31 questions *\[Source: Track 7, page 1, Section Verdict and counts\]*. Each ambiguity that affects the software is either specified below with a provisional value or tracked as an open question (DOC-030).

| **Track 7 SDD decision**                   | **Where this SRS or the SDD settles it**                                  | **Status**                               |
|--------------------------------------------|---------------------------------------------------------------------------|------------------------------------------|
| Deployment and offline mode                | Central service + offline-tolerant station (DEC-001, DEC-004); SRS-OFF-01 | Proposed; offline depth OQ-004           |
| System of record and sync                  | Central PostgreSQL; station queue is a buffer only (SRS-SCN-03)           | Proposed                                 |
| Scanner mode                               | Keyboard wedge baseline, honest readiness (IF-01, BR-ATT-020)             | Proposed; OQ-007                         |
| Station platform and lock-down             | Browser kiosk on center PC (DOC-016, DOC-022)                             | Proposed; OQ-023                         |
| Hosting vs data classification             | DEC-009 provisional; counsel review                                       | Requires Bangladesh legal counsel review |
| Backup, restore and update                 | DOC-023; NFR-033 to NFR-044                                               | Proposed; OQ-033                         |
| API style, versioning, stable IDs          | /api/v1 REST, UUID identifiers (IF-02 to IF-06)                           | Proposed                                 |
| Authentication and multi-center separation | Individual accounts, center scoping (SEC-001 onward)                      | Proposed; OQ-012                         |
| Time sync and audit storage                | SRS-ATT-03, BR-ATT-029 to 031; append-only audit                          | Proposed                                 |

*\[Source: Track 7, page 48-50, Section SDD decisions\]*

# 3. User classes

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

# 4. System interfaces

| **Interface**         | **Between**                 | **Protocol / format**                                                               | **Specification** |
|-----------------------|-----------------------------|-------------------------------------------------------------------------------------|-------------------|
| IF-01 Scanner input   | USB scanner -\> station     | HID keyboard keystrokes + Enter suffix (baseline) or CDC/virtual-COM via Web Serial | DOC-016           |
| IF-02 Scan submission | Station -\> API             | HTTPS POST /api/v1/scans, JSON, Idempotency-Key header                              | DOC-015           |
| IF-03 Roster sync     | API -\> station             | HTTPS GET minimal roster (versioned)                                                | DOC-015           |
| IF-04 Heartbeat       | Station -\> API             | HTTPS POST /api/v1/devices/{id}/heartbeat every 60 s                                | DOC-015           |
| IF-05 Staff API       | Staff app -\> API           | HTTPS REST /api/v1, session cookie                                                  | DOC-015           |
| IF-06 Live stream     | API -\> staff app           | Server-Sent Events, Last-Event-ID; 5 s polling fallback                             | DOC-015           |
| IF-07 Database        | Service -\> PostgreSQL      | TLS on private network; module-owned schemas                                        | DOC-013           |
| IF-08 Backup          | Database -\> object storage | Encrypted dump, WAL archive                                                         | DOC-023           |
| IF-09 Export          | API -\> user                | CSV UTF-8 (xlsx later)                                                              | DOC-019           |

# 5. Functional requirements

Each PRD functional requirement is refined here into specification statements. The register is shared (same IDs); the following specifications add implementation detail *\[Source: Track 9, page 23-24, Section Record contents\]* *\[Source: Track 15, page 19-21, Section Pipeline\]*.

| **Spec**   | **Refines**      | **Specification**                                                                                                                                                                                                                                                                                                      |
|------------|------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| SRS-SCN-01 | FR-002, FR-003   | Station captures keystrokes at page level; buffers until terminator; discards partial frames after timeout and logs 'partial'; strips configured prefix/suffix; validates against the configured pattern (allowed characters, min/max length, check digit if any) *\[Source: Track 15, page 19-21, Section Pipeline\]* |
| SRS-SCN-02 | FR-004           | Envelope: event_id (UUIDv7 at capture), station_id, device_id or 'keyboard-wedge', device_time with offset, sequence number, raw value (held only on the station and in the raw scan record) *\[Source: Track 15, page 18-19, Section Multi-device\]*                                                                  |
| SRS-SCN-03 | FR-005, FR-006   | Write to IndexedDB with durability 'strict' before submit; wait up to 3 s for the server; on timeout keep queued and show success from the durable queue; if no durable store within 5 s show S9 *\[Source: Track 20, page 8-10, Section Rules\]* *\[Source: Track 13, page 12-13, Section S2\]*                       |
| SRS-ATT-01 | FR-013 to FR-024 | Server processes one scan per transaction: insert raw scan; resolve credential; lock student row; apply the interpretation order; insert attendance event; open/close session; insert outbox and audit rows; commit *\[Source: Track 17, page 31-33, Section One scan one transaction\]*                               |
| SRS-ATT-02 | FR-025           | Partial unique index guarantees at most one Open session per student per center *\[Source: Track 17, page 25-28, Section Partial unique index\]*                                                                                                                                                                       |
| SRS-ATT-03 | FR-029           | Store instants in UTC (timestamptz); derive attendance day as Asia/Dhaka date of arrival; display 12-hour times *\[Source: Track 17, page 28-31, Section Timestamps\]*                                                                                                                                                 |
| SRS-DSH-01 | FR-038           | Push events on SSE per center; client refetches the present list on reconnect; freshness thresholds 10 s / 30 s / 2 min *\[Source: Track 16, page 17, Section Live updates\]* *\[Source: Track 20, page 11-12, Section Freshness\]*                                                                                    |
| SRS-COR-01 | FR-048-050       | Correction write and audit write share one transaction; a correction fails if the audit write fails *\[Source: Track 21, page 18-20, Section INT-05\]*                                                                                                                                                                 |
| SRS-OFF-01 | FR-096-099       | Queue capacity at least 7 days, warn at 80%; roster refreshed at least every 15 min online; sync begins within 60 s of reconnection, oldest first, in batches *\[Source: Track 20, page 17-19, Section Option B requirements\]*                                                                                        |
| SRS-IMP-01 | FR-092-094       | Accept .xlsx and CSV UTF-8; reject files containing replacement characters; dry run produces row-level errors; commit as a recorded, reversible batch *\[Source: Track 8, page 15-16, Section Import\]*                                                                                                                |

The complete FR register with acceptance criteria is in DOC-003 and BKL-REG-002; it is not duplicated here.

# 6. Business rules

All 36 BR-ATT rules (DOC-005) are binding on the attendance engine; parameters are center configuration, not code constants *\[Source: Track 9, page 78-80, Section D2-D3\]*.

# 7. Input/output requirements

| **Input / output** | **Specification**                                                                                                                                                    |
|--------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Scan value         | Configured pattern only; maximum length enforced; control characters rejected; never echoed to the child screen *\[Source: Track 15, page 24-25, Section Security\]* |
| Staff free text    | Correction notes 10-200 characters; output-encoded everywhere *\[Source: Track 14, page 13-14, Section Correction UX\]*                                              |
| Times on screen    | '4:35 PM, 1 Dec 2026' (Asia/Dhaka) *\[Source: Track 14, page 30-31, Section Bangla/English\]*                                                                        |
| Times in exports   | ISO 8601 with offset; Latin digits *\[Source: Track 14, page 30-31, Section Bangla/English\]*                                                                        |
| Durations          | Whole minutes rounded down; totals from raw seconds *\[Source: Track 9, page 19, Section Duration\]*                                                                 |
| Exports            | CSV UTF-8 with BOM; formula-leading characters (=, +, -, @) neutralised *\[Source: Track 21, page 23-26, Section Security tests\]*                                   |
| Station output     | Four families; short display name only in S3/S4; no time, duration, code or ID *\[Source: Track 13, page 36-38, Section AC-17, AC-18\]*                              |

# 8. Validation rules

| **Rule** | **Validation**                                                                                                                               | **Error message (staff)**                           |
|----------|----------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------|
| VR-01    | Manual arrival time not in the future and within the attendance day *\[Source: Track 9, page 45-61, Section BR-ATT-021\]*                    | Time cannot be in the future.                       |
| VR-02    | Departure later than arrival (database CHECK) *\[Source: Track 17, page 31-33, Section Constraints\]*                                        | Departure must be after arrival.                    |
| VR-03    | No second Open session for the same student and center                                                                                       | This student is already checked in.                 |
| VR-04    | Correction reason required; note required for 'Other'                                                                                        | Choose a reason.                                    |
| VR-05    | Code value unique for all time *\[Source: Track 17, page 12-13, Section Code states\]*                                                       | This code is already used.                          |
| VR-06    | Student required fields: name, short display name, center, program, status *\[Source: Track 8, page 6-7, Section Mandatory items\]*          | Fill in the required fields.                        |
| VR-07    | Import file encoding UTF-8 and no replacement characters *\[Source: Track 8, page 15-16, Section Bangla encoding\]*                          | Bangla text is damaged; save as CSV UTF-8 or .xlsx. |
| VR-08    | Idempotency-Key present on scan submission; same key with different payload rejected *\[Source: Track 18, page 19-21, Section Idempotency\]* | (API: 400 / 422)                                    |

# 9. State transitions

<img src="media/image2.png" style="width:5.51181in;height:3.33218in" />

*Figure 2. Session state model.*

Valid and invalid transitions are specified in DOC-005; the station state machine S0-S12 is specified in DOC-007 and DOC-016 *\[Source: Track 9, page 28, Section Valid transitions\]* *\[Source: Track 13, page 12-13, Section States S0-S12\]*.

# 10. Data requirements

| **ID**   | **Title**                 | **Requirement**                                                                                                                                                                                                                                                                                                                                                    | **Phase** | **Basis**            | **Related**    | **Verification**         |
|----------|---------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------|----------------------|----------------|--------------------------|
| DATA-001 | Four data layers          | Reference data, evidence ledger, derived state and audit trail are kept separate. *\[Source: Track 17, page 1-2, Section Four layers\]*                                                                                                                                                                                                                            | P1        | Research-recommended | FR-013         | Schema review            |
| DATA-002 | Internal student ID       | Immutable UUIDv7, system-generated, never printed on worksheets, never reused, never the IMS number. *\[Source: Track 18, page 8-10, Section Identifiers\]* *\[Source: Track 17, page 1-2, Section Decisions\]*                                                                                                                                                    | P1        | Research-recommended | FR-057         | Schema review            |
| DATA-003 | Minimum student data      | Collect only display name, short display name, home center, enrollments, status, consent reference and optional BKL/IMS number. Do not collect photo, biometrics, national ID, address, health, religion or fee data in phase one. *\[Source: Track 8, page 6-8, Section Mandatory and restricted items\]* *\[Source: Track 17, page 12, Section Student fields\]* | P1        | Research-recommended | FR-057         | Data dictionary review   |
| DATA-004 | Credential entity         | Scan credential is its own entity with assignment history; value unique for all time; no overlapping active assignments. *\[Source: Track 17, page 12-13, Section Worksheet code\]* *\[Source: Track 8, page 50-51, Section Credential\]*                                                                                                                          | P1        | Research-recommended | FR-065         | Constraint tests         |
| DATA-005 | Raw scan event            | Event ID, station, center, value (or protected form), device time, recorded time, received time, sequence, outcome, resulting attendance event. *\[Source: Track 17, page 6-10, Section Raw scan\]* *\[Source: Track 9, page 23-24, Section Record contents\]*                                                                                                     | P1        | Research-recommended | FR-013, FR-004 | Schema review            |
| DATA-006 | Attendance event          | Arrival or departure; source scan/staff/system; status effective/voided/superseded; departure later than arrival. *\[Source: Track 17, page 6-10, Section Attendance event\]*                                                                                                                                                                                      | P1        | Research-recommended | FR-018, FR-020 | Constraint tests         |
| DATA-007 | Derived session           | Business date, arrival and departure references, state, flags, duration in seconds; rebuildable from events. *\[Source: Track 17, page 6-10, Section Session\]* *\[Source: Track 9, page 6-7, Section Views\]*                                                                                                                                                     | P1        | Research-recommended | FR-020         | Rebuild-and-compare test |
| DATA-008 | Correction record         | Type, reason code, note, actor, approval, before/after values, links to affected records. *\[Source: Track 17, page 6-10, Section Correction\]* *\[Source: Track 14, page 13-14, Section Required data\]*                                                                                                                                                          | P1        | Research-recommended | FR-048         | Schema review            |
| DATA-009 | Audit record              | Actor, action, object, before/after summary, time, device/IP, reason; written in the same transaction; hash-chained. *\[Source: Track 17, page 6-10, Section Audit\]* *\[Source: Track 19, page 53-55, Section Decision F\]*                                                                                                                                       | P1        | Research-recommended | FR-102         | Audit tests              |
| DATA-010 | Timestamps                | UTC timestamptz for occurred-at (device), captured-at, recorded-at, received-at, manual time and correction time; business date in Asia/Dhaka. *\[Source: Track 17, page 28-31, Section Timestamps\]*                                                                                                                                                              | P1        | Research-recommended | FR-028, FR-029 | Unit tests               |
| DATA-011 | Integrity constraints     | Partial unique index for one Open session per student per center; CHECK departure after arrival; UNIQUE event ID; UNIQUE credential value; one active assignment per credential. *\[Source: Track 17, page 31-33, Section Duplicates\]* *\[Source: Track 17, page 25-28, Section PostgreSQL\]*                                                                     | P1        | Research-recommended | FR-025         | Constraint tests         |
| DATA-012 | Insert-only ledger        | Application role has INSERT/SELECT only on scan events, attendance events, corrections and audit; triggers reject UPDATE/DELETE. *\[Source: Track 17, page 25, Section Ledger protection\]*                                                                                                                                                                        | P1        | Research-recommended | FR-048         | Database permission test |
| DATA-013 | Center scoping in data    | center_id on every business row; PostgreSQL row-level security as defence in depth. *\[Source: Track 16, page 19-21, Section Security\]* *\[Source: Track 19, page 53-55, Section Decision D\]*                                                                                                                                                                    | P1        | Research-recommended | FR-072         | Cross-center tests       |
| DATA-014 | External identifier table | (system, external value, student, valid from, valid to, verified by, date); empty in phase one. *\[Source: Track 16, page 29-30, Section IMS readiness\]* *\[Source: Track 18, page 8-10, Section Identifiers\]*                                                                                                                                                   | P1        | Research-recommended | FR-110         | Schema review            |
| DATA-015 | Import batch              | File name, file hash, row counts, error rows, created by, reversible flag. *\[Source: Track 17, page 6-10, Section Import batch\]*                                                                                                                                                                                                                                 | P1        | Research-recommended | FR-094         | Import tests             |
| DATA-016 | Versioned configuration   | Key, value, center, effective from, changed by; audited. *\[Source: Track 17, page 6-10, Section System configuration\]*                                                                                                                                                                                                                                           | P1        | Research-recommended | FR-069         | Audit tests              |
| DATA-017 | Device record             | Type, label, center, status, registered at, last seen, last clock offset, app version. *\[Source: Track 17, page 6-10, Section Device\]* *\[Source: Track 12, page 45, Section Data entities\]*                                                                                                                                                                    | P1        | Research-recommended | FR-083         | Schema review            |
| DATA-018 | Rejected scan log         | Minimal: time, station, reason, masked value or salted hash; shorter retention. *\[Source: Track 15, page 24-25, Section Data-minimising scan log\]* *\[Source: Track 9, page 45-61, Section BR-ATT-034\]*                                                                                                                                                         | P1        | Research-recommended | FR-087         | Log review               |
| DATA-019 | Retention configuration   | Retention set per data type by BKL; purge or anonymise jobs; placeholder 3 years online for attendance, audit at least 5 years pending counsel. *\[Source: Track 17, page 34-36, Section Retention\]* *\[Source: Track 24, page 34-36, Section A7\]*                                                                                                               | P1P       | Research-recommended | FR-113         | Job tests                |
| DATA-020 | Change metadata           | Version number and last-modified timestamp on every master record. *\[Source: Track 8, page 50-51, Section Future readiness\]*                                                                                                                                                                                                                                     | P1        | Research-recommended | \-             | Schema review            |
| DATA-021 | Export log                | Who, when, report, filters, row count, file name. *\[Source: Track 12, page 20, Section Safe-export rules\]*                                                                                                                                                                                                                                                       | P1        | Research-recommended | FR-089         | Export tests             |
| DATA-022 | Consent reference         | Reference to BKL's consent record per student (not a scanned copy). *\[Source: Track 8, page 6-7, Section Consent basis reference\]*                                                                                                                                                                                                                               | P1        | Research-recommended | FR-114         | Data check               |
| DATA-023 | Station local data        | Station stores only its outbox events and the minimal roster; no history; cleared on de-enrolment. *\[Source: Track 20, page 17-19, Section Option B requirements\]* *\[Source: Track 16, page 19-21, Section Local queue\]*                                                                                                                                       | P1        | Research-recommended | FR-096, FR-097 | Station inspection       |
| DATA-024 | Summary revisions         | Monthly summaries carry a revision number and generated-at time; regenerated after late corrections. *\[Source: Track 18, page 21-23, Section Corrected after export\]*                                                                                                                                                                                            | P1        | Research-recommended | FR-115         | Report tests             |

# 11. Error handling

Failure-mode principle: every scan is an immutable event, attendance is derived, the system never invents a time, and corrections are new attributed events *\[Source: Track 10, page 1, Section Principle\]*. Success is shown only after a durable commit; the station starts in scan mode, rebuilds the present list, retries idempotently with client event IDs, and runs a start-up integrity check that refuses 'Ready' when storage is unhealthy *\[Source: Track 10, page 58, Section Recovery\]*.

API errors use RFC 9457 problem details without stack traces; clients retry only network errors and 5xx with backoff, reusing the same Idempotency-Key *\[Source: Track 18, page 23-24, Section Errors\]* *\[Source: Track 16, page 14-15, Section Backend\]*.

| **Error type**              | **HTTP**           | **Station behaviour**           | **Staff behaviour**              |
|-----------------------------|--------------------|---------------------------------|----------------------------------|
| validation-error            | 400/422            | Ask-teacher family              | Inline message                   |
| unknown-credential          | 422                | Ask-teacher; no attendance      | Attention item with masked value |
| duplicate (repeat)          | 200 accepted:false | Already done                    | Shown in activity                |
| idempotency-key-mismatch    | 422                | Log and alert                   | \-                               |
| request-in-progress         | 409                | Retry later with same key       | \-                               |
| unauthenticated / forbidden | 401 / 403 or 404   | Station re-enrolment needed     | Sign in again                    |
| rate-limited                | 429 + Retry-After  | Back off                        | Back off                         |
| server-error                | 500/503            | Keep queued; retry with backoff | Banner                           |

| **Failure (Track 10 taxonomy)** | **Required system response**                                                                        | **Fallback step**                               |
|---------------------------------|-----------------------------------------------------------------------------------------------------|-------------------------------------------------|
| Scanner silent or unplugged     | Readiness shows last good scan; silence alert during operating hours; staff-assisted manual arrival | Spare scanner, then staff entry                 |
| Station PC restart or crash     | Auto-start into scan mode; present list rebuilt from server or durable queue                        | Alternative workstation                         |
| Internet loss                   | Queue durably; 'Saved on this computer' staff indicator; sync oldest first on reconnect             | Paper sheet if queue unavailable                |
| Power loss during a scan        | No success shown unless committed; UPS keeps PC and router up                                       | Paper sheet, back-entry within the BKL deadline |
| Storage unhealthy               | Integrity check fails; station refuses 'Ready' and shows S9                                         | Staff entry on staff app                        |
| Clock drift                     | Server time is the time of record; drift over 60 s flagged                                          | \-                                              |

*\[Source: Track 10, page 4-6, Section Failure taxonomy\] \[Source: Track 10, page 58, Section Fallback order\]*

# 12. Security requirements

| **ID**  | **Title**                                                 | **Requirement**                                                                                                                                                | **Phase** | **Basis**            | **Related**    | **Verification**             |
|---------|-----------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------|----------------------|----------------|------------------------------|
| SEC-001 | Kiosk mode in a separate OS account                       | Kiosk mode in a separate OS account. Track 19 phase-one control 1 (Essential). *\[Source: Track 19, page 39-42, Section MVP control 1\]*                       | P1        | Research-recommended | FR-012         | Security test plan (DOC-040) |
| SEC-002 | Device credential limited to submit scan and status       | Device credential limited to submit scan and status. Track 19 phase-one control 2 (Essential). *\[Source: Track 19, page 39-42, Section MVP control 2\]*       | P1        | Research-recommended | FR-078         | Security test plan (DOC-040) |
| SEC-003 | Minimal child display                                     | Minimal child display. Track 19 phase-one control 3 (Essential). *\[Source: Track 19, page 39-42, Section MVP control 3\]*                                     | P1        | Research-recommended | FR-032         | Security test plan (DOC-040) |
| SEC-004 | Strict scan input validation                              | Strict scan input validation. Track 19 phase-one control 4 (Essential). *\[Source: Track 19, page 39-42, Section MVP control 4\]*                              | P1        | Research-recommended | FR-003         | Security test plan (DOC-040) |
| SEC-005 | Opaque, revocable codes                                   | Opaque, revocable codes. Track 19 phase-one control 5 (Essential). *\[Source: Track 19, page 39-42, Section MVP control 5\]*                                   | P1        | Research-recommended | FR-068         | Security test plan (DOC-040) |
| SEC-006 | Server-side role and center checks                        | Server-side role and center checks. Track 19 phase-one control 6 (Essential). *\[Source: Track 19, page 39-42, Section MVP control 6\]*                        | P1        | Research-recommended | FR-072         | Security test plan (DOC-040) |
| SEC-007 | Idle timeout 15 min plus absolute limit                   | Idle timeout 15 min plus absolute limit. Track 19 phase-one control 7 (Essential). *\[Source: Track 19, page 39-42, Section MVP control 7\]*                   | P1        | Research-recommended | FR-074         | Security test plan (DOC-040) |
| SEC-008 | CSRF protection, output encoding, Content Security Policy | CSRF protection, output encoding, Content Security Policy. Track 19 phase-one control 8 (Essential). *\[Source: Track 19, page 39-42, Section MVP control 8\]* | P1        | Research-recommended | \-             | Security test plan (DOC-040) |
| SEC-009 | Export as a separate, scoped, logged permission           | Export as a separate, scoped, logged permission. Track 19 phase-one control 9 (Essential). *\[Source: Track 19, page 39-42, Section MVP control 9\]*           | P1        | Research-recommended | FR-089         | Security test plan (DOC-040) |
| SEC-010 | Individual accounts and NIST password rules               | Individual accounts and NIST password rules. Track 19 phase-one control 10 (Essential). *\[Source: Track 19, page 39-42, Section MVP control 10\]*             | P1        | Research-recommended | FR-071, FR-076 | Security test plan (DOC-040) |
| SEC-011 | MFA for HQ admin, technical admin and exports             | MFA for HQ admin, technical admin and exports. Track 19 phase-one control 11 (Essential). *\[Source: Track 19, page 39-42, Section MVP control 11\]*           | P1        | Research-recommended | FR-073         | Security test plan (DOC-040) |
| SEC-012 | Throttling and lockout                                    | Throttling and lockout. Track 19 phase-one control 12 (Essential). *\[Source: Track 19, page 39-42, Section MVP control 12\]*                                  | P1        | Research-recommended | \-             | Security test plan (DOC-040) |
| SEC-013 | Same-day deactivation and session revocation              | Same-day deactivation and session revocation. Track 19 phase-one control 13 (Essential). *\[Source: Track 19, page 39-42, Section MVP control 13\]*            | P1        | Research-recommended | FR-075         | Security test plan (DOC-040) |
| SEC-014 | MFA for all center leads                                  | MFA for all center leads. Track 19 phase-one control 14 (Important). *\[Source: Track 19, page 39-42, Section MVP control 14\]*                                | P1P       | Research-recommended | \-             | Security test plan (DOC-040) |
| SEC-015 | Append-only attendance events                             | Append-only attendance events. Track 19 phase-one control 15 (Essential). *\[Source: Track 19, page 39-42, Section MVP control 15\]*                           | P1        | Research-recommended | FR-048         | Security test plan (DOC-040) |
| SEC-016 | Idempotency and duplicate window                          | Idempotency and duplicate window. Track 19 phase-one control 16 (Essential). *\[Source: Track 19, page 39-42, Section MVP control 16\]*                        | P1        | Research-recommended | FR-024         | Security test plan (DOC-040) |

# 13. Non-functional references

All NFRs are in DOC-018. Mandated ones referenced by this SRS: NFR-011, NFR-012, NFR-017, NFR-024, NFR-028, NFR-032, NFR-055, NFR-098, NFR-006 *\[Source: Track 20, page 55-57, Section Handoff A\]*.

# 14. External interface requirements

Hardware: USB 2D scanner configured per DOC-016. Software: Chrome or Edge current and previous version; Windows 11 (Windows 10 only with paid ESU) *\[Source: Track 20, page 27-28, Section Compatibility\]*. Communications: outbound HTTPS 443 only; no inbound ports at centers *\[Source: Track 20, page 27-28, Section Compatibility\]*. Future: integration clients via OAuth 2.0 client credentials are designed, not issued *\[Source: Track 18, page 16-17, Section Auth\]*.

# 15. System constraints

- No IMS dependency at runtime *\[Source: Track 20, page 35-45, Section DUR-009\]*.

- Browser cannot see keyboard-mode scanners; Chrome WebHID refuses keyboard collections *\[Source: Track 15, page 1-2, Section Exec\]*.

- IndexedDB default durability is 'relaxed' since Chrome 121; 'strict' must be requested *\[Source: Track 20, page 1-2, Section Hidden constraints\]*.

- Persistent storage may not be granted; status must be shown *\[Source: Track 16, page 22-23, Section Offline sync\]*.

- Bangladesh UTC+6, no daylight saving through 2029 *\[Source: Track 17, page 28-31, Section Timestamps\]*.

- Architecture baseline fixed by the research audit: one central cloud system (modular monolith with PostgreSQL) plus an offline-tolerant scan station; no full database on center PCs; a companion agent only if the pilot shows a need *\[Source: Track 25, page 2-3, Section C5 Architecture\]*.

- Scanner status wording: keyboard-mode scanners show 'last scan received'; a true 'connected' indicator needs virtual-COM with Web Serial or a companion agent *\[Source: Track 25, page 2-3, Section C6\]*.

# 16. Acceptance criteria

Acceptance is by the test cases in DOC-021; UAT by BKL with role scripts in DOC-038 *\[Source: Track 21, page 42-43, Section UAT\]*.

# 17. Requirements traceability

Traceability runs BIZ -\> FR/BR-ATT -\> NFR/UX/DATA/API/HW/SEC/OPS -\> test case -\> evidence; maintained in DOC-021 and the master RTM BKL-REG-002 *\[Source: Track 21, page 31-33, Section RTM format\]*.

| **FR** | **BIZ** | **BR-ATT**                         | **Linked NFR/UX/DATA/API/SEC** | **Tests (first four)**                        |
|--------|---------|------------------------------------|--------------------------------|-----------------------------------------------|
| FR-001 | BIZ-007 | BR-ATT-005, BR-ATT-008             | UX-001, UX-002                 | TC-ARR-001                                    |
| FR-002 | BIZ-007 | \-                                 | HW-002                         | TC-INT-001                                    |
| FR-003 | BIZ-005 | BR-ATT-001                         | DATA-005                       | TC-UNK-002, TC-HW-014                         |
| FR-004 | BIZ-003 | BR-ATT-017                         | API-003, DATA-005              | TC-INT-002                                    |
| FR-005 | BIZ-003 | BR-ATT-018                         | UX-004, NFR-013                | TC-CHD-004, TC-INT-003, TC-RES-009            |
| FR-006 | BIZ-011 | BR-ATT-018, BR-ATT-032             | API-003, API-004               | TC-CHD-005, TC-RES-010                        |
| FR-007 | BIZ-007 | \-                                 | \-                             | TC-DUP-005, TC-HW-015                         |
| FR-008 | BIZ-003 | BR-ATT-019                         | NFR-024                        | TC-CHD-011, TC-HW-016, TC-E2E-006, TC-RES-003 |
| FR-009 | BIZ-007 | BR-ATT-020                         | \-                             | TC-HW-010                                     |
| FR-010 | BIZ-011 | BR-ATT-020                         | HW-016                         | TC-FR-001                                     |
| FR-011 | BIZ-007 | \-                                 | UX-001                         | TC-CHD-006                                    |
| FR-012 | BIZ-010 | \-                                 | SEC-001, SEC-002               | TC-CHD-010                                    |
| FR-013 | BIZ-003 | BR-ATT-034                         | DATA-005                       | TC-FR-002                                     |
| FR-014 | BIZ-005 | BR-ATT-001                         | UX-003                         | TC-UNK-001, TC-UNK-002, TC-E2E-003            |
| FR-015 | BIZ-005 | BR-ATT-002                         | \-                             | TC-UNK-003                                    |
| FR-016 | BIZ-005 | BR-ATT-003                         | \-                             | TC-UNK-004                                    |
| FR-017 | BIZ-005 | BR-ATT-004                         | \-                             | TC-UNK-005                                    |
| FR-018 | BIZ-001 | BR-ATT-005                         | \-                             | TC-ARR-001                                    |
| FR-019 | BIZ-003 | BR-ATT-007                         | \-                             | TC-DUP-001, TC-E2E-003                        |
| FR-020 | BIZ-001 | BR-ATT-008, BR-ATT-009, BR-ATT-012 | \-                             | TC-DEP-001, TC-DEP-002, TC-DEP-003            |
| FR-021 | BIZ-003 | BR-ATT-010                         | \-                             | TC-DUP-002                                    |
| FR-022 | BIZ-003 | BR-ATT-011                         | \-                             | TC-MVS-001, TC-MVS-002                        |
| FR-023 | BIZ-003 | BR-ATT-016                         | \-                             | TC-DUP-003, TC-HW-007                         |
| FR-024 | BIZ-003 | BR-ATT-017                         | API-004                        | TC-DUP-004, TC-DUP-006                        |
| FR-025 | BIZ-003 | BR-ATT-005                         | DATA-011                       | TC-DUP-005                                    |
| FR-026 | BIZ-003 | BR-ATT-014, BR-ATT-008             | \-                             | TC-DAY-003                                    |
| FR-027 | BIZ-003 | BR-ATT-013                         | \-                             | TC-FR-003                                     |
| FR-028 | BIZ-003 | BR-ATT-029, BR-ATT-031             | DATA-010                       | TC-TIM-002, TC-RES-015                        |
| FR-029 | BIZ-003 | BR-ATT-029, BR-ATT-030             | DATA-010                       | TC-DAY-002, TC-TIM-002                        |
| FR-030 | BIZ-003 | BR-ATT-033                         | \-                             | TC-FR-004                                     |
| FR-031 | BIZ-007 | BR-ATT-035                         | UX-001, UX-002                 | TC-CHD-001                                    |
| FR-032 | BIZ-010 | BR-ATT-035                         | UX-005, SEC-003                | TC-CHD-002                                    |
| FR-033 | BIZ-007 | BR-ATT-018                         | HW-002                         | TC-CHD-003                                    |
| FR-034 | BIZ-007 | \-                                 | \-                             | TC-CHD-012                                    |
| FR-035 | BIZ-003 | BR-ATT-018                         | \-                             | TC-CHD-004                                    |
| FR-036 | BIZ-002 | \-                                 | UX-010                         | TC-ARR-002, TC-STF-001                        |
| FR-037 | BIZ-002 | BR-ATT-006                         | \-                             | TC-ARR-002, TC-E2E-001                        |
| FR-038 | BIZ-002 | \-                                 | NFR-006, UX-012                | TC-STF-002, TC-INT-004                        |
| FR-039 | BIZ-002 | \-                                 | \-                             | TC-FR-005                                     |
| FR-040 | BIZ-002 | \-                                 | UX-010                         | TC-STF-001                                    |

*Extract (first 40 FRs); full matrix in BKL-REG-002.*

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                      | **Sections cited**                                                                                                                                                                                   |
|------------|----------------------------------------------------------------------------------------------------|------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                   | 2 Phase one scope                                                                                                                                                                                    |
| Track 2    | Stakeholder, User and Child Behaviour Research (Claude, 1 Dec 2026, 52 pp)                         | 1                                                    | Executive summary                                                                                                                                                                                    |
| Track 7    | Requirement Gap and Assumption Analysis (Claude, 1 Dec 2026, 52 pp)                                | 1, 48-50                                             | Verdict and counts; SDD decisions                                                                                                                                                                    |
| Track 8    | Student Information and Enrollment Lifecycle Research (Claude, 1 Dec 2026, 51 pp)                  | 6-7, 6-8, 15-16, 50-51                               | Import; Mandatory items; Bangla encoding; Mandatory and restricted items; Credential; Future readiness; Consent basis reference                                                                      |
| Track 9    | Attendance Workflow and Business Rules Research (Claude, 1 Dec 2026, 81 pp)                        | 19, 28, 6-7, 23-24, 45-61, 78-80                     | Record contents; D2-D3; Duration; BR-ATT-021; Valid transitions; Views; BR-ATT-034                                                                                                                   |
| Track 10   | Exception, Edge-Case and Failure-Mode Research (Claude, 1 Dec 2026, 60 pp)                         | 1, 58, 4-6                                           | Principle; Recovery; Failure taxonomy; Fallback order                                                                                                                                                |
| Track 12   | Reporting, Dashboard and Operational Analytics Research (Claude, 1 Dec 2026, 46 pp)                | 20, 45                                               | Data entities; Safe-export rules                                                                                                                                                                     |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 12-13, 36-38                                         | S2; AC-17, AC-18; States S0-S12                                                                                                                                                                      |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 22, 13-14, 30-31                                     | Role matrix; Correction UX; Bangla/English; Required data                                                                                                                                            |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 1-2, 18-19, 19-21, 24-25                             | Pipeline; Multi-device; Security; Data-minimising scan log; Exec                                                                                                                                     |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 17, 14-15, 19-21, 22-23, 23-24, 29-30                | Components; Live updates; Security; IMS readiness; Local queue; Backend; Offline sync                                                                                                                |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 12, 25, 1-2, 6-10, 12-13, 25-28, 28-31, 31-33, 34-36 | One scan one transaction; Partial unique index; Timestamps; Constraints; Code states; Four layers; Decisions; Student fields; Worksheet code; Raw scan; Attendance event; Session; Correction; Audit |
| Track 18   | API and Future IMS Integration Research (Claude, 1 Dec 2026, 45 pp)                                | 1-2, 8-10, 16-17, 19-21, 21-23, 23-24                | Executive summary; Idempotency; Identifiers; Corrected after export; Errors; Auth                                                                                                                    |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 16, 19, 39-42, 53-55                                 | Authentication; Roles; Decision F; Decision D; MVP control 1; MVP control 2; MVP control 3; MVP control 4; MVP control 5; MVP control 6; MVP control 7; MVP control 8; MVP control 9; MVP control 10 |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 8-10, 11-12, 17-19, 27-28, 35-45, 55-57         | Executive summary; Rules; Freshness; Option B requirements; Handoff A; Compatibility; DUR-009; Hidden constraints                                                                                    |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 18-20, 23-26, 31-33, 42-43                           | INT-05; Security tests; UAT; RTM format                                                                                                                                                              |
| Track 24   | Commercial Feasibility, Cost and Proposal Strategy (Claude, 1 Dec 2026 (prices checked), 48 pp)    | 34-36                                                | A7                                                                                                                                                                                                   |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4, 2-3                                               | 6 Rules for the documents; C5 Architecture; C6                                                                                                                                                       |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                                       | **Source**                         |
|-------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                                  | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                                   | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                               | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                                | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                                    | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                            | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                                   | Brief Part 7                       |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                             | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                                | Brief Part 7; Track 7 CF-01        |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001).            | Track 25 B1; Track 15 p.3-4        |
| Scan credential                     | System record that maps one worksheet code value to one student while Active; a student may hold several.                            | Track 8 p.50-51; Track 17 p.12-13  |
| Scan event                          | Immutable record of one scan attempt (raw value, capture time, station, unique event ID, outcome).                                   | Track 9 p.3-6; Track 17 p.6-10     |
| Attendance event                    | Validated arrival or departure derived from a scan or a staff entry.                                                                 | Track 17 p.6-10                    |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                                   | Track 9 p.24-26                    |
| Corrected / Needs review            | Session flags. Corrected = changed by a correction record; Needs review = requires staff attention.                                  | Track 9 p.24-26                    |
| Attendance day                      | Center-local date (Asia/Dhaka) of the arrival.                                                                                       | Track 9 BR-ATT-030                 |
| Scanning station                    | Child-facing kiosk: a Chromium browser app in full-screen kiosk mode on a center PC with a USB scanner.                              | Track 16 p.14; Track 13 p.1        |
| Keyboard-wedge (HID keyboard) mode  | Scanner mode in which a scan arrives as typed characters followed by Enter; a web page cannot see whether the scanner is plugged in. | Track 15 p.1-2; Track 22 p.12      |
| Companion agent                     | Optional small local program that reports scanner presence and station health; built only if the pilot shows a need.                 | Track 25 C5; Track 22 p.12-13      |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                          | Track 16 p.22-23; Track 20 p.15-17 |
| Idempotency-Key                     | Request header carrying a unique key per scan so a retried request never creates a second record.                                    | Track 18 p.19-21; Track 17 p.31-33 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).                   | Track 22 p.34 (NIST)               |
| HQ                                  | BKL head office.                                                                                                                     | Track 19 p.19                      |
| Franchisee / owner-instructor       | Owner who runs a franchised center day to day and usually acts as instructor.                                                        | Track 23 p.3; Track 8 p.2          |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                        | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                     | Track 16 p.17                      |
| UUIDv7                              | Time-ordered universally unique identifier used for internal IDs and event IDs.                                                      | Track 18 p.1-2; Track 17 p.31-33   |
| RTM                                 | Requirements Traceability Matrix.                                                                                                    | Brief Part 7                       |
