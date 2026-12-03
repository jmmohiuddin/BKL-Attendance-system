<!-- SOURCE: BKL-DOC-001_Client-Facing-Proposal.docx | Drive ID: 1WbEaORB34Ul2FzHZy9foek0l3CkNpguu | Link: https://drive.google.com/file/d/1WbEaORB34Ul2FzHZy9foek0l3CkNpguu/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Client-Facing Technical and Commercial Proposal**

BKL-DOC-001

*Presents Nimikh's solution, architecture, timeline, technical requirements, indicative cost and support model to BKL.*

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

| Document ID                        | BKL-DOC-001                                                                                                                                                                              |
|------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Client-Facing Technical and Commercial Proposal                                                                                                                                          |
| Version                            | 1.0                                                                                                                                                                                      |
| Status                             | Issued for BKL review                                                                                                                                                                    |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                                                              |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                                                                 |
| Project                            | BKL Student Attendance System                                                                                                                                                            |
| Date                               | 1 December 2026                                                                                                                                                                          |
| Document owner (role)              | Nimikh CEO and Commercial Proposal Lead                                                                                                                                                  |
| Intended audience                  | BKL decision-makers                                                                                                                                                                      |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                                                            |
| Approval status                    | Not yet approved by BKL                                                                                                                                                                  |
| Research tracks (required mapping) | Track 1, Track 4, Track 5, Track 6, Track 7, Track 11, Track 16, Track 19, Track 20, Track 22, Track 23, Track 24, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-002, BKL-DOC-003, BKL-DOC-011, BKL-DOC-016, BKL-DOC-022, BKL-DOC-023, BKL-DOC-025, BKL-DOC-026, BKL-DOC-028, BKL-DOC-029, BKL-DOC-030, BKL-DOC-031, BKL-DOC-032, BKL-DOC-033     |
| File names                         | BKL-DOC-001_Client-Facing-Proposal.docx and BKL-DOC-001_Client-Facing-Proposal.pdf                                                                                                       |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**                      | **Status**                          |
|-----------------------|-----------------------------------------|-------------------------------------|
| Nimikh document owner | Nimikh CEO and Commercial Proposal Lead | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                               | Pending sign-off                    |
| BKL approver          | Named by BKL                            | Not yet approved by BKL             |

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

**1. Cover and document information**

**2. Executive summary**

**3. Understanding of BKL's current problem**

**4. Understanding of the requirements**

**5. Proposed solution**

**6. Expected student and staff workflows**

**7. Product scope**

**8. Proposed architecture**

**9. Hosting recommendation**

**10. Database recommendation**

**11. Scanner and hardware recommendation**

**12. Backup and disaster recovery**

**13. API-ready architecture and phase-one IMS exclusion**

**14. Security and privacy**

**15. Technical requirements**

**16. Implementation methodology**

**17. Timeline and milestones**

**18. QA and acceptance approach**

**19. Pilot and rollout**

**20. Training and handover**

**21. Indicative one-time cost**

**22. Hardware and procurement cost**

**23. Recurring hosting and database cost**

**24. Backup and maintenance cost**

**25. Support model**

**26. Warranty and proposed SLA**

**27. Assumptions and dependencies**

**28. Exclusions**

**29. Client responsibilities**

**30. Payment milestones**

**31. Next steps and approval requirements**

**References**

**Glossary**

# 1. Cover and document information

The cover page and the document-control pages above give the document ID, version, status, owner, confidentiality and approval status. This proposal is written for BKL decision-makers. It explains what Nimikh proposes to build, how it would work in BKL centers, what it would cost indicatively, and which decisions BKL needs to make before any price becomes binding.

| **Proposal status**      | Indicative proposal for discussion. Prices are indicative, exclude VAT and are valid for 30 days from the date above *\[Source: Track 24, page 39-41, Section 23 Proposal structure\]*.                          |
|--------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **What becomes binding** | Only a quotation issued after BKL answers the critical questions in DOC-032 (worksheet code, center count, pilot centers, hosting policy, support hours) *\[Source: Track 24, page 44-47, Section Decision F\]*. |
| **Recommended option**   | Package B 'Recommended' with an offline-tolerant scanning station, managed PostgreSQL and a gated pilot *\[Source: Track 24, page 28-30, Section 17 Packages\]* *\[Source: Track 25, page 2-3, Section C5\]*.    |
| **Companion documents**  | DOC-032 Client Decision Pack (questions for discovery); DOC-033 Executive Presentation; DOC-003 PRD; DOC-011 SDD.                                                                                                |

# 2. Executive summary

BKL centers record attendance in paper record books and later copy relevant information into the monthly AB Report in IMS; nobody can see who is in a center right now *\[Source: BKL brief (Nimikh master brief Part 1), Section 3-4 Current process and proposed product\]* *\[Source: Track 12, page 2, Section Context\]*. BKL has asked for a standalone digital attendance system in which children check in and out by scanning the code on their worksheet, staff see arrivals, departures, presence and stay duration live, and the system is ready for a later IMS connection without being connected in phase one *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]*.

Nimikh proposes **one centrally hosted attendance service** with a **child-friendly scanning station at each center** that keeps working through short internet outages, and a **simple staff web app** in Bangla and English *\[Source: Track 25, page 2-3, Section C5\]* *\[Source: Track 16, page 1-2, Section Executive summary\]*. A child does one thing: hold the code under the scanner. The system decides whether it is an arrival or a departure and shows a clear picture, a few words in Bangla and English and a short sound *\[Source: Track 13, page 1, Section Executive summary\]*.

