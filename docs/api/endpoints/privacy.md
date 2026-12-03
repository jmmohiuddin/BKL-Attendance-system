# Privacy and retention

Code: `apps/api/src/modules/privacy/`, contracts `packages/contracts/src/privacy.ts`. Requirements:
FR-113, FR-114, NFR-057, NFR-060, NFR-061, OPS-027, DATA-019, SEC-037.

Data-subject request routes need `privacy.manage` (HQ Administrator, MFA). An unknown request, or one
for a student outside the caller's scope, is 404.

| Operation                                   | Who                                   | What it does / notable errors                                                                                                                                                                                                                                                                                      |
| ------------------------------------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POST /privacy-requests`                    | `privacy.manage` (MFA)                | Register a request `{student_id, type: access, rectification or erasure; requester: guardian, student, authority or other; request_reference; received_at?; note?}`. Due date = received + `dsr_response_days` (30). A duplicate student + type + reference (case-insensitive) is 409 `privacy_request_duplicate`. |
| `GET /privacy-requests`                     | `privacy.manage` (MFA)                | Request log with due dates; filters `status`, `type`, `student_id`, `center_id`, `overdue=true`.                                                                                                                                                                                                                   |
| `GET /privacy-requests/{id}`                | `privacy.manage` (MFA)                | One request with `version`.                                                                                                                                                                                                                                                                                        |
| `POST /privacy-requests/{id}/access-export` | `privacy.manage` (MFA)                | Produce the access copy of the student (all personal data including external identifiers) as JSON. Logged in `export_log` with its SHA-256 and audited. 409 `not_access_request`.                                                                                                                                  |
| `POST /privacy-requests/{id}/completion`    | `privacy.manage` (MFA)                | `{outcome: exported, rectified or no_change; outcome_note?; version}`. 409 `request_closed`.                                                                                                                                                                                                                       |
| `POST /privacy-requests/{id}/rejection`     | `privacy.manage` (MFA)                | Refuse with written reasons `{outcome_note, version}`.                                                                                                                                                                                                                                                             |
| `POST /privacy-requests/{id}/anonymisation` | `privacy.manage` (MFA)                | For an approved erasure request: `{counsel_reference, confirm_student_id, version}` removes names and personal fields and keeps the id, so attendance totals stay correct. 409 `not_erasure_request`, `already_anonymised`.                                                                                        |
| `GET /privacy/consent-report`               | `students.read`                       | Per center: how many students lack a consent reference (counts only; the list is `GET /students?consent_missing=true`).                                                                                                                                                                                            |
| `GET /privacy/retention-policies`           | any of `privacy.manage`, `ops.read`   | Configured retention periods (`retention_*` settings), whether purging is enabled, and the last runs.                                                                                                                                                                                                              |
| `GET /privacy/retention-runs`               | any of `privacy.manage`, `ops.read`   | Retention job reports; filters `policy`, `from`.                                                                                                                                                                                                                                                                   |
| `POST /privacy/retention-runs`              | any of `privacy.manage`, `ops.manage` | Queue a run now `{mode: report or purge}` → 202 `{job_id, mode, queued}`. `purge` is downgraded to `report` while `retention_purge_enabled` is false.                                                                                                                                                              |

<!-- example: POST /api/v1/privacy-requests request -->

```json
{
  "student_id": "0193f2d0-4b5c-7d6e-8f70-8192a3b4c5d6",
  "type": "access",
  "requester": "guardian",
  "request_reference": "DSR-2026-007",
  "received_at": "2026-12-01T11:00:00+06:00"
}
```

<!-- example: POST /api/v1/privacy/retention-runs response 202 -->

```json
{ "job_id": 5121, "mode": "report", "queued": true }
```
