# Acceptance criteria per module

Summary of what each module must do to be accepted, with the requirement families it carries, the
automated evidence in this repository and what still needs external evidence. Detailed criteria
per requirement are in DOC-003/DOC-004/DOC-018 and per test case in DOC-021; traceability is in
`project-memory/REQUIREMENTS_TRACEABILITY.md`. Status words come from
`project-memory/PROGRESS_TRACKER.md` as of 2026-12-03 and are not re-verified here.

Requirement ranges per module are indicative groupings for reading; the authoritative
requirement-to-module mapping is `project-memory/REQUIREMENTS_TRACEABILITY.md`.

"Automated evidence" means tests that exist in the repository. Results are produced by the test
runs in CI and the release evidence (WP-J4); this page does not claim a pass.

## Station (kiosk) - `apps/web/src/station`

| Item                           | Content                                                                                                                                                                                                                                                                                                                                                                                 |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Scope                          | Capture (keyboard wedge, Web Serial), child feedback states S0-S12, offline queue and roster cache, readiness and test card, staff mode                                                                                                                                                                                                                                                 |
| Requirements                   | FR-001..FR-012, FR-033..FR-036, FR-080..FR-083, FR-096..FR-101, UX-001..UX-010, NFR-001..NFR-002, NFR-036, HW-002, HW-016, HW-017, SEC-003                                                                                                                                                                                                                                              |
| Key acceptance criteria        | One scan gives one outcome screen within the confirmation time; the server is waited for up to 3 s, then the durable local save confirms; no durable save in 5 s shows "Not saved"; four child families plus "Not saved", amber never red, only the short name (if enabled); no confirmed scan is lost across restart, power loss or offline days; keyboard mode never says "connected" |
| Automated evidence             | `apps/web/src/station/__tests__/` (controller, pipeline, keyboardWedge, storage, sync, presence, ui, units)                                                                                                                                                                                                                                                                             |
| External evidence still needed | HIL bench with the chosen scanner and real worksheets (DEP-001, DEP-006); child usability rounds (WP-G6); power-loss fault injection (WP-G4)                                                                                                                                                                                                                                            |
| Deviations to accept           | FR-012 staff mode uses a station PIN (awaiting BKL); confirmation mode default "short name" until usability round 1 (OQ-021)                                                                                                                                                                                                                                                            |

## Scan ingestion and attendance - `apps/api/src/modules/attendance`, `packages/domain`

| Item                           | Content                                                                                                                                                                                                                                                                                           |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Requirements                   | FR-013..FR-032, FR-037..FR-047, BR-ATT-001..BR-ATT-036, NFR-003..NFR-005, NFR-013..NFR-015                                                                                                                                                                                                        |
| Key acceptance criteria        | Idempotent scan submission (Idempotency-Key, client event ID); immutable raw scan ledger; arrival/departure pairing by student with the provisional guards; re-interpretation in occurred-at order for offline batches; day close turns open visits into Incomplete without inventing a departure |
| Automated evidence             | `apps/api/src/modules/attendance/{scans,sessions,sync}.test.ts`; `packages/domain/test/*`                                                                                                                                                                                                         |
| External evidence still needed | Load and latency targets (NFR-003..005) with k6 on staging (WP-G3); E2E-001/002 on the bench                                                                                                                                                                                                      |

## Live presence - `apps/api/src/modules/live`, `apps/web/src/staff/features/today`

| Item                           | Content                                                                                                                                                         |
| ------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Requirements                   | FR-037, FR-040, FR-054, FR-055, FR-100, NFR-006, UX-011..UX-016, SEC-043                                                                                        |
| Key acceptance criteria        | Present list per center only; freshness label Live / Delayed / Stale / Offline; attention queue with fixes; close the day until every child is out or explained |
| Automated evidence             | `apps/api/src/modules/live/live.test.ts`; `apps/web/src/staff/features/today/today.test.tsx`, `e2e/today-smoke.pw.ts`                                           |
| External evidence still needed | Push latency 5 s p95 (NFR-006) measured on staging                                                                                                              |

## Students and credentials - `apps/api/src/modules/students`, `credentials`

| Item                           | Content                                                                                                                                                                                                                                                                                     |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Requirements                   | FR-056..FR-068, DATA-003, DATA-014, FR-114, SEC-035 (system part)                                                                                                                                                                                                                           |
| Key acceptance criteria        | Minimum fields only; duplicate warning; status rules (only Active can scan); several codes per student; opaque card codes; values stored as keyed hash plus encrypted value and shown masked; import with dry run and reversible batches; consent reference field and optional consent gate |
| Automated evidence             | `apps/api/src/modules/students/*.test.ts`, `apps/api/src/modules/credentials/*.test.ts`, `apps/web/src/staff/features/students/students.test.tsx`                                                                                                                                           |
| External evidence still needed | Real worksheet code format (OQ-001/OQ-002); BKL student number format (OQ-028)                                                                                                                                                                                                              |

## Corrections, periods and paper back-entry - `apps/api/src/modules/corrections`

| Item                           | Content                                                                                                                                                                                                                                                                                        |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Requirements                   | FR-048..FR-055, FR-105, BR-ATT-023, BR-ATT-026, BR-ATT-027                                                                                                                                                                                                                                     |
| Key acceptance criteria        | Corrections are linked records, originals kept; reason always, note for "Other"; authority by role and record age with a different approver; single-staff self-approval flagged; locked months flagged "changed after reporting"; paper rows checked for existing records with keep or correct |
| Automated evidence             | `apps/api/src/modules/corrections/corrections.test.ts`; `packages/domain/test/corrections.test.ts`; `apps/web/src/staff/features/corrections/corrections.test.tsx`                                                                                                                             |
| External evidence still needed | BKL approval of the authority matrix (OQ-015, DEC-021)                                                                                                                                                                                                                                         |

