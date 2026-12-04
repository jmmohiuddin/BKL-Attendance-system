# Integration events (dormant in phase one)

Work package WP-B2 (FR-110, FR-111, FR-112, API-013 .. API-016, DATA-014, NFR-011, NFR-032).

## What exists in phase one

- **Outbox.** The attendance module writes one `outbox` row in the same transaction as every
  attendance session change. The event types are `attendance.session.opened`, `.closed` and
  `.corrected`. The payload follows `attendance.event.v1`, described below.
- **One closing event per session (FR-112).** Every session that leaves the Open state gets exactly
  one closing row, whatever path closed it. Later changes add `.corrected` rows, never a second
  closing row (test `apps/api/src/modules/integration/outbox-closing.test.ts`, TC-API-003):

  | Path that closes the visit             | Closing `event_type`           | Payload `state` | Payload `source` |
  | -------------------------------------- | ------------------------------ | --------------- | ---------------- |
  | Live departure scan                    | `attendance.session.closed`    | `closed`        | `scan`           |
  | Offline replay (departure in a batch)  | `attendance.session.closed`    | `closed`        | `scan`           |
  | Staff adds the departure on open visit | `attendance.session.closed`    | `closed`        | `staff`          |
  | Day close (no departure: Incomplete)   | `attendance.session.corrected` | `incomplete`    | `system`         |

- **No delivery.** Phase one has no delivery worker, queue consumer, webhook, change feed or sync
  job (FR-111, API-016, DOC-013 21.22). `outbox.delivered_at` stays null. The backlog is shown
  as information only:
  - `GET /api/v1/ops/status` returns it as `outbox.undelivered` with `delivery_enabled: false`.
  - `/api/v1/ops/metrics` returns it as the metric `bkl_outbox_undelivered`.
- **External identifiers.** The `external_identifier` table (FR-110, DATA-014) exists and is
  empty. No endpoint reads or writes it. The application role may only SELECT and INSERT it, never
  UPDATE or DELETE. A child's identifiers are included in the privacy access export (SEC-037).
- **No integration surface.** There are no integration clients, credentials, scopes or
  permissions, and no Information Management System (IMS) configuration keys (API-013, API-014,
  NFR-011). The test `apps/api/src/modules/integration/integration.test.ts` checks this
  (TC-API-001 .. TC-API-004, TC-NFR-011).

## Designed scopes (API-014, phase P2: not issued)

`students:read`, `students:write`, `identifiers:write`, `attendance:read`,
`attendance.summary:read`, `centers:read`.

No scope may create or change attendance events. They are listed in
`packages/contracts/src/integration.ts` (`DORMANT_INTEGRATION_SCOPES`) for design review only.

## Consumer rules (when delivery is enabled in a later phase)

- De-duplicate on `event_id`. Delivery is at least once.
- For each `session_id`, keep the highest `revision`. A `corrected` event names the event it
  replaces in `supersedes`.
- Payloads carry identifiers and times only: no names, no codes.

## JSON Schema: attendance.event.v1

The schema below is generated from `attendanceEventV1Schema` with `z.toJSONSchema`. The
integration test fails if this block and the contract drift apart.

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "type": "object",
  "properties": {
    "schema_version": {
      "type": "string",
      "const": "attendance.event.v1"
    },
    "event_id": {
      "type": "string",
      "format": "uuid",
      "pattern": "^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$"
    },
    "event_type": {
      "type": "string",
      "enum": [
        "attendance.session.opened",
        "attendance.session.closed",
        "attendance.session.corrected"
      ]
    },
    "student_id": {
      "type": "string",
      "format": "uuid",
      "pattern": "^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$"
    },
    "center_id": {
      "type": "string",
      "format": "uuid",
      "pattern": "^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$"
    },
    "session_id": {
      "type": "string",
      "format": "uuid",
      "pattern": "^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$"
    },
    "business_date": {
      "type": "string",
      "format": "date",
      "pattern": "^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))$"
    },
    "state": {
      "type": "string",
      "enum": ["open", "closed", "incomplete", "voided"]
    },
    "arrival_time": {
      "type": "string",
      "format": "date-time",
      "pattern": "^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d+)?)?(?:Z|([+-](?:[01]\\d|2[0-3]):[0-5]\\d)))$"
    },
    "departure_time": {
      "anyOf": [
        {
          "type": "string",
          "format": "date-time",
          "pattern": "^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d+)?)?(?:Z|([+-](?:[01]\\d|2[0-3]):[0-5]\\d)))$"
        },
        {
          "type": "null"
        }
      ]
    },
    "duration_seconds": {
      "anyOf": [
        {
          "type": "integer",
          "exclusiveMinimum": 0,
          "maximum": 9007199254740991
        },
        {
          "type": "null"
        }
      ]
    },
    "occurred_at": {
      "type": "string",
      "format": "date-time",
      "pattern": "^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d+)?)?(?:Z|([+-](?:[01]\\d|2[0-3]):[0-5]\\d)))$"
    },
    "recorded_at": {
      "type": "string",
      "format": "date-time",
      "pattern": "^(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))T(?:(?:[01]\\d|2[0-3]):[0-5]\\d(?::[0-5]\\d(?:\\.\\d+)?)?(?:Z|([+-](?:[01]\\d|2[0-3]):[0-5]\\d)))$"
    },
    "source": {
      "type": "string",
      "enum": ["scan", "staff", "paper", "system"]
    },
    "device_id": {
      "anyOf": [
        {
          "type": "string",
          "format": "uuid",
          "pattern": "^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$"
        },
        {
          "type": "null"
        }
      ]
    },
    "revision": {
      "type": "integer",
      "minimum": 1,
      "maximum": 9007199254740991
    },
    "supersedes": {
      "anyOf": [
        {
          "type": "string",
          "format": "uuid",
          "pattern": "^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$"
        },
        {
          "type": "null"
        }
      ]
    }
  },
  "required": [
    "schema_version",
    "event_id",
    "event_type",
    "student_id",
    "center_id",
    "session_id",
    "business_date",
    "state",
    "arrival_time",
    "departure_time",
    "duration_seconds",
    "occurred_at",
    "recorded_at",
    "source",
    "device_id",
    "revision",
    "supersedes"
  ],
  "additionalProperties": false
}
```
