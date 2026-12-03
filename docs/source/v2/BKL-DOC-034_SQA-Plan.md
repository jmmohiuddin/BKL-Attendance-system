<!-- SOURCE: BKL-DOC-034_SQA-Plan.docx | Drive ID: 1Qy5UdmD86qRePj2Os9A_8W5tL0ArumIK | Link: https://drive.google.com/file/d/1Qy5UdmD86qRePj2Os9A_8W5tL0ArumIK/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Software Quality Assurance (SQA) Plan**

BKL-DOC-034

*Defines QA governance, standards, reviews, audits, quality gates and compliance monitoring.*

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

| Document ID                        | BKL-DOC-034                                                                                                                                   |
|------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Software Quality Assurance (SQA) Plan                                                                                                         |
| Version                            | 1.0                                                                                                                                           |
| Status                             | Issued for BKL review                                                                                                                         |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                   |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                      |
| Project                            | BKL Student Attendance System                                                                                                                 |
| Date                               | 1 December 2026                                                                                                                               |
| Document owner (role)              | Nimikh QA Architect                                                                                                                           |
| Intended audience                  | Nimikh delivery team, BKL IT                                                                                                                  |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                 |
| Approval status                    | Not yet approved by BKL                                                                                                                       |
| Research tracks (required mapping) | Track 7, Track 19, Track 20, Track 21, Track 22, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict.                        |
| Related documents                  | BKL-DOC-020, BKL-DOC-021, BKL-DOC-017, BKL-DOC-035, BKL-DOC-036, BKL-DOC-037, BKL-DOC-038, BKL-DOC-047, BKL-DOC-048, BKL-DOC-049, BKL-DOC-030 |
| File names                         | BKL-DOC-034_SQA-Plan.docx and BKL-DOC-034_SQA-Plan.pdf                                                                                        |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**  | **Status**                          |
|-----------------------|---------------------|-------------------------------------|
| Nimikh document owner | Nimikh QA Architect | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin           | Pending sign-off                    |
| BKL approver          | Named by BKL        | Not yet approved by BKL             |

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

**2. Quality objectives**

**3. QA organisation and responsibilities**

**4. Standards applied**

**5. Requirement reviews**

**6. Design and code review standards**

**7. Documentation audits**

**8. Process audits**

**9. Quality gates**

**10. Entry and exit criteria by test level**

**11. Metrics and continuous monitoring**

**12. Compliance monitoring**

**13. Tools**

**14. Quality risks**

**15. QA and test documents**

**16. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Defines QA governance, standards, reviews, audits, quality gates and compliance monitoring. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** How quality is governed across the project, not only how software is tested: QA organisation, standards, requirement reviews, design and code review standards, documentation audits, process audits, quality gates, entry and exit criteria for each test level, metrics and continuous monitoring, and compliance monitoring. The test strategy (DOC-020) says what is tested and how; the test catalogue and traceability matrix (DOC-021) hold the test cases; this plan says who assures quality, when, and with what evidence.

**Audience.** Nimikh delivery team, BKL IT. **Owner role.** Nimikh QA Architect.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Quality objectives

Track 21 sets eight objectives that the whole QA effort serves, and uses the ISO/IEC 25010:2023 quality model (functional suitability, reliability, security, interaction capability, compatibility) as the frame *\[Source: Track 21, page 5-6, Section Objectives O1-O8\]*. Track 21's opening rule applies throughout: no pilot until the system is proven with real worksheets, real children, real center computers and real power cuts *\[Source: Track 21, page 1-2, Section Executive summary\]*.

| **\#** | **Objective**                                                    | **Evidence that it is met**                      | **Gate** |
|--------|------------------------------------------------------------------|--------------------------------------------------|----------|
| O1     | Every requirement has at least one passing test with evidence    | RTM coverage report (DOC-021, BKL-REG-002)       | G1, G6   |
| O2     | Children aged 4 and over check in and out with little or no help | Child usability rounds (DOC-041)                 | G3       |
| O3     | Scanners read real worksheets                                    | Bench-test report (DOC-043)                      | G2       |
| O4     | No confirmed scan is lost and no lost scan is shown as confirmed | Fault-injection results (DOC-044)                | G1, G5   |
| O5     | Corrections are restricted, reasoned and audited                 | Security and correction tests (DOC-040, DOC-021) | G4       |
| O6     | The system restores after computer or database loss              | Restore and DR drill records (DOC-045)           | G5, G6   |
| O7     | Staff accept the system                                          | UAT sign-off (DOC-038), pilot review             | G5, G6   |
| O8     | The API supports later IMS integration                           | API-ready acceptance tests (DOC-015, DOC-051)    | G1       |