## Reporting and exports - `apps/api/src/modules/reporting`, `apps/web/src/staff/features/reports`

| Item                           | Content                                                                                                                                                                   |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Requirements                   | FR-084..FR-090, BIZ-009, DATA-017, SEC-018..SEC-020                                                                                                                       |
| Key acceptance criteria        | Six center reports (DEC-022); provisional/final labelling; monthly summary revisions; exports CSV UTF-8 or XLSX, logged, MFA, expiring links (24 h)                       |
| Automated evidence             | `apps/api/src/modules/reporting/{reports,history,monthly,exports,performance}.test.ts`; `apps/web/src/staff/features/reports/reports.test.tsx`, `e2e/reports-smoke.pw.ts` |
| External evidence still needed | AB Report field list (OQ-014); pilot AB Report comparison (TC-PIL-002)                                                                                                    |

## Devices - `apps/api/src/modules/devices`, `apps/web/src/staff/features/devices`

| Item                           | Content                                                                                                                                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Requirements                   | FR-078..FR-083, FR-010, NFR-029, HW-016, HW-020 (system part)                                                                                                                              |
| Key acceptance criteria        | One-time pairing code (30 min); station credential separate from staff; revoke is final; replace creates a new station; heartbeat, silence and unsent alerts; test card recorded as a test |
| Automated evidence             | `apps/api/src/modules/devices/devices.test.ts`                                                                                                                                             |
| External evidence still needed | Replacement drill under 30 minutes (NFR-037, `docs/station/replacement.md`)                                                                                                                |

## Access, centers and settings - `apps/api/src/modules/access`, `centers`

| Item                           | Content                                                                                                                                                                                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Requirements                   | FR-069..FR-077, SEC-004..SEC-017, DEC-007, DEC-008                                                                                                                                                                                         |
| Key acceptance criteria        | Deny by default; center isolation (out of scope returns 404); MFA for Center Lead, HQ Administrator, Technical Administrator, Auditor; lockout; idle and absolute timeouts; break-glass time-limited and reported; settings with HQ limits |
| Automated evidence             | `apps/api/src/modules/access/*.test.ts`, `apps/api/src/modules/centers/settings-rules.test.ts`, `apps/api/src/security-tests/`, `apps/web/src/staff/features/settings/settings.test.tsx`, `users/users.test.tsx`                           |
| External evidence still needed | BKL approval of the role set (OQ-012) and MFA scope (DEC-008)                                                                                                                                                                              |

## Audit - `apps/api/src/modules/audit`

| Item                           | Content                                                                                                                  |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| Requirements                   | FR-102..FR-104, SEC-026..SEC-029                                                                                         |
| Key acceptance criteria        | Audit event in the same transaction as the change; hash chain verifiable; daily digest; Center Lead sees own center only |
| Automated evidence             | `apps/api/src/modules/audit/{audit,audit-retention}.test.ts`                                                             |
| External evidence still needed | Off-system digest copy (FR-103/SEC-029, partial per tracker)                                                             |

## Privacy operations - `apps/api/src/modules/privacy`

| Item                           | Content                                                                                                                                                                               |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Requirements                   | DATA-019, BR-ATT-034, FR-114, SEC-035..SEC-041 (system parts)                                                                                                                         |
| Key acceptance criteria        | Data-subject requests with due dates; logged access export; one-way anonymisation after withdrawal; retention schedule visible; purge disabled until BKL sets periods; consent report |
| Automated evidence             | `apps/api/src/modules/privacy/privacy.test.ts`                                                                                                                                        |
| External evidence still needed | Counsel and BKL decisions (`docs/privacy/evidence-pack.md`); staff **Privacy requests** screen in progress, not released (procedure uses the API)                                     |

## Integration readiness (dormant) - `apps/api/src/modules/integration`

| Item                    | Content                                                                                                                    |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Requirements            | API-001..API-013, FR-110..FR-112, BIZ-006 (API-014 deferred P2)                                                            |
| Key acceptance criteria | Versioned `/api/v1` used by all UI; external identifier table; transactional outbox with relay disabled; OpenAPI published |
| Automated evidence      | `apps/api/src/modules/integration/integration.test.ts`; `apps/api/openapi.json`                                            |

## Operations - `apps/api/src/modules/ops`, `docs/ops`

| Item                           | Content                                                                                    |
| ------------------------------ | ------------------------------------------------------------------------------------------ |
| Requirements                   | OPS-001..OPS-015, NFR-029..NFR-034, NFR-093, NFR-094                                       |
| Key acceptance criteria        | Health and readiness, metrics, fleet view, station version gate, backup and restore drills |
| Automated evidence             | `apps/api/src/modules/ops/{ops,station-version}.test.ts`; `scripts/ops/tests/`             |
| External evidence still needed | Hosted deployment and real-host restore drill (blocked on OQ-031)                          |

## Field procedures and manuals (documentation)

| Item                           | Content                                                                                                                                         |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| Requirements                   | HW-005..HW-011, HW-015, HW-019, HW-020, OPS-016, OPS-017, OPS-023..OPS-025, UX-008, UX-029, SEC-001, SEC-024, SEC-025                           |
| Acceptance                     | Procedures in `docs/station/` and `docs/user/`; signed commissioning record, competence sign-off sheets and replacement drill record per center |
| External evidence still needed | Bench values (DEP-001/DEP-006), center survey (OQ-023/OQ-024), native Bangla review (LOC-04)                                                    |
