<!-- SOURCE: BKL-DOC-009_Wireframes.docx | Drive ID: 1RavL2TaywHi6KHsbnIMZ0geXm0bbb1Rn | Link: https://drive.google.com/file/d/1RavL2TaywHi6KHsbnIMZ0geXm0bbb1Rn/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Wireframing Document (Wireframes)**

BKL-DOC-009

*Provides annotated low-fidelity wireframes for every student-facing and staff-facing screen.*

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

| Document ID                        | BKL-DOC-009                                                                                                           |
|------------------------------------|-----------------------------------------------------------------------------------------------------------------------|
| Title                              | Wireframing Document (Wireframes)                                                                                     |
| Version                            | 1.0                                                                                                                   |
| Status                             | Issued for BKL review                                                                                                 |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                           |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                              |
| Project                            | BKL Student Attendance System                                                                                         |
| Date                               | 1 December 2026                                                                                                       |
| Document owner (role)              | Nimikh UX/UI Designer                                                                                                 |
| Intended audience                  | Nimikh design, engineering and QA; BKL reviewers                                                                      |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                         |
| Approval status                    | Not yet approved by BKL                                                                                               |
| Research tracks (required mapping) | Track 2, Track 3, Track 12, Track 13, Track 14, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-006, BKL-DOC-007, BKL-DOC-008, BKL-DOC-010, BKL-DOC-041, BKL-DOC-042, BKL-DOC-052                             |
| File names                         | BKL-DOC-009_Wireframes.docx and BKL-DOC-009_Wireframes.pdf                                                            |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**    | **Status**                          |
|-----------------------|-----------------------|-------------------------------------|
| Nimikh document owner | Nimikh UX/UI Designer | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin             | Pending sign-off                    |
| BKL approver          | Named by BKL          | Not yet approved by BKL             |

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

**2. How to read the wireframes**

**3. Student station screens**

> 3.1 W01 Student-ready scanning screen
>
> 3.2 W02 Processing state
>
> 3.3 W03 Successful check-in
>
> 3.4 W04 Successful check-out
>
> 3.5 W05 Duplicate scan message
>
> 3.6 W06 Unknown-code message
>
> 3.7 W07 Scanner unavailable / station resting
>
> 3.8 W08 Not saved (temporary problem)

**4. Staff web app screens**

> 4.1 W09 Staff login
>
> 4.2 W10 Live attendance dashboard (Today)
>
> 4.3 W11 Present-student list
>
> 4.4 W12 Student search
>
> 4.5 W13 Student profile
>
> 4.6 W14 Attendance history
>
> 4.7 W15 Correction form (side panel)
>
> 4.8 W16 Correction history
>
> 4.9 W17 Student enrollment
>
> 4.10 W18 Student import
>
> 4.11 W19 Reports
>
> 4.12 W20 User administration
>
> 4.13 W21 Device status
>
> 4.14 W22 Settings: center
>
> 4.15 W23 Close the day

**5. Coverage of UX states and screens**

**6. Cross-screen rules**

**7. Wireframe validation**

**8. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Provides annotated low-fidelity wireframes for every student-facing and staff-facing screen. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** Low-fidelity wireframes with annotations for 8 station screens (W01-W08) and 15 staff screens (W09-W23). Wireframes show structure and content, not visual style; no brand colours or logos are invented. Bangla text is shown as a placeholder line because the final wording needs native review (DOC-052).

**Audience.** Nimikh design, engineering and QA; BKL reviewers. **Owner role.** Nimikh UX/UI Designer.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. How to read the wireframes

- Station wireframes show the full kiosk screen at 1024x768 or larger; shading only indicates the colour family named in DOC-010 (provisional) *\[Source: Track 13, page 14, Section Presentation\]*.

- Staff wireframes use a 1366x768 reference layout with a sidebar and a header containing the status strip and language switch; they reflow to tablet and phone *\[Source: Track 14, page 24-26, Section IA\]*.

- Example names (such as 'Rina') and counts are illustrative only; they are not BKL data.

- Each annotation table lists purpose, user role, layout, components, information, actions, navigation, validation, error states, accessibility, privacy and related requirements, as the brief requires.

| **Wireframe** | **Screen**                    | **Brief item**                |
|---------------|-------------------------------|-------------------------------|
| W01           | Student-ready scanning screen | Student-ready scanning screen |
| W02           | Processing state              | Processing state              |
| W03           | Successful check-in           | Successful check-in           |
| W04           | Successful check-out          | Successful check-out          |
| W05           | Duplicate scan                | Duplicate scan message        |
| W06           | Unknown code                  | Unknown-code message          |
| W07           | Scanner unavailable           | Scanner unavailable           |
| W08           | Not saved                     | (added: no false success)     |
| W09           | Staff login                   | Staff login                   |
| W10           | Today                         | Live attendance dashboard     |
| W11           | Present list                  | Present-student list          |
| W12           | Student search                | Student search                |
| W13           | Student profile               | Student profile               |
| W14           | History                       | Attendance history            |
| W15           | Correction panel              | Correction form               |
| W16           | Correction history            | Correction history            |
| W17           | Enrollment                    | Student enrollment            |
| W18           | Import                        | Student import                |
| W19           | Reports                       | Reports                       |
| W20           | Users                         | User administration           |
| W21           | Devices                       | Device status                 |
| W22           | Settings                      | Settings                      |
| W23           | Close the day                 | (added: closing routine)      |

