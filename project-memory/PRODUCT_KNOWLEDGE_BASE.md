# Product Knowledge Base

Detailed extraction of the rules, parameters, roles, catalogues and targets that engineering builds against. Every item cites its source as `DOC-NNN s.X` (section) and, where useful, the line in the local conversion under `docs/source/v2/`. Requirement IDs refer to MASTER_REQUIREMENTS.md (REG-002). The NFR table (s.14) and the decision list (s.17) are generated from the registers; everything else is a hand-written extraction and must be updated if the sources change.

Status reminder: all v2 documents are version 1.0 of 1 Dec 2026, *Issued for BKL review; Not yet approved by BKL*. Values marked **provisional** are 'Proposed - awaiting BKL approval' and are built as configuration (IMP-019).

## 1. The product in one page

- **Client and purpose.** BRAC Kumon Limited (BKL) runs Kumon Math and English centers in Bangladesh. Attendance is kept in a paper record book and summarised monthly by hand for the AB Report. The system replaces the record book with digital arrival and departure capture by scanning the worksheet code (BIZ-001), gives staff live visibility of who is present (BIZ-002), keeps the complete history (BIZ-003), and allows authorized corrections that preserve the original (BIZ-008). Source: brief Part 1 (requirements A-I, seven-step process); DOC-002 s.2-s.6.
- **Phase one is standalone** (BIZ-004): no connection to IMS or any other BKL system; the architecture is API-ready (BIZ-006) through a dormant boundary (API-013, FR-110..FR-112).
- **Users.** Children about 4 years and up scan themselves (BIZ-007); center staff (assistants), center leads (owner-instructor / center manager), BKL head office, Nimikh technical support, an optional auditor. DOC-017 s.9 (L226-L235).
- **Shape.** One centrally hosted modular monolith with PostgreSQL plus an offline-tolerant browser scanning station per center (DEC-001; DOC-011 s.2). Implementation: TypeScript/Node 22, Fastify 5, PostgreSQL 16, React 19 PWA (ARCHITECTURE_DECISIONS.md IMP-001..IMP-020).
- **Not in phase one.** Automatic AB Report (RISK-021, FR-088 is an aid), parent notifications (OQ-041), IMS sync (OQ-036), HQ identifiable dashboards (FR-091, P2), companion device agent (HW-018, P3), biometrics/photos (DATA-003).

## 2. Attendance model

Source: DOC-005 s.2-s.4 (L133-L189), s.17-s.18 (L338-L366).

**Three layers** (DOC-005 s.3, L178): capture (append-only scan events) -> interpretation (attendance events) -> views (sessions, presence, durations, totals; never hand-edited). Tables: `raw_scan_event`, `attendance_event`, `attendance_session` (DOC-013 s.21.12-s.21.14).

**Scan outcomes** (DOC-005 s.3): Arrival accepted; Departure accepted; Ignored repeat; Rejected (unknown code, revoked code, inactive student, other center, checked out today); Dropped (duplicate event ID); Suppressed (debounce). API outcome codes: INTEGRATION_CONTRACTS s.5 (`arrival|departure|ignored_repeat|unknown|revoked|inactive|other_center|checked_out_today|suppressed|error`).

**Session** (DOC-005 s.4, L182): one arrival plus at most one departure for one student at one center on one attendance day. **Present** = an Open session today at the center. **Attended day** = a day with at least one non-voided session with an arrival (BR-ATT-036; incomplete-session treatment is OQ-020).

| Session state | Meaning | Staff label (DOC-010 s.5, L209) |
|---|---|---|
| Open | Arrival recorded, no departure yet | In center |
| Closed | Arrival and departure; duration computed | Complete |
| Incomplete | No departure by day close; no duration | Needs review |
| Voided | Cancelled by correction | Voided |

Flags: **Corrected** (changed by a correction record; label 'Edited') and **Needs review** (requires staff attention). Additional flags used by rules: 'synced late' (BR-ATT-032), 'Presence uncertain' (BR-ATT-014), 'invalid times' (BR-ATT-013), clock difference (BR-ATT-031), 'changed after reporting' (BR-ATT-027).

**Transitions** (DOC-005 s.17, L344-L356):

| From | Event | To | Rule |
|---|---|---|---|
| Not present | Valid scan / staff arrival | Open | BR-ATT-005 / 021 |
| Open | Scan within arrival guard | Open (ignored repeat) | BR-ATT-007 |
| Open | Scan past guard | Closed | BR-ATT-008 |
| Open | Staff departure / convert repeat | Closed (Corrected) | BR-ATT-022 / 023 |
| Open | Day close | Incomplete | BR-ATT-015 |
| Incomplete | Staff departure | Closed (Corrected) | BR-ATT-022 |
| Closed | Scan within departure guard | Closed (ignored) | BR-ATT-010 |
| Closed | Later scan | New Open (P2) / rejected (P1) | BR-ATT-011 |
| Closed | Void departure | Open (Corrected) | BR-ATT-025 |
| Open/Closed/Incomplete | Void | Voided | BR-ATT-025 / 026 |
| Voided | Reversal | Previous state | BR-ATT-025 |

**Invalid** (DOC-005 s.18, L360-L366): Closed -> Open by scan; Incomplete -> Open; any state -> deleted; Voided -> Closed by scan; an Open session crossing midnight; two Open sessions for one student at one center; a departure without an arrival; a new day's first scan never closes the previous day's session.

**Student status** (DOC-005 s.14, L303; FR-059): Active, Inactive (with reason), Withdrawn, system-only Merged; only Active students with at least one active enrollment at the scanning center can scan; Inactive scans create no attendance (CNF-18). Draft records cannot scan (FR-062).

**Credentials** (FR-064..FR-068, DOC-013 s.21.6-21.7): states Registered / Active / Suspended / Revoked / Retired; value unique for all time and never reassigned; several Active codes per student allowed (FR-067); opaque generated codes >= 64 bits with no personal data if worksheets carry no student code (FR-068). Pairing is by student, not by code or program (BR-ATT-009), because children hand in worksheets and take new ones home (DOC-005 L174).

## 3. Interpretation order and transaction

- **Rule evaluation order** (DOC-003 s.12, L507; Track 9): debounce -> idempotency -> code -> student status -> center -> guard windows -> open session; produces arrival, departure, ignored repeat or a rejection.
- **Transaction order** (DOC-013 s.17, L318; DOC-011 s.11; IMP-010): insert raw scan -> look up credential -> lock the student row -> decide -> insert attendance event -> open or close session -> insert outbox and audit rows -> commit. Concurrency cases (two stations, buffered scan after a manual arrival) keep both records, one effective and the other held for staff.
- **Domain API**: `interpretScan(ctx)` and helpers in `packages/domain` (INTEGRATION_CONTRACTS s.7). The station uses the same function only for a provisional offline result (FR-098); the server is authoritative and re-applies rules in occurred-at + sequence order on sync (BR-ATT-032).
- **Child-facing result** never discloses status: unknown, invalid, inactive and other-center all show 'Ask your teacher'; staff see the real reason (DOC-005 s.8, L238).

## 4. Parameters and defaults

All are per-center or system settings (FR-069 lists the per-center ones; IMP-019). 'Provisional' = awaiting BKL approval (OQ in brackets).

