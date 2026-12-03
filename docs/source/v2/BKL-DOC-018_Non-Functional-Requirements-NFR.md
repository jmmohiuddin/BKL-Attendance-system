<!-- SOURCE: BKL-DOC-018_Non-Functional-Requirements-NFR.docx | Drive ID: 1HkfLun58lbWb4DQwhQ4XVdFbe5jVSekp | Link: https://drive.google.com/file/d/1HkfLun58lbWb4DQwhQ4XVdFbe5jVSekp/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Non-Functional Requirements Specification**

BKL-DOC-018

*Lists measurable non-functional requirements with validation methods; all targets provisional.*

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

| Document ID                        | BKL-DOC-018                                                                                                                                                   |
|------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Non-Functional Requirements Specification                                                                                                                     |
| Version                            | 1.0                                                                                                                                                           |
| Status                             | Issued for BKL review                                                                                                                                         |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                                   |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                                      |
| Project                            | BKL Student Attendance System                                                                                                                                 |
| Date                               | 1 December 2026                                                                                                                                               |
| Document owner (role)              | Nimikh Principal Software Architect                                                                                                                           |
| Intended audience                  | Nimikh engineering and QA, BKL IT                                                                                                                             |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                                 |
| Approval status                    | Not yet approved by BKL                                                                                                                                       |
| Research tracks (required mapping) | Track 5, Track 6, Track 10, Track 15, Track 16, Track 17, Track 19, Track 20, Track 22, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-011, BKL-DOC-012, BKL-DOC-020, BKL-DOC-023, BKL-DOC-039, BKL-DOC-044                                                                                  |
| File names                         | BKL-DOC-018_Non-Functional-Requirements-NFR.docx and BKL-DOC-018_Non-Functional-Requirements-NFR.pdf                                                          |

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

**2. Performance**

**3. Scan responsiveness**

**4. Dashboard latency**

**5. Availability**

**6. Reliability**

**7. Data persistence**

**8. Recovery**

**9. Offline behaviour**

**10. Security**

**11. Privacy**

**12. Accessibility**

**13. Usability**

**14. Compatibility**

**15. Scalability**

**16. Maintainability**

**17. Observability**

**18. Backup**

**19. RPO and RTO**

**20. Validation summary**

**21. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Lists measurable non-functional requirements with validation methods; all targets provisional. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** All 109 non-functional requirements (NFR-001 to NFR-109) mapped one-to-one from the Track 20 register, each with a provisional target, approval status and validation method. **No target is contractual**; Track 20 states that BKL gave no numbers, so every figure is a proposal until BKL approves it after pilot data *\[Source: Track 20, page 1-2, Section Executive summary\]*.

**Audience.** Nimikh engineering and QA, BKL IT. **Owner role.** Nimikh Principal Software Architect.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

Mandated NFRs (status 'Mandated by BKL requirement') come from BKL's stated behaviours; their numeric targets are still provisional: NFR-011, NFR-012, NFR-017, NFR-024, NFR-028, NFR-032, NFR-055, NFR-098 and NFR-006 *\[Source: Track 20, page 55-57, Section Handoff A\]*.

# 2. Performance

Timing budget: T3 app capture/validate/debounce \<= 50 ms; T5 server identify/rules/commit \<= 200 ms; T6 confirmation paint \<= 100 ms; network measured *\[Source: Track 20, page 8-10, Section Scan timing\]*.

| **ID**  | **Track 20 ref** | **Requirement**                                                                          | **Target (provisional)**                                                                                | **Status**                       | **Validation method**                                                               | **Phase** |
|---------|------------------|------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------|----------------------------------|-------------------------------------------------------------------------------------|-----------|
| NFR-001 | PERF-001         | Online scan confirmation time, from end of scanner input to result on the station screen | p95 \<= 1.0 s, p99 \<= 2.0 s                                                                            | Proposed - awaiting BKL approval | Load test with scripted stations plus 30 fps video of real scans in pilot           | P1        |
| NFR-002 | PERF-002         | Confirmation time when the station answers from its local queue                          | p95 \<= 0.3 s, p99 \<= 0.5 s                                                                            | Proposed - awaiting BKL approval | Station timing logs and 30 fps video with network disconnected                      | P1        |
| NFR-003 | PERF-003         | API response time for scan and staff endpoints                                           | p95 \<= 200 ms, p99 \<= 500 ms                                                                          | Nimikh internal standard         | APM latency histograms; k6 load test                                                | P1        |
| NFR-004 | PERF-004         | Database commit time for one scan transaction                                            | p95 \<= 50 ms, p99 \<= 150 ms                                                                           | Nimikh internal standard         | Database statement statistics under load test                                       | P1        |
| NFR-005 | PERF-005         | Student lookup by credential                                                             | p95 \<= 50 ms                                                                                           | Nimikh internal standard         | Load test with 50,000 synthetic credentials                                         | P1        |
| NFR-006 | PERF-006         | Staff dashboard shows a new event                                                        | p95 \<= 5 s, p99 \<= 10 s                                                                               | Proposed - awaiting BKL approval | Synthetic scan timestamp vs dashboard render timestamp; pilot measurement (T12 M16) | P1        |
| NFR-007 | PERF-007         | Staff screen interaction responsiveness (Interaction to Next Paint)                      | \<= 200 ms at p75                                                                                       | Nimikh internal standard         | Browser performance tooling on the slowest supported PC                             | P1        |
| NFR-008 | PERF-008         | History search over 12 months                                                            | p95 \<= 2 s, p99 \<= 4 s                                                                                | Proposed - awaiting BKL approval | Load test with 12 months of synthetic data at the large scenario                    | P1        |
| NFR-009 | PERF-009         | Monthly report generation for one center                                                 | p95 \<= 10 s                                                                                            | Proposed - awaiting BKL approval | Timed generation on production-sized synthetic data                                 | P1        |
| NFR-010 | PERF-010         | Sustained capacity headroom                                                              | 30 scan events per second for 15 minutes with 630 open dashboards (10x the illustrative large scenario) | Nimikh internal standard         | k6/Locust soak test in staging                                                      | P1        |

