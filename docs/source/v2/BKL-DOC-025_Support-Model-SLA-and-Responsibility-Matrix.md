<!-- SOURCE: BKL-DOC-025_Support-Model-SLA-and-Responsibility-Matrix.docx | Drive ID: 1UyCn98Yeeyw5Smgf6gjvxGoowVZk6fkA | Link: https://drive.google.com/file/d/1UyCn98Yeeyw5Smgf6gjvxGoowVZk6fkA/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Support Model, SLA and Responsibility Matrix**

BKL-DOC-025

*Defines support scope, tiers, severities, response targets, escalation and the Nimikh/BKL RACI.*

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

| Document ID                        | BKL-DOC-025                                                                                                                               |
|------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Support Model, SLA and Responsibility Matrix                                                                                              |
| Version                            | 1.0                                                                                                                                       |
| Status                             | Issued for BKL review                                                                                                                     |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                               |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                  |
| Project                            | BKL Student Attendance System                                                                                                             |
| Date                               | 1 December 2026                                                                                                                           |
| Document owner (role)              | Nimikh Customer Success and Support Lead                                                                                                  |
| Intended audience                  | BKL management and operations                                                                                                             |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                             |
| Approval status                    | Not yet approved by BKL                                                                                                                   |
| Research tracks (required mapping) | Track 1, Track 7, Track 19, Track 20, Track 22, Track 23, Track 24, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-024, BKL-DOC-054, BKL-DOC-029, BKL-DOC-031, BKL-DOC-001, BKL-DOC-047                                                              |
| File names                         | BKL-DOC-025_Support-Model-SLA-and-Responsibility-Matrix.docx and BKL-DOC-025_Support-Model-SLA-and-Responsibility-Matrix.pdf              |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**                       | **Status**                          |
|-----------------------|------------------------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Customer Success and Support Lead | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                                | Pending sign-off                    |
| BKL approver          | Named by BKL                             | Not yet approved by BKL             |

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

**2. Support scope**

**3. Support channels**

**4. Support hours**

**5. Incident severity**

**6. Response targets**

**7. Escalation**

**8. Remote support**

**9. On-site support**

**10. Maintenance**

**11. Warranty**

**12. Software updates**

**13. Hardware responsibility**

**14. Hosting responsibility**

**15. Backup responsibility**

**16. Nimikh/BKL RACI**

**17. Exclusions**

**18. Additional charges**

**19. SLA assumptions**

**20. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Defines support scope, tiers, severities, response targets, escalation and the Nimikh/BKL RACI. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** How BKL will get help after go-live: scope, channels, hours, severity, response targets, escalation, remote and on-site support, maintenance, warranty, updates, hardware, hosting and backup responsibilities, a Nimikh/BKL RACI, exclusions, additional charges and SLA assumptions. **No support coverage in this document is commercially approved.** Every tier, hour and response time is a proposal from the research for BKL to choose and price (OQ-008).

**Audience.** BKL management and operations. **Owner role.** Nimikh Customer Success and Support Lead.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Support scope

BKL's brief asks for support to be addressed in the proposal but states no hours or targets; the requirements review found support entirely absent from the stated requirements *\[Source: Track 7, page 9-10, Section Coverage gaps\]* *\[Source: Track 7, page 5-9, Section SR-01\]*. Track 25 lists support hours, response times and budget as an open BKL decision *\[Source: Track 25, page 4, Section B8\]*.

| **In scope (all tiers)**                                                                                                                                                                      | **Out of scope (charged or excluded)**                                                                                                                                                                                |
|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Defect fixing under warranty; monitoring of the production service; backups and restore drills; security patching; remote help with configuration of approved scanners; help using the system | New features and change requests (DOC-031); IMS integration; center PCs, networking and internet; hardware supply and warranty; data entry or clean-up; legal advice; 24/7 support; translation beyond agreed screens |

