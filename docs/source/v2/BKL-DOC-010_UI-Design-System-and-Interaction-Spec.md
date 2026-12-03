<!-- SOURCE: BKL-DOC-010_UI-Design-System-and-Interaction-Spec.docx | Drive ID: 1Yqvy-e3ItwqcMUoX92LJE39nXpisGUKN | Link: https://drive.google.com/file/d/1Yqvy-e3ItwqcMUoX92LJE39nXpisGUKN/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**UI Design System and Interaction Specification**

BKL-DOC-010

*Defines the provisional visual system, components, states and interaction patterns.*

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

| Document ID                        | BKL-DOC-010                                                                                                      |
|------------------------------------|------------------------------------------------------------------------------------------------------------------|
| Title                              | UI Design System and Interaction Specification                                                                   |
| Version                            | 1.0                                                                                                              |
| Status                             | Issued for BKL review                                                                                            |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                      |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                         |
| Project                            | BKL Student Attendance System                                                                                    |
| Date                               | 1 December 2026                                                                                                  |
| Document owner (role)              | Nimikh UI Designer                                                                                               |
| Intended audience                  | Nimikh design and frontend engineering                                                                           |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                    |
| Approval status                    | Not yet approved by BKL                                                                                          |
| Research tracks (required mapping) | Track 2, Track 3, Track 13, Track 14, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict.      |
| Related documents                  | BKL-DOC-007, BKL-DOC-008, BKL-DOC-009, BKL-DOC-042, BKL-DOC-052                                                  |
| File names                         | BKL-DOC-010_UI-Design-System-and-Interaction-Spec.docx and BKL-DOC-010_UI-Design-System-and-Interaction-Spec.pdf |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role** | **Status**                          |
|-----------------------|--------------------|-------------------------------------|
| Nimikh document owner | Nimikh UI Designer | Prepared - internal review complete |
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

**2. Visual design principles**

**3. Typography**

**4. Colour roles**

**5. Status semantics**

**6. Spacing system**

**7. Layout rules**

**8. Component inventory**

**9. Buttons**

**10. Inputs**

**11. Tables**

**12. Cards**

**13. Modals**

**14. Notifications**

**15. Icons**

**16. Accessibility**

**17. Responsive behaviour**

**18. Student feedback patterns**

**19. Staff interaction patterns**

**20. Component states**

**21. Error patterns**

**22. Design consistency rules**

**23. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Defines the provisional visual system, components, states and interaction patterns. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** Visual principles, typography, colour roles, status semantics, spacing, layout, components, states, notifications, icons, accessibility, responsive rules and the student and staff interaction patterns. BKL has supplied no brand system; every visual value in this document is a **provisional visual direction proposed by Nimikh**, labelled as such, to be replaced or confirmed by BKL.

**Audience.** Nimikh design and frontend engineering. **Owner role.** Nimikh UI Designer.

| **Category**                 | **How it is used in this document**                                                                                                                                              |
|------------------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed                | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended         | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption                   | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional                  | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |
| Provisional visual direction | Colour values, type sizes and spacing proposed by Nimikh where the research gives roles but not values; contrast figures are computed from the values shown.                     |

# 2. Visual design principles

- Calm, plain and literal: no decorative colour, mascots or praise animations on the station *\[Source: Track 3, page 5-6, Section P4\]*.

- Meaning by shape and words first, colour second *\[Source: Track 3, page 2, Section Finding 4\]*.

- One message per child screen; one primary action per staff screen *\[Source: Track 14, page 30-31, Section Avoid jargon\]*.

- Literal pictures, not informal symbols such as progress bars, which preschoolers fail to read; large targets because fine motor control is very limited at ages 3-5 *\[Source: Track 2, page 1, Section Hiniker et al.; NN/g\]*.

- Arrival and departure are visibly and audibly different *\[Source: Track 13, page 1, Section Executive summary\]*.

- Child station follows the state presentation table of Track 13 (Ready calm neutral; arrival accent; departure accent; Already done neutral; Ask-teacher amber, never red) *\[Source: Track 13, page 14, Section Presentation\]*.

# 3. Typography

