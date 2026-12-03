<!-- SOURCE: BKL-DOC-012_Technical-Requirements-Document-TRD.docx | Drive ID: 18fdWexIkIoKrqpNB5hG5S4n0_8utWMnn | Link: https://drive.google.com/file/d/18fdWexIkIoKrqpNB5hG5S4n0_8utWMnn/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Technical Requirements Document (TRD)**

BKL-DOC-012

*States technology, platform, browser, hardware, network, environment and infrastructure requirements.*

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

| Document ID                        | BKL-DOC-012                                                                                                                               |
|------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Technical Requirements Document (TRD)                                                                                                     |
| Version                            | 1.0                                                                                                                                       |
| Status                             | Issued for BKL review                                                                                                                     |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                               |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                  |
| Project                            | BKL Student Attendance System                                                                                                             |
| Date                               | 1 December 2026                                                                                                                           |
| Document owner (role)              | Nimikh CTO                                                                                                                                |
| Intended audience                  | Nimikh engineering and DevOps, BKL IT                                                                                                     |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                             |
| Approval status                    | Not yet approved by BKL                                                                                                                   |
| Research tracks (required mapping) | Track 5, Track 6, Track 15, Track 16, Track 19, Track 20, Track 22, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-011, BKL-DOC-016, BKL-DOC-018, BKL-DOC-022, BKL-DOC-024                                                                           |
| File names                         | BKL-DOC-012_Technical-Requirements-Document-TRD.docx and BKL-DOC-012_Technical-Requirements-Document-TRD.pdf                              |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role** | **Status**                          |
|-----------------------|--------------------|-------------------------------------|
| Nimikh document owner | Nimikh CTO         | Prepared - internal review complete |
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

**2. Application technology requirements**

**3. Frontend requirements**

**4. Backend requirements**

**5. Programming-language/framework evaluation**

**6. Database technology**

**7. Hosting**

**8. Operating systems**

**9. Browsers**

**10. Scanner protocols**

**11. Hardware requirements**

**12. Network requirements**

**13. Security requirements**

**14. Development environment**

**15. Testing environment**

**16. Deployment requirements**

**17. Infrastructure requirements**

**18. Monitoring**

**19. Backup**

**20. Technical dependencies**

**21. Technology selection rationale**

**22. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** States technology, platform, browser, hardware, network, environment and infrastructure requirements. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** Technology, platform, hosting, browser, operating-system, scanner, hardware, network, security, environment, deployment, infrastructure, monitoring and backup requirements, with a technology-selection rationale that is not based on popularity.

**Audience.** Nimikh engineering and DevOps, BKL IT. **Owner role.** Nimikh CTO.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Application technology requirements

| **ID** | **Requirement**                                                                 | **Source**                                                          |
|--------|---------------------------------------------------------------------------------|---------------------------------------------------------------------|
| TRQ-01 | Modular monolith, one deployable, module-owned tables                           | *\[Source: Track 16, page 35-38, Section Handoff E\]*               |
| TRQ-02 | Web technology for both station and staff app (PWA for the station)             | *\[Source: Track 16, page 35-38, Section Handoff D\]*               |
| TRQ-03 | REST/JSON /api/v1 described in OpenAPI 3.1 or 3.2 (recorded at design sign-off) | *\[Source: Track 16, page 14-15, Section Backend\]*                 |
| TRQ-04 | PostgreSQL 16+ as the only central database                                     | *\[Source: Track 25, page 4, Section Defaults\]*                    |
| TRQ-05 | Container image deployed by CI/CD with one-click rollback                       | *\[Source: Track 22, page 4-7, Section Environments and releases\]* |
| TRQ-06 | No runtime dependency on IMS or any BKL system                                  | *\[Source: Track 20, page 35-45, Section DUR-009\]*                 |

# 3. Frontend requirements

