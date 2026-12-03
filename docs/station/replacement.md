# Replacing a scanner or a station PC

Requirements: HW-020 (scanner or station replaced within 30 minutes using a spare and the setup
sheet, with no code change), NFR-037 (station hardware swap <= 30 min; twice-yearly drill),
NFR-090 (scanner replacement < 30 min, no code change). Test cases: TC-UAT-004 (IT personnel:
replace computer and restore via runbook; configure a new scanner from stored settings),
TC-BK-005 (workstation replacement, NFR-037 and HW-020), TC-NFR-037 (scanner
replacement, NFR-090).

Status: procedure as built. The 30-minute target is proven only by the timed drill recorded at
the end of this page; no drill has been run yet (no pilot center, OQ-009).

During any replacement the center uses the paper sheet (`docs/user/paper-fallback.md`) if
children arrive.

## A. Scanner replacement (target: under 10 minutes)

| Step | Action                                                                                                                                                                                                 | Time guide |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- |
| A1   | Take the spare scanner, already programmed from the approved configuration record (`scanner-configuration.md` section 4). If it is not programmed, program it now with the configuration barcode sheet | 0-5 min    |
| A2   | Unplug the old scanner from the rear USB port; plug in the spare in the same port                                                                                                                      | 1 min      |
| A3   | Tap the station screen once so the station window has focus                                                                                                                                            | -          |
| A4   | Open station settings, **Scanner test**, scan the test card: the right length is received                                                                                                              | 2 min      |
| A5   | Close settings; scan the test card in normal mode: "Verified with the test card at {time}"                                                                                                             | 1 min      |
| A6   | Label the faulty scanner "Faulty {date} {center}", note the fault on the maintenance log, return it to the spare pool owner                                                                            | -          |

For a serial (virtual COM) scanner, add after A2: station settings, **Choose scanner port**, pick
the new port (one-time browser permission).

No settings change in the system is needed for a scanner of the same model and configuration.

## B. Station PC replacement (target: under 30 minutes)

Use when the PC is broken, stolen or replaced. A spare PC or laptop prepared in advance with
`pc-setup-and-kiosk.md` and `hardening-checklist.md` makes the 30-minute target realistic. Setting
up a PC from scratch takes longer and is not part of the drill time.

### B1. Save what can be saved from the old PC (if it still starts)

Revoking or replacing a station is final: from that moment the server refuses every request from
the old station (`device_revoked`), **including the sending of its saved scans**. Unsent scans on
the old PC can then never reach the server. So check the old PC **before** B2.

1. Open station settings, **Saved scans**. If it shows "All scans sent", go to B2.
2. If scans are waiting and the internet works, press **Send now** and wait for "All scans sent",
   then go to B2.
3. If scans are waiting and cannot be sent (no internet at the center), connect the old PC to
   another connection (for example a mobile hotspot) and press **Send now**.
4. If they still cannot be sent, **do not revoke or replace the old station yet**. Use **Add
   station** for the new PC (B2, last row) so the center can scan again, keep the old station
   Active, and call support. Revoke the old station only after its **Saved scans** shows "All
   scans sent".
5. If the old PC cannot start at all, its unsent scans are lost. Write down the time of the last
   scan that **Today** shows from that station; every arrival or departure after it is entered from
   the paper sheet or the staff's own record (**History**, **Add missed visit**, reason "Scanner
   down" or "Paper record"). Then continue with B2.

### B2. Replace in the staff app (Center Lead or HQ)

Choose one:

| Situation                                                 | Action                                                                                                                       | Effect                                                                            |
| --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| Old PC broken or retired, new PC takes its place          | **Stations**, the station, **Replace station** (optionally a new name), **Replace and create code**                          | Old station revoked (reason "Replaced"); a new station with a pairing code        |
| Old PC lost or stolen                                     | **Revoke** with reason "Lost" or "Stolen", then **Add station**                                                              | Old station refused from its next request; it can never be used again             |
| Old PC still holds unsent scans that cannot be sent yet   | **Add station** for the new PC; keep the old station Active until its scans are sent, then **Revoke** with reason "Replaced" | Both stations work meanwhile; no saved scan is lost                               |
| Same PC, browser data cleared or browser profile replaced | **New pairing code** on the station's page                                                                                   | The station keeps its history; the old pairing stops when the new code is entered |

Revoking and replacing need `devices.revoke` / `devices.enrol` (Center Lead or HQ). The audit log
records who did it and why.

### B3. Enrol the new PC

Follow `enrolment.md` from step 4. Use the same station PIN or a new one.

### B4. Checks (5 minutes)

- Test card verified; scanner test passes; student list version shown; clock within 60 s;
  "Permanent storage: granted".
- **Stations**: the new station "Active" and "Connected"; the old one "Revoked" with "Replaced by
  a new station".
- **Today** status strip: "Station working".

### B5. The old PC

- If it was replaced and still works: sign in as administrator, delete the station browser
  profile folder (`%LOCALAPPDATA%\BKL-Station\...`) only after its **Saved scans** showed "All
  scans sent" before the station was revoked (B1), then remove the station account.
- If it is retired: wipe the disk before disposal (encrypted disk: delete the BitLocker key and
  reformat).
- Record the swap on the maintenance log.

## C. Drill record (NFR-037: twice a year)

| Date | Center | Type (scanner / PC) | Spare ready? | Start | Station verified | Minutes | Passed (<= 30 min) | Run by | Notes |
| ---- | ------ | ------------------- | ------------ | ----- | ---------------- | ------- | ------------------ | ------ | ----- |
|      |        |                     |              |       |                  |         |                    |        |       |
|      |        |                     |              |       |                  |         |                    |        |       |
