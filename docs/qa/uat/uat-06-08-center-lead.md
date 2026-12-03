# UAT scripts: Center Lead (UAT-06 to UAT-08)

Role: Center Lead (Instructor / Center Manager), account role **Center Lead**. Source: DOC-038 §7.
Record per step: **P** pass, **F** fail, **B** blocked. Thresholds are provisional (OQ-044).

---

## UAT-06 Review incomplete visits and unknown codes

|               |                                                                                                                   |
| ------------- | ----------------------------------------------------------------------------------------------------------------- |
| Requirements  | FR-040, FR-055, FR-056                                                                                            |
| Environment   | Staging                                                                                                           |
| Preconditions | Yesterday has at least two visits without a departure (now Needs review) and two unknown codes were scanned today |

| #   | Action                                                                                                | Expected result                                                                                 | P/F/B | Notes |
| --- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- | ----- | ----- |
| 1   | Open **Today** and look at **Needs attention**                                                        | Incomplete visits and unknown codes are listed with a count; amber, with text, not colour alone |       |       |
| 2   | Resolve the first incomplete visit with a **known departure time** and its source (e.g. paper record) | Saved with reason; the item leaves the list                                                     |       |       |
| 3   | Resolve the second incomplete visit as **departure unknown**                                          | Saved; **no departure time is invented**; the visit stays visible as unknown                    |       |       |
| 4   | (If one remains) void a visit that was a mistake, with a reason                                       | Voided with reason; history keeps it                                                            |       |       |
| 5   | Resolve the first unknown code by **linking it to a student**                                         | The code now belongs to the student; a later scan of it records attendance                      |       |       |
| 6   | Dismiss the second unknown code **with a reason**                                                     | Dismissed; the reason is stored                                                                 |       |       |
| 7   | Look at Needs attention again                                                                         | The queue is empty; each resolution has a reason in History / Audit log                         |       |       |

Result: [ ] Pass [ ] Fail - Time taken: ____ - Difficulty (1-5): ____ - Comments:

---

## UAT-07 Add and deactivate a student

|               |                                                      |
| ------------- | ---------------------------------------------------- |
| Requirements  | FR-057, FR-058, FR-059, FR-064                       |
| Environment   | Staging                                              |
| Preconditions | A new printed test code that is not linked to anyone |

| #   | Action                                                                                                  | Expected result                                                                                             | P/F/B | Notes |
| --- | ------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- | ----- | ----- |
| 1   | Open **Students**, **Add student**; fill only the required fields; try a name that already exists       | The form says which fields are required; the duplicate check warns about the existing student before saving |       |       |
| 2   | Confirm it is a different child and choose **Save and link a code**; scan the new code with the scanner | The student is saved and the code is linked                                                                 |       |       |
| 3   | Scan the new code at the station                                                                        | Arrival recorded; the student appears in "In the center now"                                                |       |       |
| 4   | Open another student and **deactivate** with a reason                                                   | The student shows as inactive; history is kept                                                              |       |       |
| 5   | Scan the deactivated student's code at the station                                                      | The child sees "Please ask your teacher" (শিক্ষককে বলো); staff see the real reason in Needs attention        |       |       |

Result: [ ] Pass [ ] Fail - Time taken: ____ - Difficulty (1-5): ____ - Comments:

---

## UAT-08 Replace a lost code

|              |         |
| ------------ | ------- |
| Requirements | FR-066  |
| Environment  | Staging |

| #   | Action                                                     | Expected result                                                                               | P/F/B | Notes |
| --- | ---------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ----- | ----- |
| 1   | Open the student; choose **Replace code**; reason **Lost** | The panel explains that the old code stops working                                            |       |       |
| 2   | Scan the new code                                          | The new code is linked; the old one is shown as blocked                                       |       |       |
| 3   | Scan the **old** code at the station                       | Refused: the child sees "Please ask your teacher"; the attempt is logged and visible to staff |       |       |
| 4   | Scan the **new** code at the station                       | Arrival recorded for the student                                                              |       |       |

Result: [ ] Pass [ ] Fail - Time taken: ____ - Difficulty (1-5): ____ - Comments:
