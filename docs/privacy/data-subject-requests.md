# Data-subject request procedure

Requirements: NFR-061 / PRV-006 (requests answered within the set period; request log), FR-113
(access export; anonymisation where erasure is approved), SEC-037. Built in:
`apps/api/src/modules/privacy` (routes, requests, anonymise), contracts
`packages/contracts/src/privacy.ts`, migration `0060_privacy_ops.sql`.

> **DRAFT procedure for BKL and counsel.** The rights, their limits, the identity check and the
> response period are legal questions (DOC-050 s.13 "to verify", s.18 Q6). This procedure shows how
> to carry out a decision in the system; it does not decide whether a request must be granted.

## Screens and API

At the time of writing (2026-12-03) the staff app **Privacy requests** screen is being built by
another work package (WP-D8) and is not yet released; the released screen is a placeholder. The
steps below are written against the API, which is complete. When the screen is released, it
performs the same calls; this procedure (who decides, what to check, what to record) does not
change. Until then an **HQ Administrator** (permission `privacy.manage`, two-step sign-in required) carries
out requests through the API below, signed in with their own account (session cookie and CSRF
token as for any staff API call). Nimikh support may assist but does not act without a written BKL
instruction. Every step is audited.

## 1. Roles

| Step                                              | Who                                               |
| ------------------------------------------------- | ------------------------------------------------- |
| Receive the request (letter, form, in person)     | Center Lead or BKL office; record it the same day |
| Check identity and authority of the requester     | BKL, per counsel's rule [counsel]                 |
| Decide (grant, partly grant, refuse with reasons) | BKL; counsel for erasure and refusals             |
| Execute in the system                             | HQ Administrator                                  |
| Answer the requester                              | BKL                                               |

## 2. Request log and deadline

Register every request, even if it will be refused.

`POST /api/v1/privacy-requests`

```json
{
  "student_id": "<internal student id>",
  "type": "access | rectification | erasure",
  "requester": "guardian | student | authority | other",
  "request_reference": "<where BKL keeps the original request, 1-80 characters>",
  "received_at": "<when BKL received it; optional, defaults to now; never in the future>",
  "note": "<optional, 3-500 characters, no contact details>"
}
```

- The due date is `received_at` + `dsr_response_days` (30 days, provisional, counsel to confirm).
- Do not enter the requester's name, phone or address in the system; keep them with the original
  request (BKL file) and use `request_reference`.
- A student of a center outside your scope answers "not found".

List and follow up: `GET /api/v1/privacy-requests?status=open&overdue=true` (filters: `status`,
`type`, `student_id`, `center_id`, `overdue`). Review open requests weekly; `overdue: true` means
the due date has passed.

## 3. Access request

1. `POST /api/v1/privacy-requests/{id}/access-export` produces the access copy (schema
   `privacy.access_export.v1`): student record, center assignments, programs, codes (masked),
   visits, attendance events, scans, corrections, monthly summaries, external identifiers, earlier
   privacy requests and the record history. The export is logged like any export (file hash,
   user, time) and the download expires after `export_link_ttl_h` (24 h).
2. BKL reviews the file before release [counsel: whether staff identities in corrections are
   redacted].
3. BKL sends the copy by a secure route agreed with the requester.
4. `POST /api/v1/privacy-requests/{id}/completion` with `{"outcome": "exported", "outcome_note":
"...", "version": <n>}`.

## 4. Rectification (correction) request

1. Make the change with the normal screens: **Students** (name, short name, programs, status),
   codes, or **History** / **Corrections and approvals** for attendance (with reason; approvals as
   usual). The original remains in the history.
2. `POST /api/v1/privacy-requests/{id}/completion` with `"outcome": "rectified"` (or
   `"no_change"` if the data was already correct, with a note).
3. If refused: section 6.

## 5. Erasure request

Built behaviour: **anonymisation**, not deletion. It is irreversible.

Preconditions (enforced):

- an open request of type `erasure`;
- a `counsel_reference` recording counsel's or BKL's approval;
- the student is no longer Active (withdraw the student first in **Students**, so the normal
  withdrawal rules run);
- the student has no open visit (resolve it first).

Steps:

1. BKL obtains counsel's approval and its reference.
2. In **Students**, set the student to Withdrawn (reason) and resolve any open visit.
3. `POST /api/v1/privacy-requests/{id}/anonymisation` with
   `{"counsel_reference": "<ref>", "confirm_student_id": "<same student id>", "version": <n>}`.
4. Result: full name, other-script name and short name become `ANON-<first 8 hex of the id>`; the
   BKL student number and consent reference are removed; all the child's codes are revoked and
   their assignments ended; open enrollments end. Attendance events, visits, scans, corrections and
   monthly summaries stay under the internal ID so center totals stay correct. A database trigger
   prevents the change being reversed. The response lists what was revoked, ended and kept.
5. The request is closed with outcome `anonymised`.

Not covered automatically (BKL to decide with counsel and record on the request note):

- backups: the anonymised data remains in backups until they age out (35 daily, 12 weekly, 12
  monthly, provisional);
- export files already downloaded to staff computers; paper sheets; audit entries (append-only;
  designed to hold IDs rather than names);
- station PCs: revoking the codes removes them from the station roster at the next roster update
  (at most 15 minutes, or at once with **Update student list**).

## 6. Refusal

`POST /api/v1/privacy-requests/{id}/rejection` with `{"outcome_note": "<written reasons, 3-500
characters>", "version": <n>}`. Written reasons are required and kept. BKL tells the requester the
reasons [counsel: and how to complain].

## 7. Evidence

The request log (`GET /api/v1/privacy-requests`), the audit entries for each step and the export
log are the evidence for NFR-061 (evidence item E-08 in `evidence-pack.md`).
