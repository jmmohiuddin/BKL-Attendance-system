# Runbooks

Step-by-step procedures for the situations operators and center leads meet. Requirements: OPS-018,
OPS-019, OPS-009, NFR-037, FR-054, FR-081, FR-100, FR-103, NFR-035, NFR-043.

These runbooks are written from the point of view of the **application**: what the system does, what
the staff screens show, and which API or command to use. The infrastructure procedures they call on are
in the operations handbook, and they are linked, not repeated:

- operations runbooks [RB-01 to RB-15](../ops/runbooks/README.md)
- [incident playbooks](../ops/incident/README.md)
- [backup](../ops/backup/README.md) and [restore](../ops/restore/README.md)

| Runbook                                                                     | Typical trigger                                                                          |
| --------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| [Day-to-day operations](#day-to-day-operations)                             | Every day, every week, every month                                                       |
| [Station offline or unsent queue](#station-offline-or-unsent-queue)         | BklStationOffline, BklStationUnsentScans, BklStationOldestUnsentAge, BklStationQueueDeep |
| [Scanner not ready](#scanner-not-ready)                                     | BklScannerNotReady, BklStationSilent, station shows not ready                            |
| [Day close did not run or failed](#day-close-did-not-run-or-failed)         | BklJobsDead (`attendance.day_close`), open visits from yesterday                         |
| [Audit chain alert](#audit-chain-alert)                                     | BklAuditChainMismatch, BklAuditChainAlertRecorded, BklAuditChainCheckStale               |
| [Per-center audit chains](#per-center-audit-chains-audit-chains-enable)     | After upgrading to the release with migration 0160                                       |
| [Restore](#restore)                                                         | Data loss or corruption                                                                  |
| [Key and pepper rotation](#key-and-pepper-rotation)                         | A key holder leaves, suspected key exposure, yearly rotation                             |
| [Incident handling](#incident-handling)                                     | Any P1 or P2                                                                             |
| [Support model](#support-model-ops-018)                                     | Who handles what, and how fast                                                           |
| [Station replacement or scanner swap](#station-replacement-or-scanner-swap) | Broken scanner or PC, lost or stolen station                                             |

## Two people for every task (OPS-019)

Every runbook names a **primary** and a **backup** role. Each role must have at least two trained
people. The named people and their contacts are **BKL-pending** (OQ-049); they are kept in the contact
list of the [incident handbook](../ops/incident/README.md#contacts).

| Role               | Holders (minimum)                                          | Covers                                                        |
| ------------------ | ---------------------------------------------------------- | ------------------------------------------------------------- |
| Center             | Center Lead and one trained Center Staff member per center | Station checks, scanner swap, paper fallback, closing the day |
| HQ                 | Two HQ Administrators                                      | Corrections approval, period unlock, users, privacy, settings |
| Operations (L2/L3) | Two Technical Administrators or ops engineers              | Server, jobs, backups, restore, keys, incidents               |
| Key holders        | Two named holders per secret (OQ-034)                      | Pepper, data key, backup identity                             |

## Support model (OPS-018)

Source: DOC-025 sections 5 to 7. The tier BKL buys, the helpdesk owner (OQ-035) and therefore the
response targets are **BKL-pending**: the targets below are a proposal, not a commitment. Response
times count within the covered hours of the tier; no tier is 24/7.

**Support levels.** A problem starts at the lowest level that can solve it and moves up with the
station diagnostics ("Copy diagnostics"), never with names or codes.

| Level    | Who                                                    | Handles                                                  | Runbooks here                                                                                                                                      |
| -------- | ------------------------------------------------------ | -------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| L0       | Center self-help: Center Lead and trained Center Staff | Re-plug, test card, manual check-in, paper sheet         | [Scanner not ready](#scanner-not-ready), [scanner swap](#station-replacement-or-scanner-swap), [station offline](#station-offline-or-unsent-queue) |
| L1       | BKL central coordinator or Nimikh helpdesk (OQ-035)    | Triage, how-to, account resets and unlocks               | [Administrator manual](../admin/README.md#users-roles-and-mfa)                                                                                     |
| L2       | Nimikh support engineer                                | Configuration, data fixes as corrections, station issues | [Day close failed](#day-close-did-not-run-or-failed), [station replacement](#station-replacement-or-scanner-swap)                                  |
| L3       | Nimikh developers and operations                       | Defects, releases, restores, keys                        | [Restore](#restore), [key rotation](#key-and-pepper-rotation), [audit chain alert](#audit-chain-alert)                                             |
| External | Cloud provider, ISP, hardware vendor                   | Provider incidents, connectivity, warranty               | [Incident handbook](../ops/incident/README.md)                                                                                                     |

**Severities** P1 to P4 are defined in the
[incident handbook](../ops/incident/README.md#severity-and-targets) (P1 system-wide or data or
security, P2 one center cannot record, P3 degraded with a workaround, P4 question). A P2 at several
centers with a shared cause is a P1. Incident severity is not defect severity (S1 to S4, DOC-047).

**Proposed first-response targets per tier** (DOC-025 section 6, awaiting BKL approval):

| Severity    | Basic             | Extended        | Premium        |
| ----------- | ----------------- | --------------- | -------------- |
| P1 Critical | 2 hours           | 1 hour          | 30 minutes     |
| P2 High     | 4 hours           | 2 hours         | 1 hour         |
| P3 Medium   | Next business day | 4 hours         | 2 hours        |
| P4 Low      | 3 business days   | 2 business days | 1 business day |

These are response times, not resolution times. Root-cause analysis for a P1 within 5 business days.
Until BKL approves a tier, record the actual response time of every P1 and P2 in the incident record
and report it in the [monthly service report](../ops/service-report/README.md), so the targets can be
set from measured data. Remote support is by phone first; remote desktop only with the staff member's
consent.

## Day-to-day operations

**Daily, at the center** (Center Lead, backup: Center Staff). The checklists are in
[opening and closing checks](../user/opening-closing-checks.md).

1. **Opening:**
   - Check that the station shows ready.
   - Scan the test card: readiness becomes Verified for `test_card_valid_min`.
   - Check that the Today screen shows "Live".
2. **During class:** watch **Needs attention**:
   - long stays
   - silent or offline stations
   - unknown codes
   - unsent scans
3. **Closing:**
   - Use **Close the day**. Every student still present is resolved (departure known, departure
     unknown, confirmed or voided).
   - Unknown codes are reviewed.
   - Anything left open becomes "needs review" at day close (`day_close_local`).

**Daily, operations** (Technical Administrator, backup: second ops engineer):

1. Check the alert channel and `GET /api/v1/ops/status`:
   - job queue, with dead jobs (if any)
   - station fleet
   - last backup
2. Check that the overnight jobs ran:
   - `attendance.day_close` for every center
   - `audit.daily_digest` at 00:20
   - `privacy.retention` at 02:30
   - the independent audit chain check (`BklAuditChainCheckStale` must be quiet)
3. Integrity checks of yesterday: `GET /api/v1/centers/{id}/integrity-checks?date=<yesterday>`. This
   includes station sequence reconciliation and the session rebuild-and-compare (OPS-021). A mismatch
   is investigated the same day.

**Weekly** (Technical Administrator, backup: second ops engineer):

- Automated restore check result ([RB-A](../ops/restore/README.md#rb-a-weekly-automated-restore-check)).
- Station fleet versions (`GET /api/v1/ops/fleet`).
- Unresolved visits older than a week, per center (`GET /api/v1/reports/unresolved-visits`).

**Monthly** (Center Lead and HQ Administrator for the month lock and the review, backup: a second HQ
Administrator; ops engineers for the restore test and the report, backup: second ops engineer):

- Center Leads lock the previous month (from `period_lock_reminder_day`).
- Monthly restore test (OPS-009): `scripts/ops/restore-drill.sh` with two named operators, recorded
  in `docs/ops/restore/drill-records/` ([routine maintenance](../ops/maintenance/README.md#routine-maintenance)).
- HQ reviews the corrections log and the changes made after reporting.
- Monthly service report (OPS-022): incidents, drills, availability, backups. Include the audit chain
  head (sequence and hash) as an off-system anchor for later verification.

**Quarterly** (access review: HQ Administrator with BKL, backup: second HQ Administrator; drills:
two ops engineers, reported to BKL):

- access review ([administrator manual](../admin/README.md#quarterly-access-review))
- point-in-time restore drill ([RB-B](../ops/restore/README.md#rb-b-point-in-time-recovery-quarterly-and-for-real-incidents))
- isolated copy check

**Twice a year** (Center Lead on site, backup: Center Staff; HQ or Technical Administrator
remotely): station replacement drill (NFR-037; [record](../station/replacement.md#c-drill-record-nfr-037-twice-a-year)).

**Yearly** (two ops engineers; key rotation with both key holders):

- full disaster recovery rebuild
- secret rotation ([key and pepper rotation](#key-and-pepper-rotation))

**Drills are human activities.** The documents and scripts support them, but they count only when they
have been run and recorded.

## Station offline or unsent queue

Primary: Center Lead. Backup: Technical Administrator (remote). Ops procedure:
[RB-06](../ops/runbooks/README.md#rb-06-center-offline).

**What the system does.**

- The station stores every scan in IndexedDB **before** it shows a result.
- While offline it gives provisional feedback from its hashed roster and queues the scan.
- It sends the queue oldest first, in batches of at most 100, with backoff. The server de-duplicates by
  event id, so resending is always safe.
- Staff screens show the station as stale or offline after `station_stale_after_s`.
- The unsent alert fires when the oldest unsent scan is older than `unsent_alert_min` (30 min).

**Steps.**

1. **Keep scanning.**
   - Do **not** clear the browser, its site data or the kiosk profile.
   - Do not re-enrol the station while scans are unsent. Re-enrolling does not delete the queue, but a
     revoked credential stops sync until the new one is in place.
2. Read the station's status on the Stations screen: last heartbeat, unsent count, oldest unsent time,
   storage use.
3. **The network is down at the center:**
   - Check the center router and power.
   - Scanning continues offline. Once the network is back, the queue drains by itself. Watch the unsent
     count fall to 0 and the alert resolve.
4. **The network is up, but the queue does not drain.** Check the station's last sync result, as shown
   on the station status log (`GET /api/v1/devices/{id}/status-log`):

   | Cause                                   | What to do                                                                                                                                                           |
   | --------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
   | Credential refused (401)                | The station was revoked or replaced. Sync is stopped and the queue is kept. Give it a new pairing code ([enrolment](../station/enrolment.md)); the queue then drains |
   | Station outdated (426)                  | The station must update first. It updates inside the update window, or at once when it reloads. Check `GET /api/v1/ops/fleet`                                        |
   | Center inactive (401 `center_inactive`) | Reactivate the center, or confirm that the center really closed                                                                                                      |
   | Server errors or rate limiting          | Follow [RB-05](../ops/runbooks/README.md#rb-05-api-down-or-error-spike). The station retries by itself                                                               |
   | `sync_conflict` station events          | The same event id arrived with other content: a station defect. Keep the station, export its status log, and escalate to L3. Never delete the queue                  |

5. **Storage alert** (BklStationStorage; the station reports `persistence_refused` or `storage_failed`):
   - Fix the kiosk browser profile: persistent storage must be granted, and site data must not be cleared
     on exit ([PC set-up](../station/pc-setup-and-kiosk.md)).
   - If storage really is full, keep the station running until the queue drains, then fix the profile.
6. **The station is unusable** (PC broken, no power): use the **paper sheet**
   ([paper fallback](../user/paper-fallback.md)). Enter the sheet later as a paper incident. Then see
   [station replacement](#station-replacement-or-scanner-swap).
7. **Afterwards:**
   - Late scans are rebuilt into the visits in capture order. Days already corrected by staff are kept,
     and the late scan is flagged for review.
   - Check **Needs review** for the affected day.

## Scanner not ready

Primary: Center Lead. Backup: Center Staff, then the Technical Administrator. Ops procedure:
[RB-11](../ops/runbooks/README.md#rb-11-scanner-not-scanning-or-station-silent).

**What the system can know.**

- A keyboard-wedge scanner looks like a keyboard. The browser cannot see whether it is connected. So
  readiness means "a valid scan was received recently", and **Verified** means "the test card was
  scanned within `test_card_valid_min`".
- With Web Serial the station sees connect and disconnect (`scanner_disconnected` and
  `scanner_connected` station events).
- After a reconnect the station is ready again only after a new test-card scan.
- A station that is online but receives no scans for `silence_min` during class hours raises
  BklStationSilent. This can be normal on a quiet day; check with the center.

**Steps.**

1. At the station:
   - click or tap the station page to give it focus (`focus_lost` events show this)
   - then scan the **test card**
2. If nothing happens:
   - re-plug the scanner (a rear USB port is best)
   - check the cable
   - scan the scanner's configuration sheet to restore keyboard mode and the Enter suffix
     ([scanner configuration](../station/scanner-configuration.md))
3. **Partial reads** (`partial_frame` events, codes refused at the station): check
   `scanner_frame_timeout_ms` (Technical Administrator) and the scanner's suffix setting.
4. **Codes refused as unknown** right after a scanner swap: check the keyboard layout (English) and the
   code format (`scan_pattern`). See [RB-12](../ops/runbooks/README.md#rb-12-unknown-code-spike).
5. Still not ready: swap to the spare scanner ([scanner swap](#station-replacement-or-scanner-swap)).
   Meanwhile, use staff manual check-in with the reason "scanner unavailable", or the paper sheet.
6. Record what happened in the station maintenance log ([docs/station](../station/maintenance-log.md)).

## Day close did not run or failed

Primary: Technical Administrator. Backup: second ops engineer. HQ is informed when records are
affected.

**What the system does.**

- At each center's `day_close_local` (default 00:00 Asia/Dhaka), job `attendance.day_close` turns every
  visit still open from the closed day into **Incomplete / Needs review** ("departure not recorded"). A
  departure is never invented.
- It then runs that day's integrity checks.
- The `attendance.presence_sweep` job runs every 5 minutes. It also closes any day that the day-close
  job missed, for example while the API was down, so the visits are closed with at most about 5 minutes'
  delay.
- A failing job is retried 5 times with backoff and then marked dead (alert BklJobsDead).

**Symptoms.**

- The Today screen still shows yesterday's students as present.
- Open visits from an earlier day appear.
- `GET /api/v1/centers/{id}/integrity-checks?date=<yesterday>` returns no result.
- BklJobsDead names `attendance.day_close`.

**Steps.**

1. Read the job error in `GET /api/v1/ops/status`, under dead jobs, last error. Then read the API logs
   around `day_close_local` (`docker compose logs api --since 12h | grep "day close"`).
2. Fix the cause. Common causes:
   - database unavailable or full ([RB-07](../ops/runbooks/README.md#rb-07-database-problem),
     [RB-08](../ops/runbooks/README.md#rb-08-disk-storage-or-job-failure))
   - an invalid `day_close_local` or time zone change at that center
   - the API was down over midnight
3. Make sure an API process runs with `JOBS_ENABLED` on. Within 5 minutes the presence sweep closes the
   missed day. Confirm this on the Today screen and with `GET /api/v1/centers/{id}/unresolved-visits`.
4. **Integrity checks of a missed day are not repeated by the sweep.** They run with the next
   successful day close for the day that closed then. Record the gap in the operations log. If the day
   needs checking, compare the station reconciliation by hand from the scan log
   (`GET /api/v1/centers/{id}/scans`) and the history.
5. Tell the Center Lead: the visits closed late are in **Needs review** and are resolved as usual
   ([corrections](../user/corrections-and-approvals.md)).
6. **A wrong `day_close_local`** (for example a typo) closes days at the wrong time:
   - Correct the setting (HQ Administrator).
   - Review the visits of the affected days.
   - Visits closed too early are corrected with known departures where the times are known.

## Audit chain alert

Primary: Technical Administrator. Backup: HQ Administrator (MFA) for verification; an Auditor
independently. **This is a P1 security incident until explained.** Ops playbook:
[audit chain mismatch](../ops/incident/README.md#playbook-audit-chain-mismatch).

| Alert                      | Meaning                                                                                   |
| -------------------------- | ----------------------------------------------------------------------------------------- |
| BklAuditChainMismatch      | The independent verifier (`scripts/ops/verify-audit-chain.mts`, daily) found a break      |
| BklAuditChainAlertRecorded | A verification in the API (`POST /api/v1/audit-log/verification`) failed and was recorded |
| BklAuditChainCheckStale    | The independent verifier did not run. The chain is unknown, not broken                    |

**Steps.**

1. **Do not change anything.**
   - no restore
   - no migrations
   - no "repair" of rows
   - no settings changes
     Keep the API running (stations keep working). Open an incident.
2. **Evidence.** Run the verifier read-only and keep its output:

   ```sh
   node scripts/ops/verify-audit-chain.mts --database-url "$BKL_VERIFY_DATABASE_URL" --json > verify-<date>.json
   ```

   - Exit code 0 means the chain verifies, 1 means a mismatch, 2 means a usage or connection error.
   - The output gives the first broken sequence (`broken_at_seq`), the problem, and the digest
     mismatches.
   - It never prints the connection string.

3. **Second, independent check.**
   - An HQ Administrator or Auditor verifies in the Audit screen.
   - Add as anchors the chain heads recorded in earlier monthly service reports.
   - Entries before the last anchor that verifies are proven unchanged.
4. **Narrow it down.** Follow the playbook:
   - database access logs
   - recent migrations
   - provider console logins
   - restore the latest backup into an isolated database and verify it there
5. **Rotate the credentials** that could have been used (database, console, application) before
   reconnecting anything. The decision is taken with HQ and recorded in the incident.
6. **Which chain.** Since migration 0160 there is one chain per center plus the global chain
   (`audit-chains status` shows the mode). The API verification names the broken chain's center;
   record that center in the incident. An API error "audit chain broken: chain_seq is required (...
   a release older than migration 0160 cannot append)" right after the switch is not tampering: an
   instance still ran a release older than 0160, and its write was refused (see
   [per-center audit chains](#per-center-audit-chains-audit-chains-enable)).
7. **BklAuditChainCheckStale only:**
   - Start the verifier by hand (`systemctl start bkl-audit-verify`, or the audit-verifier container).
   - Fix its schedule.
   - No incident is needed when the manual run passes.

## Per-center audit chains (`audit-chains enable`)

Primary: Technical Administrator. Backup: second operations engineer. HQ approves the window.

Once per installation, after the upgrade to the release that contains migration 0160. New
installations start in `per_center` mode and skip this. Background and the commands for each way of
running the image: [deployment guide](../deployment/README.md#audit-chains-per-center-hash-chains).

1. **Every instance runs the new release.** Check `/api/v1/ops/version` through the edge several
   times (each API container) and in the fleet view; no container of an older image may be left
   (`docker compose ps`). Older releases cannot append audit rows after the switch.
2. **Decide the rollback point.** After the switch, redeploying a release older than migration 0160
   is impossible (forward-fix only). OPS-003 keeps the previous artifact deployable for at least one
   release: switch only once the release log shows this release accepted (rollback window closed),
   never in the deploy window itself. If the release shows problems, wait.
3. **Quiet window**, outside center hours (OPS-005), and the last backup is good.
4. **Status, then switch** with the owner connection (compose: the `migrate` service):

   ```sh
   docker compose -f docker-compose.staging.yml run --rm --no-deps migrate \
     node apps/api/dist/cli/audit-chains.js status
   docker compose -f docker-compose.staging.yml run --rm --no-deps migrate \
     node apps/api/dist/cli/audit-chains.js enable
   ```

   `enable` prints the global chain position at which the per-center chains start. Running it again
   is harmless ("already enabled").

5. **Check:** `audit-chains status` shows `per_center`; the Audit screen shows the event
   `audit.chain_mode_changed`; `node scripts/ops/verify-audit-chain.mts --database-url <read-only url>`
   exits 0; one test-card scan at one center records normally.
6. **Record** the switch time in the release log (it is the new lower bound for rollback).

If `enable` fails with "permission denied", it ran with the API login: use the owner connection
(`DATABASE_MIGRATION_URL`). Any other failure leaves the mode unchanged (one transaction); escalate
to L3.

## Restore

Primary and backup: two named operators. **Every restore command refuses to run without
`--operator` and `--second-operator`.** Procedures:

- [restore](../ops/restore/README.md)
- [RB-10](../ops/runbooks/README.md#rb-10-restore)
- [RB-07](../ops/runbooks/README.md#rb-07-database-problem)

**Restore only for data loss or corruption, never to undo a release** (releases roll back without a
schema change).

What the application side needs:

1. **The same keys.** The restored database works only with the `CREDENTIAL_PEPPER` and
   `DATA_ENCRYPTION_KEY` it was written with.
   - With another pepper, every card code is unknown.
   - With another data key, MFA secrets, stored code values and export files cannot be read.
   - Get them from the key holders (two people).
2. **Stop the API before switching** the database (`docker compose stop api`). Stations keep scanning
   and queue meanwhile. Staff screens show Offline.
3. **Point-in-time target.** Choose the latest consistent point before the damage. Scans after that
   point are **not lost** if the stations still hold them: stations keep sent scans for 7 days and
   resend unacknowledged ones. Scans that the old server acknowledged after the restore point are not
   resent automatically. Count them from the station status logs, and use paper back-entry for the gap
   if needed.
4. **After the restore,** before opening to the centers:
   - `curl /ready`: the schema must be current. Run migrations if the restored point is older than the
     release.
   - `node scripts/ops/verify-audit-chain.mts --database-url <url>` must exit 0. A failure is handled as
     an [audit chain alert](#audit-chain-alert).
   - Sign in, open Today for one center, and scan a test card.
   - Integrity checks for the restored days.
   - `audit-chains status`: a restore to a point before the switch to per-center chains comes back in
     `global` mode. Run `audit-chains enable` again once the API runs the current release.
   - The full list: [post-restore checklist](../ops/restore/README.md#post-restore-verification-checklist).
5. **Sessions.**
   - Staff sessions created after the restore point no longer exist. Users sign in again.
   - Station credentials issued after the restore point are unknown: those stations are enrolled
     again.
6. Record the restore (operators, target time, RPO reached, duration) for the monthly service report.
   The RPO and RTO targets are **BKL-pending** (OQ-033).

## Key and pepper rotation

Primary: Technical Administrator. Backup: second key holder. HQ approves the time window.

Rotate on staff departure of a key holder, on suspected exposure, and at least once a year (OPS-012).

| Secret                | Rotation                                                                           | Effect on the application                                                                                          |
| --------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| `SESSION_SECRET`      | Replace and restart the API, outside center hours                                  | Every staff session and CSRF token becomes invalid: everyone signs in again. Stations are not affected             |
| `OPS_METRICS_TOKEN`   | Replace on the API and in Prometheus together                                      | A short gap in metrics                                                                                             |
| Database passwords    | `ALTER ROLE ... PASSWORD`, update the secret, restart the consumer                 | None if done in order                                                                                              |
| Station credentials   | New pairing code per station (`POST /api/v1/devices/{id}/pairing-code`), or revoke | That station only. Its queue is kept and drains after the new credential                                           |
| Backup encryption key | Add the new recipient, remove the old one later                                    | None. Keep the old identity sealed until its backups expire                                                        |
| `CREDENTIAL_PEPPER`   | **Never by replacement alone.** Use the re-key procedure below                     | Every stored code hash depends on it. A new pepper alone makes every code unknown ("ask your teacher")             |
| `DATA_ENCRYPTION_KEY` | **Never by replacement alone.** Use the re-key procedure below                     | It encrypts code values, MFA secrets and export files. A new key alone locks every MFA user out                    |
| Roster salts          | Replaced by the same re-key job (per center, in the database)                      | Each station downloads a full roster with the new salt at its next refresh; offline scanning works in the meantime |

### Re-key procedure (pepper and data key)

The re-key job is `apps/api/src/cli/rotate-keys.ts`. It runs next to the live system: there is no
downtime and no center needs to stop scanning. How it works:

- During the rotation window the API holds the new key and pepper as current and the old ones as
  `DATA_ENCRYPTION_KEY_PREVIOUS` and `CREDENTIAL_PEPPER_PREVIOUS`. Reads use the key named in each
  stored value (a key id, never the key). Code lookups (scans, test card, code search, duplicate
  checks) try the new pepper first, then the old one. New data is always written with the new key.
- The job re-encrypts every stored value (student codes, test cards, MFA secrets including
  enrolments that are started but not yet confirmed, export files) and
  recomputes every code hash. It works in batches of 200 rows by default. Each batch is one
  transaction with one audit event (`key_rotation.batch`), and its position is saved in
  `key_rotation_run`. A crash or Ctrl-C loses at most the open batch, which rolls back. Running the
  same command again resumes. Rows that are already current are skipped, so a re-run is safe.
- It then replaces the roster salt of every center and bumps the roster version (`roster.salt_rotated`
  per center).
- It connects as the schema owner (`DATABASE_MIGRATION_URL`). The API role cannot change stored code
  hashes. Only one job runs at a time.
- It prints and audits key ids, counts and row ids only, never keys, values or hashes.

Run every command from `apps/api` on a host that has the production environment file (the same
variables as the API, plus `DATABASE_MIGRATION_URL`):

```sh
cd apps/api
node --env-file-if-exists=../../.env src/cli/rotate-keys.ts <status|rotate|verify> [options]
```

Release image (compose). The `api` service environment (`api.env`, with the window variables of
step 3) does not hold the owner connection, so pass `DATABASE_MIGRATION_URL` from `migrate.env` by
name (`-e NAME` copies it from the shell; the value never appears on the command line). Without it the
job falls back to the API login and refuses to run:

```sh
set -a; . infra/compose/secrets/staging/migrate.env; set +a
docker compose -f docker-compose.staging.yml run --rm --no-deps -e DATABASE_MIGRATION_URL api \
  node apps/api/dist/cli/rotate-keys.js <status|rotate|verify> [options]
```

Options: `--dry-run`,
`--targets scan_credential,center_test_card,staff_user_mfa_pending,staff_user_mfa,export_file,roster_salt`
(default all), `--batch-size N` (1 to 1000), `--max-batches N` (stop early; the run resumes next time),
`--pause-ms N` (pause between batches on a busy system), `--abandon-open-run`, `--json`.
Exit codes: 0 done or clean, 1 error or not clean, 2 usage, 3 stopped early by `--max-batches`.

**Steps** (two key holders present; record each step in the change record):

1. **Before.** Check that the last backup is good ([backup](../ops/backup/README.md)). Run
   `rotate-keys.ts status` with the current environment: it must exit 0 (everything under the current
   key). If not, finish or investigate the earlier rotation first.
2. **Generate** the new values (`openssl rand -base64 32`, one for the pepper, one for the data key)
   and store them in the secret manager next to the old ones. Escrow both with the key holders.
3. **Configure the window** on every API process, the job host and the backup restore notes:
   - `CREDENTIAL_PEPPER` = new pepper, `CREDENTIAL_PEPPER_PREVIOUS` = old pepper;
   - `DATA_ENCRYPTION_KEY` = new key, `DATA_ENCRYPTION_KEY_PREVIOUS` = old key.

   To rotate only one of the two, change only that pair.

4. **Restart every API process** (rolling restart; no downtime). Finish the restart on all
   processes before step 6, so that no process still writes with the old key. Check: a test-card
   scan at one center shows "ready", and an MFA user can sign in.
5. **Dry run:** `rotate-keys.ts rotate --dry-run`. It shows per target how many rows will be
   re-encrypted and re-hashed. It writes nothing.
6. **Re-key:** `rotate-keys.ts rotate` (add `--pause-ms 50` if the system is busy). Watch the progress
   lines. If it stops (crash, lost connection, `rows are busy` five times), run the same command again:
   it resumes the open run. If it reports that a value "cannot be decrypted with the configured data
   keys", a row was written with a key that is neither current nor previous: stop and escalate (L3).
   If it reports a duplicate code, a code was registered twice during the window: resolve the
   duplicate as a correction, then re-run.
7. **Verify:** `rotate-keys.ts verify`. It checks every row against the new key and pepper, that no
   test card value is also a student code, that every center has a roster salt, and that no run is
   open. It records `key_rotation.verified` in the audit log. It must exit 0. If a straggler row is
   reported (written by a process that was not restarted), run step 6 again, then verify again.
8. **Stations:** on the operations screen, every station picks up the new roster version at its next
   heartbeat and downloads a full roster. Stations that are offline keep scanning with their old roster
   and update when they reconnect. Nothing to do at the centers.
9. **Close the window** after at least **7 days** and when no station reports unsent scans from before
   the rotation: remove `CREDENTIAL_PEPPER_PREVIOUS` and `DATA_ENCRYPTION_KEY_PREVIOUS` from every API
   process and restart them. Run `rotate-keys.ts verify` once more with the final environment (exit 0).
   Destroy the old values in the secret manager, unless a backup taken before step 6 must stay
   restorable: then keep the old key sealed with the backup identity until those backups expire.

**Restore during or after a rotation.** A backup taken before the re-key needs the old key and pepper.
Restore it with the old values as `*_PREVIOUS` and the new ones as current, then run steps 6 and 7 on
the restored database ([restore](#restore)).

**Rollback.** Before step 9 nothing is lost: put the old values back as current, the new ones as
`*_PREVIOUS`, restart, and run `rotate` and `verify` again (this re-keys back to the old values).

**Known effects.**

- Each re-keyed student code gets a new record version. A staff member who had that code open in an
  edit form gets a "changed meanwhile" message and reloads.
- A station that re-sends a scan the server already stored before the rotation (its response was
  lost) is matched against the stored record with the previous pepper. This is why the window stays
  open for at least 7 days.
- Raw scan records keep the hash they were stored with (evidence is never rewritten). Searching old
  raw scans by code is not offered by the application, so this has no visible effect.

**If the keys are exposed and cannot be rotated in time** (for example, the database dump is exposed
too), treat it as a [data exposure](../ops/incident/README.md#playbook-data-exposure) and rotate as
above as soon as possible. The pepper alone does not reveal codes, but codes are short, so a pepper plus
a database dump allows guessing. The data key plus a dump reveals code values and MFA seeds: after the
rotation, also reset MFA for all users (every user enrols again) and replace the student codes
(`POST /api/v1/credentials/{id}/replacement`).

Record every rotation in the secrets register (date, secret, key id shown by the job, who), never the
value ([security](../ops/security/README.md#secrets-ops-012)). The key holders are **BKL-pending**
(OQ-034).

## Incident handling

Primary: the Nimikh incident lead (L3). Backup: a second ops engineer; at the center, the Center Lead
with Center Staff as backup. Severities, the response steps and the playbooks are in the
[incident handbook](../ops/incident/README.md); levels and targets are in the
[support model](#support-model-ops-018). Application-specific notes:

- **What the centers do during an outage.** Stations keep scanning offline, and their queues hold the
  scans. If the station itself is down, use the **paper sheet**. Staff screens show Stale or Offline
  banners. Tell the Center Leads (the [communication](#outage-communication) template is below).
- **Evidence.** The API logs are structured JSON with a request id (`x-request-id`). Code values are
  masked, and secrets and personal data are not logged. Keep:
  - the audit log export of the period (`GET /api/v1/audit-log/export`, HQ or Auditor)
  - the station status logs
  - `GET /api/v1/ops/status`
- **Account compromise.** Deactivate the user, or reset their password and MFA (this ends all their
  sessions at once). Then review the audit log for their actions
  ([playbook](../ops/incident/README.md#playbook-account-compromise-or-brute-force)).
- **Lost or stolen station.** Revoke it at once (`POST /api/v1/devices/{id}/revocation`). The stolen PC
  can no longer submit or read anything
  ([playbook](../ops/incident/README.md#playbook-lost-or-stolen-station)).
- **Break-glass used.** Review the grant within one working day
  ([playbook](../ops/incident/README.md#playbook-break-glass-use)).
- **Attendance looks wrong after an incident.**
  - Do not edit data in the database. Corrections go through the application, so they are audited and
    the original scans stay.
  - Use the integrity checks and the history to find the affected visits.

### Outage communication

Send to the affected Center Leads. The final wording and the Bangla text are owned by BKL
communications (**BKL-pending**); this is the content, not the wording:

- what is affected (staff screens, sync, scanning) and since when
- what to do: keep scanning, do not clear the station, use paper if the station is down
- when the next update will come
- once resolved: whether anything needs review (late scans, paper entries)

## Station replacement or scanner swap

Primary: Center Lead (on site). Backup: HQ Administrator or Technical Administrator (staff app,
remote). Procedures with targets and the drill record: [replacement](../station/replacement.md) and
[RB-13](../ops/runbooks/README.md#rb-13-station-replacement).

**Scanner swap** (target under 10 minutes). No change in the system is needed: the scanner is not
registered.

1. Plug in the spare scanner, programmed as described in
   [scanner configuration](../station/scanner-configuration.md).
2. Scan the test card. The station must show Verified.
3. If you use Web Serial mode: confirm the port when the station asks for it.
4. Record the swap in the maintenance log.

**Station PC replacement** (target under 30 minutes):

1. **Save the queue if possible.** If the old PC still starts, connect it to the network and let it send
   its unsent scans. Check the unsent count reaches 0 on the Stations screen. Do **not** revoke it
   before that: a revoked station keeps its queue but cannot send it.
2. In the staff app: open the station and choose replace (`POST /api/v1/devices/{id}/replacement`).
   - The old station is revoked.
   - A new one is created at the same center, by default with the same name.
   - You get a one-time pairing code (30 minutes).
3. Enrol the new PC with that code ([enrolment](../station/enrolment.md)). It fetches its settings and
   the roster.
4. Scan the test card. Check that the station shows ready and that the Today screen sees it online.
5. **The old PC could not send its queue** (broken or stolen):
   - Find the gap: the time between the last scan received from the old station and the replacement.
   - Record the attendance for that time from the paper sheet or the teacher's knowledge, through paper
     back-entry or corrections.
   - The old station's IndexedDB cannot be moved to another PC.
6. **Lost or stolen PC:** revoke at once, without waiting for step 1, and follow the
   [lost or stolen station playbook](../ops/incident/README.md#playbook-lost-or-stolen-station).
7. Record the replacement in the maintenance log. When it is a drill (NFR-037, twice a year), use the
   drill record.