*\[Source: Track 24, page 34-36, Section Exclusions\] \[Source: Track 24, page 30-33, Section 18 Support tiers\]*

# 3. Support channels

- One support phone and WhatsApp number per tier, a ticket system and email; P1 is always phoned *\[Source: Track 22, page 23-25, Section Channels\]*.

- During the pilot: a named contact by phone and WhatsApp, a weekly Bangla feedback form and a visible issue log *\[Source: Track 23, page 19-22, Section Feedback\]*.

- Asset labels on each scanner and station carry the support number *\[Source: Track 23, page 22-24, Section Asset labels\]*.

# 4. Support hours

Center hours are not confirmed. A 2024 enrolment booklet shows paired class days with one-hour windows from 2:00 to 7:00 PM and Thursday/Friday closures, while some public map listings show 10 AM-6 PM; neither is BKL-confirmed (OQ-017) *\[Source: Track 1, page 1, Section Schedule\]* *\[Source: Track 13, page 2, Section Map listings\]*. Support hours are therefore set per tier once BKL confirms center hours.

| **Tier** | **Coverage (proposal)**                                                              | **Included hours** | **Monthly fee (indicative, excl. VAT)** | **Main additions**                                                                                       |
|----------|--------------------------------------------------------------------------------------|--------------------|-----------------------------------------|----------------------------------------------------------------------------------------------------------|
| Basic    | Nimikh office hours, 6 days a week, matched to center hours; ticket, email, WhatsApp | 8 h                | BDT 7,500                               | Monitoring, quarterly restore drill, monthly patching, remote hardware configuration, short email report |
| Extended | All center operating hours including evenings and weekends; plus phone hotline       | 20 h               | BDT 18,750                              | Critical patches within 2 business days; one refresher session a quarter; report with incident log       |
| Premium  | Extended plus on-call for Critical outside hours; named engineer                     | 40 h               | BDT 37,500                              | DR review twice a year; one Dhaka on-site visit and one session a month; review meeting                  |

*Proposed - awaiting BKL approval; not commercially approved. \[Source: Track 24, page 30-33, Section 18 Support tiers\]*

No tier is 24/7: round-the-clock cover needs about 4.2 full-time people (168/40) *\[Source: Track 24, page 1-2, Section Guardrails\]*. Unused hours do not roll over (or roll over one month, to agree). Track 22 lists the same coverage options as business hours, extended (rota of at least two people), emergency on-call, on-site and preventive quarterly health checks *\[Source: Track 22, page 23-25, Section Coverage options\]*.

# 5. Incident severity

| **Severity** | **Track 22 definition**                                | **Track 24 level** | **Examples**                                                    |
|--------------|--------------------------------------------------------|--------------------|-----------------------------------------------------------------|
| P1           | System-wide; data lost, corrupted or exposed; security | Critical           | Several centers cannot record; data loss; breach (also DOC-054) |
| P2           | One center cannot record or one center's data is wrong | High               | One center cannot scan; corrections fail everywhere             |
| P3           | Degraded with a workaround                             | Medium             | Scanner fails but spare works                                   |
| P4           | Question or enhancement                                | Low                | How-to; report request                                          |

*\[Source: Track 22, page 25-26, Section 17 Incidents\] \[Source: Track 24, page 30-33, Section Incident levels\]*

A P2 at several centers with a shared cause becomes P1. Incident severity (P1-P4) is separate from defect severity (S1-S4) in DOC-047 *\[Source: Track 21, page 38-40, Section Defects\]*.

# 6. Response targets

| **Severity** | **Basic**         | **Extended**    | **Premium**    |
|--------------|-------------------|-----------------|----------------|
| P1 Critical  | 2 hours           | 1 hour          | 30 minutes     |
| P2 High      | 4 hours           | 2 hours         | 1 hour         |
| P3 Medium    | Next business day | 4 hours         | 2 hours        |
| P4 Low       | 3 business days   | 2 business days | 1 business day |

