<!-- SOURCE: BKL-DOC-042_Accessibility-Testing-Plan.docx | Drive ID: 1IbeStfn3EO8Qe-ksLVGpO6nRifgcU52p | Link: https://drive.google.com/file/d/1IbeStfn3EO8Qe-ksLVGpO6nRifgcU52p/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Accessibility Testing Plan**

BKL-DOC-042

*WCAG 2.2 AA and physical accessibility test plan and checklists.*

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

| Document ID                        | BKL-DOC-042                                                                                                                     |
|------------------------------------|---------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Accessibility Testing Plan                                                                                                      |
| Version                            | 1.0                                                                                                                             |
| Status                             | Issued for BKL review                                                                                                           |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                     |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                        |
| Project                            | BKL Student Attendance System                                                                                                   |
| Date                               | 1 December 2026                                                                                                                 |
| Document owner (role)              | Nimikh Accessibility Specialist                                                                                                 |
| Intended audience                  | Nimikh QA and design                                                                                                            |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                   |
| Approval status                    | Not yet approved by BKL                                                                                                         |
| Research tracks (required mapping) | Track 2, Track 3, Track 13, Track 14, Track 20, Track 21, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-007, BKL-DOC-009, BKL-DOC-010, BKL-DOC-041, BKL-DOC-052, BKL-DOC-021                                                    |
| File names                         | BKL-DOC-042_Accessibility-Testing-Plan.docx and BKL-DOC-042_Accessibility-Testing-Plan.pdf                                      |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**              | **Status**                          |
|-----------------------|---------------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Accessibility Specialist | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                       | Pending sign-off                    |
| BKL approver          | Named by BKL                    | Not yet approved by BKL             |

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

**2. Who must be served**

**3. Standards**

**4. Staff interface checklist**

**5. Child station checklist**

**6. Physical scanning point**

**7. Cognitive and language checks**

**8. Methods, tools and schedule**

**9. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** WCAG 2.2 AA and physical accessibility test plan and checklists. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** How accessibility is tested for the staff interface, the child station and the physical scanning point: who must be served, the standards used, checklists with pass/fail columns, the cognitive and language checks, the methods and tools, and when each check runs.

**Audience.** Nimikh QA and design. **Owner role.** Nimikh Accessibility Specialist.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Who must be served

- Children from about age 4, including children who cannot yet read: only 50.2% of children aged 7-14 met the MICS 2025 foundational reading benchmark (UNICEF Bangladesh, via Track 3) *\[Source: Track 3, page 2, Section Executive summary\]*.

- Children with a functional difficulty: 3.6% of children in Bangladesh have a functional difficulty in at least one domain (NSPD 2021, via Track 2); Track 2's persona Rafi (8) represents low vision or motor needs *\[Source: Track 2, page 21-23, Section Personas\]*.

- Colour-blind children and staff; Track 13 cites a Dhaka University study on colour vision *\[Source: Track 13, page 48, Section Sources\]*.

- Seated or wheelchair users at the station *\[Source: Track 2, page 49-52, Section Accessibility\]*.

- Staff with low computer use; staff who read Bangla more easily than English *\[Source: Track 14, page 1-2, Section Executive summary\]*.

# 3. Standards

| **Reference**                                                                     | **Use**                                               | **Source**                                                |
|-----------------------------------------------------------------------------------|-------------------------------------------------------|-----------------------------------------------------------|
| WCAG 2.2 Level AA (W3C Recommendation, 5 October 2023; nine new success criteria) | Staff screens fully; station where applicable         | *\[Source: Track 21, page 30-31, Section Accessibility\]* |
| EN 301 549 clause 5.1                                                             | Closed functionality (the station is a closed kiosk)  | *\[Source: Track 13, page 48, Section Sources\]*          |
| 2010 ADA Standards Advisory 308.1                                                 | Reach: top of reach about 36 in (915 mm) for ages 3-4 | *\[Source: Track 3, page 2, Section ADA reach\]*          |
| W3C COGA (2021)                                                                   | Cognitive accessibility                               | *\[Source: Track 3, page 36-38, Section Sources\]*        |

