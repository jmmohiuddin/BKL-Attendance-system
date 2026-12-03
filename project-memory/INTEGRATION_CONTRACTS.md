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

## 10. Students, credentials and import facts (WP-C5/C6/C7)
- Contracts: `packages/contracts/src/students.ts`, `credentials.ts`. Migration `0020_students_credentials.sql`.
- Drafts (FR-062) are stored as `student.status='inactive'` + `record_state='draft'` (DB CHECK); the API reports `status:'draft'`. Scan code reading the raw `student.status` therefore never accepts a draft.
- Merge (FR-063): the duplicate gets `status='merged'`, `merged_into=<survivor>`; its open `credential_assignment` rows are ended and re-created for the survivor (reason `merged`), so a credential's assignment history can name two students along a merge chain (`bkl_student_merged_into(from,to)`). Attendance rows keep their original `student_id`; readers resolve via `merged_into`.
- Transfer (FR-060): old `student_center_assignment.valid_to = effective_date` (exclusive), new one from that date; credentials re-assigned at the new center (reason `transferred`).
- Every change that affects scanning bumps `roster_version.version` of each affected center in the same transaction (`modules/credentials/roster.ts`: `bumpRosterVersion`, `bumpRosterForStudent`).
- Global setting `consent_gate` (boolean, default false, HQ): when true a student without `consent_reference` cannot be made active; the scan pipeline should reject such a student with staff reason 'consent missing' (TC-FR-015, attendance module).
- Credential values: normalise with `normaliseValue(pattern, raw, 'scanned'|'typed')` from `modules/credentials/values.ts` (typed values skip the configured prefix/suffix) before hashing with the pepper.
- Lock order for student-related writes: `student` row (`FOR UPDATE`) first, then `scan_credential` / enrollment rows. Code that changes a credential or a student's status must follow it (withdrawal suspends codes; a code change locks its owner first).
- A center that sees only an ended assignment of a still-usable code (moved away by transfer/merge) reads its history but gets 404 on changes. Transfer and merge bump `student.version`; their audit summaries carry `credential_ids` of moved codes.
- `GET /students?consent_missing=true` lists students without a consent reference (DOC-046 §9 reconciliation). Scan readiness `no_active_enrollment` uses the same enrollment window as `bkl_scan_student_facts` (started, not ended before today).
- Attendance team: the register enforces `consent_gate` only when a record becomes or stays Active; students made active before the gate was switched on are not blocked at the station until the scan pipeline checks `consent_gate` + `student.consent_reference` (TC-FR-015).

## 11. Attendance core facts (WP-C1..C4)
- Code: `apps/api/src/modules/attendance/*`, contracts `packages/contracts/src/attendance.ts` (+ additive `station.ts`), migration `0010_attendance_core.sql`. Endpoints: `POST /scans`, `GET /centers/{id}/present|sessions|unresolved-visits|scans|integrity-checks|test-card`, `POST /centers/{id}/test-card`, `GET /sessions/{id}`, `POST /sessions/{id}/resolution`.
- One scan = one transaction: raw ledger row (`raw_scan_event`, PK = event_id, UPDATE/DELETE rejected), attendance events, session, outbox, live feed and audit commit together. A reused event_id with different content is refused 422 `idempotency-key-mismatch` and raises an alert in its own transaction: audit `scan.event_id_conflict` + live `attention.changed` with `reason:'event_id_conflict'` (FR-024).
- `provisional_outcome:'suppressed'` = a read the station's debounce suppressed (BR-ATT-016): logged as raw outcome `suppressed`, reason `debounce_suppressed`, never interpreted, no attendance.
- Outbox `attendance.session.opened|closed|corrected`; live `session.opened|closed|updated`, `scan`, `attention.changed`; audit `scan.recorded`, `session.*`, `attendance.replayed`, `attendance.integrity_checked`, `test_card.issued`. Jobs `attendance-day-close` (per center at `day_close_local`) and `attendance-presence-sweep`.
- Late (offline) scans rebuild the student's day from the ledger unless staff touched it. Staff-touched = any staff-sourced/voided event, a `correction` row for (student, center, business_date), or an event carrying `correction_id`/`status_correction_id`: the late scan is then only recorded as out of order and flagged for review. Corrections (WP C10) must therefore write a `correction` row and link the events they create, and a voided session must also void its events, or a later replay can rebuild it.
- Resolution (FR-055/056): `departure_known` / `departure_unknown` also close a plain Open visit (close-the-day); `confirm` and `void` need an unresolved visit (409 `not_unresolved`); changes that need approval return 409 `approval_required` and belong to the corrections workflow.
- Pending for this module: the `consent_gate` scan rejection (TC-FR-015, §10) needs a new reason/outcome in `packages/domain` + contracts + `stf.flag.*`/reason strings in en+bn before the pipeline can check it.

