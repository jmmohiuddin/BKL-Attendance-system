<!-- SOURCE: BKL-DOC-022_Deployment-and-Infrastructure-Plan.docx | Drive ID: 19b7BS5DzJdYrh3jToHi-qVah72m9RC9h | Link: https://drive.google.com/file/d/19b7BS5DzJdYrh3jToHi-qVah72m9RC9h/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Deployment and Infrastructure Plan**

BKL-DOC-022

*Specifies hosting, environments, workstation and scanner installation, deployment, release and rollback.*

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

| Document ID                        | BKL-DOC-022                                                                                                                                         |
|------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Deployment and Infrastructure Plan                                                                                                                  |
| Version                            | 1.0                                                                                                                                                 |
| Status                             | Issued for BKL review                                                                                                                               |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                         |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                            |
| Project                            | BKL Student Attendance System                                                                                                                       |
| Date                               | 1 December 2026                                                                                                                                     |
| Document owner (role)              | Nimikh DevOps and Infrastructure Engineer                                                                                                           |
| Intended audience                  | Nimikh DevOps, BKL IT                                                                                                                               |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                       |
| Approval status                    | Not yet approved by BKL                                                                                                                             |
| Research tracks (required mapping) | Track 5, Track 6, Track 15, Track 16, Track 19, Track 20, Track 22, Track 24, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-011, BKL-DOC-012, BKL-DOC-016, BKL-DOC-017, BKL-DOC-023, BKL-DOC-024, BKL-DOC-035, BKL-DOC-036, BKL-DOC-048                                 |
| File names                         | BKL-DOC-022_Deployment-and-Infrastructure-Plan.docx and BKL-DOC-022_Deployment-and-Infrastructure-Plan.pdf                                          |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**                        | **Status**                          |
|-----------------------|-------------------------------------------|-------------------------------------|
| Nimikh document owner | Nimikh DevOps and Infrastructure Engineer | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                                 | Pending sign-off                    |
| BKL approver          | Named by BKL                              | Not yet approved by BKL             |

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

**2. Hosting architecture**

**3. Server requirements**

**4. Database hosting**

**5. Environment setup**

**6. Network**

**7. Workstation setup**

**8. Scanner installation**

**9. Security configuration**

**10. Domain and TLS**

**11. Deployment procedure**

**12. CI/CD**

**13. Configuration**

**14. Release management**

**15. Rollback**

**16. Verification**

**17. Production readiness**

**18. Bangladesh deployment considerations**

**19. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Specifies hosting, environments, workstation and scanner installation, deployment, release and rollback. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** How the BKL Student Attendance System is hosted, configured, installed at centers and released: hosting architecture, server and database hosting, environments, network, center workstation and scanner installation, security configuration, domain and TLS, deployment procedure, CI/CD, configuration, release management, rollback, verification and production readiness. Prices are summarised only where they drive a sizing choice; the cost model is DOC-029.

**Audience.** Nimikh DevOps, BKL IT. **Owner role.** Nimikh DevOps and Infrastructure Engineer.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Hosting architecture

One centrally hosted application (modular monolith) with one managed PostgreSQL database serves every center; each center runs an offline-tolerant browser scanning station that keeps a minimal roster and a durable queue of scans and syncs when the connection returns (DEC-001) *\[Source: Track 25, page 2-3, Section C5 Architecture\]* *\[Source: Track 16, page 1-2, Section Executive summary\]*. No database is installed on center PCs *\[Source: Track 24, page 6-9, Section 5 Architecture\]*.

<img src="media/image1.png" style="width:6.29921in;height:3.98005in" />

*Figure 1. Deployment view: cloud tier, center tier and backup destinations.*

The cloud tier holds the application, the managed database and object storage for exports and backups. Each center has one scanning station (kiosk browser with a keyboard-mode USB scanner) and staff browsers. All traffic is outbound HTTPS from the center; backups go to a second provider or account.

