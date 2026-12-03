# UAT scripts: IT personnel (UAT-11, UAT-12)

Role: IT personnel, account role **Technical Admin**. Source: DOC-038 §7; HW-013 / NFR-090 (scanner
configured from stored settings), TC-BK-005 (station swap). Record per step: **P** pass, **F** fail,
**B** blocked. Thresholds are provisional (OQ-044).

---

## UAT-11 Replace the station computer and restore

|               |                                                                                                                                          |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Requirements  | NFR-037, TC-BK-005                                                                                                                       |
| Environment   | Staging plus a bench with a spare PC and the station's scanner                                                                           |
| Preconditions | The old station has **unsent scans**: disconnect its network, scan three test cards, check the station panel shows "Saved scans" waiting |

| #   | Action                                                                                                                                 | Expected result                                                                                                                                                                          | P/F/B | Notes |
| --- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ----- |
| 1   | Start the stopwatch. Reconnect the old station's network if it still starts; open the station panel (staff PIN) and press **Send now** | "All scans sent"; if the old PC is dead, note it and go on (follow docs/station/replacement.md for unsent scans; anything not recoverable is back-entered from the paper fallback sheet) |       |       |
| 2   | Follow docs/station/replacement.md and pc-setup-and-kiosk.md on the spare PC: kiosk account, Chrome, English keyboard layout           | The browser opens the station address                                                                                                                                                    |       |       |
| 3   | In the staff app, open **Stations**, choose the old station, **Replace station**                                                       | The old station is revoked; a one-time pairing code is shown                                                                                                                             |       |       |
| 4   | On the spare PC enter the pairing code and a staff PIN; **Set up station**                                                             | The station shows "Show your code here"                                                                                                                                                  |       |       |
| 5   | Open the station panel and scan the **test card**                                                                                      | "Verified with the test card"; scanner connected; clock difference within limits                                                                                                         |       |       |
| 6   | Scan a student test card                                                                                                               | Arrival recorded and visible on Today                                                                                                                                                    |       |       |
| 7   | Stop the stopwatch; check Today and History for the three scans from the precondition                                                  | Station working within **30 min**; **no queued scan lost**                                                                                                                               |       |       |

Result: [ ] Pass [ ] Fail - Time taken: ____ - Difficulty (1-5): ____ - Comments:

---

## UAT-12 Configure a new scanner from stored settings

|              |                                                                                                                                |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------ |
| Requirements | HW-013, NFR-090                                                                                                                |
| Environment  | Bench: a station, a new scanner of the approved model, the printed configuration sheet (docs/station/scanner-configuration.md) |

| #   | Action                                                                           | Expected result                                                                            | P/F/B | Notes |
| --- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ | ----- | ----- |
| 1   | Scan the stored configuration barcodes into the new scanner in the order printed | The scanner confirms each setting (beep pattern per the model's manual)                    |       |       |
| 2   | Plug the scanner into the station; open the station panel                        | "Scanner connected" (or "Scan input: ready to receive" for a USB keyboard scanner)         |       |       |
| 3   | Scan the **test card**                                                           | "Verified with the test card"; characters and timing as expected (suffix Enter, no prefix) |       |       |
| 4   | Scan three test codes on the child screen (one known, one unknown, one repeated) | Known: "You're in"; unknown: "Please ask your teacher"; repeated: "You already scanned"    |       |       |
| 5   | Check that nothing had to be changed in the app or its settings                  | **No code or setting change needed**                                                       |       |       |

Result: [ ] Pass [ ] Fail - Time taken: ____ - Difficulty (1-5): ____ - Comments:
