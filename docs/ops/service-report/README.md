# Monthly service report (OPS-022)

Nimikh sends one report a month to BKL. It covers incidents, drills, availability and backups. Every number
below comes from a stored source: Prometheus (400-day retention), the API's ops endpoints, the backup logs,
or the drill and incident records. No number is estimated.

## Template

**BKL Attendance: service report for [month year]** (environment: production)

### 1. Availability

| Measure                                         | Value         | Target             | Source                                                                                                          |
| ----------------------------------------------- | ------------- | ------------------ | --------------------------------------------------------------------------------------------------------------- |
| Central service availability in operating hours | [x.xx %]      | NFR-019            | `avg_over_time(probe_success{job="bkl-blackbox-health"}[1h])` restricted to `bkl:operating_hours`, monthly mean |
| Synthetic scan success                          | [n of m] runs | NFR-103            | `bkl_synthetic_scan_success`                                                                                    |
| Capture availability per center                 | table         | NFR-020            | `GET /api/v1/ops/availability?from=…&to=…`                                                                      |
| 5xx share                                       | [x.xxx %]     | ≤ 0.1 % (NFR-018)  | `sum(increase(bkl_http_requests_total{status_class="5xx"}[30d])) / sum(increase(bkl_http_requests_total[30d]))` |
| Scan latency p95, server                        | [ms]          | ≤ 200 ms (NFR-003) | `bkl:scan_request_duration_seconds:p95_10m`, monthly max of the daily p95                                       |
| Capture-to-record p95 per center                | table         | NFR-108            | `GET /api/v1/ops/latency?date=…` (daily), `center:bkl_scan_latency_seconds:p95_24h`                             |

### 2. Incidents

| Number | Priority | Start / end | Centers affected | Summary | Review done |
| ------ | -------- | ----------- | ---------------- | ------- | ----------- |

Measures: time to detect, report, contain and recover; repeat incidents ([incident](../incident/README.md)).

### 3. Backups and drills

| Item                              | Value                                       | Source                                                    |
| --------------------------------- | ------------------------------------------- | --------------------------------------------------------- |
| Nightly dumps successful          | [n / days]                                  | `bkl_backup_last_status{kind="dump"}` history, backup log |
| Base backups                      | [n]                                         | `kind="basebackup"`                                       |
| Weekly restore checks (RB-A)      | [n pass / n run]                            | `verify-results.jsonl`                                    |
| Drills this month                 | links to `docs/ops/restore/drill-records/*` | drill records                                             |
| Achieved RPO / RTO (latest drill) | [x s / x min]                               | drill record                                              |
| Isolated copy                     | date, reference                             | `kind="isolated_copy"`                                    |
| Backup failures and causes        | list                                        | RB-09 records                                             |

### 4. Stations and centers

| Measure                              | Value                      | Source                                       |
| ------------------------------------ | -------------------------- | -------------------------------------------- |
| Station versions in the fleet        | table (version → stations) | `GET /api/v1/ops/fleet`                      |
| Stations offline in sessions (hours) | per center                 | `bkl_attention_open{kind="station_offline"}` |
| Unknown-code spikes                  | count                      | BklUnknownCodeSpike history                  |
| Paper fallback days                  | per center                 | incident records                             |

### 5. Security

| Measure                                     | Value             | Source                    |
| ------------------------------------------- | ----------------- | ------------------------- |
| Failed sign-in bursts / lockouts            | counts            | `bkl_security_events`     |
| Break-glass uses (all reviewed?)            | count, yes/no     | audit log + review record |
| Role changes / exports                      | counts            | `bkl_security_events`     |
| Audit chain verifications                   | [n of days] ok    | `bkl_audit_chain_ok`      |
| Outstanding critical / high vulnerabilities | count, oldest age | CI scans, Dependabot      |

### 6. Changes and maintenance

Releases (version, date, rollback?), maintenance windows used, secrets rotated (names only), access review
done, alert review outcome.

### 7. Open risks and requests to BKL

Open questions still blocking items (for example OQ-031 hosting region, OQ-033 RPO/RTO approval,
OQ-034 backup key holders, OQ-049 incident contacts, OQ-054 maintenance windows).