*\[Source: Track 21, page 5-6, Section Objectives O1-O8\]*

Requirements quality matters as much as code quality: the requirements review found 44 requirements, 30 ambiguities (23 to resolve before phase one), 14 conflicts and 31 open questions, and judged the brief ready for a phased proposal but not yet for a frozen PRD *\[Source: Track 7, page 1, Section Verdict and counts\]*.

# 3. QA organisation and responsibilities

Names are not yet known; BKL names its gate signers and UAT testers (OQ-043) *\[Source: Track 21, page 53-54, Section Unknowns Q1-Q22\]*. The responsibilities below follow Track 21's gate ownership and Track 22's release rules *\[Source: Track 21, page 40-42, Section Release gates G1-G6\]* *\[Source: Track 22, page 6-7, Section Release rules\]*.

| **Role**                                                    | **Organisation**           | **Quality responsibilities**                                                                                            | **Signs**                                    |
|-------------------------------------------------------------|----------------------------|-------------------------------------------------------------------------------------------------------------------------|----------------------------------------------|
| QA lead                                                     | Nimikh                     | Owns this plan, the RTM, test execution and the defect tracker; chairs triage; publishes the per-release quality report | G1 (with engineering lead), G2 (with BKL IT) |
| Engineering lead                                            | Nimikh                     | Code review standard, CI pipeline, unit and contract tests; approves production deployments                             | G1                                           |
| Product owner                                               | Nimikh                     | Requirement clarifications; triage member; change-request impact (DOC-031)                                              | \-                                           |
| UX lead                                                     | Nimikh                     | Child and staff usability rounds; content quality (DOC-052)                                                             | G3 (with BKL program lead)                   |
| Security tester                                             | Nimikh or independent firm | Security test plan execution (DOC-040); penetration test is independent                                                 | G4 (with BKL IT)                             |
| Chief executive                                             | Nimikh                     | Final Nimikh approval for production                                                                                    | G6 (with BKL sponsor)                        |
| Project sponsor                                             | BKL                        | Pilot and production go/no-go; S1/S2 waivers                                                                            | G5, G6                                       |
| IT representative                                           | BKL                        | Hardware validation and security readiness from BKL's side                                                              | G2, G4                                       |
| Program / academic lead                                     | BKL                        | Child usability approval; safeguarding view                                                                             | G3                                           |
| UAT testers (Instructor, Center Lead, HQ administrator, IT) | BKL                        | Run UAT scripts; sign role approvals                                                                                    | UAT records (DOC-038)                        |

*\[Source: Track 21, page 40-42, Section Release gates G1-G6\] \[Source: Track 21, page 42-43, Section UAT\]*

Key-person risk applies to QA too: every QA task in this plan, including restore drills, must be executable by at least two named people *\[Source: Track 22, page 23-25, Section Key-person\]* (RISK-019).

# 4. Standards applied