- **Built for Bangladesh conditions.** Load shedding averaged 3.7 hours a day nationally in late April 2026 and reached parts of Dhaka in August 2026; the 2024 shutdown cut internet for about five days *\[Source: Track 20, page 1-2, Section Executive summary\]* *\[Source: Track 16, page 1-2, Section Why not cloud-only\]*. The station saves each scan on the center computer before confirming it and sends it when the connection returns *\[Source: Track 20, page 17-19, Section Option B\]*.

- **Honest and safe for children.** The station never shows surnames, ID numbers, times, histories or lists of who is present; unknown codes get a calm 'Ask your teacher' message, never a red alarm *\[Source: Track 13, page 1, Section Executive summary\]* *\[Source: Track 3, page 2, Section Executive summary\]*.

- **Trustworthy records.** Every scan is kept as permanent evidence; corrections are added as new records with a reason, and the original always stays visible *\[Source: Track 17, page 1-2, Section Executive summary\]* *\[Source: Track 9, page 1, Section Executive summary\]*.

- **Ready for IMS later, not connected now.** A documented, versioned API and stable internal IDs mean a later IMS link is an added adapter, not a rebuild *\[Source: Track 18, page 1-2, Section Executive summary\]*.

- **A gated pilot before rollout.** At least one full calendar month at two contrasting centers alongside the paper book, including one AB Report cycle, before BKL decides on wider rollout *\[Source: Track 21, page 44-45, Section Pilot\]* *\[Source: Track 23, page 1, Section Executive summary\]*.

| **Most important open point:** No public source confirms that BKL worksheets carry a scannable code that identifies the student. Nimikh will test at least 50 real worksheets in the first week of discovery; if the code identifies the worksheet rather than the child, the fallback is an opaque student code card or label *\[Source: Track 25, page 4, Section B1\]* *\[Source: Track 5, page 1, Section Executive summary\]* *\[Source: Track 24, page 34-36, Section Dependencies\]*. |
|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

# 3. Understanding of BKL's current problem

BKL is a partnership of the Kumon Institute of Education and BRAC that has run Kumon Math and English centers in Bangladesh since 2017 *\[Source: Track 1, page 1, Section BKL overview\]*. As of July 2026 Kumon reports 38 centers and over 10,000 learners in Bangladesh; the learner figure may count subject enrollments, and BKL earlier stated a target of 50 centers *\[Source: Track 25, page 2-3, Section C3\]*. Centers are run day to day by franchise owner-instructors who may hire assistants *\[Source: Track 1, page 1, Section Franchise model\]* *\[Source: Track 23, page 3, Section Public facts\]*.

- Attendance is written in paper record books; the information is copied into the AB Report in IMS the following month *\[Source: BKL brief (Nimikh master brief Part 1), Section 3 Current process\]* *\[Source: Track 18, page 2-4, Section Context\]*.

- Staff cannot see, at a glance, which children are in the center now, how long they have stayed, or who left without signing out *\[Source: Track 12, page 2, Section Context\]*.

- Students typically visit about twice a week and spend about 30 minutes per subject per visit; children range from about age 4 to 12 and older *\[Source: Track 9, page 2, Section BKL public facts\]* *\[Source: Track 2, page 1, Section Executive summary\]*.

- Power cuts and internet interruptions are a real operating condition in 2026, including in parts of Dhaka; Chattogram has seen 6-7 hours a day of load shedding *\[Source: Track 23, page 42-44, Section Bangladesh\]* *\[Source: Track 22, page 1, Section Executive summary\]*.

# 4. Understanding of the requirements

BKL's brief sets ten behaviours that the system must show in phase one. Nimikh has treated each as a firm requirement and every other detail as a proposal for BKL to approve *\[Source: Track 24, page 2-4, Section BKL known\]* *\[Source: Track 16, page 2-3, Section Confirmed requirements\]*.

| **\#** | **BKL requirement**                                        | **How the proposal meets it**                                                                                                                                            | **Where specified** |
|--------|------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------|
| 1      | Standalone in phase one                                    | Own database and logins; no runtime dependency on any BKL system *\[Source: Track 20, page 35-45, Section DUR-009\]*                                                     | DOC-003 FR-111      |
| 2      | No IMS integration in phase one                            | IMS excluded in writing; only a monthly summary export that staff use by hand *\[Source: Track 24, page 16-17, Section 10 API readiness\]*                               | DOC-015, DOC-051    |
| 3      | Independent student and attendance data                    | Small student register with codes, centers, programs and status *\[Source: Track 8, page 1-2, Section Defaults\]*                                                        | DOC-013, DOC-014    |
| 4      | API-ready                                                  | Five testable API deliverables *\[Source: Track 24, page 16-17, Section 10 API readiness\]*                                                                              | DOC-015             |
| 5      | Scanner connection and readiness status where applicable   | Honest status: 'last scan received' plus a daily test card; true connected status where the scanner supports virtual-COM mode *\[Source: Track 25, page 3, Section C6\]* | DOC-016             |
| 6      | Duplicate scans must not create incorrect records          | Four layers: scanner re-read timeout, capture debounce, guard windows, idempotent event IDs *\[Source: Track 9, page 1, Section Executive summary\]*                     | DOC-005             |
| 7      | Unknown codes create no attendance and give clear feedback | Logged as rejected; child sees 'Ask your teacher'; staff see the reason *\[Source: Track 9, page 45-61, Section BR-ATT-001\]*                                            | DOC-005             |
| 8      | Authorized staff can correct attendance                    | Role-based corrections with mandatory reasons and approvals for sensitive cases *\[Source: Track 19, page 19-20, Section Roles\]*                                        | DOC-005, DOC-017    |
| 9      | Original records remain visible                            | Corrections are new linked records; nothing is overwritten *\[Source: Track 17, page 1-2, Section Executive summary\]*                                                   | DOC-013             |
| 10     | Records survive a center computer restart                  | Durable save before confirmation; tested by pulling the plug *\[Source: Track 20, page 15-17, Section Durability\]*                                                      | DOC-044             |

