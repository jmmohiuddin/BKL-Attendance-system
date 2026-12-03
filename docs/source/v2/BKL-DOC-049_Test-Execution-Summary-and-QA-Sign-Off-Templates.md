<!-- SOURCE: BKL-DOC-049_Test-Execution-Summary-and-QA-Sign-Off-Templates.docx | Drive ID: 1lT2P1GcyA33x2cCv_kZpc7qbQ4Q0hn2l | Link: https://drive.google.com/file/d/1lT2P1GcyA33x2cCv_kZpc7qbQ4Q0hn2l/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Test Execution, Test Summary and QA Sign-Off Templates**

BKL-DOC-049

*Templates for test execution logs, summary reports and gate sign-offs.*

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

| Document ID                        | BKL-DOC-049                                                                                                                            |
|------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Test Execution, Test Summary and QA Sign-Off Templates                                                                                 |
| Version                            | 1.0                                                                                                                                    |
| Status                             | Issued for BKL review                                                                                                                  |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                            |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                               |
| Project                            | BKL Student Attendance System                                                                                                          |
| Date                               | 1 December 2026                                                                                                                        |
| Document owner (role)              | Nimikh QA Lead                                                                                                                         |
| Intended audience                  | Nimikh QA, BKL approvers                                                                                                               |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                          |
| Approval status                    | Not yet approved by BKL                                                                                                                |
| Research tracks (required mapping) | Track 7, Track 20, Track 21, Track 23, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict.                           |
| Related documents                  | BKL-DOC-020, BKL-DOC-021, BKL-DOC-034, BKL-DOC-038, BKL-DOC-047, BKL-DOC-048, BKL-DOC-026                                              |
| File names                         | BKL-DOC-049_Test-Execution-Summary-and-QA-Sign-Off-Templates.docx and BKL-DOC-049_Test-Execution-Summary-and-QA-Sign-Off-Templates.pdf |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role** | **Status**                          |
|-----------------------|--------------------|-------------------------------------|
| Nimikh document owner | Nimikh QA Lead     | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin          | Pending sign-off                    |
| BKL approver          | Named by BKL       | Not yet approved by BKL             |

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

**2. Test execution log**

**3. Daily test progress**

**4. Test summary report**

**5. Quality gate sign-offs**

**6. Rollout gate sign-offs**

**7. Pilot daily reconciliation log**

**8. Pilot exit report**

**9. Requirement review record**

**10. Defect waiver**

**11. Retention of records**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Templates for test execution logs, summary reports and gate sign-offs. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** Blank templates for recording test execution, daily progress, test summary reports, quality-gate and rollout-gate sign-offs, pilot daily reconciliation, the pilot exit report, requirement review records and defect waivers. The templates contain no results; they are filled during execution.

**Audience.** Nimikh QA, BKL approvers. **Owner role.** Nimikh QA Lead.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Test execution log

| **Requirement ID** | **Test case ID** | **Level** | **Run date** | **Tester** | **Build** | **Environment** | **Actual result** | **Status (Not run / Pass / Fail / Blocked)** | **Evidence** | **Defect ref** | **Retest** |
|--------------------|------------------|-----------|--------------|------------|-----------|-----------------|-------------------|----------------------------------------------|--------------|----------------|------------|
|                    |                  |           |              |            |           |                 |                   |                                              |              |                |            |
|                    |                  |           |              |            |           |                 |                   |                                              |              |                |            |
|                    |                  |           |              |            |           |                 |                   |                                              |              |                |            |
|                    |                  |           |              |            |           |                 |                   |                                              |              |                |            |
|                    |                  |           |              |            |           |                 |                   |                                              |              |                |            |

*One row per requirement-test pair, as in Track 21's RTM format \[Source: Track 21, page 31-33, Section RTM format\]*

# 3. Daily test progress

| **Date** | **Planned** | **Run** | **Passed** | **Failed** | **Blocked** | **New defects (S1/S2/S3/S4)** | **Blockers and help needed** |
|----------|-------------|---------|------------|------------|-------------|-------------------------------|------------------------------|
|          |             |         |            |            |             |                               |                              |
|          |             |         |            |            |             |                               |                              |
|          |             |         |            |            |             |                               |                              |

# 4. Test summary report