| **Area**                   | **Standard or reference**                                                                                                | **How it is used**                           | **Source**                                                                                                     |
|----------------------------|--------------------------------------------------------------------------------------------------------------------------|----------------------------------------------|----------------------------------------------------------------------------------------------------------------|
| Test process and documents | ISO/IEC/IEEE 29119 (Part 3 templates)                                                                                    | Test levels, plan, case and report structure | *\[Source: Track 21, page 6-8, Section Test levels\]*                                                          |
| Product quality model      | ISO/IEC 25010:2023                                                                                                       | Quality characteristics behind the NFRs      | *\[Source: Track 21, page 5-6, Section Objectives O1-O8\]*                                                     |
| Defect classification      | ISTQB severity vs priority                                                                                               | S1-S4 and P1-P4 (DOC-047)                    | *\[Source: Track 21, page 38-40, Section Defects\]*                                                            |
| Application security       | OWASP ASVS 5.0.0 Level 1 for all, Level 2 for authentication, session, access control and logging; WSTG 4.2; Top 10:2025 | Security verification (DOC-040)              | *\[Source: Track 21, page 23-26, Section Security tests\]* *\[Source: Track 20, page 35-45, Section SEC-009\]* |
| Authentication             | NIST SP 800-63B-4                                                                                                        | Password, MFA and session rules              | *\[Source: Track 19, page 16-19, Section Authentication\]*                                                     |
| Accessibility              | WCAG 2.2 Level AA                                                                                                        | Staff screens and station (DOC-042)          | *\[Source: Track 21, page 30-31, Section Accessibility\]*                                                      |
| Recovery planning          | NIST SP 800-34; CISA 3-2-1 with an immutable copy                                                                        | Backup and DR tests (DOC-045)                | *\[Source: Track 20, page 30-32, Section NIST SP 800-34; CISA 3-2-1\]*                                         |
| Barcode print quality      | ISO/IEC 15416:2025 (linear), ISO/IEC 15415 (2D)                                                                          | Worksheet code grading (DOC-043)             | *\[Source: Track 21, page 16-18, Section Hardware testing\]*                                                   |
| Alerting                   | Symptom-based paging                                                                                                     | Monitoring tests (DOC-024)                   | *\[Source: Track 22, page 10-12, Section Monitoring\]*                                                         |
| API errors                 | RFC 9457 problem details                                                                                                 | Contract tests                               | *\[Source: Track 18, page 23-24, Section Errors\]*                                                             |

Alignment with ISO/IEC 27001 and NIST CSF 2.0 is a reference, not a certification target in phase one *\[Source: Track 19, page 37-39, Section Frameworks\]*.

# 5. Requirement reviews

Requirement review is test level 1 in Track 21's hierarchy and comes before any design freeze *\[Source: Track 21, page 6-8, Section Test levels\]*. Track 7's verification plan adds the evidence steps that no desk review can replace: worksheet inspection, observation of a full session, legal review before the PRD, prototype tests with the youngest and oldest children, and a parallel run against the paper book *\[Source: Track 7, page 30-33, Section Verification plan\]*.

| **\#** | **Review check (every requirement in DOC-003, DOC-004, DOC-005, DOC-008)**                                                                                                                                                        | **Fails when**                                              |
|--------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------|
| 1      | Has a unique ID and a citation to a research track or the brief                                                                                                                                                                   | No source, or a source that does not say it                 |
| 2      | Carries one status label: BKL-confirmed, research-recommended, assumption or provisional                                                                                                                                          | An assumption reads as a confirmed requirement              |
| 3      | Has a testable acceptance criterion with a measurable result                                                                                                                                                                      | Words like 'fast' or 'easy' without a number or check       |
| 4      | Names its phase (0-3) and priority                                                                                                                                                                                                | Phase missing or contradicts DOC-028                        |
| 5      | Depends on a BKL rule that is still open? Then its test is written with expected result 'BKL decision pending' and is Blocked, never guessed                                                                                      | A test asserts a guessed window or policy                   |
| 6      | Is consistent with Track 25 defaults and terminology                                                                                                                                                                              | Conflicts with C1-C6 or uses superseded law or size figures |
| 7      | Covers one of the 12 rules the PRD must define (arrival meaning, toggle, duplicate window, multiple visits, present and closure, duration, unknown cases, corrections, deactivation, lost code, paper back-entry, time of record) | A rule area is silent                                       |

*\[Source: Track 21, page 6-8, Section Rule\] \[Source: Track 7, page 48-50, Section PRD must define\] \[Source: Track 25, page 4, Section 6 Rules\]*

Reviewers: product owner (author), QA lead (testability), engineering lead (feasibility), UX lead (child and staff impact), BKL operations reviewer for every BKL-confirmed item. Review outcome is recorded against the document version in the register (DOC-000).

# 6. Design and code review standards