*Targets are provisional until BKL approves them; none is a contractual guarantee. \[Source: Track 20, page 35-45, Section NFR register\]*

# 3. Scan responsiveness

Online p95 \<= 1.0 s; local-first p95 \<= 0.3 s. Scanner facts matter: 1D lasers cannot read QR; QR error correction M or Q to be tested; Enter suffix required *\[Source: Track 20, page 8-10, Section Scanner facts\]* *\[Source: Track 15, page 19-21, Section Pipeline\]*.

| **ID**  | **Track 20 ref** | **Requirement**                                                                          | **Target (provisional)**       | **Status**                       | **Validation method**                                                     | **Phase** |
|---------|------------------|------------------------------------------------------------------------------------------|--------------------------------|----------------------------------|---------------------------------------------------------------------------|-----------|
| NFR-001 | PERF-001         | Online scan confirmation time, from end of scanner input to result on the station screen | p95 \<= 1.0 s, p99 \<= 2.0 s   | Proposed - awaiting BKL approval | Load test with scripted stations plus 30 fps video of real scans in pilot | P1        |
| NFR-002 | PERF-002         | Confirmation time when the station answers from its local queue                          | p95 \<= 0.3 s, p99 \<= 0.5 s   | Proposed - awaiting BKL approval | Station timing logs and 30 fps video with network disconnected            | P1        |
| NFR-003 | PERF-003         | API response time for scan and staff endpoints                                           | p95 \<= 200 ms, p99 \<= 500 ms | Nimikh internal standard         | APM latency histograms; k6 load test                                      | P1        |
| NFR-004 | PERF-004         | Database commit time for one scan transaction                                            | p95 \<= 50 ms, p99 \<= 150 ms  | Nimikh internal standard         | Database statement statistics under load test                             | P1        |

*Targets are provisional until BKL approves them; none is a contractual guarantee. \[Source: Track 20, page 35-45, Section NFR register\]*

# 4. Dashboard latency

New event visible within 5 s p95; states Live \<= 10 s, Delayed 10-30 s, Stale \> 30 s, Offline \> 2 min *\[Source: Track 20, page 11-12, Section Freshness\]* *\[Source: Track 16, page 17, Section Live updates\]*.

| **ID**  | **Track 20 ref** | **Requirement**                           | **Target (provisional)**                     | **Status**                       | **Validation method**                                                               | **Phase** |
|---------|------------------|-------------------------------------------|----------------------------------------------|----------------------------------|-------------------------------------------------------------------------------------|-----------|
| NFR-006 | PERF-006         | Staff dashboard shows a new event         | p95 \<= 5 s, p99 \<= 10 s                    | Proposed - awaiting BKL approval | Synthetic scan timestamp vs dashboard render timestamp; pilot measurement (T12 M16) | P1        |
| NFR-021 | AVL-003          | Freshness state shown to staff is correct | 100% correct (Live, Delayed, Stale, Offline) | Proposed - awaiting BKL approval | Network-throttle tests; pilot observation                                           | P1        |

*Targets are provisional until BKL approves them; none is a contractual guarantee. \[Source: Track 20, page 35-45, Section NFR register\]*

# 5. Availability

Three availabilities: cloud service, capture at the center, staff visibility. 99.5% of operating hours equals about 62 min a month (208 operating hours assumed); provider SLAs are service credits, not guarantees *\[Source: Track 20, page 12-15, Section Availability\]*. Track 6 noted that a pure central cloud is a single point of failure during internet loss *\[Source: Track 6, page 1, Section Executive summary\]*.

| **ID**  | **Track 20 ref** | **Requirement**                                          | **Target (provisional)**                                   | **Status**                       | **Validation method**                                | **Phase** |
|---------|------------------|----------------------------------------------------------|------------------------------------------------------------|----------------------------------|------------------------------------------------------|-----------|
| NFR-019 | AVL-001          | Cloud service availability during center operating hours | \>= 99.5% per month (objective, not SLA, until pilot data) | Proposed - awaiting BKL approval | External synthetic scan every minute; monthly report | P1P       |
| NFR-020 | AVL-002          | Capture availability at the center (scanning possible)   | \>= 99% with offline-tolerant station and UPS              | Proposed - awaiting BKL approval | Station heartbeat and queue logs per center          | P1P       |
| NFR-021 | AVL-003          | Freshness state shown to staff is correct                | 100% correct (Live, Delayed, Stale, Offline)               | Proposed - awaiting BKL approval | Network-throttle tests; pilot observation            | P1        |
| NFR-022 | AVL-004          | Planned maintenance                                      | Outside center hours with 48 h notice                      | Proposed - awaiting BKL approval | Change calendar review                               | P1P       |
| NFR-023 | AVL-005          | Releases without downtime                                | Zero-downtime rolling releases                             | Nimikh internal standard         | Release verification during synthetic scan load      | P1P       |

*Targets are provisional until BKL approves them; none is a contractual guarantee. \[Source: Track 20, page 35-45, Section NFR register\]*

# 6. Reliability