- Station: Chromium kiosk route; IndexedDB with durability 'strict'; navigator.storage.persist() requested and the result shown; service worker for offline start *\[Source: Track 20, page 15-17, Section Durability\]*.

- Staff: responsive 1366x768 down to phone; INP \<= 200 ms p75 (NFR-007); full Bangla and English strings; WCAG 2.2 AA.

- No business rules in the client; the server decides arrival or departure.

# 4. Backend requirements

- One transaction per scan; idempotency store; SSE endpoint; database-backed job queue; problem-details errors; structured logging *\[Source: Track 16, page 14-15, Section Backend\]*.

- Synchronous commit always on (NFR-025); insert-only role for ledger tables.

# 5. Programming-language/framework evaluation

| **Option**                                                          | **Strengths for this project**                                     | **Concerns**                                                        | **Verdict** |
|---------------------------------------------------------------------|--------------------------------------------------------------------|---------------------------------------------------------------------|-------------|
| TypeScript front end (React or similar) + TypeScript (Node) backend | One language across station, staff app and API; mature PWA tooling | Node ecosystem supply-chain risk (mitigated by dependency scanning) | Candidate   |
| TypeScript front end + Python (Django or FastAPI) backend           | Strong ORM and admin tooling; clear typing with schemas            | Two languages                                                       | Candidate   |
| Laravel, Java, .NET                                                 | Viable                                                             | Only if they are Nimikh's proven stack                              | Alternative |

*\[Source: Track 24, page 17-20, Section 11 Tech reqs\]*

### Technology stack

| **Decision**                | Technology: TypeScript web app (one codebase, kiosk route and staff route, PWA); backend TypeScript (Node) or Python chosen from Nimikh's team strengths; PostgreSQL 16+; Docker on managed hosting; CI/CD. |
|-----------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Reason**                  | Track 24 section 11 recommends choosing Nimikh's proven stack, not popularity.                                                                                                                              |
| **Alternatives considered** | Laravel, Java, .NET                                                                                                                                                                                         |
| **Trade-offs**              | Final language recorded at design sign-off                                                                                                                                                                  |
| **Dependencies**            | Nimikh team skills                                                                                                                                                                                          |
| **Evidence**                | *\[Source: Track 24, page 17-20, Section 11 Tech reqs\]*                                                                                                                                                    |
| **Approval status**         | Nimikh technical decision (proposed)                                                                                                                                                                        |

Selection criteria, in order: fit for idempotent transactional writes and SSE; offline PWA support; team proficiency (fewest defects); long-term support; licence cost zero; hiring pool in Bangladesh. Popularity alone is not a criterion.

# 6. Database technology

PostgreSQL: partial unique indexes, CHECK constraints, timestamptz, many concurrent writers, PITR. MySQL lacks partial indexes (generated-column workaround); SQLite is single-writer and suitable only as a local buffer *\[Source: Track 17, page 25-28, Section DB comparison\]*. Track 6 reached the same split (PostgreSQL central, SQLite local only if a hybrid is chosen) *\[Source: Track 6, page 23-24, Section Decisions\]*. The station uses IndexedDB, not a second database engine.

# 7. Hosting

### Hosting region

| **Decision**                | Host in DigitalOcean Singapore (Bangalore or AWS Mumbai as alternatives) provisionally, with a priced Bangladesh-hosted fallback; final region after counsel review. |
|-----------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Reason**                  | No hyperscaler region in Bangladesh; Feb 2026 amendment narrowed in-country copy to restricted data and CII; child-data classification unconfirmed.                  |
| **Alternatives considered** | Bangladesh VPS (Alpha Net KVM); National Data Centre; AWS/Azure                                                                                                      |
| **Trade-offs**              | Latency 85-120 ms to Singapore; legal uncertainty                                                                                                                    |
| **Dependencies**            | OQ-010, OQ-031                                                                                                                                                       |
| **Evidence**                | *\[Source: Track 25, page 3, Section G4\]* *\[Source: Track 24, page 9-10, Section 6 Hosting\]* *\[Source: Track 6, page 1, Section Executive summary\]*             |
| **Approval status**         | Proposed - awaiting BKL approval                                                                                                                                     |

