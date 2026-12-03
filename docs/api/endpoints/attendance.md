# Attendance

Code: `apps/api/src/modules/attendance/`, rules engine `packages/domain/src/interpret.ts`, contracts
`packages/contracts/src/attendance.ts` and `station.ts`. Requirements: FR-001 to FR-033, FR-054 to
FR-056, FR-081, NFR-025, NFR-029, BR-ATT-001 to BR-ATT-036.

One scan is one database transaction: raw ledger row (`raw_scan_event`, never updated or deleted),
interpretation, attendance event, session open or close, outbox row, live-feed event and audit event
commit together (IMP-010). The station shows "recorded" only after the server confirmed the commit.

| Operation                             | Who                    | What it does / notable errors                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /scans`                         | **station** only       | One envelope or `{batch: [...]}` of up to 100. `Idempotency-Key` required. Returns the outcome and the child-screen display family (no times, ids or durations on the child screen). A reused `event_id` with different content is 422 `idempotency-key-mismatch` and raises an alert. See [station integration](../station-integration.md#scans).                                                                                                  |
| `GET /centers/{id}/present`           | `today.view`           | Who is in the center now: Open sessions of today with arrival time, minutes so far, source and flags.                                                                                                                                                                                                                                                                                                                                               |
| `GET /centers/{id}/sessions`          | `attendance.read`      | Sessions of one attendance day (`date`, default today), filter `state` (`open`, `closed`, `incomplete`, `voided`), `student_id`.                                                                                                                                                                                                                                                                                                                    |
| `GET /sessions/{id}`                  | `attendance.read`      | One session with `version`.                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `GET /centers/{id}/unresolved-visits` | `attendance.day_close` | Visits that need staff review (Incomplete, Needs review, Presence uncertain), oldest first.                                                                                                                                                                                                                                                                                                                                                         |
| `POST /sessions/{id}/resolution`      | `attendance.day_close` | `Body `resolution` (`departure_known`, `departure_unknown`, `void`or`confirm`), `departure_time?`, `reason_code`, `note?`, `source?`, `version``. `departure_known`/`departure_unknown` also close a plain Open visit. 409 `not_unresolved` (confirm/void of a normal visit), `approval_required` (the change needs approval, for example in a locked month or by role: propose it as a correction), `version_mismatch`; 403 `role_cannot_correct`. |
| `GET /centers/{id}/scans`             | `attendance.read`      | Raw scan log of one day with masked values and staff-facing reasons; filter `outcome`.                                                                                                                                                                                                                                                                                                                                                              |
| `GET /centers/{id}/test-card`         | `devices.manage`       | The center's current reserved test card (for printing).                                                                                                                                                                                                                                                                                                                                                                                             |
| `POST /centers/{id}/test-card`        | `devices.manage`       | Issue a new test card; the previous one stops working at once. 400/422 `validation-error` `test_card_pattern_unsatisfiable` when the scan pattern allows no test value.                                                                                                                                                                                                                                                                             |
| `GET /centers/{id}/integrity-checks`  | `ops.read`             | Results of the daily checks run after day close for `date`: station sequence reconciliation and session rebuild-and-compare (NFR-029, OPS-021).                                                                                                                                                                                                                                                                                                     |

## Scan outcomes

| `outcome`           | Display family | Meaning                                                                                              |
| ------------------- | -------------- | ---------------------------------------------------------------------------------------------------- |
| `arrival`           | `youre_in`     | Session opened                                                                                       |
| `departure`         | `goodbye`      | Session closed                                                                                       |
| `ignored_repeat`    | `already_done` | Inside a guard window, or a readiness check with the test card (`readiness_check: true`)             |
| `checked_out_today` | `ask_teacher`  | Already left today and the multi-visit policy does not allow another visit                           |
| `unknown`           | `ask_teacher`  | Code not recognised                                                                                  |
| `revoked`           | `ask_teacher`  | Code revoked                                                                                         |
| `inactive`          | `ask_teacher`  | Student or code not active, or consent missing while `consent_gate` is on (reason `consent_missing`) |
| `other_center`      | `ask_teacher`  | Student belongs to another center                                                                    |
| `suppressed`        | `already_done` | Station-side debounce suppressed a read; logged only (`provisional_outcome: "suppressed"`)           |
| `error`             | `ask_teacher`  | The scan could not be processed                                                                      |

The station additionally has a local `not_saved` family for scans it could not store.

## Day close

At each center's `day_close_local` (default 00:00 Asia/Dhaka) the `attendance.day_close` job turns every
Open session of the closed day into Incomplete / Needs review, "departure not recorded"; it never
invents a departure (BR-ATT-015). It then runs the integrity checks. The `attendance.presence_sweep`
job (every 5 minutes) flags long stays (`long_stay_min`) as Presence uncertain and closes any day the
day-close job missed. See the [day-close runbook](../../runbooks/README.md#day-close-did-not-run-or-failed).