| Parameter | Default | Scope | Source |
|---|---|---|---|
| Capture-side debounce (same value, same station) | about 2 s | per center | BR-ATT-016; DOC-005 s.7 (L217, L223); QA-001 s.5.3 (16 consistent occurrences) (OQ-006) |
| Arrival guard (scan after arrival = ignored repeat) | 5 min | per center | BR-ATT-007; FR-021 family; QA-001 s.5.3 (OQ-006) |
| Departure guard (scan after departure = ignored repeat) | 2 min | per center | BR-ATT-010; FR-021 (OQ-006) |
| Multiple-visit policy | P2 several sessions per day | per center | BR-ATT-011; DOC-005 s.10 (L254-L263): P1 one per day ('Already checked out today'), P2 several, P3 re-entry merged within a gap (e.g. 15 min), P4 new session flagged (OQ-018) |
| Re-entry merge gap (P3 only) | e.g. 15 min | per center | DOC-005 s.10 (L262) |
| Maximum stay (departure beyond = Needs review) | example 3 h | per center | BR-ATT-008 (L208) (OQ-006) |
| Long-stay threshold ('Presence uncertain') | per center (no package value) | per center | BR-ATT-014, BR-ATT-006 |
| Day close | local midnight (00:00 Asia/Dhaka) | per center | BR-ATT-015 (L272) (OQ-006) |
| Clock tolerance (device vs server) | 60 s | system | BR-ATT-031 (L295); FR-028 |
| Time zone | Asia/Dhaka, UTC+6, no DST | per center | BR-ATT-029/030; ASM-027 |
| Duration rounding | stored >= 1 s; displayed whole minutes rounded down; totals sum seconds then round once | system | BR-ATT-012 (L282); example 4:05:10 PM to 5:12:59 PM = 1 h 07 min (AC-14) |
| Idempotency-key retention | 24-72 h (provisional) | system | BR-ATT-017 (L224); DOC-015 s.15 (L288) |
| Station server-ack wait before local durable confirm | 3 s | system | BR-ATT-018 (L372); CNF-30 |
| Screen timeout without durable save -> S9 'Not saved' | 5 s | system | BR-ATT-018; CNF-30 |
| Station 'processing' indicator | after 1 s | system | DOC-009 s.5 (L661) |
| Success / already-done display | about 3 s | per center | BR-ATT-035; DOC-010 s.18 (L311-L313) |
| Ask-your-teacher display | 6-8 s | system | DOC-010 s.18 (L314); DOC-052 s.5 (L168) |
| Not-saved display | about 8 s | system | DOC-052 s.5 (L170) |
| Assistance-required trigger | same code 'ask teacher' twice within 60 s or several failures in a row | system | FR-011 |
| Assistance hold | until staff dismiss or 30 s | system | DOC-009 s.5 (L669) |
| Confirmation mode | generic / personal symbol / short display name (default short display name) | per center | FR-034, BR-ATT-035 (OQ-021) |
| Visiting another center | not allowed (manual guest session if BKL allows) | system | BR-ATT-004 (L197) (OQ-019) |
| Staff idle lock / absolute session | 15 min / 12 h | system | FR-074; DOC-017 s.12 (L259); QA-001 s.5.3 |
| Same-day deactivation ends sessions | within 1 min | system | DOC-017 s.12; SAC-07 |
| Correction undo window | 10 s | system | FR-052, UX-022 |
| Confirmation required | moving to another student, voiding, time shift > 60 min | system | FR-052 |
| Instructor approval for timestamp change | change > 30 min (BKL to confirm threshold) | system | DOC-005 s.15 (L323) |
| Correction note for reason 'Other' | 10-200 characters | system | DOC-052 s.6 (L202) |
| Station heartbeat | every 60 s; missed heartbeat warning within 1 min | system | FR-079; NFR-104; NFR-017 |
| 'Not connected' on station | no heartbeat for 60 s | system | UX-011 |
| Center silent alert | no scans for 10 min during a session at a center that normally scans | per center (silence threshold) | DOC-024 s.8 (L177); FR-069 |
| Roster refresh | at least every 15 min while online | system | FR-097; DOC-018 s.9 (L243) |
| Station offline queue | >= 7 days, warning at 80% | system | DOC-018 s.9 (L243) (OQ-004) |
| Sync start after reconnect | within 60 s, oldest first, batches with backoff | system | FR-099 |
| Unsent-scan alert | oldest unsent scan > 30 min while online | system | NFR-031 (DOC-018 L248) |
| Sent events kept on station for resend | 7 days | system | NFR-036 (DOC-018 L249) |
| Live update target | new event visible <= 5 s p95 | system | NFR-006; DOC-011 s.17 (L319) |
| Live fallback | 5 s polling | system | DOC-011 s.17 (L319) |
| Staff freshness | Live; Delayed ('Updating...'); Stale banner after 30 s; Offline banner after 2 min | system | FR-038; DOC-009 W10 (L387-L388); DOC-010 s.5 (L205-L208). No numeric Delayed threshold is given |
| SSE keep-alive | 15 s | system | INTEGRATION_CONTRACTS s.6 (implementation) |
| Pagination | cursor; limit default 50, max 200; order (occurred_at, id) | system | DOC-015 s.12 (L262); API-008 |
| Rate limiting | per device and per user; 429 with Retry-After | system | API-011; SEC-017 |
| Batch size for scan submission | <= 100 envelopes | system | INTEGRATION_CONTRACTS s.5 (implementation) |
| Export link expiry | 24 h | system | IMP-017 (implementation) |
| Maintenance window | outside center hours, 48 h notice | system | OPS-005 (OQ-054) |

## 5. Business rules index

All 36 BR-ATT rules with full text: MASTER_REQUIREMENTS.md (BR-ATT section) and DOC-005 s.4-s.19. Track 7's twelve 'rules to define' map to them in DOC-005 s.2 (L159-L172). Acceptance examples AC-01..AC-33: DOC-005 s.20 (L381-L404); they are the unit-test oracle for WP-F2.

| Area | Rules |
|---|---|
| Identifier and eligibility | BR-ATT-001 (resolution, unknown), 002 (revoked/replaced), 003 (active student), 004 (center assignment) |
| Arrival / departure | 005 (arrival), 006 (present), 008 (departure, max stay), 009 (pairing by student) |
| Duplicates | 007 (arrival guard), 010 (departure guard), 016 (debounce), 017 (idempotency) |
| Visits and day | 011 (multi-visit policy), 014 (long open), 015 (day close), 030 (attendance day), 033 (per visit not per program), 036 (attended day) |
| Duration and time | 012 (duration), 013 (invalid duration), 029 (UTC storage), 031 (clock discrepancy) |
| Staff actions | 021 (manual arrival), 022 (manual departure), 023 (convert repeat), 024 (corrections added), 025 (void/replace), 026 (authority), 027 (period lock), 028 (no hard delete) |
| Station and recovery | 018 (durable save before confirmation), 019 (restart recovery), 020 (scanner readiness), 032 (offline sync), 034 (rejected-scan logging), 035 (child feedback) |

## 6. Roles and permission matrix

Roles: DOC-017 s.9 (L226-L235); code names INTEGRATION_CONTRACTS s.4 (`center_staff`, `center_lead`, `hq_viewer`, `hq_admin`, `technical_admin`, `auditor`) plus the device identity Scanning Station. Seven provisional roles, deny by default, center scope derived on the server from assignments (FR-072; DOC-017 s.8, L222). HQ Viewer only if BKL approves (OQ-012). Technical Administrator has no routine access to personal data; break-glass is time-limited, reasoned, logged and reported (FR-077).

Union of DOC-003 s.15 (L540-L552) and DOC-017 s.9 (L237-L247); see KB-CNF-06. 'Switch' = behaviour BKL can enable; default is the stricter option.

| Capability | Center Staff | Center Lead | HQ Viewer* | HQ Admin | Technical Admin | Auditor | Station |
|---|---|---|---|---|---|---|---|
| Live screen (Today) | Own center | Own center | Aggregates (P2) | Yes | Status only | - | - |
| View history | Own center, last 30 days | Own center | - | All | Break-glass | All (read) | - |
| Add missing arrival/departure today | Own center, flagged | Yes | - | - | - | - | - |
| Edit/void current and previous month | Propose only | Yes, with reason | - | Approve older (different person) | - | - | - |
| Students and codes (add/edit/deactivate) | - | Own center | - | Yes | - | - | - |
| Import students | - | Switch (FR-095, default off) | - | Yes | Assist | - | - |
| Export | - | Own center with MFA | - | Yes with MFA | - | Audit log only | - |
| Users and roles | - | Own staff (switch, default off) | - | Yes | - | - | - |
| Devices | - | Enrol/revoke own | - | Yes | Diagnose | - | - |
| Audit log | - | Own center | - | Yes | Read (DOC-003) / - (DOC-017) | All | - |
| Submit scans, heartbeat, read minimal roster | - | - | - | - | - | - | Own center only (API-006, NFR-048) |

\*HQ Viewer aggregates only, and only if BKL approves. DOC-019 s.17 (L240) restates: assistants see the live screen, history, manual arrival/departure with reason, Daily Register only, no export.

