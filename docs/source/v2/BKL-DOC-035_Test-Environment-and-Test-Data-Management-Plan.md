<!-- SOURCE: BKL-DOC-035_Test-Environment-and-Test-Data-Management-Plan.docx | Drive ID: 15mH6j_aZm1j0KIJSuf6T-byfguGkbxEq | Link: https://drive.google.com/file/d/15mH6j_aZm1j0KIJSuf6T-byfguGkbxEq/view | Converted: mechanical (pandoc) -->

**BKL STUDENT ATTENDANCE SYSTEM**

**Test Environment and Test Data Management Plan**

BKL-DOC-035

*Specifies test environments, hardware bench, scanner configurations, accounts and synthetic data handling.*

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

| Document ID                        | BKL-DOC-035                                                                                                                                                  |
|------------------------------------|--------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Title                              | Test Environment and Test Data Management Plan                                                                                                               |
| Version                            | 1.0                                                                                                                                                          |
| Status                             | Issued for BKL review                                                                                                                                        |
| Prepared by                        | Nimikh (founder: Mohiuddin)                                                                                                                                  |
| Prepared for                       | BRAC Kumon Limited (BKL)                                                                                                                                     |
| Project                            | BKL Student Attendance System                                                                                                                                |
| Date                               | 1 December 2026                                                                                                                                              |
| Document owner (role)              | Nimikh QA Lead and DevOps Engineer                                                                                                                           |
| Intended audience                  | Nimikh QA and DevOps                                                                                                                                         |
| Confidentiality                    | Confidential - BKL and Nimikh                                                                                                                                |
| Approval status                    | Not yet approved by BKL                                                                                                                                      |
| Research tracks (required mapping) | Track 5, Track 6, Track 8, Track 15, Track 16, Track 17, Track 19, Track 20, Track 21, Track 25. Track 25 (audit) overrides Tracks 1-24 where they conflict. |
| Related documents                  | BKL-DOC-020, BKL-DOC-021, BKL-DOC-022, BKL-DOC-034, BKL-DOC-036, BKL-DOC-043, BKL-DOC-044, BKL-DOC-046, BKL-DOC-050                                          |
| File names                         | BKL-DOC-035_Test-Environment-and-Test-Data-Management-Plan.docx and BKL-DOC-035_Test-Environment-and-Test-Data-Management-Plan.pdf                           |

## Revision history

| **Version** | **Date**        | **Change**                                                                                                          | **Author** |
|-------------|-----------------|---------------------------------------------------------------------------------------------------------------------|------------|
| 1.0         | 1 December 2026 | Initial issue of the v2 documentation set, written from scratch from research Tracks 1-25 (Track 25 audit applied). | Nimikh     |

## Approval

| **Approval role**     | **Person or role**                 | **Status**                          |
|-----------------------|------------------------------------|-------------------------------------|
| Nimikh document owner | Nimikh QA Lead and DevOps Engineer | Prepared - internal review complete |
| Nimikh founder        | Mohiuddin                          | Pending sign-off                    |
| BKL approver          | Named by BKL                       | Not yet approved by BKL             |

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

**2. Environments**

**3. Hardware-in-the-loop bench**

**4. Scanner configurations under test**

**5. Workstation and browser configurations**

**6. Network and power simulation**

**7. Test accounts**

**8. Test data sets**

**9. Worksheet samples**

**10. Data preparation**

**11. Anonymisation rules**

**12. Access control**

**13. Reset and refresh**

**14. Retention and disposal**

**15. Environment readiness checklist**

**16. Open questions affecting this document**

**References**

**Glossary**

# 1. Purpose, scope and how to read this document

**Purpose.** Specifies test environments, hardware bench, scanner configurations, accounts and synthetic data handling. This document is part of the BKL Documentation Set v2, written from scratch from the 25 research tracks; Track 25 (Master Research Audit) overrides Tracks 1-24 wherever they conflict *\[Source: Track 25, page 4, Section 6 Rules for the documents\]*.

