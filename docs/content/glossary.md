# Bangla / English glossary

Status: **Draft** - for the native Bangla reviewer, staff usability round 1 and BKL approval
(DOC-052 §13, LOC-04). Work package WP-A2 (FR-106, FR-107, NFR-077, UX-009, UX-016).

This glossary fixes one English term and one Bangla term per concept so the staff app, the station,
exports, manuals and training use the same words. It is built from the DOC-052 glossary, DOC-052 §5-6
and the shipped catalogue (`packages/contracts/src/i18n`, version `2026-12-03.3`).

How to read the Bangla column:

| Mark       | Meaning                                                                                       |
| ---------- | --------------------------------------------------------------------------------------------- |
| **Quoted** | The Bangla is quoted in the research (DOC-052 §5-6). Keep it unless the reviewer changes it.  |
| Draft      | Written by the delivery team. The native Bangla reviewer must confirm or replace it (LOC-04). |
| Reviewer   | DOC-052 says "to be written by the native Bangla reviewer"; no Bangla is proposed here.       |

Nothing in this file is approved Bangla. Do not copy a Draft term into new places as if it were final;
use the catalogue key instead so a reviewer change reaches every screen.

## 1. Core terms

| Concept                                     | English (use)     | English (avoid)                    | Bangla                    | Status                        | Catalogue key / note                                                                                            |
| ------------------------------------------- | ----------------- | ---------------------------------- | ------------------------- | ----------------------------- | --------------------------------------------------------------------------------------------------------------- |
| The organisation                            | BKL               | BRAC Kumon (in UI)                 | BKL                       | -                             | Brand name, not translated                                                                                      |
| The existing student system                 | IMS               | -                                  | IMS                       | -                             | Not mentioned to children                                                                                       |
| This product                                | Attendance System | app, portal                        | -                         | Reviewer                      | Product name only in manuals                                                                                    |
| Child enrolled at a center                  | student           | pupil, learner, kid                | শিক্ষার্থী                  | Draft                         | `stf.nav.students`; used in 150 strings, no variant                                                             |
| Kumon center                                | center            | centre, branch, site               | কেন্দ্র / সেন্টার            | Draft - **two variants**      | 84 strings use কেন্দ্র, 35 use সেন্টার (`stf.nav.settings`, `stf.session.open`). Reviewer to choose one            |
| Act of arriving                             | check-in          | sign-in, login, entry              | **চেক-ইন**                | **Quoted** (research example) | `stf.term.checkin`                                                                                              |
| Recorded arrival                            | arrival           | entry, in-time                     | প্রবেশ / আগমন / আসা        | Draft - **three variants**    | Reviewer to choose one for column headings                                                                      |
| Act of leaving                              | check-out         | sign-out, logout                   | চেক-আউট                   | Draft                         | `stf.term.checkout` (follows চেক-ইন)                                                                            |
| Recorded departure                          | departure         | exit, out-time                     | প্রস্থান / বের হওয়া / যাওয়া | Draft - **three variants**    | Reviewer to choose one                                                                                          |
| One arrival-to-departure record             | visit             | session, attendance record         | উপস্থিতি / ভিজিট           | Draft - **two variants**      | `stf.term.visit` = উপস্থিতি (39 strings) but 81 strings (corrections, reports) use ভিজিট. Reviewer to choose one |
| Code on the worksheet                       | worksheet code    | identifier, barcode ID, token      | ওয়ার্কশিট কোড              | Draft                         | `stf.term.code`                                                                                                 |
| Scan device                                 | scanner           | reader, gun                        | স্ক্যানার                   | Draft                         |                                                                                                                 |
| Computer at the entrance                    | station           | kiosk, terminal, device (to staff) | স্টেশন                     | Draft                         | `stf.nav.devices`                                                                                               |
| Repeated scan with no new event             | duplicate scan    | double scan                        | একই স্ক্যান দুবার            | Draft                         | `stf.reason.duplicate`                                                                                          |
| Data stored on the server                   | saved online      | synced, uploaded                   | অনলাইনে সংরক্ষিত           | Draft                         | `stf.term.saved`                                                                                                |
| Data kept on the station while offline      | saved on station  | queued, cached, outbox (to staff)  | স্টেশনে সংরক্ষিত            | Draft                         | `stf.offline.queue`                                                                                             |
| Change to a recorded visit                  | correction        | edit, fix, override                | সংশোধন                    | Draft                         | `stf.nav.corrections`                                                                                           |
| Second person confirming a change           | approval          | sign-off                           | অনুমোদন                    | Draft                         |                                                                                                                 |
| Paper back-up when the scanner is down      | paper sheet       | manual log                         | কাগজের শিট / কাগজের রেকর্ড | Draft                         | `stf.reason.paper`                                                                                              |
| Record of who did what                      | audit log         | history (ambiguous)                | অডিট লগ                   | Draft                         | `stf.nav.audit`                                                                                                 |
| File taken out of the system                | export            | download, dump                     | এক্সপোর্ট                   | Draft                         | One string uses রপ্তানি; reviewer to align                                                                       |
| File brought into the system                | import            | upload                             | ইমপোর্ট / আমদানি           | Draft - **two variants**      | `stf.nav.imports` uses আমদানি, 38 strings use ইমপোর্ট                                                            |
| Staff member at a center                    | staff             | employee, operator                 | কর্মী                      | Draft                         | 2 strings use স্টাফ                                                                                              |
| Person who teaches the child (station text) | teacher           | staff, instructor                  | শিক্ষক                     | **Quoted** in শিক্ষককে বলো     | Children see "teacher", never "staff"                                                                           |

