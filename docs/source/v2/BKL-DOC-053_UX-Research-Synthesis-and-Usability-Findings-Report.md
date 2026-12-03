<!-- SOURCE: BKL-DOC-053_UX-Research-Synthesis-and-Usability-Findings-Report.docx | Drive ID: 1jA2ZZGNGhrvuU2spQIDoZOCmPpKRKYnX | Link: https://drive.google.com/file/d/1jA2ZZGNGhrvuU2spQIDoZOCmPpKRKYnX/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**UX Research Synthesis and Usability Findings Report**

BKL-DOC-053

*Synthesises existing desk research and lists usability studies still to run; contains no fabricated findings.*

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

| Document ID                        | BKL-DOC-053                                                                                                                                                 |
|------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | UX Research Synthesis and Usability Findings Report                                                                                                         |
| Version                            | 1.0                                                                                                                                                         |
| Status                             | Issued for BKL review                                                                                                                                       |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                                 |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                                    |
| Project                            | BKL Student Attendance System                                                                                                                               |
| Date                               | 1 December 2026                                                                                                                                             |
| Document owner (role)              | Nimikh UX Researcher                                                                                                                                        |
| Intended audience                  | BKL management, Nimikh product and design                                                                                                                   |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                               |
| Approval status                    | Not yet approved by BKL                                                                                                                                     |
| Research tracks (required mapping) | Track 1, Track 2, Track 3, Track 4, Track 11, Track 12, Track 13, Track 14, Track 23, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-006, BKL-DOC-007, BKL-DOC-038, BKL-DOC-041, BKL-DOC-042, BKL-DOC-052                                                                                |
| File names                         | BKL-DOC-053_UX-Research-Synthesis-and-Usability-Findings-Report.docx and BKL-DOC-053_UX-Research-Synthesis-and-Usability-Findings-Report.pdf                |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**   | **Status**                          |
|-----------------------|----------------------|-------------------------------------|
| Nimikh document owner | Nimikh UX Researcher | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin            | Pending sign-off                    |
| BKL approver          | Named by BKL         | Not yet approved by BKL             |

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

**2. Evidence base**

**3. Studies status**

**4. Desk-research synthesis**

> 4.1 A. Children at the station
>
> 4.2 B. Center routines
>
> 4.3 C. Staff and head office
>
> 4.4 D. Market patterns
>
> 4.5 E. Pilot and adoption

**5. Conflicts inside the desk research and how they are resolved**

**6. Provisional personas**

**7. Hypotheses to validate**

**8. Usability findings**

**9. Metrics to report when studies run**

**10. Traceability to the design**

**11. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Synthesises existing desk research and lists usability studies still to run; contains no fabricated findings. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** A synthesis of the UX evidence gathered so far and the register of usability studies still to run. It separates **desk research already done** (published sources reviewed by the research tracks) from **studies not yet done** (field observation, child and staff usability rounds, pilot measurements). The findings section is deliberately empty: no study with BKL children, guardians or staff has taken place.

**Audience.** BKL management, Nimikh product and design. **Owner role.** Nimikh UX Researcher.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

| **Evidence status:** All evidence in this report is desk research. No BKL center has been observed, no child, guardian or staff member has been interviewed or tested, and no competitor product was trialled *\[Source: Track 2, page 1, Section Desk research only\]* *\[Source: Track 4, page 1, Section No product trialled\]*. Findings will be added only from studies that have actually run. |
|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

# 2. Evidence base