# 3. Student station screens

## 3.1 W01 Student-ready scanning screen

<img src="media/image1.png" style="width:4.72441in;height:3.22289in" />

*Wireframe W01: Student-ready scanning screen.*

| **Purpose**               | Invite the child to show the code at the physical scan target; signal that the station is ready. *\[Source: Track 13, page 12-14, Section S1 Ready\]* |
|---------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------|
| **User role**             | Student (no login); station device identity                                                                                                           |
| **Layout**                | Full-screen kiosk; one central picture of a hand holding a sheet toward the scan target; Bangla line above English line; nothing else.                |
| **Components**            | Illustration; bilingual instruction; optional slow glow (no flashing).                                                                                |
| **Information displayed** | No personal data, no clock, no counts.                                                                                                                |
| **Actions**               | Present the worksheet code under the scanner. There are no touch or keyboard actions.                                                                 |
| **Navigation**            | Any decoded scan -\> W02 or a result state; idle -\> dimmed S12 (any scan still processed).                                                           |
| **Validation**            | Station shows Ready only when the scanner path and durable storage are healthy (S0 -\> S1).                                                           |
| **Error states**          | Storage not writable or start-up integrity check failed -\> W07 'station resting'.                                                                    |
| **Accessibility**         | Reading-free picture; contrast 4.5:1 text, 3:1 icon; no flashing above 3 per second.                                                                  |
| **Privacy**               | Screen faces away from the entrance; no names or lists.                                                                                               |
| **Related requirements**  | FR-001, FR-002, FR-009, UX-001, UX-008, UX-030                                                                                                        |

## 3.2 W02 Processing state

<img src="media/image2.png" style="width:4.72441in;height:3.36817in" />

*Wireframe W02: Processing state.*

| **Purpose**               | Show that the scan is being checked when the answer takes longer than 1 s. *\[Source: Track 13, page 12-13, Section S2 Processing\]* |
|---------------------------|--------------------------------------------------------------------------------------------------------------------------------------|
| **User role**             | Student                                                                                                                              |
| **Layout**                | Ready layout with rotating dots replacing the illustration; 'Checking' in Bangla and English.                                        |
| **Components**            | Rotating dots indicator; bilingual label.                                                                                            |
| **Information displayed** | None.                                                                                                                                |
| **Actions**               | Wait. A second different code after 1 s is queued in order.                                                                          |
| **Navigation**            | Durable save -\> W03/W04/W05; rejection -\> W06; no durable save within 5 s -\> W08.                                                 |
| **Validation**            | Indicator appears only after 1 s; server wait up to 3 s, then the durable local queue confirms.                                      |
| **Error states**          | Timeout without durable save -\> W08.                                                                                                |
| **Accessibility**         | Motion is slow and stoppable by reduced-motion setting.                                                                              |
| **Privacy**               | No data shown.                                                                                                                       |
| **Related requirements**  | FR-005, FR-006, UX-004                                                                                                               |

## 3.3 W03 Successful check-in

<img src="media/image3.png" style="width:4.72441in;height:2.87386in" />

*Wireframe W03: Successful check-in.*

| **Purpose**               | Confirm that an arrival was recorded and saved. *\[Source: Track 13, page 14, Section Presentation\]*                                                       |
|---------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------|
| **User role**             | Student                                                                                                                                                     |
| **Layout**                | Full-screen arrival accent; door-in picture with tick; 'Welcome! You're checked in' in Bangla and English; short display name if the center setting allows. |
| **Components**            | Arrival picture; bilingual message; optional short display name or personal symbol; rising two-note chime under 0.6 s.                                      |
| **Information displayed** | Short display name only (or personal symbol or generic tick).                                                                                               |
| **Actions**               | None; returns to Ready after about 3 s; a different code after 1 s starts a new scan.                                                                       |
| **Navigation**            | -\> W01 after about 3 s.                                                                                                                                    |
| **Validation**            | Shown only after durable save on the server or the station queue.                                                                                           |
| **Error states**          | If the save fails -\> W08 instead; never a false success.                                                                                                   |
| **Accessibility**         | Arrival differs from departure in picture, colour, words and sound; colour is never the only cue.                                                           |
| **Privacy**               | No surname, ID, code value, time, duration or history.                                                                                                      |
| **Related requirements**  | FR-018, FR-031, FR-032, FR-034, UX-002, BR-ATT-035                                                                                                          |

## 3.4 W04 Successful check-out

<img src="media/image4.png" style="width:4.72441in;height:3.07958in" />

*Wireframe W04: Successful check-out.*

| **Purpose**               | Confirm that a departure was recorded and saved. *\[Source: Track 3, page 2, Section Executive summary\]*    |
|---------------------------|--------------------------------------------------------------------------------------------------------------|
| **User role**             | Student                                                                                                      |
| **Layout**                | Full-screen departure accent; door-out picture with waving hand; 'See you next time!' in Bangla and English. |
| **Components**            | Departure picture; bilingual message; falling two-note chime.                                                |
| **Information displayed** | Short display name only; no stay duration (duration is staff-only, CNF-24).                                  |
| **Actions**               | None; returns to Ready after about 3 s.                                                                      |
| **Navigation**            | -\> W01.                                                                                                     |
| **Validation**            | Departure only after the arrival guard has passed (BR-ATT-007/008).                                          |
| **Error states**          | Save failure -\> W08; the child stays present in records.                                                    |
| **Accessibility**         | Distinct falling tone; volume adjustable to zero; visual-only mode supported.                                |
| **Privacy**               | A departure record is not a safe-handover confirmation and is never presented to parents as one.             |
| **Related requirements**  | FR-020, FR-031, UX-002, OQ-040                                                                               |

