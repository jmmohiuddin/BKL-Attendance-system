# OWASP ASVS 5.0 checklist (NFR-053)

Target (NFR-053, proposed): ASVS 5.0 Level 1 for all chapters; Level 2 for authentication, session
management, access control and logging. This checklist records the engineering evidence for the API
and web app as of WP-H1. "Verified" means an automated test in the repository fails if the control
regresses. "Partial" names what is missing. "Infra" means the control belongs to the deployment
(reverse proxy, host, backups) and is verified outside this repository's test suite.

Evidence paths are relative to the repository root. Security tests run with the normal API suite:
`BKL_TEST_NS=sec pnpm --filter @bkl/api test` (see `security-test-report.md`).

| Abbreviation | File                                                    |
| ------------ | ------------------------------------------------------- |
| AZ           | `apps/api/src/security-tests/authz-matrix.test.ts`      |
| SC           | `apps/api/src/security-tests/sessions-csrf.test.ts`     |
| AH           | `apps/api/src/security-tests/auth-hardening.test.ts`    |
| IO           | `apps/api/src/security-tests/input-output.test.ts`      |
| CA           | `apps/api/src/security-tests/credentials-audit.test.ts` |
| LR           | `apps/api/src/security-tests/log-redaction.test.ts`     |
| ST           | `apps/api/src/security-tests/static-checks.test.ts`     |

## V1 Encoding and sanitization / V2 Validation and business logic

| Requirement (summary)                                                | Level | Status   | Evidence                                                                             |
| -------------------------------------------------------------------- | ----- | -------- | ------------------------------------------------------------------------------------ |
| Output encoded for its context; no HTML from the API                 | L1    | Verified | IO "security headers", "scan untrusted values" (JSON only, `nosniff`, no raw echo)   |
| Parameterised queries for every database access                      | L1    | Verified | IO "SQL injection probes"; code review: `core/db` exposes parameterised `query` only |
| Input validated against an allow-list schema; unknown fields refused | L1    | Verified | IO "request bodies are closed objects", "unknown query parameters"                   |
| Prototype pollution refused                                          | L2    | Verified | IO "`__proto__` / `constructor` poisoning"                                           |
| Business limits (one break-glass grant, max duration)                | L2    | Verified | CA "FR-077 durations", "a center grant is read-only..."                              |
| Spreadsheet formula injection neutralised in exports                 | L1    | Partial  | Implemented in reporting exports (module tests); not re-tested in WP-H1              |

## V3 Web frontend security

| Requirement (summary)                                            | Level | Status   | Evidence                                                                     |
| ---------------------------------------------------------------- | ----- | -------- | ---------------------------------------------------------------------------- |
| Content Security Policy without `unsafe-inline` or wildcards     | L1    | Verified | IO "security headers" (API); web CSP served by the reverse proxy (Infra)     |
| `X-Content-Type-Options: nosniff`, frame denial, referrer policy | L1    | Verified | IO "security headers"                                                        |
| HSTS                                                             | L1    | Verified | IO "security headers" (app header); TLS itself: Infra                        |
| Cookies `Secure`, `HttpOnly`, `SameSite=Strict`, host-only       | L1    | Verified | SC "cookie flags"                                                            |
| CSRF defence on every state-changing request                     | L1    | Verified | SC "CSRF on every state-changing staff route" (all unsafe routes enumerated) |
| No CORS for credentialed requests                                | L2    | Verified | SC "no CORS headers"                                                         |
| No third-party scripts, fonts or trackers                        | L2    | Verified | ST "the web app embeds no third-party scripts" (also NFR-058, SEC-038)       |

## V4 API and web service

| Requirement (summary)                    | Level | Status   | Evidence                                                        |
| ---------------------------------------- | ----- | -------- | --------------------------------------------------------------- |
| Only documented routes exist (inventory) | L1    | Verified | AZ "every registered route is classified"; IO "inventory"       |
| Request size limits                      | L1    | Verified | CA "JSON bodies over 1 MiB", "import files over the 5 MB limit" |
| Content types enforced                   | L1    | Verified | CA "non-JSON content types are refused with 415"                |
| Rate limiting with 429 and Retry-After   | L2    | Verified | AH "rate limits" (per user, per device, per address)            |