*Proposed - awaiting BKL approval; not commercially approved. Response times within covered hours; root-cause analysis for Critical within 5 business days \[Source: Track 24, page 30-33, Section Incident levels\].*

Nimikh commits to response times, not resolution times; Track 22 recommends publishing no response times until staffing is confirmed, and Track 20 recommends treating availability figures as measured objectives, reviewed after three months of data, before any SLA *\[Source: Track 22, page 34-36, Section Recommendation 7\]* *\[Source: Track 20, page 51-52, Section Recommendations\]*.

# 7. Escalation

| **Level** | **Who**                                               | **Handles**                                              |
|-----------|-------------------------------------------------------|----------------------------------------------------------|
| L0        | Center self-help (station card, quick-reference card) | Re-plug, test card, manual check-in, paper sheet         |
| L1        | BKL central coordinator or Nimikh helpdesk (OQ-035)   | Triage, how-to, account resets                           |
| L2        | Nimikh support engineer                               | Configuration, data fixes as corrections, station issues |
| L3        | Nimikh developers                                     | Defects, releases, restores                              |
| External  | Cloud provider, ISP, hardware vendor                  | Provider incidents, connectivity, warranty               |

*\[Source: Track 22, page 23-25, Section 16 Support levels\]*

Key-person risk: every runbook task can be done by at least two people (OPS-019) *\[Source: Track 22, page 23-25, Section Key-person\]*.

# 8. Remote support

Phone first; remote desktop only with the staff member's consent (ASM-017); during internet outages support continues by phone *\[Source: Track 22, page 28-29, Section 19 Bangladesh\]*. The station's 'Copy diagnostics' button gives a support engineer the version, persistence, queue depth and last outcomes without names (OPS-020).

# 9. On-site support

Charged per visit in Basic and Extended; one Dhaka visit a month in Premium. Indicative effort: 0.5 person-day per installation in Dhaka and 1 person-day outside Dhaka, plus travel at cost; remote-only setup becomes the default after the pilot *\[Source: Track 24, page 24-25, Section 14 Hardware budget\]*. Outside Dhaka, a local technician partner may be needed *\[Source: Track 22, page 28-29, Section Bangladesh\]*. During the pilot Nimikh is on site in week one and at the first month-end *\[Source: Track 23, page 4-6, Section Pilot design\]*.

# 10. Maintenance

Corrective, security, preventive, adaptive and perfective maintenance as defined in DOC-024; perfective work is a change request *\[Source: Track 22, page 22-23, Section 15 Maintenance\]*. Maintenance windows outside center hours with 48 hours' notice (NFR AVL-004, OQ-054) *\[Source: Track 20, page 35-45, Section AVL-004\]*.

# 11. Warranty

Proposed warranty: 90 days after production acceptance (60 days for Package A), covering defects against the signed specification; it excludes new requirements, process changes, third-party outages, hardware, misuse and bad data, and is void if others change the code (DEC-027) *\[Source: Track 24, page 33, Section 19 Warranty\]*.

# 12. Software updates

Security patches and defect fixes are included in the retainer; feature changes follow change control (DOC-031). Release notes reach BKL before deployment and workflow-changing releases need BKL approval *\[Source: Track 22, page 6-7, Section Release rules\]*.

# 13. Hardware responsibility

BKL or the franchisee buys and owns center PCs, scanners, spares, UPS units and internet; Nimikh specifies, configures and supports approved models; supplier warranties apply (Track 5 found budget models often without documented warranty) *\[Source: Track 24, page 44-47, Section Decision C\]* *\[Source: Track 22, page 26-28, Section RACI\]*. Who pays for center hardware is open (OQ-025, OQ-046).

# 14. Hosting responsibility

Nimikh runs hosting, monitoring and patching; the cloud account should be in BKL's name with Nimikh as administrator, or re-billed at cost with a currency clause (OQ-032) *\[Source: Track 24, page 26-28, Section Cloud account\]*.