# 4. Staff interface checklist

| **ID**  | **Check**                                      | **Steps**                                              | **Expected result**                                      | **Result**            | **Evidence / initials** | **Ref**    |
|---------|------------------------------------------------|--------------------------------------------------------|----------------------------------------------------------|-----------------------|-------------------------|------------|
| ACC-S01 | Automated scan                                 | Run axe-core on every staff screen                     | Zero A/AA violations                                     | \[ \] Pass \[ \] Fail |                         | TC-ACC-001 |
| ACC-S02 | Keyboard only                                  | Complete flows F1-F8 and Close the day without a mouse | Every function reachable; no trap                        | \[ \] Pass \[ \] Fail |                         | TC-ACC-002 |
| ACC-S03 | Focus visible and not obscured (2.4.7, 2.4.11) | Tab through each screen                                | Focus always visible, never hidden by sticky headers     | \[ \] Pass \[ \] Fail |                         | TC-ACC-003 |
| ACC-S04 | Target size (2.5.8)                            | Measure buttons and row actions                        | \>= 24x24 CSS px; 40 px recommended for row actions      | \[ \] Pass \[ \] Fail |                         | TC-ACC-004 |
| ACC-S05 | Contrast (1.4.3, 1.4.11)                       | Check text and icons                                   | Text \>= 4.5:1; icons and state indicators \>= 3:1       | \[ \] Pass \[ \] Fail |                         | TC-ACC-005 |
| ACC-S06 | Not by colour alone (1.4.1)                    | View status badges in greyscale                        | Each status has text or an icon                          | \[ \] Pass \[ \] Fail |                         | TC-ACC-006 |
| ACC-S07 | Screen reader                                  | NVDA through Today screen and correction panel         | Labels, order and live announcements correct (polite)    | \[ \] Pass \[ \] Fail |                         | TC-ACC-007 |
| ACC-S08 | Language and resize                            | Bangla UI at 200% zoom                                 | lang attribute set; no clipped Bangla conjuncts          | \[ \] Pass \[ \] Fail |                         | TC-ACC-008 |
| ACC-S09 | Dragging (2.5.7)                               | Find any drag interaction                              | A non-drag alternative exists                            | \[ \] Pass \[ \] Fail |                         | UX-019     |
| ACC-S10 | Redundant entry (3.3.7)                        | Repeat a multi-step task                               | Information already entered is not asked again           | \[ \] Pass \[ \] Fail |                         | UX-025     |
| ACC-S11 | Accessible authentication (3.3.8)              | Sign in with a password manager                        | Paste and autofill allowed; no cognitive test            | \[ \] Pass \[ \] Fail |                         | UX-025     |
| ACC-S12 | Consistent help (3.2.6)                        | Find Help on each screen                               | Same place on every screen                               | \[ \] Pass \[ \] Fail |                         | UX-016     |
| ACC-S13 | Status messages (4.1.3)                        | Trigger a new arrival                                  | Announced politely without moving focus; no modal pop-up | \[ \] Pass \[ \] Fail |                         | UX-015     |

*\[Source: Track 14, page 29-30, Section Accessibility\] \[Source: Track 21, page 30-31, Section Accessibility\]*

# 5. Child station checklist

