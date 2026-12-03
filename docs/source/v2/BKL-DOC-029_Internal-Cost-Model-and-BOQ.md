<!-- SOURCE: BKL-DOC-029_Internal-Cost-Model-and-BOQ.docx | Drive ID: 1zQ8KqvSeWTxPQfcPzXTyns9iO4ySaaDn | Link: https://drive.google.com/file/d/1zQ8KqvSeWTxPQfcPzXTyns9iO4ySaaDn/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Internal Cost Model and Bill of Quantities (BOQ)**

BKL-DOC-029

*Internal cost-of-delivery, operating-cost and price model with uncertainty analysis.*

| Prepared for    | BRAC Kumon Limited (BKL)                             |
|-----------------|------------------------------------------------------|
| Prepared by     | Nimikh                                               |
| Version         | 1.0                                                  |
| Date            | 1 December 2026                                      |
| Status          | Issued for BKL review                                |
| Approval status | Not yet approved by BKL                              |
| Confidentiality | Internal - Nimikh only (not for client distribution) |

*This document is a proposal-stage specification. Items marked 'Proposed - awaiting BKL approval', 'Provisional', 'Requires validation', 'Quote required' or 'Requires Bangladesh legal counsel review' are not confirmed requirements.*

# Document control

| Document ID                        | BKL-DOC-029                                                                                                                                                             |
|------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Internal Cost Model and Bill of Quantities (BOQ)                                                                                                                        |
| Version                            | 1.0                                                                                                                                                                     |
| Status                             | Issued for BKL review                                                                                                                                                   |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                                             |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                                                |
| Project                            | BKL Student Attendance System                                                                                                                                           |
| Date                               | 1 December 2026                                                                                                                                                         |
| Document owner (role)              | Nimikh Financial Analyst                                                                                                                                                |
| Intended audience                  | Nimikh management only                                                                                                                                                  |
| Confidentiality                    | Internal - Nimikh only (not for client distribution)                                                                                                                    |
| Approval status                    | Not yet approved by BKL                                                                                                                                                 |
| Research tracks (required mapping) | Track 5, Track 6, Track 11, Track 15, Track 16, Track 19, Track 20, Track 22, Track 23, Track 24, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-001, BKL-DOC-025, BKL-DOC-028, BKL-DOC-031, BKL-DOC-030                                                                                                         |
| File names                         | BKL-DOC-029_Internal-Cost-Model-and-BOQ.docx and BKL-DOC-029_Internal-Cost-Model-and-BOQ.pdf                                                                            |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**       | **Status**                          |
|-----------------------|--------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Financial Analyst | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                | Pending sign-off                    |
| BKL approver          | Named by BKL             | Not yet approved by BKL             |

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

**2. Three cost views**

**3. Development effort assumptions**

**4. Role-based effort estimates**

**5. Price sensitivity**

**6. Hardware bill of quantities**

**7. Hosting costs**

**8. Database costs**

**9. Backup costs**

**10. Monitoring and security costs**

**11. Installation**

**12. Training**

**13. Testing**

**14. Deployment**

**15. Maintenance**

**16. Support**

**17. Recurring costs**

**18. Scenario analysis**

**19. Contingency**

**20. Tax assumptions**

**21. Pricing model**

**22. Margin calculation**

**23. Uncertainty analysis**

**24. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Internal cost-of-delivery, operating-cost and price model with uncertainty analysis. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** INTERNAL NIMIKH DOCUMENT - not for client distribution without review. Development effort, role-based effort, hardware BOQ, hosting, database, backup, monitoring and security costs, installation, training, testing, deployment, maintenance, support, recurring costs, scenarios, contingency, tax, pricing model, margin and uncertainty. The model keeps three things apart: **cost of delivery** (Nimikh's internal cost, which needs Nimikh's own salary and overhead data not present in the research), **operating cost** (cloud and third-party services, mostly pass-through) and **client-facing price** (what BKL is quoted). No Nimikh salaries, margins or internal expenses are invented. The live model is the XLSX version of this document.

**Audience.** Nimikh management only. **Owner role.** Nimikh Financial Analyst.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

| **Internal:** This document contains the planning day rate and the pricing logic. DOC-001 shows prices only. Every figure is indicative, valid for 30 days and excludes VAT *\[Source: Track 24, page 39-41, Section Proposal structure\]*. |
|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

