<!-- SOURCE: BKL-DOC-054_Incident-Response-and-Security-Incident-Playbook.docx | Drive ID: 1k6JpKIqcsSSbH43fN93MAwzfVo315obS | Link: https://drive.google.com/file/d/1k6JpKIqcsSSbH43fN93MAwzfVo315obS/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Incident Response and Security Incident Playbook**

BKL-DOC-054

*Playbooks for operational and security incidents, notification steps and communication templates.*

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

| Document ID                        | BKL-DOC-054                                                                                                                                |
|------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Incident Response and Security Incident Playbook                                                                                           |
| Version                            | 1.0                                                                                                                                        |
| Status                             | Issued for BKL review                                                                                                                      |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                   |
| Project                            | BKL Student Attendance System                                                                                                              |
| Date                               | 1 December 2026                                                                                                                            |
| Document owner (role)              | Nimikh Security and Operations Lead                                                                                                        |
| Intended audience                  | Nimikh operations, BKL incident contacts                                                                                                   |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                              |
| Approval status                    | Not yet approved by BKL                                                                                                                    |
| Research tracks (required mapping) | Track 6, Track 10, Track 16, Track 17, Track 19, Track 20, Track 22, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-017, BKL-DOC-022, BKL-DOC-023, BKL-DOC-024, BKL-DOC-045, BKL-DOC-050, BKL-DOC-025, BKL-DOC-047                                     |
| File names                         | BKL-DOC-054_Incident-Response-and-Security-Incident-Playbook.docx and BKL-DOC-054_Incident-Response-and-Security-Incident-Playbook.pdf     |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**                  | **Status**                          |
|-----------------------|-------------------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Security and Operations Lead | Prepared - internal review complete |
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

**2. Legal frame for notifications (to verify)**

**3. Severity**

**4. Roles**

**5. Detection sources**

**6. Response steps**

**7. Evidence preservation**

**8. Playbooks**

**9. Notification decisions**

**10. Communication templates**

**11. Contacts**

**12. Exercises**

**13. Post-incident review**

**14. Measures**

**15. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Playbooks for operational and security incidents, notification steps and communication templates. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** How Nimikh and BKL respond to unplanned incidents, with emphasis on security and personal-data incidents: severity, roles, detection, the response steps, evidence preservation, fourteen playbooks, notification decisions, communication templates, contacts, exercises and post-incident review. Routine operations, monitoring and maintenance are in DOC-024; planned backup and disaster-recovery drills are in DOC-045; this playbook starts when something has gone wrong.

**Audience.** Nimikh operations, BKL incident contacts. **Owner role.** Nimikh Security and Operations Lead.

| **Category**                 | **How it is used in this document**                                                                                                                                              |
|------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed                | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended         | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption                   | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional                  | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |
| Legal obligation (to verify) | A notification duty reported in the research; Requires Bangladesh legal counsel review.                                                                                          |

# 2. Legal frame for notifications (to verify)