Unknown codes and duplicates must create zero wrong records (mandated). Track 10's failure analysis is the basis for the reliability set *\[Source: Track 10, page 34-39, Section FMEA\]*.

| **ID**  | **Track 20 ref** | **Requirement**                                                 | **Target (provisional)**                                                 | **Status**                                       | **Validation method**                                                     | **Phase** |
|---------|------------------|-----------------------------------------------------------------|--------------------------------------------------------------------------|--------------------------------------------------|---------------------------------------------------------------------------|-----------|
| NFR-011 | REL-001          | Unknown codes create no attendance record                       | Zero records created                                                     | Mandated by BKL requirement (target provisional) | Automated tests on every build; pilot reconciliation                      | P1        |
| NFR-012 | REL-002          | Accidental repeated scans create no incorrect attendance record | Zero incorrect records                                                   | Mandated by BKL requirement (target provisional) | Decision-table tests; burst tests (5 scans in 10 s); pilot reconciliation | P1        |
| NFR-013 | REL-003          | No false success: a result is shown only after durable save     | Zero confirmed-but-missing events                                        | Proposed - awaiting BKL approval                 | Fault injection (write failure, timeout, unplug) at least 50 trials       | P1        |
| NFR-014 | REL-004          | Retries of one scan create exactly one event                    | Exactly 1 event per scan ID                                              | Nimikh internal standard                         | Retry 10x with the same Idempotency-Key in CI                             | P1        |
| NFR-015 | REL-005          | Correct outcome rate against the paper register                 | \>= 99.9% (mismatches explained)                                         | Proposed - awaiting BKL approval                 | Daily pilot reconciliation against paper register                         | P1        |
| NFR-016 | REL-006          | First-pass read rate on real worksheets                         | \>= 98% (set after bench test and pilot)                                 | Proposed - awaiting BKL approval                 | Bench test with \>= 50 real worksheets x 10 scans; pilot logs             | P1        |
| NFR-017 | REL-007          | Scanner/station readiness visible to staff                      | Warning within 1 min of a missed heartbeat; silence threshold per center | Mandated by BKL requirement (target provisional) | Unplug and silence tests on the HIL bench                                 | P1        |
| NFR-018 | REL-008          | Server error rate                                               | \<= 0.1% of requests return 5xx                                          | Nimikh internal standard                         | Production monitoring, monthly                                            | P1        |

*Targets are provisional until BKL approves them; none is a contractual guarantee. \[Source: Track 20, page 35-45, Section NFR register\]*

# 7. Data persistence

Event life: Captured -\> Saved on this computer (strict flush) -\> Sent -\> Saved on server -\> Shown. IndexedDB defaults to 'relaxed' durability since Chrome 121, so 'strict' is requested *\[Source: Track 20, page 15-17, Section Durability\]*. Success only after durable commit *\[Source: Track 10, page 58, Section Recovery\]*.

| **ID**  | **Track 20 ref** | **Requirement**                               | **Target (provisional)**                                                   | **Status**                                       | **Validation method**                                       | **Phase** |
|---------|------------------|-----------------------------------------------|----------------------------------------------------------------------------|--------------------------------------------------|-------------------------------------------------------------|-----------|
| NFR-024 | DUR-001          | Saved records survive center computer restart | Zero loss                                                                  | Mandated by BKL requirement (target provisional) | Restart tests with 20 scans; power cut within 1 s (DOC-044) | P1        |
| NFR-025 | DUR-002          | Database synchronous commit                   | Always on                                                                  | Nimikh internal standard                         | Configuration audit                                         | P1        |
| NFR-026 | DUR-003          | Station local storage durability              | IndexedDB strict durability and persistent storage requested and shown     | Nimikh internal standard                         | Code review and station health screen check                 | P1        |
| NFR-027 | DUR-004          | Saved versus waiting labels                   | 100% of events labelled 'Saved' or 'Saved on station, waiting to send (n)' | Proposed - awaiting BKL approval                 | UI tests in offline and online modes                        | P1        |
| NFR-028 | DUR-005          | Corrections preserve the original             | 100%                                                                       | Mandated by BKL requirement (target provisional) | Correction tests; database UPDATE/DELETE refusal test       | P1        |
| NFR-029 | DUR-006          | Daily station-to-server reconciliation        | Station sent count equals server received count daily                      | Nimikh internal standard                         | Automated daily reconciliation report                       | P1        |
| NFR-030 | DUR-007          | Offline capture                               | Supported to the duration BKL approves (OQ-004)                            | Proposed - awaiting BKL approval                 | Unplug router for 2 h test; pilot outage log                | P1        |
| NFR-031 | DUR-008          | Unsent scan alert                             | Alert when oldest unsent scan \> 30 min while online                       | Nimikh internal standard                         | Blocked-sync test                                           | P1        |
| NFR-032 | DUR-009          | Independent of IMS                            | No runtime dependency on IMS                                               | Mandated by BKL requirement (target provisional) | Architecture and configuration review                       | P1        |

*Targets are provisional until BKL approves them; none is a contractual guarantee. \[Source: Track 20, page 35-45, Section NFR register\]*

# 8. Recovery

Computer replacement \<= 30 min; stations keep sent events 7 days for resend after a central restore *\[Source: Track 20, page 15-17, Section Scenario tests\]*.