There is no hyperscale public cloud region inside Bangladesh; Singapore or Mumbai give the lowest latency, and Bangladeshi traffic to cloud providers passes over submarine links to Singapore or India *\[Source: Track 6, page 1, Section Hosting\]* *\[Source: Track 16, page 21-22, Section Hosting\]*. Dhaka-Singapore round-trip time is indicatively 85-120 ms, inside the scan-confirmation budget *\[Source: Track 20, page 9, Section Scan timing\]*.

### Hosting region (DEC-009)

| **Decision**                | Host in DigitalOcean Singapore (Bangalore or AWS Mumbai as alternatives) provisionally, with a priced Bangladesh-hosted fallback; final region after counsel review. |
|-----------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **Reason**                  | No hyperscaler region in Bangladesh; Feb 2026 amendment narrowed in-country copy to restricted data and CII; child-data classification unconfirmed.                  |
| **Alternatives considered** | Bangladesh VPS (Alpha Net KVM); National Data Centre; AWS/Azure                                                                                                      |
| **Trade-offs**              | Latency 85-120 ms to Singapore; legal uncertainty                                                                                                                    |
| **Dependencies**            | OQ-010, OQ-031                                                                                                                                                       |
| **Evidence**                | *\[Source: Track 24, page 9-10, Section 6 Hosting\]* *\[Source: Track 25, page 3, Section G4 Hosting abroad\]* *\[Source: Track 16, page 21-22, Section Hosting\]*   |
| **Approval status**         | Proposed - awaiting BKL approval                                                                                                                                     |

| **Option**                            | **Specification (as researched)**              | **Indicative monthly price** | **Fit**                                                           |
|---------------------------------------|------------------------------------------------|------------------------------|-------------------------------------------------------------------|
| DigitalOcean Basic Droplet, Singapore | 2 vCPU, 4 GiB, 80 GiB disk, 4,000 GiB transfer | US\$24 (BDT 2,984)           | Recommended production application server (Package B)             |
| DigitalOcean Basic Droplet, Singapore | 1 vCPU, 2 GiB                                  | US\$12 (BDT 1,492)           | Pilot or staging                                                  |
| AWS Lightsail, Mumbai or Singapore    | 2 vCPU, 4 GB (Mumbai has half the transfer)    | US\$24                       | Alternative                                                       |
| Hetzner CPX22, Singapore              | Price rose on 15 June 2026                     | EUR 26.49 / US\$30.99        | Alternative; price volatility noted                               |
| Alpha Net KVM, Bangladesh             | 2 cores, 4 GB, BDIX connectivity, self-managed | BDT 2,500                    | Bangladesh-hosted fallback if counsel requires in-country hosting |

*Prices checked 1 December 2026, excluding VAT, at BDT 124.35 per US\$; indicative only \[Source: Track 24, page 9-10, Section 6 Hosting prices\]. Full cost lines: DOC-029.*

Track 6's 2026 price scenarios are superseded by Track 24's prices; Track 6 is used only for the Bangladesh infrastructure picture *\[Source: Track 25, page 2-3, Section C4\]* *\[Source: Track 6, page 18-21, Section Cost scenarios\]*. In-country options if required are the National Data Centre, Meghna Cloud and telco or private data centers *\[Source: Track 16, page 21-22, Section In-country options\]*.

# 3. Server requirements

| **Package**   | **Application tier**                                                                                                                 | **Database**                                          | **Other**                                                   | **Source**                                                                                                     |
|---------------|--------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------|-------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------|
| A Essential   | One server; PostgreSQL self-hosted on it; no offline buffer (labelled as not meeting the Track 25 offline-tolerant default, DEC-025) | Self-hosted                                           | Daily dump + nightly off-site                               | *\[Source: Track 24, page 28-30, Section 17 Packages\]*                                                        |
| B Recommended | One application server (2 vCPU, 4 GiB) running the containerised application                                                         | Managed PostgreSQL 16+, 2 GiB node, PITR              | Staging server, object storage, uptime and error monitoring | *\[Source: Track 24, page 28-30, Section 17 Packages\]* *\[Source: Track 24, page 10-11, Section 7 Database\]* |
| C Enhanced    | Two application servers behind a load balancer                                                                                       | Managed PostgreSQL with standby (99.95% provider SLA) | As B plus failover test                                     | *\[Source: Track 24, page 28-30, Section 17 Packages\]*                                                        |