**Scope.** The environments, hardware bench, scanner and workstation configurations, test accounts and test data used for testing; how data is prepared, accessed, reset, retained and disposed of; and the privacy rules that keep real children's data out of testing. Hardware models are candidates for testing, not purchase recommendations, until the bench test (DOC-043) passes.

**Audience.** Nimikh QA and DevOps. **Owner role.** Nimikh QA Lead and DevOps Engineer.

| **Category**         | **How it is used in this document**                                                                                                                                              |
|----------------------|----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL-confirmed        | Stated in BKL's requirement (the brief). Example: standalone in phase one with no IMS connection *\[Source: BKL brief (Nimikh master brief Part 1), Section 2 Phase one scope\]* |
| Research-recommended | Supported by the tracks and proposed by Nimikh; needs BKL approval before it becomes a requirement.                                                                              |
| Assumption           | Unapproved premise used for planning; listed with an owner and validation step in DOC-030.                                                                                       |
| Provisional          | A number (window, target, threshold) used for design and testing until BKL or pilot data confirms it *\[Source: Track 20, page 1-2, Section Executive summary\]*.                |

# 2. Environments

| **Environment** | **Purpose**                                                                           | **Data allowed**                                                       | **Who has access**                       | **Reset**                                               |
|-----------------|---------------------------------------------------------------------------------------|------------------------------------------------------------------------|------------------------------------------|---------------------------------------------------------|
| DEV             | Developer work                                                                        | Generated fixtures only                                                | Nimikh developers                        | Any time                                                |
| CI              | Automated build, unit, contract and core regression tests                             | Generated, reset every run                                             | Pipeline only                            | Every run                                               |
| QA              | Integration, end-to-end, security and accessibility testing                           | Synthetic data sets D-1 to D-4                                         | Nimikh QA and developers                 | Each test cycle                                         |
| HIL bench       | Hardware-in-the-loop with real scanners, PCs, power and network faults                | Synthetic roster; physical worksheet samples (see 'Worksheet samples') | Nimikh QA; BKL IT observer               | Each bench session                                      |
| Staging         | Release rehearsal, migration and rollback rehearsal, UAT round one, performance tests | Generated or irreversibly anonymised; never production copies          | Nimikh; BKL UAT testers                  | Before each release rehearsal                           |
| Pilot           | Real use at pilot centers under BKL rules                                             | Real data under consent and the DPA                                    | Named BKL staff; Nimikh support (logged) | Never reset; test records cleared or marked at handover |
| Production      | Live service                                                                          | Real data                                                              | Named BKL staff; Nimikh by break-glass   | Never                                                   |

*\[Source: Track 21, page 45-47, Section Environments\] \[Source: Track 22, page 4-5, Section 4 Environments\]*

Track 22 recommends one production deployment with a pilot release channel (feature flag) rather than a separate pilot stack; each environment has its own database, storage bucket, domain and credentials, and configuration lives in environment variables with secrets in a secret manager *\[Source: Track 22, page 4-5, Section Environments, secrets\]*. Track 16 sets development and staging on synthetic data only *\[Source: Track 16, page 21-22, Section Hosting and environments\]*. Staging should match production's database size class so that performance results transfer (DOC-039).

# 3. Hardware-in-the-loop bench

Keyboard-mode scanners cannot be proven in an emulator: keyboard layout, Caps Lock and focus-stealing pop-ups only show up on real hardware *\[Source: Track 21, page 1-2, Section Executive summary\]*. The bench therefore uses real devices.

