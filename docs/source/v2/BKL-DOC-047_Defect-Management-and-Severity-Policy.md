<!-- SOURCE: BKL-DOC-047_Defect-Management-and-Severity-Policy.docx | Drive ID: 1nSPhKUEavaZiddtT3fPNBXJxz2vbCmSI | Link: https://drive.google.com/file/d/1nSPhKUEavaZiddtT3fPNBXJxz2vbCmSI/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Defect Management and Severity Policy**

BKL-DOC-047

*Defines severity, priority, lifecycle, triage, waivers and root-cause analysis.*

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

| Document ID                        | BKL-DOC-047                                                                                                                      |
|------------------------------------|----------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Defect Management and Severity Policy                                                                                            |
| Version                            | 1.0                                                                                                                              |
| Status                             | Issued for BKL review                                                                                                            |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                      |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                         |
| Project                            | BKL Student Attendance System                                                                                                    |
| Date                               | 1 December 2026                                                                                                                  |
| Document owner (role)              | Nimikh QA Lead                                                                                                                   |
| Intended audience                  | Nimikh delivery team, BKL                                                                                                        |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                    |
| Approval status                    | Not yet approved by BKL                                                                                                          |
| Research tracks (required mapping) | Track 7, Track 10, Track 20, Track 21, Track 22, Track 23, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-020, BKL-DOC-021, BKL-DOC-034, BKL-DOC-048, BKL-DOC-049, BKL-DOC-054, BKL-DOC-025, BKL-DOC-031                           |
| File names                         | BKL-DOC-047_Defect-Management-and-Severity-Policy.docx and BKL-DOC-047_Defect-Management-and-Severity-Policy.pdf                 |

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

**2. Severity**

**3. Fix priority**

**4. Lifecycle**

**5. Defect report**

**6. Gate-blocking and non-waivable rules**

**7. Waiver form**

**8. Root-cause analysis**

**9. Defects during the pilot**

**10. Metrics**

**11. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Defines severity, priority, lifecycle, triage, waivers and root-cause analysis. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** How defects are classified, prioritised, tracked, fixed, waived and learned from: severity S1-S4, fix priority P1-P4, the lifecycle, triage, the defect report, gate-blocking and non-waivable rules, waivers, root-cause analysis, pilot defect handling and metrics. Incidents in live service are handled under DOC-054 and DOC-025; a change in behaviour that BKL wants is a change request (DOC-031), not a defect.

**Audience.** Nimikh delivery team, BKL. **Owner role.** Nimikh QA Lead.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

| **Two scales named P1-P4:** Defect fix priority (this document) and incident severity (DOC-025, DOC-054) both use P1-P4 in the research. In this set, 'priority P1' always means defect fix priority and 'incident P1' always means live-service severity. |
|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

# 2. Severity

| **Severity** | **Definition**                                                            | **Examples**                                                                                                                                 |
|--------------|---------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------|
| S1 Critical  | Data lost, wrong or exposed, or core function unusable with no workaround | A confirmed scan missing after restart; attendance on the wrong student; audit log editable; another center's data visible; station unusable |
| S2 Major     | Significant failure with a workaround                                     | Duplicate window ignored; duration wrong; correction saves without a reason; scanner disconnection not shown                                 |
| S3 Minor     | Limited impact                                                            | Report column order wrong; search slow but within tolerance; Bangla label truncated                                                          |
| S4 Cosmetic  | Appearance only                                                           | Spacing, colour shade, typo with no change of meaning                                                                                        |

*\[Source: Track 21, page 38-40, Section Defects\]*

Any breach of a mandated reliability target is S1: unknown codes creating records (NFR-011), incorrect duplicate records (NFR-012), false success (NFR-013) or loss after restart (NFR-024) *\[Source: Track 20, page 35-45, Section NFR register\]*. Track 10's FMEA identifies the failure modes behind these (false departure from a second scan, sessions never closed, a code read against the wrong student, lost events in an outage) *\[Source: Track 10, page 34-39, Section FMEA\]*.

# 3. Fix priority

| **Priority** | **Meaning**                                       |
|--------------|---------------------------------------------------|
| P1           | Fix before the next build leaves QA               |
| P2           | Fix before the next release gate                  |
| P3           | Planned for a later release                       |
| P4           | When convenient, or not at all with BKL agreement |

*\[Source: Track 21, page 38-40, Section Defects\]*

# 4. Lifecycle

<img src="media/image1.png" style="width:5.51181in;height:2.04021in" />

*Figure 1. Defect lifecycle.*

A defect is logged as New, triaged, assigned and fixed with a unit test, then retested. It is Verified and later Closed on a release candidate, or Reopened. Deferral or rejection needs a recorded reason; deferring an S1 or S2 needs BKL sign-off.

| **State**           | **Entry rule**                                     | **Who**                                                                  |
|---------------------|----------------------------------------------------|--------------------------------------------------------------------------|
| New                 | Logged with the required fields                    | Anyone                                                                   |
| Triaged             | Severity, priority, requirement and owner set      | QA lead, engineering lead, Nimikh product owner; BKL joins for S1 and S2 |
| Assigned            | Owner accepts                                      | Developer                                                                |
| Fixed               | Fix merged with a test that fails before the fix   | Developer                                                                |
| Ready for retest    | Build deployed to QA                               | Engineering lead                                                         |
| Verified / Reopened | Retest passes / fails                              | QA                                                                       |
| Closed              | Verified on a release candidate                    | QA lead                                                                  |
| Deferred / Rejected | Reason recorded; S1/S2 deferral needs BKL sign-off | QA lead (+ BKL)                                                          |

*\[Source: Track 21, page 38-40, Section Defects\]*

