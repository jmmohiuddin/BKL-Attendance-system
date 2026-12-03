<!-- SOURCE: BKL-DOC-043_Scanner-Hardware-Bench-Test-Protocol.docx | Drive ID: 1ZKdXOmJqJ7A0B9vttQzwchFdChMrFdWP | Link: https://drive.google.com/file/d/1ZKdXOmJqJ7A0B9vttQzwchFdChMrFdWP/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Scanner Hardware Bench-Test Protocol**

BKL-DOC-043

*Bench-test protocol for worksheet-code verification, scanner compatibility and procurement acceptance.*

| Prepared for    | BRAC Kumon Limited (BKL)      |
|-----------------|-------------------------------|
| Prepared by     | Nimikh                        |
| Version         | 1.0                           |
| Date            | 1 December 2026               |
| Status          | Issued for BKL review         |
| Approval status | Not yet approved by BKL       |
| Confidentiality | Confidential - BKL and Nimikh |

*This document is a proposal-stage specification. Items marked 'Proposed - awaiting BKL approval', 'Provisional', 'Requires validation', 'Quote required' or 'Requires Bangladesh legal counsel review' are not confirmed requirements.*

# Document control

| Document ID                        | BKL-DOC-043                                                                                                                                |
|------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Scanner Hardware Bench-Test Protocol                                                                                                       |
| Version                            | 1.0                                                                                                                                        |
| Status                             | Issued for BKL review                                                                                                                      |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                   |
| Project                            | BKL Student Attendance System                                                                                                              |
| Date                               | 1 December 2026                                                                                                                            |
| Document owner (role)              | Nimikh Hardware Integration Lead                                                                                                           |
| Intended audience                  | Nimikh QA, BKL IT and procurement                                                                                                          |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                              |
| Approval status                    | Not yet approved by BKL                                                                                                                    |
| Research tracks (required mapping) | Track 5, Track 10, Track 13, Track 15, Track 20, Track 21, Track 22, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-016, BKL-DOC-035, BKL-DOC-021, BKL-DOC-044, BKL-DOC-029, BKL-DOC-048                                                               |
| File names                         | BKL-DOC-043_Scanner-Hardware-Bench-Test-Protocol.docx and BKL-DOC-043_Scanner-Hardware-Bench-Test-Protocol.pdf                             |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**               | **Status**                          |
|-----------------------|----------------------------------|-------------------------------------|
| Nimikh document owner | Nimikh Hardware Integration Lead | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                        | Pending sign-off                    |
| BKL approver          | Named by BKL                     | Not yet approved by BKL             |

## Status labels used in this document

| **Label**                                | **Meaning**                                                                                     |
|------------------------------------------|-------------------------------------------------------------------------------------------------|
| Proposed - awaiting BKL approval         | A decision Nimikh recommends that BKL has not approved.                                         |
| Requires validation                      | A technical specification not yet verified by test (for example scanner compatibility).         |
| Quote required                           | A price that needs a written supplier quotation.                                                |
| Not publicly available                   | Information the research could not find in public sources.                                      |
| Requires Bangladesh legal counsel review | A legal conclusion that BKL's counsel must confirm.                                             |
| Provisional                              | A numeric parameter or target set for design and testing, to be confirmed by BKL or pilot data. |
| BKL-confirmed                            | Stated explicitly in BKL's requirement (the brief).                                             |
| Research-recommended                     | Supported by the research tracks but not yet approved by BKL.                                   |

Every statement of fact carries a citation in the form \[Source: Track N, page P, Section X\] or a citation of the BKL brief. Three categories are kept distinct throughout: **BKL-confirmed** requirements (from the brief), **research-recommended** items (supported by the tracks, not yet approved), and **assumptions** (unapproved, listed in DOC-030).

# Table of contents

**1. Purpose, scope and how to read this document**

**2. Why the bench test comes first**

**3. Inputs and equipment**

> 3.1 Candidate models (for testing, not purchase)

**4. Phase A: worksheet-code verification**

**5. Phase B: compatibility**

**6. Phase C: read accuracy, angles, distance and lighting**