| **Item**         | **Quantity** | **Specification**                                                                                                 | **Source**                                                                                                   |
|------------------|--------------|-------------------------------------------------------------------------------------------------------------------|--------------------------------------------------------------------------------------------------------------|
| Scanners         | 2-3          | Corded 2D area imagers, at least one hands-free presentation model; one budget model for comparison               | *\[Source: Track 21, page 45-47, Section HIL bench\]* *\[Source: Track 15, page 29-30, Section Bench test\]* |
| Center-class PCs | 2            | The most common and the weakest PC found in the site survey; Windows 11 (Windows 10 only if centers still run it) | *\[Source: Track 21, page 27-28, Section Compatibility\]*                                                    |
| Power control    | 1 set        | Switched power strip or smart plug for repeatable power cuts; a UPS for with/without comparisons                  | *\[Source: Track 21, page 21-23, Section Failure tests\]*                                                    |
| USB hub          | 1            | For disconnect and hub tests                                                                                      | *\[Source: Track 21, page 16-18, Section HW-01 to HW-16\]*                                                   |
| Router           | 1            | Throttleable (1 Mbps, 120 ms) and switchable for internet loss                                                    | *\[Source: Track 21, page 21-23, Section FR-01 to FR-17\]*                                                   |
| Worksheet set    | At least 50  | Real worksheets across levels and print batches, including damaged and photocopied copies                         | *\[Source: Track 21, page 16-18, Section Hardware testing\]*                                                 |
| Camera           | 1            | 30 frames per second to time scan-to-confirmation and record power-cut evidence                                   | *\[Source: Track 21, page 26-27, Section Performance\]*                                                      |
| Lux meter        | 1            | To record lighting conditions (low light during load shedding, sunlight, LED glare)                               | *\[Source: Track 21, page 45-47, Section HIL bench\]*                                                        |

# 4. Scanner configurations under test

The baseline (Tier 1) configuration is a corded 2D imager on a stand in presentation mode, keyboard (HID) output with a fixed keyboard country, a unique prefix, an Enter suffix, a short inter-key delay, the same-symbol timeout set, and batch mode off; Web Serial status over a virtual COM port is Tier 2 and is tested on Chrome and Edge; a local bridge is Tier 3 and only if triggered *\[Source: Track 15, page 28-29, Section Tiers 1-3\]*. Track 5 recommends a virtual COM (VCP) default where drivers and admin rights allow, with HID plus prefix and Enter as fallback, and notes that Bangla input methods (Avro, Bijoy) can corrupt keyboard-mode input *\[Source: Track 5, page 23-24, Section OS and hazards\]*. An Enter suffix is required and the decoder beep must not be read as success *\[Source: Track 20, page 8-10, Section Scanner facts\]* *\[Source: Track 13, page 36-38, Section AC-10\]*.

| **Config ID** | **Interface**         | **Output settings**                                                                               | **Purpose**                                           |
|---------------|-----------------------|---------------------------------------------------------------------------------------------------|-------------------------------------------------------|
| SC-1          | USB HID keyboard      | US layout, prefix, Enter suffix, inter-key delay, same-symbol timeout ~1.5 s, beep neutral or off | Baseline (Tier 1)                                     |
| SC-2          | USB HID keyboard      | As SC-1 with Bangla input method active on the PC                                                 | Keyboard-layout risk (TC-HW-008)                      |
| SC-3          | USB virtual COM (CDC) | Web Serial in Chrome/Edge; same prefix and suffix                                                 | Tier 2 status (HW-017)                                |
| SC-4          | USB HID keyboard      | Factory defaults (no prefix, beep on)                                                             | Negative test: what a mis-configured replacement does |

*Same-symbol timeout about 1.5 s: \[Source: Track 13, page 48, Section Handoff\]; Zebra default 0.5 s, range 0.0-9.9 s \[Source: Track 15, page 19-21, Section Layers\]*

Each tested configuration is recorded (model, firmware, interface mode, suffix, keyboard country, PC, OS, browser) and its configuration barcodes are stored with the approved-configuration record *\[Source: Track 21, page 16-18, Section Hardware testing\]*. Candidate models and local prices are listed in DOC-043; none is a quotation.

# 5. Workstation and browser configurations

