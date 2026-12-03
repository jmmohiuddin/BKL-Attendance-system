# Post-deploy smoke checklist

WP-G8. Run after **every** deployment to staging and production, before the release is announced
(NFR-087, OPS-007; DOC-036 sections "Smoke" and "Sanity"). Release procedure step 4 in
`docs/ops/release/README.md` points here. Record the result in the release record (field "Smoke
result") and attach the automated output.

- **Who**: the release engineer; the Center Lead of the pilot center for the station rows in
  production.
- **Time**: about 15 minutes; production rows only touch the synthetic test center and the
  reserved test card / test codes. Never scan a real child's code for a smoke test.
- **Stop rule**: any failed row in SMK-01..SMK-04 stops the release - roll back
  (`docs/ops/release/README.md`, rollback). Other failures are raised as incidents
  (`docs/ops/incident/README.md`) with the row ID.

## 1. Automated part

| Where                           | Command                                                                                                                            | Covers                                                                                                       |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Production and staging (always) | `node scripts/ops/synthetic-check.mts --base-url <url> --device-id <id> --device-token-file <f> --test-card-file <f> --force-scan` | SMK-01 (health, ready, version), SMK-04 (synthetic test-card scan, no attendance), SMK-12 (certificate days) |
| CI and release candidate        | `npx playwright test -c e2e/journeys/playwright.config.ts smoke`                                                                   | SMK-01, SMK-02, SMK-03, SMK-04, SMK-08, SMK-09 on a fresh stack                                              |
| CI and release candidate        | `npx playwright test -c e2e/journeys/playwright.config.ts` (all journeys)                                                          | SMK-05..SMK-07, SMK-10 behaviour (station-day, correction specs)                                             |

The journey suite runs on its own scratch database and its own API and web processes (see
`docs/qa/e2e-report.md`); it is not pointed at staging or production. On those environments the
rows below are done by hand with the test accounts and test station.

## 2. Smoke rows (DOC-036 SMK-01..SMK-12)

Production runs **SMK-01..SMK-04, SMK-08 (test code only), SMK-09, SMK-11 and SMK-12**. Staging runs
all rows.

| ID     | Check                | Steps                                                                                                                          | Expected                                                                                                                                                                       | Env       | Automated by                                                                | Result |
| ------ | -------------------- | ------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------- | --------------------------------------------------------------------------- | ------ |
| SMK-01 | Service up           | `GET /health`, `GET /ready`, `GET /api/v1/ops/version`; open `/staff/sign-in`                                                  | `{"status":"ok"}`; ready with `schema_version`; version is the release version and the same schema; sign-in page loads                                                         | prod, stg | `smoke.spec.ts` SMK-01 (version = `apps/api/package.json`); synthetic-check | [ ]    |
| SMK-02 | Sign-in per role     | Sign in with the Center Lead and HQ Administrator test accounts                                                                | Each lands on its home screen (Lead: **Today**); the 6-digit code step is asked for both                                                                                       | prod, stg | `smoke.spec.ts` SMK-02                                                      | [ ]    |
| SMK-03 | Station connects     | Open the test station; **Stations** list in the staff app                                                                      | "Last seen" within 60 s; app version is the channel version (not "Update needed")                                                                                              | prod, stg | `smoke.spec.ts` SMK-03                                                      | [ ]    |
| SMK-04 | Test card            | Scan the center's test card at the test station                                                                                | Station shows the test result; **Stations** shows "Test card scanned" with the time; no raw attendance scan from the station; audit `station.self_test`                        | prod, stg | `smoke.spec.ts` SMK-04; synthetic-check                                     | [ ]    |
| SMK-05 | Arrival              | Scan a TEST-QR code of a synthetic student                                                                                     | Arrival screen; one open visit; **Today** updates within 5 s                                                                                                                   | stg only  | `station-day.spec.ts` TC-E2E-001                                            | [ ]    |
| SMK-06 | Departure            | Scan the same code after the arrival guard                                                                                     | Departure screen; visit closed; duration shown on the staff screen only                                                                                                        | stg only  | `station-day.spec.ts` TC-E2E-001                                            | [ ]    |
| SMK-07 | Duplicate absorbed   | Scan the same code twice within 2 s                                                                                            | One event; the "already done" screen at most once                                                                                                                              | stg only  | `station-day.spec.ts` TC-E2E-001                                            | [ ]    |
| SMK-08 | Unknown code         | Scan an unknown test code (`TEST-QR-SMOKE-...`)                                                                                | "Please ask your teacher"; no attendance; listed under unknown codes                                                                                                           | prod, stg | `smoke.spec.ts` SMK-08                                                      | [ ]    |
| SMK-09 | Live freshness       | Watch the **Today** header; then cut the staff browser off the network (DevTools, Network, "Offline") for 30 s, then reconnect | "Live"; then "Delayed" (after 10 s) or worse; "Live" again after reconnecting. Blocking only `*/stream` keeps "Live", because the 5 s polling fallback still confirms the data | prod, stg | `smoke.spec.ts` SMK-09                                                      | [ ]    |
| SMK-10 | Correction and audit | Add a missing check-out with a reason                                                                                          | Correction recorded; original visible in the history; audit row present                                                                                                        | stg only  | `correction.spec.ts` TC-E2E-005                                             | [ ]    |
| SMK-11 | Backups              | Grafana / Prometheus: `bkl_backup_last_success_timestamp_seconds`, WAL archive age                                             | Last backup within schedule (dump under 26 h); WAL archive lag under 5 min                                                                                                     | prod, stg | alert rules (`infra/monitoring`)                                            | [ ]    |
| SMK-12 | Certificates and DNS | synthetic-check certificate line, or the blackbox exporter                                                                     | More than 14 days left; the public name resolves to the new deployment                                                                                                         | prod, stg | synthetic-check                                                             | [ ]    |

## 3. Additional post-deploy checks for this system

| ID     | Check                   | Steps                                                                         | Expected                                                                                                   | Result |
| ------ | ----------------------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- | ------ |
| SMK-X1 | Migrations applied once | Compare `schema_version` in `/ready` with the release notes                   | Matches; no migration error in the API log                                                                 | [ ]    |
| SMK-X2 | Station version gate    | `node scripts/ops/station-manifest.mts supported --version <station version>` | The deployed station build is between `min_supported` and the channel version (NFR-094)                    | [ ]    |
| SMK-X3 | Center isolation        | Sign in as a Center Lead; open a student link of another center               | "Student not found" (the API answers 404, never another center's data; SEC-006)                            | [ ]    |
| SMK-X4 | Language                | Switch the staff app to English and back to বাংলা                             | Both languages load; the choice is kept after reload (FR-106)                                              | [ ]    |
| SMK-X5 | Logs masked             | Look at the API log lines for the smoke scans                                 | Codes and tokens are masked (only the last characters shown); no passwords or secrets in the log (SEC-030) | [ ]    |

SMK-X3 and SMK-X4 are covered in CI by `center-isolation.spec.ts` and `language.spec.ts`.

## 4. Sanity after a hotfix (DOC-036 SAN-01..SAN-05)

| ID     | Check                 | Steps                                                       | Expected                |
| ------ | --------------------- | ----------------------------------------------------------- | ----------------------- |
| SAN-01 | Fixed defect          | Re-run the defect's reproduction steps                      | Defect no longer occurs |
| SAN-02 | Fix test              | Run the regression test added with the fix                  | Passes                  |
| SAN-03 | Core rules            | Run BVT-02 (`pnpm -r test`)                                 | All pass                |
| SAN-04 | Neighbouring function | Run the journeys for the changed area (table in e2e-report) | All pass                |
| SAN-05 | Smoke                 | SMK-01..SMK-04 above                                        | All pass                |

## 5. Record

| Release | Environment | Date and time | Done by | SMK-01..04 | Other failed rows | Automated output attached | Decision (go / roll back) |
| ------- | ----------- | ------------- | ------- | ---------- | ----------------- | ------------------------- | ------------------------- |
|         |             |               |         |            |                   |                           |                           |