# 2. Three cost views

| **View**                    | **What it contains**                                                                          | **Status in the research**                                                                                                      |
|-----------------------------|-----------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------|
| Cost of delivery (internal) | Person-days x Nimikh's internal cost per person-day + overheads + tools                       | Not available: the research has effort estimates but no Nimikh salary, overhead or tool cost. Nimikh must supply them (OQ-038). |
| Operating cost              | Cloud servers, managed database, off-site storage, monitoring, domain; hardware bought by BKL | Priced by Track 24 on 1 December 2026                                                                                           |
| Client-facing price         | Effort x planning price per person-day + contingency; support retainers; installation         | Indicative; planning price BDT 7,500 per person-day is a Nimikh input, not a market rate (DEC-032)                              |

*\[Source: Track 24, page 1-2, Section Indicative table\] \[Source: Track 25, page 4, Section B9\]*

# 3. Development effort assumptions

- Effort is estimated bottom-up per work package for Package B and scaled for A and C; project management adds 12%; contingency 15% *\[Source: Track 24, page 21-23, Section 13 Effort\]* *\[Source: Track 24, page 43-44, Section 27 Assumptions\]*.

- Team: one technical lead (full-stack), two developers, part-time UX, QA and project manager *\[Source: Track 24, page 20-21, Section Team\]*.

- Track 24 assumed English UI with Bangla labels on the child screen and two or three roles; the set adopts Bangla-first bilingual screens and seven roles, so effort must be re-estimated (RISK-043) *\[Source: Track 24, page 34-36, Section A5, A8\]* *\[Source: Track 25, page 2-3, Section Conflicts\]*.

- Track 11 recommends separate lines for development, hosting, support, hardware and training *\[Source: Track 11, page 1-2, Section Open commercial\]*.

# 4. Role-based effort estimates

| **Work package (Package B)**                  | **Person-days** | **Main role (derived mapping)** |
|-----------------------------------------------|-----------------|---------------------------------|
| Discovery                                     | 6               | Project manager, technical lead |
| Design: PRD, SDD, data, API                   | 8               | Technical lead                  |
| UX/UI and prototype                           | 10              | UX designer                     |
| Scan app                                      | 12              | Developers                      |
| Staff app                                     | 18              | Developers                      |
| Backend                                       | 25              | Technical lead, developers      |
| Database                                      | 4               | Technical lead                  |
| Scanner integration                           | 8               | Developer                       |
| Reporting                                     | 6               | Developer                       |
| Security and privacy                          | 6               | Technical lead                  |
| API readiness                                 | 6               | Technical lead                  |
| Offline buffer                                | 8               | Developer                       |
| QA                                            | 15              | QA                              |
| DevOps                                        | 7               | Technical lead                  |
| Pilot deployment                              | 8               | Developer, project manager      |
| Pilot improvements                            | 8               | Developers                      |
| Production rollout first wave, training, docs | 8               | Project manager, trainer        |
| Build subtotal                                | 163             |                                 |
| Project management (12%)                      | 20              | Project manager                 |
| Total                                         | 183             |                                 |

*\[Source: Track 24, page 21-23, Section 13 Effort, Package B\]. The role column is Nimikh's mapping of work packages to roles; the research gives effort per work package, not per role.*

Derived role totals for Package B: engineering (technical lead and developers) 124 person-days; UX 10; QA 15; project management and mixed roles 34. Package A is 103 + 12 = 115 person-days; Package C is 204 + 24 = 228 (adds full offline 12, HQ dashboard 10, high availability 5, extra QA 8, extra waves 6) *\[Source: Track 24, page 21-23, Section Packages A and C\]*.

# 5. Price sensitivity

| **Package** | **Person-days** | **at BDT 5,000/pd** | **at BDT 7,500/pd** | **at BDT 10,000/pd** | **+15% contingency at 7,500** |
|-------------|-----------------|---------------------|---------------------|----------------------|-------------------------------|
| A           | 115             | 575,000             | 862,500             | 1,150,000            | 132 d / 990,000               |
| B           | 183             | 915,000             | 1,372,500           | 1,830,000            | 210 d / 1,575,000             |
| C           | 228             | 1,140,000           | 1,710,000           | 2,280,000            | 262 d / 1,965,000             |

