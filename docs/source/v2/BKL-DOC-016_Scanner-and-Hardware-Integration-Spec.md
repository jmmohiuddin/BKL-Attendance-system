<!-- SOURCE: BKL-DOC-016_Scanner-and-Hardware-Integration-Spec.docx | Drive ID: 1sOXGNeLeK_nFSzT2NtS_jM8IDlkk57qE | Link: https://drive.google.com/file/d/1sOXGNeLeK_nFSzT2NtS_jM8IDlkk57qE/view | Converted: mechanical (pandoc docx->gfm) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Scanner and Hardware Integration Specification**

BKL-DOC-016

*Specifies scanner category, connection protocol, readiness, parsing, configuration, placement and testing.*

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

| Document ID                        | BKL-DOC-016                                                                                                                                         |
|------------------------------------|-----------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Scanner and Hardware Integration Specification                                                                                                      |
| Version                            | 1.0                                                                                                                                                 |
| Status                             | Issued for BKL review                                                                                                                               |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                         |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                            |
| Project                            | BKL Student Attendance System                                                                                                                       |
| Date                               | 1 December 2026                                                                                                                                     |
| Document owner (role)              | Nimikh Hardware Integration Lead                                                                                                                    |
| Intended audience                  | Nimikh engineering and deployment, BKL IT                                                                                                           |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                       |
| Approval status                    | Not yet approved by BKL                                                                                                                             |
| Research tracks (required mapping) | Track 3, Track 5, Track 10, Track 13, Track 15, Track 16, Track 20, Track 22, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-011, BKL-DOC-012, BKL-DOC-022, BKL-DOC-035, BKL-DOC-043, BKL-DOC-044                                                                        |
| File names                         | BKL-DOC-016_Scanner-and-Hardware-Integration-Spec.docx and BKL-DOC-016_Scanner-and-Hardware-Integration-Spec.pdf                                    |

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

**2. Worksheet identifier assumptions**

**3. Confirmed supported code types**

**4. Scanner category**

**5. Exact model, if verified**

**6. Connection protocol**

**7. USB HID or other integration**

**8. Browser/desktop implications**

**9. Device readiness**

**10. Connection monitoring**

**11. Input parsing**

**12. Duplicate input protection**

**13. Device configuration**

**14. Workstation setup**

**15. Power requirements**

**16. Physical placement**

**17. Child accessibility**

**18. Cable safety**

**19. Failure recovery**

**20. Installation**

**21. Testing**

**22. Maintenance**

**23. Replacement**

**24. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Specifies scanner category, connection protocol, readiness, parsing, configuration, placement and testing. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** Scanner and station hardware: identifier assumptions, code types, scanner category, models, protocols, browser implications, readiness, monitoring, parsing, duplicate protection, configuration, workstation setup, power, placement, child accessibility, cable safety, recovery, installation, testing, maintenance and replacement. **No scanner has been physically tested with BKL worksheets; every compatibility statement is 'Requires validation'.**

**Audience.** Nimikh engineering and deployment, BKL IT. **Owner role.** Nimikh Hardware Integration Lead.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Worksheet identifier assumptions

No public Kumon or BKL document confirms that worksheets carry a scannable student identifier; official samples show human-readable level and page designations (for example M26a, 3A 27a) that identify curriculum sheets, not learners *\[Source: Track 5, page 1, Section Identifier\]*. Kumon students hand in completed worksheets and take new ones home, so the code may change every visit *\[Source: Track 7, page 1-2, Section Key findings\]*. This is the largest open item (B1) *\[Source: Track 25, page 4, Section B1\]*.

| **Possibility**                        | **Implication**             | **Action**                                  |
|----------------------------------------|-----------------------------|---------------------------------------------|
| 1D code (Code 128/39/ITF)              | Readable by 2D imagers too  | Configure symbology                         |
| 2D code (QR/Data Matrix)               | Needs 2D area imager        | Baseline category                           |
| Printed text only                      | OCR not suitable unattended | Issue opaque student card or label          |
| Code identifies worksheet, not student | Cannot identify the child   | Issue opaque student card or label (FR-068) |

*\[Source: Track 15, page 3-4, Section Identifier\]*

# 3. Confirmed supported code types

**None confirmed.** Supported symbologies will be enabled only after the worksheet test of at least 50 real worksheets (both programs, several levels, new and used, at least two centers) and limited to the BKL code and the test card (HW-003) *\[Source: Track 15, page 3-4, Section Validation\]* *\[Source: Track 24, page 11-14, Section 8 Scanners\]*.

# 4. Scanner category

