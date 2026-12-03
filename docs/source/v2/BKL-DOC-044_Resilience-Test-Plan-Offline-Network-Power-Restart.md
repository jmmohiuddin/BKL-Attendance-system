<!-- SOURCE: BKL-DOC-044_Resilience-Test-Plan-Offline-Network-Power-Restart.docx | Drive ID: 1_yriW7inisbRsMH-XTkDfwD6DIh2hfXo | Link: https://drive.google.com/file/d/1_yriW7inisbRsMH-XTkDfwD6DIh2hfXo/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Offline, Network, Power-Loss and Restart Resilience Test Plan**

BKL-DOC-044

*Fault-injection test plan proving no confirmed scan is lost and no lost scan is shown as confirmed.*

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

| Document ID                        | BKL-DOC-044                                                                                                                                                   |
|------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Offline, Network, Power-Loss and Restart Resilience Test Plan                                                                                                 |
| Version                            | 1.0                                                                                                                                                           |
| Status                             | Issued for BKL review                                                                                                                                         |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                                   |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                                      |
| Project                            | BKL Student Attendance System                                                                                                                                 |
| Date                               | 1 December 2026                                                                                                                                               |
| Document owner (role)              | Nimikh QA Lead (reliability)                                                                                                                                  |
| Intended audience                  | Nimikh QA and engineering                                                                                                                                     |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                                 |
| Approval status                    | Not yet approved by BKL                                                                                                                                       |
| Research tracks (required mapping) | Track 5, Track 6, Track 10, Track 15, Track 16, Track 17, Track 20, Track 21, Track 22, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-018, BKL-DOC-019, BKL-DOC-021, BKL-DOC-022, BKL-DOC-023, BKL-DOC-035, BKL-DOC-045, BKL-DOC-054                                                        |
| File names                         | BKL-DOC-044_Resilience-Test-Plan-Offline-Network-Power-Restart.docx and BKL-DOC-044_Resilience-Test-Plan-Offline-Network-Power-Restart.pdf                    |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**           | **Status**                          |
|-----------------------|------------------------------|-------------------------------------|
| Nimikh document owner | Nimikh QA Lead (reliability) | Prepared - internal review complete |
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

**2. The invariant under test**

**3. Why this matters in Bangladesh**

**4. Architecture under test**

**5. Fault-injection tests**

**6. Station failure modes**

**7. Offline synchronization cases**

**8. Evidence**

**9. Pass criteria**

**10. Drills in the pilot**

**11. Report template**

**12. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Fault-injection test plan proving no confirmed scan is lost and no lost scan is shown as confirmed. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** The fault-injection plan that proves the central promise of the station: no confirmed scan is lost, and no lost scan is shown as confirmed. It covers restarts, power cuts before, during and after a write, internet loss and slow links, server and database outages, scanner disconnection, full storage, wrong clocks, interrupted synchronization, offline sync conflicts, evidence collection and pass criteria. The depth of offline operation is a BKL decision (OQ-004); every test states its expected result for the offline-tolerant station and, where different, for an online-only station.

**Audience.** Nimikh QA and engineering. **Owner role.** Nimikh QA Lead (reliability).

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. The invariant under test

| **Invariant:** If a child saw 'recorded', the record exists. If a record is missing, the child never saw 'recorded'. |
|----------------------------------------------------------------------------------------------------------------------|

Track 21 states this invariant for every failure test *\[Source: Track 21, page 21-23, Section Failure tests\]*; Track 20 makes it NFR-013 (zero confirmed-but-missing events) and NFR-024 (zero loss after restart) *\[Source: Track 20, page 15-17, Section Durability\]*. Track 10's principle underneath it: every scan is an immutable event, attendance is derived, no time is ever invented *\[Source: Track 10, page 1, Section Principle\]*.

# 3. Why this matters in Bangladesh

