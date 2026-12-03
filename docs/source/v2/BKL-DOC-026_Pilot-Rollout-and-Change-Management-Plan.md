<!-- SOURCE: BKL-DOC-026_Pilot-Rollout-and-Change-Management-Plan.docx | Drive ID: 12vL8oIcvnRjVdxpmXAvxNHEZuSATPhWg | Link: https://drive.google.com/file/d/12vL8oIcvnRjVdxpmXAvxNHEZuSATPhWg/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Pilot, Rollout and Change-Management Plan**

BKL-DOC-026

*Plans the gated pilot, onboarding, training, fallback, exit criteria, rollout waves and change management.*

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

| Document ID                        | BKL-DOC-026                                                                                                                                                                               |
|------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Pilot, Rollout and Change-Management Plan                                                                                                                                                 |
| Version                            | 1.0                                                                                                                                                                                       |
| Status                             | Issued for BKL review                                                                                                                                                                     |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                                                               |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                                                                  |
| Project                            | BKL Student Attendance System                                                                                                                                                             |
| Date                               | 1 December 2026                                                                                                                                                                           |
| Document owner (role)              | Nimikh Implementation Consultant                                                                                                                                                          |
| Intended audience                  | BKL sponsor and operations, Nimikh delivery team                                                                                                                                          |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                                                             |
| Approval status                    | Not yet approved by BKL                                                                                                                                                                   |
| Research tracks (required mapping) | Track 1, Track 2, Track 3, Track 7, Track 10, Track 13, Track 14, Track 15, Track 20, Track 21, Track 22, Track 23, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-027, BKL-DOC-028, BKL-DOC-038, BKL-DOC-041, BKL-DOC-044, BKL-DOC-047, BKL-DOC-048, BKL-DOC-053, BKL-DOC-020                                                                       |
| File names                         | BKL-DOC-026_Pilot-Rollout-and-Change-Management-Plan.docx and BKL-DOC-026_Pilot-Rollout-and-Change-Management-Plan.pdf                                                                    |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**               | **Status**                          |
|-----------------------|----------------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Implementation Consultant | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                        | Pending sign-off                    |
| BKL approver          | Named by BKL                     | Not yet approved by BKL             |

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

**2. Pilot objectives**

**3. Pilot selection criteria**

**4. Pilot scope**

**5. Preconditions**

**6. Hardware readiness**

> 6.1 Installation and commissioning checklist

**7. Student onboarding**

**8. Staff onboarding**

**9. Training**

**10. Manual fallback**

**11. Pilot duration**

**12. Success metrics**

**13. Feedback process**

**14. Defect management**

**15. Exit criteria**

**16. Production approval**

**17. Center rollout**

**18. Change management**

**19. Post-launch evaluation**

**20. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Plans the gated pilot, onboarding, training, fallback, exit criteria, rollout waves and change management. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** How the system is piloted and rolled out: objectives, center selection, scope, preconditions, hardware readiness, student and staff onboarding (with checklists), training (with checklists), manual fallback, duration, success metrics, feedback, defects, exit criteria, production approval, center rollout, change management and post-launch evaluation. No targets, dates or pilot centers are set here: these are BKL decisions *\[Source: Track 23, page 2, Section No targets set\]*.

**Audience.** BKL sponsor and operations, Nimikh delivery team. **Owner role.** Nimikh Implementation Consultant.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Pilot objectives

| **\#** | **Objective** | **Question answered**                                                         |
|--------|---------------|-------------------------------------------------------------------------------|
| 1      | Capture       | Are all arrivals and departures recorded once, for the right child?           |
| 2      | Usability     | Can children of each age band and staff use it with little help?              |
| 3      | Trust         | Does the digital record match the paper record book for the AB Report month?  |
| 4      | Resilience    | Does the center keep recording through power, internet and hardware failures? |
| 5      | Operability   | Can staff, BKL and Nimikh run, support and recover it?                        |

*\[Source: Track 23, page 4-6, Section 3 Pilot objectives\]*

