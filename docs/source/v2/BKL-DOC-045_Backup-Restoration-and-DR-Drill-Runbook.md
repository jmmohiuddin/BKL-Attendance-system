<!-- SOURCE: BKL-DOC-045_Backup-Restoration-and-DR-Drill-Runbook.docx | Drive ID: 1jCioqrYt_EUigDpd3rth-FWOoeJFlSWs | Link: https://drive.google.com/file/d/1jCioqrYt_EUigDpd3rth-FWOoeJFlSWs/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Backup Restoration and Disaster-Recovery Drill Runbook**

BKL-DOC-045

*Step-by-step restore and DR drill procedures with evidence and sign-off.*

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

| Document ID                        | BKL-DOC-045                                                                                                                                          |
|------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Backup Restoration and Disaster-Recovery Drill Runbook                                                                                               |
| Version                            | 1.0                                                                                                                                                  |
| Status                             | Issued for BKL review                                                                                                                                |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                          |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                             |
| Project                            | BKL Student Attendance System                                                                                                                        |
| Date                               | 1 December 2026                                                                                                                                      |
| Document owner (role)              | Nimikh Site Reliability Engineer                                                                                                                     |
| Intended audience                  | Nimikh operations, BKL observer                                                                                                                      |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                        |
| Approval status                    | Not yet approved by BKL                                                                                                                              |
| Research tracks (required mapping) | Track 6, Track 10, Track 16, Track 17, Track 19, Track 20, Track 21, Track 22, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-023, BKL-DOC-022, BKL-DOC-024, BKL-DOC-044, BKL-DOC-054, BKL-DOC-049                                                                         |
| File names                         | BKL-DOC-045_Backup-Restoration-and-DR-Drill-Runbook.docx and BKL-DOC-045_Backup-Restoration-and-DR-Drill-Runbook.pdf                                 |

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

**2. Principle**

**3. Targets being verified**

**4. Drill schedule**

**5. RB-A Weekly automated restore test**

**6. RB-B Point-in-time recovery drill**

**7. RB-C Full disaster-recovery drill**

**8. RB-D Workstation replacement drill**

**9. RB-E Station local data recovery**

**10. RB-F Isolated copy check**

**11. Measuring RPO and RTO**

**12. Post-restore verification checklist**

**13. Drill record**

**14. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Step-by-step restore and DR drill procedures with evidence and sign-off. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** Step-by-step procedures for verifying backups and running restore and disaster-recovery drills: the drill schedule, the weekly automated restore test, the point-in-time recovery drill, the full disaster-recovery drill, workstation replacement and station data recovery, how RPO and RTO are measured, post-restore verification, evidence, failure handling and sign-off. Backup design (what is backed up, where, how long) is in DOC-023; this runbook proves it works. All targets are proposals awaiting BKL approval (OQ-033).

**Audience.** Nimikh operations, BKL observer. **Owner role.** Nimikh Site Reliability Engineer.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Principle

A backup is unproven until it has been restored *\[Source: Track 22, page 1, Section Executive summary\]*. Track 20 makes the drill result binding: 100% of drills must succeed, and a failed drill is a P1 incident (NFR-043); restores are done only by two named Nimikh roles and every restore is logged (NFR-044) *\[Source: Track 20, page 30-32, Section BAK-005,BAK-006\]*. Track 10 lists a tested backup and restore with a runbook among the ten MVP musts *\[Source: Track 10, page 2, Section MVP musts\]*.

# 3. Targets being verified

| **Scope**                                  | **RPO**                                  | **RTO**                                | **Basis**                                                                                                      |
|--------------------------------------------|------------------------------------------|----------------------------------------|----------------------------------------------------------------------------------------------------------------|
| Central database, normal failures          | \<= 15 min                               | \<= 4 h                                | DEC-012 *\[Source: Track 20, page 30-32, Section Tiers\]* *\[Source: Track 6, page 23-24, Section Decisions\]* |
| Central service, regional outage           | As above if the off-site copy is current | 24 h to 1-2 days                       | DEC-012 *\[Source: Track 22, page 38-40, Section Decision G\]*                                                 |
| Center recording                           | 0 (offline station or paper)             | \< 5 min to switch to offline or paper | *\[Source: Track 22, page 38-40, Section Decision G\]*                                                         |
| Unsynced events after a station PC failure | Since last sync                          | Next working day                       | *\[Source: Track 22, page 38-40, Section Decision G\]*                                                         |

