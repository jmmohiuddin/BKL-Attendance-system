<!-- SOURCE: BKL-DOC-011_System-Design-Document-SDD.docx | Drive ID: 1r4jRpxv1uFYHvJ32d-4WfnwW8Erz7d2L | Link: https://drive.google.com/file/d/1r4jRpxv1uFYHvJ32d-4WfnwW8Erz7d2L/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**System Design Document (SDD)**

BKL-DOC-011

*Describes the system architecture, components, event processing, security, offline strategy and ADRs.*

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

| Document ID                        | BKL-DOC-011                                                                                                                                                                               |
|------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | System Design Document (SDD)                                                                                                                                                              |
| Version                            | 1.0                                                                                                                                                                                       |
| Status                             | Issued for BKL review                                                                                                                                                                     |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                                                               |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                                                                  |
| Project                            | BKL Student Attendance System                                                                                                                                                             |
| Date                               | 1 December 2026                                                                                                                                                                           |
| Document owner (role)              | Nimikh Principal Software Architect                                                                                                                                                       |
| Intended audience                  | Nimikh engineering, BKL IT                                                                                                                                                                |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                                                             |
| Approval status                    | Not yet approved by BKL                                                                                                                                                                   |
| Research tracks (required mapping) | Track 5, Track 6, Track 8, Track 9, Track 10, Track 15, Track 16, Track 17, Track 18, Track 19, Track 20, Track 22, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-004, BKL-DOC-012, BKL-DOC-013, BKL-DOC-015, BKL-DOC-016, BKL-DOC-017, BKL-DOC-018, BKL-DOC-022, BKL-DOC-023, BKL-DOC-051                                                          |
| File names                         | BKL-DOC-011_System-Design-Document-SDD.docx and BKL-DOC-011_System-Design-Document-SDD.pdf                                                                                                |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**                  | **Status**                          |
|-----------------------|-------------------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Principal Software Architect | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                           | Pending sign-off                    |
| BKL approver          | Named by BKL                        | Not yet approved by BKL             |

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

**2. Architecture overview**

**3. Architecture objectives**

**4. Architectural decisions**

**5. System context diagram**

**6. Deployment diagram**

**7. Component architecture**

**8. Frontend architecture**

**9. Backend architecture**

**10. Scanner integration**

**11. Attendance event processing**

**12. Attendance state model**

**13. Student management**

**14. Database interaction**

**15. API boundary**

**16. Multi-center architecture**

**17. Live updates**

**18. Security architecture**

**19. Offline strategy, if approved**

**20. Data synchronization, if required**

**21. Error handling**

**22. Logging and monitoring**

**23. Backup and recovery architecture**

**24. Deployment environments**

**25. Scalability**

**26. Reliability**

**27. Future IMS integration boundaries**

**28. Architectural risks**

**29. Architecture Decision Records**

**30. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Describes the system architecture, components, event processing, security, offline strategy and ADRs. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** The system design for phase one: architecture, components, frontend and backend, scanner integration, attendance processing, data, API boundary, multi-center design, live updates, security, offline strategy, synchronization, error handling, observability, backup, environments, scalability, reliability, IMS boundaries, risks and Architecture Decision Records (ADR-001 to ADR-015).

**Audience.** Nimikh engineering, BKL IT. **Owner role.** Nimikh Principal Software Architect.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Architecture overview

One centrally hosted **modular monolith** (API + PostgreSQL) serves all centers as scoped units in a single deployment; each center has an **offline-tolerant scanning station** that saves every scan durably on the center computer, gives the child an immediate result and sends the scan to the server, queueing it when the internet is down (option C1) *\[Source: Track 16, page 1-2, Section Exec\]*. Track 25 confirms this as the baseline: central cloud plus a browser-based queue with a cached roster; a local companion agent only if the pilot shows a need; a full database per center PC is not recommended *\[Source: Track 25, page 2-3, Section C5\]*.

<img src="media/image1.png" style="width:5.51181in;height:3.43907in" />

*Figure 1. System context.*

Children interact only with the scanning station; staff use the web app; Nimikh operates the service; IMS is outside the boundary in phase one.

# 3. Architecture objectives

| **Rank** | **Quality attribute**  | **Design response**                                     | **NFR**            |
|----------|------------------------|---------------------------------------------------------|--------------------|
| 1        | Capture availability   | Durable station queue; UPS; paper fallback              | NFR-020, NFR-030   |
| 2        | Data integrity         | Immutable events, constraints, one transaction per scan | NFR-011, NFR-012   |
| 3        | Durability             | Strict local flush; synchronous commit; PITR            | NFR-024 to NFR-026 |
| 4        | Auditability           | Append-only, hash-chained audit                         | NFR-050, NFR-109   |
| 5        | Privacy and isolation  | Center scoping + RLS; minimal station display           | NFR-049, NFR-056   |
| 6        | Usability for children | Four families, no touch                                 | NFR-067 to NFR-070 |
| 7        | Live visibility        | SSE, 5 s p95                                            | NFR-006            |
| 8        | Operability            | Fleet view, runbooks                                    | NFR-100 to NFR-109 |
| 9        | Evolvability           | API-first, external-ID map, outbox                      | NFR-098            |
| 10       | Cost proportionality   | Single server tier, managed DB                          | \-                 |

*\[Source: Track 16, page 5, Section Quality attributes ranked\]*

# 4. Architectural decisions