Technical completion is not operational acceptance: Nimikh QA owns the technical half (gates G1-G6) and BKL operations owns the operational half (rollout gates RG1-RG4) (DEC-024) *\[Source: Track 23, page 4-6, Section Two halves\]* *\[Source: Track 21, page 40-42, Section Release gates\]*. The pilot is introduced as a BKL-owned change: head office first, then the center owner, then guardians *\[Source: Track 23, page 4-6, Section Introduction\]*.

<img src="media/image1.png" style="width:6.29921in;height:2.66671in" />

*Figure 1. Quality gates and rollout gates.*

The upper row shows the six technical quality gates; G2 to G4 run in parallel after G1. The lower row shows BKL's four operational rollout gates. Production needs both G6 and RG3.

# 3. Pilot selection criteria

| **Criterion**             | **Preference**                      | **Note**                                            |
|---------------------------|-------------------------------------|-----------------------------------------------------|
| Staff willingness         | Required (pass/fail)                | Owner-instructor agrees                             |
| Center size               | Middle of the range                 |                                                     |
| Age mix                   | Include the youngest (4-5)          | Design target is a child of about 4 who cannot read |
| Program mix               | Math and English                    |                                                     |
| Session pattern           | Typical                             |                                                     |
| Computer, internet, power | Typical, not best                   | UPS in the kit                                      |
| Operational complexity    | Typical                             |                                                     |
| Hardware availability     | Spare available                     |                                                     |
| Support access            | Same-day reach                      |                                                     |
| Accessibility             | Includes accommodations if possible |                                                     |

*Scored 1-3, willingness pass/fail \[Source: Track 23, page 6-8, Section 4 Selection criteria\] \[Source: Track 2, page 1, Section Design target\]*

Pilot design (DEC-023, proposal): at least one full calendar month including the month-end AB Report step, at two contrasting centers (one Dhaka, one outside Dhaka if BKL agrees), paper record book in parallel *\[Source: Track 21, page 44-45, Section Pilot\]*. Track 23 also describes starting with one willing, typical center and adding unlike centers before waves; Track 10 suggests two contrasting centers for 4-6 weeks; a Dhaka-only pilot understates power risk *\[Source: Track 23, page 6-8, Section Two-step\]* *\[Source: Track 10, page 59-60, Section D-13\]*.

<img src="media/image2.png" style="width:6.10236in;height:2.37714in" />

*Figure 2. Rollout path.*

The pilot runs at two contrasting centers for at least a calendar month. After pilot exit and production approval, centers join in waves, each passing its own readiness gate. New centers join through the opening checklist.

# 4. Pilot scope

| **In the pilot**                                                                                                                                                                                                                                                                                                                                                                                                    | **Not in the pilot**                                                                                                                                                                                         |
|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Student enrolment (bulk import + single add/edit; consent recorded); scanner setup with readiness; check-in/out with the same code; live attendance on the staff screen only; stay duration; history; manual corrections with reason and original kept; staff accounts and roles; daily list and monthly summary shaped like AB Report fields; one restore test; failure recovery; restart persistence; audit trail | IMS or AB Report upload; guardian notifications; fees, progress, grading; multi-center HQ dashboards (a read-only view is enough); biometrics, cameras, photos; mobile apps; network-wide performance tuning |

*\[Source: Track 23, page 8-10, Section 5 Pilot scope\]*

Scope rule: requests during the pilot are logged, not built, unless they fix a blocking defect *\[Source: Track 23, page 8-10, Section Scope rule\]*. Requirements priorities: DOC-003 and Track 7's MoSCoW *\[Source: Track 7, page 28-30, Section MoSCoW\]*.

# 5. Preconditions

