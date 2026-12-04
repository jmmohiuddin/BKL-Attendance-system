# Security test report (WP-H1, WP-H2)

| Item         | Value                                                                                                                                                 |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Run date     | 2026-12-03                                                                                                                                            |
| Build        | Working tree on top of the current `main` (not committed)                                                                                             |
| Environment  | Local CI-equivalent: Node 22.23.5, PostgreSQL 16, synthetic data only (DOC-040 section 8)                                                             |
| Requirements | TEST-007, TEST-013, NFR-052, NFR-053, NFR-058, NFR-059, NFR-100, SEC-008, SEC-017, SEC-018, SEC-028, SEC-030, SEC-038, API-011, API-017, API-018      |
| Test cases   | TC-SEC-001, -002, -003, -006, -007, -008, -009, -011, -013, -014, -015, -023, -035; TC-AUD-001; TC-NFR-018, -019, -023, -046; TC-UNK-002; TC-TEST-007 |
| Not covered  | NFR-054 / SEC-032 (independent penetration test), SEC-023 (edge WAF), SEC-033 / SEC-034 (P3, deferred)                                                |

## 1. Summary

- 222 automated security tests in 8 files, all passing. They run with the API suite on every build
  (`BKL_TEST_NS=sec npx vitest run` in `apps/api`: 47 files, 736 tests, all passing).
- The authorization matrix covers every registered route (131 API routes plus the API docs routes)
  for 8 actors (center staff, center lead, HQ viewer, HQ administrator, technical administrator,
  auditor, enrolled station, anonymous) against an object in their own center and in another center.
  **Zero unexpected allows.** A route added without a matrix rule fails the build.
- Six findings were fixed in core code, each with a regression test (F-01..F-03 by the builder;
  F-04..F-06 by the independent review: missing security-event alerting for SEC-028, PostgreSQL
  error messages echoing input into the technical log, unbounded live-stream re-checks).
- Two dependency advisories (1 high, 1 moderate) are open; both need a dependency update that this
  work package was not allowed to make (D-01, D-02).
- One Low observation on rate limiting of unauthenticated requests needs an edge control (O-01).

## 2. Test inventory and results

| File (`apps/api/src/security-tests/`) | Area (DOC-040)                                       | Tests | Result |
| ------------------------------------- | ---------------------------------------------------- | ----- | ------ |
| `authz-matrix.test.ts`                | 2 Authorization matrix, 3 Isolation, 4               | 140   | Pass   |
| `sessions-csrf.test.ts`               | 5 Sessions, 7 CSRF, live SSE stream                  | 18    | Pass   |
| `auth-hardening.test.ts`              | 1 Authentication, 11 rate limits                     | 19    | Pass   |
| `input-output.test.ts`                | 6 Scan input, 7 Web, 11 API, 17 Errors               | 15    | Pass   |
| `credentials-audit.test.ts`           | 4 Station credential, 10 Audit, uploads, break-glass | 18    | Pass   |
| `log-redaction.test.ts`               | 17 Logs (real production process)                    | 1     | Pass   |
| `static-checks.test.ts`               | 13 Secrets, NFR-058 tracking                         | 3     | Pass   |
| `security-events.test.ts`             | 10 Security event log, 17 Errors, live re-check      | 8     | Pass   |
| **Total**                             |                                                      | 222   | Pass   |

Commands (all run on 2026-12-03):

```
cd apps/api && BKL_TEST_NS=sec npx vitest run src/security-tests   # 8 files, 222 passed
cd apps/api && BKL_TEST_NS=sec npx vitest run                      # 47 files, 736 passed
pnpm audit --prod                                                  # 1 high, 1 moderate
pnpm --filter @bkl/api openapi:check                               # drift from other modules' in-progress routes (no WP-H1/H2 route change)
```

### 2.1 Acceptance criteria (DOC-040 section 5)