| **ID**  | **Decision**                                                                                                                                                                                                                                   | **Reason**                                                                                                                                                                               | **Alternatives**                                                              | **Trade-offs**                                                                                                     | **Dependencies**                          | **Evidence**                                                                                                            | **Approval status**                  |
|---------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------|-------------------------------------------|-------------------------------------------------------------------------------------------------------------------------|--------------------------------------|
| DEC-001 | One centrally hosted modular monolith with PostgreSQL, plus an offline-tolerant browser scanning station per center (cached minimal roster, durable queue). No database per center PC.                                                         | Track 25 C5 resolves the architecture conflict; central data simplifies backup, updates, HQ visibility and IMS readiness while the station keeps check-in working through short outages. | Central online-only; center-local database per PC; center edge node with sync | Station loses visibility of scans made at a second station while offline; offline depth limited by browser storage | OQ-004 offline depth; OQ-024 connectivity | *\[Source: Track 25, page 2-3, Section C5\]* *\[Source: Track 16, page 1-2, Section Executive summary\]*                | Proposed - awaiting BKL approval     |
| DEC-002 | Scanning station is a full-screen browser app (PWA) in Chrome or Edge kiosk mode with a keyboard-mode USB scanner as baseline; Web Serial status optional; companion agent only if the pilot triggers it.                                      | Lowest install burden and cost; agent adds a support surface that may not be needed.                                                                                                     | Desktop shell (Electron/Tauri); local bridge from day one; camera scanning    | Keyboard mode cannot prove the scanner is connected; browser storage can be evicted                                | OQ-007, pilot results                     | *\[Source: Track 15, page 28-29, Section Strategy\]* *\[Source: Track 25, page 2-3, Section C5, C6\]*                   | Proposed - awaiting BKL approval     |
| DEC-003 | Scanner status shown honestly: 'last scan received' and test card in keyboard mode; true connected status only with virtual-COM + Web Serial or an agent.                                                                                      | A web page cannot see a keyboard-mode scanner; showing 'connected' would be false.                                                                                                       | Claim connection from heartbeat; require agent everywhere                     | BKL requirement D is met only as far as technically detectable unless BKL accepts extra cost                       | OQ-007                                    | *\[Source: Track 25, page 2-3, Section C6\]* *\[Source: Track 15, page 16-18, Section Readiness ladder\]*               | Proposed - awaiting BKL approval     |
| DEC-004 | Every scan is an immutable event; sessions, presence and durations are derived; corrections are new linked records.                                                                                                                            | Meets BKL requirements G and H and makes records auditable and rebuildable.                                                                                                              | Direct edit of records; full event sourcing                                   | More tables and rebuild logic                                                                                      | \-                                        | *\[Source: Track 9, page 6-7, Section Three layers\]* *\[Source: Track 17, page 1-2, Section Four layers\]*             | Nimikh technical decision (proposed) |
| DEC-009 | Host in DigitalOcean Singapore (Bangalore or AWS Mumbai as alternatives) provisionally, with a priced Bangladesh-hosted fallback; final region after counsel review.                                                                           | No hyperscaler region in Bangladesh; Feb 2026 amendment narrowed in-country copy to restricted data and CII; child-data classification unconfirmed.                                      | Bangladesh VPS (Alpha Net KVM); National Data Centre; AWS/Azure               | Latency 85-120 ms to Singapore; legal uncertainty                                                                  | OQ-010, OQ-031                            | *\[Source: Track 25, page 3, Section G4\]* *\[Source: Track 24, page 9-10, Section 6 Hosting\]*                         | Proposed - awaiting BKL approval     |
| DEC-010 | Use managed PostgreSQL (2 GiB node for Package B; standby only in Package C) as the single central database.                                                                                                                                   | Partial unique indexes, constraints, transactions and PITR suit attendance integrity.                                                                                                    | MySQL; self-hosted PostgreSQL; SQLite centrally                               | Managed cost about US\$30/month                                                                                    | \-                                        | *\[Source: Track 17, page 25-28, Section DB comparison\]* *\[Source: Track 24, page 10-11, Section 7 Database\]*        | Proposed - awaiting BKL approval     |
| DEC-013 | 'API-ready' means five deliverables: versioned /api/v1 used by all UI, stable internal IDs plus external reference table, OpenAPI and integration guide, authentication foundation, event contract and outbox. No IMS connection in phase one. | Makes BKL requirement C testable without speculative endpoints.                                                                                                                          | Build IMS endpoints now; webhooks; message queue                              | Phase 2 still needs paid discovery                                                                                 | OQ-036                                    | *\[Source: Track 24, page 16-17, Section 10 API readiness\]* *\[Source: Track 18, page 4-5, Section Readiness levels\]* | Proposed - awaiting BKL approval     |
| DEC-014 | REST/JSON API with OpenAPI, RFC 9457 errors, cursor pagination, Idempotency-Key on scan submission; endpoint POST /api/v1/scans.                                                                                                               | Track 18 is the API authority.                                                                                                                                                           | GraphQL; /scan-events naming (Track 16)                                       | \-                                                                                                                 | \-                                        | *\[Source: Track 18, page 14-24, Section Design, versioning, idempotency, errors\]*                                     | Nimikh technical decision (proposed) |
| DEC-015 | Live updates to staff screens by Server-Sent Events with 5 s polling fallback.                                                                                                                                                                 | Simple one-way push over HTTP/2 with replay.                                                                                                                                             | WebSockets; polling only                                                      | Proxies may buffer SSE; fallback covers it                                                                         | \-                                        | *\[Source: Track 16, page 17, Section Live updates\]* *\[Source: Track 20, page 11-12, Section Freshness\]*             | Nimikh technical decision (proposed) |
| DEC-030 | Technology: TypeScript web app (one codebase, kiosk route and staff route, PWA); backend TypeScript (Node) or Python chosen from Nimikh's team strengths; PostgreSQL 16+; Docker on managed hosting; CI/CD.                                    | Track 24 section 11 recommends choosing Nimikh's proven stack, not popularity.                                                                                                           | Laravel, Java, .NET                                                           | Final language recorded at design sign-off                                                                         | Nimikh team skills                        | *\[Source: Track 24, page 17-20, Section 11 Tech reqs\]*                                                                | Nimikh technical decision (proposed) |