| **Use**              | **Proposal (provisional)**                                                                                                                                                                                       | **Evidence**                                                                                               |
|----------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------------------------------------------------------------------------------|
| Font family          | One well-hinted Unicode Bangla family with a matching Latin face (candidate: an open-licence family such as Noto Sans Bengali with Noto Sans), chosen after a conjunct-rendering test in tables, buttons and PDF | *\[Source: Track 3, page 7, Section Bangla font\]* *\[Source: Track 14, page 30-31, Section Bangla font\]* |
| Weights              | Regular and Bold; avoid thin weights                                                                                                                                                                             | *\[Source: Track 3, page 7, Section Avoid thin weights\]*                                                  |
| Case                 | Sentence case; no all-caps English                                                                                                                                                                               | *\[Source: Track 3, page 7, Section No all-caps\]*                                                         |
| Station message line | About 48 px Bangla line, about 40 px English line on a 1024x768 screen (provisional; set in child testing)                                                                                                       | *\[Source: Track 3, page 7, Section Point sizes not found\]*                                               |
| Station display name | About 40 px                                                                                                                                                                                                      | Provisional                                                                                                |
| Staff body           | 16 px base; table text 14 px minimum                                                                                                                                                                             | Provisional                                                                                                |
| Staff headings       | 20 / 24 px                                                                                                                                                                                                       | Provisional                                                                                                |
| Resize               | Staff UI usable at 200% text resize (WCAG 1.4.4)                                                                                                                                                                 | *\[Source: Track 3, page 7, Section Resize\]*                                                              |
| Digits               | Bangla digits in Bangla UI on screen; Latin digits in exports (BKL to confirm)                                                                                                                                   | *\[Source: Track 14, page 30-31, Section Digits\]*                                                         |

| **Provisional:** Track 3 found no evidence-based point sizes for Bangla on child kiosks; the sizes above are starting values for testing, not requirements. |
|-------------------------------------------------------------------------------------------------------------------------------------------------------------|

# 4. Colour roles

<img src="media/image1.png" style="width:6.29921in;height:2.71831in" />

*Figure 1. Provisional colour tokens with computed contrast.*

Values are proposals, not BKL brand colours. Each contrast figure is calculated with the WCAG relative-luminance formula against the text colour placed on that swatch.

| **Token**          | **Role**                 | **Value (provisional)** | **Text on it** | **Contrast** | **Usage**                                                       |
|--------------------|--------------------------|-------------------------|----------------|--------------|-----------------------------------------------------------------|
| color.ink          | Primary text             | \#1F2933                | \#FFFFFF       | 14.8:1       | Body text on white                                              |
| color.surface      | Page background          | \#FFFFFF                | \#1F2933       | 14.8:1       | Staff app and station background                                |
| color.neutral.bg   | Neutral tint             | \#EEF2F6                | \#1F2933       | 13.1:1       | Station Ready and Already-done background                       |
| color.neutral.icon | Neutral accent           | \#52606D                | \#FFFFFF       | 6.5:1        | Already-done icon, secondary text                               |
| color.arrival      | Arrival accent           | \#2E7D32                | \#FFFFFF       | 5.1:1        | You're-in family icon and band                                  |
| color.arrival.bg   | Arrival tint             | \#E8F5E9                | \#1F2933       | 13.1:1       | You're-in background                                            |
| color.departure    | Departure accent         | \#1565C0                | \#FFFFFF       | 5.7:1        | Goodbye family icon and band                                    |
| color.departure.bg | Departure tint           | \#E3F2FD                | \#1F2933       | 12.9:1       | Goodbye background                                              |
| color.attention    | Attention accent (amber) | \#B45309                | \#FFFFFF       | 5.0:1        | Ask-teacher icon; staff attention items                         |
| color.attention.bg | Attention tint           | \#FFF4E5                | \#1F2933       | 13.6:1       | Ask-teacher background; Needs-attention zone                    |
| color.danger       | Staff-only critical      | \#B91C1C                | \#FFFFFF       | 6.5:1        | Staff offline banner, destructive confirm; never on the station |
| color.focus        | Focus ring               | \#1565C0                | \#FFFFFF       | 5.7:1        | Keyboard focus outline, 2 px                                    |