| **Track** | **Subject**                                   | **Method and date**                                                    | **Contribution to UX**                                       | **Limits**                                                                                                            |
|-----------|-----------------------------------------------|------------------------------------------------------------------------|--------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------|
| 1         | BKL, Kumon and center operations              | Desk research (Gemini); press to April 2026                            | Daily routine, schedule, roles, code-placement hypotheses    | Center count superseded by Track 25; worksheet code Low confidence *\[Source: Track 1, page 39, Section Confidence\]* |
| 2         | Stakeholders and child behaviour              | Desk research, 1 Dec 2026                                              | Child abilities by age, personas, metrics, test plan         | No BKL observation *\[Source: Track 2, page 1, Section Labels\]*                                                      |
| 3         | Child-centric UX, accessibility, safeguarding | Desk research, 1 Dec 2026                                              | Six station states, principles, Bangla wording, safeguarding | Wording needs native review *\[Source: Track 3, page 7, Section \[E\]*\]                                              |
| 4         | Competitors and existing solutions            | Desk research; statuses Verified / Partially / Not publicly documented | Patterns to copy and avoid                                   | No product trialled *\[Source: Track 4, page 1, Section Statuses\]*                                                   |
| 11        | Product scope and prioritisation              | Desk research                                                          | MVP scope (Option B), out-of-scope list                      | Unknowns U3-U19 *\[Source: Track 11, page 1-2, Section Recommendation\]*                                              |
| 12        | Reporting and dashboards                      | Desk research                                                          | Live screen, reports, KPI dictionary                         | HO needs unconfirmed *\[Source: Track 12, page 1-2, Section Executive summary\]*                                      |
| 13        | Student-facing UX                             | Desk research, 1 Dec 2026                                              | States S0-S12, four families, acceptance criteria            | Thresholds marked provisional *\[Source: Track 13, page 36-38, Section AC-23\]*                                       |
| 14        | Staff and administrative UX                   | Desk research                                                          | Today screen, flows F1-F8, correction UX, staff test plan    | Personas C-E not found *\[Source: Track 14, page 4-5, Section Personas\]*                                             |
| 23        | Pilot, onboarding, rollout                    | Desk research                                                          | Pilot evaluation, usability sessions, success metrics        | No targets; BKL sets after baseline *\[Source: Track 23, page 12-14, Section Success metrics\]*                       |
| 25        | Master research audit                         | Audit of Tracks 1-24                                                   | Conflict rulings that UX must follow                         | Secondary sources *\[Source: Track 25, page 1, Section Audit\]*                                                       |

# 3. Studies status

| **Study**                                                   | **Purpose**                                                                    | **Planned in**                                                                                                         | **Participants**                                                                         | **Status**  |
|-------------------------------------------------------------|--------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------|-------------|
| Field interviews and observation at 2-3 contrasting centers | Arrival routine, peaks, code placement, paper book and AB Report entry         | *\[Source: Track 2, page 35, Section Section 17\]* *\[Source: Track 1, page 39-40, Section Field plan\]*; DOC-006      | Instructors, assistants; observation only of children                                    | Not yet run |
| Worksheet code test under a 2D scanner                      | What the code encodes; read rate                                               | *\[Source: Track 1, page 39-40, Section Field plan\]*; DOC-043                                                         | \-                                                                                       | Not yet run |
| Child usability round 1 (prototype)                         | Compare three scanner placements and two language layouts; confirmation method | *\[Source: Track 13, page 2, Section Next steps\]* *\[Source: Track 2, page 49-52, Section Usability tests\]*; DOC-041 | Children by age band with guardian permission and assent                                 | Not yet run |
| Child usability round 2 (release candidate, in situ)        | Confirm fixes; queue of 2-3 children                                           | *\[Source: Track 2, page 41, Section Round 2\]*; DOC-041                                                               | As round 1                                                                               | Not yet run |
| Staff usability round 1 (prototype, tasks T1-T10)           | Today screen, corrections, import, export, Bangla repeat                       | *\[Source: Track 14, page 33-34, Section Round 1\]*; DOC-038                                                           | 3 instructors, 4-5 assistants, 1 company-run lead, 1-2 HO; at least 2 low computer users | Not yet run |
| Staff usability round 2 (pilot week)                        | System beside the paper record book; power and internet drills                 | *\[Source: Track 14, page 33-34, Section Round 2\]*                                                                    | Pilot center staff                                                                       | Not yet run |
| Pilot baseline                                              | Paper audit, time-and-motion, staff interview, hardware and connectivity log   | *\[Source: Track 23, page 12-14, Section Baseline\]*                                                                   | Pilot centers                                                                            | Not yet run |
| Pilot usability sessions (week one and near the end)        | Usability by age band during real operation                                    | *\[Source: Track 23, page 10-11, Section Evaluation\]*                                                                 | Children with consent and assent; staff                                                  | Not yet run |
| Accessibility review                                        | WCAG 2.2 AA staff screens; station redundant cues                              | DOC-042                                                                                                                | Reviewer; assistive-technology users if available                                        | Not yet run |

