<!-- SOURCE: BKL-QA-002_Project-Readiness-and-Professional-Review-Report.docx | Drive ID: 1inWi3XS6nwYa7VVSO7OkjnGEzRb3EfmJ | Link: https://drive.google.com/file/d/1inWi3XS6nwYa7VVSO7OkjnGEzRb3EfmJ/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Project Readiness and Professional Review Report**

BKL-QA-002

*Reviews the whole set from the five perspectives in Part 13 of the brief (BKL, product, engineering, QA, commercial), records the weaknesses found and how they were corrected, and gives a readiness verdict with the decisions and assumptions that stand between this set and approval.*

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

| Document ID                        | BKL-QA-002                                                                                                                                                                                                                                                                                                   |
|------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Project Readiness and Professional Review Report                                                                                                                                                                                                                                                             |
| Version                            | 1.0                                                                                                                                                                                                                                                                                                          |
| Status                             | Issued for BKL review                                                                                                                                                                                                                                                                                        |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                                                                                                                                                                                  |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                                                                                                                                                                                     |
| Project                            | BKL Student Attendance System                                                                                                                                                                                                                                                                                |
| Date                               | 1 December 2026                                                                                                                                                                                                                                                                                              |
| Document owner (role)              | Nimikh Chief Product Officer                                                                                                                                                                                                                                                                                 |
| Intended audience                  | BKL project sponsor and Nimikh project team                                                                                                                                                                                                                                                                  |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                                                                                                                                                                                |
| Approval status                    | Not yet approved by BKL                                                                                                                                                                                                                                                                                      |
| Research tracks (required mapping) | Track 1, Track 2, Track 3, Track 4, Track 5, Track 6, Track 7, Track 8, Track 9, Track 10, Track 11, Track 12, Track 13, Track 14, Track 15, Track 16, Track 17, Track 18, Track 19, Track 20, Track 21, Track 22, Track 23, Track 24, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-000, BKL-DOC-001, BKL-DOC-003, BKL-DOC-011, BKL-DOC-020, BKL-DOC-029, BKL-DOC-030, BKL-DOC-032                                                                                                                                                                                                       |
| File names                         | BKL-QA-002_Project-Readiness-and-Professional-Review-Report.docx and BKL-QA-002_Project-Readiness-and-Professional-Review-Report.pdf                                                                                                                                                                         |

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

**2. Verdict**

**3. A. BKL client perspective**

**4. B. Product perspective**

**5. C. Engineering perspective**

**6. D. QA perspective**

**7. E. Commercial perspective**

**8. Client decisions preventing approval**

**9. Material unresolved assumptions**

**10. Recommended next steps**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Reviews the whole set from the five perspectives in Part 13 of the brief (BKL, product, engineering, QA, commercial), records the weaknesses found and how they were corrected, and gives a readiness verdict with the decisions and assumptions that stand between this set and approval. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** The complete v2 set (DOC-001 to DOC-054, DOC-000, the workbooks and BKL-QA-001), reviewed as BKL, a product lead, an engineering lead, a QA lead and a commercial lead would review it (master brief, Part 13).

**Audience.** BKL project sponsor and Nimikh project team. **Owner role.** Nimikh Chief Product Officer.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Verdict

| **Question**                                  | **Answer**                                                                                                                                                                          |
|-----------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Ready for BKL to review?                      | Yes. The set is complete, internally consistent (BKL-QA-001) and every claim cites its research.                                                                                    |
| Ready for BKL to approve as a build baseline? | No. Approval needs BKL's answers to Track 25's open items B1-B8 and four approvals of Nimikh proposals (below). Until then the affected values stay provisional.                    |
| Ready to start building?                      | Not yet. Phase 0 (discovery) comes first: real worksheets, center survey, BKL rules and the legal review *\[Source: Track 25, page 4, Section 5 Open items\]*.                      |
| Incomplete documents                          | None. Three documents have sections that stay empty by design until work happens: DOC-041 and DOC-049 (results templates) and DOC-053 (findings), because no test or study has run. |

# 3. A. BKL client perspective

