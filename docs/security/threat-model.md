# BKL Student Attendance System: threat model (STRIDE)

| Item         | Value                                                                                          |
| ------------ | ---------------------------------------------------------------------------------------------- |
| Work package | WP-H1 (application security hardening)                                                         |
| Scope        | API (`apps/api`), staff and station web app (`apps/web`), PostgreSQL 16 schema and roles       |
| Out of scope | Host hardening, TLS termination, WAF, backups and kiosk OS lock-down (owned by WP-OPS / infra) |
| Inputs       | DOC-017 (security, privacy, child protection), DOC-040 (security testing plan), DOC-015 (API)  |
| Evidence     | `apps/api/src/security-tests/*.test.ts` (run on every build) and `security-test-report.md`     |
| Status       | Engineering draft for BKL IT review. Not a substitute for the independent test (NFR-054).      |

## 1. System and trust boundaries

```
 Station PC (kiosk browser)            Staff browser (center / HQ)
   | bearer credential (IndexedDB)        | bkl_sid cookie (HttpOnly, Secure, SameSite=Strict)
   | POST /scans, heartbeat, roster       | + X-CSRF-Token on every unsafe method
   v                                      v
 ------------------ TB1: Internet / center network -> reverse proxy (TLS, HSTS) ------------------
                                   |
                         Fastify API (apps/api)
   onRequest: auth (session | device) + CSRF -> preHandler: rate limit -> zod validation ->
   handler: requirePermission / scopedCenters (403 missing permission, 404 other center)
                                   |
 ------------------ TB2: API -> PostgreSQL (role bkl_app, RLS, append-only triggers) -------------
                                   |
       evidence ledger (raw_scan_event, attendance_event), corrections, audit_event hash chain
```

Trust boundaries:

- **TB1** browser or station to API. Everything crossing it is untrusted: scan values (the scanner is
  a keyboard), JSON bodies, query strings, path parameters, headers, cookies.
- **TB2** API to database. The API connects as `bkl_app`; row-level security derives the visible
  centers from the transaction scope that the API sets from the authenticated principal, never from
  the request. The ledger and audit tables refuse UPDATE/DELETE for every role (triggers).
- **TB3** API process to its log sink (stdout). Logs leave the trust zone of the database and must not
  carry personal data or secrets.

Assets, in order of harm: children's identities and attendance history; scan credential values;
staff credentials, sessions and MFA secrets; station credentials and pairing codes; the integrity of
attendance evidence, corrections and the audit trail; exports.

Actors: center staff, center lead, HQ viewer, HQ administrator, technical administrator (with
break-glass), auditor, enrolled station, anonymous Internet user, insider with database access.

## 2. STRIDE analysis

Threat IDs T-01..T-23 refer to the DOC-017 threat register where one exists; `H1-*` are additional
threats raised by this work package.

### Spoofing

