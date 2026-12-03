<!-- SOURCE: BKL-DOC-002_Product-Charter-and-Strategy.docx | Drive ID: 1Y0WbhfB_liyX0ohuuPqO9tVfD-l44kGZ | Link: https://drive.google.com/file/d/1Y0WbhfB_liyX0ohuuPqO9tVfD-l44kGZ/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Product Charter and Product Strategy**

BKL-DOC-002

*Establishes what the attendance system is and is not, its objectives, scope boundaries, phases and success measures.*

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

| Document ID                        | BKL-DOC-002                                                                                                                                                         |
|------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Product Charter and Product Strategy                                                                                                                                |
| Version                            | 1.0                                                                                                                                                                 |
| Status                             | Issued for BKL review                                                                                                                                               |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                                         |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                                            |
| Project                            | BKL Student Attendance System                                                                                                                                       |
| Date                               | 1 December 2026                                                                                                                                                     |
| Document owner (role)              | Nimikh Chief Product Officer                                                                                                                                        |
| Intended audience                  | BKL management, Nimikh product team                                                                                                                                 |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                                       |
| Approval status                    | Not yet approved by BKL                                                                                                                                             |
| Research tracks (required mapping) | Track 1, Track 2, Track 4, Track 7, Track 8, Track 9, Track 10, Track 11, Track 12, Track 23, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-001, BKL-DOC-003, BKL-DOC-005, BKL-DOC-011, BKL-DOC-019, BKL-DOC-026, BKL-DOC-030, BKL-DOC-031                                                              |
| File names                         | BKL-DOC-002_Product-Charter-and-Strategy.docx and BKL-DOC-002_Product-Charter-and-Strategy.pdf                                                                      |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**           | **Status**                          |
|-----------------------|------------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Chief Product Officer | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                    | Pending sign-off                    |
| BKL approver          | Named by BKL                 | Not yet approved by BKL             |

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

**2. Product vision**

**3. Problem statement**

**4. Business objectives**

**5. Stakeholder ecosystem**

**6. Target users**

**7. Value proposition**

**8. Product principles**

**9. Scope boundaries**

**10. Phase-one MVP**

**11. Future phases**

**12. Major exclusions**

**13. Product success metrics**

**14. Dependencies**

**15. Risks**

**16. Strategic decisions**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Establishes what the attendance system is and is not, its objectives, scope boundaries, phases and success measures. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** What the BKL Student Attendance System is and is not, why it exists, who it serves, what phase one includes, and how success is measured.

**Audience.** BKL management, Nimikh product team. **Owner role.** Nimikh Chief Product Officer.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Product vision

Every child checks in and out with one simple scan, every center knows who is present right now, and BKL holds a trustworthy attendance record that needs no re-typing *\[Source: Track 11, page 1-2, Section Recommendation\]*. The design target is a four-year-old who cannot read, at a busy door, with no adult watching, and a system that never shows one child's information to others *\[Source: Track 2, page 1, Section Design target\]*.

# 3. Problem statement

Attendance lives in paper record books that are copied by hand into the monthly AB Report in IMS; staff cannot see who is in the center now, how long a child stayed, or who left without signing out *\[Source: BKL brief (Nimikh master brief Part 1), Section 3 Current process\]* *\[Source: Track 12, page 2, Section Context\]*. Students visit about twice a week *\[Source: Track 9, page 2, Section BKL public facts\]*; centers are franchise-run, with owner-instructors and assistants *\[Source: Track 1, page 1, Section Franchise model\]*. Power and internet interruptions are frequent in 2026 *\[Source: Track 11, page 1-2, Section Findings\]*.

# 4. Business objectives