| **Item**          | **Tested configurations**                                                                            | **Source**                                                       |
|-------------------|------------------------------------------------------------------------------------------------------|------------------------------------------------------------------|
| Station OS        | Windows 11; Windows 10 only with paid extended security updates (free updates ended 14 October 2025) | *\[Source: Track 20, page 27-28, Section Compatibility\]*        |
| Browser           | Current and previous Chrome and Edge; Firefox best effort; no private windows                        | *\[Source: Track 20, page 27-28, Section Compatibility matrix\]* |
| Screens           | 1366x768 and 1920x1080; touch where present; station 1024x768 minimum                                | *\[Source: Track 21, page 27-28, Section Compatibility\]*        |
| USB               | USB 2.0 and 3.x, front and rear ports, through a hub                                                 | *\[Source: Track 21, page 27-28, Section Compatibility\]*        |
| Keyboard layouts  | US, UK, Bangla input methods                                                                         | *\[Source: Track 21, page 16-18, Section HW-01 to HW-16\]*       |
| Network           | Wired, Wi-Fi, mobile hotspot at 1 Mbps, offline                                                      | *\[Source: Track 20, page 27-28, Section Compatibility matrix\]* |
| Regional settings | Asia/Dhaka time zone; Bangla conjunct rendering                                                      | *\[Source: Track 21, page 27-28, Section Compatibility\]*        |

Pairwise combination keeps the matrix small; the full hardware set runs on the most common and the weakest configuration *\[Source: Track 21, page 27-28, Section Compatibility\]*. Windows held 69.25% of Bangladesh desktop traffic and Windows 11 73.61% versus Windows 10 25.2% in June 2026 (Statcounter, via Track 15), which supports testing both *\[Source: Track 15, page 25-26, Section Bangladesh\]*.

# 6. Network and power simulation

Fault injection reproduces Bangladesh conditions: national load shedding averaged 3.7 hours a day in late April 2026 and rural areas saw much longer cuts; a 2024 shutdown cut internet for about five days; the SMW-5 cable repair in April 2026 caused up to 80 hours of slow or partial service *\[Source: Track 20, page 1-2, Section Hidden constraints\]* *\[Source: Track 21, page 21-23, Section Failure tests\]*. Track 6 describes suburban last-mile fiber as vulnerable and recommends a 4G backup link or dual-WAN router where the budget allows *\[Source: Track 6, page 2, Section Connectivity\]*. The bench therefore needs: power off at the wall (with and without UPS), router unplugged for 2 hours, throttled 1 Mbps / 120 ms links, interrupted synchronization, and a wrong system clock (DOC-044).

# 7. Test accounts

| **Account**         | **Role**                                  | **Center**            | **MFA**                                    | **Purpose**                               |
|---------------------|-------------------------------------------|-----------------------|--------------------------------------------|-------------------------------------------|
| stn-c01-01 (device) | Scanning Station                          | C-01                  | Device credential                          | Scan submission; credential-scope tests   |
| staff-c01-a         | Center Staff (Assistant)                  | C-01                  | Optional                                   | Today screen, manual check-in, limits     |
| lead-c01            | Center Lead (Instructor / Center Manager) | C-01                  | Required for exports and older corrections | Corrections, approvals, exports           |
| lead-c02            | Center Lead                               | C-02                  | As above                                   | Cross-center isolation tests              |
| hqv-01              | HQ Viewer                                 | C-01, C-02 aggregates | Recommended                                | Aggregate-only checks                     |
| hqa-01              | HQ Administrator                          | All                   | Required                                   | Users, roles, centers, imports            |
| tech-01             | Technical Administrator (Nimikh)          | None by default       | Required                                   | Break-glass tests                         |
| aud-01              | Auditor                                   | All (read-only)       | Required                                   | Audit log export only                     |
| staff-c01-x         | Center Staff, deactivated                 | C-01                  | \-                                         | Session ends within 1 minute (TC-SEC-007) |

*Roles are the seven provisional roles \[Source: Track 19, page 19-20, Section Role matrix\]*