| AC    | Result        | Evidence                                                                                                                  |
| ----- | ------------- | ------------------------------------------------------------------------------------------------------------------------- |
| AC-S1 | Pass          | `authz-matrix.test.ts`: center lead/staff get 404 for every other-center object route, nothing returned                   |
| AC-S2 | Pass          | Station rows in the matrix (403 on every staff route); `credentials-audit.test.ts` station misuse                         |
| AC-S3 | Pass          | `input-output.test.ts` scan input: no attendance; outcome `unknown`/`ask_teacher`; masked value stored                    |
| AC-S4 | Pass (module) | Corrections module tests; matrix confirms permission rules for corrections                                                |
| AC-S5 | Pass          | `sessions-csrf.test.ts` idle timeout (HTTP and live stream)                                                               |
| AC-S6 | Pass          | `credentials-audit.test.ts`: `bkl_app` UPDATE/DELETE/TRUNCATE on `audit_event`, `raw_scan_event` refused                  |
| AC-S7 | Not in scope  | Restore drill (ops)                                                                                                       |
| AC-S8 | Pass          | `sessions-csrf.test.ts`: deactivated user's HTTP session refused at once; live stream closed at the next heartbeat (F-01) |
| AC-S9 | Pass (module) | Reporting export tests; matrix confirms exports are personal (404 for another user's export)                              |

## 3. Findings fixed in this work package

### F-01 (High): live SSE stream not re-authorised after sign-out, role removal, deactivation or idle timeout

- **Area:** 5 Sessions; AC-S5, AC-S8; ASVS V7.
- **Evidence:** `GET /api/v1/centers/:id/live` checked the session once, at connect. A stream stayed
  open, with names of arriving children, after sign-out, after the user's role at that center ended,
  after deactivation and after the 15-minute idle limit.
- **Fix:** `apps/api/src/core/live/hub.ts` re-authorises every subscriber on each heartbeat
  (`recheckSubscribers()`): for users via the new read-only `sessionStillAuthorised()` in
  `core/auth/session.ts` (session not ended, user active, idle and absolute limits, current
  permission at that center including break-glass); for stations via `deviceStillActive()` in
  `core/auth/device.ts`. Failing or erroring checks close the stream (fail closed). The re-check does
  not extend the session (`last_seen_at` is not touched).
- **Tests:** `sessions-csrf.test.ts` "stream closed after sign-out / role end / deactivation / idle".
- **Status:** Fixed, retested.

### F-02 (Medium): MFA bypass on public routes that check a permission

- **Area:** 1 Authentication; ASVS V6 (MFA cannot be bypassed).
- **Evidence:** On routes in `public` auth mode, a session that had passed the password step but not
  MFA (or had a forced password change pending) was still attached as the principal. `GET
/api/v1/ops/metrics` (permission `ops.read` or a scrape token) and the production API docs gate
  accepted it, so a password alone gave access to metrics.
- **Fix:** `apps/api/src/core/auth/plugin.ts` treats such sessions as anonymous on public routes.
- **Tests:** `auth-hardening.test.ts` "pending-MFA session on /ops/metrics is 401", and the sweep of
  every non-public route with a pending session (401 `mfa_verification_required`).
- **Status:** Fixed, retested.

### F-03 (Medium): router-level errors bypassed the problem+json handler

- **Area:** 17 Logs and errors; ASVS V16; SEC-030.
- **Evidence:** Requests with malformed percent-encoding or a path parameter longer than 200
  characters were answered by Fastify's default router error: plain JSON echoing the request path,
  internal `FST_ERR_*` codes, and none of the security headers (CSP, nosniff, HSTS, no-store).
- **Fix:** `frameworkErrorHandler()` in `apps/api/src/core/errors/handler.ts`, wired through the
  Fastify `frameworkErrors` option in `apps/api/src/app.ts` (one line). Responses are now
  problem+json (400, or 414 for over-long parameters) with a generic detail, the request id and the
  standard security headers; nothing from the request is reflected.
- **Tests:** `input-output.test.ts` "router-level errors ... without reflection", "path id probes".
- **Status:** Fixed, retested.

### F-04 (Medium): security events were audited but never alerted (SEC-028)

- **Area:** 10 Audit; Track 19 section 13 "Security events to log and alert on"; SEC-028 is
  "security event log **with alerts**" (Essential, verification "trigger each alert in staging").
- **Evidence:** security actions were written to `audit_event` only. Nothing copied them to the log
  stream for the separate log service (Track 19 audit-integrity point 5), nothing marked the
  always-alert events, and a request naming another center's id (T-01 probing) produced a 404 that
  was not logged at all (the error handler skips 404s).
- **Fix:** `apps/api/src/core/audit/security-events.ts` (new). `writeAudit()` copies every security
  action (failed sign-in, lockout, MFA failure, password change, break-glass, user and role changes,
  device enrolment / rotation / revocation / pairing failure, export created / downloaded, audit
  chain alert) to the log after COMMIT (`tx.onCommit`, so rolled-back changes emit nothing) as
  `{security_event, alert, actor_type, actor_id, object_type, object_id, center_id, request_id}`
  with ids only. `requirePermission()` and `scopedCenters()` log `access.cross_center_denied` (alert,
  warn level) before answering 404. `alert: true` for lockouts, cross-center denials, break-glass,
  device credential changes, audit-chain alerts and HQ admin / technical admin role changes.
  Non-UUID id fields are dropped from the line (no log injection).
- **Tests:** `security-events.test.ts` (6 tests), `log-redaction.test.ts` security-event assertions
  against the real production process.
- **Status:** Fixed for the log stream. The alert rules on that stream (log pipeline / Prometheus)
  belong to ops: see O-06.

### F-05 (Low): PostgreSQL messages could echo request values into the technical log

- **Area:** 17 Logs; SEC-030, NFR-059.
- **Evidence:** the 500 handler logged `cause.message` and `stack` verbatim. PostgreSQL includes the
  offending input in some messages (`invalid input syntax for type uuid: "<value>"`, `Key (login)=(<value>)`,
  `Failing row contains (...)`), which can be a name or a full code.
- **Fix:** `redactErrorMessage()` in `apps/api/src/core/errors/handler.ts` masks those values in the
  logged message and stack; constraint and relation names are kept.
- **Tests:** `security-events.test.ts` "values echoed by PostgreSQL are redacted".
- **Status:** Fixed.

### F-06 (Low): unbounded live-stream re-authorisation (availability of the F-01 fix)

- **Area:** 5 Sessions; availability.
- **Evidence:** F-01 re-checked every open stream with `Promise.all` on each heartbeat: one pool
  connection per stream at once. With more open streams than the pool size (default 20), REST
  requests queued behind the re-checks every 15 s, and pool-acquire failures fail-closed healthy
  streams.
- **Fix:** `recheckSubscribers()` runs at most `RECHECK_CONCURRENCY` (4) re-checks at a time.
- **Tests:** `security-events.test.ts` "re-checks run at most RECHECK_CONCURRENCY at a time and fail
  closed".
- **Status:** Fixed.

## 4. Open findings and observations

| ID   | Severity | Finding                                                                                                                                                                                                                                                                                                                                        | Owner / action                                                                                                                                                           |
| ---- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| D-01 | High     | `zod` 4.1.12 (GHSA-mrhx-c7xc-m3w5): memory exhaustion while validating oversized constrained collections. Exposure is limited by the 1 MiB JSON body limit and the `.max()` bounds on request arrays, but the advisory is open.                                                                                                                | Upgrade `zod` to >= 4.6.6 in `apps/api` and `packages/contracts` (dependency change outside WP-H1's permissions). Due within 30 days (NFR-052).                          |
| D-02 | Moderate | `uuid` 8.3.2 via `exceljs` 4.4.0 (GHSA-w5hq-g745-h8pq): missing buffer bounds check in v3/v5/v6 when a buffer is passed. `exceljs` does not call these with caller buffers on our paths; not reachable from request data.                                                                                                                      | Track `exceljs` update or a pnpm override to `uuid` >= 11.1.1 (dependency change).                                                                                       |
| O-01 | Low      | The rate limiter runs in `preHandler`, after the authentication hook. Requests that fail authentication (no or invalid cookie or bearer, 401) are therefore not counted. Credential guessing on sign-in is separately limited (20/min per address, lockout), and station tokens are 256-bit random, so the practical risk is request flooding. | SEC-023: edge rate limiting (reverse proxy / WAF) in front of the API. Optional core change: count 401s in an `onRequest` limiter keyed by address.                      |
| O-02 | Info     | Device routes answer 404 for another center's device before checking the permission; HQ users with `exports.create` get 404 for another user's export (exports are personal). Both are by design and consistent with "out-of-scope = 404".                                                                                                     | None.                                                                                                                                                                    |
| O-04 | Low      | `GET /api/v1/ops/ready` and `GET /api/v1/ops/metrics` are public with `rateLimit: false`. `ops/ready` runs the status queries for any anonymous caller, and every metrics call with a random bearer triggers a credential lookup: an unthrottled database load path.                                                                           | Ops module owner: keep `rateLimit` on (or a separate high per-address limit) for anonymous callers; edge rule (SEC-023).                                                 |
| O-05 | Low      | Cross-center denials are logged only where the route passes the center to `requirePermission`/`scopedCenters`. Routes that look an object up under RLS and answer 404 when it is hidden do not distinguish "other center" from "does not exist", so those probes are not logged.                                                               | Module owners: optional; Track 19 accepts per-request logging where the center is known. Revisit with the SIEM work (SEC-033, deferred).                                 |
| O-06 | Medium   | SEC-028 alert rules: the security event lines exist (F-04) but no alert rule consumes them yet (`infra/monitoring/prometheus/rules/bkl-alerts.yml` has no security rule; thresholds of Track 19 section 13: >10 failed sign-ins per account in 15 min, any `alert: true` line, large or out-of-hours exports, unusual correction volume).      | Ops / monitoring owner: add log-pipeline alerts on `security_event` lines (or a `bkl_security_events_total` metric in the ops module) and trigger each alert in staging. |
| O-03 | Info     | Technical administrators can list and start retention runs (`ops.read` / `ops.manage`) in addition to privacy managers. This is the privacy/ops module design; it does not expose personal data.                                                                                                                                               | Confirm with BKL DPO (privacy module owner).                                                                                                                             |

Secret scan: `gitleaks` is not installed in this environment. The pattern scan in
`static-checks.test.ts` (private keys, AWS, GitHub, GitLab, Slack, Stripe, Google, Anthropic/OpenAI
keys, JWTs, URLs with passwords, tracked `.env`/key files, placeholder-only `.env.example`) found no
secrets in 682 tracked files. One reviewed false positive is allow-listed by file and pattern: the
synthetic URL `postgres://admin:...@db.internal` in `tools/testdata/src/safety.test.ts`, which tests
that the tool never echoes credentials.

## 5. Log sampling (NFR-059, NFR-100, TC-NFR-046)

`log-redaction.test.ts` starts the real API process (`src/server.ts`) with `NODE_ENV=production` and
`LOG_LEVEL=info`, drives it over HTTP (failed and successful sign-ins with MFA, student creation with a
distinctive name, a name search in the query string, station enrolment and pairing-code redemption,
scans of a known and an unknown code, a bad bearer token, a password change) and captures stdout.
Result: 100% of lines are JSON; every request/response line carries a request id; none of the 19
tracked sensitive values (passwords, staff and student names, login, scan credential values, session
cookies, CSRF token, station credential, pairing code, TOTP secret and code, search term) appears;
no Argon2 hash and no unredacted `authorization`, `cookie` or `x-csrf-token` header appears.

## 6. Not tested here

- Independent penetration test (NFR-054, SEC-032, TC-SEC-020): external, before national rollout.
- TLS configuration, host hardening, backups, kiosk escape (DOC-040 areas 14, 15, 16): infrastructure.
- SAST and DAST are now CI jobs (TEST-013, 2026-12-04), but no CI run of them is recorded yet (no CI
  runner was available to this build; KI-05), so they have no result in this report:
  - `sast`: CodeQL `security-extended` for JavaScript/TypeScript and Semgrep (`p/owasp-top-ten`,
    `p/nodejsscan`, `p/typescript`, `p/secrets`). SARIF goes to code scanning; the job fails on any
    CodeQL error-level result and any Semgrep ERROR finding. The first run sets the baseline: each
    finding is fixed or dismissed in code scanning with a written reason.
  - `dast`: OWASP ZAP 2.15.0 baseline (passive, unauthenticated) scan of `/station/`, `/staff/` and
    `/api/v1/` on the staging stack (`docker-compose.staging.yml`: edge, API, web assets, PostgreSQL,
    synthetic secrets, empty database). Header, cookie and information-leak rules FAIL the job
    (`.github/zap/baseline-rules.tsv`); the HTML, JSON and Markdown reports are kept 90 days.
  - Not covered by these jobs: an authenticated or active (attacking) DAST scan, and the independent
    penetration test (above).
- CI also runs `pnpm audit --prod --audit-level high`, gitleaks, an SBOM and a trivy image scan
  (`.github/workflows/ci.yml`), plus type-aware ESLint. Note: the dependency audit job fails until D-01
  is fixed.
- SIEM / ISO 27001 alignment and passkeys (SEC-033, SEC-034): P3, deferred.
