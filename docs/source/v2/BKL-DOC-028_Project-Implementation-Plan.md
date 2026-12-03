<!-- SOURCE: BKL-DOC-028_Project-Implementation-Plan.docx | Drive ID: 1VRYHvMracyIVBE3ISRimRbzh1Phy6mle | Link: https://drive.google.com/file/d/1VRYHvMracyIVBE3ISRimRbzh1Phy6mle/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Project Implementation Plan**

BKL-DOC-028

*Defines WBS, phases, milestones, dependencies, critical path, gates, RACI and resource assumptions.*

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

| Document ID                        | BKL-DOC-028                                                                                                                                          |
|------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Project Implementation Plan                                                                                                                          |
| Version                            | 1.0                                                                                                                                                  |
| Status                             | Issued for BKL review                                                                                                                                |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                          |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                             |
| Project                            | BKL Student Attendance System                                                                                                                        |
| Date                               | 1 December 2026                                                                                                                                      |
| Document owner (role)              | Nimikh Project Manager                                                                                                                               |
| Intended audience                  | BKL sponsor, Nimikh delivery team                                                                                                                    |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                        |
| Approval status                    | Not yet approved by BKL                                                                                                                              |
| Research tracks (required mapping) | Track 7, Track 11, Track 16, Track 20, Track 21, Track 22, Track 23, Track 24, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-001, BKL-DOC-026, BKL-DOC-029, BKL-DOC-030, BKL-DOC-031, BKL-DOC-020, BKL-DOC-048                                                            |
| File names                         | BKL-DOC-028_Project-Implementation-Plan.docx and BKL-DOC-028_Project-Implementation-Plan.pdf                                                         |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**     | **Status**                          |
|-----------------------|------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Project Manager | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin              | Pending sign-off                    |
| BKL approver          | Named by BKL           | Not yet approved by BKL             |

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

**2. Scope**

**3. Work breakdown structure**

**4. Phases**

**5. Milestones**

**6. Deliverables**

**7. Dependencies**

**8. Roles**

**9. RACI**

**10. Timeline**

**11. Critical path**

**12. Approval gates**

**13. Risks**

**14. Client responsibilities**

**15. Resource assumptions**

**16. Completion criteria**

**17. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Defines WBS, phases, milestones, dependencies, critical path, gates, RACI and resource assumptions. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** Scope, work breakdown, phases, milestones, deliverables, dependencies, roles, RACI, timeline, critical path, approval gates, risks, client responsibilities, resource assumptions and completion criteria for delivering Package B (Recommended). Durations come from Track 24's estimates; where this plan departs from them (the longer pilot) the change is derived and labelled.

**Audience.** BKL sponsor, Nimikh delivery team. **Owner role.** Nimikh Project Manager.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Scope

Phase one delivers the standalone attendance system (Track 11 Option B 'Operationally Complete MVP' through an Option A pilot gate); IMS integration, notifications, mobile apps, biometrics, fees and timetables are out of phase one *\[Source: Track 11, page 1-2, Section Recommendation; out of P1\]*. Phases follow the brief: 0 Discovery, 1 Standalone system, 2 IMS integration and extended features, 3 optional features.

