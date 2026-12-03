# Monitoring and alerting

WP-I3: OPS-006, OPS-007, OPS-011, OPS-014, NFR-001, NFR-003, NFR-018, NFR-038, NFR-064, NFR-101 to NFR-108.
WP-H5: security-event alerting (SEC-028, SEC-044, NFR-035).

The rules follow DOC-024 §6 and §8:

- Page only for symptoms that hurt users.
- Tickets are handled the same business day. Trends go into a daily digest.
- Alert inside center hours, and group alerts that share a cause.
- Review the alerts monthly (RISK-038).

## Components

| Component                 | Where                                                                                         | What it gives                                                                                                                                                                                                                                                                              |
| ------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| API metrics               | `GET /api/v1/ops/metrics` (WP-C16). Scraped with `OPS_METRICS_TOKEN` (32+ characters, Bearer) | HTTP request counts and latency histogram per route template, 5xx share, scans by center and outcome (24 h), capture-to-record scan latency p50/p95/p99 per center (NFR-108), jobs by status and oldest due job, station counts and queued scans per center, database up, pool, build info |
| Ops exporter              | `scripts/ops/ops-exporter.mts` (every 60 s, textfile)                                         | open needs-attention items by center and kind (station offline, silence, unsent, storage, scanner not ready), heartbeat age, oldest unsent age, persistence and version support per station, security event counts by audit action                                                         |
| Audit-chain verifier      | `scripts/ops/verify-audit-chain.mts --metrics-file` (daily 01:40)                             | `bkl_audit_chain_ok`, checked rows, break position, last check time                                                                                                                                                                                                                        |
| Backup jobs               | `infra/backup/bin/*` (textfile)                                                               | `bkl_backup_last_success_timestamp_seconds{kind}`, status, duration, size                                                                                                                                                                                                                  |
| Synthetic check           | `scripts/ops/synthetic-check.mts` (outside the host)                                          | external `/health`, `/ready`, version, TLS days left, synthetic test-card scan success and duration                                                                                                                                                                                        |
| node_exporter             | compose overlay / host                                                                        | disk, memory, CPU, and the textfile metrics above                                                                                                                                                                                                                                          |
| postgres_exporter         | compose overlay                                                                               | `pg_up`, database size, `pg_stat_archiver`, connections                                                                                                                                                                                                                                    |
| blackbox_exporter         | compose overlay                                                                               | external `/health` probe from inside the host network, certificate expiry                                                                                                                                                                                                                  |
| Prometheus + Alertmanager | `infra/monitoring/` and `docker-compose.monitoring.yml`                                       | rules, routing (`page` / `ticket` / `notify` / `digest`), center-hours time intervals                                                                                                                                                                                                      |

All labels are personal-data free. They carry center codes, station device ids, route templates (ids
replaced by `:id`), outcomes and audit action names. They never carry a name, card code, login or address.

## Alerts

| File                                                        | Groups                                                                                                                              |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `infra/monitoring/prometheus/rules/bkl-recording.yml`       | operating-hours window, latency quantiles, 5xx ratios, storage ratio                                                                |
| `infra/monitoring/prometheus/rules/bkl-alerts.yml`          | availability, jobs, stations, data and backups, infrastructure                                                                      |
| `infra/monitoring/prometheus/rules/bkl-security-alerts.yml` | failed sign-ins, lockouts, break-glass, audit chain, role changes, exports, reveals, pairing failures, event-id conflicts, settings |

Each alert carries:

- `severity`
- `requirement` (the requirement id it serves)
- `summary` and `description`
- `runbook`, a link to the section to follow ([runbooks](../runbooks/README.md),
  [incident](../incident/README.md), [backup](../backup/README.md), [restore](../restore/README.md))

`python3 infra/monitoring/tests/validate_monitoring.py` checks these fields, that every runbook link and
anchor exists, and that every `bkl_*` metric in a rule is produced somewhere in the repository. CI also runs
`promtool check rules` and `amtool check-config`.