| **ID**  | **Track 20 ref** | **Requirement**                                     | **Target (provisional)**              | **Status**                       | **Validation method**                        | **Phase** |
|---------|------------------|-----------------------------------------------------|---------------------------------------|----------------------------------|----------------------------------------------|-----------|
| NFR-033 | REC-001          | Recovery point objective for the central database   | RPO \<= 15 min                        | Proposed - awaiting BKL approval | Quarterly point-in-time restore drill        | P1P       |
| NFR-034 | REC-002          | Recovery time objective for the central service     | RTO \<= 4 h                           | Proposed - awaiting BKL approval | Timed restore drill                          | P1P       |
| NFR-035 | REC-003          | Restore of one center's service after a P1 incident | \<= 4 business hours                  | Proposed - awaiting BKL approval | Incident records; drill                      | P1P       |
| NFR-036 | REC-004          | Stations keep sent events for resend                | 7 days                                | Nimikh internal standard         | Configuration test; restore-and-resend drill | P1        |
| NFR-037 | REC-005          | Station hardware swap                               | \<= 30 min with spare and setup sheet | Proposed - awaiting BKL approval | Twice-yearly station replacement drill       | P1        |

*Targets are provisional until BKL approves them; none is a contractual guarantee. \[Source: Track 20, page 35-45, Section NFR register\]*

# 9. Offline behaviour

Option B: same validation offline, roster refresh at least every 15 min, queue \>= 7 days with 80% warning, sync within 60 s of reconnection. Offline capture is not in BKL's brief and remains an option for BKL to approve (OQ-004) *\[Source: Track 20, page 17-19, Section Offline options\]* *\[Source: Track 16, page 22-23, Section Offline sync\]*.

| **ID**  | **Track 20 ref** | **Requirement**                      | **Target (provisional)**                             | **Status**                       | **Validation method**                        | **Phase** |
|---------|------------------|--------------------------------------|------------------------------------------------------|----------------------------------|----------------------------------------------|-----------|
| NFR-030 | DUR-007          | Offline capture                      | Supported to the duration BKL approves (OQ-004)      | Proposed - awaiting BKL approval | Unplug router for 2 h test; pilot outage log | P1        |
| NFR-031 | DUR-008          | Unsent scan alert                    | Alert when oldest unsent scan \> 30 min while online | Nimikh internal standard         | Blocked-sync test                            | P1        |
| NFR-036 | REC-004          | Stations keep sent events for resend | 7 days                                               | Nimikh internal standard         | Configuration test; restore-and-resend drill | P1        |
| NFR-090 | CMP-004          | Scanner replacement                  | \< 30 min, no code change                            | Proposed - awaiting BKL approval | Replacement drill                            | P1        |

*Targets are provisional until BKL approves them; none is a contractual guarantee. \[Source: Track 20, page 35-45, Section NFR register\]*

# 10. Security

Targets align with DOC-017 and Track 19's MVP controls *\[Source: Track 19, page 39-42, Section MVP controls\]*.

| **ID**  | **Track 20 ref** | **Requirement**                                            | **Target (provisional)**                                                                    | **Status**                                       | **Validation method**                 | **Phase** |
|---------|------------------|------------------------------------------------------------|---------------------------------------------------------------------------------------------|--------------------------------------------------|---------------------------------------|-----------|
| NFR-045 | SEC-001          | Transport security                                         | TLS 1.2+ with HSTS                                                                          | Nimikh internal standard                         | TLS scanner; configuration audit      | P1        |
| NFR-046 | SEC-002          | Named accounts and MFA for HQ, admin and support           | 100% of those accounts                                                                      | Proposed - awaiting BKL approval                 | Account audit                         | P1        |
| NFR-047 | SEC-003          | Session timeouts                                           | 15 min idle, 12 h absolute                                                                  | Proposed - awaiting BKL approval                 | Session tests                         | P1        |
| NFR-048 | SEC-004          | Station least privilege                                    | Submit scans, heartbeat and read minimal roster only                                        | Nimikh internal standard                         | Authorization matrix test             | P1        |
| NFR-049 | SEC-005          | Center isolation                                           | Zero cross-center access                                                                    | Proposed - awaiting BKL approval                 | Authorization matrix test every build | P1        |
| NFR-050 | SEC-006          | Audit log of corrections, logins, exports and role changes | Append-only, 100% coverage                                                                  | Proposed - awaiting BKL approval                 | Audit tests; UPDATE/DELETE refusal    | P1        |
| NFR-051 | SEC-007          | Encryption at rest                                         | Database, backups and exports                                                               | Nimikh internal standard                         | Configuration audit                   | P1        |
| NFR-052 | SEC-008          | Vulnerability remediation                                  | Critical \<= 7 days, High \<= 30 days                                                       | Proposed - awaiting BKL approval                 | Dependency and image scanning reports | P1        |
| NFR-053 | SEC-009          | Verification standard                                      | OWASP ASVS 5.0 Level 1 all; Level 2 for authentication, session, access control and logging | Proposed - awaiting BKL approval                 | ASVS checklist review before G4       | P1        |
| NFR-054 | SEC-010          | Independent penetration test before national rollout       | Zero open High or Critical findings                                                         | Proposed - awaiting BKL approval                 | Third-party report                    | P1P       |
| NFR-055 | SEC-011          | Only authorized staff correct attendance                   | 100%                                                                                        | Mandated by BKL requirement (target provisional) | Role x action tests                   | P1        |

*Targets are provisional until BKL approves them; none is a contractual guarantee. \[Source: Track 20, page 35-45, Section NFR register\]*

# 11. Privacy

Station minimisation, consent flag, no profiling, retention jobs, subject requests within 30 days, hosting fits the law *\[Source: Track 17, page 34-36, Section Law\]*.