Corded USB 2D area-imager presentation scanner on a hands-free stand; 1D lasers cannot read 2D codes; Bluetooth and 2.4 GHz rejected *\[Source: Track 5, page 34-35, Section Decisions\]* *\[Source: Track 20, page 8-10, Section Scanner facts\]*.

# 5. Exact model, if verified

| **Model (examples)**            | **Indicative price (BDT, 1 Dec 2026)** | **Role**                  | **Compatibility**                                 |
|---------------------------------|----------------------------------------|---------------------------|---------------------------------------------------|
| Zebra DS9308 (presentation)     | From 12,000                            | Recommended configuration | Requires validation                               |
| Newland NLS-FR40 (presentation) | 13,800 (1-yr warranty listed)          | Alternative               | Requires validation                               |
| Zebra DS2208 (with stand)       | 11,000                                 | Spare / alternative       | Requires validation (on Microsoft supported list) |
| Sunmi NS021 (with stand)        | 6,500                                  | Basic / pilot only        | Requires validation                               |

*Listings, not quotations; two written vendor quotes required \[Source: Track 24, page 11-14, Section Price table\] \[Source: Track 5, page 23, Section Prices\]*

# 6. Connection protocol

USB HID keyboard mode with Enter suffix is the baseline (driver-free on Windows); USB CDC/virtual-COM is optional and needs signed drivers on Windows 10/11 *\[Source: Track 5, page 23-24, Section OS\]*.

# 7. USB HID or other integration

| **Tier**     | **Integration**                                                                      | **Trigger**                                                                             |
|--------------|--------------------------------------------------------------------------------------|-----------------------------------------------------------------------------------------|
| 1 (baseline) | Keyboard wedge into the kiosk page; page-level capture; focus guard; burst detection | Always                                                                                  |
| 2            | Virtual-COM + Web Serial for connect/disconnect status                               | If BKL requires a live indicator (OQ-007) and the model supports it                     |
| 3            | Signed local bridge or agent                                                         | Frequent grant loss, non-Chromium mandate, fleet-monitoring requirement or long outages |

*\[Source: Track 15, page 28-29, Section Strategy\]*

# 8. Browser/desktop implications

A keyboard-mode scanner is invisible to a web page; Chrome WebHID refuses keyboard collections; Web Serial works only in Chromium browsers and needs a one-time port grant per PC *\[Source: Track 15, page 1-2, Section Exec\]*. Bangla input methods (Avro/Bijoy) corrupt keyboard-wedge keystrokes; the kiosk account is locked to an English layout *\[Source: Track 5, page 23-24, Section Hazards\]*.

# 9. Device readiness

<img src="media/image1.png" style="width:5.51181in;height:2.68619in" />

*Figure 1. Readiness ladder.*

| **Status**               | **Meaning**                     | **Staff wording**                                 |
|--------------------------|---------------------------------|---------------------------------------------------|
| Unknown                  | No evidence yet                 | Checking scanner                                  |
| Receiving                | Valid input seen recently       | Scan input: ready to receive. Last scan 4 min ago |
| Verified                 | Test card scanned within window | Verified by test card 2:01 PM                     |
| Degraded                 | Rising unknown/malformed input  | Scans are failing - check the code or scanner     |
| Connected / Disconnected | Web Serial mode only            | Scanner connected / disconnected                  |

*\[Source: Track 15, page 16-18, Section Health model\]*

Keyboard mode never says 'Scanner connected' *\[Source: Track 25, page 2-3, Section C6\]*.

# 10. Connection monitoring

Station heartbeat every 60 s (version, queue size, persistence); last successful and last unknown scan; daily opening self-test with a printed test code (logged as test, not attendance); silence prompt after the center's threshold during operating hours *\[Source: Track 22, page 12-13, Section Scanner monitoring\]* *\[Source: Track 16, page 14, Section Readiness states\]*.

# 11. Input parsing

1.  Buffer keystrokes until the Enter terminator; discard partial frames after a timeout and log 'partial'.

2.  Strip configured prefix/suffix; trim; apply the case rule.

3.  Validate allowed characters, minimum and maximum length, check digit if the format has one.

4.  Resolve through the staff-maintained credential table; unknown is rejected with no attendance record; rejected scans logged with masked value *\[Source: Track 15, page 19-21, Section Pipeline\]*.

5.  Fast characters followed by Enter are treated as a scan; slow typing is treated as manual entry and needs a staff login *\[Source: Track 22, page 12-13, Section Speed check\]*.

# 12. Duplicate input protection

