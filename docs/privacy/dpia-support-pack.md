# DPIA support pack

> **DRAFT for BKL and counsel.** This pack gives the factual inputs for the Privacy and Child Data
> Protection Impact Assessment (DOC-050): what the built system stores, why, for how long and who
> can see it. It does not assess legality and does not replace the DPIA sign-off (DOC-050 s.19).

Sources: database migrations `apps/api/migrations/0002`-`0100`; settings
`packages/contracts/src/settings.ts`; retention policies `apps/api/src/modules/privacy/policies.ts`;
permissions `packages/contracts/src/permissions.ts`; station storage
`apps/web/src/station/storage/types.ts`. Facts were read from the code on 2026-12-03.

## 1. Processing in one paragraph

A child shows an opaque code to a fixed scanner. The station records a scan event; the central
service turns events into arrivals, departures and visits; center staff see who is present in
their own center, correct records with a reason, and export a monthly per-student summary used to
fill the AB Report by hand. Every change is recorded in an append-only audit log. Phase one does
not connect to IMS or any other system. Not purposes (DOC-050 s.4): profiling, ranking or
marketing; automated decisions about a child; parent notifications; confirming safe pick-up.

## 2. Data not collected (SEC-039, DEC-016)

No photographs, video, face, fingerprint or other biometrics; no date of birth; no guardian name
or contact details; no address; no national ID numbers; no health, fee or grade data; no
geolocation; no third-party analytics or tracking. The student form says: "Only the details below
are kept. Nothing else about the child is recorded." Adding a field needs a change request and a
DPIA review (`docs/product/change-control.md`).

## 3. Data inventory (central database)

Children's personal data:

| Table                                                         | Personal data held                                                                                                                                                              | Purpose                                                                 | Retention (as configured)                                                                                         |
| ------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `student`                                                     | Full name, name in the other script, short display name (max 20), optional BKL student number, status and inactive reason, consent reference (max 80, free text), anonymised-at | Identify the student for staff; short name for the station confirmation | Kept while attendance exists; anonymised on an approved erasure request (section 6)                               |
| `student_center_assignment`, `program_enrollment`             | Student to center and program links with dates                                                                                                                                  | Center scoping; per-program reporting later                             | As student                                                                                                        |
| `scan_credential`                                             | Code as keyed hash, encrypted value (AES), masked value (max 8 visible characters); status                                                                                      | Recognise a scan; staff see masked codes only (Center Lead may reveal)  | As student; revoked on anonymisation                                                                              |
| `credential_assignment`                                       | Code to student links with dates                                                                                                                                                | Pairing by student                                                      | As student                                                                                                        |
| `external_identifier`                                         | External IDs (dormant, empty in phase one)                                                                                                                                      | Future integration                                                      | -                                                                                                                 |
| `raw_scan_event`                                              | Student ID (if resolved), masked value, value hash, device and server times, outcome                                                                                            | Evidence of every scan                                                  | Accepted scans: as attendance. Rejected scans: `retention_rejected_scans_days` 90 days _(provisional)_            |
| `attendance_event`, `attendance_session`                      | Student ID, arrival and departure times, source, flags                                                                                                                          | Attendance record, present list, durations                              | `retention_attendance_years` 3 years _(provisional; counted only, no purge until archive decision CNF-27/OQ-016)_ |
| `correction`, `correction_approval`, `correction_application` | Before/after values (times, student IDs), reason, note (10-200), actor, approver                                                                                                | Authorised correction with original preserved                           | As attendance                                                                                                     |
| `paper_incident`, `paper_entry_decision`                      | Paper sheet number, rows as entered (student ID, times), decisions                                                                                                              | Paper fallback back-entry                                               | As attendance; the paper sheet itself: 3 months proposed (DOC-050 s.14)                                           |
| `monthly_summary` (+ runs, checks)                            | Per-student attended days, visits, total time                                                                                                                                   | AB Report aid                                                           | As attendance                                                                                                     |
| `scan_reinterpretation`                                       | Student ID, business date, scan and event IDs, previous and new outcome (written when a late offline scan changes how earlier scans of the same child are read)                 | Evidence that a replay changed an outcome; never edited (trigger)       | As attendance                                                                                                     |
| `attendance_integrity_check`                                  | Per center and day: counts and up to 200 mismatching session and event IDs (no names)                                                                                           | Nightly rebuild-and-compare and station reconciliation                  | Not set separately _(follows attendance)_                                                                         |
| `roster_entry`, `roster_snapshot`                             | Code hash, student ID, short display name per center                                                                                                                            | Station offline recognition                                             | Replaced on each roster version                                                                                   |
| `attention_item`                                              | Student or code reference, detail, staff note                                                                                                                                   | Staff follow-up of problems                                             | Operational; resolved items kept with attendance _(no separate period set)_                                       |
| `live_feed`                                                   | Masked events for live screens                                                                                                                                                  | Live updates                                                            | `live_feed_retention_h` 24 hours (purged hourly)                                                                  |
| `privacy_request`                                             | Student ID, type, requester category, reference (no contact details), dates, outcome, counsel reference                                                                         | Data-subject request log                                                | Not set _(BKL/counsel to decide)_                                                                                 |
| `center_test_card`                                            | Test code as keyed hash, encrypted value and masked value (not personal data; listed because it shares the credential protections)                                              | Station readiness                                                       | Retired when a new card is issued                                                                                 |
| `import_batch`                                                | File name, file hash, row report                                                                                                                                                | Reversible imports                                                      | Not set separately _(follows audit)_                                                                              |

