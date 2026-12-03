# Backup

WP-H4: OPS-008, OPS-010, NFR-033, NFR-038 to NFR-041, NFR-044, SEC-026, SEC-027; DOC-023, DOC-045.

All tooling lives in `infra/backup/`. The scripts are plain bash on top of the PostgreSQL 16 client tools,
`age` (encryption) and the AWS CLI (any S3-compatible store). They run on the host through the systemd
units, or inside the backup container in compose (`infra/backup/Dockerfile`, scheduler
`bkl-backup-scheduler.sh`).

## What is backed up, when, and where

| Layer                  | Tool                                                                         | Schedule (Asia/Dhaka)                                         | Protects against                                                     | Retention                                                            |
| ---------------------- | ---------------------------------------------------------------------------- | ------------------------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Continuous WAL archive | `archive_command = bkl-wal-archive.sh %p %f` (gzip + age)                    | every segment, at least every 5 min (`archive_timeout = 300`) | loss of the server; enables PITR to any second (RPO 15 min, NFR-033) | pruned to the oldest kept base backup (`--kind base`)                |
| Weekly base backup     | `bkl-backup-basebackup.sh` (`pg_basebackup` + `pg_verifybackup`, tar.gz.age) | Sunday 03:30                                                  | starting point for PITR (RB-B)                                       | 5 weekly (systemd unit; PITR window >= 4 weeks, OPS-008 asks 7 days) |
| Nightly logical dump   | `bkl-backup-dump.sh` (`pg_dump -Fc` on an exported snapshot + roles, age)    | 02:30 daily                                                   | logical mistakes, single-table recovery, move to another provider    | 35 daily / 12 weekly / 12 monthly (GFS, NFR-041 proposal)            |
| Monthly isolated copy  | `bkl-backup-isolated-copy.sh`                                                | first Sunday 05:00                                            | ransomware or deletion with production credentials (NFR-040)         | object-lock COMPLIANCE 400 days, or offline drive                    |
| Weekly restore check   | `bkl-backup-verify.sh` (RB-A)                                                | Monday 04:15                                                  | silent backup corruption (NFR-042)                                   | results log kept for the service report                              |

Every job:

- reports ANY failure, whether a command failed or the script refused to continue: `/fail` heartbeat ping
  and `bkl_backup_last_status{kind} 0` (one EXIT handler in `lib/common.sh`; tested by
  `infra/backup/tests/test-job-status.sh`)
- in production, refuses to run without `BACKUP_REMOTE` (NFR-039), which is reported as a failed backup
- runs outside center hours (OPS-005)
- takes a lock, so two jobs of the same kind never overlap
- pings the dead man's switch (`BACKUP_HEARTBEAT_URL`, `/start` and `/fail`)
- writes Prometheus textfile metrics (`bkl_backup_last_success_timestamp_seconds{kind,env}` and the
  related metrics)

## Encryption and keys (SEC-027, NFR-044)

