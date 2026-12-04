# Bangla staff manual - DRAFT review pack

> **DRAFT - NOT FOR PRINTING OR DISTRIBUTION.** Native Bangla review required (LOC-04, MI-001,
> BLK-07). This file is a review pack, not a finished manual.

## How this draft is built

- The working text is the English manual, `staff-manual-en.md`. This Bangla manual must say the
  same thing, section by section.
- **Part A** lists the only Bangla wording that may be quoted as it stands: the research-quoted
  strings (`BN_RESEARCH_QUOTED_KEYS` in `packages/contracts/src/i18n/index.ts`) and the S3 first
  line quoted in DOC-052.
- **Part B** lists the Bangla screen labels the manual needs, exactly as they are in the message
  catalogue (`packages/contracts/src/i18n/bn*.ts`). Every one is a **draft** written during
  implementation. The reviewer approves or replaces each one **in the catalogue**; this manual then
  copies the approved wording.
- **Part C** is the manual outline. The prose of each section is to be written by the native
  Bangla reviewer from the English section named. No Bangla prose has been invented here.
- Child-facing text uses the familiar "tumi" register; staff text uses "apni" (DOC-052 s.4).

## Part A - Research-quoted wording (may be quoted)

| Key                                | English                           | Bangla (research-quoted)      |
| ---------------------------------- | --------------------------------- | ----------------------------- |
| `stn.s1.ready`                     | Show your code here               | কোড এখানে দেখাও               |
| `stn.s3.arrival` (first line only) | Welcome!                          | স্বাগতম!                       |
| `stn.s4.departure`                 | See you next time!                | আবার দেখা হবে!                |
| `stn.s5.already`                   | You already scanned               | তুমি আগেই স্ক্যান করেছ           |
| `stn.s6.ask`                       | Please ask your teacher           | শিক্ষককে বলো                   |
| `stn.s8.resting`                   | Please wait and tell your teacher | একটু অপেক্ষা করো, শিক্ষককে জানাও |
| `stn.s9.notsaved`                  | Not saved - ask your teacher      | সংরক্ষণ হয়নি - শিক্ষককে বলো     |
| `stf.term.checkin`                 | Check-in                          | চেক-ইন                        |

## Part B - Catalogue labels used by the manual (all DRAFT, native review needed)