No major public cloud region exists inside Bangladesh; traffic reaches Singapore or India over submarine links; in-country options include the National Data Centre and private data centers *\[Source: Track 16, page 21-22, Section Hosting\]* *\[Source: Track 6, page 1, Section Executive summary\]*. Indicative Dhaka-Singapore round trip 85-120 ms *\[Source: Track 20, page 9, Section Latency\]*.

# 8. Operating systems

| **Device**     | **Supported**                                                                                      | **Notes**                                     | **Source**                                                |
|----------------|----------------------------------------------------------------------------------------------------|-----------------------------------------------|-----------------------------------------------------------|
| Station PC     | Windows 11; Windows 10 only with paid extended updates (flagged)                                   | Windows 10 security updates ended 14 Oct 2025 | *\[Source: Track 20, page 27-28, Section Compatibility\]* |
| Staff devices  | Windows 11/10, Ubuntu LTS, Android tablet; macOS/iPad best effort                                  | \-                                            | *\[Source: Track 20, page 27-28, Section Compatibility\]* |
| Market context | Windows 69.25% of desktop traffic in Bangladesh; Windows 11 73.61% vs Windows 10 25.2% (June 2026) | Informs the PC survey                         | *\[Source: Track 15, page 25-26, Section Bangladesh\]*    |

# 9. Browsers

Current and previous Chrome and Edge; Firefox best effort for staff; Internet Explorer and private windows not supported (station warns if persistence is refused) *\[Source: Track 20, page 27-28, Section Compatibility\]*. Web Serial requires Chrome/Edge 89+ and a one-time port grant per PC *\[Source: Track 15, page 1-2, Section Exec\]*.

# 10. Scanner protocols

| **Mode**                           | **Browser visibility**                                  | **Use**                 |
|------------------------------------|---------------------------------------------------------|-------------------------|
| USB HID keyboard (wedge)           | None: no device identity; readiness from last good scan | Baseline                |
| USB CDC / virtual COM + Web Serial | Connect/disconnect events in Chrome/Edge                | Optional Tier 2         |
| HID POS / SNAPI via local agent    | Presence and data                                       | Tier 3 only on triggers |
| Bluetooth / 2.4 GHz                | \-                                                      | Rejected (wired only)   |

*\[Source: Track 15, page 26-27, Section Comparison matrix\] \[Source: Track 5, page 34-35, Section Decisions\] \[Source: Track 22, page 12-13, Section Scanner monitoring\]*

# 11. Hardware requirements