| **\#** | **Standard**                                                                                                                                               | **Basis**                                                                                                               |
|--------|------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------|
| 1      | Every change merges through a reviewed pull request; production deployment needs the engineering lead's approval; hotfixes need two-person approval        | *\[Source: Track 22, page 6-7, Section Release rules\]*                                                                 |
| 2      | The core regression suite runs on every merge and must pass (NFR-097)                                                                                      | *\[Source: Track 20, page 28-30, Section Maintainability\]* *\[Source: Track 21, page 38-40, Section Regression\]*      |
| 3      | The OpenAPI description is validated against the running API in CI; every UI action goes through /api/v1                                                   | *\[Source: Track 18, page 4-5, Section Acceptance test\]*                                                               |
| 4      | Dependency scanning, secret scanning and static analysis run in CI; dynamic scanning before each release                                                   | *\[Source: Track 19, page 44-46, Section Security testing\]*                                                            |
| 5      | Database migrations follow expand-then-contract; the schema stays backward-compatible for at least one release; the previous artifact is always deployable | *\[Source: Track 22, page 4-5, Section Migrations\]*                                                                    |
| 6      | No personal data (names, full codes) in technical logs or error pages                                                                                      | *\[Source: Track 19, page 39-42, Section Control 30\]* *\[Source: Track 20, page 35-45, Section OBS-001 to OBS-010\]*   |
| 7      | Role and center checks on every object access, with an automated cross-center test per endpoint                                                            | *\[Source: Track 16, page 19-21, Section Security\]* *\[Source: Track 19, page 44-46, Section Authorization matrix\]*   |
| 8      | One scan is one database transaction; the audit row is written in the same transaction as the correction                                                   | *\[Source: Track 17, page 31-33, Section One scan one transaction\]* *\[Source: Track 21, page 18-20, Section INT-05\]* |
| 9      | Every defect fix adds a unit or regression test that fails before the fix                                                                                  | *\[Source: Track 21, page 38-40, Section Defects\]*                                                                     |
| 10     | No user-facing string is hard-coded; every string is in the Bangla and English catalogue (DOC-052)                                                         | *\[Source: Track 14, page 30-31, Section Bangla/English\]*                                                              |
| 11     | Design reviews check every new decision against the ADRs (DOC-012) and record new ADRs                                                                     | *\[Source: Track 16, page 35-38, Section Handoff P\]*                                                                   |

Items 1-11 are drawn from the tracks; the exact review checklist used in pull requests is a Nimikh engineering standard and is kept in the repository.

# 7. Documentation audits

Each document in this set is audited at each gate it supports. The audit checks document control (ID, version, status, owner, revision history), citations (\[Source: Track N, page P, Section X\]), that every ID resolves to the register, terminology (center, PDPA 2026 (Act No. 63 of 2026), Cyber Security Act 2026, National Data Management Authority), labels for provisional and unverified items, phase numbering, and that no BKL fact is invented *\[Source: Track 25, page 4, Section 6 Rules\]*. The cross-document consistency audit (BKL-QA-001) is the record of the first audit; the readiness review (BKL-QA-002) records the professional review.

# 8. Process audits

| **Audit or review**         | **Frequency**                                          | **Owner**                        | **Evidence**                                               | **Source**                                                       |
|-----------------------------|--------------------------------------------------------|----------------------------------|------------------------------------------------------------|------------------------------------------------------------------|
| RTM coverage review         | Every sprint, from sprint 1                            | QA lead                          | RTM snapshot with coverage per requirement                 | *\[Source: Track 21, page 51-52, Section Recommendations\]*      |
| Gate audit                  | At each gate G1-G6                                     | QA lead + gate signers           | Signed gate record (DOC-049)                               | *\[Source: Track 21, page 40-42, Section Release gates\]*        |
| Defect triage               | At least weekly in test cycles; BKL joins for S1/S2    | QA lead                          | Triage minutes in the tracker                              | *\[Source: Track 21, page 38-40, Section Defects\]*              |
| Per-release quality report  | Every release                                          | QA lead                          | One page: tests by NFR ID, exceptions, measured objectives | *\[Source: Track 20, page 45-47, Section Verification\]*         |
| Alert review                | Monthly                                                | Engineering lead                 | Alert list changes                                         | *\[Source: Track 22, page 10-12, Section Monitoring\]*           |
| Restore evidence review     | Weekly automated, quarterly PITR drill, yearly full DR | Engineering lead                 | Drill records (DOC-045)                                    | *\[Source: Track 22, page 17-18, Section Restore verification\]* |
| Access review               | Quarterly                                              | BKL HQ Administrator with Nimikh | Signed access list                                         | *\[Source: Track 19, page 44-46, Section Security testing\]*     |
| Postmortem                  | After every P1 and P2                                  | Incident owner                   | Blameless postmortem (DOC-054)                             | *\[Source: Track 22, page 25-26, Section Postmortems\]*          |
| Pilot reconciliation review | Daily for 2 weeks, then weekly; month-end in full      | BKL designated person + QA lead  | Reconciliation log                                         | *\[Source: Track 21, page 44-45, Section Pilot\]*                |

