# Supported-configuration matrix

WP-G8. Requirements: NFR-087 (release passes the supported-configuration matrix, TC-NFR-036),
NFR-079 (staff screen sizes, TC-NFR-034), NFR-089 (scanner compatibility), NFR-091 (unsupported
storage modes detected), NFR-092 / NFR-094 (station updates and version gate, TC-NFR-038 /
TC-NFR-040), HW-005 (station PC), HW-006 (station screen), HW-002 (scanner configuration).
Sources: DOC-035 (pairwise compatibility), DOC-036, DOC-048, `docs/station/pc-setup-and-kiosk.md`,
`docs/station/scanner-configuration.md`, `docs/ops/release/station-update-channel.md`.

> **Status: proposed - awaiting BKL approval.** NFR-087 says the matrix is final only **after the
> device survey (OQ-023)**. Until then the rows below are the configurations Nimikh supports and tests;
> centers whose survey finds something else are added as new rows (or flagged as unsupported) before
> go-live. Exact browser versions are not pinned: stations and staff run the **current stable**
> Chrome or Edge with automatic updates on (`pc-setup-and-kiosk.md` section 6). The matrix records the
> versions that were actually tested for each release.

## 1. How the matrix is used

1. Every release runs the **automated rows** (marked _auto_) in CI on the Playwright Chromium:
   `npx playwright test -c e2e/journeys/playwright.config.ts` (journeys, smoke and the
   configuration specs in `e2e/journeys/configurations.spec.ts`). The browser version is recorded in
   the run (annotation `browser`) and copied into the release record (section 5).
2. The **manual rows** (marked _bench_) run on the hardware bench (DOC-043) for every release that
   changes the station, the scanner capture, the service worker or storage - and at least once per
   quarter otherwise, because browsers update themselves.
3. A release passes NFR-087 only when **every row marked Supported** passes. A failing row either
   blocks the release or is moved to "Not supported" with BKL's written agreement.
4. Pairwise reduction (DOC-035): browser x OS x scanner mode x screen are not multiplied out. Each
   value is covered at least once with every value of each other dimension (section 4).

## 2. Station (kiosk) configurations

| ID     | Dimension        | Value                                                                       | Status                                         | How verified                                                                |
| ------ | ---------------- | --------------------------------------------------------------------------- | ---------------------------------------------- | --------------------------------------------------------------------------- |
| ST-OS1 | Operating system | Windows 11 (Home or Pro), dedicated non-admin station account               | Supported (reference)                          | _bench_ OPN-01..OPN-05, kiosk launch, restart recovery                      |
| ST-OS2 | Operating system | Windows 10 22H2 **with paid Extended Security Updates**                     | Supported, flagged on survey and commissioning | _bench_ same as ST-OS1                                                      |
| ST-OS3 | Operating system | Windows 10 without ESU, Windows 7/8                                         | **Not supported** (no security updates)        | survey rejects                                                              |
| ST-BR1 | Browser          | Google Chrome, current stable, auto-update on, persistent profile           | Supported (reference browser)                  | _auto_ journeys on Chromium; _bench_ on Windows Chrome                      |
| ST-BR2 | Browser          | Microsoft Edge, current stable, auto-update on, persistent profile          | Supported                                      | _bench_ only (Edge is not in CI)                                            |
| ST-BR3 | Browser          | Firefox, Safari, any private/InPrivate window, "clear data on exit" profile | **Not supported** (NFR-091: warned at start)   | _auto_ storage warning; _bench_ private-window check (TC-RES-012)           |
| ST-LM1 | Launch mode      | Windows Assigned Access + Edge full-screen kiosk                            | Supported (preferred lock-down)                | _bench_                                                                     |
| ST-LM2 | Launch mode      | Startup-folder shortcut, Chrome `--kiosk` or Edge `--kiosk`                 | Supported (browser does not restart by itself) | _bench_                                                                     |
| ST-LM3 | Launch mode      | Installed PWA ("Install app") in Chrome/Edge                                | Supported (helps persistent storage)           | _bench_                                                                     |
| ST-SC1 | Screen           | 1024x768 (minimum, HW-006)                                                  | Supported                                      | _auto_ `configurations.spec.ts` (Ready fits, no scroll)                     |
| ST-SC2 | Screen           | 1280x800, 1366x768, 1920x1080                                               | Supported                                      | _auto_ 1280x800 and 1920x1080; _bench_ 1366x768                             |
| ST-SC3 | Screen           | Below 1024x768, portrait monitors                                           | **Not supported**                              | -                                                                           |
| ST-SN1 | Scanner mode     | USB keyboard-wedge (HID), Enter suffix (HW-002)                             | Supported (default)                            | _auto_ keyboard emulation in journeys; _bench_ >= 2 real models             |
| ST-SN2 | Scanner mode     | Virtual COM / Web Serial (Chrome or Edge only)                              | Supported where configured                     | _bench_ only (needs a real serial device)                                   |
| ST-SN3 | Scanner mode     | Bluetooth / batch-mode / scanners without Enter suffix                      | **Not supported**                              | -                                                                           |
| ST-KB1 | Keyboard layout  | English (US) input language active on the station account                   | Supported                                      | _bench_ TC-HW-009 (Caps Lock / Num Lock / layout)                           |
| ST-KB2 | Keyboard layout  | Bangla input method active while scanning                                   | **Not supported** (wedge input is mistyped)    | `pc-setup-and-kiosk.md` section 4                                           |
| ST-NW1 | Network          | Wired or Wi-Fi with internet; offline periods of any length                 | Supported (queue, FR-096..FR-099)              | _auto_ `station-offline.spec.ts`; e2e/resilience                            |
| ST-ST1 | Storage          | Persistent storage granted, >= 10% disk free                                | Supported                                      | _bench_ staff panel "Permanent storage: granted"                            |
| ST-ST2 | Storage          | Persistent storage refused                                                  | Works, shown as a warning (NFR-091)            | seen in the journeys (CI Chromium does not grant it); not asserted; _bench_ |

