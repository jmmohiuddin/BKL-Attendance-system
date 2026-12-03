# API conventions

Requirements: API-002, API-004, API-008, API-011, API-017, API-018, FR-053. Code:
`apps/api/src/core/http/`, `apps/api/src/core/errors/`, `apps/api/src/core/idempotency/store.ts`,
`packages/contracts/src/problems.ts`, `packages/contracts/src/common.ts`.

## Requests and responses

| Topic             | Rule                                                                                                                                                                                                                                                    |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Media type        | Request and response bodies are `application/json` (UTF-8). Other content types are refused with 415. Exceptions: SSE (`text/event-stream`), Prometheus metrics (`text/plain`), file downloads (CSV/XLSX). Imports send the file as base64 inside JSON. |
| Field names       | `snake_case`. Identifiers are UUIDs (UUIDv7 for scans and events), never worksheet codes or IMS numbers.                                                                                                                                                |
| Strict validation | Request bodies are strict objects: an **unknown field is an error** (400 `validation-error`), as are wrong types, values outside the documented limits and control characters in scanned values (API-018). Query strings are validated the same way.    |
| Body size         | 1 MiB per JSON request (a batch of 100 scans fits easily); the two import routes accept up to the import file limit (5 MiB decoded). Larger bodies get 413 `payload-too-large`.                                                                         |
| Instants          | ISO-8601 with offset, for example `2026-12-03T16:05:00+06:00` or `...Z`. Stored in UTC.                                                                                                                                                                 |
| Dates and months  | `YYYY-MM-DD` and `YYYY-MM`. A business (attendance) date is the center's local date of the arrival (`time_zone`, default `Asia/Dhaka`).                                                                                                                 |
| Durations         | Stored in seconds; shown as whole minutes rounded down. Totals sum seconds and round once (`so_far_min`, summary minutes).                                                                                                                              |
| Names             | Bangla and English names are stored as written; search matches either script.                                                                                                                                                                           |
| Masking           | Scanned values and code values are masked (last 3 characters) in every response except the explicit reveal (`credentials.reveal`). Audit summaries never contain codes, secrets or tokens.                                                              |

## Pagination (API-008)

List endpoints return:

```json
{ "items": [], "next_cursor": null }
```

- `limit`: default 50, maximum 200 (some screens use lower maxima; see the reference).
- `cursor`: opaque, base64url. Pass `next_cursor` back unchanged; `null` means the last page. A cursor
  that cannot be decoded is 400 `validation-error` at `query.cursor`.
- Order is stable: by the documented sort key (for example `occurred_at`, `created_at`) and then by id,
  so rows inserted while paging are neither skipped nor repeated.

## Idempotency (API-004, VR-08)

| Route                      | Header                                                                                                                    |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `POST /api/v1/scans`       | **Required.** Single scan: the scan's `event_id`. Batch: a batch id; each envelope is deduplicated by its own `event_id`. |
| `POST /api/v1/corrections` | Optional. A retry with the same key returns the first result.                                                             |

Keys are 1-128 characters of `A-Z a-z 0-9 . _ : -`, scoped to the caller (device or user), and kept for
`idempotency_ttl_h` hours (default 48, allowed 24-72).

| Situation                                  | Answer                                                           |
| ------------------------------------------ | ---------------------------------------------------------------- |
| Missing or malformed key                   | 400 `idempotency-key-required`                                   |
| Same key, same payload, first request done | The stored first response is replayed; nothing new is written    |
| Same key, different payload                | 422 `idempotency-key-mismatch` (for scans also an alert, FR-024) |
| Same key, first request still running      | 409 `request-in-progress`: retry later with the same key         |

The fingerprint is a SHA-256 of the canonical JSON body, so key order and whitespace do not matter.

## Optimistic locking (FR-053)

Mutable resources (centers, students, enrollments, users, devices, sessions, reporting periods, import
batches, privacy requests) carry an integer `version`. A change must name the version it was based on,
either as `If-Match: <version>` (`PATCH /students/{id}`, `PATCH /devices/{id}`) or as `version` in the
body. Settings use `expected_config_version`.

- Stale version: 409 `conflict`, `code: "version_mismatch"`. Reload, show the user what changed, retry.
- Missing version where it is required: 400 `validation-error` (devices: `code: "version_required"`).

## Rate limits (API-011, SEC-017)