Main thresholds. Values marked "proposal" wait for BKL approval (DOC-024 §19):

| Signal                          | Threshold                                                                                           | Severity      | Requirement               |
| ------------------------------- | --------------------------------------------------------------------------------------------------- | ------------- | ------------------------- |
| External health check           | 2 consecutive failed 1-minute checks                                                                | page          | NFR-102, OPS-007          |
| Synthetic scan                  | failed twice (5-minute cadence, operating hours)                                                    | page          | NFR-103                   |
| 5xx share                       | above 0.1% over 15 min (ticket-level traffic floor); above 5% over 5 min                            | page          | NFR-018, NFR-101          |
| Scan request p95 (server)       | above 200 ms for 15 min / above 1 s for 10 min                                                      | ticket / page | NFR-003 / NFR-001         |
| Station offline, silent, unsent | raised by the API's station watch with per-center settings (default: silence 10 min, unsent 30 min) | ticket        | NFR-104, NFR-105, NFR-106 |
| Oldest unsent scan              | above 30 min on any station                                                                         | ticket        | NFR-106                   |
| Queue depth                     | more than 100 scans at a center for 15 min (proposal)                                               | ticket        | NFR-106                   |
| Job lag                         | oldest due job older than 10 min                                                                    | ticket        | OPS-006                   |
| Backup                          | failed run; dump older than 26 h                                                                    | page          | NFR-038, OPS-010          |
| WAL archive                     | any failure for 5 min; last archive older than 10 min in hours                                      | page / ticket | NFR-033                   |
| Disk / database storage         | 70% used; predicted full within 30 days                                                             | ticket        | NFR-064                   |
| TLS certificate                 | under 14 days                                                                                       | ticket        | OPS-014                   |
| Failed sign-ins                 | more than 30 in 10 min (proposal)                                                                   | page          | SEC-028                   |
| Break-glass                     | any activation                                                                                      | page          | SEC-044                   |
| Audit chain                     | mismatch (independent check or API alert)                                                           | page          | NFR-035                   |

Disk alerts start at 70% (NFR-064). DOC-024 §10 says 80%. The stricter requirement wins.

## Routing

`infra/monitoring/alertmanager/alertmanager.yml`:

