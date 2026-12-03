<!-- SOURCE: BKL-DOC-007_Product-and-UX-Design-Document-PDD.docx | Drive ID: 173I6UmSubiH4UchkYrycaN7AC3dj8KAC | Link: https://drive.google.com/file/d/173I6UmSubiH4UchkYrycaN7AC3dj8KAC/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Product and UX Design Document (PDD)**

BKL-DOC-007

*Sets the design vision, UX research basis and rationale, child-centered and staff UX principles.*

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

| Document ID                        | BKL-DOC-007                                                                                                                     |
|------------------------------------|---------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Product and UX Design Document (PDD)                                                                                            |
| Version                            | 1.0                                                                                                                             |
| Status                             | Issued for BKL review                                                                                                           |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                     |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                        |
| Project                            | BKL Student Attendance System                                                                                                   |
| Date                               | 1 December 2026                                                                                                                 |
| Document owner (role)              | Nimikh Head of Product Design                                                                                                   |
| Intended audience                  | BKL management, Nimikh design and engineering                                                                                   |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                   |
| Approval status                    | Not yet approved by BKL                                                                                                         |
| Research tracks (required mapping) | Track 2, Track 3, Track 11, Track 12, Track 13, Track 14, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-003, BKL-DOC-006, BKL-DOC-008, BKL-DOC-009, BKL-DOC-010, BKL-DOC-041, BKL-DOC-042, BKL-DOC-052, BKL-DOC-053             |
| File names                         | BKL-DOC-007_Product-and-UX-Design-Document-PDD.docx and BKL-DOC-007_Product-and-UX-Design-Document-PDD.pdf                      |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**            | **Status**                          |
|-----------------------|-------------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Head of Product Design | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                     | Pending sign-off                    |
| BKL approver          | Named by BKL                  | Not yet approved by BKL             |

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

**2. Design vision**

**3. Design objectives**

**4. User needs**

**5. UX research and design rationale**

**6. Child-centered design principles**

**7. Staff UX principles**

**8. Experience architecture**

**9. Visual communication principles**

**10. Accessibility**

**11. Error prevention**

**12. Feedback**

**13. Privacy**

**14. Interaction patterns**

**15. Design constraints**

**16. Design validation**

**17. UX success criteria**

**18. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Sets the design vision, UX research basis and rationale, child-centered and staff UX principles. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** The product and UX design for the child scanning station and the staff web app: vision, principles, experience architecture, interaction patterns, design rationale from the research, validation plan and UX success criteria. Wireframes are in DOC-009, the visual system in DOC-010, Bangla content in DOC-052 and the research synthesis in DOC-053.

**Audience.** BKL management, Nimikh design and engineering. **Owner role.** Nimikh Head of Product Design.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Design vision

**For children:** one action, no reading, no waiting. A child holds the worksheet code under the scanner light; the system decides arrival or departure from the student's state and answers with a large picture, two to four words in Bangla and English, and a short sound *\[Source: Track 13, page 1, Section Executive summary\]*. **For staff:** one live 'Today' screen that shows who is here, what needs attention and whether the station is working, with corrections that never overwrite the original *\[Source: Track 14, page 1-2, Section Exec\]*.

The design target is a child of about four who cannot yet read, at a busy door, with no adult watching, where one child's information must never be shown to others *\[Source: Track 2, page 1, Section Design target\]*. The same evidence underpins the product scope: a scan station, a minimal register, an add-only ledger, a staff console, center-scoped roles and resilience *\[Source: Track 11, page 1-2, Section Six parts\]*.

# 3. Design objectives

| **Objective**                                             | **Measure (provisional)**                                                                                      | **Source**                                                |
|-----------------------------------------------------------|----------------------------------------------------------------------------------------------------------------|-----------------------------------------------------------|
| Children check in and out unaided after one demonstration | At least 90% of children aged 6+ unaided; at least 95% tell arrival from departure (to set from test baseline) | *\[Source: Track 13, page 36-38, Section AC-23\]*         |
| No child ever believes a failed scan succeeded            | Zero participants in usability tests                                                                           | *\[Source: Track 13, page 36-38, Section AC-24\]*         |
| Staff find who is in the center instantly                 | Task T2 under 15 s                                                                                             | *\[Source: Track 14, page 33-34, Section Round 1 tasks\]* |
| Staff fix a missed check-out quickly and traceably        | Median under 45 s; reason recorded                                                                             | *\[Source: Track 14, page 33-34, Section Exit criteria\]* |
| Exceptions never go unseen                                | Every visit ends Closed, Corrected or explicitly Incomplete                                                    | *\[Source: Track 12, page 2, Section Objectives O1-O2\]*  |
| Privacy by default on shared screens                      | No ID, time, duration, history or lists on the station                                                         | *\[Source: Track 3, page 2, Section Executive summary\]*  |

