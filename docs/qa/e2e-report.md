# End-to-end journey report

WP-G2 (end-to-end journeys) and the automated part of WP-G8 (smoke and supported-configuration
matrix). Test cases: DOC-021 TC-E2E-001..010 plus the supporting cases named per test below.
Suite: `e2e/journeys/`. Related documents: `docs/qa/smoke-checklist.md`,
`docs/qa/supported-configurations.md`.

## 1. Setup

| Item      | Value                                                                                                                                                                                                                         |
| --------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Command   | `npx playwright test -c e2e/journeys/playwright.config.ts` (2 workers; `JRN_WORKERS=1` for one)                                                                                                                               |
| API       | the real API process `apps/api/src/server.ts` on `127.0.0.1:3330`, started by `e2e/journeys/support/start-stack.ts`, `NODE_ENV=test`, `JOBS_ENABLED=false`                                                                    |
| Database  | PostgreSQL 16, scratch database `bkl_jrn_e2e_scratch` (dropped, re-created and migrated on every run; the name must contain "scratch")                                                                                        |
| Data      | `tools/testdata` scenario D-1 (2 centers, one account per role per center, one station per center), 40 synthetic students per center, tag `JRN`; per-run secrets in `e2e/test-results/journeys/run/` (git-ignored, mode 0600) |
| Web       | Vite dev server of `apps/web` on `localhost:5330` (`e2e/journeys/support/vite.journeys.config.ts` re-points the `/api` proxy at the journey API)                                                                              |
| Browser   | Playwright 1.63, Chromium 158.0.8127.36 headless; staff viewport 1366x768, locale en-GB, time zone Asia/Dhaka; kiosk contexts 1280x800                                                                                        |
| Selectors | roles, labels and visible text from the string catalogue (`en` / `bn` from `packages/contracts/src/i18n`); `main[data-screen]` on the station child screens (already in the product). No `data-testid` was added              |
| Isolation | each journey uses its own slice of children (`CODE_SLICES` in `support/fixtures.ts`), its own station (unique label), and a cross-worker claim on each TOTP step so two workers never reuse a 6-digit code                    |

## 2. Results

Final run: 3 December 2026, 18:42 UTC (00:42 Dhaka), 2 workers, fresh stack. **17 of 17 passed, 0 flaky, 0 skipped, 7.2 min.**