| **ID**  | **Track 20 ref** | **Requirement**                                                  | **Target (provisional)**                          | **Status**                       | **Validation method**                   | **Phase** |
|---------|------------------|------------------------------------------------------------------|---------------------------------------------------|----------------------------------|-----------------------------------------|-----------|
| NFR-056 | PRV-001          | Station data minimisation                                        | Approved short display name only; no photo        | Proposed - awaiting BKL approval | Screenshot review of all station states | P1        |
| NFR-057 | PRV-002          | Guardian consent recorded before scanning (if BKL approves gate) | Zero scannable students without consent reference | Proposed - awaiting BKL approval | Data check report                       | P1        |
| NFR-058 | PRV-003          | No profiling or third-party tracking                             | Zero tracking scripts; no profiling features      | Proposed - awaiting BKL approval | Code and network review                 | P1        |
| NFR-059 | PRV-004          | No personal data in logs                                         | Zero names or full codes in technical logs        | Nimikh internal standard         | Log sampling review                     | P1        |
| NFR-060 | PRV-005          | Retention and deletion jobs                                      | Run on BKL-approved schedule                      | Proposed - awaiting BKL approval | Job reports                             | P1P       |
| NFR-061 | PRV-006          | Data subject access and deletion handling                        | \<= 30 days                                       | Proposed - awaiting BKL approval | Request log                             | P1P       |
| NFR-062 | PRV-007          | Hosting location consistent with law                             | Counsel sign-off before production data           | Proposed - awaiting BKL approval | Counsel opinion on file                 | P1        |

*Targets are provisional until BKL approves them; none is a contractual guarantee. \[Source: Track 20, page 35-45, Section NFR register\]*

# 12. Accessibility

WCAG 2.2 AA staff screens; station touch targets not used (no touch) but 44x44 if ever introduced.

| **ID**  | **Track 20 ref** | **Requirement**                               | **Target (provisional)**                                   | **Status**                       | **Validation method**                           | **Phase** |
|---------|------------------|-----------------------------------------------|------------------------------------------------------------|----------------------------------|-------------------------------------------------|-----------|
| NFR-080 | ACC-001          | Staff screens conform to WCAG 2.2 AA          | Zero A/AA violations in automated checks plus manual audit | Proposed - awaiting BKL approval | axe-core in CI; manual keyboard and NVDA review | P1        |
| NFR-081 | ACC-002          | Staff touch/click targets                     | \>= 24x24 CSS px (40 px recommended for row actions)       | Proposed - awaiting BKL approval | Automated target-size check                     | P1        |
| NFR-082 | ACC-003          | Station touch targets (if any are ever added) | \>= 44x44 px                                               | Proposed - awaiting BKL approval | Design review                                   | P1        |
| NFR-083 | ACC-004          | Colour never the only cue                     | 100% of status indicators carry text or icon               | Proposed - awaiting BKL approval | Accessibility review                            | P1        |
| NFR-084 | ACC-005          | Sound always paired with visual feedback      | 100%                                                       | Proposed - awaiting BKL approval | Station test with sound off                     | P1        |
| NFR-085 | ACC-006          | Keyboard-only operation of staff functions    | 100% of staff functions                                    | Proposed - awaiting BKL approval | Manual keyboard test                            | P1        |
| NFR-086 | ACC-007          | Bangla text correct at 200% zoom              | No clipping or overlap                                     | Proposed - awaiting BKL approval | Manual test at 200% zoom                        | P1        |

*Targets are provisional until BKL approves them; none is a contractual guarantee. \[Source: Track 20, page 35-45, Section NFR register\]*

# 13. Usability

Child and staff usability targets are set from test baselines; see DOC-041 and DOC-038.

| **ID**  | **Track 20 ref** | **Requirement**                       | **Target (provisional)**                                             | **Status**                       | **Validation method**                        | **Phase** |
|---------|------------------|---------------------------------------|----------------------------------------------------------------------|----------------------------------|----------------------------------------------|-----------|
| NFR-067 | USE-001          | Touches needed per scan               | Zero                                                                 | Proposed - awaiting BKL approval | Station design review; usability observation | P1        |
| NFR-068 | USE-002          | Outcome understood without reading    | \>= 90% aged 4-5; \>= 95% aged 6+ (set after round one)              | Proposed - awaiting BKL approval | Child usability rounds (DOC-041)             | P1        |
| NFR-069 | USE-003          | Unaided scanning                      | \>= 95% from week 2 of use (set after baseline)                      | Proposed - awaiting BKL approval | Pilot assistance log                         | P1        |
| NFR-070 | USE-004          | Distinct outcomes                     | Colour, icon and sound distinct for 5 of 5 outcome types             | Proposed - awaiting BKL approval | Design review; accessibility test            | P1        |
| NFR-071 | USE-005          | Errors raise a staff alert            | 100% of Ask-teacher states                                           | Proposed - awaiting BKL approval | Automated UI tests                           | P1        |
| NFR-072 | USE-006          | Interval between children at peak     | Median \<= 5 s (after pilot)                                         | Proposed - awaiting BKL approval | Pilot video timing                           | P1P       |
| NFR-073 | USE-007          | 'Is this student here?' answered      | Median \<= 10 s                                                      | Proposed - awaiting BKL approval | Staff usability task T2 (DOC-038)            | P1        |
| NFR-074 | USE-008          | Missed scan corrected                 | \<= 30 s and \<= 5 actions                                           | Proposed - awaiting BKL approval | Staff usability task T3                      | P1        |
| NFR-075 | USE-009          | Staff learnability                    | \>= 4 of 5 staff complete 5 core tasks after a 30-minute walkthrough | Proposed - awaiting BKL approval | Staff usability round 1                      | P1        |
| NFR-076 | USE-010          | Corrections reviewable and reversible | 100%                                                                 | Proposed - awaiting BKL approval | Correction tests                             | P1        |
| NFR-077 | USE-011          | Full Bangla and English               | 100% of strings in both languages                                    | Proposed - awaiting BKL approval | String catalogue check (DOC-052)             | P1        |
| NFR-078 | USE-012          | Consistent navigation                 | Same navigation on all staff screens                                 | Nimikh internal standard         | Design review                                | P1        |
| NFR-079 | USE-013          | Screen sizes                          | Staff UI usable at 1366x768 and on a 10-inch tablet                  | Proposed - awaiting BKL approval | Responsive tests                             | P1        |

