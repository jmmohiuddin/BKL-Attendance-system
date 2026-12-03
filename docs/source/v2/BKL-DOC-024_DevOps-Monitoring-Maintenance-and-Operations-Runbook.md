<!-- SOURCE: BKL-DOC-024_DevOps-Monitoring-Maintenance-and-Operations-Runbook.docx | Drive ID: 1EN7_bL-LGXRNWGl0Icok4FkFKOpmQ--h | Link: https://drive.google.com/file/d/1EN7_bL-LGXRNWGl0Icok4FkFKOpmQ--h/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**DevOps, Monitoring, Maintenance and Operations Runbook**

BKL-DOC-024

*Gives actionable operating instructions for environments, deployments, monitoring, alerts, troubleshooting and maintenance.*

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

| Document ID                        | BKL-DOC-024                                                                                                                                         |
|------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | DevOps, Monitoring, Maintenance and Operations Runbook                                                                                              |
| Version                            | 1.0                                                                                                                                                 |
| Status                             | Issued for BKL review                                                                                                                               |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                         |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                            |
| Project                            | BKL Student Attendance System                                                                                                                       |
| Date                               | 1 December 2026                                                                                                                                     |
| Document owner (role)              | Nimikh Site Reliability Engineer                                                                                                                    |
| Intended audience                  | Nimikh operations and support                                                                                                                       |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                       |
| Approval status                    | Not yet approved by BKL                                                                                                                             |
| Research tracks (required mapping) | Track 5, Track 6, Track 15, Track 16, Track 19, Track 20, Track 21, Track 22, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-022, BKL-DOC-023, BKL-DOC-045, BKL-DOC-047, BKL-DOC-054, BKL-DOC-016, BKL-DOC-025                                                           |
| File names                         | BKL-DOC-024_DevOps-Monitoring-Maintenance-and-Operations-Runbook.docx and BKL-DOC-024_DevOps-Monitoring-Maintenance-and-Operations-Runbook.pdf      |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**               | **Status**                          |
|-----------------------|----------------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Site Reliability Engineer | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                        | Pending sign-off                    |
| BKL approver          | Named by BKL                     | Not yet approved by BKL             |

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

**2. Environment management**

**3. Deployment**

**4. Application updates**

**5. Database operations**

**6. Monitoring**

**7. Logs**

**8. Alerts**

**9. Scanner health**

**10. Infrastructure health**

**11. Security patching**

**12. Backup monitoring**

**13. Troubleshooting**

**14. Error handling**

**15. Rollback**

**16. Routine maintenance**

**17. Incident response procedures**

**18. Release testing link**

**19. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Gives actionable operating instructions for environments, deployments, monitoring, alerts, troubleshooting and maintenance. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** Actionable operating instructions for environments, deployment, updates, database operations, monitoring, logs, alerts, scanner and infrastructure health, patching, backup monitoring, troubleshooting, error handling, rollback, routine maintenance and operational incident response. **DOC-024 versus DOC-054:** this runbook handles operational incidents (outages, failures, data integrity); DOC-054 is the security and personal-data incident playbook with legal notification steps. An incident that turns out to involve unauthorized access or data exposure moves to DOC-054.

**Audience.** Nimikh operations and support. **Owner role.** Nimikh Site Reliability Engineer.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Environment management

Environments, data rules and secrets follow DOC-022 (OPS-001, OPS-012) *\[Source: Track 22, page 4-5, Section Environments\]*. Every runbook task can be done by at least two people (OPS-019) *\[Source: Track 22, page 23-25, Section Key-person\]*. Changes to any environment are made through the pipeline or infrastructure code, never by hand in production.

# 3. Deployment

RB-03 (deploy) and RB-04 (rollback) below; the deployment procedure is in DOC-022. Releases happen outside center hours (OPS-005).

# 4. Application updates

Station updates go to the pilot channel first, soak, then all stations; never during operating hours; automatic rollback on repeated crash (OPS-015) *\[Source: Track 22, page 22-23, Section Station updates\]*. Updates reach stations without center action and roll back within 15 minutes *\[Source: Track 20, page 28-30, Section Maintainability\]*. Browsers are tested monthly against the supported matrix; scanner firmware is changed rarely and only after a bench re-test *\[Source: Track 22, page 22-23, Section Maintenance\]*.

# 5. Database operations

- Continuous WAL archiving with archiver monitoring; daily or weekly base backup; daily logical dump *\[Source: Track 22, page 9-10, Section 7 DB operations\]*.

- Autovacuum monitored; capacity reviewed monthly; migrations only through the pipeline.

