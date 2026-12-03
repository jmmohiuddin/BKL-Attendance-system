# Restore and recovery drills

WP-H4: NFR-033, NFR-034, NFR-042 to NFR-044, OPS-009, TEST-012; DOC-023, DOC-045.

A backup is unproven until it has been restored. Every drill must succeed. **A failed drill or a failed
automated restore check is a P1 incident** (NFR-043). Restores are performed by two named operators only,
and every attempt is logged (NFR-044). The tooling enforces this:

- every restore command refuses to run without `--operator`, `--second-operator` and `--reason`
- every restore command appends one JSON line per attempt to `$BACKUP_REPO_DIR/restore-log.jsonl`:
  `success`, `failed`, or `refused` (a request without two different named operators, a reason, a valid
  target or an existing manifest is refused **and** logged, so the access review also sees attempts that
  never ran; tested by `infra/backup/tests/test-job-status.sh`)

## Measured results (local PostgreSQL 16, synthetic data)

These are the real timings from the drills that ran on 2026-12-03 in the development environment. The
records are in [drill-records](drill-records/). The environment was a single PostgreSQL 16.15 server:
source and target ran on the same machine, with no provisioning and no network transfer. These numbers are
therefore the **restore and verification part** of RTO only. A production RTO adds provisioning, the
download from the off-site store, DNS and the smoke test.

| Drill                                           | Data                                                                                    | Backup                                                             | Restore + verify                                                             | RPO achieved                                           | Target              | Record                                                                      |
| ----------------------------------------------- | --------------------------------------------------------------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------- | --------------------------------------------------------------------------- |
| Logical dump to a new database (RB-A procedure) | 11 centers, 1,100 students, 2,200 scans; 49 tables, 22,108 rows; audit chain 4,000 rows | 1.22 s (encrypted, 2.0 MB), taken while a second load was scanning | 3.80 s restore incl. decrypt + checks (3.95 s with the separate chain check) | newest event 2 s before the backup time                | RTO 4 h, RPO 15 min | [20261203T152144Z](drill-records/20261203T152144Z-logical-restore-drill.md) |
| PITR to a chosen second (RB-B procedure)        | base backup + 4 encrypted WAL segments; 360 events at T                                 | base backup 2.76 s incl. `pg_verifybackup`                         | 4.65 s from restore start to verified (WAL replay and promote 4.14 s)        | 0 committed events lost; the change after T was absent | RTO 4 h, RPO 15 min | [20261203T152400Z](drill-records/20261203T152400Z-pitr-drill.md)            |

The two scales take different arguments: `restore-drill.sh --centers 10 --students 100` and
`pitr-drill.sh --students 60`.

What these results show, and what they do not:

- Shown:
  - the backups are complete and consistent (a snapshot during live scanning reconciles to the row)
  - encrypted backups are refused with a wrong key or a corrupted file
  - one operator alone cannot restore
  - the audit hash chain verifies after a restore, and a single tampered row is detected
  - PITR lands exactly on the requested time
- The RPO in production is bounded by `archive_timeout = 300 s` plus the upload time, which stays inside
  the 15-minute target (NFR-033). The nightly dump alone gives up to 24 hours. PITR is what meets the RPO.
- Not shown here: the full-DR RTO (RB-C). It needs the production hosting choice (OQ-031) and the off-site
  bucket, which are not provisioned yet. Run RB-C once before the pilot and record it here (TEST-012,
  BK-03).
- Volume: at pilot size (about 10 centers and 1,000 students), the measured restore of a day's data takes
  seconds. Re-measure with the expected one-year volume during the pre-production drill.

## Running the drills

Both scripts use synthetic data only, in databases or clusters that they create and remove themselves.
They refuse any database not named `bkl_drill_*`.

```bash
# Logical backup -> restore drill (any machine with PostgreSQL 16 client + server access as a superuser)
PGHOST=/tmp PGUSER=postgres scripts/ops/restore-drill.sh --centers 10 --students 100 \
  --operator "First Operator" --second-operator "Second Operator"

# Point-in-time recovery drill (root; needs PostgreSQL 16 server binaries; private ports, sockets only)
sudo scripts/ops/pitr-drill.sh --students 60
```

Each run writes `docs/ops/restore/drill-records/<stamp>-*.md` and `.json`. Commit the record with the
date. Run `npx prettier --write docs/ops/restore/drill-records` first (CI checks the formatting). The
quarterly report to BKL lists the records of the quarter.

## RB-A Weekly automated restore check

`infra/backup/bin/bkl-backup-verify.sh` runs from `bkl-backup-verify.timer` (Monday 04:15 Asia/Dhaka) on an
**isolated** restore server. That server is not the production host. It holds the age identity of one key
holder; the second operator is the reviewer named in `BACKUP_VERIFY_REVIEWER`.