Staff personal data:

| Table                       | Personal data held                                                                                                           | Purpose                            | Retention                                                                                                 |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `staff_user`                | Login, display name, language, password hash (Argon2id), encrypted MFA secret, sign-in times, failed-attempt count, lock-out | Accounts and security              | While the account exists; deactivated accounts kept for the audit trail                                   |
| `role_assignment`           | Role, center, dates, granted by                                                                                              | Access control                     | As account                                                                                                |
| `staff_session`             | IP address, user agent, session times                                                                                        | Session security                   | 90 days after the session ends (fixed in code)                                                            |
| `login_attempt`             | Login (normalised), IP address, time, result                                                                                 | Lock-out and abuse detection       | 90 days (fixed in code); sign-ins also in the audit log                                                   |
| `break_glass_grant`         | Technical admin, reason, ticket, times                                                                                       | Emergency access, reported to BKL  | As audit                                                                                                  |
| `reporting_period`          | Center month lock state; staff user IDs of who locked and unlocked it, with times                                            | Month lock for the AB Report       | As attendance                                                                                             |
| `audit_event`               | Actor, action, object IDs, before/after summaries, reason, IP or device, hash chain                                          | Accountability and tamper evidence | `retention_audit_years` 5 years, never shorter than attendance _(provisional)_                            |
| `export_log`, `export_file` | Who exported which report with which filters; the encrypted file                                                             | Export accountability; download    | Log: `retention_export_log_days` 365 days. File: deleted when the link expires (`export_link_ttl_h` 24 h) |

Technical data without personal data: `device` (station name, last seen, versions, clock offset),
`station_status_log` (heartbeats; `retention_station_log_days` 90 days), `idempotency_key`
(`idempotency_ttl_h` 48 h), `job`, `retention_run`, `configuration`, `center`, `program`,
`monthly_summary_run` and `monthly_summary_check` (per-center run and check totals),
`roster_secret` (per-center salt for the roster code hashes; a secret, never sent in clear),
`roster_version`, `audit_chain_head` and `audit_digest` (hash-chain state and daily digests),
`key_rotation_run` (re-key runs: HMAC-derived key ids, targets, counts and cursors; owner-only,
never a key, hash or code value).

This inventory was checked against every `CREATE TABLE` in `apps/api/migrations/` on 2026-12-03.
A new migration that adds a table must add it here (change-control checklist).

Audit summaries are designed to carry IDs and flags rather than names (for example the
student-created event records `has_consent_reference`, not the reference). A full review of every
audit payload for names is evidence item E-12 in `evidence-pack.md`.

## 4. Data on the station PC (SEC-025, R-P09)

| Store (browser IndexedDB on the station PC) | Content                                                                                                                     | Kept                               |
| ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| Outbox                                      | Each scan: event ID, times, **raw scanned code value** (needed to resend), provisional and server outcome, local student ID | Until sent, then 7 days for resend |
| Roster cache                                | Code hash, student ID and **short display name** for the center's active codes                                              | Until the next roster version      |
| Identity                                    | Station ID, center ID, station credential                                                                                   | Until the station is removed       |
| Staff PIN                                   | PBKDF2 hash only                                                                                                            | Until changed                      |
| Diagnostics                                 | Last 20 outcomes, no names, no values                                                                                       | Rolling                            |

**Deviation from DOC-050 R-P09 for counsel and BKL attention:** DOC-050 assumes "the station
queue holds codes and times, not names" and an encrypted local cache if an offline roster is used.
The built station keeps short display names in its roster cache and raw code values in its outbox,
and neither is encrypted by the application. The mitigations relied on are: separate non-admin
kiosk OS account (SEC-001), full-disk encryption of the station PC (SEC-025, P1P), remote revoke
of the station credential, opaque codes that reveal nothing about the child (DEC-017), and the
7-day limit after sending. BKL must accept this or ask for a change (application-level encryption
of the station stores would be a change request). PCs without disk encryption are recorded as
deviations on the hardening checklist.

## 5. Purposes and lawful basis

| Purpose                                                 | Data                                   | Lawful basis                                                                      |
| ------------------------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------- |
| Record arrival and departure; show staff who is present | Student, credential, scans, attendance | **For counsel** (DOC-050 s.18 Q2: guardian consent under s.9 vs tuition contract) |
| Stay duration and history                               | Attendance, corrections                | **For counsel**                                                                   |
| Monthly AB Report aid                                   | Monthly summary, exports               | **For counsel**                                                                   |
| Corrections with audit trail                            | Corrections, audit                     | **For counsel**                                                                   |
| Security and accountability of staff actions            | Staff data, sessions, audit            | **For counsel**                                                                   |

