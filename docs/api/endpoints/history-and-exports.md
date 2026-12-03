# History, reports, monthly summaries and exports

Code: `apps/api/src/modules/reporting/`, contracts `packages/contracts/src/reporting.ts`. Requirements:
FR-084 to FR-091, BR-ATT-029 to BR-ATT-036, IMP-017, API-015, API-020, SEC-009.

## History (FR-084, FR-085)

| Operation                    | Who               | What it does / notable errors                                                                                                                                                                                                                                                                                                                       |
| ---------------------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /history/sessions`      | `attendance.read` | Sessions between `from` and `to` (inclusive attendance days, default last 30 days) of one center or all in scope; `student_id` (merged records included), `q` (name, student number, or a scanned code for roles that may read codes), `state`, `source`, `flag`, `program_id`. Center Staff: last `staff_history_days` only (403 `history_limit`). |
| `GET /history/sessions/{id}` | `attendance.read` | Session detail with the original scans and events beside every correction.                                                                                                                                                                                                                                                                          |
| `GET /history/corrections`   | `attendance.read` | Corrections made at a center in a period (`center_id` required).                                                                                                                                                                                                                                                                                    |
| `GET /history/activity`      | `attendance.read` | Scans, rejected scans and station events of a center in a period; filter `kind`.                                                                                                                                                                                                                                                                    |

## Center reports

| Operation                        | Who             | What it does                                                                                   |
| -------------------------------- | --------------- | ---------------------------------------------------------------------------------------------- |
| `GET /reports/daily-register`    | `reports.daily` | R2 Daily Register: visits of one `date` with status and source; unique students counted apart. |
| `GET /reports/unresolved-visits` | `reports.read`  | R3 Unresolved Visits: Incomplete and Needs-review visits, oldest first.                        |
| `GET /reports/corrections-log`   | `reports.read`  | R4 Corrections Log: before/after, actor, reason and approval for a period.                     |
| `GET /reports/rejected-scans`    | `reports.read`  | Rejected scans (unknown, revoked, inactive, other center), masked values; filter `outcome`.    |

## Monthly summaries (FR-086 to FR-088)

| Operation                                 | Who            | What it does / notable errors                                                                                                                                                                                                                                                                                                                                                |
| ----------------------------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /attendance-summaries`               | `reports.read` | Monthly Student Summary of `center_id` and `month` (or a given `revision`): attended days, sessions, total minutes (closed sessions; seconds summed, rounded down once), unresolved visits. Regenerated first when records changed (new revision). `status` is `provisional` while unresolved visits remain or the month has not ended. A month that has not started is 400. |
| `POST /attendance-summaries/regeneration` | `periods.lock` | `{center_id, month}`: recompute now; a new revision only when the figures changed.                                                                                                                                                                                                                                                                                           |

Whether an Incomplete visit counts as an attended day is the setting
`summary_incomplete_counts_as_attended` (default true; BKL decision OQ-020 pending).

## Exports (IMP-017, SEC-009, API-015)

Exports need `exports.create` with a verified second factor **and** the report's own permission at the
center. Files are CSV (UTF-8 with BOM) or XLSX, carry a `schema_version` column (`export.v1`; the monthly summary itself is `attendance.summary.v1`), and their names carry
center, report, period and "provisional" when it applies (for example
`C-01_monthly-summary_2026-11_provisional.csv`). Text cells starting with `=`, `+`, `-`, `@`, tab or CR are
neutralised against formula injection. Every export is logged in `export_log`, audited, and expires
after `export_link_ttl_h` (default 24 h).

| Operation                | Who                                        | What it does / notable errors                                                                                                                                                                                                                                                                                         |
| ------------------------ | ------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST /exports`          | `exports.create` (MFA) + report permission | Create an export of `daily_register` (`date`), `unresolved_visits`, `corrections_log` (`from`, `to`), `rejected_scans` (`from`, `to`) or `monthly_summary` (`month`); `format` `csv` (default) or `xlsx`. 201 with `download_url`. More rows than the export limit: 422 `export_too_large` (choose a shorter period). |
| `GET /exports`           | `exports.create`                           | The caller's own exports, newest first; `include_expired=true` adds expired ones.                                                                                                                                                                                                                                     |
| `GET /exports/{id}`      | `exports.create`, own exports only         | Metadata, expiry and download link. Another user's export is 404.                                                                                                                                                                                                                                                     |
| `GET /exports/{id}/file` | `exports.create`, own exports only         | The file (`Cache-Control: no-store`, attachment). Expired: 404 `export_expired`.                                                                                                                                                                                                                                      |

<!-- example: POST /api/v1/exports request -->

```json
{
  "center_id": "0193f2a1-0000-7000-8000-000000000c01",
  "report": "monthly_summary",
  "month": "2026-11",
  "format": "xlsx"
}
```

<!-- example: POST /api/v1/exports response 201 -->

```json
{
  "export_id": "0193f2c9-2a3b-7c4d-8e5f-6a7b8c9d0e1f",
  "report": "monthly_summary",
  "center_id": "0193f2a1-0000-7000-8000-000000000c01",
  "format": "xlsx",
  "schema_version": "export.v1",
  "filters": { "month": "2026-11" },
  "file_name": "C-01_monthly-summary_2026-11_provisional.xlsx",
  "row_count": 42,
  "provisional": true,
  "created_at": "2026-12-03T10:15:00Z",
  "expires_at": "2026-12-04T10:15:00Z",
  "expired": false,
  "download_count": 0,
  "download_url": "/api/v1/exports/0193f2c9-2a3b-7c4d-8e5f-6a7b8c9d0e1f/file"
}
```
