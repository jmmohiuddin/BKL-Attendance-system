# Station PC set-up and kiosk launch

Requirements: HW-005 (Windows 11, or Windows 10 only with paid extended updates and flagged;
current Chrome or Edge; a free rear USB port; dedicated non-admin kiosk account; auto-start;
sleep and USB power saving off), HW-011 (English keyboard layout locked, Bangla input methods off
on the kiosk account), HW-015 (outbound HTTPS 443 only), SEC-001 (kiosk in a separate OS
account), SEC-024 (supported OS, automatic updates, endpoint protection, no admin rights),
SEC-025 (full-disk encryption, P1P). Sources: DOC-016 workstation section, DOC-022 s.7 (W-1..W-9),
DOC-017.

Status: **procedure; not yet bench-verified on the BKL PC models** (OQ-023 asks which PCs centers
have). Each step that must be proven on the bench is marked _verify on bench_ and is checked in the
commissioning record.

Placeholders: `<STAFF_HOST>` is the production staff address given by Nimikh (no production host
exists yet, OQ-031). Never put passwords or PINs into scripts or shortcuts.

## 1. Before you start

- PC meets the survey minimums (`site-survey.md` section B): Windows 11 (or Windows 10 with
  extended security updates, flagged on the survey), at least 4 GB RAM, at least 10 GB free disk,
  a free rear USB port, screen at least 1024x768 with working speakers.
- The PC has an administrator account that the center staff do **not** use day to day. Its
  password is held by BKL IT (owner to be named; DOC-045 custody).
- Internet works from the PC to `https://<STAFF_HOST>` on port 443. No inbound port is opened.

## 2. Accounts (SEC-001, SEC-024)

1. Create a **standard (non-admin) local account** named for example `bkl-station`. This account
   runs only the station.
2. Staff use their own Windows account (or a separate staff account) for the staff app. Do not
   use the station account for anything else.
3. Do not sign the station account into a Microsoft account, Google account or browser sync.
4. Set the station account to sign in automatically after start-up (Windows auto sign-in, or
   Assigned Access if BKL IT standardises on it). _Verify on bench_ that after a power cut the PC
   returns to the station screen with no keyboard action.

## 3. Keyboard and language (HW-011)

On the **station account**:

1. Settings, Time and language, Language and region: keep **English (United States)** as the only
   keyboard (US layout). Remove every Bangla keyboard and input method (for example Avro or other
   phonetic IMEs). Do not install third-party IMEs on this PC, or remove them from start-up for this
   account.
2. Turn off the language bar hot-keys (Advanced keyboard settings, Input language hot keys:
   "Not assigned") so a child cannot switch layout.
3. _Verify on bench_ with the scanner test in station settings: a code with letters, digits, `-`
   and `_` arrives exactly as printed (DOC-016 keyboard layout risk). The station also ignores IME
   composition, but the layout must still be locked.
4. Caps Lock and Num Lock (TC-HW-009): a keyboard-wedge scanner types letters through the PC's
   keyboard state, so Caps Lock on can invert the case of letters in a code. Turn Caps Lock off and
   _verify on bench_ with Caps Lock on and off, and Num Lock on and off, that the scanner test shows
   the same value. If the scanner model does not ignore Caps Lock (most have a "Caps Lock override"
   or "case conversion" setting; see `scanner-configuration.md`), the center's codes must be
   compared without case: HQ sets `scan_pattern.case_rule` to `upper` (or `lower`) for the center
   **before** codes are issued, so stored and scanned values are normalised the same way.

## 4. Time (FR-028, ADR-006)

1. Time zone **(UTC+06:00) Dhaka**. Turn on **Set time automatically**.
2. The station compares its clock with the server; station settings show "Clock difference". More
   than 60 seconds _(setting clock_tolerance_s)_ is a fault: fix Windows time sync before go-live.

## 5. Power and sleep (HW-005)

On the station PC (administrator):