## 2. Visit states and source marks

The four states are fixed by DOC-019 / Track 9; the staff wording is plain language (UX-016).

| State (data) | Staff label (en) | Bangla      | Status | Key                      |
| ------------ | ---------------- | ----------- | ------ | ------------------------ |
| `open`       | In center        | সেন্টারে আছে | Draft  | `stf.session.open`       |
| `closed`     | Complete         | সম্পূর্ণ       | Draft  | `stf.session.closed`     |
| `incomplete` | Needs review     | দেখা দরকার  | Draft  | `stf.session.incomplete` |
| `voided`     | Voided           | বাতিল       | Draft  | `stf.session.voided`     |

| Source mark (data) | Staff label (en)                  | Bangla                         | Key                                                                                                                                                                                                                              |
| ------------------ | --------------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `scanned`          | Scanned                           | স্ক্যান করা                      | `tdy.mark.scanned`, `hist.mark.scanned`                                                                                                                                                                                          |
| `manual`           | Added by staff / Entered by staff | কর্মী যোগ করেছেন / কর্মী লিখেছেন | `tdy.mark.manual`, `hist.mark.manual` - two English wordings, align                                                                                                                                                              |
| `corrected`        | Corrected                         | সংশোধিত                        | `tdy.mark.corrected`, `hist.mark.corrected`                                                                                                                                                                                      |
| `synced_late`      | Sent late                         | দেরিতে পাঠানো                  | Review fix: Today said "Synced late" (DOC-019 §19 label) while History said "Sent late"; both now say "Sent late" (UX-016 / DOC-052 §6 "saved online, not sync"; the Bangla already said পাঠানো). BKL may still choose otherwise |

Export files keep the data values (`open`, `scanned` ...) in English with Latin digits (DOC-052 §3).

## 3. Correction reasons (DOC-052 §6, Track 14)

| Key                     | English                           | Bangla (draft)      |
| ----------------------- | --------------------------------- | ------------------- |
| `stf.reason.missed`     | Missed scan                       | স্ক্যান বাদ পড়েছে     |
| `stf.reason.forgot`     | Forgot sheet                      | শিট আনতে ভুলে গেছে   |
| `stf.reason.scanner`    | Scanner down                      | স্ক্যানার বন্ধ ছিল     |
| `stf.reason.wrongsheet` | Wrong sheet used                  | ভুল শিট ব্যবহার হয়েছে |
| `stf.reason.duplicate`  | Duplicate scan                    | একই স্ক্যান দুবার      |
| `stf.reason.stafferror` | Staff error                       | কর্মীর ভুল            |
| `stf.reason.paper`      | Paper record                      | কাগজের রেকর্ড        |
| `stf.reason.other`      | Other (note of 10-200 characters) | অন্যান্য              |

