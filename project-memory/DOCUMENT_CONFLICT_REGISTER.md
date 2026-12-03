# Document Conflict Register

Every known disagreement between sources, with the resolution engineering applies. Order of authority: DOCUMENT_INDEX.md "Authority hierarchy". A resolution here never overrides a later BKL decision; when BKL decides, record it in PROGRESS_TRACKER.md (decision log) and update the affected row.

Sections:

1. Conflicts between research tracks resolved by the package (DOC-030 'Conflicts', CNF-01..CNF-30). This table is generated.
2. Contradictions found and fixed by the package's own audit (QA-001 s.8).
3. Conflicts and ambiguities found while building this knowledge base (KB-CNF-*), with the resolution adopted.
4. Open issues that are not contradictions (QA-001 s.9). These are tracked in MISSING_INFORMATION_REGISTER.md.

## 1. Research-track conflicts resolved in the package (CNF)

<!-- BEGIN GENERATED:cnf -->
Source: DOC-030 workbook (`docs/source/v2/csv/BKL-DOC-030_...__Conflicts.csv`). 30 conflicts between research tracks, each with the resolution adopted by the v2 package. The resolution column is binding for engineering unless BKL decides otherwise.

| ID | Topic | Tracks involved | Resolution | Basis | Residual note | BKL / counsel confirmation |
|---|---|---|---|---|---|---|
| CNF-01 | Bangladesh data-protection law name and status | T3, T17, T19 (PDPA 2026); T6 (draft law); T12, T14, T16, T20, T22, T23, T24 (PDPO 2025) | Cite Personal Data Protection Act 2026 (Act No. 63 of 2026); mark section numbers 'to verify'. | Track 25 C1 and s.2 (Priority 1). | Official English text not opened; counsel must confirm. | Yes (counsel) |
| CNF-02 | Cyber-security law name | T6 (Cyber Security Act 2023); T19 (Cyber Suraksha Act 2026, Act No. 81) | Use 'Cyber Security Act 2026' with a note that Track 19 renders it 'Cyber Suraksha Act 2026'. | Track 25 C2 and s.6. | Act number per T19 unverified by T25. | Yes (counsel) |
| CNF-03 | Regulator name | T24 ('National Data Governance Authority'); T19 (National Data Management Authority under Act No. 80) | Use 'National Data Management Authority'. | Track 25 s.6. | Authority not yet operational (T3, T17). | No |
| CNF-04 | BKL size | T1/T2/T23 (35 centers, ~10,000, Apr 2026); T5/T14/T8 (29 centers, 7,000); T11 (32 centers, 10,000+); T1 directory (47 addresses) | 38 centers and over 10,000 learners as of July 2026; learners may be subject enrollments; size the system for at least 50 centers. | Track 25 C3 (KUMON Japan release 10 Nov 2026). | Actual active students per center unknown (OQ). | Yes |
| CNF-05 | Track 6 currency | T6 dated 31 Mar 2026 (prices, law) vs T24/T25 (1 Dec 2026) | Use T6 only for the Bangladesh infrastructure picture; prices from T24; law from T25 s.2. | Track 25 C4. | None material. | No |
| CNF-06 | Overall architecture | T4 (local-first per center), T6 (A or C), T10 (offline options A-D), T16 (C1), T20 (Option B), T24 (hybrid) | One central cloud modular monolith with PostgreSQL plus an offline-tolerant browser scan station (cached minimal roster, durable queue); companion agent only if the pilot shows need; no full database per center PC. | Track 25 C5. | Maximum offline duration is a BKL decision (OQ-004). | Yes (offline depth) |
| CNF-07 | Scanner 'connected' indicator | T13 (S8 within 5 s of disconnection); T15/T22 (keyboard mode cannot detect); T24 (Web Serial preferred) | Honest status: 'last scan received' and test card for keyboard mode; true 'connected' only with virtual-COM + Web Serial (Chrome/Edge) or a companion agent. BKL decides if a live light is mandatory. | Track 25 C6. | Model support for VCP unverified. | Yes (OQ-007) |
| CNF-08 | Duplicate / repeat window length | T10 (5-10 s), T15 (60-120 s), T24 (~2 min), T9/T25 (debounce ~2 s + guards) | Debounce about 2 s at capture (configurable) plus T9 guard windows: arrival guard 5 min, departure guard 2 min, all provisional and per-center. | Track 25 s.3 'not conflicts' and Track 9 (authority for rules). | Final values set by BKL after pilot. | Yes (OQ-006) |
| CNF-09 | Child screen content | T9 (first name + time), T11 (first name + Welcome/Goodbye), T15 (name or photo), T16 (first name + initial), T19 (first name/nickname 2-3 s), T20 (stay time on departure; red for unknown), T3 (personal symbol default) | Short display name only, shown about 3 s in arrival/departure states; never surname, ID, code, time, duration, history or lists; amber not red; alternatives (generic, personal symbol) configurable per center and tested. | Tracks 13, 2, 3 are subject authority for child interaction (Brief Part 4). | BKL chooses display rule after usability round 1 (OQ-021). | Yes |
| CNF-10 | Session state names | T12 ('Complete'), T17 ('unclosed'), T9 (Open/Closed/Incomplete/Voided) | Use T9 states; staff-facing words may say 'visit' and 'complete' in UI copy mapped to Closed. | Track 9 authority for rules. | None. | No |
| CNF-11 | What the station may read | T19 (submit + status only), T16/T18 (minimal present list), T20 SEC-004 (roster summary) | Station credential may submit scans, report status, and download a minimal roster (code hash or value, internal ID, short display name, status) for offline use; it never reads lists, history or other students' details. | Track 25 C5 requires cached roster; Track 19 minimisation. | Roster cache content reviewed in DPIA (DOC-050). | No |
| CNF-12 | Clock-drift flag threshold | T20 (2 min), T9 (60 s) | Use 60 s tolerance (T9 BR-ATT-031); record both device and server time. | Track 9 authority for rules. | BKL may change. | Yes (low) |
| CNF-13 | Audit-log retention | T19 (5 years, PDPA records of processing), T20 OBS-010 (3 years provisional), T22 (as long as attendance records) | Open question; design supports a configurable period; default proposal: keep audit records at least as long as the attendance records they explain, minimum 5 years pending counsel. | No authority resolves it; legal question. | Counsel and BKL decide (OQ-016). | Yes |
| CNF-14 | Restore-test frequency | T19 (monthly test + quarterly full), T20 (quarterly drill), T22 (weekly automated, quarterly PITR, yearly full DR, twice-yearly station drill), T24 (quarterly) | Combined schedule: weekly automated restore check, monthly restore test, quarterly point-in-time drill reported to BKL, yearly full DR rebuild, twice-yearly station replacement drill. | Most protective combination; T22 is operations authority. | Cost of drills priced in support (DOC-025). | Yes (schedule approval) |
| CNF-15 | Backup retention | T19 (30-35 days), T20 (35 daily + 12 monthly), T22 (35 daily, 12 weekly, 12 monthly), T24 (7-day PITR + 35 daily + 12 monthly off-site) | 7-day PITR window (managed DB) + off-site encrypted dumps 35 daily, 12 weekly, 12 monthly, + monthly isolated copy; BKL final. | T22/T20 combined; T24 prices. | BKL record-keeping rules may need longer. | Yes |
| CNF-16 | Dashboard latency target | T21 (3 s), T20 (5 s p95) | Use T20 NFR: new event visible within 5 s p95. | Track 20 is NFR authority. | Measured in pilot. | Yes (targets) |
| CNF-17 | Scan endpoint name | T16 (/api/v1/scan-events), T18 (/api/v1/scans) | Use POST /api/v1/scans. | Track 18 is API authority. | None. | No |
| CNF-18 | Inactive student scan | T18 (warn and record with override), T9/T11/T8 (no attendance) | Inactive, withdrawn, revoked or other-center scans create no attendance; staff may record a manual entry with reason if policy allows. | Track 9 authority for rules; brief requirement F. | BKL confirms statuses. | Yes |
| CNF-19 | Arrival guard / minimum stay | T1 (cooldown 2-5 min), T10 (min stay 10-15 min), T9 (5 min) | Use T9 provisional 5 min arrival guard, configurable per center. | Track 9 authority. | Pilot data may change it. | Yes |
| CNF-20 | Hosting location | T17 R-15 (default Bangladesh hosting), T16/T24 (Singapore/Bangalore/Mumbai), T6 (Singapore or BD per counsel) | Singapore (or Mumbai/Bangalore) provisional with a priced Bangladesh-hosted fallback; final after counsel review. | Track 25 G4. | Classification of child attendance data under s.29 unconfirmed. | Yes (counsel) |
| CNF-21 | Roles | T24 (2-3 roles), T12 (Assistant, Instructor, HO viewer, HO admin, Tech admin), T14 (5 + station), T19 (7 roles) | Seven provisional roles per Track 19 mapped to Track 14 names; HQ Viewer enabled only if BKL approves. | Track 19 is security authority. | BKL confirms hierarchy (OQ-012). | Yes |
| CNF-22 | Interface languages | T24 A8 (English with Bangla labels on child screen), T13/T23/T14 (Bangla first + English; full bilingual staff UI) | Bangla-first bilingual child station and full Bangla/English staff UI; T24 cost assumption A8 flagged for re-estimation in DOC-029. | Tracks 13 and 14 subject authority. | Effort delta not priced by research. | Yes |
| CNF-23 | Pilot length and centers | T24 (1-2 Dhaka centers, 3-4 weeks), T21 (Dhaka + non-Dhaka, at least one full month), T23 (>= 1 full calendar month, 6-10 weeks illustrative), T20 (4 weeks >= 2 centers), T10 (two contrasting centers 4-6 weeks) | At least one full calendar month including the month-end AB step, at two contrasting centers (one Dhaka, one outside Dhaka if BKL agrees), with paper register in parallel; timeline extends T24's estimate accordingly. | Tracks 21 and 23 are QA/rollout authorities. | BKL names centers and dates (OQ-024). | Yes |
| CNF-24 | Commissioning check-out display | T23 (check-out 'shows the stay duration'), T13 (no duration on child screen) | Duration shown on the staff screen only. | Track 13 authority. | None. | No |
| CNF-25 | Package A offline buffer | T24 Package A (no offline buffer) vs T25 C5 (offline-tolerant station default) | Package A kept as T24 priced it but labelled as not meeting the T25 default; Nimikh recommends Package B. | Track 25 C5. | BKL package choice. | Yes |
| CNF-26 | Unknown-code colour | T20 (red), T13/T3/T2 (amber, never red) | Amber attention colour with 'Ask your teacher'. | Track 13 authority. | Validate in usability tests. | No |
| CNF-27 | Retention of attendance data | T24 A7 (3 years online default), T20 OBS-010, T17 (BKL sets) | No legal period found; propose 3 years online then archive as a placeholder pending BKL and counsel. | Track 24 commercial assumption only. | Legal period unknown. | Yes |
| CNF-28 | Franchise listing counts | T22 (27 locations), T24 (26 listings), T19 (18 Dhaka + 5 + 4) | Report as public franchise-listing counts, not center counts; use T25 C3 for size. | Track 25 C3. | Listing changes over time. | No |
| CNF-29 | Duration display rounding | T9 (whole minutes rounded down; sums from raw seconds), T12 (whole minutes) | T9 rule applies in all reports and screens. | Track 9 authority. | BKL may choose another rounding. | Yes (low) |
| CNF-30 | Server timeout vs child processing state | T20 (3 s server timeout then local queue), T13 (Processing shown after 1 s; 5 s timeout to S9) | Station waits up to 3 s for server acknowledgment, then commits to the durable local queue and shows success; if neither server nor local store confirms within 5 s, show S9 'Not saved - ask your teacher'. | T20 NFR authority + T13 child authority combined. | Tuned in pilot. | No |
<!-- END GENERATED:cnf -->