## 12. Wave 1 integration facts (attendance + students/credentials, checked together)
- Migrations in use: `0010_attendance_core.sql`, `0020_students_credentials.sql` (0010 runs first and does not depend on 0020). Both are now part of the applied baseline: later work adds new files in its own assigned range and never edits them.
- FR-114 / TC-FR-015 consent gate is enforced at the station (supersedes the "pending" bullets in §10 and §11): `bkl_scan_student_facts` also returns `consent_referenced boolean`; when the global `consent_gate` setting is ON and the student has no `consent_reference`, the scan is rejected with outcome `inactive` (family `ask_teacher`, no name), staff reason `consent_missing`, rule `FR-114`, and creates no attendance. Domain: `StudentFacts.consentMissing?: boolean`, `SCAN_REASONS` gained `consent_missing`. This also blocks a departure scan of a child already inside when the gate is switched on (staff close the visit through the resolution flow).
- Scan reasons are free text on the wire (`ScanLogEntry.reason`); staff screens localise the outcome (`stf.outcome.*`), not the reason. If a screen starts showing reasons, add keys for every `SCAN_REASONS` value in en + bn.
- Devices (WP for `devices`): there is still no device registration / heartbeat / roster API; device rows exist only through the test factory or SQL. The future roster must mark a gated student without consent as not scannable and bump `roster_version` when `consent_gate` or a `consent_reference` changes.
- Test-card scan response: outcome `ignored_repeat` (family `already_done`) plus `readiness_check: true`; it is logged in `station_status_log` (audit `station.self_test`), never in the scan ledger.
- Verified end to end on a fresh database (migrate, bootstrap:admin, dev server): center, users with MFA enrolment and password change, student, generated + typed credential, device, arrival / repeat / unknown / revoked / suppressed (batch) / consent-gated scans, idempotency 400/422, present list, sessions, scan log, test card, resolution, other-center 404, missing-CSRF 403.

## 13. Wave 2 integration facts (devices + live presence + station PWA, checked together)
- Supersedes the §12 "no device registration API" bullet. Devices (WP-C8): `POST /devices/enrolment` (staff, `devices.enrol`) → 201 `{device, pairing_code, pairing_expires_at}` (code shown once, 30 min); station redeems with public `POST /devices/enrolment/redeem` (`STATION_ENROLMENT_REDEEM_PATH`) `{pairing_code, app_version}` → `{device_id, center_id, label, credential, mode?}`; every refusal is the same 401 `pairing_code_invalid` and is audited `device.pairing_failed` (reason only, never the code). Admin: `GET /devices`, `GET|PATCH /devices/{id}` (PATCH needs If-Match or body `version`, else 400 `version_required`), `POST /devices/{id}/revocation|replacement|pairing-code`, `GET /devices/{id}/status-log`, `GET /centers/{id}/stations` (404 for unknown center). Revoked credential → 401 `device_revoked`; revoked devices cannot be reactivated (DB trigger).
- Station-only routes accepting a device credential: `POST /scans`, `POST /devices/{id}/heartbeat`, `GET /devices/{id}/roster` (own device only, else 403). `devices.test.ts` TC-NFR-015 reads `apps/api/openapi.json` and fails if any other non-public route accepts a station credential: add new `user_or_device` routes to its allow-list deliberately, and regenerate openapi.json.
- Heartbeat enums: `scanner_mode` `keyboard_wedge|web_serial`; `readiness` `ready|not_detected|not_ready|unknown|degraded`; `queue_depth` ≤ 2^31−1 (else 400). Station-reported instants are moved onto server time with the measured clock offset. After a reconnection the station needs a new test-card scan to be Verified (FR-081). Response `settings` = all `SETTINGS` with `station: true`; `unsent_alert_min` is now `station: true` so the station's unsent-scan alert and the server's `unsent` attention item use the same threshold (NFR-031).
- Live (WP-C9): `GET /centers/{id}/today` `{center_id, business_date, server_time, last_event_id, status_strip, needs_attention, in_center_now, recent_activity}`; `last_event_id` deliberately trails the newest event by 10 s, so a resumed stream (`/centers/{id}/stream?last_event_id=` or `Last-Event-ID`) may repeat a few events: clients dedupe by id / refetch. `GET /centers/{id}/activity`, `GET /centers/{id}/attention`, `POST .../attention/{kind}/{subject_id}/acknowledgement|resolution` (audited + live `attention.changed`). Station credential on any of these → 403; other center → 404. SSE event types unchanged (§6); `station.status` is published by the station watch (every 30 s and on heartbeat).
- Migrations in use after wave 2: 0030 devices_live, 0031 live_read_paths (range 0030–0039 = devices/live), plus 0040/0041, 0050/0051, 0060/0061, 0080/0081 from other groups (still being added while this check ran). All run cleanly in order on a fresh database.
- Production build (`tsconfig.build.json`) excludes only `*.test.ts` and `src/core/testing/**`: shared test helpers must live in `src/core/testing/` (e.g. `reporting-fixtures.ts`), otherwise `pnpm -r build` fails on the vitest `inject` typing.
- Contract drift noted (foundation, not changed): `POST /auth/password` answers 200 `{status, user}`, not 204 as in §3.
- Verified end to end on a fresh database (migrate, bootstrap:admin, server): admin MFA enrolment + password change, two centers, student + generated credential, enrolment + redeem (wrong/reused code 401), heartbeat (offset, station settings), roster (hash only), arrival + unknown scans, Today/activity/attention/stations/status-log, SSE replay with ids and masked values, station credential 403 on staff routes, PATCH 400/200/409, missing CSRF 403, other-center lead 404 on Today/device/stream, revoke → 401 `device_revoked` on heartbeat and scans (38/38 checks).

