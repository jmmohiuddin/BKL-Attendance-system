<!-- SOURCE: 05 - Bangladesh Hardware, Scanner and Peripheral Research - BKL Student Attendance System (Google Doc) | Drive ID: 1OONg66sag-mTaELVI2GlpJuntKDGzEcnG0EWHmi5bVE | Link: https://drive.google.com/file/d/1OONg66sag-mTaELVI2GlpJuntKDGzEcnG0EWHmi5bVE/view | Converted: mechanical (pandoc) -->
# **Bangladesh Hardware, Scanner, and Peripheral Research Report for BRAC Kumon Limited Attendance System**

No publicly available Kumon Institute of Education (KIE) or BRAC Kumon Limited (BKL) documentation confirms that physical Kumon worksheets carry a scannable 1D barcode, QR code, Data Matrix, PDF417, or other machine-readable student identifier

. Official Kumon Math and Reading worksheet samples display human-readable alphanumeric level and page designations (such as M26a, 3A 27a, and 5A24b), which identify curriculum sheets rather than individual learners

. Accordingly, Nimikh must obtain actual physical BKL Math and English worksheets—along with any center-printed labels, packets, or student cards—and validate their exact identifier format before selecting or purchasing any scanning hardware.

Provided that BKL worksheets either contain an undocumented machine-readable code or are paired with center-printed student labels, locally stocked 2D CMOS area-imaging scanners in Bangladesh span 2,450৳–4,700৳ for entry-level wired handhelds and 9,500৳–15,000৳ for enterprise-grade handheld and hands-free presentation units

. For unsupervised daily operation by children across BKL's 29 centers serving more than 7,000 students

, wired hands-free 2D presentation scanners (such as the Zebra DS9308 or Newland NLS-FR40) offer superior ergonomic stability and cable longevity compared with triggered handheld guns, while USB Virtual COM Port (VCP) or local desktop integration resolves the critical device-monitoring blind spots inherent to browser-based USB HID keyboard emulation

.

## **1. Executive Summary**

BRAC Kumon Limited (BKL) delivers Kumon Math and English programs across 29 learning centers in Bangladesh serving over 7,000 students, currently logging attendance manually in record books before instructors update the monthly AB Report in BKL's Inventory/Information Management System (IMS)

. Nimikh's phase-one standalone attendance system requires students to scan a worksheet-based identifier on arrival and departure, track currently present learners and stay duration, block duplicate scans, reject unknown codes, preserve correction audit trails, and retain saved records across computer restarts.

Three hardware engineering realities define this deployment. First, **the worksheet identifier format remains unverified**: official Kumon samples display only curriculum sheet numbers

, and third-party Kumon attendance tools globally (Koloku, Schedulo, TapInPass) rely on center-printed QR badges, Avery labels, or NFC key fobs rather than native worksheet markings

. Second, **2D CMOS area imagers should be specified instead of 1D lasers** because 2D imagers read both 1D and 2D symbologies on paper or digital screens, whereas 1D lasers fail entirely on 2D codes

. Third, **standard web browsers using USB HID keyboard emulation cannot verify whether a scanner is physically connected and ready**

; genuine readiness monitoring and focus protection require USB Virtual COM Port (VCP) communication or a native desktop/local hardware-bridge service.

Across established Bangladesh retailers—including Star Tech, Ryans Computers, Tech Land BD, and Computer Village—verified retail stock of 2D wired scanners exists as of December 1, 2026

. However, because BKL has not yet provided physical worksheets or center workstation inventories, Nimikh must treat every hardware bill of materials as provisional until a physical pilot test confirms worksheet readability, center computer interfaces, and exact electrical loads for UPS sizing.

## **2. Scope and Research Methodology**

This report investigates worksheet identification technologies, scanner optical engines, USB/serial/Bluetooth connectivity, browser versus desktop constraints, child-centered ergonomics, Bangladesh market availability, workstation compatibility, power backup, failure recovery, and pre-deployment pilot testing. Final software code and system architecture are excluded by design; instead, the analysis establishes hardware constraints and vendor evidence needed for Nimikh's PRD, SDD, and commercial proposal.

Every claim in this study is classified under five evidence tiers: (A) Verified Facts anchored in official Kumon/BKL materials, browser API documentation, or dated Bangladesh vendor listings; (B) Industry Best Practices grounded in AIDC and USB engineering behavior; (C) Informed Recommendations derived from verified local capabilities and child-usability constraints; (D) Assumptions explicitly flagged as unverified; and (E) Unknowns BKL Must Confirm before procurement. Manufacturer specifications are strictly separated from local seller marketing claims; where manufacturer datasheets were unavailable in retrieved sources, specifications are recorded as *Not publicly documented*, and absent facts are labeled *Not found*. All local Bangladesh prices and stock statuses reflect listings verified on December 1, 2026 (with Computer Village's price catalog bearing a November 28, 2026 update stamp

).

## **3. Kumon Worksheet Identifier Research**

An exhaustive review of publicly accessible Kumon Institute of Education (KIE), Kumon North America (KNA), Kumon Singapore, and BRAC Kumon Limited documents found no disclosure or visual specimen of a scannable barcode, QR code, Data Matrix, or PDF417 printed on Kumon study worksheets. Official Math and Reading worksheet samples display standardized headers and footers containing the KUMON logo, level and page numbers (such as M26a, 3A 27a, and 5A24b), problem numbering, time boxes, grading scales, and regional copyright lines (©2008 Kumon Institute of Education JP JP 2009 EN; 2016 Kumon Institute of Education KIE KNA 2020 EN)

. Official Kumon grading instructions and third-party template descriptions similarly reference level identifiers, front/back side indicators (a and b), and red-pen scoring marks without mentioning any machine-readable attendance code

.

Where QR codes or barcodes appear in public Kumon ecosystem documents, they perform unrelated administrative or promotional tasks: printed brochures embed QR codes linking to promotional videos

; the *My Kumon* mobile app uses a center-selection barcode during eEnrollment

; *Kumon Connect* uses QR links for tablet browser setup and device checks

; and third-party quiz generators print QR codes for answer keys

. Crucially, commercial third-party Kumon attendance software globally (Koloku, Schedulo, TapInPass, The Center Book, Takeshi Database) does not read native worksheet codes—instead, centers import student rosters and Kumon IDs from K-SIS and print dedicated QR scan cards, Avery 5160 sticky labels, or program NFC key fobs

. BKL's own public website documents 3-character retail workbook SKUs (00C, 00E, 00XP) and shows worksheet sorting and packaging workflows

, but discloses no scannable worksheet identifier.

<table>
<colgroup>
<col style="width: 26%" />
<col style="width: 36%" />
<col style="width: 36%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Research Question</strong></th>
<th><strong>Evidence-Based Finding</strong></th>
<th><strong>Operational Implication for Nimikh</strong></th>
</tr>
<tr class="odd">
<th>1. What identifier format is actually used?</th>
<th><p><strong>Not found</strong> in official Kumon or BKL sources. Visible markings are human-readable alphanumeric sheet codes (M26a, 3A 27a, 5A24b)</p>
<p>.</p></th>
<th>Nimikh must not assume QR, Data Matrix, PDF417, or 1D barcodes exist on worksheets without physical inspection.</th>
</tr>
<tr class="header">
<th>2. Is it consistent across Math and English?</th>
<th><p><strong>Not found</strong> for machine-readable codes. Both Math and Reading samples use alphanumeric level/sheet headers</p>
<p>.</p></th>
<th><p>Both Math and English packets (plus Bengali materials in development</p>
<p>) must be physically sampled.</p></th>
</tr>
<tr class="odd">
<th>3. Does it vary between worksheets or countries?</th>
<th><p><strong>Not found</strong> for scannable codes. Copyright stamps vary by region/edition</p>
<p>, and BKL localizes materials</p>
<p>.</p></th>
<th>Global Kumon assumptions cannot be treated as proof of BKL Bangladesh sheet layout.</th>
</tr>
<tr class="header">
<th>4. Does it identify the student, worksheet, or another entity?</th>
<th><p>Documented worksheet codes (M26a, 3A 27a) identify the <strong>curriculum worksheet</strong>, not the student</p>
<p>.</p></th>
<th>Unless BKL prints student-specific barcodes/labels onto packets, scanning the worksheet alone cannot identify the child.</th>
</tr>
<tr class="odd">
<th>5. Can students have multiple identifiers?</th>
<th><p><strong>Not found</strong> for BKL worksheets. Dual-subject students study both Math and English</p>
<p>, and K-SIS assigns student IDs</p>
<p>.</p></th>
<th>Software must allow binding multiple subject packets or labels to one student profile if applicable.</th>
</tr>
<tr class="header">
<th>6. Can identifiers change?</th>
<th><p>Curriculum sheet identifiers change continuously across 4,420+ math worksheets</p>
<p>. Stability of any BKL center-applied code is <strong>Not found</strong>.</p></th>
<th>If BKL codes rotate with weekly packet changes, attendance binding fails unless a persistent student token is used.</th>
</tr>
<tr class="odd">
<th>7. What dimensions and print quality are required?</th>
<th><strong>Not found</strong> for BKL worksheets or stickers.</th>
<th>Physical measurement of bar/module width (mil density), quiet zones, and ink contrast is required before finalizing optics.</th>
</tr>
<tr class="header">
<th>8. What scanning specifications are needed?</th>
<th><strong>Not found</strong> until physical BKL codes are examined.</th>
<th>Sensor pixel resolution (640×480 vs 1280×800 CMOS) and focal range remain provisional.</th>
</tr>
</thead>
<tbody>
</tbody>
</table>

**Mandatory Pre-Purchase Directive:** Nimikh must obtain actual BKL sample Math and English worksheets—including folded, pencil-marked, erased, and sleeved student packets—and physically validate whether a scannable identifier exists and how it encodes identity before purchasing any scanners.

## **4. 1D and 2D Code Technology Analysis**

If physical inspection confirms that BKL worksheets or center-applied stickers carry a barcode, the symbology governs both optical engine selection and child error rates. Linear 1D barcodes—such as Code 128 (high-density alphanumeric encoding with mandatory check digits) and Code 39 (lower-density alphanumeric encoding requiring wide quiet zones)—store characters horizontally across bar and space widths. Because a 1D laser projects a single thin line, a crease, pencil smudge, or folded corner across the horizontal axis breaks the scan, and children must orient the sheet roughly perpendicular to the beam.

Two-dimensional symbologies—principally QR Code (a registered trademark of DENSO WAVE

), Data Matrix, and stacked PDF417—encode data across both vertical and horizontal axes and embed Reed-Solomon error correction. Matrix codes (QR and Data Matrix) decode at any 360-degree orientation and recover gracefully from minor ink voids, crumpled paper, or stray pencil marks. Data Matrix supports ultra-compact footprints on crowded worksheet margins, whereas QR codes remain the most widely supported format for both dedicated imagers and fallback tablet/phone cameras. Stacked PDF417 behaves like multiple narrow 1D rows stacked vertically and requires tighter horizontal alignment than QR or Data Matrix.