# 4. Desk-research synthesis

## 4.1 A. Children at the station

| **Insight**                                    | **Evidence (as reported)**                                                                                                                                                                   | **Strength**                  | **Design implication**                                      |
|------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------|-------------------------------------------------------------|
| Children span pre-readers to teenagers         | BKL groups 4-5, 6-12, 12+; about twice a week *\[Source: Track 2, page 1, Section BKL facts\]*                                                                                               | BKL public source             | No reading required; icons, sound and very short words      |
| Young children have limited fine motor control | Very limited at 3-5, limited at 6-8 (NN/g) *\[Source: Track 2, page 1, Section Fine motor\]*                                                                                                 | Published best practice       | Hands-free fixed scanner; no touch input                    |
| Preschoolers misread informal symbols          | Progress bars failed with children 2-5 (Hiniker et al. 2016) *\[Source: Track 2, page 1, Section Hiniker\]*                                                                                  | Single study (34 US children) | Literal pictures (door-in, door-out, teacher)               |
| Under-6s miss subtle feedback                  | NN/g *\[Source: Track 2, page 1, Section NN/g\]* *\[Source: Track 13, page 1, Section Evidence\]*                                                                                            | Published best practice       | Full-screen result, distinct sound, about 3 s               |
| Peers change behaviour                         | Children aged 5 behave differently when watched (Engelmann et al. 2012) *\[Source: Track 2, page 1, Section Engelmann\]*                                                                     | Single study                  | Private-by-default screen; no names of others               |
| Reading cannot be assumed                      | 50.2% of 7-14 meet MICS 2025 reading benchmark *\[Source: Track 3, page 2, Section Finding 3\]*                                                                                              | Survey data                   | Bangla-first, symbol-first (DOC-052)                        |
| The scanner's own beep reads as success        | Track 13 risk rated High/High *\[Source: Track 13, page 38-39, Section Risks\]*                                                                                                              | Inference                     | Disable or neutralise the scanner beep                      |
| Typical behaviours                             | Mis-aiming, fast swipes, repeats, scanning for friends, damaged sheets, forgotten check-outs, imitation, jostling, embarrassment *\[Source: Track 2, page 49-52, Section Child behaviours\]* | Best practice and inference   | Debounce and guards; Ask-teacher path; staff reconciliation |

## 4.2 B. Center routines

| **Insight**                                                                                                 | **Evidence**                                                                                                                                | **Strength**                          | **Implication**                                                                         |
|-------------------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------------------------------|---------------------------------------|-----------------------------------------------------------------------------------------|
| Students hand in homework on arrival and take new worksheets home                                           | how-kumon-works *\[Source: Track 1, page 1, Section Daily routine\]*; Kumon Parent's Guide *\[Source: Track 3, page 2, Section Finding 1\]* | Public sources                        | The code may change every visit; settle what the code identifies first (OQ-001, OQ-003) |
| Students already write start and finish times on worksheets                                                 | Kumon Parent's Guide *\[Source: Track 14, page 1, Section Context facts\]*                                                                  | Public source                         | Scanning digitises an existing habit                                                    |
| Schedule: paired days, 2-7 PM windows, Thursday/Friday closed (2024 booklet); some listings show 10 AM-6 PM | *\[Source: Track 1, page 1, Section Schedule\]* *\[Source: Track 13, page 2, Section Google Maps listings\]*                                | Partly verified; not confirmed by BKL | Peaks at the top of the hour; ask BKL (OQ-017)                                          |
| Peak 3-6 PM with top-of-hour transitions                                                                    | *\[Source: Track 1, page 9-10, Section Peaks\]*                                                                                             | Assumption                            | Queue behaviour test with 2-3 children                                                  |
| Pick-up protocol not found                                                                                  | *\[Source: Track 1, page 8, Section Pickup\]*                                                                                               | Not found                             | Departure is not safe handover (OQ-040)                                                 |

## 4.3 C. Staff and head office