| **\#** | **Precondition (rollout gate RG1)**                                                                           | **Evidence**          | **Related**     |
|--------|---------------------------------------------------------------------------------------------------------------|-----------------------|-----------------|
| 1      | Worksheet code type, uniqueness and printing confirmed, or student cards decided                              | Worksheet test report | OQ-001, DEP-001 |
| 2      | BKL sponsor, operations owner and willing pilot center owner named                                            | Named list            | DEP-012, OQ-009 |
| 3      | Guardian consent approach settled with legal counsel                                                          | Counsel note          | OQ-010, OQ-029  |
| 4      | Baseline from paper record books (2-4 weeks)                                                                  | Baseline sheet        | DEP-013         |
| 5      | Transition policy (when paper stops being official)                                                           | BKL decision          | OQ-045          |
| 6      | Hardware payer decided                                                                                        | BKL decision          | OQ-025          |
| 7      | Quality gate G5 passed (recovery tests, restore drill, UAT, staff trained, fallback agreed, support contacts) | G5 record             | DOC-048         |

*\[Source: Track 23, page 51-52, Section Gate 1 blocking unknowns U1-U6\] \[Source: Track 21, page 40-42, Section G5\]*

# 6. Hardware readiness

Before installation: bench test of 2-3 scanners with real worksheets (about one week; 200 consecutive scans; Bangla input method and Caps Lock layouts; Web Serial on Windows 10/11) and the Track 5 sixteen-step protocol (DOC-043) *\[Source: Track 15, page 29-30, Section Pilot plan\]*. Per-center readiness: compatible PC and browser; clock and time zone; scanner in keyboard mode with Enter suffix; scan 20+ real worn sheets; placement in staff sight and within the smallest child's reach, screen away from guardians; UPS pull-plug drill; internet disconnect drill; asset labels; cable safety; screen lock; fallback kit and spares *\[Source: Track 23, page 22-24, Section 11 Readiness\]*.

## 6.1 Installation and commissioning checklist

| **Stage**             | **Checks (all must be ticked and initialled)**                                                                                                                                                                                                                                                                                                                                                                      | **Done (initials, date)** |
|-----------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|---------------------------|
| A Pre-install         | Site survey done; class hours known; sample sheets scanned; scanner pre-configured (keyboard mode, Enter, beep neutral); kit packed; roster loaded to staging; staff accounts created; consent confirmed; support contacts printed                                                                                                                                                                                  |                           |
| B On-site             | Clock/time zone; browser; UPS self-test; scanner tested in a text box; position; labels; poster at child eye level; staff screen only and lock set                                                                                                                                                                                                                                                                  |                           |
| C Commissioning tests | Readiness indicator; known code check-in (display name, tick, sound); second scan check-out with duration on the staff screen only (CNF-24); duplicate absorbed; unknown rejected child-friendly and logged; worn sheets; restart; power cut; internet loss; correction with reason and original visible; role limits; backup and restore tested once; fallback drill (3 test arrivals back-entered, no duplicates) |                           |
| D Handover            | Sign-off; test records cleared or marked; commissioning record signed by the center owner and the Nimikh installer, copy to BKL operations; go-live date; on-site support booked                                                                                                                                                                                                                                    |                           |

*\[Source: Track 23, page 25-26, Section 12 Installation and commissioning\] \[Source: Track 22, page 34-36, Section Recommendation 12\]*

# 7. Student onboarding

Principles: part of the routine; design for the youngest; no penalty language; green tick and sound for success, amber for 'try again' or 'ask your teacher'; short display name only; staff-assisted scans recorded as assisted, not as failures; walk-ins and new students are never turned away (manual check-in with reason 'not yet enrolled') *\[Source: Track 23, page 14-17, Section 8 Onboarding\]* *\[Source: Track 13, page 1, Section Four families\]*. The staff-assist path must be as good as self-scanning *\[Source: Track 3, page 2, Section Recommendations\]*.

| **Step** | **Student onboarding checklist**                                                                    | **Owner**        | **Done (initials, date)** |
|----------|-----------------------------------------------------------------------------------------------------|------------------|---------------------------|
| 1        | Guardian notice and consent recorded (BKL form, counsel-approved)                                   | Center Lead      |                           |
| 2        | Record and code check: student in the system, code linked and scanned once by staff                 | Center Staff     |                           |
| 3        | Demonstration: staff shows how to hold the code under the scanner and wait for the screen and sound | Center Staff     |                           |
| 4        | Practice scan with a practice card (no attendance)                                                  | Child with staff |                           |
| 5        | Departure scan reminder at the end of the first visit                                               | Center Staff     |                           |
| 6        | Reinforcement on the next 2-4 visits                                                                | Center Staff     |                           |
| 7        | Independence check logged (unaided / assisted)                                                      | Center Staff     |                           |

