# Consent reference procedure

Requirements: SEC-035 (BKL, as data fiduciary subject to counsel, collects guardian consent at
enrollment; the system records the consent reference), NFR-057 (zero scannable students without
a consent reference, if BKL approves the gate; validation: data check report), FR-114 / PRV-002
(consent gate). Built in: student register (`apps/api/src/modules/students`), consent report
(`apps/api/src/modules/privacy/consent-report.ts`), setting `consent_gate`.

> **Status: system part built; legal part open.** Whether guardian consent is required, what it
> must cover and who collects it are counsel and BKL questions (OQ-010, OQ-029; DOC-050 s.18 Q2).
> This procedure does not say that consent is the lawful basis. It describes how to record a
> reference to a signed consent **if** BKL decides to collect one.

## 1. What the system stores

- **Consent reference** on the student record: free text, up to 80 characters. Screen label
  "Consent reference", hint "Where the signed consent is kept (for example a file number)".
- It is a **pointer** to the paper or electronic consent kept by BKL or the center. The consent
  form itself is never uploaded into the attendance system, and no guardian name or contact detail
  is entered.
- The audit log records that a reference was added or changed, not its text.
- On anonymisation (approved erasure) the consent reference is removed.

Recommended format (BKL to confirm): `<center code>-<year>-<form number>`, for example
`DH01-2026-0153`. Do not put names, phone numbers or ID numbers into the field.

## 2. The consent gate (setting `consent_gate`, global, default OFF)

| Gate          | Effect                                                                                                                                                                                                                                                                                             |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| OFF (default) | Students can be active and scan without a consent reference. Missing references are reported                                                                                                                                                                                                       |
| ON            | A student without a consent reference cannot be made **Active** ("A consent reference is needed before the student can be active."); imports flag "Consent reference needed"; at the station such a child is refused (outcome inactive, reason consent missing) and sees "Please ask your teacher" |

Only an HQ Administrator can change the gate (**Centers and settings**, global setting "Require a
consent reference before a student is active"). The change is audited and counts as a release
under change control.

## 3. Before switching the gate ON

1. BKL decides, with counsel, that consent is required and approves the consent form (OQ-029).
2. Centers collect signed forms and enter the reference for every active student.
3. Check the consent report (section 4): `scannable_without_consent` must be 0 for every center,
   otherwise children will be refused at the station on the day the gate goes on.
4. Tell center staff the date; then switch the gate ON outside class hours.

## 4. Consent report (NFR-057 data check)

`GET /api/v1/privacy/consent-report` (permission `students.read`; Center Leads see their own
center, HQ all centers). Per center:

| Field                       | Meaning                                                                 |
| --------------------------- | ----------------------------------------------------------------------- |
| `active`                    | Active students                                                         |
| `missing_consent_reference` | Active students without a reference                                     |
| `scannable_without_consent` | Of those, students who still hold a usable code                         |
| `target_met`                | True when no student anywhere in scope is scannable without a reference |

The list of students to complete is in the student register: **Students**, filter "Only without
consent reference" (`GET /api/v1/students?consent_missing=true`).

Run the report monthly and keep a copy as evidence for NFR-057 (evidence item E-05).

## 5. New students and changes

- New student: enter the consent reference when the form is received. With the gate ON, save as
  draft until then.
- Consent withdrawn: set the student to Inactive (reason) or Withdrawn the same day; block their
  codes; remove the reference only on BKL's instruction. History is kept as the law allows
  [counsel]. Erasure, if asked, follows `data-subject-requests.md`.
- Lost form: the Center Lead records the problem; the reference stays until BKL decides.

## 6. Responsibilities (proposed, BKL to confirm)

| Task                               | Who                                  |
| ---------------------------------- | ------------------------------------ |
| Consent form text and lawful basis | BKL with counsel                     |
| Collect and keep signed forms      | Center (franchisee) under BKL rules  |
| Enter the reference                | Center Lead                          |
| Monthly consent report             | HQ Administrator                     |
| Switch the gate                    | HQ Administrator, after BKL decision |
