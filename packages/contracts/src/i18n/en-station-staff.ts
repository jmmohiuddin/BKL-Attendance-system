/**
 * English strings for station staff mode reached through staff sign-in (FR-012), assisted
 * scanning at the station (UX-024) and the Today "incomplete records" count (FR-062). Spread into `en` (./en.ts); the Bangla drafts live in
 * ./bn-station-staff.ts with the same keys and placeholders. All shown to staff only, never to a
 * child. The sign-in fields, MFA step and lock messages reuse the auth.* keys in ./en.ts.
 */
export const enStationStaff = {
  'stn.signin.title': 'Staff sign-in',
  'stn.signin.intro':
    'Station settings are for staff only. Sign in with your own staff account. You are signed out when you leave the settings.',
  'stn.signin.not_allowed': 'Your account cannot open the settings of this station.',
  'stn.signin.mfa_setup':
    'Your account needs two-step sign-in. Set it up in the staff app first, then sign in here.',
  'stn.signin.password_change':
    'You must choose a new password first. Do this in the staff app, then sign in here.',
  'stn.signin.offline': 'Cannot reach the server. Staff sign-in needs a connection.',
  'stn.signin.failed': 'Sign-in did not work. Try again.',
  'stn.staff.signed_in': 'Signed in as {name}.',
  'stn.staff.signout_hint':
    'You are signed out when you go back to scanning, or after 2 minutes without use.',
  'stn.assist.title': 'Help a student scan',
  'stn.assist.hint':
    'Use this when a student needs help. Their scan is saved as a normal visit and marked "Helped by staff".',
  'stn.assist.start': 'Help a student scan',
  'stn.assist.active': 'Staff helping - scans are marked "Helped by staff"',
  'stn.assist.stop': 'Back to station settings',
  // Today status strip (FR-062): draft student records that cannot be scanned yet.
  'tdy.strip.incomplete': '{n} incomplete student records',
  'tdy.strip.incomplete_open': 'Complete them',
} as const;