**7. Phase D: repeats and consecutive users**

**8. Phase E: disconnection, readiness and restart**

**9. Phase F: physical fit for children**

**10. Metrics and pass criteria**

**11. Procurement acceptance**

**12. Approved configuration record**

**13. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Bench-test protocol for worksheet-code verification, scanner compatibility and procurement acceptance. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** The bench-test protocol that decides whether, and with which scanner and settings, the worksheet code can be read reliably: worksheet-code verification first, then compatibility, read accuracy, angles and distance, lighting, damaged codes, repeats and consecutive users, USB disconnection, readiness behaviour, restart recovery, physical fit for children and procurement acceptance. Its result is the approved-configuration record and the G2 sign-off. No scanner is bought for centers before this protocol passes.

**Audience.** Nimikh QA, BKL IT and procurement. **Owner role.** Nimikh Hardware Integration Lead.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Why the bench test comes first

No public BKL or Kumon document confirms that worksheets carry a scannable student identifier: official samples show human-readable level and page designations (for example M26a, 3A 27a) that identify curriculum sheets, not learners *\[Source: Track 5, page 1, Section Identifier\]*. The code may identify the worksheet set, level or page rather than the student *\[Source: Track 15, page 3-4, Section Identifier\]*. Track 17 classifies the possible patterns: A a student code (low risk), B a bundle or sheet code linked at issue (medium), C a content code shared by all students at a level (a design blocker that needs a separate student identifier) *\[Source: Track 17, page 12-13, Section Identifier patterns\]*. Track 25 names this the biggest unknown (B1) *\[Source: Track 25, page 4, Section B1\]*.

# 3. Inputs and equipment

| **Input**         | **Detail**                                                                                                                                                                      | **Owner**    |
|-------------------|---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------|
| Worksheet samples | At least 50 real worksheets: Math and English, several levels, new and used, several print batches, from at least 2 centers; plus any center labels, packets or cards (DEP-001) | BKL          |
| Scanners          | 2-3 candidate models (see table), at least one hands-free presentation 2D imager                                                                                                | Nimikh       |
| PCs               | Most common and weakest center PC; Windows 10 and 11                                                                                                                            | Nimikh / BKL |
| Bench             | Switched power, USB hub, lux meter, 30 fps camera, text editor and the station app                                                                                              | Nimikh       |

*\[Source: Track 21, page 16-18, Section Hardware testing\] \[Source: Track 15, page 29-30, Section Pilot plan\] \[Source: Track 21, page 45-47, Section HIL bench\]*

## 3.1 Candidate models (for testing, not purchase)

| **Model**                 | **Type**                          | **Local listing price**                       | **Note**                                             | **Source**                                                                                            |
|---------------------------|-----------------------------------|-----------------------------------------------|------------------------------------------------------|-------------------------------------------------------------------------------------------------------|
| Sunlux RH10S              | Corded 2D handheld (budget)       | BDT 2,700 (Track 5); BDT 2,850 (Tracks 4, 15) | Low-volume pilot only; warranty to confirm           | *\[Source: Track 5, page 23, Section Prices\]* *\[Source: Track 15, page 25-26, Section Bangladesh\]* |
| Winson WNI-6310g          | Corded 2D handheld                | BDT 3,600                                     | Not tested in tracks                                 | *\[Source: Track 15, page 25-26, Section Bangladesh\]*                                                |
| Zebra DS2208              | Corded 2D handheld (with stand)   | BDT 8,400-10,300 across listings              | On Microsoft's supported list; balanced choice       | *\[Source: Track 5, page 23, Section Prices\]* *\[Source: Track 22, page 28-29, Section Bangladesh\]* |
| Zebra DS9308              | Corded 2D hands-free presentation | BDT 13,000                                    | Preferred form factor                                | *\[Source: Track 5, page 23, Section Prices\]*                                                        |
| Newland NLS-FR40          | Corded 2D hands-free presentation | BDT 13,400-13,800                             | Preferred form factor; 1-year warranty at one seller | *\[Source: Track 5, page 23, Section Prices\]*                                                        |
| Honeywell Voyager 1950GSR | Corded 2D handheld                | BDT 15,000                                    | Robust option                                        | *\[Source: Track 15, page 25-26, Section Bangladesh\]*                                                |
| Zebra DS4608              | Corded 2D handheld                | BDT 17,000 (1-year warranty)                  | Robust option                                        | *\[Source: Track 22, page 28-29, Section Bangladesh\]*                                                |