Center-side failures are the likeliest outage. National load shedding averaged 3.7 hours a day in late April 2026 and rural cuts were far longer; shortages above 3,500 MW were reported in July-August 2026; a 2024 shutdown cut internet for about five days; the SMW-5 repair in April 2026 slowed service for about 80 hours *\[Source: Track 20, page 1-2, Section Hidden constraints\]* *\[Source: Track 22, page 1, Section Executive summary\]* *\[Source: Track 16, page 1-2, Section Why not cloud-only\]*. Track 6 adds that suburban last-mile fiber is exposed to monsoon, roadworks and cable-cutting drives, and that voltage fluctuations call for UPS and surge protection *\[Source: Track 6, page 2, Section Connectivity\]* *\[Source: Track 6, page 3-4, Section Power\]*. Track 5 records the hardware side: Windows USB selective suspend and sleep freeze scanners, and the station must poll for re-enumeration after restart *\[Source: Track 5, page 23-24, Section OS hazards\]*.

# 4. Architecture under test

The baseline is one central service plus an offline-tolerant browser station that writes each scan durably before showing success and synchronises later (DEC-001) *\[Source: Track 25, page 2-3, Section C5 Architecture\]*. The event passes through five stages, each with a label staff can see: Captured, Saved on this computer (strict flush), Sent, Saved on server, Shown *\[Source: Track 20, page 15-17, Section Durability\]*. The station requests IndexedDB 'strict' durability and persistent storage, shows the persistence status, keeps each event until the server acknowledges it, and keeps sent events for 7 days so they can be resent after a central restore *\[Source: Track 16, page 22-23, Section Offline sync\]* *\[Source: Track 22, page 9-10, Section Local store\]*.

# 5. Fault-injection tests

| **Test**   | **Fault**                               | **Procedure**                                                              | **Expected result**                                                                                                                                           | **Repetitions**                                                       |
|------------|-----------------------------------------|----------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------|
| TC-RES-001 | Computer restart                        | Scan 20 children in; restart the station PC normally                       | Kiosk auto-starts; 'Starting' then Ready; 20 present; queue intact                                                                                            | Once per build on bench                                               |
| TC-RES-002 | Browser restart                         | Close and reopen the browser mid-session                                   | Station recovers; queued scans kept; Web Serial port re-granted if used                                                                                       | Once per build                                                        |
| TC-RES-003 | Application crash                       | Kill the station process during idle and during processing                 | Restarts; outbox replays original event IDs; no duplicates                                                                                                    | 5 times                                                               |
| TC-RES-004 | Power cut before scan                   | Cut power at the wall with and without UPS                                 | No partial state; after power returns station starts and verifies                                                                                             | With and without UPS                                                  |
| TC-RES-005 | Power cut during write                  | Test hook pauses between capture and durable write; cut power              | Child never saw success for a scan that is missing; any saved scan appears once                                                                               | \>= 20 times                                                          |
| TC-RES-006 | Power cut within 1 s after confirmation | Cut power immediately after the confirmation screen                        | Every confirmed scan exists after restart                                                                                                                     | \>= 20 times (Track 20: 50 trials for the power-cut-during-scan test) |
| TC-RES-007 | Internet loss                           | Unplug the router for 2 hours during scanning                              | Scanning continues (offline-tolerant station) or shows 'Not saved' (online-only option); unsent count visible; sync within 60 s of reconnection, oldest first | Once per gate                                                         |
| TC-RES-008 | Slow internet                           | Throttle to 1 Mbps, 120 ms                                                 | Local-first confirmation within NFR-002; sync completes                                                                                                       | Once per gate                                                         |
| TC-RES-009 | Database unavailable                    | Stop the database during scanning                                          | Server returns 503; station queues; nothing shown as saved on the server                                                                                      | Once per gate                                                         |
| TC-RES-010 | Server unavailable                      | Stop the API                                                               | As TC-RES-009                                                                                                                                                 | Once per gate                                                         |
| TC-RES-011 | Scanner disconnected                    | Unplug the scanner mid-session                                             | Staff screen shows silence or disconnect honestly; manual entry available                                                                                     | Once per build on bench                                               |
| TC-RES-012 | Storage full on the station             | Fill local storage to the warning threshold and beyond                     | Warning at 80% of queue capacity; station refuses to show Ready when it cannot save                                                                           | Once per gate                                                         |
| TC-RES-013 | Failed backup alert                     | Break the backup job                                                       | Alert the same day (within 1 h)                                                                                                                               | Once per gate                                                         |
| TC-RES-014 | Restoration                             | Restore the database from backup (see DOC-045)                             | Within RTO; stations resend unacknowledged events; no duplicates                                                                                              | Before pilot and production                                           |
| TC-RES-015 | Wrong system clock                      | Set station clock back a year, forward a day, and to 1 January (dead CMOS) | Event flagged with clock offset; server time kept for audit; no silent rewrite                                                                                | Once per gate                                                         |
| TC-RES-016 | Sync interrupted                        | Interrupt synchronization 10 times                                         | Every event delivered exactly once                                                                                                                            | 10 interruptions                                                      |
| TC-RES-017 | Power returns during sync               | Cut and restore power while the queue drains                               | Queue resumes; no loss; no duplicates                                                                                                                         | 5 times                                                               |