## 3.5 W05 Duplicate scan message

<img src="media/image5.png" style="width:4.72441in;height:3.39232in" />

*Wireframe W05: Duplicate scan message.*

| **Purpose**               | Absorb repeat scans calmly without creating a record. *\[Source: Track 13, page 12, Section Errors\]* |
|---------------------------|-------------------------------------------------------------------------------------------------------|
| **User role**             | Student                                                                                               |
| **Layout**                | Neutral soft background; tick in circle with clock badge; 'You already scanned'.                      |
| **Components**            | Neutral icon; message; single soft tone.                                                              |
| **Information displayed** | Does not state whether the child is in or out.                                                        |
| **Actions**               | None.                                                                                                 |
| **Navigation**            | -\> W01 after about 3 s.                                                                              |
| **Validation**            | Repeat within arrival guard (5 min) or departure guard (2 min), provisional.                          |
| **Error states**          | \-                                                                                                    |
| **Accessibility**         | Not styled as an error.                                                                               |
| **Privacy**               | No status disclosure to bystanders.                                                                   |
| **Related requirements**  | FR-019, FR-021, BR-ATT-007, BR-ATT-010                                                                |

## 3.6 W06 Unknown-code message

<img src="media/image6.png" style="width:4.72441in;height:2.87386in" />

*Wireframe W06: Unknown-code message.*

| **Purpose**               | Send the child to a person when a code is unknown, invalid, inactive or from another center. *\[Source: Track 13, page 12-13, Section S6-S7\]* |
|---------------------------|------------------------------------------------------------------------------------------------------------------------------------------------|
| **User role**             | Student; staff see the reason                                                                                                                  |
| **Layout**                | Amber attention family; teacher figure; 'Please ask your teacher' in Bangla and English.                                                       |
| **Components**            | Teacher icon; message; low two-tone sound.                                                                                                     |
| **Information displayed** | No code value, reason or name.                                                                                                                 |
| **Actions**               | Child asks a teacher; staff open the attention item on Today.                                                                                  |
| **Navigation**            | -\> W01 after 6-8 s; two Ask-teacher outcomes for the same code within 60 s -\> Assistance required (S10).                                     |
| **Validation**            | No attendance record is created; the rejected scan is logged for staff.                                                                        |
| **Error states**          | \-                                                                                                                                             |
| **Accessibility**         | Amber never red; shape and words carry meaning, not colour alone.                                                                              |
| **Privacy**               | Same screen for every reason so no status is disclosed publicly.                                                                               |
| **Related requirements**  | FR-014, FR-015, FR-016, FR-017, BR-ATT-001, CNF-26                                                                                             |

## 3.7 W07 Scanner unavailable / station resting

<img src="media/image7.png" style="width:4.72441in;height:2.4562in" />

*Wireframe W07: Scanner unavailable / station resting.*

| **Purpose**               | Tell the child to get help when the station cannot accept scans. *\[Source: Track 25, page 2-3, Section C6\]*                                       |
|---------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------|
| **User role**             | Student; staff                                                                                                                                      |
| **Layout**                | Amber family; scanner-with-pause picture; 'Please wait and tell your teacher'.                                                                      |
| **Components**            | Icon; message.                                                                                                                                      |
| **Information displayed** | None.                                                                                                                                               |
| **Actions**               | Staff use the assisted path (manual arrival on the staff app).                                                                                      |
| **Navigation**            | Reconnection or healthy storage -\> W01 via Starting (S0).                                                                                          |
| **Validation**            | In keyboard-wedge mode the station cannot see the scanner, so readiness is shown to staff as 'last scan received' rather than this screen (CNF-07). |
| **Error states**          | \-                                                                                                                                                  |
| **Accessibility**         | Redundant cues.                                                                                                                                     |
| **Privacy**               | \-                                                                                                                                                  |
| **Related requirements**  | FR-080, BR-ATT-020, UX-011                                                                                                                          |

## 3.8 W08 Not saved (temporary problem)

<img src="media/image8.png" style="width:4.72441in;height:3.12362in" />

*Wireframe W08: Not saved (temporary problem).*

| **Purpose**               | Never show success when the scan was not durably saved. *\[Source: Track 13, page 12, Section Departure save fails\]* |
|---------------------------|-----------------------------------------------------------------------------------------------------------------------|
| **User role**             | Student; staff                                                                                                        |
| **Layout**                | Amber family; teacher figure; 'Not saved - ask your teacher'.                                                         |
| **Components**            | Icon; message.                                                                                                        |
| **Information displayed** | None.                                                                                                                 |
| **Actions**               | Child asks a teacher; staff record the visit manually.                                                                |
| **Navigation**            | -\> W01 after about 8 s if the station is healthy; otherwise W07.                                                     |
| **Validation**            | Shown when neither server nor local queue confirmed within 5 s.                                                       |
| **Error states**          | Staff alert raised.                                                                                                   |
| **Accessibility**         | Same family as Ask-teacher.                                                                                           |
| **Privacy**               | \-                                                                                                                    |
| **Related requirements**  | FR-005, FR-035, BR-ATT-018                                                                                            |

