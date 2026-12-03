<!-- SOURCE: BKL-DOC-051_API-Consumer-and-Future-IMS-Integration-Guide.docx | Drive ID: 1XlMLPNABPdFBv6w0BikVd_QlKMnfyYWb | Link: https://drive.google.com/file/d/1XlMLPNABPdFBv6w0BikVd_QlKMnfyYWb/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**API Consumer and Future IMS Integration Guide**

BKL-DOC-051

*Guides consumers of the phase-one API and frames phase-two IMS integration without inventing IMS facts.*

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

| Document ID                        | BKL-DOC-051                                                                                                                      |
|------------------------------------|----------------------------------------------------------------------------------------------------------------------------------|
| Title                              | API Consumer and Future IMS Integration Guide                                                                                    |
| Version                            | 1.0                                                                                                                              |
| Status                             | Issued for BKL review                                                                                                            |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                      |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                         |
| Project                            | BKL Student Attendance System                                                                                                    |
| Date                               | 1 December 2026                                                                                                                  |
| Document owner (role)              | Nimikh API and Integration Architect                                                                                             |
| Intended audience                  | BKL IT, future integrators                                                                                                       |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                    |
| Approval status                    | Not yet approved by BKL                                                                                                          |
| Research tracks (required mapping) | Track 8, Track 16, Track 17, Track 18, Track 19, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict.           |
| Related documents                  | BKL-DOC-013, BKL-DOC-014, BKL-DOC-015, BKL-DOC-017, BKL-DOC-030, BKL-DOC-032                                                     |
| File names                         | BKL-DOC-051_API-Consumer-and-Future-IMS-Integration-Guide.docx and BKL-DOC-051_API-Consumer-and-Future-IMS-Integration-Guide.pdf |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**                   | **Status**                          |
|-----------------------|--------------------------------------|-------------------------------------|
| Nimikh document owner | Nimikh API and Integration Architect | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                            | Pending sign-off                    |
| BKL approver          | Named by BKL                         | Not yet approved by BKL             |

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

**2. Who consumes the API in phase one**

**3. Conventions every consumer must follow**

**4. Authentication for consumers**

**5. Idempotency and retries**

**6. Example consumer flows (illustrative)**

**7. Versioning and deprecation**

**8. Data handling rules for every consumer**

**9. Phase two: framing a future IMS integration**

> 9.1 What is known and what is not
>
> 9.2 Readiness levels
>
> 9.3 Candidate use cases
>
> 9.4 Identifiers and linking rules
>
> 9.5 Ownership models
>
> 9.6 Synchronization approaches
>
> 9.7 Future integration security (designed, not issued)
>
> 9.8 Conflict defaults
>
> 9.9 IMS discovery questionnaire
>
> 9.10 Integration risks
>
> 9.11 Not built in phase one

**10. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Guides consumers of the phase-one API and frames phase-two IMS integration without inventing IMS facts. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** A guide for anyone who calls the phase-one API (the staff web app, the scanning station, test tools) and a framing of phase-two IMS integration. DOC-015 is the contract: what each endpoint is. This guide is the consumer view: how to authenticate, retry, page, handle errors and versions safely, with illustrative flows. The second half frames IMS integration as a later, separately approved project. **Phase one does not connect to IMS. No IMS endpoint, field, format or credential is described as fact; every IMS statement is either sourced from the research or marked unknown.**

**Audience.** BKL IT, future integrators. **Owner role.** Nimikh API and Integration Architect.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Who consumes the API in phase one