| **Phase** | **Name**                                                              | **Content**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | **Basis**                                                                                                                |
|-----------|-----------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------|
| Phase 0   | Discovery and project validation                                      | Resolve critical BKL questions; validate worksheet identifiers with real samples; obtain sample student data; survey center computers, internet and power; bench-test scanners; agree scope; approve architecture and hosting after counsel review; establish baselines.                                                                                                                                                                                                                                                                                                                            | *\[Source: Track 25, page 4, Section 5 open items\]* *\[Source: Track 24, page 20, Section 12 Implementation timeline\]* |
| Phase 1   | Standalone attendance system (pilot release, then production release) | Independent student and identifier management; centers; authorized staff access; scanner check-in and check-out; live present list; timestamps; stay duration; history; duplicate protection; unknown-code handling; manual correction with preserved originals; basic reports and monthly summary export; scanner readiness to the extent detectable; persistence through restart; offline-tolerant scan station (bounded, subject to BKL approval of offline depth); security and privacy controls; backup and restore; essential monitoring; API-ready internal architecture; pilot and rollout. | *\[Source: Track 25, page 2, Section C5 architecture\]* *\[Source: Track 11, page 1, Section Executive summary\]*        |
| Phase 2   | IMS integration and extended capabilities                             | Actual IMS integration after paid discovery; student synchronization; attendance export or synchronization; automated AB Report support if IMS allows and BKL approves; expanded head-office reporting; additional operational integrations.                                                                                                                                                                                                                                                                                                                                                        | *\[Source: Track 18, page 4, Section API readiness levels\]* *\[Source: Track 24, page 17, Section 10 API readiness\]*   |
| Phase 3   | Optional future enhancements                                          | Only where justified and approved: additional analytics and administrative reporting; enhanced device monitoring (companion agent); additional integrations; approved mobile or notification features. No AI, biometrics, parent portals or ERP functions without a demonstrated requirement, privacy review and BKL approval.                                                                                                                                                                                                                                                                      | *\[Source: Track 11, page 1, Section Out of phase one\]*                                                                 |

# 3. Work breakdown structure

| **WBS** | **Work package**                            | **Content**                                                                                                               | **Effort (person-days, Package B)** | **Duration**                         |
|---------|---------------------------------------------|---------------------------------------------------------------------------------------------------------------------------|-------------------------------------|--------------------------------------|
| 1       | Discovery (Phase 0)                         | Worksheet test, site survey, rule decisions, signed requirements baseline                                                 | 6                                   | 1-2 wk                               |
| 2       | Product and technical design                | PRD, SDD, data and API design                                                                                             | 8                                   | 1-2 wk                               |
| 3       | Student data preparation                    | BKL-led import file preparation                                                                                           | BKL                                 | 1-3 wk                               |
| 4       | UI/UX design and prototype validation       | Prototype tested with children and instructors                                                                            | 10                                  | 2 wk                                 |
| 5       | Core development                            | Scan app 12, staff app 18, backend 25, database 4, reporting 6, security and privacy 6, API readiness 6, offline buffer 8 | 85                                  | 5-7 wk                               |
| 6       | Scanner and hardware integration            | Keyboard mode, test card, optional Web Serial                                                                             | 8                                   | 1-2 wk (parallel)                    |
| 7       | QA and hardware testing                     | Test levels, HIL bench, UAT                                                                                               | 15                                  | 2 wk                                 |
| 8       | DevOps                                      | Environments, CI/CD, monitoring, backups                                                                                  | 7                                   | within 5-7                           |
| 9       | Pilot deployment                            | Install and commission pilot centers                                                                                      | 8                                   | 1 wk                                 |
| 10      | Pilot run and improvements                  | Pilot operation and fixes                                                                                                 | 8                                   | 3-4 wk + 1-2 wk (extended, see text) |
| 11      | Production rollout, training, documentation | First wave, training, handover                                                                                            | 8                                   | 1 wk per wave                        |
| PM      | Project management (12%)                    | Planning, reporting, change control                                                                                       | 20                                  | throughout                           |

*Total 183 person-days (163 build + 20 PM at 12%); Package A 115, Package C 228 \[Source: Track 24, page 21-23, Section 13 Effort\]. Indicative; depends on DEC-032 and on Bangla-first scope (RISK-043).*

# 4. Phases

Eleven delivery phases (Track 24) inside the brief's Phase 0 and Phase 1; Phase 2 starts only after paid IMS discovery *\[Source: Track 24, page 20-21, Section 12 Timeline\]* *\[Source: Track 24, page 16-17, Section API stages\]*. Track 23's ten stages and four rollout gates run alongside for BKL's operational change *\[Source: Track 23, page 32-36, Section 16 Roadmap\]*.