**Authentication** (DOC-017 s.7, L214-L218; FR-073, FR-076; DEC-008): passwords per NIST SP 800-63B-4 (>= 15 characters password-only, >= 8 with MFA, breached-list check, paste allowed, no forced rotation, Argon2id); MFA (TOTP or passkey) required at launch for HQ Administrator and Technical Administrator and for exports and approvals of older corrections; optional for center staff at launch; MFA for all center leads is P1P (SEC-014). Station: per-device credential enrolled once, bound to one center, revocable.

## 7. Correction catalogue and authority

Source: DOC-005 s.15 (L305-L326), s.16 (L336); BR-ATT-021..028; FR-045..FR-053; DEC-021.

Principles: every correction is a new record with a mandatory reason code and note; the original stays visible (BR-ATT-024); void and replacement are atomic and reversible, including moving an attendance to the correct student (BR-ATT-025); nothing is hard-deleted within retention (BR-ATT-028); concurrent edits are detected by optimistic locking (FR-053); every correction writes an audit entry in the same transaction with reason, note, actor, correction time and business time, before and after values, approval (DOC-005 L336; FR-102).

**Authority by role and record age** (BR-ATT-026, provisional, OQ-015): Center Staff add missing arrivals/departures today; Center Leads correct the current and previous month; older changes need HQ approval by a different person; single-staff centers self-approve with a reason and are listed on the HQ report. **Period lock** (BR-ATT-027): a month is locked manually after the AB Report step, with a reminder; corrections to a locked month need approval and are flagged 'changed after reporting'.

| Correction | Approval same day | Approval after lock / other |
|---|---|---|
| Missing arrival | No | Yes after period lock |
| Missing departure | No | Yes after lock |
| Accidental check-out (void departure) | No | Yes after lock |
| Ignored repeat was a departure (convert) | No | Yes after lock |
| Wrong student / sibling's worksheet (void + add) | Instructor | Instructor + lock rule |
| Incorrect timestamp | Instructor if change > 30 min (BKL to confirm threshold) | Yes after lock |
| Duplicate session (void) | Instructor | Yes after lock |
| Incorrect center | HQ or both instructors | HQ |
| Late correction after AB period | Always | Flagged 'changed after reporting' |

**Reason list** (DOC-052 s.6, L196-L202): Missed scan; Forgot sheet; Scanner down; Wrong sheet used; Duplicate scan; Staff error; Other (note required, 10-200 characters). Final list is OQ-015. **Paper fallback back-entry** (FR-105): rows entered as corrections with source 'paper fallback' and the incident number; existing records are checked; never a silent second record. **Day-close resolutions** (DOC-005 s.11, L276): known time with source, departure unknown, or void with reason; never a guessed time.

## 8. Reports and exports

Source: DOC-019 s.2-s.20 (L135-L260).

**Today screen** (DOC-019 s.2; DOC-009 W10; FR-036..FR-040): four zones in fixed order (status strip, Needs attention, In the center now, Recent activity); no charts in the MVP; phone-friendly; no modal pop-ups for live events. Needs-attention queue: unknown codes, ignored repeats, long stays, incomplete sessions, unsent scans, scanner silence, assistance requests (FR-040).

| Report | Content / columns | Roles | Phase | Source |
|---|---|---|---|---|
| R2 Daily Register | Each student's sessions for a day with times, duration, status and source; visits and unique students shown separately | Center Staff, Center Lead | P1 | DOC-019 s.10 (L171); FR-084 |
| R3 Unresolved Visits | Incomplete and Needs review, oldest first | Center Lead | P1 | L172; FR-055 |
| R4 Corrections Log | Every correction with before/after, reason, actor, approval | Center Lead, Auditor | P1 | L173 |
| Rejected Scans | Unknown, revoked, inactive, other-center scans with masked value | Center Lead | P1 | L174 |
| R5 Monthly Student Summary | Per student: attended days, sessions, total time from Closed sessions, unresolved items; 'Provisional' while unresolved remain; revision number and generated-at; CSV (UTF-8) + print; file `CENTER_monthly-summary_YYYY-MM_provisional.csv` | Center Lead (export with MFA) | P1 | L182; FR-088; DATA-024; BR-ATT-036 |
| Weekly summary | Per center | Center Lead | Initial production | L183 |
| Changed-after-reporting | Corrections after the period lock | Center Lead, HQ | P1P (FR-090) | L184 |
| HQ aggregates | Per center visits, unique students, unresolved count, freshness | HQ Viewer | P2 (FR-091), not built | L185; s.4 |
| Monthly summary API | `GET /api/v1/attendance-summaries?center_id&month`: days present, sessions, total minutes, revision, generated at | Integration / staff | P1 | API-019; FR-115 |

**Metric dictionary** (DOC-019 s.15, L205-L226): M01 accepted events; M02 unique students attended; M03 present now; M04 visits; M06 median stay (n >= 10, plus P90); M07 longest complete visit; M08 unresolved visits; M09 record completeness (with numerator and denominator); M10 missed check-outs; M11 manual and corrected visit rate; M12 unknown-code scans; M13 duplicate scans blocked; M14 successful scan rate; M15 scanner availability (class hours); M16 dashboard update delay; M17 system availability (class hours). M05 mean stay is not in the MVP. Excluded on purpose: attendance rate, learning time, punctuality, per-student ranking, any link between duration and progress.

**Calculations** (s.16, L230-L236): attended day per BR-ATT-036 (OQ-020); local date from the arrival in Asia/Dhaka; durations only for Closed sessions; '- no data' differs from zero; percentages with numerator and denominator; monthly summaries carry a revision number and regenerate after late corrections.

**Exports** (s.14, L201; FR-089; IMP-017): role-gated (assistants cannot export); minimum fields (no guardian phone, address or date of birth); every export logged (who, when, report, filters, rows); file names carry center, report, period and 'provisional'; CSV in the pilot, XLSX/PDF later; formula-leading characters neutralised; exports use UTF-8, Latin digits and ISO 8601 (FR-108).

**Filters and search** (s.12-s.13): date range, student, state, source, flags, program, center (multi-center users only), applied on the server within scope; search by name in either script, student number or scanned code, within 1 s at 5,000 students.

## 9. Station states and feedback catalogue

Sources: DOC-009 s.5 (L653-L671), DOC-052 s.5 (L158-L177), DOC-010 s.4-s.5 (L169-L209) and s.18 (L307-L317).

| State | Wireframe | Family | Bangla (DOC-052; only these are approved for use) | English | Sound | Shown for |
|---|---|---|---|---|---|---|
| S0 Starting / not ready | W07 | Resting | to be written by the native Bangla reviewer | Please wait | None | Until ready |
| S1 Ready | W01 | - | কোড এখানে দেখাও | Show your code here | None | Idle |
| S2 Processing | W02 | - | to be written by the native Bangla reviewer | Checking | None | Indicator after 1 s, up to 5 s |
| S3 Arrival recorded | W03 | You're in | স্বাগতম! (+ second line to be written by the native Bangla reviewer) | Welcome! You're checked in | Rising two-note chime < 0.6 s | About 3 s |
| S4 Departure recorded | W04 | Goodbye | আবার দেখা হবে! | See you next time! | Falling two-note chime < 0.6 s | About 3 s |
| S5 Already done | W05 | Already done | তুমি আগেই স্ক্যান করেছ | You already scanned | Single soft tone | About 3 s |
| S6 Unknown code / S7 Invalid / S10 Assistance | W06 | Ask your teacher | শিক্ষককে বলো | Please ask your teacher | Low two-tone attention | 6-8 s (S10 held until dismissed or 30 s) |
| S8 Scanner unavailable | W07 | Ask your teacher (resting) | একটু অপেক্ষা করো, শিক্ষককে জানাও | Please wait and tell your teacher | None | Until reconnected |
| S9 Temporary problem (not saved) | W08 | Ask your teacher | সংরক্ষণ হয়নি + শিক্ষককে বলো | Not saved - ask your teacher | Low two-tone attention | About 8 s |
| S11 Staff mode | none | - | - | 'Not for students' | - | While staff work |
| S12 Idle dimmed | W01 | - | - | Dimmed Ready; scans still processed | - | Idle |

