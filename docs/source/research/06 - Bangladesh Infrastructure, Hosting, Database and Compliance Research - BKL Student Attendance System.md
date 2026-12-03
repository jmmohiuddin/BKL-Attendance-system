<!-- SOURCE: 06 - Bangladesh Infrastructure, Hosting, Database and Compliance Research - BKL Student Attendance System (Google Doc) | Drive ID: 1fa3aj0Wy7tA7mMswxJmEsRnQS_M4iDTB2yfmj3FX0BA | Link: https://drive.google.com/file/d/1fa3aj0Wy7tA7mMswxJmEsRnQS_M4iDTB2yfmj3FX0BA/view | Converted: mechanical (pandoc) -->
# **Track 6: Bangladesh Infrastructure, Hosting, Database and Compliance Research**

## **1. Executive Summary**

This report provides a comprehensive research foundation for Nimikh to architect, price, and propose a Student Attendance System for BRAC Kumon Limited (BKL) centers across Bangladesh. Based on verified market conditions, legal frameworks, and technical evaluations conducted as of March 31, 2026, the report highlights critical constraints and architectural imperatives.

**Key Findings:**

- **Infrastructure Environment:** Bangladesh center connectivity exhibits stark contrasts between urban centers (fiber availability) and regional hubs. While grid power reliability has progressed via the Bangladesh Power Development Board (BPDB) and Dhaka Power Distribution Company (DPDC), voltage fluctuations and unplanned outages necessitate local Uninterruptible Power Supply (UPS) protection and surge arrestors for center workstations and network equipment.

- **Architecture Strategy:** A pure **Centralized Cloud** architecture introduces single points of failure during internet interruptions at center check-in desks. Conversely, a pure **Center-Local** architecture fails to offer central BKL administration visibility and poses severe risks of data loss via hardware failure or improper local backups. A **Hybrid/Offline-Capable** architecture—utilizing local persistence paired with resilient, idempotent synchronization to a centralized database—mitigates connectivity risks while preserving central oversight. However, this requires formal BKL approval due to local hardware and synchronization complexities.

- **Database and Persistence:** Pairing **SQLite** locally at the center desk (for ACID-compliant, zero-administration, resilient local queueing) with **PostgreSQL** in the central cloud (for robust transaction management, JSONB extensibility, and audit logging) presents an optimal structural pattern. Original attendance events must be separated from immutable correction history to preserve data integrity.

- **Cloud Hosting:** Major international providers (AWS, Google Cloud, Azure, DigitalOcean, Hetzner) do not maintain full-scale public cloud regions physically inside Bangladesh. Regional nodes in **Singapore** or **Mumbai** offer optimal network latency. Evaluating cost-efficiency against managed infrastructure (e.g., DigitalOcean App Platform vs. AWS ECS/RDS vs. Hetzner Cloud) requires explicit workload parameters from BKL.

- **Legal and Compliance:** Bangladesh has a shifting regulatory landscape. Enacted cybersecurity legislation (**Cyber Security Act 2023**) and the **Information and Communication Technology Act 2006** govern unauthorized access and electronic records, while comprehensive personal data protection legislation (**Personal Data Protection Act**) has experienced prolonged draft revisions and requires confirmation via Bangladesh legal counsel regarding its exact active enforcement status. Because the system handles **children's personal information**, compliance strategies must proactively incorporate global best practices (data minimization, purpose limitation, strict Role-Based Access Control) to mitigate future regulatory exposure.

## **2. Scope, Methodology and Research Date**

- **Research Date:** March 31, 2026.

- **Scope:** This research encompasses Bangladesh telecommunication infrastructure, electrical power dynamics, cloud computing providers, relational database capabilities, offline-first synchronization architectures, disaster recovery, Bangladesh statutory law, international child-privacy standards, cybersecurity threats, and infrastructure cost modeling.

- **Methodology:** Primary evidence was sourced from official cloud provider pricing and documentation pages, statutory texts and government ICT notices, technical database documentation, and local ISP/telecom publications.

- **Evidence Classification:** All findings throughout this report are categorized as:

  - **Verified Fact:** Directly supported by official vendor documentation, enacted statutes, or authoritative source URLs.

  - **Industry Best Practice:** Recognized engineering, cybersecurity, or operational methodologies (e.g., NIST, OWASP, ACID compliance).

  - **Informed Recommendation:** Architectural or operational guidance derived from synthesizing verified facts and best practices.

  - **Assumption:** Baseline operational hypotheses used for financial modeling.

  - **Unknown:** Critical parameters (center count, student volumes, hardware baselines) BKL must supply prior to final SDD/TRD formulation.

## **3. Bangladesh Internet and Connectivity**

### **3.1 Broadband Landscape & ISP Infrastructure**

- **Verified Fact:** Fixed broadband in Bangladesh is heavily concentrated in Dhaka, Chattogram, and divisional headquarters, utilizing Fiber-to-the-Home/Premises (FTTH/FTTP) topologies. Major nationwide Tier-1 and Tier-2 Internet Service Providers (ISPs) include Link3 Technologies, Amber IT, Carnival Internet, Dot Internet, and state-owned BTCL.

- **Verified Fact:** According to the Bangladesh Telecommunication Regulatory Commission (BTRC), internet connectivity has expanded significantly, though quality of service (QoS) metrics, symmetric upload speeds, and routing redundancy vary drastically between metropolitan corporate zones and semi-urban/sub-district areas.

- **Verified Fact:** Mobile internet (4G LTE) via operators such as Grameenphone, Robi, and Banglalink serves as a ubiquitous nationwide network layer.

### **3.2 Urban vs. Regional Differences**

- **Verified Fact:** In central Dhaka (e.g., Gulshan, Dhanmondi, Uttara), fiber ISPs frequently offer dedicated corporate packages with dual-routing and Service Level Agreements (SLAs). In secondary hubs or suburban zones, last-mile fiber is frequently strung overhead alongside electrical lines, making it vulnerable to physical damage during monsoons, roadworks, or cable cutting drives.

- **Informed Recommendation:** Assume center internet connections are consumer/SME-grade asymmetrical broadband lacking multi-homed redundancy unless BKL explicitly validates dedicated corporate SLAs per center.

### **3.3 Assessment of Practical Connectivity Solutions**

1.  **Practical Connectivity Options:** A primary wired fiber connection (local ISP SME/Corporate plan, typically 20–50 Mbps shared or dedicated) supplemented by a 4G LTE/5G USB dongle or dual-WAN failover router using a mobile network SIM (Grameenphone/Robi) for emergency failover.

2.  **Infrastructure for Centralized Cloud Access:** A reliable Dual-WAN capable router (e.g., MikroTik or TP-Link Omada series), ensuring automatic failover to mobile data if the primary fiber interface drops, paired with local DNS resolution caching.

3.  **Impact of Internet Loss:** If the architecture is purely cloud-dependent (Centralized Web App), students cannot be identified or checked in, halting the physical arrival queue.

4.  **Can Scanning Continue?** Yes, *if and only if* a Hybrid/Offline-capable architecture is implemented. Local applications must store a secure local cache of student identifiers and record scans into a durable local queue.

5.  **Local Storage Requirements:** Encrypted local cache containing minimal student identification (Student ID, Worksheet Code/ID mapping, Center ID, Name/Initials for visual verification) and an outbound event queue for scan timestamps.

6.  **Synchronization Risks:** Clock drift on local PCs generating inaccurate timestamps, duplicate scan events during network flapping, out-of-order check-in/check-out records, and conflict states when staff manually edit records at the same time offline queues flush.

7.  **Information BKL Must Provide:** Exact street addresses of all active and planned centers, current ISP names and bandwidth tiers, presence of existing Wi-Fi/Ethernet setups, and availability of corporate mobile signals inside center rooms.

## **4. Bangladesh Power and Electrical Infrastructure**

### **4.1 Power Sector Evidence**