| **ID**  | **Check**               | **Steps**                                        | **Expected result**                                                                     | **Result**            | **Evidence / initials** | **Ref**    |
|---------|-------------------------|--------------------------------------------------|-----------------------------------------------------------------------------------------|-----------------------|-------------------------|------------|
| ACC-C01 | Outcome without reading | Show each family to a non-reader                 | Icon, colour and sound together identify the outcome                                    | \[ \] Pass \[ \] Fail |                         | TC-CHD-001 |
| ACC-C02 | Colour-blind safe       | View families in a colour-blind simulation       | Families distinct by shape and icon                                                     | \[ \] Pass \[ \] Fail |                         | NFR-083    |
| ACC-C03 | Contrast                | Measure text and icons                           | Text \>= 4.5:1; icons \>= 3:1                                                           | \[ \] Pass \[ \] Fail |                         | TC-CHD-007 |
| ACC-C04 | No flashing (2.3.1)     | Record each animation                            | No more than 3 flashes per second; reduced motion available                             | \[ \] Pass \[ \] Fail |                         | UX-007     |
| ACC-C05 | Sound                   | Play each tone                                   | Short (under 1 s), distinct, adjustable to zero; meaning clear with sound off           | \[ \] Pass \[ \] Fail |                         | TC-CHD-007 |
| ACC-C06 | Reach                   | Youngest child and a seated adult present a code | Read zone 510-915 mm from the floor reachable without climbing                          | \[ \] Pass \[ \] Fail |                         | TC-CHD-009 |
| ACC-C07 | Hands-free              | Present a code without holding the scanner       | Stand-mounted presentation scanner reads it                                             | \[ \] Pass \[ \] Fail |                         | HW-001     |
| ACC-C08 | Timing                  | Two children in a row                            | Screen clears before the next child; success about 3 s, Ask-teacher 6-8 s (provisional) | \[ \] Pass \[ \] Fail |                         | TC-CHU-013 |
| ACC-C09 | Bangla first            | Read each message                                | Bangla first, English together; conjuncts render                                        | \[ \] Pass \[ \] Fail |                         | TC-CHD-008 |
| ACC-C10 | Assisted path           | Staff checks a child in from the staff screen    | Same attendance record, flagged as assisted, not a failure                              | \[ \] Pass \[ \] Fail |                         | UX-024     |

*\[Source: Track 21, page 30-31, Section Accessibility\] \[Source: Track 13, page 36-38, Section AC-20, AC-21\] \[Source: Track 3, page 8, Section Contrast\]*

Track 20 turns these into provisional NFRs: WCAG 2.2 AA on staff screens (NFR-080), staff targets at least 24x24 px (NFR-081), station touch targets at least 44x44 px where any touch exists (NFR-082), colour never the only cue (NFR-083), sound always paired with visuals (NFR-084), keyboard-only staff functions (NFR-085) and Bangla correct at 200% zoom (NFR-086) *\[Source: Track 20, page 35-45, Section NFR register\]*. The station itself needs zero touches per scan (NFR-067).

# 6. Physical scanning point

| **ID**  | **Check**         | **Steps**                          | **Expected result**                                         | **Result**            | **Evidence / initials** | **Ref** |
|---------|-------------------|------------------------------------|-------------------------------------------------------------|-----------------------|-------------------------|---------|
| ACC-P01 | Placement guide   | Look at the scan point             | Tactile or visual target on the stand; floor or desk marker | \[ \] Pass \[ \] Fail |                         | HW-007  |
| ACC-P02 | Poster            | Check the poster                   | At child eye level, pictures first, Bangla then English     | \[ \] Pass \[ \] Fail |                         | UX-029  |
| ACC-P03 | Glare             | Check at the brightest time of day | Screen and scanner window not washed out                    | \[ \] Pass \[ \] Fail |                         | HW-006  |
| ACC-P04 | Cables and safety | Inspect                            | Connectors out of reach or covered; no trip hazard          | \[ \] Pass \[ \] Fail |                         | HW-008  |
| ACC-P05 | Line of sight     | Stand at the staff desk            | Staff can see the station                                   | \[ \] Pass \[ \] Fail |                         | HW-007  |

*\[Source: Track 3, page 17, Section Physical hazards\] \[Source: Track 23, page 14-17, Section 8 Onboarding\] \[Source: Track 2, page 49-52, Section Physical\]*

# 7. Cognitive and language checks

- Plain words and one primary action per screen; avoid jargon: 'visit' not session, 'saved online' not sync, 'worksheet code' not identifier *\[Source: Track 14, page 30-31, Section Avoid jargon\]*.