Rules: the short display name may appear in S3 and S4 only, if the center allows; it is the only personal data the station may show (DOC-052 L174; BR-ATT-035); never a time, duration, ID or list (AC-17); the scanner's own good-read beep and light are disabled or neutralised (DOC-010 L317); amber attention, never red, on the station (`color.danger` is staff-only, DOC-010 L189); sound optional and volume per center including zero (FR-034); every string 'Requires validation' by the native reviewer and child usability round 1 (DOC-052 L172). Station keyboard layout is locked to English because Bangla input methods corrupt keyboard-wedge input (DOC-052 s.9, L236).

**Colour tokens** (DOC-010 s.4, L177-L190; provisional, not BKL brand): ink #1F2933; surface #FFFFFF; neutral.bg #EEF2F6; neutral.icon #52606D; arrival #2E7D32 (bg #E8F5E9); departure #1565C0 (bg #E3F2FD); attention #B45309 (bg #FFF4E5); danger #B91C1C (staff only); focus #1565C0 (2 px). Targets 4.5:1 for text, 3:1 for icons; colour never carries meaning alone.

**Scanner readiness** (BR-ATT-020; FR-080, FR-081; IMP-020): states Ready, Not detected, Not ready (focus lost), Unknown; keyboard mode shows 'Scan input ready / last scan received hh:mm', never 'connected'; opening test card sets 'Verified' for the configured window; Web Serial mode (Chrome/Edge) can show true connect/disconnect. Focus returns to the scan input within 1 s after any interruption (FR-009).

**Staff text conventions** (DOC-052 s.6, s.8; FR-108): 'visit' not 'session'; 'worksheet code' not 'identifier'; 'saved online' not 'sync'; times '4:35 PM, 1 Dec 2026' (Asia/Dhaka); durations '1 h 07 min'; Bangla digits in the Bangla UI (OQ-022); staff Bangla strings are to be written by the native reviewer.

## 10. Offline and durability rules

Sources: DOC-018 s.9 (L241-L253), DOC-005 s.19 (L368-L379), FR-004..FR-008, FR-096..FR-100, DOC-011 s.19-s.20, DOC-044.

1. **Invariant**: no success is shown unless the event is durably saved, by server commit or by the durable local queue (BR-ATT-018, FR-005). Otherwise S9 'Not saved - ask your teacher'.
2. **Envelope at capture** (FR-004; INTEGRATION_CONTRACTS s.5): event_id (UUIDv7), station_id, occurred_at, sequence, value; Idempotency-Key = event_id.
3. **Durable queue**: IndexedDB with strict durability; persistent storage requested and its status shown; survives browser and computer restarts (FR-096). Maximum offline duration is a BKL decision (OQ-004); design default >= 7 days with 80% warning (DOC-018 L243).
4. **Minimal roster** for its own center only: code hash, internal ID, short display name, status; refreshed at least every 15 min online (FR-097); the station stores only its outbox and roster, no history, cleared on de-enrolment (DATA-023).
5. **Provisional offline result** uses the same rules (FR-098; IMP-011) and is final only after server processing.
6. **Sync**: starts within 60 s of reconnection, oldest first, batches with backoff; the server drops duplicates by event ID (FR-099), re-applies rules in capture order and flags changed sessions 'synced late' (BR-ATT-032).
7. **Alerts**: unsent scan older than 30 min while online (NFR-031); staff see 'Saved on station, waiting to send ({n})' (DOC-052 L193); sent events kept 7 days for resend (NFR-036).
8. **Restart**: station shows 'Starting, please wait', rebuilds present state from saved events and records the downtime (BR-ATT-019).
9. Offline capture is not in BKL's brief and remains an option for BKL to approve (DOC-018 L243); engineering builds it per DEC-001 (IA-03).

## 11. Retention schedule

Source: DOC-013 s.18 (L320-L329), DOC-014 s.11-s.13 (L542-L552), DATA-019, DEC-011. All values are placeholders until BKL and counsel decide (OQ-016); retention is configuration and purge jobs stay disabled until then.

| Data | Proposal | Status |
|---|---|---|
| Attendance events and sessions | 3 years online, then archive | Placeholder (CNF-27); BKL and counsel |
| Audit events | At least as long as the records explained; 5 years proposed | Open (CNF-13, OQ-016); Track 20 / NFR-109 says 3 years |
| Rejected scans | Shorter (e.g. 90 days) | BKL to set (BR-ATT-034) |
| Application logs | 30-90 days | Proposal |
| Export log / access log | At least 1 year | Proposal |
| Backups | 35 daily, 12 weekly, 12 monthly; point-in-time recovery | DEC-011 |
| Idempotency keys | 24-72 h | Provisional (BR-ATT-017) |
| Live feed replay | 24 h | Implementation (IMP-012) |
| Station sent events | 7 days | NFR-036 |

Deletion: no hard delete of students with attendance; approved erasure anonymises (name removed, internal ID kept) unless counsel requires full deletion; deletion propagates to replicas, caches and, on expiry, backups (DOC-014 s.13, L552). Access-request corrections within 30 days (DOC-014 s.12; FR-113).

## 12. Data minimisation

Collect only display name, short display name, home center, enrollments, status, consent reference and optional BKL/IMS number; no photo, biometrics, national ID, address, health, religion or fee data in phase one (DATA-003; DOC-050 s.7). Credential values stored as keyed hash plus encrypted value; logs show only masked last 3 characters (IMP-016; API-017). No production data in development or staging (SEC-042).

## 13. API surface (phase one)

Source: DOC-015 s.5-s.6 (L175-L267); INTEGRATION_CONTRACTS s.2-s.6. Base `/api/v1`; JSON snake_case; RFC 9457 problem+json; cursor pagination; Idempotency-Key on scans; optimistic locking with `version`.

Resources: `POST /scans`; `devices/{id}/heartbeat`; `devices/{id}/roster`; centers; programs; students; enrollments; credentials (+ revocation); attendance-events; attendance-sessions; `centers/{id}/present`; `centers/{id}/stream` (SSE); corrections (+ approval/rejection); attendance-summaries; exports; imports (+ commit/reversal); audit-log; `centers/{id}/settings`; users (+ roles); devices/enrolment; reporting-periods (+ lock); plus `/auth/*` (INTEGRATION_CONTRACTS s.3). Not exposed in phase one: external identifiers, integration clients, webhooks, any IMS path (API-013; QA-001 s.5.4 'API paths containing ims: None').

## 14. NFR targets

Targets are provisional until BKL approves; none is a contractual guarantee (DOC-018 L252). Highlights: NFR-001 online scan confirmation p95 <= 1.0 s (p99 <= 2.0 s); NFR-002 local-queue confirmation p95 <= 0.3 s; NFR-003 server scan processing p95 <= 200 ms; NFR-006 live update p95 <= 5 s; NFR-008 12-month history p95 <= 2 s; NFR-010 30 scans/s for 15 min with 630 open dashboards; NFR-019 cloud availability >= 99.5% per month during center operating hours, an objective not an SLA (P1P); NFR-033 RPO 15 min and NFR-034 RTO 4 h (P1P, OQ-033).

<!-- BEGIN GENERATED:nfr -->
Source: REG-002 Requirements (NFR rows; definitions in DOC-018). 109 targets.