*Targets are provisional until BKL approves them; none is a contractual guarantee. \[Source: Track 20, page 35-45, Section NFR register\]*

# 14. Compatibility

Windows 10 security updates ended 14 Oct 2025; any USB keyboard-wedge scanner with an Enter suffix and a setup sheet; at least two local models tested *\[Source: Track 20, page 27-28, Section Compatibility\]* *\[Source: Track 5, page 23-24, Section OS\]* *\[Source: Track 15, page 25-26, Section Bangladesh\]*.

| **ID**  | **Track 20 ref** | **Requirement**                                   | **Target (provisional)**                                                                         | **Status**                       | **Validation method**                  | **Phase** |
|---------|------------------|---------------------------------------------------|--------------------------------------------------------------------------------------------------|----------------------------------|----------------------------------------|-----------|
| NFR-087 | CMP-001          | Release passes the supported-configuration matrix | 100% of supported configurations (after device survey)                                           | Proposed - awaiting BKL approval | Pairwise compatibility tests (DOC-035) | P1        |
| NFR-088 | CMP-002          | Payload sizes                                     | Scan request \< 2 KB; heartbeat/update \< 10 KB                                                  | Nimikh internal standard         | Network capture                        | P1        |
| NFR-089 | CMP-003          | Scanner compatibility                             | Any USB keyboard-mode scanner with Enter suffix using the setup sheet; \>= 2 local models tested | Proposed - awaiting BKL approval | Bench test (DOC-043)                   | P1        |
| NFR-090 | CMP-004          | Scanner replacement                               | \< 30 min, no code change                                                                        | Proposed - awaiting BKL approval | Replacement drill                      | P1        |
| NFR-091 | CMP-005          | Unsupported storage modes detected                | Warn on private window or refused persistence                                                    | Nimikh internal standard         | Station start-up test                  | P1        |

*Targets are provisional until BKL approves them; none is a contractual guarantee. \[Source: Track 20, page 35-45, Section NFR register\]*

# 15. Scalability

Illustrative only: 30 centers x 300 students = 9,000 events/day, 1.5-3 events/s peak; Track 25 requires sizing for at least 50 centers *\[Source: Track 20, page 19-20, Section Scalability\]* *\[Source: Track 25, page 2-3, Section C3\]* *\[Source: Track 17, page 38-39, Section Volumes\]*.

| **ID**  | **Track 20 ref** | **Requirement**           | **Target (provisional)**                                                     | **Status**                       | **Validation method**         | **Phase** |
|---------|------------------|---------------------------|------------------------------------------------------------------------------|----------------------------------|-------------------------------|-----------|
| NFR-063 | SCL-001          | Capacity headroom         | 10x the illustrative large scenario                                          | Nimikh internal standard         | Load test (NFR-010)           | P1        |
| NFR-064 | SCL-002          | Storage alert             | Alert at 70% of allocated storage                                            | Nimikh internal standard         | Monitoring configuration test | P1        |
| NFR-065 | SCL-003          | Center ID on every record | 100% of business rows                                                        | Nimikh internal standard         | Schema review                 | P1        |
| NFR-066 | SCL-004          | Scaling triggers          | p95 breach 2 weeks, DB CPU \> 60% at peak, or \> 100 centers triggers review | Proposed - awaiting BKL approval | Monthly capacity review       | P1P       |

*Targets are provisional until BKL approves them; none is a contractual guarantee. \[Source: Track 20, page 35-45, Section NFR register\]*

# 16. Maintainability

Updates reach stations without center action; rollback \<= 15 min; per-center configuration versioned *\[Source: Track 20, page 28-30, Section Maintainability\]* *\[Source: Track 22, page 6-7, Section Release rules\]*.

| **ID**  | **Track 20 ref** | **Requirement**                                                                                            | **Target (provisional)**                                  | **Status**                                       | **Validation method**             | **Phase** |
|---------|------------------|------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------|--------------------------------------------------|-----------------------------------|-----------|
| NFR-092 | MNT-001          | Updates reach stations without center action                                                               | 100% of stations on the release channel                   | Proposed - awaiting BKL approval                 | Release verification; fleet board | P1P       |
| NFR-093 | MNT-002          | Rollback time                                                                                              | \<= 15 min                                                | Proposed - awaiting BKL approval                 | Rollback rehearsal in staging     | P1P       |
| NFR-094 | MNT-003          | Outdated stations blocked from submitting incompatible data                                                | Blocked with clear message                                | Nimikh internal standard                         | Version-skew test                 | P1P       |
| NFR-095 | MNT-004          | Per-center configuration versioned and audited                                                             | 100% of changes                                           | Proposed - awaiting BKL approval                 | Audit check                       | P1        |
| NFR-096 | MNT-005          | 'Copy diagnostics' on the station (version, browser, persistence, queue depth, last 20 outcomes, no names) | Available on every station                                | Nimikh internal standard                         | Support drill                     | P1        |
| NFR-097 | MNT-006          | Automated tests on every change                                                                            | 100% of merges run the core suite                         | Nimikh internal standard                         | CI records                        | P1        |
| NFR-098 | MNT-007          | API-ready: published specification before rollout                                                          | OpenAPI published and validated                           | Mandated by BKL requirement (target provisional) | CI contract test                  | P1        |
| NFR-099 | MNT-008          | Operational runbooks                                                                                       | Station swap, scanner swap, restore, outage communication | Proposed - awaiting BKL approval                 | Runbook review and drills         | P1        |

