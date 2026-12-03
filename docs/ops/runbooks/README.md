# Operations runbooks RB-01 to RB-15

These are the troubleshooting runbooks of DOC-024 §13, made executable for this repository. Every alert in
`infra/monitoring/prometheus/rules/` links to one of the sections below or to the backup, restore,
incident and release documents. Every task here must be done by at least two people (OPS-019). Write every
action into the incident or release log with the time, the person and the result.

Environment names, hosts and secrets are in [environments](../environments/README.md). Commands assume the
compose deployment (`docker compose -f docker-compose.staging.yml ...`). On a managed platform, use the
provider's console for the same step.

| Runbook                                                                                       | Typical alert                                                                                |
| --------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| [RB-01 Start of day](#rb-01-start-of-day-center)                                              | none (center routine)                                                                        |
| [RB-02 End of day](#rb-02-end-of-day-center)                                                  | open sessions in the daily digest                                                            |
| [RB-03 Deploy a release](#rb-03-deploy-a-release)                                             | none (planned)                                                                               |
| [RB-04 Roll back a release](#rb-04-roll-back-a-release)                                       | errors after a deploy                                                                        |
| [RB-05 API down or error spike](#rb-05-api-down-or-error-spike)                               | BklApiDown, BklErrorRateHigh, BklErrorSpike, BklSyntheticScanFailing, BklScanLatencyCritical |
| [RB-06 Center offline](#rb-06-center-offline)                                                 | BklStationOffline, BklStationUnsentScans, BklStationQueueDeep                                |
| [RB-07 Database problem](#rb-07-database-problem)                                             | BklDatabaseDown, BklApiNotReady, BklScanLatencyHigh                                          |
| [RB-08 Disk, storage or job failure](#rb-08-disk-storage-or-job-failure)                      | BklDiskUsageHigh, BklDiskFullSoon, BklJobQueueLag, BklJobsDead, BklRetentionStale            |
| [RB-09 Backup missed or failed](#rb-09-backup-missed-or-failed)                               | BklBackupFailed, BklBackupTooOld, BklBaseBackupTooOld                                        |
| [RB-10 Restore](#rb-10-restore)                                                               | none (decision of the incident lead)                                                         |
| [RB-11 Scanner not scanning or station silent](#rb-11-scanner-not-scanning-or-station-silent) | BklStationSilent, BklScannerNotReady, BklStationStorage                                      |
| [RB-12 Unknown-code spike](#rb-12-unknown-code-spike)                                         | BklUnknownCodeSpike                                                                          |
| [RB-13 Station replacement](#rb-13-station-replacement)                                       | none (hardware fault)                                                                        |
| [RB-14 Certificate or domain issue](#rb-14-certificate-or-domain-issue)                       | BklCertificateExpiringSoon                                                                   |
| [RB-15 Station clock wrong](#rb-15-station-clock-wrong)                                       | clock-offset flags in the sync log                                                           |
| [Privacy request overdue](#privacy-request-overdue)                                           | BklPrivacyRequestOverdue                                                                     |

## RB-01 Start of day (center)

1. Confirm the kiosk station opened in full screen on `/station/`.
2. Scan the center test card. The station shows the green ready state and "last scan received" updates.
   This scan is logged as a readiness check (station_status_log) and creates no attendance.
3. Check that the unsent count is zero or falling.
4. If the test card fails, follow [RB-11](#rb-11-scanner-not-scanning-or-station-silent).

## RB-02 End of day (center)

1. Open Unresolved Visits. Resolve each still-in student who has a known departure time. Otherwise leave
   the visit Incomplete with a note.
2. Check that the station unsent count is zero.
3. Do not shut the PC down while scans are waiting.

## RB-03 Deploy a release

Releases happen outside center hours only (OPS-005; [maintenance windows](../maintenance/README.md)).

1. Check that the release candidate passed CI on its tag (`.github/workflows/release.yml`). This covers
   lint, typecheck, unit and integration tests, OpenAPI drift, E2E, dependency audit, SBOM and the image
   scan. Check that staging ran the same image for the soak period.
2. Take an on-demand backup: `docker compose -f docker-compose.staging.yml exec backup bkl-backup-dump.sh`. Note the manifest name in the
   release log.
3. Approve the `production` environment deployment in GitHub Actions. The workflow records the approver.
4. Deploy the image without downtime (NFR-023):
   `BKL_IMAGE=ghcr.io/<org>/bkl-attendance@sha256:<digest> scripts/ops/rolling-deploy.sh -f docker-compose.staging.yml`.
   The script runs the migrations first (`migrate` must exit 0; the old API keeps serving), starts the new API
   next to the old one, waits for it to be healthy with `/ready` 200, publishes the new web build, and then
   stops the old API gracefully. If the new API never becomes ready, it is removed and the old release keeps
   serving (exit 1). Measured on the staging stack: about 10 s, with 0 failed requests under continuous load
   (`scripts/ops/stack-smoke.sh`, run in CI). For the very first deploy the script starts the stack normally.
5. Run the smoke checklist (DOC-036):
   - `node scripts/ops/synthetic-check.mts --base-url https://<host> --force-scan ...` exits 0
   - a staff sign-in works
   - the center dashboard loads
   - `GET /api/v1/ops/version` shows the new version and commit
6. Record the version, time, approver and result in the release log ([release](../release/README.md)).

## RB-04 Roll back a release

Target: 15 minutes (NFR-093).

1. Redeploy the previous image digest with the same zero-downtime script:
   `BKL_IMAGE=<previous digest> scripts/ops/rolling-deploy.sh -f docker-compose.staging.yml`. It takes about
   10 s on staging (`scripts/ops/stack-smoke.sh` times it in CI). If the script cannot run, fall back to
   `BKL_IMAGE=<previous digest> docker compose -f docker-compose.staging.yml up -d web-assets api` (a few
   seconds of 502 while the API restarts; stations queue scans meanwhile).
2. Leave the schema in place. Migrations are expand-then-contract, so the previous version runs on the new
   schema. Fix forward if needed. Never restore a backup to undo a release (restore is for corruption only).
   **Not below migration 0160 after `audit-chains enable`:** a release older than 0160 cannot append audit
   rows once per-center chains are on (check the release log, or `audit-chains status`); fix forward instead
   ([deployment guide](../../deployment/README.md#audit-chains-per-center-hash-chains)).
3. Roll the stations back through the channel: set `channels.stable.version` back in
   `infra/release/station-versions.json` ([station update channel](../release/station-update-channel.md)).
4. Notify BKL and open a defect.

A rollback never deletes attendance events. Data fixes are corrections.

## RB-05 API down or error spike

1. Check the provider status page and the health endpoints:
   - `curl -fsS https://<host>/health`
   - `curl -fsS https://<host>/ready`
   - `/api/v1/ops/ready` (adds the job scheduler)
2. Check recent deploys. If the spike followed a release, roll back ([RB-04](#rb-04-roll-back-a-release)).
3. Check the containers:
   - `docker compose ps`
   - `docker compose logs --since 30m api`. Logs are JSON with request ids and carry no personal data.
4. Restart the application container if it is unhealthy: `docker compose restart api`.
5. Confirm that the stations are queuing. Tell the centers to keep scanning; scans are kept on the station
   and sent oldest first when the service returns.
6. A P1 incident gets an update to BKL every 30 minutes ([incident playbook](../incident/README.md)).

## RB-06 Center offline

1. Ask the center to read the station banner and the unsent count.
2. Keep scanning. The queue holds the scans; do not clear the browser or its site data.
3. If the station is unusable, move to the paper sheet (DOC-027).
4. After reconnection, confirm that the count drains oldest first. Check that BklStationUnsentScans
   resolves.
5. If the station stays offline during a session for more than 30 minutes, check the center's internet and
   power, then [RB-13](#rb-13-station-replacement).

## RB-07 Database problem

1. Check the database status, connections, disk and WAL archiver:
   - `docker compose exec db pg_isready`
   - `SELECT * FROM pg_stat_archiver`
   - `SELECT count(*) FROM pg_stat_activity`
2. For latency alerts, look at the slowest statements: `SELECT query, mean_exec_time FROM
pg_stat_statements ORDER BY mean_exec_time DESC LIMIT 10`. Also look at lock waits.
3. If corruption is suspected:
   - stop writes (`docker compose stop api`; stations keep queuing)
   - follow [restore](../restore/README.md) and DOC-023 "Database recovery"
   - run `scripts/ops/verify-audit-chain.mts` before and after
4. Escalate to the provider with the incident number.

## RB-08 Disk, storage or job failure

1. Identify the job from the alert. Then read the job errors:
   - `GET /api/v1/ops/status` (permission ops.read) lists queued, running and dead jobs with their last
     error
   - `bkl_jobs{status="dead"}` gives the count
2. Re-run the job after fixing the cause, and check the WAL archiver status (`pg_stat_archiver`).
3. Disk at 70% or more (NFR-064): find the growth with `du -xh --max-depth=2 /var/lib/docker/volumes`.
   Look at old local backups first, then at `pg_wal`, then at logs. Apply retention
   (`bkl-backup-retention.sh --dry-run` first).
4. If growth predicts a full disk within 30 days, extend the storage.

## RB-09 Backup missed or failed

1. No successful backup in 24 hours is a P1 ([incident](../incident/README.md)).
2. Read the job log:
   - `docker compose logs --since 26h backup`
   - the metrics file `bkl_backup_dump.prom`
3. Run an on-demand backup and check its checksum: `docker compose -f docker-compose.staging.yml exec backup bkl-backup-dump.sh`.
   The manifest lists `encrypted_sha256`, and the upload is checked by reading it back.
4. Find the cause. Record it in the backup log and report it in the monthly service report (OPS-022).

Details: [backup](../backup/README.md).

## RB-10 Restore

Follow [restore](../restore/README.md). Restoring takes two named operators: every restore command
refuses to run without `--operator` and `--second-operator`. Every step is logged to `restore-log.jsonl`.
Restore only for corruption or loss, never to undo a release.

## RB-11 Scanner not scanning or station silent

1. Click the station page to restore focus, then scan the test card.
2. Re-plug the scanner into a rear USB port and check the cable.
3. Scan the scanner's configuration barcode sheet to reset keyboard mode and the Enter suffix.
4. Swap to the spare scanner.
5. Use staff manual check-in with the reason "scanner unavailable". Use paper if that is not possible.
6. Storage alerts (BklStationStorage): the browser refused persistent storage, or the quota is nearly full.
   - Re-check the kiosk browser profile (site data must not be cleared on exit).
   - Do not clear site data while scans are unsent.

## RB-12 Unknown-code spike

1. Check whether the center has a new batch of codes or whether an import was missed.
2. Check that the station keyboard layout is English and check the input method.
3. Check the codes against the configured pattern. Fix the mapping, never the scan.

## RB-13 Station replacement

Follow DOC-023 "Computer replacement" (target 30 minutes):

1. Revoke the old station.
2. Enrol the new PC with a pairing code.
3. Scan the test card.

If the old PC still holds unsent scans and can be started, let it sync before you revoke it.

## RB-14 Certificate or domain issue

1. Check the ACME renewal logs: `docker compose logs edge | grep -i -E "certificate|acme"`.
2. If automation failed, renew by restarting the edge (`docker compose restart edge`). Then fix the cause:
   DNS, ports 80/443, or rate limits.
3. Check the domain renewal date. An alert is due at 30 days ([patching, TLS and secrets](../security/README.md)).

## RB-15 Station clock wrong

1. Check Windows time sync and that the time zone is Asia/Dhaka.
2. Events beyond the 60 s tolerance are flagged. Review them in the sync log.

## Privacy request overdue

1. Open the privacy request list (staff UI) and find the overdue requests.
2. Escalate to the BKL privacy contact the same day. Record the reason for the delay on the request.