# 4. Drill schedule

| **Drill**                                  | **Frequency**                               | **Performed by**                | **Observer**    | **Source**                                                                                                                   |
|--------------------------------------------|---------------------------------------------|---------------------------------|-----------------|------------------------------------------------------------------------------------------------------------------------------|
| Backup job heartbeat and checksum          | Every run                                   | Automated                       | \-              | *\[Source: Track 22, page 17-18, Section Restore verification\]*                                                             |
| Automated restore test (RB-A)              | Weekly                                      | Automated; reviewed by engineer | \-              | *\[Source: Track 22, page 17-18, Section Restore verification\]*                                                             |
| Monthly restore test                       | Monthly (about 2 h)                         | Nimikh named engineer           | \-              | *\[Source: Track 19, page 39-42, Section MVP controls\]*                                                                     |
| Point-in-time recovery drill (RB-B)        | Quarterly; result to BKL                    | Two named Nimikh roles          | BKL IT optional | *\[Source: Track 22, page 17-18, Section Restore verification\]* *\[Source: Track 20, page 30-32, Section Quarterly drill\]* |
| Isolated copy check (RB-F)                 | Quarterly                                   | Nimikh                          | \-              | *\[Source: Track 22, page 17-18, Section Restore verification\]*                                                             |
| Full DR drill (RB-C)                       | Yearly and after major architecture changes | Two named Nimikh roles          | BKL observer    | *\[Source: Track 22, page 17-18, Section Restore verification\]*                                                             |
| Station recovery drill (RB-D)              | Twice a year at a pilot center              | Nimikh + center staff           | BKL operations  | *\[Source: Track 22, page 17-18, Section Restore verification\]*                                                             |
| Restore before pilot and before production | Once each (BK-03)                           | Nimikh                          | BKL IT          | *\[Source: Track 21, page 28-30, Section BK-01 to BK-11\]*                                                                   |

Track 19's monthly test with a quarterly full drill and Track 22's weekly/quarterly/yearly schedule are compatible and are combined here; Track 16 asks for at least quarterly restore tests *\[Source: Track 16, page 21-22, Section Hosting\]*.

# 5. RB-A Weekly automated restore test

1.  Pick the latest base backup and WAL archive from the off-site store (not the production host).

2.  Restore into an isolated, short-lived database instance.

3.  Run checks: row counts per main table against the production snapshot report; latest attendance event within the RPO of the backup time; foreign keys valid; sample lookups (five students, five sessions).

4.  Record result, duration and backup used; destroy the instance.

5.  Alert the on-call engineer if any check fails; open a P1 incident (NFR-043).

# 6. RB-B Point-in-time recovery drill

1.  Agree the drill window and a target recovery time (for example 10 minutes before a known test correction) with the observer.

2.  Restore the base backup into an isolated network, not into production.

3.  Replay WAL to the target time.

4.  PostgreSQL notes: create roles first, restore into a database created from template0, restore in a single transaction where using dumps, run ANALYZE afterwards *\[Source: Track 22, page 17-18, Section PostgreSQL restore notes\]*.

5.  Verify the audit hash chain over the restored data and compare the daily off-system digest *\[Source: Track 19, page 31-32, Section Backup\]*.

6.  Run the post-restore verification checklist (below).

7.  Measure achieved RPO and RTO; record differences.

8.  Rotate any credentials used; destroy the drill environment.

9.  Send the result to BKL in the quarterly report.

Watch for the classic failure: a failing archive command can fill the WAL directory and stop the server, so archive lag is monitored (alert if over 5 minutes in operating hours) *\[Source: Track 17, page 39-41, Section PITR\]* *\[Source: Track 22, page 14-16, Section Schedule (proposal)\]*.

# 7. RB-C Full disaster-recovery drill

1.  Declare a simulated regional loss of the primary provider (no real outage).

2.  Provision the application and database in the recovery location from infrastructure code and release artifacts.

3.  Restore from the off-site copy held with a second provider or account.

4.  Restore secrets from the encrypted export (two holders) and the sealed BKL copy if needed.