# 9. Quality gates

Quality gates G1-G6 belong to QA; rollout gates RG1-RG4 belong to BKL operations (DEC-024). Both are needed: production needs G6 and BKL's operational acceptance *\[Source: Track 21, page 40-42, Section Release gates G1-G6\]* *\[Source: Track 23, page 32-36, Section Gates 1-4\]*.

| **Gate**                    | **Entry**                                  | **Exit criteria**                                                                                                                            | **Signers**                                |
|-----------------------------|--------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------|
| G1 Internal QA complete     | Feature complete for the release; CI green | All planned tests run; RTM coverage complete for the release; no open S1; S2 list known                                                      | Nimikh QA lead + engineering lead          |
| G2 Hardware validated       | G1 passed; bench available                 | Approved scanner models and configurations; supported-configuration list published (DOC-043)                                                 | Nimikh QA lead + BKL IT                    |
| G3 Child usability approved | G1 passed; prototype or release candidate  | Two rounds complete; no unresolved privacy concern; BKL sets pass thresholds after round one (DOC-041)                                       | BKL program/academic lead + Nimikh UX lead |
| G4 Security ready           | G1 passed                                  | Agreed ASVS level verified; no open Critical or High finding; audit protection and backup encryption verified (DOC-040)                      | Security tester + BKL IT                   |
| G5 Pilot ready              | G2-G4 passed                               | Recovery tests and restore drill passed; UAT passed; staff trained; paper fallback agreed; support contacts in place (DOC-048)               | BKL project sponsor                        |
| G6 Production ready         | Pilot complete                             | Pilot criteria met; all S1 closed; S2 closed or waived; rollout, support and backup schedule approved; restore drill on production (DOC-048) | BKL sponsor + Nimikh chief executive       |

*\[Source: Track 21, page 40-42, Section Release gates G1-G6\]*

G2, G3 and G4 run in parallel after G1. A failed gate returns the work to the gate that owns it. Any change after G2 to scanning, attendance rules, storage or synchronization repeats G2 and the recovery tests *\[Source: Track 21, page 40-42, Section Post-G2 changes\]*.

# 10. Entry and exit criteria by test level

| **Level**              | **Entry**                               | **Exit**                                                          | **Plan**         |
|------------------------|-----------------------------------------|-------------------------------------------------------------------|------------------|
| 1 Requirements review  | Draft requirement set                   | Review checklist passed; open rules marked 'BKL decision pending' | This plan        |
| 2 Unit                 | Code compiles                           | All unit tests pass in CI                                         | DOC-020          |
| 3 Component            | Unit tests pass                         | Component contracts pass                                          | DOC-020          |
| 4 Integration          | Components deployed to QA               | TC-INT-001 to TC-INT-008 pass                                     | DOC-021          |
| 5 End-to-end           | Integration passed                      | TC-E2E-001 to TC-E2E-010 pass                                     | DOC-021          |
| 6 Hardware-in-the-loop | Bench built; approved worksheet samples | TC-HW cases pass; configuration recorded                          | DOC-043          |
| 7 Human usability      | Ethics and consent arranged             | Rounds complete; findings logged; thresholds set by BKL           | DOC-041          |
| 8 Accessibility        | UI stable                               | Zero automated A/AA violations; manual checklist passed           | DOC-042          |
| 9 Security             | G1 passed                               | No open Critical/High; ASVS level verified                        | DOC-040          |
| 10 Performance         | Staging sized as production             | Thresholds met or exceptions approved                             | DOC-039          |
| 11 Recovery            | Station and backups configured          | Zero confirmed-but-missing; restore within RTO                    | DOC-044, DOC-045 |
| 12 UAT                 | G1 passed; training done                | Role approvals signed                                             | DOC-038          |

