<!-- SOURCE: BKL-DOC-031_Scope-and-Change-Control-Plan.docx | Drive ID: 1-ocJHiTTs_g7hGPvGfnYgu_OuIZSOcpY | Link: https://drive.google.com/file/d/1-ocJHiTTs_g7hGPvGfnYgu_OuIZSOcpY/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Scope and Change-Control Plan**

BKL-DOC-031

*Defines the baseline scope, phases, change-request process, impact analysis and approvals.*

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

| Document ID                        | BKL-DOC-031                                                                                                                                |
|------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Scope and Change-Control Plan                                                                                                              |
| Version                            | 1.0                                                                                                                                        |
| Status                             | Issued for BKL review                                                                                                                      |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                   |
| Project                            | BKL Student Attendance System                                                                                                              |
| Date                               | 1 December 2026                                                                                                                            |
| Document owner (role)              | Nimikh Project Manager                                                                                                                     |
| Intended audience                  | BKL sponsor, Nimikh delivery team                                                                                                          |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                              |
| Approval status                    | Not yet approved by BKL                                                                                                                    |
| Research tracks (required mapping) | Track 7, Track 11, Track 19, Track 20, Track 22, Track 23, Track 24, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-003, BKL-DOC-028, BKL-DOC-029, BKL-DOC-030, BKL-DOC-048                                                                            |
| File names                         | BKL-DOC-031_Scope-and-Change-Control-Plan.docx and BKL-DOC-031_Scope-and-Change-Control-Plan.pdf                                           |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**     | **Status**                          |
|-----------------------|------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Project Manager | Prepared - internal review complete |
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

**2. Approved baseline scope**

**3. In-scope features**

**4. Out-of-scope features**

**5. Phase definitions**

**6. Change-request submission**

**7. Impact analysis**

**8. Cost and timeline evaluation**

**9. Approval workflow**

**10. Version control**

**11. Release implications**

**12. Dispute prevention**

**13. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Defines the baseline scope, phases, change-request process, impact analysis and approvals. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** How the phase-one scope is fixed, what is in and out, how phases are defined, and how changes are requested, analysed, costed, approved, versioned and released so that disputes are prevented. No scope is approved yet: the 'approved baseline' becomes approved only when BKL signs the design baseline.

**Audience.** BKL sponsor, Nimikh delivery team. **Owner role.** Nimikh Project Manager.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Approved baseline scope

Proposed baseline: the PRD (DOC-003) feature list with acceptance criteria and the NFR set (DOC-018), frozen at design sign-off (milestone M2) as a schedule to the contract *\[Source: Track 24, page 34-36, Section Scope control\]*. Baseline status: Proposed - awaiting BKL approval. Track 7 found 44 requirements in the brief, 30 ambiguities and missing pilot and production requirements, which the baseline resolves or lists as open questions *\[Source: Track 7, page 1, Section Verdict\]*.

# 3. In-scope features

| **Area**                               | **Phase 1, from the pilot release (P1)** | **Phase 1, production release (P1P)** | **Phase 2 (P2)** |
|----------------------------------------|------------------------------------------|---------------------------------------|------------------|
| Scan capture at the scanning station   | 12                                       | 0                                     | 0                |
| Attendance interpretation              | 18                                       | 0                                     | 0                |
| Child feedback                         | 5                                        | 0                                     | 0                |
| Live dashboard                         | 6                                        | 0                                     | 0                |
| Attendance history                     | 3                                        | 0                                     | 0                |
| Manual entry and correction            | 9                                        | 0                                     | 0                |
| Day close and incomplete sessions      | 3                                        | 0                                     | 0                |
| Student management                     | 5                                        | 2                                     | 0                |
| Worksheet code (credential) management | 5                                        | 0                                     | 0                |
| Center management and settings         | 2                                        | 0                                     | 0                |
| Users, roles and authentication        | 7                                        | 0                                     | 0                |
| Station, scanner and readiness         | 6                                        | 0                                     | 0                |
| Reports and exports                    | 6                                        | 1                                     | 1                |
| Student data import                    | 4                                        | 0                                     | 0                |
| Offline tolerance and synchronization  | 6                                        | 0                                     | 0                |
| Audit trail                            | 2                                        | 1                                     | 0                |
| Paper fallback                         | 1                                        | 0                                     | 0                |
| Language and localization              | 3                                        | 0                                     | 0                |
| Integration readiness and data rights  | 6                                        | 1                                     | 0                |

*Functional requirements by area and phase; full list DOC-003 and DOC-004.*

Phase one is Track 11's Option B 'Operationally Complete MVP' delivered through an Option A pilot gate *\[Source: Track 11, page 1-2, Section Recommendation\]*. Track 24's scope table separates pilot MVP, initial release, optional and excluded items *\[Source: Track 24, page 4-5, Section 3 Scope table\]*.

# 4. Out-of-scope features

- IMS integration, automatic AB Report filing, any IMS change (phase 2 after paid discovery).

- Parent notifications, SMS, portals; native mobile apps.

- Fees, billing, grading, timetables, worksheet management, LMS, analytics or AI.