| **Consumer**                     | **Credential**                             | **May do**                                                                | **May not do**                         | **Source**                                                                                                  |
|----------------------------------|--------------------------------------------|---------------------------------------------------------------------------|----------------------------------------|-------------------------------------------------------------------------------------------------------------|
| Staff web app (Bangla/English)   | Staff session (secure cookie), MFA by role | Everything a role allows, own centers only                                | Bypass role or center checks           | *\[Source: Track 18, page 16-17, Section Auth\]* *\[Source: Track 19, page 16-19, Section RBAC\]*           |
| Scanning station                 | Per-device credential bound to one center  | Submit scans, send heartbeat, fetch minimal roster for offline resolution | Read lists, history or student details | *\[Source: Track 19, page 16-19, Section Device auth\]* *\[Source: Track 16, page 14-15, Section Backend\]* |
| CI and test tools                | Test accounts in non-production only       | Contract tests against OpenAPI                                            | Touch production data                  | *\[Source: Track 18, page 14-16, Section Docs set\]*                                                        |
| External systems (IMS or others) | None issued in phase one                   | \-                                                                        | Any call                               | *\[Source: Track 18, page 1-2, Section Executive summary\]* DEC-013                                         |

Track 18 defines 'API-ready' as a future IMS integration being an added adapter rather than a rewrite; it does **not** mean IMS endpoints, webhooks, queues or sync jobs in phase one *\[Source: Track 18, page 1-2, Section Executive summary\]*. Track 8 states the same principle as 'IMS-ready, not IMS-dependent' *\[Source: Track 8, page 1-2, Section Default 5\]*.

# 3. Conventions every consumer must follow

| **Topic**      | **Convention**                                                                                                                           | **Source**                                                                                                          |
|----------------|------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------|
| Base path      | /api/v1 (major version in the URL); environment host names are set in DOC-024                                                            | *\[Source: Track 18, page 14-16, Section Versioning\]*                                                              |
| Spelling       | Paths and fields use 'center' (for example /centers/{id}/present). Track 18 wrote 'centres'; this set follows the Track 25 spelling rule | *\[Source: Track 25, page 4, Section Rules\]*                                                                       |
| Format         | JSON over HTTPS, UTF-8; Bangla text in names is stored and returned as Unicode                                                           | *\[Source: Track 18, page 1-2, Section Executive summary\]* *\[Source: Track 8, page 14-15, Section Bangla input\]* |
| Identifiers    | UUIDv7 for students, events, sessions and corrections; never the worksheet code or an IMS number                                         | *\[Source: Track 18, page 8-10, Section Identifiers\]* *\[Source: Track 17, page 31-33, Section Event ID\]*         |
| Time           | occurred_at with explicit +06:00 offset; recorded_at in UTC (Z); business date in Asia/Dhaka; server time is the record                  | *\[Source: Track 17, page 28-31, Section Timestamps\]* *\[Source: Track 18, page 19-21, Section Event shape\]*      |
| Pagination     | Cursor-based; limit default 50, maximum 200; stable order (occurred_at, id)                                                              | DOC-015                                                                                                             |
| Errors         | application/problem+json (RFC 9457) with type, title, status, detail, instance; no stack traces                                          | *\[Source: Track 18, page 23-24, Section Errors\]*                                                                  |
| Enumerations   | Documented as open: ignore unknown values rather than fail                                                                               | *\[Source: Track 18, page 14-16, Section Versioning\]*                                                              |
| Unknown fields | Tolerate new fields in responses (additive changes are allowed within v1)                                                                | *\[Source: Track 18, page 14-16, Section Versioning\]*                                                              |
| Contract       | openapi.yaml in the repository, validated against the running API in CI; OpenAPI 3.1 or 3.2 as recorded in the SDD                       | *\[Source: Track 18, page 14-16, Section Docs set\]*                                                                |

# 4. Authentication for consumers

- Staff: sign in once; the session is a secure, HttpOnly, SameSite cookie; send the CSRF token on state-changing calls; idle sessions lock after 15 minutes; sessions of a deactivated user end within 1 minute *\[Source: Track 19, page 53-55, Section Decision O\]*.

- Station: the credential is issued once during enrolment by a Center Lead or HQ Administrator, shown once, stored hashed on the server, scoped to one center and revocable; the station never holds a staff session *\[Source: Track 19, page 16-19, Section Device auth\]*.

