# BKL Attendance API documentation

Work packages WP-B1 (API contract governance) and WP-J1 (API documentation). Requirements: FR-109,
API-001, API-002, API-009, API-012, API-013, API-015, NFR-088, NFR-098. Test cases: TC-API-001,
TC-API-002, TC-INT-008, TC-NFR-044.

The BKL Student Attendance System has one internal HTTP API. The station kiosk (`/station/`) and the
staff app (`/staff/`) use only this API; there is no other way into the data (FR-109). Phase one has
**no external or IMS consumers**: nothing here is a public integration surface (API-013, see
[governance](governance.md#not-exposed-in-phase-one-api-013)).

## Documents

| Document                                                   | Contents                                                                                                       |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| [Overview](#overview) (this page)                          | Base URL, clients, the source of truth, how to read the reference                                              |
| [Authentication](authentication.md)                        | Staff sessions, CSRF, MFA, password rules and lockout; station bearer credentials; break-glass                 |
| [Conventions](conventions.md)                              | JSON, times, pagination, idempotency, optimistic locking, rate limits, headers and the problem catalogue       |
| [Endpoint guides](endpoints/README.md)                     | Every operation by module: who may call it, what it does, notable errors, examples                             |
| [Station integration](station-integration.md)              | Enrolment, heartbeat, roster, scans, offline batches, readiness                                                |
| [Live updates (SSE)](sse.md)                               | The center stream, event types, resume and fallback                                                            |
| [Governance](governance.md)                                | Versioning and deprecation, change process, resource inventory (API-012/013), payload budgets, schema versions |
| [Generated reference](reference.md)                        | Every operation's parameters and fields, generated from `apps/api/openapi.json`                                |
| [`generate-reference.mjs`](generate-reference.mjs)         | Regenerates `reference.md` (`--check` fails when it is stale)                                                  |
| [`check-openapi-coverage.mjs`](check-openapi-coverage.mjs) | Documentation gate: every operation documented, examples valid, no undocumented calls from the web app         |

Related documents owned by other work packages: [integration events](../integration/events.md)
(`attendance.event.v1`, dormant outbox), [security](../security/) (threat model and controls),
[operations handbook](../ops/README.md), [QA test strategy](../qa/test-strategy.md).

## Overview

| Item             | Value                                                                                                                                                      |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Base path        | `/api/v1` on the service host (`BASE_URL`), HTTPS only in production (`BASE_URL` must be `https://`, `apps/api/src/config.ts`)                             |
| Probes           | `GET /health` (liveness), `GET /ready` (database + schema version), `GET /api/v1/ops/ready` (adds the job scheduler)                                       |
| Format           | JSON (`application/json`), `snake_case` fields; errors `application/problem+json` (RFC 9457)                                                               |
| Specification    | OpenAPI 3.1, generated from the route schemas and committed as `apps/api/openapi.json` (131 operations)                                                    |
| Interactive docs | Swagger UI at `/api/docs`: always on outside production; in production only when `API_DOCS_IN_PRODUCTION=true` and the caller is signed in with `ops.read` |
| Clients          | Station kiosk PWA (device bearer credential) and staff web app (session cookie + CSRF). No third-party clients in phase one                                |
| Time zone        | Instants are UTC ISO-8601 with offset; business dates are local to the center (default `Asia/Dhaka`)                                                       |

### Source of truth

The route schemas in `apps/api/src/modules/*/routes.ts` (zod schemas from `packages/contracts/src`)
are authoritative. `apps/api/openapi.json` is generated from them:

```bash
pnpm --filter @bkl/api openapi:generate   # rewrite apps/api/openapi.json after a route change
pnpm --filter @bkl/api openapi:check      # exit 1 when the committed file differs from the running routes
node docs/api/generate-reference.mjs      # rewrite docs/api/reference.md from openapi.json
node docs/api/check-openapi-coverage.mjs  # documentation gate (see below)
```

`openapi:check` builds the real Fastify application (no database connection) and compares its spec
with the committed file, so "the OpenAPI document is validated against the running service" (FR-109,
API-001, NFR-098). The documentation gate then checks that the documents in this folder still describe
that spec.

### The documentation gate

`node docs/api/check-openapi-coverage.mjs` exits 1 when any of these fail:

1. Every operation in `openapi.json` is documented in an endpoint guide, as a heading or table cell
   written `` `METHOD /path` `` (path relative to `/api/v1`, or absolute for `/health` and `/ready`).
2. No endpoint guide documents an operation that does not exist (stale documentation).
3. Every JSON example marked `<!-- example: METHOD /path request|response STATUS -->` validates against
   the matching schema in `openapi.json`; examples marked `<!-- example: problem -->` validate against
   the problem schema in `packages/contracts/src/problems.ts`.
4. Every problem slug in `PROBLEM_CATALOGUE` is listed in [conventions](conventions.md).
5. No operation path matches the phase-one exclusions of API-013 (external identifiers, integration
   clients, webhooks, change feeds, IMS).
6. Every `/api/v1/...` URL written in the web app sources (`apps/web/src`, tests excluded) matches an
   operation in `openapi.json`. Where the call names its method (`api.get(...)`, `api.post(...)`,
   `apiRequest(path, { method })`), the method must match too (FR-109: "a UI calls an undocumented
   endpoint" fails).
7. `reference.md` is current (`generate-reference.mjs --check`).
8. The largest valid single-scan request body that `openapi.json` allows stays under the 2 KB budget
   of NFR-088.
9. The heartbeat response (with the station settings of the catalogue) and the largest heartbeat the
   reference station client can send stay under the 10 KB budget of NFR-088.
10. Every permission a route handler checks (`requirePermission`, `authorise`, `requireAny`) is named
    in the "Who" column of its endpoint guide, and every permission named there exists in
    `packages/contracts/src/permissions.ts`.

Rules 8 and 9 also compute the bound that the **contract** enforces. Where the contract leaves a
message unbounded, the gap is listed in `KNOWN_CONTRACT_GAPS` in the script and printed on every run;
see [payload budget](station-integration.md#payload-budget-nfr-088). The rules themselves are tested
with `node --test docs/api/check-openapi-coverage.test.mjs`.

CI should run it after `openapi:check` (the CI workflow is owned by WP-I1, see
[integration notes](governance.md#ci-integration)).

## Quick start (local)

```bash
cp .env.example .env              # then replace every secret (see docs/deployment)
pnpm --filter @bkl/api migrate
pnpm --filter @bkl/api bootstrap:admin
pnpm dev:api                      # http://localhost:3000, Swagger UI at /api/docs
```

A first request sequence for a staff client is in [authentication](authentication.md#sign-in-sequence);
for a station it is in [station integration](station-integration.md#lifecycle).