| **Layer**    | **Mechanism**                     | **Value**                                        |
|--------------|-----------------------------------|--------------------------------------------------|
| Scanner      | Same-symbol timeout               | About 1.5 s (Zebra default 0.5 s, range 0-9.9 s) |
| Station      | Capture-side debounce             | About 2 s (provisional)                          |
| Server       | Unique event ID / Idempotency-Key | Exact                                            |
| Server rules | Arrival guard / departure guard   | 5 min / 2 min (provisional, per center)          |

*\[Source: Track 15, page 19-21, Section Layers\] \[Source: Track 25, page 3, Section Not conflicts\]*

Track 15 suggested a 60-120 s repeat window and Track 10 5-10 s; both are superseded by the Track 9 model confirmed by Track 25 (CNF-08) *\[Source: Track 10, page 59-60, Section D-01\]*.

# 13. Device configuration

| **ID** | **Title**                     | **Requirement**                                                                                                                                                                                                                                                                           | **Phase** | **Basis**            | **Related**    | **Verification**           |
|--------|-------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------|----------------------|----------------|----------------------------|
| HW-002 | Scanner configuration         | Keyboard (HID) mode with Enter suffix, optional unique prefix, same-symbol timeout about 1.5 s, batch mode off, beep disabled or neutral; virtual-COM mode where Web Serial is used. *\[Source: Track 15, page 28-29, Section Tier 1\]* *\[Source: Track 13, page 48, Section Physical\]* | P1        | Research-recommended | FR-002, FR-033 | Configuration record check |
| HW-003 | Symbologies                   | Enable only the symbologies on the BKL code and the test card. *\[Source: Track 15, page 3-4, Section Identifier\]* *\[Source: Track 20, page 8-10, Section Scanner facts\]*                                                                                                              | P1        | Research-recommended | FR-003         | Bench test                 |
| HW-011 | Keyboard layout risk          | Lock the kiosk account to an English keyboard layout or use a layout-independent mode; disable Bangla input methods on the kiosk account. *\[Source: Track 5, page 23-24, Section Bengali IME\]* *\[Source: Track 21, page 16-18, Section Keyboard layout\]*                              | P1        | Research-recommended | FR-003         | HIL test HW-08             |
| HW-013 | Approved configuration record | For each model: model, firmware, interface mode, suffix, keyboard country, PC, OS and browser; configuration barcode sheet kept. *\[Source: Track 21, page 16-18, Section Approved configuration\]* *\[Source: Track 15, page 30-33, Section SCN-26\]*                                    | P1        | Research-recommended | \-             | Document check             |
| HW-016 | Test card                     | Printed test card with a reserved test code per center. *\[Source: Track 22, page 12-13, Section Daily opening self-test\]* *\[Source: Track 21, page 16-18, Section Start-of-day test card\]*                                                                                            | P1        | Research-recommended | FR-010, FR-081 | Commissioning check        |
| HW-017 | Optional Web Serial mode      | Virtual-COM mode with Web Serial on Chrome/Edge for true connect/disconnect status; one-time port grant per PC; Requires validation per model. *\[Source: Track 15, page 16-18, Section Web Serial\]* *\[Source: Track 25, page 2-3, Section C6\]*                                        | P1        | Research-recommended | FR-080         | Bench test                 |

# 14. Workstation setup

- Windows 11 PC (Windows 10 only with paid extended updates), current Chrome or Edge, one free rear USB port, dedicated non-admin kiosk account auto-starting the kiosk URL *\[Source: Track 15, page 39, Section Workstation\]*.

- Disable USB selective suspend and sleep; avoid unpowered hubs *\[Source: Track 5, page 23-24, Section Hazards\]*.

- Persistent storage granted; private windows blocked; browser password saving disabled on the kiosk account.

- Speakers on; screen at least 1024x768 facing away from the entrance.

# 15. Power requirements

UPS for PC and router plus router/ONU mini-UPS and surge protection; size the UPS after a load survey (sum loads / power factor about 0.6 + 25-30% ageing buffer); Track 24 prices a 650VA UPS at BDT 4,300 for the Recommended configuration *\[Source: Track 5, page 24-25, Section Power\]* *\[Source: Track 24, page 11-14, Section Configurations\]*. Load shedding of 2-5 hours a day reached parts of Dhaka in 2026 *\[Source: Track 15, page 25-26, Section Bangladesh\]*.

# 16. Physical placement

Station on the entry/exit path, inside the staff line of sight, screen directly above or beside the scan point; window tilted down and shielded from glare; floor marker and poster at child eye level *\[Source: Track 3, page 8, Section Placement\]* *\[Source: Track 5, page 34-35, Section Placement\]*.