| ID | Title | Target and validation | Phase | Basis |
|---|---|---|---|---|
| NFR-001 | Online scan confirmation time, from end of scanner input to result on the station screen | Target: p95 <= 1.0 s, p99 <= 2.0 s. Validation: Load test with scripted stations plus 30 fps video of real scans in pilot | P1 | Proposed - awaiting BKL approval |
| NFR-002 | Confirmation time when the station answers from its local queue | Target: p95 <= 0.3 s, p99 <= 0.5 s. Validation: Station timing logs and 30 fps video with network disconnected | P1 | Proposed - awaiting BKL approval |
| NFR-003 | API response time for scan and staff endpoints | Target: p95 <= 200 ms, p99 <= 500 ms. Validation: APM latency histograms; k6 load test | P1 | Nimikh internal standard |
| NFR-004 | Database commit time for one scan transaction | Target: p95 <= 50 ms, p99 <= 150 ms. Validation: Database statement statistics under load test | P1 | Nimikh internal standard |
| NFR-005 | Student lookup by credential | Target: p95 <= 50 ms. Validation: Load test with 50,000 synthetic credentials | P1 | Nimikh internal standard |
| NFR-006 | Staff dashboard shows a new event | Target: p95 <= 5 s, p99 <= 10 s. Validation: Synthetic scan timestamp vs dashboard render timestamp; pilot measurement (T12 M16) | P1 | Proposed - awaiting BKL approval |
| NFR-007 | Staff screen interaction responsiveness (Interaction to Next Paint) | Target: <= 200 ms at p75. Validation: Browser performance tooling on the slowest supported PC | P1 | Nimikh internal standard |
| NFR-008 | History search over 12 months | Target: p95 <= 2 s, p99 <= 4 s. Validation: Load test with 12 months of synthetic data at the large scenario | P1 | Proposed - awaiting BKL approval |
| NFR-009 | Monthly report generation for one center | Target: p95 <= 10 s. Validation: Timed generation on production-sized synthetic data | P1 | Proposed - awaiting BKL approval |
| NFR-010 | Sustained capacity headroom | Target: 30 scan events per second for 15 minutes with 630 open dashboards (10x the illustrative large scenario). Validation: k6/Locust soak test in staging | P1 | Nimikh internal standard |
| NFR-011 | Unknown codes create no attendance record | Target: Zero records created. Validation: Automated tests on every build; pilot reconciliation | P1 | Mandated by BKL requirement (target provisional) |
| NFR-012 | Accidental repeated scans create no incorrect attendance record | Target: Zero incorrect records. Validation: Decision-table tests; burst tests (5 scans in 10 s); pilot reconciliation | P1 | Mandated by BKL requirement (target provisional) |
| NFR-013 | No false success: a result is shown only after durable save | Target: Zero confirmed-but-missing events. Validation: Fault injection (write failure, timeout, unplug) at least 50 trials | P1 | Proposed - awaiting BKL approval |
| NFR-014 | Retries of one scan create exactly one event | Target: Exactly 1 event per scan ID. Validation: Retry 10x with the same Idempotency-Key in CI | P1 | Nimikh internal standard |
| NFR-015 | Correct outcome rate against the paper register | Target: >= 99.9% (mismatches explained). Validation: Daily pilot reconciliation against paper register | P1 | Proposed - awaiting BKL approval |
| NFR-016 | First-pass read rate on real worksheets | Target: >= 98% (set after bench test and pilot). Validation: Bench test with >= 50 real worksheets x 10 scans; pilot logs | P1 | Proposed - awaiting BKL approval |
| NFR-017 | Scanner/station readiness visible to staff | Target: Warning within 1 min of a missed heartbeat; silence threshold per center. Validation: Unplug and silence tests on the HIL bench | P1 | Mandated by BKL requirement (target provisional) |
| NFR-018 | Server error rate | Target: <= 0.1% of requests return 5xx. Validation: Production monitoring, monthly | P1 | Nimikh internal standard |
| NFR-019 | Cloud service availability during center operating hours | Target: >= 99.5% per month (objective, not SLA, until pilot data). Validation: External synthetic scan every minute; monthly report | P1P | Proposed - awaiting BKL approval |
| NFR-020 | Capture availability at the center (scanning possible) | Target: >= 99% with offline-tolerant station and UPS. Validation: Station heartbeat and queue logs per center | P1P | Proposed - awaiting BKL approval |
| NFR-021 | Freshness state shown to staff is correct | Target: 100% correct (Live, Delayed, Stale, Offline). Validation: Network-throttle tests; pilot observation | P1 | Proposed - awaiting BKL approval |
| NFR-022 | Planned maintenance | Target: Outside center hours with 48 h notice. Validation: Change calendar review | P1P | Proposed - awaiting BKL approval |
| NFR-023 | Releases without downtime | Target: Zero-downtime rolling releases. Validation: Release verification during synthetic scan load | P1P | Nimikh internal standard |
| NFR-024 | Saved records survive center computer restart | Target: Zero loss. Validation: Restart tests with 20 scans; power cut within 1 s (DOC-044) | P1 | Mandated by BKL requirement (target provisional) |
| NFR-025 | Database synchronous commit | Target: Always on. Validation: Configuration audit | P1 | Nimikh internal standard |
| NFR-026 | Station local storage durability | Target: IndexedDB strict durability and persistent storage requested and shown. Validation: Code review and station health screen check | P1 | Nimikh internal standard |
| NFR-027 | Saved versus waiting labels | Target: 100% of events labelled 'Saved' or 'Saved on station, waiting to send (n)'. Validation: UI tests in offline and online modes | P1 | Proposed - awaiting BKL approval |
| NFR-028 | Corrections preserve the original | Target: 100%. Validation: Correction tests; database UPDATE/DELETE refusal test | P1 | Mandated by BKL requirement (target provisional) |
| NFR-029 | Daily station-to-server reconciliation | Target: Station sent count equals server received count daily. Validation: Automated daily reconciliation report | P1 | Nimikh internal standard |
| NFR-030 | Offline capture | Target: Supported to the duration BKL approves (OQ-004). Validation: Unplug router for 2 h test; pilot outage log | P1 | Proposed - awaiting BKL approval |
| NFR-031 | Unsent scan alert | Target: Alert when oldest unsent scan > 30 min while online. Validation: Blocked-sync test | P1 | Nimikh internal standard |
| NFR-032 | Independent of IMS | Target: No runtime dependency on IMS. Validation: Architecture and configuration review | P1 | Mandated by BKL requirement (target provisional) |
| NFR-033 | Recovery point objective for the central database | Target: RPO <= 15 min. Validation: Quarterly point-in-time restore drill | P1P | Proposed - awaiting BKL approval |
| NFR-034 | Recovery time objective for the central service | Target: RTO <= 4 h. Validation: Timed restore drill | P1P | Proposed - awaiting BKL approval |
| NFR-035 | Restore of one center's service after a P1 incident | Target: <= 4 business hours. Validation: Incident records; drill | P1P | Proposed - awaiting BKL approval |
| NFR-036 | Stations keep sent events for resend | Target: 7 days. Validation: Configuration test; restore-and-resend drill | P1 | Nimikh internal standard |
| NFR-037 | Station hardware swap | Target: <= 30 min with spare and setup sheet. Validation: Twice-yearly station replacement drill | P1 | Proposed - awaiting BKL approval |
| NFR-038 | Backups succeed | Target: Failure alert within 1 h. Validation: Backup heartbeat monitor | P1 | Proposed - awaiting BKL approval |
| NFR-039 | Backups encrypted and stored off the production host and account | Target: 100%. Validation: Configuration audit; restore from off-site copy | P1 | Proposed - awaiting BKL approval |
| NFR-040 | Immutable or offline copy | Target: >= 1 immutable or offline copy. Validation: Monthly isolated copy check | P1P | Proposed - awaiting BKL approval |
| NFR-041 | Backup retention | Target: 35 daily + 12 weekly + 12 monthly (BKL final). Validation: Retention audit quarterly | P1P | Proposed - awaiting BKL approval |
| NFR-042 | Timed restore drill reconciled to production counts | Target: Quarterly. Validation: Drill record with counts and timing | P1P | Proposed - awaiting BKL approval |
| NFR-043 | Restore drill success | Target: 100% (a failed drill is a P1 incident). Validation: Drill records | P1P | Proposed - awaiting BKL approval |
| NFR-044 | Restore authority | Target: Only two named Nimikh roles; every restore logged. Validation: Access review | P1 | Proposed - awaiting BKL approval |
| NFR-045 | Transport security | Target: TLS 1.2+ with HSTS. Validation: TLS scanner; configuration audit | P1 | Nimikh internal standard |
| NFR-046 | Named accounts and MFA for HQ, admin and support | Target: 100% of those accounts. Validation: Account audit | P1 | Proposed - awaiting BKL approval |
| NFR-047 | Session timeouts | Target: 15 min idle, 12 h absolute. Validation: Session tests | P1 | Proposed - awaiting BKL approval |
| NFR-048 | Station least privilege | Target: Submit scans, heartbeat and read minimal roster only. Validation: Authorization matrix test | P1 | Nimikh internal standard |
| NFR-049 | Center isolation | Target: Zero cross-center access. Validation: Authorization matrix test every build | P1 | Proposed - awaiting BKL approval |
| NFR-050 | Audit log of corrections, logins, exports and role changes | Target: Append-only, 100% coverage. Validation: Audit tests; UPDATE/DELETE refusal | P1 | Proposed - awaiting BKL approval |
| NFR-051 | Encryption at rest | Target: Database, backups and exports. Validation: Configuration audit | P1 | Nimikh internal standard |
| NFR-052 | Vulnerability remediation | Target: Critical <= 7 days, High <= 30 days. Validation: Dependency and image scanning reports | P1 | Proposed - awaiting BKL approval |
| NFR-053 | Verification standard | Target: OWASP ASVS 5.0 Level 1 all; Level 2 for authentication, session, access control and logging. Validation: ASVS checklist review before G4 | P1 | Proposed - awaiting BKL approval |
| NFR-054 | Independent penetration test before national rollout | Target: Zero open High or Critical findings. Validation: Third-party report | P1P | Proposed - awaiting BKL approval |
| NFR-055 | Only authorized staff correct attendance | Target: 100%. Validation: Role x action tests | P1 | Mandated by BKL requirement (target provisional) |
| NFR-056 | Station data minimisation | Target: Approved short display name only; no photo. Validation: Screenshot review of all station states | P1 | Proposed - awaiting BKL approval |
| NFR-057 | Guardian consent recorded before scanning (if BKL approves gate) | Target: Zero scannable students without consent reference. Validation: Data check report | P1 | Proposed - awaiting BKL approval |
| NFR-058 | No profiling or third-party tracking | Target: Zero tracking scripts; no profiling features. Validation: Code and network review | P1 | Proposed - awaiting BKL approval |
| NFR-059 | No personal data in logs | Target: Zero names or full codes in technical logs. Validation: Log sampling review | P1 | Nimikh internal standard |
| NFR-060 | Retention and deletion jobs | Target: Run on BKL-approved schedule. Validation: Job reports | P1P | Proposed - awaiting BKL approval |
| NFR-061 | Data subject access and deletion handling | Target: <= 30 days. Validation: Request log | P1P | Proposed - awaiting BKL approval |
| NFR-062 | Hosting location consistent with law | Target: Counsel sign-off before production data. Validation: Counsel opinion on file | P1 | Proposed - awaiting BKL approval |
| NFR-063 | Capacity headroom | Target: 10x the illustrative large scenario. Validation: Load test (NFR-010) | P1 | Nimikh internal standard |
| NFR-064 | Storage alert | Target: Alert at 70% of allocated storage. Validation: Monitoring configuration test | P1 | Nimikh internal standard |
| NFR-065 | Center ID on every record | Target: 100% of business rows. Validation: Schema review | P1 | Nimikh internal standard |
| NFR-066 | Scaling triggers | Target: p95 breach 2 weeks, DB CPU > 60% at peak, or > 100 centers triggers review. Validation: Monthly capacity review | P1P | Proposed - awaiting BKL approval |
| NFR-067 | Touches needed per scan | Target: Zero. Validation: Station design review; usability observation | P1 | Proposed - awaiting BKL approval |
| NFR-068 | Outcome understood without reading | Target: >= 90% aged 4-5; >= 95% aged 6+ (set after round one). Validation: Child usability rounds (DOC-041) | P1 | Proposed - awaiting BKL approval |
| NFR-069 | Unaided scanning | Target: >= 95% from week 2 of use (set after baseline). Validation: Pilot assistance log | P1 | Proposed - awaiting BKL approval |
| NFR-070 | Distinct outcomes | Target: Colour, icon and sound distinct for 5 of 5 outcome types. Validation: Design review; accessibility test | P1 | Proposed - awaiting BKL approval |
| NFR-071 | Errors raise a staff alert | Target: 100% of Ask-teacher states. Validation: Automated UI tests | P1 | Proposed - awaiting BKL approval |
| NFR-072 | Interval between children at peak | Target: Median <= 5 s (after pilot). Validation: Pilot video timing | P1P | Proposed - awaiting BKL approval |
| NFR-073 | 'Is this student here?' answered | Target: Median <= 10 s. Validation: Staff usability task T2 (DOC-038) | P1 | Proposed - awaiting BKL approval |
| NFR-074 | Missed scan corrected | Target: <= 30 s and <= 5 actions. Validation: Staff usability task T3 | P1 | Proposed - awaiting BKL approval |
| NFR-075 | Staff learnability | Target: >= 4 of 5 staff complete 5 core tasks after a 30-minute walkthrough. Validation: Staff usability round 1 | P1 | Proposed - awaiting BKL approval |
| NFR-076 | Corrections reviewable and reversible | Target: 100%. Validation: Correction tests | P1 | Proposed - awaiting BKL approval |
| NFR-077 | Full Bangla and English | Target: 100% of strings in both languages. Validation: String catalogue check (DOC-052) | P1 | Proposed - awaiting BKL approval |
| NFR-078 | Consistent navigation | Target: Same navigation on all staff screens. Validation: Design review | P1 | Nimikh internal standard |
| NFR-079 | Screen sizes | Target: Staff UI usable at 1366x768 and on a 10-inch tablet. Validation: Responsive tests | P1 | Proposed - awaiting BKL approval |
| NFR-080 | Staff screens conform to WCAG 2.2 AA | Target: Zero A/AA violations in automated checks plus manual audit. Validation: axe-core in CI; manual keyboard and NVDA review | P1 | Proposed - awaiting BKL approval |
| NFR-081 | Staff touch/click targets | Target: >= 24x24 CSS px (40 px recommended for row actions). Validation: Automated target-size check | P1 | Proposed - awaiting BKL approval |
| NFR-082 | Station touch targets (if any are ever added) | Target: >= 44x44 px. Validation: Design review | P1 | Proposed - awaiting BKL approval |
| NFR-083 | Colour never the only cue | Target: 100% of status indicators carry text or icon. Validation: Accessibility review | P1 | Proposed - awaiting BKL approval |
| NFR-084 | Sound always paired with visual feedback | Target: 100%. Validation: Station test with sound off | P1 | Proposed - awaiting BKL approval |
| NFR-085 | Keyboard-only operation of staff functions | Target: 100% of staff functions. Validation: Manual keyboard test | P1 | Proposed - awaiting BKL approval |
| NFR-086 | Bangla text correct at 200% zoom | Target: No clipping or overlap. Validation: Manual test at 200% zoom | P1 | Proposed - awaiting BKL approval |
| NFR-087 | Release passes the supported-configuration matrix | Target: 100% of supported configurations (after device survey). Validation: Pairwise compatibility tests (DOC-035) | P1 | Proposed - awaiting BKL approval |
| NFR-088 | Payload sizes | Target: Scan request < 2 KB; heartbeat/update < 10 KB. Validation: Network capture | P1 | Nimikh internal standard |
| NFR-089 | Scanner compatibility | Target: Any USB keyboard-mode scanner with Enter suffix using the setup sheet; >= 2 local models tested. Validation: Bench test (DOC-043) | P1 | Proposed - awaiting BKL approval |
| NFR-090 | Scanner replacement | Target: < 30 min, no code change. Validation: Replacement drill | P1 | Proposed - awaiting BKL approval |
| NFR-091 | Unsupported storage modes detected | Target: Warn on private window or refused persistence. Validation: Station start-up test | P1 | Nimikh internal standard |
| NFR-092 | Updates reach stations without center action | Target: 100% of stations on the release channel. Validation: Release verification; fleet board | P1P | Proposed - awaiting BKL approval |
| NFR-093 | Rollback time | Target: <= 15 min. Validation: Rollback rehearsal in staging | P1P | Proposed - awaiting BKL approval |
| NFR-094 | Outdated stations blocked from submitting incompatible data | Target: Blocked with clear message. Validation: Version-skew test | P1P | Nimikh internal standard |
| NFR-095 | Per-center configuration versioned and audited | Target: 100% of changes. Validation: Audit check | P1 | Proposed - awaiting BKL approval |
| NFR-096 | 'Copy diagnostics' on the station (version, browser, persistence, queue depth, last 20 outcomes, no names) | Target: Available on every station. Validation: Support drill | P1 | Nimikh internal standard |
| NFR-097 | Automated tests on every change | Target: 100% of merges run the core suite. Validation: CI records | P1 | Nimikh internal standard |
| NFR-098 | API-ready: published specification before rollout | Target: OpenAPI published and validated. Validation: CI contract test | P1 | Mandated by BKL requirement (target provisional) |
| NFR-099 | Operational runbooks | Target: Station swap, scanner swap, restore, outage communication. Validation: Runbook review and drills | P1 | Proposed - awaiting BKL approval |
| NFR-100 | Structured logs without personal data | Target: 100% of log lines. Validation: Log sampling | P1 | Nimikh internal standard |
| NFR-101 | Error alerting | Target: Alert within 15 min of error spike. Validation: Alert test | P1 | Nimikh internal standard |
| NFR-102 | External health check | Target: Every 1 min; alert within 5 min. Validation: Monitoring configuration test | P1 | Nimikh internal standard |
| NFR-103 | Synthetic scan during operating hours | Target: Every 5 min. Validation: Monitoring records | P1P | Nimikh internal standard |
| NFR-104 | Station heartbeat | Target: Every 60 s. Validation: Heartbeat records | P1 | Nimikh internal standard |
| NFR-105 | Silent-station alert | Target: After 10 min without scans during a class session (per center). Validation: Silence test | P1 | Proposed - awaiting BKL approval |
| NFR-106 | Unsent scans alert | Target: Oldest unsent > 30 min. Validation: Blocked-sync test | P1 | Nimikh internal standard |
| NFR-107 | Backup alerts | Target: Within 1 h of failure. Validation: Backup failure test | P1 | Nimikh internal standard |
| NFR-108 | Latency histograms per center | Target: Daily p50/p95/p99. Validation: Monitoring dashboard | P1 | Nimikh internal standard |
| NFR-109 | Audit retention protected from edit | Target: 3 years provisional (Track 20) vs 5 years (Track 19): open question OQ-016. Validation: Retention configuration review after counsel decision | P1P | Proposed - awaiting BKL approval |
<!-- END GENERATED:nfr -->