# 5. Proposed solution

The solution has three parts that work together *\[Source: Track 24, page 6-9, Section 5 Architecture\]*:

- **Scanning station** at each center: a full-screen app on the center computer with a hands-free USB 2D scanner on a stand at child height. It shows one of four simple results and saves each scan on the computer before confirming it *\[Source: Track 13, page 1, Section Executive summary\]* *\[Source: Track 20, page 17-19, Section Option B\]*.

- **Staff web app**: a 'Today' screen with what needs attention, who is in the center now and recent activity; student records, history, corrections and simple reports; works on a PC, tablet or phone *\[Source: Track 14, page 1-2, Section Executive summary\]*.

- **Central service**: one secure application and PostgreSQL database in the cloud that applies the attendance rules, keeps the permanent records, sends live updates and is backed up off-site *\[Source: Track 16, page 1-2, Section Executive summary\]*.

<img src="media/image1.png" style="width:5.90551in;height:3.68472in" />

*Figure 1. System context in phase one: standalone, with IMS not connected.*

# 6. Expected student and staff workflows

**Student.** The child arrives, holds the worksheet code (or student code card) under the scanner and sees 'Welcome' with a door-in picture and a rising chime; on leaving, the same action shows 'See you next time' with a different picture and sound. A repeat scan shows 'Already done'; any problem shows 'Ask your teacher' *\[Source: Track 13, page 12-14, Section States and presentation\]* *\[Source: Track 3, page 7, Section Six states\]*.

**Staff.** Before class staff check the status strip and scan the test card; during arrivals they watch 'In the center now' and the 'Needs attention' queue; they fix a missed scan in a side panel with a reason; before leaving they close the day; at month end the instructor exports the monthly summary to fill in the AB Report by hand *\[Source: Track 14, page 5, Section Day moments\]* *\[Source: Track 14, page 28-29, Section Flows F1-F8\]*.

<img src="media/image2.png" style="width:6.29921in;height:2.4626in" />

*Figure 2. Student arrival journey (detailed flows for every role are in DOC-006).*

# 7. Product scope

| **Area**        | **Pilot release**                                                                          | **Production release (phase one)**                        | **Later or excluded**                                                                                                                                                        |
|-----------------|--------------------------------------------------------------------------------------------|-----------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Student records | Template import (.xlsx or CSV) with dry run, add and edit, worksheet codes                 | Transfers between centers, logical merge of duplicates    | IMS synchronization (phase two)                                                                                                                                              |
| Scanning        | Check-in/out, duration, duplicate and unknown handling                                     | Same, tuned from pilot                                    | \-                                                                                                                                                                           |
| Live view       | Today screen for center staff; center switcher for multi-center users                      | Same                                                      | HQ aggregate view (phase two, only if BKL approves)                                                                                                                          |
| Corrections     | Reasons, original kept, second-person approval, reporting-period lock, audit trail         | Tamper-evident audit                                      | \-                                                                                                                                                                           |
| Reports         | Daily register, unresolved visits, corrections log, rejected scans, monthly summary export | Changed-after-reporting report                            | Custom analytics                                                                                                                                                             |
| Privacy         | Minimal data, consent reference, role and center scope                                     | Data subject requests (access, correction, anonymisation) | \-                                                                                                                                                                           |
| Offline         | Station queue and cached minimal roster                                                    | Same, bounded by BKL decision                             | Companion agent only if pilot needs it                                                                                                                                       |
| Excluded        | \-                                                                                         | \-                                                        | IMS integration, parent notifications, SMS, fees, grading, timetables, mobile apps, biometrics, face recognition, photos *\[Source: Track 11, page 1-2, Section Out of P1\]* |

This keeps the product an attendance system, not a school ERP *\[Source: Track 11, page 1-2, Section Recommendation\]* *\[Source: Track 4, page 2, Section Implication\]*.

# 8. Proposed architecture

Nimikh recommends one central modular application with PostgreSQL plus an offline-tolerant browser scanning station; a full database on each center computer is not recommended because it turns backup, updates, head-office visibility and IMS readiness into a per-center problem *\[Source: Track 25, page 2-3, Section C5\]* *\[Source: Track 16, page 1-2, Section Why not fully local\]*. A small companion program on the center PC is added only if the pilot shows long outages or BKL requires a true 'scanner connected' light *\[Source: Track 25, page 2-3, Section C5\]*.

<img src="media/image3.png" style="width:6.29921in;height:3.98005in" />

*Figure 3. Deployment view (hosting provisional).*

# 9. Hosting recommendation

No major public cloud provider has a region inside Bangladesh; Singapore or India regions give the best practical latency *\[Source: Track 6, page 1, Section Executive summary\]* *\[Source: Track 16, page 21-22, Section Hosting\]*. Nimikh proposes DigitalOcean Singapore (Bangalore if latency tests are better), with the cloud account in BKL's name and Nimikh as administrator *\[Source: Track 24, page 9-10, Section 6 Hosting\]*.

| **Requires Bangladesh legal counsel review:** The Personal Data Protection (Amendment) Ordinance of February 2026 narrowed the in-country copy rule to critical information infrastructure and 'restricted' personal data; whether child attendance data is restricted is not confirmed. Hosting abroad is therefore provisional, and a Bangladesh-hosted option is priced as a fallback *\[Source: Track 25, page 3, Section G4\]*. |
|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

# 10. Database recommendation