| Setting                                                                                                  | Value                                                                          |
| -------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Sleep (plugged in)                                                                                       | Never                                                                          |
| Turn off display                                                                                         | Never during class hours; the station dims its own screen after 5 minutes idle |
| Hibernate                                                                                                | Off                                                                            |
| USB selective suspend                                                                                    | Disabled (Power options, advanced settings, USB settings)                      |
| Device Manager, each USB hub and the scanner: "Allow the computer to turn off this device to save power" | Unticked                                                                       |
| BIOS/UEFI "Restore on AC power loss"                                                                     | Power On, where the PC offers it                                               |
| Screen saver                                                                                             | None                                                                           |

Connect the PC and the router to the UPS (`placement.md` section 5).

## 6. Browser (HW-005, ADR-007)

Use **Google Chrome** or **Microsoft Edge**, current stable version, with automatic updates on.
Chrome is the reference browser for the bench tests; Edge is supported for keyboard-wedge and Web
Serial on the same engine.

### 6.1 Launch command

Create a shortcut for the station account. Recommended for Chrome:

```text
"C:\Program Files\Google\Chrome\Application\chrome.exe" --kiosk "https://<STAFF_HOST>/station/" --user-data-dir="%LOCALAPPDATA%\BKL-Station\Chrome" --no-first-run --noerrdialogs --disable-session-crashed-bubble --overscroll-history-navigation=0 --disable-pinch
```

Equivalent for Edge:

```text
"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --kiosk "https://<STAFF_HOST>/station/" --edge-kiosk-type=fullscreen --user-data-dir="%LOCALAPPDATA%\BKL-Station\Edge" --no-first-run
```

Rules:

- **Never** use `--incognito`, `--inprivate`, a Guest profile, or any kiosk mode that runs
  InPrivate or clears data on exit (for example Edge "public browsing"). A private window loses the
  saved scans. The station detects a small quota and warns "This looks like a private window", but
  the launch must be right in the first place.