Per process, per minute, keyed by the authenticated principal (user or device) or, for anonymous
requests, by the client address (`TRUST_PROXY` must be set behind a proxy so the real address is used):

| Caller                                                                              | Limit per minute |
| ----------------------------------------------------------------------------------- | ---------------- |
| Signed-in staff user                                                                | 600              |
| Station (device)                                                                    | 600              |
| Anonymous                                                                           | 120              |
| Sign-in, MFA verify/confirm, password change, pairing-code redemption (per address) | 20               |

Health, readiness and metrics routes are not rate limited. Exceeding a limit returns 429
`rate-limited` with `Retry-After` (seconds). Account lockout is separate (see
[authentication](authentication.md#passwords-and-lockout-fr-076-sec-012)). An edge or WAF limit in front
of the service is the outer layer (SEC-023).

## Response headers

| Header                                                                                                                                             | Meaning                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `x-request-id`                                                                                                                                     | Request id; also in every log line and in `request_id` of problems. Quote it in tickets. |
| `cache-control: no-store`                                                                                                                          | On every `/api/` response unless the route sets its own                                  |
| `Content-Security-Policy`, `Strict-Transport-Security`, `X-Frame-Options: DENY`, `Referrer-Policy: no-referrer`, `X-Content-Type-Options: nosniff` | Security headers (helmet, SEC-008, SEC-021)                                              |
| `Retry-After`                                                                                                                                      | On 429 (and on 503 where the platform sets it)                                           |

## Problem details (API-002)

Every error is `application/problem+json` (RFC 9457). There are no stack traces or SQL text in
responses. Shape (`problemSchema` in `packages/contracts/src/problems.ts`):

| Member       | Meaning                                                                                       |
| ------------ | --------------------------------------------------------------------------------------------- |
| `type`       | `<BASE_URL>/problems/<slug>`; clients switch on the slug, never on `title`                    |
| `title`      | Stable English title of the slug                                                              |
| `status`     | HTTP status                                                                                   |
| `detail`     | Optional human-readable detail for this occurrence                                            |
| `instance`   | Optional request path                                                                         |
| `request_id` | Same as the `x-request-id` header                                                             |
| `code`       | Optional machine-readable sub-code (for example `csrf`, `account_locked`, `version_mismatch`) |
| `errors`     | Optional field errors `[{path, message, code?}]`, `path` like `body.note` or `query.cursor`   |
| `display`    | Station only: `{family}` the child screen shows (`ask_teacher` for an unknown code)           |

<!-- example: problem -->

```json
{
  "type": "https://attendance.example.org/problems/validation-error",
  "title": "The request is not valid",
  "status": 400,
  "request_id": "req-01JEXAMPLE",
  "errors": [
    { "path": "body.note", "message": "Too small: expected string to have >=10 characters" }
  ]
}
```

<!-- example: problem -->

```json
{
  "type": "https://attendance.example.org/problems/conflict",
  "title": "The resource was changed or is in a conflicting state",
  "status": 409,
  "detail": "Version mismatch: expected 3, current 4",
  "request_id": "req-01JEXAMPLE",
  "code": "version_mismatch"
}
```

### Problem catalogue

The slugs below are the complete catalogue (`PROBLEM_CATALOGUE`). The documentation gate fails if a slug
is added to the code but not to this table.

| Slug                       | Status    | Title                                                     | What the client should do                                                                                                    |
| -------------------------- | --------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `validation-error`         | 400 / 422 | The request is not valid                                  | Fix the input (see `errors`) and try again. 422 when the input is well-formed but breaks a business rule                     |
| `unknown-credential`       | 422       | Code not recognised                                       | Station: show the Ask-teacher family                                                                                         |
| `idempotency-key-required` | 400       | Idempotency-Key header is required                        | Client bug: always send the event id as `Idempotency-Key`                                                                    |
| `idempotency-key-mismatch` | 422       | Idempotency-Key was already used with a different payload | Alert: never reuse an event id for different content                                                                         |
| `request-in-progress`      | 409       | The original request is still being processed             | Retry later with the same key                                                                                                |
| `unauthenticated`          | 401       | Sign-in required                                          | Sign in again (staff) or re-enrol (station); see `code`                                                                      |
| `mfa-required`             | 401       | Second-factor verification required                       | Complete MFA verification, enrolment or step-up; see `code`                                                                  |
| `forbidden`                | 403       | You do not have permission for this action                | None (or fix CSRF / password change, see `code`)                                                                             |
| `not-found`                | 404       | Not found                                                 | None. Also the answer for objects outside the caller's centers                                                               |
| `conflict`                 | 409       | The resource was changed or is in a conflicting state     | Reload and try again; see `code`                                                                                             |
| `period-locked`            | 409       | The reporting period is locked                            | Request approval for a change after reporting                                                                                |
| `rate-limited`             | 429       | Too many requests                                         | Back off and retry after `Retry-After`                                                                                       |
| `payload-too-large`        | 413       | The request body is too large                             | Send a smaller request                                                                                                       |
| `unsupported-media-type`   | 415       | Unsupported content type                                  | Send `application/json`                                                                                                      |
| `method-not-allowed`       | 405       | Method not allowed                                        | None                                                                                                                         |
| `station-outdated`         | 426       | This station version is no longer supported               | Station: keep the scans queued, apply the update, then send them (NFR-094; minimum version in setting `station_min_version`) |
| `server-error`             | 500       | Something went wrong on the server                        | Retry with backoff using the same idempotency key                                                                            |
| `service-unavailable`      | 503       | The service is temporarily unavailable                    | Retry with backoff using the same idempotency key                                                                            |

### Sub-codes

`code` refines a slug. Clients may rely on the codes below; new codes are additive (see
[governance](governance.md#versioning-api-009)).

| Area                  | Slug                        | Codes                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sessions              | `unauthenticated`           | `no_credentials`, `invalid_credentials`, `session_unknown`, `sign_out`, `idle_timeout`, `absolute_timeout`, `user_deactivated`, `password_changed`, `mfa_reset`, `role_changed`, `admin_revoked`, `malformed_authorization`                                                                                                                                                                                                      |
| Stations              | `unauthenticated`           | `device_unknown`, `device_revoked`, `device_not_enrolled`, `center_inactive`, `pairing_code_invalid`                                                                                                                                                                                                                                                                                                                             |
| MFA                   | `mfa-required`              | `mfa_verification_required`, `mfa_enrolment_required`, `mfa_step_up_required`                                                                                                                                                                                                                                                                                                                                                    |
| Access                | `forbidden`                 | `csrf`, `missing_permission`, `hq_scope_required`, `password_change_required`, `device_not_allowed`, `user_not_allowed`, `setting_not_editable`, `history_limit`, `approver_is_actor`, `approver_role_not_allowed`, `not_your_correction`, `unlock_requires_hq`                                                                                                                                                                  |
| Lockout               | `rate-limited`              | `account_locked`, `throttled`                                                                                                                                                                                                                                                                                                                                                                                                    |
| Concurrency and state | `conflict`                  | `version_mismatch`, `mfa_already_enrolled`, `mfa_not_pending`, `login_taken`, `center_code_taken`, `label_in_use`, `credential_value_in_use`, `approval_required`, `not_unresolved`, `session_open`, `already_locked`, `not_locked`, `already_decided`, `not_pending`, `incident_exists`, `incident_closed`, `batch_not_dry_run`, `batch_not_committed`, `privacy_request_duplicate`, `already_anonymised`, `possible_duplicate` |
| Business rules        | `validation-error` (422)    | `confirmation_required`, `outside_hq_limits`, `global_setting`, `consent_missing` (also as a field `errors[].code`), `file_mismatch`, `invalid_range`, `range_too_long`, `future_date`, `invalid_time_zone`, `pattern_incompatible`, import file codes (`csv_syntax`, `encoding_damaged`, `missing_column`, `unknown_column`, `duplicate_column`, `xlsx_invalid`, `multi_center_file`, `file_too_large`, `too_many_rows`)        |
| Exports               | `not-found`                 | `export_expired`                                                                                                                                                                                                                                                                                                                                                                                                                 |
| Availability          | `service-unavailable` (503) | `database_unavailable` (database refused, lost or never opened a connection; `Retry-After: 5`), `database_busy` (connection pool saturated; `Retry-After: 2`). Serialization failures and statement timeouts answer 503 with `Retry-After: 1` and no code                                                                                                                                                                        |

The list is maintained from the sources (`grep -rn "code" apps/api/src/modules`); the endpoint guides
name the codes each operation can return where they matter to a client.