PostgreSQL is recommended for the central database: it enforces 'one open visit per student' with a partial unique index, supports check constraints and many concurrent writers *\[Source: Track 17, page 25-28, Section DB comparison\]*. A managed 2 GiB PostgreSQL node with automated backups and point-in-time recovery suits Package B; a standby node is added only in Package C *\[Source: Track 24, page 10-11, Section 7 Database\]*. Volume is not a cost driver: even a large illustrative network stays in the tens of millions of rows over five years *\[Source: Track 17, page 38-39, Section Volumes\]*.

# 11. Scanner and hardware recommendation

A corded USB 2D presentation scanner on a stand at child height is recommended: hands-free, reads both barcodes and QR codes, and suits children from age 4 *\[Source: Track 24, page 11-14, Section 8 Scanners\]* *\[Source: Track 3, page 2, Section Recommendations\]*. 1D laser scanners cannot read 2D codes *\[Source: Track 5, page 1, Section Executive summary\]*. No model is declared compatible until it has been tested on real BKL worksheets in center lighting *\[Source: Track 24, page 11-14, Section 8 Scanners\]*.

| **Configuration** | **Content**                                          | **Indicative price (BDT, Dec 2026 listings)** | **Use**                |
|-------------------|------------------------------------------------------|-----------------------------------------------|------------------------|
| Basic             | Sunmi NS021 with stand                               | 6,500                                         | Pilot only             |
| Recommended       | Zebra DS9308-class presentation scanner + 650 VA UPS | 16,300 per check-in point                     | Standard center        |
| Robust            | DS9308-class + spare DS2208 with stand + UPS         | 28,950                                        | Busy or remote centers |
| Spare pool        | DS2208 with stand at head office                     | 11,000 per 5-10 centers                       | Next-day swap          |

*Retail listings, not quotations; two written vendor quotes required (Quote required). \[Source: Track 24, page 24-25, Section 14 Hardware budget\]*

# 12. Backup and disaster recovery

Three layers protect the data: the managed database's 7-day point-in-time recovery, an independent encrypted nightly copy at a second provider kept 35 days, 12 weeks and 12 months, and a monthly isolated copy that cannot be deleted from production *\[Source: Track 24, page 14-16, Section 9 Backup\]* *\[Source: Track 22, page 14-16, Section 11 Backup\]*. Backups count only when restored: Nimikh proposes weekly automated restore checks, a quarterly point-in-time drill reported to BKL and a yearly full rebuild *\[Source: Track 22, page 17-18, Section 12 Restore verification\]*.

Proposed recovery targets for database or service failure are a recovery point of 15 minutes and a recovery time of 4 hours; for the loss of a whole provider region, up to 24 hours of data and 1-2 business days *\[Source: Track 20, page 30-32, Section Backup\]* *\[Source: Track 24, page 14-16, Section RPO/RTO table\]*. These are proposals for BKL approval, not guarantees.

# 13. API-ready architecture and phase-one IMS exclusion

'API-ready' is defined as five testable deliverables: a versioned /api/v1 used by every screen; stable internal IDs plus a separate external-reference table; an OpenAPI description and integration guide; an authentication foundation for future machine clients; and an event contract with an outbox table *\[Source: Track 24, page 16-17, Section 10 API readiness\]*. Phase one makes no call to IMS, invents no IMS endpoints and does not change the AB Report; IMS work starts with a separate paid discovery once BKL shares IMS documentation *\[Source: Track 18, page 1-2, Section Executive summary\]* *\[Source: Track 25, page 4, Section B10\]*.

# 14. Security and privacy

The system records where identifiable children are; Bangladesh's Personal Data Protection Act 2026 (Act No. 63 of 2026) treats anyone under 18 as a child and requires guardian consent, with section numbers still to be verified by counsel *\[Source: Track 19, page 1-2, Section Executive summary\]* *\[Source: Track 25, page 1-2, Section 2 Legal timeline\]*. Phase-one essentials: individual staff accounts, multi-factor authentication for head-office and technical administrators, a locked kiosk that can only submit scans, server-side center scoping, append-only records, encrypted and restore-tested backups, and a written incident procedure *\[Source: Track 19, page 1-2, Section Executive summary\]*. No photos, biometrics, dates of birth, addresses or guardian contacts are collected in phase one *\[Source: Track 8, page 50-51, Section Privacy\]*.

# 15. Technical requirements

| **Item**        | **Requirement for BKL centers**                                                                                                                                              |
|-----------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Center computer | One PC near the entrance with a free USB port; Windows 11 recommended (Windows 10 only with paid extended updates) *\[Source: Track 20, page 27-28, Section Compatibility\]* |
| Browser         | Current Chrome or Edge (needed for the kiosk app and Web Serial) *\[Source: Track 15, page 1-2, Section Exec\]*                                                              |
| Internet        | Any stable broadband; mobile-data backup link recommended; outbound HTTPS only; works at 1 Mbps *\[Source: Track 20, page 27-28, Section Compatibility\]*                    |
| Power           | Small UPS for the PC and router plus surge protection *\[Source: Track 5, page 34-35, Section Decisions\]*                                                                   |
| Staff devices   | Any current browser on PC, laptop, 10-inch tablet or phone                                                                                                                   |
| Accounts        | One named login per staff member; no shared center accounts *\[Source: Track 19, page 16-19, Section Authentication\]*                                                       |

# 16. Implementation methodology

Delivery runs in stages with sign-offs: paid discovery (worksheet test, site survey, rule decisions), design and prototype tested with children and instructors, iterative build with fortnightly demonstrations, scanner integration, QA and hardware testing, pilot, then production rollout in waves *\[Source: Track 24, page 20-21, Section 12 Timeline\]* *\[Source: Track 23, page 32-36, Section Roadmap\]*. Six quality gates (internal QA, hardware, child usability, security, pilot readiness, production readiness) and four rollout gates keep technical completion separate from BKL's operational acceptance *\[Source: Track 21, page 40-42, Section Release gates\]* *\[Source: Track 23, page 4-6, Section Pilot objectives\]*.