| **Insight**                                                            | **Evidence**                                                                                                                                                          | **Strength**                | **Implication**                                                 |
|------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------------------------|-----------------------------------------------------------------|
| Owner-instructor plus hired assistants; small centers absorb all roles | *\[Source: Track 1, page 10, Section Roles\]* *\[Source: Track 14, page 1-2, Section Context facts\]*                                                                 | Public franchise page       | Roles configurable; single-staff approval rules (OQ-015)        |
| Low computer use nationally                                            | 11.3% use a computer *\[Source: Track 14, page 1-2, Section Context facts\]*                                                                                          | Survey data                 | Plain words, one primary button, 20-minute training to validate |
| Staff need a live 'Today' screen, not analytics                        | *\[Source: Track 14, page 1-2, Section Executive summary\]*                                                                                                           | Best practice and inference | Exceptions-first Today screen (UX-010)                          |
| Attendance today lives in record books, then the AB Report next month  | *\[Source: Track 12, page 2, Section Context\]*                                                                                                                       | Research finding            | Monthly summary export as an aid, not a reproduction            |
| Minimum pilot reporting set                                            | Live screen, history, daily register, unresolved visits, corrections log, rejected scans, monthly summary *\[Source: Track 12, page 1-2, Section Executive summary\]* | Research-recommended        | DEC-022                                                         |
| Feature scope                                                          | Option B operationally complete MVP via a pilot gate; offline tolerance a Must *\[Source: Track 11, page 1-2, Section Recommendation\]*                               | Research-recommended        | Scope in DOC-002                                                |

## 4.4 D. Market patterns

| **Insight**                                                                                                                                        | **Evidence**                                             | **Implication**                                           |
|----------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------|-----------------------------------------------------------|
| No product does BKL's job off the shelf                                                                                                            | *\[Source: Track 4, page 1, Section Executive summary\]* | Purpose-built station; integration and fit, not invention |
| One-scan toggle by current status exists (Jibble), as does a scan delay against duplicates (Minga)                                                 | *\[Source: Track 4, page 45-46, Section Verified\]*      | Toggle plus debounce plus guards                          |
| Kiosks assume adults with a phone or PIN; child-facing design is least documented                                                                  | *\[Source: Track 4, page 1, Section Executive summary\]* | Child flows need original testing                         |
| Bangladeshi attendance vendors sell fingerprint, face or RFID; one claims face attendance in 1,200 BRAC Education Programme schools (vendor claim) | *\[Source: Track 4, page 1, Section BD market\]*         | Prepare a 'why not biometric' explanation (RISK-048)      |
| A third-party app at one Kumon center in Australia lets instructors scan student QR codes to sign in and out                                       | *\[Source: Track 25, page 3, Section G5\]*               | Scan-to-sign-in already works at a Kumon center           |
| Competitors leave scanner configuration to customers                                                                                               | *\[Source: Track 4, page 44-45, Section Implications\]*  | Ship pre-configured scanners with a setup sheet           |

## 4.5 E. Pilot and adoption

- Technical completion is not operational acceptance: Nimikh QA signs the technical half and BKL operations the operational half *\[Source: Track 23, page 4-6, Section Pilot objectives\]*.

- The paper book stays official until the gate; BKL sets pass thresholds after the baseline *\[Source: Track 23, page 12-14, Section Success metrics\]*.

- Usability sessions run in week one and near the end of the pilot, with guardian consent and child assent *\[Source: Track 23, page 10-11, Section Evaluation\]*.

# 5. Conflicts inside the desk research and how they are resolved

| **Topic**                      | **Conflicting statements**                                                                                                                                                                                                 | **Resolution in this set**                                                               |
|--------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------|
| Times on the child screen      | Track 9 showed 'first name and time' on the station *\[Source: Track 9, page 45-61, Section BR-ATT-035\]*; Track 2 and Track 13 say no times on the child screen *\[Source: Track 2, page 1-2, Section Top implications\]* | No times on the child screen (AC-17); staff see times                                    |
| Greeting content               | Track 11: first name with 'Welcome'/'Goodbye' about 2 s; Track 13: short display name only *\[Source: Track 11, page 1-2, Section Six parts\]*                                                                             | Short display name only, if BKL allows (OQ-021)                                          |
| Rolling banner of recent names | Track 1 suggested a banner of the last 3-5 names *\[Source: Track 1, page 31, Section Recommendations\]*                                                                                                                   | Rejected: no lists on the station (UX-005)                                               |
| Stay duration at commissioning | Track 23's commissioning test 'shows the stay duration' *\[Source: Track 23, page 25-26, Section Commissioning\]*                                                                                                          | Duration on staff screen only                                                            |
| Architecture                   | Track 4 and Track 12 suggested local-first per center                                                                                                                                                                      | Central cloud plus offline-tolerant station *\[Source: Track 25, page 2-3, Section C5\]* |