*Client-facing build price in BDT, excluding VAT \[Source: Track 24, page 21-23, Section Price sensitivity\]. Contingency figures follow Track 24 (A 132 d = 990,000; B 210 d = 1,575,000; C 262 d = 1,965,000).*

# 6. Hardware bill of quantities

| **Item**                                                 | **Unit price (BDT)** | **Quantity basis**           | **Source / note**                                       |
|----------------------------------------------------------|----------------------|------------------------------|---------------------------------------------------------|
| Recommended: Zebra DS9308 presentation 2D scanner        | 12,000               | per check-in point           | From BDT 12,000 (BDStall, 7 sellers); BDT 13,650 at DRM |
| 650VA UPS (Power Guard PG 650VA)                         | 4,300                | per center PC                | Star Tech                                               |
| Spare scanner: Zebra DS2208 with stand                   | 11,000               | per 5-10 centers, held at HQ | Ryans                                                   |
| Basic configuration: Sunmi NS021 with stand (pilot only) | 6,500                | per check-in point           | Star Tech                                               |
| Router/ONU mini-UPS (Track 5 mandate)                    | 1,750-2,400          | per center                   | Digital X DX8 Plus to WGP Optima 13500mAh               |
| Surge protection strip                                   | 850-2,890            | per center                   | Huntkey to LDNIO                                        |
| Mount, cable clips, USB hub, kiosk stand                 | Quote required       | per center                   | Not priced in the research                              |

*Retail listings, 1 December 2026, medium confidence; get two written vendor quotes \[Source: Track 24, page 11-14, Section 8 Scanners\] \[Source: Track 5, page 24-25, Section Power\].*

| **Configuration** | **Composition**                                                                      | **Per check-in point (BDT)** |
|-------------------|--------------------------------------------------------------------------------------|------------------------------|
| Basic             | Sunmi NS021 with stand (pilot only)                                                  | 6,500                        |
| Recommended       | DS9308 (12,000) + 650VA UPS (4,300)                                                  | 16,300                       |
| Robust            | DS9308 at the higher price (13,650) + spare DS2208 with stand (11,000) + UPS (4,300) | 28,950                       |

*\[Source: Track 24, page 11-14, Section Configurations\]*

Formula: hardware = check-in points x BDT 16,300 + spares x BDT 11,000 + accessories (quote). Track 24 assumes no center counts *\[Source: Track 24, page 24-25, Section 14 Hardware budget\]*. Illustrations (derived, assuming one check-in point per center, ASM-026, and one spare per 5-10 centers):

| **Scenario**                 | **Points** | **Spares** | **Hardware (BDT, excl. accessories)** |
|------------------------------|------------|------------|---------------------------------------|
| Pilot, 2 centers             | 2          | 1          | 43,600                                |
| 38 centers (July 2026 count) | 38         | 4-8        | 663,400 - 707,400                     |
| 50 centers (sizing target)   | 50         | 5-10       | 870,000 - 925,000                     |

*Center counts \[Source: Track 25, page 2-3, Section C3\]. Who pays is open (OQ-025, OQ-046).*

Track 5's alternative center kits (scenario A about BDT 3,550, B about 18,435, C about 31,135, excluding PCs) use different components and are kept as cross-checks, not as the baseline; budget scanners from about BDT 2,850 are a quality tier, not a contradiction *\[Source: Track 5, page 27-28, Section Scenarios\]* *\[Source: Track 25, page 3, Section Not conflicts\]*. Track 15 recommends standardising one or two models and one spare per small group of centers with a printed configuration sheet *\[Source: Track 15, page 25-26, Section Bangladesh\]*. UPS sizing needs a load survey first (Quote required) *\[Source: Track 5, page 24-25, Section UPS sizing\]*.

# 7. Hosting costs

| **Item (US\$ per month)**              | **A**  | **B**   | **C**   |
|----------------------------------------|--------|---------|---------|
| Application server                     | 12.00  | 24.00   | 48.00   |
| Server backups                         | 3.60   | 7.20    | 14.40   |
| Staging server                         | 0.00   | 6.00    | 12.00   |
| Load balancer                          | 0.00   | 0.00    | 12.00   |
| Managed PostgreSQL                     | 0.00   | 30.45   | 60.90   |
| Off-site backup storage (Backblaze B2) | 1.00   | 1.00    | 1.00    |
| Uptime monitoring (UptimeRobot)        | 8.00   | 8.00    | 34.00   |
| Error tracking (Sentry)                | 0.00   | 29.00   | 29.00   |
| Subtotal (US\$)                        | 24.60  | 105.65  | 211.30  |
| Subtotal (BDT at 124.35)               | 3,059  | 13,138  | 26,275  |
| +15% buffer (BDT per month)            | 3,518  | 15,108  | 30,216  |
| Per year (BDT)                         | 42,214 | 181,299 | 362,597 |

