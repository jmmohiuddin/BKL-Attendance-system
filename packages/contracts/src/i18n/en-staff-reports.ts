/**
 * English strings for the staff reports and exports screens (WP-D7; DOC-009 W19, DOC-019 §10-§14,
 * FR-084..FR-090). Spread into `en` (./en.ts); the Bangla drafts live in ./bn-staff-reports.ts with
 * the same keys and placeholders.
 *
 * Namespace rpt.*. Shared vocabulary reuses existing keys: visit states (stf.session.*), marks
 * (stf.flag.*), source marks (tdy.mark.*), scan outcomes (stf.outcome.*), correction reasons
 * (stf.reason.*), check-in / check-out (stf.term.*) and '- no data' (common.no_data).
 */
export const enStaffReports = {
  // --- Page and report picker -------------------------------------------------------------------
  'rpt.description': 'Daily and monthly attendance reports for the selected center.',
  'rpt.picker_label': 'Reports',
  'rpt.kind.daily_register': 'Daily register',
  'rpt.kind.unresolved_visits': 'Unresolved visits',
  'rpt.kind.corrections_log': 'Corrections log',
  'rpt.kind.rejected_scans': 'Rejected scans',
  'rpt.kind.monthly_summary': 'Monthly student summary',
  'rpt.kind.changed_after_reporting': 'Changed after reporting',
  'rpt.kind_desc.daily_register':
    'Every visit of one day with times, time at center, status and source. Visits and unique students are counted separately.',
  'rpt.kind_desc.unresolved_visits':
    'Visits without a recorded departure or that need review, oldest first, with how long they have waited.',
  'rpt.kind_desc.corrections_log':
    'Every correction in a period with the values before and after, who made it, the reason and the approval.',
  'rpt.kind_desc.rejected_scans':
    'Scans that were refused: unknown, blocked or inactive codes and students of another center. Codes are masked.',
  'rpt.kind_desc.monthly_summary':
    'Per student: attended days, visits, total time from complete visits and unresolved visits. Helps fill the AB Report by hand.',
  'rpt.kind_desc.changed_after_reporting':
    'Every change made to a month after it was locked for reporting.',
  'rpt.none_title': 'No center reports for your role',
  'rpt.none_body':
    'Head-office totals per center are not part of this phase. Ask your administrator if you need a center report.',
  'rpt.no_center': 'No center is assigned to your account, so there is nothing to report.',

  // --- Filters ----------------------------------------------------------------------------------
  'rpt.caption': '{report}, {period}, {center}',
  'rpt.filter.legend': 'Choose what to show',
  'rpt.filter.center': 'Center',
  'rpt.filter.date': 'Attendance day',
  'rpt.filter.month': 'Month',
  'rpt.filter.from': 'From',
  'rpt.filter.to': 'To',
  'rpt.filter.outcome': 'Reason',
  'rpt.filter.outcome_all': 'All reasons',
  'rpt.filter.approval': 'Approval',
  'rpt.filter.approval_all': 'All',
  'rpt.filter.program_all': 'All programs',
  'rpt.filter.revision': 'Revision',
  'rpt.filter.revision_latest': 'Latest',
  'rpt.filter.revision_n': 'Revision {n}',
  'rpt.filter.name': 'Find a student on this page',
  'rpt.filter.name_hint': 'Filters the rows already shown by name or student number.',
  'rpt.filter.apply': 'Show report',
  'rpt.filter.range_invalid': 'The first day must be on or before the last day.',
  'rpt.filter.date_required': 'Enter a date.',
  'rpt.filter.month_required': 'Enter a month.',
  'rpt.filter.range_too_long': 'Choose a period of at most {n} days.',

  // --- Status of the figures --------------------------------------------------------------------
  'rpt.provisional': 'Provisional',
  'rpt.final': 'Final',
  'rpt.provisional_daily':
    'Provisional: some visits of this day still need review ({n}). The figures can change.',
  'rpt.provisional_month':
    'Provisional: the month has not ended or visits still need review ({n} unresolved). The figures can change.',
  'rpt.provisional_corrections': 'Provisional: some corrections are still waiting for approval.',
  'rpt.period.open': 'Month not locked',
  'rpt.period.locked': 'Month locked',
  'rpt.generated': 'Made at {time}',
  'rpt.revision_line': 'Revision {n} of {latest}',
  'rpt.older_revision': 'You are looking at an older revision. The latest is revision {n}.',
  'rpt.incomplete_counted': 'Visits without a recorded departure count as attended days.',
  'rpt.incomplete_not_counted':
    'Visits without a recorded departure do not count as attended days.',
  'rpt.not_locked':
    'This month is not locked. Changes made after reporting are listed once the month is locked.',

  // --- Totals -----------------------------------------------------------------------------------
  'rpt.totals': 'Totals',
  'rpt.total.visits': 'Visits',
  'rpt.total.unique': 'Unique students',
  'rpt.total.open': 'Still in center',
  'rpt.total.closed': 'Complete',
  'rpt.total.incomplete': 'Departure not recorded',
  'rpt.total.voided': 'Voided',
  'rpt.total.unresolved': 'Unresolved',
  'rpt.total.minutes': 'Total time of complete visits',
  'rpt.total.of': '{n} of {d}',
  'rpt.total.students': 'Students',
  'rpt.total.waiting': 'Visits waiting for review',
  'rpt.total.rejected': 'Rejected scans',

  // --- Columns ----------------------------------------------------------------------------------
  'rpt.col.student': 'Student',
  'rpt.col.number': 'Student number',
  'rpt.col.day': 'Day',
  'rpt.col.duration': 'Time at center',
  'rpt.col.status': 'Status',
  'rpt.col.source': 'Source',
  'rpt.col.marks': 'Marks',
  'rpt.col.waiting': 'Waiting',
  'rpt.col.reason': 'Reason',
  'rpt.col.time': 'Time',
  'rpt.col.station': 'Station',
  'rpt.col.code': 'Code (masked)',
  'rpt.col.offline': 'Saved on station first',
  'rpt.col.change': 'Change',
  'rpt.col.before': 'Before',
  'rpt.col.after': 'After',
  'rpt.col.made_by': 'Made by',
  'rpt.col.made_at': 'Made at',
  'rpt.col.approval': 'Approval',
  'rpt.col.attended_days': 'Attended days',
  'rpt.col.visits': 'Visits',
  'rpt.col.total_time': 'Total time',
  'rpt.col.unresolved': 'Unresolved',
  'rpt.col.applied': 'Applied',
  'rpt.waiting': '{days} days ({hours} h)',
  'rpt.station_unnamed': 'Unnamed station',
  'rpt.unknown_student': 'Student not known',
  'rpt.unknown_person': 'Not recorded',

  // --- Corrections ------------------------------------------------------------------------------
  'rpt.ctype.add_arrival': 'Check-in added',
  'rpt.ctype.add_departure': 'Check-out added',
  'rpt.ctype.void': 'Visit voided',
  'rpt.ctype.replace_time': 'Time changed',
  'rpt.ctype.move_student': 'Moved to another student',
  'rpt.ctype.convert_repeat': 'Repeat scan used as check-out',
  'rpt.ctype.reopen': 'Visit reopened',
  'rpt.approval.not_required': 'Not needed',
  'rpt.approval.pending': 'Waiting for approval',
  'rpt.approval.approved': 'Approved',
  'rpt.approval.rejected': 'Rejected',
  'rpt.approval.by': '{name}, {time}',
  'rpt.self_approved': 'Approved by the same person',
  'rpt.reverses': 'Reverses an earlier correction',
  'rpt.paper_ref': 'Paper sheet {ref}',
  'rpt.no_visit': 'No visit',

  // --- Legend -----------------------------------------------------------------------------------
  'rpt.legend.title': 'What the words in this report mean',
  'rpt.legend.status': 'Status of a visit',
  'rpt.legend.source': 'Source of a visit',
  'rpt.legend.marks': 'Marks',
  'rpt.legend.duration':
    'Time at center is shown in whole minutes, rounded down, and only for complete visits. “- no data” is not the same as 0 min.',

  // --- Empty and error states -------------------------------------------------------------------
  'rpt.empty.daily_register': 'No visits on this day.',
  'rpt.empty.unresolved_visits': 'No visits need review.',
  'rpt.empty.corrections_log': 'No corrections in this period.',
  'rpt.empty.rejected_scans': 'No rejected scans in this period.',
  'rpt.empty.monthly_summary': 'No visits in this month.',
  'rpt.empty.changed_after_reporting': 'No changes were made after the month was locked.',
  'rpt.empty.filtered': 'No student on this page matches “{q}”.',
  'rpt.load_failed': 'The report could not be loaded.',

  // --- Actions ----------------------------------------------------------------------------------
  'rpt.action.export': 'Export',
  'rpt.action.print': 'Print view',
  'rpt.action.exports': 'My exports',
  'rpt.action.regenerate': 'Recalculate now',
  'rpt.regenerated': 'Recalculated. Revision {n} is now current.',
  'rpt.regenerate_unchanged': 'Nothing changed. Revision {n} is still current.',
  'rpt.open_student': 'Open {name}',
  'rpt.view_student': 'Open student record',

  // --- Export dialog ----------------------------------------------------------------------------
  'rpt.export.title': 'Export: {report}',
  'rpt.export.format': 'File type',
  'rpt.export.changed_after_export': 'Changed after export (now revision {revision})',
  'rpt.export.csv': 'CSV (UTF-8, opens in Excel)',
  'rpt.export.xlsx': 'Excel workbook (.xlsx)',
  'rpt.export.filename': 'File name',
  'rpt.export.filename_hint':
    'The name shows the center, the report, the period and “provisional” when the figures can still change. The server sets the final name.',
  'rpt.export.logged':
    'Every export is recorded with your name, the time, the report, the filters and the number of rows.',
  'rpt.export.expiry':
    'The download link stops working after a set time (24 hours unless head office changed it). Make a new file after that.',
  'rpt.export.privacy':
    'The file contains student names. Keep it safe and delete it when you are done.',
  'rpt.export.submit': 'Make the file',
  'rpt.export.ready': 'The file is ready: {name}',
  'rpt.export.download': 'Download {name}',
  'rpt.export.available_until': 'Available until {time}',
  'rpt.export.rows': '{n} rows',
  'rpt.export.mfa_required':
    'Exports need two-step sign-in. Sign out and sign in again with your verification code to export.',
  'rpt.export.no_permission': 'Your role cannot export reports. You can still view and print them.',
  'rpt.export.too_large': 'The file would be too large. Choose a shorter period.',
  'rpt.export.note_all_approvals':
    'The file lists corrections with every approval status. The approval filter only changes the screen.',
  'rpt.export.note_latest_revision':
    'The file holds the latest revision of the month, not the older revision shown on screen.',

  // --- Export log -------------------------------------------------------------------------------
  'rpt.exports.title': 'My exports',
  'rpt.exports.description':
    'Files you made from reports. A link stops working when the file expires; make a new export after that.',
  'rpt.exports.caption': 'Files you exported',
  'rpt.exports.include_expired': 'Also show expired files',
  'rpt.exports.col.file': 'File',
  'rpt.exports.col.report': 'Report',
  'rpt.exports.col.made': 'Made at',
  'rpt.exports.col.rows': 'Rows',
  'rpt.exports.col.expires': 'Expires',
  'rpt.exports.col.downloads': 'Downloads',
  'rpt.exports.col.download': 'Download',
  'rpt.exports.col.filters': 'Center and period',
  'rpt.exports.as_of': 'As of {date}',
  'rpt.exports.outcome': 'Reason: {reason}',
  'rpt.exports.expired': 'Expired',
  'rpt.exports.empty': 'You have not exported any files yet.',
  'rpt.exports.back': 'Back to reports',

  // --- Print view -------------------------------------------------------------------------------
  'rpt.print.title': '{report} - print view',
  'rpt.print.button': 'Print',
  'rpt.print.back': 'Back to the report',
  'rpt.print.language':
    'This page prints in English. To print in Bangla, change the language at the top of the page.',
  'rpt.print.center': 'Center: {name} ({code})',
  'rpt.print.period': 'Period: {period}',
  'rpt.print.range': '{from} to {to}',
  'rpt.print.printed': 'Printed {time}',
  'rpt.print.truncated': 'Only the first {n} rows are shown. Export the file for every row.',
  'rpt.print.signature': 'Checked by (name and signature):',
} as const;