*\[Source: Track 21, page 6-8, Section Test levels\]*

# 11. Metrics and continuous monitoring

| **Metric**               | **Definition**                                                                                                                              | **Use**                         | **Source**                                                     |
|--------------------------|---------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------|----------------------------------------------------------------|
| Requirement coverage     | Share of requirement IDs with at least one passing test at the gate                                                                         | Gate exit (TEST-001)            | *\[Source: Track 21, page 31-33, Section RTM format\]*         |
| Open defects by severity | Count of open S1, S2, S3, S4                                                                                                                | Gate blockers (DOC-047)         | *\[Source: Track 21, page 38-40, Section Defects\]*            |
| Reopen rate              | Defects reopened after Verified                                                                                                             | Fix quality                     | Nimikh standard                                                |
| Escaped defects          | Defects first found in pilot or production                                                                                                  | Test effectiveness              | *\[Source: Track 21, page 38-40, Section Defects\]*            |
| NFR measured objectives  | Measured value per NFR ID per release                                                                                                       | Quality report                  | *\[Source: Track 20, page 45-47, Section Verification\]*       |
| Production signals       | Latency histograms, error rate, freshness, heartbeat, backup age                                                                            | Continuous monitoring (DOC-024) | *\[Source: Track 20, page 35-45, Section OBS-001 to OBS-010\]* |
| Pilot measures           | Accuracy, time accuracy, first-attempt read rate, unknown-code rate, incomplete sessions, correction integrity, availability, recovery time | Pilot exit (DOC-026)            | *\[Source: Track 21, page 44-45, Section Pilot measures\]*     |

Targets are provisional and are measured objectives, not guarantees, until BKL approves them after pilot data (RISK-026) *\[Source: Track 20, page 47-48, Section RK-02\]*. The two non-negotiables hold from day one: no confirmed scan is lost and every correction has a complete audit record *\[Source: Track 21, page 44-45, Section Non-negotiables\]*.

# 12. Compliance monitoring

| **Obligation**                                                                                                             | **How QA checks it**                                           | **Status**                                                                                                                     |
|----------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------|
| Child data protection under PDPA 2026 (Act No. 63 of 2026): guardian consent, retention, records, breach notice, transfers | DPIA (DOC-050) reviewed at G4 and G6; privacy tests in DOC-040 | Requires Bangladesh legal counsel review; section numbers to verify *\[Source: Track 25, page 1-2, Section 2 Legal timeline\]* |
| Cyber Security Act 2026 incident reporting                                                                                 | Incident tabletop before launch and yearly (DOC-054)           | Requires Bangladesh legal counsel review *\[Source: Track 19, page 42-44, Section Incident response\]*                         |
| Security baseline (ASVS level, patching SLA)                                                                               | Security verification each release; dependency alerts          | Proposed - awaiting BKL approval *\[Source: Track 20, page 35-45, Section SEC-008\]*                                           |
| Accessibility (WCAG 2.2 AA)                                                                                                | axe-core in CI plus manual checklist each release              | Proposed - awaiting BKL approval                                                                                               |
| Hosting location                                                                                                           | Counsel sign-off recorded before production data (NFR-062)     | Requires Bangladesh legal counsel review *\[Source: Track 25, page 3, Section G4 Hosting abroad\]*                             |

# 13. Tools

Track 21 lists the tool set: Playwright or Cypress for UI flows; a keystroke-injection hook to simulate keyboard-mode scanners; OpenAPI validation; k6 or Locust for load; OWASP ZAP; dependency audit; axe-core and NVDA; a shared spreadsheet RTM and defect tracker; network throttling; an injectable clock *\[Source: Track 21, page 45-47, Section Environments\]*. Tool choice is confirmed in the SDD (DOC-011).