<table>
<colgroup>
<col style="width: 14%" />
<col style="width: 85%" />
</colgroup>
<tbody>
<tr class="odd">
<td>Questions</td>
<td><p>Would BKL understand the proposed system, its benefits, costs, risks, operating model and responsibilities?</p>
<p>Does the proposal respond to every explicit request?</p></td>
</tr>
<tr class="even">
<td>Assessment</td>
<td>Yes, with the decision pack as the entry point. DOC-001 explains the system, benefits, indicative prices, risks, BKL's responsibilities and the next steps in plain language; DOC-033 summarises it in 16 slides; DOC-032 puts every open question in front of BKL with why it matters.</td>
</tr>
<tr class="odd">
<td>Strengths</td>
<td><p>- Every explicit request in the brief is answered: scan-only check-in and check-out, duration, live view, history, duplicate and unknown-code handling, corrections, reports, Bangla, no IMS in phase one, API readiness <em>[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope]</em>.</p>
<p>- Costs are dated, exclude VAT and show what drives them <em>[Source: Track 24, page 39-41, Section 23 Proposal structure]</em>.</p>
<p>- The operating model fits how centers run today (class schedule, staff roles) <em>[Source: Track 1, page 1, Section Schedule]</em> <em>[Source: Track 1, page 10, Section Roles]</em> and what existing attendance products do and do not cover <em>[Source: Track 4, page 1, Section Executive summary]</em>.</p></td>
</tr>
<tr class="even">
<td>Weaknesses found</td>
<td><p>- The proposal relies on BKL answers that BKL may not expect to give so early (worksheet code, consent, hosting).</p>
<p>- The set is large; BKL needs to know where to start.</p></td>
</tr>
<tr class="odd">
<td>Corrections made</td>
<td>- DOC-000 has a 'find the document you asked for' table and a reading order; DOC-032 now opens with the ten Track 25 items mapped to their questions.</td>
</tr>
<tr class="even">
<td>Remaining gaps</td>
<td>- BKL has not seen or reacted to any of it; its answers may change scope (handled by DOC-031).</td>
</tr>
</tbody>
</table>

# 4. B. Product perspective

<table>
<colgroup>
<col style="width: 14%" />
<col style="width: 85%" />
</colgroup>
<tbody>
<tr class="odd">
<td>Questions</td>
<td><p>Is the product appropriately scoped?</p>
<p>Does it solve the actual attendance problem?</p>
<p>Is it simple for children and staff?</p></td>
</tr>
<tr class="even">
<td>Assessment</td>
<td>Yes. Phase one is an attendance system, not a school ERP: Track 11's operationally complete MVP through a pilot gate, with IMS, notifications, fees and biometrics excluded <em>[Source: Track 11, page 1-2, Section Recommendation]</em>.</td>
</tr>
<tr class="odd">
<td>Strengths</td>
<td><p>- Replaces the paper book with one scan in and one scan out, records duration, and gives staff a live view and a month-end summary for the AB Report <em>[Source: BKL brief (Nimikh master brief Part 1), Section 3-4 Current process and proposed product]</em>.</p>
<p>- Children do nothing but present a code; four feedback families in amber, never red, and no personal data beyond a short display name <em>[Source: Track 13, page 1, Section Executive summary]</em>.</p>
<p>- Staff work from one Today screen with no charts in the MVP <em>[Source: Track 14, page 1-2, Section Exec]</em>.</p>
<p>- Station states and wording rest on research with children and their guardians <em>[Source: Track 3, page 7, Section Six states]</em> <em>[Source: Track 2, page 21-23, Section Personas]</em>.</p></td>
</tr>
<tr class="even">
<td>Weaknesses found</td>
<td><p>- Release scope was stated differently in the proposal and the PRD.</p>
<p>- The state model was not visibly tied to the user flows.</p></td>
</tr>
<tr class="odd">
<td>Corrections made</td>
<td>- Release scope now comes from the requirement register in DOC-001, DOC-003 and DOC-031; DOC-006 maps each flow step to the state model (BKL-QA-001 checks 1 and 4).</td>
</tr>
<tr class="even">
<td>Remaining gaps</td>
<td><p>- Child and staff usability are desk-based until the studies in DOC-041 and DOC-053 run.</p>
<p>- If the worksheet code does not identify the student, student cards change onboarding (OQ-001).</p></td>
</tr>
</tbody>
</table>

# 5. C. Engineering perspective