- Track 18 also allowed the station to read a minimal present list; Track 19's stricter rule is followed: submit and status only, plus a minimal code-to-short-name roster cache for offline use (CNF-11) *\[Source: Track 18, page 16-17, Section Kiosk device\]* *\[Source: Track 19, page 16-19, Section Device auth\]*.

# 5. Idempotency and retries

The station creates an event ID (UUIDv7) at the moment of capture and sends it as the Idempotency-Key. Retry only on network errors and 5xx responses, with backoff, and never change the payload under the same key *\[Source: Track 16, page 14-15, Section Retry\]* *\[Source: Track 18, page 19-21, Section Idempotency\]*.

| **Response**                    | **Meaning**                                           | **Consumer action**                       |
|---------------------------------|-------------------------------------------------------|-------------------------------------------|
| 200 / 201                       | Processed (or the original result for a repeated key) | Mark the queued event as sent             |
| 200 with outcome ignored_repeat | Business duplicate inside a guard window              | Mark sent; not an error                   |
| 409 request-in-progress         | The original request is still processing              | Retry later with the same key             |
| 422 idempotency-key-mismatch    | Same key, different payload                           | Stop; raise an alert (client bug)         |
| 400 idempotency-key-required    | Key missing                                           | Client bug                                |
| 429 rate-limited + Retry-After  | Too many requests                                     | Wait for Retry-After                      |
| 500 / 503                       | Server fault                                          | Keep queued; retry with backoff, same key |

*\[Source: Track 18, page 19-21, Section Idempotency\] \[Source: Track 18, page 23-24, Section Errors\]*

The IETF Idempotency-Key draft (revision 09, 21 Nov 2026) is guidance, not a standard; keys are kept 24-72 hours (provisional, set in the SDD) *\[Source: Track 17, page 31-33, Section IETF draft\]*.

# 6. Example consumer flows (illustrative)

Values below are placeholders, not BKL data; field lists follow DOC-015.

### Flow 1: station submits a scan while online

| **Request**      | POST /api/v1/scans Idempotency-Key: 0192f0c1-... {event_id: '0192f0c1-...', station_id: '...', occurred_at: '2026-12-01T16:02:11+06:00', sequence: 1841, value: '\<scanned value\>'}                  |
|------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Response**     | 200 {outcome: 'arrival', display: {family: 'youre_in', short_name: '\<if allowed\>'}, recorded_at: '2026-12-01T10:02:11.482Z'}                                                                        |
| **Station rule** | Show the result only after the local durable save and the server result; otherwise keep it queued and follow the offline rule (DOC-044) *\[Source: Track 16, page 15-16, Section Event processing\]*. |

### Flow 2: station drains its queue after an outage

| **Behaviour**   | Send oldest first in batches with backoff; a restart mid-queue resumes from the durable outbox; duplicates are marked sent; unknown results go to the station sync log; large clock offsets are flagged *\[Source: Track 16, page 22-23, Section Offline sync\]*. |
|-----------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Server rule** | Rules are re-run centrally in occurred-at and sequence order; local results are provisional; conflicts are stored as 'needs review', not rejected *\[Source: Track 17, page 33-34, Section Offline sync\]*.                                                       |

### Flow 3: staff screen keeps the present list live

| **Calls** | GET /api/v1/centers/{id}/present, then GET /api/v1/centers/{id}/stream (Server-Sent Events) with Last-Event-ID on reconnect; refetch the full list after any reconnect; 5 s polling fallback (DEC-015) *\[Source: Track 16, page 17, Section Live updates\]*. |
|-----------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

### Flow 4: correction and approval

| **Calls** | POST /api/v1/corrections {session_id, type, corrected_value, reason_code, note}; approvers list GET /api/v1/corrections?status=pending and POST /corrections/{id}/approval or /rejection; no self-approval where a two-person rule applies *\[Source: Track 18, page 27-29, Section Resources\]*. |
|-----------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

### Flow 5: monthly summary for the AB Report step