Volumes do not drive server size: the largest illustrative scenario is about 9,000 scan events a day and a peak of 1.5-3 events per second, with storage under about 1 GB a year *\[Source: Track 20, page 1-2, Section Scale not the driver\]*. The system is sized for at least 50 centers (38 centers and over 10,000 learners as of July 2026) *\[Source: Track 25, page 2-3, Section C3 Size\]*. Scaling triggers (NFR SCL-004): p95 breach for two weeks, database CPU above 60% at peak, or more than 100 centers *\[Source: Track 20, page 35-45, Section SCL-004\]*.

# 4. Database hosting

Managed PostgreSQL (DEC-010): DigitalOcean Managed PostgreSQL 2 GiB at US\$30.45 a month is recommended for Package B; the 1 GiB node (US\$15.15) suits a pilot; a 2 GiB node with standby (US\$60.90) gives a 99.95% provider SLA for Package C; provider SLAs pay credits, not compensation *\[Source: Track 24, page 10-11, Section 7 Database\]*. SQLite is used only as a local cache pattern, never as the central database *\[Source: Track 6, page 1, Section SQLite + PostgreSQL pattern\]*. The database sits on a private network; the application role is insert-only on the ledger and audit tables; no shared superuser is used for routine work *\[Source: Track 22, page 9-10, Section 7 DB operations\]* *\[Source: Track 19, page 39-42, Section Controls 15, 19\]*.

# 5. Environment setup

| **Environment**                   | **Purpose**                                                      | **Data**                                   | **Who deploys**                                            |
|-----------------------------------|------------------------------------------------------------------|--------------------------------------------|------------------------------------------------------------|
| Development                       | Engineer workstations                                            | Generated fixtures                         | Engineers                                                  |
| Test (CI)                         | Automated tests on every change                                  | Generated, reset every run                 | Pipeline                                                   |
| QA and hardware-in-the-loop bench | Functional, hardware and recovery tests                          | Synthetic (DOC-035)                        | Pipeline after QA approval                                 |
| Staging                           | Release candidate, UAT, migration and rollback rehearsal         | Generated or irreversibly anonymised       | Pipeline with QA sign-off                                  |
| Pilot release channel             | Pilot centers on the production deployment behind a channel flag | Real data of pilot centers under BKL rules | Pipeline with manual approval                              |
| Production                        | All centers                                                      | Real data                                  | Pipeline with manual approval by the Nimikh technical lead |

*\[Source: Track 22, page 4-5, Section 4 Environments\] \[Source: Track 21, page 45-47, Section Environments\]*

Track 22 recommends one production deployment with a pilot release channel rather than a separate pilot system; configuration lives in environment variables; each environment has its own database, bucket, domain and credentials; secrets live in a secret manager with at most two named holders and are rotated when someone leaves and yearly *\[Source: Track 22, page 4-5, Section Environments, secrets\]*. Production data never goes to development or test *\[Source: Track 19, page 31-32, Section No production data in test\]*.

# 6. Network

- Center side: outbound HTTPS on port 443 only; no inbound ports; works behind NAT and over a mobile hotspot at about 1 Mbps *\[Source: Track 20, page 27-28, Section Compatibility matrix\]*.

- Recommended center link: primary fixed broadband with a 4G dongle or dual-WAN failover router as backup; assume SME-grade broadband without redundancy *\[Source: Track 6, page 2, Section Connectivity\]*.

- Cloud side: public load balancer or reverse proxy terminates TLS; application tier and database on a private network; administration only through named accounts with MFA via a VPN or bastion *\[Source: Track 19, page 53-55, Section Decision P\]*.