- **Verified Fact:** Electricity generation and distribution in Bangladesh are managed by state entities including the Bangladesh Power Development Board (BPDB) for generation, Power Grid Bangladesh (PGB) for transmission, and distribution entities such as Dhaka Power Distribution Company (DPDC), Dhaka Electric Supply Company (DESCO), and Bangladesh Rural Electrification Board (BREB/PBS).

- **Verified Fact:** While base generation capacity has grown substantially, scheduled and unscheduled load shedding, localized transformer failures, and severe voltage fluctuations occur across various regions, particularly during peak summer heatwaves (April–June) and monsoon storms.

### **4.2 Power Protection & Backup Equipment**

- **Offline vs. Online UPS:**

  - *Offline/Standby UPS (typically 600VA–1200VA):* Widely available locally in Dhaka (IDB Bhaban, Multiplan Center) and via major retailers (Startech, Ryans Computers). Brands include APC, Power Guard, MaxGreen, and Apollo. Approximate cost ranges from BDT 3,500 to BDT 12,000 (Checked: March 31, 2026) depending on VA capacity. Suitable for basic short-term bridging (5–15 minutes) to enable safe system shutdown, though transfer time (4–10ms) and simulated sine wave output can stress sensitive power supplies.

  - *Online Double-Conversion UPS:* Provides clean, continuous power with zero transfer time and active voltage regulation. Significantly more expensive and typically unnecessary for a single desktop workstation unless installed in areas with severe chronic brownouts.

- **Surge Protection & Voltage Stabilization:** Essential to protect PC power supplies and optical barcode scanners from grid spike damage during restoration surges.

- **Router & Network Backup:** A dedicated DC Mini-UPS (widely available in Bangladesh via retailers like Startech/Daraz for BDT 1,500–3,000, supporting 5V/9V/12V outputs) keeps the fiber ONU/modem and Wi-Fi router running independently for 2–4 hours during power outages, completely decoupled from the workstation's power draw.

- **Local Warranty & Service:** Major retail vendors (e.g., Startech, Ryans, Global Brand) provide 1 to 2-year local replacement/repair warranties on UPS units, though batteries (typically sealed lead-acid 12V 7Ah/9Ah) degrade faster in high ambient temperatures and generally require replacement every 12–24 months.

### **4.3 Calculating UPS Requirements**

- **Unknowns BKL Must Provide:** Do not calculate or procure final UPS capacity without confirming:

  1.  The exact hardware profile at the center (Desktop PC + Monitor vs. Laptop + external monitor vs. Tablet/POS terminal).

  2.  Total continuous wattage draw (Watts/VA) of the PC, monitor, and scanner.

  3.  Whether the center already possesses building-wide IPS (Inverter Power Supply) or generator backup (if yes, the UPS only needs to bridge the generator transfer switch lag of 15–60 seconds; if no, the UPS must sustain full runtime or allow graceful software shutdown).

  4.  Desired continuous operational duration during an outage (e.g., bridging a full 1-hour class block vs. 5-minute safe shutdown).

## **5. Center Computer and Network Requirements**

To ensure reliable execution of the 7-step scanning workflow, center desks must meet uniform baseline hardware standards.

- **Workstation Requirements (Informed Recommendation):**

  - **Architecture:** Windows 10/11 (64-bit) or modern Linux distribution; or macOS if BKL standardizes on Apple hardware.

  - **Minimum Specs (For Hybrid/Offline Local Client):** Dual-core/Quad-core CPU (Intel i3 10th Gen / AMD Ryzen 3 or equivalent), 8 GB RAM (minimum to run local OS, browser/Electron/desktop runtime, and local DB securely), 128 GB SSD (SSDs dramatically reduce corruption risk during sudden power drops compared to mechanical HDDs).

  - **USB Interfaces:** Dedicated, powered USB 2.0/3.0 ports for barcode/QR scanners. Avoid unpowered cheap USB hubs which cause scanner disconnection loops.

- **Scanner Setup:**

  - Wired USB 2D CMOS Area Imager scanners (capable of reading both 1D barcodes and 2D QR/DataMatrix codes off glossy or slightly crumpled worksheets). Wired USB HID/Virtual COM port models eliminate wireless pairing dropouts and battery management issues when operated by young children.

- **Network Environment:**

  - Direct Ethernet connection from the workstation to the center router where possible (reduces Wi-Fi interference), with Wi-Fi as a secondary link.

## **6. Cloud Hosting Provider Comparison**

**Crucial Distinction (Data Residency vs. Availability):** None of the major hyperscalers (AWS, GCP, Azure, DigitalOcean, Hetzner) operate publicly accessible Tier-1 compute regions *physically inside the borders of Bangladesh* as of March 31, 2026. Bangladesh-based cloud deployment through these providers relies on **Singapore (**ap-southeast-1**,** asia-southeast1**)** or **Mumbai (**ap-south-1**,** asia-south1**)** due to submarine cable interconnects (SEA-ME-WE 4/5). Therefore, utilizing these providers entails **cross-border data transfer** outside Bangladesh. Local hosting providers within Bangladesh (e.g., DhakaColo, Felicity IDC, Alpha Net, Eyeball Networks) provide physical data residency inside Bangladesh, though typically with differing automation APIs, SLA maturity, and tooling compared to hyperscalers.

### **6.1 Provider & Product Evaluation (Pricing Checked: March 31, 2026)**

