# Live presence

Code: `apps/api/src/modules/live/`, `apps/api/src/core/live/`. Requirements: FR-035 to FR-041,
FR-082, FR-100, API-010, DEC-015. The stream itself is described in the [SSE guide](../sse.md).

All routes need `today.view` at the center (Center Staff, Center Lead, HQ Administrator, or a Technical
Administrator during break-glass). A center outside the caller's scope is 404; a station credential is 403.

| Operation                                                          | Who          | What it does / notable errors                                                                                                                                                                                                                                   |
| ------------------------------------------------------------------ | ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /centers/{id}/stream`                                         | `today.view` | Server-Sent Events of the center; resume with `Last-Event-ID` or `?last_event_id=`.                                                                                                                                                                             |
| `GET /centers/{id}/today`                                          | `today.view` | One call for the Today screen: `business_date`, `server_time`, `last_event_id`, status strip, needs attention, in the center now, recent activity. `last_event_id` trails the newest event by 10 s, so a resumed stream may repeat a few events (dedupe by id). |
| `GET /centers/{id}/activity`                                       | `today.view` | Arrivals and departures with source marks, newest first; `date`, `include_rejected`.                                                                                                                                                                            |
| `GET /centers/{id}/attention`                                      | `today.view` | Needs-attention queue, oldest first, each item with the route to its fix; filter `kind`.                                                                                                                                                                        |
| `POST /centers/{id}/attention/{kind}/{subject_id}/acknowledgement` | `today.view` | "Someone is on it" with an optional `note`; audited and published as `attention.changed`.                                                                                                                                                                       |
| `POST /centers/{id}/attention/{kind}/{subject_id}/resolution`      | `today.view` | Dismiss an item. Station conditions clear themselves when the station recovers, and unresolved visits are resolved through the resolution flow, so those kinds cannot be dismissed here (409).                                                                  |

Attention kinds: station conditions `station_offline`, `silence`, `unsent`, `station_storage`,
`scanner_not_ready`; station events `assistance`, `not_saved`, `storage_failed`; ledger items
`unknown_code`, `rejected_scan`, `ignored_repeat`, `event_id_conflict`, `long_stay`, `unresolved_visit`.

Thresholds come from settings: `silence_min` (only inside `class_hours` when configured),
`unsent_alert_min`, `station_stale_after_s`, `long_stay_min`, `offline_queue_warn_pct`.
