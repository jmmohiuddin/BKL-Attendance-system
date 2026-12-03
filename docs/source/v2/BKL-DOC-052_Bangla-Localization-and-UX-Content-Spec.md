<!-- SOURCE: BKL-DOC-052_Bangla-Localization-and-UX-Content-Spec.docx | Drive ID: 1sEnDnn9KChQ2mMl1qnoRJ9GGQo53rU6N | Link: https://drive.google.com/file/d/1sEnDnn9KChQ2mMl1qnoRJ9GGQo53rU6N/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Bangla Localization and UX Content Specification**

BKL-DOC-052

*Specifies bilingual content, Bangla typography, string catalogue and review process.*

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

| Document ID                        | BKL-DOC-052                                                                                                           |
|------------------------------------|-----------------------------------------------------------------------------------------------------------------------|
| Title                              | Bangla Localization and UX Content Specification                                                                      |
| Version                            | 1.0                                                                                                                   |
| Status                             | Issued for BKL review                                                                                                 |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                           |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                              |
| Project                            | BKL Student Attendance System                                                                                         |
| Date                               | 1 December 2026                                                                                                       |
| Document owner (role)              | Nimikh UX Writer                                                                                                      |
| Intended audience                  | Nimikh design and engineering, BKL reviewers                                                                          |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                         |
| Approval status                    | Not yet approved by BKL                                                                                               |
| Research tracks (required mapping) | Track 2, Track 3, Track 13, Track 14, Track 20, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-007, BKL-DOC-008, BKL-DOC-009, BKL-DOC-010, BKL-DOC-041, BKL-DOC-042, BKL-DOC-046                             |
| File names                         | BKL-DOC-052_Bangla-Localization-and-UX-Content-Spec.docx and BKL-DOC-052_Bangla-Localization-and-UX-Content-Spec.pdf  |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role** | **Status**                          |
|-----------------------|--------------------|-------------------------------------|
| Nimikh document owner | Nimikh UX Writer   | Prepared - internal review complete |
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

**2. Why Bangla first**

**3. Language model**

**4. Tone and register**

**5. Station string catalogue**

**6. Staff interface terminology and key strings**

**7. Typography and rendering**

**8. Numbers, dates and times**

**9. Names and input**

**10. File encoding for imports and exports**

**11. Audio and symbol content**

**12. String catalogue structure**

**13. Review and approval process**

**14. Acceptance criteria**

**15. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Specifies bilingual content, Bangla typography, string catalogue and review process. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** The bilingual content specification: language model, tone and register, the station string catalogue, staff interface terminology, typography and rendering, numbers, dates and times, names and input, file encoding, audio and symbol content, string catalogue structure, the review and approval process and acceptance criteria.

**Audience.** Nimikh design and engineering, BKL reviewers. **Owner role.** Nimikh UX Writer.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

| **Rule for Bangla wording:** Every Bangla string in this document is quoted from the research (Track 3 and Track 13) or is marked 'To be written by the native Bangla reviewer'. Nimikh does not invent Bangla wording. **Every Bangla string, including the quoted ones, Requires validation** by a native Bangla reviewer and, for child-facing text, by the child usability rounds *\[Source: Track 3, page 7, Section Wording \[E\]* native reviewer\] *\[Source: Track 13, page 48, Section Native review\]*. |
|--------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|

# 2. Why Bangla first

- Only 50.2% of Bangladeshi children aged 7-14 met the MICS 2025 foundational reading benchmark, so the station relies on icons, sound and very short words *\[Source: Track 2, page 1, Section UNICEF Bangladesh\]* *\[Source: Track 3, page 2, Section Finding 3\]*.

- The World Bank's 2022 brief put learning poverty in Bangladesh at 58% *\[Source: Track 13, page 1, Section Evidence\]*.

- Only 11.3% of people in Bangladesh use a computer (BSS, April 2026), so staff wording must be plain and familiar *\[Source: Track 14, page 1-2, Section Context facts\]*.

- Children from about age 4, including pre-readers, use the station (ASM-025) *\[Source: Track 2, page 1, Section Design target\]*.

- BKL's website is English-only, so no existing BKL Bangla terminology was found *\[Source: Track 3, page 8, Section BKL site English-only\]*.

- Decision DEC-029: Bangla-first bilingual station and full Bangla/English staff interface.

# 3. Language model