# 6. Provisional personas

Illustrative only. Names are invented by Track 2 to make needs concrete; they are not real people and must be validated in the field study *\[Source: Track 2, page 21-23, Section Personas\]*.

| **Persona** | **Who**                                                                                                                  | **Key need**                                   | **Validation**                                                                                |
|-------------|--------------------------------------------------------------------------------------------------------------------------|------------------------------------------------|-----------------------------------------------------------------------------------------------|
| Ayaan, 5    | Younger student, pre-reader                                                                                              | Understand the result without reading          | Child round 1, age 4-5 band                                                                   |
| Nusrat, 12  | Older student, Math and English; may scan for a friend; minds having a name shown on screen                              | Privacy; speed                                 | Child round 1, 12+ band                                                                       |
| Rafi, 8     | Needs assistance (low vision or motor); 3.6% of Bangladeshi children have a functional difficulty in at least one domain | Assisted path equal to self-scan               | Accessibility review; child rounds                                                            |
| Farhana, 34 | Owner-instructor, phone-first                                                                                            | Exceptions, two-tap correction, monthly export | Staff round 1                                                                                 |
| Tanvir, 29  | Center manager or senior assistant, where the role exists                                                                | Daily operation                                | Staff round 1; role unconfirmed *\[Source: Track 14, page 4-5, Section Persona C not found\]* |
| Sharmin     | Head-office operations                                                                                                   | Monthly per-student data, device health        | HO interview                                                                                  |

# 7. Hypotheses to validate

| **ID** | **Hypothesis**                                                                 | **Provisional target (not a finding)**                                         | **Study**                     |
|--------|--------------------------------------------------------------------------------|--------------------------------------------------------------------------------|-------------------------------|
| H1     | Children aged 6+ check in unaided after one demonstration                      | \>= 90% (provisional) *\[Source: Track 13, page 36-38, Section AC-23\]*        | Child round 1                 |
| H2     | Children tell arrival from departure                                           | \>= 95% (provisional) *\[Source: Track 13, page 36-38, Section AC-23\]*        | Child round 1                 |
| H3     | No participant believes a failed scan succeeded                                | Zero *\[Source: Track 13, page 36-38, Section AC-24\]*                         | Child rounds; fault injection |
| H4     | Children aged 4-5 need staff assistance more often                             | Measured by age band; no target *\[Source: Track 1, page 2-3, Section Ages\]*  | Child rounds; pilot           |
| H5     | A personal symbol confirms identity as well as a first name, with more privacy | Comparison *\[Source: Track 3, page 18-19, Section Confirmation methods\]*     | Child round 1                 |
| H6     | A read zone of 510-915 mm suits the youngest and oldest                        | Reach test *\[Source: Track 13, page 36-38, Section AC-22\]*                   | Child round 1                 |
| H7     | Staff fix a missed check-out quickly                                           | Median \< 45 s *\[Source: Track 14, page 33-34, Section Exit criteria\]*       | Staff round 1                 |
| H8     | Staff complete core tasks without help                                         | 90% success on T1-T9 *\[Source: Track 14, page 33-34, Section Exit criteria\]* | Staff round 1                 |
| H9     | Staff can explain what 'edited' means on a record                              | All participants *\[Source: Track 14, page 33-34, Section Exit criteria\]*     | Staff round 1                 |

# 8. Usability findings

| **Findings:** No findings recorded. No usability study, field observation or pilot has been run. Rows are added only with a study reference, date and evidence. |
|-----------------------------------------------------------------------------------------------------------------------------------------------------------------|

| **Finding ID** | **Study** | **Date** | **Participants (codes only)** | **Observation**      | **Severity** | **Evidence** | **Recommendation** | **Status** |
|----------------|-----------|----------|-------------------------------|----------------------|--------------|--------------|--------------------|------------|
| \-             | \-        | \-       | \-                            | No findings recorded | \-           | \-           | \-                 | \-         |