*Operating cost \[Source: Track 24, page 26-28, Section 16 Recurring cloud\]. Rate: Bangladesh Bank weighted average, 8 November 2026 (ASM-024).*

UptimeRobot pricing varies (US\$13 also seen) and its free plan bars commercial use; no software licences are needed *\[Source: Track 24, page 26-28, Section Notes\]*. Track 6's March 2026 scenario (US\$12 droplet + US\$15 database + US\$5 storage) is superseded *\[Source: Track 6, page 18-21, Section Cost scenarios\]* *\[Source: Track 25, page 2-3, Section C4\]*. A Bangladesh VPS (Alpha Net, BDT 2,500) costs about the same as the Singapore droplet (BDT 2,984) but is self-managed *\[Source: Track 24, page 9-10, Section 6 Hosting\]*.

# 8. Database costs

Managed PostgreSQL: 1 GiB US\$15.15 (BDT 1,884), 2 GiB US\$30.45 (BDT 3,786, recommended), 2 GiB with standby US\$60.90 (BDT 7,573) *\[Source: Track 24, page 10-11, Section 7 Database\]*. A live standby roughly doubles database cost and 99.9% availability costs about 2-3 times the hosting *\[Source: Track 20, page 34-35, Section Trade-offs\]*. Data volume is not a cost driver *\[Source: Track 24, page 10-11, Section Volume\]*.

# 9. Backup costs

Off-site store Backblaze B2 at US\$6.95 per TB-month, first 10 GB free (about US\$1 a month at pilot scale); droplet backups cost 30% (daily) or 20% (weekly) of the droplet price; backup setup about 2 person-days *\[Source: Track 24, page 14-16, Section 9 Backup\]*. Drill effort: monthly restore test about 2 hours a month and quarterly drill about half a day of engineering, carried in the support retainer *\[Source: Track 19, page 39-42, Section Control 27\]* *\[Source: Track 20, page 30-32, Section Quarterly drill\]*.

# 10. Monitoring and security costs

| **Item**                                             | **Cost**                                       | **Basis**                                                  |
|------------------------------------------------------|------------------------------------------------|------------------------------------------------------------|
| Uptime monitoring                                    | US\$8 (A, B) / US\$34 (C) per month            | *\[Source: Track 24, page 26-28, Section Recurring\]*      |
| Error tracking                                       | US\$29 per month (B, C)                        | *\[Source: Track 24, page 26-28, Section Recurring\]*      |
| TLS certificates                                     | About zero (ACME)                              | *\[Source: Track 22, page 29-31, Section Cost drivers\]*   |
| Independent penetration test before national rollout | Quote required                                 | *\[Source: Track 19, page 39-42, Section Control 32\]*     |
| WAF or edge rate limiting                            | Quote required                                 | *\[Source: Track 19, page 39-42, Section Control 23\]*     |
| MFA for staff                                        | No licence cost assumed (TOTP); passkeys later | *\[Source: Track 19, page 16-19, Section Authentication\]* |

# 11. Installation

Scanner configuration 0.1 person-day per scanner; on-site installation 0.5 person-day per Dhaka center and 1 person-day outside Dhaka, plus travel at cost; remote-only setup is the default after the pilot. Formula: installation = (Dhaka centers x 0.5 + other centers x 1.0) x day rate + travel *\[Source: Track 24, page 24-25, Section 14 Hardware budget\]*. Per-center site survey and commissioning follow DOC-026 *\[Source: Track 23, page 25-26, Section Commissioning\]*.

# 12. Training

Training and handover are 1 week per wave; the first wave is inside the 8 person-days for rollout, training and documentation *\[Source: Track 24, page 20-21, Section Phase 11\]*. Track 23 says session lengths must be set after a training-needs check, not estimated, so later-wave training is priced per wave *\[Source: Track 23, page 17-19, Section Session lengths\]*.

