# @bkl/domain — attendance rules engine

Pure, dependency-free TypeScript implementing the BKL attendance business rules
(BKL-DOC-005 BR-ATT-001…036, the Track 9 interpretation order, DOC-004 VR-01…VR-04,
DOC-016 capture pipeline). Used by:

- **apps/api** — authoritative interpretation inside the one-scan-one-transaction flow (IMP-010, IMP-011);
- **apps/web station** — capture helpers and _provisional_ offline feedback only (FR-098).

Guarantees: no I/O, no `Date.now()`, no randomness, no host-time-zone dependence (tests run with
`TZ=America/New_York`). The current time is always a parameter. Instants are accepted as
`Date | ISO string | epoch ms` (`InstantInput`) and returned as `Date`. Business dates are
`YYYY-MM-DD` strings in the center zone (default `Asia/Dhaka`, UTC+6, no DST).

```sh
pnpm --filter @bkl/domain test        # vitest
pnpm --filter @bkl/domain typecheck   # tsc --noEmit (strict, extends ../../tsconfig.base.json)
```

Every rule parameter is configuration (IMP-019). Provisional defaults (DOC-005 §20) are in
`DEFAULT_RULE_CONFIG` / `DEFAULT_DEBOUNCE_MS` / `DEFAULT_DAY_CLOSE_LOCAL`.

## Modules and the rules they implement

### `interpret.ts` — scan interpretation

| Function                                           | Rules                                                                                        |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `interpretScan(ctx) → InterpretResult`             | Track 9 §13 order; FR-003, BR-ATT-001…011, 013, 015 (stale open session), 030, 031, 032, 035 |
| `displayFamilyFor(outcome)`, `displayFor(outcome)` | BR-ATT-035, FR-031, FR-032                                                                   |

Order applied (debounce is station-side, BR-ATT-016; event-ID idempotency is the API's
`idempotency_key`, BR-ATT-017):

1. `valueValid === false` → `unknown` / `invalid_identifier` (FR-003)
2. more than one credential match → `unknown` / `ambiguous_credential` + alert (BR-ATT-001)
3. no credential → `unknown` / `unknown_code`; `Registered` credential → `unknown` / `credential_not_active`
4. `Suspended` / `Revoked` / `Retired` → `revoked` (BR-ATT-002)
5. student not `Active` → `inactive` (BR-ATT-003)
6. not assigned to the scanning center → `other_center` (BR-ATT-004)
7. no active enrollment at the scanning center → `inactive` / `no_active_enrollment` (BR-ATT-003)
8. an Open session from an **earlier** attendance day is never closed by the scan: it is returned as
   `staleOpenSessionId` and must be day-closed to Incomplete in the same transaction; the scan then
   proceeds as "no open session today" (BR-ATT-015, DOC-005 §18, TC-DAY-002)
9. Open session today: elapsed since arrival (or since the last P3 re-entry) `< arrivalGuardS` →
   `ignored_repeat`; otherwise `departure` / `close` (flags `long_stay` when stay `> maxStayS`,
   `invalid_times` when ≤ 0 or > 24 h) (BR-ATT-007, 008, 009, 013)
10. no Open session: elapsed since the last departure `< departureGuardS` → `ignored_repeat` (BR-ATT-010)
11. visit already today → policy (BR-ATT-011): **P1** `checked_out_today`; **P2** `arrival`/`open` +
    `second_visit`; **P3** within `reentryGapS` of today's departure → `arrival`/`reopen` of that
    session (+ `re_entry_merged`), else as P2; **P4** `arrival`/`open` + `second_visit` + `needs_review`
12. otherwise `arrival` / `open` (BR-ATT-005)

Guard windows are half-open: elapsed **< window** is inside. Exactly 300 s after an arrival is a
departure; exactly 120 s after a departure is outside the departure guard; exactly the re-entry gap
starts a new visit. A scan captured before the reference instant (late/out-of-order) is never paired:
`ignored_repeat` + `out_of_order` + `needs_review` — offline batches should go through `replayScans`.

Time quality: `offline: true` → `late_sync` (event + session flag). Clock (BR-ATT-031): uses
`deviceClockOffsetS` (heartbeat / sync handshake) when given, else for live scans compares
`occurredAt` with `now`; a capture time more than the tolerance in the server's future is always
flagged. Flagged → `clock_offset` + `needs_review`; times are never rewritten. The attendance day
is the Asia/Dhaka date of `occurredAt` (capture time is business time).

