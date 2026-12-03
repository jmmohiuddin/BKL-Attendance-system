<!-- SOURCE: BKL-DOC-023_Backup-and-Disaster-Recovery-Plan.docx | Drive ID: 1J6mssitNIK0luwZ9hkUlIv55X2_F7L9d | Link: https://drive.google.com/file/d/1J6mssitNIK0luwZ9hkUlIv55X2_F7L9d/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Backup and Disaster Recovery Plan**

BKL-DOC-023

*Defines backup scope, schedule, retention, restoration, RPO/RTO and failure scenarios.*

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

| Document ID                        | BKL-DOC-023                                                                                                                                |
|------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Backup and Disaster Recovery Plan                                                                                                          |
| Version                            | 1.0                                                                                                                                        |
| Status                             | Issued for BKL review                                                                                                                      |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                   |
| Project                            | BKL Student Attendance System                                                                                                              |
| Date                               | 1 December 2026                                                                                                                            |
| Document owner (role)              | Nimikh Site Reliability Engineer                                                                                                           |
| Intended audience                  | Nimikh operations, BKL IT                                                                                                                  |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                              |
| Approval status                    | Not yet approved by BKL                                                                                                                    |
| Research tracks (required mapping) | Track 6, Track 10, Track 16, Track 17, Track 19, Track 20, Track 22, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-011, BKL-DOC-013, BKL-DOC-018, BKL-DOC-022, BKL-DOC-024, BKL-DOC-045, BKL-DOC-054                                                  |
| File names                         | BKL-DOC-023_Backup-and-Disaster-Recovery-Plan.docx and BKL-DOC-023_Backup-and-Disaster-Recovery-Plan.pdf                                   |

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

**2. Backup scope**

**3. Backup frequency**

**4. Storage**

**5. Encryption**

**6. Retention**

**7. Off-site copies**

**8. Backup monitoring**

**9. Restoration**

**10. Recovery point objective (RPO)**

**11. Recovery time objective (RTO)**

**12. Database recovery**

**13. Center workstation recovery**

**14. Computer replacement**

**15. Failure scenarios**

**16. Disaster recovery responsibilities**

**17. Restoration test procedures**

**18. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Defines backup scope, schedule, retention, restoration, RPO/RTO and failure scenarios. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** What is backed up, how often, where and for how long; how backups are encrypted, monitored and restored; recovery objectives; database, center workstation and computer-replacement recovery; the fifteen failure scenarios; responsibilities; and restoration test procedures. All recovery targets are proposals awaiting BKL approval (OQ-033).

**Audience.** Nimikh operations, BKL IT. **Owner role.** Nimikh Site Reliability Engineer.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Backup scope

| **Item**                                                                 | **Backed up?**                                  | **How**                                                                                  | **Source**                                                                                                        |
|--------------------------------------------------------------------------|-------------------------------------------------|------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------|
| Central database (students, codes, events, sessions, corrections, audit) | Yes, highest priority: attendance events        | Managed PITR + nightly logical dump + monthly isolated copy                              | *\[Source: Track 22, page 14-16, Section What to back up\]*                                                       |
| Unsynced events on a station                                             | Protected by durable local write, not by backup | IndexedDB strict durability, kept until acknowledged; sent events kept 7 days for resend | *\[Source: Track 20, page 15-17, Section Durability\]* *\[Source: Track 22, page 14-16, Section Offline events\]* |
| Station configuration                                                    | No                                              | Re-created by re-enrolment                                                               | *\[Source: Track 22, page 14-16, Section What to back up\]*                                                       |
| Application code and build artifacts                                     | Yes                                             | Git mirror; container registry keeps previous images                                     | *\[Source: Track 22, page 14-16, Section What to back up\]*                                                       |
| Secrets                                                                  | Yes                                             | Encrypted export held by two people                                                      | *\[Source: Track 22, page 14-16, Section What to back up\]*                                                       |
| Reports and exports                                                      | No                                              | Regenerated from the database                                                            | *\[Source: Track 22, page 14-16, Section What to back up\]*                                                       |

Center PCs hold only the pending scan queue and minimal roster, so no center-side backup is needed beyond the durable queue *\[Source: Track 19, page 31-32, Section Backup\]* *\[Source: Track 24, page 14-16, Section 9 Backup\]*.

<img src="media/image1.png" style="width:6.10236in;height:3.09234in" />