Alternatives evaluated: A central online-only (paper register and back-entry during outages) and C2 center edge node with central sync (only if outages are long or frequent); C1 is the only option with no weak rating on a BKL-stated criterion *\[Source: Track 16, page 24-26, Section Decision matrix\]*. Track 6 framed the same choice as pure cloud (single point of failure during internet loss) versus hybrid with local persistence and idempotent sync *\[Source: Track 6, page 1, Section Executive summary\]*.

# 5. System context diagram

See Figure 1. External actors: students (via the scanner), center staff and leads, BKL HQ, Nimikh operations, the off-site backup store. IMS appears only as a dashed future boundary *\[Source: Track 18, page 1-2, Section Exec\]*.

# 6. Deployment diagram

<img src="media/image2.png" style="width:5.90551in;height:3.7313in" />

*Figure 2. Deployment view (provisional hosting).*

Center side: station PC with USB scanner and UPS, browser kiosk with IndexedDB queue. Cloud side: HTTPS edge, application containers, managed PostgreSQL on a private network, object storage, monitoring; second-provider backup store. Region per DEC-009, subject to counsel review.

Hosting is provisional: DigitalOcean Singapore (Bangalore or AWS Mumbai as alternatives) with a priced Bangladesh-hosted fallback, because no hyperscaler region exists in Bangladesh and child-data classification is unconfirmed *\[Source: Track 25, page 3, Section G4\]* *\[Source: Track 6, page 1, Section Executive summary\]*.

# 7. Component architecture

<img src="media/image3.png" style="width:5.90551in;height:3.62211in" />

*Figure 3. Components COMP-01 to COMP-15.*

| **ID**  | **Component**                      | **Responsibility**                                                                               |
|---------|------------------------------------|--------------------------------------------------------------------------------------------------|
| COMP-01 | Authentication and authorization   | Staff login, MFA, sessions, device credentials, role and center scope checks.                    |
| COMP-02 | Staff and user administration      | User accounts, role assignments, center assignments, deactivation.                               |
| COMP-03 | Student administration             | Student register, status lifecycle, program enrollments, center assignment, import.              |
| COMP-04 | Identifier (credential) management | Worksheet scan credentials: issue, link, replace, revoke, validation pattern.                    |
| COMP-05 | Scanner and device integration     | Station enrolment, heartbeat, readiness model, test-card checks, Web Serial status.              |
| COMP-06 | Attendance processing              | Scan intake, idempotency, interpretation rules, arrival/departure events.                        |
| COMP-07 | Session management                 | Derived sessions, presence, duration, day close, incomplete review.                              |
| COMP-08 | Live dashboard                     | Today screen, present list, activity feed, freshness states, SSE push.                           |
| COMP-09 | Correction management              | Manual entries, corrections, voids, approvals, period lock.                                      |
| COMP-10 | Audit logging                      | Append-only, hash-chained audit of corrections, logins, exports, role and data changes.          |
| COMP-11 | Reporting and export               | Daily register, unresolved visits, corrections log, rejected scans, monthly summary, export log. |
| COMP-12 | Data persistence                   | PostgreSQL schema, constraints, insert-only grants, migrations.                                  |
| COMP-13 | Backup and monitoring              | Backups, restore tests, health checks, alerts, fleet view.                                       |
| COMP-14 | Future integration interface       | Dormant external-identifier mapping, integration scopes, outbox; no IMS connection in phase one. |
| COMP-15 | Scan station (edge app)            | Browser kiosk PWA: capture, child feedback, durable local queue, cached minimal roster, sync.    |

*\[Source: Track 16, page 23-24, Section Components (14) + edge\]*

Module rules: only Attendance processing writes attendance events and only Correction management writes corrections; modules talk through service interfaces; one application and one database with module-owned tables; anything IMS-shaped lives only in the dormant integration module *\[Source: Track 18, page 6-7, Section Modules\]*.

# 8. Frontend architecture

- One web codebase with two routes: the kiosk route (station PWA, COMP-15) and the staff route (responsive staff app); both call only /api/v1 *\[Source: Track 18, page 4-5, Section Acceptance test\]*.

- Station: full-screen Chromium kiosk under a dedicated non-admin OS account; page-level keystroke capture; IndexedDB outbox with durability 'strict'; service worker for offline start and controlled updates at quiet times *\[Source: Track 16, page 21-22, Section Hosting and environments\]* *\[Source: Track 20, page 1-2, Section Hidden constraints\]*.

- Staff app: Today screen with SSE stream; side panels; Bangla/English resources; no business rules in the client.

- A desktop shell (Electron/Tauri) or local bridge is held in reserve if browser storage eviction or readiness limits prove unacceptable in the pilot *\[Source: Track 5, page 34-35, Section Decisions\]*.

# 9. Backend architecture

- REST/JSON under /api/v1 with OpenAPI from the start; RFC 9457 problem details; retries only for network errors and 5xx with backoff *\[Source: Track 16, page 14-15, Section Backend\]*.

- Staff session login with MFA for HQ and administrators; device enrolment by an administrator issues a revocable credential scoped to one center *\[Source: Track 16, page 14-15, Section Backend\]*.

- Role and center check on every object access (OWASP API1 BOLA) *\[Source: Track 19, page 13-16, Section T-01\]*.

- Database-backed job queue for outbox relay (dormant), day close, reports, backup verification and retention purges.

- Structured logs with request, center and device IDs and no student names *\[Source: Track 22, page 14, Section Logging\]*.

# 10. Scanner integration

