# Integration Contracts (binding for every agent)

Read with `ARCHITECTURE_DECISIONS.md`. Source specs: DOC-013 (tables), DOC-015 (API), DOC-005 (rules), DOC-004 (SRS, VR-01…VR-08 validation), DOC-017 (security/roles), DOC-010 (design system), DOC-052 (Bangla content).

## 1. Repository layout and ownership

```
apps/api/
  migrations/NNNN_*.sql          # OWNER: DB lead (foundation). Feature agents ADD new numbered files only; never edit applied ones.
  openapi.json                   # generated: `pnpm --filter @bkl/api openapi:generate`
  src/server.ts, app.ts          # OWNER: foundation. Builds Fastify, registers core plugins, then every module in src/modules/registry.ts
  src/config.ts                  # env parsing (zod). Secrets only from env.
  src/core/                      # OWNER: foundation. db/ errors/ auth/ rbac/ audit/ idempotency/ live/ jobs/ crypto/ time/ logging/ http/ testing/
  src/modules/<module>/          # OWNER: the feature agent assigned that module
      routes.ts  service.ts  repo.ts  schemas.ts (or use @bkl/contracts)  jobs.ts  *.test.ts
  src/modules/registry.ts        # list of module plugins; foundation pre-registers ALL modules below with empty plugins
apps/web/
  src/main.tsx, src/app/         # OWNER: web foundation (router, providers, layout shell)
  src/shared/                    # api client, i18n hook, ui kit (design tokens DOC-010), formatting (Asia/Dhaka)
  src/station/                   # OWNER: station agent (kiosk PWA)
  src/staff/features/<feature>/  # OWNER: feature agents; routes pre-registered in src/staff/routes.tsx by web foundation
packages/contracts/src/          # zod schemas + TS types for every request/response, enums, problem catalogue, i18n strings (bn, en), permissions
packages/domain/src/             # pure functions: interpretation engine, guards, durations, business date, day close, attended-day, validation pattern
e2e/                             # Playwright suites (QA agents)
infra/                           # Dockerfile, compose, backup/restore scripts, CI (DevOps agent)
docs/                            # product, API, ops, user/admin manuals (documentation agents); docs/source = immutable source conversions
project-memory/                  # orchestration memory
```

Modules (API): `access` (auth, sessions, MFA, users, roles, break-glass), `centers` (centers, programs, settings/config), `students` (students, assignments, enrollments, merge, import), `credentials`, `devices` (enrolment, heartbeat, roster, readiness), `attendance` (scans, interpretation, sessions, present, day close), `live` (SSE), `corrections` (manual entries, corrections, approvals, periods, paper back-entry), `reporting` (reports, monthly summaries, exports), `audit` (viewer, chain verification), `privacy` (DSR export, anonymise, retention), `integration` (dormant external identifiers, outbox — no endpoints exposed, API-013), `ops` (health, readiness, metrics, fleet view).

Package manifests (`package.json`, lockfile) are owned by the orchestrator. Dependencies are pre-installed; if an agent truly needs a new dependency it must record it in its handoff instead of installing it.

## 2. HTTP conventions
- Base `/api/v1`. JSON snake_case field names (matches DOC-015 examples). Instants ISO-8601 with offset; dates `YYYY-MM-DD`; months `YYYY-MM`.
- Request bodies: `z.strictObject` (unknown fields → 400 validation-error). Max lengths per DOC-013.
- List responses: `{ items: [...], next_cursor: string|null }`, `limit` default 50 max 200, stable order `(occurred_at|created_at, id)`.
- Errors: `application/problem+json` `{type, title, status, detail?, instance?, request_id, errors?: [{path, message}] , display?: {family}}`. Types (slug): `validation-error`(400/422), `unknown-credential`(422), `idempotency-key-required`(400), `idempotency-key-mismatch`(422), `request-in-progress`(409), `unauthenticated`(401), `mfa-required`(401), `forbidden`(403), `not-found`(404), `conflict`(409, e.g. optimistic lock version mismatch / open session exists), `period-locked`(409 unless approval path), `rate-limited`(429 + Retry-After), `server-error`(500/503).
- Optimistic locking: mutable resources carry `version`; PATCH requires `If-Match: <version>` or body `version`; mismatch → 409 conflict (FR-053).
- Every state-changing request writes an `audit_event` in the same transaction (DOC-015 §17).
- Logs (pino JSON): `request_id`, `user_id|device_id`, `center_id`; never names or full codes (API-017).

## 3. Authentication contract (web foundation depends on this)
| Method & path | Body | Response |
|---|---|---|
| POST /api/v1/auth/sign-in | `{login, password}` | 200 `{status:"ok"|"mfa_required"|"mfa_enrolment_required", user?:Me}`; sets `bkl_sid` cookie (pre-MFA session if MFA pending). 401 on bad credentials (generic message), lockout → 429 |
| POST /api/v1/auth/mfa/verify | `{code}` | 200 `{status:"ok", user:Me}` |
| POST /api/v1/auth/mfa/enrol | `{}` → `{otpauth_url, qr_svg, secret}`; then POST /auth/mfa/enrol/confirm `{code}` |
| POST /api/v1/auth/sign-out | — | 204 |
| GET /api/v1/auth/me | — | `Me = {user_id, login, display_name, locale:"bn"|"en", roles:[{role, center_id|null}], centers:[{center_id, center_code, name, time_zone}], permissions:[string], csrf_token, session_expires_at, idle_timeout_s}` |
| POST /api/v1/auth/password | `{current_password, new_password}` | 204 |
| PATCH /api/v1/users/me | `{locale}` | `Me` (allowed during sign-in steps; audited `user.locale_changed`) |
All non-GET staff requests require header `X-CSRF-Token` = `Me.csrf_token`. Station requests use `Authorization: Bearer <device credential>` and no cookie.