| Key                              | English                                                                                                                                         | Bangla in catalogue (DRAFT)                                                                                                   |
| -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `stn.s0.wait`                    | Please wait                                                                                                                                     | একটু অপেক্ষা করো                                                                                                                |
| `stn.s2.checking`                | Checking                                                                                                                                        | দেখা হচ্ছে                                                                                                                     |
| `stn.s3.arrival`                 | Welcome! You're checked in                                                                                                                      | স্বাগতম! চেক-ইন হয়েছে                                                                                                          |
| `stn.s11.staff`                  | Not for students                                                                                                                                | শিক্ষার্থীদের জন্য নয়                                                                                                            |
| `stn.indicator.saved_on_station` | Saved on station                                                                                                                                | স্টেশনে সংরক্ষিত                                                                                                                |
| `stf.nav.today`                  | Today                                                                                                                                           | আজ                                                                                                                            |
| `stf.nav.students`               | Students                                                                                                                                        | শিক্ষার্থী                                                                                                                      |
| `stf.nav.history`                | History                                                                                                                                         | ইতিহাস                                                                                                                        |
| `stf.nav.corrections`            | Corrections and approvals                                                                                                                       | সংশোধন ও অনুমোদন                                                                                                               |
| `stf.nav.reports`                | Reports                                                                                                                                         | রিপোর্ট                                                                                                                        |
| `stf.nav.devices`                | Stations                                                                                                                                        | স্টেশন                                                                                                                         |
| `stf.nav.settings`               | Centers and settings                                                                                                                            | সেন্টার ও সেটিংস                                                                                                               |
| `stf.nav.audit`                  | Audit log                                                                                                                                       | অডিট লগ                                                                                                                       |
| `stf.nav.help`                   | Help                                                                                                                                            | সাহায্য                                                                                                                        |
| `stf.term.checkout`              | Check-out                                                                                                                                       | চেক-আউট                                                                                                                       |
| `stf.term.visit`                 | Visit                                                                                                                                           | উপস্থিতি                                                                                                                       |
| `stf.term.code`                  | Worksheet code                                                                                                                                  | ওয়ার্কশিট কোড                                                                                                                  |
| `stf.term.saved`                 | Saved online                                                                                                                                    | অনলাইনে সংরক্ষিত                                                                                                               |
| `stf.reason.missed`              | Missed scan                                                                                                                                     | স্ক্যান বাদ পড়েছে                                                                                                               |
| `stf.reason.forgot`              | Forgot sheet                                                                                                                                    | শিট আনতে ভুলে গেছে                                                                                                             |
| `stf.reason.scanner`             | Scanner down                                                                                                                                    | স্ক্যানার বন্ধ ছিল                                                                                                               |
| `stf.reason.wrongsheet`          | Wrong sheet used                                                                                                                                | ভুল শিট ব্যবহার হয়েছে                                                                                                           |
| `stf.reason.duplicate`           | Duplicate scan                                                                                                                                  | একই স্ক্যান দুবার                                                                                                                |
| `stf.reason.stafferror`          | Staff error                                                                                                                                     | কর্মীর ভুল                                                                                                                      |
| `stf.reason.paper`               | Paper record                                                                                                                                    | কাগজের রেকর্ড                                                                                                                  |
| `stf.reason.other`               | Other                                                                                                                                           | অন্যান্য                                                                                                                        |
| `stf.fresh.live`                 | Live                                                                                                                                            | লাইভ                                                                                                                          |
| `stf.fresh.delayed`              | Delayed                                                                                                                                         | দেরি হচ্ছে                                                                                                                     |
| `stf.fresh.stale`                | Stale                                                                                                                                           | পুরনো তথ্য                                                                                                                      |
| `stf.fresh.offline`              | Offline                                                                                                                                         | অফলাইন                                                                                                                        |
| `tdy.zone.attention`             | Needs attention                                                                                                                                 | মনোযোগ দরকার                                                                                                                  |
| `tdy.zone.present`               | In the center now                                                                                                                               | এখন কেন্দ্রে আছে                                                                                                                |
| `tdy.zone.activity`              | Recent activity                                                                                                                                 | সাম্প্রতিক কার্যক্রম                                                                                                              |
| `tdy.close_day`                  | Close the day                                                                                                                                   | দিন শেষ করুন                                                                                                                   |
| `tdy.close.all_done`             | Every child is checked out or explained.                                                                                                        | প্রতিটি শিশুর প্রস্থান রেকর্ড হয়েছে বা ব্যাখ্যা আছে।                                                                                 |
| `tdy.action.check_out`           | Add departure                                                                                                                                   | প্রস্থান যোগ করুন                                                                                                                |
| `tdy.attn.fix.convert_repeat`    | Use as departure                                                                                                                                | প্রস্থান হিসেবে ব্যবহার করুন                                                                                                      |
| `res.departure_known`            | I know when the child left                                                                                                                      | শিশুটি কখন গেছে আমি জানি                                                                                                       |
| `res.departure_unknown`          | Nobody knows when the child left                                                                                                                | শিশুটি কখন গেছে কেউ জানে না                                                                                                    |
| `res.confirm`                    | The visit is correct as recorded                                                                                                                | রেকর্ড করা উপস্থিতি সঠিক                                                                                                        |
| `res.void`                       | This visit did not happen (void)                                                                                                                | এই উপস্থিতি ঘটেনি (বাতিল)                                                                                                      |
| `cor.action.add_arrival`         | Add missed visit                                                                                                                                | বাদ পড়া ভিজিট যোগ করুন                                                                                                         |
| `cor.nav.approvals`              | Approvals                                                                                                                                       | অনুমোদন                                                                                                                        |
| `cor.nav.review`                 | Review queue                                                                                                                                    | পর্যালোচনার তালিকা                                                                                                             |
| `cor.nav.periods`                | Reporting months                                                                                                                                | রিপোর্টের মাস                                                                                                                  |
| `cor.nav.paper`                  | Paper sheets                                                                                                                                    | কাগজের শিট                                                                                                                    |
| `ppr.check`                      | Check rows                                                                                                                                      | সারি যাচাই করুন                                                                                                                |
| `ppr.decision.keep`              | Keep the existing record                                                                                                                        | আগের রেকর্ড রাখুন                                                                                                               |
| `ppr.decision.correct`           | Correct it with the sheet’s times                                                                                                               | শিটের সময় দিয়ে সংশোধন করুন                                                                                                     |
| `ppr.close`                      | Close sheet                                                                                                                                     | শিট বন্ধ করুন                                                                                                                   |
| `stn.staff.sync_now`             | Send now                                                                                                                                        | এখনই পাঠান                                                                                                                    |
| `stn.staff.exit`                 | Back to scanning                                                                                                                                | স্ক্যানিংয়ে ফিরে যান                                                                                                            |
| `dev.enrol`                      | Add station                                                                                                                                     | স্টেশন যোগ করুন                                                                                                                 |
| `dev.tc.issue`                   | Issue new test card                                                                                                                             | নতুন টেস্ট কার্ড দিন                                                                                                             |
| `dev.repair`                     | New pairing code                                                                                                                                | নতুন জোড়া লাগানোর কোড                                                                                                          |
| `dev.replace`                    | Replace station                                                                                                                                 | স্টেশন বদলান                                                                                                                   |
| `dev.revoke`                     | Revoke                                                                                                                                          | বাতিল করুন                                                                                                                     |
| `rpt.kind.daily_register`        | Daily register                                                                                                                                  | দৈনিক রেজিস্টার                                                                                                                |
| `rpt.kind.monthly_summary`       | Monthly student summary                                                                                                                         | মাসিক শিক্ষার্থী সারাংশ                                                                                                         |
| `rpt.action.export`              | Export                                                                                                                                          | এক্সপোর্ট                                                                                                                       |
| `help.task_readiness`            | Before class: check that the station shows "Show your code here".                                                                               | ক্লাসের আগে: স্টেশনে "কোড এখানে দেখাও" লেখা আছে কি না দেখুন।                                                                     |
| `help.task_present`              | During class: see who is in the center on the Today screen.                                                                                     | ক্লাস চলাকালে: আজ পাতায় দেখুন কে কে সেন্টারে আছে।                                                                                |
| `help.task_missing`              | If a child forgot to scan: add the arrival or departure from Today.                                                                             | কোনো শিশু স্ক্যান করতে ভুলে গেলে: আজ পাতা থেকে আগমন বা প্রস্থান যোগ করুন।                                                            |
| `help.task_close`                | At closing: make sure every child is checked out or explained.                                                                                  | বন্ধের সময়: প্রত্যেক শিশুর চেক-আউট হয়েছে বা কারণ লেখা আছে কি না নিশ্চিত করুন।                                                       |
| `help.task_report`               | At month end: open Reports and download the monthly attendance.                                                                                 | মাসের শেষে: রিপোর্ট খুলে মাসিক হাজিরা ডাউনলোড করুন।                                                                              |
| `help.fallback`                  | If the station or internet stops working, keep using the paper register and tell your center lead. Scans already made are saved on the station. | স্টেশন বা ইন্টারনেট কাজ না করলে কাগজের হাজিরা খাতা ব্যবহার চালিয়ে যান এবং সেন্টার লিডকে জানান। আগে করা স্ক্যান স্টেশনে সংরক্ষিত থাকে। |
| `shell.center_label`             | Center                                                                                                                                          | সেন্টার                                                                                                                        |
| `shell.center_scope`             | Showing: {center}                                                                                                                               | দেখানো হচ্ছে: {center}                                                                                                         |
| `stu.add.action`                 | Add student                                                                                                                                     | শিক্ষার্থী যোগ করুন                                                                                                              |
| `stu.dup.title`                  | Is this a student who is already registered?                                                                                                    | এই শিক্ষার্থী কি আগেই নিবন্ধিত?                                                                                                  |
| `stu.dup.confirm`                | I checked: this is a different child                                                                                                            | আমি দেখেছি: এটি আলাদা একটি শিশু                                                                                                |
| `stu.add.save_draft`             | Save as draft                                                                                                                                   | খসড়া হিসেবে রাখুন                                                                                                              |
| `stu.status.draft`               | Draft                                                                                                                                           | খসড়া                                                                                                                          |
| `tdy.strip.incomplete`           | {n} incomplete student records                                                                                                                  | {n}টি অসম্পূর্ণ শিক্ষার্থী রেকর্ড                                                                                                   |
| `tdy.strip.incomplete_open`      | Complete them                                                                                                                                   | সম্পূর্ণ করুন                                                                                                                     |
| `stu.field.inactive_reason`      | Why inactive                                                                                                                                    | নিষ্ক্রিয় হওয়ার কারণ                                                                                                            |
| `stu.enr.add`                    | Add program                                                                                                                                     | প্রোগ্রাম যোগ করুন                                                                                                               |
| `stu.enr.end_action`             | End                                                                                                                                             | শেষ করুন                                                                                                                       |
| `cred.link`                      | Link a code                                                                                                                                     | কোড যুক্ত করুন                                                                                                                   |
| `cred.activate`                  | Make active                                                                                                                                     | সক্রিয় করুন                                                                                                                     |
| `cred.suspend`                   | Pause                                                                                                                                           | স্থগিত করুন                                                                                                                     |
| `cred.state.suspended`           | Paused                                                                                                                                          | স্থগিত                                                                                                                         |
| `cred.retire`                    | Stop using                                                                                                                                      | ব্যবহার বন্ধ করুন                                                                                                                |
| `cred.state.retired`             | No longer used                                                                                                                                  | আর ব্যবহার হয় না                                                                                                               |
| `cred.revoke`                    | Block                                                                                                                                           | বন্ধ করুন                                                                                                                       |
| `cred.state.revoked`             | Blocked                                                                                                                                         | বন্ধ                                                                                                                           |
| `cred.replace`                   | Replace                                                                                                                                         | বদলান                                                                                                                         |
| `adm.conflict_title`             | Someone else changed this                                                                                                                       | অন্য কেউ এটি বদলেছেন                                                                                                           |
| `adm.conflict_reload`            | Reload latest                                                                                                                                   | সর্বশেষটি লোড করুন                                                                                                              |
| `adm.conflict_keep`              | Keep editing                                                                                                                                    | সম্পাদনা চালিয়ে যান                                                                                                            |
| `stu.transfer.action`            | Move to another center                                                                                                                          | অন্য কেন্দ্রে সরান                                                                                                               |
| `stu.merge.action`               | Merge duplicate                                                                                                                                 | ডুপ্লিকেট একত্র করুন                                                                                                              |
| `stn.assist.start`               | Help a student scan                                                                                                                             | শিক্ষার্থীকে স্ক্যান করতে সাহায্য করুন                                                                                              |