5.  Switch DNS for a test hostname; run the deployment smoke test (DOC-036).

6.  Connect a bench station; let it resend unacknowledged events (kept 7 days); confirm the server ignores duplicate event IDs.

7.  Reconcile: counts, latest event, audit chain, sessions rebuilt from events match the restored sessions.

8.  Measure RTO against the regional target; write the drill report.

Track 22's fifteen DR scenarios (hosting outage, database failure, ransomware, failed updates and others) each map to a runbook chapter in DOC-023 and DOC-024 *\[Source: Track 22, page 18-20, Section 13 DR scenarios\]*.

# 8. RB-D Workstation replacement drill

1.  Note the old station's unsent count (if it still runs).

2.  Install the browser and station shortcut on the spare PC; apply the station image settings (selective suspend off, kiosk account).

3.  Enrol the station with a one-time code from the device list.

4.  Download the roster; scan the test card.

5.  If the old disk is readable and events were unsent, import them through the agent import tool (if deployed) or record them as back-entry.

6.  Revoke the old station credential.

7.  Record time from start to first verified scan.

Target: 30 minutes or less with a spare and the setup sheet, no code change (NFR-037, NFR-090) *\[Source: Track 20, page 35-45, Section CMP-004\]* *\[Source: Track 22, page 14-16, Section Workstation replacement\]*.

# 9. RB-E Station local data recovery

If the station's local store is corrupted: stop scanning (paper fallback), export what can be read, clear and re-enrol the station, and back-enter anything not on the server with source 'paper fallback' or 'recovered'. Conflicts are flagged for staff review, never silently fixed *\[Source: Track 22, page 18-20, Section Sync after recovery\]*.

# 10. RB-F Isolated copy check

Quarterly: confirm the monthly isolated copy (object-lock or offline encrypted drive) exists, is within its retention, cannot be deleted by production credentials, and restores (sample table) *\[Source: Track 22, page 14-16, Section 11 Backup\]*.

# 11. Measuring RPO and RTO

| **Measure**      | **How**                                                                                                                              | **Recorded as**   |
|------------------|--------------------------------------------------------------------------------------------------------------------------------------|-------------------|
| Achieved RPO     | Target recovery point minus the time of the latest event present after restore (or incident time minus last recoverable transaction) | Minutes           |
| Achieved RTO     | From incident declaration to service verified by the smoke test                                                                      | Hours and minutes |
| Data differences | Counts and sample checks against the pre-incident report                                                                             | List              |

*NIST definitions as used by Track 22 \[Source: Track 22, page 32-34, Section Facts\]*

# 12. Post-restore verification checklist

| **ID** | **Check**      | **Steps**                                               | **Expected result**                     | **Result**            | **Evidence / initials** | **Ref**    |
|--------|----------------|---------------------------------------------------------|-----------------------------------------|-----------------------|-------------------------|------------|
| PR-01  | Row counts     | Compare main tables with the last report                | Within expected change since the report | \[ \] Pass \[ \] Fail |                         | TC-BK-002  |
| PR-02  | Latest event   | Query newest attendance event                           | Within RPO of the target point          | \[ \] Pass \[ \] Fail |                         | TC-BK-004  |
| PR-03  | Integrity      | Run FK and constraint checks                            | No violations                           | \[ \] Pass \[ \] Fail |                         | DATA-011   |
| PR-04  | Audit chain    | Verify the hash chain and compare the off-system digest | Chain verifies                          | \[ \] Pass \[ \] Fail |                         | SEC-029    |
| PR-05  | Sessions       | Rebuild sessions from events and compare                | Identical                               | \[ \] Pass \[ \] Fail |                         | DATA-007   |
| PR-06  | History        | Open 12 months of history for sample students           | Complete                                | \[ \] Pass \[ \] Fail |                         | TC-BK-007  |
| PR-07  | Station resend | Connect a station with unacknowledged events            | Resent once; duplicates ignored         | \[ \] Pass \[ \] Fail |                         | TC-RES-014 |
| PR-08  | Smoke          | Run DOC-036 smoke                                       | Pass                                    | \[ \] Pass \[ \] Fail |                         | DOC-036    |

*\[Source: Track 21, page 28-30, Section Backup tests\]*