| **ID** | **Title**             | **Requirement**                                                                                                                                                                                                                                                                                                            | **Phase** | **Basis**            | **Related**    | **Verification**              |
|--------|-----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------|----------------------|----------------|-------------------------------|
| HW-001 | Scanner category      | Corded USB 2D area-imager presentation scanner (hands-free stand). Exact model: Requires validation with real BKL worksheets. *\[Source: Track 24, page 11-14, Section 8 Scanners\]* *\[Source: Track 5, page 34-35, Section Decisions\]*                                                                                  | P1        | Research-recommended | FR-002         | Bench test (DOC-043)          |
| HW-002 | Scanner configuration | Keyboard (HID) mode with Enter suffix, optional unique prefix, same-symbol timeout about 1.5 s, batch mode off, beep disabled or neutral; virtual-COM mode where Web Serial is used. *\[Source: Track 15, page 28-29, Section Tier 1\]* *\[Source: Track 13, page 48, Section Physical\]*                                  | P1        | Research-recommended | FR-002, FR-033 | Configuration record check    |
| HW-005 | Station PC            | Windows 11 (Windows 10 only with paid extended updates, flagged), current Chrome or Edge, one free rear USB port, dedicated non-admin kiosk account, auto-start, sleep and USB selective suspend disabled. *\[Source: Track 20, page 27-28, Section Compatibility\]* *\[Source: Track 5, page 23-24, Section OS hazards\]* | P1        | Research-recommended | FR-008         | Site survey and commissioning |
| HW-006 | Station screen        | At least 1024x768, in staff line of sight, facing away from the entrance and guardians; speakers on. *\[Source: Track 20, page 27-28, Section Compatibility\]* *\[Source: Track 23, page 22-24, Section Placement\]*                                                                                                       | P1        | Research-recommended | FR-032         | Commissioning check           |
| HW-009 | Power protection      | UPS for station PC and router, router/ONU mini-UPS, surge protection; UPS sizing only after a load survey (Quote required). *\[Source: Track 5, page 24-25, Section Power\]* *\[Source: Track 20, page 51-52, Section Recommendations\]*                                                                                   | P1        | Research-recommended | \-             | Pull-plug drill               |
| HW-014 | Staff devices         | Any PC, laptop or tablet with a supported browser at 1366x768 or larger. *\[Source: Track 20, page 27-28, Section Compatibility\]*                                                                                                                                                                                         | P1        | Research-recommended | \-             | Compatibility test            |
| HW-016 | Test card             | Printed test card with a reserved test code per center. *\[Source: Track 22, page 12-13, Section Daily opening self-test\]* *\[Source: Track 21, page 16-18, Section Start-of-day test card\]*                                                                                                                             | P1        | Research-recommended | FR-010, FR-081 | Commissioning check           |

# 12. Network requirements

Outbound HTTPS 443 only, NAT, no inbound ports; works over a mobile hotspot at 1 Mbps; a backup link (4G dongle or dual-WAN router) is recommended *\[Source: Track 20, page 27-28, Section Compatibility\]* *\[Source: Track 6, page 2, Section Connectivity\]*. Fixed broadband is concentrated in Dhaka, Chattogram and divisional HQs; suburban overhead fiber is vulnerable to monsoon and roadworks *\[Source: Track 6, page 2, Section Connectivity\]*.

# 13. Security requirements

TLS 1.2+ with HSTS; encryption at rest; Argon2id; MFA for HQ and technical administrators; ASVS 5.0 L1 for all and L2 for authentication, session, access and logging; vulnerability management critical \<= 7 days, high \<= 30 days *\[Source: Track 20, page 35-45, Section SEC-001 to SEC-011\]* *\[Source: Track 19, page 39-42, Section MVP controls\]*. Full list: DOC-017.

# 14. Development environment

- Git repository with protected main branch, code review, dependency and secret scanning, SAST in CI *\[Source: Track 19, page 44-46, Section Security testing\]*.

- Local development with generated fixtures only; no production data outside production *\[Source: Track 22, page 4-5, Section Environments\]*.

# 15. Testing environment

CI test environment reset per run; staging with generated or irreversibly anonymised data for QA and BKL UAT; a bench with 2-3 scanner models, Windows 10/11 and Chrome/Edge for hardware tests *\[Source: Track 15, page 29-30, Section Bench test\]*. Detail: DOC-035.

# 16. Deployment requirements

- SemVer for server, station and API; the server accepts the previous station event format for at least two releases *\[Source: Track 22, page 6-7, Section Release rules\]*.

- Expand-then-contract migrations; previous artifact always deployable; production deploy approved by the Nimikh tech lead; workflow-changing releases approved by BKL.

- Station updates via release channel, never during operating hours, automatic rollback on repeated crash *\[Source: Track 22, page 22-23, Section Station updates\]*.

# 17. Infrastructure requirements