Result fields: `outcome`, `action` (`open | close | reopen | none`), `reason` (staff-facing),
`rule`, `flags` (for the raw scan / feed), `sessionFlags` (add to the opened/closed session),
`eventFlags` (`attendance_event.flags`), `alerts`, `display {family, showName}`, `businessDate`,
`targetSessionId`, `durationSeconds`, `staleOpenSessionId`, `clockOffsetS`.

### `capture.ts` — station capture side

| Function                                                                                          | Rules                                          |
| ------------------------------------------------------------------------------------------------- | ---------------------------------------------- |
| `frameKey`, `frameTick`, `frameReset` (+ `INITIAL_FRAME_STATE`, `DEFAULT_FRAME_ASSEMBLER_CONFIG`) | FR-002, SRS-SCN-01, DOC-016 §11 steps 1 and 5  |
| `checkScanValuePattern`, `compileScanValuePattern`, `validateScanValue`                           | FR-003, SEC-004, SRS §7, DOC-016 §11 steps 2-3 |
| `verifyCheckDigit`, `checkCharacterFor` (`luhn`, `luhn_mod36`)                                    | FR-003 optional check digit                    |
| `debounceDecide` (+ `INITIAL_DEBOUNCE_STATE`)                                                     | BR-ATT-016, FR-023                             |
| `assistanceDecide` (+ `INITIAL_ASSISTANCE_STATE`)                                                 | FR-011                                         |

Frame assembler: printable keys are buffered; a gap **>** `interKeyTimeoutMs` (default 100 ms,
provisional, set at the bench test) discards the pending buffer as a `partial` (`timeout`); the
terminator (default `Enter`) emits a `frame`; a bare terminator emits nothing; input longer than
`maxFrameLength` (64) emits one `overflow` partial and drops the rest of that burst; modifier keys are
ignored; `frameReset` (focus loss) emits a `reset` partial. Partials report only a length, never the
characters. Slow human typing therefore never produces a frame.

Validation order: control characters (C0, DEL, C1) → required prefix strip → required suffix strip →
trim → case rule → empty → min/max length (code points) → anchored regex `^(?:pattern)$` (`u` flag) →
check digit. Result `{ ok: true, value } | { ok: false, reason }`.

Debounce: same value at the same station less than `windowMs` after the last **accepted** read is
suppressed (2000 ms default; 1999 ms suppressed, 2000 ms passes); backwards clocks never suppress.

### `time.ts`

| Function                                                                                                | Rules                                                                                      |
| ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `businessDate(instant, tz)`                                                                             | BR-ATT-030, FR-029                                                                         |
| `zonedParts`, `timeZoneOffsetMs`, `zonedDateTimeToInstant`, `startOfBusinessDate`, `addDays`            | BR-ATT-029                                                                                 |
| `dayCloseInstant(date, tz, localTime='00:00')`, `isDayCloseDue`                                         | BR-ATT-015 (`00:00` = the midnight that ends the date; other times are on the date itself) |
| `clockDiscrepancy(device, server, toleranceS)`                                                          | BR-ATT-031 (flag when \|offset\| **>** tolerance)                                          |
| `durationSeconds`, `isValidStay`, `displayMinutes`, `splitHoursMinutes`, `sumThenRound`, `elapsedSoFar` | BR-ATT-012, BR-ATT-013                                                                     |
| `recordAge`, `yearMonthOf`, `previousYearMonth`                                                         | BR-ATT-026 record-age classes                                                              |

Durations are whole seconds truncated toward zero; display floors to minutes and refuses negatives;
totals add raw seconds and floor once (2 × 59:59 = 1 h 59 min).

### `session.ts` — state machine, presence, day close

| Function                                                       | Rules                                                                    |
| -------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `openSession`                                                  | BR-ATT-005, 021, 030                                                     |
| `transitionSession(session, transition, {periodLocked})`       | DOC-005 §17/§18, BR-ATT-008, 010, 011 (P3), 013, 015, 022, 023, 025, 027 |
| `stayOf`, `gapSecondsOf`                                       | BR-ATT-012/013, P3 gap subtraction                                       |
| `isPresenceUncertain`, `refreshOpenSessionFlags`, `presenceOf` | BR-ATT-006, BR-ATT-014, FR-026                                           |
| `isDayCloseDueFor`, `applyDayClose`                            | BR-ATT-015, FR-054 (oldest first, idempotent)                            |
| `isUnresolved`                                                 | FR-085, DOC-019 M08                                                      |

Transitions: `scan_departure` (Open→Closed), `staff_departure` (Open|Incomplete→Closed, `corrected`,
`manual` for staff/paper), `reentry_merge` (P3 only, Closed→Open, gap recorded), `day_close`
(Open→Incomplete + `needs_review` + `departure_not_recorded`, no duration), `void` /
`reverse_void` (Voided ↔ previous state), `void_departure` (Closed→Open while the day runs,
Closed→Incomplete after day close), `replace_time` (recomputes duration; may not change the
attendance day), `resolve_review`. Refused: Closed→Open by scan, Incomplete→Open, Voided→Closed,
departure not after arrival. `periodLocked` adds `changed_after_reporting` to corrections.

