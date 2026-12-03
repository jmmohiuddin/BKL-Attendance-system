# UAT scripts: HQ Administrator (UAT-09, UAT-10)

Role: HQ Administrator, account role **HQ Admin**. Source: DOC-038 §7.
Record per step: **P** pass, **F** fail, **B** blocked. Thresholds are provisional (OQ-044).

---

## UAT-09 Manage users, roles and centers

|              |                                                       |
| ------------ | ----------------------------------------------------- |
| Requirements | FR-071, FR-072, FR-075                                |
| Environment  | Staging (needs a second browser or device for step 5) |

| #   | Action                                                                                                       | Expected result                                                                            | P/F/B | Notes |
| --- | ------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------ | ----- | ----- |
| 1   | Open **Users and roles**, **Add account**; create a staff account for center C-02 with role **Center Staff** | The account is created; the first password must be changed at first sign-in                |       |       |
| 2   | Sign in with the new account (second browser)                                                                | The person sees only center C-02                                                           |       |       |
| 3   | Change a Center Lead's center assignment (end the old role, give the new one)                                | The change shows as in effect; the person now sees only the new center                     |       |       |
| 4   | **Deactivate** a departed staff member who is signed in elsewhere                                            | Confirmation explains the effect; account shows as deactivated                             |       |       |
| 5   | On the departed member's browser, try any action                                                             | The session has ended **within 1 minute**; sign-in is refused                              |       |       |
| 6   | Open **Audit log**, filter to today                                                                          | The account creation, role changes and deactivation are listed with actor, time and reason |       |       |

Result: [ ] Pass [ ] Fail - Time taken: ____ - Difficulty (1-5): ____ - Comments:

---

## UAT-10 Answer a dispute from the audit trail

|              |                                                 |
| ------------ | ----------------------------------------------- |
| Requirements | FR-102, FR-104                                  |
| Environment  | Staging (a visit corrected in UAT-02 or UAT-03) |

| #   | Action                                                               | Expected result                                                                                          | P/F/B | Notes |
| --- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ----- | ----- |
| 1   | Open the corrected visit (History, or Audit log filtered by student) | The visit opens with its full change chain                                                               |       |       |
| 2   | Read who changed what, when and why, and the original scan           | Original scan (time, station), each correction (before/after, reason, actor, time, approval) are visible |       |       |
| 3   | Try to change or delete an audit entry                               | Nothing in the trail can be edited or deleted                                                            |       |       |
| 4   | Export the audit view if needed for the dispute                      | The export is itself recorded in the audit log                                                           |       |       |

Result: [ ] Pass [ ] Fail - Time taken: ____ - Difficulty (1-5): ____ - Comments:
