<!-- SOURCE: BKL-DOC-027_User-Training-and-Operating-Manuals.docx | Drive ID: 1P_JRfKj9cFP7a3bnJaGEEM6Vo88w3Drw | Link: https://drive.google.com/file/d/1P_JRfKj9cFP7a3bnJaGEEM6Vo88w3Drw/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**User Training and Operating Manuals**

BKL-DOC-027

*Provides step-by-step manuals, onboarding and training checklists for every user group.*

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

| Document ID                        | BKL-DOC-027                                                                                                                               |
|------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | User Training and Operating Manuals                                                                                                       |
| Version                            | 1.0                                                                                                                                       |
| Status                             | Issued for BKL review                                                                                                                     |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                               |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                  |
| Project                            | BKL Student Attendance System                                                                                                             |
| Date                               | 1 December 2026                                                                                                                           |
| Document owner (role)              | Nimikh Technical Writer and Trainer                                                                                                       |
| Intended audience                  | Students, instructors, center managers, BKL administrators, technical personnel                                                           |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                             |
| Approval status                    | Not yet approved by BKL                                                                                                                   |
| Research tracks (required mapping) | Track 1, Track 2, Track 13, Track 14, Track 15, Track 22, Track 23, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-026, BKL-DOC-007, BKL-DOC-009, BKL-DOC-024, BKL-DOC-025, BKL-DOC-052                                                              |
| File names                         | BKL-DOC-027_User-Training-and-Operating-Manuals.docx and BKL-DOC-027_User-Training-and-Operating-Manuals.pdf                              |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**                  | **Status**                          |
|-----------------------|-------------------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Technical Writer and Trainer | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                           | Pending sign-off                    |
| BKL approver          | Named by BKL                        | Not yet approved by BKL             |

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

**2. How the manuals map to roles**

**3. M1 Students: how to check in and out**

> 3.1 Step-by-step instructions
>
> 3.2 Illustrative examples
>
> 3.3 Error recovery
>
> 3.4 FAQs
>
> 3.5 Do and don't
>
> 3.6 Escalation
>
> 3.7 Privacy and security responsibilities

**4. M2 Instructors and assistants: everyday attendance**

> 4.1 Step-by-step instructions
>
> 4.2 Illustrative examples
>
> 4.3 Error recovery
>
> 4.4 FAQs
>
> 4.5 Do and don't
>
> 4.6 Escalation
>
> 4.7 Privacy and security responsibilities

**5. M3 Center managers: students and corrections**

> 5.1 Step-by-step instructions
>
> 5.2 Illustrative examples
>
> 5.3 Error recovery
>
> 5.4 FAQs
>
> 5.5 Do and don't
>
> 5.6 Escalation
>
> 5.7 Privacy and security responsibilities

**6. M4 BKL administrators: management and administration**

> 6.1 Step-by-step instructions
>
> 6.2 Illustrative examples
>
> 6.3 Error recovery
>
> 6.4 FAQs
>
> 6.5 Do and don't
>
> 6.6 Escalation
>
> 6.7 Privacy and security responsibilities

**7. M5 Technical personnel: scanner and workstation troubleshooting**

> 7.1 Step-by-step instructions
>
> 7.2 Illustrative examples
>
> 7.3 Error recovery
>
> 7.4 FAQs
>
> 7.5 Do and don't
>
> 7.6 Escalation
>
> 7.7 Privacy and security responsibilities

**8. Quick-reference card (all center staff)**

**9. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Provides step-by-step manuals, onboarding and training checklists for every user group. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** A manual package in five parts: M1 Students (child-friendly scanning instructions), M2 Instructors and assistants (everyday attendance), M3 Center managers (student management and corrections), M4 BKL administrators (management and administration) and M5 Technical personnel (scanner and workstation troubleshooting). Each part has step-by-step instructions, illustrative examples, error recovery, FAQs, do/don't guidance, escalation and privacy responsibilities. Screens shown are wireframes from DOC-009; final wording comes from DOC-052 and is Bangla first. Behaviour that depends on unconfirmed BKL rules is marked provisional.