Added for `staff-manual-en.md` s.2.1 and s.5.1-5.5 and `child-onboarding.md` (2026-12-04): the
rows from `shell.center_label` to `stn.assist.start`. They are catalogue drafts like every other
Part B row and need the same native review (LOC-04).

Note: `stn.s3.arrival` is listed in Part B because only its first word "স্বাগতম!" is
research-quoted; the second part is a draft.

### Points for the reviewer

1. Center: the catalogue uses both "সেন্টার" (for example `stf.nav.settings`, `help.task_present`)
   and "কেন্দ্র" (`tdy.zone.present`). Choose one term for the whole interface (DOC-052 s.6).
2. Visit: `stf.term.visit` is "উপস্থিতি" but `cor.action.add_arrival` uses "ভিজিট". Choose one.
3. Departure: "প্রস্থান" (`tdy.action.check_out`) and "চেক-আউট" (`stf.term.checkout`) are both used
   for staff actions. Confirm whether both are acceptable.
4. `dev.repair` "নতুন জোড়া লাগানোর কোড" (pairing code) reads literally; propose a clearer term.
5. `dev.revoke` "বাতিল করুন" is also used for "void" (`res.void` "বাতিল"). Staff could confuse
   revoking a station with voiding a visit. Propose distinct words.
6. `help.task_missing` says the arrival is added "from Today"; in the built screens a missed
   arrival is added from **History** ("Add missed visit"). The English text needs the same fix
   (reported to the owner of `help.*`).