| **Calls** | GET /api/v1/attendance-summaries?center_id=...&month=2026-11 returns per student: days_present, total_minutes, revision, generated_at; POST /api/v1/exports creates a logged, expiring file *\[Source: Track 18, page 27-29, Section Attendance summaries\]*. |
|-----------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Rule**  | A month with unresolved visits is labelled provisional; a correction after export creates a higher revision and the export ledger shows 'changed after export' *\[Source: Track 18, page 21-23, Section Conflicts\]*.                                         |

# 7. Versioning and deprecation

- Within v1 only additive changes; breaking changes go to /api/v2, run side by side *\[Source: Track 18, page 14-16, Section Versioning\]*.

- Retirement is announced with Deprecation (RFC 9745) and Sunset (RFC 8594) headers and a Link rel='deprecation'; these rules bind formally once an external credential is issued.

- Events and export files carry schema_version (for example attendance.event.v1).

- The server accepts the previous station event format for at least two releases, so stations can update gradually *\[Source: Track 22, page 6-7, Section Release rules\]*.

# 8. Data handling rules for every consumer

- Request and keep only what the role needs; the station receives the result family and short display name only *\[Source: Track 18, page 25-27, Section Privacy\]*.

- Never log names or full code values; log request IDs, user or device IDs and center IDs *\[Source: Track 18, page 23-24, Section Monitoring\]*.

- Exports are role-gated, logged and expire; downloaded files are the receiving person's responsibility under BKL policy.

- Treat any data from an external system as untrusted input (OWASP API10) *\[Source: Track 18, page 25-27, Section OWASP mapping\]*.

# 9. Phase two: framing a future IMS integration

| **Boundary:** Everything from here on is **Future - not built**. It records what the research found and what must be learned before any design. IMS documentation is excluded from phase-one pricing; paid discovery comes later *\[Source: Track 25, page 4, Section B10\]*. |
|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

## 9.1 What is known and what is not

| **Statement**                                                                                                                                                                                            | **Status**                                | **Source**                                                   |
|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------|--------------------------------------------------------------|
| Today the IMS receives attendance only as the monthly AB Report update in the following month                                                                                                            | Research finding                          | *\[Source: Track 18, page 2-4, Section Context\]*            |
| Nothing public describes IMS: its owner, API, formats or IDs                                                                                                                                             | Unknown                                   | *\[Source: Track 18, page 1-2, Section Biggest dependency\]* |
| BKL's website links a student 'Portal'; whether it is IMS is unknown                                                                                                                                     | Unknown                                   | *\[Source: Track 18, page 2-4, Section Context\]*            |
| 'My Centre' is Kumon Asia & Oceania's official instructor app (enrollment, student list with subject status, worksheets, orders; no attendance feature listed); whether BKL instructors use it is OQ-052 | Verified listing; BKL use unknown         | *\[Source: Track 25, page 3, Section G5 Kumon tools\]*       |
| 'Kumon PC' is a third-party iPad app at one Australian center where instructors scan student QR codes to sign in and out                                                                                 | Verified listing; shows the pattern works | *\[Source: Track 25, page 3, Section G5 Kumon tools\]*       |
| Kumon Connect is a tablet worksheet product, not attendance; whether it is used in Bangladesh is unknown                                                                                                 | Partly verified                           | *\[Source: Track 8, page 50, Section U16\]*                  |

## 9.2 Readiness levels

| **Level**                | **Meaning**                                                     | **Phase one**                |
|--------------------------|-----------------------------------------------------------------|------------------------------|
| 1 Internal service layer | Rules independent of UI and DB                                  | Build                        |
| 2 Internal HTTP API      | All UI actions use /api/v1                                      | Build                        |
| 3 Documented contract    | OpenAPI, stable names, one error format, pagination, changelog  | Build                        |
| 4 Authentication         | Staff and device auth; integration clients designed, not issued | Build (clients: design only) |
| 5 Event delivery         | Event IDs and append-only log kept; outbox rows written         | Defer delivery               |
| 6 IMS integration        | Adapter, mapping, sync                                          | Defer                        |

