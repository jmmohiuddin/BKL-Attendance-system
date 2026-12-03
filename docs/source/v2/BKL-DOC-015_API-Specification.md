<!-- SOURCE: BKL-DOC-015_API-Specification.docx | Drive ID: 18HNG6Z85mP-3gtHnxUBXBdNt4GdBr_nA | Link: https://drive.google.com/file/d/18HNG6Z85mP-3gtHnxUBXBdNt4GdBr_nA/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**API Specification**

BKL-DOC-015

*Specifies the phase-one internal /api/v1 contract and distinguishes it from future integration concepts.*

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

| Document ID                        | BKL-DOC-015                                                                                                                              |
|------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | API Specification                                                                                                                        |
| Version                            | 1.0                                                                                                                                      |
| Status                             | Issued for BKL review                                                                                                                    |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                              |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                 |
| Project                            | BKL Student Attendance System                                                                                                            |
| Date                               | 1 December 2026                                                                                                                          |
| Document owner (role)              | Nimikh API and Integration Architect                                                                                                     |
| Intended audience                  | Nimikh engineering, BKL IT                                                                                                               |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                            |
| Approval status                    | Not yet approved by BKL                                                                                                                  |
| Research tracks (required mapping) | Track 7, Track 8, Track 9, Track 16, Track 17, Track 18, Track 19, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-004, BKL-DOC-011, BKL-DOC-013, BKL-DOC-017, BKL-DOC-051                                                                          |
| File names                         | BKL-DOC-015_API-Specification.docx and BKL-DOC-015_API-Specification.pdf                                                                 |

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

**2. API design principles**

**3. API readiness definition**

**4. Internal service interfaces**

**5. Resource inventory**

**6. Endpoint descriptions**

**7. Request/response contracts**

**8. Validation**

**9. Authentication**

**10. Authorization**

**11. Versioning**

**12. Pagination**

**13. Filtering**

**14. Error handling**

**15. Idempotency**

**16. Attendance event delivery**

**17. Audit**

**18. Integration boundaries**

**19. Future IMS synchronization**

**20. Security**

**21. Example requests/responses**

**22. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Specifies the phase-one internal /api/v1 contract and distinguishes it from future integration concepts. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** The phase-one API (/api/v1): principles, readiness definition, resources, endpoints, contracts, validation, authentication, authorization, versioning, pagination, filtering, errors, idempotency, event delivery, audit, integration boundaries and security. **Phase one does not connect to IMS.** Future integration concepts are marked 'Future - not built' and invent no IMS endpoint, data contract or authentication method.

**Audience.** Nimikh engineering, BKL IT. **Owner role.** Nimikh API and Integration Architect.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. API design principles

- One write path: station scans, manual entries and any future import go through the same service and rules *\[Source: Track 18, page 14, Section Design principles\]*.

- Append, never overwrite; server time is the record; center scoping on every query; return only what the role needs.

- Not now: GraphQL, HATEOAS, bulk writes, public portal, SDKs *\[Source: Track 18, page 14, Section Not now\]*.

- Resource names in English; dates ISO 8601 with offset; IDs are UUIDs, never worksheet codes or IMS numbers.

# 3. API readiness definition

| **Level**                | **Meaning**                                                     | **Phase one**                |
|--------------------------|-----------------------------------------------------------------|------------------------------|
| 1 Internal service layer | Business rules independent of UI and DB                         | Build                        |
| 2 Internal HTTP API      | All UI actions through /api/v1                                  | Build                        |
| 3 Documented contract    | OpenAPI, error catalogue, pagination, changelog                 | Build                        |
| 4 Authentication         | Staff and device auth; integration clients designed, not issued | Build (clients: design only) |
| 5 Event delivery         | Event IDs and append-only log kept; outbox written              | Defer delivery               |
| 6 IMS integration        | Adapter, mapping, sync                                          | Defer (phase two discovery)  |

*\[Source: Track 18, page 4-5, Section Readiness levels\]*

Acceptance test for 'API-ready': every UI action uses /api/v1; OpenAPI matches the running API in CI; student keys are internal UUIDs; events and corrections have permanent IDs; the same idempotency key never creates a second record; an external-ID mapping can be added without schema change *\[Source: Track 18, page 4-5, Section Acceptance\]*. Track 7 lists 'later IMS without rebuild' as a stated BKL requirement (BR-05) *\[Source: Track 7, page 5-9, Section Requirement list\]*.

