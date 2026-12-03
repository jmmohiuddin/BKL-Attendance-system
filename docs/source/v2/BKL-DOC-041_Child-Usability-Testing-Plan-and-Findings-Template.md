<!-- SOURCE: BKL-DOC-041_Child-Usability-Testing-Plan-and-Findings-Template.docx | Drive ID: 1tdCNTEhaXPKqIFlNeY-2TfZX-uwYAQjj | Link: https://drive.google.com/file/d/1tdCNTEhaXPKqIFlNeY-2TfZX-uwYAQjj/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Child Usability Testing Plan and Findings Template**

BKL-DOC-041

*Ethical child usability test method, scenarios, observation sheets and an empty findings template.*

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

| Document ID                        | BKL-DOC-041                                                                                                                                |
|------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Child Usability Testing Plan and Findings Template                                                                                         |
| Version                            | 1.0                                                                                                                                        |
| Status                             | Issued for BKL review                                                                                                                      |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                   |
| Project                            | BKL Student Attendance System                                                                                                              |
| Date                               | 1 December 2026                                                                                                                            |
| Document owner (role)              | Nimikh UX Researcher (child-computer interaction)                                                                                          |
| Intended audience                  | Nimikh UX, BKL program lead                                                                                                                |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                              |
| Approval status                    | Not yet approved by BKL                                                                                                                    |
| Research tracks (required mapping) | Track 2, Track 3, Track 13, Track 20, Track 21, Track 23, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict.            |
| Related documents                  | BKL-DOC-007, BKL-DOC-009, BKL-DOC-053, BKL-DOC-042, BKL-DOC-026, BKL-DOC-050, BKL-DOC-052                                                  |
| File names                         | BKL-DOC-041_Child-Usability-Testing-Plan-and-Findings-Template.docx and BKL-DOC-041_Child-Usability-Testing-Plan-and-Findings-Template.pdf |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**                                | **Status**                          |
|-----------------------|---------------------------------------------------|-------------------------------------|
| Nimikh document owner | Nimikh UX Researcher (child-computer interaction) | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                                         | Pending sign-off                    |
| BKL approver          | Named by BKL                                      | Not yet approved by BKL             |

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

**2. Research questions**

**3. Method**

**4. Safeguarding and ethics**

> 4.1 Guardian information sheet (content to include)
>
> 4.2 Child assent script (English master; Bangla version to be written and reviewed)

**5. What the station prototype shows**

**6. Scenarios**

**7. Observation sheet**

**8. Metrics**

**9. Confusion analysis**

**10. Findings template**

**11. Decisions informed by the rounds**

**12. Records and approval**

**13. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Ethical child usability test method, scenarios, observation sheets and an empty findings template. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** How children's use of the scanning station is tested ethically: research questions, method, rounds, safeguarding, guardian permission and child assent, scenarios, observation sheets, metrics, how confusion is analysed, and the findings template. It also lists the decisions BKL makes from the results.

**Audience.** Nimikh UX, BKL program lead. **Owner role.** Nimikh UX Researcher (child-computer interaction).

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

| **Status:** No child usability test has been run for this project. This document contains a plan and empty templates only. It records no findings, and nothing in the set may describe results until a round has been run and logged here. The research behind the station design is desk research, summarised in DOC-053. |
|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

Track 2 states that its child-behaviour findings are desk research only, with no BKL observation *\[Source: Track 2, page 1, Section Desk research only\]*. Track 13's station states and Track 3's six states are drafts to validate *\[Source: Track 3, page 7, Section Six states\]* *\[Source: Track 13, page 12-13, Section States S0-S12\]*.

# 2. Research questions