- Predictable rhythm and calm feedback; errors point to a person ('Ask your teacher') *\[Source: Track 3, page 5-6, Section Principles\]*.

- Bangla and English: Bangla digits in the Bangla UI and Latin digits in exports (BKL to confirm); 12-hour times with AM/PM on screen *\[Source: Track 14, page 30-31, Section Formats\]*.

- Literal images over abstract symbols for the youngest; preschoolers fail informal symbols like progress bars *\[Source: Track 2, page 1, Section Hiniker et al. 2016\]*.

# 8. Methods, tools and schedule

| **Check**                   | **Method**                                      | **When**            |
|-----------------------------|-------------------------------------------------|---------------------|
| Automated                   | axe-core in CI                                  | Every build         |
| Keyboard and screen reader  | Manual walkthrough with NVDA                    | Each release        |
| Contrast and colour         | Contrast analyser; colour-blind simulation      | Each UI change      |
| Child station               | Checklist plus child usability rounds (DOC-041) | Before G3           |
| Physical point              | Checklist at commissioning (DOC-026)            | Each center install |
| Staff with low computer use | Staff usability rounds                          | Round 1 and pilot   |

*\[Source: Track 21, page 45-47, Section Environments\]*

Accessibility defects are logged and rated under DOC-047. An outcome that a child cannot perceive, or a staff function that cannot be reached by keyboard, blocks the release until fixed or explicitly accepted by BKL.

# 9. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                              | **Priority** | **Owner** | **Due**                 |
|--------|-----------------------------------------------------------------------------------------------------------|--------------|-----------|-------------------------|
| OQ-021 | What may the station show on success: generic confirmation, a personal symbol, or the short display name? | High         | BKL       | After usability round 1 |
| OQ-022 | Which interface languages and default per center; Bangla digits on screen; Latin digits in exports?       | Medium       | BKL       | Before design sign-off  |
| OQ-042 | What is the age range of students and which children need accommodations?                                 | Medium       | BKL       | Phase 0                 |

**Related documents:** BKL-DOC-007 Product and UX Design Document (PDD); BKL-DOC-009 Wireframing Document (Wireframes); BKL-DOC-041 Child Usability Testing Plan and Findings Template; BKL-DOC-052 Bangla Localization and UX Content Specification.

# References

| **Source** | **Title**                                                                                          | **Pages cited**      | **Sections cited**                                                            |
|------------|----------------------------------------------------------------------------------------------------|----------------------|-------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                   | 2 Phase one scope                                                             |
| Track 2    | Stakeholder, User and Child Behaviour Research (Claude, 1 Dec 2026, 52 pp)                         | 1, 21-23, 49-52      | Personas; Accessibility; Physical; Hiniker et al. 2016                        |
| Track 3    | Child-Centric UX, Accessibility and Safeguarding Research (Claude, 1 Dec 2026, 43 pp)              | 2, 8, 17, 5-6, 36-38 | Executive summary; ADA reach; Sources; Contrast; Physical hazards; Principles |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 48, 36-38            | Sources; AC-20, AC-21                                                         |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 1-2, 29-30, 30-31    | Executive summary; Accessibility; Avoid jargon; Formats                       |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 35-45           | Executive summary; NFR register                                               |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 30-31, 45-47         | Accessibility; Environments                                                   |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 14-17                | 8 Onboarding                                                                  |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4                    | 6 Rules for the documents; 5 Open items                                       |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                            | **Source**                         |
|-------------------------------------|---------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                       | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                        | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                    | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                     | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                         | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                 | Brief Part 7; Track 9 p.3-6        |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                  | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                     | Brief Part 7; Track 7 CF-01        |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001). | Track 25 B1; Track 15 p.3-4        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                        | Track 9 p.24-26                    |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                               | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).        | Track 22 p.34 (NIST)               |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.             | Track 23 p.10-11; Track 21 p.44-45 |
| WCAG 2.2 AA                         | Web Content Accessibility Guidelines 2.2, conformance level AA.                                                           | Track 20 p.35-45; Track 3 p.8      |