# 4. User needs

| **User**                       | **Needs**                                                     | **Design response**                                               | **Source**                                                                                   |
|--------------------------------|---------------------------------------------------------------|-------------------------------------------------------------------|----------------------------------------------------------------------------------------------|
| Younger student (4-6)          | Reading-free; very limited fine motor; misses subtle feedback | Hands-free fixed scanner, big picture and sound, physical target  | *\[Source: Track 2, page 1, Section Fine motor; feedback\]*                                  |
| Older student (9-12+)          | Privacy among peers; speed                                    | Short display name only, about 3 s; no lists                      | *\[Source: Track 2, page 21-23, Section Personas\]*                                          |
| Student needing assistance     | Reach, low vision, motor support                              | Assisted path equal to self-scan; read zone 510-915 mm            | *\[Source: Track 3, page 5-6, Section P9\]* *\[Source: Track 13, page 48, Section Handoff\]* |
| Center Staff (assistant)       | Exceptions first; quick manual entries                        | Today screen with Needs attention queue                           | *\[Source: Track 14, page 4-5, Section Personas\]*                                           |
| Center Lead (owner-instructor) | Phone-first; two-tap correction; monthly export               | Responsive layout; side-panel correction; Monthly Student Summary | *\[Source: Track 2, page 21-23, Section Personas\]*                                          |
| HQ operations                  | Monthly per-student data; device health; roles                | Reports; device status; HQ views only if approved                 | *\[Source: Track 12, page 33, Section View architecture\]*                                   |

# 5. UX research and design rationale

All UX evidence to date is desk research; no BKL center has been observed and no child or staff usability test has been run. Every design choice below is therefore a research-based proposal to be validated, and DOC-053 keeps the findings and test results separately from this rationale *\[Source: Track 2, page 1, Section Desk research only\]* *\[Source: Track 25, page 4, Section Open items\]*.