<table>
<colgroup>
<col style="width: 14%" />
<col style="width: 85%" />
</colgroup>
<tbody>
<tr class="odd">
<td>Questions</td>
<td>Can an experienced engineering team implement the product without repeatedly guessing about business rules, permissions, data and exception handling?</td>
</tr>
<tr class="even">
<td>Assessment</td>
<td>Largely yes. Rules, permissions, data, API and exceptions are specified to implementation level, with provisional values clearly marked.</td>
</tr>
<tr class="odd">
<td>Strengths</td>
<td><p>- 36 business rules with parameters, state diagrams, invalid transitions and acceptance examples (DOC-005) <em>[Source: Track 9, page 45-61, Section Business rules BR-ATT-001 to BR-ATT-036]</em>.</p>
<p>- Seven roles with a permission matrix and center scope (DOC-008, DOC-017) <em>[Source: Track 19, page 19-20, Section Roles]</em>.</p>
<p>- 115 FRs mapped to 15 components; 24 entities with a field-level dictionary; versioned REST API with idempotency and RFC 9457 errors (DOC-011, DOC-013, DOC-014, DOC-015) <em>[Source: Track 17, page 28-31, Section Timestamps]</em> <em>[Source: Track 18, page 8-10, Section Identifiers]</em>.</p>
<p>- Student lifecycle and import rules are explicit (DOC-008, DOC-046) <em>[Source: Track 8, page 12-14, Section Status lifecycle]</em>; edge cases and recovery have named handling (DOC-005, DOC-006) <em>[Source: Track 10, page 58, Section Recovery]</em>.</p></td>
</tr>
<tr class="even">
<td>Weaknesses found</td>
<td>- No entity held reporting-period locks; the API lacked administration resources; DOC-005 omitted three rules from its tables.</td>
</tr>
<tr class="odd">
<td>Corrections made</td>
<td>- Fixed and re-checked (BKL-QA-001 checks 3, 9 and 10).</td>
</tr>
<tr class="even">
<td>Remaining gaps</td>
<td>- Values marked provisional (guards, debounce, day close, retention) can change after BKL decides (OQ-006, OQ-016); the scanner mode depends on B7 (OQ-007); offline depth on B4 (OQ-004).</td>
</tr>
</tbody>
</table>

# 6. D. QA perspective

<table>
<colgroup>
<col style="width: 14%" />
<col style="width: 85%" />
</colgroup>
<tbody>
<tr class="odd">
<td>Questions</td>
<td><p>Can each requirement be tested objectively?</p>
<p>Are failure and real-world scenarios sufficiently covered?</p></td>
</tr>
<tr class="even">
<td>Assessment</td>
<td>Yes. Every requirement has an objective test and real-world failure cases have their own plans.</td>
</tr>
<tr class="odd">
<td>Strengths</td>
<td><p>- 454 requirement IDs traced to 355 test cases (BKL-REG-002); every NFR has a target and a method (DOC-018).</p>
<p>- Separate plans for offline, power loss and restart (DOC-044), restore drills (DOC-045), scanner bench tests (DOC-043), performance (DOC-039), security (DOC-040), child usability (DOC-041), accessibility (DOC-042) and UAT (DOC-038) <em>[Source: Track 21, page 1-2, Section Executive summary]</em>.</p>
<p>- Pilot exit is measured against the paper register with every mismatch explained <em>[Source: Track 20, page 45-47, Section Pilot exit]</em>.</p>
<p>- Scanner acceptance follows a bench and pilot protocol with real worksheets <em>[Source: Track 5, page 30, Section Pilot protocol]</em>; the 30 ambiguities Track 7 found in the brief are each specified or tracked <em>[Source: Track 7, page 1, Section Verdict and counts]</em>.</p></td>
</tr>
<tr class="even">
<td>Weaknesses found</td>
<td>- One test-evidence field named a table that the data model calls differently.</td>
</tr>
<tr class="odd">
<td>Corrections made</td>
<td>- Corrected (BKL-QA-001 check 17).</td>
</tr>
<tr class="even">
<td>Remaining gaps</td>
<td><p>- No test has run; results, findings and sign-offs are templates (DOC-041, DOC-049, DOC-053).</p>
<p>- Test-lab equipment and the penetration test need quotes.</p></td>
</tr>
</tbody>
</table>

# 7. E. Commercial perspective