*\[Source: Track 23, page 14-17, Section Steps 1-7\]*

A poster at child eye level with pictures, Bangla first and English, and a floor or desk marker support the routine; independence is measured by age band, never assumed *\[Source: Track 23, page 14-17, Section Poster; no claim of independent scanning\]*. Children under about 6 miss subtle feedback and cannot rely on reading *\[Source: Track 2, page 1, Section Key findings\]*.

# 8. Staff onboarding

| **Step** | **Staff onboarding checklist**                                   | **Owner**             | **Done (initials, date)** |
|----------|------------------------------------------------------------------|-----------------------|---------------------------|
| 1        | Personal account created; MFA set where the role requires it     | HQ Administrator      |                           |
| 2        | Role and center assignment checked                               | HQ Administrator      |                           |
| 3        | Quick-reference card and station card handed over                | Nimikh trainer        |                           |
| 4        | Training session for the role completed (see training checklist) | Nimikh trainer        |                           |
| 5        | Practical exercises passed                                       | Nimikh trainer        |                           |
| 6        | Competence sign-off recorded (OPS-023)                           | Center Lead + trainer |                           |
| 7        | Escalation contacts known (support number, BKL coordinator)      | Center Lead           |                           |
| 8        | Privacy briefing acknowledged (screens, exports, passwords)      | Staff member          |                           |

*\[Source: Track 23, page 17-19, Section 9 Training\] \[Source: Track 14, page 33-34, Section Staff usability\]*

# 9. Training

| **Topic**                    | **Instructor / Assistant** | **Center manager (Center Lead)** | **HQ administrator** | **IT personnel** |
|------------------------------|----------------------------|----------------------------------|----------------------|------------------|
| Student management           | \-                         | Yes                              | Yes                  | \-               |
| Scanner and station          | Yes                        | Yes                              | \-                   | Yes              |
| Monitoring live attendance   | Yes                        | Yes                              | View                 | \-               |
| Missed scans and end of day  | Yes                        | Yes                              | \-                   | \-               |
| Corrections                  | Per BKL policy             | Yes                              | Approvals            | \-               |
| History and monthly summary  | Yes                        | Yes                              | Yes                  | \-               |
| Device failure               | Yes                        | Yes                              | \-                   | Yes              |
| Fallback and reconciliation  | Yes                        | Yes                              | \-                   | Yes              |
| Escalation                   | Yes                        | Yes                              | Yes                  | Yes              |
| Privacy and security         | Yes                        | Yes                              | Yes                  | Yes              |
| Backup awareness             | \-                         | \-                               | Yes                  | Yes              |
| User and role administration | \-                         | \-                               | Yes                  | \-               |

*\[Source: Track 23, page 17-19, Section Topic matrix\]*

Delivery: in person at the center; on-site coaching during the first live sessions; short videos of 2-4 minutes with Bangla narration and English subtitles; laminated quick-reference card (five tasks plus fallback); user manual (DOC-027); practical exercises: child forgets to scan out, sibling's sheet, scanner stops responding, power cut, code not recognised. A center does not go live until every staff member on duty has signed off; a BKL internal trainer is developed from the pilot (train-the-trainer). Session lengths are set after a training-needs check, not estimated *\[Source: Track 23, page 17-19, Section Delivery\]*.