## 3. Staff app configurations

| ID     | Dimension        | Value                                                    | Status                                    | How verified                                                 |
| ------ | ---------------- | -------------------------------------------------------- | ----------------------------------------- | ------------------------------------------------------------ |
| SF-BR1 | Browser          | Chrome current stable (Windows, Android)                 | Supported (reference)                     | _auto_ all journeys                                          |
| SF-BR2 | Browser          | Edge current stable (Windows)                            | Supported                                 | _bench_ / manual release check                               |
| SF-BR3 | Browser          | Safari on iPhone/iPad (current iOS), Firefox current     | Best effort, not part of the release gate | manual spot check; OQ-023 decides whether it is required     |
| SF-SC1 | Screen           | 1366x768 laptop (NFR-079 target)                         | Supported                                 | _auto_ `configurations.spec.ts`                              |
| SF-SC2 | Screen           | 1920x1080 desktop                                        | Supported                                 | _auto_                                                       |
| SF-SC3 | Screen           | 10-inch tablet, landscape 1280x800 and portrait 800x1280 | Supported (NFR-079 target)                | _auto_                                                       |
| SF-SC4 | Screen           | Phone 390x844 (bottom navigation, DOC-010 §17)           | Supported for Today / Students / Reports  | _auto_; **open defect D-2** (Today can scroll 4 px sideways) |
| SF-LN1 | Language         | Bangla (default) and English, remembered per user        | Supported                                 | _auto_ `language.spec.ts`                                    |
| SF-ZM1 | Zoom / text size | Browser zoom 200% at 1366x768 (WCAG 1.4.4 / 1.4.10)      | Supported                                 | e2e/a11y suite (WP-A1) - not in this suite                   |
| SF-AT1 | Assistive tech   | NVDA + Chrome or Edge on Windows                         | Supported                                 | manual audit (docs/qa/accessibility-report.md)               |
| SF-NW1 | Network          | Online; short drops show "Delayed" / "Stale" / "Offline" | Supported (TC-STF-002)                    | _auto_ `smoke.spec.ts` SMK-09                                |

## 4. Pairwise set for the station bench (DOC-035)