*Figure 1. Backup and recovery architecture (proposal).*

The managed database keeps a 7-day point-in-time window from continuous WAL. A nightly encrypted dump goes to a second provider, and a monthly isolated copy cannot be changed by production. Restore checks run weekly, with deeper drills monthly, quarterly and yearly. Stations keep queued events until the server acknowledges them.

# 3. Backup frequency

| **Layer**                             | **Frequency**                         | **Target**                                     |
|---------------------------------------|---------------------------------------|------------------------------------------------|
| Continuous WAL archive / managed PITR | Continuous                            | Archive lag under 5 minutes in operating hours |
| Full base backup                      | Weekly (daily on the managed service) | Completes before center opening                |
| Encrypted logical dump                | Nightly after centers close           | Off-site in a different provider or account    |
| Isolated copy                         | Monthly                               | Object lock or offline encrypted drive         |

*\[Source: Track 22, page 14-16, Section Schedule (proposal)\] \[Source: Track 17, page 39-41, Section PITR\]*

# 4. Storage

Three tiers were compared: A nightly dump only (RPO 24 h, RTO 8 business hours), B base backup plus continuous WAL or managed PITR (RPO 15 min, RTO 4 h, recommended), C B plus a live standby (RPO 1 min, RTO 30 min, about twice the database cost) *\[Source: Track 20, page 30-32, Section Tiers\]*. Tier B with an off-site provider (Backblaze B2 in Track 24's costing) and a monthly isolated copy is proposed (DEC-011) *\[Source: Track 24, page 14-16, Section 9 Backup\]*. A failing archive command can fill the WAL directory and stop the server, so archiver health is monitored *\[Source: Track 17, page 39-41, Section Backup\]*.

# 5. Encryption

Backups are encrypted before they leave the server; keys are held by two named Nimikh people with a sealed copy at BKL (OQ-034) *\[Source: Track 22, page 14-16, Section Keys\]*. Backups use separate credentials and a separate account; production can write but cannot delete backups *\[Source: Track 19, page 39-42, Section Control 26\]*.

# 6. Retention

Point-in-time window 7 days on the managed database; off-site dumps 35 daily, 12 weekly and 12 monthly; BKL sets the final periods with counsel because no legal retention period was found (CNF-15, OQ-016) *\[Source: Track 22, page 14-16, Section Retention\]* *\[Source: Track 19, page 31-32, Section Short documented retention\]*. Backups expire on schedule so approved erasures reach them.

# 7. Off-site copies

At least one copy is off the production host and account, and at least one is immutable or offline, following the 3-2-1 practice with an immutable copy (NFR BAK-002, BAK-003) *\[Source: Track 20, page 30-32, Section NIST SP 800-34; CISA 3-2-1\]*.

# 8. Backup monitoring

- Heartbeat (dead man's switch) on every backup job; missing heartbeat pages the on-call person *\[Source: Track 22, page 10-12, Section Signals\]*.

- Failure alert within 1 hour (NFR BAK-001); resolved the same day (OPS-010) *\[Source: Track 20, page 35-45, Section BAK-001\]*.

- Checksum and row counts recorded every run; storage growth trend reviewed monthly.

# 9. Restoration

Restores go into an isolated network first; after restore, verify the audit hash chain and rotate credentials *\[Source: Track 19, page 31-32, Section Backup\]*. PostgreSQL notes: restore roles first, use template0, restore in a single transaction, run ANALYZE afterwards *\[Source: Track 22, page 17-18, Section PostgreSQL restore notes\]*. Restores are performed by two named Nimikh roles and logged (NFR BAK-007). Step-by-step procedures: DOC-045.

# 10. Recovery point objective (RPO)

RPO is the maximum age of data that may be lost. Proposed: 15 minutes for a central database or service failure, up to 24 hours if the whole provider region is lost, and zero for center recording, which switches to the offline queue or paper (DEC-012). The table below shows RPO and RTO together for each scenario.

# 11. Recovery time objective (RTO)

RTO is the time allowed to restore service. Proposed: 4 hours for a central failure, 1-2 business days for regional provider loss, under 5 minutes for a center to switch to offline or paper, and 4 business hours for a center priority-1 restore.

| **Scenario**                                  | **RPO (proposed)**                 | **RTO (proposed)** | **Source**                                                                                                          |
|-----------------------------------------------|------------------------------------|--------------------|---------------------------------------------------------------------------------------------------------------------|
| Central database or service failure           | 15 minutes                         | 4 hours            | *\[Source: Track 20, page 30-32, Section REC-001, REC-002\]* *\[Source: Track 22, page 38-40, Section Decision G\]* |
| Accidental deletion                           | Minutes                            | 4 business hours   | *\[Source: Track 24, page 14-16, Section RPO/RTO table\]*                                                           |
| Whole provider or region unavailable          | Up to 24 hours (last nightly dump) | 1-2 business days  | *\[Source: Track 24, page 14-16, Section RPO/RTO table\]*                                                           |
| Center recording (switch to offline or paper) | 0                                  | Under 5 minutes    | *\[Source: Track 22, page 38-40, Section Decision G\]*                                                              |
| Unsynced scans after a station PC failure     | Since last sync                    | Next working day   | *\[Source: Track 22, page 38-40, Section Decision G\]*                                                              |
| Center priority-1 restore                     | \-                                 | 4 business hours   | *\[Source: Track 20, page 35-45, Section REC-003\]*                                                                 |

*Proposals only; NIST defines RPO as the point to which data must be recovered and RTO as the time allowed to restore service \[Source: Track 22, page 32-34, Section Facts\]. Track 6 also proposed RPO 15 min / RTO 4 h for sign-off \[Source: Track 6, page 23-24, Section Decisions\].*

# 12. Database recovery

1.  Declare a P1 incident; stop writes if corruption is suspected (stations keep queuing).

2.  Choose the recovery point from audit and error logs.

3.  Restore by PITR to a new instance in the isolated network.

4.  Verify row counts, latest event within RPO, foreign keys, sample lookups and the audit hash chain.

5.  Point the application at the restored instance; rotate database credentials.

6.  Stations resend queued events; the server ignores duplicate event IDs; conflicts are flagged for staff review, never silently fixed *\[Source: Track 22, page 18-20, Section Sync after recovery\]*.

7.  Rebuild derived sessions from events and compare (OPS-021); report to BKL.

Version upgrades: back up first, forward-only migrations, the application refuses an unknown schema *\[Source: Track 17, page 39-41, Section Scenarios\]*.

# 13. Center workstation recovery

The kiosk auto-starts into scan mode and rebuilds its state; a start-up integrity check refuses 'ready' if storage is unhealthy; retries reuse the original event IDs *\[Source: Track 10, page 58, Section Recovery\]*. Unsent scans are lost only if the PC itself is lost, bounded by the outage length *\[Source: Track 16, page 22-23, Section Station loss\]*.

# 14. Computer replacement

1.  Install a supported browser on the spare or replacement PC and apply the workstation settings (DOC-022).

2.  HQ Administrator or Center Lead enrols the station with a one-time code; the station downloads the minimal roster.

3.  Scan the test card; confirm 'last scan received'.

4.  If the old disk is readable, recover its unsent events with the import tool; otherwise back-enter from the paper sheet.

5.  Target: replacement within 30 minutes with no code change (NFR REC-005, HW-020).

*\[Source: Track 22, page 14-16, Section Workstation replacement\]* *\[Source: Track 20, page 15-17, Section Computer replacement \<= 30 min\]*

# 15. Failure scenarios

| **Scenario**                       | **Detection**                                 | **Center action**                              | **Recovery**                                                          | **Data at risk**                                 |
|------------------------------------|-----------------------------------------------|------------------------------------------------|-----------------------------------------------------------------------|--------------------------------------------------|
| Hosting outage                     | External uptime check (2 failed checks)       | Keep scanning; station queues                  | Provider recovery or restore to another region from off-site dump     | None at center; regional loss up to last dump    |
| Database failure                   | Database connectivity alert (page)            | Keep scanning                                  | Managed failover or PITR restore                                      | Minutes (RPO 15 min)                             |
| Application crash                  | Error rate and health check                   | Keep scanning                                  | Restart or redeploy previous image                                    | None                                             |
| Center computer restart            | Heartbeat gap                                 | Wait for kiosk auto-start; scan test card      | Queue survives on disk                                                | None if durable write completed                  |
| Center computer replacement        | Heartbeat stops                               | Use spare or alternative device; paper if none | Install browser, enrol with one-time code, download roster            | Unsent scans on the old disk (recover by import) |
| Power failure                      | Heartbeat gap at several stations             | UPS; then paper sheet                          | Station resumes; queue syncs                                          | None after durable write                         |
| Internet outage                    | Station offline; 'scans waiting' count        | Keep scanning                                  | Sync oldest first on reconnect                                        | None unless the PC also fails                    |
| Scanner failure                    | No scans received in session; test card fails | Re-plug, spare scanner, staff manual check-in  | Replace from spare pool                                               | None                                             |
| Corrupted local data               | Start-up integrity check refuses 'ready'      | Alternative device or paper                    | Re-enrol station; recover queue file if readable                      | Unsent scans                                     |
| Corrupted central database         | Integrity checks; application errors          | Keep scanning (queue)                          | PITR to before corruption into an isolated network; verify hash chain | Up to RPO                                        |
| Ransomware, central                | Alerts; unusual access                        | Keep scanning (queue)                          | Rebuild from images; restore from isolated copy; rotate credentials   | Up to last clean backup                          |
| Ransomware, center PC              | Station errors; endpoint alert                | Paper sheet                                    | Wipe and reinstall; re-enrol                                          | Unsent scans on that PC                          |
| Accidental deletion or bulk change | Staff report; audit                           | None                                           | Reverse with corrections; PITR only as last resort                    | None (append-only)                               |
| Failed server update               | Smoke test and error rate                     | Keep scanning                                  | Rollback to previous image                                            | None                                             |
| Failed station update              | Repeated station crash                        | Paper if station unusable                      | Automatic rollback via channel                                        | None after durable write                         |

*The fifteen scenarios Track 22 asks the runbook to cover \[Source: Track 22, page 18-20, Section 13 DR scenarios\]*

Fallback order at the center: spare scanner, staff-assisted entry, alternative workstation, paper sheet; paper is back-entered as corrections with source 'paper fallback' (within one working day, proposal; Track 10 suggested two operating days; BKL sets) *\[Source: Track 10, page 41, Section Recovery and fallback\]* *\[Source: Track 22, page 20-22, Section Fallback\]*.

# 16. Disaster recovery responsibilities

| **Activity**                  | **Nimikh**          | **BKL head office**  | **Center** |
|-------------------------------|---------------------|----------------------|------------|
| Backups run and monitored     | A, R                | I (quarterly report) | \-         |
| Restoration decisions         | R                   | A                    | I          |
| Restore execution             | R (two named roles) | I                    | \-         |
| Center PC, power, internet    | C                   | A                    | R          |
| Paper fallback and back-entry | C (tooling)         | A                    | R          |
| Key custody                   | R (two holders)     | R (sealed copy)      | \-         |

*\[Source: Track 22, page 26-28, Section 18 RACI\] \[Source: Track 19, page 47-48, Section RACI\]*

# 17. Restoration test procedures

| **Test**                   | **Frequency**                               | **Pass criteria**                                                 | **Reported to**      |
|----------------------------|---------------------------------------------|-------------------------------------------------------------------|----------------------|
| Job heartbeat and checksum | Every run                                   | Heartbeat received; checksum matches                              | Monitoring           |
| Automated restore check    | Weekly                                      | Row counts, latest event within RPO, foreign keys, sample lookups | Nimikh               |
| Restore test               | Monthly                                     | Full restore to scratch instance, timed                           | Nimikh               |
| Point-in-time drill        | Quarterly                                   | Restore to a chosen time within RTO; hash chain verifies          | BKL (written result) |
| Isolated copy check        | Quarterly                                   | Copy readable and decryptable                                     | BKL                  |
| Full DR rebuild            | Yearly and after major architecture changes | Service rebuilt in a new environment within RTO                   | BKL observer         |
| Station recovery drill     | Twice a year at a pilot center              | Replacement within 30 minutes; queue recovered                    | BKL                  |

*Combined schedule (CNF-14) \[Source: Track 22, page 17-18, Section 12 Restore verification\] \[Source: Track 19, page 44-46, Section Restore drills\] \[Source: Track 20, page 30-32, Section BAK-005, BAK-006\]*

A failed drill is a P1 incident (NFR BAK-006). Restore drills also run before the pilot and before production (TEST-012). Detailed drill steps and record templates: DOC-045. The quarterly drill costs about half a day of engineering *\[Source: Track 20, page 30-32, Section Quarterly drill\]*.

| **ID**   | **Risk**                                             | **Probability** | **Impact** | **Priority** | **Mitigation**                                                               | **Owner** |
|----------|------------------------------------------------------|-----------------|------------|--------------|------------------------------------------------------------------------------|-----------|
| RISK-008 | Unsynced scans lost when a station PC fails.         | Medium          | Medium     | Medium       | Short outages; unsent alerts; paper back-entry.                              | Nimikh    |
| RISK-009 | Browser clears or evicts the local queue.            | Low             | High       | Medium       | Persistent storage requested and shown; kiosk account; warn before clearing. | Nimikh    |
| RISK-018 | Backups silently stop or are deleted by an attacker. | Medium          | High       | High         | Heartbeat alerts; production cannot delete backups; isolated copy; drills.   | Nimikh    |
| RISK-019 | Single Nimikh key person.                            | High            | High       | Critical     | Two people per runbook task; documentation; two secret holders.              | Nimikh    |
| RISK-033 | Paper fallback sheets never reconciled.              | Medium          | Medium     | Medium       | Back-entry deadline; incident closure rule.                                  | BKL       |

# 18. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                 | **Priority** | **Owner** | **Due**                          |
|--------|--------------------------------------------------------------------------------------------------------------|--------------|-----------|----------------------------------|
| OQ-004 | How long must a center keep checking children in without internet (maximum offline duration)?                | Critical     | BKL       | Phase 0 (before design sign-off) |
| OQ-016 | How long must attendance records, audit logs, rejected scans and backups be kept, and when are they deleted? | High         | BKL       | Before production                |
| OQ-033 | Does BKL approve the proposed RPO 15 min / RTO 4 h, backup retention and drill schedule?                     | Medium       | BKL       | Before production                |
| OQ-034 | Who at BKL holds the sealed copy of the backup encryption key?                                               | Medium       | BKL       | Before production                |

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                        | **Sections cited**                                                                                                                                                                                            |
|------------|----------------------------------------------------------------------------------------------------|--------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                     | 2 Phase one scope                                                                                                                                                                                             |
| Track 6    | Bangladesh Infrastructure, Hosting, Database and Compliance Research (Gemini, 31 Mar 2026, 24 pp)  | 23-24                                                  | Decisions                                                                                                                                                                                                     |
| Track 10   | Exception, Edge-Case and Failure-Mode Research (Claude, 1 Dec 2026, 60 pp)                         | 41, 58                                                 | Recovery; Recovery and fallback                                                                                                                                                                               |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 22-23                                                  | Station loss                                                                                                                                                                                                  |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 39-41                                                  | PITR; Backup; Scenarios                                                                                                                                                                                       |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 31-32, 39-42, 44-46, 47-48                             | Backup; Control 26; Short documented retention; RACI; Restore drills                                                                                                                                          |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 15-17, 30-32, 35-45                               | Executive summary; Durability; Tiers; NIST SP 800-34; CISA 3-2-1; BAK-001; REC-001, REC-002; REC-003; Computer replacement \<= 30 min; BAK-005, BAK-006; Quarterly drill                                      |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 10-12, 14-16, 17-18, 18-20, 20-22, 26-28, 32-34, 38-40 | What to back up; Offline events; Schedule (proposal); Keys; Retention; Signals; PostgreSQL restore notes; Decision G; Facts; Sync after recovery; Workstation replacement; 13 DR scenarios; Fallback; 18 RACI |
| Track 24   | Commercial Feasibility, Cost and Proposal Strategy (Claude, 1 Dec 2026 (prices checked), 48 pp)    | 14-16                                                  | 9 Backup; RPO/RTO table                                                                                                                                                                                       |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4                                                      | 6 Rules for the documents; 5 Open items                                                                                                                                                                       |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                         | **Source**                         |
|-------------------------------------|------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                    | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                     | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                 | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                  | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                      | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.              | Brief Part 7; Track 9 p.3-6        |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                               | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                  | Brief Part 7; Track 7 CF-01        |
| Attendance event                    | Validated arrival or departure derived from a scan or a staff entry.                                                   | Track 17 p.6-10                    |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                     | Track 9 p.24-26                    |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                            | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).     | Track 22 p.34 (NIST)               |
| HQ                                  | BKL head office.                                                                                                       | Track 19 p.19                      |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.          | Track 23 p.10-11; Track 21 p.44-45 |
| Paper fallback sheet                | Pre-printed sheet used when the station cannot record; back-entered later as corrections with source 'paper fallback'. | Track 23 p.28; Track 22 p.20-22    |