Baseline: corded USB 2D presentation scanner in keyboard (HID) mode with an Enter suffix and optional prefix; virtual-COM with Web Serial on Chrome/Edge is an optional mode that reports connect and disconnect; a local bridge only on defined triggers *\[Source: Track 15, page 28-29, Section Strategy\]*. The browser cannot see a keyboard-mode scanner (Chrome WebHID refuses keyboard collections), so readiness is inferred from the last good scan and a daily test card *\[Source: Track 15, page 1-2, Section Exec\]* *\[Source: Track 25, page 2-3, Section C6\]*. Full specification: DOC-016.

<img src="media/image4.png" style="width:5.51181in;height:2.68619in" />

*Figure 4. Readiness ladder.*

Six conditions from physically connected to functioning correctly; only a test scan proves the last one (Track 15).

# 11. Attendance event processing

<img src="media/image5.png" style="width:5.90551in;height:3.85402in" />

*Figure 5. Scan pipeline sequence.*

1.  Station captures keystrokes until the terminator, discards partial frames after a timeout, strips prefix/suffix and validates against the configured pattern *\[Source: Track 15, page 19-21, Section Pipeline\]*.

2.  Station builds the envelope (UUIDv7 event ID, station, device time, sequence) and writes it to IndexedDB with durability 'strict' before any feedback.

3.  Station submits POST /api/v1/scans with Idempotency-Key = event ID; waits up to 3 s; on timeout keeps it queued and confirms from the durable queue (CNF-30).

4.  Server, in one transaction: idempotency check -\> insert raw scan -\> resolve credential (unknown/revoked -\> outcome stored, no session) -\> lock student row -\> apply the Track 9 interpretation order -\> insert attendance event -\> open/close session -\> outbox and audit rows -\> commit *\[Source: Track 17, page 31-33, Section One scan one transaction\]* *\[Source: Track 9, page 24-26, Section Interpretation\]*.

5.  Server returns outcome and the station display content only; SSE pushes the change to staff screens *\[Source: Track 16, page 15-16, Section Event processing\]*.

# 12. Attendance state model

<img src="media/image6.png" style="width:5.51181in;height:3.33218in" />

*Figure 6. Session state model.*

States Open, Closed, Incomplete, Voided with flags Corrected and Needs review; parameters per center (arrival guard 5 min, departure guard 2 min, debounce about 2 s, P2 multiple visits, day close at local midnight) are provisional *\[Source: Track 9, page 1, Section Executive summary\]* *\[Source: Track 25, page 3, Section Not conflicts\]*. Incomplete sessions are flagged, never auto-filled; a new day's first scan never closes the previous day's session *\[Source: Track 10, page 58, Section Recovery\]*. Full rules: DOC-005.

# 13. Student management

Five separate ideas are modelled separately: student identity, scan credential, center assignment, program enrollment and attendance visit; the worksheet code is an opaque token mapping to one student at a time, with several valid codes per student allowed *\[Source: Track 8, page 1, Section Five ideas\]*. Status Active, Inactive, Withdrawn plus system-only Merged; only Active scans *\[Source: Track 8, page 12-14, Section Status lifecycle\]*.

# 14. Database interaction

<img src="media/image7.png" style="width:5.51181in;height:2.36552in" />

*Figure 7. Four data layers.*

Four kinds of data stay distinct: reference data, the evidence ledger (append-only, insert-only grants), derived state (rebuildable sessions and presence) and the audit trail (insert-only, restricted account) *\[Source: Track 17, page 1-2, Section Four layers\]*. Integrity is enforced by the database: partial unique index for one Open session, CHECK departure after arrival, UNIQUE event ID and credential value *\[Source: Track 17, page 31-33, Section Duplicates\]*. Design detail: DOC-013.

# 15. API boundary

<img src="media/image8.png" style="width:5.90551in;height:2.99259in" />

*Figure 8. API boundary: phase-one API versus future integration.*

Every UI action goes through /api/v1; integration clients, webhooks, change feeds and any IMS endpoint are not built in phase one *\[Source: Track 18, page 4-5, Section Readiness levels\]*. Specification: DOC-015; future integration guide: DOC-051.

# 16. Multi-center architecture

One tenant (BKL) with centers as scopes: center_id on every business row, server-derived allowed centers, PostgreSQL row-level security as defence in depth, dated student-center assignments *\[Source: Track 16, page 35-38, Section Handoff G\]* *\[Source: Track 19, page 53-55, Section Decision D\]*. Size for at least 50 centers: Kumon reports 38 centers and over 10,000 learners in Bangladesh as of July 2026 *\[Source: Track 25, page 2-3, Section C3\]*.

# 17. Live updates

Server-Sent Events per center over HTTP/2 with Last-Event-ID replay; the client refetches the present list on reconnect; 5 s polling fallback; target new event visible within 5 s p95 with freshness states Live, Delayed, Stale, Offline *\[Source: Track 16, page 17, Section Live updates\]* *\[Source: Track 20, page 11-12, Section Freshness\]*.

# 18. Security architecture

<img src="media/image9.png" style="width:5.51181in;height:2.86667in" />

*Figure 9. Security zones.*

Public edge (TLS, rate limits); private application tier; private data tier; administration only via VPN or bastion with MFA; separate audit store and backup account (Track 19 Decision P).

Phase-one essentials: individual accounts, MFA for HQ and technical administrators, locked kiosk with submit-only device credential, server-side center scoping, strict scan validation, TLS, encrypted restore-tested backups, append-only attendance and audit, written incident procedure *\[Source: Track 19, page 1-2, Section Exec\]*. Specification: DOC-017.

# 19. Offline strategy, if approved