# 17. Child accessibility

Scan point within 510-915 mm from the floor (counter about 65-75 cm), tested with the youngest children and seated users; physical scan target on the stand; scanner beep disabled or neutral because children read it as success *\[Source: Track 13, page 48, Section Physical\]* *\[Source: Track 13, page 36-38, Section AC-10, AC-22\]*.

# 18. Cable safety

Connectors out of reach or covered; rear-routed strain-relieved cables; certified power supply, earthed sockets, surge protection; rounded enclosures; no small parts; Class 1 aimer preferred and the window not facing children's eyes *\[Source: Track 3, page 17, Section Physical hazards\]*.

# 19. Failure recovery

<img src="media/image2.png" style="width:5.51181in;height:2.1471in" />

*Figure 2. Fallback ladder.*

| **Failure**            | **Station behaviour**                           | **Staff action**                       | **Source**                                                |
|------------------------|-------------------------------------------------|----------------------------------------|-----------------------------------------------------------|
| Cable removed mid-scan | Partial discarded                               | Child scans again                      | *\[Source: Track 15, page 21-23, Section Failure modes\]* |
| Scanner silent         | Silence prompt                                  | Re-plug; scan test card; spare scanner | *\[Source: Track 10, page 58, Section Fallback order\]*   |
| App or browser restart | 'Scanning resumed'; outbox replays original IDs | \-                                     |                                                           |
| PC restart / power cut | Kiosk auto-start; integrity check               | Scan test card                         |                                                           |
| Scanner replaced       | Same configuration sheet                        | Re-scan config barcodes                |                                                           |
| Station unusable       | \-                                              | Staff entry, then paper sheet          | *\[Source: Track 22, page 20-22, Section Fallback\]*      |

# 20. Installation

Remote-first install by link plus a configuration sheet; on-site install about BDT 3,750 in Dhaka and BDT 7,500 elsewhere plus travel (Track 24 planning inputs); one-time enrolment code per station *\[Source: Track 24, page 24-25, Section 14 Hardware\]* *\[Source: Track 15, page 25-26, Section Remote install\]*.

# 21. Testing

Bench test (about one week, 2-3 models, real samples, 200 consecutive scans, Web Serial on Windows 10/11) then single-center and multi-center pilot; Track 5's 16-step protocol adds print-quality stress, angles, lighting, 10+ children aged 4-12+ and a 15-minute busy-center simulation *\[Source: Track 15, page 29-30, Section Pilot plan\]* *\[Source: Track 5, page 30, Section Pilot protocol\]*. Thresholds are set with BKL after the baseline *\[Source: Track 20, page 35-45, Section REL-006\]*. Protocol: DOC-043.

# 22. Maintenance

| **ID** | **Title**   | **Requirement**                                                                                                                                                                                                        | **Phase** | **Basis**            | **Related** | **Verification** |
|--------|-------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|-----------|----------------------|-------------|------------------|
| HW-019 | Maintenance | Wipe scanner window; check cables monthly; UPS load test quarterly; replace UPS batteries every 18-24 months. *\[Source: Track 5, page 26-27, Section Failure table\]* *\[Source: Track 3, page 17, Section Hygiene\]* | P1P       | Research-recommended | \-          | Maintenance log  |

# 23. Replacement

Scanner or station replaced within 30 minutes using a spare and the setup sheet, with no code change; spare pool one per 5-10 centers at HQ or per cluster; repair turnaround in Bangladesh was not found, so swap with a spare *\[Source: Track 22, page 28-29, Section Bangladesh\]* *\[Source: Track 20, page 35-45, Section CMP-004\]*.

