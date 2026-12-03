# Centers, programs and settings

Code: `apps/api/src/modules/centers/`, `apps/api/src/core/settings/service.ts`, settings catalogue
`packages/contracts/src/settings.ts`. Requirements: FR-034, FR-069, DATA-016. Every setting key, its
default and who may change it are listed in the
[administrator manual](../../admin/settings-reference.md).

| Operation                      | Who                                                                                                                                             | What it does / notable errors                                                                                                                                                                                                                                                                                                                                              |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /centers`                 | `centers.read`                                                                                                                                  | Centers in the caller's scope; filter `status`; cursor paging.                                                                                                                                                                                                                                                                                                             |
| `POST /centers`                | `centers.manage` (HQ, MFA)                                                                                                                      | `{center_code (2-16), name, time_zone? (default Asia/Dhaka), status?}` → 201. 409 `center_code_taken`; 422 `invalid_time_zone`.                                                                                                                                                                                                                                            |
| `GET /centers/{id}`            | `centers.read`                                                                                                                                  | One center with `version`.                                                                                                                                                                                                                                                                                                                                                 |
| `PATCH /centers/{id}`          | `centers.manage` (HQ, MFA)                                                                                                                      | Rename, change time zone or status (`active`/`inactive`) with `version`. An inactive center's stations are refused (401 `center_inactive`).                                                                                                                                                                                                                                |
| `GET /programs`                | `centers.read`                                                                                                                                  | Programs (seeded reference data: `MATH` Kumon Mathematics, `ENGLISH` Kumon English).                                                                                                                                                                                                                                                                                       |
| `GET /centers/{id}/settings`   | `settings.read`                                                                                                                                 | Effective settings of a center: each key with `value`, `origin` (`center`, `global`, `default`), `version`, `effective_from`, `editable` (for this caller), `scope`, `provisional`; plus `config_version`.                                                                                                                                                                 |
| `PATCH /centers/{id}/settings` | `settings.read` for the center, plus `settings.write`, or `settings.write_limited` for lead-editable keys, or `settings.system` for system keys | `{values: {key: value}, reset?: [keys], expected_config_version?, reason, effective_from?}`. Center Leads stay inside HQ limits (422 `outside_hq_limits`); global keys are refused here (422 `global_setting`); keys the caller may not edit are 403 `setting_not_editable`; a stale `expected_config_version` is 409; an inconsistent rule set is 422 `invalid_settings`. |
| `GET /settings/global`         | `settings.read`                                                                                                                                 | Global defaults and global-only keys with origin and version.                                                                                                                                                                                                                                                                                                              |
| `PATCH /settings/global`       | `settings.write` (HQ, MFA); `settings.system` (Technical Administrator, MFA) for system keys                                                    | `{values, expected_config_version?, reason}`. Same validation as above.                                                                                                                                                                                                                                                                                                    |

Every change writes new versioned `configuration` rows (history is never overwritten) and an audit
event with before and after values; stations receive station-relevant keys with their next heartbeat
(`config_version` changes).

<!-- example: PATCH /api/v1/centers/{id}/settings request -->

```json
{
  "values": { "volume": 40, "confirmation_mode": "short_name" },
  "expected_config_version": 12,
  "reason": "Quieter station sound requested by parents"
}
```

<!-- example: POST /api/v1/centers request -->

```json
{ "center_code": "C-02", "name": "Center C-02", "time_zone": "Asia/Dhaka" }
```

<!-- example: GET /api/v1/centers response 200 -->

```json
{
  "items": [
    {
      "center_id": "0193f2a1-0000-7000-8000-000000000c01",
      "center_code": "C-01",
      "name": "Center C-01",
      "time_zone": "Asia/Dhaka",
      "status": "active",
      "created_at": "2026-11-01T09:00:00Z",
      "updated_at": "2026-11-01T09:00:00Z",
      "version": 1
    }
  ],
  "next_cursor": null
}
```