| **ID**  | **Objective**                                                 | **Statement**                                                                                                                                                                                                                                                                                                        | **Basis**            | **Success measure**                                                                                            |
|---------|---------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------|----------------------------------------------------------------------------------------------------------------|
| BIZ-001 | Replace the manual attendance record book                     | Replace the center's manual attendance record book with digital capture of arrival and departure by scanning the worksheet code. *\[Source: BKL brief (Nimikh master brief Part 1), Section 3-4 Current process and proposed product\]* *\[Source: Track 7, page 5-9, Section BR-01\]*                               | BKL-confirmed        | Pilot centers run on the digital record with paper retired after the pilot gate (see DOC-026).                 |
| BIZ-002 | Give staff live visibility of who is in the center            | Center staff see which students are currently present, with arrival times and elapsed time, without waiting for the monthly AB Report. *\[Source: BKL brief (Nimikh master brief Part 1), Section 3 Current limitation and 6 Staff capabilities\]* *\[Source: Track 12, page 2, Section Context\]*                   | BKL-confirmed        | Present list matches the physical head count during pilot spot checks (T12 objective O1).                      |
| BIZ-003 | Preserve complete attendance history automatically            | Every arrival, departure, stay duration and correction is saved automatically and can be reviewed later. *\[Source: BKL brief (Nimikh master brief Part 1), Section 5 Seven-step process, step 7\]* *\[Source: Track 9, page 1, Section Executive summary\]*                                                         | BKL-confirmed        | Zero confirmed scans lost; every visit ends Closed, Corrected or explicitly Incomplete (T12 O2).               |
| BIZ-004 | Operate standalone in phase one                               | Phase one operates independently and does not connect to IMS or any other BKL system. *\[Source: BKL brief (Nimikh master brief Part 1), Section 8A Standalone system\]* *\[Source: Track 18, page 1-2, Section Executive summary\]*                                                                                 | BKL-confirmed        | No network path or credential to IMS exists in the phase-one deployment.                                       |
| BIZ-005 | Own the attendance data needed for the job                    | The Attendance System maintains the student information needed for attendance, the attendance records, times, history and correction records. *\[Source: BKL brief (Nimikh master brief Part 1), Section 8B Data ownership\]* *\[Source: Track 8, page 1-2, Section Defaults\]*                                      | BKL-confirmed        | Student register and attendance ledger operate without any external data source.                               |
| BIZ-006 | Be API-ready for later integration                            | The architecture supports later integration with IMS or other BKL systems through controlled interfaces without rebuilding. *\[Source: BKL brief (Nimikh master brief Part 1), Section 8C Future integration\]* *\[Source: Track 24, page 16-17, Section 10 API readiness\]*                                         | BKL-confirmed        | The five API-ready deliverables pass their acceptance tests (DOC-015).                                         |
| BIZ-007 | Let children of different ages check in and out themselves    | Children aged about 4 upward, with different reading and technology abilities, can check in and out with one simple scan and clear feedback. *\[Source: BKL brief (Nimikh master brief Part 1), Section 7 User characteristic\]* *\[Source: Track 13, page 1, Section Executive summary\]*                           | BKL-confirmed        | Unaided completion rates by age band meet thresholds BKL sets after usability round one.                       |
| BIZ-008 | Allow authorized correction while preserving the original     | Authorized staff correct missed or incorrect attendance; the original record remains visible in the correction history. *\[Source: BKL brief (Nimikh master brief Part 1), Section 8G Manual correction and 8H Historical preservation\]* *\[Source: Track 9, page 28-30, Section Correction model\]*                | BKL-confirmed        | 100% of corrections carry actor, time and reason, and the original remains retrievable.                        |
| BIZ-009 | Reduce effort and errors in the monthly AB Report             | Provide a monthly per-student attendance summary export that helps instructors complete the AB Report by hand. This is an aid, not an IMS connection. *\[Source: Track 7, page 5-9, Section BR-08 (implied)\]* *\[Source: Track 12, page 1-2, Section Executive summary\]*                                           | Research-recommended | Pilot instructors complete one real AB Report from the export with zero unexplained differences against paper. |
| BIZ-010 | Protect children's personal data                              | Collect only the data attendance needs, never show one child's information to others, and meet Bangladesh data-protection duties as confirmed by counsel. *\[Source: BKL brief (Nimikh master brief Part 1), Section 7 Child safeguarding and privacy\]* *\[Source: Track 19, page 1-2, Section Executive summary\]* | BKL-confirmed        | DPIA (DOC-050) approved; security acceptance criteria in DOC-017 pass.                                         |
| BIZ-011 | Keep working through Bangladesh power and internet conditions | Check-in at the center continues through short internet and power interruptions without losing confirmed scans, with a rehearsed paper fallback for longer failures. *\[Source: Track 25, page 2-3, Section C5 Architecture\]* *\[Source: Track 20, page 1-2, Section Executive summary\]*                           | Research-recommended | Zero confirmed scans lost in fault-injection and pilot; outage hours recorded (DOC-044).                       |
| BIZ-012 | Serve a growing multi-center network                          | Support BKL's current network (38 centers and over 10,000 learners as of July 2026) and be sized for at least 50 centers from launch. *\[Source: Track 25, page 2-3, Section C3 BKL size\]* *\[Source: Track 11, page 1-2, Section Findings\]*                                                                       | Research-recommended | Load tests at 10x the illustrative large scenario pass (NFR-010).                                              |