Test passwords and MFA seeds live in the team's secret manager, never in test scripts or documents *\[Source: Track 22, page 4-5, Section Secrets\]*.

# 8. Test data sets

| **Set** | **Content**                                                                                                                                    | **Used by**                        |
|---------|------------------------------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| S-1001  | One synthetic student (display name 'Rina'), Active, home center C-01, code TEST-QR-1001; S-1002 onward as tests need                          | Rule, correction and station tests |
| D-1     | Two synthetic centers (C-01, C-02), synthetic students with test codes, one station per center, one account per role                           | Integration                        |
| D-2     | D-1 plus a scripted day of scans per center (arrivals, departures, repeats, unknown codes)                                                     | End-to-end, HIL                    |
| D-3     | Staging copy loaded with D-2, including ledger entries and the audit hash chain                                                                | Backup and restore                 |
| D-4     | Accounts for every role at two centers, revoked and unknown codes, export samples containing =, +, -, @                                        | Security                           |
| D-5     | Import files: valid .xlsx and CSV UTF-8; Excel 'CSV' with '?' replacement characters; duplicates; missing required fields; 500-row preview set | Import (DOC-046)                   |
| D-6     | Volume set generated from the illustrative scenarios (pilot, medium, large) for three years of history                                         | Performance (DOC-039)              |

*\[Source: Track 21, page 23-26, Section Test data synthetic only\] \[Source: Track 8, page 15-16, Section Bangla encoding\] \[Source: Track 17, page 38-39, Section Volumes\]*

Synthetic names include Bangla and English scripts and conjunct-heavy Bangla names so that rendering and search are tested; they are invented for testing and must not match real students. Codes use a test format (TEST-QR-nnnn) and a reserved test-card code that never creates attendance (FR-010) *\[Source: Track 22, page 12-13, Section Scanner monitoring\]*. Staging data is generated or irreversibly anonymised *\[Source: Track 22, page 4-5, Section 4 Environments\]*; production data is never copied into test *\[Source: Track 19, page 31-32, Section No production data in test\]*.

# 9. Worksheet samples

The bench needs real BKL worksheets: Track 5 found no public evidence that worksheets carry a student identifier, only level and page designations, so physical samples decide the scanner and identity design *\[Source: Track 5, page 1, Section Identifier\]*. If a sample carries a student-specific code, it is personal data: samples are logged on receipt, kept locked, used only on the bench, and returned to BKL or destroyed with a signed record after G2 (Nimikh recommendation; BKL to confirm handling, OQ-002).

# 10. Data preparation

- Generators create D-1 to D-6 from scripts kept in the repository, so every run starts from the same state.

- An injectable clock lets tests cross midnight, AB Report month-end and clock-drift boundaries without waiting *\[Source: Track 21, page 45-47, Section Environments\]*.

- Import tests use the BKL template defined in DOC-046 with the Track 8 minimum fields *\[Source: Track 8, page 6-7, Section Mandatory items\]*.

- Volume data follows the Track 17 illustrative assumptions (2 visits per student per week, 2.5 raw scans per visit) and Track 25's sizing for at least 50 centers *\[Source: Track 17, page 38-39, Section Volumes\]* *\[Source: Track 25, page 2-3, Section C3 Size\]*.

# 11. Anonymisation rules

If BKL shares a sample export (OQ-026), it is used only to design the import template and is anonymised before entering any Nimikh environment: names replaced, BKL numbers replaced with random values, centers mapped to codes, and the mapping discarded so it cannot be reversed *\[Source: Track 8, page 15-16, Section Import\]* *\[Source: Track 22, page 4-5, Section 4 Environments\]*. Anonymised files are treated as confidential and deleted after template design.

# 12. Access control

- Named accounts only; MFA on cloud consoles and on HQ Administrator and Technical Administrator accounts *\[Source: Track 19, page 39-42, Section MVP controls\]*.

- At most two named holders for each production secret; secrets rotated when a holder leaves and yearly *\[Source: Track 22, page 4-5, Section Secrets\]*.