*Listing prices are not quotations (Quote required). 1D-only laser scanners such as the LS2208 cannot read QR codes and are excluded \[Source: Track 20, page 8-10, Section Scanner facts\]. Package hardware budgets per center are in DOC-029 \[Source: Track 24, page 11-14, Section Price table\]*

# 4. Phase A: worksheet-code verification

| **ID** | **Check**                         | **Steps**                                                                      | **Expected result**                                            | **Result**            | **Evidence / initials** | **Ref** |
|--------|-----------------------------------|--------------------------------------------------------------------------------|----------------------------------------------------------------|-----------------------|-------------------------|---------|
| A1     | Is there a machine-readable code? | Inspect each sample; photograph header and footer (no personal data in photos) | Symbology recorded (1D Code 128/39/ITF, QR, Data Matrix, none) | \[ \] Pass \[ \] Fail |                         | OQ-001  |
| A2     | What does it contain?             | Scan each sample into a text editor with 2 scanners                            | Content, length, character set recorded; check digit noted     | \[ \] Pass \[ \] Fail |                         | OQ-001  |
| A3     | What does it identify?            | Compare codes across students, levels and print batches                        | Pattern A, B or C decided                                      | \[ \] Pass \[ \] Fail |                         | DEC-017 |
| A4     | Is it stable?                     | Compare a student's codes across visits and level changes                      | Change behaviour recorded                                      | \[ \] Pass \[ \] Fail |                         | OQ-003  |
| A5     | Is it unique?                     | Look for repeats across the 50+ samples                                        | No two students share a value (pattern A/B)                    | \[ \] Pass \[ \] Fail |                         | FR-065  |
| A6     | May we read and store it?         | Ask BKL (and Kumon via BKL)                                                    | Written permission, or decision to issue student cards         | \[ \] Pass \[ \] Fail |                         | OQ-002  |

*\[Source: Track 15, page 3-4, Section Validation\] \[Source: Track 5, page 30, Section Pilot protocol\]*

Outcome rule: pattern A continues; pattern B continues with issue-time linking; pattern C, or no machine-readable code, switches to opaque random student codes on a card, folder sticker or label (DEC-017, FR-068), as Kumon-center tools elsewhere already do with printed QR badges and labels *\[Source: Track 5, page 1, Section Executive summary\]*. Track 10 recommends an opaque QR on a durable card or pouch sticker as the starting point if a carrier is needed *\[Source: Track 10, page 59-60, Section D-01\]*.

# 5. Phase B: compatibility

| **ID** | **Check**                      | **Steps**                                                      | **Expected result**                                                                     | **Result**            | **Evidence / initials** | **Ref**   |
|--------|--------------------------------|----------------------------------------------------------------|-----------------------------------------------------------------------------------------|-----------------------|-------------------------|-----------|
| B1     | Keyboard (HID) mode, US layout | Scan 20 samples                                                | Exact values; Enter suffix received                                                     | \[ \] Pass \[ \] Fail |                         | TC-HW-008 |
| B2     | Bangla input method active     | Switch to Avro or Bijoy; scan                                  | Either correct values or a detected and rejected malformed frame; never a wrong student | \[ \] Pass \[ \] Fail |                         | TC-HW-008 |
| B3     | Caps Lock and Num Lock on      | Scan                                                           | Values unchanged or rejected                                                            | \[ \] Pass \[ \] Fail |                         | TC-HW-009 |
| B4     | Virtual COM (CDC) mode         | Connect via Web Serial in Chrome and Edge on Windows 10 and 11 | Port granted once; connect and disconnect reported; no vendor driver needed             | \[ \] Pass \[ \] Fail |                         | TC-HW-022 |
| B5     | Non-admin account              | Repeat B1 and B4 as a standard user                            | Works without admin rights                                                              | \[ \] Pass \[ \] Fail |                         | HW-005    |
| B6     | Focus loss                     | Open another window mid-scan                                   | Station recovers focus within 1 s; no keystrokes lost to another app                    | \[ \] Pass \[ \] Fail |                         | TC-HW-010 |