**Audience.** Students, instructors, center managers, BKL administrators, technical personnel. **Owner role.** Nimikh Technical Writer and Trainer.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. How the manuals map to roles

| **Manual** | **Brief audience**  | **System role (DOC-008)**                            | **Source**                                                 |
|------------|---------------------|------------------------------------------------------|------------------------------------------------------------|
| M1         | Students            | No account (uses the scanning station)               | *\[Source: Track 13, page 1, Section Scan-only station\]*  |
| M2         | Instructors         | Center Staff (and Center Lead for owner-instructors) | *\[Source: Track 14, page 4-5, Section Personas\]*         |
| M3         | Center managers     | Center Lead                                          | *\[Source: Track 14, page 22-24, Section Role matrix\]*    |
| M4         | BKL administrators  | HQ Administrator (HQ Viewer if approved)             | *\[Source: Track 14, page 22-24, Section Role matrix\]*    |
| M5         | Technical personnel | Technical Administrator; center IT helper            | *\[Source: Track 22, page 23-25, Section Support levels\]* |

Manual chapters follow Track 23's list: start the day, scan and monitor, end of day, corrections, history and monthly summary, fallback and back-entry, privacy, escalation *\[Source: Track 23, page 52-56, Section Handoff E\]*. Kumon students hand in completed homework on arrival and leave with new homework, so the code they scan must be on an item they carry both ways (OQ-003) *\[Source: Track 1, page 1, Section Daily routine\]*.

# 3. M1 Students: how to check in and out

**For:** children aged about 4 and up, taught by staff with a poster and a practice card. **Purpose:** One action only: hold your code under the scanner window and wait for the picture and sound. The system decides whether you are arriving or leaving *\[Source: Track 13, page 1, Section One action\]*.

## 3.1 Step-by-step instructions

### When you arrive

1.  Find your card or worksheet with the code.

2.  Hold the code under the scanner window, flat and still.

3.  Look at the screen: a green tick, a door picture and a happy sound mean you are in.

4.  Go to your table.

### When you leave

1.  Hold the same code under the scanner window again.

2.  A different picture and sound (waving goodbye) mean you are checked out.

3.  If you see the amber screen with the teacher picture, ask your teacher.

## 3.2 Illustrative examples

<img src="media/image1.png" style="width:3.74016in;height:2.27514in" />

*Example 1. 'You're in' screen (arrival).*

Large picture, short Bangla and English words, a short display name for about 3 seconds, and a rising sound.

<img src="media/image2.png" style="width:3.74016in;height:2.27514in" />

*Example 2. 'Ask your teacher' screen.*

Amber, never red. The child is not told why; staff see the reason on their screen.

## 3.3 Error recovery

| **You see**                         | **Do this**                                                                     |
|-------------------------------------|---------------------------------------------------------------------------------|
| Amber screen with a teacher picture | Ask your teacher. You did nothing wrong.                                        |
| Nothing happens                     | Hold the code still under the window again; if still nothing, ask your teacher. |
| 'Already done' picture              | You already scanned. Nothing more to do.                                        |

## 3.4 FAQs

| **Question**                           | **Answer**                                           |
|----------------------------------------|------------------------------------------------------|
| Do I press anything?                   | No. Just hold the code under the window.             |
| What if I forget to scan when I leave? | Your teacher will fix it. Try to remember next time. |
| Can I scan for my brother or sister?   | No. Each child scans their own code.                 |

## 3.5 Do and don't

| **Do**                                  | **Don't**                      |
|-----------------------------------------|--------------------------------|
| Scan your own code                      | Scan someone else's code       |
| Wait for the picture and sound          | Play with the scanner or cable |
| Ask your teacher if the screen is amber | Touch the screen or keyboard   |

## 3.6 Escalation

Children never troubleshoot: any problem means 'ask your teacher' *\[Source: Track 2, page 1, Section Design target\]*.

## 3.7 Privacy and security responsibilities