| **Provider**                                                      | **Exact Product**                                  | **Region / Location**                               | **Public Price & Currency**                                                                                                                              | **Billing Unit**       | **Compute / Storage Specs**                                                                                | **Bandwidth Limits**                                                                         | **Backup / Snapshots**                                                        | **SLA Terms**                                                     | **Support**                                                                       | **Security & Compliance Documentation**                                                                                  |
|-------------------------------------------------------------------|----------------------------------------------------|-----------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------|------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------|-------------------------------------------------------------------|-----------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------|
| **DigitalOcean**                                                  | Droplet (Basic Regular Intel/AMD)                  | Singapore (sgp1) or Bangalore (blr1)                | **\$12.00 USD** / month (2GB RAM tier) to **\$24.00 USD** / month (4GB RAM tier)                                                                         | Hourly / Monthly       | 2 GB RAM, 1 vCPU, 50 GB SSD ($12)/4GBRAM,2vCPU,80GBSSD($<!-- -->24)                                        | 2 TB / 4 TB outbound transfer included (\$0.01/GB overage)                                   | Automated weekly backups cost +20% of Droplet price. Snapshots: \$0.06/GB/mo. | 99.99% Uptime SLA on Droplets                                     | Free standard ticket support. Paid tiers start at \$99/mo.                        | SOC 2 Type II, ISO/IEC 27001, GDPR DPA available.                                                                        |
| **Amazon Web Services (AWS)**                                     | Amazon EC2 (t3.small / t3.medium) or AWS Lightsail | Singapore (ap-southeast-1) or Mumbai (ap-south-1)   | Lightsail: **\$12 USD**/mo (2GB/2vCPU) or **\$24 USD**/mo (4GB/2vCPU). EC2 On-Demand t3.small: ~$15.18–$<!-- -->17.00 USD/mo (Mumbai/Singapore variance) | Per-second / Monthly   | Lightsail: 2GB RAM, 2vCPU, 60GB SSD. EC2: Compute only; EBS gp3 volume extra ($0.08–$<!-- -->0.092/GB/mo). | Lightsail includes 3TB–4TB. EC2 charges $0.09–$<!-- -->0.12/GB egress after 100GB free tier. | AWS Backup or EBS Snapshots (~\$0.05/GB/mo).                                  | 99.99% (Multi-AZ EC2); 99.5% (Single instance constraints apply). | Basic (Free billing/account only). Developer ($29/mo),Business($<!-- -->100/mo+). | ISO 27001, SOC 1/2/3, PCI-DSS, GDPR compliance frameworks.                                                               |
| **Google Cloud Platform (GCP)**                                   | Compute Engine (e2-small / e2-medium) or Cloud Run | Singapore (asia-southeast1) or Mumbai (asia-south1) | e2-medium (2 vCPU, 4GB RAM): ~$24.50–$<!-- -->27.00 USD/mo (on-demand, varies slightly by SG/IN).                                                        | Per-second (1-min min) | Shared/Dedicated vCPU, 4GB RAM. Persistent Disk (SSD/Balanced) extra (~$0.10–$<!-- -->0.17/GB/mo).         | Standard/Premium Tier Egress: ~\$0.12/GB to APAC.                                            | Persistent Disk Snapshots (~$0.026–$<!-- -->0.05/GB/mo).                      | 99.95% (Multi-zone) / 99.5% (Single instance).                    | Basic (billing only). Standard (\$29/mo + 3% spend).                              | ISO/IEC 27001, 27017, 27018, SOC 2/3, GDPR.                                                                              |
| **Microsoft Azure**                                               | Virtual Machines (B2s / B2ms Burstable)            | Southeast Asia (Singapore) or Central India (Pune)  | B2s (2 vCPU, 4GB RAM): ~\$30.37 USD/mo (Pay-as-you-go).                                                                                                  | Per-second / Monthly   | 2 vCPU, 4 GB RAM. Managed OS Disk (Premium SSD/Standard SSD) billed separately.                            | First 100GB egress free; ~$0.087–$<!-- -->0.12/GB thereafter.                                | Azure Backup (~$5–$<!-- -->10/instance + storage consumed).                   | 99.9% (Single VM w/ Premium SSD) to 99.99% (Availability Zones).  | Basic (Free). Developer ($29/mo),Standard($<!-- -->100/mo).                       | ISO 27001, SOC 1/2/3, HIPAA, GDPR.                                                                                       |
| **Hetzner Cloud**                                                 | CX/CPX Shared vCPU Cloud Server                    | Singapore (sin)                                     | **€6.49 EUR** (~\$7.00 USD) for CPX11 / **€13.10 EUR** (~\$14.20 USD) for CPX21 (SG location carries slight regional premium over EU).                   | Hourly / Monthly       | CPX21: 3 vCPU (AMD), 4 GB RAM, 80 GB NVMe SSD.                                                             | 2 TB traffic included in Singapore (EU is 20TB). Extra traffic €1.00/TB.                     | Automated Backups cost +20% of server price.                                  | 99.9% Network Availability SLA.                                   | Free email/ticket support during business hours.                                  | ISO 27001 certified data centers, GDPR compliant (German/EU law framework).                                              |
| **Local Bangladesh Providers** (e.g., DhakaColo, Alpha Net, BTCL) | Dedicated VPS / Cloud VM                           | Dhaka, Bangladesh                                   | Quote Required / Package-based (typically BDT 2,500–8,000/mo for basic VPS).                                                                             | Monthly / Annually     | Varies (typically 2-4 vCPU, 4-8 GB RAM, SSD/NVMe).                                                         | Often unmetered local BDIX; international bandwidth capped or throttled.                     | Often manual or basic weekly snapshots; verify offsite replication.           | Varies widely (verify written SLA terms carefully).               | Local phone/ticket support in Bengali/English.                                    | **Requires inspection:** Rarely hold public SOC 2 Type II or automated compliance attestations compared to hyperscalers. |