# 5. Milestones

| **Milestone**                            | **Evidence**                              | **Payment (proposal)** |
|------------------------------------------|-------------------------------------------|------------------------|
| M1 Contract signed                       | Signed proposal                           | 20%                    |
| M2 Design sign-off (PRD, SDD, prototype) | Signed design baseline; scope frozen      | 20%                    |
| M3 UAT sign-off                          | Signed UAT records per role (G5 evidence) | 25%                    |
| M4 Pilot acceptance                      | Pilot exit report; RG3                    | 20%                    |
| M5 Production acceptance                 | G6 and operational acceptance             | 15%                    |

*Payment milestones DEC-028 \[Source: Track 24, page 44-47, Section Decision E\]*

# 6. Deliverables

| **Deliverable**                                       | **Phase** |
|-------------------------------------------------------|-----------|
| Web application: scanning station and staff interface | 1         |
| API with OpenAPI description                          | 1         |
| Database schema and migrations                        | 1         |
| Infrastructure as code                                | 1         |
| Test report and RTM                                   | 1         |
| Administrator guide and user manuals (DOC-027)        | 1         |
| Operations runbook (DOC-024)                          | 1         |
| Training records and competence sign-offs             | 1         |
| Scanner configuration guide                           | 1         |
| This documentation set (DOC-000 to DOC-054)           | 0-1       |

*\[Source: Track 24, page 44-47, Section Decision A deliverables\]*

# 7. Dependencies

| **ID**  | **Dependency**                                                                                      | **Provider**    | **Needed by**          | **Affects**                             | **Source**                                                                                                     |
|---------|-----------------------------------------------------------------------------------------------------|-----------------|------------------------|-----------------------------------------|----------------------------------------------------------------------------------------------------------------|
| DEP-001 | At least 50 real worksheets (both programs, several levels, new and used) from at least two centers | BKL             | Discovery week 1       | Scanner choice, parser, identity design | *\[Source: Track 24, page 34-36, Section Dependencies\]* *\[Source: Track 21, page 16-18, Section HW-01\]*     |
| DEP-002 | Observation of a full afternoon session at one or more centers                                      | BKL             | Phase 0                | Rules, workflows, placement             | *\[Source: Track 7, page 34-36, Section DEP-02\]* *\[Source: Track 1, page 39-40, Section Field\]*             |
| DEP-003 | Anonymised sample student export or register page                                                   | BKL             | Phase 0                | Import template                         | *\[Source: Track 7, page 34-36, Section DEP-03\]* *\[Source: Track 8, page 15-16, Section Import\]*            |
| DEP-004 | Legal opinion on consent, data class and hosting abroad                                             | BKL (counsel)   | Before production data | Hosting, consent gate                   | *\[Source: Track 7, page 34-36, Section DEP-04\]* *\[Source: Track 24, page 34-36, Section Dependencies\]*     |
| DEP-005 | Site survey of each pilot center                                                                    | BKL with Nimikh | Phase 0                | Station setup, UPS, network             | *\[Source: Track 7, page 34-36, Section DEP-05\]* *\[Source: Track 23, page 22-24, Section Readiness\]*        |
| DEP-006 | Scanner bench-test results                                                                          | Nimikh          | Before procurement     | Hardware BOQ                            | *\[Source: Track 7, page 34-36, Section DEP-06\]* *\[Source: Track 15, page 29-30, Section Pilot plan\]*       |
| DEP-007 | Hosting decision                                                                                    | BKL             | End of design          | Deployment                              | *\[Source: Track 24, page 34-36, Section Dependencies\]*                                                       |
| DEP-008 | Pilot centers nominated and access granted                                                          | BKL             | RG1                    | Pilot                                   | *\[Source: Track 7, page 34-36, Section DEP-09\]* *\[Source: Track 24, page 34-36, Section Dependencies\]*     |
| DEP-009 | Clean import files                                                                                  | BKL             | Before pilot           | Go-live                                 | *\[Source: Track 24, page 34-36, Section Dependencies\]*                                                       |
| DEP-010 | Scanners delivered two weeks before pilot                                                           | BKL or supplier | Pilot minus 2 weeks    | Commissioning                           | *\[Source: Track 24, page 34-36, Section Dependencies\]*                                                       |
| DEP-011 | UAT testers named                                                                                   | BKL             | Before UAT             | G5                                      | *\[Source: Track 24, page 34-36, Section Dependencies\]* *\[Source: Track 21, page 42-43, Section UAT\]*       |
| DEP-012 | BKL sponsor and operations owner named                                                              | BKL             | RG1                    | Governance                              | *\[Source: Track 23, page 32-36, Section Gate 1\]*                                                             |
| DEP-013 | Blank AB Report template and deadline                                                               | BKL             | Before build freeze    | Monthly summary                         | *\[Source: Track 12, page 43-44, Section Unknowns\]* *\[Source: Track 18, page 31-34, Section Questionnaire\]* |
| DEP-014 | Data processing agreement signed                                                                    | BKL and Nimikh  | Before production data | Legal                                   | *\[Source: Track 19, page 47-48, Section RACI\]* *\[Source: Track 17, page 34-36, Section Processors\]*        |
| DEP-015 | Cloud account in BKL's name or re-bill agreement                                                    | BKL             | Before pilot           | Hosting                                 | *\[Source: Track 24, page 26-28, Section 16 Recurring cloud\]*                                                 |
| DEP-016 | Third parties: cloud provider, ISP, scanner suppliers                                               | External        | Ongoing                | Operations                              | *\[Source: Track 22, page 23-25, Section External level\]*                                                     |