*Targets: 4.5:1 for text and 3:1 for icons and state indicators \[Source: Track 3, page 8, Section Contrast\].*

Contrast of accents against the white page (icons and bands): color.neutral.icon 6.5:1; color.arrival 5.1:1; color.departure 5.7:1; color.attention 5.0:1. All exceed the 3:1 icon target. Colour vision deficiency is present in the Bangladeshi population, so colour never carries meaning alone *\[Source: Track 13, page 48, Section Sources\]*.

# 5. Status semantics

| **Status**                                              | **Where**          | **Colour family**                                 | **Shape / icon**                | **Words**                                               |
|---------------------------------------------------------|--------------------|---------------------------------------------------|---------------------------------|---------------------------------------------------------|
| Arrival recorded                                        | Station            | Arrival                                           | Door with tick                  | Welcome! You're checked in                              |
| Departure recorded                                      | Station            | Departure                                         | Door with waving hand           | See you next time!                                      |
| Already done                                            | Station            | Neutral                                           | Tick in circle with clock badge | You already scanned                                     |
| Ask your teacher                                        | Station            | Attention (amber)                                 | Teacher figure                  | Please ask your teacher                                 |
| Resting / not ready                                     | Station            | Neutral grey                                      | Hourglass or scanner with pause | Please wait                                             |
| Live                                                    | Staff status strip | Neutral                                           | Dot + text                      | Live (updated hh:mm:ss)                                 |
| Delayed                                                 | Staff              | Attention                                         | Clock                           | Updating...                                             |
| Stale                                                   | Staff              | Attention                                         | Warning triangle                | Not updated since hh:mm. The present list may be wrong. |
| Offline                                                 | Staff              | Danger (staff only)                               | Cloud with slash                | Offline - scans are being saved on the station          |
| Session Open / Closed / Incomplete / Voided / Corrected | Staff tables       | Neutral / neutral / attention / neutral / neutral | Text badges                     | In center / Complete / Needs review / Voided / Edited   |

*\[Source: Track 3, page 7, Section Six states\] \[Source: Track 13, page 14, Section Presentation\]*

# 6. Spacing system

Provisional: an 8 px base grid (4 px half-step) for the staff app; station screens use large fixed margins so the single message sits centered above the scan target. Row action targets 40 px high; minimum target 24 x 24 CSS px *\[Source: Track 14, page 29-30, Section 2.5.8 target size\]*.

# 7. Layout rules

- Station: full-screen, no cursor, no controls; screen directly above or beside the scan point; physical pictogram label at the scanner *\[Source: Track 3, page 8, Section Screen placement\]*.

- Staff: sidebar + header with status strip; Today zones in fixed order; side panels for edits so the list stays visible *\[Source: Track 14, page 1-2, Section Exec\]*.

- Tables: name first, actions last; status as text badge plus icon.

# 8. Component inventory

| **Component**        | **Variants**                                                              | **Used in**       |
|----------------------|---------------------------------------------------------------------------|-------------------|
| Station result panel | Ready, Processing, You're in, Goodbye, Already done, Ask teacher, Resting | W01-W08           |
| Status strip         | Scanner, system freshness, unsent count                                   | All staff screens |
| Attention item       | Missing check-out, unknown code, long stay, silence prompt                | W10, W23          |
| Data table           | Present, students, history, reports, users                                | W11-W20           |
| Side panel           | Correction, student form                                                  | W15, W17          |
| Stepper              | Import                                                                    | W18               |
| Card                 | Profile identity, codes, station                                          | W13, W21          |
| Banner               | Stale, offline, provisional report                                        | W10, W19          |
| Toast with undo      | Saved corrections                                                         | W15               |
| Confirm dialog       | Void, move, deactivate, time shift \> 60 min                              | W15, W20          |

# 9. Buttons

| **Type**    | **Rule**                                               |
|-------------|--------------------------------------------------------|
| Primary     | One per screen; filled; verb label ('Save correction') |
| Secondary   | Outline; 'Cancel', 'Download error report'             |
| Row action  | Text button, 40 px high                                |
| Destructive | Danger colour, always confirmed; never on the station  |

# 10. Inputs

- Labels above fields; required marker uses text '(required)' not colour alone; Bangla input without forced transliteration *\[Source: Track 14, page 30-31, Section Names either script\]*.

