# Corrections and approvals

Requirements (user view): FR-048..FR-055, BR-ATT-015, BR-ATT-023, BR-ATT-026, BR-ATT-027,
FR-105. Rules as built in `packages/domain/src/corrections.ts` (correction authority,
provisional pending OQ-015 / DEC-021). Screens: **History**, **Today**, **Corrections and
approvals** (sections **Approvals**, **Close the day**, **Review queue**, **Reporting months**,
**Paper sheets**).

## 1. Principles

- A scan is never changed or deleted. A correction is a new record linked to the visit. The
  history of the visit shows the original, the change, who made it, when, why and who approved.
- Every correction needs a **Reason**. "Other" needs a note of 10 to 200 characters.
- Never invent a time. If nobody knows when a child left, say so ("Nobody knows when the child
  left"); the visit is kept without a duration.
- You can undo your own correction for 10 seconds after saving _(setting correction_undo_s)_.
  After that, use **Reverse**.

Reasons: Missed scan, Forgot sheet, Scanner down, Wrong sheet used, Duplicate scan, Staff error,
Paper record, Other.

## 2. Kinds of correction

| Action on screen                                        | What it does                                                                  | Extra confirmation                              |
| ------------------------------------------------------- | ----------------------------------------------------------------------------- | ----------------------------------------------- |
| **Add missed visit**                                    | Adds a visit (arrival, and departure if known) the station did not capture    |                                                 |
| **Add check-out** / **Add departure**                   | Adds the departure to an open visit                                           |                                                 |
| **Change a time**                                       | Replaces an arrival or departure time                                         | Asked again if the change is more than one hour |
| **Use a repeat scan as check-out** / "Use as departure" | A "You already scanned" repeat becomes the departure. The original scan stays |                                                 |
| **Move to another student**                             | The visit was recorded for the wrong child                                    | Always asked again                              |
| **Void**                                                | The visit (or only its check-out) did not happen                              | Always asked again                              |
| **Reopen**                                              | Reopens a closed or resolved visit                                            |                                                 |
| **Reverse**                                             | Undoes an earlier correction by adding its opposite                           |                                                 |

## 3. Who may do what (provisional, BR-ATT-026)

| Who              | Today: add arrival, add departure, use repeat as check-out | Other changes, current or previous month | Older than previous month       | Month locked for reporting                                     |
| ---------------- | ---------------------------------------------------------- | ---------------------------------------- | ------------------------------- | -------------------------------------------------------------- |
| Center Staff     | Done at once                                               | Proposed; a Center Lead approves         | Not allowed                     | Proposed; Center Lead or HQ Administrator approves             |
| Center Lead      | Done at once                                               | Done at once                             | Needs HQ Administrator approval | Needs approval (Center Lead or HQ Administrator, not yourself) |
| HQ Administrator | Needs approval by a **different** HQ Administrator         | Same                                     | Same                            | Same                                                           |

- The approver is always a different person from the one who made the change.
- **Single-staff center:** where only one staff member works, the Center Lead may approve their
  own change with a note. Such changes are listed for HQ ("Self-approved changes"). This never
  applies where HQ approval is required.
- Changes to a locked month are marked **changed after reporting** and listed in the report of
  the same name.
- Center Staff see the last 30 days of history _(setting staff_history_days)_.

## 4. Approving (Center Lead, HQ Administrator)

**Corrections and approvals**, **Approvals** lists waiting changes with the reason they need
approval ("Proposed by Center Staff", "Older than last month", "Month locked for reporting",
"Made by HQ") and who can approve.

1. Open the change; compare before and after.
2. **Approve** ("The change is applied to the visit now.") or **Reject** with a written reason
   ("The visit stays as it is.").
3. Approving needs two-step sign-in.

Check **Approvals** at least once a day. Proposals left waiting keep the reports "Provisional".

## 5. Close the day (every working day)

**Today**, **Close the day** (or **Corrections and approvals**, **Close the day**).

For each child still listed under "Still in the center" or "Visits to review", press **Resolve**
and choose:

| Choice                             | When                                                      | Needs                                                                                                |
| ---------------------------------- | --------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| "I know when the child left"       | Staff saw the child leave, or the paper register shows it | Departure time; source "Staff saw the child leave" or "Paper register" (with the register reference) |
| "Nobody knows when the child left" | No reliable time                                          | Reason; the visit is kept without a duration                                                         |
| "The visit is correct as recorded" | The visit is fine as it is                                | Reason                                                                                               |
| "This visit did not happen (void)" | Scan by mistake                                           | Confirmation; may need approval                                                                      |

Done when the screen says "Every child is checked out or explained."

At day close (local midnight _(setting)_) open visits become "needs review". They appear in
**Review queue** ("Visits from earlier days that still have no check-out or need checking, oldest
first.") and must be resolved the same way.

## 6. Reporting months (Center Lead)

**Corrections and approvals**, **Reporting months**.

- **Lock {month}** after the AB Report is done. Only possible once the month has ended. A
  reminder appears from day 5 of the next month _(setting period_lock_reminder_day)_.
- After locking, any change to that month needs approval and is listed in **Changed after
  reporting**.
- **Reopen {month}**: HQ only, with a written reason kept in the audit log.

## 7. Paper sheets

See `paper-fallback.md`.

## 8. Mistakes to avoid

- Do not void a visit to "remove" a child who was really there. Use **Move to another student**
  if it was the wrong child.
- Do not add a departure at closing time "to make the list empty". Use "Nobody knows when the
  child left".
- Do not ask children to scan again to fix a wrong record.