- Pilot and production access by Nimikh is break-glass, time-limited and logged (FR-077).

# 13. Reset and refresh

| **Environment** | **Reset trigger**             | **Method**                                                                                                                                            |
|-----------------|-------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------|
| CI              | Every pipeline run            | Recreate database from migrations and generators                                                                                                      |
| QA              | Start of each test cycle      | Restore D-1 to D-4 snapshot                                                                                                                           |
| HIL bench       | Start of each bench session   | Clear station queue (after recording counts); reload roster                                                                                           |
| Staging         | Before each release rehearsal | Restore from the previous release's backup, then migrate (rehearses migration and rollback)                                                           |
| Pilot           | Never                         | Commissioning test records are cleared or marked as test before go-live *\[Source: Track 23, page 25-26, Section 12 Installation and commissioning\]* |

# 14. Retention and disposal

| **Item**                        | **Retention (proposal)**                                                | **Disposal**                                                                          |
|---------------------------------|-------------------------------------------------------------------------|---------------------------------------------------------------------------------------|
| Test results, RTM, gate records | For the life of the contract                                            | Archived with the release                                                             |
| Usability videos of children    | Only with guardian agreement; deleted on the date stated in the consent | Secure deletion, recorded *\[Source: Track 21, page 11-14, Section Child-facing QA\]* |
| Observation notes               | Participant codes only (for example C-07, age band), never names        | With the study records                                                                |
| Worksheet samples               | Until G2                                                                | Returned or destroyed with a record                                                   |
| Anonymised sample exports       | Until the import template is approved                                   | Deleted                                                                               |

*Proposed - awaiting BKL approval*

# 15. Environment readiness checklist

| **ID** | **Check**                  | **Steps**                                         | **Expected result**                                      | **Result**            | **Evidence / initials** | **Ref**    |
|--------|----------------------------|---------------------------------------------------|----------------------------------------------------------|-----------------------|-------------------------|------------|
| ENV-01 | QA seeded                  | Run the seed scripts                              | D-1 to D-4 present; counts match the manifest            | \[ \] Pass \[ \] Fail |                         | DOC-021    |
| ENV-02 | Staging matches production | Compare versions, schema and size class           | Same release candidate and schema; size class documented | \[ \] Pass \[ \] Fail |                         | OPS-001    |
| ENV-03 | Bench assembled            | Check the bench list                              | All items present; scanners in SC-1 to SC-4              | \[ \] Pass \[ \] Fail |                         | TEST-005   |
| ENV-04 | Clock control              | Shift the injectable clock                        | Time moves; audit time stays server time                 | \[ \] Pass \[ \] Fail |                         | FR-028     |
| ENV-05 | No production data         | Scan staging and QA for real names or BKL numbers | None found                                               | \[ \] Pass \[ \] Fail |                         | SEC-042    |
| ENV-06 | Accounts                   | Sign in with each test account                    | Each role sees only its scope                            | \[ \] Pass \[ \] Fail |                         | TC-SEC-001 |
| ENV-07 | Fault tools                | Toggle power and router; throttle                 | Faults reproducible                                      | \[ \] Pass \[ \] Fail |                         | DOC-044    |

*Run before each test cycle \[Source: Track 21, page 45-47, Section Environments\]*

# 16. Open questions affecting this document

These questions are tracked in DOC-030 and asked in DOC-032. Until BKL answers, the related items in this document stay provisional *\[Source: Track 25, page 4, Section 5 Open items\]*.