## 15. Security controls

Source: DOC-017 s.2-s.21; SEC-001..SEC-044 (Track 19 phase-one controls 1-34 plus privacy controls); DOC-040.

| Area | Control | IDs / source |
|---|---|---|
| Center isolation | `center_id` on every business row; server-side scope check on every object; PostgreSQL RLS as defence in depth; out-of-scope -> 404; automated role x endpoint x own/other center tests with zero unexpected allows | DOC-017 s.10 (L251); IMP-008; SAC-01; TEST-007 |
| Device credential | Station may only submit scans, heartbeat and read its own roster; any staff endpoint -> 403 | SEC-002; API-006; NFR-048; SAC-02 |
| Staff sessions | Secure, HttpOnly, SameSite cookies; CSRF protection; idle 15 min, absolute 12 h; deactivation ends sessions within 1 min; browser password saving disabled on shared PCs | DOC-017 s.12 (L259); SEC-007; SAC-05; SAC-07 |
| Throttling | Lockout and throttling on sign-in; rate limits per device and user (429 + Retry-After) | SEC-012; SEC-017; API-007; API-011 |
| MFA | HQ Admin, Technical Admin, exports, older-correction approvals at launch; all center leads P1P | FR-073; SEC-011; SEC-014; DEC-008 |
| Encryption | TLS 1.2+ with HSTS; encryption at rest for database, backups, exports; full-disk encryption on center PCs; field-level encryption only for code values and secrets | DOC-017 s.11 (L255) |
| Ledger immutability | `raw_scan_event`, `attendance_event`, `correction`, `audit_event` append-only for the application role; UPDATE/DELETE fail | BR-ATT-028; IMP-009; SAC-06 |
| Audit | Audit entry in the same transaction for corrections, approvals, sign-ins (incl. failed), exports, imports, role/permission/settings/credential changes; hash-chained with daily off-database digest verified daily | FR-102; FR-103; SEC-029; SAC-04; SAC-08 |
| Break-glass | Technical Admin reaches personal data only through time-limited, reasoned, logged access reported to BKL | FR-077 |
| Logging | No names or full codes in logs or error pages; masked last 3 characters | API-017; IMP-016 |
| Kiosk | Separate kiosk OS account with no staff session; English keyboard layout locked; no admin rights | DOC-017 T-02; DOC-052 s.9; WP-HI2 |
| Exports | Role-gated, logged, expiring, formula injection neutralised; MFA | FR-089; SAC-09 |
| Test data | Synthetic data only outside production | SEC-042 |
| Deferred | SIEM / ISO 27001 alignment (SEC-033, P3); passkeys for all staff and signed scanner identity (SEC-034, P3) | REG-002 |