*\[Source: Track 21, page 21-23, Section FR-01 to FR-17\] \[Source: Track 20, page 15-17, Section Scenario tests\]*

Power-cut tests run with and without a UPS, because whether centers have UPS or IPS is unknown (OQ-024) *\[Source: Track 21, page 21-23, Section Failure tests\]*. Track 22's pre-production tests add: replay of a full day offline, duplicate scans, unknown codes, a hard power-off restart and an upgrade from the previous station version *\[Source: Track 22, page 6, Section Pre-production tests\]*.

# 6. Station failure modes

| **Failure**                          | **Expected station behaviour**                                                       | **Source**                                                    |
|--------------------------------------|--------------------------------------------------------------------------------------|---------------------------------------------------------------|
| Cable removed mid-scan               | Partial frame discarded and logged as 'partial'; 'Please scan again'                 | *\[Source: Track 15, page 21-23, Section Failure modes\]*     |
| App restart                          | 'Scanning resumed'; outbox replays original event IDs                                | *\[Source: Track 15, page 21-23, Section Failure modes\]*     |
| Computer restart including power cut | Start-up checklist: scan the test card; kiosk auto-start; outbox on disk, not memory | *\[Source: Track 15, page 21-23, Section Failure modes\]*     |
| OS update restart                    | As computer restart; updates scheduled outside class hours                           | *\[Source: Track 22, page 22-23, Section Maintenance types\]* |
| Storage unhealthy                    | Start-up integrity check refuses 'Ready'                                             | *\[Source: Track 10, page 58, Section Recovery\]*             |
| Browser clears site data             | Warning before clearing; private windows unsupported and detected                    | *\[Source: Track 20, page 35-45, Section CMP-004\]*           |

# 7. Offline synchronization cases

| **Case**                                                          | **Expected handling**                                                         | **Source**                                                                                                     |
|-------------------------------------------------------------------|-------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------|
| Code revoked while the station was offline                        | Accepted provisionally on the station, re-evaluated and flagged on sync       | *\[Source: Track 17, page 33-34, Section Offline sync\]*                                                       |
| Student unknown to the cached roster                              | Station shows 'Ask your teacher'; server re-evaluates on sync                 | *\[Source: Track 17, page 33-34, Section Offline sync\]*                                                       |
| Manual entry by staff and a late-uploaded scan for the same visit | Both kept; one effective; the other held for staff review                     | *\[Source: Track 17, page 31-33, Section Duplicates\]*                                                         |
| Clock disagreement                                                | Offset stored; adjusted value beside the original; flagged beyond tolerance   | *\[Source: Track 17, page 33-34, Section Offline sync\]* *\[Source: Track 9, page 45-61, Section BR-ATT-031\]* |
| Schema mismatch after an update                                   | Upload refused with a message; buffer kept                                    | *\[Source: Track 17, page 33-34, Section Offline sync\]*                                                       |
| Link flapping                                                     | Duplicates absorbed by event ID; order restored by occurred time and sequence | *\[Source: Track 6, page 2, Section Connectivity\]* *\[Source: Track 15, page 18-19, Section Multi-device\]*   |
| Departure synced before its arrival                               | Held and paired; 'synced late' mark                                           | *\[Source: Track 20, page 11-12, Section Freshness\]*                                                          |