*\[Source: Track 5, page 23-24, Section OS hazards\] \[Source: Track 21, page 16-18, Section HW-01 to HW-16\] \[Source: Track 15, page 29-30, Section Bench test\]*

The keyboard-layout risk is real: Track 21 shows '1000124-FLAT' arriving as '1000!@4-flat' under a mismatched layout *\[Source: Track 21, page 16-18, Section Hardware testing\]*. Track 22 lists the Zebra USB modes (HID keyboard, CDC, SNAPI) and notes that WebHID cannot be used for keyboard devices *\[Source: Track 22, page 12-13, Section Scanner monitoring\]*.

# 6. Phase C: read accuracy, angles, distance and lighting

| **ID** | **Check**            | **Steps**                                                                 | **Expected result**                           | **Result**            | **Evidence / initials** | **Ref**   |
|--------|----------------------|---------------------------------------------------------------------------|-----------------------------------------------|-----------------------|-------------------------|-----------|
| C1     | First-pass read rate | Each sample x 10 scans, per scanner                                       | Rate recorded; zero misreads on clean samples | \[ \] Pass \[ \] Fail |                         | TC-HW-001 |
| C2     | Print quality grade  | Grade codes against ISO/IEC 15416 (linear) or 15415 (2D)                  | Grade recorded per batch                      | \[ \] Pass \[ \] Fail |                         | TC-HW-002 |
| C3     | Angles and distance  | 0, 15, 30, 45 degrees; near and far; upside down                          | Working envelope recorded                     | \[ \] Pass \[ \] Fail |                         | TC-HW-003 |
| C4     | Lighting             | Low light (load-shedding lamp), doorway sunlight, LED glare; lux recorded | Read rate per condition                       | \[ \] Pass \[ \] Fail |                         | TC-HW-004 |
| C5     | Damaged codes        | Creased, pencil, eraser, humid, photocopied, in a plastic sleeve          | Read rate per damage type                     | \[ \] Pass \[ \] Fail |                         | TC-HW-005 |
| C6     | QR error correction  | If BKL prints its own codes: test levels M and Q                          | Chosen level recorded                         | \[ \] Pass \[ \] Fail |                         | HW-003    |

*\[Source: Track 21, page 16-18, Section HW-01 to HW-16\] \[Source: Track 5, page 30, Section Pilot protocol\] \[Source: Track 20, page 8-10, Section Scanner facts\]*

# 7. Phase D: repeats and consecutive users

| **ID** | **Check**         | **Steps**                                                       | **Expected result**                                            | **Result**            | **Evidence / initials** | **Ref**   |
|--------|-------------------|-----------------------------------------------------------------|----------------------------------------------------------------|-----------------------|-------------------------|-----------|
| D1     | Repeated scans    | Same code 5 times in 10 s; hold under the light for 5 s         | One arrival; repeats absorbed (same-symbol timeout + debounce) | \[ \] Pass \[ \] Fail |                         | TC-HW-007 |
| D2     | Consecutive users | 30 different test codes in a row (children or staff simulating) | 30 correct outcomes; no merge or drop                          | \[ \] Pass \[ \] Fail |                         | TC-HW-006 |
| D3     | Long run          | 200 consecutive scans                                           | No misread; partial frames discarded and logged                | \[ \] Pass \[ \] Fail |                         | TC-HW-001 |
| D4     | Two scanners      | Same code on two scanners within 1 s                            | One arrival                                                    | \[ \] Pass \[ \] Fail |                         | TC-HW-015 |

*\[Source: Track 15, page 29-30, Section Bench test\] \[Source: Track 21, page 16-18, Section HW-01 to HW-16\]*

