# Staff manual (English)

Status: **Draft for BKL review.** Covers DOC-027 manuals M1 (Center Staff), M2 (Center Lead) and
the center-facing parts of M3 (HQ Administrator). It describes the software as built. Screen words
are quoted from `packages/contracts/src/i18n/en*.ts`; if a screen word differs from this manual,
the screen is correct and this manual must be fixed.

Values marked _(setting)_ are configurable defaults that BKL has not yet confirmed. HQ can change
them under **Centers and settings** (see `docs/product/decision-log.md`).

---

## 1. Who does what

| Role                    | Typical person                       | Main screens                                                                                                                                                                  | Needs two-step sign-in (MFA) |
| ----------------------- | ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| Center Staff            | Assistant, instructor                | Today, Students (view), History (last 30 days), Corrections (propose), Reports (Daily register), Stations (view)                                                              | No                           |
| Center Lead             | Center manager, instructor in charge | Everything above, plus corrections, approvals, reporting months, students and codes, all center reports and exports, audit log of own center, stations (add, replace, revoke) | Yes                          |
| HQ Viewer               | Head office                          | Aggregate figures only (no student names)                                                                                                                                     | No                           |
| HQ Administrator        | Head office                          | All centers, settings, users and roles, imports, merges, privacy requests                                                                                                     | Yes                          |
| Technical Administrator | Nimikh support                       | Station and system health; no student data                                                                                                                                    | Yes                          |
| Auditor                 | Appointed reviewer                   | Audit log, read only                                                                                                                                                          | Yes                          |

Each person has their own account. Never share a password or the verification code.

## 2. Signing in

1. Open the staff address given by your administrator and choose **Sign in**.
2. Enter your **Username** and **Password**.
3. If your role needs it, open the authenticator app on your phone and enter the **6-digit code**.
   The first time, the screen "Set up two-step sign-in" shows a QR code to add to the app.
4. The first time, you must choose a new password (at least the length shown on screen).

Five wrong passwords in 15 minutes lock the account for 15 minutes _(setting)_. You are signed out
after 15 minutes without activity and after 12 hours in any case _(setting)_.

Sign out (top right) when you leave the computer. Staff screens should face away from the door
and from guardians (SEC-043).

## 3. The station (what children use)

The station is a computer with a scanner, in full-screen mode. Children show their code to the
scanner. They do not touch the screen.

| Child sees                                                | Meaning                                                  |
| --------------------------------------------------------- | -------------------------------------------------------- |
| "Show your code here"                                     | Ready                                                    |
| "Checking"                                                | Waiting for the answer (appears after 1 second)          |
| "Welcome! You're checked in" (green, short name may show) | Arrival saved                                            |
| "See you next time!" (blue, short name may show)          | Departure saved                                          |
| "You already scanned" (grey)                              | A second scan within a few minutes; nothing new is saved |
| "Please ask your teacher" (amber)                         | Code not accepted; a staff member helps                  |
| "Not saved - ask your teacher" (amber)                    | The scan could not be stored at all                      |
| "Please wait and tell your teacher" (grey)                | The station cannot take scans now                        |
| "Not for students"                                        | A staff member has station settings open                 |

- The result stays on screen for about 3 seconds _(setting)_; "Please ask your teacher" stays 7
  seconds and "Not saved" 8 seconds.
- The child's short name shows only if the center's confirmation mode is "short name"
  _(setting, OQ-021)_. Other modes show a generic confirmation or a symbol.
- Times, codes and counts are never shown to children.
- After 5 minutes without scans the screen dims. It wakes at the next scan.
- A "Saved on station" mark in the corner means scans are kept on the computer until the internet
  returns. Keep scanning.

What staff do for each case is on the station card (`station-card.md`).

### 3.1 Station settings (staff only)

Open: press and hold the top-right corner for 2 seconds, or press Ctrl+Alt+Shift+S, then enter the
station staff PIN. Five wrong PINs lock settings for 5 minutes. Settings close after 2 minutes of
no activity; press **Back to scanning** to close them yourself.

