# Operations handbook

Operations, delivery and recovery for the BKL Student Attendance System. This handbook covers work packages
WP-I1 to WP-I4, WP-H4 and WP-H5. It implements DOC-022 (deployment), DOC-023 and DOC-045 (backup and
DR), DOC-024 (monitoring and runbooks) and DOC-054 (incident response) for this repository.

| Topic                                                                    | Document                                                                 | Main files                                                                                                              |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Environments, configuration, hosting portability, region decision OQ-031 | [environments](environments/README.md)                                   | `Dockerfile`, `docker-compose.yml`, `docker-compose.staging.yml`, `infra/compose/`                                      |
| CI/CD, releases, rollback                                                | [release](release/README.md)                                             | `.github/workflows/ci.yml`, `.github/workflows/release.yml`, `scripts/ops/release-notes.sh`                             |
| Station update channel and fleet versions                                | [station update channel](release/station-update-channel.md)              | `infra/release/station-versions.json`, `scripts/ops/station-manifest.mts`                                               |
| Backup                                                                   | [backup](backup/README.md)                                               | `infra/backup/`                                                                                                         |
| Restore, drills, measured RPO/RTO                                        | [restore](restore/README.md) and [drill records](restore/drill-records/) | `scripts/ops/restore-drill.sh`, `scripts/ops/pitr-drill.sh`, `scripts/ops/verify-audit-chain.mts`                       |
| Monitoring, alerts, synthetic checks, logs                               | [monitoring](monitoring/README.md)                                       | `infra/monitoring/`, `docker-compose.monitoring.yml`, `scripts/ops/synthetic-check.mts`, `scripts/ops/ops-exporter.mts` |
| Runbooks RB-01 to RB-15                                                  | [runbooks](runbooks/README.md)                                           | —                                                                                                                       |
| Incident response and security events                                    | [incident](incident/README.md)                                           | `infra/monitoring/prometheus/rules/bkl-security-alerts.yml`                                                             |
| Patching, certificates, DNS, secrets                                     | [security](security/README.md)                                           | `infra/compose/generate-secrets.sh`                                                                                     |
| Maintenance windows and routine tasks                                    | [maintenance](maintenance/README.md)                                     | —                                                                                                                       |
| Monthly service report                                                   | [service report](service-report/README.md)                               | —                                                                                                                       |

## Quick start (local)

```bash
infra/compose/generate-secrets.sh local
docker compose up -d db                          # PostgreSQL 16 with the bkl roles
docker compose --profile app up -d --build       # migrate + api from the production image
curl -fsS http://127.0.0.1:3000/ready
```

## Checks you can run without Docker

```bash
npx tsc -p scripts/tsconfig.json                         # ops scripts typecheck
python3 infra/monitoring/tests/validate_monitoring.py    # alert rules, runbook links, metric producers
bash infra/backup/tests/test-retention.sh                # backup retention selection
node scripts/ops/station-manifest.mts check              # station version manifest
scripts/ops/restore-drill.sh --centers 2 --students 15   # backup -> restore drill (local PostgreSQL 16)
```

## Status of decisions this handbook depends on

| Open question                                        | Effect until answered                                                          |
| ---------------------------------------------------- | ------------------------------------------------------------------------------ |
| OQ-031 hosting region / in-country requirement       | No production host, bucket, log store or automated deploy target; RB-C blocked |
| OQ-033 RPO 15 min / RTO 4 h approval                 | Targets used as proposals; drills measured against them                        |
| OQ-034 backup key holders                            | Two named holders are needed before production backups                         |
| OQ-049 incident contacts, CERT filer                 | Contact table empty; notifications follow DOC-054                              |
| OQ-017 / OQ-054 center hours and maintenance windows | Provisional 08:00-21:00 hours and 21:30 windows                                |