- Time inputs default to the session's time and accept 12-hour entry with AM/PM.

- Password fields allow paste and password managers *\[Source: Track 14, page 29-30, Section 3.3.8\]*.

- Reason pick list for corrections: Missed scan, Forgot sheet, Scanner down, Wrong sheet used, Duplicate scan, Staff error, Other (note required) *\[Source: Track 14, page 13-14, Section Reasons\]*.

# 11. Tables

- Header row sticky; sortable columns announced to screen readers.

- Durations as whole minutes rounded down; '- no data' distinct from zero *\[Source: Track 12, page 23-26, Section DQ rules\]*.

- Phone: rows become cards with name, state badge and primary action.

# 12. Cards

Cards group one entity's facts (identity, codes, a station). They carry a heading and at most one primary action.

# 13. Modals

Modals are reserved for confirmations of risky actions (void, move to another student, deactivate a user, time shift over 60 minutes). No modal ever announces a live event *\[Source: Track 14, page 35-37, Section UX-NTF-02\]*.

# 14. Notifications

| **Kind**    | **Behaviour**                                                                |
|-------------|------------------------------------------------------------------------------|
| Live events | Rows appear in the activity feed; polite live-region announcement; no pop-up |
| Attention   | Item in Needs attention queue until resolved                                 |
| Banner      | Stale/offline/provisional states; persists while the condition lasts         |
| Toast       | Confirmation of saves with 10 s Undo                                         |

# 15. Icons

Station icons are literal pictures (child with sheet, door with tick, waving hand, teacher figure, scanner with pause). Symbols must be culturally neutral and reviewed by Bangladeshi educators *\[Source: Track 3, page 18-19, Section Symbols\]*. Personal symbols (for example a mango or a boat) are a per-center confirmation option to test first *\[Source: Track 3, page 18-19, Section Confirmation methods\]*.

# 16. Accessibility

- Contrast 4.5:1 text, 3:1 icons; no flashing above 3 per second; volume adjustable to zero; no sound longer than 1 s *\[Source: Track 13, page 36-38, Section AC-20, AC-21\]*.

- WCAG 2.2 AA on staff screens; keyboard paths; focus visible and not obscured (2.4.11) *\[Source: Track 14, page 29-30, Section Accessibility\]*.

- Reduced-motion setting stops glow and rotating dots.

- Station also offers a visual-only mode and optional recorded voice for the result family (no names spoken) *\[Source: Track 13, page 48, Section Handoff\]*.

# 17. Responsive behaviour

| **Width**            | **Layout**                                                           |
|----------------------|----------------------------------------------------------------------|
| 1366 px and above    | Sidebar + four Today zones (two columns lower half)                  |
| 768-1365 px (tablet) | Collapsible sidebar; zones stacked                                   |
| Below 768 px (phone) | Bottom bar with five items; tables as cards; side panels full screen |
| Station              | Fixed 1024x768 or larger, landscape                                  |

# 18. Student feedback patterns

| **Family**       | **Sound (provisional)**            | **Duration on screen** | **Source**                                            |
|------------------|------------------------------------|------------------------|-------------------------------------------------------|
| You're in        | Rising two-note chime under 0.6 s  | About 3 s              | *\[Source: Track 13, page 14, Section Presentation\]* |
| Goodbye          | Falling two-note chime under 0.6 s | About 3 s              |                                                       |
| Already done     | Single soft tone                   | About 3 s              |                                                       |
| Ask your teacher | Low two-tone attention sound       | 6-8 s                  |                                                       |
| Resting          | None                               | Until healthy          | *\[Source: Track 3, page 7, Section Six states\]*     |

The scanner's own good-read beep and light must be disabled or neutralised so they are never mistaken for success *\[Source: Track 13, page 36-38, Section AC-10\]*.

# 19. Staff interaction patterns

- Exceptions first; one-click fix from the attention item.

- Side-panel correction with original value shown; 10 s undo; confirmations only for risky changes *\[Source: Track 14, page 13-14, Section Correction UX\]*.

- Optimistic-locking conflict notice when two people edit the same visit *\[Source: Track 14, page 35-37, Section UX-COR-07\]*.