- **page**:
  - Phones the on-call engineer through the webhook receiver, inside center hours only.
  - Outside center hours the alert goes to the ticket queue for the next morning.
  - Security pages always page, at any hour (SEC-028; SEC-044's 24-hour notification clock).
  - Database and backup pages follow the same rule as every other page (OPS-006): outside center hours
    they go to the ticket queue at once, which meets "alert within 1 hour" (NFR-038) and "resolved the
    same day" (OPS-010). The on-call engineer checks the queue first thing before centers open.
- **ticket**: the ops ticket queue, handled the same business day.
- **notify**: the security reviewer.
- **digest**: one daily message.

Center hours are a provisional 08:00-21:00 Asia/Dhaka until BKL confirms them (OQ-017, OQ-054). Change
the window in `alertmanager.yml` (`time_intervals`) and in `bkl-recording.yml` (`bkl:operating_hours`)
together.

Receiver endpoints are secrets in `infra/compose/secrets/<env>/alertmanager/*_webhook_url`. They are never
in the repository. Inhibition rules stop the follow-on alerts when the API or the database is down, so a
single cause sends a single page.

## Synthetic checks

`scripts/ops/synthetic-check.mts` must run **outside** the hosting provider, on a small VM or an office
machine, so it sees what the centers see (NFR-102). Install it with
`infra/monitoring/systemd/bkl-synthetic-check.service`. It checks, every minute:

- `/health`
- `/ready` (database and schema)
- `/api/v1/ops/version`
- TLS days left

Every 5 minutes during operating hours, it scans the center test card of a dedicated synthetic station
(NFR-103). The station is enrolled in a synthetic test center, not a real one. Test-card scans are
readiness checks: they create no attendance and are logged in `station_status_log` with
`readiness_check: true`.

Set up:

1. Create a dedicated synthetic center (for example code `SYNTH1`) and enrol one station. Exclude it from BKL reports by policy.
2. Issue its test card.
3. Store the device token and the test card value in `/etc/bkl/secrets/synthetic_device_token` and
   `synthetic_test_card` (mode 600, owner `bkl-monitor`).
4. Put `BKL_SYNTHETIC_BASE_URL`, `BKL_SYNTHETIC_DEVICE_ID` and `BKL_SYNTHETIC_HOURS=08:00-21:00` in
   `/etc/bkl/synthetic.env`.
5. Run node_exporter with the textfile directory (or push the file to the monitoring host) so Prometheus
   reads `bkl_synthetic_*`.

A single manual run, for example as part of the smoke test after a deploy:

```bash
node scripts/ops/synthetic-check.mts --base-url https://<host> --device-id <id> \
  --device-token-file <file> --test-card-file <file> --force-scan
```

It exits 0 when every check passes and the scan finished inside the 1-second budget (`--scan-budget-ms`).

## Ops exporter

`scripts/ops/ops-exporter.mts` reads the database with the read-only `bkl_monitor` role
(`infra/monitoring/sql/monitor-role.sql`). That role has SELECT on 6 tables, BYPASSRLS because the RLS
policies are written for `bkl_app`, and `pg_monitor`. It writes `bkl_ops.prom` for the textfile collector.

In compose it runs as the `ops-exporter` service. On a host, use `bkl-ops-exporter.service`.
BklOpsExporterStale fires when it has not succeeded for 5 minutes. Check its log and the database
connection.

## Targets

| Job                   | Target                                       | Notes                                                   |
| --------------------- | -------------------------------------------- | ------------------------------------------------------- |
| `bkl-api`             | `api:3000/api/v1/ops/metrics`                | Bearer token from the `metrics_token` secret            |
| `node`                | `node-exporter:9100`                         | host and textfile metrics                               |
| `postgres`            | `postgres-exporter:9187`                     | as `bkl_monitor`                                        |
| `bkl-blackbox-health` | `blackbox:9115` probing the public `/health` | target file `targets/public-health.yml` per environment |

BklScrapeTargetDown means that alerts depending on that target cannot fire. Fix it first.

## Access

Prometheus (9090) and Alertmanager (9093) listen on the host's 127.0.0.1 only. Reach them with an SSH
tunnel, for example `ssh -L 9090:127.0.0.1:9090 ops@<host>`. Grafana is optional and not part of this
package. Prometheus keeps 400 days, so the monthly service report can compare a year of months.

## Logs (OPS-011)

| Record                     | Retention                                                                                                   | Where                                             |
| -------------------------- | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| Application and error logs | 30-90 days in the log store; locally the container log driver keeps a size-capped buffer (50 MB x 10 files) | JSON with request ids; no personal data by design |
| Access log (edge)          | at least 1 year, off the application server                                                                 | edge proxy logs shipped to the log store          |
| Audit trail                | with the attendance records it explains (minimum 5 years pending counsel)                                   | database, hash-chained; daily digest off-system   |

The log store (an S3 bucket with a lifecycle rule, or the provider's log service) depends on the hosting
decision (OQ-031). Until it exists, the access-log requirement is met only for the retention of the local
log driver. This is recorded as a blocker.

## Starting the stack

```bash
BKL_IMAGE=ghcr.io/<org>/bkl-attendance:<tag> docker compose \
  -f docker-compose.staging.yml -f docker-compose.monitoring.yml up -d
```

Fill `infra/compose/secrets/<env>/alertmanager/*_webhook_url` first. Validate the configuration with
`python3 infra/monitoring/tests/validate_monitoring.py`.
