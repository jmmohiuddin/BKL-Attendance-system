# Accessibility conformance report

Work packages WP-D9 and WP-G5. Requirements NFR-080, NFR-086 (supporting NFR-079, NFR-081,
NFR-083, NFR-085, UX-018, UX-019, UX-020, UX-026, UX-027), TEST-010. Test cases TC-ACC-001 to
TC-ACC-008, TC-CHD-008. Target: WCAG 2.2 level AA on staff screens (DOC-042), child station
screens to the same technical bar.

Date of run: 2026-12-03. Build: working tree on top of commit `f48e2c8`.

## 1. Result

|                                                                     |                                                                                                          |
| ------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Automated suite                                                     | `npx playwright test -c e2e/a11y/playwright.config.ts`: **16 passed, 0 failed** (4.4 min, review re-run) |
| Screens and states audited                                          | 75 (54 staff screen states across Bangla and English, 21 station states and widths)                      |
| axe-core WCAG 2.0/2.1/2.2 A and AA violations                       | **0** on every audited screen                                                                            |
| Keyboard stops walked (Tab and Shift+Tab)                           | 1,443; no trap; focus indicator on every stop                                                            |
| Horizontal scrolling at 320 CSS px (400% of 1280) and 640 px (200%) | none on any screen                                                                                       |
| Token contrast pairs (text 4.5:1, non-text 3:1)                     | all pass after one fix (below)                                                                           |
| Bangla conjunct shaping (canvas measurement of 'ক্ষ')                | shaped on every Bangla screen                                                                            |
| Defects fixed in this package                                       | 3 (border token contrast; side panel Escape and focus; Escape scope, review fix)                         |
| Open items needing people                                           | NVDA pass (TC-ACC-007), manual checklist, native font check on centre PCs                                |

Automated checks cannot prove conformance on their own (DOC-042): the manual keyboard and NVDA
passes in section 6 are still required before the pilot.

## 2. How the suite works

- `e2e/a11y/playwright.config.ts` starts its own API (port 3471) on a fresh scratch database
  (`bkl_a11y_scratch`, seeded with the synthetic `d1` scenario from `tools/testdata`, no real
  people) and the web app (port 5471). Time zone Asia/Dhaka, reduced motion, 1280x800 viewport.
- `e2e/a11y/lib/checks.ts` runs per screen and language:
  - **axe-core** (`@axe-core/playwright`) with tags `wcag2a, wcag2aa, wcag21a, wcag21aa, wcag22aa`.
    This includes WCAG 2.5.8 target size (TC-ACC-004), names and labels (4.1.2, 1.3.1, 3.3.2),
    `html[lang]` (3.1.1) and colour contrast of rendered text (1.4.3).
  - **Keyboard traversal** (TC-ACC-002, TC-ACC-003): Tab from the top of the page through every
    stop until it wraps; at each stop it records a visible focus indicator (outline or box-shadow
    change), whether the element is entirely hidden by other content (WCAG 2.4.11, sampled with
    `elementFromPoint`), and a keyboard trap (same element twice, except date/time field segments).
    It then checks Shift+Tab returns to the previous stop. When a non-modal side panel covers a
    focused control, Escape must close the panel and leave focus on that control.
  - **Structure**: exactly one `main`, one `h1` on full pages, no skipped heading levels,
    `html[lang]` equals the UI language, Bangla text outside `main` (navigation, header) carries
    `lang="bn"` in the English UI.
  - **Reflow** (NFR-086, TC-ACC-008, 1.4.10): 1280x800, 640x400 (200% zoom) and 320x640 (400%):
    no horizontal page scroll, no clipped text, no ellipsis truncation unless the full text is in
    the element's `title` or accessible name.
  - **Bangla shaping** (UX-027, TC-CHD-008): the conjunct 'ক্ষ' must render narrower than its
    three code points side by side in the page's computed font.