# 9. Metrics to report when studies run

By age band, alone versus accompanied, and by center; no invented benchmarks *\[Source: Track 3, page 36, Section Acceptance checks\]*: independent task completion, first-attempt success, attempts per successful scan, time to confirmation, assistance per 100 scans, wrong-name detection, forgotten check-outs, comprehension, distress, staff task time *\[Source: Track 2, page 41-42, Section Metrics\]*. Pilot metrics add first-attempt scan success, match rate with the paper book, missed check-out rate, corrections by reason and staff usability (SUS if BKL agrees) *\[Source: Track 23, page 12-14, Section Success metrics\]*.

# 10. Traceability to the design

| **Insight**                         | **Design decision**                                 | **Where specified**             | **Validated by**      |
|-------------------------------------|-----------------------------------------------------|---------------------------------|-----------------------|
| Pre-readers, subtle feedback missed | Four families, full-screen icon + 2-4 words + sound | DOC-007; UX-001, UX-002         | H1-H3                 |
| Peers watch; physical safety        | No lists, no times; short name optional             | DOC-007; UX-005; DOC-050        | H5; screenshot review |
| Scanner beep read as success        | Scanner beep disabled or neutral                    | DOC-016; HW configuration       | Child round 1         |
| Low computer use; exceptions matter | Today screen, side-panel corrections, plain words   | DOC-007; UX-010, UX-014, UX-016 | H7-H9                 |
| Bangla-first reading                | Bilingual catalogue                                 | DOC-052                         | LOC-06                |

| **ID**   | **Risk**                                             | **Probability** | **Impact** | **Priority** | **Mitigation**                                                                | **Owner** |
|----------|------------------------------------------------------|-----------------|------------|--------------|-------------------------------------------------------------------------------|-----------|
| RISK-002 | Attendance rules differ from real center practice.   | High            | Medium     | High         | Configurable rules; observation in discovery; pilot tuning.                   | BKL       |
| RISK-010 | Children forget to scan out.                         | High            | Medium     | High         | Day close Incomplete; closing review; reminders; onboarding.                  | BKL       |
| RISK-011 | Young children cannot scan unaided.                  | Medium          | Medium     | Medium       | Hands-free stand; non-text feedback; assisted path; early test with ages 4-5. | Joint     |
| RISK-012 | A sibling or friend scans another child's worksheet. | Medium          | Medium     | Medium       | Display name confirmation option; staff spot checks; move correction.         | BKL       |
| RISK-032 | Staff keep using paper; low adoption.                | Medium          | Medium     | Medium       | Change management; competence sign-off; reinforcement.                        | BKL       |
| RISK-046 | Pilot behaviour changes because people are observed. | Medium          | Low        | Low          | Longer observation; compare weeks.                                            | Joint     |

# 11. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                                                                  | **Priority** | **Owner** | **Due**                    |
|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|----------------------------|
| OQ-001 | What machine-readable code, if any, is printed on BKL Math and English worksheets: symbology, content, who prints it, and does it identify the student or only the worksheet? | Critical     | BKL       | Phase 0 (discovery week 1) |
| OQ-003 | Do children take worksheets home; can a code be lost, copied or shared; does the student hold the same item when leaving?                                                     | Critical     | BKL       | Phase 0                    |
| OQ-017 | What are each center's operating days, class hours and peak times?                                                                                                            | High         | BKL       | Phase 0                    |
| OQ-021 | What may the station show on success: generic confirmation, a personal symbol, or the short display name?                                                                     | High         | BKL       | After usability round 1    |
| OQ-042 | What is the age range of students and which children need accommodations?                                                                                                     | Medium       | BKL       | Phase 0                    |
| OQ-047 | What is the digital literacy and language preference of center staff?                                                                                                         | Medium       | BKL       | Before training            |

**Related documents:** BKL-DOC-006 App Workflow, User Flows and Service Blueprint; BKL-DOC-007 Product and UX Design Document (PDD); BKL-DOC-038 User Acceptance Testing (UAT) Plan and Scripts; BKL-DOC-041 Child Usability Testing Plan and Findings Template; BKL-DOC-042 Accessibility Testing Plan; BKL-DOC-052 Bangla Localization and UX Content Specification.