Hardware compatibility between these families is strictly one-way. **1D laser and 1D CCD scanners cannot read QR, Data Matrix, or PDF417 codes** and typically fail on backlit smartphone or tablet screens. Conversely, **2D CMOS area-imaging scanners capture an image frame and decode virtually all standard 1D linear barcodes alongside 2D symbologies** on both paper and screens

. Because entry-level wired 2D CMOS scanners in Bangladesh (such as the Sunlux XL-3206 at 2,450৳–2,500৳ or Sunlux RH10S at 2,700৳

) cost only 250৳–500৳ more than 1D-only units (2,100৳–2,200৳

), procuring 1D-only hardware introduces unnecessary obsolescence risk for negligible savings.

## **5. Other Identification Technologies**

Should physical inspection show that BKL worksheets contain only human-readable alphanumeric text (e.g., M26a or a stamped student number) with no barcode or QR code, Nimikh must account for the limitations of non-barcode identification methods before proposing workarounds.

Optical Character Recognition (OCR) uses imaging engines or host software to parse printed letters and digits. However, standard sub-15,000৳ retail barcode scanners stocked in Bangladesh do not execute general-purpose OCR natively, and Kumon worksheet headers identify lesson pages rather than students

. Even where centers stamp numeric student IDs onto sheets, uneven ink, smudges, or handwritten numerals cause high OCR substitution errors under variable lobby lighting, forcing manual staff correction.

Fallback name or ID lookup via keyboard or touchscreen (supported alongside scanning in Koloku, Schedulo, and TapInPass

) is vital as an exception-handling tool when students forget sheets, but creates queues during arrival peaks and risks selecting the wrong sibling

. Hardware RFID/NFC key fobs (used in TapInPass reader kits

) enable effortless tap-in for 4-year-olds, yet depart from BKL's worksheet-scanning brief and add ongoing token issuance costs. Tablet-based *Kumon Connect* removes paper worksheets altogether

, placing it outside BKL's current paper-based attendance workflow. Consequently, if BKL worksheets lack a student-identifying barcode, the cleanest operational remediation is printing persistent QR or Code 128 student stickers onto packet folders or reusable scan cards

.

## **6. Scanner Category Comparison**

Ten candidate scanning architectures exhibit distinct optical, electrical, and ergonomic trade-offs when operated daily by young children.

<table>
<colgroup>
<col style="width: 10%" />
<col style="width: 8%" />
<col style="width: 10%" />
<col style="width: 8%" />
<col style="width: 12%" />
<col style="width: 8%" />
<col style="width: 10%" />
<col style="width: 10%" />
<col style="width: 10%" />
<col style="width: 9%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Scanner Category</strong></th>
<th><strong>Supported Codes</strong></th>
<th><strong>Reading Distance &amp; Angle</strong></th>
<th><strong>Speed &amp; Accuracy</strong></th>
<th><strong>Poor-Print &amp; Lighting Tolerance</strong></th>
<th><strong>Screen vs Paper</strong></th>
<th><strong>Power &amp; Interface</strong></th>
<th><strong>Drivers &amp; Durability</strong></th>
<th><strong>Failure Modes &amp; Maintenance</strong></th>
<th><strong>Typical BD Cost &amp; Child Usability</strong></th>
</tr>
<tr class="odd">
<th>1D Laser / Linear Handheld</th>
<th>1D only</th>
<th><p>Medium–long (e.g., 10–600 mm on M-3200</p>
<p>); strict horizontal alignment</p></th>
<th><p>100–300 scans/sec</p>
<p>; accurate on crisp flat 1D</p></th>
<th>Poor on creases/smudges; laser line handles bright ambient light</th>
<th>Paper only (fails on most screens)</th>
<th><p>USB bus-powered (5V</p>
<p>); USB HID / RS232</p></th>
<th>Plug-and-play HID; laser mirror assembly less shock-tolerant than CMOS</th>
<th>Mirror/motor failure, trigger wear, cable strain; lens wiping</th>
<th><p>2,100৳–7,900৳</p>
<p>; <strong>Poor</strong> for young kids (aiming + trigger)</p></th>
</tr>
<tr class="header">
<th>2D CMOS Area Handheld</th>
<th>1D + 2D (QR, DM, PDF417)</th>
<th><p>Short–medium (up to 550–600 mm</p>
<p>); 360° omnidirectional</p></th>
<th><p>30–120 fps</p>
<p>; high first-pass decode</p></th>
<th>Error correction tolerates damage; built-in LED handles dim rooms</th>
<th>Paper and phone/tablet screens</th>
<th>USB bus-powered (5V); HID, VCP, RS232</th>
<th><p>HID plug-and-play; VCP driver optional; solid-state CMOS (1.5–2 m drops on select units</p>
<p>)</p></th>
<th><p>Trigger fatigue (100k–5M rated</p>
<p>), drop damage, cable yank</p></th>
<th><p>2,450৳–15,000৳</p>
<p>; <strong>Fair</strong> if locked in auto-sense stand</p></th>
</tr>
<tr class="odd">
<th>Hands-Free Presentation / Desktop (2D)</th>
<th>1D + 2D (QR, DM, PDF417)</th>
<th><p>Wide near-field cone (e.g., 5–180 mm on NLS-FR-4080</p>
<p>); 360°</p></th>
<th><p>High continuous frame rate (up to 120 fps on XL-2610</p>
<p>)</p></th>
<th>Wide LED fill; reads skewed or curled paper easily</th>
<th>Paper and screens</th>
<th>USB bus-powered (5V); USB HID / VCP / RS232</th>
<th>HID plug-and-play; no trigger switch; weighted stable housing</th>
<th>Smudged exit glass; duplicate reads if paper lingers</th>
<th><p>7,750৳–13,800৳</p>
<p>; <strong>High</strong> (two-handed sheet presentation)</p></th>
</tr>
<tr class="header">
<th>Fixed-Position / Industrial Mount</th>
<th>1D + 2D</th>
<th>Narrow tuned focal zone</th>
<th>Very high continuous decode</th>
<th>High optical/illumination control</th>
<th>Paper and screens</th>
<th>USB or external DC adapter</th>
<th>Often VCP/Serial; rugged enclosure</th>
<th>Mounting misalignment, excessive cost</th>
<th><p>50,000৳+ (per Tech Land BD market guide</p>
<p>); <strong>High</strong> ergonomics, poor ROI</p></th>
</tr>
<tr class="odd">
<th>Omnidirectional Laser (Multi-Line)</th>
<th>1D only</th>
<th>Close–medium multi-line raster</th>
<th>Very fast on retail 1D</th>
<th>Good on flat 1D; blind to 2D</th>
<th>Paper only</th>
<th>USB or external power</th>
<th>Moving polygon mirror; audible motor hum</th>
<th>Mirror motor wear; fails if 2D codes adopted</th>
<th><p>~4,000৳–4,500৳ (Zebex Z-3220 range</p>
<p>); <strong>Fair</strong>, risky 1D lock-in</p></th>
</tr>
<tr class="header">
<th>USB Wired (General)</th>
<th>Engine-dependent</th>
<th>Tethered within cable reach (~1.5–2 m)</th>
<th>Zero radio wakeup lag</th>
<th>Engine-dependent</th>
<th>Engine-dependent</th>
<th>Host USB 5V; zero batteries</th>
<th>Native OS HID; zero pairing loss</th>
<th>Strain-relief fray, tripped cords if unanchored</th>
<th>Lowest TCO; <strong>High</strong> reliability when cable-routed</th>
</tr>
<tr class="odd">
<th>Bluetooth / 2.4GHz Wireless</th>
<th>1D or 1D/2D</th>
<th><p>Untethered (10–50 m claimed</p>
<p>)</p></th>
<th>Radio sleep wakeup delays first scan</th>
<th>Engine-dependent</th>
<th>Engine-dependent</th>
<th><p>1500–2200mAh Li-ion battery</p>
<p>; charging dock</p></th>
<th>2.4G dongle HID or OS Bluetooth pairing</th>
<th>Dead battery, lost pairing, misplaced handset</th>
<th><p>3,150৳–26,800৳</p>
<p>; <strong>Poor</strong> for fixed shared child desks</p></th>
</tr>
<tr class="header">
<th>Laptop / Tablet Built-In Camera</th>
<th>Software-decoded 1D/2D</th>
<th>Fixed by device camera focus (~10–30 cm)</th>
<th>Noticeable autofocus and CPU decode lag</th>
<th>Poor in dim/glare conditions; struggles with small 1D bars</th>
<th>Paper and bright screens</th>
<th>Device AC/battery</th>
<th>Browser getUserMedia permission; stops on screen lock</th>
<th><p>Tab switching/sleep halts scan</p>
<p>; awkward paper aiming</p></th>
<th>0৳ extra if device exists; <strong>Fair–Poor</strong> in busy queues</th>
</tr>
<tr class="odd">
<th>Mobile Phone Camera</th>
<th>Software-decoded 1D/2D</th>
<th>Handheld smartphone focus</th>
<th>Moderate; requires steady framing</th>
<th>Sensitive to shadows and hand shake</th>
<th>Paper and screens</th>
<th>Phone battery/charger</th>
<th>App or browser camera permission</th>
<th>Theft/drop risk, screen timeout, high staff help</th>
<th>Low hardware outlay; <strong>Poor</strong> as unattended kiosk</th>
</tr>
</thead>
<tbody>
</tbody>
</table>

## **7. USB HID, Serial, and Bluetooth Analysis**

Connectivity protocol selection determines whether Nimikh's application can prevent dropped attendance records, survive staff multitasking, and report genuine hardware readiness.

Under **USB HID Keyboard Emulation** (the default factory state on standard POS scanners), the scanner enumerates to Windows, Linux, or macOS as a generic USB keyboard. When a code is decoded, the firmware injects ASCII keystrokes terminated by a programmable suffix—typically Enter (CR) or Tab—and optionally a custom prefix character to help software distinguish scan bursts from manual typing. Although HID requires no drivers and works across browsers and desktop apps, it creates four severe failure modes in a multi-use center workstation. First, **UI focus theft** occurs whenever an instructor clicks another tab, spreadsheet, OS dialog, or browser URL bar: the child's scan types harmlessly into the wrong field while the scanner still sounds a misleading "good decode" beep. Second, **OS keyboard layout interference** mangles payloads if Bengali IME software (such as Avro or Bijoy) or Caps Lock is active. Third, **keystroke buffering collisions** can drop or interleave characters if a user types simultaneously or if two HID scanners share one PC. Fourth, **connection-status blindness** makes it impossible for standard browser JavaScript to confirm whether an HID keyboard-emulating scanner is physically plugged in.

**USB Virtual COM Port (VCP / Serial)** mode (supported on verified local models including Sunlux RH10S, Sunlux XL-3700, Newland NLS-FR40, and Zebra DS2208

) enumerates the scanner as a dedicated serial port (COMx on Windows, /dev/ttyACM\* or /dev/ttyUSB\* on Linux/macOS) after scanning a vendor configuration barcode and, where needed on Windows, installing a signed manufacturer VCP driver. Because a local listener service or serial-aware app reads complete CR/LF-delimited packets directly from the serial handle, scans never fail due to window focus loss, ignore Bengali keyboard layouts, cleanly separate multiple scanners by port number, and immediately expose physical unplug events when the OS port disappears.