# 14. Quality risks

| **ID**   | **Risk**                                                                                            | **Probability** | **Impact** | **Priority** | **Mitigation**                                                                                 | **Owner** |
|----------|-----------------------------------------------------------------------------------------------------|-----------------|------------|--------------|------------------------------------------------------------------------------------------------|-----------|
| RISK-001 | Worksheet code identifies the worksheet not the student, is not machine-readable, or prints poorly. | Unknown         | High       | Critical     | Phase 0 worksheet test; fallback opaque student cards (FR-068); bench test before procurement. | BKL       |
| RISK-019 | Single Nimikh key person.                                                                           | High            | High       | Critical     | Two people per runbook task; documentation; two secret holders.                                | Nimikh    |
| RISK-026 | Provisional targets copied into contracts as guarantees.                                            | Medium          | High       | High         | Label as objectives until pilot data; review after 3 months.                                   | Nimikh    |
| RISK-031 | Pilot is unrepresentative (Dhaka-only understates power risk).                                      | Medium          | Medium     | Medium       | Two contrasting centers; later varied cohort.                                                  | Joint     |
| RISK-037 | Keyboard layout or Bangla input method corrupts scanned values.                                     | Medium          | High       | High         | Layout lock; strict format; HIL tests HW-08.                                                   | Nimikh    |
| RISK-046 | Pilot behaviour changes because people are observed.                                                | Medium          | Low        | Low          | Longer observation; compare weeks.                                                             | Joint     |
| RISK-047 | Vulnerable third-party dependency.                                                                  | Medium          | Medium     | Medium       | Dependency scanning; patching SLA; lock files.                                                 | Nimikh    |

# 15. QA and test documents

| **Document** | **Role in quality assurance**                                          |
|--------------|------------------------------------------------------------------------|
| DOC-017      | Security, privacy and compliance requirements with acceptance criteria |
| DOC-020      | Test strategy                                                          |
| DOC-021      | Test catalogue and requirement traceability matrix                     |
| DOC-035      | Environments and test data                                             |
| DOC-036      | Smoke and sanity checklists                                            |
| DOC-037      | Regression plan                                                        |
| DOC-038      | UAT plan and scripts                                                   |
| DOC-039      | Performance and load                                                   |
| DOC-040      | Security testing                                                       |
| DOC-041      | Child usability                                                        |
| DOC-042      | Accessibility                                                          |
| DOC-043      | Scanner bench test                                                     |
| DOC-044      | Resilience (offline, network, power, restart)                          |
| DOC-045      | Backup restoration and DR drills                                       |
| DOC-046      | Student data import tests                                              |
| DOC-047      | Defect management and severity                                         |
| DOC-048      | Release and go-live readiness                                          |
| DOC-049      | Execution, summary and sign-off templates                              |

# 16. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                                                                  | **Priority** | **Owner** | **Due**                                |
|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|----------------------------------------|
| OQ-001 | What machine-readable code, if any, is printed on BKL Math and English worksheets: symbology, content, who prints it, and does it identify the student or only the worksheet? | Critical     | BKL       | Phase 0 (discovery week 1)             |
| OQ-006 | What are the debounce, arrival guard, departure guard, minimum stay, maximum stay and day-close time?                                                                         | High         | BKL       | Before build freeze; final after pilot |
| OQ-015 | Who may correct attendance, how far back, with which reasons, and who approves; how do single-staff centers handle approval?                                                  | High         | BKL       | Before build freeze                    |
| OQ-043 | Who signs each quality gate and rollout gate, and who are the UAT testers?                                                                                                    | High         | BKL       | Before G1                              |
| OQ-044 | What pilot pass thresholds will BKL set after the first-week baseline?                                                                                                        | High         | Joint     | Pilot week 1                           |