*\[Source: Track 18, page 4-5, Section Readiness levels\]*

## 9.3 Candidate use cases

| **UC** | **Use case**                                  | **Track 18 status**                |
|--------|-----------------------------------------------|------------------------------------|
| UC1    | Student master-data import                    | Plausible                          |
| UC2    | Student updates                               | Plausible                          |
| UC3    | Center sync                                   | Unconfirmed                        |
| UC4    | Program/enrollment sync                       | Unconfirmed                        |
| UC5    | External ID mapping                           | Required before any other          |
| UC6    | Attendance event export                       | Unconfirmed                        |
| UC7    | Attendance summary exchange for the AB Report | Plausible (today's manual process) |
| UC8    | Correction/audit sync                         | Plausible if UC6 or UC7            |
| UC9    | Deactivation                                  | Plausible                          |
| UC10   | Cross-center transfer                         | Unconfirmed                        |

*\[Source: Track 18, page 7-8, Section IMS use cases\]*

Lowest-risk first integration: the monthly attendance summary file (UC7), produced by the attendance system and uploaded or entered by staff into IMS. AB Report fields and deadline are unknown (OQ-014) *\[Source: Track 18, page 7-8, Section First integration\]*.

## 9.4 Identifiers and linking rules

| **Identifier**            | **Rule**                                                  |
|---------------------------|-----------------------------------------------------------|
| Internal student ID       | UUIDv7; never shown as a scan code; never reused          |
| Display student number    | Human-readable; not a key                                 |
| Worksheet or student code | Changes over time; stored in the credential table         |
| IMS / external ID         | Mapping table with validity dates; never deleted; audited |
| Center code               | Separate from any IMS center code                         |

*\[Source: Track 18, page 8-10, Section Five identifiers\] \[Source: Track 16, page 29-30, Section IMS readiness\]*

- First link: the system proposes candidates and staff confirm; no automatic linking; possible duplicates go to a review list and are never auto-merged *\[Source: Track 18, page 8-10, Section Linking\]*.

- A logical merge keeps the surviving ID with a 'merged into' pointer; events keep their original student ID; an external ID change adds a new mapping row and ends the old one.

- Phase one already stores: the external identifier table (empty), version numbers and last-modified times on every record, field-group ownership markers and soft delete only *\[Source: Track 8, page 50-51, Section Future\]*. Synchronization batch and IMS export-log tables are deferred *\[Source: Track 17, page 6-10, Section Deferred entities\]*.

## 9.5 Ownership models

| **Model**                          | **Description**                                                                                                                      | **Note**                                                |
|------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------|
| 1                                  | IMS masters identity                                                                                                                 | \-                                                      |
| 2                                  | Attendance system masters attendance                                                                                                 | \-                                                      |
| 3                                  | Shared by field or domain                                                                                                            | \-                                                      |
| 4                                  | Sync rules without a master                                                                                                          | Not recommended                                         |
| Candidate default (not a decision) | 1 + 2 through 3: IMS owns who the student is and enrollment; the attendance system owns scan credentials, attendance and corrections | Mirrors today; consistent with Track 8's hybrid Model C |

*\[Source: Track 18, page 10-11, Section Ownership models\] \[Source: Track 8, page 1-2, Section Model C\]*

## 9.6 Synchronization approaches

| **Approach**                        | **Use**             | **Recommendation**                                      |
|-------------------------------------|---------------------|---------------------------------------------------------|
| A File export                       | Phase one reporting | Build now (monthly summary CSV)                         |
| B Pull API / C Push API             | After IMS is known  | Decide in discovery                                     |
| D Synchronous IMS call at scan time | \-                  | Avoid: puts IMS in the child's failure path             |
| E Webhooks                          | Event delivery      | Only with a confirmed need; HMAC-SHA256 signing if used |
| F Message queue                     | Real-time feeds     | Only for a confirmed real-time need                     |

*\[Source: Track 18, page 18-19, Section Sync approaches\] \[Source: Track 6, page 17-18, Section IMS readiness\]*

When delivery is added: transactional outbox, at-least-once delivery with idempotent receivers keyed on event_id and revision, ordering by occurred_at, recorded_at and per-student sequence *\[Source: Track 18, page 19-21, Section Delivery\]* *\[Source: Track 16, page 29-30, Section Outbox\]*.

## 9.7 Future integration security (designed, not issued)

- OAuth 2.0 client credentials (RFC 6749) or a Nimikh-issued key; audience-restricted tokens per RFC 9700; least privilege; mTLS or private_key_jwt considered *\[Source: Track 18, page 16-17, Section Integration client\]*.

- Dormant scopes: students:read, students:write, identifiers:write, attendance:read, attendance.summary:read, centers:read. No integration scope may create or change attendance events.

- Credentials shown once, stored hashed, scoped to named centers (never 'all'), rotated (90 days proposed) and revocable; summaries rather than raw timestamps where possible *\[Source: Track 19, page 53-55, Section Decision I\]*.

- Threat T-20 (future API key) is scored 10 by Track 19; Nimikh issues credentials and BKL approves them *\[Source: Track 19, page 13-16, Section T-20\]* *\[Source: Track 19, page 47-48, Section RACI\]*.

## 9.8 Conflict defaults

| **Situation**                  | **Default**                                                                             |
|--------------------------------|-----------------------------------------------------------------------------------------|
| Student details differ         | Field owner wins; local changes flagged                                                 |
| Center differs                 | Accept and flag                                                                         |
| External status inactive       | No attendance written; staff override through a manual entry; flagged (Track 9/11 rule) |
| Corrected after export         | New revision; summaries regenerated; 'changed after export'                             |
| Deactivated with an open visit | Leave open; departure allowed; end-of-day flag                                          |
| Same event twice               | Idempotent                                                                              |
| Re-import                      | Skip existing external ID + revision; dry-run counts first                              |

*\[Source: Track 18, page 21-23, Section Conflicts\]*

## 9.9 IMS discovery questionnaire

Paraphrased from Track 18's 26 questions; Track 18 assigns each a priority (P1-P3) and recommends sending the questionnaire with the proposal *\[Source: Track 18, page 31-34, Section Questionnaire\]* *\[Source: Track 18, page 38-39, Section Recommendations\]*.

| **\#** | **Theme**  | **Question**                                                                    | **Answer (BKL)** |
|--------|------------|---------------------------------------------------------------------------------|------------------|
| Q1     | Ownership  | Who built IMS and who maintains it today?                                       |                  |
| Q2     | Ownership  | Is IMS operated by BKL in Bangladesh, or by Kumon regionally or globally?       |                  |
| Q3     | Technology | What technology and hosting does IMS use?                                       |                  |
| Q4     | Interfaces | Does IMS have an API?                                                           |                  |
| Q5     | Interfaces | Can IMS import or export files, and in which formats?                           |                  |
| Q6     | Interfaces | What authentication would an integration use?                                   |                  |
| Q7     | Interfaces | What network access is possible (internet, VPN, allow-lists)?                   |                  |
| Q8     | Data       | Which student fields does IMS hold?                                             |                  |
| Q9     | Data       | How are student IDs formed; are they unique and never reused?                   |                  |
| Q10    | Data       | Can IMS IDs be captured from day one in the attendance system?                  |                  |
| Q11    | Data       | How are centers identified, for franchise and BKL-run centers?                  |                  |
| Q12    | Data       | How are programs and enrollments represented?                                   |                  |
| Q13    | AB Report  | Which attendance fields does the AB Report need? Please share a blank template. |                  |
| Q14    | AB Report  | Does IMS store per-visit attendance or only monthly figures?                    |                  |
| Q15    | Codes      | Who generates worksheet codes, and does IMS know them?                          |                  |
| Q16    | Governance | Which system owns which data?                                                   |                  |
| Q17    | Governance | Who authorises an integration?                                                  |                  |
| Q18    | Operations | Are there rate limits?                                                          |                  |
| Q19    | Operations | Is there a sandbox or test environment?                                         |                  |
| Q20    | Operations | Who signs off integration testing?                                              |                  |
| Q21    | Legal      | Are there constraints on transferring data between systems or countries?        |                  |
| Q22    | Legal      | Which security policies apply to IMS integrations?                              |                  |
| Q23    | Legal      | Does guardian consent cover digital attendance and sharing with IMS?            |                  |
| Q24    | Support    | Who supports IMS and how are incidents handled?                                 |                  |
| Q25    | Change     | How much notice is given before IMS changes?                                    |                  |
| Q26    | AB Report  | When is the AB Report due, and how are late corrections handled?                |                  |

## 9.10 Integration risks

| **ID** | **Risk**                                                 | **Probability** | **Impact** |
|--------|----------------------------------------------------------|-----------------|------------|
| R1     | Wrong IMS link for a student                             | M               | H          |
| R2     | IMS has no API and no file import                        | M               | M          |
| R3     | IMS IDs change or are reused                             | Unknown         | H          |
| R4     | Corrections after the AB Report is filed never reach IMS | H               | M          |
| R5     | Over-built integration in phase one                      | M               | M          |
| R6     | Under-built foundations force a rewrite                  | M               | H          |
| R7     | Children's data exposed through an API or export         | L-M             | H          |
| R8     | Residency rule unclear                                   | M               | H          |
| R9     | Consent does not cover the integration                   | M               | H          |
| R10    | No IMS test environment                                  | M               | H          |
| R11    | IMS changes without notice                               | M               | M          |
| R12    | Station retries create duplicates (without idempotency)  | H               | M          |
| R13    | Station clock wrong                                      | M               | M          |
| R14    | Franchise roles unclear                                  | M               | H          |
| R15    | Integration ownership unclear                            | M               | M          |

*\[Source: Track 18, page 34-35, Section Integration risks\]*

## 9.11 Not built in phase one

No IMS adapter, external client, webhook, queue, change feed, sync scheduler, conflict engine or reconciliation job is built in phase one; OWASP API9 (improper inventory) is the reason no speculative endpoint is published *\[Source: Track 18, page 4-5, Section OWASP API9\]* *\[Source: Track 18, page 38-39, Section Recommendations\]*.

# 10. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                                                | **Priority** | **Owner** | **Due**                           |
|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|-----------------------------------|
| OQ-010 | Who is the data fiduciary (BKL, franchisee or both), what guardian consent is needed, how is child attendance data classified, and may it be hosted abroad? | Critical     | BKL       | Before production data (Gate RG1) |
| OQ-014 | What fields, format and deadline does the AB Report have, and how are late corrections handled?                                                             | High         | BKL       | Before build freeze               |
| OQ-026 | Where will the first student list come from (IMS export or spreadsheet), and can BKL share an anonymised sample?                                            | High         | BKL       | Phase 0                           |
| OQ-028 | Which student fields does BKL need, which must not be stored, and what is the BKL student number format?                                                    | Medium       | BKL       | Before design sign-off            |
| OQ-036 | Who built and operates IMS, does it have an API or file import, is there a test environment, and what are its student ID formats?                           | Medium       | BKL       | Phase 2 discovery                 |
| OQ-052 | Do BKL instructors use Kumon's 'My Centre' instructor app?                                                                                                  | Low          | BKL       | Phase 2 discovery                 |

**Related documents:** BKL-DOC-013 Database Design and Entity Relationship Document; BKL-DOC-014 Data Dictionary and Data Governance; BKL-DOC-015 API Specification; BKL-DOC-017 Security, Privacy and Child Protection Specification; BKL-DOC-030 Master Risk, Assumption, Dependency, Decision and Open-Question Register; BKL-DOC-032 BKL Requirement Clarification and Client Decision Pack.

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                                                                              | **Sections cited**                                                                                                                                                          |
|------------|----------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                                                                           | 2 Phase one scope                                                                                                                                                           |
| Track 6    | Bangladesh Infrastructure, Hosting, Database and Compliance Research (Gemini, 31 Mar 2026, 24 pp)  | 17-18                                                                                                        | IMS readiness                                                                                                                                                               |
| Track 8    | Student Information and Enrollment Lifecycle Research (Claude, 1 Dec 2026, 51 pp)                  | 50, 1-2, 14-15, 50-51                                                                                        | Default 5; Bangla input; U16; Future; Model C                                                                                                                               |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 17, 14-15, 15-16, 22-23, 29-30                                                                               | Backend; Retry; Event processing; Offline sync; Live updates; IMS readiness; Outbox                                                                                         |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 6-10, 28-31, 31-33, 33-34                                                                                    | Event ID; Timestamps; IETF draft; Offline sync; Deferred entities                                                                                                           |
| Track 18   | API and Future IMS Integration Research (Claude, 1 Dec 2026, 45 pp)                                | 1-2, 2-4, 4-5, 7-8, 8-10, 10-11, 14-16, 16-17, 18-19, 19-21, 21-23, 23-24, 25-27, 27-29, 31-34, 34-35, 38-39 | Auth; Docs set; Executive summary; Versioning; Identifiers; Event shape; Errors; Kiosk device; Idempotency; Resources; Attendance summaries; Conflicts; Privacy; Monitoring |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 13-16, 16-19, 47-48, 53-55                                                                                   | RBAC; Device auth; Decision O; Decision I; T-20; RACI                                                                                                                       |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2                                                                                                          | Executive summary                                                                                                                                                           |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 6-7                                                                                                          | Release rules                                                                                                                                                               |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 3, 4                                                                                                         | 6 Rules for the documents; Rules; B10; G5 Kumon tools; 5 Open items                                                                                                         |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                                              | **Source**                         |
|-------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                                         | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                                          | Brief Part 7                       |
| AB Report                           | Monthly report in IMS where a center updates relevant student status information for the previous month.                                    | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                                      | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                                       | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                                           | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                                   | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                                          | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                                       | Brief Part 7; Track 7 CF-01        |
| API-ready                           | Designed to support future integration through controlled interfaces without fundamental rebuilding; defined by five testable deliverables. | Brief Part 7; Track 24 p.16-17     |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001).                   | Track 25 B1; Track 15 p.3-4        |
| Scan credential                     | System record that maps one worksheet code value to one student while Active; a student may hold several.                                   | Track 8 p.50-51; Track 17 p.12-13  |
| Attendance event                    | Validated arrival or departure derived from a scan or a staff entry.                                                                        | Track 17 p.6-10                    |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                                          | Track 9 p.24-26                    |
| Corrected / Needs review            | Session flags. Corrected = changed by a correction record; Needs review = requires staff attention.                                         | Track 9 p.24-26                    |
| Scanning station                    | Child-facing kiosk: a Chromium browser app in full-screen kiosk mode on a center PC with a USB scanner.                                     | Track 16 p.14; Track 13 p.1        |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                                 | Track 16 p.22-23; Track 20 p.15-17 |
| Idempotency-Key                     | Request header carrying a unique key per scan so a retried request never creates a second record.                                           | Track 18 p.19-21; Track 17 p.31-33 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).                          | Track 22 p.34 (NIST)               |
| Data fiduciary / processor          | Under PDPA 2026, the controller of personal data (likely BKL and/or franchisee) and the party processing on its behalf (Nimikh).            | Track 19 p.32-37; Track 17 p.34-36 |
| HQ                                  | BKL head office.                                                                                                                            | Track 19 p.19                      |
| Franchisee / owner-instructor       | Owner who runs a franchised center day to day and usually acts as instructor.                                                               | Track 23 p.3; Track 8 p.2          |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                               | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                            | Track 16 p.17                      |
| UUIDv7                              | Time-ordered universally unique identifier used for internal IDs and event IDs.                                                             | Track 18 p.1-2; Track 17 p.31-33   |