| **\#** | **Question**                                                                                   | **Design decision it informs**           | **Source**                                                                                            |
|--------|------------------------------------------------------------------------------------------------|------------------------------------------|-------------------------------------------------------------------------------------------------------|
| RQ1    | Can children aged 4-5 tell arrival from departure from icon, colour and sound without reading? | Station states and sounds                | *\[Source: Track 13, page 36-38, Section AC-23\]*                                                     |
| RQ2    | Does any child believe a failed scan succeeded (for example because the scanner beeped)?       | Beep and light settings                  | *\[Source: Track 13, page 36-38, Section AC-24\]* *\[Source: Track 13, page 38-39, Section Risks\]*   |
| RQ3    | What confirmation works best: generic, personal symbol, or short display name?                 | Per-center confirmation setting (OQ-021) | *\[Source: Track 3, page 18-19, Section Confirmation methods\]*                                       |
| RQ4    | At what height and angle can the youngest and oldest children scan comfortably?                | Mounting (read zone 510-915 mm)          | *\[Source: Track 13, page 36-38, Section AC-22\]* *\[Source: Track 2, page 49-52, Section Physical\]* |
| RQ5    | Are sounds heard in a noisy center, and do they distress anyone?                               | Volume and tones                         | *\[Source: Track 13, page 48, Section Handoff\]*                                                      |
| RQ6    | Text or icon instructions, Bangla and English together: what do children follow?               | Wording and layout (DOC-052)             | *\[Source: Track 2, page 49-52, Section Decisions\]*                                                  |
| RQ7    | How do children behave in a queue of 2-3, and when others watch?                               | Screen timing and privacy                | *\[Source: Track 2, page 1, Section Engelmann et al.\]*                                               |
| RQ8    | Do children remember to scan out?                                                              | Close-the-day load; reminders            | *\[Source: Track 21, page 11-14, Section CH-01 to CH-15\]*                                            |

# 3. Method

| **Element**            | **Plan**                                                                                                                                               | **Source**                                                                                                       |
|------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------|
| Setting                | At a BKL center during normal hours, at the real station position                                                                                      | *\[Source: Track 21, page 11-14, Section Child-facing QA\]*                                                      |
| Age groups             | 4-5, 6-8, 9-12 and 12+, analysed separately; recruit extra participants because some young children will not finish; 6-8 year olds in friendship pairs | *\[Source: Track 21, page 11-14, Section Child-facing QA\]*                                                      |
| Think-aloud            | Not used with young children; observe behaviour instead                                                                                                | *\[Source: Track 21, page 11-14, Section Child-facing QA\]*                                                      |
| Rounds                 | Round 1 on a prototype before build freeze; Round 2 on the release candidate; observation in pilot week one and near pilot end                         | *\[Source: Track 21, page 11-14, Section Child-facing QA\]* *\[Source: Track 23, page 10-11, Section Duration\]* |
| Team                   | Facilitator ideally an instructor the children know; a silent note-taker; Nimikh staff do not prompt                                                   | *\[Source: Track 21, page 11-14, Section Child-facing QA\]*                                                      |
| Earlier in-situ option | One station at one center for 1-2 weeks beside the paper book, with dummy or consented data                                                            | *\[Source: Track 2, page 41, Section Round 2\]*                                                                  |
| Participants per band  | Set with BKL before Round 1 (not set by the research)                                                                                                  | BKL decision (OQ-042)                                                                                            |

# 4. Safeguarding and ethics

- Written guardian permission in Bangla and English before any session; the child's own assent; the child may stop at any time without reason *\[Source: Track 21, page 11-14, Section Child-facing QA\]*.

- Follow the ERIC charter (Ethical Research Involving Children, UNICEF Innocenti) and UNICEF's ethics policy *\[Source: Track 13, page 48, Section Sources\]*.

- Participant codes only (for example C-07, age band 6-8); no names in notes; test worksheets with test codes, never the child's real code.

- Video only with guardian agreement; camera on the screen and hands, not faces; deleted on the date stated in the consent.

- A BKL staff member is present throughout; Nimikh staff are never alone with a child.

