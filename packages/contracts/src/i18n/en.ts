import { enStaffAdmin } from './en-staff-admin.ts';
import { enStaffHistory } from './en-staff-history.ts';
import { enStaffLive } from './en-staff-live.ts';
import { enStaffPrivacyOps } from './en-staff-privacy-ops.ts';
import { enStationStaff } from './en-station-staff.ts';
import { enSymbolsAudit } from './en-symbols-audit.ts';
import { enStaffReports } from './en-staff-reports.ts';

/**
 * English UI string catalogue (DOC-052 §12, FR-106, USE-011 / LOC-01).
 *
 * Rules (DOC-052):
 *  - One catalogue per language; keys are stable (stn.* station, stf.* staff terms, err.* problems,
 *    plus app.* / common.* / shell.* / auth.* / page.* namespaces for the web shell).
 *  - No sentence is assembled from fragments; placeholders are named ({n}, {time}, {name} …) so
 *    translators can move them. Every key here MUST exist in bn.ts with the same placeholders
 *    (enforced by the TypeScript type of bn.ts and by apps/web i18n completeness tests).
 *  - Plain words (UX-016): 'visit' not 'session', 'worksheet code' not 'identifier',
 *    'saved online' not 'sync'. Sentence case, no all-caps. 'center', never 'centre'.
 *  - Station (child) strings: 2-4 words, calm, never blame, never codes (DOC-052 §4-5, UX-009).
 */