- Fixed broadband had 15.40 million subscriptions in August 2026 against 122.26 million mobile internet subscriptions, and July-August 2026 load shedding exceeded 3,500 MW at peak, so the station must keep working through short outages *\[Source: Track 16, page 1-2, Section Why not cloud-only\]*.

# 7. Workstation setup

| **\#** | **Setting**                                                                                                                                                   | **Why**                                                                 | **Source**                                                                                                        |
|--------|---------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------|
| W-1    | Windows 11 (Windows 10 only with paid extended security updates, flagged); current Chrome or Edge                                                             | Windows 10 security updates ended 14 October 2025                       | *\[Source: Track 20, page 27-28, Section Compatibility\]*                                                         |
| W-2    | Separate kiosk OS account without admin rights; staff use a different account; browser password saving off on shared PCs; staff account screen lock 5 minutes | Kiosk escape and shared-PC risks                                        | *\[Source: Track 19, page 16-19, Section Workstation\]*                                                           |
| W-3    | Kiosk browser auto-starts in full-screen station mode after power returns                                                                                     | Power cuts restart PCs several times a week                             | *\[Source: Track 15, page 25-26, Section Bangladesh\]*                                                            |
| W-4    | Persistent storage requested and shown on the health screen; never a private window; warn before clearing data                                                | Chrome IndexedDB defaults to relaxed durability; storage can be evicted | *\[Source: Track 22, page 9-10, Section Local store\]* *\[Source: Track 20, page 15-17, Section Durability\]*     |
| W-5    | Rear USB port; disable USB selective suspend and sleep; no unpowered hubs                                                                                     | Ports and power management freeze scanners                              | *\[Source: Track 5, page 23-24, Section OS hazards\]*                                                             |
| W-6    | Kiosk account locked to an English keyboard layout; Bangla input methods (Avro, Bijoy) disabled for that account                                              | Input methods corrupt keyboard-mode scans                               | *\[Source: Track 5, page 23-24, Section OS hazards\]* *\[Source: Track 15, page 28-29, Section Tier 1 baseline\]* |
| W-7    | Clock set to automatic time, time zone Asia/Dhaka                                                                                                             | Clock drift beyond 60 s is flagged                                      | *\[Source: Track 23, page 22-24, Section Readiness\]*                                                             |
| W-8    | Full-disk encryption; supported OS with automatic updates; endpoint protection                                                                                | Stolen PC holds only the queue and minimal roster                       | *\[Source: Track 19, page 39-42, Section Controls 24-25\]*                                                        |
| W-9    | UPS for PC and router, router/ONU mini-UPS, surge strip; UPS size only after a load survey                                                                    | Load shedding and switchovers                                           | *\[Source: Track 5, page 24-25, Section Power\]*                                                                  |

The station is a full-screen PWA in Chrome or Edge kiosk mode; a desktop shell or companion agent is added only if the pilot shows a need (DEC-002, HW-018) *\[Source: Track 16, page 35-38, Section Handoff D\]*. Site survey per center before installation (OPS-025): PC form factor and age, OS edition, free USB ports, desk geometry, input methods, default browser, admin rights, internet type and outage frequency *\[Source: Track 5, page 23-24, Section Request per center\]*.

# 8. Scanner installation

1.  Unbox the approved model only (passed the bench test, DOC-043); record serial and asset label with the Nimikh support number *\[Source: Track 23, page 22-24, Section Asset labels\]*.

2.  Program the scanner from its configuration barcode sheet: USB keyboard (HID) mode, Enter suffix, optional unique prefix, same-symbol timeout, batch mode off, only the needed symbologies (HW-002, HW-003) *\[Source: Track 15, page 28-29, Section Tier 1 baseline\]*.

3.  Set the good-read beep to neutral so the scanner's own beep is not read as success; the station's sound and colour are the only success signal *\[Source: Track 13, page 36-38, Section AC-10\]*.