# 4. Staff web app screens

## 4.1 W09 Staff login

<img src="media/image9.png" style="width:5.90551in;height:3.87418in" />

*Wireframe W09: Staff login.*

| **Purpose**               | Authenticate an individual staff member. *\[Source: Track 14, page 29-30, Section Accessibility\]* |
|---------------------------|----------------------------------------------------------------------------------------------------|
| **User role**             | All staff roles                                                                                    |
| **Layout**                | Centered sign-in card; language switch.                                                            |
| **Components**            | Username, password (paste allowed), second-step field for MFA roles, sign-in button.               |
| **Information displayed** | None before sign-in.                                                                               |
| **Actions**               | Sign in; switch language.                                                                          |
| **Navigation**            | -\> Today (S-02) scoped to the user's centers.                                                     |
| **Validation**            | Throttling and lockout; no shared center accounts.                                                 |
| **Error states**          | Generic 'Username or password is wrong' without saying which.                                      |
| **Accessibility**         | Password managers and paste allowed (WCAG 3.3.8 accessible authentication).                        |
| **Privacy**               | No security questions.                                                                             |
| **Related requirements**  | FR-071, FR-073, FR-076, UX-025                                                                     |

## 4.2 W10 Live attendance dashboard (Today)

<img src="media/image10.png" style="width:5.90551in;height:3.87418in" />

*Wireframe W10: Live attendance dashboard (Today).*

| **Purpose**               | Answer 'who is here, what needs attention, is the station working' at a glance. *\[Source: Track 14, page 1-2, Section Exec\]* |
|---------------------------|--------------------------------------------------------------------------------------------------------------------------------|
| **User role**             | Center Staff, Center Lead, HQ Admin                                                                                            |
| **Layout**                | Four zones in fixed order: status strip; Needs attention; In the center now; Recent activity. No charts in the MVP.            |
| **Components**            | Status strip, attention queue with one-click fixes, present table, activity feed.                                              |
| **Information displayed** | Present count, arrival times, 'so far' durations, sources, flags; scanner and system freshness.                                |
| **Actions**               | Check out, add departure, investigate unknown code, review long stay, open student.                                            |
| **Navigation**            | To student profile, correction panel, Close the day.                                                                           |
| **Validation**            | New events visible within 5 s p95; freshness Live, Delayed ('Updating'), Stale, Offline.                                       |
| **Error states**          | Stale banner after 30 s; offline banner after 2 min; list greyed.                                                              |
| **Accessibility**         | Polite live-region announcements; no modal pop-ups for live events.                                                            |
| **Privacy**               | Placed where children and visitors cannot read it; server-side center scope.                                                   |
| **Related requirements**  | FR-036 to FR-040, UX-010, UX-012, UX-015                                                                                       |

## 4.3 W11 Present-student list

<img src="media/image11.png" style="width:5.90551in;height:3.87418in" />

*Wireframe W11: Present-student list.*

| **Purpose**               | Work the list of children currently in the center. *\[Source: Track 12, page 33-35, Section RR-01\]*         |
|---------------------------|--------------------------------------------------------------------------------------------------------------|
| **User role**             | Center Staff, Center Lead                                                                                    |
| **Layout**                | Filter bar; table with name, student number, arrived, so far, source, flags, actions; phone layout as cards. |
| **Components**            | Filters, sortable table, row actions (40 px targets).                                                        |
| **Information displayed** | As listed; no guardian data.                                                                                 |
| **Actions**               | Check out, open, review.                                                                                     |
| **Navigation**            | Row -\> profile or session detail.                                                                           |
| **Validation**            | One open session per student (FR-025).                                                                       |
| **Error states**          | Conflict notice if another user changed the session.                                                         |
| **Accessibility**         | Keyboard reachable rows; status text plus icon.                                                              |
| **Privacy**               | Own center only.                                                                                             |
| **Related requirements**  | FR-037, FR-053, UX-019, UX-020                                                                               |

## 4.4 W12 Student search

<img src="media/image12.png" style="width:5.90551in;height:3.87418in" />

*Wireframe W12: Student search.*

| **Purpose**               | Find a student fast by name in either script, student number or code. *\[Source: Track 14, page 35-37, Section UX-SRC-01\]* |
|---------------------------|-----------------------------------------------------------------------------------------------------------------------------|
| **User role**             | Center Staff (read), Center Lead, HQ Admin                                                                                  |
| **Layout**                | Search box with status filter; results table; add button for permitted roles.                                               |
| **Components**            | Search input (also accepts a scanned code), filters, results.                                                               |
| **Information displayed** | Name, student number, programs, status, codes (masked), last visit.                                                         |
| **Actions**               | Open profile; add student (Center Lead).                                                                                    |
| **Navigation**            | -\> S-05 profile.                                                                                                           |
| **Validation**            | Results within 1 s at 5,000 students.                                                                                       |
| **Error states**          | 'No students match' with spelling hint.                                                                                     |
| **Accessibility**         | Label on search box; results count announced.                                                                               |
| **Privacy**               | Other centers' students never listed.                                                                                       |
| **Related requirements**  | FR-041, UX-013, NFR-005                                                                                                     |

