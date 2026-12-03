# Endpoint guides

One guide per API module. Each operation is listed as `` `METHOD /path` `` with the path relative to
`/api/v1` (probes are absolute). For every operation the guide gives **who may call it** (permission
from `packages/contracts/src/permissions.ts`, checked at the center of the object), what it does and the
errors a client must handle. Field-level detail is in the [generated reference](../reference.md).

| Guide                                                  | Operations                                                                              | Module code                  |
| ------------------------------------------------------ | --------------------------------------------------------------------------------------- | ---------------------------- |
| [Health and operations](ops.md)                        | probes, version, status, metrics, fleet, latency, availability                          | `core/health`, `modules/ops` |
| [Access](access.md)                                    | sign-in, MFA, password, users, roles, break-glass                                       | `modules/access`             |
| [Centers and settings](centers.md)                     | centers, programs, center and global settings                                           | `modules/centers`            |
| [Students and imports](students.md)                    | students, enrollments, transfer, merge, imports                                         | `modules/students`           |
| [Codes](credentials.md)                                | student codes (credentials), lookup                                                     | `modules/credentials`        |
| [Stations](devices.md)                                 | enrolment, station administration, heartbeat, roster                                    | `modules/devices`            |
| [Attendance](attendance.md)                            | scans, present list, sessions, unresolved visits, scan log, test card, integrity checks | `modules/attendance`         |
| [Live presence](live.md)                               | stream, Today, activity, needs attention                                                | `modules/live`, `core/live`  |
| [Corrections](corrections.md)                          | corrections and approvals, reporting periods, paper back-entry                          | `modules/corrections`        |
| [History, reports and exports](history-and-exports.md) | history, reports, monthly summaries, exports                                            | `modules/reporting`          |
| [Audit](audit.md)                                      | audit log, export, chain verification, digests                                          | `modules/audit`              |
| [Privacy](privacy.md)                                  | data-subject requests, consent report, retention                                        | `modules/privacy`            |

## Reading the tables

- **Who** names a permission. "Any of" means one of the listed permissions is enough. Center-scoped
  permissions apply only at the caller's centers; an object at another center answers 404.
- **MFA** means the permission is MFA-flagged: a session without a verified second factor gets 401
  `mfa_step_up_required`.
- **Station** marks the three routes that accept only a station credential. Every other `/api/v1` route
  refuses a station credential with 403 `device_not_allowed`.
- Every state-changing operation writes an `audit_event` in the same transaction and needs
  `X-CSRF-Token` (staff). Errors common to every route (401, 403 `csrf`, 404 out of scope, 400
  validation, 429) are not repeated per row.