# 15. Backup responsibility

Nimikh is accountable and responsible for backups and drills; BKL is informed quarterly with drill results; BKL holds a sealed key copy (DOC-023) *\[Source: Track 22, page 26-28, Section RACI\]*.

# 16. Nimikh/BKL RACI

| **Activity**                        | **Nimikh**                      | **BKL head office**           | **Center / franchisee** |
|-------------------------------------|---------------------------------|-------------------------------|-------------------------|
| Application maintenance             | A, R                            | I                             | \-                      |
| Hosting and monitoring              | A, R                            | I                             | \-                      |
| Cloud billing                       | R/A if Nimikh holds the account | R/A if BKL holds the account  | \-                      |
| Backups and drills                  | A, R                            | I (quarterly)                 | \-                      |
| Releases                            | A, R                            | C (approves workflow changes) | I                       |
| First-line support (L1)             | R if contracted                 | A                             | C                       |
| Student data accuracy               | \-                              | A                             | R                       |
| Staff accounts                      | R (system)                      | A                             | C (requests)            |
| Center PC                           | C (checklist)                   | A                             | R                       |
| Scanners and spares                 | C                               | A                             | R                       |
| Internet and power                  | \-                              | I                             | A, R                    |
| Training                            | R                               | A                             | Attends                 |
| Procedures                          | R (drafts)                      | A (approves)                  | R (follows)             |
| Data protection                     | R (processor)                   | A (fiduciary)                 | R (collects consent)    |
| Restoration decisions               | R                               | A                             | I                       |
| Incident communication to guardians | \-                              | A, R                          | C                       |

*\[Source: Track 22, page 26-28, Section 18 RACI\] \[Source: Track 19, page 47-48, Section RACI\]*

# 17. Exclusions

- IMS integration; parent notifications; fees, billing, grading, timetables or learning content; native apps; biometrics, face or RFID *\[Source: Track 24, page 34-36, Section Exclusions\]*.

- Hardware supply and warranty; center PCs, networking and internet; BKL privacy notices and consent forms; legal advice; data entry and clean-up.

- 24/7 support; translation beyond agreed screens; provider-wide outages.

# 18. Additional charges

Hours beyond the tier, on-site visits, refresher training on request (Basic), change requests and travel are charged at the rates in the commercial schedule, which depends on Nimikh confirming its rate (DEC-032, OQ-038) *\[Source: Track 24, page 30-33, Section Hourly rate\]*. Change requests under one person-day may be batched monthly or taken from included hours *\[Source: Track 24, page 34-36, Section CR policy\]*.

# 19. SLA assumptions

- Availability is a target, not a guarantee: for example 99.5% of the production API per month measured by external monitoring, excluding announced maintenance and provider-wide outages; never higher than the provider's own SLA *\[Source: Track 24, page 33, Section SLA\]*.

- No service credits in Packages A and B; in Package C with Premium, credits capped at 10% of that month's support fee for a missed Critical response; never on the build price; liability cap and indirect-loss exclusion need legal review *\[Source: Track 24, page 33, Section Service credits\]*.

- Provisional NFR targets are not contractual guarantees (DOC-018) *\[Source: Track 20, page 47-48, Section RK-02\]*.

- Center operating hours, support hours and the chosen tier are BKL decisions (OQ-008, OQ-017) *\[Source: Track 25, page 4, Section B8\]*.

| **ID**   | **Risk**                                                               | **Probability** | **Impact** | **Priority** | **Mitigation**                                                  | **Owner** |
|----------|------------------------------------------------------------------------|-----------------|------------|--------------|-----------------------------------------------------------------|-----------|
| RISK-019 | Single Nimikh key person.                                              | High            | High       | Critical     | Two people per runbook task; documentation; two secret holders. | Nimikh    |
| RISK-025 | Support expectations exceed the purchased tier.                        | High            | High       | Critical     | Clear tiers; no 24/7; response not resolution.                  | Joint     |
| RISK-026 | Provisional targets copied into contracts as guarantees.               | Medium          | High       | High         | Label as objectives until pilot data; review after 3 months.    | Nimikh    |
| RISK-029 | Cloud bill payment fails (foreign card limits) or exchange rate moves. | Medium          | High       | High         | BKL-owned account; 15% buffer; FX clause.                       | Joint     |