# 5. Stakeholder ecosystem

| **Stakeholder**                 | **Interest**                                          | **Influence**                    | **Source**                                                  |
|---------------------------------|-------------------------------------------------------|----------------------------------|-------------------------------------------------------------|
| Students (ages about 4 to 12+)  | Quick, private, reading-free check-in                 | Indirect (usability evidence)    | *\[Source: Track 2, page 1, Section Executive summary\]*    |
| Guardians                       | Consent, privacy, no false 'safe pickup' signal       | Indirect                         | *\[Source: Track 3, page 2, Section Finding 10\]*           |
| Owner-instructors (franchisees) | Less paperwork, exceptions-first view, AB Report help | High at center level             | *\[Source: Track 23, page 3, Section Public facts\]*        |
| Assistants                      | Simple tasks, clear corrections                       | Medium                           | *\[Source: Track 14, page 4-5, Section Personas\]*          |
| BKL head office operations      | Consistent rules, monthly data, device health, roles  | High (sponsor)                   | *\[Source: Track 2, page 49-52, Section Decisions\]*        |
| BKL IT / BRAC group IT          | Hosting policy, security, support                     | High                             | *\[Source: Track 19, page 52-53, Section Unknowns\]*        |
| Kumon Institute of Education    | Licensing of worksheets and identifiers               | Possible veto on worksheet codes | *\[Source: Track 7, page 37-40, Section Q-02\]*             |
| Nimikh                          | Deliver, operate and support                          | Delivery owner                   | *\[Source: Track 24, page 1-2, Section Executive summary\]* |

# 6. Target users

| **Role**                                  | **Description**                                                                                                     | **Type** | **Source**                                               |
|-------------------------------------------|---------------------------------------------------------------------------------------------------------------------|----------|----------------------------------------------------------|
| Student                                   | Child enrolled at a center who scans the worksheet code at the scanning station; never logs in.                     | Person   | *\[Source: Track 2, page 1, Section Executive summary\]* |
| Scanning Station                          | Device identity of the child-facing station; may only submit scans and report its status for its own center.        | Device   | *\[Source: Track 19, page 16, Section Authentication\]*  |
| Center Staff (Assistant)                  | Assistant who monitors attendance, helps children and records missed scans for today.                               | Person   | *\[Source: Track 14, page 22, Section Role matrix\]*     |
| Center Lead (Instructor / Center Manager) | Owner-instructor or center manager accountable for the center's attendance, corrections, students and exports.      | Person   | *\[Source: Track 19, page 19, Section Roles\]*           |
| HQ Viewer                                 | BKL head-office user who sees aggregates for assigned centers; enabled only if BKL approves.                        | Person   | *\[Source: Track 19, page 19, Section Roles\]*           |
| HQ Administrator                          | BKL head-office administrator for centers, users, credential rules, transfers and approvals of older corrections.   | Person   | *\[Source: Track 19, page 19, Section Roles\]*           |
| Technical Administrator (Nimikh)          | Nimikh support role for system status, devices and backups; no routine attendance edits; break-glass access logged. | Person   | *\[Source: Track 19, page 19, Section Roles\]*           |
| Auditor                                   | Read-only reviewer of reports and the audit log, if BKL appoints one.                                               | Person   | *\[Source: Track 19, page 19, Section Roles\]*           |

Personas used for design are provisional: a five-year-old pre-reader, a twelve-year-old who minds having their name on screen, an eight-year-old needing assistance, an owner-instructor who works phone-first, a center manager where that role exists, and a head-office operations user *\[Source: Track 2, page 21-23, Section Personas\]*.

# 7. Value proposition

- For children: one action, clear pictures and sounds, no reading, no embarrassment *\[Source: Track 13, page 1, Section Executive summary\]*.