# 4. Internal service interfaces

| **Module**           | **Service interface (examples)**                       | **Writes**       |
|----------------------|--------------------------------------------------------|------------------|
| Identity             | students.create, enrollments.add, assignments.transfer | Reference        |
| Credentials          | credentials.link, credentials.revoke                   | Reference        |
| Attendance           | scans.submit, sessions.present                         | Ledger, derived  |
| Corrections          | corrections.create, corrections.approve                | Ledger, audit    |
| Devices              | devices.enrol, devices.heartbeat                       | Reference        |
| Reporting            | reports.daily, summaries.monthly, exports.create       | Export log       |
| Access               | auth.signIn, roles.assign                              | Reference, audit |
| Integration (future) | \-                                                     | Not built        |

*\[Source: Track 18, page 6-7, Section Modules\]*

# 5. Resource inventory

| **ID**  | **Title**                           | **Requirement**                                                                                                                                                                                                                                                                   | **Phase** | **Basis**            | **Related**    | **Verification**               |
|---------|-------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------|----------------------|----------------|--------------------------------|
| API-001 | REST over HTTPS with OpenAPI        | JSON over HTTPS under /api/v1; OpenAPI (3.1 or 3.2, recorded in the SDD) kept in the repository and validated against the running service in CI. *\[Source: Track 18, page 14-16, Section Versioning\]* *\[Source: Track 24, page 16-17, Section Deliverable 1 and 3\]*           | P1        | BKL-confirmed        | FR-109         | CI contract test               |
| API-002 | Problem details errors              | Errors use RFC 9457 application/problem+json with a published error catalogue; no stack traces. *\[Source: Track 18, page 23-24, Section Errors\]*                                                                                                                                | P1        | Research-recommended | \-             | Contract tests                 |
| API-003 | Scan submission                     | POST /api/v1/scans accepts one scan or a batch, requires Idempotency-Key, returns outcome and station display content only. *\[Source: Track 18, page 27-29, Section Resources\]* *\[Source: Track 16, page 14-15, Section Backend\]*                                             | P1        | Research-recommended | FR-006         | Contract and idempotency tests |
| API-004 | Idempotency semantics               | Same key and payload returns the original result; same key with different payload 422; still processing 409; missing key 400; key retention 24-72 h (provisional). *\[Source: Track 18, page 19-21, Section Idempotency\]* *\[Source: Track 17, page 31-33, Section IETF draft\]* | P1        | Research-recommended | FR-024         | Idempotency tests              |
| API-005 | Object-level authorization          | Every object access checks role and center scope derived on the server (OWASP API1 BOLA). *\[Source: Track 18, page 25-27, Section Security\]* *\[Source: Track 16, page 14-15, Section Backend\]*                                                                                | P1        | Research-recommended | FR-072         | Authorization matrix test      |
| API-006 | Station credential scope            | Station credential may submit scans, send heartbeat/status and read the minimal roster for its own center only. *\[Source: Track 19, page 16-19, Section Device authentication\]* *\[Source: Track 25, page 2-3, Section C5\]*                                                    | P1        | Research-recommended | FR-078, FR-097 | Authorization test             |
| API-007 | Staff session security              | Secure, HttpOnly, SameSite cookies or short-lived tokens; CSRF protection; lockout and throttling. *\[Source: Track 18, page 16-17, Section Auth\]* *\[Source: Track 21, page 23-26, Section Session handling\]*                                                                  | P1        | Research-recommended | FR-074         | Security tests                 |
| API-008 | Pagination and filtering            | Cursor-based pagination; filters for center, date range, status and student. *\[Source: Track 18, page 14-16, Section Documented contract\]*                                                                                                                                      | P1        | Research-recommended | \-             | Contract tests                 |
| API-009 | Versioning policy                   | Additive changes within v1; breaking changes only in /api/v2 side by side; retirement with Deprecation and Sunset headers. *\[Source: Track 18, page 14-16, Section Versioning\]*                                                                                                 | P1        | Research-recommended | \-             | Review                         |
| API-010 | Live stream                         | Server-Sent Events per center with Last-Event-ID replay; 5 s polling fallback. *\[Source: Track 16, page 17, Section Live updates\]* *\[Source: Track 20, page 11-12, Section Freshness\]*                                                                                        | P1        | Research-recommended | FR-038         | Integration test               |
| API-011 | Rate limits                         | Per device and per user; 429 with Retry-After. *\[Source: Track 18, page 23-24, Section Errors\]* *\[Source: Track 19, page 39-42, Section Control 17\]*                                                                                                                          | P1        | Research-recommended | \-             | Load test                      |
| API-012 | Phase-one resources                 | Centers, programs, students, enrollments, credentials, scans, attendance events (read), sessions, present list, corrections and approvals, attendance summaries, exports, devices and heartbeat, audit log. *\[Source: Track 18, page 27-29, Section Resources\]*                 | P1        | Research-recommended | FR-109         | OpenAPI review                 |
| API-013 | Not exposed in phase one            | No /external-identifiers, /integration-clients, change feeds, webhooks or any IMS endpoint. *\[Source: Track 18, page 27-29, Section Not exposed P1\]* *\[Source: Track 18, page 38-39, Section Recommendations\]*                                                                | P1        | BKL-confirmed        | FR-111         | OpenAPI review                 |
| API-014 | Dormant integration scopes          | Scopes students:read, students:write, identifiers:write, attendance:read, attendance.summary:read, centers:read designed but not issued; no integration scope may create or change attendance events. *\[Source: Track 18, page 16-17, Section Auth\]*                            | P2        | Research-recommended | \-             | Design review                  |
| API-015 | Schema versions on events and files | Event contracts and export files carry schema_version (for example attendance.event.v1). *\[Source: Track 18, page 14-16, Section Versioning\]*                                                                                                                                   | P1        | Research-recommended | FR-112         | Contract tests                 |
| API-016 | Outbox in the same transaction      | Session opened/closed/corrected rows written to an outbox table in the same transaction; no external delivery in phase one. *\[Source: Track 24, page 16-17, Section Deliverable 5\]* *\[Source: Track 16, page 15-16, Section Event processing\]*                                | P1        | Research-recommended | FR-112         | Transaction tests              |
| API-017 | Minimal logging                     | Logs carry request ID, user or device ID and center ID; never names or full codes. *\[Source: Track 18, page 23-24, Section Monitoring\]*                                                                                                                                         | P1        | Research-recommended | \-             | Log sampling                   |
| API-018 | Strict input validation             | Schema validation; unknown fields rejected; maximum lengths; parameterised queries. *\[Source: Track 18, page 25-27, Section Security\]* *\[Source: Track 15, page 24-25, Section Security\]*                                                                                     | P1        | Research-recommended | FR-003         | Fuzz tests                     |
| API-019 | Attendance summary resource         | GET /api/v1/attendance-summaries?center_id&month returns days present, sessions, total minutes, revision, generated at. *\[Source: Track 18, page 27-29, Section Resources\]*                                                                                                     | P1        | Research-recommended | FR-115, FR-088 | Contract tests                 |
| API-020 | Exports resource                    | POST /api/v1/exports and GET /api/v1/exports/{id}; downloads expire; every export logged. *\[Source: Track 18, page 27-29, Section Resources\]* *\[Source: Track 18, page 25-27, Section Privacy\]*                                                                               | P1        | Research-recommended | FR-089         | Security tests                 |

