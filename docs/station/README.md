# Station set-up, kiosk and field procedures (WP-HI2)

Audience: field integration engineer, BKL IT person, Center Lead (enrolment and replacement).

Status: **Procedure as built; bench values pending.** Values that depend on the real worksheets,
the chosen scanner model or the center survey are marked _pending DEP-001 / DEP-006 / OQ-023 /
OQ-024_ and must be filled from the bench and survey results before rollout. Nothing here
certifies a configuration that has not been tested on the bench (HIL).

Location note: the work-package table names `docs/ops/station-setup/` and `infra/kiosk/`; the
assignment for this delivery places the documents in `docs/station/`. No kiosk scripts are
shipped: the steps below are manual and are carried out per PC with the commissioning record.

| File                                                 | Content                                                                                                       | Requirements                                            |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------- |
| [pc-setup-and-kiosk.md](pc-setup-and-kiosk.md)       | Station PC: OS account, browser kiosk launch, auto-start, power, storage persistence, time, keyboard, updates | HW-005, HW-011, SEC-001, SEC-024, SEC-025, HW-015       |
| [scanner-configuration.md](scanner-configuration.md) | Keyboard-wedge and serial configuration, approved configuration record                                        | HW-002 (DOC-016), HW-013, HW-017, NFR-090               |
| [placement.md](placement.md)                         | Height, read zone, screen direction, cables, power protection, light safety                                   | HW-006, HW-007, HW-008, HW-009, HW-010, UX-008, SEC-043 |
| [enrolment.md](enrolment.md)                         | Pairing a station to a center, PIN, test card, first checks                                                   | FR-078, FR-081 (operator view)                          |
| [replacement.md](replacement.md)                     | Scanner swap and station PC swap in 30 minutes                                                                | HW-020, NFR-037, NFR-090                                |
| [hardening-checklist.md](hardening-checklist.md)     | Per-PC hardening checklist                                                                                    | SEC-001, SEC-024, SEC-025, HW-011                       |
| [site-survey.md](site-survey.md)                     | Per-center survey form                                                                                        | OPS-025                                                 |
| [commissioning-record.md](commissioning-record.md)   | Per-center commissioning checklist and sign-off                                                               | OPS-024                                                 |
| [maintenance-log.md](maintenance-log.md)             | Monthly, quarterly and battery maintenance log                                                                | HW-019                                                  |
| [verification-tests.md](verification-tests.md)       | Every WP-HI2 test case: procedure, pass condition and the record that holds the evidence                      | All WP-HI2 test cases; HW-014, NFR-087 (supporting)     |

Related: user procedures in `docs/user/`, station update channel in
`docs/ops/release/station-update-channel.md`, privacy notes for station data in
`docs/privacy/dpia-support-pack.md`.

## Facts about the station software that drive these procedures

- The station is the web app at `https://<staff host>/station/` with its own service worker scoped
  to `/station/` (`apps/web/src/app/pwa.ts`). It must run in Chrome or Edge (current version).
- Scans are kept in the browser's IndexedDB on the PC (durable writes), sent to the server, and
  kept for 7 days after sending for resend. If the browser deletes site data, unsent scans are
  lost. Everything in the kiosk set-up protects that storage.
- The station asks the browser for persistent storage and shows the result in station settings,
  **Storage**. A quota below 120 MB is treated as a private window.
- The station keeps a roster cache (code hash and short display name) for offline checks. It is
  not encrypted by the application; full-disk encryption (SEC-025) and a separate OS account
  protect it.
- Keyboard-wedge scanners type into the page. The page listens to the whole window, so the
  station window must have focus; it reclaims focus within about 1 second and shows "Scan input
  not ready" to staff if it cannot.
- Station updates are delivered by the server and applied only inside update windows (21:30 to
  07:30 Asia/Dhaka until OQ-054 is answered). No action is needed at the center.
