# Incident response and security incidents

WP-H5: SEC-028, SEC-031, SEC-044, NFR-035; TC-SEC-019.

This is the operational form of DOC-054 (incident response and security playbook) and DOC-024 §17. Severity,
roles, notification duties and the communication templates are defined in DOC-054. This page links them to
the alerts, tools and commands in this repository. The legal notification duties (CERT, the Data Management
Authority, guardians) still need review by Bangladesh counsel. BKL decides those notices; Nimikh supplies the
facts.

## Severity and targets

| Priority | Definition                                                                 | First action                                                                                     |
| -------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| P1       | System-wide outage; data lost, corrupted or exposed; any security incident | Phone the BKL incident contact; the Nimikh incident lead takes command; updates every 30 minutes |
| P2       | One center cannot record, or one center's data is wrong                    | Support engineer engaged; the center uses the fallback ladder                                    |
| P3       | Degraded with a workaround                                                 | Ticket, same business day                                                                        |
| P4       | Question or enhancement                                                    | Normal queue                                                                                     |

A P2 with a shared cause at several centers becomes a P1.

| Target                                           | Value                                                     | Source                                                                          |
| ------------------------------------------------ | --------------------------------------------------------- | ------------------------------------------------------------------------------- |
| Restore one center's service after a P1          | 4 business hours or less (NFR-035, proposal awaiting BKL) | Measured in the incident record and in drills ([restore](../restore/README.md)) |
| Central RTO / RPO                                | 4 h / 15 min (NFR-034 / NFR-033, proposals, OQ-033)       | Achieved values in the drill records                                            |
| Notify BKL of a confirmed personal-data incident | Within 24 hours of confirmation (SEC-044)                 | Incident record, field "BKL notified at"                                        |
| Post-incident review                             | Within 10 working days                                    | Review record                                                                   |

## Detection: alerts that open an incident

