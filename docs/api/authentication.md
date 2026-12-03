# Authentication and authorization

Requirements: API-005, API-006, API-007, FR-071 to FR-078, SEC-007 to SEC-014. Code:
`apps/api/src/core/auth/` (session, device, plugin), `apps/api/src/core/rbac/authorize.ts`,
`apps/api/src/modules/access/`.

The API knows two kinds of caller:

| Caller          | Credential                                                  | Used by                       | Routes it may call                                                                                    |
| --------------- | ----------------------------------------------------------- | ----------------------------- | ----------------------------------------------------------------------------------------------------- |
| Staff user      | Session cookie `bkl_sid` + `X-CSRF-Token` on state changes  | Staff app (`/staff/`)         | Every `/api/v1` route except the three station-only routes                                            |
| Station (device) | `Authorization: Bearer <device credential>`, no cookie      | Station kiosk (`/station/`)   | `POST /scans`, `POST /devices/{id}/heartbeat`, `GET /devices/{id}/roster` only; everything else is 403 |

A few routes are public (no credential): `GET /health`, `GET /ready`, `GET /api/v1/ops/version`,
`GET /api/v1/ops/ready`, `POST /api/v1/auth/sign-in`, `POST /api/v1/devices/enrolment/redeem` (the
one-time pairing code is the credential) and `GET /api/v1/ops/metrics` (staff with `ops.read`, or a
scraper with `Authorization: Bearer $OPS_METRICS_TOKEN`).

Sending both an `Authorization` header and a cookie is not useful: when an `Authorization` header is
present the API treats the request as a station request, and a malformed `Authorization` header is
refused with 401 `malformed_authorization`.

## Staff sessions

- **Cookie.** `bkl_sid` is a random 256-bit token, `HttpOnly`, `SameSite=Strict`, `Path=/`, and
  `Secure` whenever `BASE_URL` is https or `NODE_ENV=production`. Only its SHA-256 is stored
  (`staff_session`). It expires at the absolute limit.
- **Timeouts (FR-074).** Idle timeout `session_idle_timeout_min` (default 15 min; may only be
  shortened, 5 to 15) and absolute limit `session_absolute_timeout_h` (default 12 h). Both are checked
  on every request. `Me.idle_timeout_s` and `Me.session_expires_at` tell the client when.
- **Ending.** A session ends on sign-out, idle or absolute timeout, deactivation of the user, a
  password change or MFA reset, a role change, or an administrator's revocation. The next request then
  gets 401 `unauthenticated` with a `code` naming the reason: `sign_out`, `idle_timeout`,
  `absolute_timeout`, `user_deactivated`, `password_changed`, `mfa_reset`, `role_changed`,
  `admin_revoked`, or `session_unknown` (no such session).
- **Live streams** are re-authorised every 15 s and closed when the session ends (see [SSE](sse.md)).

### CSRF (SEC-008)

Every non-GET staff request must carry `X-CSRF-Token` equal to the `csrf_token` returned by
`POST /auth/sign-in`, `GET /auth/me` or `POST /auth/mfa/verify`. The token is an HMAC of the session id
with `SESSION_SECRET`, so it changes with every new session. A missing or wrong token is 403
`forbidden` with `code: "csrf"`. `SameSite=Strict` is the first layer; the header is the second.
Station requests (bearer credential) need no CSRF token.

### Sign-in sequence

1. `POST /api/v1/auth/sign-in` with `{login, password}`. The response sets `bkl_sid` and returns
   `status`:
   - `ok`: fully signed in; `user` is the `Me` object.
   - `mfa_required`: the account has MFA; call `POST /auth/mfa/verify` with the 6-digit TOTP code.
   - `mfa_enrolment_required`: the role requires MFA and none is enrolled yet; call
     `POST /auth/mfa/enrol` (returns `otpauth_url`, `qr_svg`, `secret`), then
     `POST /auth/mfa/enrol/confirm` with a first code.
2. If `Me.must_change_password` is true (first sign-in, or after an administrator reset), every other
   route answers 403 `password_change_required` until `POST /auth/password` succeeds.
3. Use `csrf_token` for all state-changing requests. `PATCH /users/me` (language) is allowed during the
   MFA and password steps so the sign-in screens can switch language.

<!-- example: POST /api/v1/auth/sign-in request -->

```json
{ "login": "lead.c01", "password": "correct horse battery staple" }
```

<!-- example: POST /api/v1/auth/sign-in response 200 -->

```json
{ "status": "mfa_required", "csrf_token": "c2Vzc2lvbi1ib3VuZC1obWFjLWV4YW1wbGU" }
```

<!-- example: POST /api/v1/auth/mfa/verify request -->

```json
{ "code": "492039" }
```

<!-- example: POST /api/v1/auth/mfa/verify response 200 -->

```json
{
  "status": "ok",
  "user": {
    "user_id": "0193f2a1-6b1c-7d2e-8f30-4a5b6c7d8e9f",
    "login": "lead.c01",
    "display_name": "Center Lead C-01",
    "locale": "bn",
    "roles": [{ "role": "center_lead", "center_id": "0193f2a1-0000-7000-8000-000000000c01" }],
    "centers": [
      {
        "center_id": "0193f2a1-0000-7000-8000-000000000c01",
        "center_code": "C-01",
        "name": "Center C-01",
        "time_zone": "Asia/Dhaka"
      }
    ],
    "all_centers": false,
    "permissions": ["attendance.read", "centers.read", "today.view"],
    "mfa_enrolled": true,
    "mfa_required": true,
    "mfa_state": "verified",
    "must_change_password": false,
    "csrf_token": "c2Vzc2lvbi1ib3VuZC1obWFjLWV4YW1wbGU",
    "session_expires_at": "2026-12-03T22:00:00+06:00",
    "idle_timeout_s": 900,
    "break_glass": null
  }
}
```