**Bluetooth and 2.4GHz Wireless** scanners introduce unacceptable operational friction at fixed entrance stations. Sleep timers drop or delay initial scans after idle periods; Bluetooth stacks occasionally lose pairing after OS updates; 1500–2200mAh lithium batteries degrade over 12–18 months of continuous duty; and untethered handsets are easily dropped, carried into classrooms, or drained mid-session. Wired USB connections eliminate all wireless maintenance overhead.

## **8. Browser and Desktop Integration Implications**

BKL requires the attendance system to display scanner connectivity/readiness if a scanner is used. Standard web browser architectures cannot fulfill this requirement truthfully if paired with an out-of-the-box USB HID keyboard-wedge scanner.

In a browser tab receiving keyboard-wedge input, JavaScript sees only synthetic keydown events triggered during an active scan. The browser security sandbox provides no mechanism to enumerate generic HID keyboards or query power state. Consequently, **software engineers must never equate an absence of scan input over time with scanner disconnection**—an idle 45-minute afternoon gap is normal center operation, whereas a kicked USB cable requires an immediate dashboard alert.

Two browser APIs attempt to bridge hardware visibility in Chromium-based browsers over HTTPS, each with strict practical caveats:

- **WebHID API (**navigator.hid**)**: Exposes navigator.hid.getDevices() and HIDConnectionEvent after an explicit user prompt via requestDevice()

- . However, browsers block WebHID access to standard keyboard HID usage pages as a keylogger defense. Using WebHID therefore requires switching scanners into a non-keyboard vendor HID POS mode, which many budget scanners (e.g., entry Winson, Deli, or GTCODESTAR units) do not clearly document or support.

- **Web Serial API (**navigator.serial**)**: Reads VCP serial streams and detects port removal independently of focus, but requires Chromium browsers, HTTPS hosting, manual port permission on first setup, and installed Windows VCP drivers if the scanner lacks standard CDC-ACM descriptors.

A **native desktop application or a browser UI paired with a lightweight local hardware-bridge service** removes every browser sandbox limitation. Running locally on the center PC, the native layer polls USB Vendor ID/Product ID (VID/PID) tables or holds the VCP serial handle, reporting genuine *Ready* vs *Disconnected* status within seconds of a cable fault, recovering cleanly after USB glitches or reboots, and delivering validated scan payloads to the UI regardless of active window focus.

## **9. Child-Centred Physical Hardware Assessment**

BKL enrolls children as young as 4–5 years old alongside older primary and secondary students

, meaning daily check-in hardware will endure unsupervised handling by small hands, backpacks, and hurried arrival queues.

Ergonomic mechanics favor hands-free presentation over handheld triggers. With a **handheld gun**, a 5-year-old must lift a 160–170 g device (such as the Zebra DS2208 at 161.6 g

or Netum L5 at 168 g

), keep a worksheet flat with one hand while aiming with the other, and squeeze a mechanical trigger—frequently causing dropped units, accidental rapid double-scans, or constant staff intervention. By contrast, a **weighted hands-free presentation scanner** (such as the Zebra DS9308, Newland NLS-FR40, or Sunlux XL-2610

)—or a handheld locked into a weighted auto-sense stand—allows children to hold their worksheet packet steady with both hands and present it naturally into a wide reading cone.

Physical installation must address four environmental factors across Bangladesh centers. First, **height and glare control** require placing the scanner on a child-accessible reception counter edge (roughly 65–75 cm height or stepped ledge) angled slightly downward so young children neither strain upward nor look straight into bright white/red aiming LEDs; keeping the reading zone shaded from direct glass-door afternoon sunlight or overhead tube reflections prevents CMOS washout on laminated folders. Second, **cable safety and physical stability** demand routing USB cords straight backward through desk grommets or secured clips with zero loose loops where feet or schoolbags can snag, and securing light desktop units against sliding. Third, **acoustic comfort** requires lowering factory supermarket-grade buzzer volume via configuration barcodes so repeated beeps do not disturb adjacent study tables or startle young children. Fourth, **hygiene and wear** favor angled vertical/tilted exit glass (which collects less dust and fewer finger smudges than flat upward-facing glass) wiped daily with a dry microfiber cloth.

## **10. Bangladesh Hardware Market**

Bangladesh's barcode and POS equipment ecosystem centers on Dhaka (Multiplan Centre, Elephant Road, Motijheel, and commercial IT corridors) and Chattogram, backed by nationwide courier fulfillment

. Suppliers divide into four practical tiers with sharply different institutional risk profiles.

**Established National IT Retailers**—notably Star Tech (startech.com.bd), Ryans Computers (ryans.com), Tech Land BD (techlandbd.com), and Computer Village (computervillage.com.bd)—maintain physical showrooms across Dhaka and major cities, display live stock status and transparent BDT pricing, issue formal VAT invoices, and process local warranty claims

. Nimikh must account for tax-display differences across vendors: Computer Village explicitly marks catalog prices as "Ex Tax"

, whereas Star Tech and Ryans display standard retail BDT figures

.

**Specialized AIDC and Barcode Equipment Suppliers**—including Digi-BD (digi-bd.com), EIT BD (eit.com.bd), Voltec Engineering Limited (voltecbd.com), DreamTech (dreamtechbd.com), Trimatrik BD (trimatrikbd.com), Potaka IT (potakait.com), and Annex Trade BD (annextradebd.com)—focus on enterprise Zebra, Newland, and Datalogic lines

. Many operate on B2B quotations rather than public checkout pricing, making them strong candidates for 30+ unit fleet negotiations once manufacturer authorization is verified.

**Ambiguously Named Online Resellers** require careful vetting; for example, datalogicbd.com sells Sunlux scanners (XL-3600, XL-3700) despite carrying the Datalogic brand name in its domain

. Meanwhile, **General Online Marketplaces** such as Daraz BD (daraz.com.bd) and Ubuy Bangladesh (ubuy.com.bd) advertise budget Netum units (1,634৳–3,288৳, predominantly "Overseas" shipments

) and grey-market imports (Datalogic Heron HD3130

). Marketplace overseas listings carry severe risks of counterfeit optics, customs delays, and unenforceable warranty terms and should be excluded from production center procurement.

Across all retrieved vendor pages, formal manufacturer-authorized distributor certificates for Zebra, Honeywell, Datalogic, Newland, and Netum were **not publicly verifiable** (aside from vendor claims such as Voltec Engineering describing itself as a Datalogic supplier

and Digi-BD advertising genuine product and local warranty

). Written proof of importer warranty and turnaround SLAs must be required during formal bidding.

## **11. Exact Local Models and Vendor Comparison**

Each model below is listed individually without merging distinct SKUs. Because official manufacturer PDF datasheets were not retrieved in available documentation, manufacturer documentation URLs and unverified factory specs (such as official IP ratings or full symbology tables) are marked *Not found* or *Not publicly documented*, separated strictly from local seller-listed specifications. All Bangladesh vendor listings were accessed on December 1, 2026 (Computer Village's price list carries a November 28, 2026 update date

).