- No shared superuser; application role cannot drop objects; audit tables append-only.

- Daily integrity checks: station-sent versus server-received reconciliation and session rebuild-and-compare (OPS-021) *\[Source: Track 20, page 15-17, Section Daily reconciliation\]*.

# 6. Monitoring

Page only for symptoms that hurt users; tickets the same business day; digests for trends; alert only inside center hours; group alerts with a shared cause; review alerts monthly *\[Source: Track 22, page 10-12, Section 8 Monitoring\]*. External health check every minute, synthetic scan every 5 minutes in operating hours, station heartbeat every 60 s (NFR OBS-003 to OBS-005) *\[Source: Track 20, page 35-45, Section OBS\]*. The fleet board shows heartbeat, queue depth and app version per station *\[Source: Track 16, page 14-15, Section Fleet view\]*.

# 7. Logs

| **Record**       | **Retention (proposal)**                                                                         | **Rules**                                                      |
|------------------|--------------------------------------------------------------------------------------------------|----------------------------------------------------------------|
| Audit trail      | At least as long as the attendance records it explains; minimum 5 years pending counsel (CNF-13) | Append-only, hash-chained, daily digest off-system             |
| Application logs | 30-90 days                                                                                       | Structured JSON with correlation ID; no names or phone numbers |
| Error reports    | 30-90 days                                                                                       | No personal data                                               |
| Access log       | At least 1 year                                                                                  | Stored off the application server                              |

*\[Source: Track 22, page 14, Section 10 Logging\] \[Source: Track 19, page 39-42, Section Control 30\]*

Station errors are buffered offline and sent later; log level can be raised per center for diagnosis; the station 'Copy diagnostics' button gives version, browser, persistence, queue depth and last 20 outcomes without names (OPS-020) *\[Source: Track 20, page 28-30, Section Diagnostics\]*.

# 8. Alerts

| **Signal**                           | **Condition**                                                            | **Severity**                    | **Runbook** |
|--------------------------------------|--------------------------------------------------------------------------|---------------------------------|-------------|
| API availability                     | Down 2+ minutes in operating hours (2 consecutive external checks)       | Page                            | RB-05       |
| Error or latency spike               | 5xx above 0.1% or p95 above target                                       | Page if sustained               | RB-05       |
| Database connectivity                | Connection failures                                                      | Page                            | RB-07       |
| Backup heartbeat                     | Missing or failed backup                                                 | Page                            | RB-09       |
| Background job failure               | Retention, report or outbox job failed                                   | Ticket                          | RB-08       |
| Center silent                        | No scans for 10 minutes during a session at a center that normally scans | Ticket                          | RB-11       |
| Unknown-code spike                   | Unknown rate above normal for a center                                   | Ticket                          | RB-12       |
| Station persistence failure          | Local write failed                                                       | Red station banner + ticket     | RB-11       |
| Sync delay                           | Oldest unsent scan older than 30 minutes while online                    | Ticket                          | RB-11       |
| Station heartbeat                    | Missed heartbeat (every 60 s)                                            | Dashboard; ticket if in session | RB-11       |
| Disk usage                           | Above 80%, or growth predicts full within 30 days                        | Ticket                          | RB-08       |
| Certificate expiry                   | Under 14 days                                                            | Ticket                          | RB-14       |
| Failed logins                        | Burst for one account or address                                         | Ticket                          | DOC-054     |
| Permission changes and large exports | Role change or export above threshold                                    | Notify BKL administrator        | DOC-054     |
| Incomplete sessions                  | Open sessions at day close                                               | Daily digest to center          | DOC-027     |

*\[Source: Track 22, page 10-12, Section Signals table\] \[Source: Track 20, page 35-45, Section OBS-006, OBS-007\]*

# 9. Scanner health

A keyboard-mode scanner cannot be detected by the browser; readiness is inferred from the last good scan, the daily opening test-card scan (logged) and a scan-speed check (fast characters plus Enter is a scan; slow typing is manual entry and needs a staff login) *\[Source: Track 22, page 12-13, Section 9 Scanner monitoring\]*. With virtual-COM and Web Serial, connect and disconnect events are reported; with a companion agent, presence is visible *\[Source: Track 15, page 28-29, Section Tiers 1-3\]*. Silent-station alert after 10 minutes in session (OBS-006, threshold per center).

# 10. Infrastructure health

