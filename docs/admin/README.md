# Administrator manual

For HQ Administrators, Technical Administrators and Center Leads who set up and run the BKL Student
Attendance System. Requirements: FR-034, FR-051, FR-053, FR-058 to FR-063, FR-069 to FR-081, FR-092 to FR-095, FR-102 to FR-104,
FR-113, FR-114, OPS-026, DOC-020.

- Everyday center work (scanning, Today, corrections, paper fallback) is covered by the staff manuals in
  [docs/user](../user/README.md).
- Station hardware and kiosk set-up is covered by [docs/station](../station/README.md).
- Hosting and operations are covered by [deployment](../deployment/README.md),
  [runbooks](../runbooks/README.md) and [docs/ops](../ops/README.md).
- Every action below is also available through the API. The operation is named in brackets, and the
  [endpoint guides](../api/endpoints/README.md) list the exact rules and errors.

Staff screens are under `/staff/` (for example `/staff/users`, `/staff/settings`, `/staff/devices`).

## Contents

1. [Roles and what they may do](#roles-and-what-they-may-do)
2. [First administrator](#first-administrator)
3. [Centers](#centers)
4. [Settings](#settings)
5. [Users, roles and MFA](#users-roles-and-mfa)
6. [Break-glass access](#break-glass-access)
7. [Stations: enrolment and administration](#stations-enrolment-and-administration)
8. [Consent gate](#consent-gate)
9. [Student imports](#student-imports)
10. [Moving a student to another center](#moving-a-student-to-another-center)
11. [Merging duplicate records](#merging-duplicate-records)
12. [Reporting periods](#reporting-periods)
13. [Audit log and chain verification](#audit-log-and-chain-verification)
14. [Privacy requests and retention](#privacy-requests-and-retention)
15. [Quarterly access review](#quarterly-access-review)
16. [Decisions still open](#decisions-still-open)

## Roles and what they may do

The role set is provisional (OQ-012, OQ-037, **BKL-pending**). The matrix is in
`packages/contracts/src/permissions.ts`. Everything not granted is denied. A center role applies only
at its center. Objects at other centers are invisible: they answer "not found", not "forbidden".

| Role                    | Scope               | Main abilities                                                                                                                                                            | MFA      |
| ----------------------- | ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| Center Staff            | one or more centers | Today, manual arrival/departure for today, propose corrections, close the day, view students, Daily Register, view stations                                               | optional |
| Center Lead             | own centers         | All of the above, plus correct (current and previous month), approve, lock months, students and codes, stations, exports, own-center audit log, lead-editable settings    | required |
| HQ Viewer               | all centers         | Aggregate reports only (if BKL approves)                                                                                                                                  | optional |
| HQ Administrator        | all centers         | Centers, all settings, users and roles, imports, transfers and merges, approve older corrections, unlock months, exports, audit export and verification, privacy requests | required |
| Technical Administrator | all centers         | System settings, station enrolment and diagnosis, operations status, audit read and verification, break-glass (no routine personal data)                                  | required |
| Auditor                 | all centers         | Read history and reports, audit log and its export, chain verification, break-glass review                                                                                | required |

Two people are needed for sensitive actions: an older correction is approved by a different person
(BR-ATT-026), and unlocking a month needs HQ.

## First administrator

The first HQ Administrator is created once on the server (see
[deployment](../deployment/README.md#first-administrator)) with `pnpm --filter @bkl/api bootstrap:admin`.
At first sign-in that person must change the password and enrol MFA. Then they create the centers and
the other accounts in the staff app. The bootstrap command refuses to run while an active HQ
Administrator exists.

## Centers

HQ Administrator, MFA (`POST /centers`, `PATCH /centers/{id}`):

- **Create:** center code (2 to 16 characters, unique, for example `C-01`; used in export file names),
  name, time zone (default `Asia/Dhaka`).
- **Rename or change the time zone:** edits are made against the version you loaded. If someone else
  changed the center in the meantime, reload and repeat.
- **Deactivate:** an inactive center's stations are refused at once (they keep their queues) and the
  center disappears from daily work. Its history stays. Reactivate to resume.
- **Programs:** `MATH` (Kumon Mathematics) and `ENGLISH` (Kumon English) are fixed reference data.

Before a center goes live:

1. Settings reviewed (below).
2. Students imported or entered, with codes.
3. Stations enrolled and commissioned ([docs/station](../station/README.md)).
4. Center Lead and staff accounts created.
5. Class hours set (`class_hours`), so that silence and readiness alerts work.

## Settings

Every key, its default, allowed values and who may change it: **[settings reference](settings-reference.md)**
(generated from the code).

- **Global value and center override.** Center-scoped keys have a global default and an optional
  per-center value. The settings screen shows the origin of each value (`center`, `global` or
  `default`). To go back to the global value, reset the center override.
- **Who changes what:**
  - HQ Administrator: every key, including the system keys.
  - Technical Administrator: system keys (scanner frame timeout, heartbeat, roster refresh, lockout,
    station versions).
  - Center Lead: own center only, and only `confirmation_mode`, `language_order`, `volume`,
    `long_stay_min`, `silence_min` and `class_hours`, inside the HQ limits (`allowed_confirmation_modes`,
    `volume_max`, `long_stay_min_range`, `silence_min_range`).
- **Every change needs a reason.** It is versioned (old values are kept, never overwritten) and audited
  with before and after values. It can be given a future `effective_from`.
- **Stations** receive station keys with their next heartbeat (at most `heartbeat_interval_s`, default
  60 s).
- **Checks:** a rule set that cannot work is refused. For example, with policy P3 the re-entry gap must
  be longer than the departure guard.
- Most defaults are **proposals awaiting BKL decisions** (marked BKL-pending in the reference).
  Changing attendance rules mid-month changes how later scans are read, not earlier records. Agree a
  date with the centers.

## Users, roles and MFA

HQ Administrator, MFA (`/users`, `/users/{id}`, `/users/{id}/roles`):

- **Create an account:**
  - login, display name, language and an initial password
  - the password needs at least 15 characters, or 8 when the role requires MFA; at most 128; common
    passwords are refused
  - give the initial password to the person by a separate channel
  - the user must change it at first sign-in
- **Roles:**
  - Center roles need a center. HQ roles have none.
  - Roles can start and end on dates (cover for leave, temporary staff).
  - Removing a role end-dates it; the history is kept.
  - Changing roles ends the user's sessions at once.
  - You cannot remove your own HQ Administrator role, or deactivate yourself, so that at least one
    administrator stays.
- **Deactivate:** a leaver is deactivated, never deleted. Every session ends at once. Their name stays
  in history and the audit log.
- **Unlock:** after too many failed sign-ins an account is locked for `lockout_duration_min`. Unlock it
  early only after you have confirmed the person's identity.
- **Reset password or MFA:**
  - Reset MFA when a phone is lost or replaced: the user enrols again at the next sign-in.
  - Reset the password when it is forgotten.
  - Both end every session of that user and are audited.
  - Confirm identity in person or by a known phone number first.
- **MFA:**
  - authenticator app (TOTP)
  - required for Center Lead, HQ Administrator, Technical Administrator and Auditor
  - optional for Center Staff and HQ Viewer
- **Sessions:**
  - end after `session_idle_timeout_min` (15) without activity
  - end in any case after `session_absolute_timeout_h` (12)

## Break-glass access

The Technical Administrator normally sees no personal data. When a support case really needs it:

1. The Technical Administrator opens break-glass (`POST /break-glass`) with:
   - a reason (at least 10 characters)
   - the support ticket
   - the center if possible
   - a duration of at most `break_glass_max_min`
2. While it is active, they get read-only access to Today, history, students, codes and reports in
   that scope. They never get write access to attendance.
3. Every activation is audited and raises an alert. HQ Administrators and Auditors see all grants
   (`GET /break-glass`). The holder or an HQ Administrator can end a grant early.
4. HQ reviews each use within one working day, following the
   [break-glass playbook](../ops/incident/README.md#playbook-break-glass-use).

## Stations: enrolment and administration

Center Lead (own center), HQ Administrator or Technical Administrator.

- **Enrol:** follow [Enrolling a station](../station/enrolment.md).
  - In the staff app, Stations, add a station. You get a 12-digit pairing code. It is shown once and is
    valid for 30 minutes.
  - Type the code into the station PC.
  - The station then fetches its settings and roster.
  - Scan the test card to verify readiness.
- **Rename, change mode:** keyboard wedge or Web Serial (`PATCH /devices/{id}`).
- **New pairing code** for the same station, for example after the browser data was cleared
  (`POST /devices/{id}/pairing-code`). Redeeming it replaces the old credential.
- **Revoke** a lost, stolen or retired station (`POST /devices/{id}/revocation`). It is refused at
  once. Its unsent scans stay on that PC; see the
  [lost or stolen station playbook](../ops/incident/README.md#playbook-lost-or-stolen-station).
- **Replace** a broken PC (`POST /devices/{id}/replacement`). The old station is revoked and a new one is
  created with the same name. See [replacement](../station/replacement.md) and the
  [runbook](../runbooks/README.md#station-replacement-or-scanner-swap).
- **Test card:** each center has one reserved test card (`/centers/{id}/test-card`). Scanning it proves
  the scanner and network work and never creates attendance.
- **Status:** the station list shows online, stale or offline, readiness, the unsent queue and the
  software version. The status log of each station shows its heartbeats and events.

## Consent gate

`consent_gate` (global, HQ Administrator; default **off**, **BKL-pending**, FR-114 / PRV-002).

- **Off:** consent references are recorded when known. The consent report counts students without one.
- **On:**
  - A student without a consent reference cannot be activated (the error says `consent_missing`).
  - Such a student is removed from station rosters at once: their scans are refused and they see the
    "ask your teacher" result.
  - Existing attendance stays.

Before switching it on:

1. Open the consent report (`GET /privacy/consent-report`). It gives counts per center.
2. Check the list of students without a reference (`GET /students?consent_missing=true`).
3. Record the missing references, or agree with the centers what happens to those students.
4. Switch the gate on outside class hours and tell the centers.

## Student imports

HQ Administrator, MFA (`/imports`). One file per center, CSV (UTF-8) or XLSX, at most 5 MiB and 10 000
rows. Columns: see the [import guide](../api/endpoints/students.md#imports-fr-092-to-fr-095).

1. **Dry run:** upload the file.
   - Nothing is imported.
   - You get a report per row (valid, duplicate suspected, error with its reason) and a preview of up to
     500 rows.
   - Damaged Bangla text (replacement characters) refuses the whole file. Save it again as UTF-8.
2. **Review duplicates:** rows that look like existing students are imported only when you confirm them
   as different people.
3. **Commit:** send the **same file** again with the confirmed rows. The valid rows are imported as one
   recorded batch. Codes in the file become active codes.
4. **Reversal:** if a batch was wrong, reverse it with a reason. Students that have no attendance yet are
   removed. The others are deactivated, never deleted, so their attendance stays. The reversal is
   recorded in the audit log (`import.reversed`). This follows the import plan (DOC-046); see the
   [decision log](../product/decision-log.md) entry for FR-094 / FR-095.

Imports bump the station roster, so stations pick up new codes at their next refresh.

**Technical Administrator: assist (§15 "Import students: Assist").** The Technical Administrator does
not hold `students.import` or `students.read` and so cannot run, view or reverse an import, and never
sees the rows. They help HQ with:

- the template: column names, CSV UTF-8 or `.xlsx`, file size and row limits;
- encoding problems: a file refused as `encoding_damaged` (replacement characters in Bangla names),
  saved again as UTF-8;
- diagnosis from what HQ shares without personal data: the file-level error code, the row report
  of the dry run (row numbers, outcomes, issue codes and messages; it holds no names or code values),
  the request reference shown on an error, and the server logs. HQ does not share the dry-run
  **preview** of the first rows: it shows names.

If a case really needs personal data, HQ either shares a copy of the file with the names removed, or
the Technical Administrator uses [break-glass](#break-glass-access) (time-limited, read-only, audited,
reviewed by HQ). Break-glass shows the student records the batch created (`students.read`); it does
not allow running, viewing or reversing the import, and the uploaded file itself is not stored. See
the [decision log](../product/decision-log.md) section D, row 'PRD s.15 "Import students: Technical
Administrator: Assist"'.

## Moving a student to another center

HQ Administrator (`students.transfer`, on both centers), screen **Students**, the student, **Move to
another center** (`POST /students/{id}/transfer`; field rules in the
[students endpoint guide](../api/endpoints/students.md#students)). Requirement FR-060.

Before you start:

- Agree the date with both Center Leads. The move cannot be dated in the future or before the
  student's current home-center start.
- Resolve the student's open visits at the old center (Close the day, Review queue) so that each
  visit belongs to the center where it happened.
- A student who has left (status **Left**) cannot be moved. Make them active first if they really
  return at the new center.

Steps:

1. Open the student and press **Move to another center**.
2. Choose **New home center** and **Moves on** (the date of the first day at the new center).
3. **Keep the same programs at the new center** is ticked by default: the programs end at the old
   center on that date and start again at the new center. Clear it if the child joins other programs
   there, then add them under **Programs** after the move.
4. Write the reason (it is saved in the audit log) and press **Move student**.

What happens, in one transaction:

- The old home-center assignment ends on the date and the new one starts. **Center history** on the
  student page shows both.
- Attendance before the date stays with the old center and in its reports; it is not moved.
- The student's codes move to the new center (reason `transferred`). Both centers' stations get a new
  student list at their next refresh: the codes stop working at the old center and start working at
  the new one.
- The move is audited at both centers (`student.transferred_out`, `student.transferred_in`).

After the move, the old center's staff can no longer open the student (unless they also have a role at
the new center); old visits stay visible in the old center's history and reports.

## Merging duplicate records

HQ Administrator with MFA (`students.merge`, at the centers of both records), screen **Students**, the
record to keep, **Merge duplicate** (`POST /students/{id}/merge`). Requirement FR-063. Records are never
merged automatically, and the duplicate check (FR-058) is there to stop most duplicates being created.

Before you start:

- Confirm with the Center Lead that the two records are the same child (name, student number, consent
  reference, programs, codes). If in doubt, do not merge.
- Decide which record to keep (the **surviving** record). Normally keep the older record, the one with
  the BKL student number, or the one with most attendance.

Steps:

1. Open the record to keep and press **Merge duplicate**.
2. **Find the duplicate** by name or student number and choose it (**Duplicate record**).
3. Under **Details to take from the duplicate**, tick each detail whose value on the duplicate is the
   correct one (the screen shows "instead of {value}"). Unticked details stay as they are on the
   surviving record.
4. Read the confirmation "Merge these records?" and press **Merge records**. Enter the 6-digit code if
   asked.

What happens, in one transaction:

- The duplicate gets the status **Merged** and points to the surviving record ("This record was merged",
  **Open the record it was merged into**). It is kept, read-only; nothing is deleted.
- Its codes move to the surviving record ("Codes of the duplicate move to this record."), and its
  current programs continue there unless the survivor already has them.
- Attendance keeps its original record ID. History, reports and exports read both records together ("All
  attendance of both records is kept together.").
- The surviving record lists **Merged records**. The merge is audited.

A merge cannot be undone in the staff app ("This cannot be undone here."). If two different children
were merged by mistake, stop and contact the Technical Administrator and the data owner: it is handled
as a data correction with the audit log as the record, not by editing the records by hand.

## Duplicates, drafts and edit conflicts (all student screens)

- **Possible duplicate** when adding a student: the screen lists similar students (at this center and,
  for HQ, at other centers). Save only after **I checked: this is a different child**. Import rows that
  look like existing students are handled in the dry run (step 2 above).
- **Drafts** (FR-062): records saved with **Save as draft** cannot be scanned and are counted on
  **Today** as incomplete student records. HQ can list them with the status filter (`status=draft`).
- **"Someone else changed this"** (FR-053): every edit is checked against the version you loaded. If
  another person saved first, nothing is saved; **Reload latest** and repeat. The same applies to
  centers, settings, users, stations and visits.

## Reporting periods

Center Lead (own center) or HQ Administrator.

- Each month of a center is open until it is **locked** (`.../reporting-periods/{month}/lock`). Only a
  month that has ended can be locked.
- From `period_lock_reminder_day` (default the 5th), Center Leads are reminded to lock the previous
  month.
- Before locking, resolve the unresolved visits of the month (Incomplete and Needs review). The Monthly
  Student Summary stays **provisional** while unresolved visits remain.
- **After locking:**
  - Corrections to the month need approval.
  - Such corrections are flagged "changed after reporting" and appear in the changes log
    (`GET /reporting-periods/changes`).
  - The summary gets a new revision when figures change.
- **Unlock:** HQ only, with a note of at least 10 characters. A Center Lead cannot unlock.

## Audit log and chain verification

- **Content:** every change writes an audit event in the same transaction: who, what, when, before and
  after (masked).
- **Integrity:**
  - The log cannot be edited or deleted by the application.
  - Each entry carries the hash of the previous one.
  - A digest of the chain head is stored daily.
- **Read:** Center Leads see their centers. HQ Administrators, Technical Administrators and Auditors see
  all.
- **Export:** HQ Administrators and Auditors, MFA (`GET /audit-log/export`). The export is itself logged.
- **Verify** in the Audit screen (`POST /audit-log/verification`, all-centers role with `audit.verify`).
  - You may add anchors: a sequence number and hash you wrote down earlier outside the system, for
    example from the monthly service report.
  - The result says whether the chain and the stored daily digests are intact. If not, it gives the
    first broken entry.
- **Independent check:** the operations host also verifies the chain daily, outside the API
  (`scripts/ops/verify-audit-chain.mts`).

A failed verification is a **P1 incident**. Do not try to "fix" the log. Follow the
[audit chain alert runbook](../runbooks/README.md#audit-chain-alert).

## Privacy requests and retention

HQ Administrator, MFA (`/privacy-requests`). Requirements FR-113, NFR-061.

1. **Register** each request when it arrives: student, type (access, rectification or erasure),
   requester, your reference, date received.
   - The due date is the received date plus `dsr_response_days` (30).
   - Overdue requests raise an alert ([runbook](../ops/runbooks/README.md#privacy-request-overdue)).
2. **Access:** produce the access copy (all personal data of the student, JSON). It is logged with its
   checksum. Hand it over by a secure channel. Then complete the request with outcome `exported`.
3. **Rectification:** correct the student record. Then complete the request with outcome `rectified`
   (or `no_change`).
4. **Erasure:** only after legal advice.
   - Anonymise with the counsel reference, and type the student id again to confirm.
   - Names and personal fields are removed; the id and attendance totals stay.
   - This cannot be undone.
5. **Reject** with written reasons when a request is not valid.

**Retention:**

- The retention periods are the `retention_*` settings (**BKL-pending**, OQ-016).
- While `retention_purge_enabled` is off (the default), the nightly job (02:30) only **reports** what it
  would delete.
- Review the reports (`GET /privacy/retention-runs`) and switch purging on only after BKL has approved
  the periods in writing.

## Quarterly access review

OPS-026. Every quarter BKL reviews who has access. **The review is a human activity.** The system
provides the data. Primary: HQ Administrator, with the BKL reviewer. Backup: a second HQ
Administrator (OPS-019).

1. HQ Administrator: list active accounts with their roles (`/staff/users`, or `GET /users` with
   `status=active`; filter with `role` and `center_id`). Each account carries `last_sign_in_at`,
   `mfa_required`, `mfa_enrolled` and `locked_until`; `GET /users/{id}` adds the role assignments
   with their `valid_from` and `valid_to`.
2. For each account, confirm with the Center Lead or line manager that the person still works there
   and still needs the role and center. Look especially at:
   - HQ Administrator, Technical Administrator and Auditor roles
   - accounts with no recent sign-in (`last_sign_in_at` empty or older than the quarter)
   - accounts whose role requires MFA but that have not enrolled (`mfa_required` and not
     `mfa_enrolled`)
   - roles without an end date that were meant to be temporary
3. Deactivate leavers, and end roles that are no longer needed (with the reason "access review
   <quarter>").
4. Review the break-glass grants of the quarter (`GET /break-glass`) and the station list (revoke
   stations that are no longer in use).
5. Record the review (date, reviewer, number of accounts checked, changes made) in the monthly service
   report ([docs/ops/service-report](../ops/service-report/README.md)).

## Decisions still open

These items are configured with proposed values and marked **BKL-pending**. They are not decisions;
see [docs/ops](../ops/README.md#status-of-decisions-this-handbook-depends-on) for the full list.

| Question                            | Where it shows                                    | Reference      |
| ----------------------------------- | ------------------------------------------------- | -------------- |
| Role set and permissions            | Roles table above                                 | OQ-012, OQ-037 |
| Code format of the cards            | `scan_pattern`                                    | OQ-001         |
| Multi-visit policy                  | `multi_visit_policy`                              | OQ-018         |
| Incomplete visits in monthly counts | `summary_incomplete_counts_as_attended`           | OQ-020         |
| Confirmation mode on the station    | `confirmation_mode`, `allowed_confirmation_modes` | OQ-021         |
| Retention periods                   | `retention_*`, `retention_purge_enabled`          | OQ-016         |
| Class hours and maintenance windows | `class_hours`, `station_update_from` / `_to`      | OQ-017, OQ-054 |
| Consent gate                        | `consent_gate`                                    | FR-114         |