| **Duty**                                                                           | **Reported content**                                                                                              | **Who (provisional)**                    | **Source**                                                                                          |
|------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------|------------------------------------------|-----------------------------------------------------------------------------------------------------|
| Cyber Security Act 2026, s.9(4) (Track 19's rendering of the 'Cyber Suraksha Act') | Notify the national CERT immediately of a cyber incident                                                          | Filer set in the contract (open, OQ-049) | *\[Source: Track 19, page 42-44, Section CERT\]* *\[Source: Track 25, page 4, Section Names\]*      |
| PDPA 2026, s.20                                                                    | Notify the National Data Management Authority of a personal-data breach; timing set by regulations not yet issued | BKL as fiduciary, with counsel           | *\[Source: Track 19, page 32-37, Section s.20\]* *\[Source: Track 17, page 34-36, Section Breach\]* |
| Good practice                                                                      | Internal 72-hour target for breach assessment                                                                     | Nimikh and BKL                           | *\[Source: Track 17, page 34-36, Section 72 h best practice\]*                                      |
| Contract term (recommended)                                                        | Nimikh informs BKL within 24 hours of confirming a personal-data incident                                         | Nimikh                                   | *\[Source: Track 19, page 42-44, Section Notify\]*                                                  |

| **Requires Bangladesh legal counsel review:** Section numbers are unverified and the Authority's timing rules are not issued. BKL, as data fiduciary, decides Authority and guardian notices with counsel *\[Source: Track 25, page 1-2, Section 2 Legal timeline\]*. |
|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

# 3. Severity

| **Incident priority** | **Definition**                                                             | **Examples**                                                              | **First action**                                                   |
|-----------------------|----------------------------------------------------------------------------|---------------------------------------------------------------------------|--------------------------------------------------------------------|
| P1                    | System-wide outage; data lost, corrupted or exposed; any security incident | Central outage in operating hours; database exposure; leaked export       | Phone the BKL incident contact; Nimikh incident lead takes command |
| P2                    | One center cannot record, or one center's data is wrong                    | Station down with no fallback working; wrong student linked at one center | Support engineer engaged; center on fallback ladder                |
| P3                    | Degraded with a workaround                                                 | Slow staff screens; one report failing                                    | Ticket, same business day                                          |
| P4                    | Query or enhancement                                                       | How-to question                                                           | Normal support queue                                               |

*\[Source: Track 22, page 25-26, Section Incidents P1-P4\]*

A P2 with a shared cause across several centers becomes a P1. Response and update times are to be agreed and priced in the support tier (DOC-025); none are promised here *\[Source: Track 22, page 25-26, Section Incidents\]*. Incident priority P1-P4 is a different scale from defect priority P1-P4 in DOC-047.

# 4. Roles

| **Role**                        | **Responsibility**                                                              | **Held by**                               |
|---------------------------------|---------------------------------------------------------------------------------|-------------------------------------------|
| Incident lead                   | Commands the response, keeps the timeline, decides containment steps            | Nimikh on-call engineer or technical lead |
| BKL incident contact and deputy | Receives notices, decides on BKL actions, involves counsel                      | Named by BKL (OQ-049)                     |
| Center lead                     | Reports within 1 hour of noticing; runs the fallback ladder; keeps paper sheets | Instructor or center manager              |
| BKL spokesperson                | The only voice to guardians and media                                           | Named by BKL                              |
| Counsel                         | Advises on Authority, CERT and guardian notices                                 | BKL counsel                               |
| Scribe                          | Records actions and times for the review                                        | Any Nimikh team member                    |

*\[Source: Track 19, page 42-44, Section Incident response\] \[Source: Track 19, page 47-48, Section RACI\]*

Nimikh never contacts guardians directly *\[Source: Track 19, page 42-44, Section Communication\]*. Every runbook task must be doable by at least two people, because a single Nimikh key person is a High risk *\[Source: Track 22, page 23-25, Section Key person\]*.

# 5. Detection sources

- Symptom alerts that page: API down 2+ minutes in operating hours, database connectivity, missed backup; error alert within 15 minutes (OBS-002); backup alerts within 1 hour (OBS-008) *\[Source: Track 22, page 10-12, Section Signals\]* *\[Source: Track 20, page 35-45, Section OBS-002, OBS-008\]*.

- Security signals: failed-login bursts, unusual login location, correction attempts without permission (weekly report to BKL), role changes (notice to BKL admin), large exports *\[Source: Track 22, page 10-12, Section Signals\]*.

- Integrity signals: daily audit hash-chain verification and gap alerts; daily integrity report; periodic rebuild-and-compare of sessions from events *\[Source: Track 19, page 13-16, Section T-06\]* *\[Source: Track 10, page 58-59, Section Integrity\]* *\[Source: Track 17, page 45-47, Section R-17\]*.

- Station signals: heartbeat every 60 s, silent-station alert, oldest unsent scan older than 30 minutes (OBS-007) *\[Source: Track 20, page 35-45, Section OBS-005 to OBS-007\]*.

- People: staff call the single support number (phone or WhatsApp); a P1 is always phoned *\[Source: Track 22, page 23-25, Section Channels\]*.

# 6. Response steps

<img src="media/image1.png" style="width:9.44882in;height:3.50913in" />

*Figure 1. Incident response flow.*

| **Step**            | **What to do**                                                                                          | **Time target (proposal)**                         |
|---------------------|---------------------------------------------------------------------------------------------------------|----------------------------------------------------|
| 1 Detect and report | Center lead to BKL incident contact; alerts to Nimikh on-call                                           | Within 1 h of noticing                             |
| 2 Triage            | Assign P1-P4; decide whether personal data is involved; open the incident record                        | At once                                            |
| 3 Contain           | Apply the playbook's containment; stop further harm before investigating                                | As soon as possible                                |
| 4 Preserve evidence | Keep logs, the audit hash-chain digest, snapshots and paper sheets; do not wipe machines before imaging | Before recovery                                    |
| 5 Investigate       | Timeline, scope, records and centers affected, root cause                                               | During and after recovery                          |
| 6 Recover           | Restore service and data (DOC-045); reconcile with paper                                                | Within RTO 4 h for central (proposal)              |
| 7 Notify            | Nimikh informs BKL; BKL decides Authority, guardian and CERT notices with counsel                       | Within 24 h of confirming a personal-data incident |
| 8 Review            | Blameless post-incident review with actions                                                             | Within 10 working days                             |

*\[Source: Track 19, page 42-44, Section Steps\] \[Source: Track 22, page 38-40, Section Decision G\]*

# 7. Evidence preservation

- The ledger and audit tables are insert-only; the application account cannot update or delete them, so evidence survives an application compromise *\[Source: Track 17, page 25, Section Ledger protection\]*.

- The daily audit digest is copied off the system; compare it with the database during investigation *\[Source: Track 19, page 53-55, Section Decision F\]*.

- Logs are stored off the application server with correlation IDs *\[Source: Track 22, page 14, Section Logging\]*.

- Restore first into an isolated network, verify the hash chain and rotate credentials before reconnecting *\[Source: Track 19, page 31-32, Section Backup\]*.

- Keep a custody note: who collected what, when, from where, and where it is stored.

# 8. Playbooks

| **ID** | **Incident**                                                             | **Detection**                                                                                                                        | **Contain**                                                                                                                                | **Recover**                                                                                                                                                         | **Source**                                                                                                                                                                    |
|--------|--------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| PB-01  | Staff account misuse or takeover                                         | Failed-login burst, unusual login location, staff report, unexpected corrections *\[Source: Track 22, page 10-12, Section Signals\]* | Disable the account the same day; end sessions (within 1 minute); reset password and MFA; review the audit log for that user's actions     | Re-enable after identity check; void any false corrections with reason                                                                                              | *\[Source: Track 19, page 13-16, Section T-04, T-21\]* *\[Source: Track 19, page 53-55, Section Decision O\]*                                                                 |
| PB-02  | Lost or stolen center workstation                                        | Center report; station heartbeat lost                                                                                                | Revoke the station's device credential; change staff passwords used on that PC                                                             | Install a replacement, enrol with a one-time code, download the roster; scans not yet sent are lost (bounded by the outage) and are reconciled from the paper sheet | *\[Source: Track 19, page 13-16, Section T-22\]* *\[Source: Track 16, page 22-23, Section Station loss\]* *\[Source: Track 22, page 14-16, Section Workstation replacement\]* |
| PB-03  | Data leak or export misuse                                               | Large-export notice, report from staff or guardian                                                                                   | Identify the export in the export log (who, when, filters, rows); ask the recipient through BKL to delete; suspend export rights if needed | Review export permissions; retrain                                                                                                                                  | *\[Source: Track 19, page 13-16, Section T-03\]* *\[Source: Track 22, page 10-12, Section Large exports\]*                                                                    |
| PB-04  | Unauthorized or suspicious correction                                    | Correction attempts without permission (weekly report), audit review, staff report                                                   | Freeze the affected records for review; preserve audit entries                                                                             | Authorized lead voids or supersedes with reason; originals stay visible                                                                                             | *\[Source: Track 19, page 11-13, Section Attack tree B\]* *\[Source: Track 22, page 10-12, Section Correction attempts\]*                                                     |
| PB-05  | Central database compromise or exposure                                  | Security event alerts, unusual queries, provider notice                                                                              | Isolate (network rules); rotate database, application and console credentials; snapshot for evidence                                       | Restore into an isolated network first, verify the audit hash chain, then return to service (DOC-045)                                                               | *\[Source: Track 19, page 31-32, Section Backup\]* *\[Source: Track 19, page 13-16, Section T-13, T-17\]*                                                                     |
| PB-06  | Ransomware on the central system                                         | Service down, encrypted files, ransom note                                                                                           | Isolate; do not pay without BKL and counsel; preserve evidence                                                                             | Rebuild from code and artifacts; restore from the immutable or isolated backup copy; production cannot delete backups                                               | *\[Source: Track 22, page 18-20, Section DR scenarios\]* *\[Source: Track 22, page 14-16, Section Backup\]*                                                                   |
| PB-07  | Malware or ransomware on a center PC                                     | Endpoint alert, station failure, staff report                                                                                        | Disconnect the PC; switch the center to the fallback ladder                                                                                | Wipe and reinstall; re-enrol the station; recover queued events only through the agent import tool if available; paper back-entry                                   | *\[Source: Track 22, page 18-20, Section DR scenarios\]* *\[Source: Track 10, page 58, Section Fallback order\]*                                                              |
| PB-08  | Backups stopped or backup store compromised                              | Backup age heartbeat (page), failed checksum                                                                                         | Protect the remaining copies; rotate backup credentials                                                                                    | Run a fresh full backup; verify by restore test; review why the alert did not fire earlier if it did not                                                            | *\[Source: Track 22, page 31-32, Section R4, R5\]* *\[Source: Track 20, page 35-45, Section OBS-008\]*                                                                        |
| PB-09  | Device credential or (phase two) API credential compromise               | Scans from an unknown device, rate-limit hits, unexpected API calls                                                                  | Revoke the credential; block the source                                                                                                    | Re-enrol the genuine device; issue a new credential; review events from the compromised credential                                                                  | *\[Source: Track 19, page 13-16, Section T-10, T-20\]*                                                                                                                        |
| PB-10  | Central service outage                                                   | External uptime check (2 consecutive failures), API down 2+ min in operating hours                                                   | Centers keep scanning offline (station queue) or use paper; tell centers through BKL                                                       | Restore within the RTO (4 h proposed); stations resend oldest first; duplicates ignored by event ID                                                                 | *\[Source: Track 22, page 10-12, Section Signals\]* *\[Source: Track 17, page 39-41, Section Backup scenarios\]*                                                              |
| PB-11  | Center power or internet outage                                          | Station offline, unsent-age alert, staff call                                                                                        | Follow the station card: keep scanning if scans appear; otherwise manual entry or paper                                                    | Do not clear browser data; check the unsynced count after recovery; back-enter paper within one working day as source 'paper fallback'                              | *\[Source: Track 22, page 20-22, Section Fallback card\]* *\[Source: Track 6, page 2-4, Section Power and connectivity\]*                                                     |
| PB-12  | Scanner failure                                                          | Silence prompt, rising unknown-input rate, test card fails                                                                           | Re-plug; scan the test card; swap the spare scanner                                                                                        | Staff-assisted entry until fixed; reconfigure from the stored configuration sheet                                                                                   | *\[Source: Track 10, page 58, Section Fallback order\]* *\[Source: Track 22, page 12-13, Section Scanner monitoring\]*                                                        |
| PB-13  | Personal data found in logs or error pages                               | Log sampling review, developer report                                                                                                | Stop the leaking log path; restrict access to the affected logs                                                                            | Purge affected entries where permitted; fix and test; assess whether it is a personal-data incident                                                                 | *\[Source: Track 19, page 13-16, Section T-18\]* *\[Source: Track 20, page 35-45, Section PRV-004\]*                                                                          |
| PB-14  | Attendance integrity incident (wrong student linked, bulk wrong records) | Daily integrity report, staff reconciliation, defect report                                                                          | Stop the cause (revoke code, disable feature flag); list affected records                                                                  | Correct with reasons as new records; PITR only as a last resort; regenerate summaries with a new revision                                                           | *\[Source: Track 17, page 45-47, Section R-05\]* *\[Source: Track 17, page 39-41, Section Mistaken change\]* *\[Source: Track 10, page 58-59, Section Integrity report\]*     |

Center outages are the likeliest incidents: load shedding and last-mile fiber faults are common, and Track 6 recommends UPS and surge protection plus a backup mobile link *\[Source: Track 6, page 2-4, Section Connectivity and power\]*. The fallback order is spare scanner, staff-assisted entry, alternative workstation, then paper *\[Source: Track 10, page 58, Section Fallback order\]*; never invent times from memory.

<img src="media/image2.png" style="width:9.44882in;height:3.68074in" />

*Figure 2. Fallback ladder used by playbooks PB-07, PB-11 and PB-12.*

# 9. Notification decisions

| **Situation**                    | **Notify**                         | **By**                           | **When**                         | **Basis**                                                    |
|----------------------------------|------------------------------------|----------------------------------|----------------------------------|--------------------------------------------------------------|
| Any P1                           | BKL incident contact by phone      | Nimikh incident lead             | Immediately                      | *\[Source: Track 22, page 23-25, Section P1 always phoned\]* |
| Confirmed personal-data incident | BKL in writing                     | Nimikh                           | Within 24 h of confirmation      | *\[Source: Track 19, page 42-44, Section Notify\]*           |
| Cyber incident                   | National CERT                      | Filer per contract (OQ-049)      | Immediately (to verify)          | *\[Source: Track 19, page 42-44, Section CERT\]*             |
| Personal-data breach             | National Data Management Authority | BKL with counsel                 | Per regulations (not yet issued) | *\[Source: Track 19, page 32-37, Section s.20\]*             |
| Children affected                | Guardians                          | BKL spokesperson, if BKL decides | As counsel advises               | *\[Source: Track 19, page 42-44, Section Communication\]*    |
| Centers affected                 | Center leads                       | BKL operations or Nimikh support | During the incident              | *\[Source: Track 22, page 23-25, Section Support levels\]*   |
| Media                            | \-                                 | BKL spokesperson only            | \-                               | *\[Source: Track 19, page 42-44, Section One spokesperson\]* |

# 10. Communication templates

English templates below; the Bangla versions are to be written by the native Bangla reviewer and approved by BKL (Track 19 asks for Bangla and English templates) *\[Source: Track 19, page 42-44, Section Templates\]*. Text in \[brackets\] is filled in at the time; never include children's names.

### T1 Initial notice: Nimikh to BKL

| **Subject** | \[P1/P2\] Incident \[number\]: \[short description\]                                                                                                                                                                       |
|-------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Body**    | At \[time, date\] we detected \[what\]. Affected: \[centers / service\]. Personal data involved: \[yes / no / under assessment\]. Actions taken: \[containment\]. Next update by \[time\]. Incident lead: \[name, phone\]. |

### T2 Instruction to center staff

| **Body** | The attendance system is \[unavailable / slow / offline\] at \[center\]. Please \[keep scanning - scans are saved on the station / record attendance on the paper sheet with arrival and departure times\]. Do not clear the browser or restart the PC unless asked. Support: \[number\]. |
|----------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

### T3 Update and T4 resolution

| **Update**     | Incident \[number\] update at \[time\]: status \[investigating / contained / recovering\]; impact \[what\]; next update by \[time\].                                                     |
|----------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Resolution** | Incident \[number\] resolved at \[time\]. Cause: \[summary\]. Data impact: \[none / records corrected / under review\]. Paper back-entry due by \[date\]. Review scheduled for \[date\]. |

### T5 Guardian notice and T6 Authority / CERT notice

Owned by BKL and counsel; Nimikh supplies facts only. Headings to prepare: what happened, when, what data, what BKL is doing, what guardians can do, contact. Authority and CERT notice fields follow the forms the regulator publishes; none are published yet *\[Source: Track 19, page 32-37, Section Rules not yet issued\]*.

# 11. Contacts

| **Role**                       | **Name** | **Deputy** | **Phone** | **Email** | **Hours** |
|--------------------------------|----------|------------|-----------|-----------|-----------|
| BKL incident contact           |          |            |           |           |           |
| BKL spokesperson               |          |            |           |           |           |
| BKL counsel                    |          |            |           |           |           |
| Nimikh incident lead           |          |            |           |           |           |
| Nimikh technical lead          |          |            |           |           |           |
| Hosting provider support       |          |            |           |           |           |
| Internet provider (per center) |          |            |           |           |           |

*Filled in by BKL and Nimikh before the pilot (OQ-049)*

# 12. Exercises

A tabletop exercise before launch and yearly; scenarios drawn from the playbooks (for example a leaked export, a stolen PC, ransomware at the center). The pilot also drills each failure type once *\[Source: Track 19, page 44-46, Section Incident tabletop\]* *\[Source: Track 23, page 26-29, Section Drills\]*.

| **Date** | **Scenario** | **Participants** | **Gaps found** | **Actions and owners** |
|----------|--------------|------------------|----------------|------------------------|
|          |              |                  |                |                        |
|          |              |                  |                |                        |
|          |              |                  |                |                        |

# 13. Post-incident review

Blameless review within 10 working days; a monthly incident summary goes to BKL *\[Source: Track 22, page 25-26, Section Postmortems\]* *\[Source: Track 19, page 42-44, Section Follow-up review\]*.

| **Incident**                    | Number, priority, start, detection, containment and end times                           |
|---------------------------------|-----------------------------------------------------------------------------------------|
| **Impact**                      | Centers, records and number of children affected (no names); data exposed or lost       |
| **Timeline**                    | What happened, minute by minute                                                         |
| **Root cause**                  | Technical and process causes; blameless                                                 |
| **What helped / what hindered** | Detection, tools, runbooks, communication                                               |
| **Actions**                     | Each with an owner and a due date; linked to DOC-047 defects or DOC-031 change requests |
| **Notices sent**                | To whom, when, by whom                                                                  |

# 14. Measures

Time to detect, time to report to BKL, time to contain, time to recover against the RTO, records affected, repeat incidents, and the share of alerts that led to action (alert fatigue is a tracked risk) *\[Source: Track 22, page 31-32, Section R15\]*.

| **ID**   | **Risk**                                             | **Probability** | **Impact** | **Priority** | **Mitigation**                                                             | **Owner** |
|----------|------------------------------------------------------|-----------------|------------|--------------|----------------------------------------------------------------------------|-----------|
| RISK-013 | Cross-center data leakage by ID tampering.           | Medium          | High       | High         | Server-side scoping; RLS; authorization matrix every build.                | Nimikh    |
| RISK-014 | Shared or phished staff passwords.                   | Medium          | High       | High         | Individual accounts; MFA; breached-password checks.                        | Joint     |
| RISK-015 | Attendance or audit records altered or deleted.      | Low             | High       | Medium       | Insert-only grants; triggers; hash chain; off-system digest.               | Nimikh    |
| RISK-016 | Exports shared through messaging apps or USB.        | High            | Medium     | High         | Export permission; scoped exports; logging; guidance sheet.                | BKL       |
| RISK-018 | Backups silently stop or are deleted by an attacker. | Medium          | High       | High         | Heartbeat alerts; production cannot delete backups; isolated copy; drills. | Nimikh    |
| RISK-019 | Single Nimikh key person.                            | High            | High       | Critical     | Two people per runbook task; documentation; two secret holders.            | Nimikh    |
| RISK-038 | Alert fatigue hides real incidents.                  | Medium          | Medium     | Medium       | Symptom-based paging; monthly alert review.                                | Nimikh    |

# 15. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                                                | **Priority** | **Owner** | **Due**                           |
|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|-----------------------------------|
| OQ-008 | What support hours, response times and monthly support budget does BKL expect?                                                                              | High         | BKL       | Before contract                   |
| OQ-010 | Who is the data fiduciary (BKL, franchisee or both), what guardian consent is needed, how is child attendance data classified, and may it be hosted abroad? | Critical     | BKL       | Before production data (Gate RG1) |
| OQ-033 | Does BKL approve the proposed RPO 15 min / RTO 4 h, backup retention and drill schedule?                                                                    | Medium       | BKL       | Before production                 |
| OQ-035 | Who provides first-line support (BKL coordinator or Nimikh helpdesk); is on-site support needed outside Dhaka; is remote desktop acceptable?                | Medium       | BKL       | Before contract                   |
| OQ-049 | Who are BKL's incident contacts and deputies, and who files CERT and Authority notices?                                                                     | Medium       | BKL       | Before production                 |

**Related documents:** BKL-DOC-017 Security, Privacy and Child Protection Specification; BKL-DOC-024 DevOps, Monitoring, Maintenance and Operations Runbook; BKL-DOC-025 Support Model, SLA and Responsibility Matrix; BKL-DOC-045 Backup Restoration and Disaster-Recovery Drill Runbook; BKL-DOC-047 Defect Management and Severity Policy; BKL-DOC-050 Privacy Impact Assessment and Child Data Protection Impact Assessment.

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                                   | **Sections cited**                                                                                                                                                                       |
|------------|----------------------------------------------------------------------------------------------------|-------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                                | 2 Phase one scope                                                                                                                                                                        |
| Track 6    | Bangladesh Infrastructure, Hosting, Database and Compliance Research (Gemini, 31 Mar 2026, 24 pp)  | 2-4                                                               | Power and connectivity; Connectivity and power                                                                                                                                           |
| Track 10   | Exception, Edge-Case and Failure-Mode Research (Claude, 1 Dec 2026, 60 pp)                         | 58, 58-59                                                         | Integrity; Fallback order; Integrity report                                                                                                                                              |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 22-23                                                             | Station loss                                                                                                                                                                             |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 25, 34-36, 39-41, 45-47                                           | Breach; 72 h best practice; R-17; Ledger protection; Backup scenarios; R-05; Mistaken change                                                                                             |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 11-13, 13-16, 31-32, 32-37, 42-44, 44-46, 47-48, 53-55            | CERT; s.20; Notify; Incident response; RACI; Communication; T-06; Steps; Decision F; Backup; T-04, T-21; Decision O; T-22; T-03                                                          |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 35-45                                                        | Executive summary; OBS-002, OBS-008; OBS-005 to OBS-007; OBS-008; PRV-004                                                                                                                |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 14, 10-12, 12-13, 14-16, 18-20, 20-22, 23-25, 25-26, 31-32, 38-40 | Incidents P1-P4; Incidents; Key person; Signals; Channels; Decision G; Logging; Workstation replacement; Large exports; Correction attempts; DR scenarios; Backup; R4, R5; Fallback card |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 26-29                                                             | Drills                                                                                                                                                                                   |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4, 1-2                                                            | 6 Rules for the documents; Names; 2 Legal timeline; 5 Open items                                                                                                                         |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                                   | **Source**                         |
|-------------------------------------|----------------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                              | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                               | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                           | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                            | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                                | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                        | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                               | Brief Part 7                       |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                         | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                            | Brief Part 7; Track 7 CF-01        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                               | Track 9 p.24-26                    |
| Corrected / Needs review            | Session flags. Corrected = changed by a correction record; Needs review = requires staff attention.                              | Track 9 p.24-26                    |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                      | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).               | Track 22 p.34 (NIST)               |
| PDPA 2026                           | Personal Data Protection Act 2026 (Act No. 63 of 2026), Bangladesh. Section numbers are 'to verify' and require counsel review.  | Track 25 s.2 and s.6               |
| Cyber Security Act 2026             | Bangladesh cyber-security statute named per Track 25 (Track 19 renders it 'Cyber Suraksha Act 2026, Act No. 81').                | Track 25 s.2; Track 19 p.32-37     |
| National Data Management Authority  | Regulator named in Track 25 for data-protection enforcement (not yet operational per Tracks 3 and 17).                           | Track 25 s.6                       |
| Data fiduciary / processor          | Under PDPA 2026, the controller of personal data (likely BKL and/or franchisee) and the party processing on its behalf (Nimikh). | Track 19 p.32-37; Track 17 p.34-36 |
| Franchisee / owner-instructor       | Owner who runs a franchised center day to day and usually acts as instructor.                                                    | Track 23 p.3; Track 8 p.2          |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                    | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                 | Track 16 p.17                      |