| **Design decision**                                                      | **Evidence**                                                                                                                                                                                                | **Alternative rejected and why**                                                                                           | **Validation**           |
|--------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------|--------------------------|
| Scan-only station: no touch, no in/out choice                            | Children under about 9 struggle with small targets; preschoolers fail informal symbols *\[Source: Track 2, page 1, Section Hiniker et al.\]* *\[Source: Track 13, page 1, Section NN/g\]*                   | On-screen 'Are you leaving? Yes/No' - adds a decision children get wrong *\[Source: Track 13, page 12, Section Rejected\]* | TC-CHU-001 to 003        |
| Four child families (You're in, Goodbye, Already done, Ask your teacher) | 11 technical states are too many for a child; families keep meaning stable *\[Source: Track 13, page 1, Section Four families\]*                                                                            | Showing each technical error - confusing and discloses status                                                              | TC-CHD-001               |
| Arrival and departure differ in picture, colour, words and sound         | Redundant cues; colour never alone *\[Source: Track 3, page 5-6, Section P2-P3\]*                                                                                                                           | Same screen with different text only                                                                                       | TC-CHU-011               |
| Calm, not celebratory                                                    | Avoid mascots, points, streaks *\[Source: Track 3, page 5-6, Section P4\]*                                                                                                                                  | Gamified feedback - distracts and shames                                                                                   | TC-CHU-013               |
| Short display name only (or personal symbol / generic tick per center)   | Children behave differently when peers watch *\[Source: Track 2, page 1, Section Engelmann et al.\]*; CRC General Comment 25 *\[Source: Track 3, page 18-19, Section Safeguarding\]*                        | Full name or photo - privacy risk (CNF-09)                                                                                 | OQ-021; TC-CHD-012       |
| Amber 'Ask your teacher', never red                                      | Errors point to a person; never shame *\[Source: Track 3, page 5-6, Section P6\]*                                                                                                                           | Red alarm and error codes                                                                                                  | TC-CHU-008               |
| No success without durable save; scanner beep neutralised                | Scanner good-read beep read as success is a high/high risk *\[Source: Track 13, page 38-39, Section Risks\]*                                                                                                | Rely on scanner beep                                                                                                       | TC-CHD-003, TC-CHD-004   |
| Exceptions-first Today screen, no charts                                 | Staff need one live screen, not analytics *\[Source: Track 14, page 1-2, Section Exec\]* *\[Source: Track 12, page 1-2, Section Exec\]*                                                                     | Analytics dashboard in MVP                                                                                                 | TC-STF-001               |
| Side-panel correction with 10 s undo                                     | Keeps context; never overwrites *\[Source: Track 14, page 13-14, Section Correction UX\]*                                                                                                                   | Modal form or approval for every edit                                                                                      | TC-COR-001 to TC-COR-009 |
| Bangla and English complete from day one                                 | Only 50.2% of children 7-14 meet the foundational reading benchmark *\[Source: Track 2, page 1, Section MICS 2025\]*; staff UI in both languages *\[Source: Track 14, page 30-31, Section Bangla/English\]* | English-only staff UI                                                                                                      | TC-LOC-001, TC-CHD-008   |
| Scan-to-sign-in is workable in a Kumon center                            | A third-party 'Kumon PC' app at one overseas center lets instructors scan student QR codes to sign in and out *\[Source: Track 25, page 3, Section G5\]*                                                    | \-                                                                                                                         | Pilot                    |

# 6. Child-centered design principles

| **\#** | **Principle**                  | **Meaning in this product**                                                                     |
|--------|--------------------------------|-------------------------------------------------------------------------------------------------|
| P1     | One action                     | Hold the code under the light; nothing else *\[Source: Track 3, page 5-6, Section Principles\]* |
| P2     | Redundant feedback             | Symbol + words + sound for every result                                                         |
| P3     | Arrival differs from departure | Different picture, accent, words and tone                                                       |
| P4     | Calm, not celebratory          | No confetti, mascots, points or streaks                                                         |
| P5     | Private by default             | Nothing on the station that identifies a child beyond the approved display                      |
| P6     | Errors point to a person       | 'Ask your teacher', never an error code                                                         |
| P7     | Nothing to undo for the child  | Repeats are absorbed; staff correct                                                             |
| P8     | Predictable rhythm             | Every result returns to Ready in a fixed time                                                   |
| P9     | Assisted is normal             | Staff-assisted check-in produces an identical record flagged 'assisted'                         |
| P10    | Works when things break        | Durable queue, UPS, honest status                                                               |

# 7. Staff UX principles

- Exceptions first: one Needs attention queue (missing check-outs, unknown codes, long stays) with a one-click fix each *\[Source: Track 14, page 1-2, Section Exec\]*.

- Never overwrite: corrections are new records with reason; the original stays visible; the audit log is read-only for everyone *\[Source: Track 14, page 22, Section Audit log\]*.

- Plain words: 'visit' not session, 'saved online' not sync, 'worksheet code' not identifier; one primary button per screen *\[Source: Track 14, page 30-31, Section Avoid jargon\]*.

- Honest status: show offline state and the queued count; never claim the scanner is connected when it cannot be known *\[Source: Track 14, page 1-2, Section Exec\]* *\[Source: Track 25, page 2-3, Section C6\]*.

- Data quality visible: every visit has a status and a source; percentages show numerator and denominator; months with unresolved visits are 'Provisional' *\[Source: Track 12, page 23-26, Section DQ rules\]*.

# 8. Experience architecture

Two surfaces share one service. The **station** is an output-only kiosk with states S0-S12 grouped into four child families; the **staff web app** has five sidebar areas (Today, Students, History, Reports, Settings) plus Centers for HQ when approved *\[Source: Track 13, page 12-13, Section States\]* *\[Source: Track 14, page 24-26, Section IA\]*. Navigation is specified in DOC-008.

<img src="media/image1.png" style="width:5.90551in;height:3.51293in" />

*Figure 1. Child station states grouped into four families.*

Technical states are on the left; what the child sees is one of four families. Staff always see the real reason (Track 13).

# 9. Visual communication principles

- Literal pictures (a child holding a sheet, a door with a tick) rather than abstract symbols; preschoolers fail informal symbols such as progress bars *\[Source: Track 2, page 1, Section Hiniker et al. 2016\]*.

- Large single message, two to four words per language, Bangla first with English below *\[Source: Track 13, page 1, Section Executive summary\]* *\[Source: Track 3, page 8, Section Localisation\]*.

- Colour families mark meaning (arrival, departure, neutral, attention) but are always paired with a shape and words *\[Source: Track 3, page 2, Section Finding 4\]*.

- No brand colours are invented: BKL has supplied no brand system, so DOC-010 proposes a provisional palette, clearly labelled.

# 10. Accessibility

Target WCAG 2.2 AA for both surfaces: 1.4.1 use of colour, 1.4.3 and 1.4.11 contrast, 2.3.1 three flashes, 2.5.8 target size, 3.3.8 accessible authentication, 4.1.3 status messages *\[Source: Track 13, page 48, Section Handoff\]* *\[Source: Track 14, page 29-30, Section Accessibility\]*. Physical: read zone 510-915 mm from the floor, reachable by the youngest and seated users; tactile placement guide; sound reinforces, never replaces, the visual *\[Source: Track 3, page 2, Section Finding 8\]* *\[Source: Track 2, page 49-52, Section Accessibility\]*. Test plan: DOC-042.

# 11. Error prevention

- Fixed scan target on the stand removes aiming errors *\[Source: Track 2, page 49-52, Section Physical\]*.

- Debounce (about 2 s) and guard windows absorb repeats; a repeat never becomes a departure *\[Source: Track 25, page 3, Section Not conflicts\]*.

- Staff: departure before arrival refused; confirmation for move-to-another-student, void or time shift over 60 min; 10 s undo for routine edits *\[Source: Track 14, page 13-14, Section Correction UX\]*.

- Import dry run before commit; damaged Bangla text rejected *\[Source: Track 14, page 35-37, Section UX-STU-04\]*.

# 12. Feedback

| **Situation**                               | **Child sees**                 | **Staff see**                                    | **Source**                                              |
|---------------------------------------------|--------------------------------|--------------------------------------------------|---------------------------------------------------------|
| Arrival saved                               | You're in family; rising chime | Activity feed row; present list                  | *\[Source: Track 3, page 7, Section Six states\]*       |
| Departure saved                             | Goodbye family; falling chime  | Row closed with duration                         | *\[Source: Track 3, page 7, Section Six states\]*       |
| Repeat                                      | Already done; soft tone        | Ignored repeat in activity                       | *\[Source: Track 13, page 12, Section Errors\]*         |
| Unknown / invalid / inactive / other center | Ask your teacher (amber)       | Attention item with masked value and real reason | *\[Source: Track 13, page 12-13, Section S6-S7\]*       |
| Not saved                                   | Not saved - ask your teacher   | Alert; manual entry                              | *\[Source: Track 13, page 12, Section Save fails\]*     |
| Station offline but queue healthy           | Normal success                 | Offline banner and queued count                  | *\[Source: Track 3, page 8-9, Section Feedback table\]* |

# 13. Privacy

The shared screen is a privacy surface: it never lists present students, surnames, IDs, durations or history; the present list lives only on the authenticated staff app placed out of children's view *\[Source: Track 3, page 18-19, Section Safeguarding\]*. Data minimisation: no photos, biometrics, dates of birth or guardian contacts in phase one *\[Source: Track 2, page 49-52, Section Privacy\]*. A departure record is not a safe handover *\[Source: Track 3, page 2, Section Finding 10\]*. Privacy assessment: DOC-050.

# 14. Interaction patterns

| **Pattern**               | **Where**                 | **Rule**                                                                                                                    |
|---------------------------|---------------------------|-----------------------------------------------------------------------------------------------------------------------------|
| Toggle by state           | Station                   | First valid scan opens a session; a later scan past the guard closes it                                                     |
| Auto-return               | Station                   | Success about 3 s; Ask-teacher 6-8 s; Not saved about 8 s                                                                   |
| Assistance escalation     | Station                   | Two Ask-teacher outcomes for one code within 60 s -\> Assistance required *\[Source: Track 13, page 36-38, Section AC-15\]* |
| Live list without pop-ups | Today                     | Rows animate in; no modal for live events *\[Source: Track 14, page 35-37, Section UX-NTF-02\]*                             |
| Side panel                | Corrections, student form | List stays visible                                                                                                          |
| Undo                      | Routine corrections       | 10 s                                                                                                                        |
| Stepper                   | Import                    | Template, upload, dry run, commit, reconcile                                                                                |
| Center switcher           | Multi-center users        | Explicit; every view scoped                                                                                                 |

# 15. Design constraints

- Keyboard-wedge scanners are invisible to the browser; readiness is 'last scan received' unless virtual-COM + Web Serial or an agent is used *\[Source: Track 25, page 2-3, Section C6\]*.

- Load shedding and internet cuts in 2026 require offline-tolerant capture and honest offline state *\[Source: Track 14, page 31-32, Section Risks\]*.

- Only 11.3% of people in Bangladesh use a computer; staff training of about 20 minutes plus a laminated quick guide must suffice (to validate) *\[Source: Track 14, page 4, Section Context\]* *\[Source: Track 14, page 30-31, Section Training\]*.

- Worksheet code format unknown; the scan target and parser stay configurable *\[Source: Track 25, page 4, Section B1\]*.

# 16. Design validation

Validation runs in three steps: (1) prototype test with children at one or two centers comparing three scanner placements and two language layouts, with guardian consent and child assent *\[Source: Track 13, page 2, Section Next steps\]*; (2) staff usability round 1 with tasks T1-T10 on a prototype, including at least two low-computer-use participants *\[Source: Track 14, page 33-34, Section Staff testing\]*; (3) in-situ pilot round beside the paper record book *\[Source: Track 2, page 41, Section Round 2\]*. Plans: DOC-041 (children), DOC-042 (accessibility), DOC-038 (UAT); findings recorded only in DOC-053.

# 17. UX success criteria

| **ID** | **Criterion**                                        | **Target**   | **Status**              |
|--------|------------------------------------------------------|--------------|-------------------------|
| UXS-01 | Children 6+ check in unaided after one demonstration | At least 90% | Provisional (T13 AC-23) |
| UXS-02 | Children tell arrival from departure                 | At least 95% | Provisional             |
| UXS-03 | No participant believes a failed scan succeeded      | 0            | Mandatory               |
| UXS-04 | Staff tasks T1-T9 succeed without help               | 90%          | Provisional (T14)       |
| UXS-05 | Fix missed check-out (T3) median                     | Under 45 s   | Provisional             |
| UXS-06 | WCAG 2.2 AA violations on staff screens              | 0            | Mandatory (NFR-080)     |
| UXS-07 | Unexplained differences vs paper book in pilot       | 0            | Target (T14 round 2)    |

*\[Source: Track 13, page 36-38, Section AC-23, AC-24\] \[Source: Track 14, page 33-34, Section Exit\]*

Metrics are broken down by age band, alone vs accompanied, and center; no invented benchmarks are used *\[Source: Track 3, page 36, Section Acceptance checks\]* *\[Source: Track 2, page 41-42, Section Metrics\]*.

| **ID** | **Title**                          | **Requirement**                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | **Phase** | **Basis**            | **Related**    | **Verification**                                 |
|--------|------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------|----------------------|----------------|--------------------------------------------------|
| UX-001 | Station state set                  | The station implements states S0-S12 (Starting, Ready, Processing, Arrival recorded, Departure recorded, Already done, Unknown code, Invalid identifier, Scanner unavailable, Temporary problem, Assistance required, Staff mode, Idle dimmed) collapsed into four child-facing families. Result timings: success about 3 s, Ask-teacher 6-8 s, Temporary problem 8 s, Assistance until dismissed or 30 s (all provisional). *\[Source: Track 13, page 12-13, Section States S0-S12\]* *\[Source: Track 13, page 36-38, Section AC-11\]* | P1        | Research-recommended | FR-031, FR-011 | State-transition tests; child usability round 1  |
| UX-002 | Arrival differs from departure     | Arrival and departure differ in icon (person entering / person leaving with wave), colour accent, words and sound (rising vs falling two-note chime under 0.6 s). *\[Source: Track 13, page 14, Section Presentation\]* *\[Source: Track 3, page 5-6, Section Principle P3\]*                                                                                                                                                                                                                                                            | P1        | Research-recommended | FR-031         | Design review; child test CH-11                  |
| UX-003 | Calm, blame-free attention state   | Ask-teacher states use an amber attention accent with a teacher figure and the words 'Ask your teacher'; never red, never error codes, never blame. *\[Source: Track 13, page 14, Section Presentation\]* *\[Source: Track 3, page 5-6, Section Principle P6\]*                                                                                                                                                                                                                                                                          | P1        | Research-recommended | FR-014, FR-031 | Design review; usability observation of distress |
| UX-004 | Processing indicator               | A processing indicator appears only if the result takes longer than 1 s; after 5 s without a durable save the station shows Temporary problem. *\[Source: Track 13, page 12-13, Section S2 Processing\]*                                                                                                                                                                                                                                                                                                                                 | P1        | Research-recommended | FR-005, FR-006 | Fault-injection timing test                      |
| UX-005 | No lists on the station            | No station screen lists students, counts, recent scans or any clock that reveals a child's time. *\[Source: Track 13, page 36-38, Section AC-19\]* *\[Source: Track 3, page 8, Section Only current state\]*                                                                                                                                                                                                                                                                                                                             | P1        | Research-recommended | FR-032         | Screenshot review                                |
| UX-006 | Sound rules                        | Each sound is under 1 s; volume adjustable to zero per center; station fully usable with sound off; no speech of names. *\[Source: Track 13, page 36-38, Section AC-21\]* *\[Source: Track 3, page 8-9, Section Sounds\]*                                                                                                                                                                                                                                                                                                                | P1        | Research-recommended | FR-034         | Station test with sound off and at zero volume   |
| UX-007 | Motion safety                      | No flashing more than 3 times per second; reduced-motion respected; calm, non-celebratory feedback (no confetti, mascots, points or streaks). *\[Source: Track 13, page 36-38, Section AC-20\]* *\[Source: Track 3, page 5-6, Section Principle P4\]*                                                                                                                                                                                                                                                                                    | P1        | Research-recommended | FR-031         | Accessibility review against WCAG 2.3.1          |
| UX-008 | Physical scan target               | A pictogram target at the scanner and a floor or desk marker; scan point within the 510-915 mm read zone unless testing selects otherwise. *\[Source: Track 13, page 36-38, Section AC-22\]* *\[Source: Track 3, page 36-38, Section Hardware\]*                                                                                                                                                                                                                                                                                         | P1        | Research-recommended | FR-001         | Placement test with ages 4-6 and 11+             |
| UX-009 | Bilingual wording                  | Station messages are 2-4 words, Bangla first with English, in the familiar 'tumi' register, reviewed by a native speaker; staff UI fully bilingual. *\[Source: Track 3, page 7, Section Six states wording\]* *\[Source: Track 13, page 48, Section Language\]*                                                                                                                                                                                                                                                                          | P1        | Research-recommended | FR-106, FR-107 | String catalogue review (DOC-052)                |
| UX-010 | Exceptions-first Today screen      | Staff home shows status strip, Needs attention, In the center now, recent activity, in that order; no charts in phase one. *\[Source: Track 14, page 1-2, Section Executive summary\]*                                                                                                                                                                                                                                                                                                                                                   | P1        | Research-recommended | FR-036, FR-040 | Staff usability task T1-T2                       |
| UX-011 | Readiness and connection visible   | Station disconnection (no heartbeat for 60 s) shows 'Not connected' with a short checklist; keyboard-mode readiness shown as last scan received. *\[Source: Track 14, page 35-37, Section UX-DSH-01\]* *\[Source: Track 25, page 2-3, Section C6\]*                                                                                                                                                                                                                                                                                      | P1        | Research-recommended | FR-079, FR-080 | Unplug test                                      |
| UX-012 | Live update latency                | A new scan appears on the staff screen within 5 s p95 when online. *\[Source: Track 14, page 35-37, Section UX-DSH-03\]* *\[Source: Track 20, page 11-12, Section Dashboard freshness\]*                                                                                                                                                                                                                                                                                                                                                 | P1        | Research-recommended | FR-038         | Synthetic scan timing                            |
| UX-013 | Fast search                        | Search returns results in under 1 s at 5,000 students, in either script. *\[Source: Track 14, page 35-37, Section UX-SRC-01\]*                                                                                                                                                                                                                                                                                                                                                                                                           | P1        | Research-recommended | FR-041         | Performance test                                 |
| UX-014 | Side-panel correction              | Corrections open in a side panel with the original value copied, the corrected value, a reason pick list (Missed scan, Forgot sheet, Scanner down, Wrong sheet used, Duplicate scan, Staff error, Other) and an optional note (required for Other). *\[Source: Track 14, page 13-14, Section Correction UX\]*                                                                                                                                                                                                                            | P1        | Research-recommended | FR-048         | Staff usability task T3                          |
| UX-015 | No modal pop-ups for live events   | Live events never open modal dialogs; they appear in the feed or attention queue. *\[Source: Track 14, page 35-37, Section UX-NTF-02\]*                                                                                                                                                                                                                                                                                                                                                                                                  | P1        | Research-recommended | FR-040         | UI review                                        |
| UX-016 | Plain words and one primary action | One primary button per screen; plain terms ('visit', 'worksheet code', 'saved online') instead of technical jargon. *\[Source: Track 14, page 30-31, Section Avoid jargon\]*                                                                                                                                                                                                                                                                                                                                                             | P1        | Research-recommended | \-             | Content review                                   |
| UX-017 | Unambiguous times                  | Times shown as '4:35 PM, 1 Dec 2026' (Bangladesh time); durations as '1 h 07 min'. *\[Source: Track 14, page 1-2, Section Executive summary\]* *\[Source: Track 9, page 19, Section Duration\]*                                                                                                                                                                                                                                                                                                                                          | P1        | Research-recommended | FR-108         | UI review                                        |
| UX-018 | Status not by colour alone         | Every status uses text and/or icon in addition to colour. *\[Source: Track 14, page 29-30, Section Accessibility\]* *\[Source: Track 3, page 2, Section Finding 4\]*                                                                                                                                                                                                                                                                                                                                                                     | P1        | Research-recommended | \-             | Accessibility audit                              |
| UX-019 | Target size                        | Staff targets at least 24x24 CSS px; 40 px recommended for row actions. *\[Source: Track 14, page 29-30, Section Accessibility\]*                                                                                                                                                                                                                                                                                                                                                                                                        | P1        | Research-recommended | \-             | Automated check                                  |
| UX-020 | Screen sizes and phone use         | Staff UI usable on 1366x768 PCs, 10-inch tablets and instructors' phones for monitoring. *\[Source: Track 20, page 35-45, Section USE-013\]* *\[Source: Track 2, page 21-23, Section Persona Farhana\]*                                                                                                                                                                                                                                                                                                                                  | P1        | Research-recommended | \-             | Responsive tests                                 |
| UX-021 | Honest offline state               | When offline, staff see 'Saved on station, waiting to send (n)' and the last saved scan time. *\[Source: Track 14, page 31-32, Section Risks\]* *\[Source: Track 20, page 15-17, Section Labels\]*                                                                                                                                                                                                                                                                                                                                       | P1        | Research-recommended | FR-100         | Offline test                                     |
| UX-022 | Undo                               | Routine corrections offer a 10-second undo. *\[Source: Track 14, page 13-14, Section Correction UX\]*                                                                                                                                                                                                                                                                                                                                                                                                                                    | P1        | Research-recommended | FR-052         | UI test                                          |
| UX-023 | Task step targets                  | Find present student 2 steps; review history 3; correct missing check-out 3 + reason; add student \< 2 min; replace code 4; investigate unknown code 3; check readiness 0-2; export month 3. *\[Source: Track 14, page 28-29, Section Flows F1-F8\]*                                                                                                                                                                                                                                                                                     | P1        | Research-recommended | \-             | Staff usability round 1                          |
| UX-024 | Assisted path equal to self-scan   | A staff-assisted check-in produces the same record as a self-scan, flagged 'assisted', never treated as a failure. *\[Source: Track 3, page 36-38, Section Staff-assisted\]* *\[Source: Track 23, page 14-17, Section Onboarding\]*                                                                                                                                                                                                                                                                                                      | P1        | Research-recommended | FR-045         | UAT script                                       |
| UX-025 | Accessible authentication          | Sign-in allows paste and password managers; no cognitive puzzles. *\[Source: Track 14, page 29-30, Section WCAG 3.3.8\]*                                                                                                                                                                                                                                                                                                                                                                                                                 | P1        | Research-recommended | FR-076         | Accessibility test                               |
| UX-026 | Keyboard operation                 | All staff functions operable by keyboard with visible, unobscured focus. *\[Source: Track 14, page 29-30, Section WCAG 2.4.11\]* *\[Source: Track 21, page 30-31, Section Accessibility\]*                                                                                                                                                                                                                                                                                                                                               | P1        | Research-recommended | \-             | Manual keyboard test                             |
| UX-027 | Bangla rendering                   | Unicode Bangla font with correct conjunct shaping in tables, buttons and PDFs; correct at 200% zoom; lang attributes set. *\[Source: Track 14, page 30-31, Section Bangla\]* *\[Source: Track 3, page 7, Section Bangla font\]*                                                                                                                                                                                                                                                                                                          | P1        | Research-recommended | FR-106         | Rendering test set (DOC-052)                     |
| UX-028 | Staff error messages               | Plain-language Bangla/English messages state what happened and the recommended action. *\[Source: Track 15, page 16-18, Section Health model\]* *\[Source: Track 8, page 14-15, Section Plain-language errors\]*                                                                                                                                                                                                                                                                                                                         | P1        | Research-recommended | \-             | Content review                                   |
| UX-029 | Quick guide                        | A one-page laminated quick guide per center covering five daily tasks and the fallback. *\[Source: Track 14, page 30-31, Section Training\]* *\[Source: Track 23, page 17-19, Section Training\]*                                                                                                                                                                                                                                                                                                                                        | P1        | Research-recommended | \-             | Training review                                  |
| UX-030 | Reading-free child journey         | Children can complete the journey without reading: literal pictures, consistent positions and redundant cues. *\[Source: Track 2, page 49-52, Section Student interaction\]* *\[Source: Track 3, page 2, Section Finding 3\]*                                                                                                                                                                                                                                                                                                            | P1        | Research-recommended | FR-031         | Child usability round 1                          |

# 18. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                                                                  | **Priority** | **Owner** | **Due**                    |
|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|----------------------------|
| OQ-001 | What machine-readable code, if any, is printed on BKL Math and English worksheets: symbology, content, who prints it, and does it identify the student or only the worksheet? | Critical     | BKL       | Phase 0 (discovery week 1) |
| OQ-021 | What may the station show on success: generic confirmation, a personal symbol, or the short display name?                                                                     | High         | BKL       | After usability round 1    |
| OQ-022 | Which interface languages and default per center; Bangla digits on screen; Latin digits in exports?                                                                           | Medium       | BKL       | Before design sign-off     |
| OQ-040 | Does BKL accept that a departure record is not a safe-handover or pickup confirmation?                                                                                        | Medium       | BKL       | Phase 0                    |
| OQ-042 | What is the age range of students and which children need accommodations?                                                                                                     | Medium       | BKL       | Phase 0                    |
| OQ-047 | What is the digital literacy and language preference of center staff?                                                                                                         | Medium       | BKL       | Before training            |

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                                         | **Sections cited**                                                                                                                                                                                       |
|------------|----------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                                      | 2 Phase one scope                                                                                                                                                                                        |
| Track 2    | Stakeholder, User and Child Behaviour Research (Claude, 1 Dec 2026, 52 pp)                         | 1, 41, 21-23, 41-42, 49-52                                              | Design target; Fine motor; feedback; Personas; Desk research only; Hiniker et al.; Engelmann et al.; MICS 2025; Hiniker et al. 2016; Accessibility; Physical; Privacy; Round 2; Metrics; Persona Farhana |
| Track 3    | Child-Centric UX, Accessibility and Safeguarding Research (Claude, 1 Dec 2026, 43 pp)              | 2, 7, 8, 36, 5-6, 8-9, 18-19, 36-38                                     | Executive summary; P9; P2-P3; P4; Safeguarding; P6; Principles; Localisation; Finding 4; Finding 8; Six states; Feedback table; Finding 10; Acceptance checks                                            |
| Track 8    | Student Information and Enrollment Lifecycle Research (Claude, 1 Dec 2026, 51 pp)                  | 14-15                                                                   | Plain-language errors                                                                                                                                                                                    |
| Track 9    | Attendance Workflow and Business Rules Research (Claude, 1 Dec 2026, 81 pp)                        | 19                                                                      | Duration                                                                                                                                                                                                 |
| Track 11   | Product Scope, Feature Discovery and Prioritization (Claude, 1 Dec 2026, 59 pp)                    | 1-2                                                                     | Six parts                                                                                                                                                                                                |
| Track 12   | Reporting, Dashboard and Operational Analytics Research (Claude, 1 Dec 2026, 46 pp)                | 2, 33, 1-2, 23-26                                                       | Objectives O1-O2; View architecture; Exec; DQ rules                                                                                                                                                      |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 1, 2, 12, 14, 48, 12-13, 36-38, 38-39                                   | Executive summary; AC-23; AC-24; Handoff; NN/g; Rejected; Four families; Risks; States; Errors; S6-S7; Save fails; AC-15; Next steps                                                                     |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 4, 22, 1-2, 4-5, 13-14, 24-26, 28-29, 29-30, 30-31, 31-32, 33-34, 35-37 | Exec; Round 1 tasks; Exit criteria; Personas; Correction UX; Bangla/English; Audit log; Avoid jargon; IA; Accessibility; UX-STU-04; UX-NTF-02; Risks; Context                                            |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 16-18                                                                   | Health model                                                                                                                                                                                             |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 11-12, 15-17, 35-45                                                | Executive summary; Dashboard freshness; USE-013; Labels                                                                                                                                                  |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 30-31                                                                   | Accessibility                                                                                                                                                                                            |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 14-17, 17-19                                                            | Onboarding; Training                                                                                                                                                                                     |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 3, 4, 2-3                                                               | 6 Rules for the documents; Open items; G5; C6; Not conflicts; B1; 5 Open items                                                                                                                           |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                                       | **Source**                         |
|-------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                                  | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                                   | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                               | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                                | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                                    | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                            | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                                   | Brief Part 7                       |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                             | Brief Part 7                       |
| Unknown Code                        | Identifier that cannot be matched to an eligible student record.                                                                     | Brief Part 7                       |
| Duplicate Scan                      | Repeated scan or event that must not create an incorrect additional attendance event.                                                | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                                | Brief Part 7; Track 7 CF-01        |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001).            | Track 25 B1; Track 15 p.3-4        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                                   | Track 9 p.24-26                    |
| Corrected / Needs review            | Session flags. Corrected = changed by a correction record; Needs review = requires staff attention.                                  | Track 9 p.24-26                    |
| Ignored repeat                      | Scan within a guard window that creates no attendance event but is logged and visible to staff.                                      | Track 9 p.3-6                      |
| Debounce                            | Capture-side suppression of the same code at the same station within about 2 seconds (provisional).                                  | Track 9 BR-ATT-016; Track 25 s.3   |
| Scanning station                    | Child-facing kiosk: a Chromium browser app in full-screen kiosk mode on a center PC with a USB scanner.                              | Track 16 p.14; Track 13 p.1        |
| Keyboard-wedge (HID keyboard) mode  | Scanner mode in which a scan arrives as typed characters followed by Enter; a web page cannot see whether the scanner is plugged in. | Track 15 p.1-2; Track 22 p.12      |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                          | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).                   | Track 22 p.34 (NIST)               |
| HQ                                  | BKL head office.                                                                                                                     | Track 19 p.19                      |
| Franchisee / owner-instructor       | Owner who runs a franchised center day to day and usually acts as instructor.                                                        | Track 23 p.3; Track 8 p.2          |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                        | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                     | Track 16 p.17                      |
| WCAG 2.2 AA                         | Web Content Accessibility Guidelines 2.2, conformance level AA.                                                                      | Track 20 p.35-45; Track 3 p.8      |