| **Item**       | **Package B baseline (indicative)**                  | **Source**                                                     |
|----------------|------------------------------------------------------|----------------------------------------------------------------|
| App server     | 2 vCPU / 4 GiB container host                        | *\[Source: Track 24, page 9-10, Section 6 Hosting\]*           |
| Database       | Managed PostgreSQL 2 GiB (standby only in Package C) | *\[Source: Track 24, page 10-11, Section 7 Database\]*         |
| Staging        | 1 vCPU / 2 GiB                                       | *\[Source: Track 24, page 26-28, Section 16 Recurring cloud\]* |
| Object storage | Exports and backups; second provider for dumps       |                                                                |
| Monitoring     | Uptime checks and error tracking                     |                                                                |

# 18. Monitoring

Signals and thresholds: DOC-024. Minimum: external health check every minute (alert within 5 min), synthetic scan every 5 min in operating hours, station heartbeat every 60 s, silent-station alert after 10 min in session, unsent \> 30 min alert, backup alerts within 1 h *\[Source: Track 20, page 35-45, Section OBS-001 to OBS-010\]*.

# 19. Backup

See DOC-023 and DEC-011. Production can write but not delete backups; encryption keys held by two Nimikh people plus a sealed copy at BKL *\[Source: Track 22, page 14-16, Section Backup\]*.

# 20. Technical dependencies

| **ID**  | **Dependency**                                                                                      | **Provider**    | **Needed by**       | **Affects**                             | **Source**                                                                                                 |
|---------|-----------------------------------------------------------------------------------------------------|-----------------|---------------------|-----------------------------------------|------------------------------------------------------------------------------------------------------------|
| DEP-001 | At least 50 real worksheets (both programs, several levels, new and used) from at least two centers | BKL             | Discovery week 1    | Scanner choice, parser, identity design | *\[Source: Track 24, page 34-36, Section Dependencies\]* *\[Source: Track 21, page 16-18, Section HW-01\]* |
| DEP-005 | Site survey of each pilot center                                                                    | BKL with Nimikh | Phase 0             | Station setup, UPS, network             | *\[Source: Track 7, page 34-36, Section DEP-05\]* *\[Source: Track 23, page 22-24, Section Readiness\]*    |
| DEP-006 | Scanner bench-test results                                                                          | Nimikh          | Before procurement  | Hardware BOQ                            | *\[Source: Track 7, page 34-36, Section DEP-06\]* *\[Source: Track 15, page 29-30, Section Pilot plan\]*   |
| DEP-007 | Hosting decision                                                                                    | BKL             | End of design       | Deployment                              | *\[Source: Track 24, page 34-36, Section Dependencies\]*                                                   |
| DEP-010 | Scanners delivered two weeks before pilot                                                           | BKL or supplier | Pilot minus 2 weeks | Commissioning                           | *\[Source: Track 24, page 34-36, Section Dependencies\]*                                                   |
| DEP-015 | Cloud account in BKL's name or re-bill agreement                                                    | BKL             | Before pilot        | Hosting                                 | *\[Source: Track 24, page 26-28, Section 16 Recurring cloud\]*                                             |
| DEP-016 | Third parties: cloud provider, ISP, scanner suppliers                                               | External        | Ongoing             | Operations                              | *\[Source: Track 22, page 23-25, Section External level\]*                                                 |

# 21. Technology selection rationale

Every choice traces to a requirement, not to popularity: PostgreSQL for constraints that enforce attendance integrity; a browser PWA because it installs by link and needs no driver; keyboard-mode scanners because they are driver-free on Windows and locally available with warranty; managed hosting because Nimikh's operating load must stay proportional to a small team *\[Source: Track 5, page 23-24, Section OS and hazards\]* *\[Source: Track 16, page 35-38, Section Handoff\]*. Track 25 rules apply where tracks disagree *\[Source: Track 25, page 4, Section Rules\]*.