## 4.5 W13 Student profile

<img src="media/image13.png" style="width:5.90551in;height:3.87418in" />

*Wireframe W13: Student profile.*

| **Purpose**               | One place for a student's minimal record, codes and recent visits. *\[Source: Track 14, page 1-2, Section Thin student record\]* |
|---------------------------|----------------------------------------------------------------------------------------------------------------------------------|
| **User role**             | Center Staff (read), Center Lead, HQ Admin                                                                                       |
| **Layout**                | Identity card, codes card, recent visits table.                                                                                  |
| **Components**            | Cards, code actions, visits table.                                                                                               |
| **Information displayed** | Name, short name, status, center, programs, consent reference, masked codes, visits.                                             |
| **Actions**               | Replace, revoke or link code; resolve incomplete visit; open full history.                                                       |
| **Navigation**            | -\> S-07, S-09, S-11.                                                                                                            |
| **Validation**            | Code unique for all time; replacing blocks the old code.                                                                         |
| **Error states**          | Code conflict names the other student (to permitted roles only).                                                                 |
| **Accessibility**         | Headings per card.                                                                                                               |
| **Privacy**               | No photo, DOB, address or guardian phone in phase one; full code only for Center Lead.                                           |
| **Related requirements**  | FR-057, FR-064 to FR-068, FR-114                                                                                                 |

## 4.6 W14 Attendance history

<img src="media/image14.png" style="width:5.90551in;height:3.87418in" />

*Wireframe W14: Attendance history.*

| **Purpose**               | Show past sessions with their original evidence. *\[Source: Track 12, page 23-26, Section DQ rules\]* |
|---------------------------|-------------------------------------------------------------------------------------------------------|
| **User role**             | Center Staff (30 days), Center Lead, HQ Admin, Auditor                                                |
| **Layout**                | Tabs Sessions, Corrections, Activity log; filter bar; table.                                          |
| **Components**            | Tabs, filters, table, session detail drawer.                                                          |
| **Information displayed** | Date, student, arrival, departure, duration, state, flags, source.                                    |
| **Actions**               | Filter; open session detail; start a correction (permitted roles).                                    |
| **Navigation**            | -\> S-10, S-11.                                                                                       |
| **Validation**            | Durations whole minutes rounded down; '- no data' differs from zero.                                  |
| **Error states**          | Large ranges paged.                                                                                   |
| **Accessibility**         | Table headers; sortable columns announced.                                                            |
| **Privacy**               | Scope by role and age of record.                                                                      |
| **Related requirements**  | FR-042 to FR-044, BR-ATT-012                                                                          |

## 4.7 W15 Correction form (side panel)

<img src="media/image15.png" style="width:5.90551in;height:3.87418in" />

*Wireframe W15: Correction form (side panel).*

| **Purpose**               | Correct a visit without losing context or overwriting the original. *\[Source: Track 14, page 13-14, Section Correction UX\]* |
|---------------------------|-------------------------------------------------------------------------------------------------------------------------------|
| **User role**             | Center Staff (today, flagged), Center Lead                                                                                    |
| **Layout**                | Side panel over the list; original value shown read-only above the new value.                                                 |
| **Components**            | Correction type, value, reason pick list, note, approval status, save and cancel, 10 s undo.                                  |
| **Information displayed** | Original value, corrected value, reason, approval state.                                                                      |
| **Actions**               | Save, cancel, undo within 10 s.                                                                                               |
| **Navigation**            | Back to list with the row updated.                                                                                            |
| **Validation**            | Departure before arrival refused; reason required; note required for 'Other' (10-200 characters).                             |
| **Error states**          | Conflict notice on concurrent edit; save fails if the audit write fails.                                                      |
| **Accessibility**         | Focus moves into the panel and returns on close.                                                                              |
| **Privacy**               | Correction visible to permitted roles; audit read-only.                                                                       |
| **Related requirements**  | FR-045 to FR-053, BR-ATT-024 to BR-ATT-027, UX-014, UX-022                                                                    |

## 4.8 W16 Correction history

<img src="media/image16.png" style="width:5.90551in;height:3.87418in" />

*Wireframe W16: Correction history.*

| **Purpose**               | Make every change visible and reviewable. *\[Source: Track 14, page 22, Section Audit log\]* |
|---------------------------|----------------------------------------------------------------------------------------------|
| **User role**             | Center Lead, HQ Admin, Auditor                                                               |
| **Layout**                | Read-only table of corrections with before and after values.                                 |
| **Components**            | Table, filters, export of the Corrections Log (permitted roles).                             |
| **Information displayed** | When, who, student, type, before/after, reason, approval, period state.                      |
| **Actions**               | Filter; approve or reject pending items (approvers).                                         |
| **Navigation**            | -\> session detail.                                                                          |
| **Validation**            | Approver differs from requester (single-staff exception reported to HQ).                     |
| **Error states**          | \-                                                                                           |
| **Accessibility**         | Table semantics.                                                                             |
| **Privacy**               | Read-only for everyone including administrators.                                             |
| **Related requirements**  | FR-044, FR-050, FR-086, FR-102                                                               |

