# Scanner configuration

Requirements: HW-002 (keyboard HID mode with Enter suffix, optional unique prefix, same-symbol
timeout about 1.5 s, batch mode off, beep disabled or neutral; virtual-COM where Web Serial is
used), HW-003 (enable only the symbologies on the BKL code and the test card), HW-013 (approved
configuration record per model), HW-016 (test card), HW-017 (optional Web Serial), NFR-090
(scanner replacement under 30 minutes, no code change). Sources: DOC-016 s.9-13, DOC-022 s.8.

Status: **the scanner model, symbologies and code format are not decided.** They depend on the
worksheet test (DEP-001: at least 50 real worksheets from two centers) and the bench test of the
chosen model (DEP-006), and on OQ-001 / OQ-002. Every value marked _pending_ must be filled from
the bench result; nothing here is certified.

## 1. How the station reads a scanner (as built)

Source: `apps/web/src/station/capture/keyboardWedge.ts`, `capture/webSerial.ts`,
`packages/contracts/src/settings.ts`.

| Item                         | Keyboard (HID) mode - baseline                                                                                                     | Serial (virtual COM) mode - optional                                  |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| How data arrives             | The scanner types into the page; the station listens to the whole window                                                           | Web Serial port opened by the station in Chrome/Edge                  |
| Terminator                   | Enter (carriage return). A frame without Enter is discarded                                                                        | Line end (CR or LF)                                                   |
| Time between characters      | A frame is discarded if the gap between keys exceeds 100 ms _(setting scanner_frame_timeout_ms)_; this separates scans from typing | Not applicable                                                        |
| Maximum length               | 64 characters                                                                                                                      | 64 characters                                                         |
| Ignored input                | IME composition; keys pressed with Ctrl, Alt or Meta                                                                               | -                                                                     |
| Prefix and suffix            | Removed if they match `strip_prefix` / `strip_suffix` of the center's `scan_pattern` setting (default: none)                       | Same                                                                  |
| Accepted code (default)      | `^[A-Za-z0-9_-]+$`, 4 to 64 characters, case preserved, no check digit _(setting scan_pattern, provisional, OQ-001)_               | Same                                                                  |
| Speed                        | -                                                                                                                                  | 9600 baud by default; changeable in station settings ("Speed (baud)") |
| Readiness shown to staff     | "Scan input: ready to receive", "Verified with the test card at {time}", never "connected"                                         | "Scanner connected" / "Scanner not connected"                         |
| Station-side duplicate guard | About 2 s _(setting debounce_ms)_                                                                                                  | Same                                                                  |

## 2. Scanner settings to program (keyboard mode)

Program with the manufacturer's configuration barcodes, then keep the printed configuration
sheet with the approved configuration record (section 4).

| Parameter                           | Required value                                                                                                                | Why                                                          |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Interface                           | USB HID keyboard                                                                                                              | Baseline mode; no driver                                     |
| Keyboard country                    | USA (English US)                                                                                                              | Must match the locked kiosk layout (HW-011)                  |
| Suffix / terminator                 | Enter (CR)                                                                                                                    | The station closes a frame on Enter                          |
| Prefix                              | None, or a unique prefix _pending bench decision_; if used, enter the same prefix in the center's `scan_pattern.strip_prefix` | A prefix helps tell scans from typing; the station strips it |
| Inter-character delay               | None / minimum                                                                                                                | Gaps over 100 ms split the frame                             |
| Same-symbol timeout (re-read delay) | About 1.5 s _pending bench_                                                                                                   | First duplicate guard (DOC-016 s.12)                         |
| Batch / inventory mode              | Off                                                                                                                           | Stored scans would arrive late with wrong times              |
| Beep                                | Off or a neutral short tone; volume low                                                                                       | The station plays its own sounds                             |
| Aimer                               | Class 1 / LED aimer preferred; not pointing at children's eyes (HW-010)                                                       | Light safety                                                 |
| Read mode                           | Presentation (hands-free on stand) _pending bench_                                                                            | Children hold the sheet under the scanner                    |
| Symbologies                         | Only the symbology of the BKL code and of the test card; all others off (HW-003) _pending DEP-001_                            | Fewer mis-reads                                              |
| Case conversion                     | None                                                                                                                          | Case is preserved by the default pattern                     |
| Caps Lock handling                  | "Ignore Caps Lock" / "Caps Lock override" on, where the model offers it _pending bench (TC-HW-009)_                           | Caps Lock on the PC must not change the case of letters      |

For serial mode, set the scanner to USB virtual COM (CDC), the agreed baud rate, 8 data bits, no
parity, 1 stop bit, CR suffix, and record the values. Serial mode is used only for a model that
passed the Web Serial bench test (HW-017).

## 3. Checking a scanner

1. Open station settings (long-press top-right or Ctrl+Alt+Shift+S, then the station PIN).
2. **Scanner test**: "Scan any code now. It is not saved." Scan the test card and three sample
   worksheet codes. Expected: "Received {length} characters in {ms} ms: {masked}", with the
   length matching the printed code and a time well under the frame timeout.
3. "Received {length} characters - not a valid code" means the pattern or the scanner settings
   are wrong (extra prefix, wrong keyboard country, missing Enter).
4. Close settings and scan the test card in normal mode: the station shows the test result and
   staff see "Verified with the test card at {time}".

## 4. Approved configuration record (HW-013)

Fill one record per scanner model and per PC model/OS/browser combination. Keep it with the
configuration barcode sheet. A replacement scanner of the same model is programmed from this
record (no code change, NFR-090).

| Field                                                                                   | Value             |
| --------------------------------------------------------------------------------------- | ----------------- |
| Record number / date                                                                    |                   |
| Scanner make and model                                                                  | _pending DEP-006_ |
| Firmware version                                                                        |                   |
| Interface mode (HID keyboard / virtual COM)                                             |                   |
| Keyboard country                                                                        | USA               |
| Prefix (if any) and matching `strip_prefix`                                             |                   |
| Suffix                                                                                  | Enter (CR)        |
| Same-symbol timeout                                                                     |                   |
| Symbologies enabled                                                                     | _pending DEP-001_ |
| Beep setting                                                                            |                   |
| Baud rate (virtual COM only)                                                            |                   |
| PC model, Windows version, browser and version                                          |                   |
| `scan_pattern` used by the centers (allowed characters, min, max, case, check digit)    |                   |
| Bench result: first-read rate on the worksheet sample, mis-reads, average time per scan |                   |
| Approved by (Nimikh hardware lead) / (BKL)                                              |                   |

## 5. Test card (HW-016)

- Each center has one test card code, issued under **Stations**, **Test card**, **Issue new test
  card**. Print it, laminate it, and keep it in the fallback drawer.
- Scanning it is recorded as a test, never attendance, and marks the station "verified" for 240
  minutes _(setting test_card_valid_min)_ on that day, until the next restart or reconnection.
- Issuing a new test card stops the old one at every station of the center.
- The test card must use the same symbology as the student codes so that it tests the real path.

## 6. Spare scanners

Proposal (DOC-016): one spare per 5 to 10 centers or per cluster of nearby centers, already
programmed from the approved configuration record and labelled "Programmed {date}". The spare
pool owner and budget are open (OQ-025).