- BKL's legal adviser confirms obligations for research with children under PDPA 2026 (Requires Bangladesh legal counsel review) *\[Source: Track 25, page 1-2, Section 2 Legal timeline\]*. Visitor vetting for researchers follows BKL's safeguarding rules (asked in Track 2's questions) *\[Source: Track 2, page 49-52, Section Decisions\]*.

## 4.1 Guardian information sheet (content to include)

- Who is running the test and why (to make check-in easy and safe for children).

- What the child will do (check in and out a few times with a practice code) and how long it takes.

- What is recorded (observation notes with a code, not a name; video of the screen and hands only if the guardian agrees).

- When recordings are deleted (date).

- That taking part is voluntary, the child can stop at any time, and saying no changes nothing at the center.

- Who to contact with questions (BKL contact).

Final Bangla and English wording is written by BKL with counsel and reviewed by a native Bangla reviewer before use (Requires validation).

## 4.2 Child assent script (English master; Bangla version to be written and reviewed)

"Hi, I'm \[name\]. We are trying a new way to say hello and goodbye at Kumon. We want to see if it is easy. This is not a test of you; if something is hard, that is our mistake to fix. You can stop any time. Would you like to try?" Record the child's answer; continue only on a clear yes.

# 5. What the station prototype shows

Four child-facing families (You're in, Goodbye, Already done, Ask your teacher) over the technical states S0-S12; success only after a durable save; the scanner's own beep is disabled or neutral; only the short display name appears, for about 3 seconds *\[Source: Track 13, page 1, Section Four families\]* *\[Source: Track 13, page 12-13, Section States S0-S12\]*. Track 3's six states (Ready, Arrival, Departure, Already scanned, Needs help, Station resting) give the draft Bangla and English wording *\[Source: Track 3, page 7, Section Six states\]*. The prototype must offer the three confirmation methods so RQ3 can be answered *\[Source: Track 3, page 18-19, Section Confirmation methods\]*.

# 6. Scenarios

| **ID** | **Scenario**                            | **Set-up and task**                            | **What the observer records**                                        | **Test case** |
|--------|-----------------------------------------|------------------------------------------------|----------------------------------------------------------------------|---------------|
| CH-01  | First-time user after one demonstration | Staff demonstrates once; child checks in alone | Completion, first-attempt success, help needed                       | TC-CHU-001    |
| CH-02  | Child aged 4-5                          | Child checks in and out                        | Can the child tell in from out without reading?                      | TC-CHU-002    |
| CH-03  | Child aged 12 or older                  | Child checks in and out                        | Speed, attitude to the display name                                  | TC-CHU-003    |
| CH-04  | Correct positioning                     | Code held under the light at the marked spot   | Time to confirmation                                                 | TC-CHU-004    |
| CH-05  | Incorrect positioning                   | Child holds the code at an angle or too far    | Recovery without help                                                | TC-CHU-005    |
| CH-06  | Repeated scanning                       | Child scans again straight away                | Does the child think the second scan changed something?              | TC-CHU-006    |
| CH-07  | Scanning before ready                   | Station in Starting or Resting state           | Does the child wait or walk away?                                    | TC-CHU-007    |
| CH-08  | Unknown code                            | Test code not linked to a student              | Does the child go to the teacher? Any distress?                      | TC-CHU-008    |
| CH-09  | Damaged worksheet                       | Creased, smudged or photocopied code           | Attempts before success or help                                      | TC-CHU-009    |
| CH-10  | Delayed confirmation                    | Confirmation delayed 3 s by a test switch      | Does the child rescan or leave?                                      | TC-CHU-010    |
| CH-11  | Not understanding feedback              | Any outcome                                    | Child explains (older) or acts (younger) on the outcome              | TC-CHU-011    |
| CH-12  | Leaving without check-out               | End of session                                 | Does the child remember to scan out?                                 | TC-CHU-012    |
| CH-13  | Several children together (4-6)         | Queue at the station                           | Does each child see their own result? Does the screen clear in time? | TC-CHU-013    |
| CH-14  | Asking for help                         | Ask-teacher outcome                            | Time to reach staff; staff response                                  | TC-CHU-014    |
| CH-15  | Return to ready                         | After any outcome                              | Does the next child know the station is ready?                       | TC-CHU-015    |

*\[Source: Track 21, page 11-14, Section CH-01 to CH-15\]*

# 7. Observation sheet

| **Participant code** | **Age band** | **Alone / accompanied** | **Scenario** | **Attempts** | **First-attempt success (Y/N)** | **Time to confirmation (s, from video)** | **Assistance (none / verbal / physical)** | **Understood outcome (Y/N)** | **Emotional response (calm / hesitant / upset)** | **Privacy note** | **Notes** |
|----------------------|--------------|-------------------------|--------------|--------------|---------------------------------|------------------------------------------|-------------------------------------------|------------------------------|--------------------------------------------------|------------------|-----------|
|                      |              |                         |              |              |                                 |                                          |                                           |                              |                                                  |                  |           |
|                      |              |                         |              |              |                                 |                                          |                                           |                              |                                                  |                  |           |
|                      |              |                         |              |              |                                 |                                          |                                           |                              |                                                  |                  |           |
|                      |              |                         |              |              |                                 |                                          |                                           |                              |                                                  |                  |           |
|                      |              |                         |              |              |                                 |                                          |                                           |                              |                                                  |                  |           |
|                      |              |                         |              |              |                                 |                                          |                                           |                              |                                                  |                  |           |

*Blank template. Record behaviour, not interpretation. \[Source: Track 21, page 11-14, Section Child-facing QA\]*

# 8. Metrics

| **Metric**                   | **Definition**                                                       | **Break down by**                   | **Target**                                       |
|------------------------------|----------------------------------------------------------------------|-------------------------------------|--------------------------------------------------|
| Task completion              | Child completes the check-in or check-out without adult action       | Age band, alone/accompanied, center | BKL sets after Round 1                           |
| First-attempt success        | Confirmation on the first presentation                               | Age band                            | BKL sets after Round 1                           |
| Attempts per successful scan | Presentations until confirmation                                     | Age band                            | \-                                               |
| Time to confirmation         | From first presentation to confirmation screen                       | Age band                            | Related to NFR-001/NFR-002                       |
| Assistance per 100 scans     | Verbal or physical help                                              | Age band                            | BKL sets after baseline                          |
| Outcome understood           | Child acts correctly on the outcome (younger) or explains it (older) | Age band                            | Provisional: 90% aged 4-5, 95% aged 6+ (NFR-068) |
| False belief of success      | Child believes a failed scan worked                                  | All                                 | Zero (AC-24)                                     |
| Distress                     | Visible upset at any outcome                                         | Age band                            | \-                                               |
| Privacy exposure             | Another child or adult could read the name                           | Queue size                          | \-                                               |
| Forgotten check-out          | Leaves without scanning out                                          | Age band                            | \-                                               |

*\[Source: Track 21, page 11-14, Section Child-facing QA\] \[Source: Track 2, page 41-42, Section Metrics\] \[Source: Track 20, page 35-45, Section USE-009\]*

Break metrics down by age band, by alone versus accompanied and by center; no benchmark is invented *\[Source: Track 3, page 36, Section Acceptance checks\]*. The provisional figures in Track 13 (for example 90% of children aged 6 and over checking in unaided after one demonstration, 95% telling arrival from departure) and Track 20 are starting points to be replaced by thresholds BKL sets from the Round 1 baseline *\[Source: Track 13, page 36-38, Section AC-23\]*. Unaided age bands are decided after the pilot, not assumed *\[Source: Track 23, page 52-56, Section Handoff E\]*.

# 9. Confusion analysis

| **Code** | **Confusion type**     | **Example to look for**                                               | **Typical design response**                         |
|----------|------------------------|-----------------------------------------------------------------------|-----------------------------------------------------|
| A        | Aiming and positioning | Code held flat, too far, wrong side                                   | Physical target on the stand; marker; height        |
| T        | Timing                 | Scans before Ready; walks away before confirmation                    | Ready state clarity; processing indicator after 1 s |
| F        | Feedback misread       | Takes the scanner beep as success; confuses Already done with failure | Beep off; distinct icons and tones                  |
| L        | Language               | Cannot read either script                                             | Icon-first design; sound                            |
| S        | Sound                  | Does not hear the tone; startled by it                                | Volume; tone choice                                 |
| P        | Social                 | Scans for a friend; embarrassed when watched                          | Short display; staff reconciliation                 |
| R        | Reach and comfort      | Stretches or climbs                                                   | Mounting height; seated position                    |

*\[Source: Track 2, page 49-52, Section Decisions\] \[Source: Track 13, page 38-39, Section Risks\]*

Each issue is rated: Critical (child believes a failed scan worked, or another child's data is exposed), Major (child cannot complete without help), Minor (hesitation or extra attempt) or Cosmetic. Critical issues block G3 *\[Source: Track 21, page 40-42, Section G3\]*.

# 10. Findings template

| **Finding ID** | **Round** | **Scenario** | **Age band** | **What happened (observed)**                    | **Frequency (n of N)** | **Severity** | **Likely cause (code)** | **Proposed change** | **Owner** | **Status** |
|----------------|-----------|--------------|--------------|-------------------------------------------------|------------------------|--------------|-------------------------|---------------------|-----------|------------|
| \-             | \-        | \-           | \-           | No findings recorded. Round 1 has not been run. | \-                     | \-           | \-                      | \-                  | \-        | \-         |
|                |           |              |              |                                                 |                        |              |                         |                     |           |            |
|                |           |              |              |                                                 |                        |              |                         |                     |           |            |
|                |           |              |              |                                                 |                        |              |                         |                     |           |            |
|                |           |              |              |                                                 |                        |              |                         |                     |           |            |

# 11. Decisions informed by the rounds

- Confirmation method per center (generic, personal symbol or short display name; never surname, ID, time or history) (OQ-021) *\[Source: Track 3, page 36-38, Section Implications\]*.

- Mounting height and angle; screen position and tilt *\[Source: Track 13, page 48, Section Physical\]*.

- Tones and default volume.

- Final Bangla and English wording (DOC-052).

- Whether duplicate window and minimum stay feel right to children (OQ-006).

- Pass thresholds for G3 (OQ-044).

# 12. Records and approval

Sheets, videos (if any) and the findings table are stored in BKL-approved storage with access limited to the study team; videos are deleted on the consent date. G3 is signed by the BKL program or academic lead and the Nimikh UX lead after two rounds with no unresolved privacy concern *\[Source: Track 21, page 40-42, Section Release gates\]*.

| **Role**                    | **Name** | **Organisation** | **Decision (approve / approve with conditions / reject)** | **Conditions or waivers** | **Signature** | **Date** |
|-----------------------------|----------|------------------|-----------------------------------------------------------|---------------------------|---------------|----------|
| BKL program / academic lead |          |                  |                                                           |                           |               |          |
| Nimikh UX lead              |          |                  |                                                           |                           |               |          |

*G3 child usability approval*

# 13. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                              | **Priority** | **Owner** | **Due**                 |
|--------|-----------------------------------------------------------------------------------------------------------|--------------|-----------|-------------------------|
| OQ-021 | What may the station show on success: generic confirmation, a personal symbol, or the short display name? | High         | BKL       | After usability round 1 |
| OQ-040 | Does BKL accept that a departure record is not a safe-handover or pickup confirmation?                    | Medium       | BKL       | Phase 0                 |
| OQ-042 | What is the age range of students and which children need accommodations?                                 | Medium       | BKL       | Phase 0                 |
| OQ-044 | What pilot pass thresholds will BKL set after the first-week baseline?                                    | High         | Joint     | Pilot week 1            |

**Related documents:** BKL-DOC-007 Product and UX Design Document (PDD); BKL-DOC-009 Wireframing Document (Wireframes); BKL-DOC-053 UX Research Synthesis and Usability Findings Report; BKL-DOC-042 Accessibility Testing Plan; BKL-DOC-050 Privacy Impact Assessment and Child Data Protection Impact Assessment.

# References

| **Source** | **Title**                                                                                          | **Pages cited**            | **Sections cited**                                                                   |
|------------|----------------------------------------------------------------------------------------------------|----------------------------|--------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                         | 2 Phase one scope                                                                    |
| Track 2    | Stakeholder, User and Child Behaviour Research (Claude, 1 Dec 2026, 52 pp)                         | 1, 41, 41-42, 49-52        | Desk research only; Physical; Decisions; Engelmann et al.; Round 2; Metrics          |
| Track 3    | Child-Centric UX, Accessibility and Safeguarding Research (Claude, 1 Dec 2026, 43 pp)              | 7, 36, 18-19, 36-38        | Six states; Confirmation methods; Acceptance checks; Implications                    |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 1, 48, 12-13, 36-38, 38-39 | States S0-S12; AC-23; AC-24; Risks; AC-22; Handoff; Sources; Four families; Physical |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 35-45                 | Executive summary; USE-009                                                           |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 11-14, 40-42               | CH-01 to CH-15; Child-facing QA; G3; Release gates                                   |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 10-11, 52-56               | Duration; Handoff E                                                                  |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4, 1-2                     | 6 Rules for the documents; 2 Legal timeline; 5 Open items                            |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                                  | **Source**                         |
|-------------------------------------|---------------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                             | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                              | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                          | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                           | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                               | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                       | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                              | Brief Part 7                       |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                        | Brief Part 7                       |
| Unknown Code                        | Identifier that cannot be matched to an eligible student record.                                                                | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                           | Brief Part 7; Track 7 CF-01        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                              | Track 9 p.24-26                    |
| Scanning station                    | Child-facing kiosk: a Chromium browser app in full-screen kiosk mode on a center PC with a USB scanner.                         | Track 16 p.14; Track 13 p.1        |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                     | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).              | Track 22 p.34 (NIST)               |
| PDPA 2026                           | Personal Data Protection Act 2026 (Act No. 63 of 2026), Bangladesh. Section numbers are 'to verify' and require counsel review. | Track 25 s.2 and s.6               |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                   | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                | Track 16 p.17                      |