## 4.9 W17 Student enrollment

<img src="media/image17.png" style="width:5.90551in;height:3.87418in" />

*Wireframe W17: Student enrollment.*

| **Purpose**               | Add a student with the minimum data set. *\[Source: Track 14, page 28-29, Section F4\]*                     |
|---------------------------|-------------------------------------------------------------------------------------------------------------|
| **User role**             | Center Lead, HQ Admin                                                                                       |
| **Layout**                | Side panel form over the list.                                                                              |
| **Components**            | Name, short display name, center, programs, status, optional BKL number, consent reference, duplicate hint. |
| **Information displayed** | As entered.                                                                                                 |
| **Actions**               | Save; save and link code; mark as different student.                                                        |
| **Navigation**            | -\> S-07 link code.                                                                                         |
| **Validation**            | Required fields; duplicate check while typing; drafts cannot scan.                                          |
| **Error states**          | Inline field messages.                                                                                      |
| **Accessibility**         | Labels and required markers not by colour alone.                                                            |
| **Privacy**               | Minimum fields only.                                                                                        |
| **Related requirements**  | FR-057, FR-058, FR-062, VR-06                                                                               |

## 4.10 W18 Student import

<img src="media/image18.png" style="width:5.90551in;height:3.87418in" />

*Wireframe W18: Student import.*

| **Purpose**               | Load a student list safely from a template. *\[Source: Track 14, page 35-37, Section UX-STU-04\]* |
|---------------------------|---------------------------------------------------------------------------------------------------|
| **User role**             | HQ Admin; Center Lead if BKL allows                                                               |
| **Layout**                | Five-step stepper; dry-run summary; row errors.                                                   |
| **Components**            | Template download, upload, dry run, commit, reconcile.                                            |
| **Information displayed** | Counts, row errors, possible duplicates, batch ID.                                                |
| **Actions**               | Download error report; commit valid rows; reverse a batch.                                        |
| **Navigation**            | -\> Students list filtered by batch.                                                              |
| **Validation**            | UTF-8 required; replacement characters rejected; row-level validation.                            |
| **Error states**          | Damaged Bangla text message with fix instruction.                                                 |
| **Accessibility**         | Stepper announces current step.                                                                   |
| **Privacy**               | File hash and counts recorded; source file not kept beyond the agreed period (DOC-046).           |
| **Related requirements**  | FR-092 to FR-095, UX-027                                                                          |

## 4.11 W19 Reports

<img src="media/image19.png" style="width:5.90551in;height:3.87418in" />

*Wireframe W19: Reports.*

| **Purpose**               | Daily and monthly operational reports and the AB Report aid. *\[Source: Track 12, page 1-2, Section Exec\]* |
|---------------------------|-------------------------------------------------------------------------------------------------------------|
| **User role**             | Center Staff (Daily Register), Center Lead, HQ Admin, Auditor                                               |
| **Layout**                | Report tabs; period and center pickers; report table; export button.                                        |
| **Components**            | Daily Register, Unresolved Visits, Corrections Log, Rejected Scans, Monthly Student Summary.                |
| **Information displayed** | Visits and unique students separately; provisional flag when unresolved visits exist.                       |
| **Actions**               | Export CSV (permitted roles, logged).                                                                       |
| **Navigation**            | -\> student or session detail.                                                                              |
| **Validation**            | Percentages always with numerator and denominator.                                                          |
| **Error states**          | Month with unresolved visits titled 'Provisional'.                                                          |
| **Accessibility**         | Data tables with captions.                                                                                  |
| **Privacy**               | Assistants cannot export; exports logged.                                                                   |
| **Related requirements**  | FR-084 to FR-090                                                                                            |

## 4.12 W20 User administration

<img src="media/image20.png" style="width:5.90551in;height:3.87418in" />

*Wireframe W20: User administration.*

| **Purpose**               | Manage individual staff accounts and roles. *\[Source: Track 14, page 22-24, Section Role matrix\]* |
|---------------------------|-----------------------------------------------------------------------------------------------------|
| **User role**             | HQ Admin; Center Lead for own staff if BKL allows                                                   |
| **Layout**                | User table with role, centers, MFA, status, last sign-in.                                           |
| **Components**            | Table, add user, deactivate.                                                                        |
| **Information displayed** | As listed.                                                                                          |
| **Actions**               | Add, change role, deactivate (sessions end within 1 minute).                                        |
| **Navigation**            | \-                                                                                                  |
| **Validation**            | Deny by default; role changes audited.                                                              |
| **Error states**          | \-                                                                                                  |
| **Accessibility**         | Confirm dialogs for deactivation.                                                                   |
| **Privacy**               | Least privilege.                                                                                    |
| **Related requirements**  | FR-071, FR-072, FR-075                                                                              |

## 4.13 W21 Device status

<img src="media/image21.png" style="width:5.90551in;height:3.87418in" />

*Wireframe W21: Device status.*