## 2. Contradictions fixed during the package audit (QA-001 s.8)

Source: `docs/source/v2/BKL-QA-001_Cross-Document-Consistency-Audit-Report.md` s.8 (L309-L329). These were fixed in v2 before issue. Engineering consequences:

| Found (QA-001 s.8) | Documents | Fix in v2 | Engineering consequence |
|---|---|---|---|
| DOC-001 scope table put second-person approval, import with dry run and the center switcher in the production release; the register has them in the pilot | 001, 003 | Table aligned to the register | Use REG-002 phases (MASTER_REQUIREMENTS.md); DOC-001 tables are not a scope source |
| DOC-003 pilot release defined as 'P1 Should where marked pilot' (nothing marked) | 003 | Pilot = all P1 Must and Should; FR-062 if time allows | Pilot scope = phase P1 rows; FR-062 (Could) last |
| DOC-031 labelled P1P requirements 'pilot-only' | 031 | Relabelled 'production release (P1P)' | P1P is needed before national rollout, not for pilot start |
| DOC-005 rule tables omitted BR-ATT-033, 035, 036 | 005 | Rules added (s.4, s.9) | Domain package implements all 36 BR-ATT rules |
| DOC-009 had no coverage of station states S0-S12 | 009 | State-to-wireframe table (s.5) | Station implements S0-S12 per DOC-009 s.5 |
| No entity for reporting-period locks (BR-ATT-027, FR-051) | 013, 014, 015 | `reporting_period` entity and API resource added | Table `reporting_period`; resource `reporting-periods` |
| DOC-015 lacked settings, users/roles, device enrolment resources | 015 | Added as Nimikh additions to Track 18's list | Those endpoints are in scope (API-012) |
| Test evidence named a table `scan_event`; DOC-013 calls it `raw_scan_event` | 021, REG-002 | Renamed | Table name `raw_scan_event` |
| DOC-006 day-close, admin and import flows lacked steps | 006 | Steps and workflow-to-state table added | Use DOC-006 s.11, s.13 steps |
| DOC-000 omitted client decisions B2, B3, B7, B8 | 000, 032 | B1-B10 mapped to OQs | MISSING_INFORMATION_REGISTER.md uses B1-B10 |
| Bangla complex-script size not set in Word/PDF | All with Bangla | Fixed | No code impact |
| British spelling 'centre' | 025, 053 | 'center' | Code and UI text use 'center' |
| DOC-053 conflict row mis-attributed a Track 9 point | 053 | Citations corrected | None |
| DOC-054 contact table placeholder | 054 | Caption states who fills it (OQ-049) | Incident contacts remain open (OQ-049) |
| Gendered pronoun in a DOC-053 persona | 053 | Reworded | UI and docs use neutral wording |
| DOC-017 used wrong Track 19 decision letters | 017 | Re-mapped | None |
| Declared tracks cited only in introductions (DOC-004 Track 25, DOC-042 Track 20) | 004, 042 | Content added | None |