| **Step** | **Training checklist**                                                                                      | **Owner**      | **Done (initials, date)** |
|----------|-------------------------------------------------------------------------------------------------------------|----------------|---------------------------|
| 1        | Training-needs check done for each role (language, digital literacy)                                        | Nimikh trainer |                           |
| 2        | Materials ready in Bangla and English: card, manual chapters, videos                                        | Nimikh         |                           |
| 3        | Session delivered per role topic matrix                                                                     | Nimikh trainer |                           |
| 4        | Each person completes the five practical exercises                                                          | Trainee        |                           |
| 5        | At least 4 of 5 staff complete the five core tasks after a 30-minute walkthrough (NFR USE-009, provisional) | Nimikh QA      |                           |
| 6        | Fallback drill rehearsed with paper sheet and back-entry                                                    | Center team    |                           |
| 7        | Competence sign-off stored with the gate evidence                                                           | Center Lead    |                           |
| 8        | Refresher scheduled after the first two weeks                                                               | Nimikh trainer |                           |

*\[Source: Track 23, page 17-19, Section Competence sign-off\] \[Source: Track 20, page 35-45, Section USE-009\]*

# 10. Manual fallback

<img src="media/image3.png" style="width:6.10236in;height:2.37714in" />

*Figure 3. Fallback ladder.*

Staff move right only when the step before cannot work: keep scanning (the queue holds scans offline), re-plug or swap the scanner, record a manual check-in in the app, use another workstation, and only then the paper sheet. Paper is back-entered as corrections with the incident number.

Paper sheet fields: center, date, incident start and end, cause (scanner, computer, internet, application, power), staff in charge; rows for student name/ID, arrival, departure, initials; footer for back-entry person, date and per-row tick; incident number. Reconciliation rules (proposals): source always recorded; one open visit per student; back-entry checks existing records and never silently adds a second; times come from the sheet; queue syncs before back-entry; originals preserved; two-step review for large incidents (threshold BKL); incident closed only when every row is entered and the sheet filed; back-entry deadline set by BKL *\[Source: Track 23, page 26-29, Section 13 Fallback\]* *\[Source: Track 10, page 41, Section Recovery and fallback\]*.

# 11. Pilot duration

At least one complete calendar month plus onboarding (at least one week of class days) and the partial month; Track 23 gives 6-10 live weeks as an illustrative planning figure only *\[Source: Track 23, page 10-11, Section 6 Duration\]*. This is longer than Track 24's 3-4 week pilot and adds about 2-7 weeks to the calendar (derived; DOC-028) *\[Source: Track 24, page 20-21, Section 12 Timeline\]*. Evaluation rhythm: baseline 2-4 weeks; daily 5-minute end-of-day check; weekly 30-minute review; month-end student-by-student reconciliation; usability sessions in week one and near the end; exit review (go, extend, stop).

# 12. Success metrics

| **Metric**                            | **How measured**                                 | **Threshold**                      |
|---------------------------------------|--------------------------------------------------|------------------------------------|
| First-attempt scan success            | Station logs                                     | Per age band                       |
| Match rate with paper register        | Daily, weekly, month-end reconciliation          | Zero unexplained mismatches        |
| Arrival/departure time accuracy       | Spot checks against paper                        | BKL sets after baseline            |
| Duplicate handling                    | Logs; no duplicate sessions                      | Zero duplicate sessions            |
| Unknown-code handling                 | Rejected-scan log                                | Zero attendance from unknown codes |
| Missed check-out rate                 | Incomplete sessions per day                      | BKL sets                           |
| Manual correction frequency by reason | Corrections log                                  | BKL sets                           |
| Staff usability                       | Task time; SUS in Bangla if BKL agrees           | BKL sets                           |
| Student usability                     | Unaided completion; assists per scan by age band | BKL sets                           |
| System availability in class hours    | Synthetic scans; heartbeats                      | Measured, not guaranteed           |
| Data persistence                      | Power-cut and restart drills                     | Zero confirmed scans lost          |
| Recovery time                         | Drills                                           | Within proposed RTO                |
| Support responsiveness                | Ticket log                                       | Per chosen tier                    |
| Staff time                            | Time-and-motion vs baseline                      | BKL sets                           |

*Thresholds are set by BKL after the first-week baseline (OQ-044) \[Source: Track 23, page 12-14, Section 7 Success metrics\] \[Source: Track 21, page 44-45, Section Pilot measures\]*