<table>
<colgroup>
<col style="width: 14%" />
<col style="width: 85%" />
</colgroup>
<tbody>
<tr class="odd">
<td>Questions</td>
<td>Does the proposal cover implementation, hardware, hosting, database, backup, training, support, recurring cost, exclusions and change requests?</td>
</tr>
<tr class="even">
<td>Assessment</td>
<td>Yes for structure and scope; the price is indicative until Nimikh sets its own rate and re-estimates effort.</td>
</tr>
<tr class="odd">
<td>Strengths</td>
<td><p>- DOC-001 covers one-time build, hardware, hosting and database, backup, training, support tiers, warranty, assumptions, exclusions, client responsibilities and payment milestones <em>[Source: Track 24, page 39-41, Section 23 Proposal structure]</em>.</p>
<p>- Change requests follow DOC-031; DOC-029 keeps internal cost, operating cost and client price apart and invents no salaries or margin.</p>
<p>- Recurring operations (monitoring, backups, releases, restore drills) are planned and costed <em>[Source: Track 22, page 6-7, Section Release rules]</em> <em>[Source: Track 22, page 17-18, Section Restore verification]</em>; hosting reflects Bangladesh connectivity <em>[Source: Track 6, page 2, Section Connectivity]</em>.</p></td>
</tr>
<tr class="even">
<td>Weaknesses found</td>
<td><p>- The proposal's support table shows included hours next to the monthly fee, from which a per-hour basis can be inferred.</p>
<p>- Track 24's effort predates the Bangla-first, seven-role scope.</p></td>
</tr>
<tr class="odd">
<td>Corrections made</td>
<td>- Flagged for Nimikh's decision rather than changed, because the figures are Track 24's (OQ-038, RISK-043).</td>
</tr>
<tr class="even">
<td>Remaining gaps</td>
<td>- Nimikh day rate and margin (OQ-038); effort re-estimate (RISK-043); quotes for the penetration test and test-lab kit; BKL's package and budget choice (OQ-055).</td>
</tr>
</tbody>
</table>

# 8. Client decisions preventing approval

Track 25 lists ten items only BKL, its counsel or Nimikh can close *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **Item** | **Decision needed**                                                                 | **Who**          | **Open questions**     | **What it unblocks**                                 |
|----------|-------------------------------------------------------------------------------------|------------------|------------------------|------------------------------------------------------|
| B1       | Worksheet code format, what it identifies, who prints it, permission to use it      | BKL              | OQ-001, OQ-002         | Scanner model, code parser, identity design          |
| B2       | Whether children take worksheets home; whether a code can be lost, copied or shared | BKL              | OQ-003                 | Check-in fallback and misuse rules                   |
| B3       | Center list, PCs per center, operating system, browser, internet type, power backup | BKL              | OQ-023, OQ-024         | Hosting size, offline design, hardware quote         |
| B4       | How long a center must keep working without internet                                | BKL              | OQ-004                 | Offline depth                                        |
| B5       | Data fiduciary, guardian consent, data class, hosting abroad                        | BKL with counsel | OQ-010, OQ-029, OQ-031 | Hosting region, consent screens, contract            |
| B6       | Duplicate window, minimum and maximum stay, end-of-day cutoff, several visits a day | BKL              | OQ-006                 | Attendance rules and tests                           |
| B7       | Whether a live 'scanner connected' light is mandatory                               | BKL              | OQ-007                 | Scanner mode; Web Serial or companion agent          |
| B8       | Support hours, response times, budget range, pilot centers and dates                | BKL              | OQ-008, OQ-009         | Support quote, timeline                              |
| B9       | Nimikh's day rate and margin                                                        | Nimikh           | OQ-038                 | Every price                                          |
| B10      | IMS documentation for phase two                                                     | BKL              | OQ-036                 | Phase-two discovery; excluded from phase-one pricing |

BKL must also approve these Nimikh proposals:

| **ID** | **Question**                                                                                                                                                      | **Priority** | **Owner** | **Due**                 |
|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|-------------------------|
| OQ-005 | How many centers operate now and in 12-24 months, how many active students per center, how many check-in points, and how many arrivals in the busiest 15 minutes? | Critical     | BKL       | Phase 0                 |
| OQ-021 | What may the station show on success: generic confirmation, a personal symbol, or the short display name?                                                         | High         | BKL       | After usability round 1 |
| OQ-033 | Does BKL approve the proposed RPO 15 min / RTO 4 h, backup retention and drill schedule?                                                                          | Medium       | BKL       | Before production       |
| OQ-055 | Which package (A, B or C) and what budget and decision date?                                                                                                      | High         | BKL       | Contract                |