# 8. Evidence

- Time of each cut (from the switched power log) and a 30 fps video of the screen *\[Source: Track 21, page 21-23, Section Failure tests\]*.

- Station queue export (counts, event IDs) before and after; server rows for the same event IDs.

- Application and sync logs with correlation IDs; no personal data in logs.

- A reconciliation line: station-sent equals server-received (NFR-029) *\[Source: Track 20, page 15-17, Section Daily reconciliation\]*.

# 9. Pass criteria

| **Criterion**                                | **Target**                                      |
|----------------------------------------------|-------------------------------------------------|
| Confirmed-but-missing events                 | Zero across all repetitions (non-negotiable)    |
| Duplicate attendance from retries or replays | Zero                                            |
| Sync start after reconnection                | Within 60 s, oldest first                       |
| Unsent scans older than 30 min while online  | Alert raised (NFR-031)                          |
| Station queue capacity                       | At least 7 days; warning at 80%                 |
| Computer replacement                         | \<= 30 min with spare and setup sheet (NFR-037) |

*\[Source: Track 20, page 17-19, Section Option B requirements\] \[Source: Track 21, page 44-45, Section Non-negotiables\]*

# 10. Drills in the pilot

Each failure type is drilled at commissioning and at least once during the pilot, including an offline drill with no duplicates and a station replacement drill *\[Source: Track 23, page 26-29, Section 13 Fallback\]* *\[Source: Track 22, page 38-40, Section Decision M\]*. The center continuity kit (UPS for PC and router, spare scanner policy, mobile-data backup link, printed paper sheets) is priced separately; Track 5 suggests a quarterly 5-minute UPS load test and replacing sealed lead-acid batteries every 18-24 months *\[Source: Track 20, page 51-52, Section Recommendations\]* *\[Source: Track 5, page 26-27, Section Failure table\]*.

# 11. Report template

| **Test**   | **Build** | **Date** | **UPS (Y/N)** | **Repetitions** | **Confirmed-but-missing** | **Duplicates** | **Recovery time** | **Result**            | **Evidence link** |
|------------|-----------|----------|---------------|-----------------|---------------------------|----------------|-------------------|-----------------------|-------------------|
| TC-RES-001 |           |          |               |                 |                           |                |                   | \[ \] Pass \[ \] Fail |                   |
| TC-RES-002 |           |          |               |                 |                           |                |                   | \[ \] Pass \[ \] Fail |                   |
| TC-RES-003 |           |          |               |                 |                           |                |                   | \[ \] Pass \[ \] Fail |                   |
| TC-RES-004 |           |          |               |                 |                           |                |                   | \[ \] Pass \[ \] Fail |                   |
| TC-RES-005 |           |          |               |                 |                           |                |                   | \[ \] Pass \[ \] Fail |                   |
| TC-RES-006 |           |          |               |                 |                           |                |                   | \[ \] Pass \[ \] Fail |                   |
| TC-RES-007 |           |          |               |                 |                           |                |                   | \[ \] Pass \[ \] Fail |                   |
| TC-RES-008 |           |          |               |                 |                           |                |                   | \[ \] Pass \[ \] Fail |                   |

| **ID**   | **Risk**                                     | **Probability** | **Impact** | **Priority** | **Mitigation**                                                               | **Owner** |
|----------|----------------------------------------------|-----------------|------------|--------------|------------------------------------------------------------------------------|-----------|
| RISK-003 | Internet outages stop check-in.              | High            | Medium     | High         | Offline-tolerant station; paper fallback; backup link.                       | Joint     |
| RISK-004 | Power cuts at centers (load shedding 2026).  | High            | High       | Critical     | UPS for PC and router; durable queue; paper fallback drill.                  | BKL       |
| RISK-008 | Unsynced scans lost when a station PC fails. | Medium          | Medium     | Medium       | Short outages; unsent alerts; paper back-entry.                              | Nimikh    |
| RISK-009 | Browser clears or evicts the local queue.    | Low             | High       | Medium       | Persistent storage requested and shown; kiosk account; warn before clearing. | Nimikh    |
| RISK-027 | Offline depth decision not made.             | High            | High       | Critical     | Decision pack item OQ-004; default bounded offline.                          | BKL       |
| RISK-034 | Station clock wrong.                         | High            | Medium     | High         | Clock check at start and sync; offset stored; flag \> 60 s.                  | Nimikh    |