- Backups are encrypted with [age](https://age-encryption.org) before they leave the database host.
- The database and backup hosts hold only the **public** keys (`BACKUP_AGE_RECIPIENTS_FILE`, one line per
  key holder). Each file is encrypted to both named holders.
- The private identities live with the two named restore operators, offline (an encrypted USB key or a
  password manager vault) and never on a server. Restores need one of them on the restore host for the
  duration of the restore only (`BACKUP_AGE_IDENTITY_FILE`).
- Generate a key pair with `age-keygen -o holder.key`. The public line goes into the recipients file.
- Rotation: when a holder leaves, and yearly (OPS-012). Add the new recipient, remove the old one, and keep
  the old identity sealed until every backup encrypted to it has expired.
- Key holders are named in the secrets register. OQ-034 is still open: BKL has to confirm the holders.

## Manifests and integrity

Each dump set is `<name>.dump.age`, `<name>.roles.sql.age` and `<name>.manifest.json`. The manifest is
published **last**, so an interrupted job never looks complete. It records:

- `created_at` and `schema_version`
- `latest_attendance_event_recorded_at`, which proves the achieved RPO
- the SHA-256 and size of the encrypted file, and the SHA-256 of the plaintext dump
- exact per-table row counts, taken in the **same snapshot** as the dump (TC-BK-008: a dump during live
  scanning stays consistent)

Restores compare every one of these values.

## Off-site copies (NFR-039, SEC-026)

`BACKUP_REMOTE=s3://bucket/prefix` (plus `BACKUP_S3_ENDPOINT` for non-AWS providers) receives every artefact
after it is written locally. Rules:

- The bucket is in a **different provider or account** from production.
- Production credentials can `PutObject` but not `DeleteObject`. Versioning is on.
- Expiry is a bucket lifecycle rule that matches the GFS retention. Production cannot delete backups.
- The local repository (`BACKUP_REPO_DIR`) is pruned by `bkl-backup-retention.sh`.

The off-site bucket is not provisioned yet. It depends on the hosting decision (OQ-031) and is listed as a
blocker in the handoff.

## Setting it up on a host

1. Create the roles once (as the database admin): `psql -v backup_password=... -v replication_password=...
-f infra/backup/sql/backup-roles.sql`.
   - `bkl_backup` is read-only with BYPASSRLS, because `pg_dump` refuses tables whose RLS policies would
     hide rows.
   - `bkl_replication` is only for `pg_basebackup`.
   - Managed PostgreSQL without BYPASSRLS: run the dump as the owner over a read-only connection. Record
     the deviation in the environment's configuration record.
2. Self-hosted PostgreSQL: include `infra/backup/postgresql/archive.conf` in `postgresql.conf` and restart.
   Install the scripts in `/opt/bkl/backup` (the archive command calls them by path). Give the postgres user
   read access to the env file.
3. Copy `infra/backup/env.example` to `/etc/bkl-backup/env` (mode 600) and fill it in. Passwords go in
   `PGPASSFILE`.
4. Install the units from `infra/backup/systemd/` and run
   `systemctl enable --now bkl-backup-dump.timer bkl-backup-basebackup.timer bkl-backup-verify.timer
bkl-backup-isolated-copy.timer`.
5. Run one dump by hand and check that its manifest appears: `systemctl start bkl-backup-dump`.

In compose (local or staging), the `backup` service does steps 3 to 5 itself. Secrets come from
`infra/compose/generate-secrets.sh`.

## Retention

Run `bkl-backup-retention.sh --kind dumps|base [--dry-run]` after each dump.

- It keeps the newest N daily sets, the newest set of each of the last N ISO weeks, and the newest set of
  each of the last N months. The union is kept. The defaults are 35/12/12 (NFR-041 proposal).
- It deletes the manifest **first**, so a half-deleted set is never treated as complete.
- It ignores incomplete sets (no manifest).
- With `--kind base` it also deletes archived WAL older than the start WAL of the oldest base backup
  still kept (same rule as `pg_archivecleanup`; timeline `.history` files are kept). Without this the WAL
  archive would grow until the backup disk is full.
- The selection logic is tested by `infra/backup/tests/test-retention.sh` (20 cases).

## Monitoring

Backup alerts are defined in `infra/monitoring/prometheus/rules/bkl-alerts.yml`, group `bkl-data`:

| Alert                                         | Condition                                                   | Severity                                                                  |
| --------------------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------- |
| BklBackupFailed                               | last dump, base backup or isolated copy failed              | page (fires on the next scrape, well within the 1-hour target of NFR-038) |
| BklBackupTooOld                               | no successful nightly dump for 26 h                         | page                                                                      |
| BklBaseBackupTooOld                           | base backup older than 8 days                               | ticket                                                                    |
| BklRestoreCheckFailed / BklRestoreCheckTooOld | weekly restore check failed / missing                       | page / ticket                                                             |
| BklIsolatedCopyTooOld                         | isolated copy older than 33 days                            | ticket                                                                    |
| BklWalArchiveFailing / BklWalArchiveLagHigh   | archiver failures / last archive older than 10 min in hours | page / ticket                                                             |
| BklBackupMetricsMissing                       | no backup metrics at all                                    | ticket                                                                    |

The dead man's switch (`BACKUP_HEARTBEAT_URL`) is the second, independent channel. It still alerts if
Prometheus itself is down.

## WAL archiving failing

1. Read the PostgreSQL log for `archive command failed` and check
   `SELECT * FROM pg_stat_archiver` (`last_failed_wal`, `last_failed_time`).
2. Common causes:
   - the recipients file is missing or unreadable for the postgres user
   - the archive disk is full
   - an off-site upload failed. The archive script writes the local copy first, then uploads; a failed
     upload fails the archive command, so PostgreSQL keeps the segment and retries (the retry finds the
     identical local copy and only repeats the upload). An off-site outage therefore pages through
     BklWalArchiveFailing instead of silently breaking the off-site RPO.
3. `bkl-wal-archive.sh` refuses to overwrite an existing segment with different content. That message
   means that two servers archive into the same directory: stop the second one.
4. While archiving fails, `pg_wal` grows. Watch BklDiskUsageHigh and fix the cause before the disk fills.
   Never delete files from `pg_wal` by hand.
5. After the fix, `pg_stat_archiver.archived_count` rises again. Take a new base backup if the gap was
   longer than a day.

## Isolated copy

Run `bkl-backup-isolated-copy.sh` monthly. Its targets:

- `BACKUP_ISOLATED_S3`: a bucket with S3 Object Lock in an account that production cannot administer. Each
  object gets COMPLIANCE retention for `BACKUP_ISOLATED_RETAIN_DAYS`.
- `BACKUP_ISOLATED_DIR`: an encrypted offline drive, attached only for the job.

The copy is read back and its checksum compared. Record the drive or bucket reference in the backup log.

## Related

- Restore procedures, drills and the measured RPO/RTO: [restore](../restore/README.md)
- Runbook for failures: [RB-09](../runbooks/README.md#rb-09-backup-missed-or-failed)