- Keep a fixed `--user-data-dir` so the profile (and the station's enrolment and saved scans)
  survives browser updates. Do not point it at a temporary or roaming folder.
- Do not set any policy or setting that clears cookies and site data on exit, and do not add
  `<STAFF_HOST>` to a "clear on exit" list.
- Allow sound for `<STAFF_HOST>` (site settings) so the arrival and departure sounds play.
- For a serial (virtual COM) scanner, Web Serial needs a one-time port permission from station
  settings ("Choose scanner port"). Do this while signed in to the station account.

### 6.2 Auto-start

Put the shortcut in the station account's Startup folder (`shell:startup`), or configure it as
the Assigned Access app if BKL IT standardises on that. _Verify on bench_ that:

- after restart the station opens by itself and shows "Please wait" then "Show your code here"
  (opening check OPN-01);
- the browser restores after a crash without a "Restore pages?" bubble.

### 6.3 Kiosk escape (SEC-001, TC-SEC-016)

Browser kiosk mode hides the address bar, tabs and menus, but it is not a lock: Alt+F4, Ctrl+W,
Alt+Tab, the Windows key and Ctrl+Alt+Del still work from a keyboard. The station itself only
needs the scanner (which types into the page) and, for staff, a tap or the station-settings
shortcut with the PIN. Therefore:

- **Keep the PC keyboard and mouse out of children's reach** (behind the counter or in a drawer).
  The scanner is the only input device on the children's side (`placement.md`).
- **Preferred: Windows Assigned Access** (Settings, Accounts, Other users, Set up a kiosk) for the
  station account with Edge in full-screen kiosk mode, where the Windows edition supports it.
  Assigned Access restarts the browser if it is closed and blocks other apps and the desktop.
  _Verify on bench_ that storage persistence (section 7) and the scanner test still pass under
  Assigned Access, and that the kiosk does not run InPrivate (section 6.1 rules).
- **With the Startup-folder method** (section 6.2) a closed browser does **not** restart by
  itself. Put a desktop shortcut with the same command line on the station account so staff can
  relaunch it, and add "browser closed" to the station card checks. The opening check OPN-01 and
  the **Today** status strip ("Station working") show a closed station.
- The station settings (Ctrl+Alt+Shift+S or long-press) always ask for the station PIN; they show
  no student list and offer no way to the staff app (TC-CHD-010).

Kiosk escape test (record the result on the hardening checklist, H22): with the keyboard in its
normal place and from the child's side of the counter, try to reach anything other than the
station screen with the scanner and touch only (long-press, edge swipes, scanning a code that
contains letters such as "F4" or a URL). Expected: the station screen stays in front and nothing
else opens. Then, from the keyboard, press Alt+F4: with Assigned Access the station comes back by
itself; with the Startup-folder method the desktop shortcut relaunches it to "Show your code here".

To leave kiosk mode for maintenance press Alt+F4 (or Ctrl+Alt+Del and sign out under Assigned
Access) with an administrator present, then sign out of the station account.

## 7. Storage persistence (FR-096, NFR-036)

1. After enrolment (`enrolment.md`), open station settings, **Storage**.
2. Expected: "Permanent storage: granted". _Verify on bench_ for the browser and launch method
   used. Chrome decides on persistence by its own rules (for example an installed app or site
   engagement); if it says "not granted":
   - in Chrome, install the station as an app from the address bar install icon while in a normal
     window under the station account and launch with the same profile; then re-check;
   - keep at least 10% of the disk free (the browser quota depends on free space).
3. If it still says "not granted", record this on the commissioning record as a deviation. The
   station still works, but the browser may delete saved scans under disk pressure. The center
   must keep the disk free and the Center Lead must check **Saved scans** at closing (CLS-04).
4. "Storage nearly full ({pct}%)" or "Scans cannot be saved on this station" are faults: fix
   before go-live.

## 8. Operating-system updates and protection (SEC-024)

| Item                                              | Setting                                                                                                                |
| ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| Windows Update                                    | Automatic. **Active hours** set to cover class hours (OQ-017; proposal 08:00 to 21:00) so restarts happen outside them |
| Restart after update                              | Outside class hours only; after any restart do opening checks OPN-01/OPN-02                                            |
| Feature updates                                   | Deferred by BKL IT until tested on one pilot PC                                                                        |
| Windows 10                                        | Only with paid Extended Security Updates; flag on the survey and the commissioning record                              |
| Microsoft Defender (or BKL's endpoint protection) | On, real-time protection on, signatures automatic                                                                      |
| Firewall                                          | On; no inbound rules added                                                                                             |
| Browser                                           | Automatic updates on; never pin an old version                                                                         |
| Station app                                       | Updated by the server in the update window (`docs/ops/release/station-update-channel.md`); no action at the center     |

## 9. Full-disk encryption (SEC-025, P1P)

The roster cache (code hashes and short display names) and unsent scans are stored on the PC in
the browser profile and are not encrypted by the application. Turn on **BitLocker** (Windows Pro
or Education) or **Device encryption** (Windows Home where the hardware supports it).

- Store the recovery key with BKL IT, not on the PC and not with the center (owner to be named).
- If the PC cannot encrypt (no TPM, Home edition without device encryption), record the deviation
  on the commissioning record; BKL decides whether to accept it (DPIA risk, see
  `docs/privacy/dpia-support-pack.md`).

## 10. Other set-up

- Remove or disable unneeded start-up programs on the station account (updaters, chat, cloud
  sync pop-ups) so nothing steals focus from the station window.
- Turn off Windows notifications and "Focus assist" interruptions for the station account.
- Turn off touch keyboard auto-show if the screen is touch capable.
- Label the PC with the station name used in **Stations** (for example "DH01 Entrance").

When finished, do the hardening checklist (`hardening-checklist.md`) and enrol the station
(`enrolment.md`).