| Alert (infra/monitoring/prometheus/rules)                                            | Severity               | Playbook                                                                         |
| ------------------------------------------------------------------------------------ | ---------------------- | -------------------------------------------------------------------------------- |
| BklFailedLoginBurst, BklAccountLockouts, BklPrivilegedRoleChanged                    | page / ticket / notify | [Account compromise or brute force](#playbook-account-compromise-or-brute-force) |
| BklBreakGlassUsed                                                                    | page                   | [Break-glass use](#playbook-break-glass-use)                                     |
| BklAuditChainMismatch, BklAuditChainAlertRecorded, BklAuditChainCheckStale           | page / ticket          | [Audit chain mismatch](#playbook-audit-chain-mismatch)                           |
| BklExportVolumeHigh, BklCredentialRevealsHigh                                        | ticket                 | [Data exposure](#playbook-data-exposure)                                         |
| BklStationPairingFailures, BklScanEventIdConflicts                                   | ticket                 | [Lost or stolen station](#playbook-lost-or-stolen-station)                       |
| BklApiDown, BklDatabaseDown, BklBackupFailed, BklBackupTooOld, BklRestoreCheckFailed | page                   | [runbooks](../runbooks/README.md) RB-05, RB-07, RB-09                            |
| BklSettingsChanged                                                                   | digest                 | [Security event review](#security-event-review)                                  |

How the security signals are produced:

- **Security event counts.** The ops exporter (`scripts/ops/ops-exporter.mts`, every minute) counts
  `audit_event` rows by action over 10-minute, 1-hour and 24-hour windows. The actions counted are:
  - `auth.sign_in_failed`, `auth.mfa_failed`, `auth.account_locked`
  - `break_glass.activated`
  - `user.role_granted`, `user.role_ended`
  - `export.*`, `credential.revealed`
  - `device.pairing_failed`, `scan.event_id_conflict`
  - `audit.chain_alert`, `settings.changed`, `period.unlocked`

  The API writes every one of these in the same transaction as the change. The labels carry action names
  only, never a login, address or student.

- **Audit chain, independent check.** `scripts/ops/verify-audit-chain.mts --metrics-file ...` runs daily at
  01:40 Asia/Dhaka (the audit-verifier service or `bkl-audit-verify.timer`). It uses the API's own
  verifier, outside the API process. It also compares every stored daily digest with the chain.
- **Audit chain, inside the API.** The API's own daily digest job writes `audit.chain_alert` when its check
  fails. That entry raises BklAuditChainAlertRecorded.

## Response steps (every incident)

1. **Detect and report.** Open an incident record: number, priority, start time, who detected it and how.
   The center lead reports within 1 hour of noticing.
2. **Triage.** Assign P1-P4 and decide whether personal data is involved. If it might be, treat it as P1
   until assessed.
3. **Contain** with the playbook below. Keep the centers recording: station queue, staff entry, then paper.
4. **Preserve evidence before recovery** ([Evidence](#evidence-preservation)).
5. **Investigate**: timeline, scope, records and centers affected, root cause.
6. **Recover** ([restore](../restore/README.md) only for corruption or loss).
7. **Notify** per DOC-054 §9:
   - BKL by phone for any P1
   - BKL in writing within 24 hours of confirming a personal-data incident (SEC-044)
   - BKL decides the CERT, Authority and guardian notices with counsel (OQ-049)
   - Use templates T1-T4 from DOC-054 §10. Bangla versions are pending the native reviewer (LOC-04).
8. **Review** within 10 working days with the [post-incident template](#post-incident-review-template).

## Evidence preservation

- Do not wipe or rebuild a machine before imaging it. Do not restore over the production database during an
  investigation: restore into a new database (`bkl-backup-restore.sh --target-db bkl_investigation_<n>`)
  or a separate cluster on an isolated network.
- Record the audit chain state first:
  `node scripts/ops/verify-audit-chain.mts --database-url <read-only url> --json > chain-<incident>.json`.
  Keep the output and the newest exported audit digest together.
- Export the relevant logs with their correlation ids: `docker compose logs --since <start> api > ...`.
  Logs carry no personal data by design. Check before sharing anyway.
- Keep a custody note: who collected what, when, from where, and where it is stored (encrypted, for example
  `age -r <recipient>`).

## Playbook: account compromise or brute force

DOC-054 PB-01. Alerts: BklFailedLoginBurst, BklAccountLockouts, BklPrivilegedRoleChanged.

1. In the audit log (staff UI, or `GET /api/v1/audit-log`), filter actions
   `auth.sign_in_failed` and `auth.account_locked` for the window. Find the targeted accounts and the
   source addresses (`ip_or_device`).
2. Brute force against many accounts: rate limits and lockout are already active. Block the source
   addresses at the edge (Caddy or provider firewall). Confirm that the lockouts are legitimate with the
   account holders before unlocking.
3. Suspected takeover of one account:
   - disable the account the same day; sessions end within 1 minute
   - reset the password and MFA
   - review every action of that user in the audit log since the first suspicious sign-in
4. Unexpected role change: confirm it against an approved request. If there was none, revert the change,
   treat it as a takeover of the granting account, and review that account's actions.
5. Re-enable accounts only after an identity check. Void false corrections with a reason.

## Playbook: break-glass use

SEC-044 review. Alert: BklBreakGlassUsed (page).

1. Within the hour, confirm with the person who activated it that the use was authorised. Record the reason
   in the incident record. The audit entry `break_glass.activated` names the actor and the reason.
2. While it is active, watch every action of that actor in the audit log.
3. Confirm that it was revoked or expired (`break_glass.revoked`).
4. Same day: list every action taken under break-glass and have a second person review them. Unauthorised
   use is a P1 security incident: follow the [account compromise](#playbook-account-compromise-or-brute-force)
   steps.

## Playbook: audit chain mismatch

NFR-035, RISK-015. Alerts: BklAuditChainMismatch, BklAuditChainAlertRecorded, BklAuditChainCheckStale.

1. Treat it as a P1 security incident until explained. **Do not** restore, re-run migrations or "repair"
   rows.
2. Record the evidence: the verifier output (`broken_at_seq`, `problem`, digest failures) and the
   `audit_chain_head` row.
3. Compare the chain with the last off-system digest. Rows before the last good digest are proven; the
   break position tells you where to look.
4. Check database access: `pg_stat_activity` history in the logs, provider console logins, recent
   migrations, and any session that used `session_replication_role` (the restore drill shows that a direct
   UPDATE with triggers disabled is detected).
5. Restore the latest backup into an isolated database and run the verifier there. If the backup verifies
   and production does not, the difference is the tampered range. Rotate the database, application and
   console credentials before reconnecting anything (DOC-054 PB-05).
6. BklAuditChainCheckStale only: the verifier did not run. Start it by hand
   (`systemctl start bkl-audit-verify` or restart the audit-verifier container) and fix the schedule.

## Playbook: data exposure

DOC-054 PB-03, PB-13. Alerts: BklExportVolumeHigh, BklCredentialRevealsHigh.

1. In the export log (`export.created`, `export.downloaded` in the audit log), find who exported what, when,
   with which filters and how many rows.
2. If the export was not justified, suspend the user's export permission. Through BKL, ask the recipient to
   delete the file.
3. Card code reveals: confirm that they relate to card printing or replacement. Unexplained reveals:
   replace the affected cards (old codes are revoked, FR credential replacement).
4. Decide whether this is a personal-data incident. If it is, notify BKL in writing within 24 hours of
   confirmation (SEC-044).

## Playbook: lost or stolen station

DOC-054 PB-02, PB-09. Alerts: BklStationPairingFailures, BklScanEventIdConflicts.

1. Revoke the station's device credential (staff UI, Stations). Its token stops working at once.
2. Change the passwords of staff who signed in on that PC.
3. Event-id conflicts mean that the same event id arrived with different content. Review them in the sync
   log. If they come from a revoked or unknown device, block its source address.
4. Enrol a replacement ([RB-13](../runbooks/README.md#rb-13-station-replacement)). Scans that were never
   sent are reconciled from paper.

## Security event review

Daily digest items (BklSettingsChanged, role changes) and the weekly report of corrections attempted
without permission are reviewed by a named reviewer, who is not the person who made the change. Record the
review (date, reviewer, findings) in the security review log.

## Tabletop exercise (TC-SEC-019)

Before launch and then yearly, run one scenario from DOC-054 §8 with BKL, the Nimikh incident lead and a
center lead. Suggested first scenarios:

1. leaked export
2. stolen center PC
3. audit chain mismatch found by the nightly check
4. ransomware on the central host (restore from the isolated copy)

Record each exercise:

| Date | Scenario | Participants | Detection worked? | Time to contain | Gaps found | Actions and owners |
| ---- | -------- | ------------ | ----------------- | --------------- | ---------- | ------------------ |
|      |          |              |                   |                 |            |                    |

TC-SEC-019 passes when the exercise ran end to end and the record exists. Each gap must have an owner and
a due date.

## Post-incident review template

| Field                       | Content                                                                               |
| --------------------------- | ------------------------------------------------------------------------------------- |
| Incident                    | Number, priority, start, detection, containment and end times                         |
| Impact                      | Centers, records and number of children affected (no names); data exposed or lost     |
| Timeline                    | What happened, minute by minute                                                       |
| Root cause                  | Technical and process causes; blameless                                               |
| What helped / what hindered | Detection, tools, runbooks, communication                                             |
| Actions                     | Each with an owner and due date; linked to DOC-047 defects or DOC-031 change requests |
| Notices sent                | To whom, when, by whom                                                                |
| Measures                    | Time to detect, report, contain and recover; RTO met?                                 |

The monthly incident summary goes into the [monthly service report](../service-report/README.md).

## Contacts

DOC-054 §11. BKL and Nimikh fill in the contact table before the pilot (OQ-049). It is not kept in the
repository: it holds personal phone numbers. Store it in the operations vault next to the secrets register.