# 8. Roles

| **Role**                    | **Allocation (assumption)**    | **Responsibility**                        |
|-----------------------------|--------------------------------|-------------------------------------------|
| Technical lead (full-stack) | Full time                      | Architecture, backend, releases           |
| Developers                  | Two, full time                 | Station, staff app, backend               |
| UX designer                 | Part time                      | Prototype, child and staff usability      |
| QA                          | Part time, rising before gates | Test plan, HIL bench, UAT support         |
| Project manager             | Part time (12% of effort)      | Plan, reporting, change control           |
| BKL sponsor                 | Gate decisions                 | Approvals within 5 working days (ASM-018) |
| BKL operations owner        | Weekly                         | Pilot, training, data                     |
| BKL IT                      | As needed                      | Site survey, hosting, accounts            |

*\[Source: Track 24, page 20-21, Section Team\] \[Source: Track 23, page 36-38, Section 17 RACI\]*

# 9. RACI

| **Activity**          | **Nimikh PL** | **Nimikh engineering** | **Nimikh QA** | **BKL sponsor** | **BKL operations** | **Center manager** |
|-----------------------|---------------|------------------------|---------------|-----------------|--------------------|--------------------|
| Requirements baseline | A             | C                      | C             | A (sign)        | R                  | C                  |
| Design and prototype  | A             | R                      | C             | I               | C                  | C                  |
| Build                 | A             | R                      | C             | I               | I                  | \-                 |
| Testing and UAT       | A             | C                      | R             | I               | R (UAT)            | R (UAT)            |
| Pilot preparation     | R             | C                      | C             | A               | R                  | R                  |
| Training              | R             | C                      | \-            | I               | A                  | R (attends)        |
| Go-live decision      | C             | C                      | C (G6)        | A               | R                  | C                  |
| Rollout waves         | R             | R                      | C             | A               | R                  | R                  |

*\[Source: Track 23, page 36-38, Section RACI\]*

# 10. Timeline

<img src="media/image1.png" style="width:6.49606in;height:3.20262in" />