| **ID** | **Question**                                                                                                                                                                  | **Priority** | **Owner** | **Due**                    |
|--------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|--------------|-----------|----------------------------|
| OQ-001 | What machine-readable code, if any, is printed on BKL Math and English worksheets: symbology, content, who prints it, and does it identify the student or only the worksheet? | Critical     | BKL       | Phase 0 (discovery week 1) |
| OQ-002 | May BKL and the system read and store the worksheet code, and may BKL add a code or issue student cards without Kumon Institute approval?                                     | Critical     | BKL       | Phase 0                    |
| OQ-023 | What computers do centers have (OS, age, browser, free USB ports, admin rights, ownership)?                                                                                   | High         | BKL       | Phase 0                    |
| OQ-024 | What internet connection and power backup does each center have (ISP, outages, backup link, IPS/UPS/generator)?                                                               | High         | BKL       | Phase 0                    |
| OQ-026 | Where will the first student list come from (IMS export or spreadsheet), and can BKL share an anonymised sample?                                                              | High         | BKL       | Phase 0                    |

**Related documents:** BKL-DOC-020 QA Strategy and Test Plan; BKL-DOC-021 Test Case Catalogue and Requirements Traceability Matrix; BKL-DOC-043 Scanner Hardware Bench-Test Protocol; BKL-DOC-044 Offline, Network, Power-Loss and Restart Resilience Test Plan; BKL-DOC-046 Student Data Import, Migration and Reconciliation Plan.

# References