| Spec / test                                                                     | DOC-021 / supporting cases                                                                 | What the journey does                                                                                                                                                                                                                                                                               | Result |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `station-day.spec.ts` station enrolment, arrival, repeat, departure, Today live | TC-E2E-001, TC-ARR-001/002, TC-DEP-001, TC-DUP-001; FR-001, FR-018, FR-020, FR-036, FR-037 | Center Lead adds a station in **Stations**, reads the pairing code; kiosk enrols with code + PIN; arrival (S3) appears on **Today** live; repeat within the guard is ignored (S5); after the guard, departure (S4) leaves **Today**; repeat ignored; server has one closed visit and four raw scans | Pass   |
| `station-day.spec.ts` rush hour                                                 | TC-E2E-002; NFR-074, BIZ-004                                                               | 15 children scan in a burst at one station; each gets its confirmation; all 15 on **Today** and as open visits                                                                                                                                                                                      | Pass   |
| `station-unknown.spec.ts`                                                       | TC-E2E-003, TC-UNK-001/003/004, TC-SEC-004; FR-014..016                                    | Unknown, revoked and inactive codes each show "Please ask your teacher" (S6); repeated failures hold the screen (S10) and it recovers; a known child still arrives; scans logged with outcome and masked value; no attendance; **Close the day** lists today's unknown codes masked                 | Pass   |
| `close-day.spec.ts`                                                             | TC-E2E-004, TC-STF-005; FR-054..056, BIZ-005                                               | Yesterday's visit left open (late sync of an offline scan); Center Lead resolves it as departure unknown (reason "missed scan"); today: one check-out added, one departure unknown, the rest left for review until "Everyone is checked out."; API states confirmed                                 | Pass   |
| `correction.spec.ts`                                                            | TC-E2E-005, TC-COR-001, TC-COR-009, TC-STF-004; FR-048, FR-050, FR-052, BIZ-006            | Center Lead adds a check-out and undoes it from the toast ("Change undone"); Center Staff proposes a time change ("Sent for approval"); Center Lead approves it in **Approvals**; the visit shows the new time; correction record approved                                                          | Pass   |
| `station-offline.spec.ts`                                                       | TC-E2E-007, TC-E2E-006, TC-OFF-001; FR-008, FR-096, FR-097, FR-099, BIZ-008                | Kiosk network off; 5 keyboard-wedge scans each confirmed with "Saved on station"; nothing on **Today**; kiosk reloads while the API is still blocked (queue kept in IndexedDB); network back: queue syncs once, the 5 children appear on **Today**, API rows are `offline=true` arrivals            | Pass   |
| `reports.spec.ts`                                                               | TC-E2E-008, TC-RPT-001/003/004; FR-084, FR-088, FR-089, BIZ-009                            | Daily register shows a 30-minute visit; export as CSV: file name `{center}_daily-register_{date}[_provisional].csv`, UTF-8 BOM; monthly summary export; "Files you exported" log                                                                                                                    | Pass   |
| `student-onboarding.spec.ts` new student                                        | TC-E2E-009, TC-STU-001, TC-CRD-001; FR-057, FR-064                                         | Center Lead adds a student, links a new code (shown masked), the first scan is an arrival                                                                                                                                                                                                           | Pass   |
| `student-onboarding.spec.ts` import dry run                                     | TC-IMP-001; FR-092, FR-093                                                                 | HQ uploads a CSV with one bad row: row report "Date is in the future"; only the valid row is offered; nothing is created by the dry run                                                                                                                                                             | Pass   |
| `staff-turnover.spec.ts`                                                        | TC-E2E-010, TC-SEC-007; FR-075, SEC-013, BIZ-010                                           | HQ adds the replacement in **Accounts**; HQ deactivates the leaver with a reason; the leaver's open session ends within 60 s (401) and sign-in is refused; the replacement completes first sign-in and reads the center                                                                             | Pass   |
| `center-isolation.spec.ts`                                                      | TC-SEC-002, TC-STF-008, TC-UNK-005; SEC-006, NFR-049, FR-017, FR-070                       | A center A child's code at a center B station: "other center", no attendance at B; Center Lead of B gets 404 on 7 center-A reads and on a correction; only B listed; UI shows "Student not found" / "The visit could not be loaded."                                                                | Pass   |
| `language.spec.ts`                                                              | TC-LOC-001; FR-106                                                                         | Center Staff signs in in Bangla (default), switches to English, signs out; a fresh browser signs in in English; switches to বাংলা; kept after reload                                                                                                                                                | Pass   |
| `smoke.spec.ts` SMK-01                                                          | DOC-036 SMK-01; OPS-007                                                                    | `/health`, `/ready`, `/api/v1/ops/version` (version and schema match), sign-in page                                                                                                                                                                                                                 | Pass   |
| `smoke.spec.ts` SMK-02                                                          | SMK-02; TC-STF-007                                                                         | Center Lead and HQ Administrator sign in with the 6-digit code step and land on their home screens                                                                                                                                                                                                  | Pass   |
| `smoke.spec.ts` SMK-03/04/08/09                                                 | SMK-03, SMK-04, SMK-08, SMK-09; FR-079, FR-010, FR-081, TC-STF-002                         | Station heartbeat and app version within 60 s; test card verified on **Stations**, no attendance; unknown code refused; **Today** Live, turns Delayed or worse when the staff browser is offline, Live again after reconnecting                                                                     | Pass   |
| `configurations.spec.ts` staff sizes                                            | TC-NFR-036, TC-NFR-034; NFR-087, NFR-079                                                   | **Today**, **Students**, **History**, **Reports** at 1366x768, 1920x1080, 1280x800, 800x1280, 390x844: heading visible, no sideways scroll, a navigation landmark visible                                                                                                                           | Pass   |
| `configurations.spec.ts` station sizes                                          | TC-NFR-036; HW-006                                                                         | Station Ready screen at 1024x768, 1280x800, 1920x1080: in view, no scroll in either direction                                                                                                                                                                                                       | Pass   |

### Run history (development)

| Run (UTC)    | Result                                                     | Notes                                                                                                                                                                                                                                                                                                                                          |
| ------------ | ---------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 17:23        | 12/12 passed (journeys only)                               | before the smoke and configuration specs existed                                                                                                                                                                                                                                                                                               |
| 17:38        | 15 passed, 2 failed                                        | (a) offline journey: a wedge scan typed while the previous confirmation was still closing was not taken - harness fixed (`stationReady` now waits for the S1 screen itself). (b) phone 390x844 **Today** measured 4 px sideways scroll during loading - check now waits up to 5 s for the settled layout and names the elements that stick out |
| 17:46, 17:48 | API process stopped mid-run (all later tests ECONNREFUSED) | not reproducible alone; the start script now logs how the API process exits. Coincided with other agents' runs and edits in the same tree. Next run had no such stop                                                                                                                                                                           |
| 17:57        | 14 passed, 2 failed                                        | cross-journey data clash: the seeded revoked code belongs to a child that another journey used. Fixed: owners of revoked codes are excluded from every journey's children (`reserved-students.json`)                                                                                                                                           |
| 18:01        | 13 passed, 1 failed, 3 skipped                             | skips: Dhaka time was 00:00-00:40, the guard in close-day / correction / reports skips when a visit 40 minutes back would fall on the previous day. Failure: the offline queue sent a scan between "network on" and the API block - order fixed                                                                                                |
| 18:42        | 17/17 passed                                               | final run                                                                                                                                                                                                                                                                                                                                      |