| Section          | What you see                                                                                                       | What to do                                                          |
| ---------------- | ------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------- |
| **Scanner**      | "Scan input: ready to receive", "Verified with the test card at {time}" or "Not verified yet. Scan the test card." | Scan the test card at opening and after any restart or reconnection |
| **Scanner test** | "Scan any code now. It is not saved." then the number of characters received                                       | Use to check a scanner; nothing is recorded                         |
| **Scanner type** | "USB keyboard scanner" or "Serial (COM) scanner" with speed (baud)                                                 | Change only on instruction from support                             |
| **Connection**   | "Connected (last contact {time})" and the clock difference                                                         | If the clock is wrong by more than 60 s, correct the computer time  |
| **Saved scans**  | "All scans sent" or "Oldest waiting since {time}"                                                                  | **Send now**. **Send the last 7 days again** only if support asks   |
| **Storage**      | "Permanent storage: granted"                                                                                       | Any other message: tell the Center Lead the same day (see below)    |
| Student list     | "Student list: version {version}, {n} codes"                                                                       | **Update student list** after adding students or codes              |
| Diagnostics      | **Copy diagnostics**                                                                                               | Paste into a message to support                                     |
| PIN              | **Change staff PIN**                                                                                               | Center Lead keeps the PIN; change it when staff leave               |
| Remove           | **Remove this station** / **Set up again with a new code**                                                         | Only with the Center Lead or support                                |

Storage messages that need action the same day:

- "Permanent storage: not granted - the browser may delete saved scans"
- "This looks like a private window. Saved scans can be lost."
- "Storage nearly full ({pct}%)"
- "Scans cannot be saved on this station" (use paper now)

## 4. Today

**Today** is the main screen during class. It has four parts.