# 6. Endpoint descriptions

| **Method and path**                                                                          | **Caller**                             | **Purpose**                                             | **Status**         |
|----------------------------------------------------------------------------------------------|----------------------------------------|---------------------------------------------------------|--------------------|
| POST /api/v1/scans                                                                           | Station                                | Submit one scan or a batch (Idempotency-Key required)   | Phase one          |
| POST /api/v1/devices/{id}/heartbeat                                                          | Station                                | Status, version, queue depth, persistence               | Phase one          |
| GET /api/v1/devices/{id}/roster                                                              | Station                                | Minimal roster for own center (versioned)               | Phase one          |
| GET /api/v1/centers, /centers/{id}                                                           | Staff                                  | Centers in scope                                        | Phase one          |
| GET /api/v1/programs                                                                         | Staff                                  | Programs                                                | Phase one          |
| GET/POST /api/v1/students; GET/PATCH /students/{id}                                          | Staff                                  | Student register                                        | Phase one          |
| GET/POST /api/v1/students/{id}/enrollments                                                   | Staff                                  | Enrollments                                             | Phase one          |
| GET/POST /api/v1/students/{id}/credentials; POST /credentials/{id}/revocation                | Center Lead                            | Codes                                                   | Phase one          |
| GET /api/v1/attendance-events                                                                | Staff                                  | Read-only events                                        | Phase one          |
| GET /api/v1/attendance-sessions?status=open                                                  | Staff                                  | Sessions                                                | Phase one          |
| GET /api/v1/centers/{id}/present                                                             | Staff                                  | Present list                                            | Phase one          |
| GET /api/v1/centers/{id}/stream                                                              | Staff                                  | SSE live stream                                         | Phase one          |
| POST /api/v1/corrections; GET ?status=pending; POST /corrections/{id}/approval \| /rejection | Staff                                  | Corrections and approvals                               | Phase one          |
| GET /api/v1/attendance-summaries?center_id&month                                             | Center Lead, HQ                        | Monthly summary                                         | Phase one          |
| POST /api/v1/exports; GET /exports/{id}                                                      | Permitted roles                        | Exports (logged, expiring)                              | Phase one          |
| POST /api/v1/imports; POST /imports/{id}/commit \| /reversal                                 | HQ Admin                               | Student import                                          | Phase one          |
| GET /api/v1/audit-log                                                                        | Center Lead, Auditor, HQ Admin         | Audit viewer                                            | Phase one          |
| GET/PATCH /api/v1/centers/{id}/settings                                                      | Center Lead (within limits), HQ Admin  | Versioned rule parameters (FR-069) \*                   | Phase one          |
| GET/POST /api/v1/users; PATCH /users/{id}; POST /users/{id}/roles                            | HQ Admin                               | Staff accounts and role assignments (FR-071, FR-072) \* | Phase one          |
| POST /api/v1/devices/enrolment; GET /devices; POST /devices/{id}/revocation                  | Center Lead, HQ Admin, Technical Admin | Station enrolment and device list (FR-078, FR-083) \*   | Phase one          |
| GET /api/v1/reporting-periods?center_id; POST /reporting-periods/{id}/lock                   | Center Lead, HQ                        | Reporting-period lock (FR-051) \*                       | Phase one          |
| /external-identifiers, /integration-clients, change feeds, webhooks                          | \-                                     | \-                                                      | Future - not built |