**Related documents:** BKL-DOC-020 QA Strategy and Test Plan; BKL-DOC-021 Test Case Catalogue and Requirements Traceability Matrix; BKL-DOC-017 Security, Privacy and Child Protection Specification; BKL-DOC-047 Defect Management and Severity Policy; BKL-DOC-048 Release and Go-Live Readiness Checklist; BKL-DOC-049 Test Execution, Test Summary and QA Sign-Off Templates.

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                                                                   | **Sections cited**                                                                                                                                                                               |
|------------|----------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                                                                | 2 Phase one scope                                                                                                                                                                                |
| Track 7    | Requirement Gap and Assumption Analysis (Claude, 1 Dec 2026, 52 pp)                                | 1, 30-33, 48-50                                                                                   | Verdict and counts; Verification plan; PRD must define                                                                                                                                           |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 30-31                                                                                             | Bangla/English                                                                                                                                                                                   |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 19-21, 35-38                                                                                      | Security; Handoff P                                                                                                                                                                              |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 31-33                                                                                             | One scan one transaction                                                                                                                                                                         |
| Track 18   | API and Future IMS Integration Research (Claude, 1 Dec 2026, 45 pp)                                | 4-5, 23-24                                                                                        | Errors; Acceptance test                                                                                                                                                                          |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 16-19, 37-39, 39-42, 42-44, 44-46                                                                 | Authentication; Frameworks; Security testing; Control 30; Authorization matrix; Incident response                                                                                                |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 28-30, 30-32, 35-45, 45-47, 47-48                                                            | Executive summary; SEC-009; NIST SP 800-34; CISA 3-2-1; Maintainability; OBS-001 to OBS-010; Verification; RK-02; SEC-008                                                                        |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 1-2, 5-6, 6-8, 16-18, 18-20, 23-26, 30-31, 31-33, 38-40, 40-42, 42-43, 44-45, 45-47, 51-52, 53-54 | Objectives O1-O8; Executive summary; Unknowns Q1-Q22; Release gates G1-G6; UAT; Test levels; Defects; Security tests; Accessibility; Hardware testing; Rule; Regression; INT-05; Recommendations |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 4-5, 6-7, 10-12, 17-18, 23-25, 25-26                                                              | Release rules; Key-person; Monitoring; Migrations; Restore verification; Postmortems                                                                                                             |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 32-36                                                                                             | Gates 1-4                                                                                                                                                                                        |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 3, 4, 1-2                                                                                         | 6 Rules for the documents; 6 Rules; 2 Legal timeline; G4 Hosting abroad; 5 Open items                                                                                                            |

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
| API-ready                           | Designed to support future integration through controlled interfaces without fundamental rebuilding; defined by five testable deliverables.                        | Brief Part 7; Track 24 p.16-17     |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001).                                          | Track 25 B1; Track 15 p.3-4        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                                                                 | Track 9 p.24-26                    |
| Debounce                            | Capture-side suppression of the same code at the same station within about 2 seconds (provisional).                                                                | Track 9 BR-ATT-016; Track 25 s.3   |
| Arrival guard / Departure guard     | Minimum time after an arrival before a scan can count as departure (provisional 5 min) and time after a departure in which a scan is a repeat (provisional 2 min). | Track 9 BR-ATT-007, BR-ATT-010     |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                                                        | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).                                                 | Track 22 p.34 (NIST)               |
| PDPA 2026                           | Personal Data Protection Act 2026 (Act No. 63 of 2026), Bangladesh. Section numbers are 'to verify' and require counsel review.                                    | Track 25 s.2 and s.6               |
| Cyber Security Act 2026             | Bangladesh cyber-security statute named per Track 25 (Track 19 renders it 'Cyber Suraksha Act 2026, Act No. 81').                                                  | Track 25 s.2; Track 19 p.32-37     |
| National Data Management Authority  | Regulator named in Track 25 for data-protection enforcement (not yet operational per Tracks 3 and 17).                                                             | Track 25 s.6                       |
| HQ                                  | BKL head office.                                                                                                                                                   | Track 19 p.19                      |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                                                      | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                                                   | Track 16 p.17                      |
| RTM                                 | Requirements Traceability Matrix.                                                                                                                                  | Brief Part 7                       |
| WCAG 2.2 AA                         | Web Content Accessibility Guidelines 2.2, conformance level AA.                                                                                                    | Track 20 p.35-45; Track 3 p.8      |
| ASVS                                | OWASP Application Security Verification Standard (version 5.0).                                                                                                    | Track 19 p.37-39; Track 20 p.35-45 |