# 13. Drill record

| **Drill ID and type**             |                                                 |
|-----------------------------------|-------------------------------------------------|
| **Date and window**               |                                                 |
| **Operators (two named roles)**   |                                                 |
| **Observer**                      |                                                 |
| **Backup or recovery point used** |                                                 |
| **Achieved RPO / RTO**            |                                                 |
| **Differences found**             |                                                 |
| **Checklist result**              |                                                 |
| **Issues and actions**            |                                                 |
| **Result**                        | \[ \] Success \[ \] Failure (raise P1 incident) |

Track 21 requires each drill to record date, operator, backup used, time taken and differences *\[Source: Track 21, page 28-30, Section BK-01 to BK-11\]*.

| **Role**                         | **Name** | **Organisation** | **Decision (approve / approve with conditions / reject)** | **Conditions or waivers** | **Signature** | **Date** |
|----------------------------------|----------|------------------|-----------------------------------------------------------|---------------------------|---------------|----------|
| Nimikh engineering lead          |          |                  |                                                           |                           |               |          |
| Nimikh second named operator     |          |                  |                                                           |                           |               |          |
| BKL IT representative (observer) |          |                  |                                                           |                           |               |          |

*Drill sign-off*

# 14. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                 | **Priority** | **Owner** | **Due**           |
|--------|--------------------------------------------------------------------------------------------------------------|--------------|-----------|-------------------|
| OQ-016 | How long must attendance records, audit logs, rejected scans and backups be kept, and when are they deleted? | High         | BKL       | Before production |
| OQ-031 | Does BKL or the BRAC/Kumon group have a hosting policy; must data stay in Bangladesh?                        | Critical     | BKL       | End of design     |
| OQ-033 | Does BKL approve the proposed RPO 15 min / RTO 4 h, backup retention and drill schedule?                     | Medium       | BKL       | Before production |
| OQ-034 | Who at BKL holds the sealed copy of the backup encryption key?                                               | Medium       | BKL       | Before production |

**Related documents:** BKL-DOC-023 Backup and Disaster Recovery Plan; BKL-DOC-024 DevOps, Monitoring, Maintenance and Operations Runbook; BKL-DOC-044 Offline, Network, Power-Loss and Restart Resilience Test Plan; BKL-DOC-054 Incident Response and Security Incident Playbook.

# References

| **Source** | **Title**                                                                                          | **Pages cited**                      | **Sections cited**                                                                                                                                                                  |
|------------|----------------------------------------------------------------------------------------------------|--------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                   | 2 Phase one scope                                                                                                                                                                   |
| Track 6    | Bangladesh Infrastructure, Hosting, Database and Compliance Research (Gemini, 31 Mar 2026, 24 pp)  | 23-24                                | Decisions                                                                                                                                                                           |
| Track 10   | Exception, Edge-Case and Failure-Mode Research (Claude, 1 Dec 2026, 60 pp)                         | 2                                    | MVP musts                                                                                                                                                                           |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 21-22                                | Hosting                                                                                                                                                                             |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 39-41                                | PITR                                                                                                                                                                                |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 31-32, 39-42                         | MVP controls; Backup                                                                                                                                                                |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 30-32, 35-45                    | Executive summary; BAK-005,BAK-006; Tiers; Quarterly drill; CMP-004                                                                                                                 |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 28-30                                | BK-01 to BK-11; Backup tests                                                                                                                                                        |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 1, 14-16, 17-18, 18-20, 32-34, 38-40 | Executive summary; Decision G; Restore verification; PostgreSQL restore notes; Schedule (proposal); 13 DR scenarios; Workstation replacement; Sync after recovery; 11 Backup; Facts |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4                                    | 6 Rules for the documents; 5 Open items                                                                                                                                             |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                     | **Source**                         |
|-------------------------------------|--------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                 | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                             | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                              | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                  | Brief Part 7; Track 25 s.6         |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.              | Brief Part 7; Track 7 CF-01        |
| Attendance event                    | Validated arrival or departure derived from a scan or a staff entry.                                               | Track 17 p.6-10                    |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                 | Track 9 p.24-26                    |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                        | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns). | Track 22 p.34 (NIST)               |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.      | Track 23 p.10-11; Track 21 p.44-45 |