## 14. Wave 3 integration facts (corrections + periods + paper + audit, history + reports + monthly + exports, checked together)
- Code: `apps/api/src/modules/corrections/*` (migrations 0040, 0041), `audit/*`, `reporting/*` (0050, 0051); contracts `corrections.ts`, `audit.ts`, `reporting.ts`. Migration ranges: 0040–0049 corrections/audit, 0050–0059 reporting. On a fresh DB the set 0001…0061 + 0080 runs cleanly in order (0081 was present earlier in this check and later removed by its owner).
- Endpoints: `POST|GET /corrections`, `GET /corrections/{id}` (Center Staff: 403 `history_limit` outside `staff_history_days`), `POST /corrections/{id}/approval|rejection|reversal|undo`; `GET /reporting-periods?center_id`, `POST /centers/{id}/reporting-periods/{YYYY-MM}/lock|unlock` (body `{version, note?}`; unlock is HQ only), `GET /reporting-periods/changes?center_id&month` (month required); `POST|GET /centers/{id}/paper-incidents`, `GET /paper-incidents/{id}`, `POST /paper-incidents/{id}/entries|closure`; `GET /audit-log`, `/audit-log/export` (MFA), `POST /audit-log/verification`, `GET /audit-log/digests`; `GET /history/sessions[/{id}]`, `/history/corrections`, `/history/activity`; `GET /reports/daily-register|unresolved-visits|corrections-log|rejected-scans`; `GET /attendance-summaries?center_id&month` (400 for a month not yet started), `POST /attendance-summaries/regeneration`; `POST|GET /exports`, `GET /exports/{id}[/file]` (own exports only, `no-store`, expired = 404 `export_expired`).
- Corrections request bodies are strict (no `center_id` on session-targeted types); `void`, `move_student` and time shifts > 60 min need `confirmed: true`. A staff `void` comes back `approval_status: 'pending'`; the proposer cannot approve it (403); a Center Lead can.
- Month lock (BR-ATT-027): every writer that reads `reporting_period` before changing attendance must first take `pg_advisory_xact_lock_shared(hashtextextended('period:<center_id>:<YYYY-MM>', 43))`; lock/unlock take it exclusively. Both corrections (`periodStateOf`) and attendance resolution (`attendance/sessions.ts periodLocked`, fixed in this check) now do. Advisory key spaces in use: 42 correction decisions, 43 period, 44 paper row.
- Late changes to a past month: call `enqueueMonthlySummary(tx, centerId, month)` (reporting/jobs). `GET /attendance-summaries` may write a new revision + `monthly_summary.generated` audit (also for read-only roles). Summary `status` = `provisional` while unresolved visits remain or the month has not ended.
- Audit chain checks must use `verifySnapshot` (REPEATABLE READ), never `verifyAll` inside a write transaction. Off-system digest copy is a structured log line (`export_ref='app-log:audit_digest'`) until an object-store/email target is configured.
- `export_file.export_id` references `export_log` without ON DELETE: the privacy retention job relies on `checkReferences: true` to skip export_log rows whose file the hourly `reporting.export_purge` has not removed yet.
- Verified end to end on a fresh database (migrate, bootstrap:admin, server on a scratch DB/role, no .env written): 74/74 checks — centers, 5 roles with MFA enrolment, students + generated codes, device enrol/redeem, scans (arrival, unknown), corrections (CSRF 403, VR 400, station 403, other center 404, idempotent replay, stale 409, undo, confirmed void → pending → self-approve 403 → lead approve), period lock / lead unlock 403 / HQ unlock / changes list, paper incident (created, already_entered, closed incident refuses), history + evidence + name search, all four reports, monthly summary (provisional, future 400, regeneration), CSV/XLSX exports (BOM + schema_version, staff 403, other user 404), audit log/verification/digests/export, hq_viewer correction 403.