## 3. Conflicts found while building the knowledge base (KB-CNF)

Each row cites both sides and states the resolution used by engineering. "Rule" names the authority-hierarchy rule (DOCUMENT_INDEX.md) that decides it.

| ID | Topic | Source A | Source B | Resolution adopted | Rule | BKL confirmation needed |
|---|---|---|---|---|---|---|
| KB-CNF-01 | Scan endpoint name | Track 16: `/api/v1/scan-events` | DOC-015 s.6 (L231), CNF-17, DEC-014 (DOC-011 L189): `POST /api/v1/scans` | `POST /api/v1/scans` (INTEGRATION_CONTRACTS s.5). `/scan-events` must not appear in code or docs | 4, 5 (Track 18 is the API authority) | No |
| KB-CNF-02 | v1 vs v2 file names and titles | v1 files, e.g. `BKL-DOC-001_Client-Facing-Technical-and-Commercial-Proposal.docx`, `BKL-DOC-002_Product-Charter-and-Product-Strategy.docx`, `BKL-DOC-003_Product-Requirements-Document.docx` (DRIVE_SOURCE_INDEX items 173-245) | v2 files `BKL-DOC-001_Client-Facing-Proposal.docx`, `BKL-DOC-002_Product-Charter-and-Strategy.docx`, `BKL-DOC-003_Product-Requirements-Document-PRD.docx` | v2 is authoritative. Document IDs (BKL-DOC-NNN) are the stable key; file names are not. v1 files are register-only (authority `superseded`) | 3 | No |
| KB-CNF-03 | Display titles vs file names in v2 | DOC-000 register names, e.g. 'Wireframing Document (Wireframes)', 'Client-Facing Technical and Commercial Proposal' | v2 file names `BKL-DOC-009_Wireframes`, `BKL-DOC-001_Client-Facing-Proposal` | Cite by document ID; DOCUMENT_INDEX.md shows the DOC-000 register name | 3 | No |
| KB-CNF-04 | Staff idle lock | DOC-017 s.6 threat T-02 (L185): 'idle lock 10-15 min' | FR-074 / DOC-017 s.12 (L259): 15 min idle, 12 h absolute; QA-001 s.5.3: 'Staff idle lock 15 min' (11 consistent occurrences) | 15 min idle and 12 h absolute, configurable (IMP-006). T-02's range is the threat-model mitigation, not the requirement. The separate 5-minute OS screen lock on shared PCs is an operating-system setting (WP-HI2), not an application timeout | 7 (REG-002 text wins) | No |
| KB-CNF-05 | Station success display time | DOC-017 s.6 threat T-08 (L191): 'short display name and status only, 2-3 s' | BR-ATT-035, DOC-010 s.18 (L311-L314), DOC-052 s.5: about 3 s | About 3 s (configurable, provisional); still within T-08's intent | 7, 5 (child interaction authority) | Yes (timings provisional, validated in child usability round 1) |
| KB-CNF-06 | Permission matrix has two variants | DOC-003 s.15 (L540-L552): capability x role incl. Station column; Center Lead users/roles 'own staff if BKL allows'; import 'if BKL allows (FR-095)' | DOC-017 s.9 (L237-L247): adds history '30 days' for Center Staff, Auditor column, devices row | Complementary, not contradictory: the union is implemented in `packages/contracts/src/permissions.ts`; switches default to the stricter option (Center Lead does not manage staff or import until BKL allows) | 5 (security authority for access rules) | Yes (OQ-012) |
| KB-CNF-07 | Spare scanner pool | HW-004: one per 5-10 centers at HQ (Track 24) | HW-004 same row: or per cluster (Track 22) | Unresolved in the package ('BKL decides'). No code impact; WP-HI1/WP-HI2 document both options | 1 | Yes |
| KB-CNF-08 | Idempotency-key retention vs station resend window | BR-ATT-017 (DOC-005 L224): key retention 24-72 h | NFR-036 (DOC-018 L249): stations keep sent events 7 days for resend; FR-099 duplicates dropped by event ID | Duplicate detection is permanent through the UNIQUE event ID on `raw_scan_event` (DATA-011); the `idempotency_key` table only replays stored responses within 24-72 h. A resend after key expiry is still dropped as 'Dropped (duplicate event ID)' (DOC-005 s.3) | 7, 8 | No |
| KB-CNF-09 | Session state names | DOC-005 s.2 (L146): states Open / Closed / Incomplete / Voided | DOC-019 s.19 (L248), DOC-010 s.5 (L209): staff UI shows Closed as 'Complete', Open as 'In center', Needs review, 'Edited' | Stored states keep DOC-005 names; staff UI labels follow DOC-010 s.5 and DOC-052 ('visit', 'Complete') per CNF-10 | 4 | No |
| KB-CNF-10 | Scan outcome set | DOC-015 s.6 outcomes: arrival, departure, ignored_repeat, unknown, revoked, inactive, other_center, checked_out_today | DOC-005 s.3 (L178): also Dropped (duplicate event ID) and Suppressed (debounce) | INTEGRATION_CONTRACTS s.5 adds `suppressed` and `error`, and the station-local family `not_saved` (BR-ATT-018). Dropped duplicates return the original outcome (BR-ATT-017) | 8 | No |
| KB-CNF-11 | Debounce/guard values | Track 10: 5-10 s; Track 15: 60-120 s | Track 9 / DOC-005 s.7 (L217): debounce about 2 s, arrival guard 5 min, departure guard 2 min (CNF-08) | DOC-005 values, configurable per center (IMP-019) | 4 | Yes (OQ-006) |
| KB-CNF-12 | Audit retention | DOC-013 s.18 (L325): 5 years proposed | Track 20 / NFR-109: 3 years; CNF-13 | Configurable; no purge of audit data in any environment until BKL and counsel decide (OQ-016) | 1 | Yes |
| KB-CNF-13 | Attendance retention | DATA-019: placeholder 3 years online | CNF-27 (placeholder) | Configurable placeholder; purge jobs disabled by default | 1 | Yes |
| KB-CNF-14 | Station wait and not-saved timing | DOC-016/T15 variants | DOC-005 BR-ATT-018 (L372): server wait 3 s, screen timeout 5 s (CNF-30) | 3 s server wait then durable local confirm; 5 s without durable store -> S9 'Not saved' | 4 | Yes (provisional timings) |
| KB-CNF-15 | Center Staff correction rights | DOC-005 BR-ATT-026: Center Staff 'add missing arrivals/departures today' | DOC-003 s.15 / DOC-017 s.9: Center Staff 'propose' edits/voids for the month | Both hold: Center Staff may add missing arrivals/departures for today (flagged); every other correction by Center Staff is a proposal needing Center Lead approval | 4 | Yes (OQ-015) |
| KB-CNF-16 | Interpretation order location | DOC-003 s.12 (L507): Track 9 order (debounce, idempotency, code, student status, center, guard windows, open session) | DOC-013 s.17 (L318) / DOC-011: transaction order (raw scan, credential, lock student, decide, event, session, outbox, audit) | Not a conflict: DOC-003 is the rule-evaluation order inside 'decide'; DOC-013 is the transaction order. IMP-010 combines both | - | No |