| **Purpose**               | Show each station's honest readiness and health. *\[Source: Track 25, page 2-3, Section C6\]*                     |
|---------------------------|-------------------------------------------------------------------------------------------------------------------|
| **User role**             | All center staff (view), Center Lead, Technical Administrator                                                     |
| **Layout**                | Station cards; honest-wording panel.                                                                              |
| **Components**            | Mode, readiness, test-card time, queue, persistence, app version, clock offset; rename, revoke, copy diagnostics. |
| **Information displayed** | As listed.                                                                                                        |
| **Actions**               | Rename, revoke, copy diagnostics; scan the test card (recorded as test, not attendance).                          |
| **Navigation**            | \-                                                                                                                |
| **Validation**            | Keyboard mode never says 'Scanner connected'.                                                                     |
| **Error states**          | Silence prompt after threshold.                                                                                   |
| **Accessibility**         | Status in words.                                                                                                  |
| **Privacy**               | No student data.                                                                                                  |
| **Related requirements**  | FR-078 to FR-083, BR-ATT-020                                                                                      |

## 4.14 W22 Settings: center

<img src="media/image22.png" style="width:5.90551in;height:3.87418in" />

*Wireframe W22: Settings: center.*

| **Purpose**               | Hold per-center rule parameters and display options. *\[Source: Track 13, page 48, Section Handoff\]*                       |
|---------------------------|-----------------------------------------------------------------------------------------------------------------------------|
| **User role**             | Center Lead (within limits), HQ Admin                                                                                       |
| **Layout**                | Single form, grouped; every value versioned and audited.                                                                    |
| **Components**            | Hours, day close, guards, debounce, multiple-visit policy, long-stay, confirmation mode, language order, silence threshold. |
| **Information displayed** | Provisional values marked.                                                                                                  |
| **Actions**               | Save new version.                                                                                                           |
| **Navigation**            | \-                                                                                                                          |
| **Validation**            | Ranges enforced; HQ-only fields locked for Center Lead.                                                                     |
| **Error states**          | \-                                                                                                                          |
| **Accessibility**         | Grouped fieldsets.                                                                                                          |
| **Privacy**               | \-                                                                                                                          |
| **Related requirements**  | FR-069, FR-034, BR-ATT-007, BR-ATT-010, BR-ATT-011, BR-ATT-015, BR-ATT-016                                                  |

## 4.15 W23 Close the day

<img src="media/image23.png" style="width:5.90551in;height:3.87418in" />

*Wireframe W23: Close the day.*

| **Purpose**               | Make sure every child is checked out or explained before staff leave. *\[Source: Track 14, page 5, Section Day moments\]* |
|---------------------------|---------------------------------------------------------------------------------------------------------------------------|
| **User role**             | Center Staff, Center Lead                                                                                                 |
| **Layout**                | List of children still marked present, unknown codes today.                                                               |
| **Components**            | Rows with add departure time or leave unresolved; investigate button.                                                     |
| **Information displayed** | Arrival times, flags.                                                                                                     |
| **Actions**               | Add departure (with source), leave unresolved, investigate.                                                               |
| **Navigation**            | -\> Today.                                                                                                                |
| **Validation**            | No time is invented; at local midnight open visits become Incomplete.                                                     |
| **Error states**          | \-                                                                                                                        |
| **Accessibility**         | Clear count of remaining items.                                                                                           |
| **Privacy**               | Own center.                                                                                                               |
| **Related requirements**  | FR-054, FR-055, FR-056, BR-ATT-015                                                                                        |

# 5. Coverage of UX states and screens

Every station state S0-S12 in Track 13 maps to a wireframe; states in the same child-facing family share a frame *\[Source: Track 13, page 12-13, Section States S0-S12\]*.

| **Station state**       | **Wireframe**  | **How it is shown**                                                     |
|-------------------------|----------------|-------------------------------------------------------------------------|
| S0 Starting / not ready | W07            | Resting family until the scanner path and storage are healthy, then W01 |
| S1 Ready                | W01            | Scan prompt                                                             |
| S2 Processing           | W02            | Indicator after 1 s                                                     |
| S3 Arrival recorded     | W03            | Welcome family, about 3 s                                               |
| S4 Departure recorded   | W04            | Goodbye family, about 3 s                                               |
| S5 Already done         | W05            | Already-done family, about 3 s                                          |
| S6 Unknown code         | W06            | Ask-your-teacher family, 6-8 s                                          |
| S7 Invalid identifier   | W06            | Same family as S6; staff see the real reason                            |
| S8 Scanner unavailable  | W07            | Resting; staff use the assisted path                                    |
| S9 Temporary problem    | W08            | 'Not saved'; never a false success                                      |
| S10 Assistance required | W06            | Same family, held until staff dismiss or 30 s (DOC-008)                 |
| S11 Staff mode          | No child frame | Station shows 'Not for students' while staff work on it (DOC-008)       |
| S12 Idle dimmed         | W01            | Dimmed Ready; any scan is still processed                               |

Staff screens: S-01 to S-18 map to W09-W23 as listed in DOC-008. S-14 Centers overview has no wireframe because it exists only if BKL approves an HQ Viewer role (FR-091, phase two); it is drawn after that approval. S-19 Help is a static content page with no interaction design of its own.

# 6. Cross-screen rules

- No screen shows a child's information on the station beyond the approved short display name *\[Source: Track 13, page 36-38, Section AC-17, AC-18\]*.

- Staff screens never use modal pop-ups for live events; times show as '4:35 PM, 1 Dec 2026' *\[Source: Track 14, page 1-2, Section Exec\]*.