*Figure 1. Indicative timeline (Package B, extended pilot).*

Bars show one 22-week path. Track 24 gives best, realistic and risk-adjusted cases of 15, 18 and 22 weeks with a 3-4 week pilot. The pilot of at least a calendar month adds about 2-7 weeks, so the realistic case becomes about 20-25 weeks. This is a derived planning assumption, not a commitment.

| **Case**      | **Track 24 (3-4 week pilot)** | **With \>= 1 calendar month pilot (derived)** |
|---------------|-------------------------------|-----------------------------------------------|
| Best          | 15 weeks                      | about 17-22 weeks                             |
| Realistic     | 18 weeks                      | about 20-25 weeks                             |
| Risk-adjusted | 22 weeks                      | about 24-29 weeks                             |

*\[Source: Track 24, page 20-21, Section Scenarios\] \[Source: Track 23, page 10-11, Section Duration\]. Derived by adding 2-7 weeks (6-10 live weeks minus 3-4 weeks).*

# 11. Critical path

1.  Worksheet code answer and real samples (DEP-001, OQ-001) -\> scanner bench test -\> scanner choice and parser -\> integration.

2.  Rule decisions (OQ-006, OQ-015, OQ-018) -\> PRD sign-off -\> core development.

3.  Student data preparation by BKL (DEP-009) -\> import -\> pilot roster.

4.  Legal opinion on consent and hosting (DEP-004) -\> hosting decision (DEP-007) -\> production environment.

5.  Pilot month including the AB Report step -\> pilot exit -\> production approval.

Track 25 calls the worksheet code the biggest unknown; it blocks scanner model, parser and identity design *\[Source: Track 25, page 4, Section B1\]*. Track 16's architecture decisions (ADR-001 to ADR-013) are needed before core development *\[Source: Track 16, page 35-38, Section Handoff P\]*.

# 12. Approval gates

| **Gate**                       | **Signed by**                     | **When**                    |
|--------------------------------|-----------------------------------|-----------------------------|
| Design sign-off (scope freeze) | BKL sponsor                       | End of design               |
| G1 Internal QA complete        | Nimikh QA lead + engineering lead | Before G2-G4                |
| G2 Hardware validated          | QA lead + BKL IT                  | Before pilot                |
| G3 Child usability approved    | BKL program lead + Nimikh UX lead | Before pilot                |
| G4 Security ready              | Security tester + BKL IT          | Before pilot                |
| G5 Pilot ready                 | BKL sponsor                       | Before pilot go-live        |
| RG1-RG2                        | BKL                               | Go-ahead; go-live readiness |
| RG3 Pilot exit                 | BKL operations                    | After \>= 1 month           |
| G6 Production ready            | BKL sponsor + Nimikh CEO          | Before production           |
| RG4 Wave readiness             | BKL                               | Per wave                    |

*\[Source: Track 21, page 40-42, Section Release gates\] \[Source: Track 23, page 32-36, Section Gates 1-4\]*

# 13. Risks

