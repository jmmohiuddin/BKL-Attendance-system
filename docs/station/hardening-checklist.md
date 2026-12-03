# Station PC hardening checklist

One checklist per station PC. Requirements: SEC-001, SEC-024, SEC-025 (P1P), HW-005, HW-011,
HW-015. Acceptance (WP-HI2): kiosk OS account separate from staff account, English keyboard layout
locked, no admin rights. Steps are in `pc-setup-and-kiosk.md`.

Center: ______________ Station name: ______________ PC asset tag / serial: ______________

Checked by: ______________ Date: ______________

| #   | Control                                                               | How to check                                                                             | Result                                      | Pass             |
| --- | --------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- | ------------------------------------------- | ---------------- |
| H1  | Operating system supported                                            | Settings, System, About: Windows 11, or Windows 10 with Extended Security Updates (flag) | Edition and version: ______                 | [ ]              |
| H2  | Automatic updates on, active hours cover class hours                  | Settings, Windows Update                                                                 | Active hours: ______                        | [ ]              |
| H3  | Endpoint protection on                                                | Windows Security: real-time protection on, definitions current                           | Product: ______                             | [ ]              |
| H4  | Firewall on, no inbound rules added                                   | Windows Security, Firewall                                                               |                                             | [ ]              |
| H5  | Station account is a standard (non-admin) account                     | Settings, Accounts, Other users: account type "Standard user"                            | Account name: ______                        | [ ]              |
| H6  | Station account used for nothing else; staff do not use it            | Ask Center Lead; no personal files, email or other apps signed in                        |                                             | [ ]              |
| H7  | Administrator password not known to center staff                      | Held by BKL IT (named owner)                                                             | Owner: ______                               | [ ]              |
| H8  | Only English (US) keyboard on the station account; no Bangla IME      | Settings, Time and language; try Win+Space: no other layout                              |                                             | [ ]              |
| H9  | Layout switch hot-keys off                                            | Advanced keyboard settings                                                               |                                             | [ ]              |
| H10 | Full-disk encryption on                                               | `manage-bde -status` (admin) or Settings, Privacy and security, Device encryption        | Method: ______ Recovery key held by: ______ | [ ] or deviation |
| H11 | Browser current, automatic updates on                                 | Browser About page                                                                       | Browser and version: ______                 | [ ]              |
| H12 | Kiosk launch uses a fixed profile and no private/InPrivate mode       | Inspect the start-up shortcut                                                            |                                             | [ ]              |
| H13 | No "clear site data on exit" setting or policy                        | Browser settings / `chrome://policy` / `edge://policy`                                   |                                             | [ ]              |
| H14 | Station storage persistent                                            | Station settings, **Storage**: "Permanent storage: granted"                              |                                             | [ ] or deviation |
| H15 | Sleep, hibernate and USB selective suspend off                        | Power options                                                                            |                                             | [ ]              |
| H16 | Auto-start to the station after power loss                            | Switch off at the wall, switch on                                                        | Minutes to "Show your code here": ______    | [ ]              |
| H17 | Time zone Dhaka, time set automatically, clock difference within 60 s | Station settings, **Connection**                                                         | Difference: ______ s                        | [ ]              |
| H18 | No notifications or start-up apps steal focus                         | Watch for 10 minutes; station settings must not show "Scan input not ready"              |                                             | [ ]              |
| H19 | Only outbound HTTPS needed; no port forwarding on the router          | Router admin page / network owner                                                        |                                             | [ ]              |
| H20 | Station PIN set, known only to the Center Lead                        | Ask                                                                                      |                                             | [ ]              |
| H21 | Screens face away from entrance and guardians                         | Look                                                                                     |                                             | [ ]              |
| H22 | Kiosk escape test passed; keyboard and mouse out of children's reach  | `pc-setup-and-kiosk.md` s.6.3 (TC-SEC-016)                                               | Method: Assigned Access / Startup shortcut  | [ ]              |
| H23 | Caps Lock and Num Lock do not change scanned values                   | Scanner test with each lock on and off (`pc-setup-and-kiosk.md` s.3 step 4, TC-HW-009)   |                                             | [ ]              |

Deviations (item, reason, risk accepted by BKL - name and date):

---

---

A PC with an open deviation on H5, H8, H12, H13, H22 or H23 must not go live. H10 and H14 deviations need
written BKL acceptance (see `docs/privacy/dpia-support-pack.md`, risk on station data at rest).