*\[Source: Track 18, page 27-29, Section Resources and endpoints\] \[Source: Track 16, page 14-15, Section Backend\]*

\* Nimikh additions that expose the administration entities of DOC-013 (configuration, staff users and role assignments, devices, reporting periods); Track 18's resource list does not name them. They follow the same conventions, role checks and audit rules as the other endpoints.

Track 16 named the scan endpoint /scan-events; Track 18 (the API authority) and the decision CNF-17 use POST /api/v1/scans *\[Source: Track 25, page 4, Section Rules\]*.

# 7. Request/response contracts

Scan envelope fields: event_id (UUIDv7 created at capture), station_id, occurred_at with offset, sequence, value. Response: outcome (arrival, departure, ignored_repeat, unknown, revoked, inactive, other_center, checked_out_today), display {family, short_name?} and recorded_at; no time, duration or ID for the child screen *\[Source: Track 15, page 19-21, Section Envelope\]* *\[Source: Track 9, page 24-26, Section Scan outcomes\]*.

Session resource: session_id, student_id, center_id, business_date, arrival {time, source}, departure {time, source}?, state, flags, duration_minutes (whole minutes rounded down, Closed only), version *\[Source: Track 9, page 19, Section Duration\]*.

# 8. Validation

Schema validation on every request; unknown fields rejected; maximum lengths; scan value must match the configured pattern; parameterised queries *\[Source: Track 18, page 25-27, Section Security\]*. Validation rules VR-01 to VR-08 in DOC-004 apply.

# 9. Authentication

| **Principal**           | **Method**                                                                      | **Scope**                                           | **Source**                                                 |
|-------------------------|---------------------------------------------------------------------------------|-----------------------------------------------------|------------------------------------------------------------|
| Staff user              | Username + password, secure session cookie (HttpOnly, SameSite), MFA per role   | Own centers                                         | *\[Source: Track 18, page 16-17, Section Auth\]*           |
| Station device          | Per-device credential issued at enrolment, shown once, stored hashed, revocable | Submit scans, heartbeat, minimal roster, own center | *\[Source: Track 19, page 16-19, Section Device auth\]*    |
| Technical Administrator | MFA required; break-glass for personal data                                     | System                                              | *\[Source: Track 19, page 16-19, Section Authentication\]* |
| Integration client      | Future - not built: OAuth 2.0 client credentials designed, no credential issued | \-                                                  | *\[Source: Track 18, page 16-17, Section Auth\]*           |

