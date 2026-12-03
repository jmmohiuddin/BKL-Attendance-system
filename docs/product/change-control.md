# Change-control procedure

Acceptance criterion (WP-A1): change requests are logged CR-### per DOC-031 s.6 with impact
analysis. Source: DOC-031 s.6-12 (submission, impact analysis, cost and timeline, approval,
version control, release implications, dispute prevention).

## 1. Who may raise a change

Anyone (BKL, center staff, Nimikh) may suggest a change. **BKL's named authority submits it in
writing** using the form below (the named authority is not yet appointed, OQ-050). Nimikh logs it
with the next CR number and it appears in every status report.

During the pilot, requests are **logged, not built**, unless they fix a blocking defect; pilot
improvements are capped (DOC-031 s.6).

## 2. What counts as a change

- Any change to scope (adding, removing or altering a requirement, screen or report).
- Any change to a setting default or to a setting value in production. **Configuration changes
  count as releases** (DOC-031 s.11).
- Applying a BKL answer to an open question (`decision-log.md`).
- Changing a provisional target (NFR) into a committed one.
- Not a change: fixing a defect against the signed specification (warranty, DEC-027).

## 3. Change-request form

Copy this block into the change log (section 7) for each request.

```text
CR-###
Date raised:              YYYY-MM-DD
Requester (BKL named authority):
Description and reason (what and why, with evidence):
Affected requirements (FR / NFR / BR-ATT / other IDs):
Affected decisions or open questions (DEC / OQ):
Urgency:                  Blocking / next release / later
Impact analysis:          (completed by Nimikh, section 4)
Effort / price / timeline:
Decision:                 Approved / rejected / deferred
Decided by, date:
Release / configuration change reference:
```

## 4. Impact analysis checklist (Nimikh)

Nimikh replies within **3 working days** with effort, price, timeline and risk (DOC-031 s.8).
Requests under 1 person-day are batched monthly or taken from included support hours; larger ones
are priced at the agreed day rate (DEC-032, OQ-038).

| Question                                                                     | If yes                                                                                                               |
| ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Does it change scanning, attendance rules, station storage or sync?          | Repeat hardware validation (gate G2) and the recovery tests (DOC-031 s.7)                                            |
| Does it change authentication, roles or permissions?                         | Repeat the authorization matrix (`apps/api/src/security-tests/authz-matrix.test.ts`)                                 |
| Does it add or change personal data, purposes, retention, access or hosting? | Update `docs/privacy/dpia-support-pack.md`; counsel review if the legal basis may change                             |
| Does it change a provisional NFR target?                                     | BKL approval; targets are not guarantees until approved                                                              |
| Does it change child-facing text or staff text?                              | Native Bangla review (LOC-04) before release; update `docs/user/`                                                    |
| Does it change a setting default?                                            | Change `packages/contracts/src/settings.ts` **and** existing center values; update `decision-log.md` and the manuals |
| Does it change the API?                                                      | Additive within `/api/v1`; regenerate `apps/api/openapi.json`; breaking changes go to `/api/v2`                      |
| Does it change the database?                                                 | New migration only; applied migrations are never edited; every new table is added to the DPIA inventory (s.3)        |
| Which tests prove it?                                                        | Name the test cases (DOC-021) and the automated tests to add or re-run                                               |
| Which documents change?                                                      | List (requirements, manuals, runbooks, privacy pack)                                                                 |

## 5. Approval workflow

1. Nimikh project lead reviews the impact analysis.
2. BKL named authority approves, rejects or defers **in writing**; approvals within 5 working days
   (ASM-018).
3. Changes that alter the staff or child workflow need BKL approval **before deployment**.
4. Changes to gates, scope or rollout order go to the steering forum.
5. The decision and approver are recorded in the change log and, for BKL decisions, in
   `decision-log.md`.

## 6. Release implications and version control

- Approved changes are scheduled into a release (semantic versions for server, station and API).
- Release notes go to BKL before deployment (WP-J4). Station releases follow the pilot channel and
  update windows (`docs/ops/release/station-update-channel.md`).
- A post-G2 change to scanning, rules, storage or sync repeats G2 and the recovery tests.
- Requirements keep their IDs; superseded text is marked, never deleted. Code and infrastructure
  are in Git.

## 7. Change log

| CR  | Date | Title | Requirements | Urgency | Impact sent | Decision | By, date | Release / config |
| --- | ---- | ----- | ------------ | ------- | ----------- | -------- | -------- | ---------------- |
|     |      |       |              |         |             |          |          |                  |

No change requests have been raised as of 2026-12-03.