**Threat model** T-01..T-23: DOC-017 s.6 (see TECHNICAL_REFERENCE_INDEX.md). **Security acceptance criteria** (DOC-017 s.21, L323-L333):

| # | Given / When / Then | Test |
|---|---|---|
| SAC-01 | Center Lead of center A requests a student of center B by ID -> 404 and an audit entry | TC-SEC-002 |
| SAC-02 | Station credential calls any staff endpoint -> 403 | TC-CHD-010 |
| SAC-03 | Revoked code scanned -> no attendance and Ask-teacher | TC-UNK-003, TC-SEC-004 |
| SAC-04 | Correction saved -> audit entry with before/after in the same transaction | TC-AUD-001 |
| SAC-05 | 15 min idle -> staff session locks | TC-STF-007 |
| SAC-06 | Application DB role UPDATE or DELETE on the ledger -> failure | TC-AUD-002 |
| SAC-07 | Deactivated user -> sessions end within 1 minute | TC-SEC-007 |
| SAC-08 | Restore drill -> completion within RTO and the hash chain verifies | TC-BK-003, TC-AUD-003 |
| SAC-09 | Every export logged; HQ admin MFA enforced | TC-RPT-004 |

Legal context (requires Bangladesh legal counsel review): PDPA 2026 and Cyber Security Act 2026 names per Track 25 (QA-001 s.5.2; CNF-01..CNF-05); classification of attendance data and hosting abroad are open (OQ-010, OQ-030, OQ-031).

## 16. Quality and rollout gates

Quality gates (DOC-034 s.3 owners and s.9; DOC-028 s.12; DOC-048): G1 Internal QA (Nimikh QA lead + engineering lead); G2 Hardware validated (QA lead + BKL IT); G3 Child usability (BKL program lead + Nimikh UX lead); G4 Security ready (security tester + BKL IT); G5 Pilot ready (BKL sponsor); G6 Production ready (BKL sponsor + Nimikh CEO). Rollout gates (DOC-026): RG1-RG4; RG3 pilot exit after at least one month; RG4 per rollout wave. Gate signatories are open (OQ-043). Milestones M1-M5 (DOC-028 s.5; DEC-024/DEC-028): contract 20%, design sign-off 20%, UAT 25%, pilot acceptance 20%, production acceptance 15%.

## 17. Package decisions (DEC)

<!-- BEGIN GENERATED:dec -->
Source: DOC-030 workbook (`docs/source/v2/csv/BKL-DOC-030_...__Decisions.csv`). 32 decisions; adopted as written for engineering (ARCHITECTURE_DECISIONS.md), still awaiting BKL approval where marked.