# 12. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                    | **Priority** | **Owner** | **Due**                          |
|--------|-----------------------------------------------------------------------------------------------------------------|--------------|-----------|----------------------------------|
| OQ-004 | How long must a center keep checking children in without internet (maximum offline duration)?                   | Critical     | BKL       | Phase 0 (before design sign-off) |
| OQ-023 | What computers do centers have (OS, age, browser, free USB ports, admin rights, ownership)?                     | High         | BKL       | Phase 0                          |
| OQ-024 | What internet connection and power backup does each center have (ISP, outages, backup link, IPS/UPS/generator)? | High         | BKL       | Phase 0                          |

**Related documents:** BKL-DOC-018 Non-Functional Requirements Specification; BKL-DOC-019 Reporting and Dashboard Requirements; BKL-DOC-021 Test Case Catalogue and Requirements Traceability Matrix; BKL-DOC-045 Backup Restoration and Disaster-Recovery Drill Runbook; BKL-DOC-054 Incident Response and Security Incident Playbook.

# References

| **Source** | **Title**                                                                                          | **Pages cited**                        | **Sections cited**                                                                                                                                  |
|------------|----------------------------------------------------------------------------------------------------|----------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                     | 2 Phase one scope                                                                                                                                   |
| Track 5    | Bangladesh Hardware, Scanner and Peripheral Research (Gemini, Prices verified 1 Dec 2026, 35 pp)   | 23-24, 26-27                           | OS hazards; Failure table                                                                                                                           |
| Track 6    | Bangladesh Infrastructure, Hosting, Database and Compliance Research (Gemini, 31 Mar 2026, 24 pp)  | 2, 3-4                                 | Connectivity; Power                                                                                                                                 |
| Track 9    | Attendance Workflow and Business Rules Research (Claude, 1 Dec 2026, 81 pp)                        | 45-61                                  | BR-ATT-031                                                                                                                                          |
| Track 10   | Exception, Edge-Case and Failure-Mode Research (Claude, 1 Dec 2026, 60 pp)                         | 1, 58                                  | Principle; Recovery                                                                                                                                 |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 18-19, 21-23                           | Failure modes; Multi-device                                                                                                                         |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 1-2, 22-23                             | Why not cloud-only; Offline sync                                                                                                                    |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 31-33, 33-34                           | Offline sync; Duplicates                                                                                                                            |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 11-12, 15-17, 17-19, 35-45, 51-52 | Executive summary; Durability; Hidden constraints; Scenario tests; CMP-004; Freshness; Daily reconciliation; Option B requirements; Recommendations |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 21-23, 44-45                           | Failure tests; FR-01 to FR-17; Non-negotiables                                                                                                      |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 1, 6, 9-10, 22-23, 38-40               | Executive summary; Local store; Pre-production tests; Maintenance types; Decision M                                                                 |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 26-29                                  | 13 Fallback                                                                                                                                         |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4, 2-3                                 | 6 Rules for the documents; C5 Architecture; 5 Open items                                                                                            |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                     | **Source**                         |
|-------------------------------------|--------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                 | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                             | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                              | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                  | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.          | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                 | Brief Part 7                       |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                           | Brief Part 7                       |
| Unknown Code                        | Identifier that cannot be matched to an eligible student record.                                                   | Brief Part 7                       |
| Duplicate Scan                      | Repeated scan or event that must not create an incorrect additional attendance event.                              | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.              | Brief Part 7; Track 7 CF-01        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                 | Track 9 p.24-26                    |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                        | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns). | Track 22 p.34 (NIST)               |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.      | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                   | Track 16 p.17                      |