## 4. Open issues that are not contradictions (QA-001 s.9)

Source: QA-001 s.9 (L331-L346). Each is carried in DOC-030 and, where BKL must answer, in DOC-032. Tracked in MISSING_INFORMATION_REGISTER.md.

| Issue | Where | Owner | Next step |
|---|---|---|---|
| Worksheet code unknown: what it encodes, whether it identifies the student, who prints it | 016, 043, 005 | BKL | Discovery week 1: 50 real worksheets, bench test (OQ-001, OQ-002) |
| Bangla wording beyond Track 3 / Track 13 strings not written | 052, 010 | Nimikh + native reviewer | Commission native reviewer (OQ-022) |
| Track 24 effort assumed English screens and 2-3 roles; set uses Bangla-first and seven roles | 029, 028 | Nimikh | Re-estimate before pricing (RISK-043) |
| Day rate and margin not in research | 029 | Nimikh | OQ-038 |
| Penetration test and lab equipment prices | 029, 040 | Nimikh | Quotes |
| PDPA 2026 section numbers, data class, hosting abroad | 017, 050, 022 | BKL counsel | OQ-010, OQ-029, OQ-031 |
| IMS facts unknown | 051 | BKL | Phase two discovery (OQ-036, OQ-052) |
| S-14 Centers overview has no wireframe | 009 | BKL | Only if HQ Viewer approved (FR-091) |
| All 355 test cases 'Not run'; usability and UAT findings empty | 021, 041, 049, 053 | Nimikh and BKL | Run in Phase 0, build and pilot |
| Center hours and support hours unconfirmed | 025, 024 | BKL | OQ-008, OQ-017 |