| **Release / build**                                                         |                                      |
|-----------------------------------------------------------------------------|--------------------------------------|
| **Period**                                                                  |                                      |
| **Scope (levels and suites)**                                               |                                      |
| **Not tested and why**                                                      |                                      |
| **Results by level (run / pass / fail / blocked)**                          |                                      |
| **Requirement coverage (% of release requirement IDs with a passing test)** |                                      |
| **Open defects by severity**                                                |                                      |
| **Waivers in force**                                                        |                                      |
| **NFR measured objectives (ID, target, measured)**                          |                                      |
| **Deviations from plan**                                                    |                                      |
| **Residual risks**                                                          |                                      |
| **Recommendation**                                                          | \[ \] Ready for gate \[ \] Not ready |
| **Prepared by / date**                                                      |                                      |

Track 20 asks for a one-page quality report per release listing tests by NFR ID, exceptions and measured objectives *\[Source: Track 20, page 45-47, Section Verification\]*. Track 21 uses ISO/IEC/IEEE 29119 Part 3 templates as the reference structure *\[Source: Track 21, page 6-8, Section Test levels\]*.

# 5. Quality gate sign-offs

### G1 Internal QA complete

| **Exit criterion**                    | **Met (Y/N)** | **Evidence reference** |
|---------------------------------------|---------------|------------------------|
| All planned tests run                 |               |                        |
| RTM coverage complete for the release |               |                        |
| No open S1                            |               |                        |
| S2 list reviewed                      |               |                        |

| **Role**                | **Name** | **Organisation** | **Decision (approve / approve with conditions / reject)** | **Conditions or waivers** | **Signature** | **Date** |
|-------------------------|----------|------------------|-----------------------------------------------------------|---------------------------|---------------|----------|
| Nimikh QA lead          |          |                  |                                                           |                           |               |          |
| Nimikh engineering lead |          |                  |                                                           |                           |               |          |

### G2 Hardware validated

| **Exit criterion**                     | **Met (Y/N)** | **Evidence reference** |
|----------------------------------------|---------------|------------------------|
| Bench protocol passed (DOC-043)        |               |                        |
| Approved configuration record stored   |               |                        |
| Supported-configuration list published |               |                        |

| **Role**              | **Name** | **Organisation** | **Decision (approve / approve with conditions / reject)** | **Conditions or waivers** | **Signature** | **Date** |
|-----------------------|----------|------------------|-----------------------------------------------------------|---------------------------|---------------|----------|
| Nimikh QA lead        |          |                  |                                                           |                           |               |          |
| BKL IT representative |          |                  |                                                           |                           |               |          |

### G3 Child usability approved

| **Exit criterion**                            | **Met (Y/N)** | **Evidence reference** |
|-----------------------------------------------|---------------|------------------------|
| Two rounds complete (DOC-041)                 |               |                        |
| Thresholds set by BKL after round one and met |               |                        |
| No unresolved privacy concern                 |               |                        |

| **Role**                  | **Name** | **Organisation** | **Decision (approve / approve with conditions / reject)** | **Conditions or waivers** | **Signature** | **Date** |
|---------------------------|----------|------------------|-----------------------------------------------------------|---------------------------|---------------|----------|
| BKL program/academic lead |          |                  |                                                           |                           |               |          |
| Nimikh UX lead            |          |                  |                                                           |                           |               |          |

### G4 Security ready

| **Exit criterion**                              | **Met (Y/N)** | **Evidence reference** |
|-------------------------------------------------|---------------|------------------------|
| Agreed ASVS level verified                      |               |                        |
| No open Critical or High finding                |               |                        |
| Audit protection and backup encryption verified |               |                        |

| **Role**              | **Name** | **Organisation** | **Decision (approve / approve with conditions / reject)** | **Conditions or waivers** | **Signature** | **Date** |
|-----------------------|----------|------------------|-----------------------------------------------------------|---------------------------|---------------|----------|
| Security tester       |          |                  |                                                           |                           |               |          |
| BKL IT representative |          |                  |                                                           |                           |               |          |

### G5 Pilot ready

| **Exit criterion**                      | **Met (Y/N)** | **Evidence reference** |
|-----------------------------------------|---------------|------------------------|
| Recovery tests and restore drill passed |               |                        |
| UAT passed                              |               |                        |
| Staff trained                           |               |                        |
| Paper fallback agreed                   |               |                        |
| Support contacts in place               |               |                        |

