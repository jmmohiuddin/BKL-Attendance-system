# Station integration guide

Requirements: FR-001 to FR-013, FR-078 to FR-083, FR-096 to FR-100, API-003, API-004, API-006,
NFR-013, NFR-031, NFR-036, NFR-088, BR-ATT-016, BR-ATT-017, BR-ATT-031, BR-ATT-032. Contracts:
`packages/contracts/src/station.ts`. Reference client: the station kiosk in `apps/web/src/station/`
(`api/stationApi.ts`, `core/sync.ts`, `roster/rosterHash.ts`).

The station is a browser kiosk (PWA) at `/station/` on the same origin as the API. It captures scans
from a keyboard-wedge (or Web Serial) scanner, stores each scan durably before it shows anything, sends
it to the API, and keeps working offline with provisional feedback. **The server is authoritative**:
the station never decides attendance; offline feedback is provisional and the server re-interprets all
scans in capture order when they arrive.

## Lifecycle

```
Center Lead / admin                     Station                                  API
-------------------                     -------                                  ---
POST /devices/enrolment ───────────────────────────────────────────────────────▶ device (pending) + pairing code (once, 30 min)
reads the 12-digit code to the PC ─▶  POST /devices/enrolment/redeem ─────────▶ credential (once)
                                        store credential in IndexedDB
                                        POST /devices/{id}/heartbeat ──────────▶ server time, offset, versions, settings
                                        GET  /devices/{id}/roster ─────────────▶ hashed roster + salt
                                        (scan test card) POST /scans ──────────▶ readiness_check: true  → Verified
                                        every scan: store → POST /scans ───────▶ outcome + display family
                                        every heartbeat_interval_s: heartbeat
                                        every roster_refresh_s: roster delta
```

## Enrolment

1. A Center Lead, HQ Administrator or Technical Administrator calls `POST /api/v1/devices/enrolment`
   (staff session, `devices.enrol`). The response carries a 12-digit `pairing_code` (shown as
   `1234-5678-9012`) and `pairing_expires_at` (30 minutes). It is shown once.
2. On the station PC, the kiosk's enrolment screen sends the code:

<!-- example: POST /api/v1/devices/enrolment/redeem request -->

```json
{ "pairing_code": "1234-5678-9012", "app_version": "1.0.0" }
```

<!-- example: POST /api/v1/devices/enrolment/redeem response 200 -->

```json
{
  "device_id": "0193f2e1-5c6d-7e8f-9a0b-1c2d3e4f5a6b",
  "center_id": "0193f2a1-0000-7000-8000-000000000c01",
  "label": "Front desk",
  "credential": "q3V0Zl8xS2g4T2w5QnVkTkZyTWJ4cEl1Q0VvV3Z5Q0E",
  "mode": "keyboard_wedge"
}
```

3. The station stores `device_id`, `center_id` and `credential` in IndexedDB and from now on sends
   `Authorization: Bearer <credential>` and no cookies (`credentials: 'omit'`).

Wrong, expired or reused codes all answer the same 401 `pairing_code_invalid` (audited
`device.pairing_failed`). A code is single use. A new code for the same station:
`POST /devices/{id}/pairing-code` (staff). Redeeming it replaces the old credential.

## Heartbeat

`POST /api/v1/devices/{id}/heartbeat`, own device id only (another id: 403). Send it every
`heartbeat_interval_s` (default 60 s) and **at once** when an alerting station event occurs
(`assistance_required`, `not_saved`, `storage_failed`, `persistence_refused`, ...), so staff see it
within seconds.

<!-- example: POST /api/v1/devices/{id}/heartbeat request -->

```json
{
  "app_version": "1.0.0",
  "queue_depth": 3,
  "oldest_queued_at": "2026-12-03T16:02:11+06:00",
  "persistence_granted": true,
  "storage_estimate": { "usage": 1843200, "quota": 2147483648 },
  "scanner_mode": "keyboard_wedge",
  "readiness": "ready",
  "last_scan_at": "2026-12-03T16:05:02+06:00",
  "device_time": "2026-12-03T16:05:30+06:00",
  "verified_at": "2026-12-03T15:01:00+06:00",
  "station_events": [
    { "type": "not_saved", "at": "2026-12-03T16:04:58+06:00", "detail": { "count": 1 } }
  ]
}
```