<table style="width:100%;">
<colgroup>
<col style="width: 9%" />
<col style="width: 9%" />
<col style="width: 8%" />
<col style="width: 9%" />
<col style="width: 9%" />
<col style="width: 6%" />
<col style="width: 10%" />
<col style="width: 9%" />
<col style="width: 27%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Brand &amp; Exact Model / SKU</strong></th>
<th><strong>Tech &amp; Codes</strong></th>
<th><strong>Interface &amp; Power</strong></th>
<th><strong>Seller-Listed Specs &amp; OS Compatibility</strong></th>
<th><strong>Manufacturer Datasheet &amp; Doc URL</strong></th>
<th><strong>Warranty</strong></th>
<th><strong>Bangladesh Seller, Price (BDT) &amp; Stock</strong></th>
<th><strong>Local Service &amp; Replacement</strong></th>
<th><strong>Local Listing URL (Accessed Dec 1, 2026)</strong></th>
</tr>
<tr class="odd">
<th>Zebra DS2208</th>
<th>2D CMOS Area Imager (1D/2D)</th>
<th><p>USB, RS232, Keyboard Wedge, TGCS 46XX over RS485</p>
<p>; Power: Not publicly documented</p></th>
<th><p>Direct Decode Indicator</p>
<p>; 161.6 g (5.7 oz), swipe speed up to 76.2 cm/s (30 in/s)</p>
<p>; OS: Not found</p></th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with seller</th>
<th><p>Star Tech: 10,300৳ (In Stock)</p>
<p>; Ryans: 9,500৳</p>
<p>; Tech Land BD: 9,500৳</p>
<p>; Computer Village: 9,510৳ / 9,550৳ Ex Tax</p></th>
<th>High (4 major BD retailers; easy swap)</th>
<th><p>https://www.startech.com.bd/zebra-ds2208-corded-barcode-scanner</p>
<p>; https://www.ryans.com/-zebra-ds2208-corded-1d2d-handheld-image-barcode-scanner</p></th>
</tr>
<tr class="header">
<th>Zebra DS9308</th>
<th>2D Corded Presentation (1D/2D)</th>
<th><p>USB corded</p>
<p>; Power: Not publicly documented</p></th>
<th><p>Hands-free presentation desktop</p>
<p>; Detailed specs &amp; OS: Not publicly documented</p></th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Star Tech / Ryans</th>
<th><p>Star Tech: 13,000৳</p>
<p>; Ryans: 13,000৳</p></th>
<th>Medium–High (2 major retailers)</th>
<th><p>https://www.startech.com.bd/zebra-ds9308-barcode-scanner</p>
<p>; https://www.ryans.com/zebra-ds9308-1d-2d-corded-presentation-barcode-scanner</p></th>
</tr>
<tr class="odd">
<th>Zebra DS4208</th>
<th>Handheld (1D/2D unconfirmed in CV text)</th>
<th>USB, RS232; 5VDC ±10%, 275 mA</th>
<th>Seller-listed 275 mA operating draw; OS: Not found</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>3 years (seller-listed at CV)</th>
<th>Computer Village: 13,500৳ Ex Tax (Reg. 17,000৳)</th>
<th>Low–Medium (single listing)</th>
<th>https://www.computervillage.com.bd/barcode-scanners</th>
</tr>
<tr class="header">
<th>Zebra Symbol LS2208</th>
<th>1D Single-Line Laser</th>
<th>USB, RS232; 5V ±10%</th>
<th><p>100 scans/sec typical</p>
<p>; OS: Not found</p></th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with seller</th>
<th><p>Tech Land BD: 7,800৳</p>
<p>; Computer Village: 7,900৳ Ex Tax</p></th>
<th>High (legacy staple)</th>
<th><p>https://www.techlandbd.com/accessories/barcode-scanner</p>
<p>; https://www.computervillage.com.bd/barcode-scanners</p></th>
</tr>
<tr class="odd">
<th>Zebra DS2278</th>
<th>Cordless Handheld</th>
<th>Wireless (details Not found)</th>
<th>Detailed specs &amp; OS: Not publicly documented</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Tech Land BD</th>
<th>Tech Land BD: 26,800৳</th>
<th>Low (niche high-cost stock)</th>
<th>https://www.techlandbd.com/accessories/barcode-scanner</th>
</tr>
<tr class="header">
<th>Zebra DS9808-R</th>
<th>1D/2D + RFID Reader</th>
<th>Micro USB</th>
<th>Seller lists "Laser" and "up to 100M" (unverified seller claim)</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Computer Village</th>
<th>Computer Village: 23,000৳ Ex Tax (Reg. 27,000৳)</th>
<th>Low (specialized stock)</th>
<th>https://www.computervillage.com.bd/barcode-scanners</th>
</tr>
<tr class="odd">
<th>Honeywell Voyager 1950GSR</th>
<th>Handheld (1D/2D standard range; exact codes Not found)</th>
<th><p>USB</p>
<p>; Power: Not publicly documented</p></th>
<th>Detailed specs &amp; OS: Not publicly documented</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Star Tech</th>
<th>Star Tech: 15,000৳ (Reg. 15,950৳; In Stock)</th>
<th>Medium (Star Tech stock)</th>
<th>https://www.startech.com.bd/honeywell-voyager-1950gsr-barcode-scanner</th>
</tr>
<tr class="header">
<th>Honeywell 1950GHD-2USB-N</th>
<th>Corded Handheld [92]</th>
<th>USB corded</th>
<th>Detailed specs &amp; OS: Not publicly documented</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Computer Village</th>
<th>Computer Village: 20,000৳ Ex Tax</th>
<th>Low (single listing)</th>
<th>https://www.computervillage.com.bd/barcode-scanners</th>
</tr>
<tr class="odd">
<th>Honeywell Voyager 1250g</th>
<th>Handheld [66]</th>
<th>Detailed interface, OS, power: Not found</th>
<th>Detailed specs: Not publicly documented</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Tech Land BD</th>
<th>Tech Land BD: 7,900৳ (Reg. 9,500৳; In Stock)</th>
<th>Medium (Tech Land BD stock)</th>
<th>https://www.techlandbd.com/honeywell-voyager-1250g-barcode-scanner</th>
</tr>
<tr class="header">
<th>Honeywell Voyager 1202g-bf</th>
<th>Cordless Battery-Free [87]</th>
<th>Wireless (details Not found)</th>
<th>Detailed specs &amp; OS: Not publicly documented</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Star Tech</th>
<th>Star Tech: 20,000৳–22,000৳ (Reg. 23,320৳; In Stock)</th>
<th>Medium (Star Tech stock)</th>
<th>https://www.startech.com.bd/honeywell-barcode-voyager-1202g-bf</th>
</tr>
<tr class="odd">
<th>Newland NLS-FR40</th>
<th>2D CMOS Desktop Auto-Scan [101, 102]</th>
<th><p>USB, RS-232</p>
<p>; Power: Not publicly documented</p></th>
<th><p>1280-px optical sensor; Beep &amp; LED indicator</p>
<p>; OS: Not found</p></th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>1 Year Warranty (Tech Land BD)</th>
<th><p>Potaka IT: 13,400৳</p>
<p>; Annex Trade BD: 13,500৳</p>
<p>; Tech Land BD: 13,800৳</p></th>
<th>Medium–High (3 BD sellers)</th>
<th><p>https://www.techlandbd.com/newland-nls-fr40-barcode-scanner</p>
<p>; https://potakait.com/newland-barcode-scanner</p></th>
</tr>
<tr class="header">
<th>Newland NLS-FR-4080</th>
<th>Desktop (1D/2D) [105]</th>
<th>USB</th>
<th><p>Depth of field 5–180 mm</p>
<p>; OS/Power: Not found</p></th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Digi-BD</th>
<th>Digi-BD: Quote-based (EIT Newland range 14,000৳–120,000৳)</th>
<th>Quote-based AIDC vendor</th>
<th>https://digi-bd.com/brands/newland</th>
</tr>
<tr class="odd">
<th>Newland NLS-HR10</th>
<th>1D Handheld [100, 105]</th>
<th>USB [105]</th>
<th>Detailed specs &amp; OS: Not publicly documented</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with seller</th>
<th><p>Eagle Trade BD: 2,500 BDT</p>
<p>; Digi-BD: Quote-based</p></th>
<th>Low–Medium</th>
<th>https://eagletradebd.net/product/newland-nls-hr10-handheld-barcode-scanner/</th>
</tr>
<tr class="header">
<th>Newland NLS-OY20</th>
<th>2D Wireless [103]</th>
<th>Wireless (details Not found)</th>
<th>Detailed specs &amp; OS: Not publicly documented</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with HEC</th>
<th>Hossain Electronics &amp; Computer: 7,500৳</th>
<th>Low (single listing)</th>
<th>https://hec.com.bd/newland-nls-oy20-2d-wireless-barcode-scanner</th>
</tr>
<tr class="odd">
<th>Newland NLS-HR3280-BT (updated SKU: NLS-HR3000-BT)</th>
<th>2D Wireless Handheld + Stand [106]</th>
<th>Wireless + USB; 2200mAh Li-ion (12h continuous)</th>
<th><p>Depth 50–495 mm, 50 m open range</p>
<p>; OS: Not found</p></th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>1 Year Warranty (Digi-BD)</th>
<th>Digi-BD: Quote-based</th>
<th>Local warranty &amp; service claimed</th>
<th>https://digi-bd.com/products/newland-nls-hr3280-bt-wireless-1d2d-barcode-scanner</th>
</tr>
<tr class="header">
<th>Sunlux RH10S</th>
<th>2D CMOS Handheld (1D/2D) [92, 132]</th>
<th>USB-HID, USB-VCP, RS232</th>
<th><p>640×480 px, 60 FPS</p>
<p>; OS/Power: Not found</p></th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with seller</th>
<th><p>Star Tech: 2,700৳ (Reg. 2,750৳; In Stock)</p>
<p>; Computer Village: 2,750৳ Ex Tax</p></th>
<th>High availability</th>
<th>https://www.startech.com.bd/office-equipment/Barcode-Scanner</th>
</tr>
<tr class="odd">
<th>Sunlux XL-3206</th>
<th>2D Wired Handheld (1D/2D) [92, 93]</th>
<th>Wired</th>
<th>Detailed specs &amp; OS: Not publicly documented</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with seller</th>
<th><p>Tech Land BD: 2,450৳</p>
<p>; Computer Village: 2,500৳ Ex Tax</p></th>
<th>High availability</th>
<th>https://www.techlandbd.com/accessories/barcode-scanner</th>
</tr>
<tr class="header">
<th>Sunlux XL-3600</th>
<th>2D CMOS Handheld (1D/2D, screen/mobile pay) [88, 132]</th>
<th>USB, RS232</th>
<th><p>30 fps</p>
<p>; Red LED marking + White LED lighting</p>
<p>; OS: Not found</p></th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with seller</th>
<th><p>Star Tech: 3,050৳ (Reg. 3,200৳; In Stock)</p>
<p>; datalogicbd.com: 3,050৳</p></th>
<th>High availability</th>
<th>https://www.startech.com.bd/office-equipment/Barcode-Scanner</th>
</tr>
<tr class="odd">
<th>Sunlux XL-3700</th>
<th>2D CMOS Handheld (1D/2D) [132]</th>
<th>USB-HID, USB-VCP, RS232</th>
<th><p>640×480 px</p>
<p>; OS/Power: Not found</p></th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Star Tech</th>
<th>Star Tech: 3,400৳ (In Stock)</th>
<th>High availability</th>
<th>https://www.startech.com.bd/office-equipment/Barcode-Scanner</th>
</tr>
<tr class="header">
<th>Sunlux XL-3620S</th>
<th>2D CMOS Handheld (1D/2D) [92, 132]</th>
<th>Wired [92]</th>
<th><p>60 fps/s, 640×480 px</p>
<p>; OS/Power: Not found</p></th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with seller</th>
<th><p>Computer Village: 4,250৳ Ex Tax</p>
<p>; Star Tech: 4,300৳ (Reg. 4,700৳; In Stock)</p></th>
<th>High availability</th>
<th>https://www.startech.com.bd/office-equipment/Barcode-Scanner</th>
</tr>
<tr class="odd">
<th>Sunlux XL-2610</th>
<th>2D Desktop Presentation (1D/2D) [92]</th>
<th>Wired (interface details Not found)</th>
<th><p>120 fps/s, 360° scan angle, 640×480 px</p>
<p>; OS: Not found</p></th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Computer Village</th>
<th>Computer Village: 7,750৳ Ex Tax</th>
<th>Medium (single listing)</th>
<th>https://www.computervillage.com.bd/barcode-scanners</th>
</tr>
<tr class="header">
<th>Sunlux XL-9010</th>
<th>2D Portable Wireless (1D/2D) [132]</th>
<th>2.4GHz, BT 4.2, USB wired; 1500mAh battery</th>
<th>Smartphone, Tablet, PC compatible</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Star Tech</th>
<th>Star Tech: 3,150৳ (Reg. 3,200৳; In Stock)</th>
<th>High availability</th>
<th>https://www.startech.com.bd/office-equipment/Barcode-Scanner</th>
</tr>
<tr class="odd">
<th>Sunlux XL-6500</th>
<th>1D Handheld [92, 132]</th>
<th>Serial port command setting, wired</th>
<th><p>300 times/sec, single scan, buzzer/LED</p>
<p>; OS: Not found</p></th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with seller</th>
<th><p>Computer Village: 2,100৳ Ex Tax</p>
<p>; Star Tech: 2,200৳ (In Stock)</p>
<p>; Tech Land BD: 2,350৳</p></th>
<th>High availability</th>
<th>https://www.startech.com.bd/office-equipment/Barcode-Scanner</th>
</tr>
<tr class="header">
<th>Winson WNI-S011</th>
<th>1D CMOS Handheld [132]</th>
<th>Wired (details Not found)</th>
<th><p>3mil precision, 1.5 m drop resistance</p>
<p>; OS: Not found</p></th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Star Tech</th>
<th>Star Tech: 2,200৳ (In Stock)</th>
<th>Medium</th>
<th>https://www.startech.com.bd/office-equipment/Barcode-Scanner</th>
</tr>
<tr class="odd">
<th>Winson WNI-6750g</th>
<th>2D CMOS Handheld (1D/2D) [132]</th>
<th>Wired (details Not found)</th>
<th><p>752×480 px, up to 550 mm range</p>
<p>; OS: Not found</p></th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Star Tech</th>
<th>Star Tech: 3,400৳ (In Stock)</th>
<th>Medium</th>
<th>https://www.startech.com.bd/office-equipment/Barcode-Scanner</th>
</tr>
<tr class="header">
<th>Winson WNI-6310g</th>
<th>2D CMOS Handheld (1D/2D) [132]</th>
<th>Wired (details Not found)</th>
<th><p>1280×800 px sensor, up to 550 mm</p>
<p>; OS: Not found</p></th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Star Tech</th>
<th>Star Tech: 3,600৳ (In Stock)</th>
<th>Medium</th>
<th>https://www.startech.com.bd/office-equipment/Barcode-Scanner</th>
</tr>
<tr class="odd">
<th>GTCODESTAR X-760H</th>
<th>2D Handheld (1D/2D) [132]</th>
<th>USB 2.0</th>
<th>&gt;100k button life, 10–600 mm; Linux, Android, Win XP/7/8/10, macOS</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Star Tech</th>
<th>Star Tech: 3,100৳ (In Stock)</th>
<th>Medium</th>
<th>https://www.startech.com.bd/office-equipment/Barcode-Scanner</th>
</tr>
<tr class="header">
<th>Deli ES226</th>
<th>2D Handheld (1D/2D) [93, 132]</th>
<th>Wired [93, 132]</th>
<th>5 million button lifespan, anti-shock/anti-drop [132]</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with seller</th>
<th>Star Tech: 3,800৳ (In Stock)</th>
<th><p>High (Star Tech + Tech Land BD</p>
<p>)</p></th>
<th>https://www.startech.com.bd/office-equipment/Barcode-Scanner</th>
</tr>
<tr class="odd">
<th>Deli ES226W</th>
<th>2D Handheld (1D/2D) [132]</th>
<th>USB Wired [132]</th>
<th>5 million button lifespan, anti-shock/anti-drop [132]</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Star Tech</th>
<th>Star Tech: 4,400৳ (In Stock)</th>
<th>High</th>
<th>https://www.startech.com.bd/office-equipment/Barcode-Scanner</th>
</tr>
<tr class="header">
<th>Deli ES228</th>
<th>2D CMOS Handheld (1D/2D) [132]</th>
<th>Wired [132]</th>
<th>Screen &amp; paper scanning, 5 million button life, anti-shock/drop [132]</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Star Tech</th>
<th>Star Tech: 4,500৳ (In Stock)</th>
<th>High</th>
<th>https://www.startech.com.bd/office-equipment/Barcode-Scanner</th>
</tr>
<tr class="odd">
<th>Deli ES236</th>
<th>2D Handheld (1D/2D) [93, 132]</th>
<th>Wired [93, 132]</th>
<th>5 million button lifespan, anti-shock/anti-drop [132]</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with seller</th>
<th>Star Tech: 4,700৳ (In Stock)</th>
<th>High</th>
<th>https://www.startech.com.bd/office-equipment/Barcode-Scanner</th>
</tr>
<tr class="header">
<th>HENEX HC-6052</th>
<th>2D Desktop (1D/2D) [93]</th>
<th>Wired (assumed; details Not found)</th>
<th><p>Desktop form factor</p>
<p>; Detailed specs &amp; OS: Not found</p></th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Tech Land BD</th>
<th>Tech Land BD: 13,500৳</th>
<th>Low–Medium (single listing)</th>
<th>https://www.techlandbd.com/accessories/barcode-scanner</th>
</tr>
<tr class="odd">
<th>HENEX H1000</th>
<th>USB Handheld [93]</th>
<th>USB [93]</th>
<th>Detailed specs &amp; OS: Not publicly documented</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Tech Land BD</th>
<th>Tech Land BD: 5,800৳</th>
<th>Low–Medium</th>
<th>https://www.techlandbd.com/accessories/barcode-scanner</th>
</tr>
<tr class="header">
<th>Yumite YT-2402</th>
<th>2D Handheld [93]</th>
<th>Detailed interface, OS, power: Not found</th>
<th>Detailed specs: Not publicly documented</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Tech Land BD</th>
<th>Tech Land BD: 7,700৳</th>
<th>Low–Medium</th>
<th>https://www.techlandbd.com/accessories/barcode-scanner</th>
</tr>
<tr class="odd">
<th>NETUM NT-M10</th>
<th>1D CCD Wired [93]</th>
<th>USB wired [93]</th>
<th>1D CCD [93]; Detailed specs &amp; OS: Not found</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Tech Land BD</th>
<th>Tech Land BD: 2,300৳</th>
<th>Medium</th>
<th>https://www.techlandbd.com/accessories/barcode-scanner</th>
</tr>
<tr class="header">
<th>NETUM L5</th>
<th>2D CMOS Handheld (1D/2D/QR) [93]</th>
<th>USB wired [93]</th>
<th>640×480 CMOS, 3 modes, 100k lux immunity, 2 m drop, 168 g [93]</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Tech Land BD</th>
<th><p>Tech Land BD: Catalog listing (Netum range 2,400৳–5,200৳</p>
<p>); Daraz Overseas: 1,634৳</p></th>
<th>Medium locally; avoid Daraz overseas</th>
<th>https://www.techlandbd.com/accessories/barcode-scanner</th>
</tr>
<tr class="odd">
<th>NETUM CS7501</th>
<th>2D Portable Wireless [93]</th>
<th>2.4G Wireless (65 m) &amp; BT 3.1 (20 m); 2000mAh [93]</th>
<th>Detailed specs &amp; OS: Not publicly documented</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Tech Land BD</th>
<th><p>Tech Land BD: Catalog listing (Netum range 2,400৳–5,200৳</p>
<p>)</p></th>
<th>Medium</th>
<th>https://www.techlandbd.com/accessories/barcode-scanner</th>
</tr>
<tr class="header">
<th>Zebex Z-3220</th>
<th>POS Scanner [29]</th>
<th>Detailed interface, OS, power: Not found</th>
<th>Detailed specs: Not publicly documented</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Ryans</th>
<th>Ryans category price range: 4,000–4,500 TK</th>
<th>Medium (Ryans retail)</th>
<th>https://www.ryans.com/category/all-barcode-scanner-zebex</th>
</tr>
<tr class="odd">
<th>Datalogic QuickScan</th>
<th>Brand portfolio (details Not found)</th>
<th>Quote-based</th>
<th>Detailed specs &amp; OS: Not publicly documented</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Voltec</th>
<th>Voltec Engineering: Quote-based</th>
<th>B2B quote only</th>
<th>https://voltecbd.com/product-category/datalogic/</th>
</tr>
<tr class="header">
<th>Datalogic Magellan</th>
<th>Brand portfolio (details Not found)</th>
<th>Quote-based</th>
<th>Detailed specs &amp; OS: Not publicly documented</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm with Voltec</th>
<th>Voltec Engineering: Quote-based</th>
<th>B2B quote only</th>
<th>https://voltecbd.com/product-category/datalogic/</th>
</tr>
<tr class="odd">
<th>Datalogic Heron HD3130</th>
<th>Handheld (HD3130-BKK1B) [91]</th>
<th>Detailed interface, OS, power: Not found</th>
<th>Detailed specs: Not publicly documented</th>
<th>Manufacturer datasheet &amp; doc URL: Not found</th>
<th>Confirm importer warranty</th>
<th>Ubuy BD: Import marketplace listing (no BDT price shown)</th>
<th>Low (cross-border import risk)</th>
<th>https://www.ubuy.com.bd/en/brand/datalogic</th>
</tr>
</thead>
<tbody>
</tbody>
</table>