# 8. Phase E: disconnection, readiness and restart

| **ID** | **Check**                         | **Steps**                                 | **Expected result**                                                             | **Result**            | **Evidence / initials** | **Ref**    |
|--------|-----------------------------------|-------------------------------------------|---------------------------------------------------------------------------------|-----------------------|-------------------------|------------|
| E1     | USB unplug idle                   | Unplug 10 s; reconnect to another port    | Staff screen shows silence or (VCP) disconnect honestly; recovery time recorded | \[ \] Pass \[ \] Fail |                         | TC-HW-011  |
| E2     | USB unplug mid-scan               | Pull during a scan                        | Partial frame discarded; 'Please scan again'                                    | \[ \] Pass \[ \] Fail |                         | TC-HW-011  |
| E3     | Through a hub                     | Repeat E1 via the hub                     | As E1                                                                           | \[ \] Pass \[ \] Fail |                         | TC-HW-011  |
| E4     | Sleep and selective suspend       | Let the PC sleep; wake                    | Scanner works on wake, or selective suspend disabled in the station image       | \[ \] Pass \[ \] Fail |                         | TC-HW-012  |
| E5     | Readiness wording                 | Observe the staff screen in keyboard mode | Never shows 'connected'; shows last scan received and test-card verification    | \[ \] Pass \[ \] Fail |                         | TC-STF-006 |
| E6     | Restart recovery                  | Restart the PC and the browser            | Kiosk auto-starts; scanner re-enumerates; test card verifies                    | \[ \] Pass \[ \] Fail |                         | TC-HW-016  |
| E7     | Replacement scanner with defaults | Swap in a factory-default scanner         | Station detects malformed frames; configuration sheet restores settings         | \[ \] Pass \[ \] Fail |                         | TC-HW-013  |

*\[Source: Track 10, page 58, Section Recovery\] \[Source: Track 15, page 21-23, Section Failure modes\] \[Source: Track 25, page 2-3, Section C6\]*

Track 10 explains why readiness cannot be inferred from silence: a keyboard-mode scanner looks the same unplugged as idle *\[Source: Track 10, page 1, Section Executive summary\]*. Track 13's requirement to show 'scanner unavailable' within 5 s needs VCP/Web Serial or an agent; in keyboard mode the honest 'last scan received' rule applies (DEC-003) *\[Source: Track 13, page 48, Section Handoff\]*.

# 9. Phase F: physical fit for children

| **ID** | **Check**           | **Steps**                                                                     | **Expected result**                                                                        | **Result**            | **Evidence / initials** | **Ref**    |
|--------|---------------------|-------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------|-----------------------|-------------------------|------------|
| F1     | Height              | Mount at a trial height; youngest and oldest test participants present a code | Comfortable within 510-915 mm (Track 13) or the counter height Track 5 suggests (65-75 cm) | \[ \] Pass \[ \] Fail |                         | HW-007     |
| F2     | Beep and light      | Scan with the decoder beep on, then off                                       | Beep disabled or neutral; the hardware light is not taken as success                       | \[ \] Pass \[ \] Fail |                         | TC-CHD-003 |
| F3     | Laser class         | Check the label                                                               | Class 1 preferred; window not facing children's eyes                                       | \[ \] Pass \[ \] Fail |                         | HW-010     |
| F4     | Cables              | Inspect routing                                                               | Rear-routed, strain-relieved, out of reach                                                 | \[ \] Pass \[ \] Fail |                         | HW-008     |
| F5     | Glare and acoustics | Check at the station position                                                 | Screen readable; tones audible                                                             | \[ \] Pass \[ \] Fail |                         | HW-006     |

*\[Source: Track 13, page 36-38, Section AC-10\] \[Source: Track 5, page 34-35, Section Placement\] \[Source: Track 3, page 17, Section Physical hazards\]*

# 10. Metrics and pass criteria