| **Surface**                                     | **Rule**                                                                                                | **Open point**                               | **Source**                                                                                                    |
|-------------------------------------------------|---------------------------------------------------------------------------------------------------------|----------------------------------------------|---------------------------------------------------------------------------------------------------------------|
| Station (child)                                 | Bangla and English together on one screen, no toggle; Bangla first; order configurable per center       | Bangla-only or bilingual per center (OQ-022) | *\[Source: Track 3, page 8, Section Bilingual one screen\]* *\[Source: Track 13, page 48, Section Language\]* |
| Staff web app                                   | Two complete UI languages; switch at sign-in and in the header; remembered per user; default per center | Default language per center (OQ-022)         | *\[Source: Track 14, page 30-31, Section Bangla/English\]*                                                    |
| Exports                                         | Column headings in English; Bangla names intact (UTF-8); Latin digits                                   | Digits rule (OQ-022)                         | *\[Source: Track 14, page 30-31, Section Digits\]* *\[Source: Track 12, page 33-35, Section RR-19\]*          |
| Guardian notice, consent and incident templates | Bangla and English                                                                                      | Drafted by BKL with counsel                  | *\[Source: Track 19, page 21-22, Section Transparency\]*                                                      |
| Coverage                                        | 100% of user-facing strings in both languages (USE-011)                                                 | \-                                           | *\[Source: Track 20, page 35-45, Section USE-011\]*                                                           |

# 4. Tone and register

- Child text uses the familiar 'tumi' register, 2-4 words per message *\[Source: Track 3, page 7, Section Tumi register\]* *\[Source: Track 13, page 1, Section Executive summary\]*.

- Calm, not celebratory: no confetti, mascots, points or streaks (Principle P4); errors point to a person ('Ask your teacher', Principle P6); never blame *\[Source: Track 3, page 5-6, Section Principles\]*.

- Error text never states a student's status, other centers or times; staff see the real reason *\[Source: Track 13, page 12, Section Errors\]* *\[Source: Track 13, page 12-13, Section Unknown includes inactive\]*.

- Amber, never red, for attention states; colour is never the only cue *\[Source: Track 13, page 14, Section Presentation\]*.

# 5. Station string catalogue

| **Key**          | **State**                                | **Family**       | **Bangla (source or status)**                                       | **English**                       | **Sound**              | **Shown for**     | **Source**                                                                                              |
|------------------|------------------------------------------|------------------|---------------------------------------------------------------------|-----------------------------------|------------------------|-------------------|---------------------------------------------------------------------------------------------------------|
| stn.s0.wait      | S0 Starting / not ready                  | Resting          | To be written by the native Bangla reviewer                         | Please wait                       | None                   | Until ready       | *\[Source: Track 13, page 12-13, Section S0\]*                                                          |
| stn.s1.ready     | S1 Ready                                 | \-               | কোড এখানে দেখাও                                                     | Show your code here               | None                   | Idle              | *\[Source: Track 3, page 7, Section Six states\]*                                                       |
| stn.s2.checking  | S2 Processing (after 1 s)                | \-               | To be written by the native Bangla reviewer                         | Checking                          | None                   | Up to 5 s         | *\[Source: Track 13, page 12-13, Section S2\]*                                                          |
| stn.s3.arrival   | S3 Arrival recorded                      | You're in        | স্বাগতম! (+ second line to be written by the native Bangla reviewer) | Welcome! You're checked in        | Rising two-note chime  | About 3 s         | *\[Source: Track 3, page 7, Section Six states\]* *\[Source: Track 13, page 14, Section Presentation\]* |
| stn.s4.departure | S4 Departure recorded                    | Goodbye          | আবার দেখা হবে!                                                      | See you next time!                | Falling two-note chime | About 3 s         | *\[Source: Track 3, page 7, Section Six states\]*                                                       |
| stn.s5.already   | S5 Already done                          | Already done     | তুমি আগেই স্ক্যান করেছ                                                 | You already scanned               | Single soft tone       | About 3 s         | *\[Source: Track 3, page 7, Section Six states\]* *\[Source: Track 13, page 12, Section Min stay\]*     |
| stn.s6.ask       | S6 Unknown / S7 Invalid / S10 Assistance | Ask your teacher | শিক্ষককে বলো                                                         | Please ask your teacher           | Low two-tone attention | 6-8 s             | *\[Source: Track 3, page 7, Section Six states\]*                                                       |
| stn.s8.resting   | S8 Scanner unavailable                   | Ask your teacher | একটু অপেক্ষা করো, শিক্ষককে জানাও                                       | Please wait and tell your teacher | None                   | Until reconnected | *\[Source: Track 3, page 7, Section Six states\]*                                                       |
| stn.s9.notsaved  | S9 Temporary problem (save failed)       | Ask your teacher | সংরক্ষণ হয়নি + শিক্ষককে বলো                                           | Not saved - ask your teacher      | Low two-tone attention | About 8 s         | *\[Source: Track 13, page 12, Section Save fails\]* *\[Source: Track 3, page 7, Section Six states\]*   |