| **Check**      | **Threshold**               | **Action**     |
|----------------|-----------------------------|----------------|
| Disk           | Above 80%                   | RB-08          |
| Storage growth | Full within 30 days         | Plan expansion |
| Uptime         | 2 consecutive failed checks | RB-05          |
| TLS            | Under 14 days to expiry     | RB-14          |
| Domain         | Under 30 days to renewal    | RB-14          |
| Firewall rules | Quarterly review            | Record         |
| Named accounts | Quarterly review with 2FA   | Remove leavers |

*\[Source: Track 22, page 7-8, Section 6 Hosting operations\]*

# 11. Security patching

Critical fixes within 7 days, high within 30 days, others monthly (OPS-013, NFR SEC-008) *\[Source: Track 20, page 35-45, Section SEC-008\]*; dependency and secret scanning on every build *\[Source: Track 19, page 44-46, Section Security testing\]*. Center PCs: Windows active hours set to center hours, forced restarts after the deadline avoided during sessions; Windows 10 reached end of support on 14 October 2025, so PCs are inventoried *\[Source: Track 22, page 22-23, Section 15 Maintenance\]*.

# 12. Backup monitoring

Backup heartbeat on every job, alert within 1 hour, failure resolved the same day (OPS-010); weekly automated restore check; quarterly report to BKL (DOC-023, DOC-045) *\[Source: Track 22, page 17-18, Section Restore verification\]*.

# 13. Troubleshooting

### RB-01 Start of day (center)

1.  Confirm the kiosk station opened in full-screen mode.

2.  Scan the center test card; check 'last scan received' updates and the green ready state.

3.  Check the unsent count is zero or falling.

4.  If the test card fails, follow RB-11.

*\[Source: Track 22, page 12-13, Section Daily opening self-test\]*

### RB-02 End of day (center)

1.  Open Unresolved Visits; resolve still-in students with a known departure time or leave Incomplete with a note.

2.  Check the station unsent count is zero.

3.  Do not shut down while scans are waiting.

*\[Source: Track 14, page 28-29, Section Flows\]*

### RB-03 Deploy a release

1.  Follow DOC-022 'Deployment procedure'.

2.  Run the smoke checklist (DOC-036).

3.  Record version, time, approver and result in the release log.

*\[Source: Track 22, page 6-7, Section Release rules\]*

### RB-04 Roll back a release

1.  Redeploy the previous image.

2.  Leave schema; forward-fix if needed.

3.  Roll stations back through the channel.

4.  Notify BKL; open a defect.

*\[Source: Track 22, page 6-7, Section Rollback\]*

### RB-05 API down or error spike

1.  Check provider status and the health endpoint.

2.  Check recent deploys; roll back if the spike followed a release (RB-04).

3.  Restart the application container if unhealthy.

4.  Confirm stations are queuing; tell centers to keep scanning.

5.  Post an update to BKL every 30 minutes for P1.

*\[Source: Track 22, page 10-12, Section Monitoring\]*

### RB-06 Center offline

1.  Ask the center to read the station banner and unsent count.

2.  Keep scanning; the queue holds scans.

3.  If the station is unusable, move to the paper sheet.

4.  After reconnection, confirm the count drains oldest first.

*\[Source: Track 22, page 20-22, Section Station card\]*

### RB-07 Database problem

1.  Check managed database status, connections, disk and replication.

2.  If corruption is suspected, stop writes and follow DOC-023 'Database recovery'.

3.  Escalate to the provider with the incident number.

*\[Source: Track 22, page 9-10, Section DB operations\]*

### RB-08 Disk, storage or job failure

1.  Identify the job from the alert.

2.  Re-run the job; check WAL archiver status.

3.  Extend storage if growth predicts full within 30 days.

*\[Source: Track 22, page 7-8, Section Hosting operations\]*

### RB-09 Backup missed or failed

1.  Treat as P1 if no successful backup in 24 hours.

2.  Run an on-demand backup and verify checksum.

3.  Find the cause; record in the backup log; report in the monthly service report.

*\[Source: Track 20, page 30-32, Section BAK-001\]*

### RB-10 Restore

1.  Follow DOC-045 drill or incident procedure.

2.  Two named Nimikh roles; log every step.

*\[Source: Track 22, page 17-18, Section Restore verification\]*

### RB-11 Scanner not scanning or station silent

1.  Click the station page to restore focus; scan the test card.

2.  Re-plug the scanner into a rear USB port; check the cable.

3.  Scan the scanner's configuration barcode sheet to reset keyboard mode and suffix.

4.  Swap to the spare scanner.

5.  Use staff manual check-in with reason 'scanner unavailable'; then paper if needed.

*\[Source: Track 15, page 21-23, Section Failure modes\]*

