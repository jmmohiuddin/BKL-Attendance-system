# Station card

Keep this card next to the scanning station. Print it on one A4 page and laminate it.
Source: `apps/web/src/station/core/screens.ts`, DOC-027 quick-reference card, Track 22 manual
fallback procedure. Requirement: OPS-016 (station card), UX-029.

Bangla column: research-quoted wording only. Rows marked "draft" must not be printed in Bangla
until a native reviewer approves them (LOC-04).

## What the child sees

| Screen colour and message (English)                       | Bangla                                  | What it means                                                                                                            | What staff do                                                   |
| --------------------------------------------------------- | --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------- |
| Green: "Welcome! You're checked in" (short name may show) | "স্বাগতম!" first line; second line draft | Arrival saved                                                                                                            | Nothing                                                         |
| Blue: "See you next time!"                                | আবার দেখা হবে!                          | Departure saved                                                                                                          | Nothing                                                         |
| Grey: "You already scanned"                               | তুমি আগেই স্ক্যান করেছ                     | Second scan in a few minutes; nothing new is saved                                                                       | Nothing. If the child is leaving early, see "Repeat scan" below |
| Amber: "Please ask your teacher"                          | শিক্ষককে বলো                             | The code was not accepted (unknown, not readable, not for this center, student not active, or already checked out today) | See "Ask your teacher" below                                    |
| Amber: "Not saved - ask your teacher"                     | সংরক্ষণ হয়নি - শিক্ষককে বলো               | The scan could not be stored at all                                                                                      | See "Not saved" below                                           |
| Grey: "Please wait and tell your teacher"                 | একটু অপেক্ষা করো, শিক্ষককে জানাও           | The station cannot take scans right now                                                                                  | See "Station not ready" below                                   |
| "Show your code here"                                     | কোড এখানে দেখাও                         | Ready for the next child                                                                                                 | Nothing                                                         |
| "Checking"                                                | draft                                   | Waiting for the answer (shown after 1 second)                                                                            | Wait. It ends on its own                                        |
| "Please wait"                                             | draft                                   | Starting up                                                                                                              | Wait up to one minute                                           |
| "Not for students"                                        | draft                                   | A staff member has opened station settings                                                                               | Finish and press "Back to scanning"                             |

The screen never shows times, codes or counts to children. Amber means "a teacher helps", not
"wrong". There is no red screen.

A small "Saved on station" mark in the corner means scans are stored on this computer and will be
sent when the internet returns. Keep scanning.

## "Ask your teacher"

1. Ask the child for their worksheet or card. Do not ask them to scan again and again.
2. Open **Today** on the staff screen. The scan is listed under **Needs attention** (unknown code)
   or under **Recent activity**.
3. If the child is a known student of this center, open **History** and press **Add missed
   visit** (for a departure: **Add departure** next to the child under **In the center now** on
   **Today**), then choose the reason. Do not invent a time: use the time the child actually arrived.
4. If the code is unknown, tell the Center Lead at closing. They link the code to the student or
   dismiss it with a reason.

## "Not saved"

The scan is **not** recorded. The station keeps showing this for 8 seconds.

1. Write the child's name and the time on the paper sheet (see `paper-fallback.md`).
2. Open station settings (below) and read the **Storage** section. If it says "Scans cannot be
   saved on this station" or "This looks like a private window", switch to paper for everyone
   and call support.
3. Enter the paper rows in the staff app the same day or the next working day.

## "Station not ready"

1. If the station screen is gone (desktop or another window showing), the browser was closed:
   double-click the station shortcut on the desktop and wait for "Show your code here". If the PC
   uses Windows kiosk (Assigned Access), the station comes back by itself within a minute.
2. Tap the station screen once (the window may have lost focus).
3. Scan the **test card**. If the screen changes, the station is ready again.
4. If not, check the scanner cable, then use the spare scanner if the center has one.
5. Still not working after 5 minutes: start the paper sheet and call support.

## Repeat scan when a child leaves early

If a child leaving early gets "You already scanned", use **Today** on the staff screen: under
**Needs attention** press "Use as departure" on the repeat scan, or add the departure with a
reason.

## Opening station settings (staff only)

- Press and hold the top-right corner of the screen for 2 seconds, or press Ctrl+Alt+Shift+S.
- Enter the station staff PIN. Five wrong PINs lock the settings for 5 minutes.
- Settings close by themselves after 2 minutes with no activity.

## When everything stops (6 steps)

1. Station shows the "Saved on station" mark but scans still work: keep scanning. Nothing else.
2. Scans do not work: try the spare scanner. No spare: add each arrival on the staff screen
   (**History**, **Add missed visit**, reason "Scanner down").
3. Station unusable (power cut, PC fault): start the paper sheet. Date, center, student name,
   arrival time, departure time, staff initials.
4. Call or message support with: center name, what the screen shows, time the problem started.
5. When the station works again, open station settings and check **Saved scans**. Do not clear
   browser data or reinstall anything unless support tells you to.
6. Within one working day, enter the paper sheet in the staff app (**Corrections and approvals**
   then **Paper sheets**). Keep the paper sheet for the period BKL sets.

Support: ______________________ (phone) Center Lead: ______________________