*Targets are provisional until BKL approves them; none is a contractual guarantee. \[Source: Track 20, page 35-45, Section NFR register\]*

# 17. Observability

Page only on symptoms; heartbeat 60 s; synthetic scan every 5 min in operating hours *\[Source: Track 22, page 10-12, Section Monitoring\]*.

| **ID**  | **Track 20 ref** | **Requirement**                       | **Target (provisional)**                                                   | **Status**                       | **Validation method**                                 | **Phase** |
|---------|------------------|---------------------------------------|----------------------------------------------------------------------------|----------------------------------|-------------------------------------------------------|-----------|
| NFR-100 | OBS-001          | Structured logs without personal data | 100% of log lines                                                          | Nimikh internal standard         | Log sampling                                          | P1        |
| NFR-101 | OBS-002          | Error alerting                        | Alert within 15 min of error spike                                         | Nimikh internal standard         | Alert test                                            | P1        |
| NFR-102 | OBS-003          | External health check                 | Every 1 min; alert within 5 min                                            | Nimikh internal standard         | Monitoring configuration test                         | P1        |
| NFR-103 | OBS-004          | Synthetic scan during operating hours | Every 5 min                                                                | Nimikh internal standard         | Monitoring records                                    | P1P       |
| NFR-104 | OBS-005          | Station heartbeat                     | Every 60 s                                                                 | Nimikh internal standard         | Heartbeat records                                     | P1        |
| NFR-105 | OBS-006          | Silent-station alert                  | After 10 min without scans during a class session (per center)             | Proposed - awaiting BKL approval | Silence test                                          | P1        |
| NFR-106 | OBS-007          | Unsent scans alert                    | Oldest unsent \> 30 min                                                    | Nimikh internal standard         | Blocked-sync test                                     | P1        |
| NFR-107 | OBS-008          | Backup alerts                         | Within 1 h of failure                                                      | Nimikh internal standard         | Backup failure test                                   | P1        |
| NFR-108 | OBS-009          | Latency histograms per center         | Daily p50/p95/p99                                                          | Nimikh internal standard         | Monitoring dashboard                                  | P1        |
| NFR-109 | OBS-010          | Audit retention protected from edit   | 3 years provisional (Track 20) vs 5 years (Track 19): open question OQ-016 | Proposed - awaiting BKL approval | Retention configuration review after counsel decision | P1P       |

*Targets are provisional until BKL approves them; none is a contractual guarantee. \[Source: Track 20, page 35-45, Section NFR register\]*

# 18. Backup

Tier B (base backup + continuous WAL or managed PITR) recommended; Tier C live standby costs about twice the database *\[Source: Track 20, page 30-32, Section Tiers\]* *\[Source: Track 22, page 14-16, Section Backup\]*.

| **ID**  | **Track 20 ref** | **Requirement**                                                  | **Target (provisional)**                          | **Status**                       | **Validation method**                           | **Phase** |
|---------|------------------|------------------------------------------------------------------|---------------------------------------------------|----------------------------------|-------------------------------------------------|-----------|
| NFR-038 | BAK-001          | Backups succeed                                                  | Failure alert within 1 h                          | Proposed - awaiting BKL approval | Backup heartbeat monitor                        | P1        |
| NFR-039 | BAK-002          | Backups encrypted and stored off the production host and account | 100%                                              | Proposed - awaiting BKL approval | Configuration audit; restore from off-site copy | P1        |
| NFR-040 | BAK-003          | Immutable or offline copy                                        | \>= 1 immutable or offline copy                   | Proposed - awaiting BKL approval | Monthly isolated copy check                     | P1P       |
| NFR-041 | BAK-004          | Backup retention                                                 | 35 daily + 12 weekly + 12 monthly (BKL final)     | Proposed - awaiting BKL approval | Retention audit quarterly                       | P1P       |
| NFR-042 | BAK-005          | Timed restore drill reconciled to production counts              | Quarterly                                         | Proposed - awaiting BKL approval | Drill record with counts and timing             | P1P       |
| NFR-043 | BAK-006          | Restore drill success                                            | 100% (a failed drill is a P1 incident)            | Proposed - awaiting BKL approval | Drill records                                   | P1P       |
| NFR-044 | BAK-007          | Restore authority                                                | Only two named Nimikh roles; every restore logged | Proposed - awaiting BKL approval | Access review                                   | P1        |

*Targets are provisional until BKL approves them; none is a contractual guarantee. \[Source: Track 20, page 35-45, Section NFR register\]*

# 19. RPO and RTO