### RB-12 Unknown-code spike

1.  Check whether the center has a new batch of codes or an import was missed.

2.  Check the station keyboard layout (English) and input method.

3.  Check codes against the configured pattern; fix the mapping, never the scan.

*\[Source: Track 15, page 28-29, Section Tier 1 baseline\]*

### RB-13 Station replacement

1.  Follow DOC-023 'Computer replacement'.

2.  Target 30 minutes.

*\[Source: Track 22, page 14-16, Section Workstation replacement\]*

### RB-14 Certificate or domain issue

1.  Check ACME renewal logs.

2.  Renew manually if automation failed; fix automation.

3.  Check domain renewal date.

*\[Source: Track 22, page 7-8, Section TLS and DNS\]*

### RB-15 Station clock wrong

1.  Check Windows time sync and time zone Asia/Dhaka.

2.  Events beyond the 60 s tolerance are flagged; review them in the sync log.

*\[Source: Track 16, page 15-16, Section Clock offset\]*

# 14. Error handling

Retry only network errors and 5xx responses with backoff, reusing the same event ID; problem-details JSON errors; never show success before a durable write *\[Source: Track 16, page 14-15, Section Backend\]*. Station errors are shown to children as 'Ask your teacher' and to staff with a specific message and action (DOC-007, DOC-052). Recovery tests that prove these paths: DOC-044 *\[Source: Track 21, page 21-23, Section Failure tests FR-01 to FR-17\]*.

# 15. Rollback

See RB-04 and DOC-022 'Rollback'. A rollback never deletes attendance events; data fixes are corrections.

# 16. Routine maintenance

| **Task**                          | **Frequency**                 | **Owner**                   |
|-----------------------------------|-------------------------------|-----------------------------|
| Wipe scanner window; check cables | Monthly                       | Center                      |
| UPS load test (5 minutes)         | Quarterly                     | Center with Nimikh guidance |
| Replace UPS batteries             | Every 18-24 months            | Center (BKL/franchisee)     |
| Browser compatibility check       | Monthly                       | Nimikh                      |
| Access review                     | Quarterly                     | BKL                         |
| Alert review                      | Monthly                       | Nimikh                      |
| Restore checks and drills         | Per DOC-023                   | Nimikh                      |
| Retention jobs                    | Monthly once BKL sets periods | Nimikh                      |
| Monthly service report to BKL     | Monthly                       | Nimikh                      |

*\[Source: Track 5, page 26-27, Section Failure table\] \[Source: Track 22, page 22-23, Section Maintenance types\]*

Maintenance types: corrective, security, preventive (monthly to quarterly), adaptive and perfective (change requests) *\[Source: Track 22, page 22-23, Section 15 Maintenance\]*. Power and connectivity conditions vary by area, which is why UPS checks are routine *\[Source: Track 6, page 3-4, Section Power\]*.

# 17. Incident response procedures

| **Severity** | **Definition**                                               | **Examples**                                                                                               |
|--------------|--------------------------------------------------------------|------------------------------------------------------------------------------------------------------------|
| P1           | System-wide, or data lost, corrupted or exposed, or security | Central service down in operating hours; backup failure over 24 h; suspected data exposure (go to DOC-054) |
| P2           | One center cannot record, or one center's data is wrong      | Station unusable with no spare; wrong student mapping                                                      |
| P3           | Degraded with a workaround                                   | Scanner fails but spare works; slow reports                                                                |
| P4           | Question or enhancement                                      | How-to question; new report request                                                                        |

*\[Source: Track 22, page 25-26, Section 17 Incidents\]*

1.  Detect (alert, center call) and open an incident number.

2.  Classify P1-P4; P2 at several centers with a shared cause becomes P1.

3.  Contain: keep centers recording (queue, manual, paper).

4.  Fix or roll back; restore only for corruption.

5.  Communicate: P1 updates to BKL every 30 minutes until stable (proposal).

6.  Close when centers have reconciled any paper records.

7.  Blameless post-incident review for P1 and P2; monthly summary to BKL *\[Source: Track 22, page 25-26, Section Postmortems\]*.

Response targets depend on the support tier BKL buys (DOC-025); none is promised here. Security incidents follow DOC-054.

# 18. Release testing link

Core regression runs on every build and the full suite, including hardware-in-the-loop and recovery tests, before every gate; any change to scanning, rules, storage or sync repeats the hardware and recovery tests *\[Source: Track 21, page 38-40, Section Regression\]*. Runbook steps are rehearsed in drills (DOC-044, DOC-045).

