# Access: sign-in, users, roles, break-glass

Code: `apps/api/src/modules/access/`. Requirements: FR-071 to FR-077, FR-106, API-007, SEC-007 to
SEC-014. Concepts (sessions, CSRF, MFA, lockout) are explained in
[authentication](../authentication.md).

## Authentication

| Operation                      | Who                                                 | What it does / notable errors                                                                                                                                             |
| ------------------------------ | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /auth/sign-in`           | public                                              | `{login, password}` → `{status, csrf_token, user?}` and the `bkl_sid` cookie. 401 `invalid_credentials` (generic), 429 `account_locked` / `throttled` with `Retry-After`. |
| `POST /auth/mfa/verify`        | session pending MFA                                 | `{code}` → `{status: "ok", user}`. 422 `mfa_code_invalid`; 409 `mfa_not_pending`; 401 `mfa_enrolment_required` when nothing is enrolled.                                  |
| `POST /auth/mfa/enrol`         | session pending enrolment, or signed in without MFA | Starts TOTP enrolment: `{otpauth_url, qr_svg, secret}`. 409 `mfa_already_enrolled`.                                                                                       |
| `POST /auth/mfa/enrol/confirm` | same                                                | `{code}` confirms enrolment and completes the sign-in. 422 `mfa_code_invalid`; 409 `mfa_enrolment_not_started`.                                                           |
| `POST /auth/sign-out`          | any session                                         | Ends the session, clears the cookie. 204.                                                                                                                                 |
| `GET /auth/me`                 | any session (also pending)                          | The `Me` object: roles, centers, permissions, MFA state, `csrf_token`, timeouts, active break-glass.                                                                      |
| `POST /auth/password`          | any session (after MFA where required)              | `{current_password, new_password}`. Other sessions of the user end; 200 `{status, user}`. 422 `current_password_invalid` or password-policy `errors[].code`.              |

## Staff accounts and roles

| Operation                                 | Who                                | What it does / notable errors                                                                                                                                                                                                                                   |
| ----------------------------------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /users`                              | `users.read` (MFA)                 | List staff accounts; filters `status`, `center_id`, `role`, `q`; cursor paging.                                                                                                                                                                                 |
| `GET /users/account-audit`                | `users.read` for all centers (MFA) | Account review (NFR-046): roles, MFA state and last sign-in of each account. `scope=privileged` (default: HQ, administrator and auditor roles) or `scope=all`.                                                                                                  |
| `POST /users`                             | `users.manage` (MFA)               | Create an account with `initial_password` and optional `roles[]`; the user must change the password at first sign-in. 409 `login_taken`; 422 password policy (15 characters, or 8 when the first role requires MFA).                                            |
| `GET /users/{id}`                         | `users.read` (MFA)                 | One account with its role assignments (history kept).                                                                                                                                                                                                           |
| `PATCH /users/{id}`                       | `users.manage` (MFA)               | Body with `version` and `reason`: change `display_name`, `locale`, `status` (`active`/`deactivated`), `reset_password`, `reset_mfa: true`, `unlock: true`. Deactivation and resets end every session at once. 409 `version_mismatch`, `cannot_deactivate_self`. |
| `PATCH /users/me`                         | any session (also pending)         | `{locale}`: the user's interface language (FR-106). Returns `Me`.                                                                                                                                                                                               |
| `POST /users/{id}/roles`                  | `users.manage` (MFA)               | Grant effective-dated roles `{roles: [{role, center_id?, valid_from?, valid_to?}], reason?}`. Center roles need `center_id`; HQ roles must not have one (422 `center_required` / `invalid_role`). The user's sessions end (`role_changed`).                     |
| `DELETE /users/{id}/roles/{assignmentId}` | `users.manage` (MFA)               | End a role assignment (end-dated, never deleted). 409 `role_already_ended`, `cannot_remove_own_admin`.                                                                                                                                                          |

<!-- example: POST /api/v1/users request -->

```json
{
  "login": "staff.c01.rina",
  "display_name": "Rina Akter",
  "locale": "bn",
  "initial_password": "first sign-in passphrase 2026",
  "roles": [{ "role": "center_staff", "center_id": "0193f2a1-0000-7000-8000-000000000c01" }]
}
```

## Break-glass

| Operation                           | Who                                                               | What it does / notable errors                                                                                                                                                          |
| ----------------------------------- | ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /break-glass`                 | `break_glass.activate` (Technical Administrator, MFA)             | `{reason (≥ 10 chars), ticket_ref?, center_id?, duration_min?}` → 201 grant. 409 `break_glass_active` when one is already open; 422 when `duration_min` exceeds `break_glass_max_min`. |
| `GET /break-glass`                  | `break_glass.review` (all grants) or `break_glass.activate` (own) | Activations, newest first; `active=true` filters open grants.                                                                                                                          |
| `POST /break-glass/{id}/revocation` | the holder, or `users.manage` (HQ Administrator)                  | Ends a grant early. 409 `break_glass_ended`.                                                                                                                                           |

<!-- example: POST /api/v1/break-glass request -->

```json
{
  "reason": "Investigate unknown-code spike at C-01 reported in ticket SUP-118",
  "ticket_ref": "SUP-118",
  "center_id": "0193f2a1-0000-7000-8000-000000000c01",
  "duration_min": 60
}
```