# 10. Authorization

Role and center checked on every object (OWASP API1 BOLA); allowed centers derived on the server from assignments, never from the request; out-of-scope objects return 404 *\[Source: Track 19, page 16-19, Section RBAC\]*. Track 19 restricts the station credential to submit and status; the minimal roster cache is allowed only for offline resolution (CNF-11).

# 11. Versioning

Major version in the URL (/api/v1); additive changes within a version; breaking changes only in /api/v2 side by side; enums documented as open; retirement announced with Deprecation (RFC 9745) and Sunset (RFC 8594) headers; events and export files carry schema_version *\[Source: Track 18, page 14-16, Section Versioning\]*.

# 12. Pagination

Cursor-based pagination with limit (default 50, maximum 200) and next cursor; stable ordering by (occurred_at, id).

# 13. Filtering

Filters: center_id (must be in scope), date range, status/state, student_id, source, flags; filtering happens on the server inside scope.

# 14. Error handling

| **Problem type**         | **HTTP**          | **When**                    | **Client action**            |
|--------------------------|-------------------|-----------------------------|------------------------------|
| validation-error         | 400/422           | Schema or rule violation    | Fix input                    |
| unknown-credential       | 422               | Code not active             | Station: Ask-teacher family  |
| idempotency-key-required | 400               | Missing key                 | Bug                          |
| idempotency-key-mismatch | 422               | Same key, different payload | Alert                        |
| request-in-progress      | 409               | Original still processing   | Retry later, same key        |
| unauthenticated          | 401               | No or expired credential    | Sign in / re-enrol           |
| forbidden / not-found    | 403 / 404         | Out of scope                | \-                           |
| rate-limited             | 429 + Retry-After | Too many requests           | Back off                     |
| server-error             | 500/503           | Fault                       | Retry with backoff, same key |

*\[Source: Track 18, page 23-24, Section Errors\]*

Repeats inside the guard windows are not errors: they return 200 with outcome ignored_repeat (decision recorded here as Track 18 asked the SDD to choose between 409 and 200).

# 15. Idempotency

Idempotency-Key equals the station event ID. Same key and payload returns the original result; same key with different payload 422; original still processing 409; missing key 400; keys retained 24-72 h (provisional). The IETF draft (revision 09, 21 Nov 2026) is guidance, not a standard *\[Source: Track 18, page 19-21, Section Idempotency\]* *\[Source: Track 17, page 31-33, Section IETF draft\]*. Business duplicates are handled separately by the guard windows (BR-ATT-007, BR-ATT-010) *\[Source: Track 9, page 1, Section Executive summary\]*.

# 16. Attendance event delivery

Phase one writes session opened/closed/corrected rows to an outbox table in the same transaction with schema attendance.event.v1; **no delivery is enabled**. Example shape (illustrative): event_id, event_type, student_id, center_id, occurred_at, recorded_at, source, device_id, session_id, revision, supersedes *\[Source: Track 18, page 19-21, Section Event shape\]*.

# 17. Audit

Every API call that changes data writes an audit entry in the same transaction; machine API reads will be logged when integration exists *\[Source: Track 16, page 29-30, Section IMS readiness\]*.

# 18. Integration boundaries

<img src="media/image1.png" style="width:5.90551in;height:2.99259in" />

*Figure 1. Phase-one API and future integration boundary.*

Not exposed in phase one: /external-identifiers, /integration-clients, change feeds, webhooks, any IMS endpoint (API-013). OWASP API9 (improper inventory) is the reason no speculative endpoint is published *\[Source: Track 18, page 4-5, Section OWASP API9\]*.

# 19. Future IMS synchronization

Future - not built. Candidate ownership (not a decision): IMS owns who the student is and enrollment; the attendance system owns scan credentials, attendance and corrections *\[Source: Track 18, page 10-11, Section Ownership models\]*. Track 8's hybrid Model C is consistent with this *\[Source: Track 8, page 1-2, Section Model C\]*. Sync style, endpoints and authentication are decided only after IMS discovery (OQ-036); a synchronous IMS call at scan time is to be avoided *\[Source: Track 18, page 18-19, Section Sync approaches\]*. Guide: DOC-051.

