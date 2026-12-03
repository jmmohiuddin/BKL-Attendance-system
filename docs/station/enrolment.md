# Enrolling a station

Requirements (operator view): FR-078 (station enrolment with a one-time pairing code), FR-081
(test card / readiness), FR-012 (staff mode PIN). Screens: staff app **Stations**
(`apps/web/src/staff/features/devices`), station enrolment screen
(`apps/web/src/station/ui/EnrolmentScreen.tsx`).

Who: a Center Lead or HQ Administrator (permission `devices.enrol`), with the field engineer or
BKL IT person at the station PC. Time: about 10 minutes per station.

## Before you start

- The PC is set up and hardened (`pc-setup-and-kiosk.md`, `hardening-checklist.md`).
- The scanner is programmed (`scanner-configuration.md`).
- Students and their codes for the center are already in the system (otherwise every scan is
  "Please ask your teacher").
- Decide the station name, for example "Entrance" (1 to 40 characters). It appears on the
  **Today** status strip and in reports.
- Decide the **station staff PIN** (6 to 12 digits). The Center Lead keeps it. Do not write it on
  the PC.

## Steps

### In the staff app (any device)

1. Sign in. Open **Stations**, **Add station**.
2. Enter the **Station name** and press **Create pairing code**.
3. The screen shows "Pairing code for {label}". The code is shown only once and is valid for 30
   minutes ("Valid for {time} more"). Keep this screen open. Do not send the code by chat or
   email; read it out or type it at the station.

### At the station PC

4. Start the station (it opens at `/station/`). A new station shows "Set up this station".
5. Enter the **Pairing code**.
6. Enter the **Station staff PIN (6-12 digits)** and enter it again. The PIN is stored only on
   this station as a protected hash.
7. Press **Set up station**. The station shows "Setting up…" then "Please wait" and then "Show
   your code here".

   - "This code is not valid or has expired. Ask for a new code." Create a new code in the staff
     app (**New pairing code** on the station's detail page).
   - "This browser cannot save station data. Do not use a private window." The launch is wrong:
     fix it (`pc-setup-and-kiosk.md` section 6) and start again.

### Back in the staff app

8. Press **I have entered the code**. The station's status changes from "Waiting for pairing" to
   "Active" and "Connected".

## First checks (record on the commissioning record)

| Check        | Where                                                 | Expected                                                                                           |
| ------------ | ----------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| Storage      | Station settings, **Storage**                         | "Permanent storage: granted"; no private-window warning                                            |
| Student list | Station settings                                      | "Student list: version {version}, {n} codes" with {n} equal to the center's active codes           |
| Scanner type | Station settings, **Scanner type**                    | As in the approved configuration record                                                            |
| Scanner test | Station settings, **Scanner test**                    | The test card and sample codes are received with the right length                                  |
| Clock        | Station settings, **Connection**                      | Clock difference within 60 s                                                                       |
| Test card    | Normal mode                                           | Test result shown; "Verified with the test card at {time}"; **Stations** shows "Test card scanned" |
| Sound        | Normal mode                                           | Arrival and departure sounds heard at the set volume                                               |
| Offline      | Unplug the network, scan a test student, plug back in | The "Saved on station" mark appears, then **Saved scans** shows "All scans sent" within a minute   |
| Restart      | Restart the PC                                        | The station returns to "Show your code here" without any keyboard action                           |

If the center has no test card yet: **Stations**, **Test card**, **Issue new test card**, print it.

## After enrolment

- Keep the PIN with the Center Lead (sealed envelope in the center's locked file is acceptable).
  Change it with **Change staff PIN** in station settings when a staff member who knew it leaves.
- Five wrong PIN attempts lock station settings for 5 minutes.
- A station that "the server no longer accepts" (revoked or replaced) shows "Set it up again with
  a new code"; use **New pairing code** in the staff app, then **Set up again with a new code** in
  station settings.