- `e2e/a11y/tokens.a11y.ts` (TC-ACC-005) reads `apps/web/src/shared/ui/tokens.css` and computes
  the WCAG contrast of every text and non-text token pair, including borders and the focus ring on
  each surface, with the WCAG reference arithmetic tested.
- Findings per screen are written as JSON to `e2e/test-results/a11y-findings/` and attached to
  the Playwright report.

## 3. Coverage

| Area                                             | States audited (each in Bangla and English unless noted)                                                                                                                                       |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sign-in                                          | form; wrong-password error banner                                                                                                                                                              |
| Today (center lead)                              | dashboard; close-the-day panel; stations status (technical admin)                                                                                                                              |
| Today on a phone (390x844, center staff, Bangla) | Today; Students                                                                                                                                                                                |
| Students                                         | list; add-student panel; student detail                                                                                                                                                        |
| Stations (devices)                               | list; enrol-station panel; station detail                                                                                                                                                      |
| Imports (HQ admin)                               | upload screen                                                                                                                                                                                  |
| Settings                                         | center settings; global settings tab; centers tab                                                                                                                                              |
| Users (HQ admin)                                 | list; create-user panel; user panel; break-glass tab                                                                                                                                           |
| Help, not-found                                  | both                                                                                                                                                                                           |
| Station (Bangla primary, bilingual)              | enrolment; S1 ready, S3 arrival, S4 departure, S5 already, S6 ask teacher at 1280, 640 and 320 px; S3 while offline; staff sign-in dialog (password and authenticator-code steps); staff panel |

| Record screens (review addition, `staff-records.a11y.ts`) | History, Corrections, Reports, Audit log (center lead); Privacy, Operations (HQ admin): landing screen of each |

Not audited yet (owned by other packages, still changing): the inner states of those features -
session detail, correction and approval panels, paper back-entry, export dialog, print view.
Adding a state is one `auditScreen(page, info, { screen, lang })` call.

## 4. Results per test case

| Test case                                 | Requirement       | Result                                                                                                                                   | Evidence                                   |
| ----------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| TC-ACC-001 axe-core, zero A/AA violations | NFR-080, TEST-010 | **Pass (automated)** on the screens in §3                                                                                                | `staff.a11y.ts`, `station.a11y.ts`         |
| TC-ACC-002 keyboard-only operation        | NFR-085, UX-026   | **Pass (automated traversal)**: every stop reachable, no trap, Shift+Tab consistent. Manual task-based keyboard pass still due (§6)      | `keyboardTraversal`                        |
| TC-ACC-003 focus visible and not obscured | NFR-080, UX-026   | **Pass after fix 2**                                                                                                                     | `keyboardTraversal`; `components.test.tsx` |
| TC-ACC-004 target size >= 24x24 CSS px    | NFR-081, UX-019   | **Pass (axe `target-size`, WCAG 2.5.8)**. The 40 px recommendation for row actions is not automated                                      | axe                                        |
| TC-ACC-005 contrast 4.5:1 text, 3:1 icons | NFR-080           | **Pass after fix 1** (tokens) and axe `color-contrast` on rendered text                                                                  | `tokens.a11y.ts`                           |
| TC-ACC-006 status never by colour alone   | NFR-083, UX-018   | **Partly automated**: axe finds no colour-only links; every status chip seen in the audited screens has text. Full review is manual (§6) | review + axe                               |
| TC-ACC-007 NVDA screen reader pass        | NFR-080           | **Not run** - needs a person with NVDA on Windows (§6)                                                                                   | -                                          |
| TC-ACC-008 Bangla `lang` and 200% resize  | NFR-086, UX-027   | **Pass (automated)**: `html[lang]` correct; Bangla outside `main` tagged; 200% and 400% reflow clean; conjuncts shaped                   | `structure`, `reflow`, `banglaShaping`     |
| TC-CHD-008 station Bangla rendering       | UX-027            | **Pass (automated)** for S1, S3, S4, S5, S6, offline S3 at 3 widths                                                                      | `station.a11y.ts`                          |

## 5. Defects found and fixed