7. Digits: confirm Bangla or Latin digits for times on staff screens (OQ-022, DOC-052 s.8).
8. `cred.revoke` "বন্ধ করুন" (block a code) and `cred.state.revoked` "বন্ধ" read like "close" or
   "off"; `cred.retire` "ব্যবহার বন্ধ করুন" also uses "বন্ধ". Staff must be able to tell a blocked code
   (never again) from a code that is no longer used. Propose distinct words.
9. `stu.transfer.action` uses "কেন্দ্রে" while `shell.center_label` uses "সেন্টার" (see point 1).

## Part C - Manual outline (prose to be written by the native reviewer)

Each section below must be written in Bangla from the English section shown, using only Part A
wording and Part B labels once approved. Until then the sections stay empty on purpose.

| Section                                | English source                         | Status                                                                      |
| -------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------- |
| 1. Who does what                       | `staff-manual-en.md` s.1               | To be written by the native reviewer                                        |
| 2. Signing in                          | s.2                                    | To be written by the native reviewer                                        |
| 3. The station                         | s.3 and `station-card.md`              | To be written by the native reviewer; child screen texts from Part A        |
| 4. Today                               | s.4                                    | To be written by the native reviewer                                        |
| 2.1 More than one center               | s.2.1                                  | To be written by the native reviewer                                        |
| 5. Students                            | s.5, s.5.1-5.5                         | To be written by the native reviewer                                        |
| 6. History                             | s.6                                    | To be written by the native reviewer                                        |
| 7. Corrections                         | s.7 and `corrections-and-approvals.md` | To be written by the native reviewer                                        |
| 8. Reports                             | s.8 and `reports-user-guide.md`        | To be written by the native reviewer                                        |
| 9. Stations                            | s.9                                    | To be written by the native reviewer                                        |
| 10-13. Settings, users, audit, privacy | s.10-13                                | To be written by the native reviewer                                        |
| 14. Daily routine                      | s.14 and `opening-closing-checks.md`   | To be written by the native reviewer                                        |
| 15. Getting help                       | s.15                                   | To be written by the native reviewer                                        |
| Paper fallback                         | `paper-fallback.md`                    | To be written by the native reviewer                                        |
| Quick guide                            | `quick-guide.md`                       | To be written by the native reviewer; may reuse `help.*` once approved      |
| Station card                           | `station-card.md`                      | Child texts: Part A only. Staff texts: to be written by the native reviewer |
| Introducing a child                    | `child-onboarding.md`                  | To be written by the native reviewer                                        |

Section headings are given in English on purpose; the Bangla headings are chosen by the reviewer
(where a heading matches a Part B label, the approved label is used).

## Review record

| Reviewer | Date | Part B keys approved | Keys changed | Notes |
| -------- | ---- | -------------------- | ------------ | ----- |
|          |      |                      |              |       |