## 4. Roles and permissions
Roles (DOC-013 21.10): `center_staff`, `center_lead`, `hq_viewer`, `hq_admin`, `technical_admin`, `auditor`. Center-scoped roles carry `center_id`; HQ roles have `center_id = null` (all centers). The permission catalogue and role→permission matrix live in `packages/contracts/src/permissions.ts` (derived from DOC-017 / DOC-004 role matrix / BR-ATT-026). Technical Administrator has **no** routine access to student personal data (break-glass only, FR-077).

## 5. Station contract
- `POST /api/v1/scans` body: single envelope `{event_id(uuidv7), station_id, occurred_at, sequence, value, offline?:boolean, provisional_outcome?}` or `{batch:[envelope…]}` (≤ 100); header `Idempotency-Key` = event_id (batch: key per envelope inside, header = batch id). Response 200 `{event_id, outcome, display:{family, short_name?}, recorded_at}` (batch: `{results:[…]}`). Outcomes: `arrival|departure|ignored_repeat|unknown|revoked|inactive|other_center|checked_out_today|suppressed|error`. Families: `youre_in|goodbye|already_done|ask_teacher` (+ station-local `not_saved`).
- `POST /api/v1/devices/{id}/heartbeat` `{app_version, queue_depth, oldest_queued_at?, persistence_granted, storage_estimate?, scanner_mode, readiness, last_scan_at?, device_time}` → `{server_time, clock_offset_s, config_version, roster_version, settings:{…station-relevant config}}`.
- `GET /api/v1/devices/{id}/roster?since_version=` → `{version, center_id, items:[{value_hash, student_id, short_display_name, status}], hash_salt_id}`; station hashes scanned value with the same per-center roster salt (roster salt ≠ storage pepper) to resolve offline.

## 6. Live feed (SSE) event types
`event: scan` (raw outcome incl. rejections, masked), `session.opened`, `session.closed`, `session.updated` (corrections/flags), `station.status`, `attention.changed`, `heartbeat` (every 15 s). `data` JSON always includes `center_id`, `at`, ids; staff screens refetch detail through REST. `id:` = live_feed.id.

## 7. Domain package API (packages/domain)
**Authoritative signature: `packages/domain/src/interpret.ts` (`InterpretContext`, `InterpretResult`).** Summary (superseded by the code): `interpretScan(ctx) -> {outcome, action:'open'|'close'|'reopen'|'none', reason, rule, flags[], alerts?}` (`reopen` only under multi-visit policy P3). Use `wire.ts` converters (`toDomain*`/`toWire*`, `ruleConfigFromSettings`, `scanValuePatternFromSettings`) — never hand-map lowercase DB states to PascalCase domain states or minutes to seconds. `replay.ts` re-interprets a student's day in occurred_at+sequence order (offline sync). Original summary: where ctx = `{now, occurredAt, credential:{status}|null, student:{status, activeEnrollmentAtCenter, assignedToCenter}|null, openSession|null, lastClosedSession|null, lastArrivalAt, lastDepartureAt, config:{arrivalGuardS, departureGuardS, multiVisitPolicy:'P1'|'P2'|'P3'|'P4', reentryGapS, maxStayS, longStayS, clockToleranceS}, timeZone}`; plus `businessDate(instant, tz)`, `durationSeconds`, `displayMinutes`, `sumThenRound`, `isAttendedDay`, `validateScanValue(value, pattern)`, `dayCloseInstant(date, tz, localTime)`. Unit-tested against BR-ATT-001…036 and the TC-* cases in DOC-021.

## 8. Testing contract
- API integration tests use a real PostgreSQL: `DATABASE_URL_TEST` (default `postgres://postgres@localhost:5432/bkl_test`); helper `src/core/testing` creates an isolated database per test file from migrations and provides factories (center, program, staff user with role, device, student+credential).
- Test names reference requirement / test-case IDs (e.g. `it('TC-ARR-001 FR-018 first valid scan creates arrival')`) so the RTM can be generated by grepping.
- Local PostgreSQL 16 for this environment: `/usr/lib/postgresql/16/bin`, data dir `/tmp/pgdata`, socket `/tmp`, port 5432, user `postgres` trust auth. Start: `su postgres -c "/usr/lib/postgresql/16/bin/pg_ctl -D /tmp/pgdata -l /tmp/pgdata/log -o '-p 5432 -k /tmp' start"`.

## 9. Foundation facts (added after the foundation wave, binding)
- Test harness: `apps/api/src/core/testing` — `useTestApp()` / `useTestDatabase()`, factories, `signIn(app, user)` (completes MFA). One cloned DB per test file from a migrated template.
- Migrations 0001–0006 exist; new work adds `0007_*`, `0008_*` … Feature agents running in the same wave must use the migration number range assigned in their brief to avoid collisions.
- `apps/api/src/core/seams.test.ts` fails when contracts and domain vocabularies drift; update both sides (and `stf.flag.*` in en+bn) when adding a flag/outcome.
- Settings: resolve per-center config through the settings service, then `validateRuleConfig` on the resolved config before use.
- `.env` at repo root (copy `.env.example`); API scripts load it with `--env-file-if-exists`.
- Bangla strings not in `BN_RESEARCH_QUOTED_KEYS` are drafts pending native review (LOC-04, blocker BLK in ASSUMPTIONS_AND_BLOCKERS).