# 9. Material unresolved assumptions

| **ID**  | **Assumption**                                                                   | **Source**                                                                                                 | **Risk if wrong** | **Owner** | **Validation**                   | **Due**           | **Affected docs** |
|---------|----------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------|-------------------|-----------|----------------------------------|-------------------|-------------------|
| ASM-006 | Centers have usable internet most operating hours with occasional outages.       | *\[Source: Track 15, page 37, Section Assumptions\]* *\[Source: Track 16, page 35-38, Section Handoff N\]* | Medium            | BKL       | Site survey and pilot outage log | Pilot             | DOC-011           |
| ASM-008 | BKL collects guardian consent at enrollment.                                     | *\[Source: Track 12, page 43, Section A11\]*                                                               | High              | BKL       | OQ-029                           | Before production | DOC-050           |
| ASM-019 | Offshore hosting is acceptable, or Bangladesh VPS hosting costs about the same.  | *\[Source: Track 24, page 34-36, Section A6\]*                                                             | High              | BKL       | OQ-031 and counsel               | End of design     | DOC-022           |
| ASM-021 | BKL can provide clean student lists in the template.                             | *\[Source: Track 24, page 34-36, Section A4\]*                                                             | High              | BKL       | Trial import                     | Before pilot      | DOC-046           |
| ASM-022 | The worksheet code identifies one student and is 2D-readable (unverified).       | *\[Source: Track 24, page 34-36, Section A1\]* *\[Source: Track 23, page 49-51, Section A2\]*              | Critical          | BKL       | OQ-001 worksheet test            | Phase 0           | DOC-016           |
| ASM-023 | Planning day rate of BDT 7,500 per person-day.                                   | *\[Source: Track 24, page 21-23, Section Sensitivity\]* *\[Source: Track 25, page 4, Section B9\]*         | High              | Nimikh    | OQ-038                           | Before quotation  | DOC-029           |
| ASM-026 | One scanning station per center in phase one unless queues show a need for more. | *\[Source: Track 9, page 78-80, Section S6\]* *\[Source: Track 20, page 17-19, Section Option B\]*         | Medium            | Joint     | Pilot queue observation          | Pilot             | DOC-011, 016      |
| ASM-028 | Attendance retention placeholder of 3 years online, then archive.                | *\[Source: Track 24, page 34-36, Section A7\]*                                                             | High              | BKL       | OQ-016                           | Before production | DOC-014           |

# 10. Recommended next steps

1.  BKL reviews DOC-001 and DOC-033, then works through DOC-032 in the first discovery meeting.

2.  BKL provides at least 50 real worksheets and access to one or two centers; Nimikh runs the bench test (DOC-043) *\[Source: Track 25, page 4, Section B1\]*.

3.  BKL's counsel answers the data-protection questions (DOC-050, OQ-010, OQ-029, OQ-031).

4.  Nimikh sets its day rate, re-estimates effort for Bangla-first and seven roles, and reissues the price.

5.  Answers update the provisional values through change control (DOC-031); the set is re-audited and reissued as version 1.1.

**Related documents:** BKL-DOC-000 Document Register and Delivery Index; BKL-DOC-001 Client-Facing Technical and Commercial Proposal; BKL-DOC-032 BKL Requirement Clarification and Client Decision Pack.

# References

