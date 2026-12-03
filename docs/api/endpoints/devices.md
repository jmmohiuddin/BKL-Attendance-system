# Stations (devices)

Code: `apps/api/src/modules/devices/`, contracts `packages/contracts/src/devices.ts` and `station.ts`.
Requirements: FR-078 to FR-083, NFR-017, NFR-031, NFR-105, API-006. The station side of these
endpoints (what the kiosk sends and when) is in [station integration](../station-integration.md).

## Administration (staff)

| Operation                         | Who                                                      | What it does / notable errors                                                                                                                                                                                                                       |
| --------------------------------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /devices/enrolment`         | `devices.enrol` (Center Lead, HQ Admin, Technical Admin) | `{center_id, label (1-40), mode?}` → 201 `{device, pairing_code, pairing_expires_at}`. The pairing code is shown **once** and expires after 30 minutes. 409 `label_in_use`.                                                                         |
| `GET /devices`                    | `devices.read`                                           | Stations with honest status: connection (`online`, `not_connected`, `never_seen`), scanner status (`receiving`, `verified`, `degraded`, ...), last seen, app version, queue depth, oldest unsent scan, clock offset. Filters `center_id`, `status`. |
| `GET /devices/{id}`               | `devices.read`                                           | One station.                                                                                                                                                                                                                                        |
| `PATCH /devices/{id}`             | `devices.manage`                                         | Rename or change scanner mode (`keyboard_wedge`, `web_serial`). Needs `If-Match` or body `version` (400 `version_required`); 409 `version_mismatch`.                                                                                                |
| `POST /devices/{id}/revocation`   | `devices.revoke`                                         | `{reason: retired, lost, stolen, compromised, replaced or other; note?; version?}`. The credential is refused from the next request (401 `device_revoked`). Revoked stations cannot be reactivated.                                                 |
| `POST /devices/{id}/replacement`  | `devices.enrol` and `devices.revoke`                     | Revoke the station and enrol its replacement at the same center in one step; returns 201 with the new device and its one-time pairing code (DOC-045 station replacement, [runbook](../../runbooks/README.md#station-replacement-or-scanner-swap)).  |
| `POST /devices/{id}/pairing-code` | `devices.enrol`                                          | A new one-time pairing code for the same station (expired code, re-pairing after site data was cleared, credential rotation). Redeeming it replaces the credential.                                                                                 |
| `GET /devices/{id}/status-log`    | `devices.read`                                           | Heartbeats, readiness changes, outages, self-tests; filter `event`. No student data.                                                                                                                                                                |
| `GET /centers/{id}/stations`      | `stations.status`                                        | Stations of a center for the status strip, with the unsent total.                                                                                                                                                                                   |

<!-- example: POST /api/v1/devices/enrolment request -->

```json
{
  "center_id": "0193f2a1-0000-7000-8000-000000000c01",
  "label": "Front desk",
  "mode": "keyboard_wedge"
}
```

## Station-only endpoints

| Operation                        | Who                                         | What it does / notable errors                                                                                                                                                                                                                                                  |
| -------------------------------- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `POST /devices/enrolment/redeem` | public (the pairing code is the credential) | `{pairing_code, app_version, user_agent?}` → `{device_id, center_id, label, credential, mode?}`. The credential is shown **once**. Every refusal (wrong, expired, used code) is the same 401 `pairing_code_invalid` and is audited. Rate limited to 20 per minute per address. |
| `POST /devices/{id}/heartbeat`   | **station**, own device only (else 403)     | Telemetry in; server time, clock offset, config and roster versions and the station settings out. See [heartbeat](../station-integration.md#heartbeat).                                                                                                                        |
| `GET /devices/{id}/roster`       | **station**, own device only (else 403)     | Hashed roster of the station's center, full or delta `since_version`. See [roster](../station-integration.md#roster).                                                                                                                                                          |