# 17. Timeline and milestones

Track 24 estimates Package B at 15 weeks (best), 18 weeks (realistic) and 22 weeks (risk-adjusted) to production with a 3-4 week pilot *\[Source: Track 24, page 20-21, Section 12 Timeline\]*. The research on QA and rollout requires a pilot of at least one full calendar month including the month-end AB step *\[Source: Track 21, page 44-45, Section Pilot\]* *\[Source: Track 23, page 10-11, Section Duration\]*; this adds about 2-7 weeks, so the realistic plan is about 20-25 weeks. This extension is a derived planning assumption (RISK-044).

<img src="media/image4.png" style="width:6.49606in;height:3.20262in" />

*Figure 4. Indicative timeline for Package B with the extended pilot.*

# 18. QA and acceptance approach

Nothing goes to a pilot until it has been proven with real worksheets, real children, real center computers and real power cuts *\[Source: Track 21, page 1-2, Section Executive summary\]*. Every requirement traces to at least one test (DOC-021); power-cut tests are repeated at least 20 times; restore drills run before the pilot and before production; BKL runs user acceptance testing with its own staff *\[Source: Track 21, page 21-23, Section Failure tests\]* *\[Source: Track 21, page 42-43, Section UAT\]*.

# 19. Pilot and rollout

Nimikh recommends a pilot at two contrasting centers (one in Dhaka, one outside Dhaka if BKL agrees) for at least one full calendar month, with the paper record book kept official and reconciled daily for the first two weeks; BKL sets pass thresholds after the first-week baseline *\[Source: Track 21, page 44-45, Section Pilot\]* *\[Source: Track 23, page 6-8, Section Selection criteria\]*. Rollout then proceeds in waves sized by the on-site support capacity measured in the pilot *\[Source: Track 23, page 30-32, Section Rollout\]*.

# 20. Training and handover

Training is role-based (instructor, assistant, center manager, head-office administrator, IT personnel), delivered in person at the center with on-site coaching for the first live sessions, short Bangla videos with English subtitles and a laminated quick-reference card; no center goes live until the staff on duty have signed off their competence *\[Source: Track 23, page 17-19, Section Training\]*. Handover includes the admin guide, runbooks, the scanner configuration guide and training records *\[Source: Track 24, page 44-47, Section Decision A\]*.

# 21. Indicative one-time cost

| **Package**   | **Scope summary**                                                                             | **Indicative build price (BDT, excl. VAT)** | **With 15% contingency** | **Calendar to production**    |
|---------------|-----------------------------------------------------------------------------------------------|---------------------------------------------|--------------------------|-------------------------------|
| A Essential   | Single server, nightly backup, no offline buffer (does not meet the offline-tolerant default) | 862,500                                     | 990,000                  | 10-15 weeks                   |
| B Recommended | Managed PostgreSQL, offline-tolerant station, five API deliverables, quarterly restore drill  | 1,372,500                                   | 1,575,000                | 15-22 weeks + pilot extension |
| C Enhanced    | B plus two app servers, load balancer, database standby, HQ dashboard, more waves             | 1,710,000                                   | 1,965,000                | 20-28 weeks                   |

*Indicative only; based on an effort estimate and a planning rate not yet confirmed by Nimikh (OQ-038); scope added for Bangla-first bilingual screens may change it (RISK-043). \[Source: Track 24, page 1-2, Section Indicative table\] \[Source: Track 25, page 4, Section B9\]*

Infrastructure setup (hosting, database, backups, security configuration, monitoring, CI/CD, domain and TLS) is included in the build price *\[Source: Track 24, page 25-26, Section 15 Infra setup\]*.

# 22. Hardware and procurement cost

Hardware is a separate line, bought by BKL or the franchisee directly against Nimikh's specification; Nimikh charges configuration and installation *\[Source: Track 24, page 11-14, Section 8 Scanners\]*. Formula: hardware = check-in points x BDT 16,300 + spares x BDT 11,000 + accessories (quote). Installation is about BDT 3,750 per Dhaka center and BDT 7,500 per center outside Dhaka plus travel; after the pilot, remote-only setup is the default *\[Source: Track 24, page 24-25, Section 14 Hardware budget\]*. Center PCs, networking and internet are not included.

# 23. Recurring hosting and database cost

| **Package** | **Monthly (BDT, incl. 15% buffer)** | **Yearly (BDT)** | **Main items**                                                                              |
|-------------|-------------------------------------|------------------|---------------------------------------------------------------------------------------------|
| A           | about 3,500                         | about 42,200     | App server, backups, off-site storage, uptime monitoring                                    |
| B           | about 15,100                        | about 181,300    | App server, staging, managed PostgreSQL 2 GiB, off-site backups, monitoring, error tracking |
| C           | about 30,200                        | about 362,600    | Two app servers, load balancer, PostgreSQL with standby, monitoring                         |

*US\$ prices converted at BDT 124.35 per US\$ (Bangladesh Bank, 8 Nov 2026) with a 15% buffer for exchange, card fees and tax. \[Source: Track 24, page 26-28, Section 16 Recurring cloud\]*

# 24. Backup and maintenance cost

The off-site backup store costs about US\$1 a month at pilot scale (Backblaze B2 at US\$6.95 per TB-month, first 10 GB free) and is included in the recurring figures above *\[Source: Track 24, page 14-16, Section 9 Backup\]*. Quarterly restore drills, monthly patching and monitoring are part of every support tier; UPS battery replacement every 18-24 months and replacement scanners are BKL costs *\[Source: Track 5, page 26-27, Section Failure table\]* *\[Source: Track 24, page 30-33, Section 18 Support tiers\]*.

