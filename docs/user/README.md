# User manuals (WP-J2)

Status: **Draft for BKL review.** These manuals describe the software as it is built in this
repository (`apps/web/src/station`, `apps/web/src/staff`). Screen words are quoted from the
English message catalogue (`packages/contracts/src/i18n/en*.ts`). If a screen word changes in the
catalogue, the catalogue wins and these manuals must be updated.

| File | Audience | Requirement | Print |
|---|---|---|---|
| [station-card.md](station-card.md) | Center staff (kept next to the station) | OPS-016, UX-029 (support) | One A4 page, laminated |
| [quick-guide.md](quick-guide.md) | Every center staff member | UX-029 | One A4 page, laminated |
| [staff-manual-en.md](staff-manual-en.md) | Center Staff, Center Lead, HQ Administrator | UX-029, OPS-016, OPS-017 | Reference |
| [staff-manual-bn.md](staff-manual-bn.md) | Same, in Bangla | LOC-04 (draft) | **Draft, not for printing** |
| [opening-closing-checks.md](opening-closing-checks.md) | Center Staff, Center Lead | OPS-017 | One A4 page per day |
| [paper-fallback.md](paper-fallback.md) | Center Staff, Center Lead | OPS-016, FR-105 | Reference + sheet template |
| [corrections-and-approvals.md](corrections-and-approvals.md) | Center Staff, Center Lead, HQ | FR-048..FR-055 (user view) | Reference |
| [reports.md](reports.md) | Center Lead, HQ | FR-084..FR-090 (user view) | Reference |
| [competence-sign-off.md](competence-sign-off.md) | Trainer and each staff member | OPS-023 | One sheet per person |

## Language rules (LOC-04)

- English text in these manuals is the working text.
- Bangla text is used **only** where it is already in the research-quoted set
  (`BN_RESEARCH_QUOTED_KEYS` in `packages/contracts/src/i18n/bn.ts`, plus the S3 first line
  "স্বাগতম!" quoted in DOC-052). Every other Bangla string in the catalogue is a draft and must be
  checked by a native Bangla reviewer before anything is printed for centers (LOC-04, MI-001,
  BLK-07).
- The Bangla manual (`staff-manual-bn.md`) is therefore a review draft. It quotes the catalogue
  Bangla for each screen label and marks every label that is still a draft.

## What these manuals do not cover

- Station PC set-up, scanner configuration and hardening: see `docs/station/`.
- Privacy procedures (data-subject requests, consent reference): see `docs/privacy/`.
- Server operations and incidents: see `docs/ops/`.

## Keeping the manuals current

When a screen, a setting default or a rule changes:

1. The change request (see `docs/product/change-control.md`) lists "user manuals" as affected.
2. The technical writer updates the English text here and lists any new Bangla wording for the
   native reviewer.
3. The quick guide and station card are re-printed only after the Bangla review is complete.