- For instructors: one live screen, exceptions first, two-tap corrections, a monthly summary that shortens the AB Report step *\[Source: Track 14, page 1-2, Section Executive summary\]* *\[Source: Track 12, page 1-2, Section Executive summary\]*.

- For BKL: trustworthy, auditable records under BKL's control, ready for a later IMS link *\[Source: Track 18, page 1-2, Section Executive summary\]*.

- Against alternatives: no off-the-shelf product combines worksheet-code child scanning, one-scan toggle, live presence, audited corrections and offline-safe operation sold in Bangladesh *\[Source: Track 4, page 1, Section Executive summary\]*.

- Against biometric and school-ERP vendors already active in Bangladesh (one vendor claims face attendance in 1,200 BRAC Education Programme schools): a scan-only station avoids biometric child data and ERP scope; the proposal carries a short comparison (RISK-048) *\[Source: Track 4, page 44-45, Section Competitive risk\]*.

# 8. Product principles

1.  One action for the child; the system decides in or out *\[Source: Track 3, page 5-6, Section P1\]*.

2.  Redundant feedback: symbol, words and sound; colour never alone *\[Source: Track 3, page 5-6, Section P2\]*.

3.  Calm, not celebratory; errors point to a person *\[Source: Track 3, page 5-6, Section P4, P6\]*.

4.  Private by default: nothing on the shared screen that reveals presence, identity or routine *\[Source: Track 3, page 18-19, Section Safeguarding\]*.

5.  Scan is not attendance: every scan is evidence; attendance is derived; corrections never overwrite *\[Source: Track 9, page 1, Section Executive summary\]*.

6.  Never invent a time: missing departures stay missing until staff resolve them *\[Source: Track 10, page 1, Section Principle\]*.

7.  Works when things break: durable local save, honest status, paper fallback *\[Source: Track 3, page 5-6, Section P10\]*.

8.  Attendance system, not ERP *\[Source: Track 11, page 1-2, Section Out of P1\]*.

# 9. Scope boundaries

The system **is**: a check-in/check-out and presence record for BKL centers with a minimal student register, corrections with audit, simple reports and an API foundation. It **is not**: a student information system, LMS, fee system, timetable, parent app, biometric system or IMS replacement *\[Source: Track 11, page 1-2, Section Out of P1\]* *\[Source: Track 7, page 28-30, Section Won't\]*.

| **Phase** | **Name**                                                              | **Content**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | **Basis**                                                                                                                |
|-----------|-----------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------|
| Phase 0   | Discovery and project validation                                      | Resolve critical BKL questions; validate worksheet identifiers with real samples; obtain sample student data; survey center computers, internet and power; bench-test scanners; agree scope; approve architecture and hosting after counsel review; establish baselines.                                                                                                                                                                                                                                                                                                                            | *\[Source: Track 25, page 4, Section 5 open items\]* *\[Source: Track 24, page 20, Section 12 Implementation timeline\]* |
| Phase 1   | Standalone attendance system (pilot release, then production release) | Independent student and identifier management; centers; authorized staff access; scanner check-in and check-out; live present list; timestamps; stay duration; history; duplicate protection; unknown-code handling; manual correction with preserved originals; basic reports and monthly summary export; scanner readiness to the extent detectable; persistence through restart; offline-tolerant scan station (bounded, subject to BKL approval of offline depth); security and privacy controls; backup and restore; essential monitoring; API-ready internal architecture; pilot and rollout. | *\[Source: Track 25, page 2, Section C5 architecture\]* *\[Source: Track 11, page 1, Section Executive summary\]*        |
| Phase 2   | IMS integration and extended capabilities                             | Actual IMS integration after paid discovery; student synchronization; attendance export or synchronization; automated AB Report support if IMS allows and BKL approves; expanded head-office reporting; additional operational integrations.                                                                                                                                                                                                                                                                                                                                                        | *\[Source: Track 18, page 4, Section API readiness levels\]* *\[Source: Track 24, page 17, Section 10 API readiness\]*   |
| Phase 3   | Optional future enhancements                                          | Only where justified and approved: additional analytics and administrative reporting; enhanced device monitoring (companion agent); additional integrations; approved mobile or notification features. No AI, biometrics, parent portals or ERP functions without a demonstrated requirement, privacy review and BKL approval.                                                                                                                                                                                                                                                                      | *\[Source: Track 11, page 1, Section Out of phase one\]*                                                                 |

# 10. Phase-one MVP

Track 11 recommends Option B, an operationally complete MVP delivered through an Option A pilot gate, with Option C quoted separately *\[Source: Track 11, page 1-2, Section Recommendation\]*. The MVP has six parts: scan station, minimal student register, add-only attendance ledger, staff console, center-scoped roles and resilience *\[Source: Track 11, page 1-2, Section Six parts\]*. The full list is in DOC-003 section 'MVP and release scope'.

# 11. Future phases

Phase two covers IMS integration after paid discovery, student synchronization, attendance export or synchronization, AB Report support if IMS allows and BKL approves, and expanded head-office reporting *\[Source: Track 18, page 7-8, Section Use cases\]*. The lowest-risk first integration is the monthly attendance summary file that staff already need *\[Source: Track 18, page 7-8, Section UC7\]*. Phase three items need a demonstrated requirement, privacy review and approval.

# 12. Major exclusions

- IMS connection in phase one *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]*.