# 25. Support model

| **Tier** | **Coverage**                                                                                 | **Included hours** | **Indicative monthly fee (BDT)** |
|----------|----------------------------------------------------------------------------------------------|--------------------|----------------------------------|
| Basic    | Nimikh office hours, 6 days a week matched to center hours; ticket, email, WhatsApp          | 8                  | 7,500                            |
| Extended | All center operating hours incl. evenings and weekends; phone hotline                        | 20                 | 18,750                           |
| Premium  | Extended + on-call for Critical incidents outside hours; named engineer; monthly Dhaka visit | 40                 | 37,500                           |

*No 24/7 support is offered: true 24/7 cover needs about 4.2 full-time people. \[Source: Track 24, page 30-33, Section 18 Support tiers\]*

Response targets for Critical incidents are 2 h (Basic), 1 h (Extended) and 30 min (Premium); Nimikh commits to response times, not resolution times *\[Source: Track 24, page 30-33, Section Incident levels\]*. Details are in DOC-025.

# 26. Warranty and proposed SLA

A 90-day warranty after production acceptance (60 days for Package A) covers defects against the signed specification; it excludes new requirements, process changes, third-party outages, hardware and misuse *\[Source: Track 24, page 33, Section 19 Warranty\]*. Availability is offered as a measured objective (for example 99.5% monthly for the production API during center operating hours), never above the cloud provider's own SLA; service credits apply only in Package C or Premium support, capped at 10% of the month's support fee *\[Source: Track 24, page 33, Section SLA\]* *\[Source: Track 20, page 12-15, Section Availability\]*.

# 27. Assumptions and dependencies

| **ID**  | **Assumption**                                                                                         | **Source**                                                                                                 | **Risk if wrong** | **Owner** | **Validation**                   | **Due**       | **Affected docs** |
|---------|--------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------|-------------------|-----------|----------------------------------|---------------|-------------------|
| ASM-001 | Each center has, or can provide, a PC near the entrance with a free USB port for the scanning station. | *\[Source: Track 7, page 33-34, Section AS-01\]* *\[Source: Track 15, page 37, Section A4\]*               | High              | BKL       | Site survey                      | Phase 0       | DOC-012, 022      |
| ASM-006 | Centers have usable internet most operating hours with occasional outages.                             | *\[Source: Track 15, page 37, Section Assumptions\]* *\[Source: Track 16, page 35-38, Section Handoff N\]* | Medium            | BKL       | Site survey and pilot outage log | Pilot         | DOC-011           |
| ASM-010 | Center PCs run Windows.                                                                                | *\[Source: Track 22, page 36-37, Section A9\]* *\[Source: Track 1, page 33, Section Assumptions\]*         | Medium            | BKL       | Site survey                      | Phase 0       | DOC-012           |
| ASM-013 | Hardware is bought separately from the development fee.                                                | *\[Source: Track 7, page 33-34, Section AS-13\]* *\[Source: Track 24, page 1-2, Section Guardrails\]*      | Low               | BKL       | Contract                         | Contract      | DOC-001, 029      |
| ASM-018 | BKL gives approvals within 5 working days.                                                             | *\[Source: Track 24, page 34-36, Section A9\]*                                                             | Medium            | BKL       | Contract                         | Contract      | DOC-028           |
| ASM-019 | Offshore hosting is acceptable, or Bangladesh VPS hosting costs about the same.                        | *\[Source: Track 24, page 34-36, Section A6\]*                                                             | High              | BKL       | OQ-031 and counsel               | End of design | DOC-022           |
| ASM-021 | BKL can provide clean student lists in the template.                                                   | *\[Source: Track 24, page 34-36, Section A4\]*                                                             | High              | BKL       | Trial import                     | Before pilot  | DOC-046           |
| ASM-022 | The worksheet code identifies one student and is 2D-readable (unverified).                             | *\[Source: Track 24, page 34-36, Section A1\]* *\[Source: Track 23, page 49-51, Section A2\]*              | Critical          | BKL       | OQ-001 worksheet test            | Phase 0       | DOC-016           |
| ASM-026 | One scanning station per center in phase one unless queues show a need for more.                       | *\[Source: Track 9, page 78-80, Section S6\]* *\[Source: Track 20, page 17-19, Section Option B\]*         | Medium            | Joint     | Pilot queue observation          | Pilot         | DOC-011, 016      |

| **ID**  | **Dependency**                                                                                      | **Provider**    | **Needed by**          | **Affects**                             | **Source**                                                                                                 |
|---------|-----------------------------------------------------------------------------------------------------|-----------------|------------------------|-----------------------------------------|------------------------------------------------------------------------------------------------------------|
| DEP-001 | At least 50 real worksheets (both programs, several levels, new and used) from at least two centers | BKL             | Discovery week 1       | Scanner choice, parser, identity design | *\[Source: Track 24, page 34-36, Section Dependencies\]* *\[Source: Track 21, page 16-18, Section HW-01\]* |
| DEP-003 | Anonymised sample student export or register page                                                   | BKL             | Phase 0                | Import template                         | *\[Source: Track 7, page 34-36, Section DEP-03\]* *\[Source: Track 8, page 15-16, Section Import\]*        |
| DEP-004 | Legal opinion on consent, data class and hosting abroad                                             | BKL (counsel)   | Before production data | Hosting, consent gate                   | *\[Source: Track 7, page 34-36, Section DEP-04\]* *\[Source: Track 24, page 34-36, Section Dependencies\]* |
| DEP-005 | Site survey of each pilot center                                                                    | BKL with Nimikh | Phase 0                | Station setup, UPS, network             | *\[Source: Track 7, page 34-36, Section DEP-05\]* *\[Source: Track 23, page 22-24, Section Readiness\]*    |
| DEP-007 | Hosting decision                                                                                    | BKL             | End of design          | Deployment                              | *\[Source: Track 24, page 34-36, Section Dependencies\]*                                                   |
| DEP-008 | Pilot centers nominated and access granted                                                          | BKL             | RG1                    | Pilot                                   | *\[Source: Track 7, page 34-36, Section DEP-09\]* *\[Source: Track 24, page 34-36, Section Dependencies\]* |
| DEP-010 | Scanners delivered two weeks before pilot                                                           | BKL or supplier | Pilot minus 2 weeks    | Commissioning                           | *\[Source: Track 24, page 34-36, Section Dependencies\]*                                                   |
| DEP-011 | UAT testers named                                                                                   | BKL             | Before UAT             | G5                                      | *\[Source: Track 24, page 34-36, Section Dependencies\]* *\[Source: Track 21, page 42-43, Section UAT\]*   |