*All entries: Requires validation (native reviewer, then child usability round 1). Timings provisional \[Source: Track 13, page 36-38, Section AC-11\]*

Short display name slot: the student's short display name (optional field) may appear in S3 and S4 only, if the center setting allows; it is the only personal data the station may show *\[Source: Track 13, page 36-38, Section AC-18\]* *\[Source: Track 8, page 6-7, Section Optional fields\]*. Which confirmation BKL chooses (generic, personal symbol or short name) is OQ-021 *\[Source: Track 3, page 18-19, Section Confirmation methods\]*.

Track 13 words the duplicate message 'You've already scanned'; Track 3 words it 'You already scanned'. This set uses Track 3's wording, which also carries the Bangla original *\[Source: Track 13, page 12, Section Min stay\]* *\[Source: Track 3, page 7, Section Six states\]*.

# 6. Staff interface terminology and key strings

Bangla equivalents for staff strings are not given in the research except the term 'চেক-ইন'; terminology is chosen with staff during staff usability round 1 *\[Source: Track 14, page 30-31, Section Terminology\]*.

| **Key**               | **Where**         | **English**                             | **Bangla**                                  | **Note**                                                | **Source**                                               |
|-----------------------|-------------------|-----------------------------------------|---------------------------------------------|---------------------------------------------------------|----------------------------------------------------------|
| stf.nav.today         | Sidebar           | Today                                   | To be written by the native Bangla reviewer | Plain word; five items only                             | *\[Source: Track 14, page 24-26, Section IA\]*           |
| stf.nav.students      | Sidebar           | Students                                | To be written by the native Bangla reviewer | \-                                                      | *\[Source: Track 14, page 24-26, Section IA\]*           |
| stf.nav.history       | Sidebar           | History                                 | To be written by the native Bangla reviewer | Tabs: Visits, Corrections, Activity log                 | *\[Source: Track 14, page 24-26, Section IA\]*           |
| stf.nav.reports       | Sidebar           | Reports                                 | To be written by the native Bangla reviewer | \-                                                      | *\[Source: Track 14, page 24-26, Section IA\]*           |
| stf.nav.settings      | Sidebar           | Settings                                | To be written by the native Bangla reviewer | Center, Users, Scanner                                  | *\[Source: Track 14, page 24-26, Section IA\]*           |
| stf.term.checkin      | Everywhere        | Check-in                                | To be written by the native Bangla reviewer | Bangla term chosen with staff; research example: চেক-ইন | *\[Source: Track 14, page 30-31, Section Terminology\]*  |
| stf.term.visit        | Everywhere        | Visit                                   | To be written by the native Bangla reviewer | Use 'visit', not 'session'                              | *\[Source: Track 14, page 30-31, Section Avoid jargon\]* |
| stf.term.code         | Everywhere        | Worksheet code                          | To be written by the native Bangla reviewer | Use 'worksheet code', not 'identifier'                  | *\[Source: Track 14, page 30-31, Section Avoid jargon\]* |
| stf.term.saved        | Status            | Saved online                            | To be written by the native Bangla reviewer | Use 'saved online', not 'sync'                          | *\[Source: Track 14, page 30-31, Section Avoid jargon\]* |
| stf.offline.queue     | Status strip      | Saved on station, waiting to send ({n}) | To be written by the native Bangla reviewer | Number placement must work in both languages            | *\[Source: Track 20, page 15-17, Section Labels\]*       |
| stf.offline.last      | Recovery screen   | Last saved scan {time}                  | To be written by the native Bangla reviewer | Time in 12-hour format                                  | *\[Source: Track 14, page 31-32, Section Risks\]*        |
| stf.fresh.live        | Freshness badge   | Live                                    | To be written by the native Bangla reviewer | Also Delayed, Stale, Offline                            | *\[Source: Track 20, page 11-12, Section Freshness\]*    |
| stf.reason.missed     | Correction reason | Missed scan                             | To be written by the native Bangla reviewer | Pick list item                                          | *\[Source: Track 14, page 13-14, Section Reasons\]*      |
| stf.reason.forgot     | Correction reason | Forgot sheet                            | To be written by the native Bangla reviewer | Pick list item                                          | *\[Source: Track 14, page 13-14, Section Reasons\]*      |
| stf.reason.scanner    | Correction reason | Scanner down                            | To be written by the native Bangla reviewer | Pick list item                                          | *\[Source: Track 14, page 13-14, Section Reasons\]*      |
| stf.reason.wrongsheet | Correction reason | Wrong sheet used                        | To be written by the native Bangla reviewer | Pick list item                                          | *\[Source: Track 14, page 13-14, Section Reasons\]*      |
| stf.reason.duplicate  | Correction reason | Duplicate scan                          | To be written by the native Bangla reviewer | Pick list item                                          | *\[Source: Track 14, page 13-14, Section Reasons\]*      |
| stf.reason.stafferror | Correction reason | Staff error                             | To be written by the native Bangla reviewer | Pick list item                                          | *\[Source: Track 14, page 13-14, Section Reasons\]*      |
| stf.reason.other      | Correction reason | Other                                   | To be written by the native Bangla reviewer | Note required (10-200 characters)                       | *\[Source: Track 14, page 13-14, Section Reasons\]*      |

