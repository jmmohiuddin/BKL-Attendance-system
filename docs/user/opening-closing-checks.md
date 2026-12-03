# Opening and closing checks

Requirement: OPS-017 (Opening: test card, readiness, unsent count. Closing: still-in review,
unresolved count). Check IDs and expected results follow DOC-036 (OPN-01..07, CLS-01..05),
adapted to the screens as built. Print one sheet per day; keep the sheets for the month.

Center: ______________________ Date: ______________ Staff: ______________________

## Opening (before the first child arrives)

| ID     | Check           | How                                    | Expected                                                                                                                                            | Pass | Fail - what was done |
| ------ | --------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | -------------------- |
| OPN-01 | Station started | Switch on the PC and wait              | The station opens by itself in full screen and shows "Show your code here" (after "Please wait")                                                    | [ ]  |                      |
| OPN-02 | Test card       | Scan the center test card              | The station shows the test result. In station settings: "Verified with the test card at {time}". On **Stations**: "Test card scanned" with the time | [ ]  |                      |
| OPN-03 | Sound           | Listen while scanning the test card    | Sound is heard at the set volume                                                                                                                    | [ ]  |                      |
| OPN-04 | No backlog      | **Today**, status strip                | "All scans sent"; no "Offline" label (or the reason is known)                                                                                       | [ ]  |                      |
| OPN-05 | Time            | Compare the station clock with a phone | Within 60 seconds _(setting clock_tolerance_s)_. Station settings, **Connection**, shows the clock difference                                       | [ ]  |                      |
| OPN-06 | Placement       | Look at the station                    | Scanner on its stand at the marked spot; floor marker in place; screen not facing the door; cables covered                                          | [ ]  |                      |
| OPN-07 | Fallback kit    | Check the drawer                       | Printed paper sheets (at least 2), station card, test card, spare scanner (if the center has one)                                                   | [ ]  |                      |

If OPN-02 fails: tap the screen and scan again; check the scanner cable; try the spare scanner;
then call support. Children may still scan while you wait for support only if the scanner test in
station settings shows codes being received.

If OPN-04 shows waiting scans from yesterday: open station settings, **Saved scans**, **Send now**.
If they do not go within 10 minutes, call support. Do not remove or reset the station.

## Closing (after the last child leaves)

| ID     | Check                     | How                                                                      | Expected                                                                                                                                 | Pass | Fail - what was done |
| ------ | ------------------------- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- | ---- | -------------------- |
| CLS-01 | Everyone out or explained | **Today**, **Close the day**                                             | "Every child is checked out or explained." Each child still listed is resolved: departure known, departure unknown, confirmed, or voided | [ ]  |                      |
| CLS-02 | Unknown codes reviewed    | **Close the day**, "Unknown codes today"; **Today**, **Needs attention** | Each unknown code is linked to a student by the Center Lead, or dismissed with a reason                                                  | [ ]  |                      |
| CLS-03 | Paper sheets              | Was a paper sheet used today?                                            | Entered under **Paper sheets** and closed, or planned for the next working day (write the date): ______                                  | [ ]  |                      |
| CLS-04 | Unsent scans              | **Today**, status strip                                                  | "All scans sent" before the PC is switched off                                                                                           | [ ]  |                      |
| CLS-05 | Screen locked             | Sign out of the staff app                                                | Staff session closed; the station is left on the station screen or shut down normally                                                    | [ ]  |                      |

Unresolved count at closing (from **Close the day**, "{n} still to resolve"): ______

Visits left open after closing become "needs review" at day close (local midnight _(setting
day_close_local)_). They appear next day in **Corrections and approvals**, **Review queue**, and
in the **Unresolved visits** report. No departure time is invented.

## Signature

Opening done by: ______________ Closing done by: ______________

Center Lead weekly review (initials and date): ______________