Non-negotiable regardless of thresholds: no confirmed scan lost; every correction has a complete audit record *\[Source: Track 21, page 44-45, Section Non-negotiables\]*. Track 20's proposed pilot exit adds: zero duplicates and zero unknown-code records over four weeks; correct-outcome rate of at least 99.9% against the paper register with mismatches explained; p95 within target at every pilot center; restore drill within RTO *\[Source: Track 20, page 45-47, Section Pilot exit\]*.

# 13. Feedback process

Named Nimikh contact by phone and WhatsApp; weekly Bangla feedback form; visible issue log; weekly pilot working group; steering at each gate and monthly *\[Source: Track 23, page 19-22, Section Feedback\]* *\[Source: Track 23, page 36-38, Section Forums\]*. Child feedback is gathered only in planned usability sessions with guardian consent and child assent (DOC-041) *\[Source: Track 13, page 36-38, Section Tests\]*. Staff usability rounds follow Track 14's plan *\[Source: Track 14, page 33-34, Section Staff usability testing\]*.

# 14. Defect management

Defects follow DOC-047: severity S1-S4 and priority P1-P4; any open S1 blocks every gate; an open S2 blocks pilot and production unless BKL grants a time-limited waiver with a workaround; defects that lose attendance, record the wrong student or weaken the audit cannot be waived *\[Source: Track 21, page 38-40, Section Defects\]*. Until Track 21's policy is adopted, Track 23 defines a blocking defect as one that loses, duplicates or misattributes a record, or stops a center recording by any method *\[Source: Track 23, page 32-36, Section Blocking defect\]*.

# 15. Exit criteria

- At least one full calendar month reconciled against the paper record book, including the AB Report step.

- Every failure type drilled or experienced; usability measured for each age band.

- Targets met over the final two weeks; all pilot S1 defects closed; no open blocking defects; fixes re-tested live.

- Staff at both centers sign the pilot review; exit report with go, extend or stop.

*\[Source: Track 21, page 44-45, Section Exit\]* *\[Source: Track 23, page 32-36, Section Gate 3\]*

# 16. Production approval

BKL signs operational and technical acceptance (quality gate G6 and rollout gate RG3); support model and costs agreed; rollout order, support and backup schedule approved; restore drill run on production *\[Source: Track 21, page 40-42, Section G6\]* *\[Source: Track 23, page 32-36, Section Stage 8\]*. Operational acceptance criteria are listed in DOC-022 *\[Source: Track 22, page 38-40, Section Decision M\]*.

# 17. Center rollout

| **Option**                      | **Assessment**                      |
|---------------------------------|-------------------------------------|
| 1 One-center pilot then gradual | Low risk; slower                    |
| 2 Multi-center pilot            | Broader evidence; more support load |
| 3 Phased by geography           | Matches travel and support          |
| 4 Simultaneous                  | High risk                           |

*\[Source: Track 23, page 30-32, Section 15 Rollout comparison\]*

Recommended: pilot, then waves by geography and readiness, then new centers through the opening checklist; wave size equals the on-site support capacity measured in the pilot; each wave passes RG4 *\[Source: Track 23, page 30-32, Section Recommendation\]*. Transition: during the pilot the paper record book stays official (BKL may simplify it to presence only); parallel running ends at the gate; afterwards digital-first with a permanent paper fallback sheet; later waves have shorter or no parallel period; BKL may return a center to paper-official (OQ-045) *\[Source: Track 23, page 29-30, Section 14 Transition\]*. BKL's center days and peak hours shape install timing *\[Source: Track 1, page 9-10, Section Peaks\]*.

# 18. Change management

| **ADKAR stage** | **Action**                                                                                                                                       |
|-----------------|--------------------------------------------------------------------------------------------------------------------------------------------------|
| Awareness       | BKL leadership message on why the change is happening                                                                                            |
| Desire          | Show AB Report time saved; involve the instructor; state clearly that the system is not for staff performance monitoring if that is BKL's intent |
| Knowledge       | Training, quick-reference card, videos                                                                                                           |
| Ability         | Coaching in first live sessions; competence sign-off                                                                                             |
| Reinforcement   | Weekly review; visible issue log; recognition                                                                                                    |