| **Role**            | **Name** | **Organisation** | **Decision (approve / approve with conditions / reject)** | **Conditions or waivers** | **Signature** | **Date** |
|---------------------|----------|------------------|-----------------------------------------------------------|---------------------------|---------------|----------|
| BKL project sponsor |          |                  |                                                           |                           |               |          |

### G6 Production ready

| **Exit criterion**                            | **Met (Y/N)** | **Evidence reference** |
|-----------------------------------------------|---------------|------------------------|
| Pilot criteria met                            |               |                        |
| S1 closed; S2 closed or waived                |               |                        |
| Rollout, support and backup schedule approved |               |                        |
| Restore drill on production                   |               |                        |

| **Role**               | **Name** | **Organisation** | **Decision (approve / approve with conditions / reject)** | **Conditions or waivers** | **Signature** | **Date** |
|------------------------|----------|------------------|-----------------------------------------------------------|---------------------------|---------------|----------|
| BKL project sponsor    |          |                  |                                                           |                           |               |          |
| Nimikh chief executive |          |                  |                                                           |                           |               |          |

Gate criteria and signers from Track 21 *\[Source: Track 21, page 40-42, Section Release gates G1-G6\]*.

# 6. Rollout gate sign-offs

### RG1 BKL go-ahead (Gate 1)

| **Criterion**                      | **Met (Y/N)** | **Evidence reference** |
|------------------------------------|---------------|------------------------|
| Sponsor and operations owner named |               |                        |
| Worksheet code confirmed           |               |                        |
| Pilot center owner agrees          |               |                        |
| Consent approach approved by legal |               |                        |

| **Role**            | **Name** | **Organisation** | **Decision (approve / approve with conditions / reject)** | **Conditions or waivers** | **Signature** | **Date** |
|---------------------|----------|------------------|-----------------------------------------------------------|---------------------------|---------------|----------|
| BKL project sponsor |          |                  |                                                           |                           |               |          |
| BKL operations lead |          |                  |                                                           |                           |               |          |
| Nimikh project lead |          |                  |                                                           |                           |               |          |

### RG2 Go-live readiness (Gate 2)

| **Criterion**          | **Met (Y/N)** | **Evidence reference** |
|------------------------|---------------|------------------------|
| Staff signed off       |               |                        |
| Fallback drilled       |               |                        |
| Go-live date set       |               |                        |
| On-site support booked |               |                        |

| **Role**            | **Name** | **Organisation** | **Decision (approve / approve with conditions / reject)** | **Conditions or waivers** | **Signature** | **Date** |
|---------------------|----------|------------------|-----------------------------------------------------------|---------------------------|---------------|----------|
| BKL project sponsor |          |                  |                                                           |                           |               |          |
| BKL operations lead |          |                  |                                                           |                           |               |          |
| Nimikh project lead |          |                  |                                                           |                           |               |          |

### RG3 Pilot exit (Gate 3)

| **Criterion**                                  | **Met (Y/N)** | **Evidence reference** |
|------------------------------------------------|---------------|------------------------|
| At least one full month reconciled             |               |                        |
| Every failure type drilled or experienced      |               |                        |
| Usability checked for each age band            |               |                        |
| No open blocking defects; fixes re-tested live |               |                        |

| **Role**            | **Name** | **Organisation** | **Decision (approve / approve with conditions / reject)** | **Conditions or waivers** | **Signature** | **Date** |
|---------------------|----------|------------------|-----------------------------------------------------------|---------------------------|---------------|----------|
| BKL project sponsor |          |                  |                                                           |                           |               |          |
| BKL operations lead |          |                  |                                                           |                           |               |          |
| Nimikh project lead |          |                  |                                                           |                           |               |          |

### RG4 Wave readiness (Gate 4, per wave)

| **Criterion**                     | **Met (Y/N)** | **Evidence reference** |
|-----------------------------------|---------------|------------------------|
| Centers surveyed and commissioned |               |                        |
| Staff trained                     |               |                        |
| Support capacity confirmed        |               |                        |

| **Role**            | **Name** | **Organisation** | **Decision (approve / approve with conditions / reject)** | **Conditions or waivers** | **Signature** | **Date** |
|---------------------|----------|------------------|-----------------------------------------------------------|---------------------------|---------------|----------|
| BKL project sponsor |          |                  |                                                           |                           |               |          |
| BKL operations lead |          |                  |                                                           |                           |               |          |
| Nimikh project lead |          |                  |                                                           |                           |               |          |

