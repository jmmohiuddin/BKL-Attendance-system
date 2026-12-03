# Corrections, reporting periods and paper back-entry

Code: `apps/api/src/modules/corrections/`, contracts `packages/contracts/src/corrections.ts`, authority
rules `packages/domain/src/corrections.ts`. Requirements: FR-042 to FR-053, FR-090, FR-101, BR-ATT-025
to BR-ATT-027. Corrections never edit or delete the original records: they add new, linked events and
void or supersede old ones, so the original scans stay visible beside every correction.

Station credentials are refused on every route here (FR-101: no corrections at the station).

## Corrections

**Starting a correction** needs any of `corrections.create`, `corrections.propose` or
`attendance.manual_entry`. **Reading** needs any of `attendance.read`, `corrections.approve` or
`reports.read`. The authority matrix (BR-ATT-026) then decides per request:

| Actor        | Today / current month                                                        | Previous month   | Older or locked month |
| ------------ | ---------------------------------------------------------------------------- | ---------------- | --------------------- |
| Center Staff | manual arrival/departure of today; everything else is a proposal (`pending`) | proposal         | proposal              |
| Center Lead  | applied directly                                                             | applied directly | needs approval by HQ  |
| HQ Admin     | needs approval by a Center Lead or another HQ Administrator (`hq_initiated`) | same             | same                  |

| Operation                          | Who                         | What it does / notable errors                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /corrections`                | start permissions (above)   | Types `add_arrival`, `add_departure`, `convert_repeat`, `void`, `replace_time`, `move_student`, `reopen`, with `reason_code` and a `note` (10-200) where required. 201 with `approval_status` `not_required` (applied) or `pending`. Session targets need the session `version` (409 `version_mismatch`). `void`, `move_student` and time shifts over 60 min need `confirmed: true` (422 `confirmation_required`). Optional `Idempotency-Key`. |
| `GET /corrections`                 | read permissions            | Filters `center_id`, `status`, `student_id`, `session_id`, `type`, `from`, `to`, `self_approved`, `changed_after_reporting`; oldest first.                                                                                                                                                                                                                                                                                                     |
| `GET /corrections/{id}`            | read permissions            | One correction with approval and application. Center Staff outside `staff_history_days`: 403 `history_limit`.                                                                                                                                                                                                                                                                                                                                  |
| `POST /corrections/{id}/approval`  | `corrections.approve` (MFA) | Applies a pending correction. The approver must be a different person with an allowed role (403 `approver_is_actor`, `approver_role_not_allowed`); a single-staff center may self-approve with a note. 409 `not_pending`, `already_decided`.                                                                                                                                                                                                   |
| `POST /corrections/{id}/rejection` | `corrections.approve` (MFA) | `{note}`; nothing is applied.                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `POST /corrections/{id}/reversal`  | start permissions           | Reverses an applied correction with a new, linked correction (BR-ATT-025) `{reason_code, note?, confirmed?, version}`. 409 `not_applied`, `not_reversible`.                                                                                                                                                                                                                                                                                    |
| `POST /corrections/{id}/undo`      | the actor only              | Undo a routine correction within `correction_undo_s` (default 10 s, FR-052). 403 `not_your_correction`.                                                                                                                                                                                                                                                                                                                                        |

<!-- example: POST /api/v1/corrections request -->

```json
{
  "type": "add_departure",
  "session_id": "0193f2b4-1c2d-7e3f-8a4b-5c6d7e8f9a0b",
  "departure_time": "2026-12-03T17:40:00+06:00",
  "version": 2,
  "reason_code": "missed_scan",
  "note": "Child left with parent, forgot to scan"
}
```

## Reporting periods (BR-ATT-027, FR-051, FR-090)

| Operation                                             | Who                     | What it does / notable errors                                                                                                                   |
| ----------------------------------------------------- | ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /reporting-periods`                              | `periods.read`          | Months of a center (`center_id` required), newest first, with lock state and the lock reminder (from `period_lock_reminder_day`).               |
| `POST /centers/{id}/reporting-periods/{month}/lock`   | `periods.lock`          | `{version, note?}`. Only an ended month. Later corrections to it need approval and are flagged "changed after reporting". 409 `already_locked`. |
| `POST /centers/{id}/reporting-periods/{month}/unlock` | `periods.lock`, HQ only | `{version, note (≥ 10)}`. A Center Lead gets 403 `unlock_requires_hq`; 409 `not_locked`.                                                        |
| `GET /reporting-periods/changes`                      | `reports.read`          | Corrections applied to a locked month (`center_id`, `month` required).                                                                          |

## Paper back-entry (FR-047 to FR-050)

When a station cannot be used, the center records attendance on the paper sheet (DOC-027) and enters it
later against a registered incident.

| Operation                            | Who               | What it does / notable errors                                                                                                                                                                                                                                                                                  |
| ------------------------------------ | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /centers/{id}/paper-incidents` | start permissions | Register an incident `{incident_ref, business_date, note?}`. 409 `incident_exists`.                                                                                                                                                                                                                            |
| `GET /centers/{id}/paper-incidents`  | read permissions  | Incidents of a center; filter `status`.                                                                                                                                                                                                                                                                        |
| `GET /paper-incidents/{id}`          | read permissions  | One incident with its rows.                                                                                                                                                                                                                                                                                    |
| `POST /paper-incidents/{id}/entries` | start permissions | Up to 100 sheet rows `{row_ref, student_id, arrival_time, departure_time?}`; `dry_run: true` previews. Each row is its own transaction. A row matching an existing record answers `needs_decision` until `decision: keep` or `correct`; a row entered before answers `already_entered`. 409 `incident_closed`. |
| `POST /paper-incidents/{id}/closure` | start permissions | Close once every row is entered `{version}`.                                                                                                                                                                                                                                                                   |
