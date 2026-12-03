# Maintenance windows and routine maintenance

OPS-005, OPS-015, OPS-019; DOC-024 §16; DOC-022 §14.

## Windows (OPS-005)

- All planned work happens **outside center hours, with 48 hours' notice** to BKL and the centers. This
  covers releases, migrations, host reboots, database maintenance, secret rotations that sign users out,
  and station updates.
- Until BKL confirms the center hours and the acceptable windows (OQ-017, OQ-054), use these provisional
  values:
  - center hours 08:00-21:00 Asia/Dhaka, every day
  - default maintenance window 21:30-23:30 Asia/Dhaka on weekdays
  - station self-update window 21:30-07:30 Asia/Dhaka (`infra/release/station-versions.json`)
  - backup jobs 02:30-05:00 Asia/Dhaka (`infra/backup/systemd/*.timer`)
- The same hours appear in four places. Change them together when BKL answers:
  - `bkl:operating_hours` (Prometheus)
  - `time_intervals` (Alertmanager)
  - the manifest update windows
  - `BKL_SYNTHETIC_HOURS`
- Emergency changes (P1 fixes, critical patches) may happen inside center hours with BKL's agreement.
  Stations keep scanning offline during a short API restart.

Notice template (English; the Bangla text is pending the native reviewer, LOC-04): "Planned maintenance on
[date] from [time] to [time] (outside center hours). The attendance system may be unavailable for up to
[N] minutes. Stations keep scans and send them afterwards. No action is needed at the center."

## Routine maintenance

| Task                                       | Frequency                       | Owner                              | Tooling / record                                                            |
| ------------------------------------------ | ------------------------------- | ---------------------------------- | --------------------------------------------------------------------------- |
| Backup heartbeat and checksum              | every run                       | automated                          | backup metrics, BklBackup* alerts                                           |
| Automated restore check (RB-A)             | weekly                          | automated, reviewed by an engineer | `bkl-backup-verify.timer`, `verify-results.jsonl`                           |
| Monthly restore test                       | monthly                         | named engineer                     | `scripts/ops/restore-drill.sh`, record in `docs/ops/restore/drill-records/` |
| PITR drill (RB-B)                          | quarterly, result to BKL        | two named roles                    | `scripts/ops/pitr-drill.sh` or a real-backup RB-B                           |
| Isolated copy check (RB-F)                 | quarterly                       | Nimikh                             | [restore](../restore/README.md#rb-f-isolated-copy-check-quarterly)          |
| Full DR drill (RB-C)                       | yearly                          | two named roles, BKL observer      | blocked until the hosting decision (OQ-031)                                 |
| Audit chain verification                   | daily                           | automated                          | `verify-audit-chain.mts`, BklAuditChain* alerts                             |
| Alert review                               | monthly                         | Nimikh                             | alerts that fired, which led to action, threshold changes (RISK-038)        |
| Browser compatibility check                | monthly                         | Nimikh                             | supported matrix (DOC-024 §4)                                               |
| Dependency and image patching              | weekly PRs, monthly rebuild     | Nimikh                             | [patching](../security/README.md)                                           |
| Access review (named accounts, roles, 2FA) | quarterly                       | BKL with Nimikh                    | remove leavers; record in the access log                                    |
| Firewall rule review                       | quarterly                       | Nimikh                             | record                                                                      |
| Secret rotation                            | yearly and when a holder leaves | holders                            | secrets register                                                            |
| Monthly service report                     | monthly                         | Nimikh                             | [service report](../service-report/README.md)                               |
| Scanner window and cables; UPS test        | monthly / quarterly             | center                             | DOC-024 §16                                                                 |

Every task has at least two people who can do it (OPS-019). The runbooks and scripts in this repository are
written so that a second engineer can follow them without the first.