4.  Mount on a stand within the read zone (counter about 65-75 cm), window tilted down and shielded from glare, cables rear-routed and strain-relieved, out of children's reach *\[Source: Track 5, page 34-35, Section Placement\]*.

5.  Open the station, scan the center's test card and confirm 'last scan received' updates; scan 20 or more real, worn worksheets or cards *\[Source: Track 23, page 25-26, Section Commissioning\]*.

6.  Record the approved configuration (model, firmware, interface mode, suffix, keyboard country, PC, OS, browser) in the configuration record (HW-013) *\[Source: Track 22, page 34-36, Section Recommendation 2\]*.

Scanner status is honest: in keyboard mode the station shows 'last scan received' and the daily test-card result, never 'connected'; a true connected indicator needs virtual-COM with Web Serial on Chrome or Edge, or a companion agent (DEC-003) *\[Source: Track 25, page 2-3, Section C6\]*. Full specification: DOC-016.

# 9. Security configuration

| **Area**  | **Configuration**                                                                           | **Source**                                                                                               |
|-----------|---------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------|
| Transport | TLS 1.2 or higher with HSTS; HTTPS only                                                     | *\[Source: Track 19, page 39-42, Section Control 21\]*                                                   |
| Firewall  | Inbound HTTPS only at the edge; quarterly rule review                                       | *\[Source: Track 22, page 7-8, Section Hosting operations\]*                                             |
| Database  | Private network, least-privilege roles, encryption at rest, insert-only ledger and audit    | *\[Source: Track 19, page 39-42, Section Controls 15, 19\]*                                              |
| Secrets   | Secret manager; MFA on cloud consoles; two named holders                                    | *\[Source: Track 19, page 39-42, Section Control 22\]* *\[Source: Track 22, page 4-5, Section Secrets\]* |
| Accounts  | Named accounts with 2FA; quarterly access review; no shared admin                           | *\[Source: Track 22, page 7-8, Section Access\]*                                                         |
| Station   | Device credential bound to one center: submit scans, report status, download minimal roster | *\[Source: Track 16, page 14-15, Section Device enrolment\]*                                             |
| Backups   | Encrypted before leaving the server; separate account; production can write but not delete  | *\[Source: Track 22, page 14-16, Section Backup\]*                                                       |
| Patching  | Critical within 7 days, high within 30 days, others monthly (OPS-013)                       | *\[Source: Track 20, page 35-45, Section SEC-008\]*                                                      |

# 10. Domain and TLS

Use a subdomain of BKL's domain with a free ACME certificate authority, set up in about 0.5 person-day *\[Source: Track 24, page 25-26, Section 15 Infrastructure setup\]*. Renewal is automated with an alert 14 days before expiry; DNS has two owners with 2FA; domain renewal alert 30 days ahead. Let's Encrypt moves to 64-day certificates from 10 February 2027 and 45-day certificates from 16 February 2028, so renewal must be automatic (ARI) *\[Source: Track 22, page 7-8, Section TLS and DNS\]*.

# 11. Deployment procedure

Track 22 compared manual, scripted, CI/CD, container and PaaS deployment and recommends CI/CD with containers; PaaS is acceptable if the cost check with foreign-currency billing passes *\[Source: Track 22, page 6, Section 5 Deployment comparison\]*.

1.  Merge to main runs unit, API contract, rule and authorization tests; the pipeline builds one immutable container image tagged with the semantic version.

2.  Deploy to staging; run migrations (expand step only); run the smoke checklist (DOC-036) and the offline-replay, duplicate-scan, unknown-code, hard power-off and station-upgrade tests *\[Source: Track 22, page 6, Section Pre-production tests\]*.

3.  QA signs the release candidate; release notes go to BKL before deployment; workflow-changing releases need BKL approval *\[Source: Track 22, page 6-7, Section Release rules\]*.

4.  Nimikh technical lead approves the production deployment in the pipeline outside center hours (OPS-005).