# 13. Testing

QA 15 person-days in Package B (plus 8 in C). Hardware-in-the-loop bench equipment (2-3 scanners, weakest PC, switched power strip and UPS, throttleable router, camera, lux meter) is not priced: Quote required *\[Source: Track 21, page 45-47, Section HIL bench\]*. Child and staff usability rounds sit inside UX and QA effort.

# 14. Deployment

Infrastructure setup 7.0 person-days for Package B (A 5.0, C 9.5): hosting 1.0, managed database 0.5, backup 2.0, security configuration 1.0, monitoring 0.5, CI/CD and staging 1.5, domain and TLS 0.5; a BKL-owned cloud account adds 0.5 *\[Source: Track 24, page 25-26, Section 15 Infra setup\]*. This is the DevOps line in the effort table, not an addition.

# 15. Maintenance

Monthly patching, monitoring and the quarterly restore drill are inside every support tier; UPS batteries every 18-24 months and replacement scanners are BKL costs *\[Source: Track 24, page 30-33, Section 18 Support tiers\]* *\[Source: Track 5, page 26-27, Section Failure table\]*. Track 22's cost drivers add on-call, on-site visits, drills and foreign-exchange exposure *\[Source: Track 22, page 29-31, Section 20 Cost drivers\]*.

# 16. Support

| **Tier** | **Monthly fee (BDT)** | **Included hours** |
|----------|-----------------------|--------------------|
| Basic    | 7,500                 | 8                  |
| Extended | 18,750                | 20                 |
| Premium  | 37,500                | 40                 |

*Retainer prices \[Source: Track 24, page 30-33, Section 18 Support tiers\]. Additional hours at BDT 937.50 per hour (the planning day rate divided by 8). 24/7 would need about 4.2 FTE.*

# 17. Recurring costs

- Cloud and services (table above), paid by BKL directly if the account is in BKL's name (recommended) or re-billed at cost plus handling with a currency clause.

- Support retainer, quarterly in advance.

- Hardware replacement and UPS batteries (BKL).