| **Source** | **Title**                                                                                          | **Pages cited**                                      | **Sections cited**                                                                                                                                                                 |
|------------|----------------------------------------------------------------------------------------------------|------------------------------------------------------|------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| BKL brief  | Nimikh master brief, Part 1 (BKL's stated requirement)                                             | \-                                                   | 2 Phase one scope                                                                                                                                                                  |
| Track 5    | Bangladesh Hardware, Scanner and Peripheral Research (Gemini, Prices verified 1 Dec 2026, 35 pp)   | 1, 23-24                                             | OS and hazards; Identifier                                                                                                                                                         |
| Track 6    | Bangladesh Infrastructure, Hosting, Database and Compliance Research (Gemini, 31 Mar 2026, 24 pp)  | 2                                                    | Connectivity                                                                                                                                                                       |
| Track 8    | Student Information and Enrollment Lifecycle Research (Claude, 1 Dec 2026, 51 pp)                  | 6-7, 15-16                                           | Bangla encoding; Mandatory items; Import                                                                                                                                           |
| Track 13   | Student-Facing UX and Interaction Design Research (Claude, 1 Dec 2026, 50 pp)                      | 48, 36-38                                            | AC-10; Handoff                                                                                                                                                                     |
| Track 15   | Scanner and Device Integration Research (Claude, 1 Dec 2026, 40 pp)                                | 19-21, 25-26, 28-29, 29-30                           | Bench test; Tiers 1-3; Layers; Bangladesh                                                                                                                                          |
| Track 16   | System Architecture and Deployment Research (Claude, 1 Dec 2026, 38 pp)                            | 21-22                                                | Hosting and environments                                                                                                                                                           |
| Track 17   | Database, Data Architecture and Attendance Integrity Research (Claude, 1 Dec 2026, 58 pp)          | 38-39                                                | Volumes                                                                                                                                                                            |
| Track 19   | Security, Privacy and Threat-Model Research (Claude, 1 Dec 2026, 55 pp)                            | 19-20, 31-32, 39-42                                  | Role matrix; No production data in test; MVP controls                                                                                                                              |
| Track 20   | Non-Functional Requirements and Reliability Research (Claude, 1 Dec 2026, 57 pp)                   | 1-2, 8-10, 27-28                                     | Executive summary; Scanner facts; Compatibility; Compatibility matrix; Hidden constraints                                                                                          |
| Track 21   | QA, Testing and Product Validation Research (Claude, 1 Dec 2026, 57 pp)                            | 1-2, 11-14, 16-18, 21-23, 23-26, 26-27, 27-28, 45-47 | Environments; Executive summary; HIL bench; Compatibility; Failure tests; HW-01 to HW-16; FR-01 to FR-17; Hardware testing; Performance; Test data synthetic only; Child-facing QA |
| Track 22   | DevOps, Monitoring, Backup and Support Research (Claude, 1 Dec 2026, 40 pp)                        | 4-5, 12-13                                           | 4 Environments; Environments, secrets; Secrets; Scanner monitoring                                                                                                                 |
| Track 23   | Pilot, Rollout and Change-Management Research (Claude, 1 Dec 2026, 56 pp)                          | 25-26                                                | 12 Installation and commissioning                                                                                                                                                  |
| Track 25   | Master Research Audit, Conflict Resolution and Updated Fact Corrections (Claude, 1 Dec 2026, 5 pp) | 4, 2-3                                               | 6 Rules for the documents; C3 Size; 5 Open items                                                                                                                                   |

Research tracks are held in the project's Google Drive folder 'research files'. Track 25 (Master Research Audit) takes precedence over Tracks 1-24 where they conflict; the conflict resolutions applied in this set are listed in DOC-030 and BKL-QA-001.

# Glossary

| **Term**                            | **Definition**                                                                                                            | **Source**                         |
|-------------------------------------|---------------------------------------------------------------------------------------------------------------------------|------------------------------------|
| BKL                                 | BRAC Kumon Limited.                                                                                                       | Brief Part 7                       |
| IMS                                 | BKL's existing internal student management system.                                                                        | Brief Part 7                       |
| AB Report                           | Monthly report in IMS where a center updates relevant student status information for the previous month.                  | Brief Part 7                       |
| Attendance System                   | The proposed standalone BKL Student Attendance System.                                                                    | Brief Part 7                       |
| Student                             | Child enrolled in a relevant Kumon center or program.                                                                     | Brief Part 7                       |
| Center                              | BKL/Kumon educational center. Spelled 'center' throughout (Track 25 naming rule).                                         | Brief Part 7; Track 25 s.6         |
| Check-in / Arrival                  | Validated event that starts an attendance session. 'Check-in' is the act; 'arrival' is the recorded fact.                 | Brief Part 7; Track 9 p.3-6        |
| Check-out / Departure               | Validated event that closes an attendance session.                                                                        | Brief Part 7                       |
| Scanner                             | Physical hardware used to read the worksheet identifier.                                                                  | Brief Part 7                       |
| Unknown Code                        | Identifier that cannot be matched to an eligible student record.                                                          | Brief Part 7                       |
| Standalone                          | No IMS or other BKL-system connectivity in phase one. A centrally hosted service is still standalone.                     | Brief Part 7; Track 7 CF-01        |
| Worksheet code / identifier         | The machine-readable code presented at the scanner. Its real format and meaning on BKL worksheets is unverified (OQ-001). | Track 25 B1; Track 15 p.3-4        |
| Open / Closed / Incomplete / Voided | The four session states. Incomplete = no departure by day close; Voided = cancelled by correction.                        | Track 9 p.24-26                    |
| Scanning station                    | Child-facing kiosk: a Chromium browser app in full-screen kiosk mode on a center PC with a USB scanner.                   | Track 16 p.14; Track 13 p.1        |
| Virtual COM (VCP/CDC) mode          | Scanner mode that presents a serial port; with Web Serial in Chrome/Edge the app sees connect and disconnect events.      | Track 15 p.16-18; Track 25 C6      |
| Outbox (station)                    | Durable local queue of scan events on the station, kept until the server acknowledges them.                               | Track 16 p.22-23; Track 20 p.15-17 |
| RPO / RTO                           | Recovery point objective (how much data may be lost) and recovery time objective (how long until service returns).        | Track 22 p.34 (NIST)               |
| HQ                                  | BKL head office.                                                                                                          | Track 19 p.19                      |
| Pilot                               | Gated live trial at one or more centers alongside the paper record book for at least one full calendar month.             | Track 23 p.10-11; Track 21 p.44-45 |
| SSE                                 | Server-Sent Events, the recommended live-update channel to staff screens, with polling fallback.                          | Track 16 p.17                      |
| RTM                                 | Requirements Traceability Matrix.                                                                                         | Brief Part 7                       |