# References

| **Source** | **Title**                                                                                          | **Pages cited**                     | **Sections cited**                                                                                                                                                       |
|------------|----------------------------------------------------------------------------------------------------|-------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                  | 2 Phase one scope                                                                                                                                                        |
| Track 1    | BKL, Kumon and Center Operations Research (Gemini, Undated (press cited to Apr 2026), 40 pp)       | 1, 8, 10, 31, 39, 2-3, 9-10, 39-40  | Confidence; Field plan; Daily routine; Schedule; Peaks; Pickup; Roles; Recommendations; Ages                                                                             |
| Track 2    | Stakeholder, User and Child Behaviour Research (Claude, 1 Dec 2026, 52 pp)                         | 1, 35, 41, 1-2, 21-23, 41-42, 49-52 | Desk research only; Labels; Section 17; Usability tests; Round 2; BKL facts; Fine motor; Hiniker; NN/g; Engelmann; Child behaviours; Top implications; Personas; Metrics |
| Track 3    | Child-Centric UX, Accessibility and Safeguarding Research (Claude, 1 Dec 2026, 43 pp)              | 2, 7, 36, 18-19                     | \[E; Finding 3; Finding 1; Confirmation methods; Acceptance checks                                                                                                       |
| Track 4    | Competitor and Existing Solution Research (Claude, 1 Dec 2026, 55 pp)                              | 1, 44-45, 45-46                     | No product trialled; Statuses; Executive summary; Verified; BD market; Implications                                                                                      |
| Track 9    | Attendance Workflow and Business Rules Research (Claude, 1 Dec 2026, 81 pp)                        | 45-61                               | BR-ATT-035                                                                                                                                                               |
| Track 11   | Product Scope, Feature Discovery and Prioritization (Claude, 1 Dec 2026, 59 pp)                    | 1-2                                 | Recommendation; Six parts                                                                                                                                                |
| Track 12   | Reporting, Dashboard and Operational Analytics Research (Claude, 1 Dec 2026, 46 pp)                | 2, 1-2                              | Executive summary; Context                                                                                                                                               |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 1, 2, 36-38, 38-39                  | AC-23; Next steps; Evidence; Risks; Google Maps listings; AC-24; AC-22                                                                                                   |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 1, 1-2, 4-5, 33-34                  | Personas; Round 1; Round 2; Context facts; Executive summary; Persona C not found; Exit criteria                                                                         |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2                                 | Executive summary                                                                                                                                                        |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 4-6, 10-11, 12-14, 25-26            | Success metrics; Baseline; Evaluation; Pilot objectives; Commissioning                                                                                                   |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 1, 3, 4, 2-3                        | 6 Rules for the documents; Audit; G5; C5; 5 Open items                                                                                                                   |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                            | **Source**                         |
|-------------------------------------|---------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                       | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                        | Brief Part 7                       |
| AB Report                           | Monthly report in IMS where a center updates relevant student status information for the previous month.                  | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                    | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                     | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                         | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                 | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                        | Brief Part 7                       |
| Stay Duration                       | Calculated elapsed time between the arrival and departure of a Closed session; time on premises, not instructional time.  | Brief Part 7; Track 9 p.19         |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                  | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                     | Brief Part 7; Track 7 CF-01        |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001). | Track 25 B1; Track 15 p.3-4        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                        | Track 9 p.24-26                    |
| Debounce                            | Capture-side suppression of the same code at the same station within about 2 seconds (provisional).                       | Track 9 BR-ATT-016; Track 25 s.3   |
| Day close                           | Point (provisional: local midnight) when open sessions become Incomplete and enter the review queue.                      | Track 9 BR-ATT-015                 |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                               | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).        | Track 22 p.34 (NIST)               |
| Franchisee / owner-instructor       | Owner who runs a franchised center day to day and usually acts as instructor.                                             | Track 23 p.3; Track 8 p.2          |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.             | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                          | Track 16 p.17                      |
| WCAG 2.2 AA                         | Web Content Accessibility Guidelines 2.2, conformance level AA.                                                           | Track 20 p.35-45; Track 3 p.8      |
