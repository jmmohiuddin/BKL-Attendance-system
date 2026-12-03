# Station update channel and fleet version control

WP-I4: OPS-004, OPS-015, NFR-093, NFR-094; DOC-024 §4; RISK-039.

The station is the installable web app under `/station/`. Its build is the `apps/web` package, and its
version is `STATION_APP_VERSION` (the `apps/web` package version). The station reports this version in
every heartbeat and at enrolment (`device.app_version`). The fleet view (`GET /api/v1/ops/fleet`) and the
ops exporter (`bkl_station_version_supported`) show it per station.

The rules come from OPS-015:

- the pilot channel first
- a soak period
- never during operating hours
- automatic rollback on repeated crashes
- outdated stations blocked from submitting incompatible data

Station updates must reach stations without any action at the center and roll back within 15 minutes.

## The version manifest

`infra/release/station-versions.json` is the single record of the fleet's intended state. It changes only
through a reviewed pull request. CI and the release workflow validate it with
`node scripts/ops/station-manifest.mts check`.

| Field                     | Meaning                                                                                                                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `channels.stable.version` | Version every center runs, except the pilot centers (`centers: ["*"]`)                                                                                                   |
| `channels.pilot.version`  | Version the pilot centers run first (explicit center codes; never `*`)                                                                                                   |
| `min_supported`           | Oldest station version still allowed to submit scans (NFR-094). Never newer than stable                                                                                  |
| `update_windows`          | Local (Asia/Dhaka) windows in which a station may apply an update. The check refuses any window that overlaps the operating hours (08:00-21:00 until OQ-054 is answered) |
| `history`                 | Every version that was ever in a channel, with date and notes. Every channel version and `min_supported` must appear here                                                |

`station-manifest.mts supported --version X.Y.Z` answers whether a given build may still submit scans.

## Release flow for a station change

1. **Build** the release (tag `vX.Y.Z`, `.github/workflows/release.yml`). The server and the station
   share one image and one version (OPS-004 semantic versions).
2. **Pilot.** Set `channels.pilot.version` to the new version and list the pilot centers. Add a `history`
   entry. Merge, then deploy outside center hours (RB-03).
3. **Soak** for at least 5 operating days at the pilot centers (proposal; BKL approves the length). Watch
   these signals for the pilot centers on the fleet board:
   - BklStationOffline, BklStationSilent, BklStationUnsentScans, BklStationStorage, BklScannerNotReady
   - the error rate
   - the scan latency
4. **Promote.** Set `channels.stable.version` to the new version and clear the pilot list. Deploy outside
   center hours.
5. **Raise the floor** only when every active station reports the new version (fleet view) **and** the
   server no longer needs to accept the older format. The server accepts the previous station formats for at
   least two releases (OPS-004), so `min_supported` lags stable by two releases.

## When a station applies an update

The station must apply an update **only** inside an update window and only when it is idle:

- no scan in the last few minutes
- an empty outbox, or at least no send in flight
- no staff panel open

The station app exposes `updateStationServiceWorker()` (`apps/web/src/app/pwa.ts`) for exactly this. The
intended behaviour:

1. The service worker downloads the new version in the background (precache). It does **not** take control.
2. The station controller checks the window from its configuration. Locally, the update windows
   `21:30-07:30` are outside the provisional center hours. At a quiet moment inside the window it calls
   `updateStationServiceWorker()`, which activates the new worker and reloads.
3. The offline outbox lives in IndexedDB, not in the service worker cache. A reload or a version change
   never loses queued scans. Queued scans keep their event ids and are re-sent by the new version.

> **Gap, integration note for the web station owner.** `apps/web/vite.config.ts` currently uses
> `registerType: 'autoUpdate'` with `skipWaiting: true` and `clientsClaim: true`. A new worker therefore
> takes control as soon as it is downloaded, which can be during a session. That conflicts with OPS-015
> ("never during operating hours"). The change belongs to `apps/web` (not owned by WP-I4):
>
> - use `registerType: 'prompt'`
> - set `skipWaiting: false` and `clientsClaim: false`
> - pass `onNeedRefresh` to `registerSW` and record "update ready"
> - let the station controller call `updateSW(true)` only inside an update window while idle
> - optionally fetch `GET /api/v1/ops/version` (or a published copy of this manifest) to learn the target
>   version and window

## Outdated stations (NFR-094)

A station older than `min_supported` must be **blocked from submitting** scans, with a clear message, and
must keep its queue so that nothing is lost while it updates.

- Monitoring: the ops exporter publishes `bkl_station_version_supported{center,device,version}` from the
  manifest. BklStationOutdated raises a ticket when a station is unsupported for 30 minutes.
- **Gap, integration note for the API owner.** The API does not yet reject scans from a station below
  `min_supported`. It stores `app_version` but has no gate. NFR-094 needs this check in the scan and
  heartbeat paths (`apps/api/src/modules/attendance`, `devices`):
  - Reject with a problem-details response (for example 426, code `station_outdated`).
  - The station shows the update prompt and keeps the scans queued.
  - The minimum version should come from configuration (an environment value set from this manifest at
    deploy time, or a setting), not from a file read at request time.
  - Test with a version-skew test (TC-NFR-040).

## Stuck or outdated stations

BklStationOutdated or the fleet view shows a station on an old version:

1. Check that the station is online (heartbeat age) and was idle inside an update window. A station that is
   never idle (open all night with scans) or is switched off at night never updates. Agree with the center
   to leave it on at night, or update it at the start of the day **before** the first session.
2. The center reloads the station page once (staff panel, then "Reload" or F5). The new worker activates.
   Queued scans are kept.
3. If the station is still old, check the browser:
   - the browser version (supported matrix, DOC-024 §4)
   - that the site data is not being cleared
   - that `/station-sw.js` is reachable through any center proxy
4. Last resort ([RB-13](../runbooks/README.md#rb-13-station-replacement)), **only when the outbox is
   empty**: clear the site data and enrol the station again.

## Rollback (≤ 15 minutes, NFR-093)

1. Revert `channels.stable.version` (and `channels.pilot.version`) to the previous version in the manifest.
   Redeploy the previous image tag (RB-04). The station build is part of the image, so the server serves the
   previous station assets at once.
2. Stations pick up the previous build at the next check. Do **not** raise `min_supported` in a rollback.
3. Automatic rollback on repeated crashes (OPS-015) needs the station to detect a crash loop. For example,
   if the controller fails to start N times within M minutes, it reloads with the service worker bypassed
   and reports `crash_loop` in its heartbeat. This is station-side logic in `apps/web` and is recorded as
   not done in the WP-I4 handoff.

## Fleet version policy (summary)

| Rule                 | Value                                                                               |
| -------------------- | ----------------------------------------------------------------------------------- |
| Channels             | pilot (explicit centers) → stable (all others)                                      |
| Soak                 | at least 5 operating days on pilot (proposal)                                       |
| Update window        | outside center hours only (manifest; validated)                                     |
| Server compatibility | accepts the previous station formats for at least 2 releases (OPS-004)              |
| Minimum supported    | at most stable; raised only when the fleet has moved                                |
| Rollback             | redeploy the previous image + revert the manifest; within 15 min                    |
| Evidence             | manifest history + release log + fleet view snapshot attached to the release record |