Presence uncertain when the Open session has been open **≥** `longStayS` (FR-026 acceptance: 3 h
threshold, open since 2:00 PM, uncertain at 5:00 PM) or the center closing time has passed.

### `summary.ts`

| Function                                                    | Rules                                |
| ----------------------------------------------------------- | ------------------------------------ |
| `isAttendedDay(sessions, {countIncompleteAsAttended=true})` | BR-ATT-036 (OQ-020 configurable)     |
| `countableStaySeconds`, `dailySummary`, `monthlySummary`    | BR-ATT-012, 013, 036, FR-056, FR-088 |

Totals: Closed sessions only, `invalid_times` (or an inconsistent pair of times) excluded and
counted in `excludedFromTotals`; long stays are counted but flagged. `sessions` counts non-voided
visits; `unresolved` lists Incomplete or Needs-review sessions; `provisional` while any remain.

### `corrections.ts`

| Function                                                                | Rules                                                                                    |
| ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `correctionAuthority(input)` → `allowed \| needs_approval \| forbidden` | BR-ATT-026, BR-ATT-027, FR-050, FR-051                                                   |
| `checkApproval`                                                         | BR-ATT-026 approver ≠ actor; single-staff self-approval with reason, listed on HQ report |
| `validateCorrectionReason`                                              | BR-ATT-024, VR-04 (note 10-200 chars, required for `other`)                              |
| `validateManualArrival`                                                 | BR-ATT-021, VR-01, VR-03                                                                 |
| `validateManualDeparture`                                               | BR-ATT-022, VR-02 (+ not after the session's day close)                                  |
| `validateConvertRepeat`                                                 | BR-ATT-023, FR-047 (departure = repeat capture time)                                     |
| `correctionNeedsConfirmation`                                           | FR-052                                                                                   |

Authority matrix (provisional, OQ-015): Center Staff — today's add arrival / add departure /
convert repeat allowed, anything else up to the previous month is _propose_ (Center Lead approval),
older forbidden; Center Lead — current and previous month allowed, older needs HQ Administrator
approval; HQ Administrator — every correction needs another HQ Administrator; HQ Viewer,
Technical Administrator, Auditor — forbidden. A locked month always needs approval
(Center Lead or HQ Administrator, never the actor) and adds `changed_after_reporting`.
Single-staff centers may self-approve only center-level approvals.

### `replay.ts` — offline sync

`replayScans({now, config, initialSessions, previousSessions?, events})` (BR-ATT-032, TC-OFF-001):
drops duplicate event IDs, orders by `occurredAt` then station sequence (`compareCaptureOrder`),
applies day close as of each capture time, re-runs `interpretScan` per student with the current
reference data, applies the session transitions, and closes days due at `now`. Output:
`results` (per event: final outcome, provisional outcome, `outcomeChanged`, session), `sessions`,
`createdSessionIds`, `modifiedSessionIds`, `changedSessionIds` (sessions touched by an event whose
outcome differs from the provisional/earlier one — flagged `sync_conflict` + `needs_review`) and
`supersededSessionIds` (stored scan-opened sessions no scan opens any more — void them with a system
reason, never delete). New sessions get ID `scan:<eventId>` unless `previousSessions` already holds a
session opened by that event, whose ID is reused.

### `config.ts`, `types.ts`

`DEFAULT_RULE_CONFIG`, `validateRuleConfig` (ranges in `RULE_CONFIG_RANGES`; P3 gap must exceed the
departure guard), `validateDebounceMs`, `validateDayCloseLocal`; enums for outcomes, families,
credential/student statuses, session states and flags, roles, correction types and reason codes.

## Notes for integrators

- `InterpretResult.action === 'reopen'` (policy P3 only) extends the contract's `open|close|none`:
  supersede the closed session's departure event (`attendance_event.status = superseded`) and set
  the session back to Open via `transitionSession(..., {type:'reentry_merge'})`.
- Session flags beyond the five persisted in DOC-013 21.14 (`needs_review` and the review reasons
  `invalid_times`, `long_stay`, `clock_offset`, `departure_not_recorded`, `second_visit`,
  `re_entry_merged`, `sync_conflict`, `out_of_order`) are emitted; store them in the same `text[]`.
- Correction reason codes use snake_case slugs (`missed_scan`, …, `other`) for the DOC-013 list.