| ID    | Threat                                                                   | Controls                                                                                                                                                                                                                                         | Verified by                                                                                       |
| ----- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- |
| T-04  | Password guessing, credential stuffing, shared passwords                 | Argon2id hashes; length policy (15 characters without MFA, 8 with MFA, max 128) with common/repetitive/login checks; generic 401; lockout after 5 failures for 15 min; per-address throttle (30 failures); sign-in rate limit 20/min per address | `auth-hardening.test.ts` (TC-SEC-008)                                                             |
| H1-01 | Bypassing MFA with a password-only session                               | Pending-MFA and forced-password-change sessions are refused on every route except the enrolment/verify/sign-out set; such sessions are not principals on public routes either (fixed in this package, F-02)                                      | `auth-hardening.test.ts` (pending-session sweep over every route, `/ops/metrics` regression test) |
| H1-02 | TOTP replay or brute force                                               | Last-used step stored; 5 wrong codes lock the account and end the pending session                                                                                                                                                                | `auth-hardening.test.ts`                                                                          |
| T-02  | Session hijack or fixation                                               | 256-bit random token, only its SHA-256 stored; cookie HttpOnly, Secure, SameSite=Strict, host-only; attacker-supplied cookie never adopted; new token on sign-in, MFA verify and password change                                                 | `sessions-csrf.test.ts` (TC-SEC-011)                                                              |
| H1-03 | Station impersonation (another station's id, a revoked or foreign token) | Bearer token hashed at rest; `station_id` must equal the authenticated device; heartbeat/roster only for self; revoked, pending and inactive-center devices refused on the next request                                                          | `credentials-audit.test.ts` (TC-SEC-003)                                                          |
| H1-04 | Pairing-code guessing                                                    | 12-digit one-time code with TTL; redeem attempts rate-limited per address and audited (`device.pairing_failed`)                                                                                                                                  | `authz-matrix.test.ts` (public redeem), module tests in `modules/devices`                         |

### Tampering

| ID    | Threat                                                                   | Controls                                                                                                                                     | Verified by                                                                  |
| ----- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| T-01  | Cross-center ID tampering (student, session, export, device, correction) | Allowed centers derived from role assignments; out-of-scope objects answer 404; RLS as defence in depth                                      | `authz-matrix.test.ts` (TC-SEC-001, TC-SEC-002; every route x role x center) |
| H1-05 | Mass assignment (role, center, status, version, created_by smuggled in)  | Every request body is a closed (strict) zod object; unknown keys and unknown query parameters are 400                                        | `input-output.test.ts` (OpenAPI sweep + privilege-field probes)              |
| H1-06 | SQL injection through search, filters, cursors                           | Parameterised SQL only; cursors are decoded and validated before use; probes on every free-text filter                                       | `input-output.test.ts`                                                       |
| H1-07 | CSRF on state-changing staff routes                                      | SameSite=Strict plus `X-CSRF-Token` = HMAC(session secret, session id) checked before validation; header only (no query/body token); no CORS | `sessions-csrf.test.ts` (every unsafe route, missing/wrong/cross-session)    |
| T-12  | Editing or deleting evidence or audit rows                               | `bkl_app` has SELECT/INSERT only; immutability triggers for every role; audit hash chain with verification API and daily digest              | `credentials-audit.test.ts` (AC-S6, TC-AUD-001 tamper detection)             |
| H1-08 | Prototype poisoning via JSON                                             | `onProtoPoisoning`/`onConstructorPoisoning: 'error'`                                                                                         | `input-output.test.ts`                                                       |

### Repudiation

| ID    | Threat                                                      | Controls                                                                                                                                         | Verified by                                           |
| ----- | ----------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------- |
| T-13  | Staff deny a correction, export, role change or break-glass | `audit_event` written in the same transaction as the change: actor, time, reason, before/after summary, request id; append-only and hash-chained | `credentials-audit.test.ts` (TC-AUD-001)              |
| H1-09 | Security events not recorded                                | `auth.sign_in`, `auth.sign_in_failed`, `auth.account_locked`, `auth.mfa_*`, `user.role_*`, `break_glass.*`, `export.*`, `device.*` audit actions | `credentials-audit.test.ts`, `auth-hardening.test.ts` |

### Information disclosure

| ID    | Threat                                                                     | Controls                                                                                                                                                                                                | Verified by                                       |
| ----- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| T-18  | Names, codes, passwords or tokens in logs                                  | pino redaction of headers, bodies and sensitive keys; request serializer logs the path only (no query string); scan values masked                                                                       | `log-redaction.test.ts` (real production process) |
| H1-10 | Stack traces, SQL or framework internals in error responses                | Central problem+json handler (500 has only type/title/status/instance/request_id); router-level errors routed through `frameworkErrorHandler` (fixed in this package, F-03)                             | `input-output.test.ts`                            |
| H1-11 | Account enumeration                                                        | Identical 401 problem for unknown login and wrong password; lockout applies to unknown logins too                                                                                                       | `auth-hardening.test.ts`                          |
| H1-12 | Live feed keeps streaming after logout, role removal, deactivation or idle | SSE subscribers re-authorised on every heartbeat (session, idle/absolute limits, user status, current permission for the center; device and center status); stream closed when that fails (fixed, F-01) | `sessions-csrf.test.ts` (AC-S5, AC-S8)            |
| H1-13 | XSS via scan values or names rendered to staff                             | JSON only (`nosniff`), CSP `default-src 'none'` on API, strict CSP on the web app, React escaping; scan values stored masked                                                                            | `input-output.test.ts`                            |
| T-21  | Third-party scripts exfiltrating data                                      | No third-party scripts, fonts or CDNs in `apps/web`                                                                                                                                                     | `static-checks.test.ts` (TC-NFR-023, TC-SEC-035)  |
| H1-14 | Secrets committed to the repository                                        | `.env` files not tracked; example holds placeholders; pattern scan of tracked files                                                                                                                     | `static-checks.test.ts` (TC-SEC-013)              |

### Denial of service

| ID    | Threat                                                                                    | Controls                                                                                                                                                 | Verified by                                         |
| ----- | ----------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| H1-15 | Request flooding                                                                          | Per user / device 600 req/min, anonymous 120 req/min per address, sign-in 20/min per address; 429 problem with Retry-After                               | `auth-hardening.test.ts` (TC-SEC-015)               |
| H1-16 | Oversized bodies, uploads, parameters                                                     | 1 MiB JSON body limit; import route ~6.7 MiB transport limit and 5 MB decoded file limit; row/column/zip-expansion limits; 200-char path parameter limit | `credentials-audit.test.ts`, `input-output.test.ts` |
| H1-17 | Requests that fail authentication are not rate-limited (limiter runs after the auth hook) | Edge/WAF rate limiting (SEC-023) is required in front of the API; see finding O-01                                                                       | `security-test-report.md`                           |

### Elevation of privilege

| ID    | Threat                                                        | Controls                                                                                                                                                                    | Verified by                                         |
| ----- | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| T-05  | Role without a permission calls an endpoint                   | `requirePermission` on every route; zero unexpected allows across all roles and routes; new unclassified routes fail the build                                              | `authz-matrix.test.ts` (TEST-007)                   |
| H1-18 | Station credential used on staff endpoints                    | Device principals refused on every staff route (403 `device_not_allowed`), including when a staff cookie is also sent                                                       | `authz-matrix.test.ts`, `credentials-audit.test.ts` |
| H1-19 | Break-glass beyond its window or scope                        | Technical administrator only; read-only permission set; one center or all; at most `break_glass_max_min` (120) and never more than 240 minutes; one active grant; revocable | `credentials-audit.test.ts` (FR-077)                |
| H1-20 | Self-approval of corrections or HQ approval where not allowed | Approval rules enforced in the corrections module (BR-ATT-026)                                                                                                              | `authz-matrix.test.ts` (approval/rejection rows)    |

## 3. Residual risks and dependencies

- Edge rate limiting and WAF (SEC-023) are infrastructure controls; the API alone does not count
  requests rejected during authentication (O-01).
- The independent penetration test (NFR-054, SEC-032) is still required before national rollout.
- Breached-password checking (k-anonymity range lookup) depends on an outbound service decision by
  BKL; the local common-password list is the current control.
- SIEM integration and passkeys (SEC-033, SEC-034) are P3 and deferred.