Each line is one bench session. Dimensions: OS (2 values) x browser (2) x launch mode (3) x
scanner mode (2) x screen (3). Constraint: Windows Assigned Access kiosk runs **Edge only**
(ST-LM1), so Chrome is never paired with it. Launch mode x screen alone has 9 pairs, so 9 sessions
is the minimum; the 9 below cover **every allowed pair of values at least once** (checked by
enumerating all 51 allowed pairs).

| Bench run | OS             | Browser | Launch mode           | Scanner mode   | Screen    |
| --------- | -------------- | ------- | --------------------- | -------------- | --------- |
| P1        | Windows 11     | Edge    | Installed PWA         | Web Serial     | 1366x768  |
| P2        | Windows 10 ESU | Chrome  | Startup shortcut      | Keyboard wedge | 1920x1080 |
| P3        | Windows 10 ESU | Edge    | Assigned Access kiosk | Web Serial     | 1024x768  |
| P4        | Windows 11     | Chrome  | Installed PWA         | Keyboard wedge | 1024x768  |
| P5        | Windows 11     | Edge    | Assigned Access kiosk | Keyboard wedge | 1920x1080 |
| P6        | Windows 10 ESU | Chrome  | Startup shortcut      | Web Serial     | 1366x768  |
| P7        | Windows 11     | Edge    | Startup shortcut      | Web Serial     | 1024x768  |
| P8        | Windows 10 ESU | Chrome  | Installed PWA         | Web Serial     | 1920x1080 |
| P9        | Windows 10 ESU | Edge    | Assigned Access kiosk | Keyboard wedge | 1366x768  |

(An earlier 6-run set claimed full pair coverage but missed 9 pairs - for example Windows 10 with
the kiosk launch, startup shortcut with Web Serial, and every launch mode with one of the screens -
and paired Chrome with the Edge-only Assigned Access kiosk. Review finding R-6, 3 December 2026.)

Each bench run executes, at minimum: enrolment, test card (FR-081), arrival / repeat / departure,
unknown code, 5 offline scans + reconnect, browser restart with a queued scan, Windows restart with a
queued scan (OPN-01), and one station update in the update window (NFR-092, see section 6).
Real scanner models: at least two locally available models (NFR-089, TC-PERF-010) in keyboard-wedge
mode, using the setup sheet in `docs/station/scanner-configuration.md`.

## 5. Tested versions per release (fill in at each release)

| Release | Date | CI Chromium | Windows Chrome | Windows Edge | Windows builds | Scanner models | Result | Evidence |
| ------- | ---- | ----------- | -------------- | ------------ | -------------- | -------------- | ------ | -------- |
| _next_  |      |             |                |              |                |                |        |          |

Development baseline (not a release): journeys run on 3 December 2026 on Playwright Chromium
(Chromium 158.0.8127.36, Playwright 1.63 build chromium-1243, headless, Linux container); see `docs/qa/e2e-report.md`.
No Windows, Edge or real-scanner run has been made yet - those rows are **not yet verified**.

## 6. Station versions (NFR-092, NFR-094)

- Supported station app versions are those from `min_supported` to the newest channel version in
  `infra/release/station-versions.json` (`node scripts/ops/station-manifest.mts supported --version X.Y.Z`).
- An older station is refused by the server with a clear "update needed" state and keeps its queue
  until updated (NFR-094, TC-NFR-040; migration 0100 station version gate).
- Updates are applied by the station itself inside the update window, never mid-scan and never with
  unsent scans unless the server refuses the old build (NFR-092, TC-NFR-038;
  `docs/ops/release/station-update-channel.md`). Verification is part of bench runs P1, P2 and P5 and the
  fleet board after each release (all stations on the channel version within the soak period).

## 7. Open items

- **OQ-023 device survey**: the real PC models, Windows editions, screen sizes and scanner models at
  the centers. Until answered, NFR-087 is "proposed" and the matrix cannot be signed off.
- Edge and Windows are not available in the CI container: ST-BR2, SF-BR2 and all ST-OS rows are
  bench-only and unverified for now.
- Web Serial (ST-SN2) cannot be emulated without a serial device; bench-only.