| #   | WCAG                             | Where                                                                                   | Problem                                                                                                                                                                                                                                                              | Fix                                                                                                                                                                                                                                                |
| --- | -------------------------------- | --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | 1.4.11 Non-text contrast         | `apps/web/src/shared/ui/tokens.css` `--color-border`                                    | Input and control borders were #9aa5b1: 2.5:1 on white, below 3:1, so text fields were hard to find                                                                                                                                                                  | Token changed to #7b8794: 3.66:1 on surface, 3.41:1 on sunken, 3.25:1 on neutral background                                                                                                                                                        |
| 2   | 2.4.11 Focus not obscured; 2.4.3 | `apps/web/src/shared/ui/focus.ts` (side panels: add student, enrol station, user panel) | The non-modal side panel covers part of the page. Tabbing out of it reached controls entirely hidden under the panel (header "Sign out", page actions), and Escape did nothing once focus had left the panel. Closing the panel also pulled focus back to the opener | Escape now closes a non-modal panel wherever focus is, and focus stays on the control the user moved to (now uncovered). Focus returns to the opener only when it was inside the panel. Unit tests: `components.test.tsx` "TC-ACC-003 ..." (2 new) |
| 3   | 2.1.1 / 3.2.2 (review fix)       | `apps/web/src/shared/ui/focus.ts`                                                       | Fix 2 made Escape anywhere on the page close an open side panel - also when Escape was clearing a search field, closing a menu or another dialog, or ending an IME composition - so the panel and its unsaved edits closed unexpectedly                              | The page-level Escape now ignores events owned by another dialog, menu, listbox or expanded control, a search field with text, a select, and IME composition. Unit test `components.test.tsx` "TC-ACC-003 Escape meant for another control ..."    |

## 6. Open items (not defects in the audited code, or needing people)

| ID      | Item                                                                                                                                                                                                                                                                                                | Location / owner                                                                | Priority        |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | --------------- |
| A11Y-01 | At 320 px the header's center name is truncated with an ellipsis. The full name is in the element's `title`, so the harness accepts it, but `title` is not keyboard or touch reachable. Recommend wrapping to two lines or exposing the full name in the scope menu                                 | `apps/web/src/app/layout` (header, `.bkl-header__scope-name`) - app shell owner | P2              |
| A11Y-02 | In the English UI, Bangla student names are not marked `lang="bn"`. Proper names are exempt under WCAG 3.1.2, but NVDA reads them with the English voice. Recommend a shared `nameLang()` helper used by every list that shows names (students, today, history, reports)                            | `apps/web/src/staff/features/*` - all feature owners                            | P2 (advisory)   |
| A11Y-03 | NVDA pass (TC-ACC-007) on Windows/Chrome and Firefox: sign-in, Today live updates (`aria-live`), add student, correction with reason, close the day; station states announce in both languages                                                                                                      | QA with a screen-reader user                                                    | P1 before pilot |
| A11Y-04 | Manual DOC-042 checklist: task-based keyboard pass (ACC-S01..S13), colour-only review of every status (TC-ACC-006), 40 px row actions                                                                                                                                                               | QA                                                                              | P1 before pilot |
| A11Y-05 | Fonts: the app uses the device's Bangla fonts (font stack in `tokens.css`, no web font). The CI machine shapes conjuncts with FreeSans; the center PCs and tablets must be checked (Nirmala UI on Windows 10/11, Noto Sans Bengali on Android). If a center PC lacks a Bangla font, conjuncts break | Operations / hardware checklist (HW)                                            | P1 before pilot |
| A11Y-06 | Landing screens of History, Corrections, Reports, Audit, Privacy and Operations are now audited (0 findings, review addition). Their inner states (session detail, correction/approval panels, paper back-entry, export dialog, print view) are not in the suite yet                                | Owners of those screens                                                         | P1              |

## 7. How to run

