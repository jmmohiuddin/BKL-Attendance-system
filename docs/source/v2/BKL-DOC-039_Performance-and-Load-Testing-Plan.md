<!-- SOURCE: BKL-DOC-039_Performance-and-Load-Testing-Plan.docx | Drive ID: 1NN4ZgsmhQaQyFli_DUY-Ynn4Tp7hVkWK | Link: https://drive.google.com/file/d/1NN4ZgsmhQaQyFli_DUY-Ynn4Tp7hVkWK/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Performance and Load Testing Plan**

BKL-DOC-039

*Defines workload models, scenarios, thresholds and capacity tests; all volumes hypothetical until BKL confirms.*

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

| Document ID                        | BKL-DOC-039                                                                                                                      |
|------------------------------------|----------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Performance and Load Testing Plan                                                                                                |
| Version                            | 1.0                                                                                                                              |
| Status                             | Issued for BKL review                                                                                                            |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                      |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                         |
| Project                            | BKL Student Attendance System                                                                                                    |
| Date                               | 1 December 2026                                                                                                                  |
| Document owner (role)              | Nimikh Performance Engineer                                                                                                      |
| Intended audience                  | Nimikh QA and engineering                                                                                                        |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                    |
| Approval status                    | Not yet approved by BKL                                                                                                          |
| Research tracks (required mapping) | Track 6, Track 12, Track 16, Track 17, Track 20, Track 21, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-018, BKL-DOC-020, BKL-DOC-021, BKL-DOC-011, BKL-DOC-014, BKL-DOC-035, BKL-DOC-024                                        |
| File names                         | BKL-DOC-039_Performance-and-Load-Testing-Plan.docx and BKL-DOC-039_Performance-and-Load-Testing-Plan.pdf                         |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**          | **Status**                          |
|-----------------------|-----------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Performance Engineer | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                   | Pending sign-off                    |
| BKL approver          | Named by BKL                | Not yet approved by BKL             |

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

**2. What matters and what does not**

**3. Workload model**

**4. Thresholds**

**5. Scan timing budget**

**6. Scenarios**

**7. Measurement methods**

**8. Stress and capacity**

**9. Endurance**

**10. Environment and data**

**11. Entry and exit criteria**

**12. Report template**

**13. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Defines workload models, scenarios, thresholds and capacity tests; all volumes hypothetical until BKL confirms. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** How the system's speed and capacity are tested: the workload model, test scenarios, thresholds, measurement methods, stress, endurance and capacity tests, the environment and the report. **Every volume in this document is hypothetical** until BKL confirms center counts, students per center, operating hours and peaks (OQ-005, OQ-017).

**Audience.** Nimikh QA and engineering. **Owner role.** Nimikh Performance Engineer.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. What matters and what does not

Scale is not the driver: Track 20's illustrative 30-center scenario produces about 9,000 scan events a day, a system peak of about 1.5-3 events per second and under about 1 GB of storage a year *\[Source: Track 20, page 1-2, Section Scale not the driver\]*. Track 17 reaches the same conclusion for its larger 100-center scenario (about 2.3 writes per second at peak); throughput is not a constraint for one PostgreSQL primary *\[Source: Track 17, page 38-39, Section Volumes\]*. What matters is the child's experience at the station (time from scan to the confirmation screen) and the staff screen's freshness *\[Source: Track 20, page 8-10, Section Scan timing\]* *\[Source: Track 20, page 11-12, Section Freshness\]*.

# 3. Workload model

| **Parameter**                 | **Value used for testing**                                                              | **Basis**                                                                                                 |
|-------------------------------|-----------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------|
| H-1 Visits per center per day | Up to 60                                                                                | *\[Source: Track 21, page 26-27, Section Performance\]*                                                   |
| H-2 Burst at one center       | Up to 20 arrivals within 10 minutes                                                     | *\[Source: Track 21, page 26-27, Section Performance\]*                                                   |
| H-3 Stations per center       | 1-2                                                                                     | *\[Source: Track 21, page 26-27, Section Performance\]*                                                   |
| H-4 Staff screens per center  | 2-3                                                                                     | *\[Source: Track 21, page 26-27, Section Performance\]*                                                   |
| H-5 Centers on one server     | 50                                                                                      | *\[Source: Track 21, page 26-27, Section Performance\]* *\[Source: Track 25, page 2-3, Section C3 Size\]* |
| H-6 History online            | 3 years                                                                                 | *\[Source: Track 21, page 26-27, Section Performance\]*                                                   |
| Attendance per day            | 50% of students                                                                         | *\[Source: Track 20, page 19-20, Section Scalability\]*                                                   |
| Events per attendance         | 2 (arrival, departure)                                                                  | *\[Source: Track 20, page 19-20, Section Scalability\]*                                                   |
| Peak concentration            | 30% of arrivals in the busiest 15 minutes                                               | *\[Source: Track 20, page 19-20, Section Scalability\]*                                                   |
| Raw scans per visit           | 2.5 (includes repeats)                                                                  | *\[Source: Track 17, page 38-39, Section Volumes\]*                                                       |
| Current network               | 38 centers and over 10,000 learners (July 2026; learners may count subject enrollments) | *\[Source: Track 25, page 2-3, Section C3 Size\]*                                                         |