| **Metric**             | **Definition**                              | **Pass criterion**                                                      |
|------------------------|---------------------------------------------|-------------------------------------------------------------------------|
| First-pass success     | Reads on first presentation / presentations | Recorded; BKL sets threshold after baseline (REL-006 candidate \>= 98%) |
| Misreads               | Wrong value accepted                        | Zero on clean samples                                                   |
| Unrecoverable failures | Samples never read                          | Listed; decide carrier or reprint                                       |
| Scan-to-screen latency | Median ms from video                        | Within NFR-001 / NFR-002                                                |
| Duplicate trigger rate | Extra events per held or repeated scan      | Zero attendance duplicates                                              |
| Reconnection recovery  | Mean seconds to work after replug           | Recorded                                                                |
| Staff assistance       | Share of scans needing staff                | Recorded for the pilot                                                  |

*\[Source: Track 5, page 30, Section Pilot protocol\] \[Source: Track 15, page 29-30, Section Bench test\] \[Source: Track 20, page 35-45, Section NFR register\]*

# 11. Procurement acceptance

| **ID** | **Check**                                    | **Steps**                                                             | **Expected result**                                                                              | **Result**            | **Evidence / initials** | **Ref** |
|--------|----------------------------------------------|-----------------------------------------------------------------------|--------------------------------------------------------------------------------------------------|-----------------------|-------------------------|---------|
| G1     | Reads all approved samples including damaged | Run C1-C5 on the purchase unit                                        | Matches bench results                                                                            | \[ \] Pass \[ \] Fail |                         | HW-012  |
| G2     | Configurable                                 | Check prefix, suffix, inter-key delay, same-symbol timeout, batch off | All settable and saved                                                                           | \[ \] Pass \[ \] Fail |                         | HW-002  |
| G3     | Presentation mode at child height            | Mount on the stand                                                    | Hands-free read                                                                                  | \[ \] Pass \[ \] Fail |                         | HW-001  |
| G4     | Warranty documented                          | Read the supplier's terms                                             | Warranty in writing; budget models often lack it                                                 | \[ \] Pass \[ \] Fail |                         | HW-012  |
| G5     | Two local suppliers                          | Check stock                                                           | At least 2 Bangladesh suppliers with warranty                                                    | \[ \] Pass \[ \] Fail |                         | HW-004  |
| G6     | VAT and price                                | Check quote                                                           | VAT included; 'Ex Tax' listings adjusted                                                         | \[ \] Pass \[ \] Fail |                         | OQ-051  |
| G7     | Spares                                       | Plan                                                                  | Spare pool (10-20% in Dhaka, or one per small group of centers) with printed configuration sheet | \[ \] Pass \[ \] Fail |                         | HW-004  |

*\[Source: Track 5, page 34-35, Section Decisions\] \[Source: Track 15, page 29-30, Section Pilot plan\] \[Source: Track 22, page 20-22, Section Fallback\]*

# 12. Approved configuration record

| **Model and firmware**               |     |
|--------------------------------------|-----|
| **Interface mode**                   |     |
| **Prefix / suffix**                  |     |
| **Keyboard country**                 |     |
| **Same-symbol timeout**              |     |
| **Beep setting**                     |     |
| **PC model and OS**                  |     |
| **Browser and version**              |     |
| **Configuration barcodes stored at** |     |
| **Bench run IDs**                    |     |
| **Approved by (QA lead, BKL IT)**    |     |

The record and its configuration barcodes are stored so a replacement scanner can be configured without code change (NFR-090) *\[Source: Track 21, page 16-18, Section Hardware testing\]*.

| **Role**              | **Name** | **Organisation** | **Decision (approve / approve with conditions / reject)** | **Conditions or waivers** | **Signature** | **Date** |
|-----------------------|----------|------------------|-----------------------------------------------------------|---------------------------|---------------|----------|
| Nimikh QA lead        |          |                  |                                                           |                           |               |          |
| BKL IT representative |          |                  |                                                           |                           |               |          |

*G2 hardware validated \[Source: Track 21, page 40-42, Section Release gates\]*