# 5. Defect report

| **ID**                                       | DEF-nnnn (for example DEF-0042)                                |
|----------------------------------------------|----------------------------------------------------------------|
| **Title**                                    | One line: what is wrong where                                  |
| **Environment and build**                    |                                                                |
| **Requirement and test case**                | For example FR-018, TC-ARR-001                                 |
| **Steps to reproduce**                       |                                                                |
| **Expected result (from the approved rule)** |                                                                |
| **Actual result**                            |                                                                |
| **Evidence**                                 | Screenshot, video, logs, query output; no real children's data |
| **Severity / priority**                      |                                                                |
| **Reporter and date**                        |                                                                |
| **Center (if pilot)**                        |                                                                |
| **Workaround**                               |                                                                |

If the expected result depends on a rule BKL has not confirmed, the item is not a defect: it is logged as an open question and the test stays Blocked *\[Source: Track 21, page 6-8, Section Rule\]*. Track 7's ambiguity list (for example what counts as arrival, whether a second scan toggles, what 'present' means) explains why disputes about expected behaviour are common in attendance systems *\[Source: Track 7, page 11-14, Section Ambiguities\]*.

# 6. Gate-blocking and non-waivable rules

- Any open S1 blocks every gate *\[Source: Track 21, page 38-40, Section Defects\]*.

- An open S2 blocks pilot (G5) and production (G6) unless BKL grants a time-limited waiver with a workaround.

- Defects that lose attendance, record the wrong student or weaken the audit trail can never be waived.

- For rollout, a blocking defect is one that loses, duplicates or misattributes a record, or stops a center recording by any method; Gate 3 (pilot exit) needs none open *\[Source: Track 23, page 32-36, Section Blocking defect\]*.

# 7. Waiver form

| **Defect ID and severity**                 |           |
|--------------------------------------------|-----------|
| **Why it cannot be fixed before the gate** |           |
| **Workaround for centers**                 |           |
| **Risk if the workaround fails**           |           |
| **Fix due date (time limit)**              |           |
| **Confirmed not in a non-waivable class**  | \[ \] Yes |
| **BKL approver (sponsor) and date**        |           |
| **Nimikh approver and date**               |           |

# 8. Root-cause analysis

Every S1 and S2 found after the pilot starts gets a root-cause analysis within 5 working days (Nimikh proposal), recording the cause class (requirement, design, code, configuration, hardware, data, environment, training or procedure), why tests missed it, and the preventive action *\[Source: Track 21, page 38-40, Section Defects\]*. Incidents in live service also get a blameless postmortem *\[Source: Track 22, page 25-26, Section Postmortems\]*.

# 9. Defects during the pilot

Pilot staff report problems by phone or WhatsApp to the named contact; issues appear on a visible issue log, and a weekly Bangla feedback form collects the rest *\[Source: Track 23, page 19-22, Section Feedback\]*. The weekly pilot working group reviews open items; requests for new behaviour are logged, not built, unless they fix a blocking defect *\[Source: Track 23, page 8-10, Section Scope rule\]*. Fixes are retested live before Gate 3 *\[Source: Track 23, page 32-36, Section Gate 3\]*.

# 10. Metrics

| **Metric**                                     | **Use**                   |
|------------------------------------------------|---------------------------|
| Open defects by severity and age               | Gate readiness            |
| Defects found per test level                   | Where tests are effective |
| Escaped defects (found in pilot or production) | Test gaps                 |
| Reopen rate                                    | Fix quality               |
| Waivers open and overdue                       | Risk accepted by BKL      |

# 11. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                               | **Priority** | **Owner** | **Due**      |
|--------|----------------------------------------------------------------------------|--------------|-----------|--------------|
| OQ-043 | Who signs each quality gate and rollout gate, and who are the UAT testers? | High         | BKL       | Before G1    |
| OQ-044 | What pilot pass thresholds will BKL set after the first-week baseline?     | High         | Joint     | Pilot week 1 |

**Related documents:** BKL-DOC-020 QA Strategy and Test Plan; BKL-DOC-021 Test Case Catalogue and Requirements Traceability Matrix; BKL-DOC-048 Release and Go-Live Readiness Checklist; BKL-DOC-049 Test Execution, Test Summary and QA Sign-Off Templates; BKL-DOC-054 Incident Response and Security Incident Playbook; BKL-DOC-031 Scope and Change-Control Plan.

# References

| **Source** | **Title**                                                                                          | **Pages cited**    | **Sections cited**                            |
|------------|----------------------------------------------------------------------------------------------------|--------------------|-----------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                 | 2 Phase one scope                             |
| Track 7    | Requirement Gap and Assumption Analysis (Claude, 1 Dec 2026, 52 pp)                                | 11-14              | Ambiguities                                   |
| Track 10   | Exception, Edge-Case and Failure-Mode Research (Claude, 1 Dec 2026, 60 pp)                         | 34-39              | FMEA                                          |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 35-45         | Executive summary; NFR register               |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 6-8, 38-40         | Defects; Rule                                 |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 25-26              | Postmortems                                   |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 8-10, 19-22, 32-36 | Blocking defect; Feedback; Scope rule; Gate 3 |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4                  | 6 Rules for the documents; 5 Open items       |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                     | **Source**                         |
|-------------------------------------|--------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                 | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                             | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                              | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                  | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.          | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                 | Brief Part 7                       |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                           | Brief Part 7                       |
| Unknown Code                        | Identifier that cannot be matched to an eligible student record.                                                   | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.              | Brief Part 7; Track 7 CF-01        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                 | Track 9 p.24-26                    |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                        | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns). | Track 22 p.34 (NIST)               |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.      | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                   | Track 16 p.17                      |