# 22. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                    | **Priority** | **Owner** | **Due**       |
|--------|-----------------------------------------------------------------------------------------------------------------|--------------|-----------|---------------|
| OQ-023 | What computers do centers have (OS, age, browser, free USB ports, admin rights, ownership)?                     | High         | BKL       | Phase 0       |
| OQ-024 | What internet connection and power backup does each center have (ISP, outages, backup link, IPS/UPS/generator)? | High         | BKL       | Phase 0       |
| OQ-031 | Does BKL or the BRAC/Kumon group have a hosting policy; must data stay in Bangladesh?                           | Critical     | BKL       | End of design |
| OQ-032 | Will the cloud account be in BKL's name with Nimikh as administrator, or re-billed by Nimikh?                   | Medium       | BKL       | Before pilot  |

# References

| **Source** | **Title**                                                                                          | **Pages cited**                           | **Sections cited**                                                                                                                           |
|------------|----------------------------------------------------------------------------------------------------|-------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                        | 2 Phase one scope                                                                                                                            |
| Track 5    | Bangladesh Hardware, Scanner and Peripheral Research (Gemini, Prices verified 1 Dec 2026, 35 pp)   | 23-24, 24-25, 34-35                       | Decisions; OS hazards; Power; OS and hazards                                                                                                 |
| Track 6    | Bangladesh Infrastructure, Hosting, Database and Compliance Research (Gemini, 31 Mar 2026, 24 pp)  | 1, 2, 23-24                               | Decisions; Executive summary; Connectivity                                                                                                   |
| Track 7    | Requirement Gap and Assumption Analysis (Claude, 1 Dec 2026, 52 pp)                                | 34-36                                     | DEP-05; DEP-06                                                                                                                               |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 48                                        | Physical                                                                                                                                     |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 1-2, 25-26, 26-27, 28-29, 29-30           | Bangladesh; Exec; Comparison matrix; Tier 1; Bench test; Pilot plan                                                                          |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 14-15, 21-22, 35-38                       | Handoff E; Handoff D; Backend; Hosting; Handoff                                                                                              |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 25-28                                     | DB comparison                                                                                                                                |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 39-42, 44-46                              | MVP controls; Security testing                                                                                                               |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 9, 1-2, 15-17, 27-28, 35-45, 51-52        | Executive summary; DUR-009; Durability; Latency; Compatibility; Recommendations; SEC-001 to SEC-011; OBS-001 to OBS-010                      |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 16-18                                     | Start-of-day test card; HW-01                                                                                                                |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 4-5, 4-7, 6-7, 12-13, 14-16, 22-23, 23-25 | Environments and releases; Scanner monitoring; Daily opening self-test; Environments; Release rules; Station updates; Backup; External level |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 22-24                                     | Placement; Readiness                                                                                                                         |
| Track 24   | Commercial Feasibility, Cost and Proposal Strategy (Claude, 1 Dec 2026 (prices checked), 48 pp)    | 9-10, 10-11, 11-14, 17-20, 26-28, 34-36   | 11 Tech reqs; 6 Hosting; 8 Scanners; 7 Database; 16 Recurring cloud; Dependencies                                                            |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 3, 4                                      | 6 Rules for the documents; Defaults; G4; Rules; 5 Open items                                                                                 |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                       | **Source**                         |
|-------------------------------------|----------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                  | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                   | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                               | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                    | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.            | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                   | Brief Part 7                       |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                             | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                | Brief Part 7; Track 7 CF-01        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                   | Track 9 p.24-26                    |
| Virtual COM (VCP/CDC) mode          | Scanner mode that presents a serial port; with Web Serial in Chrome/Edge the app sees connect and disconnect events. | Track 15 p.16-18; Track 25 C6      |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                          | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).   | Track 22 p.34 (NIST)               |
| HQ                                  | BKL head office.                                                                                                     | Track 19 p.19                      |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.        | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                     | Track 16 p.17                      |
| WCAG 2.2 AA                         | Web Content Accessibility Guidelines 2.2, conformance level AA.                                                      | Track 20 p.35-45; Track 3 p.8      |
| ASVS                                | OWASP Application Security Verification Standard (version 5.0).                                                      | Track 19 p.37-39; Track 20 p.35-45 |