## 3. Product findings

### D-1 Correction panel says "Send for approval" for a change that is applied at once (Center Staff)

- **Severity**: medium (misleading; the record is still correct and audited).
- **Where**: `apps/web/src/staff/features/corrections/CorrectionPanel.tsx` (`proposeOnly = !hasPermission('corrections.create')`) vs
  `packages/domain/src/corrections.ts` (`correctionAuthority`, `STAFF_DIRECT_TYPES`).
- **Steps**: sign in as Center Staff; **History**; open a visit of today that has no check-out;
  **Add check-out**; enter a time and a reason; the button reads **Send for approval**; press it.
- **Expected** (one or the other, BKL to decide): the button says **Save** because Center Staff may add
  a missing check-out of today directly (BR rule implemented in the domain), or the change waits for
  approval as the button says.
- **Actual**: the server applies the change immediately (status Applied, visit closed); nothing appears
  under **Approvals**. The panel's wording follows the permission `corrections.create`, the server
  follows the direct-correction rule for today's add arrival / add departure / convert repeat.
- **Test**: `correction.spec.ts` uses "Change a time" (`replace_time`) for the approval path, where both
  sides agree. The add-check-out path is driven as Center Lead.

### Observations (not defects)

- **Today "Station storage at risk"**: shown for the journey stations because the test browser does
  not grant persistent storage. Expected (NFR-091) - the bench run must confirm "granted" on Windows
  Chrome/Edge.
- **Center Staff first sign-in**: no MFA enrolment is asked (MFA is required for Center Lead and HQ,
  SEC-014); a password change is asked (`must_change_password`). Recorded as an annotation by
  `staff-turnover.spec.ts`.
- **SMK-09 wording**: blocking only the live stream keeps **Today** "Live", because the 5-second polling
  fallback keeps confirming the data (`apps/web/src/shared/api/live.ts`). This is correct behaviour;
  the smoke checklist now cuts the whole network of the staff browser instead.
- **Staff page offline on the dev server**: when the staff browser is cut off (SMK-09) the dev server
  cannot deliver a lazily loaded screen module and the screen shows its error boundary ("Screen render
  failed" in the console) until the network is back; the header status still works. The production
  build caches its chunks through the service worker, so this is a dev-server effect; check it on the
  bench with the production build.
- **Transient 500 "Response doesn't match the schema"** was seen once during development while another
  agent was editing `packages/contracts` (station `assisted` field); it went away after the API
  restarted with consistent files. Not reproduced since.

## 4. Not covered here, or covered differently

| Case / area                                    | How it is handled                                                                                                                                                                                                      |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Production build and service worker            | The journeys use the Vite dev server; the production build, the service worker and the edge proxy are covered by `e2e/resilience` (WP-G4) and by the bench. The offline restart is a page reload with the dev server   |
| Nightly day close (job)                        | `JOBS_ENABLED=false`; an unresolved visit from yesterday is produced by a late-synced offline scan (back-dated, `offline=true`). The job itself is tested by the API job tests                                         |
| Guards                                         | `station-day.spec.ts` sets the center's `arrival_guard_s` / `departure_guard_s` to 30 s (the allowed minimum) through the settings API, with a reason, and waits the real guard (31 s); production defaults are longer |
| Real scanners, Windows kiosk, Edge, Web Serial | Hardware bench only: `docs/qa/supported-configurations.md` sections 2 and 4                                                                                                                                            |
| Close the day "unknown codes": link to student | Listed and masked here; linking an unknown code to a student is covered by the API tests                                                                                                                               |
| Paper fallback entry, monthly report sign-off  | UAT scripts (`docs/qa/uat/`)                                                                                                                                                                                           |

## 5. Running and extending

- Run everything: `npx playwright test -c e2e/journeys/playwright.config.ts`; one spec:
  `... station-day`. Reuse a running stack: `JRN_REUSE=1` (then both servers must already be up).
- Environment: `JRN_DATABASE_URL` (default `postgres://postgres@localhost:5432/bkl_jrn_e2e_scratch`),
  `JRN_API_PORT` (3330), `JRN_WEB_PORT` (5330), `JRN_WORKERS` (max 2), `JRN_API_LOG_LEVEL` (error).
  Secrets are random per run unless `JRN_SESSION_SECRET`, `JRN_CREDENTIAL_PEPPER`,
  `JRN_DATA_ENCRYPTION_KEY` are set.
- A new journey takes a new, unused slice in `CODE_SLICES` and a unique station label; never reuse
  another journey's children.
- Results: `e2e/test-results/journeys/results.json`; traces and screenshots on failure under
  `e2e/test-results/journeys/artifacts/`.
- Journeys that put a visit 40 minutes back skip themselves between 00:00 and 00:40 Dhaka time.