# 24. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                                                                  | **Priority** | **Owner** | **Due**                    |
|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|----------------------------|
| OQ-001 | What machine-readable code, if any, is printed on BKL Math and English worksheets: symbology, content, who prints it, and does it identify the student or only the worksheet? | Critical     | BKL       | Phase 0 (discovery week 1) |
| OQ-002 | May BKL and the system read and store the worksheet code, and may BKL add a code or issue student cards without Kumon Institute approval?                                     | Critical     | BKL       | Phase 0                    |
| OQ-003 | Do children take worksheets home; can a code be lost, copied or shared; does the student hold the same item when leaving?                                                     | Critical     | BKL       | Phase 0                    |
| OQ-007 | Is a live 'scanner connected' light mandatory, or is 'last scan received' plus a daily test card acceptable?                                                                  | High         | BKL       | Phase 0                    |
| OQ-023 | What computers do centers have (OS, age, browser, free USB ports, admin rights, ownership)?                                                                                   | High         | BKL       | Phase 0                    |
| OQ-024 | What internet connection and power backup does each center have (ISP, outages, backup link, IPS/UPS/generator)?                                                               | High         | BKL       | Phase 0                    |
| OQ-025 | Who buys scanners, UPS and spares (BKL or franchisee), and what budget per center applies?                                                                                    | High         | BKL       | Before contract            |
| OQ-039 | If student cards or labels are needed, who prints, attaches and reissues them?                                                                                                | High         | BKL       | Phase 0                    |

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                               | **Sections cited**                                                                                                                                         |
|------------|----------------------------------------------------------------------------------------------------|---------------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                            | 2 Phase one scope                                                                                                                                          |
| Track 3    | Child-Centric UX, Accessibility and Safeguarding Research (Claude, 1 Dec 2026, 43 pp)              | 8, 17                                                         | Placement; Physical hazards; Hygiene                                                                                                                       |
| Track 5    | Bangladesh Hardware, Scanner and Peripheral Research (Gemini, Prices verified 1 Dec 2026, 35 pp)   | 1, 23, 30, 23-24, 24-25, 26-27, 34-35                         | Identifier; Decisions; Prices; OS; Hazards; Bengali IME; Power; Placement; Pilot protocol; Failure table                                                   |
| Track 7    | Requirement Gap and Assumption Analysis (Claude, 1 Dec 2026, 52 pp)                                | 1-2                                                           | Key findings                                                                                                                                               |
| Track 10   | Exception, Edge-Case and Failure-Mode Research (Claude, 1 Dec 2026, 60 pp)                         | 58, 59-60                                                     | D-01; Fallback order                                                                                                                                       |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 48, 36-38                                                     | Physical; AC-10, AC-22                                                                                                                                     |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 39, 1-2, 3-4, 16-18, 19-21, 21-23, 25-26, 28-29, 29-30, 30-33 | Identifier; Validation; Strategy; Exec; Health model; Pipeline; Layers; Tier 1; SCN-26; Web Serial; Workstation; Bangladesh; Failure modes; Remote install |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 14                                                            | Readiness states                                                                                                                                           |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 8-10, 35-45                                              | Executive summary; Scanner facts; REL-006; CMP-004                                                                                                         |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 16-18                                                         | Keyboard layout; Approved configuration; Start-of-day test card                                                                                            |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 12-13, 20-22, 28-29                                           | Scanner monitoring; Speed check; Daily opening self-test; Fallback; Bangladesh                                                                             |
| Track 24   | Commercial Feasibility, Cost and Proposal Strategy (Claude, 1 Dec 2026 (prices checked), 48 pp)    | 11-14, 24-25                                                  | 8 Scanners; Price table; Configurations; 14 Hardware                                                                                                       |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 3, 4, 2-3                                                     | 6 Rules for the documents; B1; C6; Not conflicts; 5 Open items                                                                                             |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                                                                     | **Source**                         |
|-------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                                                                | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                                                                 | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                                                             | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                                                              | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                                                                  | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                                                          | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                                                                 | Brief Part 7                       |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                                                           | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                                                              | Brief Part 7; Track 7 CF-01        |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001).                                          | Track 25 B1; Track 15 p.3-4        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                                                                 | Track 9 p.24-26                    |
| Debounce                            | Capture-side suppression of the same code at the same station within about 2 seconds (provisional).                                                                | Track 9 BR-ATT-016; Track 25 s.3   |
| Arrival guard / Departure guard     | Minimum time after an arrival before a scan can count as departure (provisional 5 min) and time after a departure in which a scan is a repeat (provisional 2 min). | Track 9 BR-ATT-007, BR-ATT-010     |
| Keyboard-wedge (HID keyboard) mode  | Scanner mode in which a scan arrives as typed characters followed by Enter; a web page cannot see whether the scanner is plugged in.                               | Track 15 p.1-2; Track 22 p.12      |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                                                                        | Track 16 p.22-23; Track 20 p.15-17 |
| Idempotency-Key                     | Request header carrying a unique key per scan so a retried request never creates a second record.                                                                  | Track 18 p.19-21; Track 17 p.31-33 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).                                                 | Track 22 p.34 (NIST)               |
| HQ                                  | BKL head office.                                                                                                                                                   | Track 19 p.19                      |
| Franchisee / owner-instructor       | Owner who runs a franchised center day to day and usually acts as instructor.                                                                                      | Track 23 p.3; Track 8 p.2          |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.                                                      | Track 23 p.10-11; Track 21 p.44-45 |