*\[Source: Track 23, page 19-22, Section 10 Change management\]*

Expected concerns (adds work, trust, breaks mid-session, years of paper, who sees data, my role, children play with the scanner) each have a prepared answer in the communication plan: before selection, at pilot agreement, two weeks before go-live for guardians, daily in go-live week, weekly to the sponsor and at pilot end *\[Source: Track 23, page 19-22, Section Concerns and communication\]*. Double work during parallel running is a known risk *\[Source: Track 7, page 34-36, Section RK-11\]*.

# 19. Post-launch evaluation

Quarterly post-rollout review (stage 10) using the adoption metrics: students onboarded, trained staff, daily digital coverage, scanning success, fallback frequency, assisted scans, correction rate, availability, outstanding defects, user feedback, center readiness and support incidents, tracked on a shared sheet during the pilot *\[Source: Track 23, page 38-39, Section 18 Adoption metrics\]*. Review measured availability after three months before any SLA is agreed *\[Source: Track 20, page 51-52, Section Recommendations\]*. Scanner and placement findings feed procurement for later waves *\[Source: Track 15, page 29-30, Section Multi-center pilot\]*.

| **ID**   | **Risk**                                                       | **Probability** | **Impact** | **Priority** | **Mitigation**                                                                                                     | **Owner** |
|----------|----------------------------------------------------------------|-----------------|------------|--------------|--------------------------------------------------------------------------------------------------------------------|-----------|
| RISK-010 | Children forget to scan out.                                   | High            | Medium     | High         | Day close Incomplete; closing review; reminders; onboarding.                                                       | BKL       |
| RISK-011 | Young children cannot scan unaided.                            | Medium          | Medium     | Medium       | Hands-free stand; non-text feedback; assisted path; early test with ages 4-5.                                      | Joint     |
| RISK-030 | Franchise owners decline to participate or pay.                | Unknown         | High       | Critical     | BKL-led change management; hardware funding decision.                                                              | BKL       |
| RISK-031 | Pilot is unrepresentative (Dhaka-only understates power risk). | Medium          | Medium     | Medium       | Two contrasting centers; later varied cohort.                                                                      | Joint     |
| RISK-032 | Staff keep using paper; low adoption.                          | Medium          | Medium     | Medium       | Change management; competence sign-off; reinforcement.                                                             | BKL       |
| RISK-033 | Paper fallback sheets never reconciled.                        | Medium          | Medium     | Medium       | Back-entry deadline; incident closure rule.                                                                        | BKL       |
| RISK-044 | Longer pilot than Track 24 assumed extends the calendar.       | High            | Medium     | High         | Plan the Track 24 range (15-22 weeks) plus a derived pilot extension of about 2-7 weeks; state it in the proposal. | Joint     |
| RISK-046 | Pilot behaviour changes because people are observed.           | Medium          | Low        | Low          | Longer observation; compare weeks.                                                                                 | Joint     |