| **Source** | **Title**                                                                                          | **Pages cited**     | **Sections cited**                                          |
|------------|----------------------------------------------------------------------------------------------------|---------------------|-------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                  | 2 Phase one scope; 3-4 Current process and proposed product |
| Track 1    | BKL, Kumon and Center Operations Research (Gemini, Undated (press cited to Apr 2026), 40 pp)       | 1, 10               | Schedule; Roles                                             |
| Track 2    | Stakeholder, User and Child Behaviour Research (Claude, 1 Dec 2026, 52 pp)                         | 21-23               | Personas                                                    |
| Track 3    | Child-Centric UX, Accessibility and Safeguarding Research (Claude, 1 Dec 2026, 43 pp)              | 7                   | Six states                                                  |
| Track 4    | Competitor and Existing Solution Research (Claude, 1 Dec 2026, 55 pp)                              | 1                   | Executive summary                                           |
| Track 5    | Bangladesh Hardware, Scanner and Peripheral Research (Gemini, Prices verified 1 Dec 2026, 35 pp)   | 30                  | Pilot protocol                                              |
| Track 6    | Bangladesh Infrastructure, Hosting, Database and Compliance Research (Gemini, 31 Mar 2026, 24 pp)  | 2                   | Connectivity                                                |
| Track 7    | Requirement Gap and Assumption Analysis (Claude, 1 Dec 2026, 52 pp)                                | 1                   | Verdict and counts                                          |
| Track 8    | Student Information and Enrollment Lifecycle Research (Claude, 1 Dec 2026, 51 pp)                  | 12-14               | Status lifecycle                                            |
| Track 9    | Attendance Workflow and Business Rules Research (Claude, 1 Dec 2026, 81 pp)                        | 45-61, 78-80        | Business rules BR-ATT-001 to BR-ATT-036; S6                 |
| Track 10   | Exception, Edge-Case and Failure-Mode Research (Claude, 1 Dec 2026, 60 pp)                         | 58                  | Recovery                                                    |
| Track 11   | Product Scope, Feature Discovery and Prioritization (Claude, 1 Dec 2026, 59 pp)                    | 1-2                 | Recommendation                                              |
| Track 12   | Reporting, Dashboard and Operational Analytics Research (Claude, 1 Dec 2026, 46 pp)                | 43                  | A11                                                         |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 1                   | Executive summary                                           |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 1-2                 | Exec                                                        |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 37                  | Assumptions                                                 |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 35-38               | Handoff N                                                   |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 28-31               | Timestamps                                                  |
| Track 18   | API and Future IMS Integration Research (Claude, 1 Dec 2026, 45 pp)                                | 8-10                | Identifiers                                                 |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 19-20               | Roles                                                       |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 17-19, 45-47   | Executive summary; Pilot exit; Option B                     |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 1-2                 | Executive summary                                           |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 6-7, 17-18          | Release rules; Restore verification                         |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 49-51               | A2                                                          |
| Track 24   | Commercial Feasibility, Cost and Proposal Strategy (Claude, 1 Dec 2026 (prices checked), 48 pp)    | 21-23, 34-36, 39-41 | 23 Proposal structure; A6; A4; A1; Sensitivity; A7          |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4                   | 6 Rules for the documents; 5 Open items; B9; B1             |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                                   | **Source**                         |
|-------------------------------------|----------------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                              | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                               | Brief Part 7                       |
| AB Report                           | Monthly report in IMS where a center updates relevant student status information for the previous month.                         | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                           | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                            | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                                | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                        | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                               | Brief Part 7                       |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                         | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                            | Brief Part 7; Track 7 CF-01        |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001).        | Track 25 B1; Track 15 p.3-4        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                               | Track 9 p.24-26                    |
| Corrected / Needs review            | Session flags. Corrected = changed by a correction record; Needs review = requires staff attention.                              | Track 9 p.24-26                    |
| Debounce                            | Capture-side suppression of the same code at the same station within about 2 seconds (provisional).                              | Track 9 BR-ATT-016; Track 25 s.3   |
| Day close                           | Point (provisional: local midnight) when open sessions become Incomplete and enter the review queue.                             | Track 9 BR-ATT-015                 |
| Period lock                         | Manual lock of a reporting month after the AB Report step; later corrections need approval and are flagged.                      | Track 9 BR-ATT-027                 |
| Scanning station                    | Child-facing kiosk: a Chromium browser app in full-screen kiosk mode on a center PC with a USB scanner.                          | Track 16 p.14; Track 13 p.1        |
| Companion agent                     | Optional small local program that reports scanner presence and station health; built only if the pilot shows a need.             | Track 25 C5; Track 22 p.12-13      |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                      | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).               | Track 22 p.34 (NIST)               |
| Data fiduciary / processor          | Under PDPA 2026, the controller of personal data (likely BKL and/or franchisee) and the party processing on its behalf (Nimikh). | Track 19 p.32-37; Track 17 p.34-36 |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                    | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                 | Track 16 p.17                      |