- Parent notifications or portals; departure is not a safe-handover record *\[Source: Track 3, page 2, Section Finding 10\]*.

- Photos, biometrics, geolocation, profiling *\[Source: Track 11, page 1-2, Section Decisions\]*.

- Attendance rate, rankings, learning-time claims *\[Source: Track 12, page 20-23, Section Excluded metrics\]*.

# 13. Product success metrics

Track 12 defines the metric dictionary; targets are set by BKL after the pilot baseline, never invented *\[Source: Track 12, page 20-23, Section KPI dictionary\]* *\[Source: Track 23, page 12-14, Section Success metrics\]*.

| **Metric**                      | **Definition**                                                                  | **When measured**           |
|---------------------------------|---------------------------------------------------------------------------------|-----------------------------|
| Record completeness             | Share of visits Closed or explicitly resolved (numerator and denominator shown) | Daily, pilot and production |
| Match with paper register       | Digital record agrees with paper during the pilot                               | Pilot                       |
| First-attempt scan success      | By age band                                                                     | Pilot usability             |
| Missed check-outs               | Incomplete visits per day                                                       | Daily                       |
| Manual and corrected visit rate | By reason                                                                       | Weekly                      |
| Dashboard update delay          | Scan-to-screen median and p95                                                   | Pilot                       |
| System and capture availability | During class hours                                                              | Monthly                     |
| Confirmed scans lost            | Must be zero (non-negotiable)                                                   | Always                      |

# 14. Dependencies

| **ID**  | **Dependency**                                                                                      | **Provider**  | **Needed by**          | **Affects**                             | **Source**                                                                                                     |
|---------|-----------------------------------------------------------------------------------------------------|---------------|------------------------|-----------------------------------------|----------------------------------------------------------------------------------------------------------------|
| DEP-001 | At least 50 real worksheets (both programs, several levels, new and used) from at least two centers | BKL           | Discovery week 1       | Scanner choice, parser, identity design | *\[Source: Track 24, page 34-36, Section Dependencies\]* *\[Source: Track 21, page 16-18, Section HW-01\]*     |
| DEP-002 | Observation of a full afternoon session at one or more centers                                      | BKL           | Phase 0                | Rules, workflows, placement             | *\[Source: Track 7, page 34-36, Section DEP-02\]* *\[Source: Track 1, page 39-40, Section Field\]*             |
| DEP-003 | Anonymised sample student export or register page                                                   | BKL           | Phase 0                | Import template                         | *\[Source: Track 7, page 34-36, Section DEP-03\]* *\[Source: Track 8, page 15-16, Section Import\]*            |
| DEP-004 | Legal opinion on consent, data class and hosting abroad                                             | BKL (counsel) | Before production data | Hosting, consent gate                   | *\[Source: Track 7, page 34-36, Section DEP-04\]* *\[Source: Track 24, page 34-36, Section Dependencies\]*     |
| DEP-008 | Pilot centers nominated and access granted                                                          | BKL           | RG1                    | Pilot                                   | *\[Source: Track 7, page 34-36, Section DEP-09\]* *\[Source: Track 24, page 34-36, Section Dependencies\]*     |
| DEP-012 | BKL sponsor and operations owner named                                                              | BKL           | RG1                    | Governance                              | *\[Source: Track 23, page 32-36, Section Gate 1\]*                                                             |
| DEP-013 | Blank AB Report template and deadline                                                               | BKL           | Before build freeze    | Monthly summary                         | *\[Source: Track 12, page 43-44, Section Unknowns\]* *\[Source: Track 18, page 31-34, Section Questionnaire\]* |