| **ID**   | **Risk**                                                                                            | **Probability** | **Impact** | **Priority** | **Mitigation**                                                                                                     | **Owner** |
|----------|-----------------------------------------------------------------------------------------------------|-----------------|------------|--------------|--------------------------------------------------------------------------------------------------------------------|-----------|
| RISK-001 | Worksheet code identifies the worksheet not the student, is not machine-readable, or prints poorly. | Unknown         | High       | Critical     | Phase 0 worksheet test; fallback opaque student cards (FR-068); bench test before procurement.                     | BKL       |
| RISK-019 | Single Nimikh key person.                                                                           | High            | High       | Critical     | Two people per runbook task; documentation; two secret holders.                                                    | Nimikh    |
| RISK-020 | Scope creep toward a school ERP.                                                                    | Medium          | Medium     | Medium       | Change control; scope rule in pilot; exclusions in contract.                                                       | Joint     |
| RISK-023 | Poor student import data and clean-up effort.                                                       | High            | Medium     | High         | Template; dry run; BKL owns clean-up; data entry excluded from price.                                              | BKL       |
| RISK-024 | Unknown center count and volumes make a fixed price unsafe.                                         | High            | High       | Critical     | Indicative ranges; paid discovery; price review clause.                                                            | Joint     |
| RISK-036 | Slow BKL approvals delay the schedule.                                                              | High            | Medium     | High         | Approval turnaround in contract; decision log.                                                                     | BKL       |
| RISK-043 | Bangla-first bilingual scope not included in Track 24 effort.                                       | High            | Medium     | High         | Re-estimate localization in DOC-029; confirm in OQ-022.                                                            | Nimikh    |
| RISK-044 | Longer pilot than Track 24 assumed extends the calendar.                                            | High            | Medium     | High         | Plan the Track 24 range (15-22 weeks) plus a derived pilot extension of about 2-7 weeks; state it in the proposal. | Joint     |

# 14. Client responsibilities

- Provide at least 50 real worksheets in discovery week 1; access to pilot centers; site surveys; clean import files before the pilot; scanners two weeks before the pilot; named UAT testers; legal confirmation before production *\[Source: Track 24, page 34-36, Section Dependencies\]*.

- Make decisions and approvals within 5 working days (ASM-018); name the sponsor and operations owner (DEP-012).

- Run the paper record book in parallel during the pilot and reconcile (OPS-028).

- Own center PCs, internet, power and hardware purchase (OQ-025).

# 15. Resource assumptions

- Team as in 'Roles'; planning day rate BDT 7,500 is Nimikh's input, not a market rate, and must be confirmed (DEC-032) *\[Source: Track 24, page 1-2, Section Indicative table\]*.

- Contingency 15%; project management 12%; first wave 1-2 Dhaka centers in Track 24, extended here to two contrasting centers *\[Source: Track 24, page 43-44, Section 27 Assumptions\]*.

- Bangla-first bilingual scope and seven roles were not in Track 24's effort and need re-estimation (RISK-043) *\[Source: Track 25, page 2-3, Section Conflicts\]*.

- Pilot measures provisional NFRs before any target binds *\[Source: Track 20, page 1-2, Section MVP stance\]*.

# 16. Completion criteria

- Every requirement traced to at least one passed test in the RTM (TEST-001) *\[Source: Track 21, page 5-6, Section O1\]*.

- G1-G6 and RG1-RG3 signed; S1 defects closed; S2 closed or waived.

- Operational acceptance criteria met (DOC-022) *\[Source: Track 22, page 38-40, Section Decision M\]*.

- Documentation, runbook and training records handed over; warranty period started.

- Track 7's verification activities done: worksheet inspection, observed session, parallel run, restart durability, trial import, instructor builds one AB Report from the export *\[Source: Track 7, page 30-33, Section Verification plan\]*.