# 20. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                | **Priority** | **Owner** | **Due**         |
|--------|---------------------------------------------------------------------------------------------|--------------|-----------|-----------------|
| OQ-009 | Which centers will pilot, from what date, and can one be outside Dhaka?                     | Critical     | BKL       | Gate RG1        |
| OQ-042 | What is the age range of students and which children need accommodations?                   | Medium       | BKL       | Phase 0         |
| OQ-043 | Who signs each quality gate and rollout gate, and who are the UAT testers?                  | High         | BKL       | Before G1       |
| OQ-044 | What pilot pass thresholds will BKL set after the first-week baseline?                      | High         | Joint     | Pilot week 1    |
| OQ-045 | When does the paper record book stop being official, and when may a center return to paper? | Medium       | BKL       | Before pilot    |
| OQ-046 | Will franchise owners participate and who pays for center hardware and internet?            | High         | BKL       | Before rollout  |
| OQ-047 | What is the digital literacy and language preference of center staff?                       | Medium       | BKL       | Before training |

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                                                                                     | **Sections cited**                                                                                                                                                                                                                                                          |
|------------|----------------------------------------------------------------------------------------------------|---------------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                                                                                  | 2 Phase one scope                                                                                                                                                                                                                                                           |
| Track 1    | BKL, Kumon and Center Operations Research (Gemini, Undated (press cited to Apr 2026), 40 pp)       | 9-10                                                                                                                | Peaks                                                                                                                                                                                                                                                                       |
| Track 2    | Stakeholder, User and Child Behaviour Research (Claude, 1 Dec 2026, 52 pp)                         | 1                                                                                                                   | Design target; Key findings                                                                                                                                                                                                                                                 |
| Track 3    | Child-Centric UX, Accessibility and Safeguarding Research (Claude, 1 Dec 2026, 43 pp)              | 2                                                                                                                   | Recommendations                                                                                                                                                                                                                                                             |
| Track 7    | Requirement Gap and Assumption Analysis (Claude, 1 Dec 2026, 52 pp)                                | 28-30, 34-36                                                                                                        | MoSCoW; RK-11                                                                                                                                                                                                                                                               |
| Track 10   | Exception, Edge-Case and Failure-Mode Research (Claude, 1 Dec 2026, 60 pp)                         | 41, 59-60                                                                                                           | D-13; Recovery and fallback                                                                                                                                                                                                                                                 |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 1, 36-38                                                                                                            | Four families; Tests                                                                                                                                                                                                                                                        |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 33-34                                                                                                               | Staff usability; Staff usability testing                                                                                                                                                                                                                                    |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 29-30                                                                                                               | Pilot plan; Multi-center pilot                                                                                                                                                                                                                                              |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 35-45, 45-47, 51-52                                                                                            | Executive summary; USE-009; Pilot exit; Recommendations                                                                                                                                                                                                                     |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 38-40, 40-42, 44-45                                                                                                 | Release gates; Pilot; G5; Pilot measures; Non-negotiables; Defects; Exit; G6                                                                                                                                                                                                |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 34-36, 38-40                                                                                                        | Recommendation 12; Decision M                                                                                                                                                                                                                                               |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 2, 4-6, 6-8, 8-10, 10-11, 12-14, 14-17, 17-19, 19-22, 22-24, 25-26, 26-29, 29-30, 30-32, 32-36, 36-38, 38-39, 51-52 | No targets set; 3 Pilot objectives; Two halves; Introduction; 4 Selection criteria; Two-step; 5 Pilot scope; Scope rule; Gate 1 blocking unknowns U1-U6; 11 Readiness; 12 Installation and commissioning; 8 Onboarding; Steps 1-7; Poster; no claim of independent scanning |
| Track 24   | Commercial Feasibility, Cost and Proposal Strategy (Claude, 1 Dec 2026 (prices checked), 48 pp)    | 20-21                                                                                                               | 12 Timeline                                                                                                                                                                                                                                                                 |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4                                                                                                                   | 6 Rules for the documents; 5 Open items                                                                                                                                                                                                                                     |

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
| Unknown Code                        | Identifier that cannot be matched to an eligible student record.                                                          | Brief Part 7                       |
| Manual Correction                   | Authorized modification of attendance information that preserves the original evidence and the correction history.        | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                     | Brief Part 7; Track 7 CF-01        |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001). | Track 25 B1; Track 15 p.3-4        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                        | Track 9 p.24-26                    |
| Day close                           | Point (provisional: local midnight) when open sessions become Incomplete and enter the review queue.                      | Track 9 BR-ATT-015                 |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                               | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).        | Track 22 p.34 (NIST)               |
| HQ                                  | BKL head office.                                                                                                          | Track 19 p.19                      |
| Franchisee / owner-instructor       | Owner who runs a franchised center day to day and usually acts as instructor.                                             | Track 23 p.3; Track 8 p.2          |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.             | Track 23 p.10-11; Track 21 p.44-45 |
| Paper fallback sheet                | Pre-printed sheet used when the station cannot record; back-entered later as corrections with source 'paper fallback'.    | Track 23 p.28; Track 22 p.20-22    |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                          | Track 16 p.17                      |