# 7. Typography and rendering

| **Rule**         | **Detail**                                                                                                                                      | **Source**                                                                                            |
|------------------|-------------------------------------------------------------------------------------------------------------------------------------------------|-------------------------------------------------------------------------------------------------------|
| Font             | Well-hinted Unicode Bangla font with correct conjunct shaping in tables, buttons and PDFs; avoid thin weights                                   | *\[Source: Track 3, page 7, Section Bangla font\]* *\[Source: Track 14, page 30-31, Section Font\]*   |
| Conjunct testing | Test conjuncts in every component (Kumar, ICoRD 2017); use the catalogue strings themselves as test strings, for example স্ক্যান, সংরক্ষণ, শিক্ষককে | *\[Source: Track 3, page 7, Section Conjuncts\]*                                                      |
| No all-caps      | No all-caps English, which also has no Bangla equivalent                                                                                        | *\[Source: Track 3, page 7, Section Typography\]*                                                     |
| Resize           | Staff UI text resizable to 200% without loss; Bangla still correct at 200% zoom (ACC-007)                                                       | *\[Source: Track 3, page 7, Section WCAG 1.4.4\]* *\[Source: Track 20, page 35-45, Section ACC-007\]* |
| Contrast         | Text at least 4.5:1; symbols and state indicators at least 3:1                                                                                  | *\[Source: Track 3, page 8, Section Contrast\]*                                                       |
| Point sizes      | Not found in the research; set during the pilot                                                                                                 | *\[Source: Track 3, page 7, Section Point sizes Not found\]*                                          |
| Reference        | W3C Bengali Gap Analysis (2021) for script-support gaps                                                                                         | *\[Source: Track 3, page 36-38, Section Sources\]*                                                    |

# 8. Numbers, dates and times

| **Item**                     | **Rule**                                                                      | **Status**              | **Source**                                                  |
|------------------------------|-------------------------------------------------------------------------------|-------------------------|-------------------------------------------------------------|
| Digits                       | Bangla digits in the Bangla UI; Latin digits in exports                       | BKL to confirm (OQ-022) | *\[Source: Track 14, page 30-31, Section Digits\]*          |
| Times on staff screens       | 12-hour clock with AM/PM, for example '4:35 PM, 1 Dec 2026' (Bangladesh time) | Research-recommended    | *\[Source: Track 14, page 1-2, Section Executive summary\]* |
| Times in exports             | ISO 8601                                                                      | Research-recommended    | *\[Source: Track 14, page 30-31, Section ISO 8601\]*        |
| Durations                    | Whole minutes shown as '1 h 07 min'; seconds stored                           | Research-recommended    | UX-017                                                      |
| Time zone                    | Asia/Dhaka (UTC+6, no daylight saving)                                        | ASM-027                 | *\[Source: Track 17, page 28-31, Section Timestamps\]*      |
| Station                      | No times, durations or dates on the child screen                              | Requirement (AC-17)     | *\[Source: Track 13, page 36-38, Section AC-17\]*           |
| Bangla AM/PM and month names | To be written by the native Bangla reviewer                                   | Requires validation     | \-                                                          |

