# API governance: versioning, change process and resource inventory

Requirements: API-001, API-002, API-009, API-012, API-013, API-015, API-018, FR-109, FR-111, NFR-088.
Source: `docs/source/v2/BKL-DOC-015_API-Specification.md`.

## Source of truth

- **Contract:** `apps/api/openapi.json` (OpenAPI 3.1.0, `info.version` 1.0.0) is generated from the route
  schemas (zod, in `packages/contracts/src/` and the route files). It is never edited by hand.
  - `pnpm --filter @bkl/api openapi:generate` rewrites it.
  - `pnpm --filter @bkl/api openapi:check` fails when it is out of date.
- **Explanations:** this folder. `node docs/api/check-openapi-coverage.mjs` fails when an operation in
  `openapi.json` has no guide entry, a guide names an operation that does not exist, or an example does
  not validate (see [README](README.md#the-documentation-gate)).
- **Interactive explorer:** Swagger UI at `/api/docs`. It is open outside production. In production it
  is available only with `API_DOCS_IN_PRODUCTION=true`, and then only to a signed-in user with
  `ops.read`.

## Versioning (API-009)

- All business routes live under `/api/v1`. Probes (`/health`, `/ready`) are not versioned.
- **Within v1 only additive changes are allowed:**
  - new operations
  - new optional request fields
  - new response fields
  - new enum values in responses, where clients are told to tolerate unknowns (event types, attention
    kinds, station event types)
  - new problem slugs or `code` values
  - new settings keys
- **Clients must tolerate additions:**
  - ignore unknown response fields and SSE event types
  - treat an unknown problem slug by its HTTP status
  - never depend on the order of object keys
- **Breaking changes go into `/api/v2` side by side with v1.** Breaking changes include:
  - removing or renaming a field, operation or enum value
  - making an optional request field required
  - changing a type or meaning
  - tightening validation of existing valid input
  - changing an error status
- **Retirement:** a v1 operation that is replaced is announced and kept for the agreed overlap period.
  During that time its responses carry `Deprecation` (RFC 9745) and `Sunset` (RFC 8594) headers with a
  `Link: <...>; rel="deprecation"` to the migration note.
  - No operation is deprecated in phase one.
  - The headers come from `apps/api/src/core/http/deprecation.ts`. Its list of deprecated routes
    (`DEPRECATED_ROUTES`) is empty in phase one; an entry with an invalid date, a sunset before the
    deprecation or a non-absolute link stops the API at startup (`deprecation.test.ts`).
  - Every registered route except `/health`, `/ready` and `/api/docs` sits under `/api/v1`
    (`apps/api/src/core/http/http.test.ts`, API-009).
  - The overlap period is **BKL-pending**. The proposal is at least one release cycle and never during
    a reporting-period close.
- **Station clients** are the one client fleet that BKL does not update directly. The server keeps
  accepting older station versions until `station_min_version` is raised. Below it, scans are refused
  with 426 `station-outdated` and the queue stays on the station. Raise the minimum only after the
  fleet view (`GET /ops/fleet`) shows every station on the new version, and only inside the update
  window (`station_update_from` to `station_update_to`).
- **Request strictness (API-018):** request objects are strict. An unknown field is 400 `validation-error`.
  Because of this, adding a request field is additive for the server but **not** for an older server
  receiving a newer client. Deploy the API before clients that send the new field.

## Schema versions on files and events (API-015)

| Artifact                    | `schema_version`        | Where                                                                      |
| --------------------------- | ----------------------- | -------------------------------------------------------------------------- |
| Exports (CSV / XLSX)        | `export.v1`             | `packages/contracts/src/reporting.ts`, every export file                   |
| Monthly Student Summary     | `attendance.summary.v1` | `GET /attendance-summaries`                                                |
| Integration event (dormant) | `attendance.event.v1`   | [integration events](../integration/events.md); not delivered in phase one |

A file or event whose meaning changes gets a new schema version. Consumers must check it.

## Change process

1. Change the zod contract and route. Add or adjust tests in the module.
2. Run `pnpm --filter @bkl/api openapi:generate` and commit `apps/api/openapi.json` together with the
   change.
3. Update the guide in `docs/api/endpoints/` (and `conventions.md` for a new problem slug or code).
   Then regenerate the field reference with `node docs/api/generate-reference.mjs`.
4. Run `node docs/api/check-openapi-coverage.mjs`.
5. In review, the reviewer confirms that the change is additive (or that it goes to `/api/v2`), that
   the new operation is in the inventory below, and that it does not break API-013.
6. Release notes ([release process](../ops/release/README.md)) list every contract change.

## Resource inventory (API-012)

All 131 operations of `openapi.json`, grouped by the phase-one resources of API-012.

| API-012 resource          | Operations (paths relative to `/api/v1`)                                                                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Centers                   | `/centers`, `/centers/{id}`, `/centers/{id}/settings`, `/settings/global`                                                                                                 |
| Programs                  | `/programs`                                                                                                                                                               |
| Students                  | `/students`, `/students/{id}`, `/students/duplicates`, `/students/counts`, `/students/{id}/assignments`, `/students/{id}/transfer`, `/students/{id}/merge`, `/imports/**` |
| Enrollments               | `/students/{id}/enrollments`, `/students/{id}/enrollments/{enrollmentId}`                                                                                                 |
| Credentials               | `/students/{id}/credentials`, `/credentials/{id}/revocation`, `/credentials/{id}/state`, `/credentials/{id}/replacement`, `/credentials/lookup`                           |
| Scans                     | `/scans`, `/centers/{id}/scans`, `/centers/{id}/test-card`                                                                                                                |
| Attendance events (read)  | `/history/activity`, `/centers/{id}/activity`, `/history/sessions/{id}` (original scans and events next to the corrections)                                               |
| Sessions                  | `/centers/{id}/sessions`, `/sessions/{id}`, `/sessions/{id}/resolution`, `/centers/{id}/unresolved-visits`, `/history/sessions`, `/centers/{id}/integrity-checks`         |
| Present list              | `/centers/{id}/present`, `/centers/{id}/today`, `/centers/{id}/stream`, `/centers/{id}/attention/**`                                                                      |
| Corrections and approvals | `/corrections/**`, `/history/corrections`, `/reporting-periods/**`, `/centers/{id}/reporting-periods/**`, `/centers/{id}/paper-incidents`, `/paper-incidents/**`          |
| Attendance summaries      | `/attendance-summaries`, `/attendance-summaries/regeneration`, `/reports/**`                                                                                              |
| Exports                   | `/exports`, `/exports/{id}`, `/exports/{id}/file`                                                                                                                         |
| Devices and heartbeat     | `/devices/**`, `/centers/{id}/stations`                                                                                                                                   |
| Audit log                 | `/audit-log`, `/audit-log/export`, `/audit-log/verification`, `/audit-log/digests`                                                                                        |

Operations that support the API-012 resources but are not resources of their own:

| Supporting group          | Operations                                   | Requirement                 |
| ------------------------- | -------------------------------------------- | --------------------------- |
| Sign-in and session       | `/auth/**`                                   | SEC-001 to SEC-012          |
| Users, roles, break-glass | `/users/**`, `/break-glass/**`               | FR-070 to FR-077, SEC-024   |
| Privacy                   | `/privacy-requests/**`, `/privacy/**`        | FR-113, FR-114, NFR-057     |
| Health and operations     | `/health`, `/ready` (unversioned), `/ops/**` | OPS-001 to OPS-012, NFR-037 |

## Not exposed in phase one (API-013)

The API has **no** routes for:

- `/external-identifiers` (external identifiers are stored fields on the student, with no resource of
  their own)
- `/integration-clients` (no client registrations or tokens)
- change feeds or webhooks (the SSE stream is a staff screen feed, not a partner feed)
- any IMS endpoint, credential, queue consumer or synchronisation job (FR-111)

`check-openapi-coverage.mjs` fails when `openapi.json` contains a path matching
`external-identifier`, `integration-client`, `webhook`, `ims`, `change-feed` or `changes-feed`.

`GET /reporting-periods/changes` is an approval log for locked periods, not a change feed. It is listed
in the checker as the one allowed exception.

This rule is OWASP API9 (improper inventory): no speculative endpoint is published.

## Payload budget (NFR-088)

| Message            | Budget  | Checked by `check-openapi-coverage.mjs`                                                           |
| ------------------ | ------- | ------------------------------------------------------------------------------------------------- |
| Scan request       | < 2 KB  | Rule 8: largest valid single-scan body computed from `openapi.json` (508 bytes)                   |
| Heartbeat request  | < 10 KB | Rule 9: largest heartbeat the reference station client can send, built and measured (9,924 bytes) |
| Heartbeat response | < 10 KB | Rule 9: largest response with every station setting at its maximum (1,932 bytes)                  |

The contract itself does not bound the scan and heartbeat requests (unbounded fractional seconds, free
`detail` keys). These are listed as known contract gaps in the checker and explained in
[station integration](station-integration.md#payload-budget-nfr-088). Measuring real traffic
(TC-RES-008, TC-PERF-010) is a bench activity owned by QA.

## CI integration

The following commands are meant to run in CI (wiring the pipeline is WP-I1; `openapi:check` is
already in `.github/workflows/ci.yml`, the others are not yet):

```sh
pnpm --filter @bkl/api openapi:check             # contract is current
node docs/api/check-openapi-coverage.mjs         # docs cover the contract, examples are valid
node --test docs/api/check-openapi-coverage.test.mjs
node docs/api/generate-reference.mjs --check
node docs/admin/generate-settings-reference.mjs --check
node docs/deployment/generate-env-reference.mjs --check
```

They need no database or network. They need the workspace packages installed.

### Validation against the running service (API-001, FR-109, TC-INT-008)

Two mechanisms together tie `openapi.json` to the service as it runs:

- `openapi:check` builds the real Fastify application, with every route and schema the server
  registers, and fails when the generated document differs from the committed one.
- Every route validates its request **and serialises its response** through the same zod schemas
  (`validatorCompiler` and `serializerCompiler` in `apps/api/src/app.ts`). A response that does not
  match its documented schema fails with a 500 instead of being sent, so every API integration test
  (`pnpm --filter @bkl/api test`, run in CI) is also a response-contract test.

The documentation gate adds the UI side (rule 6: no web call to an undocumented operation) and the
access side (rule 10: the documented permissions are the ones the handlers check). A black-box run
against a deployed staging service (unauthorised token, other center) belongs to the QA suite
([test strategy](../qa/test-strategy.md)).