# 20. Security

OWASP API Top 10 2023 mapping: API1 center scoping; API2 MFA and lockout; API3 response shaping; API4 rate limits; API5 function-level checks; API8 hardened configuration; API9 OpenAPI inventory; API10 external data validated like user input *\[Source: Track 18, page 25-27, Section OWASP mapping\]*. Logs carry IDs only; codes masked; exports role-gated and logged *\[Source: Track 19, page 39-42, Section MVP controls\]*.

# 21. Example requests/responses

Examples are illustrative; values and IDs are placeholders, not BKL data.

### Submit a scan (station)

<table>
<colgroup>
<col style="width: 14%" />
<col style="width: 85%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Request</strong></th>
<th><p>POST /api/v1/scans</p>
<p>Idempotency-Key: 0193a4c2-7f1e-7b55-9d1a-2f6c8e4b1a07</p>
<p>Authorization: Bearer &lt;station credential&gt;</p>
<p>{"event_id":"0193a4c2-7f1e-7b55-9d1a-2f6c8e4b1a07","station_id":"st_7c1...","occurred_at":"2026-12-01T16:05:10+06:00","sequence":4182,"value":"&lt;scanned value&gt;"}</p></th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Response</strong></td>
<td><p>200 OK</p>
<p>{"event_id":"0193a4c2-...","outcome":"arrival","display":{"family":"youre_in","short_name":"Rina"},"recorded_at":"2026-12-01T10:05:10.412Z"}</p></td>
</tr>
</tbody>
</table>

### Repeat within the arrival guard

<table>
<colgroup>
<col style="width: 14%" />
<col style="width: 85%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Request</strong></th>
<th>Same request at 16:05:40 with a new event ID</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Response</strong></td>
<td><p>200 OK</p>
<p>{"outcome":"ignored_repeat","display":{"family":"already_done"}}</p></td>
</tr>
</tbody>
</table>

### Unknown code

<table>
<colgroup>
<col style="width: 14%" />
<col style="width: 85%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Request</strong></th>
<th>POST /api/v1/scans with an unregistered value</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Response</strong></td>
<td><p>422 Unprocessable Content</p>
<p>Content-Type: application/problem+json</p>
<p>{"type":"https://&lt;api-host&gt;/problems/unknown-credential","title":"Code not recognised","status":422,"display":{"family":"ask_teacher"}}</p></td>
</tr>
</tbody>
</table>

### Retry with the same key and a different payload

| **Request**  | POST /api/v1/scans (same Idempotency-Key, changed occurred_at) |
|--------------|----------------------------------------------------------------|
| **Response** | 422 {"type":".../idempotency-key-mismatch"}                    |

### Present list (staff)

<table>
<colgroup>
<col style="width: 14%" />
<col style="width: 85%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Request</strong></th>
<th>GET /api/v1/centers/{center_id}/present</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Response</strong></td>
<td><p>200 OK</p>
<p>{"items":[{"student_id":"...","display_name":"...","arrived_at":"2026-12-01T16:05:10+06:00","so_far_min":42,"source":"scan","flags":[]}],"updated_at":"..."}</p></td>
</tr>
</tbody>
</table>

### Add a missing departure

<table>
<colgroup>
<col style="width: 14%" />
<col style="width: 85%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Request</strong></th>
<th><p>POST /api/v1/corrections</p>
<p>{"type":"add_departure","session_id":"...","after":{"departure_time":"2026-12-01T17:15:00+06:00"},"reason_code":"missed_scan"}</p></th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Response</strong></td>
<td><p>201 Created</p>
<p>{"correction_id":"...","approval_status":"not_required"}</p></td>
</tr>
</tbody>
</table>

### Monthly summary

<table>
<colgroup>
<col style="width: 14%" />
<col style="width: 85%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Request</strong></th>
<th>GET /api/v1/attendance-summaries?center_id=...&amp;month=2026-11</th>
</tr>
</thead>
<tbody>
<tr class="odd">
<td><strong>Response</strong></td>
<td><p>200 OK</p>
<p>{"schema_version":"attendance.summary.v1","revision":2,"generated_at":"...","items":[{"student_id":"...","attended_days":8,"sessions":8,"total_minutes":512,"unresolved":0}]}</p></td>
</tr>
</tbody>
</table>