# 28. Exclusions

- IMS integration of any kind, automatic AB Report filing and any change to IMS *\[Source: Track 24, page 34-36, Section Exclusions\]*.

- Parent notifications, SMS, portals, native mobile apps, fees, billing, grading, timetables and learning content.

- Biometric, face, RFID or photo identification *\[Source: Track 3, page 36-38, Section Leave out of P1\]*.

- Supply, warranty and repair of hardware; center PCs, networking and internet.

- Legal advice, BKL privacy notices and consent forms, data entry and data clean-up, translation beyond agreed screens, 24/7 support.

# 29. Client responsibilities

- Provide at least 50 real worksheets in discovery week 1 and access to one or two pilot centers *\[Source: Track 24, page 34-36, Section Dependencies\]*.

- Name a BKL sponsor, an operations owner, gate signers and UAT testers *\[Source: Track 23, page 1, Section Pre-pilot musts\]*.

- Obtain a legal opinion on consent, data classification and hosting abroad before production data is loaded *\[Source: Track 19, page 32-37, Section Legal\]*.

- Provide clean student lists in the template and confirm attendance rules (DOC-032).

- Own center hardware, power, internet and student-data accuracy, and approve releases that change workflows *\[Source: Track 22, page 26-28, Section RACI\]*.

- Give approvals within 5 working days so the schedule holds *\[Source: Track 24, page 34-36, Section A9\]*.

# 30. Payment milestones

| **Milestone**         | **Share of build price** |
|-----------------------|--------------------------|
| Contract signing      | 20%                      |
| Design sign-off       | 20%                      |
| UAT sign-off          | 25%                      |
| Pilot acceptance      | 20%                      |
| Production acceptance | 15%                      |

*Proposed. Hardware is paid by BKL directly; hosting is billed to a BKL-owned account or re-billed at cost; support retainers are paid quarterly in advance. \[Source: Track 24, page 44-47, Section Decision E\]*

# 31. Next steps and approval requirements

1.  BKL reviews this proposal and the decision pack (DOC-032).

2.  Discovery meeting to answer the critical questions: worksheet code, center count and volumes, pilot centers and dates, hosting policy, support hours, hardware owner *\[Source: Track 24, page 37-39, Section Questionnaire\]*.

3.  One-week paid discovery including the worksheet test with presentation scanners *\[Source: Track 24, page 42-43, Section Recommendations\]*.

4.  Nimikh issues a binding quotation for the chosen package.

5.  Contract, data processing agreement and design kick-off.