- Center switcher for multi-center users; scope always visible in the header.

# 20. Component states

| **Component** | **States**                                                          |
|---------------|---------------------------------------------------------------------|
| Button        | Default, hover, focus, pressed, disabled, busy                      |
| Input         | Empty, filled, focus, invalid (icon + text), read-only              |
| Row           | Default, hover, selected, updated (brief highlight), stale (greyed) |
| Station panel | S0-S12 mapped to families                                           |
| Status strip  | Live, Delayed, Stale, Offline                                       |

# 21. Error patterns

| **Surface**  | **Pattern**                                                                                                                          |
|--------------|--------------------------------------------------------------------------------------------------------------------------------------|
| Station      | Never an error code; Ask-your-teacher family; same look for every rejection reason *\[Source: Track 13, page 12-13, Section S6-S7\]* |
| Staff form   | Inline message next to the field, in plain words, saying how to fix it                                                               |
| Staff system | Banner with what still works ('Scans are being saved on the station')                                                                |
| Import       | Row-level error list and downloadable report                                                                                         |

# 22. Design consistency rules

1.  Use the four child families everywhere; never add a fifth without a design review.

2.  Use the plain-word glossary in DOC-052 for every label.

3.  Do not introduce red on the station.

4.  Every status has text and an icon.

5.  New colours are added as tokens in this document first.

6.  Replace this provisional direction with BKL brand guidance if BKL provides it (OQ-022 for languages).

# 23. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                              | **Priority** | **Owner** | **Due**                 |
|--------|-----------------------------------------------------------------------------------------------------------|--------------|-----------|-------------------------|
| OQ-021 | What may the station show on success: generic confirmation, a personal symbol, or the short display name? | High         | BKL       | After usability round 1 |
| OQ-022 | Which interface languages and default per center; Bangla digits on screen; Latin digits in exports?       | Medium       | BKL       | Before design sign-off  |
| OQ-042 | What is the age range of students and which children need accommodations?                                 | Medium       | BKL       | Phase 0                 |

# References

| **Source** | **Title**                                                                                          | **Pages cited**                 | **Sections cited**                                                                                                                                                |
|------------|----------------------------------------------------------------------------------------------------|---------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                              | 2 Phase one scope                                                                                                                                                 |
| Track 2    | Stakeholder, User and Child Behaviour Research (Claude, 1 Dec 2026, 52 pp)                         | 1                               | Hiniker et al.; NN/g                                                                                                                                              |
| Track 3    | Child-Centric UX, Accessibility and Safeguarding Research (Claude, 1 Dec 2026, 43 pp)              | 2, 7, 8, 5-6, 18-19             | P4; Finding 4; Bangla font; Avoid thin weights; No all-caps; Point sizes not found; Resize; Contrast; Six states; Screen placement; Symbols; Confirmation methods |
| Track 12   | Reporting, Dashboard and Operational Analytics Research (Claude, 1 Dec 2026, 46 pp)                | 23-26                           | DQ rules                                                                                                                                                          |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 1, 14, 48, 12-13, 36-38         | Executive summary; Presentation; Sources; AC-20, AC-21; Handoff; AC-10; S6-S7                                                                                     |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 1-2, 13-14, 29-30, 30-31, 35-37 | Avoid jargon; Bangla font; Digits; 2.5.8 target size; Exec; Names either script; 3.3.8; Reasons; UX-NTF-02; Accessibility; Correction UX; UX-COR-07               |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2                             | Executive summary                                                                                                                                                 |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4                               | 6 Rules for the documents; 5 Open items                                                                                                                           |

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
| Duplicate Scan                      | Repeated scan or event that must not create an incorrect additional attendance event.                              | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.              | Brief Part 7; Track 7 CF-01        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                 | Track 9 p.24-26                    |
| Corrected / Needs review            | Session flags. Corrected = changed by a correction record; Needs review = requires staff attention.                | Track 9 p.24-26                    |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                        | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns). | Track 22 p.34 (NIST)               |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.      | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                   | Track 16 p.17                      |
| WCAG 2.2 AA                         | Web Content Accessibility Guidelines 2.2, conformance level AA.                                                    | Track 20 p.35-45; Track 3 p.8      |