| **Scenario**                            | **RPO (proposed)**             | **RTO (proposed)**                     | **Source**                                             |
|-----------------------------------------|--------------------------------|----------------------------------------|--------------------------------------------------------|
| Central database, normal failure        | \<= 15 min                     | \<= 4 h                                | *\[Source: Track 22, page 38-40, Section Decision G\]* |
| Whole provider or region unavailable    | Up to 24 h (last nightly dump) | 1-2 business days                      | *\[Source: Track 24, page 14-16, Section RPO/RTO\]*    |
| Center recording                        | 0                              | \< 5 min to switch to offline or paper | *\[Source: Track 22, page 38-40, Section Decision G\]* |
| Unsynced scans after station PC failure | Since last sync                | Next working day                       |                                                        |
| Center P1 restore                       | \-                             | \<= 4 business hours                   | *\[Source: Track 20, page 35-45, Section REC-003\]*    |

*Proposals for BKL approval (OQ-033); not contractual (DEC-012).*

# 20. Validation summary

Every NFR above has a validation method. Verification techniques: unit and rule tests, API contract tests, load tests, fault injection, power-cut tests, restore drills, pilot reconciliation and production monitoring; one-page quality report per release listing tests by NFR ID *\[Source: Track 20, page 45-47, Section Verification\]*. Test cases: DOC-021 (TC-NFR-001 to TC-NFR-055), DOC-039, DOC-044, DOC-045.

# 21. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                                                      | **Priority** | **Owner** | **Due**                          |
|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|----------------------------------|
| OQ-004 | How long must a center keep checking children in without internet (maximum offline duration)?                                                                     | Critical     | BKL       | Phase 0 (before design sign-off) |
| OQ-005 | How many centers operate now and in 12-24 months, how many active students per center, how many check-in points, and how many arrivals in the busiest 15 minutes? | Critical     | BKL       | Phase 0                          |
| OQ-017 | What are each center's operating days, class hours and peak times?                                                                                                | High         | BKL       | Phase 0                          |
| OQ-033 | Does BKL approve the proposed RPO 15 min / RTO 4 h, backup retention and drill schedule?                                                                          | Medium       | BKL       | Before production                |

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                                                        | **Sections cited**                                                                                                                                                                               |
|------------|----------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                                                     | 2 Phase one scope                                                                                                                                                                                |
| Track 5    | Bangladesh Hardware, Scanner and Peripheral Research (Gemini, Prices verified 1 Dec 2026, 35 pp)   | 23-24                                                                                  | OS                                                                                                                                                                                               |
| Track 6    | Bangladesh Infrastructure, Hosting, Database and Compliance Research (Gemini, 31 Mar 2026, 24 pp)  | 1                                                                                      | Executive summary                                                                                                                                                                                |
| Track 10   | Exception, Edge-Case and Failure-Mode Research (Claude, 1 Dec 2026, 60 pp)                         | 58, 34-39                                                                              | FMEA; Recovery                                                                                                                                                                                   |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 19-21, 25-26                                                                           | Pipeline; Bangladesh                                                                                                                                                                             |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 17, 22-23                                                                              | Live updates; Offline sync                                                                                                                                                                       |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 34-36, 38-39                                                                           | Law; Volumes                                                                                                                                                                                     |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 39-42                                                                                  | MVP controls                                                                                                                                                                                     |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 8-10, 11-12, 12-15, 15-17, 17-19, 19-20, 27-28, 28-30, 30-32, 35-45, 45-47, 55-57 | Executive summary; Handoff A; Scan timing; NFR register; Scanner facts; Freshness; Availability; Durability; Scenario tests; Offline options; Compatibility; Scalability; Maintainability; Tiers |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 6-7, 10-12, 14-16, 38-40                                                               | Release rules; Monitoring; Backup; Decision G                                                                                                                                                    |
| Track 24   | Commercial Feasibility, Cost and Proposal Strategy (Claude, 1 Dec 2026 (prices checked), 48 pp)    | 14-16                                                                                  | RPO/RTO                                                                                                                                                                                          |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4, 2-3                                                                                 | 6 Rules for the documents; C3; 5 Open items                                                                                                                                                      |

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
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                                    | Brief Part 7                       |
| Unknown Code                        | Identifier that cannot be matched to an eligible student record.                                                                            | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                                       | Brief Part 7; Track 7 CF-01        |
| API-ready                           | Designed to support future integration through controlled interfaces without fundamental rebuilding; defined by five testable deliverables. | Brief Part 7; Track 24 p.16-17     |
| Scan event                          | Immutable record of one scan attempt (raw value, capture time, station, unique event ID, outcome).                                          | Track 9 p.3-6; Track 17 p.6-10     |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                                          | Track 9 p.24-26                    |
| Corrected / Needs review            | Session flags. Corrected = changed by a correction record; Needs review = requires staff attention.                                         | Track 9 p.24-26                    |
| Debounce                            | Capture-side suppression of the same code at the same station within about 2 seconds (provisional).                                         | Track 9 BR-ATT-016; Track 25 s.3   |
| Keyboard-wedge (HID keyboard) mode  | Scanner mode in which a scan arrives as typed characters followed by Enter; a web page cannot see whether the scanner is plugged in.        | Track 15 p.1-2; Track 22 p.12      |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                                 | Track 16 p.22-23; Track 20 p.15-17 |
| Idempotency-Key                     | Request header carrying a unique key per scan so a retried request never creates a second record.                                           | Track 18 p.19-21; Track 17 p.31-33 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).                          | Track 22 p.34 (NIST)               |
| HQ                                  | BKL head office.                                                                                                                            | Track 19 p.19                      |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                               | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                            | Track 16 p.17                      |
| WCAG 2.2 AA                         | Web Content Accessibility Guidelines 2.2, conformance level AA.                                                                             | Track 20 p.35-45; Track 3 p.8      |
| ASVS                                | OWASP Application Security Verification Standard (version 5.0).                                                                             | Track 19 p.37-39; Track 20 p.35-45 |
