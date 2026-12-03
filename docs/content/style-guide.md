# Content style guide (Bangla and English)

Status: **Draft** for BKL approval. Work package WP-A2: FR-106, FR-107, FR-108, NFR-077, UX-009,
UX-016, UX-017, UX-027, UX-028. Based on DOC-052 (Bangla Localization and UX Content Spec),
DOC-010 and DOC-019. Terms: [glossary.md](glossary.md). Catalogue status:
[catalogue-audit.md](catalogue-audit.md).

Every string a person sees lives in the catalogue (`packages/contracts/src/i18n`, one file per
language and area). Never put user-facing text in a component. Every key exists in both languages
(LOC-01); `node tools/i18n-audit.mjs` and `apps/web/src/shared/i18n/catalogue.test.ts` fail the build
when one is missing or a placeholder differs.

## 1. Who reads it decides how it is written

|                | Child at the station                                                                                      | Staff in the web app                                                            | Exports, manuals                             |
| -------------- | --------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | -------------------------------------------- |
| Language       | Bangla and English on one screen, Bangla first, no toggle                                                 | Bangla or English, chosen at sign-in and in the header, remembered per user     | Column headings in English; names as entered |
| Register       | Familiar **tumi** (তুমি; দেখাও, বলো, করো)                                                                  | Polite **apni** (আপনি; দেখুন, লিখুন, করুন)                                         | Neutral                                      |
| Length         | 2-4 words per message; one idea                                                                           | Short sentences; verb first on buttons                                          | Complete sentences                           |
| Tone           | Calm, never celebratory; no points, streaks, mascots                                                      | Plain, factual, no blame                                                        | Factual                                      |
| Numbers, times | **None** on the child screen (AC-17)                                                                      | 12-hour time, see §3                                                            | ISO 8601, Latin digits                       |
| Errors         | Point to a person: "Ask your teacher" / শিক্ষককে বলো. Never the reason, a status, another center or a time | Say what happened, what it means, what to do; the real reason is shown to staff | Error column with a code and plain text      |
| Personal data  | Only the short display name, and only in S3/S4 when the center allows it (OQ-021)                         | As the role allows                                                              | As the export allows                         |

The audit flags formal Bangla (আপনি, -ুন imperatives) in any `stn.s*` or `stn.family.*` key. The
station staff panel (`stn.s11.*`, `stn.staff.*`) is staff text and uses apni.

## 2. Words

- Use the glossary terms. In particular: **visit** not session; **worksheet code** not identifier;
  **saved online** / **saved on station** not sync, upload, queue or outbox; **center** never
  centre; **check-in / check-out** for the act, **arrival / departure** for the recorded time.
- No jargon in the staff UI: no "SSE", "HID", "UUID", "token", "payload", "422". Technical detail
  goes into a "Details" disclosure or the audit log.
- One concept, one word, in both languages. If you need a new term, add it to the glossary as Draft.
- No all-caps English (it has no Bangla equivalent and reads as shouting). Sentence case for
  headings, buttons and menu items: "Close the day", not "Close The Day".
- Buttons say what happens: "Save departure", "Undo", "Send for approval". Avoid "OK", "Submit".
- Never assemble a sentence from fragments. Use named placeholders (`{n}`, `{time}`, `{name}`) so
  the translator can move them; both languages must use the same placeholder names.
- Plurals: write the sentence so it works for every number ("Students present: {n}"), because
  Bangla does not inflect the noun.
- Colour is never the only cue, and attention states are amber, not red (DOC-052 §4). Text says the
  state too.

## 3. Numbers, dates, times and durations (FR-108, UX-017)

All formatting goes through `apps/web/src/shared/format` with the center's time zone; never
`toLocaleString()` in a component.

| Item          | English UI                            | Bangla UI                                              | Export                          |
| ------------- | ------------------------------------- | ------------------------------------------------------ | ------------------------------- |
| Digits        | 0-9                                   | ০-৯ (OQ-022, provisional)                              | 0-9                             |
| Time          | 4:35 PM                               | ৪:৩৫ PM (Bangla AM/PM wording: native reviewer)        | 16:35 (24 h, local) or ISO 8601 |
| Date          | 1 Dec 2026                            | ১ ডিসেম্বর ২০২৬ (CLDR month names, reviewer to confirm) | 2026-12-01                      |
| Date and time | 4:35 PM, 1 Dec 2026                   | ৪:৩৫ PM, ১ ডিসেম্বর ২০২৬                                | 2026-12-01T16:35:00+06:00       |
| Duration      | 1 h 07 min; 45 min; 0 min             | ১ ঘণ্টা ০৭ মিনিট (draft)                                | duration_minutes = 67           |
| Missing value | "- no data" (not 0)                   | draft equivalent                                       | empty cell                      |
| Time zone     | Asia/Dhaka, UTC+6, no daylight saving | same                                                   | stated in the file metadata     |

- Durations are whole minutes rounded **down** (BR-ATT-012); seconds are stored, not shown.
- Do not write times into catalogue strings; pass them as `{time}` already formatted.
- Station screens show no times, dates or durations.
- Technical tokens may stay in Latin digits inside Bangla text when they are typed or read by a
  machine: the date input format 2026-01-31, "CSV UTF-8", priority codes P1-P4, port names. The
  audit lists every Bangla value with Latin digits (§6 of catalogue-audit.md) for review.

## 4. Names and input

- Accept names in Bangla, English or both, exactly as entered; never transliterate.
- Search works in either script. Show names in a `lang`-tagged element when the page language
  differs (screen readers; WCAG 3.1.2).
- Required and optional fields are visibly different; every field has a visible label.
- Error messages are next to the field, say how to fix it, and exist in both languages.

## 5. Files

- CSV exports are UTF-8 with a byte-order mark so Excel keeps Bangla names (LOC-05); XLSX is the
  safer choice for staff. Text cells starting with `= + - @` are prefixed with `'`.
- Import templates are .xlsx or "CSV UTF-8"; a file containing replacement characters (�) is
  rejected with a message that names the Excel option to use.

## 6. Typography

- Use the system Bangla font stack from `tokens.css`; check conjuncts with the catalogue's own words
  (স্ক্যান, সংরক্ষণ, শিক্ষককে) at 100% and 200% zoom (LOC-02, TC-ACC-008).
- No thin weights for Bangla; minimum body size from the design tokens.
- Labels must fit at 1366x768 in Bangla without truncation (LOC-03); if a label is long, wrap it,
  do not shorten it with an ellipsis, unless the full text is available (title or accessible name).

## 7. Review workflow

1. The developer adds the key in `en` and `bn` (Bangla may be a draft) and runs
   `node tools/i18n-audit.mjs`.
2. Draft Bangla is listed in `docs/content/catalogue-audit.md` §4 for the native reviewer.
3. Research-quoted Bangla (`BN_RESEARCH_QUOTED_KEYS`) may only change with the reviewer's
   sign-off; the audit fails when it drifts from DOC-052.
4. Child-facing strings go through child usability round 1 (DOC-041); staff terms through staff
   usability round 1 (DOC-052 §13).
5. BKL approves; later changes follow change control (DOC-031) and bump `CATALOGUE_VERSION`.