## V5 File handling

| Requirement (summary)                      | Level | Status   | Evidence                                                                   |
| ------------------------------------------ | ----- | -------- | -------------------------------------------------------------------------- |
| File size limit enforced before processing | L1    | Verified | CA "import files over the 5 MB limit are refused"                          |
| Allowed file types only                    | L1    | Verified | CA "only .csv/.xlsx file names and base64 content are accepted"            |
| Decompression bomb protection              | L2    | Verified | `apps/api/src/modules/students/import-limits.ts` and its module tests      |
| Uploaded files not stored / not served     | L1    | Verified | Import files are hashed, never stored (contracts `commitImportBodySchema`) |

## V6 Authentication (Level 2 target)

| Requirement (summary)                                                   | Level | Status   | Evidence                                                                                       |
| ----------------------------------------------------------------------- | ----- | -------- | ---------------------------------------------------------------------------------------------- |
| Password length (15 without MFA / 8 with MFA), max >= 64, paste allowed | L1    | Verified | AH "password policy" (too short, common, repetitive, contains login, long passphrase accepted) |
| Breached-password check                                                 | L1    | Partial  | Local common-password list only; external range check needs a BKL decision on outbound calls   |
| Generic failure message (no enumeration)                                | L1    | Verified | AH "unknown login and wrong password give the same 401"                                        |
| Account lockout and throttling                                          | L1    | Verified | AH "lockout", "unknown login lockout", "per-address throttle"                                  |
| Multi-factor for privileged roles                                       | L2    | Verified | AH "MFA enrolment required", pending-session sweep over every route                            |
| MFA cannot be bypassed                                                  | L2    | Verified | AH "pending-MFA session refused on every route", "/ops/metrics" regression (finding F-02)      |
| OTP replay and brute-force protection                                   | L2    | Verified | AH "TOTP replay", "TOTP brute force locks"                                                     |
| Forced password change enforced server-side                             | L2    | Verified | AH "must_change_password"                                                                      |
| Hashing with a memory-hard algorithm                                    | L2    | Verified | `apps/api/src/modules/access/password-hash.ts` (Argon2id); CA audit rows carry no `$argon2`    |

## V7 Session management (Level 2 target)

| Requirement (summary)                                | Level | Status   | Evidence                                                                       |
| ---------------------------------------------------- | ----- | -------- | ------------------------------------------------------------------------------ |
| New session token on authentication (no fixation)    | L1    | Verified | SC "attacker cookie not adopted", "rotation on MFA verify and password change" |
| Token not in URL or body                             | L1    | Verified | SC "cookie flags" (token only in Set-Cookie)                                   |
| Server-side sign-out                                 | L1    | Verified | SC "sign-out ends the session server-side"                                     |
| Idle timeout 15 minutes, absolute 12 hours (AC-S5)   | L2    | Verified | SC "idle timeout", "absolute timeout"                                          |
| Sessions end on deactivation within 1 minute (AC-S8) | L2    | Verified | SC "deactivated", SSE "stream closed after deactivation" (finding F-01)        |
| Other sessions end on password change                | L2    | Verified | SC "rotation on password change"                                               |
| Long-lived connections re-authorised                 | L2    | Verified | SC SSE tests (sign-out, role end, deactivation, idle)                          |

## V8 Authorization (Level 2 target)

| Requirement (summary)                                          | Level | Status   | Evidence                                                               |
| -------------------------------------------------------------- | ----- | -------- | ---------------------------------------------------------------------- |
| Function-level access control on every route                   | L1    | Verified | AZ (every route x 8 actors x own/other center; zero unexpected allows) |
| Object-level access control (IDOR, cross-center)               | L1    | Verified | AZ (other-center objects answer 404), IO path id probes                |
| Deny by default; new routes must be classified                 | L2    | Verified | AZ "every registered route is classified"                              |
| Station credentials limited to scan, heartbeat, roster (AC-S2) | L2    | Verified | AZ station rows; CA "a station credential never opens staff endpoints" |
| Time-limited elevated access (break-glass) audited             | L2    | Verified | CA break-glass describe                                                |
| Defence in depth at the data layer (RLS)                       | L2    | Verified | Migration `0005_privileges_rls.sql`; module RLS tests                  |