# 22. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                      | **Priority** | **Owner** | **Due**           |
|--------|-----------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|-------------------|
| OQ-007 | Is a live 'scanner connected' light mandatory, or is 'last scan received' plus a daily test card acceptable?                      | High         | BKL       | Phase 0           |
| OQ-036 | Who built and operates IMS, does it have an API or file import, is there a test environment, and what are its student ID formats? | Medium       | BKL       | Phase 2 discovery |
| OQ-052 | Do BKL instructors use Kumon's 'My Centre' instructor app?                                                                        | Low          | BKL       | Phase 2 discovery |

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                                             | **Sections cited**                                                                                                                                                                  |
|------------|----------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                                          | 2 Phase one scope                                                                                                                                                                   |
| Track 7    | Requirement Gap and Assumption Analysis (Claude, 1 Dec 2026, 52 pp)                                | 5-9                                                                         | Requirement list                                                                                                                                                                    |
| Track 8    | Student Information and Enrollment Lifecycle Research (Claude, 1 Dec 2026, 51 pp)                  | 1-2                                                                         | Model C                                                                                                                                                                             |
| Track 9    | Attendance Workflow and Business Rules Research (Claude, 1 Dec 2026, 81 pp)                        | 1, 19, 24-26                                                                | Scan outcomes; Duration; Executive summary                                                                                                                                          |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 19-21, 24-25                                                                | Security; Envelope                                                                                                                                                                  |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 17, 14-15, 15-16, 29-30                                                     | Backend; Live updates; Event processing; IMS readiness                                                                                                                              |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 31-33                                                                       | IETF draft                                                                                                                                                                          |
| Track 18   | API and Future IMS Integration Research (Claude, 1 Dec 2026, 45 pp)                                | 14, 4-5, 6-7, 10-11, 14-16, 16-17, 18-19, 19-21, 23-24, 25-27, 27-29, 38-39 | Design principles; Not now; Readiness levels; Acceptance; Modules; Versioning; Errors; Resources; Idempotency; Security; Auth; Documented contract; Not exposed P1; Recommendations |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 16-19, 39-42                                                                | Device authentication; Control 17; Device auth; Authentication; RBAC; MVP controls                                                                                                  |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 11-12                                                                  | Executive summary; Freshness                                                                                                                                                        |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 23-26                                                                       | Session handling                                                                                                                                                                    |
| Track 24   | Commercial Feasibility, Cost and Proposal Strategy (Claude, 1 Dec 2026 (prices checked), 48 pp)    | 16-17                                                                       | Deliverable 1 and 3; Deliverable 5                                                                                                                                                  |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4, 2-3                                                                      | 6 Rules for the documents; C5; Rules; 5 Open items                                                                                                                                  |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                                              | **Source**                         |
|-------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                                         | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                                          | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                                      | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                                       | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                                           | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                                   | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                                          | Brief Part 7                       |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                                    | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                                       | Brief Part 7; Track 7 CF-01        |
| API-ready                           | Designed to support future integration through controlled interfaces without fundamental rebuilding; defined by five testable deliverables. | Brief Part 7; Track 24 p.16-17     |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001).                   | Track 25 B1; Track 15 p.3-4        |
| Scan credential                     | System record that maps one worksheet code value to one student while Active; a student may hold several.                                   | Track 8 p.50-51; Track 17 p.12-13  |
| Attendance event                    | Validated arrival or departure derived from a scan or a staff entry.                                                                        | Track 17 p.6-10                    |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                                          | Track 9 p.24-26                    |
| Corrected / Needs review            | Session flags. Corrected = changed by a correction record; Needs review = requires staff attention.                                         | Track 9 p.24-26                    |
| Period lock                         | Manual lock of a reporting month after the AB Report step; later corrections need approval and are flagged.                                 | Track 9 BR-ATT-027                 |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                                 | Track 16 p.22-23; Track 20 p.15-17 |
| Idempotency-Key                     | Request header carrying a unique key per scan so a retried request never creates a second record.                                           | Track 18 p.19-21; Track 17 p.31-33 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).                          | Track 22 p.34 (NIST)               |
| HQ                                  | BKL head office.                                                                                                                            | Track 19 p.19                      |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                               | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                            | Track 16 p.17                      |
| UUIDv7                              | Time-ordered universally unique identifier used for internal IDs and event IDs.                                                             | Track 18 p.1-2; Track 17 p.31-33   |