- Center internet (BKL or franchisee; not Nimikh's).

*\[Source: Track 24, page 26-28, Section Non-infrastructure recurring\]*

# 18. Scenario analysis

| **Package** | **Build (BDT)** | **Cloud year (BDT)** | **Support (9 months after warranty)** | **Year-one total (BDT)** | **With 15% build contingency** |
|-------------|-----------------|----------------------|---------------------------------------|--------------------------|--------------------------------|
| A           | 862,500         | 42,214               | Basic 67,500                          | 972,214                  | 1,099,714                      |
| B           | 1,372,500       | 181,296              | Basic 67,500                          | 1,621,296                | 1,823,796                      |
| C           | 1,710,000       | 362,597              | Extended 168,750                      | 2,241,347                | 2,496,347                      |

*Track 24 gives year-one B as about BDT 1,621,300 (1,823,800 with contingency) \[Source: Track 24, page 28-30, Section Year-one B\]. A and C rows are derived the same way (C uses the lowest Extended fee). Hardware and installation are extra.*

# 19. Contingency

15% on build (Track 24 range 10-15%); a 15% buffer on cloud prices covers foreign exchange, card fees and tax *\[Source: Track 24, page 44-47, Section Decision E\]*. The longer pilot (DEC-023) adds about 2-7 calendar weeks; its extra on-site and monitoring effort is not in Track 24's effort and must be estimated (RISK-044) *\[Source: Track 23, page 10-11, Section Duration\]*.

# 20. Tax assumptions

Quotes exclude VAT. Standard VAT is 15% (PwC); an ITES rate of 4.5% (NBR, truncated) or 5% (other summaries) was not verified; trade licence, TIN and VAT registration are prerequisites. Requires validation by a tax adviser *\[Source: Track 24, page 21-23, Section VAT\]*. Retail hardware listed 'Ex Tax' needs VAT added *\[Source: Track 5, page 23, Section Prices\]*.

# 21. Pricing model

- Fixed price per package from Nimikh's own day rate plus 10-15% contingency; paid discovery first; milestones 20/20/25/20/15 (DEC-028) *\[Source: Track 24, page 44-47, Section Decision E\]*.

- Hardware paid by BKL; hosting on a BKL-owned account or re-billed; support retainer quarterly in advance; change requests at the day rate; IMS priced after paid discovery *\[Source: Track 24, page 16-17, Section API stages\]*.

- Separate one-time, recurring and pass-through lines; client-owned accounts; commit to response times, not resolution *\[Source: Track 24, page 42-43, Section 25 Best practices\]*.

# 22. Margin calculation

The research does not permit a margin calculation: margin = client-facing price - cost of delivery, and cost of delivery needs Nimikh's internal cost per person-day, overheads and tools, which no track provides. Track 25 lists Nimikh's daily rate and margin as Nimikh's own open item (B9), and Track 24 says to set the day rate from Nimikh's own costs *\[Source: Track 25, page 4, Section B9\]* *\[Source: Track 24, page 42-43, Section Recommendation 9\]*. The XLSX has input cells for these figures, left for Nimikh to fill; until then no margin is stated.

# 23. Uncertainty analysis

| **Driver**                                  | **Effect**                                           | **Direction**       | **Source**                                                  |
|---------------------------------------------|------------------------------------------------------|---------------------|-------------------------------------------------------------|
| Center count and check-in points            | Hardware and installation scale linearly             | Up                  | *\[Source: Track 24, page 36-37, Section R1\]*              |
| Worksheet code not usable                   | Student cards to print and issue                     | Up                  | *\[Source: Track 24, page 36-37, Section R3\]*              |
| Bangla-first and seven roles                | More UI and test effort than Track 24 assumed        | Up                  | *\[Source: Track 24, page 34-36, Section A5, A8\]*          |
| Pilot of at least one calendar month        | More on-site support and monitoring                  | Up                  | *\[Source: Track 23, page 10-11, Section Duration\]*        |
| Offline depth                               | Package A lacks a buffer; deeper offline adds effort | Up                  | *\[Source: Track 24, page 36-37, Section R6\]*              |
| Foreign exchange and provider price changes | Hetzner rose about 78% in June 2026                  | Up                  | *\[Source: Track 24, page 36-37, Section R12\]*             |
| Hosting must be in Bangladesh               | Self-managed VPS, more DevOps effort                 | Up                  | *\[Source: Track 24, page 36-37, Section R13\]*             |
| Data clean-up                               | BKL effort; excluded from Nimikh scope               | Neutral if excluded | *\[Source: Track 24, page 36-37, Section R7\]*              |
| Support demand beyond tier                  | Extra hours                                          | Up                  | *\[Source: Track 24, page 36-37, Section R9\]*              |
| Architecture choice                         | Hybrid adds about 8 person-days over central-only    | Known               | *\[Source: Track 24, page 6-9, Section 5 Architecture\]*    |
| Security extras                             | Pen test, WAF                                        | Up                  | *\[Source: Track 19, page 53-55, Section Budget unknowns\]* |
| Center readiness (UPS, links)               | Continuity kit priced separately                     | Up (BKL)            | *\[Source: Track 20, page 51-52, Section Recommendations\]* |
| Scale                                       | Volumes do not drive cost below 50 centers           | Low                 | *\[Source: Track 16, page 35-38, Section Assumption N\]*    |

| **ID**   | **Risk**                                                                  | **Probability** | **Impact** | **Priority** | **Mitigation**                                                                                                     | **Owner** |
|----------|---------------------------------------------------------------------------|-----------------|------------|--------------|--------------------------------------------------------------------------------------------------------------------|-----------|
| RISK-024 | Unknown center count and volumes make a fixed price unsafe.               | High            | High       | Critical     | Indicative ranges; paid discovery; price review clause.                                                            | Joint     |
| RISK-029 | Cloud bill payment fails (foreign card limits) or exchange rate moves.    | Medium          | High       | High         | BKL-owned account; 15% buffer; FX clause.                                                                          | Joint     |
| RISK-035 | Later IMS integration costs more than expected or IMS IDs never captured. | Medium          | Medium     | Medium       | External ID table; optional BKL number at import; paid discovery.                                                  | Joint     |
| RISK-043 | Bangla-first bilingual scope not included in Track 24 effort.             | High            | Medium     | High         | Re-estimate localization in DOC-029; confirm in OQ-022.                                                            | Nimikh    |
| RISK-044 | Longer pilot than Track 24 assumed extends the calendar.                  | High            | Medium     | High         | Plan the Track 24 range (15-22 weeks) plus a derived pilot extension of about 2-7 weeks; state it in the proposal. | Joint     |

# 24. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                   | **Priority** | **Owner** | **Due**          |
|--------|------------------------------------------------------------------------------------------------|--------------|-----------|------------------|
| OQ-025 | Who buys scanners, UPS and spares (BKL or franchisee), and what budget per center applies?     | High         | BKL       | Before contract  |
| OQ-032 | Will the cloud account be in BKL's name with Nimikh as administrator, or re-billed by Nimikh?  | Medium       | BKL       | Before pilot     |
| OQ-038 | What day rate and margin will Nimikh use (Track 24 uses BDT 7,500 per person-day as an input)? | High         | Nimikh    | Before quotation |
| OQ-051 | What procurement steps apply and how should VAT be treated?                                    | Medium       | Joint     | Before quotation |
| OQ-055 | Which package (A, B or C) and what budget and decision date?                                   | High         | BKL       | Contract         |

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                                                                                                       | **Sections cited**                                                                                                                                                                                                  |
|------------|----------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                                                                                                    | 2 Phase one scope                                                                                                                                                                                                   |
| Track 5    | Bangladesh Hardware, Scanner and Peripheral Research (Gemini, Prices verified 1 Dec 2026, 35 pp)   | 23, 24-25, 26-27, 27-28                                                                                                               | Power; Scenarios; UPS sizing; Failure table; Prices                                                                                                                                                                 |
| Track 6    | Bangladesh Infrastructure, Hosting, Database and Compliance Research (Gemini, 31 Mar 2026, 24 pp)  | 18-21                                                                                                                                 | Cost scenarios                                                                                                                                                                                                      |
| Track 11   | Product Scope, Feature Discovery and Prioritization (Claude, 1 Dec 2026, 59 pp)                    | 1-2                                                                                                                                   | Open commercial                                                                                                                                                                                                     |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 25-26                                                                                                                                 | Bangladesh                                                                                                                                                                                                          |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 35-38                                                                                                                                 | Assumption N                                                                                                                                                                                                        |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 16-19, 39-42, 53-55                                                                                                                   | Control 27; Control 32; Control 23; Authentication; Budget unknowns                                                                                                                                                 |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 30-32, 34-35, 51-52                                                                                                              | Executive summary; Trade-offs; Quarterly drill; Recommendations                                                                                                                                                     |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 45-47                                                                                                                                 | HIL bench                                                                                                                                                                                                           |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 29-31                                                                                                                                 | Cost drivers; 20 Cost drivers                                                                                                                                                                                       |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 10-11, 17-19, 25-26                                                                                                                   | Commissioning; Session lengths; Duration                                                                                                                                                                            |
| Track 24   | Commercial Feasibility, Cost and Proposal Strategy (Claude, 1 Dec 2026 (prices checked), 48 pp)    | 1-2, 6-9, 9-10, 10-11, 11-14, 14-16, 16-17, 20-21, 21-23, 24-25, 25-26, 26-28, 28-30, 30-33, 34-36, 36-37, 39-41, 42-43, 43-44, 44-47 | Proposal structure; Indicative table; 13 Effort; 27 Assumptions; Team; A5, A8; 13 Effort, Package B; Packages A and C; Price sensitivity; 8 Scanners; Configurations; 14 Hardware budget; 16 Recurring cloud; Notes |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 3, 4, 2-3                                                                                                                             | 6 Rules for the documents; B9; Conflicts; C3; Not conflicts; C4; 5 Open items                                                                                                                                       |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                            | **Source**                         |
|-------------------------------------|---------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                       | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                        | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                    | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                     | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                         | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                 | Brief Part 7; Track 9 p.3-6        |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                  | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                     | Brief Part 7; Track 7 CF-01        |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001). | Track 25 B1; Track 15 p.3-4        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                        | Track 9 p.24-26                    |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).        | Track 22 p.34 (NIST)               |
| HQ                                  | BKL head office.                                                                                                          | Track 19 p.19                      |
| Franchisee / owner-instructor       | Owner who runs a franchised center day to day and usually acts as instructor.                                             | Track 23 p.3; Track 8 p.2          |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.             | Track 23 p.10-11; Track 21 p.44-45 |