## **12. Pricing and Procurement Analysis**

Price transparency in Bangladesh splits across three distinct categories. **Verified local retail prices** at Star Tech, Ryans Computers, and Tech Land BD establish dependable procurement benchmarks—such as Zebra DS2208 at 9,500৳–10,300৳, Zebra DS9308 at 13,000৳, Newland NLS-FR40 at 13,400৳–13,800৳, and Sunlux RH10S at 2,700৳

. Computer Village lists competitive prices (e.g., Zebra DS2208 at 9,510৳ and Sunlux XL-2610 at 7,750৳), yet marks prices **Ex Tax**

, so corporate BKL procurement must add applicable VAT. **Indicative marketplace listings** on Daraz (1,634৳–3,288৳ for Netum L5, L8BLPro, and Desktop A5

) ship predominantly from overseas sellers without verifiable domestic service centers. **Quote-based enterprise channels** (Voltec Engineering, Digi-BD, EIT BD

) omit fixed unit pricing online and require formal RFQs.

For a 29-center deployment across Dhaka, Chattogram, and regional hubs

, hardware must be procured as a unified fleet of **32 to 35 units** (29 live center units plus 3 to 6 cold spares—a 10–20% buffer held in Dhaka for next-day courier replacement). Although budget 2D handhelds (2,450৳–4,700৳) cost roughly one-third as much upfront as Zebra, Honeywell, or Newland units (9,500৳–15,000৳), warranty transparency favors established brands: Tech Land BD documents a 1-year warranty on the Newland NLS-FR40

, Digi-BD documents 1 year on the Newland NLS-HR3280-BT

, and Computer Village lists 3 years on the Zebra DS4208

, whereas warranty terms on most budget SKUs are absent from public listings and must be secured in writing prior to award.

## **13. Computer and OS Compatibility**

Because BKL has not supplied center computer specifications, Nimikh must design around mixed Windows desktops, laptops, and varied OS editions. Generic USB HID keyboard-wedge scanners run driver-free across Windows, Linux, and macOS (as explicitly listed on the GTCODESTAR X-760H

). Conversely, **USB VCP (Serial) mode** frequently requires installing signed manufacturer drivers on Windows 10/11, whereas Linux and macOS often bind standard CDC-ACM virtual serial ports automatically if supported by the scanner's USB descriptors.

Five workstation integration hazards must be engineered out during center setup. First, **USB port power stability** matters because CMOS area imagers draw pulse current when aiming LEDs and white floodlights fire (e.g., Zebra DS4208 lists 5VDC ±10% at 275 mA

); plugging into worn PC front-panel headers or unpowered passive hubs causes random disconnects, so rear motherboard USB ports or externally powered hubs must be used. Second, **Bengali IME layout interference** (Avro or Bijoy Bayanno active on Windows) corrupts HID keystroke output, whereas VCP serial streams bypass keyboard layouts entirely. Third, **Windows USB Selective Suspend and sleep timers** freeze idle USB scanners until replugged unless disabled in power policy. Fourth, **asynchronous restart recovery** requires software to poll for COM/USB re-enumeration automatically after boot rather than crashing if the scanner initializes after app launch. Fifth, **multi-scanner desks** are cleanly isolated by unique VCP port assignments (COM3, COM4) but collide under raw HID unless hardware prefixes are strictly configured.

Nimikh must request the following exact workstation details from BKL for every center before finalizing software/hardware integration:

1.  Exact workstation form factor (desktop tower, all-in-one, laptop, or tablet) and approximate hardware age.

2.  Installed operating system and exact edition/version (e.g., Windows 10/11 Home or Pro, Windows 7, Linux, macOS).

3.  Number and type of free USB-A or USB-C ports and physical condition of rear ports.

4.  Screen placement and desk geometry (shared reception monitor vs separate student-facing screen).