| ID | Description | Mitigation / validation | Dependency | Status |
|---|---|---|---|---|
| DEC-001 | One centrally hosted modular monolith with PostgreSQL, plus an offline-tolerant browser scanning station per center (cached minimal roster, durable queue). No database per center PC. | Trade-offs: Station loses visibility of scans made at a second station while offline; offline depth limited by browser storage | OQ-004 offline depth; OQ-024 connectivity | Proposed - awaiting BKL approval |
| DEC-002 | Scanning station is a full-screen browser app (PWA) in Chrome or Edge kiosk mode with a keyboard-mode USB scanner as baseline; Web Serial status optional; companion agent only if the pilot triggers it. | Trade-offs: Keyboard mode cannot prove the scanner is connected; browser storage can be evicted | OQ-007, pilot results | Proposed - awaiting BKL approval |
| DEC-003 | Scanner status shown honestly: 'last scan received' and test card in keyboard mode; true connected status only with virtual-COM + Web Serial or an agent. | Trade-offs: BKL requirement D is met only as far as technically detectable unless BKL accepts extra cost | OQ-007 | Proposed - awaiting BKL approval |
| DEC-004 | Every scan is an immutable event; sessions, presence and durations are derived; corrections are new linked records. | Trade-offs: More tables and rebuild logic | - | Nimikh technical decision (proposed) |
| DEC-005 | Attendance interpretation follows the Track 9 state model with provisional parameters: debounce about 2 s, arrival guard 5 min, departure guard 2 min, day close at local midnight, clock tolerance 60 s. | Trade-offs: Values may change after pilot; all configurable per center | OQ-006 | Proposed - awaiting BKL approval |
| DEC-006 | Child feedback uses four families with Bangla-first wording, amber for attention, and only a short display name for about 3 s; display mode configurable per center. | Trade-offs: Less information to detect wrong-sheet scans, mitigated by staff feed | OQ-021 | Proposed - awaiting BKL approval |
| DEC-007 | Seven provisional roles (Track 19) mapped to Track 14 names, deny by default, center scoping on the server plus row-level security. | Trade-offs: More role testing; HQ Viewer enabled only if BKL approves | OQ-012 | Proposed - awaiting BKL approval |
| DEC-008 | MFA required at launch for HQ Administrator and Technical Administrator and for exports and older-correction approvals; NIST SP 800-63B-4 passwords; 15-minute idle timeout. | Trade-offs: Small setup step for leads | - | Proposed - awaiting BKL approval |
| DEC-009 | Host in DigitalOcean Singapore (Bangalore or AWS Mumbai as alternatives) provisionally, with a priced Bangladesh-hosted fallback; final region after counsel review. | Trade-offs: Latency 85-120 ms to Singapore; legal uncertainty | OQ-010, OQ-031 | Proposed - awaiting BKL approval |
| DEC-010 | Use managed PostgreSQL (2 GiB node for Package B; standby only in Package C) as the single central database. | Trade-offs: Managed cost about US$30/month | - | Proposed - awaiting BKL approval |
| DEC-011 | Backups: managed PITR (7 days) + nightly encrypted dump to a second provider (35 daily, 12 weekly, 12 monthly) + monthly isolated copy; restore checks weekly, tests monthly, PITR drill quarterly, full DR yearly, station drill twice yearly. | Trade-offs: Drill effort costed in support | OQ-033 | Proposed - awaiting BKL approval |
| DEC-012 | Proposed recovery targets: central database RPO <= 15 min and RTO <= 4 h for normal failures; regional provider loss RPO up to 24 h and RTO 1-2 business days; center recording switches to offline or paper within 5 min. | Trade-offs: Regional loss accepted at 24 h RPO unless Package C | OQ-033 | Proposed - awaiting BKL approval |
| DEC-013 | 'API-ready' means five deliverables: versioned /api/v1 used by all UI, stable internal IDs plus external reference table, OpenAPI and integration guide, authentication foundation, event contract and outbox. No IMS connection in phase one. | Trade-offs: Phase 2 still needs paid discovery | OQ-036 | Proposed - awaiting BKL approval |
| DEC-014 | REST/JSON API with OpenAPI, RFC 9457 errors, cursor pagination, Idempotency-Key on scan submission; endpoint POST /api/v1/scans. | Trade-offs: - | - | Nimikh technical decision (proposed) |
| DEC-015 | Live updates to staff screens by Server-Sent Events with 5 s polling fallback. | Trade-offs: Proxies may buffer SSE; fallback covers it | - | Nimikh technical decision (proposed) |
| DEC-016 | Collect minimum student data only; no photos, biometrics, date of birth, guardian contact, address, national IDs, health or fee data in phase one. | Trade-offs: Less help for name disambiguation | OQ-028 | Proposed - awaiting BKL approval |
| DEC-017 | If worksheets do not carry a student-specific code, issue opaque random student codes (at least 64 bits) on cards or labels; the code reveals no personal data and can be revoked. | Trade-offs: Printing and handling effort for BKL | OQ-001, OQ-039 | Proposed - awaiting BKL approval |
| DEC-018 | Attendance is per visit, not per program, in phase one. | Trade-offs: AB Report per-subject needs would require change | OQ-011 | Proposed - awaiting BKL approval |
| DEC-019 | Multiple visits per day: policy P2 (several sessions) as default, configurable per center. | Trade-offs: Possible over-counting of sessions; days counted once | OQ-018 | Proposed - awaiting BKL approval |
| DEC-020 | Day close at local midnight turns Open sessions into Incomplete; no departure is invented; staff resolve in a review queue. | Trade-offs: Review workload for staff | OQ-006, OQ-020 | Proposed - awaiting BKL approval |
| DEC-021 | Correction authority: Center Staff add missing arrivals/departures for today; Center Leads correct current and previous month; older changes need HQ approval by a different person; manual period lock after the AB step. | Trade-offs: Extra approval steps for late changes | OQ-015 | Proposed - awaiting BKL approval |
| DEC-022 | Pilot reporting set: live center screen, daily register, unresolved visits, corrections log, rejected scans and monthly student summary export; HQ dashboard after confirmed need. | Trade-offs: HQ waits for monthly data | OQ-037 | Proposed - awaiting BKL approval |
| DEC-023 | Pilot for at least one full calendar month including the AB Report step, at two contrasting centers (one Dhaka, one outside Dhaka if BKL agrees), with the paper record book in parallel. | Trade-offs: Adds about 2 to 7 weeks to the Track 24 calendar (derived: Track 23 illustrative 6-10 live weeks minus Track 24 pilot of 3-4 weeks) | OQ-009 | Proposed - awaiting BKL approval |
| DEC-024 | Two gate systems: quality gates G1-G6 (Track 21) and rollout gates RG1-RG4 (Track 23). | Trade-offs: More sign-offs | OQ-043 | Proposed - awaiting BKL approval |
| DEC-025 | Lead with Package B (Recommended). Package A is kept as priced in Track 24 but labelled as not meeting the Track 25 offline-tolerant default. | Trade-offs: Higher price than A | OQ-055 | Proposed - awaiting BKL approval |
| DEC-026 | Three support tiers (Basic, Extended, Premium); no 24/7; commit to response, not resolution, times. | Trade-offs: Out-of-hours issues wait unless Premium | OQ-008 | Proposed - awaiting BKL approval |
| DEC-027 | Warranty 90 days after production acceptance (60 days for Package A) covering defects against the signed specification. | Trade-offs: - | - | Proposed - awaiting BKL approval |
| DEC-028 | Payment milestones 20% signing, 20% design sign-off, 25% UAT sign-off, 20% pilot acceptance, 15% production acceptance. | Trade-offs: - | - | Proposed - awaiting BKL approval |
| DEC-029 | Bangla-first bilingual station and full Bangla/English staff interface. | Trade-offs: Effort not in Track 24 estimate; re-estimate in DOC-029 | OQ-022 | Proposed - awaiting BKL approval |
| DEC-030 | Technology: TypeScript web app (one codebase, kiosk route and staff route, PWA); backend TypeScript (Node) or Python chosen from Nimikh's team strengths; PostgreSQL 16+; Docker on managed hosting; CI/CD. | Trade-offs: Final language recorded at design sign-off | Nimikh team skills | Nimikh technical decision (proposed) |
| DEC-031 | Terminology and naming: 'center' spelling; PDPA 2026 (Act No. 63 of 2026); Cyber Security Act 2026; National Data Management Authority; BKL size as 38 centers and over 10,000 learners (July 2026). | Trade-offs: - | - | Applied (Track 25 rule) |
| DEC-032 | Planning day rate BDT 7,500 per person-day used for all indicative prices until Nimikh confirms its own rate. | Trade-offs: Prices indicative only | OQ-038 | Open - Nimikh to confirm |
<!-- END GENERATED:dec -->

## 18. Glossary pointers

Each v2 document ends with a Glossary section (see the section maps in the three reference indexes). Core terms: DOC-005 s.2 (L133-L155) business terminology; DOC-052 s.6 staff terminology; DOC-014 s.3 field definitions; DOC-017 s.2 data classification.