# 20. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                                 | **Priority** | **Owner** | **Due**           |
|--------|----------------------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|-------------------|
| OQ-008 | What support hours, response times and monthly support budget does BKL expect?                                                               | High         | BKL       | Before contract   |
| OQ-017 | What are each center's operating days, class hours and peak times?                                                                           | High         | BKL       | Phase 0           |
| OQ-025 | Who buys scanners, UPS and spares (BKL or franchisee), and what budget per center applies?                                                   | High         | BKL       | Before contract   |
| OQ-032 | Will the cloud account be in BKL's name with Nimikh as administrator, or re-billed by Nimikh?                                                | Medium       | BKL       | Before pilot      |
| OQ-035 | Who provides first-line support (BKL coordinator or Nimikh helpdesk); is on-site support needed outside Dhaka; is remote desktop acceptable? | Medium       | BKL       | Before contract   |
| OQ-054 | When may maintenance be done (acceptable windows)?                                                                                           | Low          | BKL       | Before production |

# References

| **Source** | **Title**                                                                                          | **Pages cited**                               | **Sections cited**                                                                                                                                                  |
|------------|----------------------------------------------------------------------------------------------------|-----------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                            | 2 Phase one scope                                                                                                                                                   |
| Track 1    | BKL, Kumon and Center Operations Research (Gemini, Undated (press cited to Apr 2026), 40 pp)       | 1                                             | Schedule                                                                                                                                                            |
| Track 7    | Requirement Gap and Assumption Analysis (Claude, 1 Dec 2026, 52 pp)                                | 5-9, 9-10                                     | Coverage gaps; SR-01                                                                                                                                                |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 2                                             | Map listings                                                                                                                                                        |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 47-48                                         | RACI                                                                                                                                                                |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 35-45, 47-48, 51-52                      | Executive summary; Recommendations; AVL-004; RK-02                                                                                                                  |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 38-40                                         | Defects                                                                                                                                                             |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 6-7, 22-23, 23-25, 25-26, 26-28, 28-29, 34-36 | Channels; Coverage options; 17 Incidents; Recommendation 7; 16 Support levels; Key-person; 19 Bangladesh; Bangladesh; 15 Maintenance; Release rules; RACI; 18 RACI  |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 4-6, 19-22, 22-24                             | Feedback; Asset labels; Pilot design                                                                                                                                |
| Track 24   | Commercial Feasibility, Cost and Proposal Strategy (Claude, 1 Dec 2026 (prices checked), 48 pp)    | 33, 1-2, 24-25, 26-28, 30-33, 34-36, 44-47    | Exclusions; 18 Support tiers; Guardrails; Incident levels; 14 Hardware budget; 19 Warranty; Decision C; Cloud account; Hourly rate; CR policy; SLA; Service credits |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4                                             | 6 Rules for the documents; B8; 5 Open items                                                                                                                         |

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
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                         | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                            | Brief Part 7; Track 7 CF-01        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                               | Track 9 p.24-26                    |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                      | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).               | Track 22 p.34 (NIST)               |
| Data fiduciary / processor          | Under PDPA 2026, the controller of personal data (likely BKL and/or franchisee) and the party processing on its behalf (Nimikh). | Track 19 p.32-37; Track 17 p.34-36 |
| Franchisee / owner-instructor       | Owner who runs a franchised center day to day and usually acts as instructor.                                                    | Track 23 p.3; Track 8 p.2          |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                    | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                 | Track 16 p.17                      |