- The screen shows only your short name for a moment, never other children's names.

- Keep your card with you; tell your teacher if you lose it.

Wording and pictures follow the four child families (You're in, Goodbye, Already done, Ask your teacher); amber is used for attention, never red *\[Source: Track 13, page 14, Section Presentation\]* *\[Source: Track 25, page 2-3, Section Rules\]*.

# 4. M2 Instructors and assistants: everyday attendance

**For:** Center Staff, including owner-instructors. **Purpose:** Run the station, watch who is in the center, handle exceptions and close the day.

## 4.1 Step-by-step instructions

### Start the day

1.  Sign in with your own account on the staff PC (never on the kiosk).

2.  Check the status strip: scanner 'last scan received', system Live, unsent count.

3.  Scan the center test card at the station; confirm it shows as a test.

4.  Look at 'Needs attention' for anything left from yesterday.

### During sessions

1.  Watch 'In the center now'; search a child by name or ID (2 steps).

2.  If a child cannot scan, record a manual check-in with a reason (e.g. 'scanner unavailable', 'not yet enrolled').

3.  Help young children at the station; record assisted scans where your center uses that flag.

### Fix a missed check-out (today)

1.  Open the student's visit from 'Needs attention' or Today.

2.  Add the departure time and choose a reason.

3.  Save; the original stays visible in history; undo is available for 10 seconds.

### End of day

1.  Open Unresolved Visits.

2.  For each child still shown as in: enter the known departure time with a reason, or leave it Incomplete with a note. Never guess a time.

3.  Check the station unsent count is zero before shutting down.

## 4.2 Illustrative examples

<img src="media/image3.png" style="width:3.74016in;height:2.45365in" />

*Example 3. Today screen.*

Status strip, Needs attention, In the center now, recent activity.

<img src="media/image4.png" style="width:3.74016in;height:2.45365in" />

*Example 4. Correction side panel.*

Reason is mandatory; the original record stays visible.

<img src="media/image5.png" style="width:3.74016in;height:2.45365in" />

*Example 5. Close-day review.*

Incomplete visits are resolved by staff, never by an invented departure.

## 4.3 Error recovery

| **You see**                                   | **Do this**                                                                            |
|-----------------------------------------------|----------------------------------------------------------------------------------------|
| Status strip shows 'Offline: n scans waiting' | Keep scanning; scans are saved and will send automatically. Do not clear browser data. |
| 'No scans for 20 minutes during class hours'  | Scan the test card; if it fails, follow M5 steps or call support.                      |
| Station screen amber 'Not saved'              | Record the child manually with a reason; report it.                                    |
| Live list says 'Not updated since hh:mm'      | The list may be wrong; refresh; call support if it persists.                           |
| A child's scan shows the wrong name           | Stop; record manually; report a P2 incident.                                           |

## 4.4 FAQs

| **Question**               | **Answer**                                                                                                                                                        |
|----------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Can I correct last month?  | Provisional rule: Center Staff correct today only; Center Leads correct the current and previous month; older changes need HQ approval (DEC-021, BKL to confirm). |
| Why can't I delete a scan? | Records are never deleted; corrections add new records so the history stays honest.                                                                               |
| What if internet is down?  | Keep scanning; the station queues scans. Corrections wait until the connection returns.                                                                           |

## 4.5 Do and don't

| **Do**                               | **Don't**                                  |
|--------------------------------------|--------------------------------------------|
| Use your own login                   | Share passwords or use a colleague's login |
| Give a reason for every correction   | Invent a departure time from memory        |
| Lock the staff PC when you step away | Turn the staff screen towards the entrance |

## 4.6 Escalation

Call the support number on the station label; P1 (several children cannot be recorded, wrong names, suspected data exposure) is always phoned. Your Center Lead decides whether to switch to paper *\[Source: Track 22, page 20-22, Section Station card\]*.

## 4.7 Privacy and security responsibilities

- The present list is the most sensitive screen: keep it facing away from guardians and the entrance.

- Never print or photograph the present list.

- Never share exports on messaging apps.

Today screen layout and flow step targets come from Track 14 *\[Source: Track 14, page 1-2, Section Today screen\]* *\[Source: Track 14, page 28-29, Section Flows F1-F8\]*.

# 5. M3 Center managers: students and corrections

**For:** Center Leads (center managers or owner-instructors). **Purpose:** Keep the student list, codes and corrections right.

## 5.1 Step-by-step instructions

### Add a student

1.  Students \> Add.

2.  Enter the minimum fields (name, short display name, program, status, consent reference).

3.  Link a code: scan it at the staff PC or enter it.

4.  Do a practice scan with the child (onboarding step 4).

### Replace a lost code

1.  Open the student \> Codes.

2.  Revoke the old code with reason 'lost'.

3.  Issue and link the new code; the old code will be rejected from now on.

### Correct an older visit

1.  Open History \> the visit.

2.  Choose the correction type (add, change time, move to another student, void).

3.  Give a reason; confirm for high-impact changes; changes older than your window go to HQ for approval (provisional).

### Back-enter a paper sheet

1.  Make sure the station queue has synced.

2.  Corrections \> Back-entry \> enter the incident number.

3.  For each row, check existing records first; enter times from the sheet; tick the row on paper.

4.  Close the incident when all rows are entered.

## 5.2 Illustrative examples

<img src="media/image6.png" style="width:3.74016in;height:2.45365in" />

*Example 6. Student enrollment.*

Only the minimum data set is collected (DEC-016).

<img src="media/image7.png" style="width:3.74016in;height:2.45365in" />

*Example 7. Correction history.*

Each correction shows who, when, why and the original.

## 5.3 Error recovery

| **You see**                                   | **Do this**                                             |
|-----------------------------------------------|---------------------------------------------------------|
| Code already linked to another student        | Stop; codes are never reassigned; issue a new code.     |
| Import file rejected                          | Read the row errors; fix the file; re-import (DOC-046). |
| Correction refused 'departure before arrival' | Check the times; the system refuses impossible visits.  |

## 5.4 FAQs

| **Question**                            | **Answer**                                                       |
|-----------------------------------------|------------------------------------------------------------------|
| Who may correct?                        | Provisional matrix in DOC-005; BKL confirms (OQ-015).            |
| Does a visit without a departure count? | BKL decides (OQ-020); the visit stays Incomplete until resolved. |

## 5.5 Do and don't

| **Do**                                         | **Don't**                                           |
|------------------------------------------------|-----------------------------------------------------|
| Review Unresolved Visits daily                 | Create accounts for absent staff                    |
| Keep consent references up to date             | Reuse a revoked code                                |
| Check the monthly summary before the AB Report | Edit records to make numbers match without a reason |

## 5.6 Escalation

Data problems you cannot fix go to the BKL coordinator or Nimikh helpdesk (L1); a wrong-student problem is P2 *\[Source: Track 22, page 25-26, Section Severities\]*.

## 5.7 Privacy and security responsibilities

- You receive guardian requests (access, correction); pass them to BKL as data fiduciary.

- Deactivate leavers' accounts the same day.

# 6. M4 BKL administrators: management and administration

**For:** HQ Administrators (and HQ Viewers if approved). **Purpose:** Manage centers, users, roles, stations and approvals; review audit and reports.

## 6.1 Step-by-step instructions

### Create a user

1.  Users \> Add; one account per person.

2.  Assign role and center(s).

3.  Require MFA for HQ and technical roles.

4.  Send the invitation; the user sets a password (15+ characters without MFA).

### Enrol a scanning station

1.  Devices \> Enrol station \> choose center.

2.  Read the one-time code to the person at the station.

3.  Confirm the station appears with version and heartbeat.

### Approve an older correction

1.  Approvals \> open the request.

2.  Check reason and evidence; approve or refuse with a note (a different person from the requester).

### Quarterly access review

1.  Export the user list per center.

2.  Remove leavers; check roles; record the review.

## 6.2 Illustrative examples

<img src="media/image8.png" style="width:3.74016in;height:2.45365in" />

*Example 8. Users and roles.*

Role and center scope are set here; the server enforces them.

<img src="media/image9.png" style="width:3.74016in;height:2.45365in" />

*Example 9. Stations.*

Revoke a lost station's credential immediately.

## 6.3 Error recovery

| **You see**                          | **Do this**                                                           |
|--------------------------------------|-----------------------------------------------------------------------|
| User locked out                      | Verify identity by phone; reset; check for a password-guessing alert. |
| Station missing from the fleet board | Ask the center; follow M5; re-enrol if replaced.                      |

## 6.4 FAQs

| **Question**                                | **Answer**                                                                |
|---------------------------------------------|---------------------------------------------------------------------------|
| Can HQ see children's names in all centers? | Only if BKL approves; the proposal is aggregates for HQ Viewers (OQ-037). |
| How long are records kept?                  | BKL sets with counsel (OQ-016).                                           |

## 6.5 Do and don't

| **Do**                  | **Don't**                     |
|-------------------------|-------------------------------|
| Use MFA                 | Create shared center accounts |
| Review access quarterly | Approve your own request      |
| Approve with a note     | Export more data than needed  |

## 6.6 Escalation

Security or personal-data concerns go straight to the BKL incident contact and Nimikh (DOC-054).

## 6.7 Privacy and security responsibilities

- BKL is the data fiduciary: approve exports sparingly; exports are logged.

- Keep the sealed backup key copy secure (OQ-034).

# 7. M5 Technical personnel: scanner and workstation troubleshooting

**For:** Technical Administrators and center IT helpers. **Purpose:** Keep the station and scanner working; recover quickly.

## 7.1 Step-by-step instructions

### Scanner not responding

1.  Click the station page to restore focus.

2.  Scan the test card.

3.  Re-plug into a rear USB port.

4.  Scan the configuration barcode sheet (keyboard mode, Enter suffix).

5.  Swap in the spare scanner; record the swap.

### Station PC restarted after a power cut

1.  Wait for the kiosk to auto-start.

2.  Scan the test card.

3.  Check the unsent count; it should drain once online.

### Replace the station PC

1.  Apply the workstation settings (DOC-022).

2.  Enrol with a one-time code from an HQ Administrator.

3.  Scan the test card; target 30 minutes.

## 7.2 Illustrative examples

<img src="media/image10.png" style="width:3.74016in;height:1.94449in" />

*Example 10. Scanner unavailable (child view).*

Children see 'ask your teacher'; staff see the cause.

## 7.3 Error recovery

| **You see**                                            | **Do this**                                                                                                             |
|--------------------------------------------------------|-------------------------------------------------------------------------------------------------------------------------|
| Scanned value garbled (e.g. symbols instead of digits) | Keyboard layout or Bangla input method active on the kiosk account; switch to English layout; disable the input method. |
| Scanner freezes after idle                             | USB selective suspend or sleep is on; disable it.                                                                       |
| 'Storage not persistent' warning                       | Do not use a private window; re-open the installed station; call support.                                               |

## 7.4 FAQs

| **Question**                            | **Answer**                                                                                               |
|-----------------------------------------|----------------------------------------------------------------------------------------------------------|
| Why doesn't it say 'scanner connected'? | In keyboard mode the browser cannot detect the scanner; it shows 'last scan received' instead (DEC-003). |
| Can I clear the browser cache?          | Never on the station while scans are waiting.                                                            |

## 7.5 Do and don't

| **Do**                                                  | **Don't**                                   |
|---------------------------------------------------------|---------------------------------------------|
| Keep the spare scanner and configuration sheet together | Install other software on the kiosk account |
| Test the UPS quarterly                                  | Use unpowered USB hubs                      |
| Record every swap                                       | Clear station data                          |

## 7.6 Escalation

If a fix takes more than 10 minutes, switch the center to manual or paper and call support (L1/L2) *\[Source: Track 15, page 25-26, Section Staff actions\]*.

## 7.7 Privacy and security responsibilities

- Never copy the station's queue files except with the support tool.

- Report a stolen PC immediately so the station credential is revoked.

Troubleshooting steps reflect the scanner failure modes in Track 15 and the hazards in Track 5 *\[Source: Track 15, page 21-23, Section Failure modes\]* *\[Source: Track 5, page 23-24, Section OS hazards\]*.

# 8. Quick-reference card (all center staff)

| **\#**   | **Task**                                                                                                                | **Where** |
|----------|-------------------------------------------------------------------------------------------------------------------------|-----------|
| 1        | Start the day: test card, status strip                                                                                  | M2        |
| 2        | Find who is in                                                                                                          | M2        |
| 3        | Fix a missed scan with a reason                                                                                         | M2        |
| 4        | Close the day: Unresolved Visits                                                                                        | M2        |
| 5        | Add a student or replace a code                                                                                         | M3        |
| Fallback | Keep scanning offline; spare scanner; manual check-in; paper sheet with incident number; back-enter within the deadline | DOC-026   |

*\[Source: Track 23, page 17-19, Section Quick-reference card: five tasks plus fallback\]*

# 9. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                 | **Priority** | **Owner** | **Due**                 |
|--------|------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|-------------------------|
| OQ-015 | Who may correct attendance, how far back, with which reasons, and who approves; how do single-staff centers handle approval? | High         | BKL       | Before build freeze     |
| OQ-020 | Does a visit with no recorded departure count as an attended day for the AB Report?                                          | High         | BKL       | Before build freeze     |
| OQ-021 | What may the station show on success: generic confirmation, a personal symbol, or the short display name?                    | High         | BKL       | After usability round 1 |
| OQ-022 | Which interface languages and default per center; Bangla digits on screen; Latin digits in exports?                          | Medium       | BKL       | Before design sign-off  |
| OQ-047 | What is the digital literacy and language preference of center staff?                                                        | Medium       | BKL       | Before training         |

# References

| **Source** | **Title**                                                                                          | **Pages cited**        | **Sections cited**                                        |
|------------|----------------------------------------------------------------------------------------------------|------------------------|-----------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                     | 2 Phase one scope                                         |
| Track 1    | BKL, Kumon and Center Operations Research (Gemini, Undated (press cited to Apr 2026), 40 pp)       | 1                      | Daily routine                                             |
| Track 2    | Stakeholder, User and Child Behaviour Research (Claude, 1 Dec 2026, 52 pp)                         | 1                      | Design target                                             |
| Track 5    | Bangladesh Hardware, Scanner and Peripheral Research (Gemini, Prices verified 1 Dec 2026, 35 pp)   | 23-24                  | OS hazards                                                |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 1, 14                  | Scan-only station; One action; Presentation               |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 1-2, 4-5, 22-24, 28-29 | Personas; Role matrix; Today screen; Flows F1-F8          |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 21-23, 25-26           | Staff actions; Failure modes                              |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2                    | Executive summary                                         |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 20-22, 23-25, 25-26    | Support levels; Station card; Severities                  |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 17-19, 52-56           | Handoff E; Quick-reference card: five tasks plus fallback |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4, 2-3                 | 6 Rules for the documents; Rules; 5 Open items            |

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
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                               | Track 9 p.24-26                    |
| Scanning station                    | Child-facing kiosk: a Chromium browser app in full-screen kiosk mode on a center PC with a USB scanner.                          | Track 16 p.14; Track 13 p.1        |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                      | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).               | Track 22 p.34 (NIST)               |
| Data fiduciary / processor          | Under PDPA 2026, the controller of personal data (likely BKL and/or franchisee) and the party processing on its behalf (Nimikh). | Track 19 p.32-37; Track 17 p.34-36 |
| HQ                                  | BKL head office.                                                                                                                 | Track 19 p.19                      |
| Franchisee / owner-instructor       | Owner who runs a franchised center day to day and usually acts as instructor.                                                    | Track 23 p.3; Track 8 p.2          |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                    | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                 | Track 16 p.17                      |