| **Approval needed from BKL:** Package choice (OQ-055); hosting location after counsel review (OQ-031); offline depth (OQ-004); attendance rules (OQ-006, OQ-015, OQ-018); pilot centers (OQ-009); support tier (OQ-008). |
|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                                                                                                  | **Sections cited**                                                                                                                                                                                     |
|------------|----------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                                                                                               | 3-4 Current process and proposed product; 2 Phase one scope; 3 Current process                                                                                                                         |
| Track 1    | BKL, Kumon and Center Operations Research (Gemini, Undated (press cited to Apr 2026), 40 pp)       | 1, 33                                                                                                                            | BKL overview; Franchise model; Assumptions                                                                                                                                                             |
| Track 2    | Stakeholder, User and Child Behaviour Research (Claude, 1 Dec 2026, 52 pp)                         | 1                                                                                                                                | Executive summary                                                                                                                                                                                      |
| Track 3    | Child-Centric UX, Accessibility and Safeguarding Research (Claude, 1 Dec 2026, 43 pp)              | 2, 7, 36-38                                                                                                                      | Executive summary; Six states; Recommendations; Leave out of P1                                                                                                                                        |
| Track 4    | Competitor and Existing Solution Research (Claude, 1 Dec 2026, 55 pp)                              | 2                                                                                                                                | Implication                                                                                                                                                                                            |
| Track 5    | Bangladesh Hardware, Scanner and Peripheral Research (Gemini, Prices verified 1 Dec 2026, 35 pp)   | 1, 26-27, 34-35                                                                                                                  | Executive summary; Decisions; Failure table                                                                                                                                                            |
| Track 6    | Bangladesh Infrastructure, Hosting, Database and Compliance Research (Gemini, 31 Mar 2026, 24 pp)  | 1                                                                                                                                | Executive summary                                                                                                                                                                                      |
| Track 7    | Requirement Gap and Assumption Analysis (Claude, 1 Dec 2026, 52 pp)                                | 33-34, 34-36                                                                                                                     | AS-01; AS-13; DEP-03; DEP-04; DEP-05; DEP-09                                                                                                                                                           |
| Track 8    | Student Information and Enrollment Lifecycle Research (Claude, 1 Dec 2026, 51 pp)                  | 1-2, 15-16, 50-51                                                                                                                | Defaults; Privacy; Import                                                                                                                                                                              |
| Track 9    | Attendance Workflow and Business Rules Research (Claude, 1 Dec 2026, 81 pp)                        | 1, 2, 45-61, 78-80                                                                                                               | Executive summary; BKL public facts; BR-ATT-001; S6                                                                                                                                                    |
| Track 11   | Product Scope, Feature Discovery and Prioritization (Claude, 1 Dec 2026, 59 pp)                    | 1-2                                                                                                                              | Out of P1; Recommendation                                                                                                                                                                              |
| Track 12   | Reporting, Dashboard and Operational Analytics Research (Claude, 1 Dec 2026, 46 pp)                | 2                                                                                                                                | Context                                                                                                                                                                                                |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 1, 12-14                                                                                                                         | Executive summary; States and presentation                                                                                                                                                             |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 5, 1-2, 28-29                                                                                                                    | Executive summary; Day moments; Flows F1-F8                                                                                                                                                            |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 37, 1-2                                                                                                                          | Exec; A4; Assumptions                                                                                                                                                                                  |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 1-2, 2-3, 21-22, 35-38                                                                                                           | Executive summary; Why not cloud-only; Confirmed requirements; Why not fully local; Hosting; Handoff N                                                                                                 |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 1-2, 25-28, 38-39                                                                                                                | Executive summary; DB comparison; Volumes                                                                                                                                                              |
| Track 18   | API and Future IMS Integration Research (Claude, 1 Dec 2026, 45 pp)                                | 1-2, 2-4                                                                                                                         | Executive summary; Context                                                                                                                                                                             |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 1-2, 16-19, 19-20, 32-37                                                                                                         | Roles; Executive summary; Authentication; Legal                                                                                                                                                        |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 12-15, 15-17, 17-19, 27-28, 30-32, 35-45                                                                                    | Executive summary; Option B; DUR-009; Durability; Backup; Compatibility; Availability                                                                                                                  |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 1-2, 16-18, 21-23, 40-42, 42-43, 44-45                                                                                           | Pilot; Release gates; Executive summary; Failure tests; UAT; HW-01                                                                                                                                     |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 1, 14-16, 17-18, 26-28, 36-37                                                                                                    | Executive summary; 11 Backup; 12 Restore verification; A9; RACI                                                                                                                                        |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 1, 3, 4-6, 6-8, 10-11, 17-19, 22-24, 30-32, 32-36, 42-44, 49-51                                                                  | Executive summary; Public facts; Bangladesh; Roadmap; Pilot objectives; Duration; Selection criteria; Rollout; Training; A2; Readiness; Pre-pilot musts                                                |
| Track 24   | Commercial Feasibility, Cost and Proposal Strategy (Claude, 1 Dec 2026 (prices checked), 48 pp)    | 33, 1-2, 2-4, 6-9, 9-10, 10-11, 11-14, 14-16, 16-17, 20-21, 24-25, 25-26, 26-28, 28-30, 30-33, 34-36, 37-39, 39-41, 42-43, 44-47 | 23 Proposal structure; Decision F; 17 Packages; Dependencies; BKL known; 10 API readiness; 5 Architecture; 6 Hosting; 7 Database; 8 Scanners; 14 Hardware budget; 9 Backup; RPO/RTO table; 12 Timeline |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 3, 4, 1-2, 2-3                                                                                                                   | C5; B1; C3; C6; G4; B10; 2 Legal timeline; B9                                                                                                                                                          |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                                              | **Source**                         |
|-------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                                         | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                                          | Brief Part 7                       |
| AB Report                           | Monthly report in IMS where a center updates relevant student status information for the previous month.                                    | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                                      | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                                       | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                                           | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                                   | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                                          | Brief Part 7                       |
| Stay Duration                       | Calculated elapsed time between the arrival and departure of a Closed session; time on premises, not instructional time.                    | Brief Part 7; Track 9 p.19         |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                                    | Brief Part 7                       |
| Unknown Code                        | Identifier that cannot be matched to an eligible student record.                                                                            | Brief Part 7                       |
| Duplicate Scan                      | Repeated scan or event that must not create an incorrect additional attendance event.                                                       | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                                       | Brief Part 7; Track 7 CF-01        |
| API-ready                           | Designed to support future integration through controlled interfaces without fundamental rebuilding; defined by five testable deliverables. | Brief Part 7; Track 24 p.16-17     |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001).                   | Track 25 B1; Track 15 p.3-4        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                                          | Track 9 p.24-26                    |
| Debounce                            | Capture-side suppression of the same code at the same station within about 2 seconds (provisional).                                         | Track 9 BR-ATT-016; Track 25 s.3   |
| Period lock                         | Manual lock of a reporting month after the AB Report step; later corrections need approval and are flagged.                                 | Track 9 BR-ATT-027                 |
| Scanning station                    | Child-facing kiosk: a Chromium browser app in full-screen kiosk mode on a center PC with a USB scanner.                                     | Track 16 p.14; Track 13 p.1        |
| Companion agent                     | Optional small local program that reports scanner presence and station health; built only if the pilot shows a need.                        | Track 25 C5; Track 22 p.12-13      |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                                 | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).                          | Track 22 p.34 (NIST)               |
| HQ                                  | BKL head office.                                                                                                                            | Track 19 p.19                      |
| Franchisee / owner-instructor       | Owner who runs a franchised center day to day and usually acts as instructor.                                                               | Track 23 p.3; Track 8 p.2          |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                               | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                            | Track 16 p.17                      |