This pack does not state a lawful basis. Counsel questions are listed in DOC-050 s.18 and tracked
in `evidence-pack.md`.

## 6. Data-subject rights as built

See `data-subject-requests.md`. In short: requests are logged with a due date (30 days,
`dsr_response_days`, provisional); access produces a logged machine-readable export; correction
uses the normal student, code and correction screens; erasure is an irreversible anonymisation
after counsel's approval reference: names become `ANON-<8 hex>`, the BKL number and consent
reference are removed, codes are revoked, enrollments end, and attendance is kept under the
internal ID. Backups age out on their own cycle (35 daily, 12 weekly, 12 monthly, provisional).
Whether anonymisation satisfies erasure is counsel question 6.

## 7. Access by role

| Role                    | Children's names and attendance                                          | Codes              | Exports                 | Audit      | Privacy requests              |
| ----------------------- | ------------------------------------------------------------------------ | ------------------ | ----------------------- | ---------- | ----------------------------- |
| Center Staff            | Own center; history 30 days                                              | Masked             | No                      | No         | No                            |
| Center Lead             | Own center                                                               | Masked; may reveal | Own center, MFA, logged | Own center | No                            |
| HQ Viewer               | No (aggregate figures only)                                              | No                 | No                      | No         | No                            |
| HQ Administrator        | All centers                                                              | Masked; may reveal | MFA, logged             | All        | Yes (`privacy.manage`, MFA)   |
| Technical Administrator | No personal data; break-glass up to 120 min with reason, reported to BKL | No                 | No                      | No         | Retention runs (`ops.manage`) |
| Auditor                 | Read-only audit                                                          | No                 | No                      | Yes        | No                            |
| Station                 | Own center roster (code hash, short name)                                | Hash only          | No                      | No         | No                            |

Center isolation is enforced in the server and by PostgreSQL row-level security; a record of
another center answers "not found" (404). Present-list exposure controls (SEC-043): staff screens
only, own center only, screens facing away from the entrance, sign-out and idle lock, printed
reports carry a warning and signature line.

## 8. Retention as configured

From `GET /api/v1/privacy/retention-policies` (`apps/api/src/modules/privacy/policies.ts`). Purge
is **off** (`retention_purge_enabled` false) until BKL sets the periods (OQ-016); the jobs report
what they would remove.

| Policy             | Data                                           | Period                             | Mode                                 |
| ------------------ | ---------------------------------------------- | ---------------------------------- | ------------------------------------ |
| rejected_scans     | Scans other than arrival/departure             | 90 days                            | Report until purge enabled           |
| audit_events       | Oldest part of the audit chain                 | max(5, attendance years) = 5 years | Report until purge enabled           |
| station_status_log | Heartbeats, readiness history                  | 90 days                            | Report until purge enabled           |
| export_log         | Export and access log                          | 365 days                           | Report until purge enabled           |
| attendance_archive | Events, visits, corrections, monthly summaries | 3 years                            | Counted only (archive decision open) |
| live_feed          | Live replay                                    | 24 hours                           | Purged hourly                        |
| idempotency_keys   | Idempotency keys                               | 48 hours                           | Purged hourly                        |
| staff_sessions     | Ended sessions                                 | 90 days                            | Purged                               |
| login_attempts     | Sign-in attempts                               | 90 days                            | Purged                               |

Not in the system and therefore not covered by these jobs: paper sheets (center procedure), backups
(infrastructure policy), downloaded export files on staff computers (staff guidance).

## 9. Risk notes for DOC-050 s.12

| DOC-050 risk                 | What the built system does                                                            | Open point                               |
| ---------------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------- |
| R-P01 present list exposure  | Staff screens only, own center, 404 for other centers; freshness label; idle sign-out | Physical placement is a center procedure |
| R-P02 child screen           | Families + optional short name for 3 s; no times, codes, counts; amber not red        | OQ-021 confirmation mode                 |
| R-P05 retention              | Configurable periods; purge off                                                       | OQ-016                                   |
| R-P07 export leakage         | Separate permission, MFA, logged, expiring files, warning text                        | Residual Medium (accepted by BKL?)       |
| R-P09 stolen station PC      | See section 4 (deviation)                                                             | BKL acceptance                           |
| R-P10 hosting abroad         | No production environment                                                             | OQ-031, counsel                          |
| R-P11 departure as pick-up   | Wording avoids pick-up meaning; notice draft says so                                  | OQ-040                                   |
| R-P12 monitoring/profiling   | No individual analytics, rankings or tracking                                         | OQ-030, counsel                          |
| R-P13 consent                | Consent reference field, optional gate (off), consent report                          | OQ-029, counsel                          |
| R-P14 erasure vs append-only | Anonymisation with counsel reference                                                  | Counsel Q6                               |
| R-P15 names in logs          | Masked codes; IDs in logs; problem responses without stack traces                     | E-12 log review                          |