Option B (browser with durable local queue) is recommended for the MVP with one station per center; Option C (local server per center) only if the pilot shows long outages or multi-station needs *\[Source: Track 20, page 17-19, Section Offline options\]*. BKL must still set the maximum offline duration (OQ-004). Requirements: strict durability and persistence requested and shown; same validation offline; roster of code hash, internal ID, short display name and status refreshed at least every 15 min; queue at least 7 days with warning at 80%; corrections online only *\[Source: Track 20, page 17-19, Section Option B requirements\]*.

<img src="media/image10.png" style="width:5.90551in;height:3.67433in" />

*Figure 10. Offline capture and synchronization.*

# 20. Data synchronization, if required

One-way: attendance up, reference data down as a read-only versioned cache. The server re-runs rules in occurred-at and sequence order; local results are provisional; conflicts are stored 'needs review', not rejected *\[Source: Track 17, page 33-34, Section Offline sync\]*. Sync starts within 60 s of reconnection, oldest first, in batches with backoff; the server drops duplicates by event ID *\[Source: Track 16, page 22-23, Section Offline sync\]*. Each sync records batch ID, device, counts sent/accepted/duplicates/held, device clock, receipt time and app version.

# 21. Error handling

Problem-details errors (validation-error, unknown-credential, idempotency-key-mismatch, request-in-progress, rate-limited, server-error) map to child families and staff messages as specified in DOC-004 and DOC-015 *\[Source: Track 18, page 23-24, Section Errors\]*. No success is shown unless durably saved; start-up integrity check refuses Ready when storage is unhealthy *\[Source: Track 10, page 58, Section Recovery\]*.

# 22. Logging and monitoring

Page only for symptoms: API down 2+ min in operating hours, DB connectivity, backup missed; tickets for silent stations, unknown-code spikes, sync delays; digests for incomplete sessions *\[Source: Track 22, page 10-12, Section Monitoring\]*. Station heartbeat every 60 s with version, queue depth and persistence; external health check every minute *\[Source: Track 20, page 28-30, Section Observability\]*. Logs: audit trail, application logs 30-90 days, error reports 30-90 days, access log at least 1 year (proposals) *\[Source: Track 22, page 14, Section Logging\]*.

# 23. Backup and recovery architecture

<img src="media/image11.png" style="width:5.51181in;height:2.79309in" />

*Figure 11. Backup architecture.*

Managed PITR (7 days) plus nightly encrypted dump to a second provider (35 daily, 12 weekly, 12 monthly) plus a monthly isolated copy; restore checks weekly, tests monthly, PITR drill quarterly, full DR yearly, station drill twice yearly (DEC-011) *\[Source: Track 22, page 14-18, Section Backup and restore\]*. Proposed RPO 15 min / RTO 4 h for normal failures; regional loss RPO up to 24 h / RTO 1-2 business days (DEC-012). Plan: DOC-023.

# 24. Deployment environments

| **Environment** | **Data**                             | **Purpose**                                            |
|-----------------|--------------------------------------|--------------------------------------------------------|
| Development     | Generated fixtures                   | Engineering                                            |
| Test (CI)       | Generated, reset per run             | Automated tests                                        |
| Staging         | Generated or irreversibly anonymised | QA sign-off, migration and rollback rehearsal, BKL UAT |
| Pilot channel   | Real data at pilot centers           | Feature-flagged release channel in production          |
| Production      | Real data                            | All centers                                            |

*\[Source: Track 22, page 4-5, Section Environments\]*

# 25. Scalability

Scale is not the driver: an illustrative 30-center scenario gives about 9,000 scan events per day and peak 1.5-3 events/s *\[Source: Track 20, page 1-2, Section Executive summary\]*; Track 17's larger 100-center scenario is about 2.3 writes/s at peak and about 43 GB over five years *\[Source: Track 17, page 38-39, Section Volumes\]*. Headroom target 10x the large scenario (NFR-063); scale-out triggers: p95 breach for two weeks, DB CPU above 60% at peak, or more than 100 centers.

# 26. Reliability

The weakest link is the center, not the server: load shedding averaged 3.7 h/day nationally in late April 2026 and the 2024 shutdown cut internet for about five days *\[Source: Track 20, page 1-2, Section Executive summary\]*. Series availability without UPS is about 95%; with UPS about 97.5% (illustration) *\[Source: Track 20, page 12-15, Section Availability\]*. Design: UPS for PC and router, durable queue, paper fallback, spare scanners *\[Source: Track 5, page 26-27, Section Failure table\]*.

# 27. Future IMS integration boundaries

- Stable UUID identities; external_identifier table (system, external ID, student, verified by, dates) empty in phase one *\[Source: Track 16, page 29-30, Section IMS readiness\]*.

- Outbox rows for session opened/closed/corrected written in the same transaction; consumers will be idempotent on event ID; no delivery in phase one.

- Later machine access via OAuth 2.0 client credentials per integration; dormant scopes; no integration scope may create or change attendance events *\[Source: Track 18, page 16-17, Section Auth\]*.

- The monthly export used by staff for the AB Report is not an integration *\[Source: Track 18, page 7-8, Section UC7\]*.

# 28. Architectural risks