# 15. Risks

| **ID**   | **Risk**                                                                                            | **Probability** | **Impact** | **Priority** | **Mitigation**                                                                                 | **Owner** |
|----------|-----------------------------------------------------------------------------------------------------|-----------------|------------|--------------|------------------------------------------------------------------------------------------------|-----------|
| RISK-001 | Worksheet code identifies the worksheet not the student, is not machine-readable, or prints poorly. | Unknown         | High       | Critical     | Phase 0 worksheet test; fallback opaque student cards (FR-068); bench test before procurement. | BKL       |
| RISK-002 | Attendance rules differ from real center practice.                                                  | High            | Medium     | High         | Configurable rules; observation in discovery; pilot tuning.                                    | BKL       |
| RISK-004 | Power cuts at centers (load shedding 2026).                                                         | High            | High       | Critical     | UPS for PC and router; durable queue; paper fallback drill.                                    | BKL       |
| RISK-005 | Lawful basis for children's attendance data unclear; possible 'monitoring' restrictions.            | Unknown         | High       | Critical     | Counsel review before production; DPIA; minimisation.                                          | BKL       |
| RISK-010 | Children forget to scan out.                                                                        | High            | Medium     | High         | Day close Incomplete; closing review; reminders; onboarding.                                   | BKL       |
| RISK-020 | Scope creep toward a school ERP.                                                                    | Medium          | Medium     | Medium       | Change control; scope rule in pilot; exclusions in contract.                                   | Joint     |
| RISK-021 | BKL expects automatic AB Reports in phase one.                                                      | Medium          | Medium     | Medium       | State clearly that the export is a manual aid; IMS is phase 2.                                 | Joint     |
| RISK-030 | Franchise owners decline to participate or pay.                                                     | Unknown         | High       | Critical     | BKL-led change management; hardware funding decision.                                          | BKL       |

# 16. Strategic decisions

| **ID**  | **Decision**                                                                                                                                                                              | **Reason**                                                                                                                                                                               | **Alternatives**                                                              | **Trade-offs**                                                                                                                      | **Dependencies**                          | **Evidence**                                                                                                  | **Approval status**                  |
|---------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------|---------------------------------------------------------------------------------------------------------------|--------------------------------------|
| DEC-001 | One centrally hosted modular monolith with PostgreSQL, plus an offline-tolerant browser scanning station per center (cached minimal roster, durable queue). No database per center PC.    | Track 25 C5 resolves the architecture conflict; central data simplifies backup, updates, HQ visibility and IMS readiness while the station keeps check-in working through short outages. | Central online-only; center-local database per PC; center edge node with sync | Station loses visibility of scans made at a second station while offline; offline depth limited by browser storage                  | OQ-004 offline depth; OQ-024 connectivity | *\[Source: Track 25, page 2-3, Section C5\]* *\[Source: Track 16, page 1-2, Section Executive summary\]*      | Proposed - awaiting BKL approval     |
| DEC-004 | Every scan is an immutable event; sessions, presence and durations are derived; corrections are new linked records.                                                                       | Meets BKL requirements G and H and makes records auditable and rebuildable.                                                                                                              | Direct edit of records; full event sourcing                                   | More tables and rebuild logic                                                                                                       | \-                                        | *\[Source: Track 9, page 6-7, Section Three layers\]* *\[Source: Track 17, page 1-2, Section Four layers\]*   | Nimikh technical decision (proposed) |
| DEC-016 | Collect minimum student data only; no photos, biometrics, date of birth, guardian contact, address, national IDs, health or fee data in phase one.                                        | Data minimisation for children's data.                                                                                                                                                   | Typical school SIS fields                                                     | Less help for name disambiguation                                                                                                   | OQ-028                                    | *\[Source: Track 8, page 6-8, Section Data items\]* *\[Source: Track 19, page 21-22, Section No biometrics\]* | Proposed - awaiting BKL approval     |
| DEC-018 | Attendance is per visit, not per program, in phase one.                                                                                                                                   | Simplest model matching a physical visit; Track 9 default.                                                                                                                               | Per-program sessions                                                          | AB Report per-subject needs would require change                                                                                    | OQ-011                                    | *\[Source: Track 9, page 45-61, Section BR-ATT-033\]* *\[Source: Track 8, page 12, Section Attendance unit\]* | Proposed - awaiting BKL approval     |
| DEC-022 | Pilot reporting set: live center screen, daily register, unresolved visits, corrections log, rejected scans and monthly student summary export; HQ dashboard after confirmed need.        | Track 12 minimum set.                                                                                                                                                                    | Full analytics dashboard in phase one                                         | HQ waits for monthly data                                                                                                           | OQ-037                                    | *\[Source: Track 12, page 1-2, Section Executive summary\]*                                                   | Proposed - awaiting BKL approval     |
| DEC-023 | Pilot for at least one full calendar month including the AB Report step, at two contrasting centers (one Dhaka, one outside Dhaka if BKL agrees), with the paper record book in parallel. | Tracks 21 and 23; one AB cycle is needed to prove trust; Dhaka-only understates power risk.                                                                                              | 1-2 Dhaka centers for 3-4 weeks (Track 24)                                    | Adds about 2 to 7 weeks to the Track 24 calendar (derived: Track 23 illustrative 6-10 live weeks minus Track 24 pilot of 3-4 weeks) | OQ-009                                    | *\[Source: Track 21, page 44-45, Section Pilot\]* *\[Source: Track 23, page 10-11, Section Duration\]*        | Proposed - awaiting BKL approval     |
| DEC-025 | Lead with Package B (Recommended). Package A is kept as priced in Track 24 but labelled as not meeting the Track 25 offline-tolerant default.                                             | Package B includes managed PostgreSQL, offline buffer, PITR and quarterly drills.                                                                                                        | Lead with A (cheapest) or C                                                   | Higher price than A                                                                                                                 | OQ-055                                    | *\[Source: Track 24, page 28-30, Section 17 Packages\]* *\[Source: Track 25, page 2-3, Section C5\]*          | Proposed - awaiting BKL approval     |