# 13. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                                                                  | **Priority** | **Owner** | **Due**                    |
|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|----------------------------|
| OQ-001 | What machine-readable code, if any, is printed on BKL Math and English worksheets: symbology, content, who prints it, and does it identify the student or only the worksheet? | Critical     | BKL       | Phase 0 (discovery week 1) |
| OQ-002 | May BKL and the system read and store the worksheet code, and may BKL add a code or issue student cards without Kumon Institute approval?                                     | Critical     | BKL       | Phase 0                    |
| OQ-003 | Do children take worksheets home; can a code be lost, copied or shared; does the student hold the same item when leaving?                                                     | Critical     | BKL       | Phase 0                    |
| OQ-007 | Is a live 'scanner connected' light mandatory, or is 'last scan received' plus a daily test card acceptable?                                                                  | High         | BKL       | Phase 0                    |
| OQ-025 | Who buys scanners, UPS and spares (BKL or franchisee), and what budget per center applies?                                                                                    | High         | BKL       | Before contract            |
| OQ-039 | If student cards or labels are needed, who prints, attaches and reissues them?                                                                                                | High         | BKL       | Phase 0                    |

**Related documents:** BKL-DOC-016 Scanner and Hardware Integration Specification; BKL-DOC-035 Test Environment and Test Data Management Plan; BKL-DOC-044 Offline, Network, Power-Loss and Restart Resilience Test Plan; BKL-DOC-029 Internal Cost Model and Bill of Quantities (BOQ).

# References

| **Source** | **Title**                                                                                          | **Pages cited**          | **Sections cited**                                                                      |
|------------|----------------------------------------------------------------------------------------------------|--------------------------|-----------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                       | 2 Phase one scope                                                                       |
| Track 3    | Child-Centric UX, Accessibility and Safeguarding Research (Claude, 1 Dec 2026, 43 pp)              | 17                       | Physical hazards                                                                        |
| Track 5    | Bangladesh Hardware, Scanner and Peripheral Research (Gemini, Prices verified 1 Dec 2026, 35 pp)   | 1, 23, 30, 23-24, 34-35  | Identifier; Prices; Pilot protocol; Executive summary; OS hazards; Placement; Decisions |
| Track 10   | Exception, Edge-Case and Failure-Mode Research (Claude, 1 Dec 2026, 60 pp)                         | 1, 58, 59-60             | D-01; Recovery; Executive summary                                                       |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 48, 36-38                | Handoff; AC-10                                                                          |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 3-4, 21-23, 25-26, 29-30 | Identifier; Pilot plan; Bangladesh; Validation; Bench test; Failure modes               |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 12-13                    | Identifier patterns                                                                     |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 8-10, 35-45         | Executive summary; Scanner facts; NFR register                                          |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 16-18, 40-42, 45-47      | Hardware testing; HIL bench; HW-01 to HW-16; Release gates                              |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 12-13, 20-22, 28-29      | Bangladesh; Scanner monitoring; Fallback                                                |
| Track 24   | Commercial Feasibility, Cost and Proposal Strategy (Claude, 1 Dec 2026 (prices checked), 48 pp)    | 11-14                    | Price table                                                                             |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4, 2-3                   | 6 Rules for the documents; B1; C6; 5 Open items                                         |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                            | **Source**                         |
|-------------------------------------|---------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                       | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                        | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                    | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                     | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                         | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                 | Brief Part 7; Track 9 p.3-6        |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                  | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                     | Brief Part 7; Track 7 CF-01        |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001). | Track 25 B1; Track 15 p.3-4        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                        | Track 9 p.24-26                    |
| Debounce                            | Capture-side suppression of the same code at the same station within about 2 seconds (provisional).                       | Track 9 BR-ATT-016; Track 25 s.3   |
| Virtual COM (VCP/CDC) mode          | Scanner mode that presents a serial port; with Web Serial in Chrome/Edge the app sees connect and disconnect events.      | Track 15 p.16-18; Track 25 C6      |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                               | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).        | Track 22 p.34 (NIST)               |
| Franchisee / owner-instructor       | Owner who runs a franchised center day to day and usually acts as instructor.                                             | Track 23 p.3; Track 8 p.2          |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.             | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                          | Track 16 p.17                      |