5.  Installed keyboards/IMEs (Bijoy, Avro), default browsers (Chrome, Edge), and IMS software dependencies.

6.  Whether Nimikh or local staff hold Windows Administrator rights to install VCP drivers and background services.

7.  Center internet connection type (fiber broadband with ONU/router vs mobile hotspot) and outage frequency.

## **14. Power, UPS, and Accessories**

Frequent load-shedding and voltage fluctuations in Bangladesh make electrical protection essential for any standalone database retaining attendance across restarts. Sudden power loss mid-write risks local database corruption and halts check-ins during busy peak transitions.

Verifiable power hardware is widely stocked at Star Tech, Ryans, Eerna, and PCB Store. Standard offline/line-interactive desktop **UPS units** range from 3,300৳ to 10,450৳ across Apollo (3,300৳–6,699৳)

, Digital X (3,450৳–6,700৳)

, Santak (4,500৳–9,890৳)

, Prolink (3,500৳–23,800৳)

, MaxGreen (650VA line referenced)

, and the KSTAR 1500VA Offline UPS (900W rated load, 230V, 7–20 minutes full-load runtime at 10,450৳)

; Online UPS units start at 20,500৳

. **Router and ONU Mini UPS** models prevent internet drops during blackouts, with verified Star Tech stock including Digital X DX3 (3600mAh, 18W, 650৳), Solitine SOL-2324A (3600mAh, up to 5 hours for one ONU and router, 750৳), MaxGreen DU-B5400 (799৳), Digital X DX8 Plus (8000mAh, 24W, 1,750৳), WGP Optima 302 (10500mAh 27W at 1,850৳; 13500mAh at 2,400৳), Digital X DX10 Plus (10400mAh, 2,000৳), and PC Power PCMU1018C (10400mAh, 2,200৳)

. Verified **surge-protected power strips** include the Huntkey SZM401 4-socket strip (850৳ on Daraz, 36-month warranty claimed

), Huntkey PZC504 5-socket 3-line surge strip (1,999৳ on Daraz

), Belkin Economy Series 8-Socket 2 m Surge Protector F9E800ZB (2,585 BDT at Eerna

), and LDNIO SEW4485 2500W tower (2,890৳ at LDNIO BD

), alongside Ryans' broader 270–3,900 Tk power strip catalog

. Verified Bangladesh unit pricing for standalone third-party scanner stands, powered USB hubs, and desk cable organizers was **not found** in retrieved sources; however, presentation scanners (Zebra DS9308, Newland NLS-FR40, Sunlux XL-2610, HENEX HC-6052) sit natively on reception counters without external brackets

.

**UPS Sizing Method:** Nimikh must not specify a final UPS VA rating until BKL confirms workstation wattage and required backup duration. Sizing requires summing actual connected loads (PC tower/laptop, monitor, and ~1.5W USB scanner), dividing by the UPS power factor (typically ~0.6 on offline units—consistent with KSTAR 1500VA delivering 900W

), adding a 25–30% aging buffer, and matching battery watt-hours to target outage duration. Laptops with healthy batteries may require only a surge strip and router Mini UPS, whereas desktop towers require dedicated 650VA–1200VA+ UPS units secured behind child-inaccessible desk enclosures.

## **15. Failure Modes and Maintenance**

Shared daily operation by children creates predictable hardware, software, and power failure vectors documented below.

| **Failure Mode**      | **Symptoms**                                         | **Root Causes**                                            | **Detection Method**                                       | **Immediate Workaround**                            | **Permanent Recovery**                               | **Preventive Maintenance**                           | **Replacement Implications**                   |
|-----------------------|------------------------------------------------------|------------------------------------------------------------|------------------------------------------------------------|-----------------------------------------------------|------------------------------------------------------|------------------------------------------------------|------------------------------------------------|
| USB Disconnection     | No power LED or scan beep; zero input                | Loose USB plug, bumped desk, pulled cord                   | VCP/local agent port-drop alert (invisible to browser HID) | Reseat USB cable; manual name check-in              | Anchor cable with strain clip/grommet                | Weekly port/plug physical check                      | Replace cable if connector loose               |
| Cable Damage          | Intermittent disconnects when flexed; LED flickers   | Repeated bending at handle strain relief; child pulling    | Flickering aimer; erratic COM port resets                  | Swap in cold-spare scanner or manual entry          | Replace detachable cable (if modular) or full unit   | Prefer fixed presentation scanner; route cord safely | Budget modular cables or central spares        |
| USB Port Failure      | Dead on Port A, works on Port B                      | Worn front-panel jack; surge spike; port brownout          | Windows Device Manager error; unlit scanner                | Move to rear motherboard USB port                   | Add externally powered USB hub or repair port        | Prohibit front-panel PC ports                        | Low cost if powered hub resolves               |
| Configuration Error   | Missing Enter suffix, wrong prefix, or switched mode | Accidental scan of config barcode; firmware glitch         | Payload stays in input box or arrives garbled              | Scan laminated "Factory Reset + Enter Suffix" sheet | Lock programming mode; re-flash via vendor tool      | Keep recovery config card in staff binder            | Zero hardware replacement cost                 |
| Driver Problems       | Scanner beeps normally, app receives nothing         | OS update broke VCP driver; blocked unsigned driver        | Device Manager exclamation mark; missing COM port          | Switch temporarily to HID mode via recovery sheet   | Reinstall signed vendor VCP driver                   | Standardize OS image across centers                  | Zero hardware cost; remote IT support          |
| Dirty Scanning Window | Slow reads, multiple passes needed                   | Sticky fingers, chalk/pencil dust, smudges                 | Visible haze on glass; slow first-pass read                | Wipe window with dry microfiber cloth               | Clean gently with screen-safe lens wipe              | Daily 10-second end-of-day glass wipe                | Scratched glass requires RMA if severe         |
| Reading Failures      | Aimer fires but refuses specific sheet               | Low ink contrast, crumpled corner, glare, unsupported code | Fails identically across two units                         | Manual ID check-in on staff screen                  | Fix desk lighting/angle; escalate print batch to BKL | Test fresh worksheet batches monthly                 | Upgrade to higher-res 2D CMOS if 1D-only fails |
| Device Damage         | Cracked shell, dead sensor, continuous error tone    | Dropped handheld on tile floor; water spill                | Physical cracks; failed boot self-test beep                | Deploy Dhaka/on-site spare; manual check-in         | Vendor warranty RMA or hardware write-off            | Deploy desk-mounted presentation units               | Maintain 10–20% spare pool in Dhaka            |
| Power Interruption    | PC/monitor off; network down                         | Load-shedding, tripped breaker, exhausted UPS              | Sudden blackout; UPS alarm tone                            | Temporary paper sheet; backfill on restore          | Add sized PC UPS + router Mini UPS                   | Quarterly 5-minute UPS load test                     | Replace SLA UPS batteries every 18–24 months   |
| Computer Failure      | OS freeze, blue screen, storage crash                | Disk failure, heat, malware, corrupted DB                  | Unresponsive workstation                                   | Paper or backup tablet check-in                     | OS reinstall + restore automated DB backup           | Automated local + cloud DB backups + UPS             | Separate backup media from local PC disk       |

## **16. Three Hardware Configuration Scenarios**

Because BKL's worksheet identifier format and center workstation specifications remain unverified, no single configuration is declared final. The three setups below benchmark verified Bangladesh retail costs as of December 1, 2026, excluding center PCs (assumed existing) and unpriced accessories such as standalone stands or powered hubs.

**Scenario A: Low-Cost and Simple** pairs an entry-level wired 2D scanner with basic AC surge protection, relying on existing laptop batteries or unbacked center AC power. Using the Star Tech in-stock **Sunlux RH10S** 1D/2D scanner (2,700৳; supports USB-HID and USB-VCP

) and a **Huntkey SZM401** 4-socket surge protector (850৳

), hardware totals **3,550৳ per center** (102,950৳ across 29 centers), rising to **5,300৳ per center** (153,700৳ across 29 centers) if adding a **Digital X DX8 Plus** 8000mAh router Mini UPS (1,750৳

). *Advantages:* Lowest capital cost; 2D CMOS and VCP support prevent immediate symbology or monitoring lock-in. *Disadvantages and Risks:* No stand is included in the listing, forcing small children to pick up and trigger a handheld gun (high drop and cable-yank risk); warranty duration is unverified in the online listing; and desktop PCs remain unprotected during outages. *Suitability:* Viable only for low-volume pilot centers running laptops with healthy batteries under constant staff supervision.

**Scenario B: Balanced Center-Grade Configuration** pairs an enterprise-class 2D wired scanner with a desktop UPS, router Mini UPS, and multi-line surge strip. Using the **Zebra DS2208** 1D/2D corded scanner (9,500৳ at Ryans/Tech Land BD

; 10,300৳ at Star Tech

—confirm stand inclusion or budget a stand separately), an indicative entry **Santak** desktop UPS (starting from 4,500৳

, subject to load audit), a **WGP Optima 302** 10500mAh Mini UPS (1,850৳

), and a **Belkin F9E800ZB** 8-socket surge strip (2,585৳

), hardware totals approximately **18,435৳ per center** (534,615৳ across 29 centers, excluding stand/hub quotes). Substituting the hands-free **Newland NLS-FR40** (13,400৳ at Potaka IT to 13,800৳ at Tech Land BD with a 1-year warranty

) raises the per-center figure to **22,335৳–22,735৳** while removing handheld aiming entirely. *Advantages:* Multi-retailer availability, enterprise optical reliability, VCP capability, and full power continuity. *Disadvantages and Risks:* If DS2208 units ship without stands, child ergonomics degrade noticeably. *Suitability:* Optimal baseline blueprint for full 29-center rollout once worksheets and PC loads are confirmed.

**Scenario C: Robust High-Volume Shared-Use Configuration** prioritizes effortless hands-free child scanning and zero single-point downtime during peak arrival waves. Each center receives a **Zebra DS9308** hands-free 2D presentation scanner (13,000৳ at Star Tech/Ryans

; alternatively, the **Honeywell Voyager 1950GSR** at 15,000৳

if stand inclusion is confirmed), an on-site cold-spare **Sunlux RH10S** (2,700৳

), a **KSTAR 1500VA** offline UPS (900W load, 10,450৳

, subject to load audit), a **WGP Optima 302** 13500mAh Mini UPS (2,400৳

), and a **Belkin F9E800ZB** surge strip (2,585৳

). Per-center hardware totals **31,135৳** with the on-site spare (902,915৳ across 29 centers), or **28,435৳** if spares are pooled regionally in Dhaka. *Advantages:* True two-handed worksheet presentation with zero trigger wear or drop exposure; instant branch recovery via on-site spare; extended power ride-through. *Disadvantages and Risks:* Highest capital outlay (~8.25–9.03 lakh BDT before tax/mounts); requires confirming reception counter layout so presentation units are shielded from bumps and direct doorway glare. *Suitability:* High-enrollment flagship centers in Dhaka and Chattogram experiencing dense back-to-back student arrivals.

## **17. Hardware Comparison Matrix**