## 4. Station message families (child-facing, DOC-052 §5)

| Family           | Key                | English                           | Bangla                            | Status                                   |
| ---------------- | ------------------ | --------------------------------- | --------------------------------- | ---------------------------------------- |
| Ready            | `stn.s1.ready`     | Show your code here               | **কোড এখানে দেখাও**               | **Quoted**                               |
| You're in        | `stn.s3.arrival`   | Welcome! You're checked in        | **স্বাগতম!** চেক-ইন হয়েছে          | First word **Quoted**, second line Draft |
| Goodbye          | `stn.s4.departure` | See you next time!                | **আবার দেখা হবে!**                | **Quoted**                               |
| Already done     | `stn.s5.already`   | You already scanned               | **তুমি আগেই স্ক্যান করেছ**           | **Quoted**                               |
| Ask your teacher | `stn.s6.ask`       | Please ask your teacher           | **শিক্ষককে বলো**                   | **Quoted**                               |
| Ask your teacher | `stn.s8.resting`   | Please wait and tell your teacher | **একটু অপেক্ষা করো, শিক্ষককে জানাও** | **Quoted**                               |
| Ask your teacher | `stn.s9.notsaved`  | Not saved - ask your teacher      | **সংরক্ষণ হয়নি** - **শিক্ষককে বলো** | **Quoted** (two quoted phrases joined)   |
| Resting          | `stn.s0.wait`      | Please wait                       | একটু অপেক্ষা করো                    | Draft (reuses the S8 phrase)             |
| -                | `stn.s2.checking`  | Checking                          | দেখা হচ্ছে                         | Draft                                    |

All station strings must reach status Approved, after child usability round 1, before the pilot
(LOC-04, DOC-041).

## 5. Technical terms (staff manuals, admin screens only)

| Term                               | Plain explanation for staff                                                              | Show to children? |
| ---------------------------------- | ---------------------------------------------------------------------------------------- | ----------------- |
| Keyboard-wedge (HID keyboard) mode | The scanner types the code and presses Enter, like a keyboard.                           | No                |
| Outbox                             | Scans saved on the station that are still waiting to be sent. Say "saved on station".    | No                |
| RPO / RTO                          | How much data may be lost / how long until the service is back. Admin and runbooks only. | No                |
| SSE                                | The live update channel of the Today screen. Never shown in the UI; say "Live".          | No                |
| Pilot                              | A trial at one or more centers alongside the paper book for at least one month.          | No                |
| Standalone                         | The system does not connect to IMS or other BKL systems.                                 | No                |

## 6. Open points for the reviewer and BKL

1. Choose one Bangla word each for **visit** (উপস্থিতি / ভিজিট), **center** (কেন্দ্র / সেন্টার),
   **arrival**, **departure** and **import** (ইমপোর্ট / আমদানি); the catalogue then gets a
   consistency pass (no code change needed - keys stay).
2. Source mark `synced_late`: English unified to "Sent late" on Today and History (review fix,
   UX-016). The visit flag `stf.flag.sync_conflict` now reads "Changed when late scans arrived" in
   English; its Bangla draft (স্টেশন সিঙ্কের পরে পরিবর্তিত) still transliterates "sync" and needs the
   reviewer's wording.
3. Bangla AM/PM and month names (DOC-052 §8): the app currently shows Unicode CLDR Bangla month
   names with Latin "AM/PM" text and Bangla digits; the reviewer writes the final forms.
4. Bangla digits on screen (OQ-022): implemented as Bangla digits in the Bangla UI, Latin in exports.