1. It picks the newest complete dump (manifest present), downloaded from the off-site store where
   configured.
2. It restores the dump into a throw-away database with `bkl-backup-restore.sh` (template0, single
   transaction, ANALYZE).
3. It checks:
   - checksums, schema version and per-table row counts against the manifest
   - no invalid constraints
   - the audit hash chain (`--verify-cmd "node scripts/ops/verify-audit-chain.mts"`)
   - the newest attendance event is within the RPO of the backup time
4. It records the result in `verify-results.jsonl` and the metrics (`kind="verify"`), then drops the
   database.
5. On failure it exits 1. BklRestoreCheckFailed pages the on-call engineer. Open a P1
   ([incident](../incident/README.md)). BklRestoreCheckTooOld fires if the check has not succeeded for
   8 days.

The engineer reviews the weekly result, with sample lookups for five students and five sessions, and
initials it in the backup log.

## RB-B Point-in-time recovery (quarterly, and for real incidents)

1. Agree the target time with the observer: for example, 10 minutes before a known test correction. For an
   incident, use the moment just before the damage.
2. On an isolated host, prepare a new data directory from the newest base backup before the target:

   ```bash
   BACKUP_AGE_IDENTITY_FILE=/secure/holder.key \
   infra/backup/bin/bkl-pitr-restore.sh --manifest <base>.manifest.json --pgdata /srv/pg-restore \
     --target-time "2026-12-03 10:15:00+06" --operator "Name One" --second-operator "Name Two" \
     --reason "incident 2026-14"
   ```

   The script:
   - writes `restore_command` (`bkl-wal-restore.sh`, which decrypts archived segments), the recovery
     target and `recovery_target_action = promote`
   - turns archiving off on the copy, so it cannot overwrite the production archive
   - creates `recovery.signal`

3. Start PostgreSQL on that directory. It replays WAL to the target and promotes.
4. Verify with the [post-restore checklist](#post-restore-verification-checklist). The audit chain is
   checked with `node scripts/ops/verify-audit-chain.mts --database-url <restored>`.
5. For an incident: rotate the credentials, point the application at the recovered server, and run the smoke
   test (DOC-036). Record the achieved RPO and RTO in the incident record.

## RB-C Full disaster recovery (yearly)

Follow DOC-045 §7:

1. Provision the recovery location from this repository: compose files, image tag and secrets restored by
   the two holders.
2. Restore the newest off-site dump (logical restore, `--with-roles`) or the base backup + WAL.
3. Switch DNS for a test host name and run the smoke test.
4. Connect a bench station and confirm that its resent events are accepted once.

**Blocked until the hosting provider and region are decided (OQ-031) and the off-site bucket exists.**

## RB-F Isolated copy check (quarterly)

1. Confirm that the newest `bkl-backup-isolated-copy.sh` run succeeded (metrics `kind="isolated_copy"`).
2. Confirm that the object-lock retention date lies beyond the monthly retention.
3. Try to delete the object with the production credentials; the attempt must fail.
4. Restore one sample table from the isolated copy into a scratch database.

## Post-restore verification checklist

| ID    | Check          | How                                                  | Automated by                                                                                                                                                      |
| ----- | -------------- | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| PR-01 | Row counts     | Every table against the snapshot manifest            | `bkl-backup-restore.sh` (exact counts from the dump snapshot)                                                                                                     |
| PR-02 | Latest event   | Newest attendance event within the RPO of the target | `bkl-backup-verify.sh`, both drills                                                                                                                               |
| PR-03 | Integrity      | No `NOT VALID` constraints; FKs restored             | `bkl-backup-restore.sh`                                                                                                                                           |
| PR-04 | Audit chain    | Chain verifies; stored digests match                 | `scripts/ops/verify-audit-chain.mts`                                                                                                                              |
| PR-05 | Sessions       | Sessions consistent with events                      | partially in `restore-drill.sh` (same student, departure after arrival). The full rebuild-and-compare is the API's integrity job (`attendance.integrity_checked`) |
| PR-06 | History        | 12 months of history for sample students             | manual, pre-production drill                                                                                                                                      |
| PR-07 | Station resend | Station resends unacknowledged events once           | manual with a bench station (RB-C)                                                                                                                                |
| PR-08 | Smoke          | DOC-036 smoke                                        | `scripts/ops/synthetic-check.mts --force-scan` + manual checklist                                                                                                 |

## Restore rules (all procedures)

- Restore into a **new** database or data directory, never over production. The restore script refuses an
  existing target database.
- Restore the roles first (`--with-roles`), create the database from template0, restore in a single
  transaction, then ANALYZE.
- Restore into an isolated network first when a compromise is possible. Verify the chain, then rotate the
  credentials before reconnecting (DOC-054 §7).
- Restore is for corruption or loss only, never to undo a release (RB-04).