# 9. Names and input

- Names are accepted in Bangla and/or English as entered; no forced transliteration; transliteration support is phase two *\[Source: Track 8, page 14-15, Section Bangla input\]* *\[Source: Track 14, page 30-31, Section Names\]*.

- Search works in either script (RR-07) *\[Source: Track 12, page 33-35, Section RR-07\]*.

- Required and optional fields are visually distinct; plain-language errors in Bangla and English *\[Source: Track 8, page 14-15, Section Enrollment workflow\]*.

- The station's kiosk account is locked to an English keyboard layout, because Bangla input methods (for example Avro or Bijoy) corrupt keyboard-wedge scanner input *\[Source: Track 5, page 23-24, Section Hazards\]*.

# 10. File encoding for imports and exports

Excel's plain 'CSV' option can replace Bangla characters with '?'; templates are .xlsx or 'CSV UTF-8', the importer detects encoding and rejects files containing replacement characters *\[Source: Track 8, page 15-16, Section Bangla encoding\]*. The monthly summary CSV must keep Bangla names intact (RR-19) *\[Source: Track 12, page 33-35, Section RR-19\]*. Import rules: DOC-046.

# 11. Audio and symbol content

- Short, distinct tones under 1 s; volume adjustable to zero per center; the station works fully with sound off; no speech of children's names *\[Source: Track 13, page 36-38, Section AC-21\]* *\[Source: Track 3, page 36-38, Section Audio\]*.

- An optional recorded voice prompt is possible later; its script is to be written by the native Bangla reviewer *\[Source: Track 13, page 48, Section Optional recorded voice\]*.

- If personal symbols are used, they are culturally neutral (for example mango, boat) and reviewed by Bangladeshi educators *\[Source: Track 3, page 18-19, Section Symbols\]*.

# 12. String catalogue structure

Design recommendation (Nimikh practice, no BKL fact implied): one catalogue file per language with the fields below; no sentence is assembled from fragments; placeholders such as {n} and {time} are named so translators can move them; length is checked in both languages.

| **Field**  | **Content**                                                    |
|------------|----------------------------------------------------------------|
| key        | Stable identifier (stn.\*, stf.\*, err.\*, rpt.\*)             |
| context    | Screen, state and who sees it                                  |
| max_length | Characters or pixels at the smallest supported size            |
| en         | English text                                                   |
| bn         | Bangla text (or 'To be written by the native Bangla reviewer') |
| source     | Research citation or reviewer                                  |
| status     | Draft, Reviewed (native), Tested (usability), Approved (BKL)   |
| version    | Catalogue version and date                                     |

# 13. Review and approval process

1.  Nimikh prepares the catalogue with English text and the research Bangla strings, marking all gaps.

2.  A native Bangla reviewer writes and checks the Bangla, using the 'tumi' register for children *\[Source: Track 3, page 7, Section Native reviewer\]*.

3.  Staff terminology is tested with instructors and assistants in staff usability round 1 (tasks T1-T10, including a Bangla repeat of T2 and T3) *\[Source: Track 14, page 33-34, Section Round 1\]*.

4.  Child-facing text and icons are tested in child usability round 1, comparing two language layouts *\[Source: Track 13, page 2, Section Next steps\]* *\[Source: Track 2, page 49-52, Section Text vs icon test\]*.

5.  BKL approves the catalogue; changes after approval go through change control (DOC-031).

# 14. Acceptance criteria

| **ID** | **Criterion**                                                                              | **Check**                           |
|--------|--------------------------------------------------------------------------------------------|-------------------------------------|
| LOC-01 | 100% of user-facing strings exist in Bangla and English (USE-011)                          | Catalogue diff in CI                |
| LOC-02 | Bangla renders correctly with conjuncts at 100% and 200% zoom (ACC-007)                    | Visual test on supported browsers   |
| LOC-03 | No truncated Bangla label in any staff screen at 1366x768                                  | Screenshot review                   |
| LOC-04 | Every station string has status 'Approved' before the pilot                                | Catalogue status report             |
| LOC-05 | Exports open in Excel with Bangla names intact                                             | Import into Excel and a text editor |
| LOC-06 | Children understand the four families without reading (USE-002 targets set after baseline) | Child usability rounds (DOC-041)    |

*\[Source: Track 20, page 35-45, Section USE-011, ACC-007, USE-002\]*

Naming rule: client-facing English uses 'center', never 'centre', per Track 25 *\[Source: Track 25, page 4, Section Rules\]*.