| **ID**   | **Risk**                                                                                            | **Probability** | **Impact** | **Priority** | **Mitigation**                                                                                 | **Owner** |
|----------|-----------------------------------------------------------------------------------------------------|-----------------|------------|--------------|------------------------------------------------------------------------------------------------|-----------|
| RISK-001 | Worksheet code identifies the worksheet not the student, is not machine-readable, or prints poorly. | Unknown         | High       | Critical     | Phase 0 worksheet test; fallback opaque student cards (FR-068); bench test before procurement. | BKL       |
| RISK-003 | Internet outages stop check-in.                                                                     | High            | Medium     | High         | Offline-tolerant station; paper fallback; backup link.                                         | Joint     |
| RISK-004 | Power cuts at centers (load shedding 2026).                                                         | High            | High       | Critical     | UPS for PC and router; durable queue; paper fallback drill.                                    | BKL       |
| RISK-006 | Hosting abroad restricted for this data class.                                                      | Medium          | High       | High         | Portable hosting; priced Bangladesh fallback.                                                  | Joint     |
| RISK-007 | Scanner readiness undetectable in keyboard mode.                                                    | Medium          | Medium     | Medium       | Honest status; test card; Web Serial option.                                                   | Nimikh    |
| RISK-008 | Unsynced scans lost when a station PC fails.                                                        | Medium          | Medium     | Medium       | Short outages; unsent alerts; paper back-entry.                                                | Nimikh    |
| RISK-009 | Browser clears or evicts the local queue.                                                           | Low             | High       | Medium       | Persistent storage requested and shown; kiosk account; warn before clearing.                   | Nimikh    |
| RISK-013 | Cross-center data leakage by ID tampering.                                                          | Medium          | High       | High         | Server-side scoping; RLS; authorization matrix every build.                                    | Nimikh    |
| RISK-015 | Attendance or audit records altered or deleted.                                                     | Low             | High       | Medium       | Insert-only grants; triggers; hash chain; off-system digest.                                   | Nimikh    |
| RISK-034 | Station clock wrong.                                                                                | High            | Medium     | High         | Clock check at start and sync; offset stored; flag \> 60 s.                                    | Nimikh    |
| RISK-035 | Later IMS integration costs more than expected or IMS IDs never captured.                           | Medium          | Medium     | Medium       | External ID table; optional BKL number at import; paid discovery.                              | Joint     |
| RISK-037 | Keyboard layout or Bangla input method corrupts scanned values.                                     | Medium          | High       | High         | Layout lock; strict format; HIL tests HW-08.                                                   | Nimikh    |
| RISK-039 | A failed release breaks stations.                                                                   | Medium          | Medium     | Medium       | Pilot channel; soak; automatic rollback.                                                       | Nimikh    |

# 29. Architecture Decision Records

| **ADR** | **Title**                                                   | **Context**                                                                                            | **Decision**                                                                                                             | **Alternatives**                                        | **Consequences**                                             | **Status**                                        | **Evidence**                                                                                                            |
|---------|-------------------------------------------------------------|--------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------|--------------------------------------------------------------|---------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------|
| ADR-001 | Modular monolith                                            | Small team, one client, modest volumes (about 2.3 writes/s peak in the largest illustrative scenario). | One deployable application with module-owned tables and service interfaces.                                              | Microservices; serverless functions                     | Simple operations; modules can be extracted later if needed. | Proposed                                          | *\[Source: Track 16, page 35-38, Section Handoff E\]* *\[Source: Track 18, page 6-7, Section Modules\]*                 |
| ADR-002 | Central service with offline-tolerant station (option C1)   | Power and internet interruptions in 2026; BKL requires saved records to survive restart.               | Central API and PostgreSQL; each station keeps a durable outbox and minimal roster and syncs.                            | Online-only (A); center edge node (C2); database per PC | Bounded offline window; sync and conflict flags needed.      | Proposed - awaiting BKL approval of offline depth | *\[Source: Track 16, page 1-2, Section Executive summary\]* *\[Source: Track 25, page 2-3, Section C5\]*                |
| ADR-003 | Single tenant, center-scoped                                | BKL is one organization with franchised centers.                                                       | One tenant (BKL); every row carries center_id; server-side scoping plus PostgreSQL row-level security.                   | Database per center; schema per center                  | Cross-center tests required per endpoint.                    | Proposed                                          | *\[Source: Track 16, page 35-38, Section Handoff G\]* *\[Source: Track 19, page 53-55, Section Decision D\]*            |
| ADR-004 | Immutable events, derived sessions, append-only corrections | Originals must remain visible after correction.                                                        | Insert-only ledger tables; sessions rebuilt from events; corrections linked.                                             | Update in place; full event sourcing                    | Rebuild tooling and daily compare needed.                    | Proposed                                          | *\[Source: Track 17, page 1-2, Section Executive summary\]* *\[Source: Track 9, page 6-7, Section Three layers\]*       |
| ADR-005 | Client-generated event IDs and idempotent ingestion         | Retries and offline replay must never duplicate records.                                               | UUIDv7 event ID at capture; Idempotency-Key header; server stores key, fingerprint and result.                           | Server-generated IDs only                               | Key storage and expiry policy.                               | Proposed                                          | *\[Source: Track 17, page 31-33, Section Duplicates\]* *\[Source: Track 18, page 19-21, Section Idempotency\]*          |
| ADR-006 | Timestamp authority and clock offset                        | Center PC clocks drift (CMOS); offline scans arrive late.                                              | Store device time and server times; business time from device time validated against tolerance; flag offsets above 60 s. | Server time only; device time only                      | Two times to explain in reports.                             | Proposed                                          | *\[Source: Track 17, page 28-31, Section Timestamps\]* *\[Source: Track 9, page 45-61, Section BR-ATT-031\]*            |
| ADR-007 | Station as PWA in Chromium kiosk                            | Lowest install burden; desktop shell removes storage uncertainty but adds updates.                     | PWA in Chrome/Edge kiosk mode with persistent storage; desktop shell reconsidered only if pilot shows storage eviction.  | Electron/Tauri shell; native app                        | Depends on browser persistence behaviour.                    | Proposed                                          | *\[Source: Track 16, page 35-38, Section Handoff D\]* *\[Source: Track 16, page 22-23, Section IndexedDB persistence\]* |
| ADR-008 | Scanner mode and readiness semantics                        | Keyboard-mode scanners are invisible to web pages.                                                     | Keyboard mode baseline with honest readiness; Web Serial for VCP-capable models; agent only on trigger.                  | Agent everywhere; WebHID                                | Status is inferred, not observed, in baseline.               | Proposed - awaiting BKL decision OQ-007           | *\[Source: Track 15, page 28-29, Section Strategy\]* *\[Source: Track 25, page 2-3, Section C6\]*                       |
| ADR-009 | Server-Sent Events for live updates                         | Staff screens need push updates.                                                                       | SSE per center with Last-Event-ID; polling fallback.                                                                     | WebSockets; polling                                     | One-way only (sufficient).                                   | Proposed                                          | *\[Source: Track 16, page 17, Section Live updates\]*                                                                   |
| ADR-010 | Hosting region and residency                                | No hyperscaler region in Bangladesh; law unclear for child data.                                       | Singapore provisional with Bangladesh fallback; infrastructure as code to keep hosting portable.                         | Bangladesh-only hosting now                             | Possible migration if counsel requires.                      | Proposed - awaiting counsel                       | *\[Source: Track 25, page 3, Section G4\]* *\[Source: Track 16, page 21-22, Section Hosting\]*                          |
| ADR-011 | Backup, PITR and restore testing                            | A backup is unproven until restored.                                                                   | Managed PITR + off-site encrypted dumps + isolated copy + scheduled drills.                                              | Provider snapshots only                                 | Drill effort each quarter.                                   | Proposed                                          | *\[Source: Track 22, page 14-18, Section Backup\]* *\[Source: Track 17, page 39-41, Section Backup\]*                   |
| ADR-012 | Opaque, revocable identifier design                         | Worksheet code format unknown; codes are bearer credentials.                                           | Separate credential entity; opaque values; revocation; several per student.                                              | Use names or student numbers as codes                   | Printing workflow if cards are needed.                       | Proposed                                          | *\[Source: Track 16, page 35-38, Section ADR-012\]* *\[Source: Track 19, page 21-22, Section Identifier\]*              |
| ADR-013 | External-ID mapping and API versioning                      | IMS integration later must not need a rebuild.                                                         | External identifier table with validity dates; /api/v1 with additive changes; v2 side by side.                           | Store IMS ID as primary key                             | Mapping review UI needed in phase 2.                         | Proposed                                          | *\[Source: Track 16, page 29-30, Section IMS readiness\]* *\[Source: Track 18, page 14-16, Section Versioning\]*        |
| ADR-014 | PostgreSQL as the only central database                     | Need partial unique indexes, constraints, PITR and many writers.                                       | PostgreSQL 16+ managed; SQLite never central; browser IndexedDB only for the station queue.                              | MySQL; SQLite                                           | Single engine to operate.                                    | Proposed                                          | *\[Source: Track 17, page 25-28, Section DB comparison\]* *\[Source: Track 24, page 10-11, Section 7 Database\]*        |
| ADR-015 | Transactional outbox for future event delivery              | Future consumers need reliable events without dual writes.                                             | Outbox row in the same transaction as the attendance change; relay disabled in phase one.                                | Publish directly to a queue                             | Outbox table grows; retention job needed.                    | Proposed                                          | *\[Source: Track 24, page 16-17, Section Deliverable 5\]* *\[Source: Track 18, page 19-21, Section Outbox\]*            |

