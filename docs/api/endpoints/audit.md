# Audit log

Code: `apps/api/src/core/audit/`, `apps/api/src/modules/audit/`, contracts
`packages/contracts/src/audit.ts`. Requirements: FR-102 to FR-104, NFR-035, DOC-015 §17.

Every state change writes an `audit_event` in the same transaction as the change. The table is
append-only for the application role (UPDATE and DELETE are rejected by triggers) and each row carries
the SHA-256 hash of the previous row (hash chain). A daily job (`audit.daily_digest`, 00:20 Asia/Dhaka)
stores a digest of the chain head and writes an off-system copy as a structured log line
(`export_ref = app-log:audit_digest`).

| Operation                      | Who                                                                                | What it does / notable errors                                                                                                                                                                                                                                       |
| ------------------------------ | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /audit-log`               | `audit.read` (Center Lead: own centers; HQ, Technical Administrator, Auditor: all) | Search newest first by `center_id`, `actor_id`, `actor_type`, `action` (exact, or a prefix ending in `.` such as `correction.`), `object_type`, `object_id`, `from`, `to`. Summaries are masked. HQ-wide entries (no center) are visible only to all-centers roles. |
| `GET /audit-log/export`        | `audit.export` (MFA; HQ Administrator, Auditor)                                    | The filtered log as CSV. Logged as an export.                                                                                                                                                                                                                       |
| `POST /audit-log/verification` | `audit.verify`, all-centers grant                                                  | Verify the hash chain, the stored daily digests and any `anchors` `[{seq, hash}]` you kept outside the system. The run is audited; a failure also writes `audit.chain_alert` (alert `BklAuditChainAlertRecorded`).                                                  |
| `GET /audit-log/digests`       | `audit.verify`                                                                     | Stored daily digests, newest first.                                                                                                                                                                                                                                 |

<!-- example: POST /api/v1/audit-log/verification request -->

```json
{
  "anchors": [
    { "seq": 18342, "hash": "9f2c6a1e0b7d4c3a5e8f1d2b6c4a9e7f3b5d8c1a2e4f6b7c9d0a1b3c5e7f9a2b" }
  ]
}
```

<!-- example: POST /api/v1/audit-log/verification response 200 -->

```json
{
  "ok": true,
  "checked": 18342,
  "first_seq": 1,
  "last_seq": 18342,
  "last_hash": "9f2c6a1e0b7d4c3a5e8f1d2b6c4a9e7f3b5d8c1a2e4f6b7c9d0a1b3c5e7f9a2b",
  "broken_at_seq": null,
  "problem": null,
  "digests_checked": 31,
  "digest_mismatches": [],
  "verified_at": "2026-12-03T10:20:00Z"
}
```

An independent verifier outside the API process (`scripts/ops/verify-audit-chain.mts`, WP-H4) runs
daily and feeds the `BklAuditChainMismatch` alert; see the
[audit chain runbook](../../runbooks/README.md#audit-chain-alert).