Qualitative criteria replace fabricated numeric scoring across all twelve required dimensions.

<table>
<colgroup>
<col style="width: 21%" />
<col style="width: 25%" />
<col style="width: 26%" />
<col style="width: 26%" />
</colgroup>
<thead>
<tr class="header">
<th><strong>Dimension</strong></th>
<th><strong>Scenario A: Low-Cost (Sunlux RH10S)</strong></th>
<th><strong>Scenario B: Balanced (Zebra DS2208 / Newland NLS-FR40)</strong></th>
<th><strong>Scenario C: Robust (Zebra DS9308 + RH10S Spare)</strong></th>
</tr>
<tr class="odd">
<th>Code Compatibility</th>
<th><p>Broad (1D/2D CMOS 640×480</p>
<p>; unverified on BKL sheets)</p></th>
<th><p>Broad (1D/2D; FR40 offers 1280-px sensor</p>
<p>; unverified on BKL sheets)</p></th>
<th>Broad (1D/2D enterprise optics; unverified on BKL sheets)</th>
</tr>
<tr class="header">
<th>Reliability</th>
<th>Moderate (budget internals; single unit)</th>
<th>High (enterprise build + UPS backup)</th>
<th>Very High (enterprise presentation + instant spare)</th>
</tr>
<tr class="odd">
<th>Child Usability</th>
<th>Low–Moderate (handheld aiming &amp; trigger unless stand added)</th>
<th>Moderate on DS2208 (stand-dependent); High on NLS-FR40</th>
<th>High (true hands-free presentation, no trigger)</th>
</tr>
<tr class="header">
<th>Speed</th>
<th><p>Good (60 FPS</p>
<p>)</p></th>
<th><p>High (up to 76.2 cm/s swipe on DS2208</p>
<p>)</p></th>
<th>Very High (instant auto-sense presentation)</th>
</tr>
<tr class="odd">
<th>Device Status Monitoring</th>
<th>Supported via VCP/local bridge (blind in browser HID)</th>
<th>Supported via VCP/local bridge</th>
<th>Supported via VCP/local bridge</th>
</tr>
<tr class="header">
<th>Operating-System Support</th>
<th><p>USB-HID / USB-VCP (cross-OS compatible</p>
<p>)</p></th>
<th>USB-HID / VCP / RS232</th>
<th>USB corded (exact OS/VCP driver docs to verify)</th>
</tr>
<tr class="odd">
<th>Safety</th>
<th>Low–Moderate (exposed handheld cord; no PC UPS)</th>
<th>High (Belkin surge + PC/router UPS; routed cord)</th>
<th>Very High (weighted desk base + full surge/UPS)</th>
</tr>
<tr class="header">
<th>Durability</th>
<th>Entry-grade; high handheld drop risk</th>
<th>Enterprise-grade</th>
<th>Enterprise-grade; minimal drop exposure</th>
</tr>
<tr class="odd">
<th>Availability</th>
<th><p>High (In Stock at Star Tech &amp; CV</p>
<p>)</p></th>
<th><p>High (stocked across 3–4 major BD retailers</p>
<p>)</p></th>
<th><p>High (Star Tech &amp; Ryans</p>
<p>)</p></th>
</tr>
<tr class="header">
<th>Warranty</th>
<th>Unverified in Star Tech snippet (confirm at PO)</th>
<th><p>1 yr documented on NLS-FR40</p>
<p>; verify DS2208</p></th>
<th>Confirm written warranty with Star Tech/Ryans</th>
</tr>
<tr class="odd">
<th>Local Support</th>
<th>Standard retailer swap</th>
<th>Strong multi-retailer + AIDC vendor coverage</th>
<th>Strong multi-retailer coverage + on-site spare</th>
</tr>
<tr class="header">
<th>Indicative Price (excl. PC)</th>
<th>3,550৳–5,300৳ / center</th>
<th>~18,435৳–22,735৳ / center</th>
<th>~28,435৳–31,135৳ / center</th>
</tr>
</thead>
<tbody>
</tbody>
</table>

## **18. Physical Pilot and Validation Plan**

Nimikh must execute a controlled physical pilot in Dhaka using at least one 2D presentation scanner (e.g., Zebra DS9308 or Newland NLS-FR40) and one handheld unit (e.g., Zebra DS2208 or Sunlux RH10S) against authentic BKL worksheets and a representative center PC before fleet procurement. Acceptance thresholds should be set collaboratively with BKL after baseline measurements rather than invented beforehand.

1.  **Code-Format Identification**: Inspect 20+ real BKL Math and English worksheets across beginner through advanced levels (plus Bengali sheets if active

2.  ) under magnification to verify symbology, student vs worksheet encoding, and bar/module size.

3.  **Scanner Compatibility Verification**: Test candidate scanners in both USB HID and USB VCP modes against every discovered worksheet marking and any backup BKL student label or scan card.

4.  **Cross-Program Variance**: Validate uniform scanning across loose single sheets, thick stapled packets, bound workbooks, and both Math and English curriculums.

5.  **Print-Quality Stress Test**: Scan crisp sheets alongside crumpled, erased, pencil-marked, photocopied, and clear-plastic-sleeved packets.

6.  **Angle and Distance Mapping**: Measure minimum/maximum reading distances (cm) and pitch/roll/skew tolerances to define counter placement templates.

7.  **Lighting and Glare Simulation**: Evaluate read consistency under dim indoor fluorescent lighting, direct overhead LED glare, and afternoon doorway sunlight.

8.  **Consecutive Multi-Student Scans**: Scan 20 distinct packets sequentially at realistic queue speed to verify zero dropped or merged characters.

9.  **Accidental Repeat Scans**: Hold a worksheet steady in front of an always-on presentation scanner for 5 seconds and double-pass it to validate duplicate-scan debouncing.

10. **Multi-Child Ergonomic Observation**: Observe 10+ children across ages 4–12+ scanning unassisted, logging reach strain and aiming failures.

11. **Computer Restart Recovery**: Reboot the center PC with the scanner attached and confirm automatic VCP/HID readiness without replugging.

12. **USB Disconnect and Reconnect**: Unplug the scanner mid-session, wait 10 seconds, reconnect to the original and an alternate USB port, and verify readiness indicator accuracy.

13. **Software Restart Recovery**: Force-quit and relaunch the attendance client while the scanner stays connected to confirm clean port re-acquisition.

14. **Driver Recovery**: Test Windows sleep/wake cycles and non-admin standard user accounts to confirm VCP driver persistence.

15. **Child Usability and Acoustics**: Verify reduced buzzer volume, glare shielding, and cable strain anchoring under vigorous child handling.

16. **Busy-Center Simulation**: Run a 15-minute peak simulation combining rapid arrivals, departures, duplicate taps, and invalid/unknown code rejections.

**Recommended Pilot Metrics:** Log *First-Pass Successful Scan Percentage*, *Unrecoverable Failed Scan Count*, *Median Scan-to-Screen Latency (ms)*, *Duplicate Input Trigger Rate* (critical for always-on presentation scanners), *Staff Assistance Frequency (%)*, and *Mean Reconnection Recovery Time (seconds)*.

## **19. Recommendations and Technical Implications**

Synthesizing findings strictly by evidence classification yields clear operational guardrails for Nimikh's proposal. Under **Verified Facts**, official Kumon worksheet samples show curriculum sheet designations rather than confirmed student barcodes

; global Kumon check-in platforms print QR labels/cards or issue NFC fobs

; standard browser HID keyboard emulation cannot monitor physical scanner readiness

; and 2D wired scanners from Zebra, Honeywell, Newland, Sunlux, Winson, Deli, and GTCODESTAR are stocked locally in Bangladesh

. Under **Industry Best Practices**, fixed shared kiosks should use 2D CMOS imagers rather than 1D lasers, wired USB rather than Bluetooth, VCP/local-bridge integration rather than browser-only HID when readiness monitoring is required, and load-verified UPS plus surge protection.

Under **Informed Recommendations**, Nimikh should first **anchor its commercial proposal on a mandatory Worksheet Verification Gate**, advising BKL upfront that if actual sheets carry only curriculum codes (M26a, 3A 27a), Nimikh can cleanly print student-specific QR or Code 128 stickers/cards for packet folders without changing the scanner hardware. Second, Nimikh should **prioritize hands-free 2D presentation scanners** (such as Zebra DS9308 at 13,000৳

or Newland NLS-FR40 at 13,400৳–13,800৳

) paired with a **native desktop app or local USB/VCP bridge service** to guarantee child usability, focus immunity, and genuine connection alerts. Third, Nimikh should **procure centrally through Tier-1 Dhaka retailers or vetted AIDC vendors** with written 1-year+ warranty terms and a 10–20% spare pool, avoiding overseas marketplace listings.

## **20. Assumptions and Evidence Gaps**

Four explicit **Assumptions** underpin the scenario budgets and integration analysis: existing BKL centers already possess functional PCs or laptops with working USB ports at the entrance desk; reception counters can accommodate a compact scanner and UPS enclosure; center broadband routers are suitable for DC Mini UPS backup; and BKL will either supply scannable worksheets or approve printed student barcode/QR labels on packets or cards.

Critical **Evidence Gaps** remain unresolved until BKL engagement and vendor RFQs: physical BKL worksheets have not been inspected to confirm symbology, student encoding, or print contrast; official manufacturer PDF datasheets were not retrieved in available sources for the exact local SKUs (leaving official IP ingress ratings, drop specs, and VCP Windows driver links *Not publicly documented*); Tier-1 retailers and AIDC vendors have not yet supplied written manufacturer authorization or formal bulk warranty SLAs; and unit pricing for standalone scanner stands, externally powered USB hubs, and desk cable-routing kits remains *Not found*.

## **21. Questions Nimikh Must Ask BKL**

Nimikh should obtain written answers from BKL on the following items prior to finalizing the PRD, SDD, or hardware BOM:

1.  Can BKL provide 5–10 physical sample Math and English worksheets across beginner and advanced levels (plus any Bengali worksheets), along with any student folders, stickers, or ID cards used in centers?

2.  Do existing worksheets carry any barcode or QR code, and does that code identify the individual student or solely the curriculum sheet?

3.  If worksheets identify only the curriculum sheet, will BKL authorize center-printed student QR or Code 128 labels on packet covers or laminated student scan cards?

4.  When a student studies both Math and English in one visit, should one identifier cover the visit or separate scans per subject?

5.  What is the peak arrival and departure throughput (students per 15 minutes) at BKL's busiest Dhaka center?

6.  What exact computer types, operating systems, OS versions, free USB ports, and Bengali input software (Avro/Bijoy) are deployed across all 29 centers?

7.  Do center computers permit installing signed VCP drivers or a lightweight local background bridge service under existing IT policies?

8.  What is the reception desk height, counter depth, distance to wall power outlets, and ambient sunlight/glare exposure at typical entrances?

9.  Which centers currently own functional UPS units or backup generators, what is each PC and monitor's power draw, and what outage runtime (minutes) does BKL require?