Derived scenario for testing (Nimikh, from Track 20's assumptions): 50 centers x 300 students = 15,000 students; 7,500 attend on a busy day; 15,000 events; 2,250 arrivals in the busiest 15 minutes, which is about 2.5 arrivals per second across the system. The design-headroom test (NFR-010: 30 scan events per second for 15 minutes with 630 dashboards, ten times the large scenario) covers this with a wide margin *\[Source: Track 20, page 35-45, Section NFR register\]*. Track 12's live screen and reports set the read workload: one live center screen per center, searchable history, three daily reports and a monthly summary *\[Source: Track 12, page 1-2, Section Executive summary\]*.

# 4. Thresholds

| **NFR** | **Measure**                       | **Threshold (provisional)**                | **Note**                                           |
|---------|-----------------------------------|--------------------------------------------|----------------------------------------------------|
| NFR-001 | Online scan to confirmation       | p95 \<= 1.0 s, p99 \<= 2.0 s               | Track 20 authority                                 |
| NFR-002 | Local-first scan to confirmation  | p95 \<= 0.3 s, p99 \<= 0.5 s               | Offline-tolerant station                           |
| NFR-003 | API response                      | p95 \<= 200 ms, p99 \<= 500 ms             | Internal standard                                  |
| NFR-004 | Database commit                   | p95 \<= 50 ms, p99 \<= 150 ms              | Internal standard                                  |
| NFR-005 | Student lookup                    | p95 \<= 50 ms                              | Internal standard                                  |
| NFR-006 | New event visible on staff screen | p95 \<= 5 s, p99 \<= 10 s                  | Track 21's 3 s candidate is superseded by Track 20 |
| NFR-007 | Staff UI interaction (INP)        | \<= 200 ms at p75                          | Internal standard                                  |
| NFR-008 | History search (12 months)        | p95 \<= 2 s, p99 \<= 4 s                   | Track 14: results under 1 s at 5,000 students      |
| NFR-009 | Monthly report, one center        | p95 \<= 10 s                               |                                                    |
| NFR-010 | Headroom                          | 30 events/s for 15 min with 630 dashboards | Ten times the large scenario                       |

*\[Source: Track 20, page 35-45, Section NFR register\] \[Source: Track 21, page 26-27, Section Performance\] \[Source: Track 14, page 35-37, Section UX-SRC-01\]*

These are measured objectives, not contractual guarantees, until BKL approves them after pilot data (RISK-026) *\[Source: Track 20, page 47-48, Section RK-02\]*.

# 5. Scan timing budget

| **Segment** | **What happens**                          | **Budget**                                                       |
|-------------|-------------------------------------------|------------------------------------------------------------------|
| T1          | Scanner decodes the code                  | Hardware (measure)                                               |
| T2          | Keystrokes reach the browser              | Hardware (measure)                                               |
| T3          | App capture, validation, debounce         | \<= 50 ms                                                        |
| T4          | Network to server                         | Measure (Dhaka-Singapore round trip about 85-120 ms, indicative) |
| T5          | Server identifies, applies rules, commits | \<= 200 ms                                                       |
| T6          | Confirmation painted                      | \<= 100 ms                                                       |

*\[Source: Track 20, page 8-10, Section Scan timing\] \[Source: Track 20, page 9, Section Latency\]*

The target is measured from the end of T2 to the end of T6. Hosting is provisionally in Singapore (DEC-009) with a Bangladesh-hosted fallback priced in *\[Source: Track 25, page 3, Section G4 Hosting abroad\]* *\[Source: Track 16, page 21-22, Section Hosting\]*; if hosting moves, the T4 budget is re-measured.

# 6. Scenarios

| **Scenario**              | **Workload**                                                   | **Measures**                                 | **Threshold**                | **Test case** |
|---------------------------|----------------------------------------------------------------|----------------------------------------------|------------------------------|---------------|
| PERF-01 Consecutive scans | 30 consecutive scans at one station                            | Scan to confirmation per scan (video)        | NFR-001 / NFR-002            | TC-PERF-001   |
| PERF-02 Burst             | 20 arrivals in 10 min at one center (H-2), all centers at once | p95 confirmation, server latency             | NFR-001, NFR-003             | TC-PERF-002   |
| PERF-03 Staff concurrency | 2-3 staff screens per center active                            | INP, API latency                             | NFR-007, NFR-003             | TC-PERF-003   |
| PERF-04 Dashboard latency | Scans while staff screens open (SSE)                           | Scan to visible on staff screen              | NFR-006                      | TC-PERF-004   |
| PERF-05 Search            | History search with 3 years of data                            | p95, p99                                     | NFR-008                      | TC-PERF-005   |
| PERF-06 Monthly report    | One center, one month, 3 years of data                         | Generation time                              | NFR-009                      | TC-PERF-006   |
| PERF-07 Data growth       | D-6 at 3 years online                                          | All latencies re-run                         | As above                     | TC-PERF-007   |
| PERF-08 Same opening time | 50 centers start class together (H-5)                          | p95 confirmation, CPU, DB connections        | NFR-001, NFR-066 triggers    | TC-PERF-008   |
| PERF-09 Soak              | Normal day load for 10 h                                       | Memory, connections, queue depth, error rate | No degradation; 5xx \<= 0.1% | TC-PERF-009   |
| PERF-10 Slow network      | 1 Mbps, 120 ms at the station                                  | Confirmation (local-first), sync time        | NFR-002                      | TC-PERF-010   |
| PERF-11 Headroom          | 30 events/s for 15 min, 630 dashboards                         | Error rate, latency                          | NFR-010                      | TC-NFR-010    |

*\[Source: Track 21, page 26-27, Section PERF-01 to PERF-10\]*

# 7. Measurement methods

- Child experience: record the station at 30 frames per second and count frames from the scanner light to the confirmation screen *\[Source: Track 21, page 26-27, Section Performance\]*.

- Server: latency histograms per center daily (p50, p95, p99) (OBS-009) and a synthetic scan every 5 minutes in operating hours (OBS-004) *\[Source: Track 20, page 35-45, Section OBS-001 to OBS-010\]*.

- Dashboard update delay (M16): scan-to-screen median and P95, measured during the pilot, not only in the lab *\[Source: Track 12, page 20-23, Section KPI dictionary M01-M17\]*.

- Load tools: k6 or Locust driving the scan API with unique event IDs and Idempotency-Key headers, plus simulated SSE clients *\[Source: Track 21, page 45-47, Section Environments\]*.

# 8. Stress and capacity

Stress: ramp beyond NFR-010 until latency or errors break the thresholds, and record the knee. Expected failure behaviour is graceful: the API returns 429 with Retry-After or 503, stations keep scans in their durable queue and resend with the same event IDs, and nothing is shown as saved that was not saved *\[Source: Track 18, page 23-24, Section Errors\]* *\[Source: Track 16, page 22-23, Section Offline sync\]*.

Capacity triggers (NFR-066): p95 breached for two weeks, database CPU above 60% at peak, or more than 100 centers; storage alert at 70% of allocation (NFR-064) *\[Source: Track 20, page 35-45, Section SCL-004\]*. Track 6's 2026 pilot sizing (a small droplet and a 1 GB managed PostgreSQL in Singapore) is a reference point only; package sizing and prices come from Track 24 (DEC-010) *\[Source: Track 6, page 18-21, Section Cost scenarios\]* *\[Source: Track 25, page 2-3, Section C4\]*.

# 9. Endurance

PERF-09 runs a normal day's load for 10 hours to catch memory growth, leaked SSE connections and queue build-up; it is repeated after any change to live updates or synchronization.

# 10. Environment and data

Tests run in staging sized like production, with data set D-6 (three years of generated history for 50 centers) *\[Source: Track 17, page 38-39, Section Volumes\]*. Load generators run from a nearby region and, separately, from a Bangladesh connection so the network leg is real. Production is never load-tested.

# 11. Entry and exit criteria

|       | **Criteria**                                                                                                                                 |
|-------|----------------------------------------------------------------------------------------------------------------------------------------------|
| Entry | G1 passed; staging matches production size class; D-6 loaded; monitoring on                                                                  |
| Exit  | Every scenario run; thresholds met, or exceptions recorded with a decision by the engineering lead and reported to BKL in the quality report |

# 12. Report template

| **Scenario** | **Run date** | **Build** | **Load** | **p50** | **p95** | **p99** | **Errors** | **Threshold met?** | **Notes** |
|--------------|--------------|-----------|----------|---------|---------|---------|------------|--------------------|-----------|
| PERF-01      |              |           |          |         |         |         |            |                    |           |
| PERF-02      |              |           |          |         |         |         |            |                    |           |
| PERF-04      |              |           |          |         |         |         |            |                    |           |
| PERF-05      |              |           |          |         |         |         |            |                    |           |
| PERF-08      |              |           |          |         |         |         |            |                    |           |
| PERF-09      |              |           |          |         |         |         |            |                    |           |
| PERF-11      |              |           |          |         |         |         |            |                    |           |

| **ID**   | **Risk**                                                    | **Probability** | **Impact** | **Priority** | **Mitigation**                                               | **Owner** |
|----------|-------------------------------------------------------------|-----------------|------------|--------------|--------------------------------------------------------------|-----------|
| RISK-003 | Internet outages stop check-in.                             | High            | Medium     | High         | Offline-tolerant station; paper fallback; backup link.       | Joint     |
| RISK-024 | Unknown center count and volumes make a fixed price unsafe. | High            | High       | Critical     | Indicative ranges; paid discovery; price review clause.      | Joint     |
| RISK-026 | Provisional targets copied into contracts as guarantees.    | Medium          | High       | High         | Label as objectives until pilot data; review after 3 months. | Nimikh    |

# 13. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                                                      | **Priority** | **Owner** | **Due**       |
|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|---------------|
| OQ-005 | How many centers operate now and in 12-24 months, how many active students per center, how many check-in points, and how many arrivals in the busiest 15 minutes? | Critical     | BKL       | Phase 0       |
| OQ-017 | What are each center's operating days, class hours and peak times?                                                                                                | High         | BKL       | Phase 0       |
| OQ-031 | Does BKL or the BRAC/Kumon group have a hosting policy; must data stay in Bangladesh?                                                                             | Critical     | BKL       | End of design |

**Related documents:** BKL-DOC-018 Non-Functional Requirements Specification; BKL-DOC-020 QA Strategy and Test Plan; BKL-DOC-021 Test Case Catalogue and Requirements Traceability Matrix; BKL-DOC-024 DevOps, Monitoring, Maintenance and Operations Runbook; BKL-DOC-035 Test Environment and Test Data Management Plan.

# References

| **Source** | **Title**                                                                                          | **Pages cited**                          | **Sections cited**                                                                                                                      |
|------------|----------------------------------------------------------------------------------------------------|------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                       | 2 Phase one scope                                                                                                                       |
| Track 6    | Bangladesh Infrastructure, Hosting, Database and Compliance Research (Gemini, 31 Mar 2026, 24 pp)  | 18-21                                    | Cost scenarios                                                                                                                          |
| Track 12   | Reporting, Dashboard and Operational Analytics Research (Claude, 1 Dec 2026, 46 pp)                | 1-2, 20-23                               | Executive summary; KPI dictionary M01-M17                                                                                               |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 35-37                                    | UX-SRC-01                                                                                                                               |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 21-22, 22-23                             | Hosting; Offline sync                                                                                                                   |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 38-39                                    | Volumes                                                                                                                                 |
| Track 18   | API and Future IMS Integration Research (Claude, 1 Dec 2026, 45 pp)                                | 23-24                                    | Errors                                                                                                                                  |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 9, 1-2, 8-10, 11-12, 19-20, 35-45, 47-48 | Executive summary; Scale not the driver; Scan timing; Freshness; Scalability; NFR register; RK-02; Latency; OBS-001 to OBS-010; SCL-004 |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 26-27, 45-47                             | Performance; PERF-01 to PERF-10; Environments                                                                                           |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 3, 4, 2-3                                | 6 Rules for the documents; C3 Size; G4 Hosting abroad; C4; 5 Open items                                                                 |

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
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.              | Brief Part 7; Track 7 CF-01        |
| Scan event                          | Immutable record of one scan attempt (raw value, capture time, station, unique event ID, outcome).                 | Track 9 p.3-6; Track 17 p.6-10     |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                 | Track 9 p.24-26                    |
| Debounce                            | Capture-side suppression of the same code at the same station within about 2 seconds (provisional).                | Track 9 BR-ATT-016; Track 25 s.3   |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                        | Track 16 p.22-23; Track 20 p.15-17 |
| Idempotency-Key                     | Request header carrying a unique key per scan so a retried request never creates a second record.                  | Track 18 p.19-21; Track 17 p.31-33 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns). | Track 22 p.34 (NIST)               |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.      | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                   | Track 16 p.17                      |