5.  Production: back up first (on-demand snapshot), run expand migrations, start the new container, pass health checks, switch traffic, keep the previous image ready.

6.  Release to the pilot channel first, soak, then all stations; stations update at a quiet time and never during operating hours (OPS-015) *\[Source: Track 22, page 22-23, Section Station updates\]*.

7.  Run the post-deployment verification below and record the result in the release log.

# 12. CI/CD

Pipeline stages: tests, build, staging, manual production approval, one-click rollback (OPS-002) *\[Source: Track 24, page 17-20, Section Environments, CI/CD\]*. Infrastructure setup for Package B is estimated at 7.0 person-days (hosting 1.0, managed database 0.5, backup 2.0, security configuration 1.0, monitoring 0.5, CI/CD and staging 1.5, domain and TLS 0.5) *\[Source: Track 24, page 25-26, Section 15 Infrastructure setup\]*.

# 13. Configuration

Per-center configuration (rule parameters, languages, display-name setting, operating hours, alert thresholds) is versioned and audited; a configuration change is a release *\[Source: Track 20, page 28-30, Section Maintainability\]* *\[Source: Track 22, page 6-7, Section Release rules\]*. Provisional rule parameters (debounce about 2 s, arrival guard 5 min, departure guard 2 min, P2, midnight day close, 60 s clock tolerance) stay configurable per center until BKL confirms them (DEC-005, DOC-005).

# 14. Release management

- Semantic versions for server, station and API; the server accepts the previous station event format for at least two releases (OPS-004) *\[Source: Track 22, page 6-7, Section Release rules\]*.

- Expand-then-contract migrations; the previous artifact is always deployable; schema backward compatible for at least one release (OPS-003) *\[Source: Track 22, page 4-5, Section Migrations\]*.

- Hotfix path with two-person approval; maintenance windows outside center hours with 48 hours' notice (OPS-005; windows to be confirmed by BKL, OQ-054).

- Station updates reach stations without center action; rollback within 15 minutes; outdated stations are blocked from submitting *\[Source: Track 20, page 28-30, Section MNT\]*.

# 15. Rollback

1.  Redeploy the previous container image (one click).

2.  Leave the schema in place (expand-then-contract keeps it compatible) or apply a forward fix; restore from backup only for data corruption.

3.  Roll stations back through the release channel.

4.  Record the rollback, notify BKL, open a defect (DOC-047).

*\[Source: Track 22, page 6-7, Section Rollback in four steps\]*

# 16. Verification

After every deployment: health endpoint, synthetic scan against a test center (also run every 5 minutes in operating hours, NFR OBS-004), staff sign-in, live list update within 5 s, station heartbeat and version on the fleet board, backup heartbeat green, error rate normal *\[Source: Track 20, page 35-45, Section OBS-003, OBS-004\]* *\[Source: Track 16, page 14-15, Section Fleet view\]*. Checklist: DOC-036.

# 17. Production readiness

| **\#** | **Operational acceptance criterion**                             | **Evidence**                      |
|--------|------------------------------------------------------------------|-----------------------------------|
| 1      | Restore test passed with measured time                           | Drill record (DOC-045)            |
| 2      | Offline drill completed with no duplicates                       | Resilience test report (DOC-044)  |
| 3      | Hard power-off causes no loss                                    | Power-cut test log                |
| 4      | Station replacement drill completed                              | Drill record                      |
| 5      | Alerts reach two named people and each alert has a runbook entry | Alert test record (DOC-024)       |
| 6      | Certificate and backup heartbeats verified                       | Monitoring screenshot             |
| 7      | Staff trained; station card and paper sheets in place            | Competence sign-offs (DOC-026)    |
| 8      | RACI and support option signed                                   | Signed support schedule (DOC-025) |

*\[Source: Track 22, page 38-40, Section Decision M Operational acceptance\]*

Production readiness is also quality gate G6 (BKL sponsor and Nimikh CEO sign) and depends on pilot exit (RG3); checklist DOC-048 *\[Source: Track 21, page 40-42, Section Release gates\]*.