<!-- example: POST /api/v1/devices/{id}/heartbeat response 200 -->

```json
{
  "server_time": "2026-12-03T10:05:31Z",
  "clock_offset_s": -1,
  "config_version": 12,
  "roster_version": 87,
  "settings": {
    "arrival_guard_s": 300,
    "departure_guard_s": 120,
    "debounce_ms": 2000,
    "confirmation_mode": "short_name",
    "language_order": "bn,en",
    "volume": 60,
    "heartbeat_interval_s": 60,
    "roster_refresh_s": 900,
    "unsent_alert_min": 30
  }
}
```

- `settings` holds every setting marked `station: true` in `packages/contracts/src/settings.ts`
  (the example is shortened). Apply them when `config_version` changes.
- `clock_offset_s` is server minus device time. The server stores it on the device. A scan whose
  station clock is off by more than `clock_tolerance_s` (from the last heartbeat, or from the capture
  time itself when it lies in the future) is recorded with its capture time and flagged `clock_offset`
  for review (BR-ATT-031). See also [station clock wrong](../ops/runbooks/README.md#rb-15-station-clock-wrong).
- `roster_version` higher than the station's copy means: fetch the roster now.
- `station_events` (at most 50, oldest first) contain counts, reasons and instants only, never names,
  codes or scanned values. Event types: `assistance_required`, `not_saved`, `restarted`,
  `persistence_refused`, `storage_failed`, `partial_frame`, `focus_lost`, `scanner_disconnected`,
  `scanner_connected`, `sync_conflict`.
- `readiness` (`ready`, `not_detected`, `not_ready`, `unknown`, `degraded`) is what the station knows. In
  keyboard-wedge mode a browser cannot see the scanner, so readiness is "last scan received", never
  "connected" (IMP-020). After a reconnection the station needs a new test-card scan to be Verified
  (FR-081).

## Roster

`GET /api/v1/devices/{id}/roster?since_version=<n>` returns the scannable codes of the station's center
as hashes, so the station can give provisional feedback offline (FR-096 to FR-098) without holding any
code values.

<!-- example: GET /api/v1/devices/{id}/roster response 200 -->

```json
{
  "version": 87,
  "center_id": "0193f2a1-0000-7000-8000-000000000c01",
  "full": false,
  "items": [
    {
      "value_hash": "5d41402abc4b2a76b9719d911017c592ae0f1c9a3e8d4b7f6c5a4e3d2c1b0a99",
      "student_id": "0193f2d0-4b5c-7d6e-8f70-8192a3b4c5d6",
      "short_display_name": "Rina",
      "status": "active"
    }
  ],
  "removed": ["7c9e2f1a0b3d5e6f8a9b0c1d2e3f4a5b6c7d8e9f0a1b2c3d4e5f6a7b8c9d0e1f"],
  "hash_salt_id": "c01-2026-11",
  "hash_salt": "c2FsdC1mb3ItY2VudGVyLWMwMS1leGFtcGxl"
}
```

- `value_hash` = hex HMAC-SHA256(key = base64-decoded `hash_salt`, message = value normalised with the
  center's `scan_pattern`). The roster salt is per center and is **not** the server's storage pepper.
- `full: true` replaces the local copy; `full: false` is a delta since `since_version`: upsert `items`,
  delete `removed`. Fetch a full roster at least daily and whenever `hash_salt_id` changes.
- Refresh at least every `roster_refresh_s` (default 900 s) and when the heartbeat reports a newer
  `roster_version`. Students without consent while `consent_gate` is on are not scannable.

## Scans

`POST /api/v1/scans` with `Idempotency-Key`. One request is one scan, or a batch of up to 100 queued
scans.

Rules for the station:

1. **Capture first.** Create the envelope (`event_id` = new UUIDv7, `sequence` = next station sequence
   number, `occurred_at` = capture time) and write it to IndexedDB (durability `strict`) **before**
   showing anything or sending it. Never change an envelope after it is stored.
2. **Send.** `Idempotency-Key` = `event_id` for a single scan; for a batch, a new batch id (each envelope
   is still deduplicated by its `event_id`).
3. **Show.** Show the server's display family (`youre_in`, `goodbye`, `already_done`, `ask_teacher`) and
   `short_name` when the center's confirmation mode allows. If the server cannot be reached in time,
   show provisional feedback from the roster (offline) or "Not saved - ask your teacher" (`not_saved`)
   if the scan could not be stored.
4. **Debounce.** Reads of the same value within `debounce_ms` are suppressed at the station; send them
   with `provisional_outcome: "suppressed"` so they are in the ledger (they are never interpreted).
5. **Offline.** Mark late scans `offline: true` and include the `provisional_outcome` shown. Sync oldest
   first by `(occurred_at, sequence)` in batches of at most 100, with exponential backoff and jitter
   (reference client: 2 s base, 60 s cap). Keep sent scans 7 days for resend (NFR-036). Raise the unsent
   alert when the oldest unsent scan is older than `unsent_alert_min`.

<!-- example: POST /api/v1/scans request -->

```json
{
  "event_id": "0193f2f0-6d7e-7f80-9a1b-2c3d4e5f6a7b",
  "station_id": "0193f2e1-5c6d-7e8f-9a0b-1c2d3e4f5a6b",
  "occurred_at": "2026-12-03T16:05:02.412+06:00",
  "sequence": 4182,
  "value": "TEST-QR-1001"
}
```

<!-- example: POST /api/v1/scans response 200 -->

```json
{
  "event_id": "0193f2f0-6d7e-7f80-9a1b-2c3d4e5f6a7b",
  "outcome": "arrival",
  "display": { "family": "youre_in", "short_name": "Rina" },
  "recorded_at": "2026-12-03T10:05:02.530Z"
}
```

<!-- example: POST /api/v1/scans request -->

```json
{
  "batch": [
    {
      "event_id": "0193f2f1-0000-7000-8000-000000000001",
      "station_id": "0193f2e1-5c6d-7e8f-9a0b-1c2d3e4f5a6b",
      "occurred_at": "2026-12-03T15:40:10+06:00",
      "sequence": 4180,
      "value": "TEST-QR-1002",
      "offline": true,
      "provisional_outcome": "arrival"
    },
    {
      "event_id": "0193f2f1-0000-7000-8000-000000000002",
      "station_id": "0193f2e1-5c6d-7e8f-9a0b-1c2d3e4f5a6b",
      "occurred_at": "2026-12-03T15:40:11+06:00",
      "sequence": 4181,
      "value": "TEST-QR-1002",
      "offline": true,
      "provisional_outcome": "suppressed"
    }
  ]
}
```

<!-- example: POST /api/v1/scans response 200 -->

```json
{
  "results": [
    {
      "event_id": "0193f2f1-0000-7000-8000-000000000001",
      "outcome": "arrival",
      "display": { "family": "youre_in" },
      "recorded_at": "2026-12-03T10:06:00Z"
    },
    {
      "event_id": "0193f2f1-0000-7000-8000-000000000002",
      "error": {
        "type": "https://attendance.example.org/problems/request-in-progress",
        "status": 409,
        "title": "The original request is still being processed"
      }
    }
  ]
}
```

### Handling answers

| Answer                                        | Station action                                                                                      |
| --------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 200 result                                    | Mark the record sent; show the family (online) or reconcile the provisional feedback (offline)      |
| Batch item `error` 409 / 5xx                  | Keep the record pending; retry later                                                                |
| Batch item `error` 400 / 403 / 404 / 422      | Refused for good; keep it for diagnostics, do not resend                                            |
| 422 `idempotency-key-mismatch`                | Event-id conflict (FR-024): stop resending that record, raise a `sync_conflict` station event       |
| 400 / 422 for the whole batch                 | Resend the envelopes one by one so one bad envelope cannot block the queue                          |
| 401 (`device_revoked`, `device_unknown`, ...) | Stop syncing; keep the queue; show "station needs enrolment"; never delete queued scans             |
| 426 `station-outdated`                        | Keep the queue, apply the update, then resend (NFR-094 version gate, setting `station_min_version`) |
| 429                                           | Wait `Retry-After`, then retry                                                                      |
| Network error, timeout, 408, 409, 413, 5xx    | Retry with exponential backoff and jitter; same `Idempotency-Key`                                   |

Resending a scan that the server already stored is safe: the server replays the first result and writes
nothing new (BR-ATT-017). A late (offline) scan rebuilds the student's day from the ledger in capture
order, unless staff already corrected that day; then it is recorded as out of order and flagged for
review.

### Station version gate (NFR-094)

Every station request carries the build version in `X-BKL-Station-Version` (a semantic version; any
other value is 400 `station_version_invalid`). For a station request that changes state, other than
the heartbeat, the server compares that version with the global setting `station_min_version`:

- Older: 426 `station-outdated` (code `station_outdated`) with the response header
  `X-BKL-Min-Station-Version`. Nothing is written. The station keeps the scans queued, updates, and
  sends them again with the same event ids.
- No header: the version the station last reported (`app_version` of the heartbeat or enrolment) is
  used. An unknown version is not refused.
- Not gated: the heartbeat (so an outdated station stays visible in `GET /ops/fleet` and learns the
  minimum from the heartbeat settings), reads such as the roster, and all staff requests.

Raise `station_min_version` only when the fleet view shows every station on the new build (see
[governance](governance.md#versioning-api-009)).

### Test card (FR-010, FR-081)

Each center has one reserved test card (`GET|POST /centers/{id}/test-card`, staff). Scanning it returns
`outcome: "ignored_repeat"`, family `already_done` and `readiness_check: true`; it is logged in the
station status log, never in the attendance ledger. The station shows its readiness as Verified for
`test_card_valid_min` minutes. The external synthetic probe (`scripts/ops/synthetic-check.mts`) uses
the same mechanism.

## Payload budget (NFR-088)

| Message             | Budget  | Largest body, as checked by `check-openapi-coverage.mjs`                                                                                                                                                                                                          |
| ------------------- | ------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Single scan request | < 2 KB  | 508 bytes: every optional field set, the longest `provisional_outcome`, a 64-character value of 4-byte UTF-8 characters and a timestamp with a nanosecond fraction. A typical scan is about 200 bytes                                                             |
| Heartbeat request   | < 10 KB | 9,924 bytes for the reference station client: every optional field at its maximum and 50 station events (`STATION_EVENTS_MAX`), each the largest event the client creates (the recovery `restarted` event). A typical heartbeat without events is about 330 bytes |
| Heartbeat response  | < 10 KB | 1,932 bytes: every station setting at its largest allowed value                                                                                                                                                                                                   |

**The contract does not enforce the request budgets** (known contract gaps, listed in the checker and
printed on every run; the fix belongs to `packages/contracts`):

- Instants (`occurred_at`, `device_time`, `at`, ...) accept any number of fractional-second digits. The
  scan bound assumes at most nine; the reference station sends three.
- `station_events[].detail` has no limit on the number or length of its keys. A heartbeat that the
  contract accepts can be far over 10 KB; the server-wide body limit of 1 MiB is the only hard cap
  (the server stores only the first detail keys).
- The heartbeat margin is small (about 300 bytes at the worst case). A station change that adds detail
  keys or longer values must update `REFERENCE_STATION_EVENT` in the checker, whose test fails when the
  recovery event of `StationApp.tsx` changes its keys.

A third-party station client must keep `detail` to a few short ASCII values and send instants with at
most millisecond precision.

Measuring real traffic on the bench (TC-RES-008, TC-PERF-010) is a QA activity (DOC-044).