# 17. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                                                                  | **Priority** | **Owner** | **Due**                    |
|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|----------------------------|
| OQ-001 | What machine-readable code, if any, is printed on BKL Math and English worksheets: symbology, content, who prints it, and does it identify the student or only the worksheet? | Critical     | BKL       | Phase 0 (discovery week 1) |
| OQ-009 | Which centers will pilot, from what date, and can one be outside Dhaka?                                                                                                       | Critical     | BKL       | Gate RG1                   |
| OQ-038 | What day rate and margin will Nimikh use (Track 24 uses BDT 7,500 per person-day as an input)?                                                                                | High         | Nimikh    | Before quotation           |
| OQ-043 | Who signs each quality gate and rollout gate, and who are the UAT testers?                                                                                                    | High         | BKL       | Before G1                  |
| OQ-050 | Who approves for BKL and can approvals be given within 5 working days?                                                                                                        | Medium       | BKL       | Contract                   |
| OQ-055 | Which package (A, B or C) and what budget and decision date?                                                                                                                  | High         | BKL       | Contract                   |

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                              | **Sections cited**                                                                                                                                                                                         |
|------------|----------------------------------------------------------------------------------------------------|--------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                           | 2 Phase one scope                                                                                                                                                                                          |
| Track 1    | BKL, Kumon and Center Operations Research (Gemini, Undated (press cited to Apr 2026), 40 pp)       | 39-40                                                        | Field                                                                                                                                                                                                      |
| Track 7    | Requirement Gap and Assumption Analysis (Claude, 1 Dec 2026, 52 pp)                                | 30-33, 34-36                                                 | DEP-02; DEP-03; DEP-04; DEP-05; DEP-06; DEP-09; Verification plan                                                                                                                                          |
| Track 8    | Student Information and Enrollment Lifecycle Research (Claude, 1 Dec 2026, 51 pp)                  | 15-16                                                        | Import                                                                                                                                                                                                     |
| Track 11   | Product Scope, Feature Discovery and Prioritization (Claude, 1 Dec 2026, 59 pp)                    | 1, 1-2                                                       | Recommendation; out of P1; Executive summary; Out of phase one                                                                                                                                             |
| Track 12   | Reporting, Dashboard and Operational Analytics Research (Claude, 1 Dec 2026, 46 pp)                | 43-44                                                        | Unknowns                                                                                                                                                                                                   |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 29-30                                                        | Pilot plan                                                                                                                                                                                                 |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 35-38                                                        | Handoff P                                                                                                                                                                                                  |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 34-36                                                        | Processors                                                                                                                                                                                                 |
| Track 18   | API and Future IMS Integration Research (Claude, 1 Dec 2026, 45 pp)                                | 4, 31-34                                                     | API readiness levels; Questionnaire                                                                                                                                                                        |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 47-48                                                        | RACI                                                                                                                                                                                                       |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2                                                          | Executive summary; MVP stance                                                                                                                                                                              |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 5-6, 16-18, 40-42, 42-43                                     | HW-01; UAT; Release gates; O1                                                                                                                                                                              |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 23-25, 38-40                                                 | External level; Decision M                                                                                                                                                                                 |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 10-11, 22-24, 32-36, 36-38                                   | 16 Roadmap; Readiness; Gate 1; 17 RACI; RACI; Duration; Gates 1-4                                                                                                                                          |
| Track 24   | Commercial Feasibility, Cost and Proposal Strategy (Claude, 1 Dec 2026 (prices checked), 48 pp)    | 17, 20, 1-2, 16-17, 20-21, 21-23, 26-28, 34-36, 43-44, 44-47 | 12 Implementation timeline; 10 API readiness; 13 Effort; 12 Timeline; API stages; Decision E; Decision A deliverables; Dependencies; 16 Recurring cloud; Team; Scenarios; Indicative table; 27 Assumptions |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 2, 4, 2-3                                                    | 6 Rules for the documents; 5 open items; C5 architecture; B1; Conflicts; 5 Open items                                                                                                                      |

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
| Scanning station                    | Child-facing kiosk: a Chromium browser app in full-screen kiosk mode on a center PC with a USB scanner.                                     | Track 16 p.14; Track 13 p.1        |
| Companion agent                     | Optional small local program that reports scanner presence and station health; built only if the pilot shows a need.                        | Track 25 C5; Track 22 p.12-13      |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                                 | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).                          | Track 22 p.34 (NIST)               |
| Data fiduciary / processor          | Under PDPA 2026, the controller of personal data (likely BKL and/or franchisee) and the party processing on its behalf (Nimikh).            | Track 19 p.32-37; Track 17 p.34-36 |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                               | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                            | Track 16 p.17                      |
| RTM                                 | Requirements Traceability Matrix.                                                                                                           | Brief Part 7                       |