(The `permissions` list is shortened here; a Center Lead holds every permission in the
`center_lead` row of `packages/contracts/src/permissions.ts`.)

### Multi-factor authentication (FR-073)

- TOTP (RFC 6238, 6 digits) via `otplib`; the secret is stored encrypted with `DATA_ENCRYPTION_KEY`.
- **Mandatory at sign-in** for `hq_admin`, `technical_admin` and every role holding a permission marked
  `requiresMfa` in `permissions.ts`. With the current matrix that is `center_lead`, `hq_admin`,
  `technical_admin` and `auditor`. `center_staff` and `hq_viewer` may enrol voluntarily.
- **Step-up.** A route that needs an MFA-flagged permission (for example `exports.create`,
  `students.import`, `users.manage`, `corrections.approve`) refuses a session whose second factor is not
  verified with 401 `mfa-required`, `code: "mfa_step_up_required"`.
- **Reset.** An administrator resets a user's MFA with `PATCH /users/{id}` `{"reset_mfa": true, ...}`;
  the user's sessions end and the next sign-in asks for enrolment.

### Passwords and lockout (FR-076, SEC-012)

- Length-based policy (NIST SP 800-63B): at least **15** characters for password-only accounts, at least
  **8** when the account uses MFA, at most 128. No composition rules. Common passwords (bundled list
  `apps/api/data/common-passwords.txt`), repetitive or sequential strings and context words (login,
  display name, "bkl", "kumon", "brac", "attendance", "password") are refused with 422
  `validation-error` and a per-rule `errors[].code`.
- Hashing: Argon2id (`@node-rs/argon2`).
- `POST /auth/password` needs the current password and a verified second factor where MFA applies. It
  ends the user's other sessions and returns a new session token for this one (200 `{status, user}`).
- Lockout: `lockout_threshold` failures (default 5) within `lockout_window_min` (15) lock the account
  for `lockout_duration_min` (15): 429 `rate-limited`, `code: "account_locked"`, `Retry-After`.
  Unknown logins behave exactly like real ones. Per address: more than `ip_failure_limit` (30)
  failures in the window gives 429 `code: "throttled"`. Sign-in, MFA verification and confirmation,
  password change and pairing-code redemption are also limited to 20 requests per minute per address. Failures always answer the same generic 401 (`code: "invalid_credentials"`).
- An administrator unlocks an account with `PATCH /users/{id}` `{"unlock": true, ...}`.

### Authorization (FR-072, API-005)

- Deny by default. A user's permissions are the union of their active role assignments
  (`ROLE_PERMISSIONS` in `packages/contracts/src/permissions.ts`); `Me.permissions` lists them.
- **Scope.** Center-scoped roles (`center_staff`, `center_lead`) carry a `center_id`; HQ roles
  (`hq_admin`, `technical_admin`, `auditor`, `hq_viewer`) apply to all centers. The server derives the
  scope from `role_assignment`; a request can never widen it.
- **Isolation.** An object in a center outside the caller's scope answers **404 `not-found`**, never
  403, so its existence is not revealed. A permission the caller does not hold at all answers 403
  `forbidden` with `code: "missing_permission"`. Some HQ-only actions answer 403 `hq_scope_required`.
- **Database defence in depth.** Each transaction sets `app.center_ids` / `app.all_centers`, and
  PostgreSQL row-level security on the `bkl_app` role enforces the same scope (IMP-008).
- The Technical Administrator has no routine access to personal data. See break-glass below.

### Break-glass (FR-077)

A Technical Administrator can open time-limited, reasoned, read-only access to personal data:

- `POST /api/v1/break-glass` `{reason (10-500 chars), ticket_ref?, center_id? (null = all), duration_min (5-240, default 60, capped by break_glass_max_min)}`.
- While active, the grant adds `BREAK_GLASS_PERMISSIONS` (today, attendance, students, credentials,
  reports; read only) within its scope. `Me.break_glass` shows it.
- It ends at `expires_at`, or earlier through `POST /break-glass/{id}/revocation` by its holder or by
  an HQ Administrator (`users.manage`). Every activation is audited and alerted
  (`BklBreakGlassUsed`); HQ and Auditors review them with `GET /break-glass` (`break_glass.review`).

## Station credentials (API-006, IMP-007)

- A station gets its credential once, by redeeming a one-time pairing code that a Center Lead or
  administrator created (`POST /devices/enrolment`). See
  [station integration](station-integration.md#enrolment).
- The credential is 32 random bytes (base64url). The server stores only its SHA-256. The station keeps
  it in IndexedDB and sends `Authorization: Bearer <credential>` on every station request.
- Scope: submit scans for its own center, send its own heartbeat, read its own center's roster. A
  station calling `/devices/{other id}/...` gets 403; a station calling any staff route gets 403
  `device_not_allowed`.
- Refusals are 401 `unauthenticated` with `code`: `device_unknown`, `device_revoked`,
  `device_not_enrolled`, or `center_inactive`. A revoked station must be enrolled again; revoked
  devices cannot be reactivated.
- Rotation: `POST /devices/{id}/pairing-code` issues a new pairing code; redeeming it replaces the
  credential.

## Logging and secrets

Credentials, tokens, pairing codes, passwords and scanned values are never logged. Scanned values
appear only masked (last 3 characters) in staff-facing logs (API-017). Requests carry `x-request-id`
in the response; quote it when reporting a problem.