1. **Status** strip: station status ("Station working", "Station needs attention", "Station not
   connected"), how many children are in the center, how many items need attention, and "All scans
   sent" or "Oldest waiting scan from {time}".
2. **Needs attention**: items oldest first. Each has a button that goes to the fix, for example
   "Scan the test card", "Go and help", "Find the student", "Use as departure", "Add departure",
   "Resolve visit". Press "I am on it" so colleagues know, or **Dismiss** when it is handled.
3. **In the center now**: name, arrival time and time so far. "Is this student here?" filters by
   name. **Add departure** records a departure that the station missed.
4. **Recent activity**: arrivals and departures of today. "Show scans that were not accepted"
   shows refused scans.

The freshness label tells you whether the lists are current:

| Label   | Meaning                                                                         |
| ------- | ------------------------------------------------------------------------------- |
| Live    | Up to date                                                                      |
| Delayed | "Updating…"                                                                     |
| Stale   | "Not updated since {time}. The present list may be wrong." Check the connection |
| Offline | "Offline - scans are being saved on the station"                                |

Do not use a Stale or Offline list to decide who is in the building; do a head count.

A departure record is not a safe-handover or pick-up record (OQ-040).

## 5. Students

- Center Staff can view students. Center Leads and HQ add, edit and change status.
- **Add student** keeps only the details on the form: full name, name in the other script, short
  name (shown on the station, up to 20 characters), home center, programs, student number (only if
  BKL already uses one) and consent reference. Nothing else about the child is recorded.
- **Codes**: link a worksheet code or make a new code for a student card (**Make a new code for a
  card**; the full code is shown once, **Print** it then). Codes are shown masked afterwards.
- A lost card: block (revoke) the old code and make a new one.
- **Change status**: only Active students can scan. Inactive and Withdrawn students get "Please
  ask your teacher".
- After changes, the station picks up the new student list within 15 minutes _(setting)_, or at
  once with **Update student list** in station settings.

## 6. History

**History** has three tabs: **Visits**, **Corrections** and **Activity log**. Center Staff see the
last 30 days _(setting)_. Open a visit to see every scan, correction and approval behind it. The
original scan is never changed; corrections are added on top.

**Add missed visit** records a visit the station did not capture. See
`corrections-and-approvals.md`.

## 7. Corrections, close the day, reporting months and paper sheets

See `corrections-and-approvals.md` and `paper-fallback.md`. In short:

- Center Staff can add a missed arrival, add a departure, or use a repeat scan as check-out for
  **today** directly. Other changes are proposed and a Center Lead approves.
- Every correction needs a reason. "Other" needs a note of 10 to 200 characters.
- **Close the day** (from **Today**) at closing time: resolve every visit still open.
- At midnight _(setting)_ any visit still open becomes "needs review". No departure time is
  invented.
- The Center Lead locks each month after the AB Report.

## 8. Reports

See `reports-user-guide.md`. Center Staff see the **Daily register**. Center Leads see all six center
reports and can export them (two-step sign-in needed).

## 9. Stations (Center Lead)

**Stations** lists each station with its connection, scanner readiness and waiting scans.

| Task                                        | Steps                                                                                                                                                                                                                                                               |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Add a station                               | **Add station**, name (1 to 40 characters, for example "Entrance"), **Create pairing code**. The code is shown once and is valid for 30 minutes. Enter it on the station computer with a new station PIN (6 to 12 digits, twice). Press **I have entered the code** |
| Test card                                   | **Test card**, **Issue new test card**, print it. The old card stops working. One card works at every station of the center                                                                                                                                         |
| Station PC replaced or browser data cleared | Station detail, **New pairing code**. The old station keeps working until the new code is entered                                                                                                                                                                   |
| Replace a broken station                    | **Replace station**. The old station is revoked and a new one is created with a pairing code                                                                                                                                                                        |
| Station lost or stolen                      | **Revoke**, reason "Lost", "Stolen" or "May be misused". A revoked station can never be used again                                                                                                                                                                  |

Before you revoke or remove a station, check **Waiting to send** is 0. Scans not yet sent are
lost when a station is removed.

Full procedures for IT: `docs/station/enrolment.md` and `docs/station/replacement.md`.

## 10. Settings (Center Lead within limits, HQ)

**Centers and settings** shows the settings of the center. Center Leads may change some settings
within limits set by HQ (for example volume, long-stay alert). HQ changes everything else. Each
setting marked "provisional" is a proposal awaiting BKL's decision. Changes are recorded in the
audit log.

## 11. Users and roles (HQ Administrator)

**Users and roles**: create an account, assign a role for one or more centers, end a role when a
person leaves. Ending a role takes effect at once. HQ reviews any break-glass (emergency) access
by technical staff.

## 12. Audit log

**Audit log** shows who did what and when (Center Lead: own center). **Verify chain** checks that
the log has not been altered.

## 13. Privacy requests (HQ Administrator)

Requests from guardians to see, correct or erase a child's data are handled by HQ under
`docs/privacy/data-subject-requests.md`. The **Privacy requests** screen was still being built when
this manual was written; until it is released, HQ uses the documented API procedure.

## 14. Daily routine

| When             | What                                                           | Where                       |
| ---------------- | -------------------------------------------------------------- | --------------------------- |
| Opening          | Opening checks OPN-01..07                                      | `opening-closing-checks.md` |
| During class     | Watch **Today**; help children with amber screens              | Station card                |
| Closing          | Closing checks CLS-01..05                                      | `opening-closing-checks.md` |
| Next working day | Enter any paper sheet                                          | `paper-fallback.md`         |
| Month end        | Resolve all visits, export the monthly summary, lock the month | `reports-user-guide.md`     |

## 15. Getting help

- **Help** in the staff app lists the five daily tasks and the fallback.
- Technical problems: Nimikh support. Give the center name, what the screen shows, the time the
  problem started, and the copied diagnostics if you can open station settings.
- Never clear browser data, uninstall the browser or use a private window on the station.