- Biometrics, face, RFID, photos, geolocation.

- Hardware supply, center PCs, networking, internet; legal advice; data clean-up; 24/7 support.

*\[Source: Track 11, page 1-2, Section Out of P1\]* *\[Source: Track 24, page 34-36, Section Exclusions\]*

# 5. Phase definitions

| **Phase** | **Name**                                                              | **Content**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | **Basis**                                                                                                                |
|-----------|-----------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------|
| Phase 0   | Discovery and project validation                                      | Resolve critical BKL questions; validate worksheet identifiers with real samples; obtain sample student data; survey center computers, internet and power; bench-test scanners; agree scope; approve architecture and hosting after counsel review; establish baselines.                                                                                                                                                                                                                                                                                                                            | *\[Source: Track 25, page 4, Section 5 open items\]* *\[Source: Track 24, page 20, Section 12 Implementation timeline\]* |
| Phase 1   | Standalone attendance system (pilot release, then production release) | Independent student and identifier management; centers; authorized staff access; scanner check-in and check-out; live present list; timestamps; stay duration; history; duplicate protection; unknown-code handling; manual correction with preserved originals; basic reports and monthly summary export; scanner readiness to the extent detectable; persistence through restart; offline-tolerant scan station (bounded, subject to BKL approval of offline depth); security and privacy controls; backup and restore; essential monitoring; API-ready internal architecture; pilot and rollout. | *\[Source: Track 25, page 2, Section C5 architecture\]* *\[Source: Track 11, page 1, Section Executive summary\]*        |
| Phase 2   | IMS integration and extended capabilities                             | Actual IMS integration after paid discovery; student synchronization; attendance export or synchronization; automated AB Report support if IMS allows and BKL approves; expanded head-office reporting; additional operational integrations.                                                                                                                                                                                                                                                                                                                                                        | *\[Source: Track 18, page 4, Section API readiness levels\]* *\[Source: Track 24, page 17, Section 10 API readiness\]*   |
| Phase 3   | Optional future enhancements                                          | Only where justified and approved: additional analytics and administrative reporting; enhanced device monitoring (companion agent); additional integrations; approved mobile or notification features. No AI, biometrics, parent portals or ERP functions without a demonstrated requirement, privacy review and BKL approval.                                                                                                                                                                                                                                                                      | *\[Source: Track 11, page 1, Section Out of phase one\]*                                                                 |

# 6. Change-request submission

1.  Anyone may raise a request; BKL's named authority submits it in writing (form below).