# 15. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                              | **Priority** | **Owner** | **Due**                 |
|--------|-----------------------------------------------------------------------------------------------------------|--------------|-----------|-------------------------|
| OQ-021 | What may the station show on success: generic confirmation, a personal symbol, or the short display name? | High         | BKL       | After usability round 1 |
| OQ-022 | Which interface languages and default per center; Bangla digits on screen; Latin digits in exports?       | Medium       | BKL       | Before design sign-off  |
| OQ-042 | What is the age range of students and which children need accommodations?                                 | Medium       | BKL       | Phase 0                 |
| OQ-047 | What is the digital literacy and language preference of center staff?                                     | Medium       | BKL       | Before training         |

**Related documents:** BKL-DOC-007 Product and UX Design Document (PDD); BKL-DOC-008 Information Architecture and Navigation; BKL-DOC-009 Wireframing Document (Wireframes); BKL-DOC-010 UI Design System and Interaction Specification; BKL-DOC-041 Child Usability Testing Plan and Findings Template; BKL-DOC-042 Accessibility Testing Plan; BKL-DOC-046 Student Data Import, Migration and Reconciliation Plan.

# References

| **Source** | **Title**                                                                                          | **Pages cited**                        | **Sections cited**                                                                                                                                                                                                |
|------------|----------------------------------------------------------------------------------------------------|----------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                     | 2 Phase one scope                                                                                                                                                                                                 |
| Track 2    | Stakeholder, User and Child Behaviour Research (Claude, 1 Dec 2026, 52 pp)                         | 1, 49-52                               | UNICEF Bangladesh; Design target; Text vs icon test                                                                                                                                                               |
| Track 3    | Child-Centric UX, Accessibility and Safeguarding Research (Claude, 1 Dec 2026, 43 pp)              | 2, 7, 8, 5-6, 18-19, 36-38             | Wording \[E; Finding 3; BKL site English-only; Bilingual one screen; Tumi register; Principles; Six states; Confirmation methods; Bangla font; Conjuncts; Typography; WCAG 1.4.4; Contrast; Point sizes Not found |
| Track 5    | Bangladesh Hardware, Scanner and Peripheral Research (Gemini, Prices verified 1 Dec 2026, 35 pp)   | 23-24                                  | Hazards                                                                                                                                                                                                           |
| Track 8    | Student Information and Enrollment Lifecycle Research (Claude, 1 Dec 2026, 51 pp)                  | 6-7, 14-15, 15-16                      | Optional fields; Bangla input; Enrollment workflow; Bangla encoding                                                                                                                                               |
| Track 12   | Reporting, Dashboard and Operational Analytics Research (Claude, 1 Dec 2026, 46 pp)                | 33-35                                  | RR-19; RR-07                                                                                                                                                                                                      |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 1, 2, 12, 14, 48, 12-13, 36-38         | Native review; Evidence; Language; Executive summary; Errors; Unknown includes inactive; Presentation; S0; S2; Min stay; Save fails; AC-11; AC-18; AC-17                                                          |
| Track 14   | Staff and Administrative UX Research (Claude, 1 Dec 2026, 44 pp)                                   | 1-2, 13-14, 24-26, 30-31, 31-32, 33-34 | Context facts; Bangla/English; Digits; Terminology; IA; Avoid jargon; Risks; Reasons; Font; Executive summary; ISO 8601; Names; Round 1                                                                           |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 28-31                                  | Timestamps                                                                                                                                                                                                        |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 21-22                                  | Transparency                                                                                                                                                                                                      |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 11-12, 15-17, 35-45               | Executive summary; USE-011; Labels; Freshness; ACC-007; USE-011, ACC-007, USE-002                                                                                                                                 |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4                                      | 6 Rules for the documents; Rules; 5 Open items                                                                                                                                                                    |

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
| Duplicate Scan                      | Repeated scan or event that must not create an incorrect additional attendance event.                                                | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                                | Brief Part 7; Track 7 CF-01        |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001).            | Track 25 B1; Track 15 p.3-4        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                                   | Track 9 p.24-26                    |
| Keyboard-wedge (HID keyboard) mode  | Scanner mode in which a scan arrives as typed characters followed by Enter; a web page cannot see whether the scanner is plugged in. | Track 15 p.1-2; Track 22 p.12      |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                          | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).                   | Track 22 p.34 (NIST)               |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                        | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                                     | Track 16 p.17                      |