Conflicts between tracks that shaped these decisions are resolved in the conflict register (CNF-04 center count, CNF-06 architecture, CNF-09 child screen) *\[Source: Track 25, page 2-3, Section 3 Conflicts\]*.

# References

| **Source** | **Title**                                                                                          | **Pages cited**                  | **Sections cited**                                                                                                                                                                                                                                                                                                                        |
|------------|----------------------------------------------------------------------------------------------------|----------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                               | 2 Phase one scope; 3 Current process; 3-4 Current process and proposed product; 3 Current limitation and 6 Staff capabilities; 5 Seven-step process, step 7; 8A Standalone system; 8B Data ownership; 8C Future integration; 7 User characteristic; 8G Manual correction and 8H Historical preservation; 7 Child safeguarding and privacy |
| Track 1    | BKL, Kumon and Center Operations Research (Gemini, Undated (press cited to Apr 2026), 40 pp)       | 1, 39-40                         | Franchise model; Field                                                                                                                                                                                                                                                                                                                    |
| Track 2    | Stakeholder, User and Child Behaviour Research (Claude, 1 Dec 2026, 52 pp)                         | 1, 21-23, 49-52                  | Design target; Executive summary; Decisions; Personas                                                                                                                                                                                                                                                                                     |
| Track 3    | Child-Centric UX, Accessibility and Safeguarding Research (Claude, 1 Dec 2026, 43 pp)              | 2, 5-6, 18-19                    | Finding 10; P1; P2; P4, P6; Safeguarding; P10                                                                                                                                                                                                                                                                                             |
| Track 4    | Competitor and Existing Solution Research (Claude, 1 Dec 2026, 55 pp)                              | 1, 44-45                         | Executive summary; Competitive risk                                                                                                                                                                                                                                                                                                       |
| Track 7    | Requirement Gap and Assumption Analysis (Claude, 1 Dec 2026, 52 pp)                                | 5-9, 28-30, 34-36, 37-40         | BR-01; BR-08 (implied); Q-02; Won't; DEP-02; DEP-03; DEP-04; DEP-09                                                                                                                                                                                                                                                                       |
| Track 8    | Student Information and Enrollment Lifecycle Research (Claude, 1 Dec 2026, 51 pp)                  | 12, 1-2, 6-8, 15-16              | Defaults; Import; Data items; Attendance unit                                                                                                                                                                                                                                                                                             |
| Track 9    | Attendance Workflow and Business Rules Research (Claude, 1 Dec 2026, 81 pp)                        | 1, 2, 6-7, 28-30, 45-61          | BKL public facts; Executive summary; Correction model; Three layers; BR-ATT-033                                                                                                                                                                                                                                                           |
| Track 10   | Exception, Edge-Case and Failure-Mode Research (Claude, 1 Dec 2026, 60 pp)                         | 1                                | Principle                                                                                                                                                                                                                                                                                                                                 |
| Track 11   | Product Scope, Feature Discovery and Prioritization (Claude, 1 Dec 2026, 59 pp)                    | 1, 1-2                           | Recommendation; Findings; Out of P1; Executive summary; Out of phase one; Six parts; Decisions                                                                                                                                                                                                                                            |
| Track 12   | Reporting, Dashboard and Operational Analytics Research (Claude, 1 Dec 2026, 46 pp)                | 2, 1-2, 20-23, 43-44             | Context; Executive summary; Excluded metrics; KPI dictionary; Unknowns                                                                                                                                                                                                                                                                    |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 1                                | Executive summary                                                                                                                                                                                                                                                                                                                         |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 22, 1-2, 4-5                     | Personas; Role matrix; Executive summary                                                                                                                                                                                                                                                                                                  |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 1-2                              | Executive summary                                                                                                                                                                                                                                                                                                                         |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 1-2                              | Four layers                                                                                                                                                                                                                                                                                                                               |
| Track 18   | API and Future IMS Integration Research (Claude, 1 Dec 2026, 45 pp)                                | 4, 1-2, 7-8, 31-34               | Executive summary; API readiness levels; Use cases; UC7; Questionnaire                                                                                                                                                                                                                                                                    |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 16, 19, 1-2, 21-22, 52-53        | Executive summary; Unknowns; Authentication; Roles; No biometrics                                                                                                                                                                                                                                                                         |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2                              | Executive summary                                                                                                                                                                                                                                                                                                                         |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 16-18, 44-45                     | HW-01; Pilot                                                                                                                                                                                                                                                                                                                              |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 3, 10-11, 12-14, 32-36           | Public facts; Success metrics; Gate 1; Duration                                                                                                                                                                                                                                                                                           |
| Track 24   | Commercial Feasibility, Cost and Proposal Strategy (Claude, 1 Dec 2026 (prices checked), 48 pp)    | 17, 20, 1-2, 16-17, 28-30, 34-36 | 10 API readiness; Executive summary; 12 Implementation timeline; Dependencies; 17 Packages                                                                                                                                                                                                                                                |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 2, 4, 2-3                        | 6 Rules for the documents; C5 Architecture; C3 BKL size; 5 open items; C5 architecture; C5; 3 Conflicts                                                                                                                                                                                                                                   |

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
| Manual Correction                   | Authorized modification of attendance information that preserves the original evidence and the correction history.                          | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                                       | Brief Part 7; Track 7 CF-01        |
| API-ready                           | Designed to support future integration through controlled interfaces without fundamental rebuilding; defined by five testable deliverables. | Brief Part 7; Track 24 p.16-17     |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001).                   | Track 25 B1; Track 15 p.3-4        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                                          | Track 9 p.24-26                    |
| Corrected / Needs review            | Session flags. Corrected = changed by a correction record; Needs review = requires staff attention.                                         | Track 9 p.24-26                    |
| Day close                           | Point (provisional: local midnight) when open sessions become Incomplete and enter the review queue.                                        | Track 9 BR-ATT-015                 |
| Scanning station                    | Child-facing kiosk: a Chromium browser app in full-screen kiosk mode on a center PC with a USB scanner.                                     | Track 16 p.14; Track 13 p.1        |
| Companion agent                     | Optional small local program that reports scanner presence and station health; built only if the pilot shows a need.                        | Track 25 C5; Track 22 p.12-13      |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                                 | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).                          | Track 22 p.34 (NIST)               |
| HQ                                  | BKL head office.                                                                                                                            | Track 19 p.19                      |
| Franchisee / owner-instructor       | Owner who runs a franchised center day to day and usually acts as instructor.                                                               | Track 23 p.3; Track 8 p.2          |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                               | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                            | Track 16 p.17                      |
