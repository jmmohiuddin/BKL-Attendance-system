# Live updates (Server-Sent Events)

Requirements: FR-036 to FR-040, NFR-021, API-010. Code: `apps/api/src/core/live/hub.ts`,
`apps/api/src/core/live/feed.ts`, `apps/api/src/modules/live/routes.ts`. Reference client:
`apps/web/src/shared/api/live.ts` and `apps/web/src/shared/api/freshness.ts`.

`GET /api/v1/centers/{id}/stream` pushes small change notices for one center. It is **not** a data
feed: on each event the client refetches the REST resources it shows (`GET /centers/{id}/today`,
`/activity`, `/attention`, `/present`). That keeps the stream small and keeps the REST responses the
single source of truth.

Partner integrations do not use this stream; see [integration events](../integration/events.md)
(dormant in phase one).

## Access

- Staff session cookie (the browser `EventSource` with `withCredentials: true`). No CSRF token: it is a
  GET.
- Permission `today.view` at the center; another center, or an unknown one, is 404.
- Each open stream is **re-authorised on every heartbeat** (every 15 s). A signed-out, expired,
  deactivated or de-scoped session, or a revoked station, has its stream closed at the next heartbeat.

## Wire format

```
HTTP/1.1 200 OK
content-type: text/event-stream; charset=utf-8
cache-control: no-store, no-transform
x-accel-buffering: no

retry: 3000

id: 418223
event: scan
data: {"scan_id":"0193f2f0-...","device_id":"0193f2e1-...","outcome":"arrival","reason":null,"value_masked":"•••001","student_id":"0193f2d0-...","session_id":"0193f2f0-...","occurred_at":"2026-12-03T10:05:02.412Z","center_id":"0193f2a1-...","at":"2026-12-03T10:05:02.530Z"}

event: heartbeat
data: {"center_id":"0193f2a1-...","at":"2026-12-03T10:05:15.000Z"}
```

- Every change event has an `id` (the `live_feed` row id, increasing per installation) and a JSON `data`
  object that always contains `center_id` and `at` (server time of the change).
- `heartbeat` has no `id` and is sent every 15 s, and once right after the initial replay.
- `retry: 3000` asks the browser to reconnect after 3 s.

## Event types

| Event               | Sent when                                                                  | Refetch                                      |
| ------------------- | -------------------------------------------------------------------------- | -------------------------------------------- |
| `scan`              | A scan was recorded (any outcome, including rejected ones; value masked)   | Today, activity, present list                |
| `session.opened`    | A visit was opened (scan, paper back-entry, correction)                    | Today, present list                          |
| `session.closed`    | A visit was closed (departure, day close, correction)                      | Today, present list                          |
| `session.updated`   | A visit changed (correction, review, flag)                                 | Today, the visit if shown                    |
| `station.status`    | A station's status changed (heartbeat state, readiness, self-test, alerts) | Today status strip, station list             |
| `attention.changed` | An item entered or left Needs attention, or was acknowledged or resolved   | `GET /centers/{id}/attention`                |
| `heartbeat`         | Every 15 s                                                                 | Nothing; it only confirms the stream is live |

Payloads carry identifiers, outcomes and masked values only, never names or full code values. Treat
unknown event types and unknown fields as additive and ignore them (see [governance](governance.md)).

## Resume and replay

- On reconnect, the browser sends `Last-Event-ID` itself. A client that opens a new `EventSource` (which
  cannot set headers) passes `?last_event_id=<id>` instead. The header wins when both are present.
- Events after that id are replayed from `live_feed` in id order (read in pages of 1000 until caught
  up), then live delivery continues. Events that arrive during the replay are merged in id order, so no event is skipped or
  reordered.
- A client without a last id starts at the current end of the feed (no history). Load the Today snapshot
  first and resume from its `last_event_id`: the snapshot's `last_event_id` deliberately trails the
  newest event by 10 s so that events committed during the snapshot are replayed rather than lost.
  Duplicates are therefore possible: **deduplicate by `id`**.
- `live_feed` keeps 24 h (`core.live_feed_purge`). After a longer gap the missed events are gone: reload the
  snapshot instead of relying on replay. A large replay is also slower than a snapshot reload.

## Fallback and freshness

The reference client reconnects with backoff (1 s, 2 s, 4 s ... capped at 30 s, ±20 % jitter) and polls
the REST resources every 5 s (`LIVE_POLL_FALLBACK_S`) while the stream is down. Staff screens show a
freshness state from the time data was last confirmed current (an open stream grants the 15 s heartbeat
interval before the age starts counting):

| State   | Age                    | Shown                                            |
| ------- | ---------------------- | ------------------------------------------------ |
| Live    | ≤ 10 s                 | Normal                                           |
| Delayed | 10 s to 30 s           | "Updating"                                       |
| Stale   | 30 s to 2 min          | Banner "Not updated since hh:mm"                 |
| Offline | > 2 min, or no network | Red banner; scans are still saved on the station |

The thresholds are proposed values (NFR-021), **BKL-pending**. The displayed wording belongs to the UX
copy deck; English and Bangla strings are not defined here.

## Proxies and load balancers

- Do not buffer: the API sends `x-accel-buffering: no` and `cache-control: no-transform`; the bundled
  Caddy configuration proxies the stream with `flush_interval -1`
  (`infra/compose/caddy/Caddyfile`). See [deployment](../deployment/README.md#tls-and-reverse-proxy).
- Idle timeouts must be longer than 15 s (the heartbeat). 60 s or more is recommended.
- Streams are held per API process. Several API replicas are fine: every replica listens to the same
  database notifications, so a client may reconnect to any of them.
- Each open stream holds a socket, not a database connection; the re-authorisation on each heartbeat
  uses short queries with bounded parallelism.