Rollout gates from Track 23 *\[Source: Track 23, page 32-36, Section Gates 1-4\]*.

# 7. Pilot daily reconciliation log

| **Date** | **Center** | **Paper book: students present** | **System: visits** | **Matches** | **Mismatches** | **Explanation per mismatch** | **Corrections made (IDs)** | **Checked by** |
|----------|------------|----------------------------------|--------------------|-------------|----------------|------------------------------|----------------------------|----------------|
|          |            |                                  |                    |             |                |                              |                            |                |
|          |            |                                  |                    |             |                |                              |                            |                |
|          |            |                                  |                    |             |                |                              |                            |                |
|          |            |                                  |                    |             |                |                              |                            |                |

*Daily for the first two weeks, then weekly; month-end in full \[Source: Track 21, page 44-45, Section Pilot\] \[Source: Track 23, page 10-11, Section Duration\]*

# 8. Pilot exit report

| **Pilot centers and dates**                               |                                  |
|-----------------------------------------------------------|----------------------------------|
| **Baseline summary (paper)**                              |                                  |
| **Measures vs BKL thresholds**                            |                                  |
| **Non-negotiables (zero confirmed lost; complete audit)** |                                  |
| **Failure drills done**                                   |                                  |
| **Usability by age band**                                 |                                  |
| **Staff feedback**                                        |                                  |
| **Open defects and waivers**                              |                                  |
| **Recommendation**                                        | \[ \] Go \[ \] Extend \[ \] Stop |
| **BKL decision and signature**                            |                                  |

Track 23's exit review decides go, extend or stop *\[Source: Track 23, page 10-11, Section Duration\]*.

# 9. Requirement review record

| **Document and version** | **Reviewer** | **Date** | **Requirements reviewed** | **Issues found (IDs)** | **Resolved** | **Open questions raised** |
|--------------------------|--------------|----------|---------------------------|------------------------|--------------|---------------------------|
|                          |              |          |                           |                        |              |                           |
|                          |              |          |                           |                        |              |                           |
|                          |              |          |                           |                        |              |                           |

*Review checklist in DOC-034; based on Track 7's verification approach \[Source: Track 7, page 30-33, Section Verification plan\]*

# 10. Defect waiver

Use the waiver form in DOC-047. Each waiver is listed in the test summary report until closed.

# 11. Retention of records

Completed templates are stored with the release or gate record for the life of the contract; pilot records follow BKL's retention decision (OQ-016) *\[Source: Track 25, page 4, Section 5 Open items\]*.

**Related documents:** BKL-DOC-020 QA Strategy and Test Plan; BKL-DOC-021 Test Case Catalogue and Requirements Traceability Matrix; BKL-DOC-034 Software Quality Assurance (SQA) Plan; BKL-DOC-038 User Acceptance Testing (UAT) Plan and Scripts; BKL-DOC-047 Defect Management and Severity Policy; BKL-DOC-048 Release and Go-Live Readiness Checklist.

# References

| **Source** | **Title**                                                                                          | **Pages cited**          | **Sections cited**                                  |
|------------|----------------------------------------------------------------------------------------------------|--------------------------|-----------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                       | 2 Phase one scope                                   |
| Track 7    | Requirement Gap and Assumption Analysis (Claude, 1 Dec 2026, 52 pp)                                | 30-33                    | Verification plan                                   |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 45-47               | Executive summary; Verification                     |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 6-8, 31-33, 40-42, 44-45 | RTM format; Test levels; Release gates G1-G6; Pilot |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 10-11, 32-36             | Gates 1-4; Duration                                 |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4                        | 6 Rules for the documents; 5 Open items             |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                            | **Source**                         |
|-------------------------------------|---------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                       | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                        | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                    | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                     | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                         | Brief Part 7; Track 25 s.6         |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                     | Brief Part 7; Track 7 CF-01        |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001). | Track 25 B1; Track 15 p.3-4        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                        | Track 9 p.24-26                    |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).        | Track 22 p.34 (NIST)               |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.             | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                          | Track 16 p.17                      |
| RTM                                 | Requirements Traceability Matrix.                                                                                         | Brief Part 7                       |
| ASVS                                | OWASP Application Security Verification Standard (version 5.0).                                                           | Track 19 p.37-39; Track 20 p.35-45 |