# 18. Bangladesh deployment considerations

- Cloud bills are paid in foreign currency: Bangladesh Bank card limits (reported US\$300 per transaction for some cards) and exchange-rate movement are risks; Track 22 marks these as secondary sources to confirm with the bank *\[Source: Track 22, page 28-29, Section Cloud payment\]*. A cloud account in BKL's name with Nimikh as administrator is recommended (OQ-032) *\[Source: Track 24, page 26-28, Section 16 Recurring cloud\]*.

- Remote support uses phone first; remote desktop only with staff consent; outside Dhaka a local technician partner may be needed *\[Source: Track 22, page 28-29, Section 19 Bangladesh\]*.

- Hosting abroad: the February 2026 amendment limits in-country copies to critical information infrastructure and restricted data; whether child attendance data is restricted is unconfirmed, so the Bangladesh-hosted fallback stays priced (OQ-031) *\[Source: Track 25, page 3, Section G4\]*.

| **ID**   | **Risk**                                                               | **Probability** | **Impact** | **Priority** | **Mitigation**                                                               | **Owner** |
|----------|------------------------------------------------------------------------|-----------------|------------|--------------|------------------------------------------------------------------------------|-----------|
| RISK-006 | Hosting abroad restricted for this data class.                         | Medium          | High       | High         | Portable hosting; priced Bangladesh fallback.                                | Joint     |
| RISK-009 | Browser clears or evicts the local queue.                              | Low             | High       | Medium       | Persistent storage requested and shown; kiosk account; warn before clearing. | Nimikh    |
| RISK-028 | Unpatched Windows 10 center PCs.                                       | Medium          | Medium     | Medium       | Supported OS list; ESU or upgrade; site survey.                              | BKL       |
| RISK-029 | Cloud bill payment fails (foreign card limits) or exchange rate moves. | Medium          | High       | High         | BKL-owned account; 15% buffer; FX clause.                                    | Joint     |
| RISK-037 | Keyboard layout or Bangla input method corrupts scanned values.        | Medium          | High       | High         | Layout lock; strict format; HIL tests HW-08.                                 | Nimikh    |
| RISK-039 | A failed release breaks stations.                                      | Medium          | Medium     | Medium       | Pilot channel; soak; automatic rollback.                                     | Nimikh    |