10. Will BKL procure hardware centrally for all 29 centers (plus central spares) or ask individual franchise owners to buy locally?

## **22. Sources and Bibliography**

All sources were accessed on December 1, 2026 unless otherwise noted.

**Official Kumon and BRAC Kumon Documentation**

- \[18\] Kumon Singapore, *Table of Learning Maths* (https://kumon.sg/wp-content/uploads/2021/08/Table-of-Learning-Maths.pdf) — Sample worksheet identifier 5A24b.

- \[30\] BRAC Kumon Limited, *How Kumon Works* (https://brac-kumon.com.bd/how-kumon-works/) — Daily worksheet center routine.

- \[31\] BRAC Kumon Limited, *Books* (https://brac-kumon.com.bd/books/) — Retail workbook codes (00C, 00E, 00XP).

- \[32\] BRAC Kumon Limited, *Enrolment Booklet* (https://brac-kumon.com.bd/wp-content/uploads/2024/03/Enrolment-Bookolet-BRAC-Kumon-Ltd.pdf) — Completion time and score recording.

- \[33\] BRAC Kumon Limited YouTube Channel (https://www.youtube.com/channel/UCUNmyB0oD0bSIyjCXY8-0Dg/videos) — Worksheet sorting and packaging operations.

- \[34\] BRAC Kumon Limited Homepage (https://brac-kumon.com.bd/) — Math/English programs and age bands (4–5, 6–12, 12+).

- \[35\] Kumon UK, *Expansion in Bangladesh* (https://www.kumon.co.uk/blog/expansion-in-bangladesh-brings-kumons-total-to-55-countries) — Bengali worksheet initiative.

- \[43\] Apple App Store, *My Kumon* (https://apps.apple.com/in/app/my-kumon/id1501794960?l=bn) — Center selection barcode in app.

- \[3\], \[44\], \[70\] Official *Kumon Connect* pages (https://www.kumon.com/kumon-connect, https://id.kumonglobal.com/kumon-connect/, https://www.kumon-me.com/dubai/kumon-connect/) — Tablet digital study platform.

- \[56\] Kumon North America, *Sample Math Worksheet* (https://www.kumon.com/assets/us-en/pdfs/math_english_sample_worksheet.pdf) — Official Math sample sheet format (M26a).

- \[57\] Kumon North America, *Sample Reading Worksheet* (https://www.kumon.com/assets/us-en/pdfs/reading_english_sample_worksheet.pdf) — Official Reading sample sheet format (3A 27a).

- \[76\] Kumon Indonesia, *Kumon Worksheets* (https://id.kumonglobal.com/kumon-worksheets/) — Math program size (4,420 worksheets).

- \[77\], \[78\], \[81\], \[82\] BRAC Kumon Franchise & Center Pages (https://brac-kumon.com.bd/franchise-details/, https://brac-kumon.com.bd/brac-kumon-franchise-referral/, https://brac-kumon.com.bd/center/basabo/, https://brac-kumon.com.bd/center/uttara-sector-3/) — Center footprint across Dhaka and Chattogram.

- \[83\] BRAC Official, *BRAC Kumon Ltd* (https://www.brac.net/solutions/investments/brac-kumon-ltd/) — Operational scale: \>7,000 learners across 29 centers nationwide.

**Third-Party Kumon Platforms, Guides, and Web Standards**

- \[1\] Koloku (https://koloku.app/) — Kumon attendance app using QR badges, external scanners, and K-SIS import.

- \[2\], \[67\] Schedulo (https://schedulo.ca/faq, https://schedulo.ca/blog/kumon-digital-check-in-compliance-canada) — Printed QR/barcode cards and doorway flow.

- \[4\], \[42\], \[52\] TapInPass (https://tapinpass.com/help, https://tapinpass.com/blog/whats-new-october-2026) — NFC fobs, printed QR Avery 5160 labels, K-SIS ID import, camera focus pitfalls.

- \[5\], \[7\], \[9\], \[10\], \[11\], \[12\], \[21\], \[46\], \[50\], \[51\], \[68\], \[69\] Supporting Kumon ecosystem docs (Takeshi Database, The Center Book, BQA Kumon review, Grading Tool, kumon-worksheet-generator, third-party QR quizzes, and Kumon Connect Device Check).

- \[131\] MDN Web Docs, *HID.getDevices() — WebHID API* (https://mdn2.netlify.app/en-us/docs/web/api/hid/getdevices/) — Secure context and permission model for browser HID access.

**Bangladesh Hardware Retailers, AIDC Vendors, and Marketplaces**

- \[24\], \[28\], \[61\], \[63\], \[65\], \[86\], \[87\], \[108\]–\[123\], \[132\], \[134\] Star Tech (https://www.startech.com.bd/office-equipment/Barcode-Scanner, UPS and Mini UPS catalogs) — Verified scanner, UPS, and Mini UPS BDT pricing.

- \[27\], \[29\], \[62\], \[64\], \[126\] Ryans Computers (https://www.ryans.com/category/barcode-scanner) — Zebra DS2208, DS9308, Zebex Z-3220, power strips.

- \[25\], \[66\], \[93\], \[99\] Tech Land BD (https://www.techlandbd.com/accessories/barcode-scanner) — Zebra, Honeywell, Newland NLS-FR40, HENEX, Sunlux, Netum, and fixed-scanner pricing guide.

- \[92\] Computer Village (https://www.computervillage.com.bd/barcode-scanners, catalog updated Nov 28, 2026) — Ex-Tax BDT prices and seller-listed specs for Sunlux, Zebra, and Honeywell.

- \[26\], \[88\], \[94\], \[95\], \[97\], \[100\]–\[103\], \[105\]–\[107\] Specialist AIDC & Reseller Sites: EIT BD (eit.com.bd), Digi-BD (digi-bd.com), Voltec Engineering (voltecbd.com), Potaka IT (potakait.com), Annex Trade BD (annextradebd.com), Eagle Trade BD (eagletradebd.net), Hossain Electronics & Computer (hec.com.bd), DreamTech (dreamtechbd.com), datalogicbd.com/E-shop/, komdaame.com.

- \[91\], \[104\], \[124\], \[125\], \[128\]–\[130\] Marketplaces and Power Accessories: Daraz BD (daraz.com.bd), Ubuy BD (ubuy.com.bd), Eerna (eerna.com.bd), LDNIO BD (ldnio.com.bd), PCB Store (pcbstore.com.bd), Skyland (skyland.com.bd).

## **23. Confidence Assessment**

- **Kumon Worksheet Identifier Format (Low / Unverified):** Official samples demonstrate human-readable curriculum sheet codes only, and no BKL Bangladesh worksheet was available for inspection. Physical code validation is mandatory.

- **USB HID, VCP, and Browser Monitoring Limits (High):** Grounded in MDN WebHID security documentation and standard OS USB driver behavior.

- **Bangladesh Retail Pricing and Stock (High for Tier-1 Retailers; Low for Unlisted/Marketplace SKUs):** Star Tech, Ryans, Tech Land BD, and Computer Village provide verifiable December 2026 BDT figures; however, official manufacturer PDF datasheets, budget SKU warranties, and formal distributor authorizations require direct verification.

- **UPS and Power Sizing (Medium):** Local desktop UPS, Mini UPS, and surge strip pricing is verified, while exact VA sizing intentionally awaits BKL's workstation load data.

## **24. Final Section: Decisions and Open Questions for the PRD and SDD**

| **PRD / SDD Decision Area**               | **Current Technical Status & Engineering Handoff**                                                                                                                                                                                                                                                                                  |
|-------------------------------------------|-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------|
| Worksheet Identifier Format               | **UNKNOWN**. PRD/SDD must not hardcode QR or 1D-only assumptions; data model must support either a native worksheet code (if verified) or a center-printed student QR/Code 128 label/card mapped to student IDs.                                                                                                                    |
| Hardware Validation Gate                  | Obtain 5–10 physical BKL Math/English worksheets (plus any Bengali sheets/labels) and validate against candidate 2D presentation and handheld units before BOM approval.                                                                                                                                                            |
| Preferred Scanner Categories & Trade-offs | Hands-free 2D CMOS presentation scanners (Zebra DS9308 13,000৳; Newland NLS-FR40 13,400৳–13,800৳) maximize child usability and drop resistance; 2D handhelds on auto-sense stands (Zebra DS2208 ~9,500৳ + stand) offer modest savings if stands are included; budget handhelds (2,450৳–4,700৳) carry higher drop and warranty risk. |
| Connection Protocol Decisions             | Mandate **USB wired** exclusively for fixed entrance kiosks (reject Bluetooth/2.4GHz cordless). Default to **USB VCP (Serial)** if target scanners and BKL admin rights permit VCP drivers; retain **USB HID with unique prefix + Enter terminator** as fallback.                                                                   |
| Browser vs Desktop Integration            | Pure browser apps using USB HID keyboard emulation cannot verify scanner readiness and suffer focus theft. SDD should evaluate a native desktop shell (e.g., Electron/Tauri) or a lightweight local USB/VCP bridge service feeding the web UI, or Web Serial on strictly compatible VCP devices.                                    |
| Scanner Status-Monitoring Limits          | Explicitly prohibit equating idle time (zero scans) with scanner disconnection. Implement true USB VID/PID or VCP port state polling in a local/desktop layer, or define a manual "Test Scan" readiness check if forced onto browser-only HID.                                                                                      |
| Child-Friendly Placement                  | Specify child-reachable counter height (~65–75 cm), downward-tilted presentation window shielded from doorway glare, rear-routed strain-relieved USB cables, and muted buzzer volume.                                                                                                                                               |
| Workstation & Peripheral Needs            | Require rear motherboard USB ports (or externally powered USB hubs), disabled Windows USB Selective Suspend, English keyboard layout lock during HID use, and crash-safe local storage persistence.                                                                                                                                 |
| UPS and Power Decisions                   | Mandate surge protection (Belkin/Huntkey) and broadband Mini UPS (1,750৳–2,400৳) per center; defer workstation UPS VA/wattage selection until BKL supplies PC/monitor power loads and desired runtime.                                                                                                                              |
| Failure Handling & Fallbacks              | Provide instant staff name/ID check-in fallback, configurable duplicate-scan debounce (blocking accidental lingering reads on always-on presentation scanners), unknown-code rejection without database writes, and a 10–20% central spare scanner pool in Dhaka.                                                                   |
| Required BKL Computer Specs               | Confirm per-center PC form factor, OS/version, admin privileges, free USB ports, installed Bangla IMEs (Avro/Bijoy), browser versions, desk layout, existing UPS units, and internet connection type.                                                                                                                               |
| Procurement Risks                         | Ordering 1D-only scanners before sheet inspection; unbudgeted VAT on "Ex Tax" quotes; misleading vendor domains; undocumented warranties on budget SKUs; zero-support overseas marketplace listings.                                                                                                                                |
| Pre-Production Hardware Tests             | Complete all 15 tests in the Section 18 physical validation protocol—including child usability observation, glare testing, power/USB disconnect recovery, and peak arrival queue simulation—before fleet procurement.                                                                                                               |