export const en = {
  // ---------------------------------------------------------------------------------------------
  // Application
  // ---------------------------------------------------------------------------------------------
  'app.name': 'BKL Attendance',
  'app.staff_title': 'BKL Attendance - staff',
  'app.skip_to_content': 'Skip to main content',

  // ---------------------------------------------------------------------------------------------
  // Common words and states
  // ---------------------------------------------------------------------------------------------
  'common.loading': 'Loading…',
  'common.retry': 'Try again',
  'common.cancel': 'Cancel',
  'common.close': 'Close',
  'common.save': 'Save',
  'common.confirm': 'Confirm',
  'common.continue': 'Continue',
  'common.undo': 'Undo',
  'common.back': 'Back',
  'common.search': 'Search',
  'common.actions': 'Actions',
  'common.required': '(required)',
  'common.optional': '(optional)',
  'common.no_data': '- no data',
  'common.yes': 'Yes',
  'common.no': 'No',
  'common.error_prefix': 'Error:',
  'common.busy': 'Please wait…',
  'common.select_placeholder': 'Choose…',
  'common.date_format_hint': 'Day, month and year',
  'common.saved': 'Saved',

  // Tables, pagination, dialogs, toasts
  'table.empty': 'Nothing to show.',
  'table.error': 'This list could not be loaded.',
  'table.loading': 'Loading rows…',
  'table.sort_by': 'Sort by {column}',
  'table.sorted_ascending': 'sorted ascending',
  'table.sorted_descending': 'sorted descending',
  'pagination.label': 'Pages',
  'pagination.previous': 'Previous page',
  'pagination.next': 'Next page',
  'pagination.page': 'Page {page}',
  'dialog.close': 'Close dialog',
  'toast.region': 'Notifications',
  'toast.dismiss': 'Dismiss notification',
  'toast.undone': 'Change undone',
  'toast.undo_seconds': 'Undo ({seconds} s)',
  'panel.close': 'Close panel',

  // ---------------------------------------------------------------------------------------------
  // Shell: header, navigation, center switcher, language
  // ---------------------------------------------------------------------------------------------
  'shell.nav_label': 'Main navigation',
  'shell.mobile_nav_label': 'Quick navigation',
  'shell.menu_open': 'Open menu',
  'shell.menu_close': 'Close menu',
  'shell.more': 'More',
  'shell.sidebar_collapse': 'Collapse menu',
  'shell.sidebar_expand': 'Expand menu',
  'shell.center_label': 'Center',
  'shell.center_scope': 'Showing: {center}',
  'shell.no_center': 'No center assigned',
  'shell.language_label': 'Language',
  'shell.language_bn': 'বাংলা',
  'shell.language_en': 'English',
  'shell.signed_in_as': 'Signed in as {name}',
  'shell.sign_out': 'Sign out',
  'shell.help': 'Help',
  'shell.break_glass_active': 'Emergency access is active until {time}. Every action is recorded.',
  'shell.role_list': 'Role: {roles}',

  // Navigation (DOC-008 §5, DOC-052 stf.nav.*)
  'stf.nav.group_daily': 'Daily work',
  'stf.nav.group_admin': 'Administration',
  'stf.nav.today': 'Today',
  'stf.nav.students': 'Students',
  'stf.nav.history': 'History',
  'stf.nav.corrections': 'Corrections and approvals',
  'stf.nav.reports': 'Reports',
  'stf.nav.imports': 'Import students',
  'stf.nav.devices': 'Stations',
  'stf.nav.users': 'Users and roles',
  'stf.nav.settings': 'Centers and settings',
  'stf.nav.audit': 'Audit log',
  'stf.nav.privacy': 'Privacy requests',
  'stf.nav.help': 'Help',

  // Skeleton pages (replaced by feature screens)
  'page.empty_title': 'Nothing to show yet',
  'page.empty_body': 'There is nothing here for the selected center.',

  // ---------------------------------------------------------------------------------------------
  // Sign-in, MFA, password change (W09, FR-071..FR-076, UX-025)
  // ---------------------------------------------------------------------------------------------
  'auth.title': 'Sign in',
  'auth.intro': 'Use your own staff account. Do not share it.',
  'auth.login_label': 'Username',
  'auth.password_label': 'Password',
  'auth.show_password': 'Show password',
  'auth.hide_password': 'Hide password',
  'auth.submit': 'Sign in',
  'auth.error_invalid': 'Username or password is wrong.',
  'auth.error_locked_minutes': 'Too many attempts. Try again in {minutes} minutes.',
  'auth.error_locked': 'Too many attempts. Please wait a few minutes and try again.',
  'auth.error_required': 'Enter your username and password.',
  'auth.mfa_title': 'Enter your verification code',
  'auth.mfa_intro': 'Open the authenticator app on your phone and enter the 6-digit code.',
  'auth.mfa_code_label': '6-digit code',
  'auth.mfa_submit': 'Verify',
  'auth.mfa_error_invalid': 'That code did not work. Check the time on your phone and try again.',
  'auth.mfa_error_format': 'Enter the 6 digits shown in your app.',
  'auth.enrol_title': 'Set up two-step sign-in',
  'auth.enrol_intro':
    'Your role needs a second step at sign-in. Scan this QR code with an authenticator app on your phone, then enter the 6-digit code it shows.',
  'auth.enrol_qr_alt': 'QR code to add your account to an authenticator app',
  'auth.enrol_manual': 'Cannot scan? Type this key into the app instead:',
  'auth.enrol_submit': 'Finish setup',
  'auth.enrol_loading': 'Preparing your QR code…',
  'auth.password_title': 'Choose a new password',
  'auth.password_intro': 'You need to change your password before you continue.',
  'auth.password_current': 'Current password',
  'auth.password_new': 'New password',
  'auth.password_confirm': 'Type the new password again',
  'auth.password_rule': 'At least {min} characters. A short sentence is easy to remember.',
  'auth.password_error_short': 'Use at least {min} characters.',
  'auth.password_error_mismatch': 'The two new passwords are not the same.',
  'auth.password_error_same': 'Choose a password that is different from the current one.',
  'auth.password_error_current': 'Your current password is wrong.',
  'auth.password_error_rejected': 'This password cannot be used. Choose a different one.',
  'auth.password_submit': 'Change password',
  'auth.password_changed': 'Your password was changed.',
  'auth.use_other_account': 'Cancel and use another account',
  'auth.signed_out': 'You have signed out.',
  'auth.reason_idle': 'You were signed out because there was no activity for a while.',
  'auth.reason_expired': 'Your session has ended. Please sign in again.',
  'auth.reason_required': 'Please sign in to continue.',
  'auth.step_label': 'Step {step} of {total}',

  // Idle timeout warning (FR-074)
  'idle.title': 'Are you still there?',
  'idle.body': 'For safety you will be signed out in {seconds} seconds.',
  'idle.stay': 'Stay signed in',
  'idle.sign_out': 'Sign out now',

  // ---------------------------------------------------------------------------------------------
  // System pages
  // ---------------------------------------------------------------------------------------------
  'page.forbidden_title': 'You do not have access to this page',
  'page.forbidden_body':
    'Your role does not include this page. Ask your center lead or HQ administrator if you need it.',
  'page.go_home': 'Go to the start page',
  'page.not_found_title': 'Page not found',
  'page.not_found_body': 'The address may be wrong, or the page has moved.',
  'page.offline_title': 'No connection to the server',
  'page.offline_body':
    'This device cannot reach the attendance server. Scans are being saved on the station and will be sent when the connection returns.',
  'page.error_title': 'Something went wrong',
  'page.error_body': 'This page could not be shown. Data that was already saved is safe.',
  'page.error_reload': 'Reload the page',
  'page.error_reference': 'Reference: {id}',
  'page.no_access_title': 'No pages available',
  'page.no_access_body':
    'Your account has no role for any page yet. Ask your HQ administrator to assign a role.',

  // Help (S-19, UX-029, WCAG 3.2.6 consistent help)
  'help.title': 'Help',
  'help.intro': 'Five daily tasks and what to do if something does not work.',
  'help.task_readiness': 'Before class: check that the station shows "Show your code here".',
  'help.task_present': 'During class: see who is in the center on the Today screen.',
  'help.task_missing': 'If a child forgot to scan: add the arrival or departure from Today.',
  'help.task_close': 'At closing: make sure every child is checked out or explained.',
  'help.task_report': 'At month end: open Reports and download the monthly attendance.',
  'help.fallback':
    'If the station or internet stops working, keep using the paper register and tell your center lead. Scans already made are saved on the station.',
  'help.support': 'For technical problems contact Nimikh support.',

  // ---------------------------------------------------------------------------------------------
  // Staff terms (DOC-052 §6)
  // ---------------------------------------------------------------------------------------------
  'stf.term.checkin': 'Check-in',
  'stf.term.checkout': 'Check-out',
  'stf.term.visit': 'Visit',
  'stf.term.code': 'Worksheet code',
  'stf.term.saved': 'Saved online',
  'stf.offline.queue': 'Saved on station, waiting to send ({n})',
  'stf.offline.last': 'Last saved scan {time}',

  // Freshness (FR-038, NFR-021, DOC-010 §5)
  'stf.fresh.live': 'Live',
  'stf.fresh.live_detail': 'Live (updated {time})',
  'stf.fresh.delayed': 'Delayed',
  'stf.fresh.delayed_detail': 'Updating…',
  'stf.fresh.stale': 'Stale',
  'stf.fresh.stale_detail': 'Not updated since {time}. The present list may be wrong.',
  'stf.fresh.offline': 'Offline',
  'stf.fresh.offline_detail': 'Offline - scans are being saved on the station',
  'stf.fresh.never': 'Not updated yet',
  'stf.fresh.updated_at': 'Updated at {time}',
  'stf.fresh.label': 'Data status',

  // Visit (session) states and flags (DOC-010 §5)
  'stf.session.open': 'In center',
  'stf.session.closed': 'Complete',
  'stf.session.incomplete': 'Needs review',
  'stf.session.voided': 'Voided',
  'stf.flag.corrected': 'Edited',
  'stf.flag.manual': 'Added by staff',
  'stf.flag.late_sync': 'Saved online late',
  'stf.flag.presence_uncertain': 'Presence not certain',
  'stf.flag.changed_after_reporting': 'Changed after reporting',
  'stf.flag.needs_review': 'Needs review',
  'stf.flag.second_visit': 'Second visit',
  'stf.flag.clock_offset': 'Station clock was wrong',
  'stf.flag.assisted': 'Helped by staff',
  'stf.flag.invalid_times': 'Times not valid',
  'stf.flag.long_stay': 'Long stay',
  'stf.flag.departure_not_recorded': 'Departure not recorded',
  'stf.flag.re_entry_merged': 'Came back in, joined to visit',
  'stf.flag.sync_conflict': 'Changed when late scans arrived',
  'stf.flag.out_of_order': 'Scan out of order',
  'stf.flag.guest': 'Guest visit',

  // Sources of attendance events (FR-039)
  'stf.source.scan': 'Scanned',
  'stf.source.staff': 'Added by staff',
  'stf.source.paper': 'From paper',
  'stf.source.system': 'System',

  // Raw scan outcomes as staff see them (real reasons; never shown to children)
  'stf.outcome.arrival': 'Arrival',
  'stf.outcome.departure': 'Departure',
  'stf.outcome.ignored_repeat': 'Repeat scan ignored',
  'stf.outcome.unknown': 'Unknown worksheet code',
  'stf.outcome.revoked': 'Code no longer valid',
  'stf.outcome.inactive': 'Student not active',
  'stf.outcome.other_center': 'Student belongs to another center',
  'stf.reason.student_record_incomplete': 'Record incomplete',
  'stf.outcome.checked_out_today': 'Already checked out today',
  'stf.outcome.suppressed': 'Scan too soon, ignored',
  'stf.outcome.error': 'Could not be processed',

  // Correction reasons (DOC-052 stf.reason.*, UX-014)
  'stf.reason.missed': 'Missed scan',
  'stf.reason.forgot': 'Forgot sheet',
  'stf.reason.scanner': 'Scanner down',
  'stf.reason.wrongsheet': 'Wrong sheet used',
  'stf.reason.duplicate': 'Duplicate scan',
  'stf.reason.stafferror': 'Staff error',
  'stf.reason.paper': 'Paper record',
  'stf.reason.other': 'Other',
  'stf.reason.other_note': 'Write a note of 10 to 200 characters.',

  // Roles (DOC-008 §2)
  'role.center_staff': 'Center staff',
  'role.center_lead': 'Center lead',
  'role.hq_viewer': 'HQ viewer',
  'role.hq_admin': 'HQ administrator',
  'role.technical_admin': 'Technical administrator',
  'role.auditor': 'Auditor',

  // Station readiness as staff see it (BR-ATT-020, UX-011)
  'stf.readiness.ready': 'Ready',
  'stf.readiness.not_detected': 'Scanner not found',
  'stf.readiness.not_ready': 'Not ready',
  'stf.readiness.unknown': 'Not known',
  'stf.readiness.degraded': 'Working with problems',
  'stf.readiness.last_scan': 'Last scan received {time}',
  'stf.readiness.not_connected': 'Not connected',

  // ---------------------------------------------------------------------------------------------
  // Formats (FR-108, UX-017)
  // ---------------------------------------------------------------------------------------------
  'fmt.datetime': '{time}, {date}',
  'fmt.duration_hm': '{h} h {mm} min',
  'fmt.duration_m': '{m} min',

  // ---------------------------------------------------------------------------------------------
  // Problem types (RFC 9457 slugs, IMP-005) - what happened and what to do (UX-028)
  // ---------------------------------------------------------------------------------------------
  'err.validation-error': 'Some information is missing or not valid. Check the marked fields.',
  'err.unknown-credential':
    'This worksheet code is not known. Check the code or link it to a student.',
  'err.idempotency-key-required':
    'The request could not be sent correctly. Reload the page and try again.',
  'err.idempotency-key-mismatch':
    'This request was already sent with different details. Reload the page and check the result.',
  'err.request-in-progress': 'This request is still being processed. Wait a moment and try again.',
  'err.unauthenticated': 'You are not signed in. Please sign in again.',
  'err.mfa-required': 'Enter your verification code to continue.',
  'err.forbidden':
    'You do not have permission to do this. If you need it, ask your center lead or HQ administrator.',
  'err.not-found':
    'This item could not be found. It may have been removed. Go back and reload the list.',
  'err.conflict':
    'Someone else changed this at the same time. Reload to see the latest version, then try again.',
  'err.period-locked':
    'This month is already locked for reporting. Ask your center lead to request an approved change.',
  'err.rate-limited': 'Too many requests. Wait a moment and try again.',
  'err.payload-too-large': 'The file or data is too large. Use a smaller one.',
  'err.unsupported-media-type':
    'This type of file or data is not supported. Use a supported file type and try again.',
  'err.method-not-allowed': 'This action is not available here. Reload the page and try again.',
  'err.server-error': 'Something went wrong on the server. Try again in a moment.',
  'err.service-unavailable': 'The server is busy or being updated. Try again in a few minutes.',
  'err.network': 'Cannot reach the server. Check the internet connection and try again.',
  'err.invalid-response':
    'The server sent an unexpected answer. Try again; if it continues, contact support.',
  'err.unknown': 'Something went wrong. Try again.',
  'err.request_id': 'Reference: {id}',

  // ---------------------------------------------------------------------------------------------
  // Station (child) messages - DOC-052 §5. Shown Bangla first with English on the same screen.
  // ---------------------------------------------------------------------------------------------
  'stn.s0.wait': 'Please wait',
  'stn.s1.ready': 'Show your code here',
  'stn.s2.checking': 'Checking',
  'stn.s3.arrival': "Welcome! You're checked in",
  'stn.s4.departure': 'See you next time!',
  'stn.s5.already': 'You already scanned',
  'stn.s6.ask': 'Please ask your teacher',
  'stn.s8.resting': 'Please wait and tell your teacher',
  'stn.s9.notsaved': 'Not saved - ask your teacher',

  // Result family names (staff-facing labels for the four child families + station-local one)
  'stn.family.youre_in': "You're in",
  'stn.family.goodbye': 'Goodbye',
  'stn.family.already_done': 'Already done',
  'stn.family.ask_teacher': 'Ask your teacher',
  'stn.family.not_saved': 'Not saved',

  // Station kiosk (WP-D1/D2/D3): S11 staff mode, enrolment, staff PIN and the station staff panel.
  // Child-facing: stn.s11.staff, stn.indicator.*; everything else is shown to staff only.
  'stn.s11.staff': 'Not for students',
  'stn.indicator.saved_on_station': 'Saved on station',
  'stn.enrol.title': 'Set up this station',
  'stn.enrol.intro':
    'Enter the one-time pairing code from the staff app. You only need to do this once.',
  'stn.enrol.code': 'Pairing code',
  'stn.enrol.pin': 'Station staff PIN (6-12 digits)',
  'stn.enrol.pin_again': 'Enter the PIN again',
  'stn.enrol.pin_hint':
    'Staff use this PIN to open the station settings. It is kept only on this station.',
  'stn.enrol.submit': 'Set up station',
  'stn.enrol.working': 'Setting up…',
  'stn.enrol.err.invalid_code': 'This code is not valid or has expired. Ask for a new code.',
  'stn.enrol.err.pin_format': 'The PIN must be 6 to 12 digits.',
  'stn.enrol.err.pin_mismatch': 'The two PINs are not the same.',
  'stn.enrol.err.storage': 'This browser cannot save station data. Do not use a private window.',
  'stn.pin.title': 'Staff PIN',
  'stn.pin.label': 'Enter the station staff PIN',
  'stn.pin.submit': 'Open',
  'stn.pin.wrong': 'Wrong PIN.',
  'stn.pin.locked': 'Too many tries. Try again after {time}.',
  'stn.pin.not_set': 'This station has no staff PIN. Set the station up again.',
  'stn.staff.title': 'Station settings',
  'stn.staff.exit': 'Back to scanning',
  'stn.staff.station': 'Station: {label}',
  'stn.staff.version': 'App version {v}',
  'stn.staff.section.scanner': 'Scanner',
  'stn.staff.readiness.receiving': 'Scan input: ready to receive',
  'stn.staff.readiness.verified': 'Verified with the test card at {time}',
  'stn.staff.readiness.not_verified': 'Not verified yet. Scan the test card.',
  'stn.staff.readiness.input_not_ready':
    'Scan input not ready - tap the screen to bring this window to the front',
  'stn.staff.readiness.connected': 'Scanner connected',
  'stn.staff.readiness.disconnected': 'Scanner not connected',
  'stn.staff.readiness.none': 'No scan received yet',
  'stn.staff.test.title': 'Scanner test',
  'stn.staff.test.hint': 'Scan any code now. It is not saved.',
  'stn.staff.test.result_ok': 'Received {length} characters in {ms} ms: {masked}',
  'stn.staff.test.result_bad': 'Received {length} characters - not a valid code',
  'stn.staff.mode': 'Scanner type',
  'stn.staff.mode.keyboard_wedge': 'USB keyboard scanner',
  'stn.staff.mode.web_serial': 'Serial (COM) scanner',
  'stn.staff.mode.serial_unsupported': 'Serial scanners need Chrome or Edge.',
  'stn.staff.baud': 'Speed (baud)',
  'stn.staff.serial.choose': 'Choose scanner port',
  'stn.staff.section.connection': 'Connection',
  'stn.staff.connection.ok': 'Connected (last contact {time})',
  'stn.staff.connection.checklist':
    'Check the network cable or Wi-Fi and that the router is on, then press Send now.',
  'stn.staff.clock': 'Clock difference: {s} s',
  'stn.staff.clock.warn':
    'The station clock is wrong by more than {s} s. Correct the computer time.',
  'stn.staff.clock.unknown': 'Clock difference: not known yet',
  'stn.staff.section.queue': 'Saved scans',
  'stn.staff.queue.all_sent': 'All scans sent',
  'stn.staff.queue.oldest': 'Oldest waiting since {time}',
  'stn.staff.queue.unsent_alert': 'Scans have waited more than 30 minutes. Check the connection.',
  'stn.staff.queue.rejected': 'Refused by the server: {n}',
  'stn.staff.sync_now': 'Send now',
  'stn.staff.resend': 'Send the last 7 days again',
  'stn.staff.resend.done': '{n} scans will be sent again',
  'stn.staff.section.storage': 'Storage',
  'stn.staff.storage.persisted': 'Permanent storage: granted',
  'stn.staff.storage.not_persisted':
    'Permanent storage: not granted - the browser may delete saved scans',
  'stn.staff.storage.unsupported': 'Permanent storage: not supported by this browser',
  'stn.staff.storage.private': 'This looks like a private window. Saved scans can be lost.',
  'stn.staff.storage.nearly_full': 'Storage nearly full ({pct}%)',
  'stn.staff.storage.failed': 'Scans cannot be saved on this station',
  'stn.staff.storage.usage': 'Used {used} of {quota}',
  'stn.staff.roster': 'Student list: version {version}, {n} codes',
  'stn.staff.roster.none': 'Student list not downloaded yet',
  'stn.staff.roster.refresh': 'Update student list',
  'stn.staff.diagnostics': 'Copy diagnostics',
  'stn.staff.diagnostics.copied': 'Diagnostics copied',
  'stn.staff.diagnostics.manual': 'Select and copy the text below',
  'stn.staff.pin.change': 'Change staff PIN',
  'stn.staff.pin.new': 'New PIN (6-12 digits)',
  'stn.staff.pin.changed': 'PIN changed',
  'stn.staff.deenrol': 'Remove this station',
  'stn.staff.deenrol.confirm': '{n} scans are not sent yet and will be lost. Remove anyway?',
  'stn.staff.deenrol.confirm_empty':
    'Remove this station? It must be set up again with a new code.',
  'stn.staff.reenrol.needed':
    'The server no longer accepts this station. Set it up again with a new code.',
  'stn.staff.repair': 'Set up again with a new code',
  'stn.staff.repair.done': 'Station set up again',

  // Staff administration screens (WP-D6 / WP-D8), see ./en-staff-admin.ts
  ...enStaffAdmin,
  // Today screen (WP-D4) and stations (WP-D8 devices), see ./en-staff-live.ts
  ...enStaffLive,
  // Reports and exports (WP-D7), see ./en-staff-reports.ts
  ...enStaffReports,
  // History, corrections, approvals, close the day, periods, paper, audit (WP-D5, WP-D8 audit),
  // see ./en-staff-history.ts
  ...enStaffHistory,
  // Privacy, operations and the station update / version gate (WP-D8, OPS-015, NFR-094),
  // see ./en-staff-privacy-ops.ts
  ...enStaffPrivacyOps,
  // Station staff sign-in (FR-012) and assisted scanning (UX-024), see ./en-station-staff.ts
  ...enStationStaff,
  // Personal symbol names and picker (FR-034) and the staff account review (NFR-046),
  // see ./en-symbols-audit.ts
  ...enSymbolsAudit,
} as const;

export type MessageKey = keyof typeof en;