| **ID**   | **Risk**                                             | **Probability** | **Impact** | **Priority** | **Mitigation**                                                             | **Owner** |
|----------|------------------------------------------------------|-----------------|------------|--------------|----------------------------------------------------------------------------|-----------|
| RISK-007 | Scanner readiness undetectable in keyboard mode.     | Medium          | Medium     | Medium       | Honest status; test card; Web Serial option.                               | Nimikh    |
| RISK-018 | Backups silently stop or are deleted by an attacker. | Medium          | High       | High         | Heartbeat alerts; production cannot delete backups; isolated copy; drills. | Nimikh    |
| RISK-019 | Single Nimikh key person.                            | High            | High       | Critical     | Two people per runbook task; documentation; two secret holders.            | Nimikh    |
| RISK-034 | Station clock wrong.                                 | High            | Medium     | High         | Clock check at start and sync; offset stored; flag \> 60 s.                | Nimikh    |
| RISK-038 | Alert fatigue hides real incidents.                  | Medium          | Medium     | Medium       | Symptom-based paging; monthly alert review.                                | Nimikh    |
| RISK-039 | A failed release breaks stations.                    | Medium          | Medium     | Medium       | Pilot channel; soak; automatic rollback.                                   | Nimikh    |

# 19. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                                 | **Priority** | **Owner** | **Due**           |
|--------|----------------------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|-------------------|
| OQ-007 | Is a live 'scanner connected' light mandatory, or is 'last scan received' plus a daily test card acceptable?                                 | High         | BKL       | Phase 0           |
| OQ-017 | What are each center's operating days, class hours and peak times?                                                                           | High         | BKL       | Phase 0           |
| OQ-035 | Who provides first-line support (BKL coordinator or Nimikh helpdesk); is on-site support needed outside Dhaka; is remote desktop acceptable? | Medium       | BKL       | Before contract   |
| OQ-054 | When may maintenance be done (acceptable windows)?                                                                                           | Low          | BKL       | Before production |

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                                                 | **Sections cited**                                                                                                                                                                                                                         |
|------------|----------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                                              | 2 Phase one scope                                                                                                                                                                                                                          |
| Track 5    | Bangladesh Hardware, Scanner and Peripheral Research (Gemini, Prices verified 1 Dec 2026, 35 pp)   | 26-27                                                                           | Failure table                                                                                                                                                                                                                              |
| Track 6    | Bangladesh Infrastructure, Hosting, Database and Compliance Research (Gemini, 31 Mar 2026, 24 pp)  | 3-4                                                                             | Power                                                                                                                                                                                                                                      |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 28-29                                                                           | Flows                                                                                                                                                                                                                                      |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 21-23, 28-29                                                                    | Tiers 1-3; Failure modes; Tier 1 baseline                                                                                                                                                                                                  |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 14-15, 15-16                                                                    | Fleet view; Clock offset; Backend                                                                                                                                                                                                          |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 39-42, 44-46                                                                    | Control 30; Security testing                                                                                                                                                                                                               |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 15-17, 28-30, 30-32, 35-45                                                 | Executive summary; Maintainability; Daily reconciliation; OBS; Diagnostics; OBS-006, OBS-007; SEC-008; BAK-001                                                                                                                             |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 21-23, 38-40                                                                    | Failure tests FR-01 to FR-17; Regression                                                                                                                                                                                                   |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 14, 4-5, 6-7, 7-8, 9-10, 10-12, 12-13, 14-16, 17-18, 20-22, 22-23, 23-25, 25-26 | Environments; Key-person; Station updates; Maintenance; 7 DB operations; 8 Monitoring; 10 Logging; Signals table; 9 Scanner monitoring; 6 Hosting operations; 15 Maintenance; Restore verification; Daily opening self-test; Release rules |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4                                                                               | 6 Rules for the documents; 5 Open items                                                                                                                                                                                                    |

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
| Attendance event                    | Validated arrival or departure derived from a scan or a staff entry.                                                 | Track 17 p.6-10                    |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                   | Track 9 p.24-26                    |
| Day close                           | Point (provisional: local midnight) when open sessions become Incomplete and enter the review queue.                 | Track 9 BR-ATT-015                 |
| Companion agent                     | Optional small local program that reports scanner presence and station health; built only if the pilot shows a need. | Track 25 C5; Track 22 p.12-13      |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                          | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).   | Track 22 p.34 (NIST)               |
| Franchisee / owner-instructor       | Owner who runs a franchised center day to day and usually acts as instructor.                                        | Track 23 p.3; Track 8 p.2          |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.        | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                     | Track 16 p.17                      |
