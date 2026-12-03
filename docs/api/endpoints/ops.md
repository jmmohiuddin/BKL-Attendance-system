# Health and operations

Code: `apps/api/src/core/health/routes.ts`, `apps/api/src/modules/ops/`. Requirements: NFR-020,
NFR-102, NFR-103, NFR-108, OPS-006. Monitoring that consumes these endpoints is described in the
[monitoring handbook](../../ops/monitoring/README.md).

| Operation               | Who                                                                                 | What it does                                                                                                                                                                                                                 |
| ----------------------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /health`           | public                                                                              | Liveness: the process answers. Used by the container `HEALTHCHECK`. Not rate limited.                                                                                                                                        |
| `GET /ready`            | public                                                                              | Readiness: database reachable and schema current. 200 `{status: "ready", schema_version}` or 503 `{status: "not_ready", reason}`. Load balancers and `rolling-deploy.sh` gate on it.                                         |
| `GET /ops/version`      | public                                                                              | `{service, version, commit, api_version: "v1", schema_version}` of the running build (`APP_VERSION`, `GIT_COMMIT`, newest applied migration).                                                                                |
| `GET /ops/ready`        | public                                                                              | Readiness including the job scheduler and workers (NFR-102): `status` `ready`, `degraded` (200) or `not_ready` (503), with per-component `ok`/`degraded`/`failed`.                                                           |
| `GET /ops/status`       | `ops.read`                                                                          | Components, job queue (queued/running/dead with last error), schedules, outbox backlog (`delivery_enabled: false`), station summary. First stop for [RB-08](../../ops/runbooks/README.md#rb-08-disk-storage-or-job-failure). |
| `GET /ops/metrics`      | `ops.read` session, or `Authorization: Bearer $OPS_METRICS_TOKEN` (≥ 32 characters) | Prometheus text exposition 0.0.4: HTTP, scan latency, jobs, stations, outbox, security event counters. Not rate limited.                                                                                                     |
| `GET /ops/fleet`        | `stations.status` (center scoped)                                                   | Station fleet: heartbeat, connection, app version, queue depth, clock offset. `include_revoked=true` adds retired stations.                                                                                                  |
| `GET /ops/latency`      | `ops.read`                                                                          | Per-center capture-to-record scan latency for one day: p50/p95/p99 (NFR-108).                                                                                                                                                |
| `GET /ops/availability` | `ops.read`                                                                          | Per-center capture availability over operating time between `from` and `to` (NFR-020). A range longer than the maximum is 422 `range_too_long`.                                                                              |

<!-- example: GET /health response 200 -->

```json
{ "status": "ok" }
```

<!-- example: GET /api/v1/ops/version response 200 -->

```json
{
  "service": "bkl-api",
  "version": "1.0.0",
  "commit": "8a60649",
  "api_version": "v1",
  "schema_version": "0080"
}
```