- Every staff screen shows status, never by colour alone, and has keyboard paths *\[Source: Track 14, page 29-30, Section Accessibility\]*.

- Report screens follow the safe-export rules: role-gated, minimum fields, logged *\[Source: Track 12, page 20, Section Safe-export rules\]*.

- Personas and names in wireframes are illustrative; the household and child behaviour assumptions behind them come from desk research only *\[Source: Track 2, page 21-23, Section Personas\]*.

- Station wording follows the six-state draft and must be reviewed by a native Bangla reviewer before production *\[Source: Track 3, page 7, Section Six states\]* *\[Source: Track 25, page 4, Section Rules\]*.

# 7. Wireframe validation

The station wireframes are tested as clickable or projected prototypes in child usability round 1 (DOC-041) and the staff wireframes in staff round 1 tasks T1-T10 (DOC-038, DOC-053) *\[Source: Track 14, page 33-34, Section Round 1\]* *\[Source: Track 2, page 41, Section Round 2\]*.

# 8. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                 | **Priority** | **Owner** | **Due**                 |
|--------|--------------------------------------------------------------------------------------------------------------|--------------|-----------|-------------------------|
| OQ-007 | Is a live 'scanner connected' light mandatory, or is 'last scan received' plus a daily test card acceptable? | High         | BKL       | Phase 0                 |
| OQ-021 | What may the station show on success: generic confirmation, a personal symbol, or the short display name?    | High         | BKL       | After usability round 1 |
| OQ-022 | Which interface languages and default per center; Bangla digits on screen; Latin digits in exports?          | Medium       | BKL       | Before design sign-off  |
| OQ-037 | Does head office need live views in phase one, or are monthly summaries enough?                              | Medium       | BKL       | Before design sign-off  |

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                             | **Sections cited**                                                                                                                  |
|------------|----------------------------------------------------------------------------------------------------|-------------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                          | 2 Phase one scope                                                                                                                   |
| Track 2    | Stakeholder, User and Child Behaviour Research (Claude, 1 Dec 2026, 52 pp)                         | 41, 21-23                                                   | Personas; Round 2                                                                                                                   |
| Track 3    | Child-Centric UX, Accessibility and Safeguarding Research (Claude, 1 Dec 2026, 43 pp)              | 2, 7                                                        | Executive summary; Six states                                                                                                       |
| Track 12   | Reporting, Dashboard and Operational Analytics Research (Claude, 1 Dec 2026, 46 pp)                | 20, 1-2, 23-26, 33-35                                       | RR-01; DQ rules; Exec; Safe-export rules                                                                                            |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 12, 14, 48, 12-13, 12-14, 36-38                             | Presentation; S1 Ready; S2 Processing; Errors; S6-S7; Departure save fails; Handoff; States S0-S12; AC-17, AC-18                    |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 5, 22, 1-2, 13-14, 22-24, 24-26, 28-29, 29-30, 33-34, 35-37 | IA; Accessibility; Exec; UX-SRC-01; Thin student record; Correction UX; Audit log; F4; UX-STU-04; Role matrix; Day moments; Round 1 |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2                                                         | Executive summary                                                                                                                   |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4, 2-3                                                      | 6 Rules for the documents; C6; Rules; 5 Open items                                                                                  |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                                                                     | **Source**                         |
|-------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                                                                | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                                                                 | Brief Part 7                       |
| AB Report                           | Monthly report in IMS where a center updates relevant student status information for the previous month.                                                           | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                                                             | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                                                              | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                                                                  | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                                                          | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                                                                 | Brief Part 7                       |
| Stay Duration                       | Calculated elapsed time between the arrival and departure of a Closed session; time on premises, not instructional time.                                           | Brief Part 7; Track 9 p.19         |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                                                           | Brief Part 7                       |
| Unknown Code                        | Identifier that cannot be matched to an eligible student record.                                                                                                   | Brief Part 7                       |
| Duplicate Scan                      | Repeated scan or event that must not create an incorrect additional attendance event.                                                                              | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                                                              | Brief Part 7; Track 7 CF-01        |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001).                                          | Track 25 B1; Track 15 p.3-4        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                                                                 | Track 9 p.24-26                    |
| Corrected / Needs review            | Session flags. Corrected = changed by a correction record; Needs review = requires staff attention.                                                                | Track 9 p.24-26                    |
| Debounce                            | Capture-side suppression of the same code at the same station within about 2 seconds (provisional).                                                                | Track 9 BR-ATT-016; Track 25 s.3   |
| Arrival guard / Departure guard     | Minimum time after an arrival before a scan can count as departure (provisional 5 min) and time after a departure in which a scan is a repeat (provisional 2 min). | Track 9 BR-ATT-007, BR-ATT-010     |
| Day close                           | Point (provisional: local midnight) when open sessions become Incomplete and enter the review queue.                                                               | Track 9 BR-ATT-015                 |
| Keyboard-wedge (HID keyboard) mode  | Scanner mode in which a scan arrives as typed characters followed by Enter; a web page cannot see whether the scanner is plugged in.                               | Track 15 p.1-2; Track 22 p.12      |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                                                        | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).                                                 | Track 22 p.34 (NIST)               |
| HQ                                  | BKL head office.                                                                                                                                                   | Track 19 p.19                      |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                                                      | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                                                   | Track 16 p.17                      |