2.  Nimikh logs it with an ID (CR-###) in the change log, which appears in every status report.

3.  During the pilot, requests are logged, not built, unless they fix a blocking defect; pilot improvements are capped *\[Source: Track 23, page 8-10, Section Scope rule\]* *\[Source: Track 24, page 34-36, Section Scope control\]*.

| **CR form field**      | **Content**                                   |
|------------------------|-----------------------------------------------|
| ID, date, requester    | CR-###; BKL named authority                   |
| Description and reason | What and why, with evidence                   |
| Affected requirements  | FR/NFR/BR-ATT IDs                             |
| Urgency                | Blocking / next release / later               |
| Impact analysis        | Completed by Nimikh                           |
| Decision               | Approved / rejected / deferred, by whom, date |

# 7. Impact analysis

Each request is assessed for effort, price, timeline, risk, affected documents, test impact and privacy or security impact. Any change to scanning, rules, storage or sync repeats hardware validation (G2) and recovery tests; changes to authentication or roles repeat the authorization matrix *\[Source: Track 21, page 40-42, Section Post-G2 changes\]* *\[Source: Track 19, page 44-46, Section Authorization matrix\]*. A change that alters a provisional NFR target needs BKL approval because targets are not contractual guarantees *\[Source: Track 20, page 47-48, Section RK-02\]*.

# 8. Cost and timeline evaluation

Nimikh replies within 3 working days with effort, price, timeline and risk; requests under 1 person-day are batched monthly or taken from included support hours; larger ones are priced at the agreed day rate (CR policy 1-5) *\[Source: Track 24, page 34-36, Section CR policy\]*. Track 11 suggests a swap pool so that a new Should can replace an existing Should or Could without changing price *\[Source: Track 11, page 1-2, Section Change control\]*.

# 9. Approval workflow

1.  Nimikh project lead reviews the impact analysis.

2.  BKL named authority approves in writing (approvals within 5 working days, ASM-018).

3.  Workflow-changing releases need BKL approval before deployment *\[Source: Track 22, page 6-7, Section Release rules\]*.

4.  Changes to gates, scope or rollout order go to the steering forum *\[Source: Track 23, page 36-38, Section Forums\]*.

# 10. Version control

Documents carry version and revision history; requirements keep stable IDs; the baseline is versioned (v1.0 at design sign-off); code and infrastructure in Git; semantic versions for server, station and API *\[Source: Track 22, page 6-7, Section Release rules\]*. Superseded content is marked, never deleted.

# 11. Release implications

Approved changes are scheduled into a release; configuration changes count as releases; release notes go to BKL before deployment; post-G2 changes to scanning, rules, storage or sync repeat G2 and recovery tests *\[Source: Track 22, page 6-7, Section Config change = release\]* *\[Source: Track 21, page 40-42, Section Gates\]*.

# 12. Dispute prevention

- Acceptance criteria per feature in the contract schedule; warranty covers defects against the signed specification only (DEC-027) *\[Source: Track 24, page 33, Section Warranty\]*.

- Provisional targets are labelled and never contractual until BKL approves them after pilot data.

- Exclusions written into the contract; IMS excluded in writing *\[Source: Track 24, page 42-43, Section Recommendation 7\]*.

- Decision log (DOC-032) records every BKL decision with date and approver; Track 25's open items are tracked until closed *\[Source: Track 25, page 4, Section 5 Open items\]*.

- Change log visible in every status report.

| **ID**   | **Risk**                                                 | **Probability** | **Impact** | **Priority** | **Mitigation**                                                 | **Owner** |
|----------|----------------------------------------------------------|-----------------|------------|--------------|----------------------------------------------------------------|-----------|
| RISK-020 | Scope creep toward a school ERP.                         | Medium          | Medium     | Medium       | Change control; scope rule in pilot; exclusions in contract.   | Joint     |
| RISK-021 | BKL expects automatic AB Reports in phase one.           | Medium          | Medium     | Medium       | State clearly that the export is a manual aid; IMS is phase 2. | Joint     |
| RISK-026 | Provisional targets copied into contracts as guarantees. | Medium          | High       | High         | Label as objectives until pilot data; review after 3 months.   | Nimikh    |
| RISK-036 | Slow BKL approvals delay the schedule.                   | High            | Medium     | High         | Approval turnaround in contract; decision log.                 | BKL       |

# 13. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                               | **Priority** | **Owner** | **Due**   |
|--------|----------------------------------------------------------------------------|--------------|-----------|-----------|
| OQ-043 | Who signs each quality gate and rollout gate, and who are the UAT testers? | High         | BKL       | Before G1 |
| OQ-050 | Who approves for BKL and can approvals be given within 5 working days?     | Medium       | BKL       | Contract  |
| OQ-055 | Which package (A, B or C) and what budget and decision date?               | High         | BKL       | Contract  |

# References

| **Source** | **Title**                                                                                          | **Pages cited**               | **Sections cited**                                                                                                            |
|------------|----------------------------------------------------------------------------------------------------|-------------------------------|-------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                            | 2 Phase one scope                                                                                                             |
| Track 7    | Requirement Gap and Assumption Analysis (Claude, 1 Dec 2026, 52 pp)                                | 1                             | Verdict                                                                                                                       |
| Track 11   | Product Scope, Feature Discovery and Prioritization (Claude, 1 Dec 2026, 59 pp)                    | 1, 1-2                        | Recommendation; Out of P1; Executive summary; Out of phase one; Change control                                                |
| Track 18   | API and Future IMS Integration Research (Claude, 1 Dec 2026, 45 pp)                                | 4                             | API readiness levels                                                                                                          |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 44-46                         | Authorization matrix                                                                                                          |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 47-48                    | Executive summary; RK-02                                                                                                      |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 40-42                         | Post-G2 changes; Gates                                                                                                        |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 6-7                           | Release rules; Config change = release                                                                                        |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 8-10, 36-38                   | Scope rule; Forums                                                                                                            |
| Track 24   | Commercial Feasibility, Cost and Proposal Strategy (Claude, 1 Dec 2026 (prices checked), 48 pp)    | 17, 20, 33, 4-5, 34-36, 42-43 | Scope control; 3 Scope table; Exclusions; 12 Implementation timeline; 10 API readiness; CR policy; Warranty; Recommendation 7 |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 2, 4                          | 6 Rules for the documents; 5 open items; C5 architecture; 5 Open items                                                        |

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
| Stay Duration                       | Calculated elapsed time between the arrival and departure of a Closed session; time on premises, not instructional time.                    | Brief Part 7; Track 9 p.19         |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                                    | Brief Part 7                       |
| Manual Correction                   | Authorized modification of attendance information that preserves the original evidence and the correction history.                          | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                                       | Brief Part 7; Track 7 CF-01        |
| API-ready                           | Designed to support future integration through controlled interfaces without fundamental rebuilding; defined by five testable deliverables. | Brief Part 7; Track 24 p.16-17     |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001).                   | Track 25 B1; Track 15 p.3-4        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                                          | Track 9 p.24-26                    |
| Day close                           | Point (provisional: local midnight) when open sessions become Incomplete and enter the review queue.                                        | Track 9 BR-ATT-015                 |
| Scanning station                    | Child-facing kiosk: a Chromium browser app in full-screen kiosk mode on a center PC with a USB scanner.                                     | Track 16 p.14; Track 13 p.1        |
| Companion agent                     | Optional small local program that reports scanner presence and station health; built only if the pilot shows a need.                        | Track 25 C5; Track 22 p.12-13      |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                                 | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).                          | Track 22 p.34 (NIST)               |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                               | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                            | Track 16 p.17                      |