Each ADR is also expressed as a decision record with reason, alternatives, trade-offs, dependencies, evidence and approval status in DOC-030 (DEC register) *\[Source: Track 16, page 35-38, Section Handoff P\]*.

# 30. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                                                      | **Priority** | **Owner** | **Due**                          |
|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|----------------------------------|
| OQ-004 | How long must a center keep checking children in without internet (maximum offline duration)?                                                                     | Critical     | BKL       | Phase 0 (before design sign-off) |
| OQ-005 | How many centers operate now and in 12-24 months, how many active students per center, how many check-in points, and how many arrivals in the busiest 15 minutes? | Critical     | BKL       | Phase 0                          |
| OQ-007 | Is a live 'scanner connected' light mandatory, or is 'last scan received' plus a daily test card acceptable?                                                      | High         | BKL       | Phase 0                          |
| OQ-023 | What computers do centers have (OS, age, browser, free USB ports, admin rights, ownership)?                                                                       | High         | BKL       | Phase 0                          |
| OQ-024 | What internet connection and power backup does each center have (ISP, outages, backup link, IPS/UPS/generator)?                                                   | High         | BKL       | Phase 0                          |
| OQ-031 | Does BKL or the BRAC/Kumon group have a hosting policy; must data stay in Bangladesh?                                                                             | Critical     | BKL       | End of design                    |
| OQ-033 | Does BKL approve the proposed RPO 15 min / RTO 4 h, backup retention and drill schedule?                                                                          | Medium       | BKL       | Before production                |

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                                    | **Sections cited**                                                                                                                                                                                                           |
|------------|----------------------------------------------------------------------------------------------------|--------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                                 | 2 Phase one scope                                                                                                                                                                                                            |
| Track 5    | Bangladesh Hardware, Scanner and Peripheral Research (Gemini, Prices verified 1 Dec 2026, 35 pp)   | 26-27, 34-35                                                       | Decisions; Failure table                                                                                                                                                                                                     |
| Track 6    | Bangladesh Infrastructure, Hosting, Database and Compliance Research (Gemini, 31 Mar 2026, 24 pp)  | 1                                                                  | Executive summary                                                                                                                                                                                                            |
| Track 8    | Student Information and Enrollment Lifecycle Research (Claude, 1 Dec 2026, 51 pp)                  | 1, 12-14                                                           | Five ideas; Status lifecycle                                                                                                                                                                                                 |
| Track 9    | Attendance Workflow and Business Rules Research (Claude, 1 Dec 2026, 81 pp)                        | 1, 6-7, 24-26, 45-61                                               | Three layers; Interpretation; Executive summary; BR-ATT-031                                                                                                                                                                  |
| Track 10   | Exception, Edge-Case and Failure-Mode Research (Claude, 1 Dec 2026, 60 pp)                         | 58                                                                 | Recovery                                                                                                                                                                                                                     |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 1-2, 16-18, 19-21, 28-29                                           | Strategy; Readiness ladder; Exec; Pipeline                                                                                                                                                                                   |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 5, 17, 1-2, 14-15, 15-16, 21-22, 22-23, 23-24, 24-26, 29-30, 35-38 | Exec; Quality attributes ranked; Executive summary; Live updates; Decision matrix; Components (14) + edge; Hosting and environments; Backend; Event processing; Handoff G; Offline sync; IMS readiness; Handoff E; Handoff D |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 1-2, 25-28, 28-31, 31-33, 33-34, 38-39, 39-41                      | Four layers; DB comparison; One scan one transaction; Duplicates; Offline sync; Volumes; Executive summary; Timestamps; Backup                                                                                               |
| Track 18   | API and Future IMS Integration Research (Claude, 1 Dec 2026, 45 pp)                                | 1-2, 4-5, 6-7, 7-8, 14-16, 14-24, 16-17, 19-21, 23-24              | Readiness levels; Design, versioning, idempotency, errors; Exec; Modules; Acceptance test; Errors; Auth; UC7; Idempotency; Versioning; Outbox                                                                                |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 1-2, 13-16, 21-22, 53-55                                           | T-01; Decision D; Exec; Identifier                                                                                                                                                                                           |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 11-12, 12-15, 17-19, 28-30                                    | Executive summary; Freshness; Hidden constraints; Offline options; Option B requirements; Observability; Availability                                                                                                        |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 14, 4-5, 10-12, 14-18                                              | Logging; Monitoring; Backup and restore; Environments; Backup                                                                                                                                                                |
| Track 24   | Commercial Feasibility, Cost and Proposal Strategy (Claude, 1 Dec 2026 (prices checked), 48 pp)    | 9-10, 10-11, 16-17, 17-20                                          | 6 Hosting; 7 Database; 10 API readiness; 11 Tech reqs; Deliverable 5                                                                                                                                                         |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 3, 4, 2-3                                                          | 6 Rules for the documents; C5; C5, C6; C6; G4; Not conflicts; C3; 5 Open items                                                                                                                                               |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                                                                     | **Source**                         |
|-------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                                                                | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                                                                 | Brief Part 7                       |
| AB Report                           | Monthly report in IMS where a center updates relevant student status information for the previous month.                                                           | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                                                             | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                                                              | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                                                                  | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                                                          | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                                                                 | Brief Part 7                       |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                                                           | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                                                              | Brief Part 7; Track 7 CF-01        |
| API-ready                           | Designed to support future integration through controlled interfaces without fundamental rebuilding; defined by five testable deliverables.                        | Brief Part 7; Track 24 p.16-17     |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001).                                          | Track 25 B1; Track 15 p.3-4        |
| Scan credential                     | System record that maps one worksheet code value to one student while Active; a student may hold several.                                                          | Track 8 p.50-51; Track 17 p.12-13  |
| Scan event                          | Immutable record of one scan attempt (raw value, capture time, station, unique event ID, outcome).                                                                 | Track 9 p.3-6; Track 17 p.6-10     |
| Attendance event                    | Validated arrival or departure derived from a scan or a staff entry.                                                                                               | Track 17 p.6-10                    |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                                                                 | Track 9 p.24-26                    |
| Corrected / Needs review            | Session flags. Corrected = changed by a correction record; Needs review = requires staff attention.                                                                | Track 9 p.24-26                    |
| Debounce                            | Capture-side suppression of the same code at the same station within about 2 seconds (provisional).                                                                | Track 9 BR-ATT-016; Track 25 s.3   |
| Arrival guard / Departure guard     | Minimum time after an arrival before a scan can count as departure (provisional 5 min) and time after a departure in which a scan is a repeat (provisional 2 min). | Track 9 BR-ATT-007, BR-ATT-010     |
| Day close                           | Point (provisional: local midnight) when open sessions become Incomplete and enter the review queue.                                                               | Track 9 BR-ATT-015                 |
| Period lock                         | Manual lock of a reporting month after the AB Report step; later corrections need approval and are flagged.                                                        | Track 9 BR-ATT-027                 |
| Scanning station                    | Child-facing kiosk: a Chromium browser app in full-screen kiosk mode on a center PC with a USB scanner.                                                            | Track 16 p.14; Track 13 p.1        |
| Virtual COM (VCP/CDC) mode          | Scanner mode that presents a serial port; with Web Serial in Chrome/Edge the app sees connect and disconnect events.                                               | Track 15 p.16-18; Track 25 C6      |
| Companion agent                     | Optional small local program that reports scanner presence and station health; built only if the pilot shows a need.                                               | Track 25 C5; Track 22 p.12-13      |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                                                        | Track 16 p.22-23; Track 20 p.15-17 |
| Idempotency-Key                     | Request header carrying a unique key per scan so a retried request never creates a second record.                                                                  | Track 18 p.19-21; Track 17 p.31-33 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).                                                 | Track 22 p.34 (NIST)               |
| HQ                                  | BKL head office.                                                                                                                                                   | Track 19 p.19                      |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                                                      | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                                                   | Track 16 p.17                      |
| UUIDv7                              | Time-ordered universally unique identifier used for internal IDs and event IDs.                                                                                    | Track 18 p.1-2; Track 17 p.31-33   |