# 19. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                    | **Priority** | **Owner** | **Due**           |
|--------|-----------------------------------------------------------------------------------------------------------------|--------------|-----------|-------------------|
| OQ-007 | Is a live 'scanner connected' light mandatory, or is 'last scan received' plus a daily test card acceptable?    | High         | BKL       | Phase 0           |
| OQ-023 | What computers do centers have (OS, age, browser, free USB ports, admin rights, ownership)?                     | High         | BKL       | Phase 0           |
| OQ-024 | What internet connection and power backup does each center have (ISP, outages, backup link, IPS/UPS/generator)? | High         | BKL       | Phase 0           |
| OQ-031 | Does BKL or the BRAC/Kumon group have a hosting policy; must data stay in Bangladesh?                           | Critical     | BKL       | End of design     |
| OQ-032 | Will the cloud account be in BKL's name with Nimikh as administrator, or re-billed by Nimikh?                   | Medium       | BKL       | Before pilot      |
| OQ-054 | When may maintenance be done (acceptable windows)?                                                              | Low          | BKL       | Before production |

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                           | **Sections cited**                                                                                                                                                                                                             |
|------------|----------------------------------------------------------------------------------------------------|-----------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                        | 2 Phase one scope                                                                                                                                                                                                              |
| Track 5    | Bangladesh Hardware, Scanner and Peripheral Research (Gemini, Prices verified 1 Dec 2026, 35 pp)   | 23-24, 24-25, 34-35                                       | OS hazards; Power; Request per center; Placement                                                                                                                                                                               |
| Track 6    | Bangladesh Infrastructure, Hosting, Database and Compliance Research (Gemini, 31 Mar 2026, 24 pp)  | 1, 2, 18-21                                               | Hosting; Cost scenarios; SQLite + PostgreSQL pattern; Connectivity                                                                                                                                                             |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 36-38                                                     | AC-10                                                                                                                                                                                                                          |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 25-26, 28-29                                              | Bangladesh; Tier 1 baseline                                                                                                                                                                                                    |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 1-2, 14-15, 21-22, 35-38                                  | Executive summary; Hosting; In-country options; Why not cloud-only; Handoff D; Device enrolment; Fleet view                                                                                                                    |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 16-19, 31-32, 39-42, 53-55                                | Controls 15, 19; No production data in test; Decision P; Workstation; Controls 24-25; Control 21; Control 22                                                                                                                   |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 9, 1-2, 15-17, 27-28, 28-30, 35-45                        | Executive summary; Scan timing; Scale not the driver; SCL-004; Compatibility matrix; Compatibility; Durability; SEC-008; Maintainability; MNT; OBS-003, OBS-004                                                                |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 40-42, 45-47                                              | Environments; Release gates                                                                                                                                                                                                    |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 6, 4-5, 6-7, 7-8, 9-10, 14-16, 22-23, 28-29, 34-36, 38-40 | 7 DB operations; 4 Environments; Environments, secrets; Local store; Recommendation 2; Hosting operations; Secrets; Access; Backup; TLS and DNS; 5 Deployment comparison; Pre-production tests; Release rules; Station updates |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 22-24, 25-26                                              | Readiness; Asset labels; Commissioning                                                                                                                                                                                         |
| Track 24   | Commercial Feasibility, Cost and Proposal Strategy (Claude, 1 Dec 2026 (prices checked), 48 pp)    | 6-9, 9-10, 10-11, 17-20, 25-26, 26-28, 28-30              | 5 Architecture; 6 Hosting; 6 Hosting prices; 17 Packages; 7 Database; 15 Infrastructure setup; Environments, CI/CD; 16 Recurring cloud                                                                                         |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 3, 4, 2-3                                                 | 6 Rules for the documents; C5 Architecture; G4 Hosting abroad; C4; C3 Size; C6; G4; 5 Open items                                                                                                                               |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                                                                     | **Source**                         |
|-------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                                                                | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                                                                 | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                                                             | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                                                              | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                                                                  | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                                                          | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                                                                 | Brief Part 7                       |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                                                           | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                                                              | Brief Part 7; Track 7 CF-01        |
| Scan event                          | Immutable record of one scan attempt (raw value, capture time, station, unique event ID, outcome).                                                                 | Track 9 p.3-6; Track 17 p.6-10     |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                                                                 | Track 9 p.24-26                    |
| Debounce                            | Capture-side suppression of the same code at the same station within about 2 seconds (provisional).                                                                | Track 9 BR-ATT-016; Track 25 s.3   |
| Arrival guard / Departure guard     | Minimum time after an arrival before a scan can count as departure (provisional 5 min) and time after a departure in which a scan is a repeat (provisional 2 min). | Track 9 BR-ATT-007, BR-ATT-010     |
| Day close                           | Point (provisional: local midnight) when open sessions become Incomplete and enter the review queue.                                                               | Track 9 BR-ATT-015                 |
| Scanning station                    | Child-facing kiosk: a Chromium browser app in full-screen kiosk mode on a center PC with a USB scanner.                                                            | Track 16 p.14; Track 13 p.1        |
| Virtual COM (VCP/CDC) mode          | Scanner mode that presents a serial port; with Web Serial in Chrome/Edge the app sees connect and disconnect events.                                               | Track 15 p.16-18; Track 25 C6      |
| Companion agent                     | Optional small local program that reports scanner presence and station health; built only if the pilot shows a need.                                               | Track 25 C5; Track 22 p.12-13      |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                                                        | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).                                                 | Track 22 p.34 (NIST)               |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                                                      | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                                                   | Track 16 p.17                      |