```bash
# full suite (starts its own API, web app and scratch database)
npx playwright test -c e2e/a11y/playwright.config.ts
# reuse servers already started by an earlier run
A11Y_REUSE_SERVERS=1 npx playwright test -c e2e/a11y/playwright.config.ts
```

Needs PostgreSQL 16 at `DATABASE_URL`'s server and Chrome (system `google-chrome` or a
Playwright-installed Chromium). Results: `e2e/test-results/a11y-playwright.json` and
`e2e/test-results/a11y-findings/*.json`. A known, accepted defect can be listed in
`KNOWN_DEFECTS` in `e2e/a11y/lib/checks.ts` with its location and ticket; the list is empty.

## 8. Manual checklist record (DOC-042 §5)

To be filled by the tester per release (date, tester, browser / screen reader, result, evidence).
"Automated" names what the suite already covers; it does not replace the manual check.

| ID      | Check                                   | Automated evidence                                     | Manual result     | Date / tester / evidence |
| ------- | --------------------------------------- | ------------------------------------------------------ | ----------------- | ------------------------ |
| ACC-S01 | axe-core on every staff screen          | `staff*.a11y.ts`: 0 violations                         | n/a (automated)   |                          |
| ACC-S02 | Keyboard only: flows F1-F8, close day   | Tab/Shift+Tab traversal, no trap                       | [ ] Pass [ ] Fail |                          |
| ACC-S03 | Focus visible and not obscured          | indicator and visibility on every stop                 | [ ] Pass [ ] Fail |                          |
| ACC-S04 | Target size >= 24 px (40 px row action) | axe `target-size`                                      | [ ] Pass [ ] Fail |                          |
| ACC-S05 | Contrast text 4.5:1, icons 3:1          | `tokens.a11y.ts`, axe `color-contrast`                 | [ ] Pass [ ] Fail |                          |
| ACC-S06 | Not by colour alone (greyscale)         | -                                                      | [ ] Pass [ ] Fail |                          |
| ACC-S07 | NVDA: Today and correction panel        | -                                                      | [ ] Pass [ ] Fail |                          |
| ACC-S08 | Bangla UI at 200% zoom                  | reflow at 640 px, `lang`, conjunct shaping             | [ ] Pass [ ] Fail |                          |
| ACC-S09 | Dragging has an alternative             | -                                                      | [ ] Pass [ ] Fail |                          |
| ACC-S10 | Redundant entry                         | -                                                      | [ ] Pass [ ] Fail |                          |
| ACC-S11 | Accessible authentication (paste)       | -                                                      | [ ] Pass [ ] Fail |                          |
| ACC-S12 | Consistent help                         | -                                                      | [ ] Pass [ ] Fail |                          |
| ACC-S13 | Status messages announced politely      | -                                                      | [ ] Pass [ ] Fail |                          |
| ACC-C01 | Outcome without reading                 | -                                                      | [ ] Pass [ ] Fail |                          |
| ACC-C02 | Colour-blind safe families              | -                                                      | [ ] Pass [ ] Fail |                          |
| ACC-C03 | Station contrast                        | `station.a11y.ts` axe                                  | [ ] Pass [ ] Fail |                          |
| ACC-C04 | No flashing; reduced motion             | -                                                      | [ ] Pass [ ] Fail |                          |
| ACC-C05 | Sound short, adjustable, not required   | -                                                      | [ ] Pass [ ] Fail |                          |
| ACC-C06 | Reach 510-915 mm                        | -                                                      | [ ] Pass [ ] Fail |                          |
| ACC-C07 | Hands-free presentation                 | -                                                      | [ ] Pass [ ] Fail |                          |
| ACC-C08 | Timing between two children             | `tools/pilot/src/interval-cli.ts` (NFR-072 video)      | [ ] Pass [ ] Fail |                          |
| ACC-C09 | Bangla first, conjuncts render          | `station.a11y.ts` shaping; catalogue Bangla-first test | [ ] Pass [ ] Fail |                          |
| ACC-C10 | Assisted path                           | -                                                      | [ ] Pass [ ] Fail |                          |