## V9 Self-contained tokens / V10 OAuth

Not applicable: the system issues no JWTs or OAuth tokens. Station credentials are opaque random
tokens, stored as SHA-256 hashes (CA "only a hash of the station credential is stored").

## V11 Cryptography

| Requirement (summary)                                     | Level | Status   | Evidence                                                                                        |
| --------------------------------------------------------- | ----- | -------- | ----------------------------------------------------------------------------------------------- |
| Approved algorithms (AES-256-GCM, HMAC-SHA-256, Argon2id) | L1    | Verified | `apps/api/src/core/crypto`, `password-hash.ts`; module tests                                    |
| CSPRNG for tokens and codes                               | L1    | Verified | `apps/api/src/core/crypto/index.ts` (`randomBytes`-based tokens and numeric codes; code review) |
| Keys from configuration, never in code                    | L1    | Verified | ST "no private keys or service tokens are committed", `.env.example` check                      |

## V12 Secure communication

| Requirement (summary)         | Level | Status | Evidence                                                      |
| ----------------------------- | ----- | ------ | ------------------------------------------------------------- |
| TLS 1.2+ for all traffic      | L1    | Infra  | Reverse proxy configuration (`infra/compose/caddy/Caddyfile`) |
| Database on a private network | L2    | Infra  | Deployment runbooks                                           |

## V13 Configuration

| Requirement (summary)                              | Level | Status   | Evidence                                                                            |
| -------------------------------------------------- | ----- | -------- | ----------------------------------------------------------------------------------- |
| No debug routes or framework banners in production | L1    | Verified | IO "inventory", "no x-powered-by/server"                                            |
| API docs not public in production unless enabled   | L2    | Verified | AZ docs rows; AH pending session cannot open docs (F-02)                            |
| Dependencies scanned                               | L1    | Partial  | `pnpm audit --prod`: 1 high, 1 moderate (see report); fix needs a dependency update |
| Secrets not in source control                      | L1    | Verified | ST                                                                                  |

## V14 Data protection

| Requirement (summary)                                | Level | Status   | Evidence                                                               |
| ---------------------------------------------------- | ----- | -------- | ---------------------------------------------------------------------- |
| Sensitive responses not cached                       | L1    | Verified | IO "cache-control no-store on API"                                     |
| Scan values stored masked/hashed                     | L1    | Verified | IO "stored value_masked", CA station credential hash                   |
| Exports personal to their creator and logged (AC-S9) | L2    | Verified | AZ exports rows (404 for other users' exports); reporting module tests |

## V15 Secure coding and architecture

| Requirement (summary)              | Level | Status   | Evidence                                  |
| ---------------------------------- | ----- | -------- | ----------------------------------------- |
| Threat model maintained            | L2    | Verified | `docs/security/threat-model.md`           |
| Third-party components inventoried | L2    | Verified | `pnpm-lock.yaml`; `pnpm audit --prod` run |

## V16 Security logging and error handling (Level 2 target)

| Requirement (summary)                                       | Level | Status   | Evidence                                                                              |
| ----------------------------------------------------------- | ----- | -------- | ------------------------------------------------------------------------------------- |
| Structured logs with request id                             | L2    | Verified | LR (every line JSON; request lines carry an id)                                       |
| No credentials, tokens or personal data in logs             | L2    | Verified | LR (passwords, names, codes, cookies, CSRF, bearer, pairing code, TOTP, search terms) |
| Security events logged (auth, authorization, admin changes) | L2    | Verified | CA "security events are written to the audit log without secrets"                     |
| Security events copied to a log stream with alert marking   | L2    | Verified | SE (`security-events.test.ts`), LR security-event assertions (finding F-04)           |
| Access denied for another center logged                     | L2    | Partial  | SE "a request naming another center ..."; RLS-hidden lookups are not logged (O-05)    |
| Database error messages masked before logging               | L2    | Verified | SE "values echoed by PostgreSQL are redacted" (finding F-05)                          |
| Logs protected against tampering                            | L2    | Verified | CA "API database role cannot change or delete audit...", "tampering ... is detected"  |
| Generic error responses; no stack traces                    | L1    | Verified | IO "500 problem has only ...", "router-level errors ..." (finding F-03)               |

## V17 WebRTC

Not applicable.