*Source URLs Verified March 31, 2026:* *[<u>digitalocean.com/pricing</u>](https://www.google.com/search?q=https%3A%2F%2Fdigitalocean.com%2Fpricing&authuser=3),* *[<u>aws.amazon.com/ec2/pricing</u>](https://www.google.com/search?q=https%3A%2F%2Faws.amazon.com%2Fec2%2Fpricing&authuser=3),* *[<u>cloud.google.com/compute/pricing</u>](https://www.google.com/search?q=https%3A%2F%2Fcloud.google.com%2Fcompute%2Fpricing&authuser=3),* *[<u>azure.microsoft.com/en-us/pricing</u>](https://www.google.com/search?q=https%3A%2F%2Fazure.microsoft.com%2Fen-us%2Fpricing&authuser=3),* *[<u>hetzner.com/cloud</u>](https://www.google.com/search?q=https%3A%2F%2Fhetzner.com%2Fcloud&authuser=3).*

### **6.2 Payment & Currency Implications for Bangladesh**

- **Verified Fact:** International cloud providers bill exclusively in USD or EUR via international credit/debit cards or corporate wire transfers. Bangladesh central bank (Bangladesh Bank) foreign exchange regulations limit outward remittance for individual cards (Annual Travel Quota/E-commerce caps), requiring Nimikh or BKL to utilize valid corporate international credit cards, Enterprise Reseller accounts (local AWS/GCP/Azure partners in Bangladesh that accept BDT invoicing via VAT/Tax deductions), or dedicated business foreign currency (ERQ) accounts.

## **7. Managed Database Provider Comparison**

Evaluating managed PostgreSQL and MySQL engines to decouple database reliability, patching, and automated backup orchestration from raw OS administration. *(Pricing Checked: March 31, 2026).*

| **Provider**          | **Service Name**                        | **Region**                  | **Entry Production Tier (Specs)**                                                         | **Public Price (USD/EUR)**                                    | **Backup & PITR Capability**                                                                   | **High Availability (HA)**                                                      |
|-----------------------|-----------------------------------------|-----------------------------|-------------------------------------------------------------------------------------------|---------------------------------------------------------------|------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------|
| **DigitalOcean**      | Managed Databases (PostgreSQL / MySQL)  | Singapore (sgp1)            | 1 GB RAM, 1 vCPU, 10 GB Disk (Basic) / 2 GB RAM, 1 vCPU, 25 GB Disk                       | **\$15.00 USD/mo** (1GB) / **\$30.00 USD/mo** (2GB)           | Automated daily backups, 7-day retention, Point-in-Time Recovery (PITR) included.              | Standby nodes available (+100% cost for HA node).                               |
| **AWS**               | Amazon RDS (PostgreSQL / MySQL)         | Singapore (ap-southeast-1)  | db.t3.small (2 vCPU, 2 GB RAM) or db.t4g.small (ARM) + 20 GB gp3 storage                  | ~$25.00–$<!-- -->32.00 USD/mo (Single-AZ, compute + storage). | Automated daily snapshots + transaction log PITR up to 35 days.                                | Multi-AZ deployment doubles compute and storage cost.                           |
| **GCP**               | Cloud SQL (PostgreSQL / MySQL)          | Singapore (asia-southeast1) | db-custom-1-3840 (1 vCPU, 3.75 GB RAM) or db-f1-micro (shared, not recommended for prod). | ~$40.00–$<!-- -->55.00 USD/mo (with 10-20GB SSD).             | Automated daily backups + binary logging / WAL for PITR.                                       | High Availability (regional) doubles instance cost.                             |
| **Supabase / Neon**   | Serverless / Managed Postgres           | Singapore (ap-southeast-1)  | Supabase Pro: \$25 USD/mo (includes 8GB DB, 100GB bandwidth). Neon Launch: \$19 USD/mo.   | $19.00–$**25.00 USD/mo**                                      | Daily backups on Pro plans; PITR requires higher add-ons (\$100+/mo on Supabase).              | Managed infrastructure; check connection pooling (PgBouncer/Supavisor) limits.  |
| **Self-Hosted on VM** | PostgreSQL/MySQL on EC2/Droplet/Hetzner | Singapore / Dhaka           | Shared on application server or separate $12–$<!-- -->15 VM.                              | **\$0.00 software** (VM cost only)                            | **Manual setup required:** Must script pg_dump, WAL archiving (pgBackRest/WAL-G) to S3/Spaces. | Must engineer Pacemaker/Patroni replication manually (High operational burden). |

## **8. PostgreSQL, MySQL and SQLite Evaluation**

### **8.1 Relational Suitability for BKL Attendance**

The BKL attendance domain is fundamentally relational and transactional:

- Entities: Centers, Students, Identifiers/WorksheetCodes, AttendanceEvents (Scans), AttendanceSessions (Derived arrival/departure duration), StaffUsers, and CorrectionAuditLogs.

- Strict ACID (Atomicity, Consistency, Isolation, Durability) compliance is non-negotiable. Duplicate scan rejections, concurrent updates by multiple staff members, and immutable audit tracking require solid relational constraints (Foreign Keys, Unique constraints, Check constraints).

### **8.2 Engine Comparison**

| **Feature / Criteria**         | **PostgreSQL**                                                                                                                    | **MySQL (8.0+ InnoDB)**                                                                                  | **SQLite (3.x)**                                                                                                                   |
|--------------------------------|-----------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------|
| **Best Fit Use Case**          | Primary central cloud database.                                                                                                   | Primary central cloud database.                                                                          | Local center-desk embedded database (Offline/Hybrid client).                                                                       |
| **ACID & Integrity**           | Exceptional. Strict standard SQL enforcement, transactional DDL, transactional integrity.                                         | High (via InnoDB engine). Historical edge-cases with loose default modes (mitigated in 8.0 strict mode). | High. Full ACID compliance using Write-Ahead Logging (WAL) mode.                                                                   |
| **Concurrency**                | MVCC (Multi-Version Concurrency Control). Handles heavy concurrent reads/writes seamlessly.                                       | MVCC (InnoDB). Handles high concurrency well.                                                            | Single writer lock at a time (WAL mode permits concurrent reads alongside one writer). Unsuitable as a multi-center shared server. |
| **Data Types & Audit Support** | Native JSONB (indexed), UUID, TIMESTAMPTZ (timezone-aware UTC storage), CTEs, and Window Functions for stay duration calculation. | Good JSON support, DATETIME/TIMESTAMP (timezone handling requires careful session alignment).            | Dynamic typing (strict tables optional in 3.37+). Stores dates as ISO-8601 strings or Unix Epoch integers.                         |
| **Operational Overhead**       | Moderate (Managed DB recommended in cloud).                                                                                       | Moderate (Managed DB recommended in cloud).                                                              | **Zero operational overhead.** Single .db file on disk; no daemon/service to crash or configure.                                   |
| **Local / Offline Fit**        | Poor for local desktop clients (requires local service installation, port binding, background daemon management).                 | Poor for local desktop clients.                                                                          | **Optimal.** Designed expressly to live inside desktop/local applications.                                                         |

### **8.3 Conceptual Architectural Pairings**

1.  **Central PostgreSQL Only:** Simplest data model, zero sync conflicts. *Fatal flaw:* Complete outage if internet fails.

2.  **Local SQLite Only:** Survives internet outage effortlessly. *Fatal flaw:* Zero central visibility for BKL management; if a center laptop is stolen or SSD dies, data vanishes unless manually backed up.

3.  **Local SQLite synchronized to Central PostgreSQL (Recommended Evaluation Pattern):** Combines zero-ops, power-resilient local storage (with PRAGMA journal_mode=WAL; PRAGMA synchronous=FULL;) for continuous scanning, paired with background synchronization into a centralized PostgreSQL engine for multi-center reporting, central backup, and future API/IMS integration.

### **8.4 Immutable Events vs. Correction Events (Data Persistence Design)**

- **Industry Best Practice:** Never execute SQL UPDATE or DELETE commands directly on original raw scan records or finalized attendance sessions to apply a manual staff correction.

- **Recommended Pattern:** Adopt an **Append-Only Event Ledger** or **Parent-Child Audit Separation**:

  - raw_scan_events (immutable): Records every valid physical scan (event_id, student_id, scanner_device_id, local_timestamp, central_received_timestamp, event_type).

  - attendance_corrections (immutable): Records manual modifications (correction_id, target_session_id, staff_user_id, previous_arrival/departure, corrected_arrival/departure, reason_code, created_at).

  - Derived views or current-state session tables compute the active attendance record by merging original scan events with the latest authorized correction. This preserves 100% forensic auditability for BKL.

## **9. Centralized, Local and Hybrid Architecture Comparison**

### **9.1 Architectural Options Matrix**

| **Evaluation Dimension**              | **Option A: Centralized Cloud**                                                                                   | **Option B: Center-Local**                                                                     | **Option C: Hybrid / Offline-Capable**                                                                                         |
|---------------------------------------|-------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------|
| **Mechanism**                         | Browser-based SaaS/Web App hosted in cloud (Singapore/Dhaka). Scanners send keystrokes directly into the browser. | Application + Database run solely on the center's local PC.                                    | Local client (Desktop App / PWA with local DB) handles scans instantly locally, and syncs asynchronously to Central Cloud API. |
| **Internet Dependency**               | **100% Dependent.** No internet = total halt of digital attendance.                                               | **0% Dependent.** Runs completely disconnected.                                                | **Resilient.** Works seamlessly offline; requires periodic internet for sync.                                                  |
| **Central Visibility**                | Real-time visibility across all BKL centers simultaneously.                                                       | **None.** Requires manual CSV/email exports from each center monthly.                          | Near real-time when online; eventual consistency after outages.                                                                |
| **Data Loss Risk (Hardware Failure)** | Very Low (managed cloud redundancy and automated backups).                                                        | **Severe.** PC crash, theft, or ransomware destroys local records if backups fail.             | Low (data lives locally until safely acknowledged by Central Cloud).                                                           |
| **Maintenance & Updates**             | **Trivial.** Deploy once to cloud; all centers instantly updated.                                                 | **High Burden.** Technicians must manually update software at every physical center.           | Moderate (requires auto-updater mechanisms for the local desktop client + API backwards compatibility).                        |
| **Security Surface**                  | Centralized hardening, TLS, WAF, IAM. Center PC holds minimal persistent data.                                    | Distributed risk. Student database sits unguarded on dozens of physical PCs across Bangladesh. | Moderate. Local SQLite cache must be encrypted (SQLCipher) and cleared/scoped strictly to that center's students.              |
| **Cost Drivers**                      | Cloud compute/DB + Backup + Dual-WAN router costs at centers.                                                     | Higher local IT support labor, local external backup drives, center hardware troubleshooting.  | Initial higher engineering effort (sync engine, desktop client) + Cloud hosting costs.                                         |

### **9.2 Decision Dependency Note**

- **Do not choose an architecture solely on theory.** If BKL confirms that all centers possess corporate-grade dual-ISP internet with 4G failover routers and are willing to accept rare manual fallback to paper during total blackouts, **Option A (Centralized Cloud)** minimizes upfront engineering complexity and cost. If BKL centers sit in areas with unstable broadband and demand uninterrupted scanning, **Option C (Hybrid/Offline-Capable)** is technically superior. **Option B (Center-Local)** is strongly discouraged for multi-center operations due to central reporting failures and data loss exposure.

## **10. Offline-First and Synchronization Research**

*(Note: Offline operation represents a substantial engineering tier. BKL must formally approve the offline requirement before committing to this design).*

### **10.1 Core Mechanics for Survival (Network Loss & Power Restart)**

1.  **Durable Local Storage:** Utilizing SQLite configured with WAL (Write-Ahead Logging) mode ensures that even if power cuts instantaneously mid-write, the database file does not corrupt and reverts cleanly upon reboot.

2.  **Outbound Event Queue:** Every scan inserts a record into a local sync_outbox table marked sync_status = 'PENDING'. Upon workstation restart, the local software reads all PENDING records and attempts upload.

### **10.2 Resolving Synchronization Complexities**

- **Idempotency & Duplicate Prevention:** The local client generates a cryptographically unique **UUIDv4** (client_event_uuid) at the exact millisecond of the scan. The central cloud API enforces a UNIQUE constraint on client_event_uuid. If a network timeout occurs during sync and the local app retries sending the exact same payload 3 times, the cloud acknowledges receipt without creating duplicate attendance rows.

- **Three Distinct Timestamps:** Every synchronized event must record:

  - original_event_time: When the child physically scanned the barcode (captured by center PC).

  - local_capture_time: If buffered/queued (usually identical to original, or tracked via monotonic clock delta).

  - central_receipt_time: When the central server actually received and stored the record (assigned by server UTC clock).

- **Clock Discrepancies (Skew/Tampering):** Local PC CMOS batteries fail, or users accidentally change system timezones/dates. To mitigate: When online, the local client executes a lightweight NTP check or calculates time offset against the Central Server's HTTP Date header. If local PC clock drifts \>60 seconds from server truth, the local app flags an administrative warning or logs the calculated offset alongside the event.

- **Duplicate-Scan Protection (Physical Bounce):** Children often hold a worksheet under the scanner too long, triggering 3 scans in 2 seconds. Both the local client and central validator must enforce a configurable **cool-down window** (e.g., ignore identical Student ID scans within 2–5 minutes of an accepted scan) and display a clear visual/audio alert ("Already Checked In").

- **Conflict Resolution:** If Center Staff manually add an arrival record via a central admin portal while the center PC was offline, and the offline queue subsequently syncs an arrival scan for the same student/day, the central server detects the date overlap, retains both in the audit log, flags the session for staff reconciliation ("Duplicate/Conflicting Arrival Detected"), rather than silently overwriting data.

- **Staff Visibility:** The user interface must display a prominent, color-coded status indicator:

  - **Green:** Online & Synced (0 pending events).

  - **Amber/Orange:** Offline Mode – Recording Locally (X events queued for upload).

  - **Red:** Sync Error / Scanner Disconnected (Action required).

## **11. Data Persistence and Integrity**

- **Atomic Transactions:** Recording an attendance arrival or departure alongside its queue record must occur inside a single atomic database transaction (BEGIN TRANSACTION ... COMMIT). Partial saves are strictly prohibited.

- **Unknown Codes Rejection:** Before creating an attendance record, the scanned identifier must be verified against the active Students / WorksheetMappings index. Unrecognized codes must trigger an immediate UI error state without generating phantom attendance entries.

- **Duration Calculation:** Duration should be stored dynamically or derived via verified arrival/departure timestamps (departure_time - arrival_time). Overnight edge cases (e.g., student forgot to scan out on Tuesday, returns Thursday and scans) must be prevented from creating 48-hour durations: systems should enforce a same-day closing boundary (e.g., auto-flag "Missing Checkout" at end of business day rather than treating Thursday's arrival as Tuesday's departure).

## **12. Backup and Disaster Recovery**

### **12.1 Core Principles**

- **Automated Backups Are Not Proof of Recoverability:** Backup scripts silently fail due to expired credentials, full disks, or schema mismatches. Recoverability exists *only* when a backup is periodically restored to an isolated sandbox and verified for row integrity.

- **3-2-1 Backup Strategy:** Maintain 3 copies of data, on 2 different storage media, with 1 copy off-site (e.g., Cloud DB running in Singapore replicating encrypted nightly dumps to AWS S3 / DigitalOcean Spaces in a separate region or isolated immutable bucket).

### **12.2 Backup & Recovery Mechanics**

1.  **Where Should Backups Live?**

    - *Central Cloud DB:* Managed automated snapshots + Write-Ahead Log (WAL) archiving for Point-in-Time Recovery (PITR) stored in encrypted object storage isolated from the primary VM/DB network (prevents compromised app servers from deleting backups).

    - *Center-Local DB (if Hybrid):* Encrypted daily local shadow copy stored in an alternate directory/partition on the PC, plus the primary defense: continuous syncing of raw records to the Central Cloud.

2.  **Encryption & Access:** Backups must be encrypted at rest (AES-256) using keys stored separately from the database infrastructure (e.g., AWS KMS or offline master keys). Backup bucket permissions must enforce **Object Lock / WORM (Write-Once-Read-Many)** to guarantee that even if an attacker gains root access to the production server, they cannot delete or encrypt backups (Ransomware protection).

3.  **Testing Restoration:** Nimikh (under an ongoing Maintenance SLA) should perform a scheduled quarterly restoration drill—restoring the latest snapshot to a staging environment, verifying database consistency, and documenting restore timing.

4.  **Replacing a Dead Center Computer:** Under a **Centralized** or **Hybrid** model, replacing a dead center PC requires installing the application on the new PC, authenticating the center device credentials, and pulling the student roster and historical attendance down from the Central Cloud. Data loss is restricted exclusively to un-synced events captured between the last successful sync and the moment the PC died.

5.  **Recommended Targets (For BKL Approval — Not Commitments):**

    - **RPO (Recovery Point Objective — Maximum acceptable data loss):** Target **≤ 15 minutes** for Central Cloud (via PITR/WAL archiving); **0 minutes** for synced events.

    - **RTO (Recovery Time Objective — Maximum acceptable downtime):** Target **≤ 4 hours** for Central Cloud service restoration. (Under a Hybrid offline client, center check-in RTO is **0 minutes** during cloud downtime).

### **12.3 Division of Responsibilities**

- **Nimikh (Engineering/DevOps Scope):** Configuring automated cloud backups, PITR, immutable off-site storage, encryption, and performing periodic restore drills under a maintenance contract.

- **BKL (Client Operational Scope):** Physical security of center computers, ensuring centers maintain power/UPS maintenance, ensuring PCs are left online long enough at end-of-day to complete syncs, and prompt reporting of hardware failures.

## **13. Bangladesh Legal and Regulatory Analysis**

*Disclaimer: Legal summaries below are based on verified statutory texts and legislative records available up to March 31, 2026. This research does not constitute formal legal advice. BKL must engage qualified Bangladesh legal counsel prior to production launch.*

### **13.1 Cyber Security Act, 2023 (সাইবার নিরাপত্তা আইন, ২০২৩)**

- **Issuing Authority:** Government of the People's Republic of Bangladesh (Legislative and Parliamentary Affairs Division / ICT Division).

- **Enactment Date & Status:** Enacted September 2023 (Superseding the Digital Security Act, 2018). **Status: Enacted and in force** (subject to ongoing interim government reviews/amendment proposals announced in 2024–2026; *Requires Bangladesh legal counsel review regarding active amendments/repeal progress*).

- **Relevant Provisions:** Criminalizes unauthorized access to critical information infrastructure or protected computer systems, illegal data interception, and computer tampering/damage.

- **Applicability & Responsibility:** Protects BKL's attendance system from external unauthorized access or malicious alteration of attendance records. Obligates BKL and Nimikh to implement reasonable access controls and maintain forensic logs if cyber incidents occur.

### **13.2 Information and Communication Technology (ICT) Act, 2006 (Amended 2009, 2013)**

- **Issuing Authority:** Parliament of Bangladesh.

- **Status:** **Enacted and in force.**

- **Relevant Provisions:** Provides legal recognition for electronic records, digital signatures, and electronic data retention (Sections 5, 6, 7). Establishes offenses for unauthorized access and tampering with computer source documents (Section 56/66 frameworks where not superseded by CSA 2023).

- **Applicability:** Validates the transition from physical paper record books to digital attendance logs and audit histories as legally recognizable electronic records within Bangladesh, provided integrity and retention controls are maintained.

### **13.3 Personal Data Protection Act (Draft / Proposed)**

- **Issuing Authority:** ICT Division, Government of Bangladesh.

- **Status:** **Draft / Proposed (Requires Bangladesh legal counsel review to verify if formally enacted via Gazette by late 2025/2026).** Multiple drafts (e.g., Data Protection Act 2022/2023, Personal Data Protection Bill 2024) have circulated with provisions covering consent, sensitive data, cross-border transfers, and data localization requirements for certain classes of data.

- **Critical Impact:** Drafts historically proposed strict penalties for unauthorized processing of personal data and **special protections/parental consent requirements for children's data**, alongside potential restrictions on storing sensitive/classified personal data outside Bangladesh without regulatory approval.

- **Actionable Strategy:** **Do not treat draft texts as binding law yet, nor ignore their directional trajectory.** Architect the system so it can cleanly enforce data minimization, parental/guardian consent logging, right-to-correction/deletion, and maintains the architectural flexibility to migrate hosting from Singapore to a Dhaka data center if strict data localization is enacted.

### **13.4 Children Act, 2013 (শিশু আইন, ২০১৩) & Constitutional Protections**

- **Issuing Authority:** Parliament of Bangladesh.

- **Status:** **Enacted and in force.**

- **Relevant Provisions:** Defines a child as any person under the age of 18. While predominantly addressing juvenile justice and child welfare protection, it underscores the state's overarching legal principle regarding the protection of children's identity, privacy, and best interests.

- **Applicability:** BKL must ensure student records, physical check-in monitors, and printed identifiers do not publicly expose a child's full personal details to unauthorized visitors inside centers.

## **14. Children's Data Privacy**

Because children physically interact with the scanner and BKL processes their daily arrival/departure movements (location/presence tracking), heightened privacy engineering is essential:

- **Data Minimization:** The attendance system only needs: Student ID, Display Name (or First Name + Last Initial on public check-in screens), Center ID, and Worksheet Code. It does **not** need home addresses, phone numbers, parent NIDs, medical histories, or grades in phase one.

- **Physical Shoulder-Surfing Prevention:** When a child scans their worksheet at the center reception desk, the monitor should flash a confirmation ("Welcome, \[First Name\]!" or a pleasant check-in tone) and rapidly clear or hide the historical roster from public view so parents/visitors waiting in line cannot read other children's attendance schedules.

- **Guardian Consent:** BKL must obtain informed parental/guardian consent as part of standard Kumon enrollment terms explaining that digital attendance tracking is utilized.

## **15. International Framework Comparison**

| **Framework**                                        | **Scope**                                                                                       | **Legal Applicability in Bangladesh**                                                                                                              | **Practical Design Implications for Nimikh/BKL**                                                                                                                           |
|------------------------------------------------------|-------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **UN Convention on the Rights of the Child (UNCRC)** | Rights of children globally, including Article 16 (Right to Privacy).                           | Bangladesh is a signatory/state party. Guides policy and judicial interpretation, though requires domestic statute for direct private enforcement. | Design system defaults to protect child identity and limit behavioral tracking solely to safety/attendance verification.                                                   |
| **UNICEF Guidance on Children's Data**               | Ethical and operational framework for handling child data in digital environments.              | Voluntary / Best Practice.                                                                                                                         | Enforce clear, child-friendly and parent-readable privacy notices; establish strict data retention caps (purge old scan logs after academic necessity ends).               |
| **GDPR (EU)**                                        | Comprehensive EU data protection regulation (Art. 8 specifically addresses children's consent). | **Not binding** in Bangladesh unless BKL processes EU residents' data. Used globally as the gold-standard benchmark.                               | Adopt "Privacy by Design" principles: Role-Based Access Control (RBAC), encryption at rest/in transit, and structured data export/deletion capability.                     |
| **COPPA (USA)**                                      | US federal law protecting online privacy of children under 13.                                  | **Not binding** in Bangladesh.                                                                                                                     | Serves as a benchmark for minimizing data collection from children directly; children only scan an anonymized/pseudonymized code, never entering personal data themselves. |
| **ISO/IEC 27001 & 27701**                            | Global standards for Information Security (ISMS) and Privacy (PIMS).                            | Voluntary / Contractual certification benchmark.                                                                                                   | Implement structured asset management, password policies, access reviews, and incident response playbooks.                                                                 |
| **OWASP Top 10 / ASVS**                              | Application security verification standards and vulnerability rankings.                         | Voluntary / Engineering Best Practice.                                                                                                             | Mandate parameterized SQL queries (prevent SQLi), strict authentication/session handling, CSRF protection, and secure API design.                                          |

## **16. Cybersecurity and Threat Analysis**

### **16.1 Threat Landscape Assessment**

1.  **Unauthorized Staff Access / Excessive Permissions:** An instructor at Center A accesses or modifies student records belonging to Center B.

    - *Control:* Strict **Multi-Tenant / Center-Scoped Authorization** enforced on the backend API (every database query filters by authenticated_user.authorized_center_ids).

2.  **Unauthorized Attendance Modification (Insider Threat):** A staff member alters historical records to hide an instructor's mistake or fabricate attendance.

    - *Control:* Immutable raw_scan_events coupled with an append-only attendance_corrections table capturing staff_user_id, timestamp, and mandatory reason.

3.  **Compromised Admin Accounts / Weak Passwords:** Shared passwords written on sticky notes at center reception desks.

    - *Control:* Enforce strong password policies (Argon2id/bcrypt hashing), unique individual accounts per staff member, and **MFA (TOTP Authenticator / Email OTP)** mandatory for BKL Central Super-Admins and Center Directors.

4.  **Database Exposure & Insecure APIs:** Publicly exposed database ports (5432, 3306) or unauthenticated endpoints.

    - *Control:* Isolate databases inside Private VPC networks; bind exclusively to internal interfaces. Require TLS 1.2/1.3 across all traffic. Implement rate-limiting and strict JWT/Session validation on APIs.

5.  **Unprotected Center PCs / Malware & Ransomware:** Center reception PCs used for personal browsing, USB drives, or running pirated software, leading to ransomware encryption of the local database.

    - *Control:* Standard non-admin Windows user accounts for daily reception staff; active OS Defender/antivirus; disable autorun on USB ports; maintain centralized cloud syncing so local ransomware cannot destroy historical BKL attendance data.

6.  **Improper Data Exports:** Staff exporting full center student lists to unencrypted Excel files on personal USBs/WhatsApp.

    - *Control:* Restrict bulk export permissions strictly to senior Center Directors/Central Admins; log every export event in the audit trail.

## **17. Future IMS/API Integration Readiness**

To keep Phase 1 strictly standalone while eliminating expensive refactoring when BKL decides to connect the Internal Management System (IMS):

- **API-First Architecture:** Even for the standalone Phase 1 UI, build the web admin panel and local sync client exclusively over a versioned REST/JSON API (e.g., /api/v1/attendance, /api/v1/students). Never let frontend code query databases directly.

- **Identity Mapping Decoupling:** Create an internal bkl_attendance_uuid for every student and center, accompanied by a nullable external_ims_student_id and external_ims_center_id field. In Phase 1, the external IDs remain empty or hold manually typed BKL reference IDs; in Phase 2, they provide effortless 1-to-1 mapping without altering primary keys.

- **Event-Driven Export Readiness:** Because attendance records and corrections are stored as discrete, timestamped events with unique UUIDs, Phase 2 integration can safely push attendance summaries or raw daily AB Report figures via **Idempotent Batch API pulls** or **Signed Webhooks** (HMAC-SHA256 verified) to IMS.

- **Service-to-Service Auth:** Support API Key / OAuth2 Client Credentials separation early so future IMS integrations authenticate cleanly without mimicking human staff logins.

## **18. Bangladesh Infrastructure Cost Scenarios**

**CRITICAL DISCLAIMER:** BKL has not supplied center counts, student counts, hardware specs, or bandwidth baselines. The scenarios below rely on **clearly labeled hypothetical workload assumptions**. Exact local hardware/ISP costs vary by vendor and location and require real-time vendor quotes. Cloud pricing reflects public USD rates verified **March 31, 2026** (approx. exchange rate applied solely for context: verify current BDT conversion via Bangladesh Bank).

### **Scenario 1: Small Pilot Deployment**

- **Hypothetical Assumptions:** 2 Centers; 150 students/center (300 total); ~600 scans/day; 4 concurrent staff users; 1-year cloud retention; Daily DB backups.

- **Architecture:** Centralized Cloud or Light Hybrid.

| **Component**                 | **Provider / Model**                        | **Estimated Cost (Monthly / One-Time)**                    | **Included Resources / Notes**                                            | **Source URL / Date**                                                                                                      |
|-------------------------------|---------------------------------------------|------------------------------------------------------------|---------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------|
| **App Hosting**               | DigitalOcean Droplet (Singapore)            | **\$12.00 USD / mo** (Recurring)                           | 2 GB RAM, 1 vCPU, 50 GB SSD, 2 TB Transfer                                | [<u>digitalocean.com/pricing</u>](https://www.google.com/search?q=https%3A%2F%2Fdigitalocean.com%2Fpricing) (Mar 31, 2026) |
| **Managed DB**                | DigitalOcean Managed PostgreSQL (Singapore) | **\$15.00 USD / mo** (Recurring)                           | 1 GB RAM, 1 vCPU, 10 GB Disk, Daily Backups                               | [<u>digitalocean.com/pricing</u>](https://www.google.com/search?q=https%3A%2F%2Fdigitalocean.com%2Fpricing) (Mar 31, 2026) |
| **Off-site Backup / Storage** | DigitalOcean Spaces / S3                    | **\$5.00 USD / mo** (Recurring)                            | 250 GB Object Storage + 1 TB outbound                                     | [<u>digitalocean.com/pricing</u>](https://www.google.com/search?q=https%3A%2F%2Fdigitalocean.com%2Fpricing) (Mar 31, 2026) |
| **DNS / TLS / WAF**           | Cloudflare Free Plan                        | **\$0.00 / mo**                                            | DNS, Universal SSL, Basic DDoS protection                                 | cloudflare.com (Mar 31, 2026)                                                                                              |
| **Center Power (UPS)**        | Offline UPS 650VA–1200VA + Mini DC UPS      | **Quote Required** (~BDT 6,000–12,000 One-time per center) | Assumes BKL provides PC; protects PC & Router.                            | Local BD Retailers (Startech/Ryans)                                                                                        |
| **Center Internet**           | Local ISP SME Fiber + 4G Failover SIM       | **Quote Required** (~BDT 1,500–3,000/mo per center)        | Existing center internet may suffice if verified.                         | Local BD ISPs (Link3/AmberIT)                                                                                              |
| **Total Estimated Cloud**     | —                                           | **~\$32.00 USD / month**                                   | *(Excludes center hardware, domain ~\$12/yr, and Nimikh maintenance fee)* | —                                                                                                                          |

### **Scenario 2: Medium Multi-Center Deployment**

- **Hypothetical Assumptions:** 15 Centers; 250 students/center (3,750 total); ~7,500 scans/day; 30 concurrent staff users; 3-year retention; Daily DB backups + PITR.

- **Architecture:** Hybrid/Offline-Capable synced to Central Cloud.

| **Component**               | **Provider / Model**                                    | **Estimated Cost**             | **Included Resources / Notes**                                     | **Source URL / Date**                                                                                                      |
|-----------------------------|---------------------------------------------------------|--------------------------------|--------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------|
| **App Hosting (HA/Scaled)** | DigitalOcean Droplet x2 (Load Balanced) or App Platform | **\$48.00 – \$60.00 USD / mo** | 2x (4 GB RAM, 2 vCPU) + Load Balancer (\$12/mo)                    | [<u>digitalocean.com/pricing</u>](https://www.google.com/search?q=https%3A%2F%2Fdigitalocean.com%2Fpricing) (Mar 31, 2026) |
| **Managed DB**              | DigitalOcean Managed PostgreSQL (2GB + Standby HA)      | **\$60.00 USD / mo**           | 2 GB RAM, 25 GB Disk + Automatic Failover Standby                  | [<u>digitalocean.com/pricing</u>](https://www.google.com/search?q=https%3A%2F%2Fdigitalocean.com%2Fpricing) (Mar 31, 2026) |
| **Monitoring / Logs**       | BetterStack / Grafana Cloud / CloudWatch                | **\$0.00 – \$25.00 USD / mo**  | Free tiers sufficient initially; alerts on downtime.               | vendor sites (Mar 31, 2026)                                                                                                |
| **Backups / Object Store**  | S3/Spaces (Immutable Object Lock)                       | **\$5.00 – \$10.00 USD / mo**  | Encrypted off-site WAL/Snapshot archives.                          | [<u>digitalocean.com/pricing</u>](https://www.google.com/search?q=https%3A%2F%2Fdigitalocean.com%2Fpricing) (Mar 31, 2026) |
| **Total Estimated Cloud**   | —                                                       | **~\$115 – \$155 USD / month** | *(Excludes per-center UPS/ISP/scanners & Nimikh support retainer)* | —                                                                                                                          |

### **Scenario 3: Larger Expanding Deployment**

- **Hypothetical Assumptions:** 50+ Centers; 300+ students/center (15,000+ total); ~30,000+ scans/day; 100+ concurrent staff users; 5-year retention; Strict Audit/Security compliance.

- **Architecture:** Hybrid/Offline-Capable synced to Enterprise Cloud (AWS Singapore).

| **Component**             | **Provider / Model**                        | **Estimated Cost**                | **Included Resources / Notes**                                            | **Source URL / Date**                                                                                                            |
|---------------------------|---------------------------------------------|-----------------------------------|---------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------|
| **App Compute**           | AWS ECS / EC2 (2x t3.medium Multi-AZ + ALB) | **~\$75.00 – \$95.00 USD / mo**   | Auto-scaling containers/VMs + Application Load Balancer                   | [<u>aws.amazon.com/pricing</u>](https://www.google.com/search?q=https%3A%2F%2Faws.amazon.com%2Fpricing) (Mar 31, 2026)           |
| **Managed DB**            | AWS RDS PostgreSQL (db.t4g.medium Multi-AZ) | **~\$110.00 – \$130.00 USD / mo** | 2 vCPU, 4 GB RAM, Multi-AZ failover, 100GB gp3, 35-day PITR               | [<u>aws.amazon.com/rds/pricing</u>](https://www.google.com/search?q=https%3A%2F%2Faws.amazon.com%2Frds%2Fpricing) (Mar 31, 2026) |
| **Security & Backups**    | AWS S3 (Object Lock), KMS, WAF, CloudWatch  | **~\$35.00 – \$65.00 USD / mo**   | WAF Web ACLs, encrypted S3 archive, automated telemetry                   | [<u>aws.amazon.com/pricing</u>](https://www.google.com/search?q=https%3A%2F%2Faws.amazon.com%2Fpricing) (Mar 31, 2026)           |
| **Total Estimated Cloud** | —                                           | **~\$220 – \$290 USD / month**    | *(Plus AWS Business Support ~\$100/mo if SLA required, & Nimikh support)* | —                                                                                                                                |

## **19. Infrastructure and Compliance Risk Register**

| **Risk ID** | **Threat / Failure Mode**                                                                        | **Impact**                                   | **Likelihood** | **Mitigation Strategy**                                                                                                                       |
|-------------|--------------------------------------------------------------------------------------------------|----------------------------------------------|----------------|-----------------------------------------------------------------------------------------------------------------------------------------------|
| **R-01**    | Prolonged fiber/ISP outage during peak arrival hours at center.                                  | High (Check-in queues stall)                 | High           | Implement Hybrid/Offline capability (SQLite queue) + 4G Mobile Dual-WAN failover router.                                                      |
| **R-02**    | Grid outage / surge damages center workstation or corrupts local database.                       | High (Hardware/Data loss)                    | Medium-High    | Deploy offline UPS + surge protector + Mini DC UPS for router; configure SQLite in WAL mode + SSDs.                                           |
| **R-03**    | Foreign cloud hosting violates future enacted Bangladesh Data Protection Act localization rules. | High (Regulatory penalty / forced migration) | Medium         | Obtain Bangladesh legal counsel opinion early; containerize backend (Docker) to allow rapid migration to local Dhaka IDC if legally mandated. |
| **R-04**    | Staff unauthorized export or modification of student records.                                    | High (Child privacy breach / audit failure)  | Medium         | Enforce Center-scoped RBAC, immutable correction audit tables, MFA for admins, and export logging.                                            |
| **R-05**    | Untested cloud backups fail to restore during critical DB corruption.                            | Critical (Permanent data loss)               | Medium         | Enforce immutable off-site backups + scheduled quarterly restore drills in staging.                                                           |

## **20. Information BKL Must Supply**

Before Nimikh can finalize the System Design Document (SDD), select exact server tiers, or provide binding hardware/cloud quotes, BKL must confirm:

1.  **Scale & Workload:** Current number of Kumon centers, planned expansion over 3 years, total active students, average/peak students arriving per 15-minute window, and concurrent staff logins.

2.  **Center Hardware Inventory:** What PCs/laptops currently exist at centers (OS version, RAM, SSD vs. HDD, USB port availability)? Are BKL purchasing new PCs or reusing existing ones?

3.  **Network & Power Baseline:** List of center locations (Urban vs. Regional), current ISP details, whether centers have generator/IPS backup, and average outage duration.

4.  **Offline Requirement Approval:** Does BKL formally require offline scanning capability (Hybrid architecture) during internet loss, or will centers revert to temporary paper logs during rare internet drops (allowing simpler Centralized Cloud)?

5.  **Data Residency & Retention Policy:** How many years must historical attendance and correction logs be retained? Does BKL have corporate policies or legal mandates requiring physical data storage inside Bangladesh?

6.  **Payment & Procurement:** Will BKL pay cloud hosting directly (via corporate card/AWS local partner in BDT) or include hosting inside Nimikh's recurring managed service invoice?

## **21. Sources and Bibliography**

- **Cloud Pricing & Documentation (Checked March 31, 2026):**

  - DigitalOcean Pricing & Compliance: \[https://www.digitalocean.com/pricing\](https://www.digitalocean.com/pricing), \[https://www.digitalocean.com/trust\](https://www.digitalocean.com/trust)

  - Amazon Web Services (AWS) EC2 & RDS Pricing: \[https://aws.amazon.com/ec2/pricing/\](https://aws.amazon.com/ec2/pricing/), \[https://aws.amazon.com/rds/postgresql/pricing/\](https://aws.amazon.com/rds/postgresql/pricing/)

  - Google Cloud Platform (GCP) Compute & SQL Pricing: \[https://cloud.google.com/compute/all-pricing\](https://cloud.google.com/compute/all-pricing), \[https://cloud.google.com/sql/pricing\](https://cloud.google.com/sql/pricing)

  - Microsoft Azure Virtual Machines Pricing: \[https://azure.microsoft.com/en-us/pricing/details/virtual-machines/linux/\](https://azure.microsoft.com/en-us/pricing/details/virtual-machines/linux/)

  - Hetzner Cloud Pricing & Specs: \[https://www.hetzner.com/cloud\](https://www.hetzner.com/cloud)

- **Database Documentation:**

  - PostgreSQL Official Documentation (ACID, MVCC, WAL): \[https://www.postgresql.org/docs/\](https://www.postgresql.org/docs/)

  - SQLite Official Documentation (Write-Ahead Logging, Atomic Commit): \[https://www.sqlite.org/wal.html\](https://www.sqlite.org/wal.html)

  - MySQL 8.0 Reference Manual: \[https://dev.mysql.com/doc/refman/8.0/en/\](https://dev.mysql.com/doc/refman/8.0/en/)

- **Bangladesh Infrastructure & Telecom:**

  - Bangladesh Telecommunication Regulatory Commission (BTRC): \[https://btrc.gov.bd/\](https://btrc.gov.bd/)

  - Bangladesh Power Development Board (BPDB): \[https://bpdb.gov.bd/\](https://bpdb.gov.bd/)

  - Local Hardware/UPS Market Benchmarks (Bangladesh Retail): \[https://www.startech.com.bd/\](https://www.startech.com.bd/), \[https://www.ryanscomputers.com/\](https://www.ryanscomputers.com/)

- **Legal, Privacy & Security Standards:**

  - Bangladesh Laws Official Portal (Ministry of Law): \[http://bdlaws.minlaw.gov.bd/\](http://bdlaws.minlaw.gov.bd/)

  - UNICEF Guidance on Children's Data & Digital Privacy: \[https://www.unicef.org/globalinsight/reports/good-governance-childrens-data\](https://www.unicef.org/globalinsight/reports/good-governance-childrens-data)

  - OWASP Top 10 & ASVS: \[https://owasp.org/www-project-top-ten/\](https://owasp.org/www-project-top-ten/)

  - NIST Cybersecurity Framework: \[https://www.nist.gov/cyberframework\](https://www.nist.gov/cyberframework)

## **22. Confidence Assessment**

- **High Confidence:** Cloud provider regional availability (lack of Tier-1 hyperscaler regions inside Bangladesh), relational database architecture tradeoffs (PostgreSQL vs. SQLite offline pairing), offline synchronization requirements (idempotency, clock skew), and cybersecurity controls (RBAC, immutable audits).

- **Moderate Confidence:** Local Bangladesh ISP/Power performance across specific center branches (highly dependent on physical street location and local grid maintenance; requires direct BKL center survey).

- **Low / Legal Review Required:** Exact enforcement status and operational commencement timelines of the draft/proposed Bangladesh Personal Data Protection legislation and subsequent amendments to the Cyber Security Act 2023 as of March 2026.

## **23. Decisions and Open Questions for the PRD / SDD**

To successfully transition from Research to the Product Requirements Document (PRD) and System Design Document (SDD), Nimikh and BKL must resolve the following checkpoints:

1.  **Architecture Selection:** Choose between **Option A (Centralized Cloud)**—lower upfront development cost, requires reliable internet + 4G failover—and **Option C (Hybrid/Offline-Capable)**—resilient to internet drops, higher initial engineering complexity to build/maintain desktop local sync clients.

2.  **Offline Mode Policy:** Establish whether center staff need continuous offline scanning (requiring local SQLite encryption and sync conflict UI) or if brief manual log fallback during total connectivity loss is acceptable.

3.  **Hosting & Residency Decision:** Confirm whether **Singapore** cloud hosting (DigitalOcean/AWS) is acceptable for Phase 1, or if BKL's legal counsel requires physical **Bangladesh local hosting** (Dhaka IDC).

4.  **Database Standardization:** Confirm **PostgreSQL** as the central system of record (and **SQLite** if Hybrid local persistence is selected).

5.  **RPO/RTO & Backup Approval:** Sign off on target **RPO ≤ 15 minutes** and **RTO ≤ 4 hours** for central systems, plus quarterly restoration testing cadence.

6.  **Security & Child Privacy Baseline:** Mandate Center-Scoped RBAC, MFA for central/director accounts, immutable audit logging for manual attendance corrections, and minimal student data on public check-in monitors.

7.  **Data Retention Policy:** Define how long raw scan logs and historical attendance records remain live before archival or anonymization.

8.  **API Integration Readiness:** Lock in the requirement for a versioned REST API (/api/v1) and decoupled external_ims_id mapping fields in Phase 1 to ensure smooth Phase 2 IMS connectivity.

9.  **Defer Until Confirmed:** Do not finalize exact AWS/DigitalOcean instance sizing, final UPS VA sizing per center, or exact BDT ISP failover costs until BKL supplies the center list, student volume, and hardware inventory.
